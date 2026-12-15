// A displaced character keeps momentum until contact with the street or a wall.
// The angle of the falling body drives its pose independently of horizontal travel.
export const GRAVITY = 9.81, WALK_SPEED = 1.85, JOG_SPEED = 3.95, RUN_SPEED = 8.6, JUMP_SPEED = 4.15;

const bounded = (value, limit) => Math.max(-limit, Math.min(limit, value));
export const BRACE_TIME=.38;
// Below this speed a fresh stride can begin in any direction.
export const PIVOT_SPEED=.08;
const angleTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// The runner can redirect a walking step almost immediately. At speed the
// outside leg has to brake and carry the body around a finite turning radius.
export function stepGroundStride(player, desiredX, desiredZ, dt, aimYaw) {
  const vx = player.velocityX, vz = player.velocityZ;
  const speed = Math.hypot(vx, vz), goal = Math.hypot(desiredX, desiredZ);
  const intent = Math.atan2(desiredX, desiredZ);
  let heading = speed > .04 ? Math.atan2(vx, vz) : intent;
  const turn = angleTo(heading, intent);
  const pivot = goal > .02 && speed > PIVOT_SPEED && Math.abs(turn) > 2.4;
  if (speed <= PIVOT_SPEED && goal > .02) heading = intent;
  else if (goal > .02 && !pivot) heading += bounded(turn, 15 * dt / speed);
  const cornerPace = 1 - .38 * Math.min(1, speed / JOG_SPEED) * Math.min(1, Math.abs(turn) / 1.57);
  const target = pivot ? 0 : goal * cornerPace;
  const push = target > speed ? Math.min(12, 5.5 * goal) : 13 + .75 * speed;
  const next = speed + bounded(target - speed, push * dt);
  player.velocityX = next * Math.sin(heading);
  player.velocityZ = next * Math.cos(heading);

  if (Number.isFinite(aimYaw)) player.angle = aimYaw;
  else if (goal > .02) {
    // Lead a bend with the shoulders. On a reversal hold the old heading
    // through the braking step and pivot as weight comes off that foot.
    const lead = pivot ? 0 : bounded(angleTo(heading, intent), .40);
    const face = angleTo(player.angle, heading + lead);
    player.angle += bounded(face * (1 - Math.exp(-18 * dt)), (speed < 2 ? 13 : 8) * dt);
  }
  const sin = Math.sin(player.angle), cos = Math.cos(player.angle);
  player.strideForward = ((player.velocityX - vx) * sin + (player.velocityZ - vz) * cos) / dt;
  player.strideSide = ((player.velocityX - vx) * cos - (player.velocityZ - vz) * sin) / dt;
  player.strideStop = goal<=.02 || pivot;
  player.strideTurn = goal > .02 ? bounded(angleTo(player.angle, intent), .75) : 0;
  return pivot ? speed/push : 0;
}

