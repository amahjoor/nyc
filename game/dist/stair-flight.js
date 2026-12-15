// Distances are measured in treads, with integer positions at tread
// centres. Physics stands on a step. The hips and camera follow the line
// through its neighbours, leaving the ankles to bridge the difference.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));

export function treadLevel(flight,step){
  const {count,rise,lip}=flight;
  return clamp(step,0,count)*rise+clamp(step-count+1,0,1)*lip;
}

export function stairFlight(u,run,rise,count,angle,lip=0){
  if(u<=-1 || u>=count+1)return null;
  const k=clamp(Math.min(1+u,1+count-u),0,1);
  const index=clamp(Math.floor(u+.5),0,count);
  const flight={u,run,rise,count,angle,lip,index,weight:k*k*(3-2*k)};
  flight.offset=treadLevel(flight,u)-treadLevel(flight,index);
  return flight;
}

// Let the ground controller handle acceleration. A walking player takes
// one step per tread. A run quickens those steps up to the gait limit.
export function stairSpeed(flight,speed){
  if(!flight)return speed;
  const rate=clamp(3.36+(speed-1.85)*.57,2.82,5.26);
  return speed+flight.weight*(Math.min(speed,flight.run*rate)-speed);
}
