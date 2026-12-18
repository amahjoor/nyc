import { drivingCity } from './fixtures/parked-cab.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import { buildCell } from '../dist/streetscape.js';
import { createStreetLife } from '../dist/streetlife.js';
import { createStreetProps, SETBACK } from '../dist/street-props.js';
import { tryVault,stepMove } from '../dist/player-moves.js';
import { createSubwayEntrances } from '../dist/subway.js';
import { StreetObjects } from '../dist/street-objects.js';

function game(roads = []) {
  return drivingCity({ bounds: { minX: -500, maxX: 500, minZ: -500, maxZ: 500 },
    roads, buildings: [], spawn: { x: 0, z: 0, angle: 0 } });
}

const step = (sim, ticks, input = {}) => {
  for (let i = 0; i < ticks; i++) sim.step(input, 1/120);
};

function driving(speed) {
  const sim = game();
  assert.ok(sim.interact());
  const car = sim.cars.find(c => c.controlled);
  sim.cars = [car];
  Object.assign(car, { x: 0, z: 0, angle: 0, speed });
  step(sim, 1);
  return { sim, car };
}

test('a low fixture can be vaulted from a standstill, with room for both takeoff and landing',()=>{
  for(const kind of ['hydrant','basket','chair','bag'])for(const gap of [.67,1.28]){
    const sim=game();sim.cars=[];
    Object.assign(sim.player,{x:0,y:0,z:0,angle:0,grounded:true});
    const height=kind==='bag' ? .43 : .955;
    sim.streetObjects.replace(kind,[{id:kind,x:0,y:0,z:gap,radius:.23,height,fixed:true}]);
    assert.ok(sim.isBlocked(0,gap,.38,{baseHeight:0}));
    assert.ok(tryVault(sim),kind+' at '+gap);
    assert.equal(sim.player.move.kind,'vault');
    let frames=0;
    while(stepMove(sim,1/60)){
      const p=sim.player;
      if(Math.abs(p.z-gap)<.60)assert.ok(p.y>=height);
      assert.ok(frames++<100);
    }
    assert.ok(sim.player.grounded && sim.player.z>gap+.65);
    assert.ok(!sim.isBlocked(0,sim.player.z,.4,{baseHeight:sim.player.y}));
  }
});

test('a hydrant cannot launch the walker through a wall or land them on someone',()=>{
  const sim=game();sim.cars=[];
  Object.assign(sim.player,{x:0,y:0,z:0,angle:0,grounded:true});
  sim.streetObjects.replace('hydrant',[{id:'h',x:0,y:0,z:.89,radius:.23,height:.955}]);
  sim.streetObjects.replace('lamp',[{id:'p',x:0,y:0,z:1.95,radius:.2,height:4}]);
  assert.equal(tryVault(sim),false);
  sim.streetObjects.replace('lamp',[]);
  sim.nearbyPeople=()=>[{x:0,y:0,z:2}];
  assert.equal(tryVault(sim),false);
  sim.nearbyPeople=()=>[];
  assert.equal(tryVault(sim),true);
});

test('a slow bump leaves a lamp standing and a fast car stops at the visible trunk', () => {
  for (const [kind, speed] of [['lamp', 4], ['tree', 16]]) {
    const { sim, car } = driving(speed);
    const tree = { x: 0, y: 0, z: 4, girth: .65, species: 'oak' };
    const lamp = { x: 0, y: 0, z: 4, nx: 1, nz: 0 };
    const life = createStreetLife({ physics: sim.streetObjects,
      getLamps: () => kind === 'lamp' ? [lamp] : [], getTrees: () => kind === 'tree' ? [tree] : [] });
    life.update(car);
    assert.equal(sim.isBlocked(0, 4, .1), true);
    step(sim, 120, { forward: .3 });
    assert.ok(car.z > .4 && car.z < 2.4 && Math.abs(car.speed) < .1, kind);
    assert.equal(sim.streetObjects.damage.size, 0);
    if (kind === 'tree') {
      assert.ok(sim.isBlocked(.32, 4, .01));
      assert.ok(!sim.isBlocked(.8, 4, .1), 'the canopy leaves walking space beside the trunk');
    }
    life.dispose();
    assert.equal(sim.streetObjects.grid.size, 0);
  }
});

