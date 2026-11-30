import test from 'node:test';
import assert from 'node:assert/strict';
import { airStance, createSkateFootwork, deckHeight, pushStance } from '../dist/skate-footwork.js';
import { TRICKS } from '../dist/skate-tricks.js';
import { createSkateboard } from '../dist/skateboard.js';

const D = Math.PI / 180, FPS = 120;
const board = (more = {}) => ({ phase: 0, pushing: false, pushFoot: 1, braking: false, lean: 0, load: 0, manual: 0, spin: 0, airTime: 0, tuck: 0, switch: false, landing: 0, trick: null, grind: null, ...more });
// Run the footwork for a while and return what it settles to; `each` can change the board every frame.
function ride(footwork, state, rider, seconds, each = null) {
  let result;
  for (let i = 0; i < Math.round(seconds * FPS); i++) { each?.(1 / FPS, i / FPS); result = footwork.update(state, rider, 1 / FPS); }
  return result;
}
const copy = feet => ({ l: { ...feet.l }, r: { ...feet.r } });

test('the deck is flat between the trucks and kicked up at both ends', () => {
  assert.equal(deckHeight(0), .096); assert.equal(deckHeight(.246), .096); assert.equal(deckHeight(-.26), .096);
  assert.ok(deckHeight(.40) > .12 && deckHeight(-.40) === deckHeight(.40));
  assert.ok(typeof createSkateboard().userData.footwork.update === 'function', 'every board carries its footwork');
});

test('rolling, the front foot sits behind the front bolts angled to the nose and the back foot square on the back bolts', () => {
  const { feet, turn, drop } = ride(createSkateFootwork(), board(), { grounded: true, speed: 4 }, 1.5);
  assert.ok(feet.l.z > .18 && feet.l.z < .246 && feet.l.yaw > 15 * D && feet.l.yaw < 35 * D);
  assert.ok(feet.r.z < -.22 && feet.r.z > -.28 && Math.abs(feet.r.yaw) < 12 * D);
  for (const side of ['l', 'r']) { assert.ok(Math.abs(feet[side].x) < .02); assert.ok(Math.abs(feet[side].y - .096) < .002); assert.ok(feet[side].ground < .01); }
  assert.ok(Math.abs(turn) < .01 && drop < .005, 'the body stays side on');
});

test('a push: the front foot points down the board, the hips open, and the back foot drives along the street on the toe side', () => {
  const footwork = createSkateFootwork(), state = board({ pushing: true }), rider = { grounded: true, speed: 4 };
  ride(footwork, state, rider, 1.5, dt => { state.phase = (state.phase + 1.36 * dt) % 1; });
  const frames = [];
  ride(footwork, state, rider, 1 / 1.36, dt => { state.phase = (state.phase + 1.36 * dt) % 1; frames.push(null); });
  const cycle = [];
  for (let i = 0; i < frames.length; i++) { state.phase = (state.phase + 1.36 / FPS) % 1; const r = footwork.update(state, rider, 1 / FPS); cycle.push({ ...r.feet.r, turn: r.turn, drop: r.drop, front: r.feet.l.yaw, frontY: r.feet.l.y }); }
  assert.ok(cycle.every(f => f.x < -.18), 'the pushing foot stays out on the toe side, clear of the deck');
  assert.ok(cycle.every(f => f.front > 60 * D && Math.abs(f.frontY - .096) < .003), 'the front foot stays on the deck, pointing down the board');
  assert.ok(cycle.every(f => f.turn > 48 * D && f.turn <= 60 * D + 1e-9), 'hips open toward the nose');
  const down = cycle.filter(f => f.y < .012 && f.ground > .97), up = cycle.filter(f => f.y > .06);
  assert.ok(down.length > cycle.length * .15 && up.length > cycle.length * .2, 'it is on the street for the stroke and in the air to recover');
  // While it is down the street passes under the board at the board's speed, so the foot does not skate.
  const first = cycle.indexOf(down[Math.floor(down.length * .3)]), last = cycle.indexOf(down[Math.floor(down.length * .7)]);
  const pace = (cycle[first].z - cycle[last].z) / ((last - first) / FPS);
  assert.ok(pace > 3.4 && pace < 4.6, `the planted foot goes back at ${pace.toFixed(2)} m/s under a 4 m/s board`);
  assert.ok(Math.max(...cycle.map(f => f.z)) > .2 && Math.min(...cycle.map(f => f.z)) < -.25, 'planted ahead, released behind');
  assert.ok(Math.max(...cycle.map(f => f.pitch)) > 25 * D, 'it leaves the street off its toes');
  assert.ok(Math.max(...cycle.map(f => f.drop)) > .09, 'the standing knee bends to let it reach');

  // A long stride at walking pace, a quick dab at speed; a mongo push uses the front foot.
  const contact = speed => { let n = 0; for (let i = 0; i < 400; i++) n += pushStance(i / 400, speed).down > .5; return n / 400; };
  assert.ok(contact(1.5) > contact(5) && contact(5) > contact(9) && contact(9) > .08);
  const mongo = pushStance(.41, 3, true).stance;
  assert.ok(mongo.lead.ground === 1 && mongo.lead.x < -.18 && mongo.trail.ground === 0 && mongo.trail.z < 0);

  // Letting go, the foot steps back up onto the bolts and the body turns side on again.
  state.pushing = false; state.phase = 0;
  const after = ride(footwork, state, rider, 1.2);
  assert.ok(after.feet.r.ground < .01 && Math.abs(after.feet.r.y - .096) < .003 && Math.abs(after.turn) < .01 && after.drop < .005);
});

