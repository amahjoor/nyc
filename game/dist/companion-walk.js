import {hasStandingRoom, localWalkRoute, walkTowards} from './pedestrian-motion.js';

const gap = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const point = p => ({x:p.x,z:p.z});
const validPoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.z);

export function readWalk(raw) {
  if (!validPoint(raw) || !['together','guide','wait'].includes(raw.mode)) return null;
  const route = [];
  for (const p of (Array.isArray(raw.route) ? raw.route : []).slice(0,100)) {
    if (!validPoint(p) || gap(route.at(-1) || raw,p)>18) break;
    route.push(point(p));
  }
  const c=raw.crossing;
  const crossing=validPoint(c?.from) && validPoint(c.landing) && gap(c.from,c.landing)<=38 && withinCrossing(c,raw.x,raw.z)
    ? {from:point(c.from),landing:point(c.landing)} : null;
  return {...point(raw), y:Number.isFinite(raw.y)?raw.y:null, heading:Number.isFinite(raw.heading)?raw.heading:0, crossing,
    mode:raw.mode==='guide' && !route.length?'wait':raw.mode, route,
    together:Number.isFinite(raw.together)?Math.min(10000,Math.max(0,raw.together)):0,
    talked:raw.talked===true, afterVisit:raw.afterVisit===true};
}

export function nearCompanion(walk, player) {
  return player.onFoot!==false && player.roomId==null && gap(walk,player)<=4.8 &&
    !(Number.isFinite(walk.y) && Number.isFinite(player.y) && Math.abs(walk.y-player.y)>2);
}

function followTarget(actor, player, motion, others, world) {
  const trail=motion.trail, last=trail.at(-1);
  if (!last || gap(last,player)>=.45) {
    trail.push(point(player));
    if (trail.length>90) trail.shift();
  }
  const from=motion.previous || player, dx=player.x-from.x, dz=player.z-from.z, step=Math.hypot(dx,dz);
  if (step>.002) motion.bearing=Math.atan2(dx,dz);
  motion.previous=point(player);
  const heading=motion.bearing ?? player.angle ?? 0, fx=Math.sin(heading), fz=Math.cos(heading);
  const side=motion.side ??= ((actor.x-player.x)*fz-(actor.z-player.z)*fx>=0?1:-1);
  const beside={x:player.x+side*fz*.98-fx*.18,z:player.z-side*fx*.98-fz*.18};
  // Keep the same shoulder through a turn. In a narrow gap, fall in behind.
  if (gap(actor,player)<3.4 && !world.road(beside.x,beside.z) && world.clear(beside.x,beside.z) &&
      world.clear((actor.x+beside.x)/2,(actor.z+beside.z)/2) && hasStandingRoom({...beside,y:actor.y,look:actor.look},others)) {
    trail.splice(0,Math.max(0,trail.length-3));
    return beside;
  }
  while (trail.length>1 && gap(actor,trail[0])<.8) trail.shift();
  if (gap(actor,player)<1.12) return actor;
  return trail[0];
}

// The game owns the player's controls in both directions. Only the companion
// moves here. The breadcrumbs and current crossing belong to this meeting.
export function stepCompanion(walk, actor, player, dt, world) {
  if (dt<=.1) return stepWalk(walk,actor,player,dt,world);
  const elapsed=Math.min(dt,.25), slices=Math.ceil(elapsed/.1);
  const previous=actor.companionMotion?.partner;
  const from=previous && gap(previous,player)<=4?previous:player;
  let line;
  for (let i=1;i<=slices;i++) {
    const partner={x:from.x+(player.x-from.x)*i/slices,z:from.z+(player.z-from.z)*i/slices,y:player.y,angle:player.angle,speed:player.speed};
    const said=stepWalk(walk,actor,partner,elapsed/slices,world);
    if (said) line=said;
  }
  return line;
}

