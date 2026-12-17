import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import { createCrowd, createWalkNetwork, along, dress, chooseOutfit, personGeometry, createPersonMaterial, seeded, KIT } from '../dist/crowd.js';
import { StreetObjects } from '../dist/street-objects.js';
import { hurry } from '../dist/pedestrian-run.js';
import { OUTFITS } from '../dist/citylife.js';
import { planJunction, crossingAspect } from '../dist/signal-plan.js';
import {readWalk, stepCompanion} from '../dist/companion-walk.js';

// A stretch of kerb from a to b with the roadway on the side `normal` points to.
function run(id, a, b, normal, depth = 3.2) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { id, points: [a, b], normals: [normal], lengths: [0, length], length, depth };
}
// A block corner at the origin: an avenue (18 m, along Z) west of x = -9 .. 9, a street (10 m, along X) across z = -5 .. 5.
// Four sidewalks meet the junction; each kerb run ends at its corner.
const corner = () => [
  run('ne-ave', [9, -100], [9, -5], [-1, 0]), run('ne-st', [9, -5], [100, -5], [0, 1]),
  run('se-ave', [9, 100], [9, 5], [-1, 0]), run('se-st', [9, 5], [100, 5], [0, -1]),
  run('nw-ave', [-9, -100], [-9, -5], [1, 0]), run('sw-ave', [-9, 100], [-9, 5], [1, 0]),
];
const isRoad = (x, z) => Math.abs(x) < 9 || Math.abs(z) < 5;
const life = (perMetre = .2, shares = { casual: 1 }) => ({ crowding: () => perMetre, wardrobe: () => shares });
const arm = (angle, width, flow = 'both') => ({ angle, width, inbound: flow !== 'out', outbound: flow !== 'in' });
const junction = () => { const arms = [arm(Math.PI, 18), arm(0, 18), arm(Math.PI / 2, 10), arm(-Math.PI / 2, 10)]; return { id: 'j', x: 0, z: 0, arms, plan: planJunction({ arms }) }; };

test('people are dressed for the outfit they are given, from one wide range of skin and hair', () => {
  const random = seeded(7), looks = {};
  for (const outfit of OUTFITS) looks[outfit] = Array.from({ length: 300 }, () => dress(outfit, random));
  for (const [outfit, list] of Object.entries(looks)) for (const look of list) {
    assert.equal(look.outfit, outfit);
    // Children are among them now: the shortest of the cast is a nine-year-old.
    assert.ok(look.height >= 1.1 && look.height <= 1.95 && look.build >= .9 && look.build <= 1.15 && look.pace > .9 && look.pace < 2.7);
    for (const key of ['top', 'bottom', 'skin', 'hair']) assert.ok(Number.isInteger(look[key]) && look[key] >= 0 && look[key] <= 0xffffff, key);
  }
  const luminance = hex => { const c = new THREE.Color(hex); return .2126 * c.r + .7152 * c.g + .0722 * c.b; };
  const mean = (list, f) => list.reduce((sum, item) => sum + f(item), 0) / list.length;
  // Suits are dark and long-sleeved; office shirts are pale; evening clothes are dark; visitors are bright and carry backpacks.
  assert.ok(mean(looks.suit, l => luminance(l.top)) < .05 && looks.suit.every(l => !(l.kit & KIT.shortSleeves) && !(l.kit & KIT.shorts)));
  assert.ok(mean(looks.office, l => luminance(l.top)) > .5);
  assert.ok(mean(looks.evening, l => luminance(l.top)) < .03);
  assert.ok(mean(looks.visitor, l => l.kit & KIT.backpack ? 1 : 0) > .4 && mean(looks.casual, l => l.kit & KIT.backpack ? 1 : 0) < .3);
  assert.ok(looks.summer.every(l => l.kit & KIT.shorts) && mean(looks.athletic, l => l.pace) > mean(looks.casual, l => l.pace) + .5, 'runners run');
  // The same range of skin and hair whatever the outfit, and so whatever the neighbourhood.
  for (const list of Object.values(looks)) {
    assert.ok(new Set(list.map(l => l.skin)).size >= 9 && new Set(list.map(l => l.hair)).size >= 9);
    const tones = list.map(l => luminance(l.skin)).sort((a, b) => a - b);
    assert.ok(tones[30] < .08 && tones[270] > .35, 'from deep brown to pale, in every group');
  }
  // Outfits are drawn in the proportions asked for.
  const drawn = {}; for (let i = 0; i < 4000; i++) { const o = chooseOutfit({ suit: .2, office: .3, casual: .5 }, random); drawn[o] = (drawn[o] || 0) + 1; }
  assert.ok(Math.abs(drawn.suit / 4000 - .2) < .03 && Math.abs(drawn.office / 4000 - .3) < .03 && Math.abs(drawn.casual / 4000 - .5) < .03);
  assert.equal(chooseOutfit({}, random), 'casual');
});

test('the figure is one closed, tagged mesh a person\'s height', () => {
  const geometry = personGeometry(), position = geometry.getAttribute('position'), body = geometry.getAttribute('aBody'), count = position.count;
  assert.equal(count % 3, 0); assert.ok(count / 3 > 250 && count / 3 < 900, `${count / 3} triangles`);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  assert.ok(box.min.y >= 0 && box.min.y < .02 && box.max.y > 1.7 && box.max.y < 1.78, `stands ${box.max.y.toFixed(2)} m tall`);
  assert.ok(box.max.x - box.min.x < .62 && box.max.z - box.min.z < .5);
  const parts = new Set(), limbs = new Set(), kits = new Set();
  for (let i = 0; i < count; i++) {
    parts.add(body.getX(i)); limbs.add(body.getY(i)); kits.add(body.getZ(i));
    // Legs hang below the hip and arms below the shoulder, so swinging them never tears the body.
    if (body.getY(i) === 1 || body.getY(i) === 2) assert.ok(position.getY(i) <= .935);
    if (body.getY(i) >= 3) assert.ok(position.getY(i) <= 1.425 && Math.abs(position.getX(i)) > .15);
    // Left limbs are on the left.
    if (body.getY(i) === 1 || body.getY(i) === 3) assert.ok(position.getX(i) < 0);
  }
  assert.deepEqual([...parts].sort(), [0, 1, 2, 3, 4, 5, 6]); assert.deepEqual([...limbs].sort(), [0, 1, 2, 3, 4]); assert.deepEqual([...kits].sort(), [0, 1, 2, 3, 4, 8]);
  // Every triangle faces the way its normals say, so the figure is solid from outside.
  const normal = geometry.getAttribute('normal'), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  let inward = 0;
  for (let i = 0; i < count; i += 3) {
    a.fromBufferAttribute(position, i); b.fromBufferAttribute(position, i + 1); c.fromBufferAttribute(position, i + 2);
    const face = b.clone().sub(a).cross(c.clone().sub(a));
    n.fromBufferAttribute(normal, i).add(new THREE.Vector3().fromBufferAttribute(normal, i + 1)).add(new THREE.Vector3().fromBufferAttribute(normal, i + 2));
    if (face.lengthSq() > 1e-14 && face.dot(n) < 0) inward++;
  }
  assert.equal(inward, 0);
  // The shader paints by part and swings limbs; it leaves the stock material otherwise alone.
  const shader = { vertexShader: 'void main() {\n#include <begin_vertex>\n}', fragmentShader: 'void main() {\n#include <color_fragment>\n}' };
  createPersonMaterial().onBeforeCompile(shader);
  assert.match(shader.vertexShader, /attribute vec4 aGait;/); assert.match(shader.vertexShader, /uNycTime \* aGait\.z/);
  assert.match(shader.fragmentShader, /diffuseColor\.rgb \*= vPerson;/);
  for (const word of ['flat', 'cast', 'patch', 'sample', 'filter', 'input', 'output', 'common', 'active', 'half']) assert.ok(!new RegExp(`\\b(?:float|vec[234]|int|bool)\\s+${word}\\b`).test(shader.vertexShader), `"${word}" is reserved in GLSL`);
});

test('sidewalks join at corners and across the roadway, and nowhere else', () => {
  const walks = corner(), network = createWalkNetwork(walks, { isRoad }), by = id => walks.find(w => w.id === id);
  assert.deepEqual(along(by('ne-ave'), 47.5), { x: 9, z: -52.5, nx: -1, nz: 0, tx: 0, tz: 1 });
  // Walking south down the avenue's east sidewalk to the corner: turn east along the street,
  // cross the street to the sidewalk beyond, or cross the avenue.
  const links = network.linksFrom(by('ne-ave'), 1), kinds = Object.fromEntries(links.map(link => [link.run.id, link.kind]));
  assert.deepEqual(kinds, { 'ne-st': 'turn', 'se-ave': 'cross', 'se-st': 'cross', 'nw-ave': 'cross' });
  const over = links.find(link => link.run.id === 'se-ave');
  assert.deepEqual([over.from, over.to, over.distance, over.end], [[9, -5], [9, 5], 10, 1], 'ten metres, kerb to kerb, arriving at that run\'s corner end');
  assert.equal(links.find(link => link.run.id === 'nw-ave').distance, 18);
  // At the far end of the block the only way on is over the avenue to the sidewalk opposite.
  assert.deepEqual(network.linksFrom(by('ne-ave'), 0).map(link => [link.run.id, link.kind, link.distance]), [['nw-ave', 'cross', 18]]);
  // A stretch with nothing near either end offers nothing, and its walkers turn back.
  const lonely = [run('alone', [500, 500], [560, 500], [0, 1])];
  assert.deepEqual(createWalkNetwork(lonely, { isRoad }).linksFrom(lonely[0], 1), []);
  // With buildings where the roadway should be, nobody crosses.
  assert.deepEqual(createWalkNetwork(walks, { isRoad: () => false }).linksFrom(by('ne-ave'), 1).map(link => link.kind), ['turn']);
  assert.equal(network.linksFrom(by('ne-ave'), 1), links, 'links are worked out once');
});