// `lean` is how far over somebody already is when a fall begins, in radians from upright: crouched down, on their
// knees or sitting, they go over from there and are never stood up first.
export function receiveImpulse(actor,vx,vz,{fall=false,lift=0,rest=.45,clip='stumble',impact=0,brace=clip==='stumble',lean=0}={}) {
  const previous=actor.reaction;
  const r=actor.reaction={vx:vx+(previous?.vx||0),vz:vz+(previous?.vz||0),
    vy:(previous?.vy ?? actor.vy ?? 0)+lift,grounded:false,age:0,
    fall:fall||Boolean(previous?.fall),rest,angle:previous?.angle||(fall ? lean : 0),
    spin:Math.min(8,1.8+Math.hypot(vx,vz)*.42),recover:0,clip,time:0};
  r.grounded=r.vy===0 && actor.grounded!==false && !actor.airborne && !previous?.clearance;
  if(!r.fall && brace){
    // The impact direction stays fixed as friction and collisions slow the
    // body. Retain the actual distance travelled for the catching step.
    const speed=Math.hypot(r.vx,r.vz);
    r.brace={x:actor.x,z:actor.z,vx:r.vx,vz:r.vz,speed,dx:0,dz:0,
      from:actor.clip,at:actor.time||0};
  }
  if(r.fall){
    r.clip='knocked'; r.time=.85*r.angle/(Math.PI/2);
    const heading=actor.heading ?? actor.angle ?? 0, sx=Math.sin(heading),sz=Math.cos(heading);
    const speed=Math.hypot(r.vx,r.vz);
    r.side=speed>.15 ? (r.vx*sz-r.vz*sx)/speed : previous?.side??0;
    r.forward=speed>.15 ? (r.vx*sx+r.vz*sz)/speed : previous?.forward??1;
    if(previous?.fall && previous.angle>1 && previous.forward!=null){
      r.side=previous.side;r.forward=previous.forward;
    }
    // Gravity accelerates the turn. Limit the starting spin so even a
    // fast impact leaves room for the leading arm to brace before contact.
    r.spin=Math.min(4.2,1.18+Math.hypot(speed,lift,impact*.65)*.26);
    r.clearance=previous?.clearance||0;
    r.down=previous?.down||0;
    r.fromHeight=previous?.fromHeight||false;
    r.rock=previous?.rock||0;
    r.rockSpeed=previous?.fall ? Math.min(3,speed*.3)+(previous.rockSpeed||0) : 0;
  }
  actor.carry=null;
  return r;
}

// Separate the airborne reaction from its contact. A long drop should
// never finish a prone pose in midair. Preserve the incoming direction
// for the bracing limb even as horizontal momentum is lost against a wall.
export function beginDrop(r,clearance){
  r.fromHeight=true;
  r.clearance=clearance;
  r.drop={lead:r.side<-.04?-1:1,elapsed:0,impact:null};
  r.clip='air';r.time=0;
}

function falling(r,h){
  const drop=r.drop;
  if(drop.impact!=null)return false;
  if(r.grounded){
    drop.impact=r.age;
    const travel=Math.hypot(r.vx,r.vz);
    const load=Math.min(1,Math.max(0,((r.landingSpeed||8)-8)/10));
    r.rest=.15+.41*load;
    if(travel>4.9 && r.forward>.58){
      startTumble(r,travel+5*load,drop.lead);
    }else{
      r.clip='knocked';
      r.spin=2.8+1.5*load;
      r.angle=.214;
    }
    return false;
  }
  drop.elapsed+=h;
  r.angle=Math.min(.363,.423*drop.elapsed);
  r.time=drop.elapsed;
  return true;
}

// A forward shoulder roll starts under the outgoing shoulder and finishes
// on the back. It is driven by travel after first contact. A wall can
// arrest the travel early, but gravity still brings the legs down.
export function startTumble(r,speed,shoulder){
  const yaw=Math.atan2(r.side,r.forward);
  const energy=Math.min(1,Math.max(0,(speed-8.5)/15));
  r.roll={phase:0,yaw,shoulder,energy,distance:0};
  const finish=yaw+shoulder*(.106+.29*energy);
  r.side=-Math.sin(finish);r.forward=-Math.cos(finish);
  r.clip='roll';r.time=.066;
}

function rollStep(r,h,distance){
  const m=r.roll;
  if(!r.grounded){
    if(!m.phase)r.time=Math.min(.092,r.time+h*.384);
    return;
  }
  m.distance+=distance;
  m.phase=Math.min(1,m.phase+h*.94+Math.min(distance*.091,h*1.26));
  r.angle=Math.PI*.5*Math.min(1,m.phase*1.64);
  if(m.phase>.72)r.down+=h;
  const approach=Math.min(1,m.phase/.698);
  // Use just the shoulder and tuck portion. The clip's high launch and
  // standing end are replaced by the seat release and supported recovery.
  r.clip='roll';
  r.time=.092+.535*approach*(.68+.32*approach);
}

