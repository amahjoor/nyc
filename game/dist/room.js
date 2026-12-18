import { fixtureShotCover, roomFixturePanes } from './room-glass.js';

// Moving about a room laid out by interiors.js: no drawing here, so the simulation can use it.
/** The width of a room's door, in metres. */
export const DOOR = 1.1;
export const CEILING = 3.1;
export const WINDOW_SILL = .64, WINDOW_HEAD = 2.27, WINDOW_JAMB = .22;

/** Where a point of the room is in the world: (a, b) to [x, z]. */
export const roomPoint = (room, a, b) => [room.x + room.tx * (a + (room.skew || 0) * b) - room.nx * b, room.z + room.tz * (a + (room.skew || 0) * b) - room.nz * b];

/** Measure a corner shop's return as another wall in street coordinates.
 * The sign, furnished glass and projected facade fittings all use this span.
 */
export function cornerFront(front, {side, length}) {
  const half = Math.min(9, front.width) / 2;
  const skew = front.skew || 0, scale = Math.hypot(1, skew);
  const [x, z] = roomPoint(front, side * half, length / 2);
  return { ...front, x, z, side, width: length * scale,
    nx: side * (front.tx + skew * front.nx) / scale, nz: side * (front.tz + skew * front.nz) / scale,
    tx: (-front.nx + skew * front.tx) / scale, tz: (-front.nz + skew * front.tz) / scale };
}

/**
 * Move someone of `radius` about the room: from (a, b) by (da, db), kept
 * within the walls and out of the furniture. `out` is true when they have
 * walked out through the door.
 */
export function walkRoom(room, a, b, da, db, radius = .35, support = null) {
  let na = a + da, nb = b + db;
  if (nb < radius && Math.abs(na) < DOOR / 2 && db < 0) return { a: na, b: nb, out: nb < .05 };
  const half = room.width / 2 - radius;
  na = Math.max(-half, Math.min(half, na)); nb = Math.max(radius, Math.min(room.depth - radius, nb));
  for (let pass = 0; pass < 2; pass++) for (const thing of room.things) {
    if (!thing.solid || thing===support) continue;
    const pa = thing.w / 2 + radius - Math.abs(na - thing.a), pb = thing.d / 2 + radius - Math.abs(nb - thing.b);
    if (pa <= 0 || pb <= 0) continue;
    // Out by the shorter way.
    if (pa < pb) na += Math.sign(na - thing.a || 1) * pa; else nb += Math.sign(nb - thing.b || 1) * pb;
  }
  return { a: na, b: nb, out: false };
}

// A sideways step fits between a counter and a wall with less room than
// a full stride. Sweep each component up to the first edge. Resolving by
// the nearest face after penetration can push someone through the far wall.
export const AISLE_RADIUS=.27;
export function walkAisle(room,a,b,da,db){
  const solids=room.stairs?.solids??room.things;
  const r=AISLE_RADIUS,side=r*Math.hypot(1,room.skew||0);
  let lo=-room.width/2+side,hi=-lo;
  for(const t of solids){
    if(!t.solid || Math.abs(t.b-b)>=t.d/2+r-1e-7)continue;
    if(a<=t.a)hi=Math.min(hi,t.a-t.w/2-side);
    else lo=Math.max(lo,t.a+t.w/2+side);
  }
  // If a seat or a door released us just inside the margin we can
  // retreat, but cannot slip farther in or snap to the other side.
  const na=a+Math.max(Math.min(0,lo-a),Math.min(Math.max(0,hi-a),da));
  lo=r;hi=(room.stairs?.end??room.depth)-r;
  for(const t of solids){
    if(!t.solid || Math.abs(t.a-na)>=t.w/2+side-1e-7)continue;
    if(b<=t.b)hi=Math.min(hi,t.b-t.d/2-r);
    else lo=Math.max(lo,t.b+t.d/2+r);
  }
  return {a:na,b:b+Math.max(Math.min(0,lo-b),Math.min(Math.max(0,hi-b),db))};
}

export function roomLocal(room, x, z) {
  const dx = x - room.x, dz = z - room.z;
  const b = -dx * room.nx - dz * room.nz;
  return { a: dx * room.tx + dz * room.tz - (room.skew || 0) * b, b };
}

// The crowd is rendered independently of shop geometry. A visitor out on
// the pavement is still visible even if their destination is partitioned.
export function behindPartition(view,actor){
  if(!view?.partitioned)return false;
  const r=view.plan;
  return (actor.x-r.x)*r.nx+(actor.z-r.z)*r.nz<-.045;
}