test('a walker chooses another corner route when their usual turn is crowded', () => {
  const look={...dress('casual',seeded(4)),height:1.72,build:1,pace:1.45};
  for(const busy of [false,true]){
    const walks=corner();
    const links=createWalkNetwork(walks,{isRoad}).linksFrom(walks[0],1);
    const turn=links.findIndex(link=>link.run===walks[1]);
    const draw=(turn+.5)/(links.length+.42);
    const crowd=createCrowd({life:life(0),isRoad,random:()=>draw});
    const frame={walks,focus:{x:9,z:0},time:0,junctions:[],cars:[]};
    crowd.update(0,frame);
    if(busy){
      for(let i=0;i<6;i++)crowd.people.push({run:walks[1],s:1+i*.65,way:1,lane:2,x:10+i*.65,z:-7,y:0,look,
        state:'rest',wait:20,age:5,shove:[0,0],heading:Math.PI/2});
    }
    const walker={run:walks[0],s:walks[0].length,way:1,lane:1,x:10,z:-5,y:0,look,
      state:'walk',age:5,shove:[0,0],heading:0};
    crowd.people.push(walker);
    crowd.update(.05,frame);
    if(busy){
      assert.equal(walker.state,'wait');
      assert.notEqual(walker.hop.run,walks[1]);
    }else assert.equal(walker.run,walks[1]);
    crowd.dispose();
  }
});

test('a street fills to the density the city model asks for, and empties when it asks for less', () => {
  const crowd = createCrowd({ life: life(.2), capacity: 400, range: 150, random: seeded(3) }), walks = corner();
  const context = { walks, focus: { x: 0, z: 0 }, hours: 13, time: 0, junctions: [], cars: [] };
  crowd.update(.016, context);
  // Six stretches of 95 m at one person every five metres.
  const expected = walks.reduce((sum, w) => sum + w.length, 0) * .2;
  assert.ok(Math.abs(crowd.count - expected) < expected * .08, `${crowd.count} people for ${expected.toFixed(0)} expected`);
  assert.equal(crowd.mesh.count, crowd.count);
  for (const person of crowd.people) {
    // On the sidewalk: inside the kerb line, never in the roadway.
    assert.ok(!isRoad(person.x, person.z), `someone stands in the road at ${person.x.toFixed(1)}, ${person.z.toFixed(1)}`);
    assert.ok(person.lane >= .5 && person.lane <= person.run.depth);
  }
  // Half of them go each way.
  const north = crowd.people.filter(p => p.way > 0).length / crowd.count;
  assert.ok(north > .35 && north < .65);
  // The hour changes: a tenth of the people.
  const quiet = createCrowd({ life: { crowding: (x, z, hours) => hours > 20 ? .02 : .2, wardrobe: () => ({ casual: 1 }) }, capacity: 400, range: 150, random: seeded(3) });
  quiet.update(.016, context);
  const before = quiet.count;
  for (let i = 0; i < 60 * 40; i++) quiet.update(1 / 60, { ...context, hours: 22, time: i / 60 });
  assert.ok(quiet.count < before * .35, `${before} thinned to ${quiet.count}`);
  // More asked for than can be drawn: the cap holds and every stretch keeps its share.
  const packed = createCrowd({ life: life(3), capacity: 120, range: 150, random: seeded(5) });
  packed.update(.016, context);
  assert.ok(packed.count <= 120 && packed.count > 100);
  assert.equal(new Set(packed.people.map(p => p.run.id)).size, walks.length);
});

test('a meetup reserves the actual passerby after their conversation and releases them at the venue',()=>{
  const walks=corner(), crowd=createCrowd({life:life(.2),capacity:40,range:150,random:seeded(37)});
  try {
    crowd.update(.016,{walks,focus:{x:0,z:0},hours:13,time:0,junctions:[],cars:[]});
    const walker=crowd.people[0], key='walker/'+walker.look.voiceKey;
    const [x,z]=walks[0].points[0], place={x,z};
    walker.talkingTo={x:walker.x,z:walker.z};
    assert.equal(crowd.reserveMeetingGuest(key,place),false);
    assert.ok(crowd.people.includes(walker));
    delete walker.talkingTo;
    assert.equal(crowd.reserveMeetingGuest(key,place),true);
    assert.ok(!crowd.people.includes(walker));
    const walk={x,z:z+11};
    crowd.reserveMeetingGuest(key,walk);
    assert.ok(!crowd.people.includes(walker),'starting a walk keeps the same person reserved');
    crowd.reserveMeetingGuest(null);crowd.reserveMeetingGuest(null);
    assert.deepEqual([walker.x,walker.z],[walk.x,walk.z]);
    assert.equal(crowd.people.filter(person=>person===walker).length,1);
  }finally{crowd.dispose();}
});

test('a companion keeps a shoulder, falls in behind through a narrow gap, and stays put during separation',()=>{
  const player={x:0,y:0,z:0,angle:0,speed:1.5},look={pace:1.45,build:1,height:1.7};
  const actor={look},walk=readWalk({x:.98,y:0,z:-.18,mode:'together'});
  const allowed=(x,z)=>!(z>=8 && z<=15 && Math.abs(x)>.30);
  const world={present:true,floor:()=>0,road:()=>false,nearby:()=>[player],clear:allowed};
  let shoulder=false,inFile=false;
  for(let i=0;i<390;i++){
    player.z+=.075;
    const from={x:walk.x,z:walk.z};
    stepCompanion(walk,actor,player,.05,world);
    assert.ok(allowed(actor.x,actor.z));assert.ok(Math.hypot(actor.x-from.x,actor.z-from.z)<=.146);
    if(player.z>3 && player.z<7 && actor.x>.75 && Math.abs(player.z-actor.z)<.8)shoulder=true;
    if(actor.z>10 && actor.z<14 && player.z>actor.z+.55)inFile=true;
  }
  assert.ok(shoulder);assert.ok(inFile);assert.ok(actor.z>26 && actor.x>.75);
  assert.ok(walk.together>18);
  const stopped=[walk.x,walk.z];player.x=100;
  for(let i=0;i<15;i++)stepCompanion(walk,actor,player,.1,world);
  assert.deepEqual([walk.x,walk.z],stopped);
  player.x=walk.x;player.z=walk.z+2;world.present=false;
  stepCompanion(walk,actor,player,.1,world);assert.deepEqual([walk.x,walk.z],stopped);
  world.present=true;
  for(let i=0;i<20;i++)stepCompanion(walk,actor,player,.05,world);
  assert.notDeepEqual([walk.x,walk.z],stopped);
});

test('a friend leads along the surveyed block, waits for the player, and stops at the corner',()=>{
  const walks=corner(), crowd=createCrowd({life:life(0),range:140,isRoad});
  const player={x:11,y:0,z:-29,speed:1.5,mode:'walk'},actor={look:{height:1.7,pace:1.4}};
  const context={walks,focus:player,junctions:[],cars:[],hours:12,time:0,player,present:true};
  try{
    crowd.update(0,context);
    const walk=readWalk({mode:'guide',x:10,y:0,z:-29,route:crowd.cornerWalk({x:10,y:0,z:-29})});
    assert.ok(walk.route.length>2);assert.equal(crowd.cornerWalk({x:-500,y:0,z:-500}).length,0);
    const target=walk.route.at(-1);
    for(let i=0;i<150;i++)crowd.walkWithPlayer(walk,actor,player,.05,context);
    const wait=walk.z;assert.ok(wait>-29 && wait<-23);
    for(let i=0;i<30;i++)crowd.walkWithPlayer(walk,actor,player,.05,context);
    assert.equal(wait,walk.z);assert.equal(walk.together,0);
    let greeting;
    for(let i=0;i<520 && walk.mode==='guide';i++){
      player.z=walk.z-1;
      greeting=crowd.walkWithPlayer(walk,actor,player,.05,context);
      assert.ok(!isRoad(walk.x,walk.z));
    }
    assert.equal(walk.mode,'wait');assert.match(greeting,/Here we are/);assert.ok(Math.hypot(walk.x-target.x,walk.z-target.z)<.45);
  }finally{crowd.dispose();}
});

test('a friend met away from their original block walks away with the same identity and can meet again',()=>{
  const crowd=createCrowd({life:life(0),range:120}),walks=corner(), spot={x:10,y:0,z:-20};
  try{
    crowd.update(0,{walks,focus:spot,junctions:[],cars:[]});
    const socialContact={id:'maya',name:'Maya'},look=dress('casual',seeded(4));
    crowd.reserveMeetingGuest('maya',spot);
    crowd.reserveMeetingGuest(null,null,{...spot,socialContact,look,voiceKey:'maya',heading:0});
    const returning=crowd.people.find(p=>p.socialContact===socialContact);assert.ok(returning);
    assert.equal(returning.state,'walk');assert.equal(returning.look,look);
    crowd.reserveMeetingGuest('maya',spot);assert.ok(!crowd.people.includes(returning));
    crowd.reserveMeetingGuest(null);assert.equal(crowd.people.filter(p=>p.socialContact===socialContact).length,1);
  }finally{crowd.dispose();}
});

test('a companion keeps pace through long render frames without skipping collision checks',()=>{
  const follow=dt=>{
    const player={x:0,y:0,z:0,angle:0,speed:1.85},actor={look:{pace:1.4}};
    const walk=readWalk({x:1,z:0,y:0,mode:'together'});
    const world={present:true,floor:()=>0,road:()=>false,clear:()=>true,nearby:()=>[player]};
    for(let i=0;i<10/dt;i++){player.z+=player.speed*dt;stepCompanion(walk,actor,player,dt,world);}
    return walk;
  };
  const smooth=follow(.05),slow=follow(.25);
  assert.ok(slow.z>17 && slow.together>16);
  assert.ok(Math.abs(smooth.z-slow.z)<.5);
});

