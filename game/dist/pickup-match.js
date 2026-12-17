// The browser and the lobby run the same fixed-step match in court-local metres.
// U follows the length of the court; V follows its width; Y is above the surface.
import { basketballLayout, behindArc, RIM_HEIGHT, RIM_INSIDE, RIM_STEEL, BOARD_BOTTOM, BOARD_TOP, BOARD_HALF, ballInHands, carriedBasketball, dribbleRate, hoopActions, jumpDuration, jumpLift, placeBasketball, shootBasketball, shotTiming } from './basketball.js';
export const PICKUP_STEP = 1 / 60;
export const PICKUP_NAMES = { basketball: 'Pickup basketball', soccer: 'Pickup soccer' };
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const gap = (a, b) => Math.hypot(a.u-b.u, a.v-b.v);
const opposite = team => 1-team;
const turn = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));

export function toCourt(court, x, z) {
  const dx=x-court.x, dz=z-court.z, c=Math.cos(court.angle), s=Math.sin(court.angle);
  return {u:dx*c+dz*s,v:-dx*s+dz*c};
}
export function fromCourt(court, u, v) {
  const c=Math.cos(court.angle), s=Math.sin(court.angle);
  return {x:court.x+u*c-v*s,z:court.z+u*s+v*c};
}
export function courtTargets(court) {
  if(court.sport==='basketball')return basketballLayout(court);
  const end=court.length*.47;
  return {end,side:court.width*.46,goalWidth:Math.min(3.66,court.width*.19),goalHeight:2.44,
    penaltyDepth:16.5*court.length/105,penaltyWidth:20*court.width/68,penaltySpot:clamp(11*court.length/105,5.5,8.5)};
}
export function pickupCourtSize(court) {
  if(court.sport!=='soccer' || (court.length<=52 && court.width<=34))return court;
  return {...court,length:Math.min(court.length,52),width:Math.min(court.width,34),portableGoals:true};
}
export function courtForPlayer(courts, player) {
  let best=null, reach=5;
  for(let id=0;id<courts.length;id++){
    const source=courts[id], range=(source.length+source.width)/2+reach;
    if(Math.abs(player.x-source.x)>range || Math.abs(player.z-source.z)>range)continue;
    const court=pickupCourtSize(source);
    const {u,v}=toCourt(court,player.x,player.z);
    const edge=Math.hypot(Math.max(0,Math.abs(u)-court.length/2),Math.max(0,Math.abs(v)-court.width/2));
    if(edge<reach || edge===0 && best && gap({u,v},{u:0,v:0})<best.distance){
      best={id,court,distance:Math.hypot(u,v)};reach=edge;
    }
  }
  return best;
}

const controls = {u:0,v:0,aimU:0,aimV:0,run:false,guard:false,pass:false,lob:false,shoot:false,slide:false,crossover:false};
export function validPickupInput(row) {
  return Array.isArray(row) && (row.length===9 || row.length===10) &&
    row.slice(0,4).every(n=>Number.isFinite(n) && Math.abs(n)<=1) &&
    row.slice(4).every(n=>n===0 || n===1);
}
export function pickupInput(row,sport='soccer') {
  const [u,v,aimU,aimV,run,guard,pass,lob,shoot,skill]=row;
  return {u,v,aimU,aimV,run:Boolean(run),guard:Boolean(guard),pass:Boolean(pass),lob:Boolean(lob),shoot:Boolean(shoot),
    slide:Boolean(skill) && sport==='soccer',crossover:Boolean(skill) && sport==='basketball'};
}

export function createPickupMatch(court) {
  return createMatch(pickupCourtSize(court),false);
}

export function createSoccerPractice(court) {
  return createMatch(court,true);
}

