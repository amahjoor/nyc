import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCrowd, dress, seeded } from '../dist/crowd.js';
import { createMotion, fitPose } from '../dist/body-motion.js';
import { writeMovements } from '../dist/body-moves.js';
import { limbFit } from '../dist/limb-fit.js';
import { streetStance } from '../dist/street-stance.js';
import { DANGERS, temperament, choosePlan, resolve } from '../dist/street-threat.js';
import { pedestrianSituation } from '../dist/street-reactions.js';
import { createPhoneChecks, fitStreetPhone } from '../dist/street-phone.js';
import { createHuman } from '../dist/human.js';
import { designOf } from '../dist/human-cast.js';

const meta = JSON.parse(readFileSync(new URL('../dist/motion.json', import.meta.url), 'utf8'));
const file = readFileSync(new URL('../dist/motion.bin', import.meta.url)), words = new Int16Array(file.buffer, file.byteOffset, file.byteLength / 2);
const motion = writeMovements(createMotion(meta, words));
const cast = Array.from({length:60}, (_, i) => ({id:i, bold:i%5<3, look:dress('casual', seeded(300+i))}));

test('somebody lying hurt is stopped for: most look, the steady and warm go to them, a few cannot', () => {
  const plans = (d, chance) => cast.map((person, i) => choosePlan(person, 'casualty', d, {chance: chance ?? (i*.37)%1}));
  const count = (list, plan) => list.filter(p => p === plan).length;
  const seen = plans(8);
  assert.ok(count(seen,'watch') > cast.length*.45, count(seen,'watch')+' look on');
  assert.ok(count(seen,'help') >= 4 && count(seen,'help') < cast.length*.4, count(seen,'help')+' go to them');
  assert.ok(count(seen,'leave') >= 1 && count(seen,'leave') < cast.length*.25);
  assert.equal(count(seen,'watch')+count(seen,'help')+count(seen,'leave'), cast.length, 'nobody runs from them');
  // Nearly on top of them: a step back first, whoever it is.
  assert.ok(plans(1.8).every(p => p === 'backoff'));
  // The ones who go are steadier and warmer than the ones who cannot look.
  const mean = (list, key) => list.reduce((sum, p) => sum+temperament(p)[key], 0)/list.length;
  const eager = cast.filter(p => choosePlan(p,'casualty',8,{chance:.3}) === 'help'), shy = cast.filter(p => choosePlan(p,'casualty',8,{chance:.3}) === 'leave');
  assert.ok(eager.length && shy.length && mean(eager,'nerve') > mean(shy,'nerve')+.3 && mean(eager,'warm') > .5);
  assert.ok(DANGERS.casualty.level < .35, 'a body is not a fright that spreads');
  assert.ok(cast.every(p => [1,2,3].includes(resolve(p))) && new Set(cast.map(resolve)).size >= 2);
});

// A sidewalk with somebody lying wounded in the middle of it, and people walking up from both ends.
function scene(seed = 4) {
  const depth = 4.4, length = 120;
  const run = {id:'block', points:[[0,0],[0,length]], normals:[[-1,0]], lengths:[0,length], length, depth};
  const crowd = createCrowd({life:{crowding:()=>0,wardrobe:()=>({casual:1})}, random:seeded(seed), blocked:x=>x>depth+.05, isRoad:x=>x<0, capacity:60, range:100});
  const player = {x:2, z:20, y:0, mode:'walk', angle:0, armed:false};
  const frame = {walks:[run], focus:{x:2,z:60}, hours:13, junctions:[], cars:[], time:0, player};
  crowd.update(0, frame);
  const hurt = {id:'hurt', x:2.2, z:60, y:0, run, s:60, way:1, lane:2.2, look:dress('casual',seeded(77)), state:'walk', time:.3, heading:0, sample:1, age:5, shove:[0,0], gaitSpeed:1.3};
  crowd.people.push(hurt);
  const walker = (i, z, way) => {
    // Residents of the block, so that the street does not thin them out as surplus walkers while they are watched.
    const person = {id:'w'+i, resident:{id:7000+i}, x:1.2+(i%4)*.7, z, y:0, run, s:z, way, lane:1.2+(i%4)*.7, look:dress('casual',seeded(500+i*7)), state:'walk', time:i*.17,
      heading:way>0?0:Math.PI, sample:1, age:5, shove:[0,0], bold:i%2===0};
    crowd.people.push(person);
    return person;
  };
  const tick = (seconds, each) => { for (let i = 0; i < Math.round(seconds*30); i++) { frame.time += 1/30; crowd.update(1/30, frame); each?.(); } };
  const gap = person => Math.hypot(person.x-hurt.x, person.z-hurt.z);
  return {crowd, hurt, walker, tick, gap, player, frame};
}