/** Keep both the door's swing and the first part of the indoor aisle clear. */
export function blocksShopEntry(room, fixture) {
  const near = Math.max(0, fixture.b-fixture.d/2), far = Math.min(1.55, fixture.b+fixture.d/2);
  if (near >= far) return false;
  const skew = room.skew || 0, clearance = DOOR/2+.10;
  const left = fixture.a-fixture.w/2+Math.min(0,skew*near,skew*far);
  const right = fixture.a+fixture.w/2+Math.max(0,skew*near,skew*far);
  return left < clearance && right > -clearance;
}

// Segment against the footprint of a room fixture, optionally widened for a walking body.
export function crossesFixture(at, to, fixture, padding = 0) {
  return Number.isFinite(segmentEntry(at, to, fixture, [['a', 'w'], ['b', 'd']], padding));
}

function segmentEntry(at, to, box, axes, padding = 0) {
  let low = 0, high = 1;
  for (const [axis, size] of axes) {
    const delta = to[axis] - at[axis], offset = box[axis] - at[axis], half = box[size] / 2 + padding;
    if (Math.abs(delta) < .00001) {
      if (Math.abs(offset) > half) return Infinity;
    } else {
      const u = (offset - half) / delta, v = (offset + half) / delta;
      low = Math.max(low, Math.min(u, v)); high = Math.min(high, Math.max(u, v));
    }
  }
  return low <= high ? low : Infinity;
}

const sightAxes = [['a', 'w'], ['b', 'd'], ['y', 'h']];

// Project into each swinging leaf's frame. The sight ports stay open
// as the leaves move. Correct for a skewed footprint around the hinges.
function gateEntry(room,gate,at,target){
  const cos=Math.cos(gate.angle),sin=Math.sin(gate.angle);
  let first=Infinity;
  for(const side of [-1,1]){
    const local=p=>{
      const b=p.b-gate.b;
      const a=gate.w/2-side*(p.a-gate.a+b*(room.skew||0));
      return {a:a*cos+b*sin,b:b*cos-a*sin,y:p.y};
    };
    const p=local(at),q=local(target);
    const hit=segmentEntry(p,q,{a:gate.w*.25,b:0,y:1.0875,w:gate.w*.5,d:.05,h:2.087},sightAxes);
    if(!(hit<first))continue;
    if(Math.hypot(p.a+hit*(q.a-p.a)-gate.w*.25,p.y+hit*(q.y-p.y)-1.498)<.124)continue;
    first=hit;
  }
  return first;
}

function fixtureEntry(room, at, target, projectile = false) {
  const gate=room.kitchen?.gate;
  let first = gate?gateEntry(room,gate,at,target):Infinity;
  const cover = projectile ? room.things.flatMap(fixtureShotCover) : room.things.filter(t=>t.solid||t.cover);
  for (const thing of cover) {
    if (thing.h > 0) {
      first = Math.min(first, segmentEntry(at,target,{...thing,y:(thing.y || 0)+thing.h/2},sightAxes));
    }
  }
  return first;
}

/** Distance along a ray to a wall, floor, ceiling or solid fixture in a room. */
export function roomRayDistance(room, origin, direction, range) {
  const at = {...roomLocal(room,origin.x,origin.z),y:origin.y-room.floor};
  const target = {...roomLocal(room,origin.x+direction.x*range,origin.z+direction.z*range),
    y:origin.y+direction.y*range-room.floor};
  let stop = 1;
  for (const [axis,low,high] of [['a',-room.width/2,room.width/2],['b',0,room.depth],['y',0,CEILING]]) {
    const from = at[axis], to = target[axis];
    if (from<low || from>high) return 0;
    if (to<low || to>high) stop=Math.min(stop,((to<low ? low : high)-from)/(to-from));
  }
  return range*Math.min(stop,fixtureEntry(room,at,target));
}

export function shopWindowPanes(room) {
  const half = (room.core?.span??room.width)/2;
  return [-1,1].flatMap(side => {
    const panes = [], front = (edge,start,end) => panes.push({
      id:`front:${side}${edge}`,a0:side*start,b0:.04,a1:side*end,b1:.04,
    });
    const mullion = (half+.48)/2;
    if (half>3) front(':inner',.7,mullion-.025);
    front('',half>3 ? mullion+.025 : .7,half-WINDOW_JAMB);
    const length = room.returns?.find(edge => edge.side === side)?.length;
    if (length > .49) for (const [edge,b0,b1] of [['',WINDOW_JAMB,length/2-.025],[':rear',length/2+.025,length-WINDOW_JAMB]])
      panes.push({id:`side:${side}${edge}`,a0:side*half,b0,a1:side*half,b1});
    return panes;
  });
}

