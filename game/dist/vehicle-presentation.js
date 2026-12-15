const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const bodyHeights = {coupe:1.34, suv:1.76, minivan:1.78, pickup:1.84, van:2.12};
const approach = (value, target, rate, dt) => value + (target - value) * -Math.expm1(-rate * dt);

// At eye level an approaching cab can envelop the lens, even with an
// unobstructed player. Sample the *drawn* roof along the actual damped boom.
// Clear it immediately, then ease back down after it leaves the frame.
export function clearTraffic(eye, aim, chase, cars, roofAt, dt,boarding=null) {
  const dx=eye.x-aim.x, dz=eye.z-aim.z, length=Math.hypot(dx,dz);
  let lift=0;
  if(length>.4)for(const car of cars) {
    // When the player sits, the aim point moves inside this roof. Trying
    // to see through it makes the boom leap up and immediately fall.
    if(boarding!=null && car.id===boarding)continue;
    const x=car.x-aim.x,z=car.z-aim.z;
    if(Math.abs(x)>length+4 || Math.abs(z)>length+4 || Math.abs((car.y||0)-aim.y)>4)continue;
    const near=clamp((x*dx+z*dz)/(length*length),0,1);
    if((x-near*dx)**2+(z-near*dz)**2>16)continue;
    for(let d=length;d>.45;d-=.34) {
      const t=d/length;
      const roof=roofAt(car,aim.x+dx*t,aim.z+dz*t,.18);
      if(roof==null || roof>aim.y+1.6)continue;
      // Clear a ray to the lower back too. Just clearing the eye-to-head
      // line lets a roof fill half the frame. Leave room for a cab light.
      const lower=aim.y-.68,bias=.08+.38*t+(car.type==='taxi'?.16:0);
      lift=Math.max(lift,(roof+bias-lower)/Math.max(.32,t)+lower-eye.y);
    }
  }
  chase.trafficLift=Math.max(Math.min(1.9,lift),approach(chase.trafficLift||0,0,5,clamp(dt,0,.25)));
  eye.y+=chase.trafficLift;
}

/** Visual suspension only. Measured contact heights and driving physics stay intact. */
export function updateRide(previous, car, dt) {
  const target = { x: finite(car.x), z: finite(car.z), height: finite(car.y), pitch: finite(car.pitch), roll: finite(car.roll) };
  const reset = !previous || Math.hypot(target.x-previous.x,target.z-previous.z)>20 || Math.abs(target.height-previous.height)>4;
  if (reset) return {...target, leanPitch:0, leanRoll:0, pitchRate:0, rollRate:0};
  const seconds=clamp(finite(dt),0,.25);
  if (!seconds) return previous;
  // Short, bounded travel absorbs sharp DEM facet changes without letting the
  // body float far above the tires or cut deeply into a rising road surface.
  previous.height=clamp(approach(previous.height,target.height,14,seconds),target.height-.18,target.height+.18);
  previous.pitch=clamp(approach(previous.pitch,target.pitch,10,seconds),target.pitch-.14,target.pitch+.14);
  previous.roll=clamp(approach(previous.roll,target.roll,10,seconds),target.roll-.14,target.roll+.14);
  previous.x=target.x;previous.z=target.z;
  return previous;
}

// Damped suspension about the sprung body's equilibrium under the current
// load. Carry angular velocity through an S-bend or a brake release.
export function updateBodyLean(ride, car, dt) {
  const seconds = clamp(finite(dt), 0, .25);
  if (!seconds) return;
  const height = car.identity?.asset?.design?.H ?? bodyHeights[car.shape || car.identity?.shape || car.type] ?? 1.48;
  const leverage = clamp((height / 1.48) ** 2, .72, 1.8);
  const frequency = 13 / Math.sqrt(leverage), decay = frequency * .68;
  const oscillation = Math.sqrt(frequency ** 2 - decay ** 2);
  const envelope = Math.exp(-decay * seconds), cosine = Math.cos(oscillation * seconds);
  const sine = Math.sin(oscillation * seconds) / oscillation;
  function spring(angle, rate, target) {
    const displacement = ride[angle] - target, velocity = ride[rate];
    ride[angle] = target + envelope * (displacement * cosine + (velocity + decay * displacement) * sine);
    ride[rate] = envelope * (velocity * cosine - (decay * velocity + frequency ** 2 * displacement) * sine);
  }
  const speed = finite(car.speed);
  const lateral = finite(car.lateralAcceleration, finite(car._steering) * speed ** 2 / 6);
  spring('leanRoll', 'rollRate', clamp(lateral * .0058 * leverage, -.105, .105));
  spring('leanPitch', 'pitchRate', clamp(-finite(car.longitudinalAcceleration) * .005 * leverage, -.08, .08));
}