test('stopped, the back foot is down on the street; braking drags it; loading a pop puts it on the tail', () => {
  const footwork = createSkateFootwork(), state = board(), rider = { grounded: true, speed: 0 };
  const stopped = ride(footwork, state, rider, 1);
  assert.ok(stopped.feet.r.ground > .98 && stopped.feet.r.y < .01 && stopped.feet.r.x < -.18 && stopped.turn > 25 * D);
  assert.ok(stopped.feet.l.ground < .02 && stopped.feet.l.yaw > 50 * D);
  rider.speed = 5; state.braking = true;
  const braking = ride(footwork, state, rider, 1);
  assert.ok(braking.feet.r.ground > .98 && braking.feet.r.y < .01 && braking.feet.r.yaw > 70 * D && braking.turn > 40 * D);
  // A leaning deck does not lift or sink the foot that is on the street.
  state.lean = .15; const leaning = ride(footwork, state, rider, .5).feet.r;
  assert.ok(Math.abs(leaning.x * Math.sin(.15) + leaning.y * Math.cos(.15)) < .003 && Math.abs(leaning.roll + .15) < .01);
  state.lean = 0; state.braking = false; state.load = 1;
  const loaded = ride(footwork, state, rider, 1);
  assert.ok(loaded.feet.r.z < -.34 && loaded.feet.r.x > .03 && loaded.feet.r.ground < .01, 'ball of the back foot on the tail, heel off the edge');
  assert.ok(loaded.feet.r.y > .105 && loaded.feet.r.tilt > 8 * D, 'lying along the kick of the tail');
  assert.ok(loaded.feet.l.z < .14 && loaded.feet.l.z > .06 && Math.abs(loaded.turn) < .02);
  state.load = 0; state.manual = 1;
  const manual = ride(footwork, state, rider, 1).feet;
  assert.ok(manual.r.z < -.33 && manual.l.z > .22);
  state.manual = -1;
  const nose = ride(footwork, state, rider, 1).feet;
  assert.ok(nose.l.z > .33 && nose.r.z > -.26 && nose.r.z < -.2);
});

test('an ollie: the back foot pops and lifts, the front foot rolls over and drags to the nose, both level out on the bolts', () => {
  const from = { lead: { x: 0, z: .10, yaw: 8 * D, tilt: 0 }, trail: { x: .045, z: -.37, yaw: 0, tilt: 0 } };
  const at = t => airStance(t, 'ollie', TRICKS.ollie.duration, from);
  assert.ok(Math.abs(at(0).lead.z - .10) < 1e-9 && at(0).trail.z < -.36 && at(0).lead.lift === 0 && at(0).trail.lift === 0);
  const drag = at(.14);
  assert.ok(drag.lead.z > .17 && drag.lead.z < .31 && drag.lead.tilt > 25 * D, 'on its outer edge, part way up the board');
  assert.ok(drag.trail.lift > .08, 'the back foot comes up with the tail');
  for (let t = .02; t < .3; t += .02) assert.ok(at(t + .02).lead.z >= at(t).lead.z - 1e-9 || t > .2, 'the front foot only goes forward until it levels');
  const level = at(.4);
  assert.ok(Math.abs(level.lead.z - .246) < .002 && Math.abs(level.trail.z + .246) < .002);
  for (const side of [level.lead, level.trail]) assert.ok(side.lift < .001 && Math.abs(side.tilt) < .001 && Math.abs(side.x) < .001);
  // A nollie is the same thing the other way round.
  const nollie = airStance(.14, 'nollie', TRICKS.nollie.duration, { lead: { x: .02, z: .36, yaw: 8 * D, tilt: 0 }, trail: { x: 0, z: -.10, yaw: 4 * D, tilt: 0 } });
  assert.ok(nollie.lead.lift > .08 && nollie.trail.z < -.17 && nollie.trail.tilt < -25 * D);
  assert.equal(airStance(.2, null, .45, from).lead.z, .24, 'dropping off a ledge, the feet are over the bolts');
});