test('when it is over, passers-by come upon the wounded: one or two get down beside them and the rest stand off and look', () => {
  const {crowd, hurt, walker, tick, gap} = scene();
  try {
    tick(.3);
    assert.equal(crowd.hitByShot(hurt, {x:0,z:1}, 'legs', 'knee_r'), false);
    tick(12);
    assert.equal(hurt.state, 'down');
    // The street has been empty since. Now people walk up from either end.
    const comers = Array.from({length:14}, (_, i) => walker(i, i%2 ? 60+16+i*2.2 : 60-16-i*2.2, i%2 ? -1 : 1));
    let nearest = Infinity, stepping = 0;
    tick(34, () => {
      for (const person of comers) {
        const d = gap(person);
        if (person.fear?.plan !== 'help' && d < 1.5) stepping++;
        if (person.state === 'walk' && !person.fear) nearest = Math.min(nearest, d);
      }
    });
    const there = comers.filter(p => p.fear?.casualty === hurt && p.fear.stage === 'act');
    const helping = there.filter(p => p.fear.plan === 'help' && p.fear.arrived), looking = there.filter(p => p.fear.plan === 'watch' && p.fear.arrived);
    assert.ok(helping.length >= 1 && helping.length <= 2, helping.length+' beside them');
    assert.ok(hurt.helpers.size <= 2);
    for (const person of helping) {
      assert.ok(gap(person) < 1.3, 'down beside them at '+gap(person).toFixed(2)+' m');
      assert.equal(person.state, 'cower'); assert.equal(person.fear.pose, 'crouch');
      assert.ok(Math.cos(person.heading-Math.atan2(hurt.x-person.x, hurt.z-person.z)) > .9, 'turned to them');
      assert.equal(pedestrianSituation(person), 'injured');
    }
    const stopped = comers.filter(p => p.avoid || p.fear?.casualty === hurt);
    assert.ok(stopped.length >= 8, stopped.length+' of 14 stopped for it');
    for (const person of looking) {
      assert.ok(gap(person) > 2.4 && gap(person) < 8.5, 'a few paces off: '+gap(person).toFixed(1)+' m');
      assert.ok(Math.cos(person.heading-Math.atan2(hurt.x-person.x, hurt.z-person.z)) > .85);
      assert.equal(pedestrianSituation(person), 'injured');
    }
    assert.equal(stepping, 0, 'nobody but the ones helping comes within arm\'s reach');
    assert.ok(nearest > 2, 'and nobody strolls past: '+nearest.toFixed(1)+' m');
    // Nobody looks for ever. The ones who stood and looked are on their way within the minute, by another way.
    tick(22);
    const moved = comers.filter(p => p.avoid && p.state === 'walk');
    assert.ok(moved.length >= 4 && moved.every(p => gap(p) > 3 && p.avoid.keep < 6));
    // The ones beside them stay a good while, and then go too.
    assert.ok(helping.every(p => p.fear?.plan === 'help'));
    tick(85);
    assert.ok(helping.every(p => !p.fear && p.avoid) && hurt.helpers.size <= 2 && !helping.some(p => hurt.helpers.has(p)), 'somebody else may have taken their place by then');
  } finally { crowd.dispose(); }
});

test('nobody goes to the wounded while the gun is still out, and whoever ran is not back to look', () => {
  const {crowd, hurt, walker, tick, gap, player} = scene(9);
  try {
    tick(.3);
    crowd.hitByShot(hurt, {x:0,z:1}, 'legs', 'knee_r');
    const comers = Array.from({length:10}, (_, i) => walker(i, i%2 ? 60+10+i*2 : 60-10-i*2, i%2 ? -1 : 1));
    Object.assign(player, {x:2, z:52, armed:true});
    let glance = 0;
    tick(20, () => {
      if ((glance -= 1/30) <= 0) { glance = .4; crowd.alarm(player.x, player.z, 36, .6, {kind:'gun', raised:true, angle:0, y:0}); }
    });
    assert.ok(comers.every(p => !p.fear?.casualty), 'nobody stops for the wounded');
    assert.ok(comers.filter(p => crowd.people.includes(p)).every(p => gap(p) > 12), 'they are getting away from the gun');
    // Put away. The ones who ran keep away, so the wounded lie alone until somebody new comes along.
    player.armed = false;
    tick(25);
    assert.ok(comers.every(p => !p.fear?.casualty));
    const fresh = walker(40, 76, -1);
    tick(16);
    assert.ok(fresh.fear?.casualty === hurt || fresh.avoid, 'somebody who saw none of it stops');
  } finally { crowd.dispose(); }
});