test('a coasting empty car topples a lamp, darkens its lens, and leaves a fallen obstacle on return', () => {
  const { sim, car } = driving(18);
  Object.assign(sim.player, { x: 30, z: 0, mode: 'walk', vehicleId: null });
  Object.assign(car, { controlled: false, parked: false, _loose: 2 });
  const lamp = { x: 0, y: 0, z: 5, nx: -1, nz: 0 };
  let lamps = [lamp];
  const life = createStreetLife({ physics: sim.streetObjects, getLamps: () => lamps });
  life.update(car);
  const mesh = life.group.getObjectByName('Street lamps'), lens = life.group.getObjectByName('Street lamp lenses');
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < 60 && !sim.streetObjects.damage.size; i++) step(sim, 1);
  assert.equal(sim.streetObjects.damage.size, 1);
  assert.ok(car.speed < 12, 'the pole absorbs some of the car momentum');
  lens.getMatrixAt(0, matrix); assert.equal(matrix.determinant(), 0);
  lamps = []; life.update(car);
  assert.equal(sim.streetObjects.grid.size, 0);
  step(sim, 240);
  assert.equal(sim.streetObjects.moving.size, 0, 'the fall finishes while its mesh is unloaded');
  lamps = [lamp]; life.update(car);
  mesh.getMatrixAt(0, matrix);
  const axis = new THREE.Vector3(0, 1, 0).transformDirection(matrix);
  assert.ok(axis.z > .99);
  assert.ok(sim.isBlocked(0, 11, .2, { baseHeight: 0 }));
  assert.ok(!sim.isBlocked(0, 11, .2, { baseHeight: 4 }));
  assert.ok(!sim.isBlocked(0, 4, .2));
  life.dispose();
});

test('a walker moves the visible litter basket, which settles against a solid obstruction', () => {
  const sim = game();
  sim.cars = [];
  const kerb = { points: [[-10, 0], [10, 0]], normals: [[0, 1]] };
  const props = createStreetProps({ physics: sim.streetObjects, data: { baskets: [0, 0] } });
  props.update([kerb], sim.player);
  const z = -SETBACK.basket;
  Object.assign(sim.player, { x: 0, z: z - 2, y: 0 });
  sim.streetObjects.replace('tree', [{ x: 0, z: z + 2.3, y: 0, radius: .3, height: 4 }]);
  step(sim, 150, { moveZ: 1 });
  Object.assign(sim.player, { x: 5, z: 4, velocityZ: 0 });
  step(sim, 300);
  const [pose] = sim.streetObjects.damage.values();
  assert.ok(pose?.settled && pose.dz > .3 && pose.dz + .88 * Math.sin(pose.tilt) < 1.71);
  assert.ok(!sim.isBlocked(0, z - .28, .04));
  assert.ok(sim.isBlocked(0, z + pose.dz, .04));
  const matrix = new THREE.Matrix4();
  props.meshes.baskets.getMatrixAt(0, matrix);
  assert.ok(Math.abs(matrix.elements[14] - (z + pose.dz)) < .001 && Math.abs(matrix.elements[5] - Math.cos(pose.tilt)) < .001);
  props.dispose();
});

test('a car folds one subway rail broadside and the fallen panel can be crossed', () => {
  const { sim, car } = driving(17);
  const scene = new THREE.Scene(), stairs = createSubwayEntrances({ scene, physics: sim.streetObjects, facing: () => [1, 0] });
  stairs.update({ entrancesNear: () => [{ x: 0, z: 5, kind: 0 }] }, car);
  assert.ok(sim.isBlocked(-1.75, 4.22, .1));
  assert.ok(!sim.isBlocked(-1.9, 5, .1), 'the mouth of the stair stays open');
  const [first, second] = sim.streetObjects.groups.get('rail');
  for (let i = 0; i < 60 && !sim.streetObjects.damage.size; i++) step(sim, 1);
  assert.equal([first, second].filter(b => b.pose).length, 1);
  // Freeze the car midway through the first impact to isolate the struck panel.
  sim.cars = []; sim.player.mode = 'walk'; sim.player.x = 20;
  step(sim, 240);
  const folded = [first, second].find(b => b.pose), upright = folded === first ? second : first;
  assert.ok(folded.pose.settled && !sim.isBlocked(folded.x, folded.z, .05));
  assert.ok(sim.isBlocked(upright.x, upright.z, .05));
  const mesh = scene.getObjectByName('Subway railing panels'), matrix = new THREE.Matrix4();
  mesh.getMatrixAt(folded === first ? 0 : 1, matrix); assert.ok(Math.abs(matrix.elements[5]) < .001);
  stairs.dispose();
});