test('flips and shove-its: the flick goes off the right side, the feet clear the turning deck and catch it on the bolts', () => {
  const from = { lead: { x: 0, z: .215, yaw: 22 * D, tilt: 0 }, trail: { x: 0, z: -.255, yaw: 6 * D, tilt: 0 } };
  for (const [trick, side] of [['kickflip', 1], ['heelflip', -1]]) {
    const seconds = TRICKS[trick].duration, at = t => airStance(t, trick, seconds, from);
    assert.equal(TRICKS[trick].roll, -side, 'the edge the foot goes off is the edge that drops');
    assert.ok(at(.27).lead.x * side > .22 && at(.27).lead.z > .36, `${trick}: off the ${side > 0 ? 'heel' : 'toe'}-side pocket of the nose`);
    assert.ok(Math.sign(at(.27).lead.pitch) === side, 'toes down off a kickflip, heel through on a heelflip');
    // While the deck is more than a little turned, a foot over it is higher than the deck's edge reaches.
    for (let t = seconds * .25; t <= seconds * .75; t += .01) for (const foot of [at(t).lead, at(t).trail])
      assert.ok(Math.abs(foot.x) > .2 || foot.lift > .11, `${trick} at ${t.toFixed(2)} s: clear of the deck`);
    const caught = at(seconds);
    assert.ok(Math.abs(caught.lead.z - .246) < .01 && Math.abs(caught.trail.z + .246) < .01 && caught.lead.lift < .005 && caught.trail.lift < .005 && Math.abs(caught.lead.x) < .01);
  }
  // A pop shove-it's tail goes behind the rider (+x) and its nose to the toe side; a frontside one the other way.
  assert.deepEqual([TRICKS.shove.yaw, TRICKS.frontShove.yaw], [-1, 1]);
  const scoop = trick => airStance(.1, trick, TRICKS[trick].duration, from).trail.x;
  assert.ok(scoop('shove') > .06 && scoop('frontShove') < -.06);
  for (const trick of ['shove', 'frontShove']) {
    const seconds = TRICKS[trick].duration, mid = airStance(seconds * .5, trick, seconds, from), caught = airStance(seconds, trick, seconds, from);
    assert.ok(mid.lead.lift > .06 && mid.trail.lift > .06 && caught.lead.lift < .005 && caught.trail.lift < .005);
  }
});

test('the whole thing through a board: a kickflip from rolling, riding switch, and a fresh board', () => {
  const footwork = createSkateFootwork(), state = board(), rider = { grounded: true, speed: 5 };
  ride(footwork, state, rider, 1);
  rider.grounded = false; state.trick = 'kickflip';
  let highest = 0, widest = 0;
  ride(footwork, state, rider, TRICKS.kickflip.duration, dt => { state.airTime += dt; });
  ride(createSkateFootwork(), board(), rider, 0);
  const again = createSkateFootwork(), flying = board(), pilot = { grounded: true, speed: 5 };
  ride(again, flying, pilot, 1); pilot.grounded = false; flying.trick = 'kickflip';
  for (let i = 0; i < TRICKS.kickflip.duration * FPS; i++) { flying.airTime += 1 / FPS; const { feet } = again.update(flying, pilot, 1 / FPS); highest = Math.max(highest, feet.r.y); widest = Math.max(widest, feet.l.x); }
  assert.ok(highest > .22 && widest > .2, 'the feet really leave the deck');
  pilot.grounded = true; flying.trick = null; flying.landing = 1;
  const landed = ride(again, flying, pilot, .25, dt => { flying.landing = Math.max(0, flying.landing - 4 * dt); }).feet;
  assert.ok(Math.abs(landed.l.y - .096) < .004 && Math.abs(landed.r.y - .096) < .004 && landed.l.z > .2 && landed.r.z < -.23);

  // Switch: the right foot leads at the other end of the board, and the eyes turn to the new way ahead.
  const sw = createSkateFootwork(), reversed = board({ switch: true, pushing: true });
  const pushing = ride(sw, reversed, { grounded: true, speed: 4 }, 1.5, dt => { reversed.phase = (reversed.phase + 1.36 * dt) % 1; });
  assert.ok(pushing.feet.r.z < -.15 && pushing.feet.r.yaw < -60 * D && pushing.feet.r.ground < .02, 'the leading foot points the way it is going');
  assert.ok(pushing.feet.l.x < -.18 && pushing.turn < -48 * D, 'the other foot pushes, still on the toe side');
  assert.ok(Math.abs(pushing.gaze - (-157 * D - pushing.turn)) < .01);
  // A board picked up again starts from standing, not from where the last one left off.
  const fresh = sw.update(board(), { grounded: true, speed: 0 }, 1 / FPS);
  assert.ok(fresh.feet.r.ground > .98 && fresh.feet.l.z > .15 && fresh.turn > 25 * D);
});

