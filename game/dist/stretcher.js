import {Heap} from './route-heap.js';
import {DOOR,crossesFixture,roomLocal} from './room.js';
import {treadHeight} from './shop-entrance.js';

const STEP=.25, TURN=Math.PI/8;
export const HALF=1.08;
const WIDTH=.31;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const mix=(a,b,f)=>a+(b-a)*f;
const sin=Math.sin,cos=Math.cos;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const moves=[[0,1,0],[1,0,0],[-1,0,0],[0,-1,0],[0,0,1],[0,0,-1],[-1,0,1],[1,0,-1]];

// Search with the two carriers and the litter as one rigid capsule.
// u is perpendicular to the door normal. Unlike roomLocal().a it stays
// constant on a straight walk through a skewed storefront.
export function carryAisle(view,patient) {
  const room=view.plan, skew=room.skew||0, end=roomLocal(room,patient.x,patient.z);
  const tx=end.a+skew*end.b, tz=end.b;
  const wall=room.width/2-WIDTH*Math.hypot(1,skew);
  const solids=room.things.filter(t=>t.solid);
  const inside=(a,b)=>b<=room.depth-WIDTH && (b<0 || Math.abs(a)<wall) &&
    (Math.abs(b)>WIDTH || Math.abs(a+skew*b)<DOOR/2-WIDTH);
  function fits(u,b,yaw){
    const du=HALF*sin(yaw),db=-HALF*cos(yaw);
    const head={a:u+du-skew*(b+db),b:b+db},foot={a:u-du-skew*(b-db),b:b-db};
    if(!inside(head.a,head.b) || !inside(foot.a,foot.b))return false;
    // A short sidestep lets the front carrier turn while the rear
    // carrier is still in the doorway. Measure both posts against the
    // closest point of the long axis, including its round end caps.
    if(Math.abs(b)<Math.abs(db)+WIDTH){
      if(Math.abs(b)<=Math.abs(db) && Math.abs(u-b*du/db)>DOOR/2-WIDTH)return false;
      for(const post of [-DOOR/2,DOOR/2]){
        const t=Math.max(-1,Math.min(1,((post-u)*du-b*db)/(HALF*HALF)));
        if((u+du*t-post)**2+(b+db*t)**2<WIDTH*WIDTH)return false;
      }
    }
    const a=u-skew*b,reach=Math.abs(du-skew*db)+WIDTH*Math.hypot(1,skew);
    for(const t of solids){
      if(Math.abs(a-t.a)>t.w/2+reach || Math.abs(b-t.b)>t.d/2+Math.abs(db)+WIDTH)continue;
      if(crossesFixture(head,foot,t,WIDTH))return false;
    }
    return true;
  }
  const fringe=new Heap(),seen=new Map();
  let best=null,dist=1.26;
  const key=(i,j,k)=>((j*1024+i)*8+((k%8+8)%8));
  function visit(i,j,k,cost,prev){
    if(j< -6 || (j<=0 && (k || i)) || j*STEP>room.depth || Math.abs(i)>=500)return;
    const id=key(i,j,k);
    if((seen.get(id)??Infinity)<=cost)return;
    const u=i*STEP,b=j*STEP,yaw=k*TURN;
    if(!fits(u,b,yaw)){seen.set(id,-1);return;}
    if(prev && k!==prev.k && !fits((i+prev.i)*.5*STEP,b,(k+prev.k)*.5*TURN))return;
    const d=Math.hypot(u-tx,b-tz);
    seen.set(id,cost);
    fringe.push({i,j,k,cost,prev,d,f:cost+1.25*d});
  }
  visit(0,-6,0,0,null);
  for(let count=0;count<3000 && fringe.values.length;count++){
    const cur=fringe.pop(),{i,j,k,cost,d}=cur;
    if(cost!==seen.get(key(i,j,k)))continue;
    if(d<dist){
      best=cur;dist=d;
      if(d<=.26)break;
    }
    for(const [di,dj,dk] of moves)visit(i+di,j+dj,k+dk,cost+(dk ? .38+Math.abs(di)*.14 : STEP),cur);
  }
  if(!best)return null;
  const path=[];
  for(let p=best;p;p=p.prev){
    const u=p.i*STEP,b=p.j*STEP,yaw=p.k*TURN;
    const dx=room.nx*cos(yaw)+room.tx*sin(yaw),dz=room.nz*cos(yaw)+room.tz*sin(yaw);
    path.push({x:room.x+room.tx*u-room.nx*b,z:room.z+room.tz*u-room.nz*b,angle:Math.atan2(dx,dz)});
  }
  return path;
}

export function handles(frame,view=null,ground=null) {
  const {x,z,angle}=frame,dx=HALF*sin(angle),dz=HALF*cos(angle);
  return [1,-1].map(sign=>{
    const p={x:x+sign*dx,z:z+sign*dz,y:frame.y};
    if(view){
      const {a,b}=roomLocal(view.plan,p.x,p.z);
      p.a=a;p.b=b;
      p.y=b>=0?view.floor:(treadHeight(view.entry?.stairs,p.x,p.z)??ground?.(p.x,p.z)??view.floor);
    }else if(ground)p.y=ground(p.x,p.z);
    return p;
  });
}

export function stepLitter(frame,path,dt){
  let budget=1.34*dt;
  while(path.length && budget>0){
    const next=path[0];
    const arc=wrap(next.angle-frame.angle);
    const distance=Math.max(gap(frame,next),HALF*Math.abs(arc));
    const t=distance>budget?budget/distance:1;
    frame.x=mix(frame.x,next.x,t);frame.z=mix(frame.z,next.z,t);
    frame.angle+=arc*t;
    budget-=distance;
    if(t===1)path.shift();
  }
  return !path.length;
}
