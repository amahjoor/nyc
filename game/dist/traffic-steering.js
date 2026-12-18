import {approachFor,distanceToEnd} from './traffic-junction.js';

// Join the actual offset lane lines. Their intersection can be several
// metres away from the road node, particularly around divided avenues.
export function cornerPath(edge,end,next,start,angle){
  const size=Math.abs(angle);
  if(size<.271 || size>3.045)return null;
  const ux=Math.sin(edge.angle),uz=Math.cos(edge.angle);
  const vx=Math.sin(next.angle),vz=Math.cos(next.angle);
  const dx=start.x-end.x,dz=start.z-end.z,det=ux*vz-uz*vx;
  const enter=(dx*vz-dz*vx)/det,exit=(dx*uz-dz*ux)/det;
  const factor=Math.tan(size*.5),side=Math.sign(angle);
  // A slight bend can be taken on a longer radius. On a tight corner
  // reserve turning room even if the centreline is split near the kerb.
  const preferred=Math.max(side<0?4.68:7.38,4.1/factor);
  const available=Math.min(edge.length+enter,next.length-exit,
    (next.road?.width||9)*.5+2.12+enter,(edge.road?.width||9)*.5+2.12-exit);
  const r=Math.max(4,Math.min(preferred,available/factor));
  const sweep=r*factor;
  // Nearly parallel arms meet far outside the junction. Use ordinary
  // lane tracking for a forced hairpin instead of aiming behind the car.
  if(Math.max(sweep-enter,sweep+exit)>18)return null;
  const ax=end.x+ux*(enter-sweep),az=end.z+uz*(enter-sweep);
  const bx=start.x+vx*(exit+sweep),bz=start.z+vz*(exit+sweep);
  return {ax,az,bx,bz,ux,uz,vx,vz,cx:ax+side*uz*r,cz:az-side*ux*r,
    yaw:edge.angle,side,r,length:r*size};
}

// A signed distance on the two tangents and their connecting circle.
// Reproject from the physical car each tick so a wait or bump cannot
// advance the car along a scripted curve.
export function cornerStation(c,car){
  const entry=(car.x-c.ax)*c.ux+(car.z-c.az)*c.uz;
  if(entry<=0)return entry;
  const exit=(car.x-c.bx)*c.vx+(car.z-c.bz)*c.vz;
  if(exit>=0)return c.length+exit;
  const x=car.x-c.cx,z=car.z-c.cz;
  return c.r*Math.atan2(x*c.ux+z*c.uz,c.side*(z*c.ux-x*c.uz));
}

export function cornerTarget(c,s,point){
  if(s<=0){
    point.x=c.ax+c.ux*s;
    point.z=c.az+c.uz*s;
  }else if(s>=c.length){
    point.x=c.bx+c.vx*(s-c.length);
    point.z=c.bz+c.vz*(s-c.length);
  }else{
    const yaw=c.yaw+c.side*s/c.r;
    point.x=c.cx-c.side*c.r*Math.cos(yaw);
    point.z=c.cz+c.side*c.r*Math.sin(yaw);
  }
}

export function guideTraffic(car,target,delta,dt){
  const axle=car.identity?.asset?.wheels;
  const wheelbase=axle?.front>axle?.rear?axle.front-axle.rear:2.65;
  // Pure pursuit curvature. Keep sweeping forward if the target is
  // momentarily behind the car after a tight bend or a lane change.
  const distance=Math.min(5.4,Math.max(2.35,Math.hypot(target.x-car.x,target.z-car.z)));
  const curvature=2*Math.sin(Math.max(-1.57,Math.min(1.57,delta)))/distance;
  const goal=Math.max(-.701,Math.min(.701,Math.atan(curvature*wheelbase)));
  const steer=car._steering||0;
  const move=(goal-steer)*(1-Math.exp(-10*dt));
  car._steering=steer+Math.max(-1.51*dt,Math.min(1.51*dt,move));
  return Math.tan(car._steering)/wheelbase;
}

