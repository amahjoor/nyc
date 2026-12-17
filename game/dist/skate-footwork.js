// Where a skater's feet are, moment by moment, and what the body does to let them be there.
//
// Everything is in the board's own frame: z runs to the nose, x to the heel side (the rider
// faces -x, so the toe side is -x), y is up from the ground under the wheels. A foot is its
// sole's centre, the way it points (yaw: 0 is square across the deck with the toes to the toe
// side, positive turns the toes toward the nose), how far the toes are tipped down (pitch) and
// how far the sole is rolled about the board's width (tilt: positive drops its nose-side edge).
//
// The stances are the ones skaters use. Rolling, the front foot sits just behind the front
// bolts, angled toward the nose, and the back foot sits square on the back bolts. To push, the
// front foot turns to point down the board and the hips open toward the way of travel; the back
// foot steps down on the toe side, drives back along the ground at the speed the ground is
// passing, lifts off its toes and swings forward low. To pop, the back foot goes to the tail with
// its heel hanging off and the front foot comes back toward the middle. In an ollie the front
// foot rolls onto its outer edge and drags up the grip to the nose while the back foot lifts,
// then both level out over the bolts. A kickflip's front foot goes off the heel-side pocket of
// the nose, a heelflip's off the toe side, heel first; both feet hang clear of the turning deck
// and come down on the bolts as it comes round. A shove-it's back foot scoops the tail sideways.

import { TRICKS } from './skate-tricks.js';

const D = Math.PI / 180;
const DECK_TOP = .096, BOLTS = .246, TOE_SIDE = -.215;
const PUSH_PERIOD = 1 / 1.36, PUSH_PEAK = .41, REACH = .74;

const clamp01 = value => Math.max(0, Math.min(1, value));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (from, to, value) => { const t = clamp01((value - from) / (to - from)); return t * t * (3 - 2 * t); };
const approach = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt));

/** The top of the deck along its length: flat between the trucks, kicked up at the nose and the tail. */
export const deckHeight = z => DECK_TOP + .041 * Math.max(0, (Math.abs(z) - .26) / .16) ** 2;
const deckSlope = z => Math.sign(z) * .5125 * Math.max(0, (Math.abs(z) - .26) / .16);

const KEYS = ['x', 'z', 'yaw', 'lift', 'pitch', 'tilt', 'ground'];
const foot = (z, x = 0, yaw = 0, more = null) => ({ x, z, yaw: yaw * D, lift: 0, pitch: 0, tilt: 0, ground: 0, ...more });
const mixFoot = (a, b, t, out = {}) => { for (const key of KEYS) out[key] = lerp(a[key], b[key], t); return out; };
const mix = (a, b, t) => t <= 0 ? a : { lead: mixFoot(a.lead, b.lead, t), trail: mixFoot(a.trail, b.trail, t) };

// Stances, as the leading and the trailing foot along the way of travel.
const ROLL = { lead: foot(.215, 0, 22), trail: foot(-.255, 0, 6) };
const LAND = { lead: foot(.24, 0, 12), trail: foot(-BOLTS, 0, 3) };
const LOAD = { lead: foot(.10, 0, 8), trail: foot(-.37, .045, 0) };
const MANUAL = { lead: foot(.225, 0, 12), trail: foot(-.345, .02, 2) };
const NOSE_MANUAL = { lead: foot(.345, .02, 8), trail: foot(-.225, 0, 4) };
const GRIND = { lead: foot(.238, 0, 12), trail: foot(-BOLTS, 0, 4) };
const SLIDE = { lead: foot(.25, 0, 2), trail: foot(-.25, 0, 2) };
const REST = { lead: foot(.19, 0, 62), trail: foot(-.06, TOE_SIDE, 74, { ground: 1 }) };
const BRAKE = { lead: foot(.19, 0, 66), trail: foot(-.10, TOE_SIDE + .005, 82, { ground: 1, pitch: -4 * D }) };

/**
 * One push. The foot is on the ground only for as long as the leg can follow the ground going
 * by, so a push is a long stride at walking pace and a quick dab at speed. Returns the stance
 * and how firmly the foot is down (0 to 1).
 */
