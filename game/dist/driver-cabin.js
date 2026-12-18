import {fitCabinPose,seatDrop} from './cabin-fit.js';
import * as THREE from './vendor/three.module.min.js';

// The seat and upholstery already follow the model's cabin dimensions and suspension.
export function cabinSeatPoint(driver, seat, point) {
  if (seat) {
    const away=seat.away??1;
    if (seat.side < 0) point.x -= 2 * driver.position.x / driver.scale.x*away;
    point.z += seat.along*away;
    if(away<1)point.y-=Math.sin(away*Math.PI)*.05;
  }
  return driver.localToWorld(point);
}

const seatedJoints=['spine_01','neck_01','Head','thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r'];
const gripJoints=['l','r'].map(side=>['upperarm','lowerarm','hand',
  ...['thumb','index','middle','ring','pinky'].flatMap(f=>[1,2,3].map(k=>f+'_0'+k))
].map(name=>name+'_'+side));
const hip=new THREE.Vector3(),goal=new THREE.Vector3();
export function seatPlayer(body,pose,driver,seat,turn,duck,usingPhone=false){
  const {rig,bones,mesh}=body,profile=driver.userData.cabin;
  const drop=profile?fitCabinPose(rig,pose,profile,{passenger:!!seat,rear:seat?.along<0,turn,duck}):0;
  // Preserve the other joints, including a hand already holding a phone.
  for(const name of seatedJoints){
    const i=rig.index.get(name);
    bones[i].quaternion.fromArray(pose.q[i]);
  }
  cabinSeatPoint(driver,seat,goal.set(0,.56+drop/driver.scale.y,0));
  driver.getWorldQuaternion(mesh.quaternion);
  bones[rig.index.get('pelvis')].getWorldPosition(hip);
  mesh.position.add(goal.sub(hip));
  if(!seat && profile)for(let side=0;side<(usingPhone?1:2);side++){
    for(const name of gripJoints[side]){
      const i=rig.index.get(name);
      bones[i].quaternion.fromArray(pose.q[i]);
    }
  }
}

export function placeDriverCamera(camera, carMesh, turn, pitch, seat, duck=0,height=1.76,aim=0) {
  const { driver } = carMesh.userData.detail;
  const profile=driver.userData.cabin;
  const drop=profile?seatDrop(profile,height,seat?.along<0):0;
  const eye=profile ? .56+(drop+height*.371)/driver.scale.y:1.18;
  // Lean away from the headrest to look over a shoulder or down
  // at the controls. Keep the wheel in peripheral vision at rest.
  const behind=seat ? 0 : Math.max(0,-Math.cos(turn));
  const lean=seat ? 0 : Math.min(1,Math.max(behind,Math.sin(pitch)*1.45,Math.abs(Math.sin(turn))*.72));
  const back=seat ? .015 : .085-.155*lean;
  cabinSeatPoint(driver,seat,camera.position.set(.1*duck-.235*behind,eye-.28*duck,-back+.09*duck));
  driver.getWorldQuaternion(camera.quaternion);
  const dip=seat ? 0 : .111*(1-aim)*Math.max(0,1-Math.abs(pitch))*Math.max(0,Math.cos(turn));
  camera.quaternion.multiply(look.setFromEuler(angles.set(-pitch-dip,Math.PI+turn,0,'YXZ')));
}
const look = new THREE.Quaternion(), angles = new THREE.Euler();

// Keep the walking eye on its fitted skeleton through the opening.
// As the hips settle, reduce head motion to the normal driver view.
const eye=new THREE.Vector3(),orientation=new THREE.Quaternion();
export function throughDoorCamera(camera,model,pass,turn,pitch,height,seat){
  const detail=model?.userData.detail;
  if(!detail?.driver)return;
  const {seat:weight,u}=pass;
  // Keep the lens back from the A pillar as the forehead clears it.
  // In a low coupe the swept edge of the dash is just below the eye.
  const clip=THREE.MathUtils.smoothstep(u,.328,.535)*(1-THREE.MathUtils.smoothstep(u,.66,.801));
  if(clip){
    const p=detail.chassis.worldToLocal(eye.copy(camera.position));
    const rear=seat?.along<0 && detail.rearLatch!=null;
    const roof=detail.driver.userData.cabin?.[rear?'rear':'front']??detail.height;
    const y=Math.min(roof-.138,(detail.sill??.72*detail.height)+.133);
    p.y=Math.max(p.y,y);
    const hinge=rear?detail.latch:detail.hinge,latch=rear?detail.rearLatch:detail.latch;
    p.z=Math.min(p.z,latch+.453*(hinge-latch));
    camera.position.lerp(detail.chassis.localToWorld(p),clip);
  }
  if(!weight)return;
  eye.copy(camera.position);orientation.copy(camera.quaternion);
  placeDriverCamera(camera,model,turn,pitch,seat,0,height);
  camera.position.lerp(eye,1-weight);
  camera.quaternion.slerp(orientation,1-weight);
}
