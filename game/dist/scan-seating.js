// Metres in the baked Poly Haven scans. The chairs are tucked under the
// table at different angles. Pull each one out along its own backrest normal
// before measuring the set for the kerb, cycle lane and entry clearances.
const facing = {chair_01:Math.atan2(-.139,-.356), chair_02:Math.atan2(-.056,.378)};
export function makeSeatRoom(geometry,part){
  const angle=facing[part];
  if(angle!=null)geometry.translate(-.235*Math.sin(angle),0,-.235*Math.cos(angle));
}

// The centre of the slats is forward of the collision pivot. Rotate that
// offset around the same point as the instance, including after streaming.
export function trackScanPiece(piece,part,turn,size,table){
  const angle=turn+(facing[part]??0),chair=part!=='table';
  const anchor=chair ? {
    propId:piece.id,seatKind:'chair',seatHeight:.397*size,
    seatDepth:.37*size,seatWidth:.38*size,table
  } : table;
  const offset=chair ? .124*size : 0;
  const draw=piece.draw;
  function update(pose) {
    const heading=angle+(pose?.yaw||0);
    anchor.x=piece.x+(pose?.dx||0)+offset*Math.sin(heading);
    anchor.z=piece.z+(pose?.dz||0)+offset*Math.cos(heading);
    anchor.y=piece.y+(pose?.lift||0);
    anchor.heading=heading;
    anchor.moving=!!pose && !pose.settled;
    anchor.tipped=pose?.tilt>.16;
  }
  piece.draw=pose=>{draw(pose);update(pose);};
  update();
  if(chair){piece.seat=anchor;return anchor;}
}

// Keep the sculpted tables, chairs and benches free of props from the
// neighbouring storefront too. The other object is a capsule in plan view.
export function crowdsSeat(body,seats){
  for(const seat of seats){
    if(Math.abs(body.y-seat.y)>1.2)continue;
    for(const q of seat.table?[seat,seat.table]:[seat]){
      const x=q.x-body.x,z=q.z-body.z,r=body.radius+.42;
      const along=Math.max(-body.half,Math.min(body.half,x*body.tx+z*body.tz));
      const dx=x-along*body.tx,dz=z-along*body.tz;
      if(dx*dx+dz*dz<r*r)return true;
    }
  }
  return false;
}

export function benchPlaces(body,heading,size) {
  return [-.256,.256].map(side=>({
    x:body.x+size*side*Math.cos(heading),y:body.y,z:body.z-size*side*Math.sin(heading),
    heading,seatKind:'bench',seatHeight:.651*.72*size,seatWidth:.5*size,seatDepth:.42*size,
    shelter:true // The back is against the wall.
  }));
}