test('a companion waits for the walk signal and clear traffic, completes an admitted crossing across reload',()=>{
  const walks=corner(), j=junction(), crowd=createCrowd({life:life(0),range:140,isRoad});
  const player={x:10.1,y:0,z:-5.8,angle:0,speed:1.5,mode:'walk'};
  let actor={look:{height:1.7,pace:1.45}}, walk=readWalk({x:11,y:0,z:-6,mode:'together'});
  const context={walks,focus:player,junctions:[j],cars:[],player,hours:12,time:0,present:true};
  const group=j.plan.groups[2], timeFor=aspect=>Array.from({length:240},(_,i)=>i).find(t=>crossingAspect(j.plan,group,t).aspect===aspect);
  try{
    crowd.update(0,context);context.time=timeFor('dont');
    for(let i=0;i<200;i++){
      player.z=Math.min(7.5,player.z+.08);crowd.walkWithPlayer(walk,actor,player,.05,context);
      assert.ok(walk.z<=-5,'waits on the original sidewalk');
    }
    context.time=timeFor('walk');assert.ok(Number.isFinite(context.time));
    context.cars=[{x:10.3,z:0,y:0,angle:Math.PI/2,speed:0,parked:true}];
    for(let i=0;i<50;i++)crowd.walkWithPlayer(walk,actor,player,.05,context);
    assert.ok(walk.z<=-5);
    context.cars=[];
    for(let i=0;i<120 && walk.z<-1;i++)crowd.walkWithPlayer(walk,actor,player,.05,context);
    assert.ok(walk.crossing && walk.z>=-1,'entered the crossing');
    walk=readWalk(JSON.parse(JSON.stringify(walk)));actor={look:actor.look};context.time=timeFor('dont');
    for(let i=0;i<160;i++)crowd.walkWithPlayer(walk,actor,player,.05,context);
    assert.ok(walk.z>5,'clears the roadway when the light changes');assert.equal(walk.crossing,null);
  }finally{crowd.dispose();}
});

test('somebody startled out of a crossing walks on from where they stand', () => {
  const walks = corner(), j = junction();
  const crowd = createCrowd({ life: life(.12), capacity: 300, range: 150, random: seeded(11) });
  const context = time => ({ walks, focus: { x: 0, z: 0 }, hours: 13, time, junctions: [j], cars: [] });
  try {
    crowd.update(.016, context(0));
    const let_go = new Set();
    for (let i = 0; i < 60 * 90 && let_go.size < 6; i++) {
      crowd.update(1 / 60, context(i / 60));
      // A fright drops the crossing somebody was waiting for or part-way over, and leaves them as they were.
      for (const person of crowd.people) if (!let_go.has(person) && (person.state === 'cross' && person.progress > .3 || person.state === 'wait')) {
        person.hop = null; let_go.add(person);
      }
    }
    assert.ok([...let_go].some(person => person.landing !== undefined), 'someone was in the road');
    assert.equal(let_go.size, 6);
    for (let i = 0; i < 120; i++) crowd.update(1 / 60, context(90 + i / 60));
    for (const person of let_go) assert.ok(person.gone || person.hop || person.state === 'walk', person.state);
  } finally { crowd.dispose(); }
});

test('walkers keep to the sidewalk, turn corners, and wait for the walk signal before crossing', () => {
  const walks = corner(), j = junction();
  // Timid walkers only: nobody crosses against the hand.
  const crowd = createCrowd({ life: life(.12), capacity: 300, range: 150, random: seeded(11) });
  const context = time => ({ walks, focus: { x: 0, z: 0 }, hours: 13, time, junctions: [j], cars: [] });
  crowd.update(.016, context(0));
  for (const person of crowd.people) person.bold = false;
  let crossed = 0, turned = 0, waited = 0;
  const runOf = new Map(crowd.people.map(p => [p, p.run]));
  for (let i = 0; i < 60 * 240; i++) {
    const time = i / 60;
    crowd.update(1 / 60, context(time));
    for (const person of crowd.people) {
      if (person.bold) person.bold = false;
      if (person.state === 'cross') {
        // The far ends of these blocks have no signal; there people cross in a gap, as anywhere mid-block.
        const atJunction = Math.hypot((person.hop.from[0] + person.hop.to[0]) / 2, (person.hop.from[1] + person.hop.to[1]) / 2) < 30;
        if (!atJunction) continue;
        // Whoever is in the roadway started on a walk signal: by now it shows walk or the flashing hand.
        const heading = Math.atan2(person.hop.to[0] - person.hop.from[0], person.hop.to[1] - person.hop.from[1]);
        const group = Math.abs(Math.sin(heading)) > .5 ? 0 : 1; // walking east-west crosses the avenue
        const aspect = crossingAspect(j.plan, group, time).aspect;
        if (person.progress < .1) assert.notEqual(aspect, 'dont', `stepped off against the hand at ${time.toFixed(1)}`);
        assert.ok(isRoad(person.x, person.z) || person.progress < .08 || person.progress > .92);
      } else assert.ok(!isRoad(person.x, person.z), `${person.state} in the road at ${person.x.toFixed(1)}, ${person.z.toFixed(1)}`);
      if (person.state === 'wait') waited++;
      // Someone now on a different stretch without having crossed has turned a corner.
      if (runOf.has(person) && runOf.get(person) !== person.run && person.state === 'walk' && !person.justCrossed) turned++;
      person.justCrossed = person.state === 'cross';
      runOf.set(person, person.run);
    }
    crossed += crowd.crossing.length ? 1 : 0;
  }
  assert.ok(crossed > 200, 'people did cross'); assert.ok(waited > 500, 'and stood at the kerb for the signal');
  assert.ok(crowd.crossing.every(person => person.state === 'cross'));
  assert.ok(turned > 5, `${turned} corners turned`);
});

test('with no signal, or a bold New Yorker, the gap in traffic decides', () => {
  const walks = corner();
  const start = () => { const crowd = createCrowd({ life: life(0), capacity: 10, range: 150, random: seeded(2) }); crowd.update(.016, { walks, focus: { x: 0, z: 0 }, hours: 13, time: 0, junctions: [], cars: [] }); return crowd; };
  const waiting = crowd => {
    // Put one person at the corner, wanting to cross the street.
    const network = createWalkNetwork(walks, { isRoad }), hop = network.linksFrom(walks[0], 1).find(link => link.run.id === 'se-ave');
    crowd.people.length = 0;
    crowd.people.push({ run: walks[0], s: walks[0].length, way: 1, lane: 1, look: dress('casual', seeded(1)), state: 'wait', hop, wait: 0, bold: true, phase: 0, y: 0, sample: 0, age: 5, shove: [0, 0], x: 9, z: -5, heading: 0 });
    return crowd.people[0];
  };
  const car = (speed, z = 0, x = 30) => ({ x, z, speed, angle:-Math.PI/2, _kerb: false });
  const hop = createWalkNetwork(walks, { isRoad }).linksFrom(walks[0], 1).find(link => link.run.id === 'se-ave'), middle = [(hop.from[0] + hop.to[0]) / 2, (hop.from[1] + hop.to[1]) / 2];
  const from = item => Math.hypot(item.x - middle[0], item.z - middle[1]);
  assert.ok(from(car(0)) > 14 && from(car(0)) < 24 && from(car(0, middle[1], middle[0] + 8)) < 14);
  const approach=car(6);
  const cases = [[[approach], false, 'an approaching car reaching the crossing with the pedestrian'],
    [[{...approach,angle:Math.PI/2}],true,'a car driving away'],
    [[car(0)], true, 'a car standing down the block'], [[{...approach,_kerb:true}], true, 'a car at the kerb'],
    [[car(9,400)], true, 'a car far away'], [[{...approach,y:6}], true, 'traffic on the bridge above the crossing'], [[], true, 'an empty street'],
    [[car(0,0,middle[0]+8)], true, 'a car stopped near the crossing with space to walk'],
    [[car(0,0,middle[0]+1)], false, 'a stationary car across the walking path'],
    [[{...car(0,0,middle[0]+1),parked:true}], false, 'a parked car across the walking path']];
  for (const [cars, goes, what] of cases) {
    const crowd = start(), person = waiting(crowd);
    for (let i = 0; i < 90; i++) crowd.update(1 / 60, { walks, focus: { x: 0, z: 0 }, hours: 13, time: i / 60, junctions: [], cars });
    assert.equal(person.state !== 'wait', goes, what);
  }
  // At a signal showing the hand, the bold cross in a gap and the timid do not.
  const j = junction(), red = j.plan.offset + j.plan.lead[0] + j.plan.green[0] + 6;
  assert.equal(crossingAspect(j.plan, 1, red).aspect, 'dont');
  for (const bold of [true, false]) {
    const crowd = start(), person = waiting(crowd); person.bold = bold;
    for (let i = 0; i < 60; i++) crowd.update(1 / 60, { walks, focus: { x: 0, z: 0 }, hours: 13, time: red + i / 60, junctions: [j], cars: [] });
    assert.equal(person.state !== 'wait', bold);
  }
  const crowd=start(), lead=waiting(crowd), queuePoint={x:10,z:-5.35};
  Object.assign(lead,{...queuePoint,queuePoint,bold:false,look:{...lead.look,build:1,height:1.72,pace:1.5}});
  for(let i=1;i<=2;i++)crowd.people.push({...lead,z:lead.z-i*.85,s:lead.s-i*.85,shove:[0,0]});
  const crossed=new Set();
  for(let i=0;i<480;i++){
    const held=i<60;
    crowd.update(.05,{walks,focus:{x:0,z:0},hours:13,time:red,junctions:held?[j]:[],cars:[]});
    for(const [index,p] of crowd.people.entries()){
      if(held)assert.equal(p.state,'wait');
      if(p.run===hop.run)crossed.add(p);
      for(const q of crowd.people.slice(index+1))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=.64,'space at a shared crossing');
    }
  }
  assert.equal(crossed.size,3,'the entire queue makes it across when the street clears');
  crowd.dispose();
});