test('mapped median panels have independent stable identities and a glancing strike leaves the section standing', async () => {
  const surface = { id: 'median/7', kind: 'median', subtype: 'fenced median', polygon: [[0,0],[10,0],[10,2],[0,2]] };
  const { fences } = await buildCell([surface], []);
  assert.equal(fences.length, 10);
  assert.equal(new Set(fences.map(body => body.id)).size, 10);
  const physics = new StreetObjects();
  physics.replace('0,0', fences);
  const hit = physics.contact(1.25, -.2, .3, 0);
  assert.equal(hit.body, fences[0]);
  assert.equal(physics.strike(hit, { id: 'cab' }, 18, 1, true, 0), null);
  assert.equal(physics.damage.size, 0);
});

test('a thin street tree tips as one piece and keeps its crown attached when streamed back in', () => {
  const { sim, car } = driving(15);
  const tree = { x: 0, y: 0, z: 4, girth: .1, species: 'ginkgo' };
  let trees = [tree];
  const life = createStreetLife({ physics: sim.streetObjects, getTrees: () => trees });
  life.update(car);
  step(sim, 200);
  const [stem] = sim.streetObjects.groups.get('tree');
  assert.ok(stem.pose?.settled);
  trees = []; life.update(car);
  trees = [tree]; life.update(car);
  const getMatrix = name => {
    const matrix = new THREE.Matrix4();
    life.group.getObjectByName(name).getMatrixAt(0, matrix);
    return matrix;
  };
  const tip = new THREE.Vector3(0, 1, 0).applyMatrix4(getMatrix('Street tree trunks'));
  const crown = new THREE.Vector3().setFromMatrixPosition(getMatrix('Street tree crowns'));
  assert.ok(tip.z > tree.z + 2 && tip.distanceTo(crown) < .001);
  life.dispose();
});

test('a pedestrian can ease out of a late planter only while clear of other obstacles',()=>{
  const sim=game();
  const from={x:.16,z:0},probe={baseHeight:0,stepFrom:from};
  const planter={id:'box',x:0,z:0,y:0,tx:0,tz:1,half:.39,radius:.2,height:.58};
  sim.streetObjects.replace('patio-planter',[planter]);
  assert.equal(sim.isBlocked(.23,0,.3,{baseHeight:0}),true,'static placement');
  assert.equal(sim.isBlocked(.16,0,.3,probe),true,'no progress');
  assert.equal(sim.isBlocked(.11,0,.3,probe),true,'deeper');
  assert.equal(sim.isBlocked(-.23,0,.3,probe),true,'through the planter');
  assert.equal(sim.isBlocked(.23,0,.3,probe),false,'backing out');
  const chair={id:'chair',x:.72,z:0,y:0,radius:.21,height:.47};
  sim.streetObjects.replace('chair',[chair]);
  assert.equal(sim.isBlocked(.23,0,.3,probe),true,'shallower second contact');
  sim.streetObjects.applyPose('chair',[.6,0,0,0,1,0,0,0,0,0,0,0,1]);
  assert.equal(sim.isBlocked(.23,0,.3,probe),false);
});

test('the nearest trunk in the lane wins across cells and stops affecting traffic on unload',()=>{
  const objects=new StreetObjects();
  const at=(id,x,y,z)=>({id,x,y,z,radius:.321,height:5});
  const first=at('first',.34,2,24);
  objects.replace('tree',[at('far',-.6,2,27),at('below',0,-5,17),at('outside',1.5,2,19),first]);
  const check=()=>objects.laneObstacle(0,13,2,0,1,16,.92);
  assert.deepEqual(check(),{body:first,side:-1});
  objects.replace('tree',[]);
  assert.equal(first.loaded,false);
  assert.equal(check(),null);
  for(const kind of ['signalPole','lamp','hydrant']){
    const post=at(kind,-.23,2,18);
    objects.replace(kind,[post]);
    assert.deepEqual(check(),{body:post,side:1});
    objects.replace(kind,[]);
    assert.equal(post.loaded,false);
  }
});