export function pushStance(phase, speed, mongo = false) {
  const contact = Math.max(.16, Math.min(.48, REACH / Math.max(.1, speed * PUSH_PERIOD)));
  const start = PUSH_PEAK - .45 * contact, since = ((phase - start) % 1 + 1) % 1;
  const plantZ = mongo ? .34 : .30, stride = Math.min(REACH, Math.max(.2, speed * contact * PUSH_PERIOD));
  const pusher = foot(plantZ, TOE_SIDE, 86, { ground: 1 });
  let down = 0;
  if (since < contact) {
    const t = since / contact;
    pusher.z = plantZ - stride * t;
    pusher.pitch = 32 * D * ease(.6, 1, t);
    down = ease(0, .12, t) * (1 - ease(.88, 1, t));
  } else {
    // Off the toes, heel up behind, then through low and level to the next plant.
    const t = (since - contact) / (1 - contact);
    pusher.z = lerp(plantZ - stride, plantZ, ease(.05, .92, t));
    pusher.lift = .12 * Math.sin(Math.PI * Math.min(1, t * 1.08)) ** 1.4;
    pusher.x -= .02 * Math.sin(Math.PI * t);
    pusher.pitch = D * (t < .18 ? lerp(32, 46, t / .18) : t < .7 ? lerp(46, -9, ease(.18, .7, t)) : lerp(-9, 0, ease(.7, 1, t)));
  }
  const rider = mongo ? foot(-.19, 0, 70) : foot(.19, 0, 72);
  return { stance: mongo ? { lead: pusher, trail: rider } : { lead: rider, trail: pusher }, down };
}

const FLICK = { kickflip: { from: .03, yaw: 35, pocket: .085, out: .27, turn: 48, toes: 22 }, heelflip: { from: -.035, yaw: 10, pocket: -.07, out: -.29, turn: 0, toes: -18 } };
// Which way the back foot sends the tail: behind the rider for a pop shove-it, in front for a frontside one.
const SCOOP = { shove: .11, frontShove: -.10 };

/**
 * A pop and what follows, t seconds after the tail (or the nose) left the ground. `from` is where
 * the feet were at that moment and `seconds` how long the deck takes to come round.
 */
export function airStance(t, trick, seconds, from) {
  if (!trick) return LAND;
  const nollie = trick === 'nollie';
  // Written for an ollie: the popping foot behind, the sliding foot ahead. A nollie is its mirror.
  const flip = z => nollie ? -z : z, mirrored = (side, way) => ({ ...side, z: flip(side.z), yaw: way * side.yaw, tilt: way * side.tilt });
  const way = nollie ? -1 : 1, start = { pop: mirrored(nollie ? from.lead : from.trail, way), slide: mirrored(nollie ? from.trail : from.lead, way) };
  const pop = foot(0), slide = foot(0), settle = ease(.08, .30, t);
  pop.z = lerp(Math.min(start.pop.z, -.30), -BOLTS, settle); pop.x = lerp(start.pop.x, 0, settle); pop.yaw = lerp(start.pop.yaw, 3 * D, settle);
  const flick = FLICK[trick], scoop = SCOOP[trick];
  if (flick) {
    // The deck starts to turn as it leaves the ground, so the flick is over almost at once.
    const reach = ease(0, .07, t), kick = ease(.07, .16, t), back = ease(seconds * .60, seconds * .90, t);
    const clear = .16 * (1 - ease(seconds * .84, seconds * .98, t));
    slide.x = lerp(lerp(lerp(start.slide.x, flick.pocket, reach), flick.out, kick), 0, back);
    slide.z = lerp(lerp(lerp(start.slide.z, .33, reach), .40, kick), BOLTS, back);
    slide.yaw = lerp(lerp(lerp(start.slide.yaw, flick.yaw * D, reach), flick.turn * D, kick), 12 * D, back);
    slide.tilt = 30 * D * reach * (1 - kick);
    slide.pitch = flick.toes * D * kick * (1 - back);
    slide.lift = clear * ease(.06, .14, t);
    pop.lift = .16 * ease(.03, .12, t) * (1 - ease(seconds * .80, seconds * .95, t));
  } else if (scoop) {
    const push = ease(0, .10, t) * (1 - ease(.12, .26, t));
    pop.x += scoop * push;
    pop.lift = .09 * ease(.05, .16, t) * (1 - ease(seconds * .72, seconds * .90, t));
    slide.z = lerp(start.slide.z, BOLTS, ease(.10, seconds * .8, t)); slide.x = lerp(start.slide.x, 0, ease(0, .2, t));
    slide.yaw = lerp(start.slide.yaw, 10 * D, ease(0, .2, t));
    slide.lift = .085 * ease(.04, .14, t) * (1 - ease(seconds * .74, seconds * .92, t));
  } else {
    const drag = ease(.04, .22, t), level = ease(.22, .36, t);
    slide.z = lerp(lerp(start.slide.z, .31, drag), BOLTS, level); slide.x = lerp(start.slide.x, 0, drag);
    slide.yaw = lerp(lerp(start.slide.yaw, 20 * D, drag), 12 * D, level);
    slide.tilt = 36 * D * ease(.03, .12, t) * (1 - ease(.20, .34, t));
    slide.lift = .015 * drag * (1 - level);
    pop.lift = .10 * ease(.03, .14, t) * (1 - ease(.24, .36, t));
  }
  const popFoot = mirrored(pop, way), slideFoot = mirrored(slide, way);
  return nollie ? { lead: popFoot, trail: slideFoot } : { lead: slideFoot, trail: popFoot };
}

