// Door coordinates in the vehicle's local frame. The driver is at +X in
// front. Seat transforms in cabin-fit.js account for each model's width.
export const RIDER_SEATS=[{side:-1,along:0},{side:-1,along:-.76},{side:1,along:-.76}];
export const occupiedSeat=(seat,taken)=>taken.some(([side,along])=>Math.abs(side-seat.side)<.5 && Math.abs(along-seat.along)<.4);
export const passengerSeat=(side,along)=>RIDER_SEATS.some(s=>s.side===side && s.along===along);

export function nearestPassengerSeat(car,player,taken=[],rear=false){
  const dx=player.x-car.x,dz=player.z-car.z;
  const across=dx*Math.cos(car.angle)-dz*Math.sin(car.angle);
  const along=dx*Math.sin(car.angle)+dz*Math.cos(car.angle);
  const distance=s=>Math.hypot(across-s.side,along-s.along)+(rear && s.along===0?4:0);
  let best=null;
  for(const seat of RIDER_SEATS){
    if(occupiedSeat(seat,taken))continue;
    if(!best || distance(seat)<distance(best))best=seat;
  }
  return best && {...best};
}

// Called synchronously by the lobby as each report arrives. A report for
// an earlier door can still be in flight after a passenger is reseated.
// Keep the awarded seat stable until that passenger actually steps out.
export function claimSeat(p,request,players,now){
  const [id,side,along]=request;
  const taken=[];
  let driver=false,waiting=false;
  for(const other of players.values()){
    if(other.space!==p.space || Math.hypot(other.x-p.x,other.z-p.z)>40 || Math.abs(other.y-p.y)>6)continue;
    if(other!==p && other.seat?.[0]===id)taken.push([other.seat[1],other.seat[2]]);
    if(other.ride?.[0]===id && (other!==p || other.ride[1]==='taxi' && other.ride[13]&32))driver=true;
    const cab=other.cab;
    if(cab && cab[0]===id && cab[1]==='taxi' && (cab[13]&33)===33 &&
      Math.abs(cab[6])<1 && Math.hypot(cab[2]-p.x,cab[4]-p.z)<9)waiting=true;
  }
  if(driver || waiting)p.lastSeatDriver=now;
  // A parked car can have a brief gap between drivers. Retain its
  // existing passengers, without admitting new ones during the handoff.
  else if(p.seat?.[0]!==id || now-p.lastSeatDriver>12000)return null;
  // Hold the back seat behind the driver for the caller at pickup.
  if(waiting && !driver)taken.push([1,-.76]);
  const free=RIDER_SEATS.filter(v=>!occupiedSeat(v,taken));
  if(!free.length)return null;
  const prior=p.seat?.[0]===id && free.find(s=>s.side===p.seat[1] && s.along===p.seat[2]);
  const distance=s=>Math.hypot(s.side-side,s.along-along);
  const selected=prior || free.reduce((a,b)=>distance(a)<=distance(b)?a:b);
  return [id,selected.side,selected.along];
}