// A driver partway around an oblique turn can be looking directly
// at a parked car in the *next* row. Only release the brake if the
// steered arc clears the full length of that vehicle on the way past.
export function clearsKerb(car,other,angle,curvature){
  const yaw=Math.atan2(Math.sin(angle-car.angle),Math.cos(angle-car.angle));
  if(yaw*curvature<=0 || Math.abs(yaw)<.065 || Math.abs(curvature)<.02)return false;
  const sin=Math.sin(angle),cos=Math.cos(angle),dx=other.x-car.x,dz=other.z-car.z;
  if(Math.abs(dx*cos-dz*sin)<2.2 || Math.abs(dx*sin+dz*cos)>10)return false;
  const sx=Math.sin(other.angle),sz=Math.cos(other.angle);
  const halfWidth=c=>(c.identity?.asset?.design?.W??1.94)*.5;
  const axle=c=>(c.identity?.asset?.design?.L??4.7)*.5-halfWidth(c);
  const radius=(halfWidth(car)+halfWidth(other)+.19)**2;
  const ours=axle(car),theirs=axle(other);
  let x=-dx,z=-dz,heading=car.angle;
  const settle=yaw/curvature;
  for(let d=.42;d<=13;d+=.42){
    const next=car.angle+curvature*Math.min(d,settle);
    x+=.42*Math.sin((heading+next)*.5);
    z+=.42*Math.cos((heading+next)*.5);
    heading=next;
    const tx=Math.sin(heading)*ours,tz=Math.cos(heading)*ours;
    for(let i=-1;i<=1;i++){
      const u=x+tx*i,v=z+tz*i;
      const k=Math.max(-theirs,Math.min(theirs,u*sx+v*sz));
      if((u-k*sx)**2+(v-k*sz)**2<radius)return false;
    }
    if(x*sin+z*cos>4.5)break;
  }
  return true;
}

function movement(sim,car,edge,lane,steps,guided){
  // Inspecting a booked route must not consume any of it.
  const next=car.hired?car._route[steps]:edge.to.edges.length && sim._pickNextEdge(car,edge,lane);
  if(!next)return null;
  const diff=next.angle-edge.angle;
  const angle=Math.atan2(Math.sin(diff),Math.cos(diff));
  const exit=guided && Math.abs(angle)>=.271 && sim._lanePoint(next,0,sim._laneOnto(edge,next,lane));
  const arc=exit?cornerPath(edge,sim._lanePoint(edge,1,lane),next,exit,angle):null;
  return {edge,lane,next,angle,arc,since:sim.elapsed};
}

// Carry the choice, signal clock and tangent geometry across short
// unbranched segments. Only consume the turn at its own junction.
export function planTrafficTurn(sim,car,edge,lane,end,guided){
  if(car.siren || car._merge){
    car._turn=car._nextTurn=null;
    return null;
  }
  const threshold=Math.max(23,12+car.speed*car.speed/4.2);
  const remaining=distanceToEnd(car,edge,end);
  let turn=car._turn,preview=car._nextTurn;
  if(preview?.edge===edge && preview.lane===lane){
    turn=preview;
    preview=null;
  }
  if(turn?.edge!==edge || turn.lane!==lane || car.hired && turn.next!==car._route[0])turn=null;
  if(!turn && remaining<threshold)turn=movement(sim,car,edge,lane,0,guided);
  const via=guided && approachFor(car,edge);
  if(via && (remaining+via.extra<threshold || preview?.edge===via.edge)){
    const to=Math.min(via.lanes-1,lane);
    if(preview?.edge!==via.edge || preview.lane!==to || car.hired && preview.next!==car._route[via.count]){
      preview=movement(sim,car,via.edge,to,via.count,true);
    }
  }else preview=null;
  car._turn=turn;
  car._nextTurn=preview;
  return turn;
}
