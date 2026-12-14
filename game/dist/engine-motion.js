// A presentation model for the instruments and engine layers. The calibrated
// 0–60 and stopping curves are still authoritative for tire forces.
// Ratios are expressed as road speeds in m/s at the indicated redline.
const ratios=[14,23,34,46,61,79];
const ease=(value,target,rate,dt)=>value+(target-value)*(1-Math.exp(-dt*rate));

export function isElectric(car){
  return car.identity?.performance?.fuel==='E' || (!car.identity?.performance?.fuel && car.identity?.make==='Tesla');
}

// Also drives nearby kinematic cars from their observed change in speed.
// Caller owns the state, so a muted game uses the same shift timing.
export function advanceEngine(state,car,demand,dt){
  const speed=Math.abs(car.speed||0);
  const reverse=Boolean(car.reversing || car.speed<-.1);
  const electric=isElectric(car),diesel=car.identity?.performance?.fuel==='D';
  const idle=diesel?680:790;
  const redline=diesel?4500:car.identity?.performance?.hp>=300||car.shape==='coupe'?7200:6400;
  const fresh=!state || state.reverse!==reverse || state.electric!==electric;
  const load=fresh?demand:ease(state.load,demand,8,dt);
  // Let a foot move from the throttle to the brake. Two keyboard events
  // can also arrive a frame or two apart on a busy block.
  const coastHold=fresh || demand>.08 ? 0 : state.load>.44 && !car.braking ? .21 :
    Math.max(0,(state.coastHold||0)-dt);
  let hold=fresh?0:Math.max(0,state.hold-dt);
  // A light foot selects a high gear early. Under load, hold the ratio
  // longer. The gap between up and down points avoids shift hunting.
  const up=.45+.5*load,down=.32+.41*load;
  let gear=fresh?0:state.gear;
  if(electric || reverse || speed<.5)gear=0;
  else if(fresh){
    while(gear<ratios.length-1 && speed>up*ratios[gear])gear++;
  }else if(!hold){
    // Lifting to stop is not a request to cruise in a higher gear.
    // Retain engine braking as load decays, then step down as usual.
    if(!car.braking && !coastHold && gear<ratios.length-1 && speed>up*ratios[gear])gear++;
    else if(gear>0 && speed<down*ratios[gear-1])gear--;
  }
  if(!fresh && gear!==state.gear && speed>.5)hold=.36;
  const shifting=hold>.23;
  const coupled=redline*speed/(reverse?13:ratios[gear]);
  const target=Math.min(redline,Math.max(idle+load*redline*.25,coupled));
  const rpm=electric?0:fresh?target:ease(state.rpm,target,shifting?15:10,dt);
  const revs=electric?0:.82+1.05*(rpm-idle)/(redline-idle);
  return Object.assign(state||{},{gear,reverse,electric,hold,coastHold,load,redline,rpm,revs,shifting});
}