test('the body over the feet: sink, drive up, tuck, open out, soak up the landing, lean into a carve, lead a spin', () => {
  const footwork = createSkateFootwork(), state = board({ takeoff: 4 }), rider = { grounded: true, speed: 5, vy: 0 };
  const rolling = ride(footwork, state, rider, 1);
  assert.ok(Math.abs(rolling.hips) < .003 && rolling.crouch < .01 && rolling.reach < .01 && rolling.tuck < .01 && rolling.absorb < .01 && Math.abs(rolling.lean) < .001);
  state.load = 1;
  const loaded = ride(footwork, state, rider, .5);
  assert.ok(loaded.crouch > .98 && loaded.hips < -.19, 'sunk over the tail');
  // The pop: up through the board, arms rising, then the knees come up.
  state.load = 0; state.trick = 'ollie'; rider.grounded = false; rider.vy = 4;
  const air = [];
  for (let i = 0; i < .8 * FPS; i++) { state.airTime += 1 / FPS; rider.vy -= 9.81 / FPS; const r = footwork.update(state, rider, 1 / FPS); air.push({ t: state.airTime, hips: r.hips, reach: r.reach, tuck: r.tuck, crouch: r.crouch }); }
  const at = t => air[Math.round(t * FPS) - 1];
  assert.ok(at(.10).reach > .7 && at(.10).hips > at(.02).hips + .08, 'the hips come up off the crouch as the arms go up');
  assert.ok(at(.10).crouch < at(.02).crouch && at(.4).reach < .05);
  assert.ok(at(.38).tuck > .9 && at(.38).hips < -.15, 'knees up at the top');
  assert.ok(at(.78).tuck < .2 && at(.78).hips > -.05, 'legs out again to meet the ground');
  for (let i = 1; i < air.length; i++) assert.ok(Math.abs(air[i].hips - air[i - 1].hips) < .02, 'never a jump in the hips from one frame to the next');
  // Landing: the legs give, and come back.
  rider.grounded = true; rider.vy = 0; state.trick = null; state.landing = 1;
  let deepest = 0;
  const settled = ride(footwork, state, rider, .6, dt => { state.landing = Math.max(0, state.landing - 4 * dt); deepest = Math.min(deepest, footwork.update(state, rider, 0).hips); });
  assert.ok(deepest < -.10 && Math.abs(settled.hips) < .01 && settled.absorb < .02);
  // A carve leans the body further than the deck; a spin in the air turns the shoulders ahead of the board.
  state.lean = .15;
  assert.ok(Math.abs(ride(footwork, state, rider, 1).lean - .195) < .005);
  state.lean = 0; rider.grounded = false; state.trick = 'ollie'; state.airTime = 0;
  const spun = ride(footwork, state, rider, .3, dt => { state.airTime += dt; state.spin += 5 * dt; });
  assert.ok(spun.gaze > .25 && spun.gaze <= .45 + 1e-9 && Math.abs(spun.lean) < .05);
  state.spin = 0; rider.grounded = true; state.trick = null;
  assert.ok(Math.abs(ride(footwork, state, rider, .01).gaze) < .45, 'the spin being zeroed on landing is not read as a turn');
});
