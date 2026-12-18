const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));

// Speed is measured in the horizontal plane. Project gravity onto the
// surface, then back onto the board's horizontal direction of travel.
export function rollBoard(board,speed,grade,input,dt,canPush){
  const gravity=-9.81*grade/(1+grade*grade);
  const brake=input.brake ? 7:Math.max(0,-input.forward)*7;
  board.braking=brake>0 && speed>.1 && canPush;
  const wasPushing=board.pushing;
  // Hysteresis keeps both feet planted over short seams in the terrain.
  // If we cross pace during a stroke, finish the sweep before tucking.
  const cruising=8.6-clamp(gravity-.29,0,.85)*1.5;
  if(speed<cruising-1.1)board.coasting=false;
  if(speed>=cruising && (!wasPushing || board.phase>=.68 || board.phase<.09))board.coasting=true;
  board.pushing=canPush && !board.coasting && !board.braking && !board.manual && !board.load && input.forward>.05;
  const foot=input.pushFoot||1;
  if(board.pushing && (!wasPushing || foot!==board.pushFoot) && !board.kickWait){
    speed+=.62*clamp((9-speed)/3,0,1);
    board.kickWait=.32;
    board.pushFoot=foot;
    board.phase=0;
  }
  board.phase=board.pushing ? (board.phase+dt*1.36)%1:0;
  const tuck=canPush && !board.pushing && !board.braking && !board.manual && !board.load ?
    clamp((speed-6.2)/5,0,1)*clamp((gravity+.12)/.65,0,1):0;
  board.crouch=(board.crouch||0)+(tuck-(board.crouch||0))*(1-Math.exp(-5*dt));
  const stroke=Math.max(0,Math.sin((board.phase-.16)*2*Math.PI));
  const force=board.pushing ? input.forward*(1.1+7.8*stroke)*clamp((9.5-speed)/2,0,1):0;
  const drag=.11+.37*Math.abs(board.manual)+(.009-.0052*board.crouch)*speed*speed;
  const pace=speed+(gravity+force-brake-drag)*dt;
  // A rider who runs out of momentum on a bank rolls back fakie.
  board.reverse=pace<0 && gravity<-.8 && !brake && !board.pushing;
  return clamp(board.reverse?-pace:pace,0,17);
}

// The centre of the grip tape is the pivot. Match the kicked ends, the
// wheel contact patch and the inverted rim of the mesh in skateboard.js.
export function supportRadius(pitch,roll){
  const end=Math.abs(Math.sin(pitch)),up=Math.abs(Math.cos(pitch));
  const side=Math.abs(Math.sin(roll)),down=Math.cos(roll)*Math.sign(Math.cos(pitch));
  const wheel=.246*end+up*(.093*side+.065*down+.031);
  const wood=.418*end+up*(.078*side-.037*down+.006);
  return Math.max(wheel,wood,.31*end+up*(.107*side+.006));
}

export function shedBoard(p){
  const b=p.board,speed=Math.abs(p.speed);
  const side=Math.sign(b.lean)||b.pushFoot||1;
  const across=side*(.82+Math.min(speed,12)*.091);
  const pitch=(b.switch?-b.pitch:b.pitch)+b.pop,roll=b.lean+b.roll;
  const spin=side*(2.1+Math.min(10,speed*.82));
  return {x:p.x,y:p.y+supportRadius(pitch,roll)+.31*b.tuck,z:p.z,
    angle:p.angle+b.spin+b.shove+(b.switch?Math.PI:0),pitch,roll,side,age:0,
    vx:Math.sin(p.angle)*speed*.74+Math.cos(p.angle)*across,
    vz:Math.cos(p.angle)*speed*.74-Math.sin(p.angle)*across,
    vy:clamp((p.vy||0)+.96+speed*.064,-5,3.4),
    spin:spin*.38,tumble:spin,tip:(b.switch?-1:1)*(-1.15-.115*speed),
    taps:0,transportId:p.transportId};
}

function tap(board,force){
  if(force<.76 || board.age-board.lastTap<.085)return;
  board.lastTap=board.age;
  board.impact=force;
  board.taps++;
}

