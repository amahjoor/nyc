// All distances below start at the bumpers. A driver watches the speed
// of the lead vehicle as well as the distance to its rear, so a closing
// car can lift off early without holding back a queue pulling away.
export function followingSpeed(gap,lead,rest,headway,braking){
  const space=gap-rest;
  if(space<=0)return 0;
  const following=space/headway;
  const closingRoom=space-headway*lead;
  if(closingRoom<=0)return following;
  return Math.min(following,lead+Math.sqrt(1+2*braking*closingRoom)-1);
}

// Blend normal pedal movements through zero acceleration, retaining a
// quicker response when a new obstruction appears inside braking distance.
// One signed acceleration also drives the visible suspension pitch.
export function trafficSpeed(car,target,pace,dt,yieldRoom=Infinity){
  if(!(dt>0))return;
  const speed=car.speed,change=target-speed;
  const request=change*(1-Math.exp(-2.8*dt))/dt;
  const lift=Math.max(0,-change-.91);
  const limit=car.rideHurry?5.5:1.6+pace;
  const desired=Math.max(-Math.min(7.7,3.1+.63*lift),Math.min(limit,request));
  const previous=car.longitudinalAcceleration||0;
  const rising=car.rideHurry?13.2:5.85+pace;
  const falling=5.6+pace+Math.min(35,lift*7.1);
  let acceleration=Math.max(previous-falling*dt,Math.min(previous+rising*dt,desired));
  // A driver does not keep pressing the accelerator after seeing a cut-in.
  if(change<0)acceleration=Math.min(acceleration,-Math.min(7.7,lift*1.19));
  if(yieldRoom<Infinity){
    // The driver may have seen a pedestrian too late for a comfortable
    // stop. Brake immediately up to the available tire grip.
    const required=speed*speed/(2*Math.max(.02,yieldRoom));
    if(required>2.85)acceleration=Math.min(acceleration,-Math.min(9.3,required));
  }
  if(speed<=.01 && change>=0)acceleration=Math.max(0,acceleration);
  car.speed=Math.max(0,speed+acceleration*dt);
  car.longitudinalAcceleration=(car.speed-speed)/dt;
}