// resolve(actor,x,z) returns a clear position and optionally a contact normal.
// floor(actor) supplies the support under the new horizontal position.
export function stepImpulse(actor,dt,resolve,floor) {
  const r=actor.reaction;
  if (!r) return false;
  const regain=r.brace?.duration??BRACE_TIME;
  for (let left=dt;left>1e-7;){
    const h=Math.min(left,1/60);left-=h;r.age+=h;
    const next=resolve(actor,actor.x+r.vx*h,actor.z+r.vz*h);
    const distance=r.roll || r.drop ? Math.hypot(next.x-actor.x,next.z-actor.z) : 0;
    actor.x=next.x;actor.z=next.z;
    if(next.hit){
      const {nx,nz}=next.hit, inward=Math.min(0,r.vx*nx+r.vz*nz);
      r.vx-=nx*inward;r.vz-=nz*inward;
      if(r.fall && inward<-.5)r.rockSpeed+=Math.min(3,-inward*.35);
    }
    const support=floor(actor);
    r.vy=Math.max(-32,r.vy-GRAVITY*h);
    actor.y=(actor.y??support)+r.vy*h;
    // A sliding body keeps a contact patch across the road crown. On
    // downhill grades a free-fall step alone can miss the road repeatedly
    // and remove almost all of the friction. Never bridge a real drop.
    const follow=r.grounded ? Math.min(.074,.011+.24*h*Math.hypot(r.vx,r.vz)) : 0;
    r.grounded=actor.y-support<=follow && r.vy<=0;
    if(r.grounded){
      if(r.fall && r.vy < -1){
        r.landingSpeed=Math.max(r.landingSpeed||0,-r.vy);
        r.rockSpeed-=Math.min(3.5,-r.vy*.35);
      }
      actor.y=support;r.vy=0;
    }
    r.clearance=Math.max(0,actor.y-support);
    if(r.drop && falling(r,h)){
      const drag=Math.exp(-.28*h);
      r.vx*=drag;r.vz*=drag;
      continue;
    }
    const rolling=r.roll && r.roll.phase<1;
    const friction=rolling ? 2.28+2.91*r.roll.phase : r.fall?4:7;
    const drag=Math.exp(-(r.grounded ? friction : .28)*h);
    r.vx*=drag;r.vz*=drag;
    if(!r.fall){
      if(r.brace){r.brace.dx=actor.x-r.brace.x;r.brace.dz=actor.z-r.brace.z;}
      r.time=r.age+(r.poseLead||0);
      if(r.age>=regain && r.grounded)break;
      continue;
    }
    // Impact rocks the torso; friction and damping settle it while the
    // limbs still carry their own momentum.
    r.rockSpeed+=(-65*r.rock-9*r.rockSpeed)*h;
    r.rock+=r.rockSpeed*h;
    if(rolling){rollStep(r,h,distance);continue;}
    if(r.grounded && r.angle>=Math.PI/2)r.down=(r.down||0)+h;
    if(r.angle<Math.PI/2) {
      r.spin+=GRAVITY*Math.sin(r.angle)*h;
      r.angle=Math.min(Math.PI/2,r.angle+r.spin*h);
      if(r.angle===Math.PI/2 && r.grounded)r.rockSpeed-=Math.min(2.5,r.spin*.22);
      r.time=.85*r.angle/(Math.PI/2);
    } else if(r.grounded && Math.hypot(r.vx,r.vz)<.55) {
      r.rest-=h;
      if(r.rest>0){r.clip='lying';r.time=r.age;}
      else {r.recover+=h*(r.riseRate??1);r.clip='getUp';r.time=r.recover;}
    }
  }
  if(r.grounded && (r.fall ? r.recover>=1.5 : r.age>=regain)){actor.reaction=null;actor.airborne=false;actor.vy=0;}
  return true;
}

// Small changes are steps and slopes. A drop puts the feet in free fall.
export function followFloor(actor,floor,dt){
  if(!actor.airborne && (actor.y??floor)-floor<=.55){actor.y=floor;return 0;}
  actor.vy=(actor.vy||0)-GRAVITY*dt;
  actor.y=Math.max(floor,actor.y+actor.vy*dt);
  actor.airborne=actor.y>floor;
  if(actor.airborne) return 0;
  const impact=-actor.vy;
  actor.vy=0;
  return impact;
}
