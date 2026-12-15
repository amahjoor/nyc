import {Matrix4, MathUtils, Quaternion, Vector3} from './vendor/three.module.min.js';

// Frame an in-person exchange in the part of the screen left open by its controls.
export function createConversationCamera(camera) {
  const eye=new Vector3(), focus=new Vector3(), face=new Vector3(), direction=new Vector3();
  const rotation=new Matrix4(), targetRotation=new Quaternion();
  let previous,returning,entry=0,offsetX=0,offsetY=0;
  function save(player,frame){
    frame.eye.copy(camera.position);frame.turn.copy(camera.quaternion);
    frame.fov=camera.fov;frame.near=camera.near;
    frame.x=player.x;frame.y=player.y||0;frame.z=player.z;
    return frame;
  }
  const sight=new Vector3(),shoulder=new Vector3();
  function patioView(person,playerEye,clearance){
    // Check the path at head height. A ray from the low composition
    // target can start inside a chair and collapse the lens onto a lap.
    sight.copy(focus);
    sight.y=Math.max(focus.y+.19,person.tableGlass.y+.54);
    const dx=playerEye.x-sight.x,dz=playerEye.z-sight.z;
    const distance=Math.max(.05,Math.hypot(dx,dz));
    const x=dx/distance,z=dz/distance;
    // Start on the open side of the table. Try the other shoulder if
    // a planter, tree or the shop wall is in the way.
    const seat=person.seat;
    let side=seat && seat.nx*z-seat.nz*x<0?-1:1;
    shoulder.copy(playerEye);
    let best=0;
    for(let i=0;i<2;i++,side=-side){
      // Keep a full shoulder in the foreground beyond the chase fade.
      direction.set(dx+.84*x+.80*z*side,playerEye.y+.087-sight.y,dz+.84*z-.80*x*side);
      const reach=direction.length();
      direction.divideScalar(reach);
      const clear=clearance(sight,direction,reach);
      const use=Math.min(reach,clear-.065);
      if(use>best){best=use;shoulder.copy(sight).addScaledVector(direction,use);}
      if(use>=reach-.07)break;
    }
    // The player is already standing on this part of the sidewalk.
    // Never push into the guest when both paths begin inside furniture.
    if(best<.82)shoulder.set(playerEye.x+.56*z,playerEye.y+.087,playerEye.z-.56*x);
    return shoulder;
  }
  function faceOf(person,facePosition){
    if(facePosition?.(person,face))return;
    const tall=person.look?.height || 1.76;
    const stand=tall*.91, seated=(person.seat?.seatHeight ?? .46)+tall*.43;
    face.set(person.x,(person.y||0)+(person.sitting?seated:stand),person.z);
  }
  return {
    // Use the same face the camera will follow. Someone brushing past a
    // shoulder shouldn't steal a greeting meant for a guest at a table.
    speaker(player,people,available,facePosition){
      camera.getWorldDirection(direction);
      let nearest,reach=4,watching,best=Infinity;
      for(const person of people){
        const d=Math.hypot(person.x-player.x,person.z-player.z,(person.y??0)-(player.y??0));
        if(!(d<4) || !available(person))continue;
        if(d<reach){nearest=person;reach=d;}
        if((person.x-player.x)*direction.x+(person.z-player.z)*direction.z<-.24)continue;
        faceOf(person,facePosition);
        face.sub(camera.position);
        const depth=face.dot(direction);
        if(depth<.24)continue;
        // Include the shoulders and a little space above the head. The
        // narrow angular margin works from either side of the player.
        face.addScaledVector(direction,-depth);
        // A seated reader may dip below the centreline of the chase view.
        const dy=face.y-MathUtils.clamp(face.y,person.sitting?-.28:-.09,.34);
        const miss=Math.hypot(face.x,dy,face.z);
        if(miss>.215+.046*depth)continue;
        const score=miss+.12*d;
        if(score<best){watching=person;best=score;}
      }
      // At contact distance two projected shoulders can be indistinguishable.
      return reach<.24?nearest:watching||nearest||null;
    },
    update({person, player, playerEye, firstPerson, facePosition, clearance, panel, width, height, dt}) {
      const tall=person.look?.height || 1.76;
      faceOf(person,facePosition);
      // Keep the phone, hands and glass in the shot without following
      // the moving wrist. The tabletop is a stable composition anchor.
      const mark=person.sitting && person.tableGlass;
      const table=mark?.patio && Number.isFinite(mark.x+mark.y+mark.z) && mark;
      if(table){
        face.x+=(table.x-face.x)*.32;
        face.z+=(table.z-face.z)*.32;
        face.y-=MathUtils.clamp((face.y-table.y)*.38,.13,.225);
      }
      if (!previous) {
        if(returning){
          previous=returning.goal;
          offsetX*=returning.weight;offsetY*=returning.weight;
          returning=null;
        }else{
          previous=save(player,{eye:new Vector3(),turn:new Quaternion()});
          offsetX=offsetY=0;
        }
        focus.copy(face);
        entry=0;
      }
      // Ease into the shot. Use its end position for the field of view
      // so moving past a tree doesn't zoom in and then out again.
      let blend=1-Math.exp(-10*dt);
      if(entry<.44){
        const start=MathUtils.smoothstep(entry,0,.44);
        entry+=Math.min(dt,.075);
        blend=start>.99999?1:(MathUtils.smoothstep(entry,0,.44)-start)/(1-start);
      }
      focus.lerp(face,1-Math.exp(-12*dt));
      if (firstPerson) eye.copy(playerEye);
      else if(table)eye.copy(patioView(person,playerEye,clearance));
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
      }
      if(firstPerson)camera.position.copy(eye);
      else camera.position.lerp(eye,blend);
      targetRotation.setFromRotationMatrix(rotation.lookAt(eye,focus,camera.up));
      camera.quaternion.slerp(targetRotation,blend);
      const stacked=width<=720, freeWidth=stacked ? width : Math.max(1,panel.left), freeHeight=stacked ? Math.max(1,panel.top) : height;
      const span=table?Math.max(.535,.36*freeHeight/freeWidth):Math.max(.34,.20*freeHeight/freeWidth);
      const halfHeight=tall/1.76*span*height/freeHeight;
      const fov=MathUtils.radToDeg(2*Math.atan(halfHeight/Math.max(.12,eye.distanceTo(focus))));
      camera.fov=MathUtils.lerp(camera.fov,MathUtils.clamp(fov,20,table?76:64),blend);
      camera.near=.035;
      offsetX=MathUtils.lerp(offsetX,(width-freeWidth)/2,blend);
      offsetY=MathUtils.lerp(offsetY,(height-freeHeight)/2,blend);
      camera.setViewOffset(width,height,offsetX,offsetY,width,height);
    },
    release(player,smooth=false) {
      // Give the chase camera its own previous sample, never a weighted
      // sample of the close-up. Movement and look input stay live.
      if(returning){
        camera.position.copy(returning.goal.eye);
        camera.quaternion.copy(returning.goal.turn);
        camera.fov=returning.goal.fov;
        camera.near=returning.goal.near;
        if(!smooth)returning=null;
      }
      if (!previous) return;
      if(smooth){
        returning={time:0,eye:camera.position.clone(),goal:previous,turn:camera.quaternion.clone(),
          fov:camera.fov,near:camera.near,width:camera.view.fullWidth,height:camera.view.fullHeight,
          x:player.x,y:player.y||0,z:player.z};
      }
      camera.position.copy(previous.eye);
      camera.position.x+=player.x-previous.x; camera.position.y+=(player.y||0)-previous.y; camera.position.z+=player.z-previous.z;
      camera.quaternion.copy(previous.turn); camera.fov=previous.fov; camera.near=previous.near;
      camera.clearViewOffset(); previous=null;
    },
    resume(player,dt) {
      if(!returning)return;
      const from=returning;
      from.time+=Math.min(.084,dt);
      if(from.time>=.39){returning=null;return;}
      save(player,from.goal);
      const w=from.weight=1-MathUtils.smoothstep(from.time,0,.39);
      eye.set(player.x-from.x,(player.y||0)-from.y,player.z-from.z).add(from.eye);
      camera.position.lerp(eye,w);
      camera.quaternion.slerp(from.turn,w);
      camera.fov=MathUtils.lerp(camera.fov,from.fov,w);
      camera.near=MathUtils.lerp(camera.near,from.near,w);
      const {width,height}=from;
      camera.setViewOffset(width,height,offsetX*w,offsetY*w,width,height);
    },
  };
}