test('opposing curb queues cross past a stopped car or walk on if the crossing is blocked', () => {
  const walks=corner(), network=createWalkNetwork(walks,{isRoad});
  for(const blocked of [false,true]){
    const crowd=createCrowd({life:life(0),random:seeded(8)});
    const frame={walks,focus:{x:9,z:0},time:0,junctions:[],cars:[{x:blocked?10:17,z:0,y:0,speed:0,angle:Math.PI/2}]};
    crowd.update(0,frame);
    const walkers=[];
    for(const [from,to,side] of [[walks[0],walks[2],-1],[walks[2],walks[0],1]]){
      const hop=network.linksFrom(from,1).find(link=>link.run===to);
      const queuePoint={x:10,z:side*5.35};
      for(let i=0;i<5;i++){
        const person={run:from,s:from.length-.35-.85*i,way:1,lane:1,look:{...dress('casual',seeded(i)),height:1.72,build:1,pace:1.5},
          state:'wait',hop,wait:0,queuePoint,bold:true,phase:0,y:0,age:5,shove:[0,0],x:10,z:side*(5.35+.85*i),heading:0};
        walkers.push({person,from,to,side,start:person.z});crowd.people.push(person);
      }
    }
    const crossed=new Set(), diverted=new Set();
    for(let i=0;i<520;i++){
      frame.time+=.05;crowd.update(.05,frame);
      for(const {person,from,to,side,start} of walkers){
        if(person.run===to)crossed.add(person);
        if(person.state==='walk' && (person.run!==from || side*(person.z-start)>1.2))diverted.add(person);
      }
    }
    if(blocked){
      assert.equal(crossed.size,0,'nobody crosses through the car');
      assert.equal(diverted.size,walkers.length,JSON.stringify(walkers.filter(({person})=>!diverted.has(person))
        .map(({person,start})=>({run:person.run.id,way:person.way,state:person.state,x:person.x,z:person.z,start}))));
    }else assert.equal(crossed.size,walkers.length,JSON.stringify(walkers.filter(({person})=>!crossed.has(person))
      .map(({person})=>({run:person.run.id,state:person.state,x:person.x,z:person.z,way:person.way,landing:person.landing,curb:person.curbSpot}))));
    crowd.dispose();
  }
});

test('a crossing queue finds space beside someone standing on its curb marker', () => {
  const walks=corner(), crowd=createCrowd({life:life(0),random:seeded(8)});
  const hop=createWalkNetwork(walks,{isRoad}).linksFrom(walks[0],1).find(link=>link.run===walks[2]);
  const frame={walks,focus:{x:9,z:0},time:0,junctions:[],cars:[]};
  const queuePoint={x:10,z:-5.35};
  crowd.update(0,frame);
  const look={...dress('casual',seeded(5)),height:1.72,build:1,pace:1.5};
  crowd.setExtras([],[{...queuePoint,y:0,look}]);
  const walkers=Array.from({length:4},(_,i)=>({run:walks[0],s:walks[0].length-1.2-.85*i,way:1,lane:1,look,
    state:'wait',hop,wait:0,queuePoint,bold:true,phase:0,y:0,age:5,shove:[0,0],x:10,z:-6.2-.85*i,heading:0}));
  crowd.people.push(...walkers);
  const crossed=new Set();
  for(let i=0;i<400;i++){
    frame.time+=.05;crowd.update(.05,frame);
    for(const walker of walkers)if(walker.run===hop.run)crossed.add(walker);
  }
  assert.equal(crossed.size,walkers.length);
  crowd.dispose();
});

test('pedestrians meeting head-on in the crosswalk step aside and keep going', () => {
  const walks=corner(), network=createWalkNetwork(walks,{isRoad});
  const crowd=createCrowd({life:life(0),random:seeded(8)});
  const frame={walks,focus:{x:9,z:0},time:0,junctions:[],cars:[]};
  crowd.update(0,frame);
  const look={...dress('casual',seeded(5)),height:1.72,build:1,pace:1.5};
  const pair=[[walks[0],walks[2],-.333],[walks[2],walks[0],.333]].map(([from,to,z])=>({
    run:from,s:from.length,way:1,lane:1,look,state:'cross',
    hop:network.linksFrom(from,1).find(link=>link.run===to),progress:.5,x:10,y:0,z,age:5,shove:[0,0],heading:z<0?0:Math.PI,
  }));
  crowd.people.push(...pair);
  const crossed=new Set();
  for(let i=0;i<160;i++){
    frame.time+=.05;crowd.update(.05,frame);
    assert.ok(Math.hypot(pair[0].x-pair[1].x,pair[0].z-pair[1].z)>=.64);
    for(const [i,p] of pair.entries())if(p.run===walks[i===0?2:0])crossed.add(p);
  }
  assert.equal(crossed.size,2);
  crowd.dispose();
});

test('cars only strike, startle or nudge pedestrians on the same road level', () => {
  for (const [floor, road] of [[0, 6], [6, 0], [6, 6]]) {
    for (const [speed, offset, response] of [[12, 0, 'hit'], [8, 6, 'flinch'], [4, 0, 'step back']]) {
      const walks = corner(), crowd = createCrowd({ life: life(.1), range: 150, heightAt: () => floor, random: seeded(9) });
      const frame = { walks, junctions: [], cars: [], hours: 13, time: 1, focus: { x: 0, z: 0 } };
      crowd.update(0, frame);
      const person = crowd.people.find(p => p.s > 10 && p.s < p.run.length - 10);
      crowd.people.splice(0, crowd.people.length, person);
      // Exercise a newly placed person's first frame before their height sample.
      person.y = null;
      const car = { x: person.x - (response === 'step back' ? 2 : 0), y: road, z: person.z - offset,
        angle: 0, speed, velocityZ: speed, mode: 'drive', controlled: true };
      crowd.update(1/60, { ...frame, cars: [car], player: car });
      const together = floor === road;
      assert.equal(crowd.struck.length, Number(together && response === 'hit'), response);
      assert.equal(crowd.scares, Number(together && response !== 'hit'), response);
      assert.equal(person.state === 'down', together && response === 'hit', response);
      // Out of its way, each in their own manner (street-threat.test.js has what decides which).
      if (response === 'step back' && together) assert.ok(person.trafficDodge);
      if (!together) {
        assert.equal(crowd.alarm(person.x, person.z, 14, .9, { y: road }), 0, 'a collision on another deck does not scatter the crowd');
        assert.equal(Math.hypot(...person.shove), 0);
      }
      crowd.dispose();
    }
  }
});

test('people leave with the streets they were on, and step back from a passing car', () => {
  const walks = corner(), crowd = createCrowd({ scene: new THREE.Scene(), life: life(.1), capacity: 200, range: 150, random: seeded(9) });
  crowd.update(.016, { walks, focus: { x: 0, z: 0 }, hours: 13, time: 0, junctions: [], cars: [] });
  assert.ok(crowd.count > 30);
  // A car creeping along the kerb startles people close to its path.
  const victim = crowd.people.find(p => p.run.id === 'ne-ave' && p.state === 'walk');
  crowd.update(.016, { walks, focus: { x: 0, z: 0 }, hours: 13, time: 0, junctions: [], cars: [], player: { mode: 'drive', x: victim.x - 1.5, z: victim.z, velocityX: 0, velocityZ: 4 } });
  assert.ok(victim.trafficDodge,'getting out of its way');
  assert.ok(crowd.people.filter(p=>p.trafficDodge).length<6);
  // Half the streets unload.
  const fewer = walks.slice(0, 3);
  crowd.update(.016, { walks: fewer, focus: { x: 0, z: 0 }, hours: 13, time: 0, junctions: [], cars: [] });
  assert.ok(crowd.people.every(p => fewer.includes(p.run)));
  // A journey across the city starts a fresh crowd.
  crowd.update(.016, { walks: fewer, focus: { x: 5000, z: 0 }, hours: 13, time: 0, junctions: [], cars: [] });
  assert.equal(crowd.count, 0);
  crowd.dispose();
});

test('the player and shop staff are drawn after the crowd, with their own stride', () => {
  const crowd = createCrowd({ life: life(.2), capacity: 400, range: 150, random: seeded(3) });
  const context = { walks: corner(), focus: { x: 0, z: 0 }, hours: 13, time: 0, junctions: [], cars: [] };
  const look = { top: 0xff0000, bottom: 0x0000ff, skin: 0x00ff00, hair: 0x000000, kit: 64, height: 1.72 };
  crowd.setExtras([{ x: 7, y: 2, z: -3, heading: Math.PI / 2, phase: 1.5, stride: .5, look }, { x: 9, y: 2, z: -3, look }]);
  crowd.update(.016, context);
  const n = crowd.count, mesh = crowd.mesh, matrix = new THREE.Matrix4(), at = new THREE.Vector3();
  assert.equal(mesh.count, n + 2);
  mesh.getMatrixAt(n, matrix); at.setFromMatrixPosition(matrix);
  assert.deepEqual([at.x, at.y, at.z], [7, 2, -3]);
  const gait = mesh.geometry.getAttribute('aGait'), top = mesh.geometry.getAttribute('aTop');
  assert.deepEqual([gait.getX(n), gait.getY(n), gait.getZ(n), gait.getW(n)], [1.5, .5, 0, 64], 'the shader clock does not move them');
  assert.deepEqual([top.getX(n), top.getY(n), top.getZ(n)], [1, 0, 0]);
  assert.deepEqual([gait.getX(n + 1), gait.getY(n + 1)], [0, 0], 'standing');
  crowd.setExtras([{x:7,y:2,z:-3,look},{x:7,y:-8,z:-3,look,subway:true}]);
  crowd.update(.016,{...context,enclosedSubway:true});
  assert.ok(crowd.count>0,'street pedestrians continue to simulate above the train');
  assert.equal(mesh.count,1);
  mesh.getMatrixAt(0,matrix);assert.equal(at.setFromMatrixPosition(matrix).y,-8);
  assert.deepEqual(mesh.instanceMatrix.updateRanges,[{start:0,count:16}]);
  assert.deepEqual(gait.updateRanges,[{start:0,count:4}]);
  crowd.setExtras(null); crowd.update(.016, context);
  assert.equal(mesh.count, crowd.count);
  crowd.dispose();
});

test('car occupants use detailed seated figures without drawing the crowd fallback', () => {
  const crowd = createCrowd({ life: life(0), capacity: 8 });
  const look = dress('office',seeded(4)), driver = {x:2,y:0,z:3,look,sitting:true,clip:'drive',requiresFigure:true};
  const context = {walks:[],focus:{x:0,z:0},hours:13,time:0,junctions:[],cars:[]};
  crowd.setExtras([driver]);
  crowd.update(.016,context);
  assert.equal(crowd.mesh.count,0);
  const submitted = [];
  crowd.setFigures({group:{},begin(){},end(){},seconds:()=>1,add(...args){submitted.push(args);return true;},dispose(){}});
  crowd.update(.016,context);
  assert.equal(submitted.length,1);
  assert.equal(submitted[0][8],'drive');
  assert.equal(crowd.mesh.count,0);
  crowd.dispose();
});

