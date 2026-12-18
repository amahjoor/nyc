import {stepServiceJobs} from '../dist/facility-visits.js';
import { drivingCity } from './fixtures/parked-cab.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../dist/simulation.js';
import { MAX_STARS, evadeTime, SIGHT, HELICOPTER, OFFENCES, hitChance } from '../dist/police.js';
import { starsFor } from '../dist/wanted.js';
import { roomLocal, roomPoint, ShopDoor } from '../dist/room.js';

const street = (id, points, width = 10) => ({ id, name: id.toUpperCase(), points, width, oneway: false, kind: 'residential', roadwayType: 1, fromLevel: 13, toLevel: 13 });
const box = (x, z, w = 20, d = 20) => ({ polygon: [[x, z], [x + w, z], [x + w, z + d], [x, z + d]] });
/** A grid of two-way streets every hundred metres, the player on foot in the middle of a block face. */
function grid(overrides = {}) {
  const roads = [];
  for (let i = -3; i <= 3; i++) {
    roads.push(street(`ns${i}`, [[i * 100, -300], [i * 100, 300]]), street(`ew${i}`, [[-300, i * 100], [300, i * 100]]));
  }
  return { bounds: { minX: -600, maxX: 600, minZ: -600, maxZ: 600 }, roads, buildings: [], spawn: { x: 6, z: 50, angle: 0 }, missionPoints: [{ x: 0, z: 140, name: 'A' }, { x: 110, z: 0, name: 'B' }], ...overrides };
}
function advance(sim, seconds, input = {}) {
  for (let i = 0; i < Math.round(seconds * 60); i++) sim.step(input, 1 / 60);
}
/** Run until `done`, at most `seconds`. Returns the seconds it took, or -1. */
function until(sim, seconds, done, input = {}) {
  for (let i = 0; i < seconds * 60; i++) { sim.step(input, 1 / 60); if (done()) return i / 60; }
  return -1;
}
const patrols = sim => sim.cars.filter(car => car.type === 'police');
/** No police at all, so that a test can place its own. */
const alone = sim => { sim.cars = sim.cars.filter(car => car.type !== 'police'); return sim; };
function patrolAt(sim, x, z, angle = 0) {
  const car = sim._makeCar(`patrol-${sim.cars.length}`, 'police', { x, z }, angle);
  sim.cars.push(car);
  return car;
}

test('Never wanted ends a pursuit, drops pending calls and allows fresh reports once disabled',()=>{
  const sim=alone(new Simulation(grid({roads:[]}))), police=sim.police;
  assert.equal(sim.offence('theft',{witnessReport:true}),'called');
  sim.crime(3);
  const car=patrolAt(sim,sim.player.x,sim.player.z+3);
  police.update(.1);
  assert.equal(police.state,'chase');
  assert.equal(police.calls.length,1);
  police.setNeverWanted(true);
  assert.equal(sim.stars,0);
  assert.equal(sim.spotted,false);
  assert.equal(police.state,'clear');
  assert.equal(police.arrest,0);
  assert.equal(car.siren,false);
  assert.equal(police.calls.length,0);
  assert.equal(sim.offence('gunfire',{witnessReport:true}),null);
  assert.equal(sim.offence('officerDown',{seen:true}),null);
  sim.crime(5);
  assert.equal(sim.stars,0);
  police.setNeverWanted(false);
  sim.elapsed+=15;
  police.update(.1);
  assert.equal(sim.stars,0);
  assert.equal(sim.offence('gunfire',{seen:true}),'seen');
  assert.ok(sim.stars>0);
});

test('only received reports open cases, anchored to the original scene after pursuit',()=>{
  const sim=alone(new Simulation(grid({roads:[]}))), police=sim.police;
  const at={x:120,z:140};
  assert.equal(sim.offence('killing',at),null);
  sim.offence('gunfire',{...at,seen:true});
  assert.deepEqual(police.cases,[]);
  assert.equal(sim.offence('killing',{...at,witnessReport:true}),'called');
  assert.equal(police.cases.length,0);
  sim.elapsed=10;
  police.update(.1);
  assert.equal(police.cases.length,1);
  assert.deepEqual(police.cases[0].units,['scene','homicide']);
  assert.equal(police.cases[0].x,at.x);
  sim.offence('killing',{...at,x:at.x+2,seen:true});
  assert.equal(police.cases.length,1);
  sim.offence('killing',{...at,collision:true,seen:true});
  assert.deepEqual(police.cases[1].units,['collision']);
  police.clear();
  assert.equal(police.cases.length,2);
  sim.elapsed=251;
  police.update(.1);
  assert.deepEqual(police.cases,[]);
});

function shopFixture(things = []) {
  const sim = alone(new Simulation(grid({roads:[],buildings:[box(6,45,10,10)]})));
  const plan = {place:{id:'shop',kind:'bodega'},name:'Shop',x:6,z:50,nx:-1,nz:0,tx:0,tz:1,width:10,depth:10,things};
  const view = {plan,floor:0,door:new ShopDoor(),actors:[]};
  const stand = (a,b) => {
    const [x,z] = roomPoint(plan,a,b);
    Object.assign(sim.player,{x,z,y:0,speed:0,velocityX:0,velocityZ:0});
    if (sim.room) Object.assign(sim.room,{a,b});
  };
  const enter = () => {
    sim.doorway=view;
    stand(0,.1);
    assert.ok(sim.enterRoom(plan));
  };
  const post = (a,b) => {
    const [x,z] = roomPoint(plan,a,b);
    const at = {x,z,y:0};
    sim.police.fieldOfficers.push({id:'door-patrol',...at,heading:Math.PI/2,post:{...at,unit:{activity:'patrol'}}});
  };
  return {sim,police:sim.police,view,stand,enter,post};
}

test('officers find an open spot when someone is standing beside the patrol car', () => {
  const sim=alone(new Simulation(grid({roads:[]})));
  const car=patrolAt(sim,0,25), walker={x:1.7,z:25,y:0};
  sim.setWalkers([],[walker]);
  assert.ok(sim.police._dismount(car));
  assert.equal(sim.police.officers.length,2);
  for(const officer of sim.police.officers)assert.ok(Math.hypot(officer.x-walker.x,officer.z-walker.z)>=.64);
});

test('one officer cuffs a stopped suspect while the partner covers the arrest', () => {
  const sim = alone(new Simulation(grid({ roads: [] }))), police = sim.police, p = sim.player;
  sim.heat = 1;
  assert.ok(police._dismount(patrolAt(sim, 2, 47)));
  const [near, partner] = police.officers;
  Object.assign(near, { x: p.x + 1.5, z: p.z, sees: true });
  Object.assign(partner, { x: p.x - 3, z: p.z, sees: true });
  police.report(); police.state = 'chase';
  police._officers(1 / 60);
  assert.equal(police.arrest,0,'closing from 1.5 m is not contact');
  assert.ok(until(sim,2,()=>police.arrest>.25)>0);
  assert.equal(police.gripOfficer,near);
  assert.ok(near.cuffing && !near.aiming);
  assert.ok(partner.aiming && !partner.cuffing);
  assert.equal(police.shots.length, 0);
});

test('an officer backs out of a dead end and approaches a suspect around the obstruction', () => {
  const buildings=[box(3,46,6,1),box(3,40,1,6),box(8,40,1,6)];
  const sim=alone(new Simulation(grid({roads:[],buildings}))), police=sim.police;
  const at={x:6,y:0,z:44};
  const officer=police._respondFromPost({id:'detour',...at,heading:0,post:{...at,unit:{activity:'patrol'}}});
  sim.heat=1;police.report();police.state='chase';
  let backedOut=false;
  for(let i=0;i<600;i++){
    police._officers(1/60);
    backedOut ||= officer.z<39.6;
    assert.equal(sim.isBlocked(officer.x,officer.z,.39),false);
  }
  assert.ok(backedOut,'the route first retreats to the opening');
  assert.ok(Math.hypot(officer.x-sim.player.x,officer.z-sim.player.z)<2,'the officer reaches the suspect');
});

test('what the police already know of adds up to six stars and no further', () => {
  const sim = alone(new Simulation(grid({ roads: [] })));
  assert.equal(sim.stars, 0);
  sim.crime(0.4); assert.equal(sim.stars, 1);
  sim.crime(1); assert.equal(sim.stars, 2);
  for (let i = 0; i < 9; i++) sim.crime(1);
  assert.equal(sim.heat, MAX_STARS); assert.equal(sim.stars, 6);
  assert.deepEqual(sim.police.lastKnown, { x: sim.player.x, z: sim.player.z }, 'a report says where the player is');
  assert.equal(sim.police.state, 'search');
});

test('out of sight, the stars hold until the search is given up, then all go at once', () => {
  const sim = alone(new Simulation(grid({ roads: [] })));
  sim.heat = 2;
  advance(sim, evadeTime(2) - 2);
  assert.equal(sim.heat, 2); assert.equal(sim.police.state, 'search'); assert.equal(sim.spotted, false);
  assert.ok(sim.police.evade > 0 && sim.police.evade < 3);
  advance(sim, 3);
  assert.equal(sim.heat, 0); assert.equal(sim.police.state, 'clear');
  assert.match(sim.notice, /lost the police/i);
  assert.ok(evadeTime(5) > evadeTime(1), 'more stars take longer to shake');
});

test('a patrol that sees the player starts a chase, and a wall between them ends it', () => {
  const sim = alone(new Simulation(grid({ roads: [], buildings: [box(-10, 70, 40, 10)] })));
  const patrol = patrolAt(sim, 6, 20);
  sim.heat = 1;
  advance(sim, 0.5);
  assert.equal(sim.police.state, 'chase'); assert.equal(sim.spotted, true); assert.equal(patrol._sees, true);
  // Behind the building.
  patrol.z = 100;
  sim.police.arrest = 0;
  advance(sim, 1);
  assert.equal(sim.police.state, 'chase', 'a moment out of sight is not yet an escape');
  advance(sim, 2);
  assert.equal(sim.police.state, 'search'); assert.equal(sim.spotted, false);
  const left = sim.police.evade;
  advance(sim, 4);
  assert.ok(sim.police.evade < left - 3, 'the clock runs while they search');
  // Seen again: the clock starts over.
  patrol.z = 20;
  advance(sim, 0.5);
  assert.equal(sim.police.state, 'chase');
  assert.equal(sim.police.evade, sim.police.evadeTotal);
});

