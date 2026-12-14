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

// Convert a moving obstacle's closing distance to the equivalent
// distance for a stationary stop, so the nearest hazard wins.
export function closingRoom(speed,lead,gap){
  return lead>=speed?Infinity:gap*(speed/(speed-lead))**2;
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
    // The driver may have seen an obstacle too late for a comfortable
    // stop. Brake immediately up to the available tire grip.
    const required=speed*speed/(2*Math.max(.02,yieldRoom));
    if(required>2.85)acceleration=Math.min(acceleration,-Math.min(9.3,required));
  }
  if(speed<=.01 && change>=0)acceleration=Math.max(0,acceleration);
  car.speed=Math.max(0,speed+acceleration*dt);
  car.longitudinalAcceleration=(car.speed-speed)/dt;
}

// Project both ends of the vehicle through the crosswalk. A person at the
// curb can step into the lane before the rear bumper clears it. Conversely,
// somebody already walking out of the lane needn't bring traffic to a halt.
export function crossingLimit(car,walker,sin,cos,halfLength,halfWidth,range){
  const dx=walker.x-car.x,dz=walker.z-car.z;
  if(Math.abs(dx)>range || Math.abs(dz)>range)return null;
  const along=dx*sin+dz*cos;
  if(along<=0 || along>range)return null;
  const across=dx*cos-dz*sin;
  const speed=Math.max(0,car.speed||0),pace=walker.speed||0;
  const heading=walker.heading??walker.angle??0;
  const vx=walker.gaitX??walker.velocityX??(pace?Math.sin(heading)*pace:0);
  const vz=walker.gaitZ??walker.velocityZ??(pace?Math.cos(heading)*pace:0);
  const advance=vx*sin+vz*cos,side=vx*cos-vz*sin;
  const bicycle=walker.edge?.lane || walker.pedal!=null;
  const width=halfWidth+(bicycle?.814:.663);
  if(Math.abs(across)>width && across*side>=0)return null;
  // At a standstill look far enough ahead to decide when to start.
  const rate=Math.max(1.8,speed-advance);
  const first=Math.max(0,Math.min(2.15,(along-halfLength-1.22)/rate-.32));
  const last=Math.min(3.36,(along+halfLength+1.13)/rate+.37);
  const near=across+first*side,far=across+last*side;
  if((near>width && far>width) || (near<-width && far<-width))return null;
  const lead=Math.max(0,advance);
  const distance=along-halfLength+Math.min(0,advance)*first;
  const limit=followingSpeed(distance,lead,1.71,1.29,2.16);
  // The emergency stopping requirement is based on relative speed.
  const room=closingRoom(speed,lead,distance-1.07);
  return {limit,room};
}