test('somebody who stands up to a blow has had enough after another, and does not chase down the street', () => {
  const path = {id:'pavement', points:[[-80,2],[80,2]], normals:[[0,1]], length:160, lengths:[0,160], depth:6};
  for (const want of [1,2,3]) {
    const crowd = createCrowd({capacity:12, range:80, life:{crowding:()=>0}, random:seeded(4)});
    const frame = {walks:[path], focus:{x:0,z:0}, hours:12, junctions:[], cars:[], time:0, player:{x:0,z:0,y:0,mode:'walk',angle:0}};
    try {
      crowd.update(0, frame);
      // Find somebody with that much stomach for it.
      let look, id = 0;
      do { look = dress('casual', seeded(900+ ++id)); } while (resolve({id, bold:true, look}) !== want);
      const person = {id, bold:true, fights:true, x:0, z:1.1, y:0, run:path, s:80, way:1, lane:1, look, state:'walk', time:0, heading:Math.PI, sample:1, age:5, shove:[0,0]};
      crowd.people.push(person);
      const tick = seconds => { for (let i = 0; i < seconds*30; i++) { frame.time += 1/30; crowd.update(1/30, frame); } };
      const punch = () => { person.hp = 3; return crowd.strike(frame.player.x, frame.player.z, Math.atan2(person.x-frame.player.x, person.z-frame.player.z), {target:person, reach:3}); };
      assert.equal(punch(), person); assert.equal(person.state, 'fight', 'the first one they answer');
      for (let blow = 1; blow < want; blow++) { tick(.8); punch(); assert.equal(person.state, 'fight', 'still in it after '+(blow+1)); }
      tick(.8); punch();
      assert.equal(person.state, 'flee'); assert.equal(person.fear.plan, 'backoff'); assert.equal(person.fights, false);
      const from = Math.hypot(person.x, person.z);
      tick(.9);
      assert.equal(person.fear.plan, 'backoff');
      assert.ok(Math.cos(person.heading-Math.atan2(-person.x, -person.z)) > .8, 'backing off with their eyes on whoever hit them');
      tick(4.5);
      assert.equal(person.fear?.plan ?? 'gone', person.fear ? 'bolt' : 'gone');
      assert.ok(Math.hypot(person.x, person.z) > from+6, 'and then away');
      // Hit again later, they do not turn and fight.
      punch(); assert.notEqual(person.state, 'fight');
    } finally { crowd.dispose(); }
  }
  // The one who is still up for it comes at somebody who stays, and holds their ground when that somebody backs off.
  const crowd = createCrowd({capacity:12, range:80, life:{crowding:()=>0}, random:seeded(4)});
  const player = {x:0, z:0, y:0, mode:'walk', angle:0};
  const frame = {walks:[path], focus:{x:0,z:0}, hours:12, junctions:[], cars:[], time:0, player};
  try {
    crowd.update(0, frame);
    const person = {id:1, bold:true, fights:true, x:0, z:1.1, y:0, run:path, s:80, way:1, lane:1, look:dress('casual',seeded(3)), state:'walk', time:0, heading:Math.PI, sample:1, age:5, shove:[0,0]};
    crowd.people.push(person);
    crowd.strike(0, 0, 0, {target:person, reach:3});
    assert.equal(person.state, 'fight');
    const start = {x:person.x, z:person.z};
    // The player backs away along the pavement at a jog.
    for (let i = 0; i < 30*5; i++) { player.x += 3.2/30; frame.time += 1/30; crowd.update(1/30, frame); }
    assert.ok(Math.hypot(person.x-start.x, person.z-start.z) < 9, 'no further than a few strides from where it started');
    assert.ok(player.x-person.x > 6);
    assert.ok(Math.cos(person.heading-Math.atan2(player.x-person.x, player.z-person.z)) > .9, 'still squared up to them');
  } finally { crowd.dispose(); }
});