test('searching units see only what is in front of them, unless it is close', () => {
  const sim = alone(new Simulation(grid({ roads: [] })));
  const patrol = patrolAt(sim, 6, 10, Math.PI);
  sim.heat = 1; sim.police.report();
  assert.equal(sim.police._look(), false, 'forty metres behind a searching patrol is unseen');
  patrol.angle = 0;
  assert.equal(sim.police._look(), true, 'in front of it is seen');
  patrol.angle = Math.PI; patrol.z = sim.player.z - SIGHT.close + 2;
  assert.equal(sim.police._look(), true, 'right behind it is noticed all the same');
  patrol.z = sim.player.z - SIGHT.search - 5; patrol.angle = 0;
  assert.equal(sim.police._look(), false, 'and too far off is not');
});

test('indoors nobody on the street can see the player', () => {
  const sim = alone(new Simulation(grid({ roads: [] })));
  patrolAt(sim, 6, 30);
  sim.heat = 1; sim.police.report();
  assert.equal(sim.police._look(), true);
  sim.room = {};
  assert.equal(sim.police._look(), false);
});

test('a visible suspect entering a shop is arrested only after an officer walks through the door', () => {
  const {sim,police,view,stand,enter,post} = shopFixture();
  sim.endingSeconds=4;
  stand(0,-1);post(0,-3);
  sim.crime(1);
  advance(sim,.12);
  assert.equal(police.state,'chase');
  enter();stand(0,5);
  assert.equal(police.searchRoom,view);
  advance(sim,.3);
  assert.equal(police.arrest,0);
  assert.ok(!sim.ending);
  assert.ok(until(sim,12,()=>Boolean(sim.ending))>=0,'an officer reaches the player and makes the arrest');
  assert.ok(police.officers.some(officer=>officer.room===view && roomLocal(view.plan,officer.x,officer.z).b>2));
  assert.equal(sim.ending.kind,'busted');
  assert.notEqual(view.door.angle,0,'the officer pushes the shop door');
});

test('existing patrols search an alarmed shop anonymously and leave when the search expires', () => {
  const {sim,police,view,stand,enter} = shopFixture();
  const car=patrolAt(sim,-2,49,0), distant=patrolAt(sim,-85,51,0);
  enter();stand(3,6);
  sim.offence('robbery',{seen:true,identified:false});
  // Ambient units that stream into the area after the report keep their rounds.
  const late=patrolAt(sim,-1,57,0);distant.x=-4;
  assert.ok(until(sim,12,()=>police.officers.some(officer=>officer.room===view && roomLocal(view.plan,officer.x,officer.z).b>3))>=0);
  assert.ok(car._crewOut);
  assert.ok(!late._crewOut && !distant._crewOut);
  assert.equal(patrols(sim).length,3);
  assert.equal(police.state,'search');
  assert.equal(police.arrest,0);
  assert.ok(until(sim,45,()=>!police.officers.length)>=0,'the officers leave through the door and return to their car');
  assert.equal(police.state,'clear');
});

test('a replacement patrol reaches a mid-block shop and both officers pass the threshold',()=>{
  const sim=alone(new Simulation(grid({buildings:[box(6,45,10,10)]})));
  const {police}=sim;
  const plan={place:{id:'shop',kind:'bodega'},name:'Shop',x:6,z:50,nx:-1,nz:0,tx:0,tz:1,width:10,depth:10,things:[]};
  const view=sim.doorway={plan,floor:0,door:new ShopDoor(),actors:[]};
  sim.moves=true;
  const car=patrolAt(sim,-2,49);
  Object.assign(sim.player,{x:6.1,y:0,z:50});
  assert.ok(sim.enterRoom(plan));
  Object.assign(sim.room,{a:-2,b:6});
  Object.assign(sim.player,{x:12,y:0,z:48});
  sim.offence('robbery',{seen:true,identified:false});
  assert.ok(until(sim,7,()=>police.officers.some(o=>o.room===view && o.x>8))>1);
  for(const o of [...police.officers])police.hitByShot(o,'head');
  assert.equal(police.downOfficers.length,2);
  assert.equal(police.searchRoom,view);
  const seenOutside=new Set();
  assert.ok(until(sim,48,()=>{
    for(const o of police.officers)if(o.x<5)seenOutside.add(o.id);
    return police.officers.filter(o=>o.room===view && o.x>7.4).length>=2;
  })>2);
  assert.ok(car.siren && car.parked);
  assert.ok(police.officers.filter(o=>o.room===view).every(o=>o.carId!==car.id && seenOutside.has(o.id)));
  assert.equal(police.downOfficers.length,2);
  assert.equal(police.state,'chase');
});

test('reopening the same store preserves the search and the positions of people already there',()=>{
  const {sim,police,view,post,enter,stand}=shopFixture();
  post(0,-4);enter();stand(3,6);
  sim.offence('robbery',{seen:true,identified:false});
  assert.ok(until(sim,6,()=>police.officers.some(o=>o.room===view))>.8);
  const o=police.officers[0],point=[o.x,o.z];
  sim.room=null;police.roomChanged();
  const refreshed=sim.doorway={...view,plan:{...view.plan}};
  stand(0,.1);assert.ok(sim.enterRoom(refreshed.plan));
  assert.equal(police.searchRoom,refreshed);
  assert.equal(o.room,refreshed);
  assert.deepEqual([o.x,o.z],point);
  assert.equal(police.officers.length,1);
});

test('an officer searches around shelves before opening fire at a suspect indoors', () => {
  const shelf = {a:0,b:3,w:5,d:1,y:0,h:2.1,solid:true};
  const {sim,police,view,stand,enter,post} = shopFixture([shelf]);
  post(0,-2.5);enter();stand(0,6);
  sim.heat=3;police.report(view.plan,true,true,'walk',view);
  advance(sim,1.5);
  assert.ok(police.officers.some(officer=>officer.room===view));
  assert.equal(police.shotsFired,0,'the shelf blocks the shot');
  assert.equal(sim.health,100);
  police._random=()=>0;
  assert.ok(until(sim,16,()=>sim.health<100)>=0,'the officer clears the aisle and gets a shot');
  assert.equal(view.gunfireAt,police.shots.at(-1).at);
  const officer=police.officers[0];
  assert.equal(officer.room,view);
  const local=roomLocal(view.plan,officer.x,officer.z);
  assert.ok(Math.abs(local.a)>2.5 || local.b>3.5,'the officer goes around the shelf');
});

test('a radio call directs an existing patrol and a repeated call cannot pull cars into view',()=>{
  const sim=new Simulation(grid()),police=sim.police;
  const initial=new Set(patrols(sim)),point=sim.player;
  const range=car=>Math.hypot(car.x-point.x,car.z-point.z);
  const nearest=[...initial].sort((a,b)=>range(a)-range(b))[0];
  sim.crime(1);
  advance(sim,.2);
  assert.deepEqual(patrols(sim).filter(car=>car.siren),[nearest]);
  sim.heat=5;
  const known=new Set(initial);
  let previous=0;
  for(let i=0;i<900;i++){
    if(i%10===0)police.report(point);
    sim.step({},1/60);
    for(const car of patrols(sim))if(!known.has(car)){
      assert.ok(range(car)>219,'the first visible sample is on an inbound lane, far from the street corner');
      assert.ok(car._edge);
      assert.ok(sim.elapsed-previous>2);
      previous=sim.elapsed;known.add(car);
    }
  }
  assert.ok(known.size>initial.size);
  assert.equal(patrols(sim).filter(c=>c.unit==='esu').length,1);
});

test('a block without cars waits for an inbound unit, even if the crime is repeated',()=>{
  const sim=alone(new Simulation(grid()));sim.cars=[];
  sim.crime(3);
  advance(sim,1);sim.crime(3);advance(sim,1.35);
  assert.equal(patrols(sim).length,0);
  advance(sim,.3);
  assert.equal(patrols(sim).length,1);
  assert.ok(patrols(sim)[0].siren);
  assert.equal(sim.police.officers.length,0);
});

test('more stars bring more patrol cars, and they go home when it is over', () => {
  const sim = new Simulation(grid());
  const before = patrols(sim).length;
  sim.heat = 5;
  sim.room = {};
  // Hidden indoors, so that nothing ends the chase early; walking is the room's business.
  sim._walk = () => {};
  const original=[...patrols(sim)];
  advance(sim, 2);
  assert.equal(patrols(sim).filter(c=>c.siren).length,1,'the nearest patrol answers first');
  assert.ok(original.includes(patrols(sim).find(c=>c.siren)));
  assert.equal(patrols(sim).length,before);
  advance(sim,10);
  assert.ok(patrols(sim).length<8,'backup is still arriving after twelve seconds');
  advance(sim,7);
  assert.equal(patrols(sim).filter(c=>c.siren).length,8,'eight cars eventually answer five stars');
  assert.ok(patrols(sim).length > before);
  assert.ok(patrols(sim).every(car => car.siren || car.parked));
  sim.heat = 0;
  advance(sim, 3);
  assert.equal(sim.police.state, 'clear');
  assert.ok(patrols(sim).filter(car => car._dispatched).length < 8, 'cars sent for the chase leave once out of view');
  assert.ok(patrols(sim).every(car => !car.siren));
});

test('patrols drive to the player, the crew get out, and standing still is an arrest', () => {
  const sim = new Simulation(grid());
  sim.cash = 500;
  sim.crime(1);
  const start = { x: sim.player.x, z: sim.player.z };
  let officers = 0, nearest = Infinity;
  const took = until(sim, 90, () => {
    officers = Math.max(officers, sim.police.officers.length);
    for (const car of patrols(sim)) nearest = Math.min(nearest, Math.hypot(car.x - start.x, car.z - start.z));
    return /Busted/.test(sim.notice);
  });
  assert.ok(nearest < 25, `a patrol came to the player: ${nearest.toFixed(0)} m`);
  assert.ok(officers >= 2, 'its crew got out');
  assert.ok(took > 0, 'and made the arrest');
  assert.equal(sim.heat, 0); assert.equal(sim.police.state, 'clear'); assert.equal(sim.police.officers.length, 0);
  assert.equal(sim.cash, 0, 'arrest takes all carried cash');
});

test('at three stars the officers open fire and a helicopter comes', () => {
  const sim = new Simulation(grid());
  sim.heat = 3;
  let shots = 0, hurt = false, helicopter = false, seenFromAbove = false;
  until(sim, 80, () => {
    shots = sim.police.shotsFired; hurt ||= sim.health < 100;
    helicopter ||= Boolean(sim.police.helicopter); seenFromAbove ||= Boolean(sim.police.helicopter?.sees);
    return /Shot by the police/.test(sim.notice);
  });
  assert.ok(helicopter, 'a helicopter was sent');
  assert.ok(seenFromAbove, 'and found the player in the open');
  assert.ok(shots > 3, `shots fired: ${shots}`);
  assert.ok(hurt, 'some of them hit');
  assert.match(sim.notice, /Shot by the police/);
  assert.equal(sim.heat, 0); assert.equal(sim.health, 100);
});

