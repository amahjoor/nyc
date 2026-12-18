// Signed wheel travel in metres, pedal and steering angles in radians.
// Player input is resolved at the fixed physics rate. Render frames never
// advance a crank when the simulation is paused.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const damp=(value,target,k,dt)=>value+(target-value)*(1-Math.exp(-k*dt));
const brake=(v,amount)=>Math.sign(v)*Math.max(0,Math.abs(v)-amount);

export function mountedBike(){
  return {travel:0,frontTravel:0,frontSpeed:0,phase:0,cadence:0,steer:0,grade:0,reverseWait:0,
    shuffle:0,backing:0,lift:0,rate:0,settle:0,braking:false};
}

export function driveBike(p,b,input,grade,wet,dt){
  const back=input.forward<-.08;
  const braking=input.brake || input.handbrake && !back;
  const friction=1-.27*clamp(wet||0,0,1);
  let speed=p.speed;
  b.braking=braking || back && speed>.02;
  // Hold the rear brake through a stop, then put feet down and
  // walk the bike back. The separate brake can hold it indefinitely.
  b.reverseWait=back && !braking && speed<=.02?b.reverseWait+dt:0;
  const pushing=b.reverseWait>.23;
  const effort=!braking && !back?Math.max(0,input.forward):0;
  if(braking || back && !pushing || speed<0 && !back){
    speed=brake(speed,dt*(speed<0?4.8:7.45*friction));
  }else if(pushing){
    speed=damp(speed,-1.32*Math.abs(input.forward),5.2,dt);
  }else{
    const pedal=effort*(input.run?4.65:3.34)/(1+.009*speed*speed);
    const coast=-9.81*grade/Math.sqrt(1+grade*grade)-.19-.022*speed*speed;
    const pull=pedal+coast-.068*speed*Math.abs(b.steer);
    speed=clamp(speed+pull*dt,0,15.2);
  }
  b.backing=damp(b.backing,pushing?1:0,11,dt);
  b.grade=damp(b.grade,Math.atan(grade),13,dt);
  b.steer=damp(b.steer,-input.turn,Math.abs(speed)>6?6.8:10.2,dt);

  // Pedal torque unweights the fork. The balance point falls away at
  // walking speed, with the bars turned, or when the rear brake bites.
  const lifting=input.wheelie && speed>1.25 && !b.braking && effort>.06 && !b.settle;
  const balance=clamp((speed-1.25)/1.6,0,1)*(.61+.125*effort+.035*Number(input.run));
  const goal=lifting?balance*(1-.57*b.steer*b.steer)+.012*Math.sin(b.phase*2):0;
  const spring=lifting?65:b.braking?125:62;
  b.rate=clamp(b.rate+(spring*(goal-b.lift)-Math.sqrt(spring)*1.48*b.rate)*dt,-2.85,2.65);
  b.lift=clamp(b.lift+b.rate*dt,0,.855);
  if(!b.lift && b.rate<0){
    if(b.rate<-.48)b.settle=.12;
    b.rate=0;
  }
  b.settle=Math.max(0,b.settle-dt);

  // Bicycle model with a 1.04 m wheelbase. Limit lateral acceleration
  // on fast descents. Rolling backwards also reverses the yaw response.
  const steer=.718*b.steer/(1+.035*speed*speed);
  const limit=Math.min(1.84,7.36*friction/Math.max(1,Math.abs(speed)));
  const rate=clamp(speed*Math.tan(steer)/1.04,-limit,limit)*(1-.76*b.lift);
  p.angle+=rate*dt;
  p.speed=speed || 0;
  p.velocityX=Math.sin(p.angle)*speed;
  p.velocityZ=Math.cos(p.angle)*speed;
  const target=effort && speed>0?clamp(.58+speed*.104+(input.run?.24:0),0,1.9)*effort:0;
  b.cadence=damp(b.cadence,target,target?8:12,dt);
  if(b.cadence<.01 && !target)b.cadence=0;
}

export function rollBike(b,speed,dt){
  b.travel+=speed*dt;
  // A free front wheel keeps spinning in the air. The rear wheel and
  // pedals are on separate shafts, so the cranks can stop when coasting.
  b.frontSpeed=b.lift>.05?b.frontSpeed*Math.exp(-dt*.16):speed;
  b.frontTravel+=b.frontSpeed*dt;
  if(speed<0)b.shuffle-=speed*dt*2*Math.PI/1.08;
  if(speed>0)b.phase=(b.phase+dt*b.cadence*2*Math.PI)%(2*Math.PI);
}