// Only one free deck can be in play. Three probes follow the length of
// the deck. An end hitting a wheel, post or wall also spins the deck.
export function advanceLooseBoard(sim,dt){
  const b=sim.looseBoard;
  if(b.settled)return;
  b.age+=dt;
  b.vy-=9.81*dt;
  b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;
  b.angle+=b.spin*dt;b.pitch+=b.tip*dt;b.roll+=b.tumble*dt;
  const dx=Math.sin(b.angle),dz=Math.cos(b.angle);
  for(const end of [.275,-.275,0]){
    const x=b.x+dx*end*Math.cos(b.pitch),z=b.z+dz*end*Math.cos(b.pitch);
    const y=b.y-end*Math.sin(b.pitch)-.06;
    const hit=sim._contact(x,z,.132,true,y,null,.15)||sim._nearCar(x,z,.132,null,y);
    if(!hit)continue;
    const {nx,nz}=hit;
    const closing=-nx*b.vx-nz*b.vz;
    b.x+=nx*(hit.depth+.001);b.z+=nz*(hit.depth+.001);
    if(closing<=0)continue;
    b.vx+=nx*closing*1.34;b.vz+=nz*closing*1.34;
    b.spin=clamp(b.spin+end*(nx*dz-nz*dx)*closing*3.3,-10,10);
    b.tip-=end*closing*.72;
    tap(b,closing);
  }
  const ground=sim._sampleSurface?.(b.x,b.z,{referenceHeight:b.y,transportId:b.transportId,mode:'walk'});
  const n=ground?.normal, slope=n?.y>.5 ? -(n.x*dx+n.z*dz)/n.y:0;
  const floor=ground?.elevation??sim.groundHeight(b.x,b.z);
  const level=-Math.atan(slope),base=floor+supportRadius(b.pitch-level,b.roll);
  if(b.y>base+.001)return;
  b.y=base;
  if(b.vy>0)return;
  const speed=-b.vy;
  tap(b,speed);
  b.vy=speed>.88 ? speed*.39:0;
  const flat=Math.round(b.roll/Math.PI)*Math.PI;
  if(b.vy>0){
    b.tip*=-.44;
    b.tumble*=.69;
    b.spin+=b.side*.35*speed;
  }else{
    // Gravity tips the board onto its wheels or its grip side, according
    // to the face left pointing down by the last bounce.
    b.tip+=(180*(level-b.pitch)-24*b.tip)*dt;
    b.tumble+=(155*(flat-b.roll)-19*b.tumble)*dt;
  }
  const drag=Math.exp(-dt*(Math.cos(b.roll)>0 ? 1.6:4.3));
  b.vx*=drag;b.vz*=drag;b.spin*=drag;
  if(!b.vy && Math.hypot(b.vx,b.vz,b.tip,b.tumble,b.spin)<.085){
    b.settled=true;
    b.pitch=level;b.roll=flat;b.y=floor+supportRadius(0,flat);
    b.vx=b.vy=b.vz=b.spin=b.tip=b.tumble=0;
  }
}

// A moving skater will pass the deck before a full squat finishes. Choose
// the nearer rail for the hand at contact, without stopping or turning the
// player. A fall, jump or obstacle can still interrupt the reach.
function reachForDeck(p,b){
  const delay=clamp(.72/Math.max(p.speed,1),.124,.377);
  const dx=b.x-p.x-(p.velocityX||0)*delay,dz=b.z-p.z-(p.velocityZ||0)*delay;
  const c=Math.cos(p.angle),s=Math.sin(p.angle);
  const side=dx*c-dz*s<-.024?-1:1;
  const ca=Math.cos(b.angle),sa=Math.sin(b.angle);
  const x=side*.29*c+.353*s-dx,z=.353*c-side*.29*s-dz;
  const across=Math.cos(b.roll)*(x*ca-z*sa)<0?-.096:.096;
  const along=clamp(x*sa+z*ca,-.292,.292);
  return {delay,side,across,along,t:0};
}

function clearReach(sim,p,b){
  // Sample the arm's path. The deck can be just across a low fence or
  // behind a car wheel even when the player's feet are on the same level.
  for(let i=1;i<=5;i++){
    const f=i/5,x=p.x+(b.x-p.x)*f,z=p.z+(b.z-p.z)*f,y=p.y+(b.y-p.y)*f+.044;
    if(sim._contact(x,z,.095,true,y,null,.44) || sim._nearCar(x,z,.095,null,y))return false;
  }
  return true;
}

export function recoverBoard(sim,dt){
  const p=sim.player,b=sim.looseBoard;
  if(!b.settled)return;
  const reach=b.pickup,dx=b.x-p.x,dz=b.z-p.z;
  if(!reach && dx*dx+dz*dz>1.01)return;
  const free=p.mode==='walk' && p.grounded && !p.move && !p.standing && !p.water && !p.reaction &&
    !p.armed && !p.carry && !p.swing && !p.cover && !p.guard && !p.stealth && !sim.ending && !sim.seat &&
    !sim.busPassenger && !sim.room && !sim.subway && !sim.ferry?.ride && !sim.fishing?.active &&
    !sim.shopping?.payment && !b.busy;
  if(reach?.held){
    reach.t+=dt;
    if(!free || reach.t>=reach.delay+1.41)sim.looseBoard=null;
    return;
  }
  const high=b.y-p.y;
  const moving=p.speed>.16 && dx*p.velocityX+dz*p.velocityZ>0;
  const radius=reach ? 1.055 : moving ? .966:.724;
  if(!free || high<-.229 || high>.352 || dx*dx+dz*dz>radius*radius){
    b.pickup=null;return;
  }
  if(!reach){
    if(clearReach(sim,p,b))b.pickup=reachForDeck(p,b);
    return;
  }
  reach.t+=dt;
  if(reach.t<reach.delay)return;
  if(!clearReach(sim,p,b)){b.pickup=null;return;}
  reach.held=true;
  reach.contact={x:p.x,y:p.y,z:p.z,angle:p.angle};
  sim._say('Picked up your skateboard.',1.68);
}