test('no helicopter below three stars', () => {
  const sim = new Simulation(grid());
  sim.heat = HELICOPTER.stars - 1; sim.room = {}; sim._walk = () => {};
  advance(sim, 6);
  assert.equal(sim.police.helicopter, null);
  sim.heat = HELICOPTER.stars;
  advance(sim, 1);
  assert.ok(sim.police.helicopter);
  sim.heat = 0;
  advance(sim, 30);
  assert.equal(sim.police.helicopter, null, 'it leaves when the search is over');
});

test('from two stars a patrol rams the car it is chasing', () => {
  const sim = alone(drivingCity(grid()));
  sim.interact();
  assert.equal(sim.player.mode, 'drive');
  const car = sim.vehicle, edge = sim._nearestEdge(car.x, car.z + 60).edge;
  const patrol = sim._makeCar('patrol-ram', 'police', { x: car.x, z: car.z - 45 }, 0, edge);
  sim.cars.push(patrol);
  sim.heat = 2;
  let closest = Infinity, health = 100;
  until(sim, 12, () => { closest = Math.min(closest, Math.hypot(patrol.x - car.x, patrol.z - car.z)); health = Math.min(health, sim.health); return health < 100 || /Busted/.test(sim.notice); }, { forward: 0.25 });
  assert.ok(closest < 5, `the patrol closed to ${closest.toFixed(1)} m`);
  assert.ok(health < 100, 'and hit the car');
});

test('punching an officer is a crime, and enough of it puts them down', () => {
  const sim = alone(new Simulation(grid({ roads: [] })));
  const patrol = patrolAt(sim, 6, 60);
  sim.heat = 1; sim.police.report();
  assert.equal(sim.police._dismount(patrol), true);
  const officer = sim.police.officers[0];
  Object.assign(officer, { x: sim.player.x, z: sim.player.z + 1.2 });
  const heat = sim.heat;
  assert.equal(sim.police.strike(sim.player.x, sim.player.z, Math.PI), false, 'a swing the other way misses');
  assert.equal(sim.police.strike(sim.player.x, sim.player.z, 0), true);
  assert.ok(sim.heat > heat);
  sim.police.strike(sim.player.x, sim.player.z, 0); sim.police.strike(sim.player.x, sim.player.z, 0);
  assert.equal(sim.police.officers.length, 1, 'three punches and the officer is down');
  assert.ok(sim.stars >= 3);
});

test('when the chase is over the officers walk back to their car and it drives on', () => {
  const sim = alone(new Simulation(grid()));
  const edge = sim._nearestEdge(0, 150).edge;
  const patrol = sim._makeCar('patrol-0', 'police', sim._lanePoint(edge, 0.5), edge.angle, edge);
  sim.cars.push(patrol);
  sim.heat = 1; sim.police.report();
  assert.equal(sim.police._dismount(patrol), true);
  assert.equal(patrol._crewOut, true);
  const where = { x: patrol.x, z: patrol.z };
  advance(sim, 1);
  assert.deepEqual({ x: patrol.x, z: patrol.z }, where, 'the car stands while its crew are out');
  sim.heat = 0;
  advance(sim, 6);
  assert.equal(sim.police.officers.length, 0);
  assert.equal(patrol._crewOut, false);
  advance(sim, 4);
  assert.ok(Math.hypot(patrol.x - where.x, patrol.z - where.z) > 5, 'and then moves off');
});

test('a pedestrian collision is only reported by witnesses on that road level', () => {
  const sim = alone(new Simulation(grid()));
  const event = { x: 5, y: 8, z: 50 };
  const patrol = sim._makeCar('witness', 'police', { x: 6, z: 50 }, 0);
  patrol.y = 1;
  sim.cars = [patrol];
  const pedestrian = { x: 7, y: 1, z: 50, state: 'walk' };
  sim.setWalkers([], [pedestrian]);
  sim.police._random = () => 0;
  assert.equal(sim.offence('runDown', event), null);
  pedestrian.y = 8;
  assert.equal(sim.offence('runDown', event), 'called');
  patrol.y = 8;
  assert.equal(sim.offence('runDown', event), 'seen');
});

test('a crime nobody saw never happened, and one somebody saw counts when their call gets through', () => {
  const sim = alone(new Simulation(grid())); sim.cars = [];
  assert.equal(sim.offence('assault'), null); assert.equal(sim.heat, 0); assert.equal(sim.police.state, 'clear');
  // Somebody across the street, who always calls.
  sim.setWalkers([], [{ x: 16, z: 50, state: 'walk' }]); sim.police._random = () => 0;
  assert.equal(sim.witnesses(6, 50, 26), 1); assert.equal(sim.witnesses(6, 50, 8), 0);
  assert.equal(sim.offence('assault', { x: 6, z: 50 }), 'called');
  assert.equal(sim.heat, 0, 'not yet'); assert.equal(sim.police.calls.length, 1);
  advance(sim, 5); assert.equal(sim.stars, 1); assert.equal(sim.police.state, 'search');
  assert.deepEqual(sim.police.lastKnown, { x: 6, z: 50 }, 'they are sent to where it happened');
  // Someone lying in the street tells nobody.
  sim.heat = 0; sim.police.clear(); sim.setWalkers([], [{ x: 16, z: 50, state: 'down' }]);
  assert.equal(sim.offence('assault', { x: 6, z: 50 }), null);
});

test('a witness on the street makes the call where they can be stopped, and it only counts if they finish', () => {
  const sim = alone(new Simulation(grid())); sim.cars = [];
  const witness = { x: 16, z: 50, state: 'walk' };
  sim.setWalkers([], [witness]); sim.police._random = () => 0;
  // The street hands over whoever is placed to report it (crowd.js).
  let asked = 0;
  sim.callIn = () => { asked++; witness.calling = { active: false, done: false, dropped: false }; return witness; };
  assert.equal(sim.offence('assault', { x: 6, z: 50 }), 'called'); assert.equal(asked, 1);
  // Nothing comes of it while they are getting clear and getting their phone out.
  advance(sim, 12); assert.equal(sim.heat, 0); assert.equal(sim.police.calls.length, 1);
  witness.calling.active = true; advance(sim, 1); assert.equal(sim.heat, 0);
  witness.calling.done = true; advance(sim, .2);
  assert.equal(sim.stars, 1); assert.equal(sim.police.state, 'search'); assert.equal(sim.police.calls.length, 0);
  assert.deepEqual(sim.police.lastKnown, { x: 6, z: 50 });
  // Stopped before they have said it, with nobody else about to take it up: it never happened.
  sim.heat = 0; sim.police.clear();
  assert.equal(sim.offence('assault', { x: 6, z: 50 }), 'called');
  witness.calling.dropped = true; advance(sim, 1);
  assert.equal(sim.heat, 0); assert.equal(sim.police.calls.length, 0); assert.equal(asked, 2);
  // Left alone and lost sight of, they make the call from wherever they got to.
  assert.equal(sim.offence('assault', { x: 6, z: 50 }), 'called');
  advance(sim, 20); assert.equal(sim.heat, 0);
  advance(sim, 8); assert.equal(sim.stars, 1);
  // Indoors, or with nobody on the street placed to do it, the call is simply made as before.
  sim.heat = 0; sim.police.clear(); sim.callIn = () => null;
  assert.equal(sim.offence('assault', { x: 6, z: 50 }), 'called');
  advance(sim, 9.5); assert.equal(sim.stars, 1);
});

test('a nearby witness behind a wall cannot see theft but can report hearing shots',()=>{
  const sim=alone(new Simulation(grid({roads:[],buildings:[box(9,46,1,8)]})));
  sim.cars=[];sim.police._random=()=>0;
  const p=sim.player, witness={x:p.x+6,y:p.y,z:p.z,state:'walk'};
  sim.setWalkers([],[witness]);
  assert.equal(sim.offence('theft'),null);
  assert.equal(sim.offence('gunfire'),'called');
  assert.equal(sim.offence('gunfire'),'called');assert.equal(sim.police.calls.length,1);
  const patrol=patrolAt(sim,p.x,p.z-6,0);
  // The report was anonymous and the patrol later arrived near an unarmed player.
  advance(sim,5);
  assert.equal(sim.stars,1);assert.equal(sim.police.state,'search');assert.equal(sim.police.known,null);
  assert.equal(patrol._sees,false);
  p.armed=true;advance(sim,.3);assert.equal(sim.police.state,'chase');
});

test('a delayed report remembers the vehicle at the scene instead of the player’s current ride',()=>{
  const sim=alone(new Simulation(grid({roads:[]})));
  sim.police._random=()=>0;
  Object.assign(sim.player,{mode:'drive',vehicleId:'witnessed-car'});
  assert.equal(sim.offence('theft',{x:11,z:72,witnessReport:true}),'called');
  Object.assign(sim.player,{mode:'walk',vehicleId:null,x:40});
  advance(sim,5);
  assert.equal(sim.police.known,'witnessed-car');
  assert.deepEqual(sim.police.lastKnown,{x:11,z:72});
});

test('crash severity, fault and repeated warnings determine whether a traffic incident earns a star',()=>{
  const sim=alone(new Simulation(grid({roads:[]}))), p=sim.player;
  sim.cars=[];patrolAt(sim,p.x,p.z-5,0);
  function impact(speed,kind,atFault=true){sim._impactCooldown=0;sim._impact(speed,kind,p,atFault);}
  impact(6,'police'); impact(24,'vehicle',false);assert.equal(sim.stars,0);
  impact(11,'vehicle');assert.equal(sim.stars,0);assert.ok(sim.police.warningHeat>0);
  advance(sim,17);impact(11,'vehicle');assert.equal(sim.stars,0,'an old warning expires');
  impact(11,'vehicle');assert.equal(sim.stars,1);
  sim.heat=0;sim.police.clear();impact(21,'vehicle');assert.equal(sim.stars,1,'a single reported hard collision counts');
});

test('a brief run during a one-star chase does not immediately add a second star',()=>{
  const sim=alone(new Simulation(grid({roads:[]})));
  sim.crime(1);sim.police._look=()=>true;
  let speed=6;sim.police._playerSpeed=()=>speed;
  advance(sim,4);assert.equal(sim.stars,1);
  speed=0;advance(sim,1);
  speed=6;advance(sim,7);assert.equal(sim.stars,1);
  advance(sim,1.1);assert.equal(sim.stars,2);
});

test('a clerk’s delayed theft report sends existing patrols to the shop',()=>{
  const sim=alone(new Simulation(grid()));sim.cars=[];sim.police._random=()=>0;
  assert.equal(sim.offence('theft',{x:56,z:62,witnessReport:true,localResponse:true}),'called');
  assert.equal(sim.stars,0);advance(sim,5);
  assert.equal(sim.stars,1);assert.deepEqual(sim.police.lastKnown,{x:56,z:62});
  advance(sim,7);
  assert.equal(patrols(sim).length,0);
  assert.equal(sim.police.officers.length,0);
});