/** One vertical anchor for the camera eye and aim prevents terrain-induced nodding. */
export function updateChaseHeight(previous, point, dt, key, followPosition = false) {
  const target=finite(point.y), x=finite(point.x), z=finite(point.z);
  const seconds=clamp(finite(dt),0,.25);
  const nearby=previous && Math.hypot(x-previous.x,z-previous.z)<=20 && Math.abs(target-previous.height)<=4;
  const leaving=key==='walk' && nearby && String(previous.key).startsWith('car:') &&
    (point.move?.kind==='getOut' || point.move?.kind==='bail' || point.reaction?.exit);
  const moving=point.move?.access?.motion;
  const seated=nearby && previous.doorCar===key;
  if(!nearby || previous.key!==key && !leaving && !seated){
    previous={x,z,height:target,key};
    if(!moving)return previous;
  }
  if(seated){
    previous.key=key;previous.fromSeat=0;
    previous.doorCar=null;
  }
  // Keep the existing boom when the driver opens the door. Let the player
  // steer the same camera while it eases down to their shoulder.
  if(leaving){
    previous.key=key;
    previous.release=0;
    previous.duration=point.move?.kind==='getOut' ? .66 : .91;
  }
  if(previous.release!=null && previous.release<1){
    const t=previous.release=Math.min(1,previous.release+seconds/previous.duration);
    previous.fromSeat=1-t*t*(3-2*t);
  }
  if(key==='walk' && moving){
    previous.doorCar='car:'+point.move.car;
    previous.fromSeat=moving.weight;
    previous.release=null;
  }else if(previous.doorCar && key==='walk'){
    // Interrupted part way through the opening. Return to the pedestrian
    // framing from the last boom length, even after losing the car.
    previous.fromSeat=approach(previous.fromSeat,0,10,seconds);
    if(previous.fromSeat<.001){previous.fromSeat=0;previous.doorCar=null;}
  }
  const r=point.reaction;
  const load=r?.fall?clamp(r.roll ? r.roll.phase*1.37 : r.angle*.72,0,1):0;
  const rise=clamp(((r?.recover||0)-.28)/1.16,0,1);
  const low=load*load*(3-2*load)*(1-rise*rise*(3-2*rise));
  previous.lower=approach(previous.lower||0,low,9,seconds);
  if(previous.lower<.001 && !low)previous.lower=0;
  // A short compression follows the knees. Keep it out of the terrain
  // filter so a low refresh rate cannot stretch the landing or add pitch.
  previous.followY=approach(previous.followY??previous.height,target,followPosition?8:10,seconds);
  previous.height=previous.followY;
  const hit=point.touchdown;
  if(key==='walk' && hit && !r && !point.move && !point.water){
    const phase=clamp(hit.age<.118?hit.age/.118:(.38-hit.age)/.262,0,1);
    const weight=clamp((hit.impact-1.65)*.023,0,.138);
    previous.height-=phase*phase*(3-2*phase)*weight;
  }
  previous.x=followPosition?approach(previous.x,x,22,seconds):x;
  previous.z=followPosition?approach(previous.z,z,22,seconds):z;
  if(key==='walk' && moving?.seat){
    // The seat is off-centre. Bring focus to the axle line before the
    // root changes to the car, without moving the actual person.
    const a=point.angle-moving.yaw,cs=Math.cos(a),sn=Math.sin(a);
    previous.x-=(moving.x*cs+moving.z*sn)*moving.seat;
    previous.z-=(moving.z*cs-moving.x*sn)*moving.seat;
  }
  return previous;
}