test('ordinary traffic knocks a basket aside and slows to scrape around a mature tree', () => {
  const sim = game([{ id: 'street', name: 'Street', points: [[0, -80], [0, 80]], width: 12 }]);
  const edge = sim._graph.edges.find(e => Math.cos(e.angle) > .9);
  const lane = sim._lanePoint(edge, .5);
  Object.assign(sim.player, { x: 25, z: 0 });
  const car = sim._makeCar('traffic-test', 'sedan', lane, edge.angle, edge);
  car._cruise = car.speed = 12;
  sim.cars = [car];
  sim.streetObjects.replace('basket', [{ id: 'bin', x: lane.x, z: lane.z + 6, y: 0, radius: .3, height: .88 }]);
  sim.streetObjects.replace('tree', [{ x: lane.x, z: lane.z + 18, y: 0, radius: .35, height: 5 }]);
  let slowest = Infinity, clearance = Infinity;
  for (let i = 0; i < 1200; i++) {
    step(sim, 1);
    if (Math.abs(car.z - lane.z - 16) < 1) slowest = Math.min(slowest, car.speed);
    clearance = Math.min(clearance, Math.hypot(car.x - lane.x, car.z - lane.z - 18));
  }
  assert.ok(sim.streetObjects.damage.get('bin')?.settled);
  assert.ok(slowest < 4 && clearance > 1.1);
  assert.ok(car.z > lane.z + 20, 'the AI can get moving again once clear of the tree');
});

test('a mounted Citi Bike stops against a streetlamp and leaves it standing', () => {
  const sim = game();
  sim.cars = [];
  sim.dockedBikes = [{ id: 'rental', x: 0, y: 0, z: 0, angle: 0 }];
  assert.ok(sim.interact());
  assert.equal(sim.player.mode, 'bike');
  sim.streetObjects.replace('lamp', [{ id: 'post', x: 0, y: 0, z: 5, nx: 1, nz: 0, height: 8.2, radius: .13 }]);
  step(sim, 550, { forward: 1 });
  assert.ok(sim.player.z > 4 && sim.player.z < 4.4);
  assert.equal(sim.streetObjects.damage.size, 0);
});

test('a bumper rolls a soft bag and tears it at speed; collection clears the collision and scraps',async()=>{
  const {createTrashMesh}=await import('../dist/trash.js');
  for(const speed of [3,14]){
    const {sim,car}=driving(speed);
    const trash=createTrashMesh({physics:sim.streetObjects}), heaps=[{x:0,z:3,tx:1,tz:0,bags:1,days:1}];
    trash.setHeaps(heaps);trash.show(6,21);
    step(sim,150,{forward:speed<7?0:.4});
    const [pose]=sim.streetObjects.damage.values();
    assert.ok(pose && Math.hypot(pose.dx,pose.dz)>.1 && pose.tilt>0);
    assert.equal(Boolean(pose.torn),speed>7);
    trash.setHeaps(heaps);trash.show(0,4);
    assert.equal(trash.mesh.children[0].count,speed>7?4:0);
    assert.ok(car.z>1);
    trash.show(0,9);
    assert.equal(sim.streetObjects.grid.size,0);
    assert.equal(sim.streetObjects.damage.size,0);
    assert.equal(trash.mesh.children[0].count,0);
    trash.dispose();
  }
});

test('a head-on sprint into a fixed post recoils, while walking into it just stops',()=>{
  for(const run of [false,true]){
    const sim=game();sim.cars=[];
    sim.streetObjects.replace('signalPole',[{fixed:true,x:0,y:0,z:5,radius:.15,height:7}]);
    const p=sim.player; Object.assign(p,{x:0,y:0,z:0,angle:0});
    for(let i=0;i<420 && !p.reaction;i++)step(sim,1,{moveZ:1,run});
    assert.equal(Boolean(p.reaction),run);
    assert.ok(p.z<4.6);
    if(run)assert.ok(p.reaction.vz<0);
  }
});

test('at the same approach speed, a bag, a breakaway lamp and a fixed trunk transmit different loads to the bumper', () => {
  function strike(kind) {
    const {sim,car}=driving(22);
    const body={id:kind,x:0,z:4,y:0,radius:.27,height:kind==='bag'?.5:4,nx:1,nz:0};
    sim.streetObjects.replace(kind,[body]);
    for(let i=0;i<60 && !body.pose && !car.struckAt;i++) step(sim,1);
    return {car,body};
  }
  const bag=strike('bag'), lamp=strike('lamp'), tree=strike('tree');
  assert.ok(bag.body.pose?.torn && !bag.car.damage);
  assert.ok(lamp.body.pose && lamp.car.damage>0);
  assert.ok(!tree.body.pose && tree.car.damage>lamp.car.damage);
  assert.ok(bag.car.speed>lamp.car.speed && lamp.car.speed>tree.car.speed);
});