/** Bound a shot to the furnished room and identify any windows at its ends. */
export function roomShotSpan(view, origin, direction, range) {
  const room = view.plan;
  const at = {...roomLocal(room,origin.x,origin.z),y:origin.y-view.floor};
  const ahead = roomLocal(room,origin.x+direction.x,origin.z+direction.z);
  const da = ahead.a-at.a, db = ahead.b-at.b, dy = direction.y;
  const half = room.width/2;
  let start = 0, end = range, enter = null, exit = null;
  for (const [axis,low,high,speed] of [['a',-half,half,da],['b',0,room.depth,db],['y',0,CEILING,dy]]) {
    const from = at[axis];
    if (Math.abs(speed)<1e-8) {
      if (from<low || from>high) return null;
      continue;
    }
    const near = speed>0 ? low : high, far = speed>0 ? high : low;
    const i = (near-from)/speed, j = (far-from)/speed;
    if (i>=start) {start=i;enter={axis,edge:near,speed};}
    if (j<=end) {end=j;exit={axis,edge:far,speed};}
    if (start>=end) return null;
  }
  const along = distance => ({a:at.a+da*distance,b:at.b+db*distance,y:at.y+dy*distance});
  const portal = (edge, distance) => {
    if (!edge || edge.axis==='y') return null;
    const {a,b,y} = along(distance);
    const front = edge.axis==='b';
    if (front && edge.edge!==0) return null;
    if (front && Math.abs(a)<DOOR/2 && y>=0 && y<2.22)
      return {id:null,distance,grace:Math.min(.75,.09/Math.abs(db)),view};
    if (y<=WINDOW_SILL || y>=WINDOW_HEAD) return null;
    for (const pane of shopWindowPanes(room)) {
      if (front && pane.b0===pane.b1 && a>Math.min(pane.a0,pane.a1) && a<Math.max(pane.a0,pane.a1))
        return {id:pane.id,distance,grace:Math.min(.75,.09/Math.abs(db)),view};
      if (!front && pane.a0===edge.edge && pane.a0===pane.a1 && b>pane.b0 && b<pane.b1)
        return {id:pane.id,distance,grace:Math.min(.75,.09/Math.abs(da)),view};
    }
    return null;
  };
  const from = along(start), to = along(end), fixture = fixtureEntry(room,from,to,true);
  const panes = roomFixturePanes(room).flatMap(({id,quad})=>{
    const t = paneEntry(quad,from,to);
    return Number.isFinite(t) ? [{id,view,distance:start+t*(end-start)}] : [];
  }).sort((a,b)=>a.distance-b.distance);
  return {start,end,view,enter:portal(enter,start),exit:portal(exit,end),startsInside:!enter,
    wall:Boolean(exit),panes,fixture:Number.isFinite(fixture) ? start+(end-start)*fixture : Infinity};
}

// Fixture panes are rectangles parallel to two of the room's local axes.
function paneEntry(quad, from, to) {
  const axes = ['a','b','y'];
  const normal = axes.findIndex((axis,i)=>quad.every(point=>Math.abs(point[i]-quad[0][i])<1e-7));
  if (normal<0) return Infinity;
  const axis = axes[normal], delta = to[axis]-from[axis];
  if (Math.abs(delta)<1e-8) return Infinity;
  const t = (quad[0][normal]-from[axis])/delta;
  if (t<0 || t>1) return Infinity;
  for (const [i,key] of axes.entries()) {
    if (i===normal) continue;
    const at = from[key]+(to[key]-from[key])*t, limits = quad.map(point=>point[i]);
    if (at<Math.min(...limits) || at>Math.max(...limits)) return Infinity;
  }
  return t;
}