test('gameplay hides unloaded cast members without removing them from the simulation', () => {
  const crowd=createCrowd({life:life(.08),castOnly:true});
  const context={walks:corner(),focus:{x:0,z:0},hours:13,time:0};
  const look=dress('office',seeded(4));
  crowd.setExtras([{x:0,y:0,z:0,look},{x:2,y:0,z:0,look,player:true}]);
  crowd.update(.05,context);
  assert.ok(crowd.count>0);
  assert.equal(crowd.mesh.count,1,'only the player can use the temporary mesh');
  const person=crowd.people[0], age=person.age;
  crowd.update(.1,context);
  assert.ok(person.age>age,'hidden pedestrians still simulate');
  crowd.dispose();
});

test('a punch staggers the person in front, and they swing back', () => {
  const crowd = createCrowd({ life: life(0), capacity: 8, range: 40, random: seeded(4) });
  const walks = corner();
  crowd.people.push({ run: walks[0], s: 10, way: 1, lane: 1, look: dress('casual', seeded(3)), state: 'walk', hop: null, wait: 0, bold: true, fights: true, phase: 0, y: 0, sample: 1, age: 5, shove: [0, 0], x: 0.2, z: 1.2, heading: 0 });
  const hit = crowd.strike(0, 0, 0);
  assert.equal(hit, crowd.people[0]);
  assert.equal(hit.state, 'fight');
  assert.equal(hit.hp, 2);
  assert.ok(hit.reaction.vz>2 && hit.reaction.vx>0);
  const player = { x: 0, z: 0, mode: 'walk' };
  crowd.update(0.2, { walks, focus: { x: 0, z: 0 }, hours: 12, time: 0, junctions: [], cars: [], player });
  assert.ok(hit.z>1.45,'the target moves away as the impulse dissipates');
  assert.equal(crowd.threats.length, 1);
  assert.equal(crowd.threats[0].kind, 'fight');
  for (let i = 0; i < 8 && crowd.damage === 0; i++) crowd.update(0.2, { walks, focus: { x: 0, z: 0 }, hours: 12, time: i, junctions: [], cars: [], player });
  assert.ok(crowd.damage >= 12, 'they hit back when they reach you');
  hit.hp = 1;
  crowd.strike(hit.x - 0.4, hit.z, Math.atan2(hit.x, hit.z));
  assert.equal(hit.state, 'down');
  crowd.update(0.05, { walks, focus: { x: 0, z: 0 }, hours: 12, time: 3, junctions: [], cars: [], player });
  assert.equal(crowd.threats[0].kind, 'down');
  crowd.dispose();
});

test('a shop witness gets up after a sprint collision and keeps fleeing through a sidewalk reload', () => {
  const walks = [run('front',[0,0],[120,0],[0,-1])];
  let blocked = false, obstacleX = Infinity;
  const crowd = createCrowd({life:life(0),blocked:(x,z)=>blocked ||
    x>obstacleX && x<obstacleX+2 && Math.abs(z-1.2)<2});
  const frame = {walks,focus:{x:5,z:1},junctions:[],cars:[],time:0};
  const tick = (n,player) => {
    for (let i=0;i<n;i++) {
      frame.time+=1/30;
      crowd.update(1/30,{...frame,player});
    }
  };
  try {
    tick(1);
    const robbery={x:5,z:3,heading:Math.PI/2};
    crowd.fleeOntoStreet({x:5,z:1,y:0,heading:Math.PI,look:dress('casual',seeded(7)),robbery});
    const [person]=crowd.people;
    tick(45);
    assert.ok(person.x>10 && Math.abs(person.z-1)<.3);
    tick(1,{x:person.x-.3,z:person.z,y:0,mode:'walk',velocityX:7});
    assert.equal(crowd.bumps[0].hard,true);
    assert.equal(person.state,'down');
    frame.walks=[];
    tick(110);
    assert.equal(person.state,'flee');
    assert.strictEqual(crowd.people[0],person);
    const where = [person.x,person.z];
    blocked=true; tick(240);
    assert.deepEqual([person.x,person.z],where);
    blocked=false; obstacleX=where[0]+2; frame.walks=[...walks]; tick(240);
    assert.strictEqual(person.robbery,robbery);
    assert.equal(person.state,'flee');
    assert.ok(person.x>where[0]+20);
    frame.focus={x:-140,z:0}; tick(300);
    assert.ok(!crowd.people.includes(person),'witness leaves the simulation beyond the local crowd range');
  } finally { crowd.dispose(); }
});

function sidewalk(depth, population=0, blocked, length=60, isRoad) {
  const path = run('block',[0,0],[0,length],[-1,0],depth);
  const crowd = createCrowd({life:life(population/path.length),random:seeded(8),blocked,isRoad});
  const frame = {walks:[path],focus:{x:1,z:30},hours:12,junctions:[],cars:[],time:0};
  crowd.update(0,frame);
  crowd.people.length=0;
  const walker = (z,way,pace,lane=depth/2) => {
    const look = {...dress('casual',seeded(4)),height:1.72,build:1,pace};
    const p = {run:path,s:z,way,lane,x:lane,z,y:0,look,state:'walk',age:2,sample:1,shove:[0,0],phase:0,heading:way>0?0:Math.PI};
    crowd.people.push(p); return p;
  };
  return {crowd,walker,frame,step(dt){frame.time+=dt;crowd.update(dt,frame);}};
}

test('a walker waits for a traffic gap before detouring around a sidewalk closure', () => {
  const blocked=(x,z,y,r=0)=>x+r>=-.05 && z+r>=23 && z-r<=25;
  const road=(x,z)=>x<0 && x>-7;
  for(const hz of [20,60]){
    const {crowd,walker,step,frame}=sidewalk(3.4,0,blocked,60,road);
    try {
      const person=walker(21,1,1.45,1.1);
      frame.cars=[{x:-1.2,z:13,y:0,angle:0,speed:6}];
      for(let i=0;i<hz*3;i++){
        step(1/hz);
        assert.ok(person.x>=0,'waits on the pavement when the car would reach the detour');
      }
      assert.ok(person.roadDetour);
      frame.cars=[];
      let detoured=false;
      for(let i=0;i<hz*9;i++){
        const {x,z}=person;
        step(1/hz);
        assert.ok(!blocked(person.x,person.z,0,.319) && person.x>=-1.4);
        assert.ok(Math.hypot(person.x-x,person.z-z)<2/hz);
        if(road(person.x,person.z)){
          detoured=true;
          assert.ok(crowd.crossing.includes(person),'traffic yields to the person in the road');
        }
      }
      assert.ok(detoured && person.x>0 && person.z>29 && person.way===1,
        JSON.stringify({hz,detoured,x:person.x,z:person.z,way:person.way,route:person.roadDetour}));
      assert.equal(person.roadDetour,null);
    } finally {crowd.dispose();}
  }
});

test('a walker returns to the sidewalk if a vehicle blocks a detour already in progress', () => {
  const road=(x,z)=>x<0 && x>-7;
  const blocked=(x,z)=>x>=-.05 && z>=23 && z<=25;
  const {crowd,walker,step,frame}=sidewalk(3.4,0,blocked,60,road);
  try {
    const person=walker(21,1,1.45,1.1);
    for(let i=0;i<120 && !road(person.x,person.z);i++)step(1/30);
    assert.ok(road(person.x,person.z));
    frame.cars=[{x:-1.15,z:person.z+4,y:0,angle:0,speed:0}];
    const startZ=person.z;
    for(let i=0;i<90;i++){
      step(1/30);
      assert.ok(person.z<startZ+.8 || !road(person.x,person.z));
      assert.equal(crowd.struck.length,0);
    }
    assert.ok(person.x>0 && !crowd.crossing.includes(person));
  } finally {crowd.dispose();}
});

test('a sidewalk detour goes around a stalled group only when the curb lane is clear', () => {
  const road=(x,z)=>x<0 && x>-7;
  for(const parked of [false,true]){
    const {crowd,walker,step,frame}=sidewalk(2.8,0,undefined,60,road);
    try {
      const person=walker(21,1,1.45,.5);
      for(const lane of [.38,1.35,2.35])walker(23,1,0,lane);
      if(parked)frame.cars=[{x:-1.15,z:23,y:0,angle:0,speed:0,parked:true}];
      let detoured=false;
      for(let i=0;i<20*18;i++){
        step(1/20);
        detoured ||= road(person.x,person.z);
      }
      assert.equal(detoured,!parked);
      if(!parked)assert.ok(person.x>0 && person.z>27);
    } finally {crowd.dispose();}
  }
});

test('a busy street checks across cell corners and resolves simultaneous arrivals in traffic order',()=>{
  for(const reverse of [false,true]){
    const {crowd,walker,step,frame}=sidewalk(3.4);
    try {
      const person=walker(30.3,1,1.4,.54);
      const first={x:-.15,z:29.8,angle:0,speed:2}, second={x:.8,z:30.6,angle:0,speed:2.2};
      frame.cars=Array.from({length:48},(_,i)=>({x:80+i,z:30,angle:0,speed:8}));
      frame.cars.splice(9,0,first);
      frame.cars.push(second);
      if(reverse)frame.cars.reverse();
      step(1/60);
      assert.equal(crowd.struck.length,1);
      assert.equal(crowd.struck[0].person,person);
      assert.equal(crowd.struck[0].car,reverse?second:first);
      // Change both the set and its size while the same pedestrian stays put.
      frame.cars=[frame.cars[0],frame.cars.at(-1)].filter(car=>car.x>30);
      person.struck=0;
      step(1/60);
      assert.equal(crowd.struck.length,0);
    } finally {crowd.dispose();}
  }
});

