import {fitCabinPose,seatDrop,rimPoint} from './cabin-fit.js';
import * as THREE from './vendor/three.module.min.js';

// The seat and upholstery already follow the model's cabin dimensions and suspension.
export function cabinSeatPoint(driver, seat, point) {
  if (seat) {
    if (seat.side < 0) point.x -= 2 * driver.position.x / driver.scale.x;
    point.z += seat.along;
  }
  return driver.localToWorld(point);
}

const seatedJoints=['spine_01','neck_01','Head','thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r'];
const hip=new THREE.Vector3(),goal=new THREE.Vector3();
export function seatPlayer(body,pose,driver,seat,turn,duck,reach){
  const {rig,bones,mesh}=body,profile=driver.userData.cabin;
  const drop=profile?fitCabinPose(rig,pose,profile,{passenger:!!seat,rear:seat?.along<0,turn,duck,grip:false}):0;
  // Preserve the other joints, including a hand already holding a phone.
  for(const name of seatedJoints){
    const i=rig.index.get(name);
    bones[i].quaternion.fromArray(pose.q[i]);
  }
  cabinSeatPoint(driver,seat,goal.set(0,.56+drop/driver.scale.y,0));
  driver.getWorldQuaternion(mesh.quaternion);
  bones[rig.index.get('pelvis')].getWorldPosition(hip);
  mesh.position.add(goal.sub(hip));
  if(!seat)for(const side of ['l','r'])reach(side,driver.localToWorld(rimPoint(goal,side,turn)));
}

export function placeDriverCamera(camera, carMesh, turn, pitch, seat, duck=0,height=1.76) {
  const { driver } = carMesh.userData.detail;
  const profile=driver.userData.cabin;
  const drop=profile?seatDrop(profile,height,seat?.along<0):0;
  const eye=profile ? .56+(drop+height*.371)/driver.scale.y:1.18;
  cabinSeatPoint(driver, seat, camera.position.set(.1*duck,eye-.28*duck,-.015+.09*duck));
  driver.getWorldQuaternion(camera.quaternion);
  camera.quaternion.multiply(look.setFromEuler(angles.set(-pitch, Math.PI + turn, 0, 'YXZ')));
}
const look = new THREE.Quaternion(), angles = new THREE.Euler();