/** The moving leaf shares the rendered hinge, rails, glass and handle. */
export function shopDoorShot(view, origin, ray, range) {
  const room = view.plan, at = roomLocal(room,origin.x,origin.z);
  const skew = room.skew || 0;
  const u = at.a+skew*at.b+DOOR/2, v = at.b;
  const du = ray.x*room.tx+ray.z*room.tz, dv = -ray.x*room.nx-ray.z*room.nz;
  const angle = view.door?.angle ?? 0, cos = Math.cos(angle), sin = Math.sin(angle);
  const speed = dv*cos-du*sin;
  if (Math.abs(speed)<1e-8) return null;
  const distance = (u*sin-v*cos)/speed;
  if (distance<0 || distance>range) return null;
  const along = (u+du*distance)*cos+(v+dv*distance)*sin, y = origin.y-view.floor+ray.y*distance;
  if (along<0 || along>DOOR || y<0 || y>2.18) return null;
  const glass = along>.052 && along<DOOR-.052 && y>.21 && y<2.11 &&
    !(Math.abs(along-(DOOR-.13))<.018 && Math.abs(y-1.05)<.135);
  return {id:glass ? 'door' : null,distance,view};
}

/** Actors still inside this room, including visitors borrowed from the street crowd. */
export function roomOccupants(view) {
  if (!view) return [];
  return [...new Set([...(view.actors || []),...(view.visitors || []),view.visitor,view.companion])]
    .filter(actor=>actor && !actor.gone && roomLocal(view.plan,actor.x,actor.z).b>0);
}

export function roomUnderFire(view, time) {
  const age = time - (view?.gunfireAt ?? -Infinity);
  return age >= 0 && age < 10;
}

/** A clear line between two occupants, accounting for the height of cover. */
export function roomHasSight(view, from, to, fromHeight = 1.42, toHeight = 1.15) {
  const {plan, floor} = view;
  const at = {...roomLocal(plan,from.x,from.z), y:(from.y ?? floor) - floor + fromHeight};
  const target = {...roomLocal(plan,to.x,to.z), y:(to.y ?? floor) - floor + toHeight};
  // Seeing through a glass guard and striking its frame use the same solids.
  return !Number.isFinite(fixtureEntry(plan,at,target,true));
}

// A two-way hinge with a damped closer. Resolve disk contact against the
// swinging leaf by turning it around the hinge, preserving the walker's step.
export class ShopDoor {
  angle = 0;
  velocity = 0;
  coversView(room,eye,player) {
    const dx=eye.x-room.x,dz=eye.z-room.z;
    if(dx*dx+dz*dz>4 || this.angle<.025)return false;
    const c=Math.cos(this.angle),s=Math.sin(this.angle);
    const a=dx*room.tx+dz*room.tz+DOOR/2,b=-(dx*room.nx+dz*room.nz);
    const ax=(player.x-eye.x)*room.tx+(player.z-eye.z)*room.tz;
    const bx=-((player.x-eye.x)*room.nx+(player.z-eye.z)*room.nz);
    const start=b*c-a*s,delta=bx*c-ax*s;
    const t=Math.abs(delta)<1e-6?0:Math.max(0,Math.min(1,-start/delta));
    const along=(a+t*ax)*c+(b+t*bx)*s;
    return along>-.06 && along<DOOR+.11 && Math.abs(start+t*delta)<.125;
  }
  step(dt) {
    for (let remaining = Math.min(dt, .12); remaining > 0; remaining -= 1 / 120) {
      const h = Math.min(remaining, 1 / 120);
      this.velocity += (-8 * this.angle - 3.8 * this.velocity) * h;
      this.angle += this.velocity * h;
      if (Math.abs(this.angle) > 1.65) {
        this.angle = Math.sign(this.angle) * 1.65;
        this.velocity *= -.18;
      }
    }
  }
  push(a, b, nextA, nextB, radius, dt) {
    const x = nextA + DOOR / 2, r = Math.hypot(x, nextB);
    if (r > DOOR + radius || x <= 0 || !dt) return;
    const sin = Math.sin(this.angle), cos = Math.cos(this.angle);
    const along = x * cos + nextB * sin;
    if (along < 0 || along > DOOR + radius) return;
    const before = b * cos - (a + DOOR / 2) * sin;
    const side = Math.sign(before) || -Math.sign(nextB - b) || 1;
    const clearance = side * (nextB * cos - x * sin);
    if (clearance >= radius) return;
    const contact = Math.atan2(nextB, x) - side * Math.asin(Math.min(.99, radius / Math.max(radius, r)));
    const angle = Math.max(-1.65, Math.min(1.65, contact));
    const change = angle - this.angle;
    if (change * side >= 0) return;
    this.pushed=true;
    this.angle = angle;
    const impulse = Math.min(4, Math.abs(change) / dt);
    this.velocity = -side * Math.max(-side * this.velocity, impulse);
  }
}