test('a moving car wakes an unseen walker across cell boundaries and releases them after passing',()=>{
  const {crowd,walker,step,frame}=sidewalk(4,0,undefined,140);
  try {
    const person=walker(90.2,1,1.4);
    crowd.setFigures({group:{},begin(){},end(){},seconds:()=>1,outsideView:()=>true,add:()=>true,dispose(){}});
    frame.cars=Array.from({length:36},(_,i)=>({x:-88-i,z:90,angle:0,speed:8}));
    const nearby={x:-1.7,z:89,angle:0,speed:10};
    frame.cars.push(nearby);
    for(let i=0;i<12;i++){step(1/60);assert.ok(!person.pendingWalk);}
    nearby.x=164;
    let quiet=false;
    for(let i=0;i<12;i++){step(1/60);quiet||=person.pendingWalk>0;}
    assert.ok(quiet);
  } finally {crowd.dispose();}
});

test('near misses from a car or skateboard make a walker flinch and move clear', () => {
  for(const mode of ['drive','skate']){
    for(const scenario of ['approaching','departing','far to the side','other level']){
      const {crowd,walker,step,frame}=sidewalk(4.5);
      try {
        const person=walker(25,1,1.4,2.2);
        const gap=mode==='drive'?1.75:.78, distance=mode==='drive'?6:3;
        const approaching=scenario==='approaching';
        frame.player={mode,vehicleId:'mine',x:person.x-(scenario==='far to the side'?4:gap),
          z:person.z-distance,y:scenario==='other level'?5:0,angle:0,speed:6,
          velocityX:0,velocityZ:scenario==='departing'?-6:6};
        if(mode==='drive')frame.cars=[{...frame.player,mode:undefined,id:'mine',controlled:true}];
        step(1/30);
        assert.equal(crowd.scares,Number(approaching),`${mode}, ${scenario}`);
        assert.equal(crowd.struck.length,0);
        if(approaching){
          assert.equal(person.clip,'flinch');
          for(let i=0;i<9;i++)step(1/30);
          assert.ok(person.x>2.75,'takes a quick step away from the approach');
          for(let i=0;i<75;i++)step(1/30);
          assert.ok(person.z>26.5 && person.state==='walk','resumes the original walk');
        }
      } finally {crowd.dispose();}
    }
  }
});

test('a car stopped across a sidewalk diverts a walker, including vehicles with a driver still inside',()=>{
  for(const [parked,y] of [[true,0],[false,0],[true,7]]){
    const {crowd,walker,frame,step}=sidewalk(4.5);
    try{
      const person=walker(14,1,1.52,1.1);
      const car={id:'stopped',x:.84,z:19,y,speed:0,angle:0,parked,controlled:!parked};
      frame.cars=[car];
      let width=0;
      for(let i=0;i<300;i++){
        step(1/30);
        if(Math.abs(person.z-car.z)<2.31){
          if(y===0)assert.ok(person.x-car.x>1.21,'shoulder clears door');
          width=Math.max(width,person.x);
        }
      }
      assert.equal(width>2,y===0);
      assert.ok(person.z>23,'keeps walking after the parked car');
    }finally{crowd.dispose();}
  }
});

test('a driver crossing the curb makes walkers choose the clear side and return after it passes',()=>{
  for(const hz of [12,30,60])for(const obstacle of ['table','parked','wall']){
    const blocked=(x,z,y,r=0)=>obstacle==='table' && x+r>1.58 && z>22 && z<29;
    const {crowd,walker,frame,step}=sidewalk(obstacle==='wall'?2.06:4.8,0,blocked,60,x=>x<0);
    try {
      const person=walker(25,1,1.42,.91);
      const car={id:'passing',controlled:true,x:.82,z:15.3,y:0,speed:7,velocityX:0,velocityZ:7,angle:0};
      frame.cars=[car];
      if(obstacle==='parked')frame.cars.push({id:'parked',parked:true,x:-1.47,y:0,z:25,angle:0});
      let min=person.x,max=person.x;
      const heading=person.heading;
      for(let i=0;i<hz*5;i++){
        car.z+=7/hz;
        step(1/hz);
        if(i===0){
          assert.ok(person.trafficDodge?.urgent);
          assert.ok(Math.abs(person.heading-heading)<Math.PI-.02);
        }
        if(i<hz*1.5){
          min=Math.min(person.x,min);max=Math.max(person.x,max);
        }
        assert.equal(crowd.struck.length,0,obstacle+' at '+hz+'Hz');
      }
      if(obstacle==='parked')assert.ok(min>=0 && max>2.1);
      else assert.ok(min<-.46 && max<1.4,'the short side is blocked');
      assert.ok(person.x>.15 && person.z>26.5 && person.state==='walk','returns to the sidewalk');
    }finally{crowd.dispose();}
  }
});

test('walkers anticipate a runner, leave room and ease back into their own lane',()=>{
  for(const hz of [12,60])for(const way of [-1,1]){
    const {frame,crowd,walker,step}=sidewalk(2.45);
    const runner=frame.player={mode:'walk',x:1.53,y:0,z:13,velocityX:0,velocityZ:8.6,speed:8.6};
    frame.playerContacts=true;
    const a=walker(25,way,1.53,runner.x);
    let close=100;
    for(let i=0;i<7*hz;i++){
      const x=a.x,z=a.z;
      runner.z+=runner.velocityZ/hz;
      step(1/hz);
      close=Math.min(close,Math.hypot(runner.x-a.x,runner.z-a.z));
      assert.ok(a.x>=.32 && a.x<=2.17);
      assert.ok(Math.hypot(x-a.x,z-a.z)<=a.look.pace/hz+.00001);
    }
    assert.ok(close>.64,`pass at ${hz} Hz in direction ${way}: ${close}`);
    assert.ok(Math.abs(a.x-a.lane)<.06);
    crowd.dispose();
  }
});

test('oncoming walkers pass on a wide sidewalk and yield in a narrow queue', () => {
  for (const hz of [12,60]) {
    const {crowd,walker,step}=sidewalk(3.4);
    const a=walker(25,1,1.5), b=walker(35,-1,1.65);
    for(let i=0;i<hz*8;i++){
      const old=[a.x,a.z,b.x,b.z];step(1/hz);
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=.64,'shoulders stay apart on every step');
      for(const [j,p] of [a,b].entries()){
        assert.ok(p.x>=.3 && p.x<3.15,'stays inside the kerb');
        assert.ok(Math.hypot(p.x-old[2*j],p.z-old[2*j+1])<=p.look.pace/hz+1e-6,'no teleport');
      }
    }
    assert.ok(a.z>b.z+6,'both finish the pass and continue');
    crowd.dispose();
  }
  const {crowd,walker,step}=sidewalk(.95);
  const rear=walker(20,1,2), front=walker(21.5,1,.8);
  for(let i=0;i<150;i++){step(.05);assert.ok(front.z>rear.z && Math.hypot(rear.x-front.x,rear.z-front.z)>=.64);}
  assert.ok(front.z>26 && rear.z>24,'the queue moves at the leader’s pace');
  crowd.dispose();

  const alley=sidewalk(.95);
  const north=alley.walker(20,1,1.4), south=alley.walker(24,-1,1.4);
  for(let i=0;i<160;i++){
    alley.step(.05);
    assert.ok(south.z>north.z && Math.hypot(north.x-south.x,north.z-south.z)>=.64);
  }
  assert.ok(south.z>26 && north.z>25,'one gives way when a head-on pass is impossible');
  alley.crowd.dispose();

  const overlap=sidewalk(3.4);
  const first=overlap.walker(20,1,1.2), second=overlap.walker(20,-1,1.2);
  overlap.step(.05);
  assert.ok(Math.hypot(first.x-second.x,first.z-second.z)>=.64,'walkers placed on the same spot separate');
  overlap.crowd.dispose();
});

test('a packed sidewalk keeps pace through a slowdown without weaving or overlapping', () => {
  for(const hz of [15,60]){
    const {crowd,walker,step}=sidewalk(4,40);
    try {
      const rows=[];
      for(let i=0;i<10;i++)rows.push(Array.from({length:4},(_,j)=>walker(18+.87*i,1,i===9?1.05:1.6,.5+j)));
      if(hz===60)crowd.people.reverse();
      const tail=rows[0][1], leaders=rows.at(-1);
      for(let i=0;i<hz*16;i++){
        if(i===hz*5)for(const leader of leaders)leader.look.pace=0;
        if(i===hz*9)for(const leader of leaders)leader.look.pace=1.25;
        step(1/hz);
        assert.equal(crowd.people.length,40);
        for(let r=0;r<rows.length;r++)for(const p of rows[r]){
          assert.ok(Math.abs(p.x-p.lane)<.03,'a moving file holds its line');
          if(r)for(const q of rows[r-1])assert.ok(Math.hypot(q.x-p.x,q.z-p.z)>=.64);
        }
        if(i===hz*4)assert.ok(Math.abs(tail.walkSpeed-1.05)<.12,'the rear keeps pace with the front');
      }
      assert.ok(tail.z>30 && Math.abs(tail.walkSpeed-1.25)<.12,'the entire queue gets moving again');
    } finally { crowd.dispose(); }
  }
});

test('a faster follower commits to an open passing lane', () => {
  const {crowd,walker,step}=sidewalk(2.2,2);
  try {
    const follower=walker(20,1,1.65), leader=walker(20.97,1,1.03);
    let side=0, reversals=0;
    for(let i=0;i<360;i++){
      const x=follower.x;
      step(1/30);
      const lateral=(follower.x-x)*30;
      if(Math.abs(lateral)>.08){
        if(side && side!==Math.sign(lateral))reversals++;
        side=Math.sign(lateral);
      }
      assert.ok(Math.hypot(follower.x-leader.x,follower.z-leader.z)>=.64);
    }
    assert.ok(follower.z>leader.z+3 && Math.abs(follower.x-follower.lane)<.1);
    assert.ok(reversals<=2,'a pass and merge back should not weave every frame');
  } finally { crowd.dispose(); }
});