function createMatch(court,practice) {
  const basketball=court.sport==='basketball', count=basketball?3:5, target=courtTargets(court);
  const radius=basketball?.12:.11, players=[];
  const ball={u:0,y:radius,v:0,du:0,dy:0,dv:0,owner:null,last:null,tackled:null,flight:0,spin:0,shot:0,impact:null,touch:0,strikeTick:-1,strikeKind:''};
  const match={court,players,ball,score:[0,0],remaining:basketball?300:360,shotClock:12,phase:'ready',
    event:'',tick:0,possession:0,cleared:true,winner:null,setPiece:null};
  const pressing=[null,null], covering=[null,null];
  let delay=0, accumulator=0, restart=null, nextPossession=0;
  let protectedUntil=0,pressureOwner=null,pressurePoint=ball,throughNet=false;

  function at(id){return id===null?null:players[id];}
  function attack(team){return basketball || team===0?1:-1;}
  function beyondArc(p){return behindArc(target,p.u,p.v);}
  function restartPlayer(team){return players.find(p=>p.team===team && p.user!==null) || players[team*count];}

  function take(p,catchKind=null){
    if(ball.owner!==p.id)protectedUntil=match.tick+(basketball?10:14);
    if(basketball){
      Object.assign(p,{gather:null,delivery:null,charge:0,catchPoint:null,dribblePhase:0,dribbleFrom:p.dribbleHand,nextHand:p.dribbleHand});
      if(catchKind){
        p.action=catchKind;p.actionTime=hoopActions[catchKind].duration;
        p.catchPoint=ballInHands(p,ball);p.actionTick=match.tick;
      }
    }
    if(match.possession!==p.team){
      match.possession=p.team;match.shotClock=12;
      match.cleared=!basketball || beyondArc(p);
    }
    Object.assign(ball,{owner:p.id,last:p.id,tackled:null,flight:0,du:0,dy:0,dv:0,spin:0,shot:0,touch:0,strikeKind:''});
    p.shotPlan=null;p.call=null;
    if(!basketball)p.carryUntil=0;
  }
  function placePlayers(team) {
    const handler=basketball?restartPlayer(team).slot:0;
    for(const p of players){
      const slot=(p.slot-handler+count)%count,sign=basketball && p.team!==team?-1:attack(p.team);
      if(basketball){
        p.u=clamp(target.hoop-target.arc-(p.team===team?1.5:-1.5)+(slot?1.35:0),target.start+.55,target.end-.7);
        p.v=slot?Math.sign(slot-1.5)*target.side*.58:0;
        const hand=slot===2?-1:1;
        Object.assign(p,{dribbleHand:hand,dribbleFrom:hand,nextHand:hand,catchPoint:null,gather:null,delivery:null,
          shotSpeed:0,driveGather:false,jumpHeight:0,shotPlan:null,jockey:false});
      }else{
        p.u=slot===4?-sign*(target.end-1.2):-sign*target.end*(slot<2?.22:.52);
        p.v=slot===4?0:(slot%2?1:-1)*target.side*(slot<2?.48:.30);
      }
      Object.assign(p,{du:0,dv:0,aimU:sign,aimV:0,charge:0,energy:p.energy??1,winded:p.winded??false,sprinting:false,
        cooldown:0,action:'',actionTime:0,jump:0,call:null,dribblePhase:0});
      if(!basketball)Object.assign(p,{shotPlan:null,save:null,saveAttempt:-1,keeperReady:false,handBall:0,plant:0,
        kick:null,slide:null,dribbleFoot:1,touchTime:0,jockey:false,pressSide:0,carrySide:0,carryUntil:0});
    }
  }
  function check(team,label,point=null,kind=null){
    restart={team,point,kind};delay=.9;
    throughNet=false;
    for(const p of players)p.sprinting=false;
    match.setPiece=null;
    match.phase='restart';match.event=label;
    ball.owner=null;ball.du=ball.dv=ball.dy=ball.shot=ball.spin=0;
    if(kind==='penalty' || kind==='freeKick')ball.impact={kind:'whistle',force:.66,tick:match.tick};
  }
  function kickoff(team){
    placePlayers(team);
    const p=restartPlayer(team);
    p.u=basketball?Math.max(target.start+.65,target.hoop-target.arc-1.1):-.5*attack(team);
    p.v=0;
    if(basketball)Object.assign(players[opposite(team)*count+p.slot],{u:p.u+1.85,v:0});
    return p;
  }
  function resume(){
    const {team,point,kind}=restart;
    const p=point?(kind==='goalKick'?players[team*count+4]:restartPlayer(team)):kickoff(team);
    if(point){p.u=point.u;p.v=point.v;}
    match.possession=team;match.shotClock=12;match.cleared=true;match.phase='play';match.event='';
    take(p);setCarriedBall(p);
    if(kind)setupSetPiece(p,point,kind);
  }
  function score(team,points){
    ball.impact={kind:'score',force:1,tick:match.tick};
    match.score[team]+=points;
    if(match.score[team]>=(basketball?11:5))finish();
    else check(opposite(team),basketball?(points===2?'Two points':'Basket'):'Goal');
    if(basketball){throughNet=true;ball.shot=0;ball.dy=-2.6;ball.du=ball.dv=0;}
  }
  function finish(){
    const [a,b]=match.score;
    match.winner=a===b?null:Number(b>a);
    match.phase='finished';match.event=a===b?'Draw':match.winner?'Orange wins':'Blue wins';match.setPiece=null;
    ball.owner=null;ball.du=ball.dy=ball.dv=0;
  }
  function setCarriedBall(p){
    if(basketball){placeBasketball(p,ball);return;}
    const forward=.46+Math.hypot(p.du,p.dv)*.045;
    ball.u=clamp(p.u+p.aimU*forward,-target.end+.02,target.end-.02);
    ball.v=clamp(p.v+p.aimV*forward,-target.side+.02,target.side-.02);
    ball.y=radius;
  }
  function dribble(p,dt){
    const pace=Math.hypot(p.du,p.dv), separation=gap(p,ball);
    if(separation>1.62){ball.owner=null;return;}
    ball.touch=Math.max(0,ball.touch-dt);
    if(ball.touch===0){
      // Faster runs knock the ball farther ahead. Turning away from the last
      // touch leaves a window for a defender to get a foot in.
      const stride=.35+pace*.075;
      const forwardU=pace>.2?p.du/pace:p.aimU, forwardV=pace>.2?p.dv/pace:p.aimV;
      p.dribbleFoot*=-1;
      const side=p.dribbleFoot*.08;
      const aimU=p.u+forwardU*stride+p.du*.19-forwardV*side, aimV=p.v+forwardV*stride+p.dv*.19+forwardU*side;
      const du=(aimU-ball.u)*5,dv=(aimV-ball.v)*5, factor=Math.min(1,(pace+2.2)/(Math.hypot(du,dv)||1));
      ball.du=du*factor;ball.dv=dv*factor;
      ball.touch=pace>4?.21:.27;
      if(pace>.7)p.touchTime=.22;
    }
  }
  function launch(p,cmd,power,kick=null){
    const dir=Math.hypot(p.aimU,p.aimV)||1;
    let u=p.aimU/dir,v=p.aimV/dir;
    const shooting=cmd==='shot', aerial=cmd==='lob', fromHands=!basketball && p.handBall>0;
    let speed, lift, spin=0;
    if(shooting && basketball){
      shootBasketball(p,ball,target,power,p.action,players,PICKUP_STEP);
      ball.shot=p.delivery.points;
    }else{
      if(!shooting){
        let best=at(p.call), bestScore=best?Infinity:.35;
        p.call=null;
        for(const q of players){
          if(q===p || q.team!==p.team)continue;
          const d=gap(q,p);
          if(d<1 || d>(basketball?14:35))continue;
          const rating=((q.u-p.u)*u+(q.v-p.v)*v)/d-d*.009;
          if(rating>bestScore){best=q;bestScore=rating;}
        }
        if(best){
          const lead=basketball?clamp(gap(best,p)/(aerial?10:14),.22,aerial?.94:.66):aerial?.5:.19;
          const leadU=best.u+best.du*lead,leadV=best.v+best.dv*lead;
          const dx=(basketball?clamp(leadU,target.start+.35,target.end-.35):leadU)-ball.u;
          const dz=(basketball?clamp(leadV,-target.side+.30,target.side-.30):leadV)-ball.v;
          const length=Math.hypot(dx,dz)||1;u=dx/length;v=dz/length;
          if(basketball){
            speed=length*.16/-Math.expm1(-.16*lead);
            lift=((aerial?1.73:1.28)-ball.y)/lead+4.905*(lead+PICKUP_STEP);
          }else speed=clamp(length/(aerial?.83:.62),7,23);
        }
      }
      if(shooting){
        const sideways=clamp(p.dv*u-p.du*v,-4,4);
        const pace=Math.hypot(p.du,p.dv);
        speed=(11.5+power*19)*(1-Math.max(0,pace-3)*.034);
        lift=1.2+power**1.5*6.7;
        spin=sideways*.48+p.dribbleFoot*.55;
      }else lift??=basketball?(aerial?4.6:1.9):(aerial?5.1:.16);
      speed??=basketball?10:(aerial?14:12);
      ball.du=u*speed+(basketball?0:p.du*.13);ball.dv=v*speed+(basketball?0:p.dv*.13);ball.dy=lift;
    }
    if(fromHands){p.handBall=0;ball.dy=aerial?4.1:1.05;}
    ball.owner=null;ball.last=p.id;ball.flight=.22;ball.spin=spin;
    ball.strikeTick=match.tick;ball.strikeKind=fromHands?'keeperThrow':basketball && p.action==='layup'?'layup':cmd;
    p.cooldown=shooting?.45:.26;
    if(basketball){p.delivery=null;p.actionTick=match.tick;return;}
    p.action=fromHands?'keeperThrow':shooting?'kick':cmd;
    p.actionTime=fromHands?.55:shooting?(kick?p.actionTime:.52):.38;p.actionTick=match.tick;
    p.plant=shooting?.18:.1;
  }
  function gatherBasketball(p,kind){
    const shooting=kind==='shot',from=carriedBasketball(p);
    if(shooting){
      if(!match.cleared){check(opposite(p.team),'Clear the arc');return;}
      const distance=gap(p,{u:target.hoop,v:0});
      kind=distance<3 && p.driveGather?'layup':'release';
      p.jump=jumpDuration;p.jumpHeight=kind==='layup'?.48:.36;
      if(kind==='layup'){
        const pace=clamp(p.shotSpeed*.46,1.35,2.6);
        p.du=(target.hoop-p.u)/(distance||1)*pace;p.dv=-p.v/(distance||1)*pace;
      }else{p.du*=.15;p.dv*=.15;}
    }
    p.delivery={kind,from,power:p.charge,points:beyondArc(p)?2:1};
    p.gather=p.catchPoint=null;p.action=kind;p.actionTime=hoopActions[kind].duration;p.actionTick=undefined;
  }
  function windUp(p,power){
    p.kick={power,until:match.tick+8};
    p.action='kick';p.actionTime=.52;p.plant=.27;
  }
  const restartNames={corner:'Corner',throwIn:'Throw-in',goalKick:'Goal kick',freeKick:'Free kick',penalty:'Penalty'};
  function setupSetPiece(kicker,point,kind){
    const sign=attack(kicker.team), end=sign*target.end;
    const defendingKeeper=players[(1-kicker.team)*count+4];
    const faceV=kind==='throwIn'?-Math.sign(point.v):kind==='corner'?-Math.sign(point.v)*.88:0;
    const faceU=kind==='corner'?-sign*.42:kind==='throwIn'?sign*.2:sign;
    const scale=Math.hypot(faceU,faceV);
    Object.assign(kicker,{u:point.u,v:point.v,aimU:faceU/scale,aimV:faceV/scale,charge:0});
    Object.assign(ball,point,{y:kind==='throwIn'?1.86:radius});
    if(kind==='throwIn')kicker.v=Math.sign(point.v)*(target.side+.21);
    else {
      const distance=kind==='penalty'?1.42:.75;
      kicker.u-=kicker.aimU*distance;kicker.v-=kicker.aimV*distance;
    }
    for(const p of players){
      Object.assign(p,{du:0,dv:0,save:null,slide:null,kick:null,actionTime:0,cooldown:0,handBall:0,keeperReady:false,touchTime:0});
      if(p===kicker)continue;
      if(kind==='penalty'){
        if(p===defendingKeeper){
          Object.assign(p,{u:end-sign*.16,v:0,aimU:-sign,aimV:0,keeperReady:true});
        }else{
          p.u=point.u-sign*(3.7+Math.floor(p.slot/2)*1.4);
          p.v=(p.slot%2?1:-1)*target.side*(p.team===kicker.team?.59:.35);
        }
      }else if(kind==='corner' && p.slot!==4){
        p.u=end-sign*(3.8+p.slot*1.16+(p.team===kicker.team?.8:0));
        p.v=(p.slot%2?1:-1)*(1.2+p.slot*.62);
      }else if(gap(p,point)<2.3){
        p.u=clamp(point.u-sign*(p.team===kicker.team?2.8:4.6),-target.end+.7,target.end-.7);
        p.v=clamp(point.v+(p.slot%2?1:-1)*(1.15+p.slot*.36),-target.side+.65,target.side-.65);
      }
    }
    if(kind==='freeKick' && sign*(end-point.u)<17){
      const dir=chase(kicker,{u:end,v:0});
      for(const [i,p] of players.filter(p=>p.team!==kicker.team && p.slot<2).entries()){
        const lateral=i? .43:-.43;
        p.u=clamp(point.u+dir.aimU*4.6-dir.aimV*lateral,-target.end+.65,target.end-.65);
        p.v=clamp(point.v+dir.aimV*4.6+dir.aimU*lateral,-target.side+.60,target.side-.60);
        p.aimU=-dir.aimU;p.aimV=-dir.aimV;p.jockey=true;
      }
    }
    match.setPiece={kind,team:kicker.team,kicker:kicker.id,start:match.tick,point};
    match.phase='setPiece';match.event=restartNames[kind];
  }
  function takeSetPiece(p,piece,cmd,power){
    const {kind,point}=piece;
    Object.assign(ball,point,{y:kind==='throwIn'?1.86:radius});
    if(kind==='throwIn'){
      const inward=-Math.sign(point.v), forward=Math.max(.28,p.aimV*inward);
      const aim=Math.hypot(p.aimU,forward)||1, speed=6.8+power*6.6;
      ball.u=p.u;ball.v=p.v+inward*.28;ball.du=p.aimU/aim*speed;ball.dv=inward*forward/aim*speed;ball.dy=2.8+power*1.8;
      Object.assign(ball,{owner:null,last:p.id,flight:.35,strikeKind:'throwIn',strikeTick:match.tick,spin:0});
      Object.assign(p,{action:'throwIn',actionTime:.64,actionTick:match.tick});
    }else{
      launch(p,cmd,power,cmd==='shot');
      if(kind==='penalty')ball.strikeKind='penalty';
    }
    p.kick=null;p.charge=0;
    match.phase='play';match.setPiece=null;match.event='';
  }
  function setPieceStep(dt){
    const piece=match.setPiece,p=players[piece.kicker],{kind}=piece,input=p.input;
    const age=(match.tick-piece.start)/60,teamSign=attack(p.team),penalty=kind==='penalty';
    const keeper=penalty?players[(1-p.team)*count+4]:null;
    if(keeper && keeper.user!==null){
      keeper.v=clamp(keeper.v+keeper.input.v*2.8*dt,-target.goalWidth+.3,target.goalWidth-.3);
    }
    if(p.kick){
      p.actionTime=Math.max(0,p.actionTime-dt);
      if(kind!=='throwIn'){
        const t=clamp((match.tick-p.kick.start)/(p.kick.until-p.kick.start),0,1);
        const move=t*t;
        p.u=p.kick.fromU+(piece.point.u-p.aimU*.36-p.kick.fromU)*move;
        p.v=p.kick.fromV+(piece.point.v-p.aimV*.36-p.kick.fromV)*move;
      }
      if(match.tick>=p.kick.until)takeSetPiece(p,piece,p.kick.cmd,p.kick.power);
      return;
    }
    const manual=p.user!==null;
    const aimU=Math.abs(input.aimU)+Math.abs(input.aimV)>.15?input.aimU:input.u;
    const aimV=Math.abs(input.aimU)+Math.abs(input.aimV)>.15?input.aimV:input.v;
    if(manual && Math.hypot(aimU,aimV)>.13){
      const length=Math.hypot(aimU,aimV);
      p.aimU=penalty?teamSign*Math.max(.45,aimU*teamSign/length):aimU/length;
      p.aimV=aimV/length;
    }
    if(input.shoot)p.charge=Math.min(1,p.charge+dt);
    let cmd, power;
    if(manual && !input.shoot && p.previous.shoot && p.charge>.012){cmd='shot';power=Math.max(.12,p.charge);}
    else if(manual && !penalty && input.pass && !p.previous.pass){cmd='pass';power=.24;}
    else if(manual && !penalty && input.lob && !p.previous.lob){cmd='lob';power=.73;}
    else if(age>(manual?12:1.02)){
      cmd=penalty?'shot':kind==='throwIn'?'pass':'lob';power=penalty?.41:.54;
      if(penalty){const d=chase(p,{u:teamSign*target.end,v:(piece.start%2?1:-1)*target.goalWidth*.56});p.aimU=d.aimU;p.aimV=d.aimV;}
    }
    p.previous=input;
    if(!cmd)return;
    const throwing=kind==='throwIn';
    const windup=throwing?15:penalty?13:cmd==='shot'?8:5;
    p.kick={cmd,power,start:match.tick,until:match.tick+windup,fromU:p.u,fromV:p.v};
    Object.assign(p,{action:throwing?'throwIn':cmd==='shot'?'kick':cmd,actionTime:throwing?.64:cmd==='shot'?.52:.42});
  }
  function commitKick(p){
    const pending=p.kick;
    if(!pending || match.tick<pending.until)return;
    p.kick=null;
    if(ball.owner===p.id && gap(p,ball)<1.42)launch(p,'shot',pending.power,pending);
  }
  function chase(p, point, run=false, guard=false) {
    const u=point.u-p.u,v=point.v-p.v,d=Math.hypot(u,v)||1;
    return {...controls,u:u/Math.max(1.1,d),v:v/Math.max(1.1,d),aimU:u/d,aimV:v/d,run,guard};
  }
  function face(c,p,point){
    const u=point.u-p.u,v=point.v-p.v,d=Math.hypot(u,v)||1;
    return {...c,aimU:u/d,aimV:v/d};
  }
  function distribution(p){
    let choice=null,best=-Infinity;
    for(const mate of players){
      const d=gap(p,mate);
      if(mate===p || mate.team!==p.team || mate.slot===4 || d<2 || d>27)continue;
      const u=(mate.u-p.u)/d,v=(mate.v-p.v)/d;
      let space=7,lane=2;
      for(const q of players){
        if(q.team===p.team)continue;
        space=Math.min(space,gap(mate,q));
        const ahead=(q.u-p.u)*u+(q.v-p.v)*v;
        if(ahead>.3 && ahead<d)lane=Math.min(lane,Math.abs((q.v-p.v)*u-(q.u-p.u)*v));
      }
      if(lane<.60 || space<1.1)continue;
      const score=space+lane*.65-d*.15+(mate.u-p.u)*attack(p.team)*.055;
      if(score>best){choice=mate;best=score;}
    }
    return choice;
  }
  function assignPressure(holder){
    const owner=holder?.id??null, possessionChanged=owner!==pressureOwner;
    pressureOwner=owner;
    const lead=holder?.handBall>0?0:ball.y>.62?clamp((ball.dy+Math.sqrt(ball.dy**2+19.62*(ball.y-.62)))/9.81,.09,.56):.16;
    pressurePoint={u:clamp(ball.u+ball.du*lead,-target.end+.3,target.end-.3),v:clamp(ball.v+ball.dv*lead,-target.side+.25,target.side-.25)};
    for(const team of [0,1]){
      const last=pressing[team], sign=attack(team);
      pressing[team]=covering[team]=null;
      if(holder?.team===team)continue;
      let best=Infinity,coverDistance=Infinity;
      for(const p of players){
        if(p.team!==team || p.slot===4 || p.slide)continue;
        const d=gap(p,pressurePoint);
        if(p.user!==null && (d>1.6 || !p.input.pass && Math.hypot(p.input.u,p.input.v)<.2))continue;
        const speed=d>.01?((pressurePoint.u-p.u)*p.du+(pressurePoint.v-p.v)*p.dv)/d:0;
        const behind=holder && (p.u-holder.u)*holder.aimU+(p.v-holder.v)*holder.aimV<-.3;
        const cost=d-speed*.20+(behind?.85:0)-(last===p && !possessionChanged?1.10:0);
        if(cost<best){pressing[team]=p;best=cost;}
      }
      const press=pressing[team];
      if(press && (press!==last || possessionChanged))press.pressSide=0;
      if(!holder || sign*pressurePoint.u>1)continue;
      for(const p of players){
        if(p.team!==team || p.slot===4 || p.user!==null || p===press)continue;
        const d=gap(p,{u:pressurePoint.u-sign*4.4,v:pressurePoint.v*.72});
        if(d<coverDistance){covering[team]=p;coverDistance=d;}
      }
    }
  }
  function pressureInput(p,holder){
    const d=gap(p,ball);
    if(!holder)return face(chase(p,pressurePoint,d>3.4),p,ball);
    if(holder.handBall>0)return face(chase(p,{u:holder.u+attack(holder.team)*4.1,v:holder.v*.72},false,true),p,ball);
    const {aimU:u,aimV:v}=holder;
    const behind=(p.u-holder.u)*u+(p.v-holder.v)*v;
    const lateral=(p.v-holder.v)*u-(p.u-holder.u)*v;
    if(behind<-.30 && Math.abs(lateral)<.80 && gap(p,holder)<3.8){
      // Use the carrier's shoulder as a waypoint when their body screens the ball.
      p.pressSide||=Math.sign(lateral)||Math.sign(-ball.v)||1;
      const shoulder={u:holder.u+u*.38-v*p.pressSide*1.06,v:holder.v+v*.38+u*p.pressSide*1.06};
      return face(chase(p,shoulder,d>2.25,d<1.75),p,ball);
    }
    const moving=chase(p,d<1.55?ball:pressurePoint,d>3.5,d<1.75);
    return {...face(moving,p,ball),pass:d<1.26 && behind>-.48};
  }
  function carryLane(p,sign,opponent,pressure){
    const ahead={u:sign*(target.end-3),v:p.v*.28+(p.slot%2?1:-1)*target.side*.16};
    if(!opponent || (pressure>2.65 && match.tick>=p.carryUntil))return ahead;
    if(match.tick>=p.carryUntil){
      const left=clamp(p.v-3.4,-target.side+.8,target.side-.8),right=clamp(p.v+3.4,-target.side+.8,target.side-.8);
      p.carrySide=Math.abs(right-opponent.v)>Math.abs(left-opponent.v)?1:-1;
      p.carryUntil=match.tick+28;
    }
    return {u:clamp(p.u+sign*3,-target.end+.9,target.end-.9),v:clamp(p.v+p.carrySide*3.2,-target.side+.8,target.side-.8)};
  }
  function soccerAI(p,holder){
    const sign=attack(p.team), own=holder?.team===p.team;
    if(holder===p){
      if(p.slot===4){
        const outlet=distribution(p);
        if(outlet && p.cooldown===0){p.call=outlet.id;return {...face(controls,p,outlet),pass:true};}
        return face(controls,p,{u:0,v:0});
      }
      if(p.call!==null)return {...face(controls,p,players[p.call]),pass:!p.previous.pass};
      const keeper=players[(1-p.team)*count+4];
      const nearGoal=sign*(sign*target.end-p.u)<Math.min(13,target.end*.64);
      let opponent=null,pressure=9;
      for(const q of players){
        if(q.team!==p.team && gap(q,p)<pressure){opponent=q;pressure=gap(q,p);}
      }
      const screened=opponent && pressure<1.55 && (opponent.u-p.u)*sign>.15 && Math.abs(opponent.v-p.v)<.72;
      if(nearGoal && (!screened || p.shotPlan)){
        p.shotPlan??={until:match.tick+Math.round((pressure<1.55?.23:.42)*60),
          v:Math.abs(keeper.v)>.28?-Math.sign(keeper.v)*target.goalWidth*.72:(p.v<0?1:-1)*target.goalWidth*.62};
        const shoot=match.tick<p.shotPlan.until;
        if(!shoot && !p.previous.shoot)p.shotPlan=null;
        return {...face({...controls,u:.24*sign},p,{u:sign*target.end,v:p.shotPlan?.v??0}),shoot};
      }
      p.shotPlan=null;
      const outlet=pressure<2.55 && p.cooldown===0 && distribution(p);
      if(outlet && gap(p,outlet)<20){
        p.call=outlet.id;return {...face(controls,p,outlet),pass:true};
      }
      return chase(p,carryLane(p,sign,opponent,pressure),pressure>1.9);
    }
    if(p.slot===4)return goalkeeperInput(p,holder);

    if(!own){
      if(pressing[p.team]===p)return pressureInput(p,holder);
      if(covering[p.team]===p){
        return face(chase(p,{u:clamp(pressurePoint.u-sign*4.4,-target.end+2,target.end-2),v:pressurePoint.v*.72},false,true),p,ball);
      }
      const mark=players[(1-p.team)*count+p.slot];
      const wide=p.slot%2?1:-1;
      const markV=mark.v*.65+ball.v*.12+wide*target.side*(p.slot<2?.25:.17);
      return face(chase(p,{u:clamp(mark.u-sign*2.8,-target.end+2,target.end-2),
        v:clamp(markV,-target.side+1,target.side-1)},false,true),p,ball);
    }
    const wide=p.slot%2?1:-1, lead=p.slot<2?6.5:-4.5;
    return face(chase(p,{u:clamp(holder.u+sign*lead,-target.end+3,target.end-3),
      v:wide*target.side*(p.slot<2?.66:.40)+holder.v*.17},gap(p,holder)>12),p,ball);
  }
  function shotAt(u){
    const distance=(u-ball.u)*Math.sign(ball.du), speed=Math.abs(ball.du);
    if(distance<=0 || speed<3)return null;
    const airborne=ball.y>radius+.03 || ball.dy>.1;
    const drag=airborne?.16:1.05, left=1-distance*drag/speed;
    if(left<=0)return null;
    const seconds=-Math.log(left)/drag;
    if(seconds>1.15)return null;
    const landing=(ball.dy+Math.sqrt(Math.max(0,ball.dy**2+19.62*(ball.y-radius))))/9.81;
    let y=airborne?ball.y+ball.dy*seconds-4.905*seconds**2:radius;
    if(airborne && seconds>landing){
      const bounce=seconds-landing;
      y=radius+Math.max(0,(9.81*landing-ball.dy)*.47*bounce-4.905*bounce**2);
    }
    return {seconds,v:ball.v+ball.dv*distance/speed+(airborne?ball.spin*seconds**2*.5:0),y};
  }
  function readKeeperShot(p){
    const sign=-attack(p.team),goal=sign*target.end, kicker=at(ball.last);
    if(ball.owner!==null || ball.du*sign<4.5 || kicker?.team===p.team && ['pass','lob','throwIn'].includes(ball.strikeKind))return null;
    const shot=shotAt(goal);
    if(!shot || Math.abs(shot.v)>target.goalWidth+.18 || shot.y>target.goalHeight+.16)return null;
    return shotAt(p.u) || shot;
  }
  function commitSave(p,shot){
    if(p.save || p.saveAttempt===ball.strikeTick || p.cooldown>0 || match.tick-ball.strikeTick<9 || shot.seconds>.34)return;
    const spread=shot.v-p.v, high=shot.y>1.23;
    if(Math.abs(spread)>2.25 || shot.y>2.48)return;
    const dive=Math.abs(spread)>.63;
    const action=dive?'keeperDive':high?'keeperHigh':'keeperCatch';
    const duration=dive?.79:high?.64:.55;
    p.saveAttempt=ball.strikeTick;
    p.save={v:shot.v,side:Math.sign(spread)*attack(p.team),high,dive,duration};
    Object.assign(p,{action,actionTime:duration,actionTick:match.tick,cooldown:duration});
  }
  function goalkeeperInput(p,holder){
    const sign=attack(p.team), line=-sign*target.end;
    const threat=ball.owner===null || holder?.team!==p.team;
    const depth=clamp((ball.u-line)*sign,0,25);
    p.keeperReady=threat && depth<17;
    const shot=readKeeperShot(p);
    if(shot)commitSave(p,shot);
    const centerV=ball.v*(.75-clamp(depth/38,0,.45));
    const trackV=shot && match.tick-ball.strikeTick>=8?shot.v:centerV;
    const targetV=clamp(trackV,-target.goalWidth+.22,target.goalWidth-.22);
    const targetU=line+sign*(ball.strikeKind==='penalty' && shot?.seconds<.55?.32:p.keeperReady?1.3:1.85);
    const slowLoose=threat && !holder && Math.hypot(ball.du,ball.dv)<2 && depth<4.1 && Math.abs(ball.v)<target.goalWidth;
    const point=slowLoose?ball:{u:targetU,v:targetV};
    return face(chase(p,point,slowLoose,Boolean(p.keeperReady&&!slowLoose)),p,{u:line+sign*12,v:ball.v*.25+p.v*.75});
  }
  function blockShot(old){
    if(ball.owner!==null)return false;
    for(const p of players){
      if(p.slot!==4 || !p.save || p.actionTime<.16 || ball.du*attack(p.team)>=0)continue;
      const side=-attack(p.team),plane=p.u-side*.2;
      if((old.u-plane)*side>.03 || (ball.u-plane)*side<0)continue;
      const fraction=clamp((plane-old.u)/(ball.u-old.u||1),0,1);
      const v=old.v+(ball.v-old.v)*fraction,y=old.y+(ball.y-old.y)*fraction;
      const offset=v-p.v, toward=offset*p.save.side*attack(p.team)>=-.12;
      const age=p.save.duration-p.actionTime;
      const extension=p.save.dive && toward?clamp((age-.047)/.18,0,1):0;
      const coverage=.55+extension*.79;
      const reachY=(p.save.high?(p.save.dive?1.72:2.20):1.45)+extension*(p.save.high?.66:.57);
      if(Math.abs(offset)>coverage || y>reachY)continue;
      const speed=Math.hypot(ball.du,ball.dv,ball.dy);
      if(Math.abs(offset)<.64 && y<1.65 && speed<19){
        take(p);p.handBall=8;
        if(!p.save.dive && !p.save.high){p.action='keeperCatch';p.actionTime=.55;}
        p.cooldown=Math.max(.78,p.actionTime);
      }else{
        Object.assign(ball,{u:plane-side*.08,v,y,du:-side*clamp(speed*.35,4,9),
          dv:(Math.sign(offset)||Math.sign(v)||1)*clamp(speed*.24,2.5,7),dy:y<.65?1.15:.75,
          last:p.id,flight:.25,spin:0,strikeKind:'save',strikeTick:match.tick});
      }
      ball.impact={kind:'save',force:.86,tick:match.tick};
      return true;
    }
    return false;
  }
  function passBasketball(p,mate){
    const distance=gap(p,mate),u=(mate.u-p.u)/(distance||1),v=(mate.v-p.v)/(distance||1);
    const screened=players.some(q=>{
      if(q.team===p.team)return false;
      const ahead=(q.u-p.u)*u+(q.v-p.v)*v;
      return ahead>.3 && ahead<distance-.65 && Math.abs((q.v-p.v)*u-(q.u-p.u)*v)<.8;
    });
    const cutting=gap(mate,{u:target.hoop,v:0})<3.5 && Math.hypot(mate.du,mate.dv)>1.8;
    const cmd=distance>3 && (screened || cutting)?'lob':'pass';
    p.call=mate.id;
    return {...face(controls,p,mate),[cmd]:!p.previous[cmd]};
  }
  function ai(p){
    const holder=at(ball.owner), own=holder?.team===p.team;
    if(!basketball)return soccerAI(p,holder);
    const goal={u:target.hoop,v:0};
    if(holder===p){
      if(p.delivery || p.jump>0)return controls;
      if(p.call!==null)return passBasketball(p,players[p.call]);
      if(!match.cleared){
        return chase(p,{u:Math.max(target.start+.55,target.hoop-target.arc-1.4),v:Math.sign(p.v)*target.side*.43},true);
      }
      const marker=players.filter(q=>q.team!==p.team).reduce((a,b)=>gap(p,a)<gap(p,b)?a:b);
      const space=gap(p,marker), distance=gap(p,goal);
      if(!p.shotPlan && space<1.85 && distance>2.5 && match.shotClock>2 && !p.catchPoint && p.cooldown===0){
        const outlet=distribution(p);
        if(outlet)return passBasketball(p,outlet);
      }
      if(p.shotPlan || distance<2.45 || distance<7.6 && space>2.15 || match.shotClock<2.1){
        if(!p.shotPlan){
          const error=Math.sin(match.tick*1.71+p.id)*(.045+Math.max(0,2-space)*.047);
          p.shotPlan={until:match.tick+Math.round(60*(shotTiming(distance)+error))};
        }
        const approach=distance<2.8?chase(p,goal):controls;
        return {...face(approach,p,goal),shoot:match.tick<p.shotPlan.until};
      }
      const side=p.v>marker.v?1:-1;
      if(space<1.9)p.nextHand=(marker.v-p.v)*p.aimU-(marker.u-p.u)*p.aimV>0?-1:1;
      return face(chase(p,{u:target.hoop-.8,v:side*(space<1.8?2.1:.65)},true),p,goal);
    }
    if(!holder){
      const lead=clamp((ball.dy+Math.sqrt(ball.dy**2+19.62*Math.max(0,ball.y-1.8)))/9.81,.09,.65);
      const landing={u:clamp(ball.u+ball.du*lead,target.start+.5,target.end-.5),v:clamp(ball.v+ball.dv*lead,-target.side+.4,target.side-.4)};
      const c=face(chase(p,landing,gap(p,landing)>2.3),p,ball);
      c.shoot=ball.dy<0 && ball.y>1.65 && ball.y<3.15 && gap(p,landing)<1.1;
      return c;
    }
    if(own){
      // Keep the starting wings apart instead of crossing through the shooter.
      const wing=(p.slot-holder.slot+count)%count===1?-1:1;
      const cut=Math.floor(match.tick/140+holder.id)%2===Number(wing>0) && Math.abs(holder.v)>1.4 && holder.v*wing<0;
      const point={u:cut?target.hoop-1.6:clamp(holder.u+1.2,target.start+.8,target.hoop-2.5),v:wing*(cut?1.4:target.side*.76)};
      return face(chase(p,point,cut && gap(p,point)>2.7),p,holder);
    }
    const mark=players[opposite(p.team)*count+p.slot], onBall=mark===holder;
    const d=gap(p,mark),rimDistance=gap(mark,goal)||1;
    const cushion=onBall?(mark.charge?.62:1.12):Math.min(2.1,rimDistance*.4);
    const point={u:mark.u+(goal.u-mark.u)/rimDistance*cushion,v:mark.v-mark.v/rimDistance*cushion};
    const c=face(chase(p,point,d>3.2,d<3.2),p,ball);
    c.shoot=onBall && d<1.85 && (holder.delivery?.kind==='layup' || holder.charge>shotTiming(rimDistance)-.10);
    c.pass=onBall && !holder.charge && gap(p,ball)<1.12 && (match.tick+p.id*13)%51<5;
    return c;
  }
  function foul(p,holder){
    const sign=attack(holder.team),depth=target.end-sign*holder.u;
    const penalty=depth<=target.penaltyDepth && Math.abs(holder.v)<=target.penaltyWidth;
    p.cooldown=1;
    if(penalty)check(holder.team,'Penalty',{u:sign*(target.end-target.penaltySpot),v:0},'penalty');
    else check(holder.team,'Free kick',{u:holder.u,v:holder.v},'freeKick');
  }
  function startSlide(p){
    const speed=Math.max(3.5,Math.hypot(p.du,p.dv));
    if(speed>0 && p.du*p.aimU+p.dv*p.aimV<-.4)return;
    p.slide={u:p.aimU,v:p.aimV,speed,time:.5,hit:false};
    Object.assign(p,{action:'slide',actionTime:.68,actionTick:match.tick,cooldown:.98});
  }
  function slideContact(p){
    const slide=p.slide,holder=at(ball.owner);
    if(!slide || slide.hit || slide.time<.09 || holder?.team===p.team || holder?.handBall>0)return;
    const foot={u:p.u+slide.u*.64,v:p.v+slide.v*.64};
    const canTouch=gap(foot,ball)<.62 && ball.y<.39;
    const body=holder && gap(foot,holder)<.66;
    if(!canTouch && !body)return;
    slide.hit=true;
    if(holder){
      const behind=(p.u-holder.u)*holder.aimU+(p.v-holder.v)*holder.aimV;
      if(!canTouch || body && behind<-.35){foul(p,holder);return;}
    }
    Object.assign(ball,{owner:null,last:p.id,tackled:holder?.id??null,flight:.14,du:slide.u*7.1,dv:slide.v*7.1,dy:.52,spin:0,
      strikeKind:'tackle',strikeTick:match.tick});
  }
  function defend(p, holder){
    const contact=ball,d=gap(p,holder),touch=gap(p,contact);
    if(d<.02 || touch>1.26 || p.cooldown>0 || holder.handBall>0 || match.tick<protectedUntil)return;
    const toward=((contact.u-p.u)*p.aimU+(contact.v-p.v)*p.aimV)/(touch||1);
    if(toward<(basketball?.32:-.04) && touch>.38)return;
    const facing=((p.u-holder.u)*holder.aimU+(p.v-holder.v)*holder.aimV)/d;
    if(!basketball && facing<-.5 && Math.hypot(p.du,p.dv)>4.8){
      foul(p,holder);return;
    }
    if(facing<-.43 && holder.previous.guard)return;
    p.cooldown=.57;p.action=basketball?'steal':'tackle';p.actionTime=basketball?hoopActions.steal.duration:.39;p.actionTick=match.tick;
    if(basketball){
      if(holder.delivery || holder.gather || touch>(holder.jockey?.64:.94) || ball.y>1.16 || facing<-.55)return;
      ball.owner=null;ball.last=p.id;ball.tackled=holder.id;ball.flight=.17;
      ball.strikeKind='steal';ball.strikeTick=match.tick;
      ball.du=p.aimU*2.3;ball.dv=p.aimV*2.3;ball.dy=.65;
      return;
    }
    if(touch<.85 && toward>.20){take(p);return;}
    // A stretched tackle pokes the ball free instead of instantly switching possession.
    ball.owner=null;ball.last=p.id;ball.tackled=holder.id;ball.flight=.15;ball.strikeKind='tackle';ball.strikeTick=match.tick;
    ball.du=(ball.u-p.u)/(touch||1)*4.2;ball.dv=(ball.v-p.v)/(touch||1)*4.2;ball.dy=.35;
  }
  function stepPlayer(p,dt,input=p.user===null?ai(p):p.input){
    const held=at(ball.owner)===p;
    const {u,v}=input,n=Math.max(1,Math.hypot(u,v));
    const aim=Math.hypot(input.aimU,input.aimV);
    const move=Math.hypot(u,v);
    const facesHoop=basketball && held && (p.gather || input.shoot || ['release','layup'].includes(p.delivery?.kind));
    if(facesHoop || aim>.18 || move>.15){
      const goal=facesHoop?Math.atan2(-p.v,target.hoop-p.u):aim>.18?Math.atan2(input.aimV,input.aimU):Math.atan2(v,u);
      const facing=Math.atan2(p.aimV,p.aimU);
      const limit=dt*(held?8.5:11),heading=facing+clamp(turn(facing,goal),-limit,limit);
      p.aimU=Math.cos(heading);p.aimV=Math.sin(heading);
    }
    if(basketball)p.jockey=Boolean(input.guard);
    if(!basketball){
      p.plant=Math.max(0,p.plant-dt);
      p.touchTime=Math.max(0,p.touchTime-dt);p.jockey=Boolean(input.guard);
      if(p.save && p.actionTime<=0)p.save=null;
      if(held && p.handBall>0){
        p.handBall=Math.max(0,p.handBall-dt);
        if(p.handBall===0){
          const end=-attack(p.team)*target.end;
          check(opposite(p.team),'Corner',{u:end-Math.sign(end)*.19,v:Math.sign(p.v||1)*(target.side-.22)},'corner');
          return;
        }
      }
      else if(!held)p.handBall=0;
      if(!held && input.slide && !p.previous.slide && p.cooldown===0)startSlide(p);
      if(p.slot===4 && p.user!==null){
        p.keeperReady=input.guard;
        const shot=input.guard&&readKeeperShot(p);
        if(shot)commitSave(p,shot);
      }
    }
    const airborne=basketball && p.jump>0;
    const sprint=input.run && move>.18 && !p.winded && !input.guard && !p.delivery && !airborne && !(basketball && held && input.shoot);
    p.sprinting=Boolean(sprint);
    p.energy=clamp(p.energy+dt*(sprint?-.16:move>.18?.115:.19),0,1);
    if(p.energy<=.035)p.winded=true;
    else if(p.energy>=.34)p.winded=false;
    const maxSpeed=input.guard?2.55:sprint?(held?6.45:7.25):(held?3.7:4.55);
    const acceleration=basketball?(move>.01?12:20):(move>.01?10.4:15.6);
    let slowed=(p.plant>0 || p.handBall>0)?.56:1;
    if(basketball && (p.gather || p.delivery)){
      // A driver gets two approach steps. Once the ball is set, keep the
      // pivot foot planted even if movement and shoot stay held.
      slowed=p.delivery?.kind==='layup'?.72:p.gather?(p.driveGather && p.charge<.38?.82:0):0;
    }
    const saveAge=p.save?p.save.duration-p.actionTime:0;
    const diveSpeed=p.save?.dive && saveAge<.43?clamp((p.save.v-p.v)*8,-4.9,4.9):0;
    const slide=p.slide;
    const glide=slide?slide.speed*clamp(slide.time/.5,.09,1):0;
    const dvU=(slide?slide.u*glide:p.save?0:maxSpeed*u/n*slowed)-p.du;
    const dvV=(slide?slide.v*glide:p.save?diveSpeed:maxSpeed*v/n*slowed)-p.dv,dv=Math.hypot(dvU,dvV);
    const accel=slide?29:p.save?25:acceleration;
    const mix=airborne?0:Math.min(1,accel*dt/(dv||1));
    p.du+=dvU*mix;p.dv+=dvV*mix;
    const end=practice?court.length*.5-.14:target.end-.35;
    const side=practice?court.width*.5-.14:target.side-.30;
    p.u=clamp(p.u+p.du*dt,basketball?target.start+.35:-end,end);
    p.v=clamp(p.v+p.dv*dt,-side,side);
    if(p.handBall>0){
      const sign=attack(p.team);
      p.u=sign*clamp(p.u*sign,-target.end+.35,-target.end+target.penaltyDepth-.45);
      p.v=clamp(p.v,-target.penaltyWidth+.45,target.penaltyWidth-.45);
    }
    p.cooldown=Math.max(0,p.cooldown-dt);p.actionTime=Math.max(0,p.actionTime-dt);p.jump=Math.max(0,p.jump-dt);
    if(slide){
      slideContact(p);slide.time-=dt;
      if(slide.time<=0)p.slide=null;
      p.previous=input;
      return;
    }
    if(p.kick){commitKick(p);p.previous=input;return;}
    if(basketball && held){
      if(p.catchPoint && p.actionTime===0)p.catchPoint=null;
      if(p.delivery){
        const {kind,power}=p.delivery, timing=hoopActions[kind];
        if(timing.duration-p.actionTime+1e-7>=timing.release){
          placeBasketball(p,ball);launch(p,kind==='release'||kind==='layup'?'shot':kind,power);
        }
      }else{
        if(input.shoot && !p.previous.shoot && !p.gather && !airborne){
          p.gather=carriedBasketball(p);p.shotSpeed=Math.hypot(p.du,p.dv);p.catchPoint=null;
          const distance=gap(p,{u:target.hoop,v:0});
          const towardRim=(p.du*(target.hoop-p.u)-p.dv*p.v)/(distance||1);
          p.driveGather=distance<4.8 && towardRim>1.25;
        }
        if(input.shoot && p.gather)p.charge=Math.min(1,p.charge+dt);
        if(!input.shoot && p.gather){gatherBasketball(p,'shot');p.charge=0;}
        else if(!p.gather && p.cooldown===0){
          if(input.pass && !p.previous.pass)gatherBasketball(p,'pass');
          else if(input.lob && !p.previous.lob)gatherBasketball(p,'lob');
          else if(input.crossover && !p.previous.crossover)p.nextHand=-p.dribbleHand;
        }
      }
      p.previous=input;return;
    }
    if(held && input.shoot)p.charge=Math.min(1,p.charge+dt);
    if(held && p.cooldown===0 && (p.handBall>0 || gap(p,ball)<1.4)){
      if(!input.shoot && p.previous.shoot && p.charge>.012){
        if(p.handBall>0)launch(p,'shot',Math.max(.14,p.charge));
        else windUp(p,Math.max(.14,p.charge));
      }
      else if(input.pass && !p.previous.pass)launch(p,'pass',0);
      else if(input.lob && !p.previous.lob)launch(p,'lob',0);
    }else if(!held){
      if(basketball && input.shoot && !p.previous.shoot && p.cooldown===0){
        p.jump=jumpDuration;p.jumpHeight=.53;p.action='jump';p.actionTime=hoopActions.jump.duration;p.cooldown=.65;
      }
      if(input.pass && (!p.previous.pass || !basketball && p.user===null)){
        const holder=at(ball.owner);
        if(holder?.team===opposite(p.team))defend(p,holder);
        else if(holder?.user===null && p.user!==null && gap(p,holder)<18)holder.call=p.id;
      }
    }
    if(!input.shoot || !held)p.charge=0;
    p.previous=input;
  }
  function separate(){
    const spacing=basketball?.61:.73;
    for(let i=0;i<players.length;i++)for(let j=0;j<i;j++){
      const a=players[i],b=players[j],d=gap(a,b);
      if(d>=spacing)continue;
      const nx=d<1e-5?-a.aimV:(a.u-b.u)/d,nz=d<1e-5?a.aimU:(a.v-b.v)/d;
      const split=(spacing-d)*.5;
      const closing=basketball?0:Math.max(0,-((a.du-b.du)*nx+(a.dv-b.dv)*nz))*.5;
      for(const [p,k] of [[a,1],[b,-1]]){
        p.u=clamp(p.u+nx*split*k,basketball?target.start+.35:-target.end+.35,target.end-.35);
        p.v=clamp(p.v+nz*split*k,-target.side+.30,target.side-.30);
        p.du+=nx*closing*k;p.dv+=nz*closing*k;
      }
    }
  }
  function ballStep(dt){
    const holder=at(ball.owner);
    if(holder && basketball){
      if(!holder.gather && !holder.delivery && !holder.catchPoint){
        const phase=holder.dribblePhase;
        holder.dribblePhase+=dt*dribbleRate(holder);
        if(holder.dribblePhase>=1){
          holder.dribblePhase-=1;holder.dribbleFrom=holder.dribbleHand;
        }
        if(holder.dribblePhase<.18)holder.dribbleHand=holder.nextHand;
        if(phase<.5 && holder.dribblePhase>=.5)
          ball.impact={kind:'bounce',force:.46+Math.hypot(holder.du,holder.dv)*.045,tick:match.tick};
      }
      const {u,v,y}=ball;
      setCarriedBall(holder);
      ball.du=(ball.u-u)/dt;ball.dv=(ball.v-v)/dt;ball.dy=(ball.y-y)/dt;
      if(beyondArc(holder))match.cleared=true;
      return;
    }
    if(holder?.handBall>0){
      ball.u=holder.u+holder.aimU*.37;ball.v=holder.v+holder.aimV*.37;ball.y=.96;
      return;
    }
    if(holder){
      ball.y=radius;ball.dy=0;
      dribble(holder,dt);
    }
    const old={u:ball.u,y:ball.y,v:ball.v};
    const air=ball.y>radius+.01 || ball.dy>.08;
    ball.flight=Math.max(0,ball.flight-dt);
    const drag=Math.exp(-(air?.16:basketball?2.1:1.05)*dt);
    ball.du*=drag;ball.dv*=drag;
    if(air){ball.dv+=ball.spin*dt;ball.dy-=9.81*dt;}
    ball.u+=ball.du*dt;ball.v+=ball.dv*dt;ball.y+=ball.dy*dt;
    if(ball.y<radius){
      ball.y=radius;
      if(basketball)ball.shot=0;
      if(ball.dy< -1.1)ball.impact={kind:'bounce',force:Math.min(1,-ball.dy/7),tick:match.tick};
      ball.dy=Math.abs(ball.dy)>1.15?-ball.dy*(basketball?.73:.47):0;
      ball.du*=basketball?.84:.91;ball.dv*=basketball?.84:.91;
      if(ball.dy===0)ball.spin=0;
    }
    const last=at(ball.last);
    if(basketball){
      if(ball.shot && ball.dy>0 && ball.y<3.05){
        for(const p of players){
          const lift=jumpLift(p);
          if(!last || p.team===last.team || lift<.14 || Math.abs(ball.y-(2.04+lift))>.22)continue;
          const hand={u:p.u+p.aimU*.34,v:p.v+p.aimV*.34};
          if(gap(hand,ball)>.37)continue;
          Object.assign(ball,{shot:0,du:p.aimU*3.8,dv:p.aimV*3.8,dy:.85,last:p.id,tackled:last.id,flight:.18,
            strikeKind:'block',strikeTick:match.tick,impact:{kind:'contact',force:.82,tick:match.tick}});
          return;
        }
      }
      if(old.y>=RIM_HEIGHT && ball.y<RIM_HEIGHT && ball.shot && last){
        const a=(old.y-RIM_HEIGHT)/(old.y-ball.y), u=old.u+(ball.u-old.u)*a,v=old.v+(ball.v-old.v)*a;
        const ring=Math.hypot(u-target.hoop,v);
        if(ring<RIM_INSIDE-radius){score(last.team,ball.shot);return;}
        const contact=radius+RIM_STEEL;
        if(ring<RIM_INSIDE+RIM_STEEL+contact){
          const radial=clamp((ring-RIM_INSIDE-RIM_STEEL)/contact,-.9,.9), ny=Math.sqrt(1-radial*radial);
          const nu=radial*(u-target.hoop)/ring,nv=radial*v/ring;
          const impulse=Math.max(0,-1.56*(ball.du*nu+ball.dv*nv+ball.dy*ny));
          ball.du=ball.du*.73+impulse*nu;ball.dv=ball.dv*.73+impulse*nv;
          ball.y=RIM_HEIGHT-RIM_STEEL+contact*ny;ball.dy=Math.max(.6,ball.dy+impulse*ny);
          ball.impact={kind:'rim',force:.8,tick:match.tick};match.shotClock=12;
        }
      }
      const board=target.board-radius;
      if(old.u<board && ball.u>=board && ball.y>BOARD_BOTTOM-radius && ball.y<BOARD_TOP+radius && Math.abs(ball.v)<BOARD_HALF+radius){
        ball.u=board-(ball.u-board)*.64;ball.du*=-.64;
        ball.impact={kind:'board',force:.76,tick:match.tick};
      }
      if(ball.u<target.start-radius || ball.u>target.end+radius || Math.abs(ball.v)>target.side+radius){
        check(opposite(last?.team??match.possession),'Out of bounds');return;
      }
    }else{
      if(blockShot(old))return;
      const face=target.end-radius;
      if(Math.abs(ball.u)>=face && Math.abs(old.u)<face){
        const sign=Math.sign(ball.u), f=clamp((sign*face-old.u)/(ball.u-old.u),0,1);
        const v=old.v+(ball.v-old.v)*f,y=old.y+(ball.y-old.y)*f;
        const post=Math.abs(Math.abs(v)-target.goalWidth)<radius+.055 && y<=target.goalHeight+radius;
        const bar=Math.abs(y-target.goalHeight)<radius+.055 && Math.abs(v)<target.goalWidth+radius;
        if(post || bar){
          ball.impact={kind:'rim',force:.8,tick:match.tick};
          ball.u=sign*face;ball.du*=-.65;
          if(post)ball.dv+=(Math.abs(v)-target.goalWidth)*Math.sign(v)*16;
          if(bar)ball.dy=-Math.abs(ball.dy)*.65;
        }
      }
      if(practice){containPracticeBall(old);return;}
      if(Math.abs(ball.u)>target.end+radius){
        const f=clamp((Math.sign(ball.u)*(target.end+radius)-old.u)/(ball.u-old.u||1),0,1);
        const v=old.v+(ball.v-old.v)*f,y=old.y+(ball.y-old.y)*f;
        const directThrow=ball.strikeKind==='throwIn' || ball.strikeKind==='keeperThrow';
        if(Math.abs(v)<target.goalWidth-radius && y<target.goalHeight-radius && !directThrow){
          score(ball.u>0?0:1,1);return;
        }
        const defending=ball.u>0?1:0, corner=defending===last?.team;
        const side=Math.sign(v||1),end=Math.sign(ball.u);
        check(corner?opposite(defending):defending,corner?'Corner':'Goal kick',
          {u:end*(target.end-(corner?.19:Math.min(6,target.end*.22))),v:corner?side*(target.side-.22):clamp(v,-3,3)},corner?'corner':'goalKick');
        return;
      }
      if(Math.abs(ball.v)>target.side+radius){
        check(opposite(last?.team??match.possession),'Throw-in',
          {u:clamp(ball.u,-target.end+.55,target.end-.55),v:Math.sign(ball.v)*target.side},'throwIn');return;
      }
    }
    if(ball.owner!==null)return;
    let near=null, reach=basketball?.77:.63;
    for(const p of players){
      if(ball.y>(basketball?(p.jump>0?2.04+jumpLift(p):1.81):.62) || ball.flight>0 && (p===last || p.id===ball.tackled))continue;
      if(basketball && p.jump>0 && ball.y<jumpLift(p)+.48)continue;
      if(basketball && ball.shot && ball.dy>0)continue;
      const d=gap(p,ball);
      if(!basketball && p.save)continue;
      if(d<reach){near=p;reach=d;}
    }
    if(near)take(near,basketball?(['shot','layup','block'].includes(ball.strikeKind)?'rebound':'catch'):null);
  }
  function step(dt){
    match.tick++;
    if(throughNet){
      ball.dy-=9.81*dt;ball.y=Math.max(radius,ball.y+ball.dy*dt);
      if(ball.y===radius){ball.dy=0;throughNet=false;}
    }
    if(match.phase==='restart'){
      for(const p of players){p.actionTime=Math.max(0,p.actionTime-dt);p.jump=Math.max(0,p.jump-dt);}
      delay-=dt;if(delay<=0)resume();return;
    }
    if(match.phase==='setPiece'){setPieceStep(dt);return;}
    if(match.phase!=='play')return;
    match.remaining=Math.max(0,match.remaining-dt);
    if(basketball)match.shotClock=Math.max(0,match.shotClock-dt);
    if(!basketball)assignPressure(at(ball.owner));
    for(const p of players){
      stepPlayer(p,dt);
      if(match.phase!=='play')return;
    }
    separate();ballStep(dt);
    if(match.remaining===0)finish();
    else if(basketball && match.shotClock<=0 && match.phase==='play' && !ball.shot)
      check(opposite(match.possession),'Shot clock');
  }

  function containPracticeBall(old){
    const intoGoal=ball.u>target.end+radius && Math.abs(ball.v)<target.goalWidth-radius && ball.y<target.goalHeight-radius;
    if(intoGoal && old.u<=target.end+radius && ball.strikeKind==='shot')
      ball.impact={kind:'score',force:.72,tick:match.tick};
    const back=intoGoal?Math.min(court.length*.495,target.end+1.6):court.length*.5;
    if(ball.u>back-radius){ball.u=back-radius;ball.du=-Math.abs(ball.du)*.16;ball.dv*=.38;ball.dy*=.4;}
    if(ball.u<radius-court.length*.5){ball.u=radius-court.length*.5;ball.du=Math.abs(ball.du)*.16;ball.dv*=.38;}
    const edge=court.width*.5-radius;
    if(Math.abs(ball.v)>edge){ball.v=Math.sign(ball.v)*edge;ball.dv*=-.18;ball.du*=.65;}
  }

  function drill(){
    const [first,second,keeper]=players;
    // Alternate finishes across the goal, with an occasional effort just wide.
    const attempts=[
      [8,.06,.27,.05], [10,-.34,.6,.86], [12,.4,.73,-.87], [7.2,-.23,.31,-.66],
      [11,.28,.67,1.16], [8.6,-.36,.43,.82], [10.5,.24,.53,-.72], [13,-.44,.78,.86],
    ];
    const attempt=(index,placed)=>{
      const [distance,wide,power,aim]=attempts[index%attempts.length];
      const point=placed??{u:target.end-Math.min(distance,target.end+1),v:target.side*wide};
      const goal={u:target.end,v:target.goalWidth*aim};
      const dir=face(controls,point,goal);
      return {point,goal,power,runUp:{u:point.u-dir.aimU*2.6,v:point.v-dir.aimV*2.6}};
    };
    let index=0,shot=attempt(0),next=attempt(1),shooter=first,partner=second,phase='ready',age=.45;
    let placement=next,gripStart=null,lastNudge=-60;
    match.hand=null;
    Object.assign(ball,shot.point);
    Object.assign(first,shot.runUp);
    Object.assign(second,next.runUp);
    const advancePhase=nextPhase=>{phase=nextPhase;age=0;};
    const stationary=(p,point)=>face(controls,p,point);
    const soften=n=>{const t=clamp(n,0,1);return t*t*(3-2*t);};
    function carry(from,lift){
      const u=shooter.u+shooter.aimU*.36,v=shooter.v+shooter.aimV*.36;
      const height=shooter.carryHeight??.94;
      Object.assign(ball,{u:from.u+(u-from.u)*lift,v:from.v+(v-from.v)*lift,y:radius+(height-radius)*lift,du:0,dv:0,dy:0});
    }
    function resumeShots(){
      const placed={u:ball.u,v:ball.v};
      match.hand=null;shooter.practicePose=null;
      Object.assign(ball,{owner:null,du:0,dv:0,dy:0,y:radius,spin:0});
      if(placement===next){
        [shooter,partner]=[partner,shooter];
        shot=attempt(++index,placed);next=attempt(index+1);
      }else shot=attempt(index,placed);
      advancePhase('ready');
    }
    function visitorTouch(visitor, progress, dt){
      const held=phase==='returnHand' || phase==='collect' && age>=.38 || phase==='place' && age<.51;
      if(!visitor || match.tick-lastNudge<13 || ball.y>.32 || held || keeper.handBall>0)return;
      const {from,to,seconds}=visitor,du=to.u-from.u,dv=to.v-from.v,pace=Math.hypot(du,dv)/seconds;
      if(pace<.55 || pace>10)return;
      const t=clamp(progress,0,1),start=Math.max(0,t-dt/seconds);
      const relU=ball.u-from.u-du*start,relV=ball.v-from.v-dv*start;
      const stepU=du*(t-start),stepV=dv*(t-start);
      const contact=clamp((relU*stepU+relV*stepV)/(stepU**2+stepV**2||1),0,1);
      const sideU=relU-stepU*contact,sideV=relV-stepV*contact;
      const edge=Math.hypot(sideU,sideV);
      if(edge>.46 || relU*du+relV*dv<0 || (ball.du*du+ball.dv*dv)/Math.hypot(du,dv)>pace+.3)return;
      const aimU=du/(pace*seconds),aimV=dv/(pace*seconds),push=clamp(pace*1.03,1.1,7.3);
      lastNudge=match.tick;
      Object.assign(ball,{owner:null,last:null,flight:.08,spin:0,du:aimU*push+sideU*2,dv:aimV*push+sideV*2,
        dy:Math.max(ball.dy,.38+pace*.11),strikeKind:'visitorTouch',strikeTick:match.tick,
        impact:{kind:'contact',force:Math.min(.8,.22+pace*.1),tick:match.tick}});
      if(phase==='ready'||phase==='approach'||phase==='strike')placement=shot;
      shooter.kick=null;shooter.practicePose=null;match.hand=null;
      advancePhase('recover');
    }
    match.advance=(seconds,visitor)=>{
      const frame=clamp(seconds,0,.25);
      accumulator+=frame;
      while(accumulator>=PICKUP_STEP){
        accumulator-=PICKUP_STEP;match.tick++;age+=PICKUP_STEP;
        const dt=PICKUP_STEP;
        const holder=at(ball.owner);
        const keeperInput=phase==='caught'?stationary(keeper,shooter):goalkeeperInput(keeper,holder);
        const tracking=phase==='ready'||phase==='approach'?ball:placement.point;
        let motion=stationary(shooter,ball);
        if(phase==='ready')motion=face(chase(shooter,shot.runUp),shooter,ball);
        if(phase==='approach')motion=face(chase(shooter,shot.point),shooter,shot.goal);
        if(phase==='recover')motion=chase(shooter,ball,gap(shooter,ball)>4);
        if(phase==='control'||phase==='place')motion=stationary(shooter,placement.point);
        if(phase==='returnHand'||phase==='returnFoot')motion=chase(shooter,placement.point);
        stepPlayer(keeper,dt,keeperInput);
        stepPlayer(partner,dt,face(chase(partner,next.runUp),partner,tracking));
        stepPlayer(shooter,dt,motion);
        if(phase==='ready' && age>.42+(index%3)*.27 && gap(shooter,shot.runUp)<.37)advancePhase('approach');
        else if(phase==='approach' && gap(shooter,ball)<.84){
          placement=next;
          take(shooter);windUp(shooter,shot.power);advancePhase('strike');
        }else if(phase==='strike' && ball.owner===null)advancePhase('flight');
        if(phase==='flight'||phase==='caught'||phase==='recover'||phase==='returnFoot')ballStep(dt);
        if(phase==='flight'){
          if(ball.owner===keeper.id)advancePhase('caught');
          else if((age>.7 && ball.y<.35 && Math.hypot(ball.du,ball.dv)<2) || age>2.4)advancePhase('recover');
        }else if(phase==='caught' && age>1 && keeper.actionTime===0){
          keeper.call=shooter.id;
          launch(keeper,'pass',0);advancePhase('recover');
        }else if(phase==='recover' && gap(shooter,ball)<.58 && ball.y<.21 && Math.hypot(ball.du,ball.dv)<1.9){
          ball.du=ball.dv=ball.dy=0;
          if((index%3!==0 && ball.u<target.end-.75) || gap(ball,placement.point)<1.8)advancePhase('control');
          else{
            gripStart={u:ball.u,v:ball.v};
            match.hand={player:shooter.id,weight:0};advancePhase('collect');
          }
        }else if(phase==='control'){
          shooter.practicePose={clip:'soccerTouchRight',time:age};
          if(age>.23){shooter.practicePose=null;take(shooter);advancePhase('returnFoot');}
        }else if(phase==='returnFoot'){
          if(ball.owner===null)advancePhase('recover');
          else if(gap(shooter,placement.point)<.9 && gap(ball,placement.point)<1.05)resumeShots();
        }else if(phase==='collect'){
          shooter.practicePose={clip:'soccerPracticeCollect',time:age};
          match.hand.weight=soften((age-.06)/.30);
          if(age>.38)carry(gripStart,soften((age-.38)/.48));
          if(age>.88){shooter.practicePose=null;advancePhase('returnHand');}
        }else if(phase==='returnHand'){
          carry(placement.point,1);
          if(gap(shooter,placement.point)<.53)advancePhase('place');
        }else if(phase==='place'){
          shooter.practicePose={clip:'soccerPracticeCollect',time:Math.max(0,.88-age)};
          carry(placement.point,1-soften(age/.51));
          match.hand.weight=1-soften((age-.49)/.33);
          if(age>.88)resumeShots();
        }
        visitorTouch(visitor,(frame-accumulator)/frame,dt);
      }
    };
    return match;
  }

  function addPlayer(team,slot){players.push({id:players.length,team,slot,user:null,input:controls,previous:controls});}
  if(practice){addPlayer(0,0);addPlayer(0,1);addPlayer(1,4);}
  else for(let team=0;team<2;team++)for(let slot=0;slot<count;slot++)addPlayer(team,slot);
  placePlayers(0);
  if(practice)return drill();
  match.join=user=>{
    const present=players.find(p=>p.user===user);
    if(present)return present.id;
    const first=players.filter(p=>p.team===0 && p.user!==null).length;
    const second=players.filter(p=>p.team===1 && p.user!==null).length;
    const vacant=players.find(p=>p.team===Number(first>second) && p.user===null);
    if(!vacant)return null;
    Object.assign(vacant,{user,input:controls,previous:controls});
    if(basketball)Object.assign(vacant,{gather:null,charge:0,shotPlan:null});
    return vacant.id;
  };
  match.leave=user=>{
    const p=players.find(q=>q.user===user);
    if(p){
      Object.assign(p,{user:null,input:controls,previous:controls,charge:0});
      if(basketball)Object.assign(p,{gather:null,shotPlan:null});
    }
  };
  match.input=(id,input)=>{const player=players[id];if(player && player.user!==null)player.input=input;};
  match.start=()=>{if(match.phase!=='ready' && match.phase!=='finished')return;
    if(match.phase==='finished')nextPossession=opposite(nextPossession);
    match.score=[0,0];match.remaining=basketball?300:360;match.winner=null;
    for(const p of players){p.energy=1;p.winded=false;}
    check(nextPossession,basketball?'Check ball':'Kickoff');
    setCarriedBall(kickoff(nextPossession));
  };
  match.advance=seconds=>{
    accumulator+=Math.min(.25,Math.max(0,seconds));
    while(accumulator>=PICKUP_STEP){accumulator-=PICKUP_STEP;step(PICKUP_STEP);}
  };
  match.snapshot=()=>{
    const {tick,phase,event,score,remaining,shotClock,possession,cleared,winner,setPiece}=match;
    return {tick,phase,event,score:[...score],remaining,shotClock,possession,cleared,winner,setPiece,ball:{...ball},
      players:players.map(({input,previous,...p})=>p)};
  };
  return match;
}