test('people looking on get a phone out and hold it up at it', () => {
  const binary = name => Uint8Array.from(readFileSync(new URL('../dist/human/'+name, import.meta.url))).buffer;
  const human = createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json', import.meta.url))), binary('body.bin'), binary('parts.bin'), meta);
  const {rig} = human.build(designOf(15, human), {detail:'near'});
  const checks = createPhoneChecks(), heights = [];
  let filming = 0;
  for (let i = 0; i < 120; i++) {
    const look = {height:1.5+i*.004, member:i%23};
    const actor = {run:{}, state:'cower', fear:{plan:'watch', stage:'act'}};
    let cue;
    for (let t = 0; t <= 4.2; t += 1/30) cue = checks(actor, look, 'idle', t, -1, false);
    if (!cue) continue;
    filming++;
    assert.ok(cue.film > .95 && cue.lift > .95 && cue.typing < .05, 'up and pointed, not being typed on');
    if (heights.length < 6) {
      const pose = streetStance(rig, fitPose(motion, rig, motion.sample('idle', .4)), .4, 0);
      const held = fitStreetPhone(rig, pose, cue, 1), fit = limbFit(rig, pose), at = name => fit.frame(rig.index.get(name)).p;
      heights.push(held.position.y-at('Head').y);
      assert.ok(held.position.z > at('Head').z+.25, 'out in front of the face');
      // Upright, with its face to them: the screen looks back at whoever holds it, and its top is up.
      const [qx,qy,qz,qw] = held.rotation.toArray();
      const facing = 1-2*(qx*qx+qy*qy), top = 1-2*(qx*qx+qz*qz);
      assert.ok(facing < -.9 && top > .9, 'held upright towards them: '+[facing,top].map(v => v.toFixed(2)));
      // Reading it, the same handset sits a hand lower.
      const reading = streetStance(rig, fitPose(motion, rig, motion.sample('idle', .4)), .4, 0);
      assert.ok(held.position.y > fitStreetPhone(rig, reading, {...cue, film:0}, 1).position.y+.12);
    }
    // Before they have thought of it, nothing.
    const early = createPhoneChecks()({run:{}, state:'cower', fear:{plan:'watch', stage:'act'}}, look, 'idle', 0, -1, false);
    assert.ok(!early || early.film === 0);
  }
  assert.ok(filming > 30 && filming < 70, filming+' of 120 are filming');
  assert.ok(heights.every(h => h > -.22 && h < .08), 'at about the height of the face: '+heights.map(h => h.toFixed(2)));
  // Somebody with their hands up, or down behind a car, is not.
  for (const fear of [{plan:'comply', stage:'act'}, {plan:'duck', stage:'act'}, {plan:'watch', stage:'startle'}])
    assert.equal(createPhoneChecks()({run:{}, state:'cower', fear}, {height:1.6, member:1}, 'idle', 3, -1, false), undefined);
});

test('somebody phoning it in has the phone at their ear, whoever they are, and puts it away after', () => {
  const binary = name => Uint8Array.from(readFileSync(new URL('../dist/human/'+name, import.meta.url))).buffer;
  const human = createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json', import.meta.url))), binary('body.bin'), binary('parts.bin'), meta);
  const {rig} = human.build(designOf(15, human), {detail:'near'});
  let callers = 0;
  for (let i = 0; i < 40; i++) {
    const look = {height:1.5+i*.012, member:i%23}, actor = {run:{}, state:'rest', calling:{active:true}}, checks = createPhoneChecks();
    let cue;
    for (let t = 0; t <= 2; t += 1/30) cue = checks(actor, look, 'idle', t, -1, false);
    // Not only the people who walk about looking at their phones: anybody.
    assert.ok(cue && cue.call > .95 && cue.lift > .95 && cue.typing < .05 && cue.film < .05);
    callers++;
    if (i < 6) {
      const pose = streetStance(rig, fitPose(motion, rig, motion.sample('idle', .4)), .4, 0);
      const held = fitStreetPhone(rig, pose, cue, 1), fit = limbFit(rig, pose), at = name => fit.frame(rig.index.get(name)).p;
      const head = at('Head'), dx = held.position.x-head.x, dy = held.position.y-head.y, dz = held.position.z-head.z;
      assert.ok(dx > .05 && dx < .13 && dy > 0 && dy < .12 && Math.abs(dz) < .1, 'against the left side of the head: '+[dx,dy,dz].map(v => v.toFixed(2)));
      // Its face is to the head and its top is up by the ear.
      const [qx,qy,qz,qw] = held.rotation.toArray();
      const faceX = 2*(qx*qz+qw*qy), topY = 1-2*(qx*qx+qz*qz);
      assert.ok(faceX < -.9 && topY > .8, 'flat against the cheek: '+[faceX,topY].map(v => v.toFixed(2)));
      // The other hand is not poking at it.
      assert.ok(Math.hypot(at('hand_r').x-held.position.x, at('hand_r').y-held.position.y, at('hand_r').z-held.position.z) > .3);
    }
    // The call over, it comes down and is gone: most of them were not carrying one in their hand before.
    actor.calling = null;
    let last;
    for (let t = 2; t <= 4; t += 1/30) last = checks(actor, look, 'idle', t, -1, false);
    assert.ok(!last || last.call < .05);
  }
  assert.equal(callers, 40);
  // With their hands up, or running, nobody is on the phone.
  assert.equal(createPhoneChecks()({run:{}, state:'flee', calling:{active:false}}, {height:1.6, member:1}, 'jog', 3, -1, false), undefined);
});
