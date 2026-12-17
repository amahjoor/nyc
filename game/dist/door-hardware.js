// Local +X is the driver's side, +Z is forward. All door paths use metres
// in this frame, including when the chassis is moving under the player.
const CROSS_SEAT_SECONDS=.56;
export const DOOR_SWING=1.08;
export const INSIDE_GRIP={x:-.146,y:.48,z:-.58};

// A guest can open the passenger door while the driver uses the other
// side. Remote angles are for the bodywork and lighting only.
export function visibleDoor(car,side){
  const remote=side===1?car.peerDoors?.left:car.peerDoors?.right;
  const partner=side===1?car.crewDoors?.left:car.crewDoors?.right;
  return Math.max(partner||0,remote||0,car.doorSide===side?car.doorOpen||0:0);
}

// Freeze the measurements at the start of a move. A more detailed model
// arriving from the vehicle worker should never change a path mid-step.
export function doorFrame(sim,car,side,seatSide=1){
  const detail=sim.carDetail?.(car);
  const design=car.identity?.asset?.design,profile=detail?.driver?.userData.cabin;
  const w=detail?.width??(design?.W||1.86)*.5,h=detail?.height??design?.H??1.48;
  const hinge=detail?.hinge??.96,latch=detail?.latch??-.045;
  const pull=detail?.pull??{x:w+.035,y:h*.545,z:latch+.17};
  const cabin=profile||{sx:w/.93,sy:1,sz:1,y:.56,z:0,front:1.39,rear:1.34};
  const inner=detail?.innerPull||{x:INSIDE_GRIP.x*w/.92,y:INSIDE_GRIP.y*h,z:INSIDE_GRIP.z*(hinge-latch)};
  // Limit the path of the trailing edge. Opening a long door through
  // the same angle as a small sedan would put the grip out of reach.
  const swing=Math.asin(Math.min(Math.sin(DOOR_SWING),.831/(hinge-latch)))/DOOR_SWING;
  return {side,seatSide,w,h,hinge,latch,pull,cabin,inner,swing,
    seatX:seatSide*.39*cabin.sx,seatZ:cabin.z,cross:side===seatSide?0:CROSS_SEAT_SECONDS,
    standX:side*(w+.435),standZ:latch-.143};
}

// Track either the exterior pull or the recessed grip on the inside.
export function doorGrip(frame,open,inside=false){
  const {hinge,w,pull,side,inner}=frame;
  const a=DOOR_SWING*open,c=Math.cos(a),s=Math.sin(a);
  const x=inside?inner.x:pull.x-w, z=inside?inner.z:pull.z-hinge;
  return {x:side*(w+x*c-z*s),y:inside?inner.y:pull.y,z:hinge+x*s+z*c};
}