test('a store alarm can alert a posted officer without spawning reinforcements after exit',()=>{
  const sim=alone(new Simulation(grid())), p=sim.player, police=sim.police;
  const door={x:p.x,z:p.z}, post={x:door.x,z:door.z+12,unit:{activity:'patrol'}};
  const actor={id:'existing-patrol',unit:'patrol',post,x:post.x,y:p.y,z:post.z,heading:Math.PI};
  police.fieldOfficers.push(actor);
  sim.room=door;
  assert.equal(sim.offence('robbery',{seen:true}),'seen');
  assert.deepEqual(police.lastKnown,door);
  assert.equal(police.officers[0]?.fieldActor,actor);
  police._dispatch();assert.equal(patrols(sim).length,0);
  sim.room=null;
  sim.offence('brandish',{seen:true});
  advance(sim,8);
  assert.equal(patrols(sim).length,0);
  assert.ok(police.officers.every(officer=>officer.id===actor.id));
  sim.offence('gunfire',{seen:true});
  advance(sim,3);
  assert.ok(patrols(sim).some(car=>car._dispatched),'a separate street crime can call for reinforcements');
});

test('a crime brings a level of its own, and it takes many victims or the police themselves to go higher', () => {
  const fresh = () => { const sim = alone(new Simulation(grid())); sim.cars = []; return sim; };
  const charge = (sim, kind, times, options = {}) => { for (let i = 0; i < times; i++) sim.offence(kind, { seen: true, ...options }); return sim.stars; };
  let sim = fresh();
  assert.equal(charge(sim, 'redLight', 12), 1); assert.equal(charge(sim, 'collision', 12), 1);
  assert.equal(charge(sim, 'theft', 12), 1); assert.equal(charge(sim, 'carjack', 12), 1, 'stealing all night is one star');
  // People hurt: the fifth is a second star, the twentieth a third, and a massacre is four.
  assert.equal(charge(sim, 'assault', 4), 1); assert.equal(charge(sim, 'assault', 1), 2);
  assert.equal(charge(sim, 'runDown', 14), 2); assert.equal(charge(sim, 'killing', 1), 3);
  assert.equal(charge(sim, 'killing', 19), 3); assert.equal(charge(sim, 'killing', 1), 4); assert.equal(charge(sim, 'killing', 30), 4);
  // In front of the police a shot is two stars, and so is one death. Neither is three.
  sim = fresh();
  assert.equal(charge(sim, 'gunfire', 12), 2); assert.equal(charge(sim, 'killing', 1), 2);
  // An unarmed robbery is one star and one at gunpoint two.
  sim = fresh();
  assert.equal(charge(sim, 'robbery', 3), 1); assert.equal(charge(sim, 'robbery', 1, { weapon: true }), 2);
  // The police themselves: a ram, then a fourth ram; a punch, then a round; then officers down.
  sim = fresh();
  assert.equal(charge(sim, 'ramPatrol', 3), 1); assert.equal(charge(sim, 'ramPatrol', 1), 2); assert.equal(charge(sim, 'ramPatrol', 9), 2);
  assert.equal(charge(sim, 'hitOfficer', 6), 2); assert.equal(charge(sim, 'hitOfficer', 1, { weapon: true }), 3);
  sim = fresh();
  assert.equal(charge(sim, 'officerDown', 1), 3, 'one officer down is three stars, not four');
  assert.equal(charge(sim, 'officerDown', 2), 3); assert.equal(charge(sim, 'officerDown', 1), 4);
  assert.equal(charge(sim, 'officerDown', 5), 4); assert.equal(charge(sim, 'officerDown', 1), 5);
  assert.equal(charge(sim, 'officerDown', 9), 5); assert.equal(charge(sim, 'officerDown', 1), 6); assert.equal(charge(sim, 'officerDown', 5), 6);
  for (const [kind, spec] of Object.entries(OFFENCES)) assert.ok((spec.minor ? spec.weight > 0 && spec.weight < 1 : spec.stars >= 1 && spec.stars <= 3) && (spec.certain || kind === 'redLight' || (spec.reach > 0 && spec.call > 0 && spec.call < 1)), kind);
});

test('called in, a shooting with one dead is one star; the same in front of a patrol is two', () => {
  assert.equal(starsFor('gunfire'), 1); assert.equal(starsFor('killing', { victims: 1 }), 1);
  assert.equal(starsFor('gunfire', { direct: true }), 2); assert.equal(starsFor('killing', { direct: true, victims: 1 }), 2);
  assert.equal(starsFor('hitOfficer'), 2); assert.equal(starsFor('hitOfficer', { armed: true }), 3);
  assert.equal(starsFor('officerDown', { fallen: 20 }), MAX_STARS);
  assert.throws(() => starsFor('jaywalking'));
  // Somebody who heard the shots calls: the police come for an unknown suspect, and the stars say so.
  const sim = alone(new Simulation(grid())); sim.cars = [];
  assert.equal(sim.police.status, 'clear');
  assert.equal(sim.offence('gunfire', { witnessReport: true, identified: false }), 'called');
  assert.equal(sim.stars, 0); assert.equal(sim.police.status, 'reported');
  advance(sim, 10);
  assert.equal(sim.stars, 1); assert.equal(sim.police.status, 'unknown');
  assert.deepEqual(sim.police.clues, [], 'nobody saw who it was');
});

test('the stars show where a pursuit stands: wanted, in pursuit, sight lost, then heat', () => {
  const sim = alone(new Simulation(grid({ roads: [], buildings: [box(-10, 70, 40, 10)] }))), police = sim.police;
  sim.appearance = () => ({ outfit: 'red jacket', face: 'cap' });
  assert.equal(sim.offence('theft', { witnessReport: true }), 'called');
  advance(sim, 10);
  assert.equal(sim.stars, 1); assert.equal(police.status, 'wanted', 'they have a description and have not seen the player');
  assert.deepEqual(police.clues, ['outfit', 'face']);
  const patrol = patrolAt(sim, 6, 20);
  advance(sim, 0.5);
  assert.equal(police.status, 'pursuit');
  patrol.z = 100; police.arrest = 0;
  advance(sim, 3.5);
  assert.equal(police.status, 'lost');
  // Given up: no stars to run from, but round here they still know what to look for.
  sim.cars = sim.cars.filter(car => car !== patrol);
  advance(sim, evadeTime(1) + 1);
  assert.equal(sim.stars, 0); assert.equal(police.state, 'clear'); assert.equal(police.status, 'heat');
  assert.equal(police.shownStars, 1); assert.ok(police.hot.radius > 100);
  assert.match(sim.notice, /lost the police/i);
  // Changed clothes and a new look leave nothing to know the player by.
  sim.appearance = () => ({ outfit: 'grey coat', face: 'bare' });
  assert.deepEqual(police.clues, []);
  patrolAt(sim, 6, 20);
  advance(sim, 2);
  assert.equal(sim.stars, 0, 'a patrol looks straight at them and drives on');
  // The same clothes again and the patrol knows them: the pursuit is back at the stars it had.
  sim.appearance = () => ({ outfit: 'red jacket', face: 'bare' });
  assert.deepEqual(police.clues, ['outfit']);
  advance(sim, 1);
  assert.equal(sim.stars, 1); assert.equal(police.hot, null); assert.equal(police.status, 'pursuit');
  assert.match(sim.notice, /recognised your clothes/i);
});

test('heat dies down in time, comes back with any new crime there, and six stars are never shaken', () => {
  const sim = alone(new Simulation(grid({ roads: [] }))), police = sim.police;
  sim.heat = 2;
  advance(sim, evadeTime(2) + 1);
  assert.equal(police.status, 'heat'); assert.equal(police.shownStars, 2);
  // A theft where they are still looking brings back both stars.
  sim.offence('theft', { seen: true });
  assert.equal(sim.stars, 2); assert.equal(police.hot, null);
  advance(sim, evadeTime(2) + 1);
  assert.equal(police.status, 'heat');
  advance(sim, 75 + 45 * 2 + 1);
  assert.equal(police.status, 'clear'); assert.equal(police.hot, null);
  assert.match(sim.notice, /heat has died down/i);
  // Six stars: the search has no end.
  assert.equal(evadeTime(MAX_STARS), Infinity);
  sim.heat = 6;
  advance(sim, 150);
  assert.equal(sim.stars, 6); assert.notEqual(police.state, 'clear'); assert.equal(police.hot, null);
});

test('an officer can be greeted, warns at a taunt and stops at a second, and at one star can be talked round once', () => {
  const sim = alone(new Simulation(grid({ roads: [] }))), police = sim.police, officer = { x: sim.player.x + 2, z: sim.player.z };
  assert.equal(police.social(officer, 'greet').result, 'greets');
  assert.equal(police.social(officer, 'taunt').result, 'warns'); assert.equal(sim.stars, 0);
  assert.equal(police.social(officer, 'taunt').result, 'stops'); assert.equal(sim.stars, 1);
  const said = police.social(officer, 'defuse');
  assert.equal(said.result, 'letsGo'); assert.ok(said.line.length > 5);
  assert.equal(sim.stars, 0); assert.equal(police.state, 'clear'); assert.equal(police.hot, null);
  // Inside five minutes a second stop is not talked away, and provoking the officer is resisting.
  sim.heat = 1; police.update(.1);
  assert.equal(police.social(officer, 'defuse').result, 'refuses'); assert.equal(sim.stars, 1);
  assert.equal(police.social(officer, 'provoke').result, 'escalates'); assert.equal(sim.stars, 2);
  assert.equal(police.social(officer, 'defuse').result, 'ignores', 'from two stars they are past talking');
  // Somebody was hurt: no.
  const violent = alone(new Simulation(grid({ roads: [] })));
  violent.offence('assault', { seen: true });
  assert.equal(violent.stars, 1); assert.equal(violent.police.social(officer, 'defuse').result, 'refuses');
  // A gun in hand, or an officer who is down, and nothing is said.
  const armed = alone(new Simulation(grid({ roads: [] }))); armed.player.armed = true;
  assert.equal(armed.police.social(officer, 'greet').result, 'ignores');
  assert.equal(sim.police.social({ ...officer, dead: true }, 'greet').result, 'ignores');
});

test('four stars that go on with officers down become five', () => {
  const sim = alone(new Simulation(grid({ roads: [] }))), police = sim.police;
  sim.heat = 4;
  advance(sim, 10);
  police.fallen = 4;
  for (let i = 0; i < 239 * 4; i++) { police.evade = 60; police.update(.25); }
  assert.equal(sim.stars, 4);
  for (let i = 0; i < 8; i++) { police.evade = 60; police.update(.25); }
  assert.equal(sim.stars, 5);
});

