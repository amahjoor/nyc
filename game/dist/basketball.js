// Court-local ball and body motion shared by the authoritative match and the renderer.
// A positive side offset is the player's right. Heights are metres above the court.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const ease=value=>{const t=clamp(value,0,1);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;

// US outdoor courts vary in footprint. Keep the hoop, board and lane in
// actual metres. Short playgrounds have room for a single basket. On a
// narrow painted surface the round arc meets straight corner lines.
export const RIM_HEIGHT=3.048, RIM_INSIDE=.2286, RIM_STEEL=.0095;
export const BOARD_HALF=.9144, BOARD_BOTTOM=2.8956, BOARD_TOP=3.9624;
export function basketballLayout(court){
  const single=court.length<18;
  const end=Math.min(14.3256,court.length*.5-clamp(court.length*.03,.44,.84));
  const side=Math.min(7.62,court.width*.5-clamp(court.width*.035,.34,.55));
  const board=end-1.2192,hoop=board-.381,start=single?-end:0;
  const pro=court.width>=15.2 && court.length>=27.5;
  const arc=Math.min(pro?7.239:6.0198,hoop-start-.98);
  const arcWidth=Math.min(arc,side-(pro?.9144:.61));
  return {single,end,side,board,hoop,start,arc,arcWidth,arcCenter:hoop,
    post:Math.min(court.length*.5-.13,end+.49),lane:pro?2.4384:1.8288,free:board-4.572};
}
export function behindArc(target,u,v){
  return Math.abs(v)>=target.arcWidth || Math.hypot(Math.max(0,target.hoop-u),v)>=target.arc;
}

export const hoopActions={
  release:{duration:.59,release:.13}, layup:{duration:.62,release:.19},
  pass:{duration:.36,release:.12}, lob:{duration:.45,release:.18},
  jump:{duration:.57}, catch:{duration:.24}, rebound:{duration:.36}, steal:{duration:.36}
};
export const jumpDuration=.57;
export const shotTiming=distance=>clamp(.51+distance*.023,.52,.81);
export const dribbleRate=p=>(p.jockey?1.97:1.48)+Math.min(7,Math.hypot(p.du,p.dv))*.16;
export function jumpLift(p){
  const t=clamp(p.jump/jumpDuration,0,1);
  return 4*t*(1-t)*(p.jumpHeight??.43);
}
export function ballInHands(p,ball){
  const u=ball.u-p.u,v=ball.v-p.v;
  return {side:v*p.aimU-u*p.aimV,forward:u*p.aimU+v*p.aimV,y:ball.y-jumpLift(p)};
}
function between(a,b,amount){
  const t=ease(amount);
  return {side:mix(a.side,b.side,t),forward:mix(a.forward,b.forward,t),y:mix(a.y,b.y,t)};
}
export function dribbleOffset(p){
  const phase=p.dribblePhase, speed=Math.min(7,Math.hypot(p.du,p.dv));
  const across=p.dribbleFrom!==p.dribbleHand;
  const side=mix(p.dribbleFrom,p.dribbleHand,ease((phase-.18)/.64));
  const arc=1-(2*Math.min(phase,1-phase))**2;
  const height=p.jockey?.72:1.00+speed*.036;
  return {side:side*(p.jockey?.43:.37),forward:.22+speed*.033+(across?.14:0)*(1-arc),
    y:.12+(height-.12)*arc};
}
export function carriedBasketball(p){
  const hand=p.dribbleHand, delivery=p.delivery;
  if(delivery){
    const kind=delivery.kind,{duration,release}=hoopActions[kind];
    const t=clamp((duration-p.actionTime)/release,0,1);
    if(kind==='pass' || kind==='lob'){
      const overhead=kind==='lob';
      const pocket={side:0,forward:.28,y:overhead?1.80:1.24};
      return t<.67?between(delivery.from,pocket,t/.67):
        between(pocket,{side:0,forward:overhead?.42:.56,y:overhead?1.83:1.34},(t-.67)/.33);
    }
    return between(delivery.from,kind==='layup'?{side:hand*.25,forward:.43,y:1.99}:
      {side:hand*.15,forward:.29,y:1.97},t);
  }
  if(p.gather){
    const pocket={side:hand*.16,forward:.30,y:1.05+.45*ease(p.charge/.56)};
    return between(p.gather,pocket,p.charge/.22);
  }
  if(p.catchPoint && p.actionTime>0){
    const duration=hoopActions[p.action].duration, t=1-p.actionTime/duration;
    const chest={side:hand*.10,forward:.28,y:1.22};
    return t<.62?between(p.catchPoint,chest,t/.62):between(chest,dribbleOffset(p),(t-.62)/.38);
  }
  return dribbleOffset(p);
}
export function placeBasketball(p,ball){
  const {side,forward,y}=carriedBasketball(p);
  ball.u=p.u+p.aimU*forward-p.aimV*side;
  ball.v=p.v+p.aimV*forward+p.aimU*side;
  ball.y=y+jumpLift(p);
}

// Aim the descending path through the rim. An angled driving layup can use
// the glass. Unfold its horizontal path using the board's restitution.
export function shootBasketball(p,ball,target,power,kind,players,dt){
  const distance=Math.hypot(target.hoop-p.u,p.v);
  let contest=0;
  for(const q of players){
    if(q.team===p.team)continue;
    const u=q.u-p.u,v=q.v-p.v,d=Math.hypot(u,v);
    const betweenRim=(u*(target.hoop-p.u)-v*p.v)/(distance||1);
    const raised=jumpLift(q)/.5+(q.jockey?.42:.10);
    contest=Math.max(contest,Math.max(0,1-d/1.8)*raised*(betweenRim<-.2?.25:1));
  }
  const layup=kind==='layup', error=power-shotTiming(distance);
  const rush=layup?0:Math.max(0,p.shotSpeed-2.8)*Math.max(0,.7-power)*.065;
  const side=p.v<0?-1:1;
  const miss=error*(layup?.72:1.0+distance*.18);
  const aimU=target.hoop+miss*.76-(contest*.24+rush+(1-p.energy)*.045);
  const aimV=miss*.79+side*(contest*.20+rush*.5);
  const board=target.board-.12;
  const bank=layup && Math.abs(p.v)>.65 && ball.u<board-.20;
  const unfolded=bank?board+(board-aimU)/.64:aimU;
  const time=layup?.54+distance*.038:clamp(.69+distance*.031,.73,1.13);
  const travel=-Math.expm1(-.16*time)/.16;
  ball.du=(unfolded-ball.u)/travel;ball.dv=(aimV-ball.v)/travel;
  ball.dy=(RIM_HEIGHT-ball.y+4.905*time*(time+dt))/time;
}
