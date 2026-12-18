import * as THREE from './vendor/three.module.min.js';
import {visibleDoor} from './door-hardware.js';

// A soft footprint of the door lamp. Using a local patch on the road
// avoids a scene-wide light and a new shader variant on every material.
const ground=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const lens=new THREE.BoxGeometry(.024,.022,.089);
let patch;
function feather(){
  if(patch)return patch;
  const size=64,pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r=((x+.5)/size*2-1)**2+((y+.5)/size*2-1)**2;
    const i=(x+y*size)*4;
    pixels[i]=pixels[i+1]=pixels[i+2]=255;
    pixels[i+3]=Math.round(255*Math.max(0,1-r)**3);
  }
  patch=new THREE.DataTexture(pixels,size,size);
  patch.magFilter=patch.minFilter=THREE.LinearFilter;
  patch.needsUpdate=true;
  return patch;
}

function lightCabin(detail){
  const trim=detail.steeringWheel.parent;
  const base=trim.material,lit=base.clone();
  lit.onBeforeCompile=base.onBeforeCompile;
  trim.material=lit;
  const pool=new THREE.Mesh(ground,new THREE.MeshBasicMaterial({
    // Modulate the asphalt that is already there so its grain and
    // shadows stay visible, even on a pale lane stripe.
    map:feather(),color:0xffdfad,transparent:true,depthWrite:false,premultipliedAlpha:true,
    blending:THREE.CustomBlending,blendSrc:THREE.DstColorFactor,blendDst:THREE.OneFactor,
    blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
  }));
  pool.name='Door puddle light';
  const bulb=new THREE.Mesh(lens,new THREE.MeshBasicMaterial({color:0xffe7c7}));
  bulb.name='Door courtesy lens';
  detail.chassis.add(pool,bulb);
  return {lit,base,trim,pool,bulb};
}

export function closeCourtesy(detail){
  const light=detail.courtesy;
  if(!light)return;
  light.trim.material=light.base;
  light.lit.dispose();
  for(const mesh of [light.pool,light.bulb]){
    mesh.removeFromParent();
    mesh.material.dispose();
  }
  detail.courtesy=null;
}

export function updateCourtesy(detail,car,dt,display){
  if(car.destroyed || car.burningSince!=null)return closeCourtesy(detail);
  const left=visibleDoor(car,1),right=visibleDoor(car,-1);
  const side=right>left?-1:1;
  const rear=detail.rearDoors?.length && visibleDoor(car,side,true)>visibleDoor(car,side,false);
  const door=(rear?detail.rearDoors:detail.doors)[side<0?1:0];
  const open=door.visible?Math.max(left,right):0;
  if(!detail.courtesy && (!display || open<=.01))return;
  const light=detail.courtesy??=lightCabin(detail);
  const {pool,bulb,lit}=light;
  if(display)light.night=display.night;
  const gain=lit.userData.courtesy;
  const target=open>.01?(light.night?.79:.42):0;
  gain.value=THREE.MathUtils.damp(gain.value,target,target?23:3.7,Math.max(0,dt));
  if(!target && gain.value<.003)return closeCourtesy(detail);
  pool.visible=bulb.visible=open>.025;
  if(!pool.visible)return;
  // Mount the lens just above the lower pocket and follow the real pivot.
  bulb.position.set(-side*.113*detail.width/.92,detail.height*.329,(rear?detail.rearLatch-detail.latch:detail.latch-detail.hinge)*.813)
    .applyQuaternion(door.quaternion).add(door.position);
  bulb.quaternion.copy(door.quaternion);
  pool.position.set(bulb.position.x,.014,bulb.position.z);
  pool.rotation.y=door.rotation.y;
  pool.scale.set(1.47,1,1.88);
  pool.material.opacity=(light.night?.76:.24)*THREE.MathUtils.smoothstep(open,.034,.42);
}