test('a patrol that can see it needs nobody to call', () => {
  const sim = alone(new Simulation(grid()));
  const patrol=patrolAt(sim,6,80);
  assert.equal(sim.offence('glass',{x:6,z:50}),null,'a patrol facing away misses it');
  patrol.angle=Math.PI;
  assert.equal(sim.offence('glass', { x: 6, z: 50 }), 'seen'); assert.equal(sim.stars, 1);
  const far = alone(new Simulation(grid())); patrolAt(far, 6, 250);
  assert.equal(far.offence('glass', { x: 6, z: 50 }), null); assert.equal(far.heat, 0);
});

test('the police are slow to know somebody who has changed what they are in', () => {
  const sim = alone(new Simulation(grid()));
  const patrol = patrolAt(sim, 6, 10, 0);
  sim.heat = 1; sim.police.report(); sim.police.known = 'car-they-saw';
  assert.equal(sim.police._look(), false, 'forty metres off, on foot, they were looking for a car');
  sim.police.known = sim.police._ride();
  assert.equal(sim.police._look(), true);
  sim.police.known = 'car-they-saw'; patrol.z = 50 - SIGHT.changed + 4;
  assert.equal(sim.police._look(), true, 'close enough, they know the face');
});

test('an officer\'s shot is a short-range thing, and worse at anything moving', () => {
  assert.ok(hitChance(9, 0, false) > .45 && hitChance(9, 0, false) < .55);
  assert.ok(hitChance(30, 0, false) < .2); assert.ok(hitChance(45, 0, false) < .13);
  assert.ok(hitChance(15, 8, false) < hitChance(15, 0, false) * .4, 'running');
  assert.ok(hitChance(15, 15, true) < .1, 'driving');
  assert.ok(hitChance(9, 0, false, 1) < hitChance(9, 0, false) * .5, 'a hurried shot');
  for (let away = 0; away < 60; away += 3) assert.ok(hitChance(away + 3, 0, false) < hitChance(away, 0, false));
  // Nobody fires the moment they see somebody: the gun has to come up first.
  const sim = alone(new Simulation(grid())); sim.cars = [];
  sim.heat = 3; sim.police.report(); sim.police.state = 'chase';
  sim.police.officers.push({ id: 'o', carId: null, x: 6, z: 58, y: 0, angle: Math.PI, speed: 0, health: 100, phase: 0, stride: 0, fire: 0, sees: true, aiming: false, returning: false, goal: null, side: 1, dodge: 0 });
  sim.police._seen = true;
  for (let i = 0; i < 30; i++) sim.police._officers(1 / 60);
  assert.equal(sim.police.shotsFired, 0, 'half a second in');
  for (let i = 0; i < 240; i++) sim.police._officers(1 / 60);
  assert.ok(sim.police.shotsFired > 0, 'and then they do');
});

test('a death or an arrest is watched before what follows it', () => {
  const sim = alone(new Simulation(grid())); sim.cars = []; sim.endingSeconds = 1; sim.cash = 500;
  sim.hurt(500, 'police');
  advance(sim, .1);
  assert.equal(sim.ending.kind, 'wasted'); assert.equal(sim.health, 0); assert.equal(sim.cash, 0); assert.match(sim.ending.line, /Lost \$500 in cash/);
  const at = { x: sim.player.x, z: sim.player.z };
  advance(sim, .5, { moveX: 1, moveZ: 1, run: true });
  assert.ok(Math.hypot(sim.player.x - at.x, sim.player.z - at.z) < .2, 'nobody is at the controls');
  assert.equal(sim.fight(), false); assert.equal(sim.interact(), false);
  advance(sim, .6);
  assert.equal(sim.ending, null); assert.equal(sim.health, 100); assert.equal(sim.cash, 0);
  // Arrested.
  sim.cash = 127.45;
  sim.heat = 1; sim.police.report();
  sim.police.officers.push({ id: 'o', carId: null, x: sim.player.x + 1, z: sim.player.z, y: 0, angle: 0, speed: 0, health: 100, phase: 0, stride: 0, fire: 9, sees: true, aiming: false, returning: false, goal: null, side: 1, dodge: 0 });
  assert.ok(until(sim,4,()=>sim.ending)>1.9);
  assert.equal(sim.ending?.kind, 'busted'); assert.equal(sim.cash, 0); assert.match(sim.ending.line, /seized \$127.45 in cash/);
  advance(sim, 1.1);
  assert.equal(sim.ending, null); assert.equal(sim.heat, 0); assert.equal(sim.cash, 0);
});

test('a car driven into is dented and shoved off its line, and its driver goes on after a while', () => {
  const sim = alone(drivingCity(grid())); sim.interact();
  const car = sim.cars.find(item => item.controlled);
  assert.ok(car, 'driving');
  sim.cars = [car];
  Object.assign(car, { x: 0, z: 0, angle: 0 }); car.speed = 16; car.velocityX = 0; car.velocityZ = 16; Object.assign(sim.player, { x: 0, z: 0 });
  const other = sim._makeCar('struck', 'sedan', { x: .5, z: 6 }, Math.PI / 2); other.parked = false; other._edge = sim._graph.edges[0]; other.speed = 0;
  sim.cars.push(other);
  const at = { x: other.x, z: other.z };
  until(sim, 2, () => other.damage > 0, { forward: 1 });
  assert.ok(other.damage > .2 && other._loose > 0, `dented ${other.damage}`);
  advance(sim, 1.5);
  assert.ok(Math.hypot(other.x - at.x, other.z - at.z) > 1.5, 'it was moved');
  assert.ok(other._shoved);
});

test('a specialist crew joins a high wanted level and keeps its assignment when leaving its car',()=>{
  const sim=alone(new Simulation(grid()));
  sim.heat=4;
  for(let i=0;i<8;i++)sim.police._dispatch();
  const units=patrols(sim).filter(car=>car.unit==='esu');
  assert.equal(units.length,1);
  const car=units[0];
  assert.equal(car.shape,'van');
  Object.assign(car,{x:2,z:47,speed:0});
  assert.ok(sim.police._dismount(car));
  assert.deepEqual(sim.police.officers.map(officer=>officer.unit),['esu','esu']);
});

test('a street-post officer personally responds to a witnessed offence or a punch',()=>{
  for(const direct of [false,true]){
    const sim=alone(new Simulation(grid({roads:[]}))), p=sim.player, police=sim.police;
    const post={x:p.x,z:p.z+(direct?1.2:12),unit:{activity:'patrol'}};
    const actor={id:'neighborhood-patrol',unit:'patrol',post,x:post.x,y:p.y,z:post.z,heading:Math.PI};
    police.fieldOfficers.push(actor);
    if(direct){
      const passerby={...actor,id:'other-officer',z:p.z+.9};police.fieldOfficers.push(passerby);
      assert.ok(police.strike(p.x,p.z,0,1,p.y,false,actor,'reelLeft'));
      assert.equal(police.officers[0].fieldActor,actor);
      const witness=police.officers.find(other=>other.fieldActor===passerby);
      assert.ok(witness && !witness.reaction,'the nearer officer witnesses the hit');
    }
    else assert.equal(sim.offence('assault',{x:p.x,y:p.y,z:p.z}),'seen');
    sim.step({},1/30);
    const officer=police.officers.find(o=>o.id===actor.id);
    assert.ok(officer && sim.heat>0);
    assert.equal(police.fieldOfficers.length,0);
    if(direct)assert.equal(officer.reaction.clip,'reelLeft');
    else {advance(sim,.5);assert.ok(officer.z<post.z-.5);}
  }
});

test('a harbor crew keeps the player in sight from aboard its launch',()=>{
  const sim=alone(new Simulation(grid({roads:[]}))), p=sim.player, police=sim.police;
  const crew={id:'harbor-watch',unit:'harbor',post:{unit:{activity:'boat'}},heading:Math.PI,x:p.x,y:p.y+1,z:p.z+6};
  police.fieldOfficers.push(crew);
  assert.equal(sim.offence('theft',p),'seen');
  sim.step({},1/30);
  assert.equal(police.state,'chase');
  assert.ok(police.fieldOfficers.includes(crew));
  assert.ok(!police.officers.some(o=>o.id===crew.id));
});

test('a local store alarm escalates at the same entrance and the cruiser does not lose power with its crew',()=>{
  const {sim,police,view,stand,enter}=shopFixture();
  const car=patrolAt(sim,-2,49),backup=patrolAt(sim,-81,50);
  enter();stand(1,6);
  sim.offence('robbery',{seen:true,identified:false});
  assert.ok(!police.responding(backup));
  advance(sim,.1);
  const [first,second]=police.officers;
  assert.equal(first.carId,car.id);
  assert.ok(car.siren);
  police.hitByShot(first,'head');
  assert.ok(police.responding(backup));
  assert.equal(police.searchRoom,view);
  assert.equal(police._goal(backup),view.plan);
  police.hitByShot(first,'head');
  assert.deepEqual(police.officers,[second]);
  police.hitByShot(second,'head');
  assert.equal(car._abandoned,true);
  assert.ok(car.siren && car.parked && !car._crewOut);
  assert.equal(police.fallen,2);
  backup.x=-3;backup.z=56;
  advance(sim,.35);
  assert.ok(police.officers.some(o=>o.carId===backup.id));
  sim.heat=0;
  advance(sim,14);
  assert.equal(police.downOfficers.length,2);
  assert.ok(police.downOfficers.every(o=>o.dead && o.reaction.clip==='lying'));
  assert.equal(car.siren,false);
  sim.elapsed+=70;
  police.update(.05);
  assert.equal(police.downOfficers.length,2);
  sim.player.x+=130;
  police.update(.05);
  assert.equal(police.downOfficers.length,0);
});

test('a patrol does not replace its missing partner on the next stop',()=>{
  const sim=alone(new Simulation(grid({roads:[]}))),police=sim.police;
  const car=patrolAt(sim,0,45);
  assert.ok(police._dismount(car));
  const [first,survivor]=police.officers;
  police.hitByShot(first,'head');
  police._board(survivor,car);
  assert.ok(police._dismount(car));
  assert.equal(police.officers.length,1);
  assert.equal(police.officers[0].uniform,survivor.uniform);
});

test('a real window admits sight both ways while a jamb, shelf and blank return conceal the player',()=>{
  const {sim,police,view,stand,enter}=shopFixture();
  view.front={building:sim.city.buildings[0]};
  const car=patrolAt(sim,0,52,Math.PI/2);
  enter();stand(2,4);
  assert.equal(sim.offence('gunfire'),'seen');
  assert.equal(police._look(),true);
  assert.equal(police._windowLine(car).panes[0].id,'front:1:inner');
  view.plan.things.push({a:2,b:2,w:1,d:.12,y:0,h:2,solid:true});
  assert.equal(police._look(),false);
  view.plan.things[0].glass=true;
  assert.equal(police._look(),true);
  view.plan.things.length=0;
  car.z=50.63;stand(.63,4);
  assert.equal(police._look(),false,'solid door jamb');
  stand(2,4);car.x=10;car.z=60;
  assert.equal(police._look(),false,'solid return');
  view.plan.returns=[{side:1,length:6}];
  assert.equal(police._look(),true,'corner return with glazing');
  view.privateRoom=true;
  assert.equal(police._look(),false);
});