/**
 * The footwork for one rider. Call update() once a frame with the board's state; it returns
 *   feet: { l, r } each { x, y, z, yaw, pitch, tilt, ground } in the board's frame (y is the sole's height),
 *   turn: how far the hips have opened toward the nose (radians; negative toward the tail),
 *   hips: how far the hips are above (or, negative, below) where they ride when rolling,
 *   lean: how much further than the deck the body leans into a carve,
 *   gaze: how far past the rolling stance's look the head and shoulders should turn,
 *   crouch, reach, tuck, absorb: 0 to 1, how much of each posture the upper body is in.
 *
 * A pop is a jump: the rider sinks over the tail, drives up through it with the arms rising,
 * pulls the knees up so the board can come level under them, opens out again on the way down
 * and soaks the landing up through the legs. The shoulders lead a spin, and the eyes stay on
 * the way ahead.
 */
export function createSkateFootwork() {
  const weight = { push: 0, brake: 0, rest: 0, load: 0, grind: 0, drop: 0, way: 1 };
  const body = { reach: 0, tuck: 0, absorb: 0, lean: 0, lead: 0, spin: 0 };
  const now = { l: foot(.215, 0, 22), r: foot(-.255, 0, 6) }, out = { l: {}, r: {} };
  let board = null, wasAir = false, launch = ROLL, pushed = { stance: ROLL, down: 0 };
  return {
    update(state, rider, dt) {
      const fresh = state !== board;
      if (fresh) { board = state; Object.assign(weight, { push: 0, brake: 0, rest: 1, load: 0, grind: 0, drop: 0, way: state.switch ? -1 : 1 }); Object.assign(body, { reach: 0, tuck: 0, absorb: 0, lean: 0, lead: 0, spin: state.spin || 0 }); wasAir = false; }
      const way = state.switch ? -1 : 1, lead = way > 0 ? 'l' : 'r', trail = way > 0 ? 'r' : 'l';
      const grounded = rider.grounded !== false, grinding = Boolean(state.grind), air = !grounded && !grinding;
      const speed = Math.abs(rider.speed || 0), mongo = state.pushFoot < 0;
      const busy = state.load || state.manual || air || grinding;
      weight.push = approach(weight.push, state.pushing && !busy ? 1 : 0, state.pushing ? 16 : 9, dt);
      weight.brake = approach(weight.brake, state.braking && !busy ? 1 : 0, 11, dt);
      weight.rest = approach(weight.rest, speed < .35 && !state.pushing && !busy ? 1 : 0, 6, dt);
      // Coming up out of the crouch is a jump, not a snap: the legs take a tenth of a second to straighten.
      weight.load = approach(weight.load, grounded ? clamp01(state.load || 0) : 0, grounded ? 20 : 11, dt);
      weight.grind = approach(weight.grind, grinding ? 1 : 0, 18, dt);
      weight.way = approach(weight.way, way, 10, dt);
      if (state.pushing) pushed = pushStance(state.phase || 0, speed, mongo);
      let stance = ROLL;
      const manual = state.manual || 0;
      stance = mix(stance, manual > 0 ? MANUAL : NOSE_MANUAL, clamp01(Math.abs(manual) * 1.6));
      stance = mix(stance, state.grind && state.spin ? SLIDE : GRIND, weight.grind);
      stance = mix(stance, LAND, clamp01(state.landing || 0));
      stance = mix(stance, LOAD, ease(0, 1, weight.load));
      stance = mix(stance, REST, ease(0, 1, weight.rest));
      stance = mix(stance, BRAKE, ease(0, 1, weight.brake));
      stance = mix(stance, pushed.stance, ease(0, 1, weight.push));
      if (air) {
        if (!wasAir) launch = { lead: { ...now[lead], z: now[lead].z * way, yaw: now[lead].yaw * way, tilt: now[lead].tilt * way },
          trail: { ...now[trail], z: now[trail].z * way, yaw: now[trail].yaw * way, tilt: now[trail].tilt * way } };
        stance = airStance(state.airTime || 0, state.trick, TRICKS[state.trick]?.duration || .45, launch);
      }
      // The body over the feet.
      const t = state.airTime || 0, sinking = clamp01(-(rider.vy || 0) / (state.takeoff || 3.25));
      body.reach = approach(body.reach, air && state.trick ? ease(0, .07, t) * (1 - ease(.12, .28, t)) : 0, 30, dt);
      body.tuck = approach(body.tuck, air ? (state.trick ? ease(.08, .26, t) : .35) * (1 - ease(.35, .95, sinking)) : 0, 26, dt);
      body.absorb = approach(body.absorb, grounded ? Math.sin(Math.PI * clamp01(state.landing || 0)) : 0, 40, dt);
      body.lean = approach(body.lean, grounded && !grinding ? 1.3 * (state.lean || 0) : 0, 8, dt);
      const spin = state.spin || 0, turning = air && wasAir && dt > 0 ? (spin - body.spin) / dt : 0;
      body.lead = approach(body.lead, Math.max(-.45, Math.min(.45, turning * .07)), 12, dt); body.spin = spin;
      wasAir = air;
      // A foot changing between the deck and the ground steps over the rail of the deck.
      const stepping = Math.max(weight.push * (1 - weight.push), weight.brake * (1 - weight.brake), weight.rest * (1 - weight.rest)) * 4;
      // The stroke and the tricks are already smooth in time; the easing is for changes of stance.
      const rate = fresh ? 1e6 : air ? 46 : lerp(17, 110, weight.push), lean = state.lean || 0, tuck = .31 * (state.tuck || 0);
      for (const [side, target] of [[lead, stance.lead], [trail, stance.trail]]) {
        const current = now[side];
        current.x = approach(current.x, target.x, rate, dt); current.z = approach(current.z, target.z * way, rate, dt);
        current.yaw = approach(current.yaw, target.yaw * way, rate, dt); current.tilt = approach(current.tilt, target.tilt * way, rate, dt);
        current.lift = approach(current.lift, target.lift, rate, dt); current.pitch = approach(current.pitch, target.pitch, rate, dt);
        current.ground = approach(current.ground, target.ground, rate, dt);
        const result = out[side], onDeck = 1 - current.ground;
        result.x = current.x; result.z = current.z; result.yaw = current.yaw; result.pitch = current.pitch; result.ground = current.ground;
        // On the deck a sole lies along the kick of the nose or tail; on the street it lies level whatever the trucks are doing.
        const deck = deckHeight(current.z) + tuck + current.lift, street = (current.lift - current.x * Math.sin(lean)) / Math.cos(lean);
        result.y = lerp(deck, street, current.ground) + .07 * stepping * Math.sin(Math.PI * clamp01(current.ground));
        result.tilt = current.tilt - Math.atan(deckSlope(current.z)) * onDeck * (1 - clamp01(current.lift / .06));
        result.roll = -lean * current.ground;
      }
      const down = state.pushing ? pushed.down : 0;
      weight.drop = approach(weight.drop, weight.push * (.045 + .085 * down) + .07 * weight.brake + .05 * weight.rest, 14, dt);
      const turn = Math.min(60, 58 * weight.push + 46 * weight.brake + 34 * weight.rest) * D * weight.way;
      const cruise=busy ? 0:.58*(state.crouch||0);
      const crouch = Math.max(cruise,ease(0, 1, weight.load));
      const hips = -.20 * crouch - weight.drop + .035 * body.reach - .17 * body.tuck - .13 * body.absorb;
      return { feet: out, turn, drop: weight.drop, hips, lean: body.lean, gaze: (weight.way - 1) * 78.5 * D - turn + body.lead,
        crouch, reach: body.reach, tuck: body.tuck, absorb: body.absorb, push: weight.push, air };
    },
  };
}