test('a queue uses the opening in a blocked sidewalk or turns back at a closure', () => {
  for(const depth of [2.6,3.6])for(const closed of [false,true]){
    const blocked=(x,z)=>z>=48 && z<=50 && (closed || x<=depth-1);
    const {crowd,walker,step}=sidewalk(depth,10,blocked,110);
    try {
      const file=Array.from({length:10},(_,i)=>walker(46-i*1.1,1,1.45,.72));
      for(let frame=0;frame<900;frame++){
        step(1/30);
        for(const [i,p] of file.entries()){
          assert.ok(!blocked(p.x,p.z) && p.x>=.31 && p.x<=depth-.27);
          for(let j=0;j<i;j++)assert.ok(Math.hypot(p.x-file[j].x,p.z-file[j].z)>=.64);
        }
      }
      assert.ok(file.every(p=>closed ? p.z<32 && p.way===-1 : p.z>54 && p.way===1));
    } finally { crowd.dispose(); }
  }
});

test('a walker backs out of a sidewalk pocket and goes around it', () => {
  const walls=[[1.25,1.7,18,23],[2.9,3.35,18,23],[1.25,3.35,23,23.55]];
  const blocked=(x,z,y,r=0)=>walls.some(([left,right,near,far])=>
    x+r>=left && x-r<=right && z+r>=near && z-r<=far);
  for(const hz of [20,60]){
    const {crowd,walker,step}=sidewalk(4.5,0,blocked);
    const person=walker(21,1,1.45,2.3);
    let retreated=false;
    for(let i=0;i<hz*24;i++){
      step(1/hz);
      retreated ||= person.z<17.7;
      assert.ok(!blocked(person.x,person.z,0,.319));
    }
    assert.ok(retreated,'the walker found the opening behind them');
    assert.ok(person.z>29 && person.way===1,'they continue down the sidewalk after the detour');
    crowd.dispose();
  }
});

test('a diagonal café row lets a walker step back between a tree and a chair', () => {
  // MacDougal Street, translated so the walker starts at the origin.
  // Neither world axis fits through the opening beside the sapling.
  const tx=.553457,tz=-.832878,nx=tz,nz=-tx;
  const curb=s=>[1.141*nx+s*tx,1.141*nz+s*tz];
  const props=[[-.24326,-.31359,.0508],[.3216,.64782,.28],[.63407,.15919,.213],
    [.00913,1.13646,.213],[1.03274,-.46424,.213],[1.34522,-.95287,.28]];
  const blocked=(x,z,y,r=0)=>props.some(([cx,cz,radius])=>Math.hypot(x-cx,z-cz)<r+radius);
  const road=(x,z)=>x*nx+z*nz>1.141;
  const guest={x:.63407,z:.15919,y:0,look:{height:1.72,build:.28267/.32},sitting:true};
  for(const occupied of [false,true])for(const hz of [15,30,60]){
    const path=run('café',curb(-30),curb(30),[nx,nz],2);
    const {crowd,walker,step,frame}=sidewalk(2,0,blocked,60,road);
    try{
      frame.focus={x:3,z:2};frame.walks=[path];step(0);
      const person=walker(30,1,2.27,.78);
      Object.assign(person,{x:0,z:0,run:path,forwardPace:0});
      person.look.build=.346/.32;
      if(occupied)crowd.setExtras([],[guest]);
      for(let i=0;i<hz*5;i++){
        const {x,z}=person;
        step(1/hz);
        assert.ok(!blocked(person.x,person.z,0,.346));
        if(occupied)assert.ok(Math.hypot(person.x-guest.x,person.z-guest.z)>=.346+.28267+.025);
        assert.ok(!road(person.x,person.z));
        assert.ok(Math.hypot(person.x-x,person.z-z)<=2.28/hz);
      }
      assert.ok(person.s<26 && person.way===-1,'continues on the sidewalk at '+hz+' Hz');
    }finally{crowd.dispose();}
  }
});

test('a planter that arrives under a walker lets them step clear at their normal pace',()=>{
  const tx=.553457,tz=-.832878,nx=tz,nz=-tx;
  const curb=s=>[1.16*nx+s*tx,1.16*nz+s*tz];
  const props=new StreetObjects(),r=.294;
  const box={x:.5941,z:.3012,y:0,height:.58,radius:.197,half:.391,tx:-.84247,tz:-.538743};
  const chair={x:.9281,z:-.2211,y:0,height:.47,radius:.213};
  props.replace('cafe',[box,chair]);
  const blocked=(x,z,y,r,p)=>!!props.contact(x,z,r,y,null,0,1.6,p);
  const road=(x,z)=>x*nx+z*nz>1.16;
  for(const hz of [9,24,60]){
    const path=run('café',curb(-30),curb(30),[nx,nz],2);
    const {crowd,walker,step,frame}=sidewalk(2,0,blocked,60,road);
    try{
      frame.focus={x:3,z:2};frame.walks=[path];step(0);
      const p=walker(30,1,1.495,1.3412);
      Object.assign(p,{x:0,z:0,run:path,forwardPace:0});
      p.look.build=r/.32;
      const overlap=()=>props.contact(p.x,p.z,r,0,null)?.depth||0;
      assert.ok(overlap()>.2);
      for(let i=0;i<hz*2;i++){
        const {x,z}=p,depth=overlap();
        step(1/hz);
        assert.ok(depth ? overlap()<depth : !overlap());
        assert.ok(!road(p.x,p.z));
        assert.ok(Math.hypot(p.x-x,p.z-z)<=1.5/hz);
      }
      assert.ok(p.s>32,'back on course at '+hz+' Hz');
    }finally{crowd.dispose();}
  }
});

test('a trapped runner stops playing the jogging animation until they can move', () => {
  let trapped=false;
  const {crowd,walker,step}=sidewalk(3.4,0,()=>trapped);
  const p=walker(20,1,1.4);
  crowd.setFigures({group:{},begin(){},end(){},seconds:()=>1,add:()=>true,dispose(){}});
  p.state='flee';p.mad=10;
  for(let i=0;i<15;i++)step(1/30);
  assert.equal(p.clip,'jog');
  trapped=true;
  for(let i=0;i<15;i++)step(1/30);
  assert.equal(p.state,'flee');
  assert.equal(p.clip,'idle');
  assert.equal(p.walkSpeed,0);
  trapped=false;
  for(let i=0;i<15;i++)step(1/30);
  assert.equal(p.clip,'jog');
  crowd.dispose();
});

test('arrivals spread along a newly loaded sidewalk', () => {
  const block=run('frontage',[0,0],[0,80],[-1,0],3.2);
  const crowd=createCrowd({life:life(.25),capacity:100,random:seeded(40)});
  try {
    crowd.update(0,{walks:[block],focus:{x:1,z:40},time:0});
    assert.equal(crowd.count,20);
    assert.equal(new Set(crowd.people.map(p=>Math.floor(p.s/4))).size,20);
  } finally { crowd.dispose(); }
});

test('opposing files take turns through a one-person opening and clear the waiting line', () => {
  for(const [depth,hz] of [[2.6,15],[3.6,60]]){
    const blocked=(x,z)=>z>=48 && z<=50 && x<=depth-1;
    const {crowd,walker,step}=sidewalk(depth,10,blocked,110);
    try {
      const north=Array.from({length:5},(_,i)=>walker(46-i*1.1,1,1.45,.72));
      const south=Array.from({length:5},(_,i)=>walker(52+i*1.1,-1,1.45,.72));
      const all=[...north,...south];
      if(hz===60)crowd.people.reverse();
      for(let frame=0;frame<hz*32;frame++){
        step(1/hz);
        for(const p of all){
          assert.ok(!blocked(p.x,p.z) && p.x>=.31 && p.x<=depth-.27);
          for(const q of crowd.nearbyPeople(p))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=.64);
        }
      }
      assert.ok(north.every(p=>p.z>54) && south.every(p=>p.z<43));
    } finally { crowd.dispose(); }
  }
});

test('opposing groups form streams and get through a crowded block', () => {
  const {crowd,walker,step}=sidewalk(4.5,48), start=[];
  try {
    for(let row=0;row<16;row++)for(let file=0;file<3;file++){
      const way=row<8?1:-1, z=20+row*.97+(way<0?3:0);
      start.push({person:walker(z,way,1.5+file*.05,.75+file*1.5),z,way});
    }
    for(let i=0;i<420;i++){
      step(1/30);
      for(const {person} of start)for(const other of crowd.nearbyPeople(person)){
        assert.ok(Math.hypot(person.x-other.x,person.z-other.z)>=.64);
      }
    }
    assert.equal(crowd.count,48);
    for(const {person,z,way} of start)assert.ok(way*(person.z-z)>13,'everyone gets through in their original direction');
  } finally { crowd.dispose(); }
});

test('new arrivals have standing room and walkers can pass beneath people on another level', () => {
  const walks=corner(), crowd=createCrowd({life:life(.35),capacity:150,random:seeded(24)});
  const frame={walks,focus:{x:0,z:0},time:0,hours:12,junctions:[],cars:[]};
  crowd.update(0,frame);
  for(const [i,p] of crowd.people.entries())for(const q of crowd.people.slice(i+1))
    assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=.32*(p.look.build*p.look.height+q.look.build*q.look.height)/1.72);
  const p=crowd.people.find(p=>p.s>15 && p.s<p.run.length-15);
  crowd.people.splice(0,crowd.people.length,p);
  const at=along(p.run,p.s), sx=p.x,sz=p.z;
  crowd.setExtras([{x:p.x+at.tx*p.way,y:5,z:p.z+at.tz*p.way,look:p.look}]);
  for(let i=0;i<20;i++) crowd.update(.03,{...frame,time:i*.03});
  assert.ok(Math.abs(Math.hypot(p.x-sx,p.z-sz)-p.look.pace*.6)<.001);
  crowd.dispose();
});

