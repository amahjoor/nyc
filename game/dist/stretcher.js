import {carPoint} from './car-door.js';
import {Heap} from './route-heap.js';
import {DOOR,crossesFixture,roomLocal} from './room.js';
import {treadHeight} from './shop-entrance.js';

const TURN=Math.PI/8;
export const HALF=1.08;
export const COMPACT_HALF=.49;
export const NARROW_HALF=.42,STREET_HALF=.785;
export const litterHeight=frame=>frame.half<1?.666+.254*frame.lift:.24+.68*frame.lift;
export function frameGrip(frame){
  const compact=frame.half<1,forward=compact?.157+Math.max(0,frame.half-COMPACT_HALF)*.46:.239,tilt=frame.tilt||0;
  return {side:compact?.165:.227,forward:forward*Math.cos(tilt),y:litterHeight(frame),rise:forward*Math.sin(tilt)};
}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const mix=(a,b,f)=>a+(b-a)*f;
const sin=Math.sin,cos=Math.cos;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const moves=[[0,1,0],[1,0,0],[-1,0,0],[0,-1,0],[0,0,1],[0,0,-1],[-1,0,1],[1,0,-1]];

// Search with the two carriers and the litter as one rigid capsule.
// u is perpendicular to the door normal. Unlike roomLocal().a it stays
// constant on a straight walk through a skewed storefront.
export function carryAisle(view,patient) {
  // A folded evacuation sling fits service lanes that cannot accept a
  // rigid trolley. Try it only when the full-length stretcher will not fit.
  return aisleFor(view,patient,HALF,.31,.25) ?? aisleFor(view,patient,COMPACT_HALF,.28,.23) ??
    aisleFor(view,patient,NARROW_HALF,.187,.18);
}

function aisleFor(view,patient,half,width,step){
  const room=view.plan, skew=room.skew||0, end=roomLocal(room,patient.x,patient.z);
  const tx=end.a+skew*end.b, tz=end.b;
  const wall=room.width/2-width*Math.hypot(1,skew);
  const solids=room.things.filter(t=>t.solid);
  const inside=(a,b)=>b<=room.depth-width && (b<0 || Math.abs(a)<wall) &&
    (Math.abs(b)>width || Math.abs(a+skew*b)<DOOR/2-width);
  function fits(u,b,yaw){
    const du=half*sin(yaw),db=-half*cos(yaw);
    const head={a:u+du-skew*(b+db),b:b+db},foot={a:u-du-skew*(b-db),b:b-db};
    if(!inside(head.a,head.b) || !inside(foot.a,foot.b))return false;
    // A short sidestep lets the front carrier turn while the rear
    // carrier is still in the doorway. Measure both posts against the
    // closest point of the long axis, including its round end caps.
    if(Math.abs(b)<Math.abs(db)+width){
      if(Math.abs(b)<=Math.abs(db) && Math.abs(u-b*du/db)>DOOR/2-width)return false;
      for(const post of [-DOOR/2,DOOR/2]){
        const t=Math.max(-1,Math.min(1,((post-u)*du-b*db)/(half*half)));
        if((u+du*t-post)**2+(b+db*t)**2<width*width)return false;
      }
    }
    const a=u-skew*b,reach=Math.abs(du-skew*db)+width*Math.hypot(1,skew);
    for(const t of solids){
      if(Math.abs(a-t.a)>t.w/2+reach || Math.abs(b-t.b)>t.d/2+Math.abs(db)+width)continue;
      if(crossesFixture(head,foot,t,width))return false;
    }
    return true;
  }
  const fringe=new Heap(),seen=new Map();
  let best=null,dist=.72;
  const key=(i,j,k)=>((j*1024+i)*8+((k%8+8)%8));
  function visit(i,j,k,cost,prev){
    if(j<toe || (j<=0 && (k || i)) || j*step>room.depth || Math.abs(i)>=500)return;
    const id=key(i,j,k);
    if((seen.get(id)??Infinity)<=cost)return;
    const u=i*step,b=j*step,yaw=k*TURN;
    if(!fits(u,b,yaw)){seen.set(id,-1);return;}
    if(prev && k!==prev.k && !fits((i+prev.i)*.5*step,b,(k+prev.k)*.5*TURN))return;
    const d=Math.hypot(u-tx,b-tz);
    seen.set(id,cost);
    fringe.push({i,j,k,cost,prev,d,f:cost+1.25*d});
  }
  const toe=-Math.ceil(1.38/step);
  visit(0,toe,0,0,null);
  for(let count=0;count<3000 && fringe.values.length;count++){
    const cur=fringe.pop(),{i,j,k,cost,d}=cur;
    if(cost!==seen.get(key(i,j,k)))continue;
    if(d<dist && !solids.some(t=>crossesFixture({a:(i-skew*j)*step,b:j*step},end,t,.06))){
      best=cur;dist=d;
      if(d<=.26)break;
    }
    for(const [di,dj,dk] of moves)visit(i+di,j+dj,k+dk,cost+(dk ? .38+Math.abs(di)*.14 : step),cur);
  }
  if(!best)return null;
  const path=[];
  for(let p=best;p;p=p.prev){
    const u=p.i*step,b=p.j*step,yaw=p.k*TURN;
    const dx=room.nx*cos(yaw)+room.tx*sin(yaw),dz=room.nz*cos(yaw)+room.tz*sin(yaw);
    path.push({half,x:room.x+room.tx*u-room.nx*b,z:room.z+room.tz*u-room.nz*b,angle:Math.atan2(dx,dz)});
  }
  return path;
}

