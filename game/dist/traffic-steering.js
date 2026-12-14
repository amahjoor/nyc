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