test('a responder can see and break a pane while a partner takes the entrance',()=>{
  const {sim,police,view,stand,enter}=shopFixture();
  view.front={building:sim.city.buildings[0]};
  const car=patrolAt(sim,-1,50,Math.PI/2);
  enter();stand(1.7,3);
  assert.ok(police._dismount(car));
  sim.heat=3;police.report(view.plan,true,true,'walk',view);
  const [partner,guard]=police.officers;
  guard.z=51.7;partner.z=48.3;
  guard.fire=.01;
  assert.ok(police._look());
  police._random=()=>.01;
  advance(sim,1);
  assert.ok(guard.aiming);
  assert.ok(sim.moveEvents.some(e=>e.kind==='shopGlass' && e.view===view && e.id==='front:1:inner'));
  assert.ok(until(sim,6,()=>partner.room===view)>=0);
  assert.ok(!guard.room);
  const before=police.shotsFired;
  view.plan.things.push({a:1.7,b:1.5,w:2,d:.2,y:0,h:2.4,solid:true});
  police._shoot(guard,8,false,0);
  assert.equal(police.shotsFired,before,'fresh cover between perception ticks stops the shot');
});

test('one specialist settles to a knee in view and rises before the next stride',()=>{
  const sim=alone(new Simulation(grid({roads:[]}))),police=sim.police,p=sim.player;
  const car=patrolAt(sim,p.x,p.z-13);
  car.unit='esu';sim.heat=4;police.report();police.state='chase';
  assert.ok(police._dismount(car));
  const [partner,officer]=police.officers;
  for(const a of police.officers){
    Object.assign(a,{sees:true,z:p.z-9,fire:15});
  }
  for(let i=0;i<25;i++)police._officers(.05);
  assert.equal(officer.kneel,1);assert.equal(partner.kneel,0);
  const start=officer.z;
  p.z+=12;
  police._officers(.05);
  assert.ok(officer.kneel>0 && officer.kneel<1);
  assert.equal(officer.z,start);
  for(let i=0;i<9;i++)police._officers(.05);
  assert.equal(officer.kneel,0);assert.ok(officer.z>start);
});

function stoppedCrew(){
  const sim=alone(new Simulation(grid({roads:[]}))), police=sim.police,p=sim.player;
  sim.moves=true;sim.heat=2;police.report();police.state='chase';
  const car=patrolAt(sim,p.x,p.z-10);
  return {sim,police,car};
}

test('patrol partners move continuously from their seats through independent panels before pursuit',()=>{
  const {sim,police,car}=stoppedCrew();
  assert.ok(police._dismount(car));
  const [driver,partner]=police.officers;
  for(const o of [driver,partner]){
    assert.ok(o.exiting && Math.abs(o.x-car.x)<.56);
    assert.equal(police._canReachSuspect(o),false);
    o.sees=true;
  }
  for(let i=0;i<35;i++){
    const last=driver.x;
    police._officers(.02);
    assert.ok(Math.abs(driver.x-last)<.125);
    assert.ok(!driver.aiming && !partner.aiming && !driver.cuffing);
  }
  assert.ok(car.crewDoors.left>.6 && car.crewDoors.right>.6);
  assert.ok(driver.x>partner.x+.85);
  for(let i=0;i<32;i++)police._officers(.02);
  assert.ok(!car.crewDoors && !driver.exiting && !partner.exiting);
  assert.equal(police._canReachSuspect(driver),true);
  assert.ok(driver.x>car.x+1 && partner.x<car.x-1);
  assert.equal(sim.police.shotsFired,0);
});

test('against a wall, the nearer occupant goes first and makes room for the partner on the same side',()=>{
  for(const blocked of [1,-1]){
    const {sim,police,car}=stoppedCrew();
    sim.isBlocked=(x,z,r)=>blocked*(x-car.x)+r>1.14;
    assert.ok(police._dismount(car));
    const [lead,second]=police.officers;
    assert.equal(lead.exiting.access.side,-blocked);
    assert.equal(second.exiting.access.side,-blocked);
    assert.ok(second.exiting.delay>=lead.exiting.T);
    const end={...second.exiting.to}, T=second.exiting.T+second.exiting.delay;
    for(let t=0;t<T;t+=.01){
      police._officers(.01);
      assert.ok(!car.crewDoors?.[blocked>0?'left':'right']);
      assert.ok(Number.isFinite(second.y));
    }
    assert.ok(!second.exiting && !car.crewDoors);
    assert.ok(Math.hypot(second.x-end.x,second.z-end.z)<.1);
  }
});

test('removing a responder or clearing the scene cannot leave an animated panel open',()=>{
  const {police,car}=stoppedCrew();
  police._dismount(car);
  police._officers(.6);
  assert.ok(car.crewDoors.left>.5 && car.crewDoors.right>.5);
  police._down(police.officers[0],'',0);
  assert.ok(!car.crewDoors.left && car.crewDoors.right>.5);
  assert.ok(!police.downOfficers[0].exiting);
  police.clear();
  assert.ok(!car.crewDoors);
});

function roadsideScenario(dx=0,dz=-10,angle=0) {
  const sim=alone(drivingCity(grid({roads:[]}))),police=sim.police;
  assert.ok(sim.interact());
  const vehicle=sim.vehicle;
  sim.moves=true;sim.endingSeconds=4;
  vehicle.angle=angle;sim.player.angle=angle;
  const patrol=patrolAt(sim,vehicle.x+dx,vehicle.z+dz);
  sim.heat=2;police.report();
  assert.ok(police._dismount(patrol));
  return {sim,police,vehicle,patrol};
}

test('a vehicle stop requires an officer at an actual door and finishes on foot, never in the seat',()=>{
  const {sim,police,vehicle}=roadsideScenario();
  const p=sim.player;
  assert.ok(until(sim,7,()=>police.roadside?.stage==='order')>0);
  assert.equal(p.mode,'drive');
  assert.match(sim.notice,/Step out/);
  assert.ok(until(sim,3,()=>police.officers.some(o=>o.grip?.handle>.78))>1.9);
  assert.equal(sim.vehicle,vehicle);
  assert.ok(until(sim,1,()=>p.move?.assisted)>0);
  assert.equal(p.mode,'walk');assert.ok(!sim.ending);assert.equal(police.arrest,0);
  let contact=false,clearance=Infinity;
  for(let i=0;i<120 && p.move;i++){
    const lead=police.officers.find(o=>o.id===police.roadside?.id);
    if(lead?.grip?.support>.65)contact=true;
    if(lead && p.move.access.motion?.slide<.5)clearance=Math.min(clearance,Math.hypot(lead.x-p.x,lead.z-p.z));
    assert.equal(police.arrest,0);
    sim.step({},1/60);
  }
  assert.ok(contact);
  assert.ok(clearance>.58);
  assert.ok(!vehicle.controlled && vehicle.parked);
  assert.ok(until(sim,4,()=>sim.ending)>1.65);
  assert.equal(sim.ending.kind,'busted');
  const officer=police.officers.find(o=>o.cuffing);
  assert.ok(officer && Math.hypot(officer.x-p.x,officer.z-p.z)<1.04);
  assert.ok((p.x-officer.x)*Math.sin(p.angle)+(p.z-officer.z)*Math.cos(p.angle)>.55);
});

test('an order is interrupted by driving away and a voluntary exit keeps its own animation',()=>{
  for(const leave of [true,false]){
    const {sim,police}=roadsideScenario(-9,-5,-.9);
    assert.ok(until(sim,9,()=>police.roadside?.stage==='order')>0);
    if(leave){
      advance(sim,2.9,{forward:1});
      assert.equal(police.roadside,null);assert.equal(sim.player.mode,'drive');
      assert.equal(police.arrest,0);assert.ok(!sim.ending);
    }else{
      assert.ok(sim.interact());
      advance(sim,.32);
      assert.equal(police.roadside?.stage,'exit');
      assert.ok(sim.player.move?.access && !sim.player.move.assisted);
      assert.ok(!police.officers.some(o=>o.grip));
      assert.ok(until(sim,5,()=>sim.ending)>1);
    }
  }
});

test('a boxed-in car or an officer losing sight of the driver cannot produce a remote arrest',()=>{
  const {sim,police,vehicle,patrol}=roadsideScenario();
  for(const o of police.officers)o.sees=false;
  patrol._sees=true;patrol.z=vehicle.z-6;
  for(let i=0;i<80;i++)police._arrests(.1);
  assert.equal(police.arrest,0);
  assert.ok(!sim.ending);
  patrol.z-=4;
  assert.ok(until(sim,7,()=>police.roadside?.stage==='order')>0);
  sim._hasSight=()=>false;
  advance(sim,.25);
  assert.equal(police.roadside,null);
  assert.equal(sim.vehicle,vehicle);
});

test('a hit in the knee interrupts pursuit and a later hit leaves two local marks',()=>{
  const {police,car}=stoppedCrew();
  police._dismount(car);
  for(let i=0;i<95;i++)police._officers(1/60);
  const o=police.officers[0];
  assert.equal(police.hitByShot(o,'legs','knee_r',{x:0,z:-1}),false);
  assert.ok(o.reaction.fall && !o.aiming);
  assert.equal(o.wound.side,-1);
  assert.equal(o.wound.region,'knee');
  const first=o.wound.marks;
  assert.equal(police.hitByShot(o,'torso','gut',{x:0,z:1}),false);
  assert.equal(o.wound.marks>>5,first);
  assert.equal(o.wounds,2);
  assert.ok(police.hitByShot(o,'torso','chest',{x:0,z:1}));
  assert.equal(o.wound.fatal,true);
  assert.ok(police.downOfficers.includes(o));
});

test('officers cannot fire while looking away or before a two-handed weapon is up',()=>{
  const sim=new Simulation(grid()),p=sim.player,c=sim.police;
  const officer={x:p.x,y:0,z:p.z-6,angle:Math.PI,unit:'esu',ready:1,speed:0,sees:true,
    aiming:true,fire:0,settle:2,burst:1,id:'turn'};
  const tick=()=>c._officerFire(officer,.02,true,6,false,0);
  tick();
  assert.equal(c.shots.length,0);
  officer.angle=0;officer.ready=.7;
  tick();
  assert.equal(c.shots.length,0);
  officer.ready=1;officer.aiming=false;
  tick();
  assert.equal(c.shots.length,0);
  officer.aiming=true;
  tick();
  assert.equal(c.shots.length,1);
  assert.equal(c.shots[0].by,officer.id);
});

