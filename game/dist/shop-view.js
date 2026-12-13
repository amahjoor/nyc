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

// Keep the whole street if any part of a doorway or display window might
// be in view, including either return window on a skewed corner lot.
export function seesStreet(view,camera) {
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
