import * as THREE from './vendor/three.module.min.js';
import { roomPoint, roomLocal, WINDOW_HEAD } from './room.js';

const frustum=new THREE.Frustum(), matrix=new THREE.Matrix4();
const probe=new THREE.Vector3();

// A nearby door is eligible for interaction even when walking parallel to
// the wall. Bring in the chase camera only when the view crosses the door.
// Leave the actual threshold continuous, including a backwards step out.
export function doorwayFraming(player,room,yaw) {
  if(!room)return Infinity;
  const dx=player.x-room.x,dz=player.z-room.z, distance=Math.hypot(dx,dz);
  const x=Math.sin(yaw),z=Math.cos(yaw);
  const crossing=Math.abs(x*room.nx+z*room.nz);
  const miss=Math.abs(dx*z-dz*x);
  const aim=THREE.MathUtils.smoothstep(crossing,.24,.8)*
    (1-THREE.MathUtils.smoothstep(miss,.53,1.57));
  const outside=Math.abs(dx*room.nx+dz*room.nz);
  return distance+(1-aim)*THREE.MathUtils.smoothstep(outside,.08,.36)*4.4;
}

// A continuous orbit for walking, waiting and reaching across the counter.
// Only geometry limits the boom. A passerby can cross in front of the
// player without changing the camera, and controls never switch lenses.
export function createRoomCamera(){
  const ray=new THREE.Ray(),bounds=new THREE.Box3(),hit=new THREE.Vector3();
  let lastRoom=null,reach=0,tilt=0;
  return function update(camera,room,p,yaw,centre,vertical,dt,seat){
    const changed=lastRoom!==room;
    if(changed){lastRoom=room;tilt=0;}
    tilt=THREE.MathUtils.clamp(tilt+(vertical||0),-.5,.65);
    const gap=Math.hypot(room.a,room.b),inside=THREE.MathUtils.smoothstep(gap,.72,1.98);
    const floor=room.floor??p.y,focus=p.y-floor+THREE.MathUtils.lerp(1.45,centre+.14,inside);
    const pad=.134,b=Math.max(pad,room.b),skew=room.skew||0;
    const sin=Math.sin(yaw),cos=Math.cos(yaw),slope=.18+tilt;
    const side=.146*inside;
    const dx=-sin-side*cos,dz=-cos+side*sin;
    const db=-dx*room.nx-dz*room.nz,da=dx*room.tx+dz*room.tz-skew*db;
    ray.origin.set(room.a-skew*(b-room.b),focus,b);
    ray.direction.set(da,slope,db);
    const scale=ray.direction.length();
    ray.direction.divideScalar(scale);
    bounds.min.set(-room.width/2+pad,pad,pad);
    bounds.max.set(room.width/2-pad,(room.ceiling||3.1)-pad,room.depth-pad);
    let back=ray.intersectBox(bounds,hit)?Math.min(2.72,hit.distanceTo(ray.origin)/scale,Math.max(.025,gap*1.4)):0;
    for(const t of room.things){
      if(!t.solid || t===seat?.fixture)continue;
      const low=t.y||0;
      if(low+t.h+pad<focus+Math.min(0,slope*back)||low-pad>focus+Math.max(0,slope*back))continue;
      bounds.min.set(t.a-t.w/2-pad,low-pad,t.b-t.d/2-pad);
      bounds.max.set(t.a+t.w/2+pad,low+t.h+pad,t.b+t.d/2+pad);
      if(bounds.containsPoint(ray.origin)){back=0;break;}
      if(ray.intersectBox(bounds,hit))back=Math.min(back,hit.distanceTo(ray.origin)/scale);
    }
    // Pull in before an obstruction and ease back out after passing it.
    reach=changed||back<reach?back:THREE.MathUtils.damp(reach,back,10,dt);
    const x=p.x-room.nx*(b-room.b),z=p.z-room.nz*(b-room.b);
    camera.position.set(x+dx*reach,floor+focus+slope*reach,z+dz*reach);
    const lead=1.44*(1-THREE.MathUtils.smoothstep(reach,.23,1.67));
    const offset=side*reach*.82;
    camera.lookAt(x+sin*lead-cos*offset,floor+focus-(.083+tilt)*lead,z+cos*lead+sin*offset);
    camera.near=.025;camera.fov=57;camera.updateProjectionMatrix();
  };
}

// Keep the whole street if any part of a doorway or display window might
// be in view, including either return window on a skewed corner lot.
export function seesStreet(view,camera) {
  if(view.liftCab)return false;
  const {plan:r,floor}=view, eye=camera.position;
  const local=roomLocal(r,eye.x,eye.z), half=r.width/2;
  if(view.privateRoom || r.style==='salon' || !Number.isFinite(floor) ||
      local.b<.07 || local.b>r.depth || Math.abs(local.a)>half-.04 ||
      eye.y<floor || eye.y>floor+3.05)return true;
  camera.updateMatrixWorld();
  matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(matrix);
  function possible([ax,az],[bx,bz]){
    // A plane need only test the two vertices furthest along its normal.
    for(const plane of frustum.planes) {
      const h=floor+(plane.normal.y>0?WINDOW_HEAD+.075:-.1);
      if(plane.distanceToPoint(probe.set(ax,h,az))<-.08 &&
         plane.distanceToPoint(probe.set(bx,h,bz))<-.08)return false;
    }
    return true;
  }
  if(possible(roomPoint(r,-half,0),roomPoint(r,half,0)))return true;
  for(const edge of r.returns||[]){
    const a=edge.side*half;
    if(possible(roomPoint(r,a,0),roomPoint(r,a,edge.length)))return true;
  }
  return false;
}

// Occluded objects can still cast shadows. Reuse the last complete street
// shadow maps until a window comes back into view. Keep all light objects,
// the player's own equipment, and people, who share both sides of the wall.
export function renderEnclosedShop(gfx,view,rooms,exterior) {
  const map=gfx.renderer.shadowMap, auto=map?.autoUpdate, dirty=map?.needsUpdate;
  const hidden=[];
  function hide(root){
    if(root?.visible){root.visible=false;hidden.push(root);}
  }
  try{
    if(map){map.autoUpdate=false;map.needsUpdate=false;}
    for(const root of exterior)hide(root);
    for(const other of rooms)if(other!==view)hide(other.group);
    gfx.render();
  }finally{
    for(const root of hidden)root.visible=true;
    if(map){map.autoUpdate=auto;map.needsUpdate=dirty;}
  }
}
