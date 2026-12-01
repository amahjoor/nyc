import {Matrix4, MathUtils, Quaternion, Vector3} from './vendor/three.module.min.js';

// Frame an in-person exchange in the part of the screen left open by its controls.
export function createConversationCamera(camera) {
  const eye=new Vector3(), focus=new Vector3(), face=new Vector3(), direction=new Vector3();
  const rotation=new Matrix4(), targetRotation=new Quaternion();
  let previous, offsetX=0, offsetY=0;
  return {
    update({person, player, playerEye, firstPerson, facePosition, clearance, panel, width, height, dt}) {
      const tall=person.look?.height || 1.76;
      if (!facePosition(person,face)) {
        const stand=tall*.91, seated=(person.seat?.seatHeight ?? .46)+tall*.43;
        face.set(person.x,(person.y||0)+(person.sitting?seated:stand),person.z);
      }
      if (!previous) {
        previous={eye:camera.position.clone(),turn:camera.quaternion.clone(),fov:camera.fov,near:camera.near,x:player.x,y:player.y||0,z:player.z};
        focus.copy(face); offsetX=offsetY=0;
      }
      const blend=1-Math.exp(-10*dt);
      focus.lerp(face,1-Math.exp(-12*dt));
      if (firstPerson) camera.position.copy(playerEye);
      else {
        direction.set(player.x-focus.x,0,player.z-focus.z);
        const distance=direction.length(), heading=person.heading ?? person.angle ?? 0;
        const frontX=Math.sin(heading), frontZ=Math.cos(heading);
        if (distance>.01) direction.divideScalar(distance); else direction.set(frontX,0,frontZ);
        // Someone in a chair or behind a counter can keep their body facing forward.
        const dot=direction.x*frontX+direction.z*frontZ, side=direction.x*frontZ-direction.z*frontX;
        const turn=Math.atan2(side,dot);
        const angle=heading+MathUtils.clamp(turn,-1.03,1.03)+(side<0?-.22:.22);
        direction.set(Math.sin(angle),MathUtils.clamp((playerEye.y-focus.y)*.27,-.15,.23),Math.cos(angle)).normalize();
        const reach=MathUtils.clamp(distance*.83,.94,1.45);
        const clear=clearance(focus,direction,reach);
        eye.copy(focus).addScaledVector(direction,Math.max(.12,Math.min(reach,clear-.055)));
        camera.position.lerp(eye,blend);
      }
      targetRotation.setFromRotationMatrix(rotation.lookAt(camera.position,focus,camera.up));
      camera.quaternion.slerp(targetRotation,blend);
      const stacked=width<=720, freeWidth=stacked ? width : Math.max(1,panel.left), freeHeight=stacked ? Math.max(1,panel.top) : height;
      const halfHeight=tall/1.76*Math.max(.34,.20*freeHeight/freeWidth)*height/freeHeight;
      const fov=MathUtils.radToDeg(2*Math.atan(halfHeight/Math.max(.12,camera.position.distanceTo(focus))));
      camera.fov=MathUtils.lerp(camera.fov,MathUtils.clamp(fov,20,64),blend);
      camera.near=.035;
      offsetX=MathUtils.lerp(offsetX,(width-freeWidth)/2,blend);
      offsetY=MathUtils.lerp(offsetY,(height-freeHeight)/2,blend);
      camera.setViewOffset(width,height,offsetX,offsetY,width,height);
    },
    release(player) {
      if (!previous) return;
      camera.position.copy(previous.eye);
      camera.position.x+=player.x-previous.x; camera.position.y+=(player.y||0)-previous.y; camera.position.z+=player.z-previous.z;
      camera.quaternion.copy(previous.turn); camera.fov=previous.fov; camera.near=previous.near;
      camera.clearViewOffset(); previous=null;
    },
  };
}