test('a private fight needs a genuine witness and a fighter is never their own caller',()=>{
  const sim=alone(new Simulation(grid({roads:[]}))), p=sim.player;
  const target={state:'fight',x:p.x,y:0,z:p.z+1,heading:Math.PI};
  const hit=()=>sim.assault(target.x,target.z,target);
  sim.police._random=()=>0;
  sim.setWalkers([target],[target,{contactActor:target,x:target.x,z:target.z}]);
  assert.equal(hit(),null);
  advance(sim,10);
  assert.equal(sim.heat,0);
  const bystander={state:'walk',x:p.x,y:0,z:p.z+7,heading:Math.PI};
  sim.setWalkers([],[target,bystander]);
  sim.callIn=(_at,_reach,exclude)=>{
    assert.equal(exclude,target);
    bystander.calling={active:true,done:false};
    return bystander;
  };
  assert.equal(hit(),'called');
  assert.equal(sim.police.calls[0].caller,bystander);
  assert.equal(sim.heat,0);
  bystander.calling.done=true;sim.police.update(.1);
  assert.ok(sim.stars>0);
  const seen=alone(new Simulation(grid({roads:[]})));
  patrolAt(seen,p.x,p.z+7,Math.PI);
  assert.equal(seen.assault(target.x,target.z,target),'seen');
  assert.equal(seen.police.calls.length,0);
});

test('a witness handling a shop report dials and holds the phone to their ear before dispatch',async()=>{
  const {createPhoneChecks}=await import('../dist/street-phone.js');
  for(const mode of ['finish','interrupted','cancel']){
    const sim=alone(new Simulation(grid({roads:[]})));
    const reporter={x:6,z:48,y:0,look:{height:1.7,member:18},clip:'idle',returning:true};
    const view={actors:[reporter],plan:{x:6,z:49,nx:0,nz:1,tx:1,tz:0,things:[],place:{id:'coffee'}},floor:0};
    const event={x:6,z:49,y:0,localResponse:true,identified:false,witnessReport:true,roomView:view,reporter};
    assert.equal(sim.offence('theft',event),'called');
    assert.equal(sim.police.calls[0].caller,reporter);
    assert.equal(sim.offence('theft',event),null,'a caller cannot make a second report at the same time');
    const check=createPhoneChecks(),pose=()=>check(reporter,reporter.look,'idle',sim.elapsed,0,true);
    advance(sim,1.1);
    assert.ok(pose().typing>.7 && pose().call===0);
    advance(sim,1.2);
    assert.equal(pose().call,1);
    assert.equal(sim.stars,0);
    if(mode==='interrupted')reporter.reaction={fall:true};
    if(mode==='cancel')sim.police.setNeverWanted(true);
    advance(sim,9);
    assert.equal(sim.stars,mode==='finish'?1:0);
    assert.equal(sim.police.calls.length,0);
    assert.equal(reporter.serviceOwner,null);
    assert.equal(reporter.calling,null);
    assert.ok(reporter.returning);
  }
});

test('only a vacated cruiser can be driven and its officers remain outside the car',()=>{
  const sim=alone(new Simulation(grid({roads:[]})));sim.cars=[];
  const car=patrolAt(sim,0,25),p=sim.player;
  sim.moves=false;
  Object.assign(p,{x:1.56,z:25,y:0,mode:'walk'});
  assert.equal(sim.getNearbyCar(),null);
  assert.equal(sim.interact(car),false);
  car._lost=1;
  assert.ok(sim.police._dismount(car));
  const officer=sim.police.officers[0];
  officer.exiting={};assert.equal(sim.getNearbyCar(),null);
  officer.exiting=null;
  assert.equal(sim.getNearbyCar(),car);
  assert.ok(sim.interact());
  assert.equal(sim.vehicle,car);assert.ok(car._abandoned);
  assert.ok(sim.police.officers.includes(officer));
  assert.equal(officer.carId,null);
  assert.ok(!sim.police._available(car));
  advance(sim,.4,{forward:1});
  assert.equal(sim.vehicle,car);
  assert.ok(car.speed>.02);
  assert.ok(sim.interact());
  assert.equal(sim.getNearbyCar(),car);
});

test('dispatch compares the full one-way loop with a direct patrol on the reported block',()=>{
  // Greene runs north. A car just past the call on Prince would have to
  // circle the block while the other can drive straight up to the door.
  const one=(id,points)=>({...street(id,points),oneway:true});
  const sim=alone(new Simulation(grid({roads:[
    one('greene',[[0,120],[0,80],[0,-55]]),one('prince',[[70,-55],[0,-55],[-86,-55]]),
    one('wooster',[[-86,-55],[-86,80]]),one('spring',[[-86,80],[0,80]])
  ],spawn:{x:5,z:0}})));
  sim.cars=[];
  const put=(id,t)=>{
    const edge=sim._graph.edges.find(e=>e.road.id===id);
    const car=sim._makeCar(id,'police',sim._lanePoint(edge,t),edge.angle,edge);
    sim.cars.push(car);
    return car;
  };
  const cross=put('prince',.89),straight=put('greene',.7);
  const site=sim.player,roads=sim._patrolRoutes(site);
  assert.ok(Math.hypot(cross.x-site.x,cross.z-site.z)<Math.hypot(straight.x-site.x,straight.z-site.z));
  assert.equal(roads.plan(cross,300),null,'limited searches leave the frontier intact');
  assert.ok(roads.plan(cross).meters>380);
  assert.equal(roads.plan(cross,300),null,'a cached longer trip still respects a caller budget');
  assert.ok(Math.abs(roads.plan(straight).meters-92)<.01);
  assert.deepEqual(roads.route(cross).map(e=>e.road.id),['prince','wooster','spring','greene']);
  sim.crime(1);
  assert.ok(sim.police.patrols.has(straight));
  assert.ok(!sim.police.patrols.has(cross));
  assert.equal(roads,sim._patrolRoutes(site));
  sim._routePolice(straight);
  assert.deepEqual(straight._route.map(e=>e.road.id),['greene']);
  const onBlock=straight._route[0];
  Object.assign(straight,sim._lanePoint(onBlock,.3),{_edge:onBlock});
  assert.deepEqual(roads.route(straight),[]);
  Object.assign(straight,sim._lanePoint(onBlock,.83));
  assert.ok(roads.plan(straight).meters>300);
  assert.notEqual(roads,sim._patrolRoutes({...site,z:site.z-16}));
});

test('a late first crew still drives to an anonymous report, brakes, gets out and checks the site',()=>{
  const sim=alone(new Simulation(grid())),police=sim.police;
  const edge=sim._graph.edges.find(e=>e.road.id==='ns0' && e.from.z===-100 && e.to.z===0);
  const car=sim._makeCar('unit','police',sim._lanePoint(edge,.35),edge.angle,edge);
  sim.cars=[car];sim.moves=true;
  const report={x:5,z:50};
  sim.heat=1;
  police.report(report,false,true,null);
  const away=a=>Math.hypot(a.x-report.x,a.z-report.z);
  let braking=0,arrived,checked;
  for(let i=0;i<25*60;i++){
    const before=away(car);
    sim.step({},1/60);
    if(sim.elapsed>5 && !car._crewOut && away(car)>19)assert.equal(police._goal(car),police.lastKnown);
    if(car.braking && car._sceneBrake && away(car)<before)braking++;
    if(car._crewOut)arrived??=sim.elapsed;
    if(police.officers.some(o=>away(o)<2.7)){checked=sim.elapsed;break;}
  }
  assert.equal(police.state,'search');
  assert.ok(arrived>8 && arrived<17,'drives from the next block');
  assert.ok(braking>10,'continues to move under braking');
  assert.ok(checked>arrived && checked<22,'walks to the report before searching nearby');
  assert.equal(police.officers.length,2);
  assert.equal(sim.spotted,false);
  assert.equal(police.arrest,0);
  assert.equal(car.siren,true);
});

test('travel to a reported shop is bounded and never extends a local alarm or an outdoor escape',()=>{
  for(const kind of ['inside','local','outside','no crew','petty']){
    const {sim,police,view,enter,stand}=shopFixture();
    if(kind!=='no crew')patrolAt(sim,kind==='local'?-31:-155,50);
    enter();stand(2,6);
    if(kind==='outside'){sim.room=null;sim.doorway=null;stand(-2,-89);}
    sim.heat=kind==='petty'?1:2;
    const usual=evadeTime(sim.heat);
    police.report(view.plan,kind==='local',true,null,view);
    const ended=until(sim,usual+34,()=>police.state==='clear');
    assert.ok(ended>=usual-.05 && ended<=usual+32.05,kind+' terminates');
    if(kind==='inside')assert.ok(ended>usual+15);
    else assert.ok(ended<usual+.1,kind+' keeps normal search time');
  }
});

test('a patrol delayed at a light still uses the shop door and leaving ends the extra travel allowance',()=>{
  const {sim,police,view,enter,stand}=shopFixture(),car=patrolAt(sim,-121,50);
  enter();stand(2,6);
  sim.heat=2;police.report(view.plan,false,true,null,view);
  advance(sim,evadeTime(2)+1);
  assert.equal(police.state,'search');
  assert.equal(police.officers.length,0);
  car.x=-2;car.z=49;
  assert.ok(until(sim,9,()=>police.officers.some(o=>o.room===view))>0);
  const remaining=police.evade;
  advance(sim,1);
  assert.ok(Math.abs(police.evade-remaining+1)<.03);
  sim.room=null;sim.doorway=null;stand(-3,-89);
  const stopped=police.evade;
  advance(sim,1);
  assert.ok(Math.abs(police.evade-stopped+1)<.03);
});

test('partners shoulder to shoulder beside a recessed storefront can step away and round its corner',()=>{
  // Spring St, with one officer up against the side wall and a partner at the outside shoulder.
  const plan={x:0,z:0,nx:.95606783,nz:.29314552,tx:-.29314552,tz:.95606783,skew:-.19665,
    width:7,depth:3.6,place:{id:'bakery'},things:[]};
  const at=(a,b)=>roomPoint(plan,a,b);
  const stand=(a,b)=>{const [x,z]=at(a,b);return {x,z,y:0};};
  const sim=new Simulation(grid({roads:[],spawn:stand(0,-2),
    buildings:[{polygon:[at(-30,0),at(3.5,0),at(3.5,30),at(-30,30)]}]}));
  const view=sim.doorway={plan,floor:0,door:new ShopDoor(),actors:[]};
  sim.cars=[];sim.room={place:plan.place,a:.4,b:2.78};
  Object.assign(sim.player,stand(.4,2.78),{armed:true});
  const police=sim.police;
  sim.heat=3;police.searchRoom=view;police.state='chase';police.lastKnown={x:0,z:0};
  police.officers=[.86,1.50].map((b,i)=>({id:'partner-'+i,...stand(3.91,b),health:100,
    angle:0,speed:0,phase:0,stride:0,fire:1000,sees:true}));
  for(let i=0;i<6*60;i++){
    sim.elapsed+=1/60;police._officers(1/60);
    if(police.officers.some(o=>o.room===view))return;
    for(const officer of police.officers){
      const {a,b}=roomLocal(plan,officer.x,officer.z);
      assert.ok(b<=0 || a>=plan.width/2 || Math.abs(a)<.55,'enters through the actual door');
    }
  }
  assert.fail('the patrol never reached the door');
});