export function handles(frame,view=null,ground=null) {
  const {x,z,angle,half=HALF}=frame,dx=half*sin(angle),dz=half*cos(angle);
  return [1,-1].map(sign=>{
    const p={x:x+sign*dx,z:z+sign*dz,y:frame.y};
    if(view){
      const {a,b}=roomLocal(view.plan,p.x,p.z);
      p.a=a;p.b=b;
      // A side street can run downhill behind the door plane for an
      // entire block. Only project onto the actual indoor floor.
      const inRoom=b>=0 && b<=view.plan.depth && Math.abs(a)<=view.plan.width*.5;
      p.y=inRoom?view.floor:(treadHeight(view.entry?.stairs,p.x,p.z)??ground?.(p.x,p.z)??view.floor);
    }else if(ground)p.y=ground(p.x,p.z);
    return p;
  });
}

export function stepLitter(frame,path,dt){
  let budget=1.34*dt;
  while(path.length && budget>0){
    const next=path[0];
    const arc=wrap(next.angle-frame.angle);
    const change=(next.half??HALF)-(frame.half??HALF);
    const distance=Math.max(gap(frame,next),HALF*Math.abs(arc),Math.abs(change)*2.4);
    const t=distance>budget?budget/distance:1;
    frame.x=mix(frame.x,next.x,t);frame.z=mix(frame.z,next.z,t);
    frame.angle+=arc*t;frame.half=(frame.half??HALF)+change*t;
    budget-=distance;
    if(t===1)path.shift();
  }
  return !path.length;
}

const streets=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
// Price the approach to the rear doors while both people are still walking
// to the patient. Do only a bounded number of collision tests each frame.
export function* carryStreet(sim,car,target,fromDoor=false){
  const half=fromDoor?target.half??HALF:HALF;
  // Extend the telescoping handles after clearing the doorway. Include
  // the extra room in collision queries before either carrier steps out.
  if(half<1){
    const open=yield* planStreet(sim,car,target,fromDoor,STREET_HALF);
    if(open)return open;
  }
  return yield* planStreet(sim,car,target,fromDoor,half);
}

function* planStreet(sim,car,target,fromDoor,half){
  const goal=carPoint(car,0,-4.3);
  const start=fromDoor?target:goal, end=fromDoor?goal:target;
  const heading=fromDoor?start.angle:car.angle;
  const step=.4,cache=new Map(),seen=new Map(),fringe=new Heap();
  const floor=sim.groundHeight(start.x,start.z);
  function clear(x,z){
    const i=Math.round(x*5),j=Math.round(z*5),key=i*4096+j;
    if(cache.has(key))return cache.get(key);
    x=start.x+i/5;z=start.z+j/5;
    const y=sim.groundHeight(x,z),hit=sim._nearCar(x,z,.415,null,y);
    const ok=Math.abs(y-floor)<5 && (!hit || Math.abs(hit.car.speed)>1) && !sim.isBlocked(x,z,.415,{baseHeight:y});
    cache.set(key,ok);
    return ok;
  }
  const key=(i,j,k)=>(i*2048+j)*16+(k%16+16)%16;
  function visit(i,j,k,cost,prev){
    const id=key(i,j,k);
    if((seen.get(id)??Infinity)<=cost)return;
    const u=i*step,b=j*step,x=start.x+u,z=start.z+b,angle=heading+k*TURN;
    const dx=sin(angle)*half/3,dz=cos(angle)*half/3;
    for(let n=-3;n<=3;n++){
      if(!clear(u+dx*n,b+dz*n)){seen.set(id,-1);return;}
    }
    seen.set(id,cost);
    const d=Math.hypot(x-end.x,z-end.z)+(fromDoor?Math.abs(wrap(angle-car.angle))*.68:0);
    fringe.push({i,j,k,x,z,angle,cost,prev,d,f:cost+1.55*d});
  }
  let best=null;
  // A parked car directly behind the van may leave only a side approach.
  visit(0,0,0,0,null);
  if(!fromDoor && !fringe.values.length)for(const sign of [-1,1]){
    visit(Math.round(4.5*sign*cos(heading)),Math.round(-4.5*sign*sin(heading)),0,0,null);
  }
  for(let n=0;n<4000 && fringe.values.length;n++){
    if(n && n%25===0)yield;
    const node=fringe.pop(),{i,j,k,cost}=node;
    if(cost!==seen.get(key(i,j,k)))continue;
    if(!best || node.d<best.d)best=node;
    if(node.d<.37)break;
    for(const [di,dj] of streets)visit(i+di,j+dj,k,cost+(di && dj ? .566 : step),node);
    visit(i,j,k+1,cost+.43,node);
    visit(i,j,k-1,cost+.43,node);
  }
  if(!best || best.d>(fromDoor?2.45:1.4))return null;
  const path=[];
  for(let p=best;p;p=p.prev)path.push({x:p.x,z:p.z,angle:p.angle,half});
  return fromDoor?path.reverse():path;
}