test('long rails, fallen poles and shifted furniture still cross negative cell boundaries',()=>{
  const scene=new StreetObjects();
  const rail={id:'rail',x:-13,z:-.5,y:0,radius:.05,height:.8,tx:1,tz:0,half:3,kind:'rail'};
  const lamp={id:'streetlight',x:-12,z:-8,y:0,radius:.08,height:6,kind:'lamp'};
  const chair={id:'seat',x:-12,z:-12,y:0,radius:.34,height:.77,kind:'chair'};
  scene.replace('crossing',[rail,lamp,chair]);
  const query=(x,z)=>scene.contact(x,z,.3,0);
  assert.equal(query(-16.34,-.5).body,rail);
  assert.equal(query(-16.36,-.5),null);
  assert.equal(query(-16.1,-8),null);
  scene.applyPose('streetlight',[0,0,0,Math.PI/2,-1,0,0,0,0,0,0,0,1]);
  assert.equal(query(-16.1,-8).body,lamp);
  scene.applyPose('seat',[-7,0,0,0,0,0,0,0,0,0,0,0,1]);
  assert.equal(query(-19,-12).body,chair);
  assert.equal(query(-12,-12),null);
  scene.replace('crossing',[]);
  assert.equal(scene.grid.size,0);
});

test('a lamp expands its footprint immediately on impact and releases every cell when unloaded',()=>{
  const objects=new StreetObjects();
  const lamp={kind:'lamp',id:'broadway',x:2.2,z:-3.1,y:0,nx:0,nz:-1,radius:.12,height:8.2};
  objects.replace('corner',[lamp]);
  const at=x=>objects.contact(x,lamp.z,.33,0);
  assert.equal(at(9.88),null);
  const hit=at(1.8);
  assert.equal(hit.body,lamp);
  objects.strike(hit,{id:'car'},14,0,true,0);
  for(let t=0;t<120;t++)objects.step(1/60,()=>false,()=>0,t/60);
  assert.equal(at(9.88).body,lamp);
  assert.equal(at(11.1),null);
  objects.replace('corner',[]);
  assert.equal(objects.grid.size,0);
});

test('a board finds a rail within skating reach across the cell boundary',()=>{
  const scene=new StreetObjects();
  const rail={id:'skate',x:-.11,z:0,y:0,radius:.04,height:.8,tx:0,tz:1,half:3,kind:'rail'};
  scene.replace('park',[rail]);
  assert.equal(scene.skateRail(.12,.8,1,0)?.id,rail.id);
  assert.equal(scene.skateRail(.18,.8,1,0),null);
  scene.replace('park',[]);
  assert.equal(scene.grid.size,0);
});

test('foot contacts work at ground level and recheck the path at impact',()=>{
  for(const kind of ['basket','bag','chair']){
    const sim=game();sim.cars=[];
    Object.assign(sim.player,{x:0,z:0,y:0,angle:0,grounded:true});
    const body={x:.07,z:.99,y:0,radius:.27,height:kind==='bag' ? .4:.95,id:'target'};
    sim.streetObjects.replace(kind,[body]);
    assert.ok(sim.fight());
    assert.equal(sim.player.move.propId,body.id);
    assert.equal(sim.player.move.kind,kind==='bag'?'lowKick':'kick');
    assert.equal(sim.streetObjects.damage.has(body.id),false);
    const event={x:0,y:0,z:0,angle:0,propId:body.id};
    for(const change of [{angle:Math.PI/2},{z:-.8},{y:1.5},{propId:'other'}])
      assert.equal(sim.strikeProp({...event,...change}),false);
    sim.streetObjects.replace('lamp',[{id:'post',x:0,z:.53,y:0,radius:.13,height:3}]);
    assert.equal(sim.strikeProp(event),false,'a post intercepts the kick');
    sim.streetObjects.replace('lamp',[]);
    assert.ok(sim.strikeProp(event),kind);
    const pose=sim.streetObjects.damage.get(body.id);
    assert.ok(pose.vz>.2 && pose.vx>0,kind);
    const sounds=sim.moveEvents.filter(e=>e.kind==='propImpact');
    assert.equal(sounds.length,1);
    assert.equal(sounds[0].prop,kind);
    assert.ok(sounds[0].speed>7);
  }
});
