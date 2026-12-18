import {DOOR,UPPER,GALLERY,TURN,HALF,RAIL,LOWER,WALL,hallSide,hallFloor,hallFlight,
  hallStart,hallRoute,moveInHall,hallShop} from './oculus-plan.js';
import {concourseCrowd} from './oculus-commuters.js';
import {clamp,worldPoint,localPoint} from './subway-space.js';

const streets=[
  {side:-1,street:true,title:'Greenwich Street',note:'Street exit · Memorial plaza'},
  {side:1,street:true,title:'Church Street',note:'Street exit · Fulton Street'}
];

export function createOculusWalk(portal,player,interaction,gates,now,shop=()=>null){
  const {hall,site,hallGate}=portal;
  const c=Math.cos(hall.angle),s=Math.sin(hall.angle);
  const q=hallGate
    ? {x:hallGate.side*(DOOR-.08),z:hallGate.z+clamp(localPoint(hall,player).z-hallGate.z,-.45,.45),deck:'floor'}
    : hallStart(portal,player);
  site?.visit(true,hall,gates);
  const crowd=concourseCrowd(hall,gates,now);
  let dest=null,path=[];
  function go(target){
    dest=target;
    path=target?hallRoute(q,target):[];
  }
  function walkOut(){go(dest?null:streets[hallSide(q)===1?1:0]);}
  function interact(){
    if(dest){go(null);return;}
    const store=shop();
    const rows=[...gates,...streets,...(store&&!store.closed?[hallShop]:[])].map(goal=>({
      name:goal.title,note:goal.note||goal.lines+'  ·  '+(goal.side<0?'West':'East')+' concourse',goal
    }));
    interaction.openList('Oculus · Wayfinding',rows,row=>go(row.goal),
      {message:'Walk to a connecting passage or street exit. Move to take over.'});
  }
  function steer(input,jumping){
    if(!dest)return input;
    if(input.jump || jumping || interaction.open || Math.hypot(input.moveX||0,input.moveZ||0)>.15){
      go(null);return input;
    }
    while(path.length && Math.hypot(path[0].x-q.x,path[0].z-q.z)<.22)path.shift();
    if(!path.length){go(null);return input;}
    const dx=path[0].x-q.x,dz=path[0].z-q.z,scale=1/Math.max(.31,Math.hypot(dx,dz));
    return {...input,moveX:(dx*c+dz*s)*scale,moveZ:(dz*c-dx*s)*scale,run:false,jog:false};
  }
  function walk(p,dt){
    const dx=(p.velocityX*c-p.velocityZ*s)*dt,dz=(p.velocityX*s+p.velocityZ*c)*dt;
    const store=shop();
    const out=moveInHall(q,dx,dz,gates,Boolean(store&&!store.closed));
    if(out?.shop)go(null);
    if(out?.street)q.x=out.street*(DOOR+.46);
    if(out?.gate)q.x=out.gate.side*DOOR;
    crowd.advance(dt,q);
    const pos=worldPoint(hall,q.x,hallFloor(hall,q),q.z);
    const speed=Math.min(Math.hypot(p.x-pos.x,p.z-pos.z)/dt,Math.hypot(p.velocityX,p.velocityZ));
    Object.assign(p,{x:pos.x,z:pos.z,speed});
    if(p.grounded)p.y=pos.y;
    return {floor:pos.y,out};
  }
  function follow(yaw,pitch,y){
    const eye=y+(hallFlight(hall,q)?.offset||0)+1.5;
    const a=yaw-hall.angle,dx=-Math.sin(a),dz=-Math.cos(a);
    // Stay clear of the backs of the stair flights, end walls and shop glass.
    let back=0;
    for(let i=1;i<=52;i++){
      const d=i*.08,x=Math.abs(q.x+d*dx),z=Math.abs(q.z+d*dz),h=eye+Math.sin(pitch)*d-hall.y;
      if(x>DOOR-.19 || z>WALL-.1)break;
      if(h<.22 || h<GALLERY+.22 && (q.deck==='gallery' || q.deck==='upper') && (x>TURN || z>RAIL))break;
      if(q.deck==='lower' && x>LOWER && x<TURN && z<HALF && h<(x-LOWER)*GALLERY/(TURN-LOWER)+.16)break;
      if(q.deck==='floor' && (z>=RAIL || x>=TURN) && h>GALLERY-.91)break;
      if(q.deck==='floor' && z<HALF+.23 && x>LOWER && x<TURN && h<(x-LOWER)*GALLERY/(TURN-LOWER)+.39)break;
      if(h>GALLERY && x>UPPER-.29 && z>HALF-.23)break;
      if(h>GALLERY && x>UPPER && h<hallFloor(hall,{x:x*hallSide(q),deck:'upper'})+.14)break;
      back=d;
    }
    return {eye,cabinEye:null,back,dip:0};
  }
  return {
    q,plan:hall,actors:crowd.people,walk,steer,walkOut,interact,follow,
    returnToHall(a){
      q.x=hallShop.x+a;q.z=-WALL+.013;q.deck='floor';go(null);
    },
    get guiding(){return Boolean(dest);},
    get stairs(){return hallFlight(hall,q);},
    get ceiling(){
      if(q.deck==='floor' && (Math.abs(q.x)>TURN || Math.abs(q.z)>RAIL))return hall.y+GALLERY-.7;
      return Infinity;
    },
    draw(title,detail,prompt,figures){
      site?.contacts?.(crowd.people,q,hallFloor(hall,q),player,figures);
      title.textContent='World Trade Center · Oculus';
      detail.textContent=q.deck==='floor'?'Concourse  ·  Greenwich St west  /  Church St east':
        q.deck==='gallery'?'Gallery  ·  Trains one level down':(q.x<0?'Greenwich St':'Church St')+' stairs';
      prompt.textContent=dest?'Walking to '+dest.title+'  ·  Move or E to stop':'E · Wayfinding   /   G · Street exit';
    },
    dispose(){site?.visit(false);}
  };
}
