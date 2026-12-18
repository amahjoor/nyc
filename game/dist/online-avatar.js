import {createHandset,placeHandset} from './phone-preview.js';
import {validPhone} from './phone-pages.js';
import { createHumanMesh } from './human-mesh.js';
import { tidyPerson } from './human-designs.js';
import { withTeamShirt } from './human-looks.js';
import { Vector3 } from './vendor/three.module.min.js';

const facing = new Vector3();

// Transmit the final local skeleton, after clothing fit, locomotion and IK. Every
// client builds its own mesh using the same design and installed garment assets.
export function capturePose(body, player) {
  if (!body) return null;
  const packed = [];
  for (const bone of body.bones) {
    for (const q of bone.quaternion.toArray()) packed.push(128+Math.round(Math.max(-1,Math.min(1,q))*127));
  }
  const hip=body.bones[body.rig.index.get('pelvis')].position;
  const pos=body.mesh.position;
  const offset=(a,b)=>Math.max(-4,Math.min(4,a-b));
  // A seated body inherits the chassis quaternion. Its XYZ Euler Y folds
  // back after a quarter turn, so send the heading of its forward axis.
  facing.set(0,0,1).applyQuaternion(body.mesh.quaternion);
  const yaw=Math.atan2(facing.x,facing.z)-player.angle;
  return [offset(pos.x,player.x),offset(pos.y,player.y||0),offset(pos.z,player.z),
    Math.atan2(Math.sin(yaw),Math.cos(yaw)),hip.x,hip.y,hip.z,btoa(String.fromCharCode(...packed))];
}

/**
 * Another player's body. `makeGun` puts a pistol in the right hand of a body it is given and returns it,
 * hidden; without it nobody is seen to carry one.
 */
export function remoteCharacter(group, layers, getShop, makeGun = null) {
  let desired=tidyPerson(null), seen=null, body=null, pending=false, disposed=false, retry=0;
  let shirt=null,seenShirt=null;
  let previousPose='', bytes='', target=null, gun=null, handset=null;
  function dropGun() {
    gun?.traverse(part=>{part.geometry?.dispose();part.material?.dispose();});
    gun?.removeFromParent();gun=null;
  }
  function load(now) {
    const shop=getShop();
    if(!shop || !desired || (desired===seen && seenShirt===shirt) || pending || now<retry)return;
    const design=desired,colour=shirt;pending=true;
    shop(withTeamShirt(design,colour),'near').then(built=>{
      if(disposed || desired!==design || colour!==shirt)return;
      const next=createHumanMesh(built,built.look);
      next.mesh.name='Player character';
      next.mesh.traverse(part=>layers.forEach(layer=>part.layers.enable(layer)));
      if(body){dropGun();handset?.dispose();handset=null;group.remove(body.mesh);body.dispose();}
      body=next;target=next.mesh.quaternion.clone();group.add(body.mesh);seen=design;seenShirt=colour;
    }).catch(()=>{retry=performance.now()+3000;}).finally(()=>{pending=false;});
  }
  return {
    dress(design){desired=tidyPerson(design);},
    // `turn` is how far a carrying car has turned since the pose was taken in it.
    // `hidden` is for someone inside an aircraft, a boat or a bus, where nobody is drawn.
    frame(pose,heading,f,now,teamColour=null,turn=0,hidden=false,phone=0,bicycle=null){
      shirt=teamColour;
      load(now);
      if(!body)return;
      if(handset)handset.phone.visible=false;
      body.mesh.visible=!hidden;
      if(hidden)return;
      body.mesh.rotation.set(bicycle?.rotation.x||0,heading+(pose?.[3]||0),bicycle?.rotation.z||0,'YXZ');
      if(!pose)return;
      const c=Math.cos(turn),s=Math.sin(turn);
      if(bicycle){
        // Apply the same interpolated hub offset to the skeleton and
        // frame. Both are children of the peer, in different yaw spaces.
        const ahead=bicycle.position.z;
        body.mesh.position.set(ahead*Math.sin(heading),bicycle.position.y,ahead*Math.cos(heading));
      }else body.mesh.position.set(pose[0]*c+pose[2]*s,pose[1],pose[2]*c-pose[0]*s);
      if(previousPose!==pose[7]){bytes=atob(pose[7]);previousPose=pose[7];}
      if(bytes.length!==body.bones.length*4)return;
      body.bones[body.rig.index.get('pelvis')].position.set(pose[4],pose[5],pose[6]);
      for(let i=0;i<body.bones.length;i++){
        const k=i*4;
        target.set((bytes.charCodeAt(k)-128)/127,(bytes.charCodeAt(k+1)-128)/127,
          (bytes.charCodeAt(k+2)-128)/127,(bytes.charCodeAt(k+3)-128)/127).normalize();
        body.bones[i].quaternion.slerp(target,f);
      }
      if(validPhone(phone)){
        if(!handset){
          handset=createHandset();
          handset.phone.traverse(part=>layers.forEach(layer=>part.layers.enable(layer)));
          placeHandset(handset.phone,body);
          body.bones[body.rig.index.get('hand_l')].add(handset.phone);
        }
        handset.phone.visible=true;
        handset.paint(phone);
      }
    },
    /** Show or put away the pistol in their hand. */
    arm(show){
      if(!body || !makeGun)return;
      if(show && !gun)gun=makeGun(body);
      if(gun)gun.visible=show && body.mesh.visible;
    },
    /** Where a joint of the body is as it is drawn now, written to `point`, or nothing while there is no body to ask. */
    joint(name,point){
      const bone=body?.mesh.visible ? body.bones[body.rig.index.get(name)] : null;
      return bone ? bone.getWorldPosition(point) : null;
    },
    placeCarry(prop,heading){
      const hand=body?.bones[body.rig.index.get('hand_l')];
      if(hand){
        hand.getWorldPosition(prop.position);group.worldToLocal(prop.position);prop.position.y+=.025;
      }else prop.position.set(.15*Math.cos(heading)+.28*Math.sin(heading),1.02,.28*Math.cos(heading)-.15*Math.sin(heading));
      prop.rotation.y=heading;
    },
    dispose(){disposed=true;handset?.dispose();if(body){dropGun();group.remove(body.mesh);body.dispose();}}
  };
}