function stepWalk(walk, actor, player, dt, world) {
  actor.x=walk.x;actor.z=walk.z;actor.y=walk.y ?? world.floor(walk.x,walk.z);actor.heading=walk.heading;
  actor.stride=0;
  if (!dt) return;
  const distance=gap(actor,player);
  let motion=actor.companionMotion;
  if (!motion || motion.walk!==walk || motion.mode!==walk.mode) {
    motion=actor.companionMotion={walk,mode:walk.mode,trail:[],stalled:0};
    actor.steerX=actor.steerZ=0;
  }
  const stop=()=>{actor.steerX=actor.steerZ=0;};
  const partnerStep=motion.partner?gap(player,motion.partner):0;
  motion.partner=point(player);
  if (!world.present || Math.abs(player.y-actor.y)>2.5 || distance>38 || partnerStep>4) {
    motion.separated=distance>4.8;motion.trail.length=0;motion.previous=null;stop();return;
  }
  if (motion.separated && distance>4.8 && !walk.crossing) {stop();return;}
  motion.separated=false;
  const others=world.nearby(), crossing=walk.crossing;
  if (!crossing && (walk.mode==='wait' || (walk.mode==='guide' && distance>(motion.waiting?2.8:4.2)))) {
    motion.waiting=true;stop();
    if (distance>.05) actor.heading=walk.heading=Math.atan2(player.x-actor.x,player.z-actor.z);
    return;
  }
  motion.waiting=false;
  let goal=crossing?.landing;
  if (!goal && walk.mode==='guide') {
    while (walk.route.length && gap(actor,walk.route[0])<.4) walk.route.shift();
    goal=walk.route[0];
    if (!goal) {walk.mode='wait';stop();return 'Here we are. Let’s stop here a minute.';}
  }
  goal ||= followTarget(actor,player,motion,others,world);
  const reach=gap(actor,goal);
  if (reach<.15) {
    if (crossing) walk.crossing=null;
    stop();return;
  }
  if (!crossing && walk.mode==='together') {
    const probe=Math.min(1,1.1/reach);
    if (world.road(actor.x+(goal.x-actor.x)*probe,actor.z+(goal.z-actor.z)*probe)) {
      motion.checkIn=(motion.checkIn ?? 0)-dt;
      if (motion.checkIn<=0) {
        motion.checkIn=.35;walk.crossing=world.crossing(actor,goal);
        if (walk.crossing) goal=walk.crossing.landing;
      }
      if (!walk.crossing) {stop();return;}
      motion.detour=null;
    }
  }
  const permitted=(x,z)=>world.clear(x,z) && (!world.road(x,z) || Boolean(walk.crossing && withinCrossing(walk.crossing,x,z)));
  if (motion.stalled>.9 && !walk.crossing) {
    motion.detour=localWalkRoute(actor,goal,(x,z)=>!permitted(x,z),.55,7);
    motion.stalled=-1;
  }
  if (motion.detour?.length) {
    if (gap(actor,motion.detour[0])<.2) motion.detour.shift();
    goal=motion.detour[0] || goal;
  }
  const pace=walk.mode==='guide' ? Math.max(1.1,Math.min(1.7,actor.look.pace || 1.4)) :
    Math.min(2.9,Math.max(actor.look.pace || 1.4,Math.abs(player.speed || 0)+.2,distance>2?2.4:1.4));
  const before=gap(actor,goal);
  const moved=walkTowards(actor,goal.x,goal.z,pace*dt,others,permitted,others,dt);
  motion.stalled=before-gap(actor,goal)<.12*dt?motion.stalled+dt:0;
  actor.stride=Math.min(1,moved/dt);actor.phase=(actor.phase || 0)+moved*4;
  actor.y=world.floor(actor.x,actor.z,actor.y);
  Object.assign(walk,{x:actor.x,z:actor.z,y:actor.y,heading:actor.heading});
  if (distance<4.8) walk.together=Math.min(10000,walk.together+Math.min(moved,partnerStep));
  if (walk.crossing && gap(actor,walk.crossing.landing)<.4) walk.crossing=null;
}

export function withinCrossing({from,landing},x,z) {
  const dx=landing.x-from.x,dz=landing.z-from.z;
  const t=Math.max(0,Math.min(1,((x-from.x)*dx+(z-from.z)*dz)/(dx*dx+dz*dz || 1)));
  return Math.hypot(x-from.x-dx*t,z-from.z-dz*t)<=2;
}