test('follow-up torso hits are lethal and a fresh render of the same NPC retains the fall',()=>{
  const crowd=createCrowd({random:()=>.99}), direction={x:1,z:0};
  try{
    const owner={},look={height:1.76};
    const figure=()=>({x:3,y:2,z:9,heading:0,look,shotOwner:owner});
    assert.equal(crowd.hitRole(figure(),direction,'legs'),false);
    const fallen=crowd.injuredFigure(figure(),.8), angle=fallen.reaction.angle;
    assert.ok(angle>1.5);
    assert.equal(crowd.hitRole(fallen,direction,'torso'),true);
    assert.equal(crowd.injuredFigure(figure(),1),fallen);
    assert.equal(fallen.reaction.angle,angle);
    assert.equal(fallen.dead,true);
    assert.equal(fallen.reaction.rest,Infinity);
    assert.equal(crowd.roleHurt({}),false);
    const walker={x:0,y:0,z:0,look};
    assert.equal(crowd.hitByShot(walker,direction,'torso'),false);
    assert.equal(crowd.hitByShot(walker,direction,'torso'),true);
    assert.equal(crowd.hitByShot(walker,direction,'legs'),true);
    assert.equal(walker.wounds,2);
    const survivor={x:0,y:0,z:0,look};
    assert.deepEqual([1,2,3].map(()=>crowd.hitByShot(survivor,direction,'legs')),[false,false,false]);
    assert.ok(survivor.limp && Number.isFinite(survivor.reaction.rest));
  }finally{crowd.dispose();}
});

test('only quiet off-camera sidewalks share updates and the camera can turn back mid-stride',()=>{
  const {crowd,walker,step,frame}=sidewalk(3.4,0,undefined,140);
  const a=walker(97,1,1.5),b=walker(37,1,1.5);
  let outside=true,visible=0;
  crowd.setFigures({group:{},begin(){},end(){},seconds:()=>1,outsideView:()=>outside,
    add(...args){if(args[3]>70)visible++;return true;},dispose(){}});
  for(let i=0;i<62;i++)step(1/60);
  assert.ok(visible>=7 && visible<=10);
  assert.ok(a.z>98.3 && b.z>38.4 && Math.abs(a.z-b.z-60)<.2);
  assert.ok(a.pendingWalk>0 && !b.pendingWalk);
  const before=a.z,calls=visible;
  outside=false;
  step(0);
  assert.equal(a.z,before,'a paused view turn cannot advance time');
  assert.equal(visible,calls+1);
  step(1/60);
  assert.ok(a.z>before && a.z-before<.23 && !a.pendingWalk);
  outside=true;
  frame.cars=[{x:a.x-3,z:a.z,angle:0,y:0,speed:8}];
  for(let i=0;i<24;i++){step(1/60);assert.ok(!a.pendingWalk);}
  crowd.dispose();
});

test('turning to run has a windup and a speed ramp at different simulation rates',()=>{
  const end=[];
  for(const hz of [15,30,60]){
    const {crowd,walker,step}=sidewalk(4);
    try{
      const p=walker(5,-1,1.42);
      Object.assign(p,{state:'flee',mad:5,fireOrigin:{x:2,z:0}});
      let acceleration=0;
      for(let i=0;i<2*hz;i++){
        const facing=p.heading,speed=p.haste?.speed || 0;
        step(1/hz);
        assert.ok(Math.abs(p.heading-facing)<=8.81/hz);
        assert.ok(p.haste.speed-speed<=11.01/hz);
        if(p.haste.speed>speed)acceleration++;
        if(i===0)assert.equal(p.haste.speed,0);
      }
      assert.ok(acceleration>hz*.26 && p.z>10);
      end.push(p.z);
      for(let i=0;i<hz*4;i++)step(1/hz);
      assert.ok(!p.haste && p.state==='walk');
    }finally{crowd.dispose();}
  }
  assert.ok(Math.max(...end)-Math.min(...end)<.16);
});

test('a runner can take either narrow gap and a moving line leaves shoulder room',()=>{
  for(const hz of [15,30,60])for(const count of [1,5]){
    const blocked=(x,z,y,r=.32)=>x-r<0 || x+r>4 ||
      count===1 && x>1.25-r && x<2.8+r && z>7-r && z<9+r;
    const {crowd,walker,step}=sidewalk(4,0,blocked);
    try{
      const group=Array.from({length:count},(_,i)=>{
        const p=walker(5-.9*i,i%2?1:-1,1.42);
        return Object.assign(p,{state:'flee',mad:6,fireOrigin:{x:2,z:0}});
      });
      for(let tick=0;tick<hz*4.5;tick++){
        step(1/hz);
        for(const p of group){
          assert.ok(!blocked(p.x,p.z));
          for(const other of group)if(p!==other)assert.ok(Math.hypot(p.x-other.x,p.z-other.z)>.64);
        }
      }
      for(const p of group)assert.ok(p.z>13,hz+' Hz, '+count+' runners reached '+p.z);
    }finally{crowd.dispose();}
  }
});

test('steps that skim a blocked corner can still reach the opening',()=>{
  for(const hz of [15,30,60])for(const wall of [3,4.3,6,8]){
    const clear=(x,z)=>x>=.32 && x<=3.68 && !(x>.93 && x<3.12 && z>wall-.32 && z<wall+2.32);
    for(const x of [.34,.52,.9,1.3,2,2.3,3,3.6])for(const heading of [0,-.7*Math.PI,Math.PI]){
      const p={heading,x,z:0,look:{height:1.75,member:17,pace:1.45}};
      for(let t=0;t<hz*5 && p.z<=wall+2.8;t++){
        hurry(p,Math.atan2(p.x-x,p.z+3),1/hz,[],clear);
        assert.ok(clear(p.x,p.z));
      }
      assert.ok(p.z>wall+2.6,'corner at '+[hz,wall,x,heading].join(', '));
    }
  }
});

test('a runner who reached the far pavement can keep walking without retracing a crossing',()=>{
  const {walker,crowd,step,frame}=sidewalk(3.3);
  try{
    const across=run('opposite',[-8,-110],[-8,135],[1,0],3.3);
    frame.walks=[...frame.walks,across];
    const p=walker(15,1,1.47);
    step(1/30);
    Object.assign(p,{x:-9.29,z:17,heading:Math.PI+.1,state:'flee',fireOrigin:{x:-9.24,z:22},
      mad:.38,age:5,landing:{x:0,z:14},roadDetour:{},queuePoint:{x:1,z:28}});
    let prior=p.heading;
    for(let i=0;i<70;i++){
      step(1/30);
      assert.ok(Math.abs(p.heading-prior)<.15,'stays aligned with the new street');
      assert.ok(p.x<-9 && p.x>-9.5);
      prior=p.heading;
    }
    assert.equal(p.state,'walk');
    assert.equal(p.run,across);
    assert.equal(p.way,-1);
    assert.ok(p.z<14 && !p.roadDetour && !p.landing && !p.queuePoint);
  }finally{crowd.dispose();}
});

test('underground travellers keep every pose while the hidden sidewalk shares steps offline', t => {
  const crowd = createCrowd({ life: life(.08), range: 150, random: seeded(9) });
  t.after(() => crowd.dispose());
  const context = { walks: corner(), focus: { x: 0, z: 0 }, hours: 12, time: 0, cars: [], junctions: [] };
  const step = () => { context.time += .02; crowd.update(.02, context); };
  step();
  const walker = crowd.people[0], age = walker.age;
  const rider = { x: 1, y: -8, z: 0, subway: true, look: dress('casual', seeded(17)), clip: 'sit' };
  const frames = [], positions = [];
  crowd.setFigures({
    group: new THREE.Group(), seconds: () => 1, end() {}, dispose() {},
    begin: dt => frames.push(dt), add(member, x) { positions.push(x); return true; },
  });
  crowd.setExtras([{ ...rider, x: -25, subway: false }, rider]);
  Object.assign(context, { localStreets: true, enclosedSubway: true });
  for (let i = 0; i < 4; i++) {
    rider.x += .5; step();
    if (i < 3) assert.equal(walker.age, age);
  }
  assert.ok(Math.abs(walker.age - age - .08) < 1e-6);
  assert.deepEqual(frames, [.02, .02, .02, .02]);
  assert.deepEqual(positions, [1.5, 2, 2.5, 3]);
  context.localStreets = false;
  step();
  assert.ok(Math.abs(walker.age - age - .10) < 1e-6);
  context.enclosedSubway = false;
  step();
  assert.ok(positions.includes(-25));
});

test('a customer joins a nearby walk without changing clothes, dropping their order or jumping lanes',()=>{
  const walks=corner(),crowd=createCrowd({life:life(0),range:120,isRoad});
  const context={walks,focus:{x:12,y:0,z:-19},junctions:[],cars:[],hours:12,time:0};
  const look=dress('casual',seeded(19)),person={look,heading:0,x:10,y:0,z:-20,phase:0,clip:'idle',time:.3,carry:'pizzaBox'};
  try{
    assert.equal(crowd.joinSidewalk(person),false);
    crowd.update(0,context);
    assert.equal(crowd.joinSidewalk(person),true);
    assert.equal(crowd.joinSidewalk(person),false);
    assert.deepEqual([person.x,person.y,person.z],[10,0,-20]);
    assert.equal(crowd.people.filter(p=>p===person).length,1);
    for(let i=0;i<55;i++){
      const {x,z}=person;
      context.time+=.05;crowd.update(.05,context);
      assert.ok(Math.hypot(person.x-x,person.z-z)<.19);
      assert.ok(!isRoad(person.x,person.z));
    }
    assert.equal(person.carry,'pizzaBox');
    assert.equal(person.look,look);
    assert.ok(person.z> -18);
  }finally{crowd.dispose();}
});

test('a retaliation ends immediately on a knockdown or when an officer steps in',()=>{
  for(const reason of ['down','officer']){
    const crowd=createCrowd({life:life(0),capacity:8,range:40,random:seeded(4)});
    const walks=corner(),player={x:0,z:0,mode:'walk'};
    const person={run:walks[0],s:10,way:1,lane:1,look:dress('casual',seeded(3)),state:'fight',
      hop:null,wait:0,bold:true,fights:true,phase:0,y:0,sample:1,age:5,shove:[0,0],x:.1,z:1,
      heading:Math.PI,attack:1,attackClip:'jab',clip:'jab',strikeDue:.01,mad:6};
    crowd.people.push(person);
    assert.equal(crowd.callIn(0,6,20),null);
    if(reason==='down')player.reaction={fall:true};
    const officers=reason==='officer'?[{x:2,z:0,y:0}]:[];
    crowd.update(.05,{walks,focus:player,hours:12,time:0,junctions:[],cars:[],player,officers});
    assert.notEqual(person.state,'fight');
    assert.equal(person.strikeDue,null);
    assert.equal(crowd.damage,0);
    crowd.dispose();
  }
});