test('re-entering a diner does not create an officer at the unpaid table',()=>{
  for(const outcome of ['return','lost customer','no clerk','no patrol']){
    const {sim,view,enter,stand,post,police}=shopFixture();
    const spot={a:-1,b:1.38,role:'server',da:0,db:-1};
    const [x,z]=roomPoint(view.plan,spot.a,spot.b);
    const server=view.clerk={x,y:0,z,spot,heading:0,bold:true,look:{member:42,height:1.72}};
    Object.assign(view.plan,{kind:'eat',staff:[spot],seats:[]});
    view.plan.place.kind='american';
    Object.assign(view,{actors:[server],occupied:new Set(),claims:new Map(),cleanups:[],player:sim.player});
    if(outcome==='no clerk')server.gone=true;
    if(outcome!=='no patrol')post(2,-11);
    sim._random=()=>.14;
    enter();
    assert.ok(sim.shopping.charge(view.plan.place,17.25,()=>{}));
    stand(0,-.02);
    assert.ok(sim.leaveRoom());
    assert.equal(police.officers.length,0);
    assert.equal(sim.stars,0);
    if(outcome==='return'){
      enter();stand(0,4);advance(sim,11);
      assert.equal(sim.shopping.charges(view.plan.place),17.25);
      assert.equal(police.calls.length,0);
      assert.equal(police.officers.length,0);
      assert.equal(sim.stars,0);
      continue;
    }
    stand(0,-23);
    if(outcome==='no clerk'){
      advance(sim,11);enter();stand(0,4);advance(sim,9);
      assert.equal(police.officers.length,0);
      assert.equal(sim.stars,0);
      continue;
    }
    assert.ok(until(sim,16,()=>server.calling?.active)>0);
    assert.equal(police.calls[0].caller,server);
    enter();stand(-3,5);
    assert.equal(sim.stars,0);
    assert.equal(police.officers.length,0);
    const patrol=police.fieldOfficers[0];
    assert.ok(until(sim,12,()=>sim.stars>0)>1);
    if(!patrol){
      advance(sim,12);
      assert.equal(police.officers.length,0);
      assert.equal(patrols(sim).length,0);
      continue;
    }
    assert.equal(police.officers.length,1);
    const o=police.officers[0];
    assert.equal(o.fieldActor,patrol);
    let previous=roomLocal(view.plan,o.x,o.z);
    assert.ok(previous.b< -9);
    const time=until(sim,18,()=>{
      // In the game the clerk update takes over once the caller gets
      // back inside. They still have to walk away from the entrance.
      stepServiceJobs(view,sim.elapsed);
      const now=roomLocal(view.plan,o.x,o.z);
      assert.ok(Math.hypot(now.a-previous.a,now.b-previous.b)<.15);
      if(now.b>=0 && previous.b<0)assert.ok(Math.abs(now.a)<.5);
      previous=now;
      return o.room===view;
    });
    assert.ok(time>1,'the posted officer must walk to the doorway');
  }
});

test('fitness increases the time to cuff a standing suspect without granting immunity or forcing a fall on every jab',()=>{
  function grapple(level,down=false){
    const sim=alone(new Simulation(grid({roads:[]}))),police=sim.police,p=sim.player;
    sim.heat=1;
    sim.fitness.restore({stats:{strength:level,cardio:level,boxing:level}});
    assert.ok(police._dismount(patrolAt(sim,2,47)));
    const officer=police.officers[0];
    Object.assign(officer,{x:p.x+1,z:p.z,sees:true,y:p.y,health:100});
    police.report();police.state='chase';
    Object.assign(officer,{angle:-Math.PI/2,cuffing:true});
    if(down)p.reaction={fall:true};
    police._arrests(.25);
    const progress=police.arrest;
    if(!down)assert.ok(progress>0);
    police.strike(p.x,p.z,p.angle,1,p.y,false,officer);
    assert.ok(!officer.reaction.fall);
    return {progress,health:officer.health};
  }
  const base=grapple(0),trained=grapple(100),down=grapple(100,true);
  assert.equal(down.progress,0,'a mid-fall body cannot be cuffed remotely');
  assert.ok(trained.progress<base.progress && trained.health<base.health);
});

function footStop(distance=.88,heat=1){
  const sim=alone(new Simulation(grid({roads:[]}))),p=sim.player,police=sim.police;
  sim.heat=heat;
  assert.ok(police._dismount(patrolAt(sim,2,47)));
  const [o,second]=police.officers;
  Object.assign(o,{x:p.x,z:p.z+distance,y:p.y,angle:Math.PI,sees:true});
  Object.assign(second,{x:p.x-3,z:p.z,y:p.y,angle:Math.PI/2,sees:true});
  police.report();police.state='chase';sim.moves=true;sim.endingSeconds=1;
  return {sim,police,p,o,second};
}

test('swinging in place, an attempted escape and a kick all break a wrist hold before the lock',()=>{
  const {sim,police,p,o}=footStop();
  assert.ok(until(sim,3,()=>police.arrest>.79)>1.5);
  assert.ok(Math.abs(o.x-p.x)<.02,'an officer at arm’s reach holds steady instead of orbiting');
  assert.ok(sim.fight(o,'light'));
  advance(sim,.05);
  assert.equal(police.arrest,0);
  for(let i=0;i<360;i++){
    if(!p.swing)sim.fight(o,'light');
    sim.step({},1/60);
    assert.equal(police.arrest,0);
    assert.ok(!sim.ending);
  }
  assert.ok(until(sim,4,()=>police.arrest>.47)>0);
  assert.ok(sim.kick());
  advance(sim,.05);
  assert.equal(police.arrest,0);
  assert.ok(until(sim,4,()=>police.arrest>.45)>0);
  sim.step({moveX:1},1/60);
  assert.equal(police.arrest,0,'resisting immediately, even before reaching walking speed');
  assert.equal(police.gripOfficer,null);
});

test('cuffing is continuous and belongs to one officer, with no credit through walls or from a car',()=>{
  const {sim,police,o,second,p}=footStop();
  assert.ok(until(sim,3,()=>police.arrest>.65)>1);
  assert.equal(police.gripOfficer,o);
  o.sees=false;o.cuffing=false;
  Object.assign(second,{x:p.x,z:p.z-.8,y:p.y,angle:0,speed:0,cuffing:true});
  police._arrests(1/60);
  assert.equal(police.gripOfficer,second);
  assert.ok(police.arrest<.02);
  for(const change of [{angle:Math.PI},{airborne:true},{exiting:{}},{y:p.y+.8},
      {z:p.z-1.4},{reaction:{fall:true}},{sees:false},{dead:true}]){
    const copy={...second};
    Object.assign(second,change);
    police._arrests(.1);assert.equal(police.arrest,0);
    Object.assign(second,copy,{cuffing:true});
  }
  sim.isBlocked=()=>true;
  police._arrests(.2);
  assert.equal(police.arrest,0);
  police.officers.length=0;
  const car=patrolAt(sim,p.x-2,p.z); car._sees=true;
  sim.moves=false;
  for(let i=0;i<200;i++)police._arrests(.05);
  assert.ok(!sim.ending);assert.equal(police.arrest,0);
});

test('deliberate surrender lowers the weapon and brings a covering unit to the suspect before arrest',()=>{
  const {sim,p,police}=footStop(10,4);
  p.armed=true;police.armed=true;
  advance(sim,.3,{surrender:true});
  assert.ok(police.surrendering && !p.armed && !sim.ending);
  assert.equal(police.arrest,0);
  assert.ok(until(sim,5,()=>police.arrest>.34,{surrender:true})>0);
  sim.step({},1/60);
  assert.ok(!police.surrendering && !sim.ending);
  assert.ok(police.arrest<.02);
  assert.ok(until(sim,4,()=>sim.ending,{surrender:true})>1.2);
  assert.equal(sim.ending.kind,'busted');
  const lead=police.gripOfficer;
  assert.ok(lead && Math.hypot(lead.x-p.x,lead.z-p.z)<.92);
  assert.equal(sim.health,100);
});

test('a struck beat officer calls real backup around the corner and moves back in after the impact',()=>{
  const sim=alone(new Simulation(grid({roads:[]}))),p=sim.player,police=sim.police;
  sim.moves=true;
  const patrol={id:'patrol',activity:'patrol',sworn:true};
  const unit=(id,x,z)=>({id,x,z,y:p.y,heading:Math.PI,unit:'patrol',post:{x,z,unit:patrol,post:'street'}});
  const beat=unit('beat',p.x,p.z+1.1),other=unit('corner',p.x+56,p.z+4);
  police.fieldOfficers.push(beat,other);
  const a=patrolAt(sim,12,-15),b=patrolAt(sim,60,0),c=patrolAt(sim,-100,10);
  const pos=sim.cars.map(t=>[t.x,t.z]);
  assert.ok(police.strike(p.x,p.z,0,1,p.y,false,beat));
  assert.equal(police.calls.length,0);
  assert.equal(police.stars,2);
  assert.equal(police.officers.length,2);
  const [victim,help]=police.officers;
  assert.ok(victim.radio && help.fieldActor===other && victim.fieldActor===beat);
  assert.deepEqual([help.x,help.z],[other.x,other.z]);
  assert.ok(police.responding(a) && police.responding(b) && !police.responding(c));
  assert.deepEqual(sim.cars.map(t=>[t.x,t.z]),pos);
  advance(sim,.35);
  const gap=Math.hypot(victim.x-p.x,victim.z-p.z);
  advance(sim,.72);
  assert.ok(victim.radio.start>0 && victim.sees && !victim.returning);
  assert.ok(Math.hypot(victim.x-p.x,victim.z-p.z)<gap);
  // A target acquired before a post hands over to pursuit is still an
  // officer when the second contact frame resolves.
  const hp=victim.health;
  assert.ok(police.strike(p.x,p.z,0,.2,p.y,false,beat));
  assert.ok(victim.health<hp && !beat.fear);
});
