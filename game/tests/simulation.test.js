import { drivingCity } from './fixtures/parked-cab.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Simulation, YELLOW_CAB, GREEN_CAB } from '../dist/simulation.js';
import { carTop, setCarShell } from '../dist/player-moves.js';
import { createCar } from '../dist/world.js';
import { designFor } from '../dist/vehicle-designs.js';
import { decodeVehicleMesh } from '../dist/vehicle-assets.js';
import { generateVehicle } from '../dist/vehicle-generator.js';
import { seatApproach } from '../dist/seating.js';
import { vehicleAspect, stopDistance } from '../dist/signal-plan.js';

function city(overrides = {}) {
  return {
    bounds: { minX: -500, maxX: 500, minZ: -500, maxZ: 500 },
    roads: [],
    buildings: [],
    spawn: { x: 0, z: 0, angle: 0 },
    missionPoints: [{ x: 0, z: 140, name: 'Prince Street' }, { x: 110, z: 0, name: 'Broadway' }],
    ...overrides,
  };
}

function advance(simulation, seconds, input = {}, fps = 60) {
  for (let i = 0; i < Math.round(seconds * fps); i++) simulation.step(input, 1 / fps);
}

test('addresses, sounds and wall contact agree at a courtyard, an open door and a newly loaded lot',()=>{
  const box=(a,b)=>[[a,a],[b,a],[b,b],[a,b]];
  const pub={id:1,polygon:box(18,40),holes:[box(25,32)],height:8};
  const sim=new Simulation(city({buildings:[pub]}));
  const old=sim.footprints;
  assert.equal(old.at(24,24),pub);
  assert.equal(sim.isBlocked(24,24),true);
  assert.equal(sim.soundInsideBuilding(24,2,24),true);
  assert.equal(sim.soundInsideBuilding(24,9,24),false);
  assert.equal(sim.isBlocked(24,24,.3,{apertureBuildings:[old.at(24,24)]}),false);
  assert.equal(old.at(27,27),null);
  assert.equal(sim.isBlocked(27,27),false);
  assert.equal(sim.soundInsideBuilding(27,2,27),false);
  sim.setActiveCity({missionPoints:[]});
  assert.equal(sim.footprints,old);
  const shop={id:2,polygon:box(-52,-30),height:6};
  sim.setActiveCity({buildings:[shop]});
  assert.equal(sim.footprints.at(-48,-48),shop);
  assert.equal(sim.soundInsideBuilding(-48,2,-48),true);
  assert.equal(sim.isBlocked(-48,-48),true);
  assert.equal(sim.footprints.at(24,24),null);
  assert.equal(sim.isBlocked(24,24),false);
  assert.equal(sim.soundInsideBuilding(24,2,24),false);
});

test('walking, jogging and sprinting cover the same distance at 10 and 60 FPS', () => {
  const distances = [];
  for (const gait of [{},{jog:true},{run:true}]) {
    const positions=[10,60].map(fps=>{
      const sim=new Simulation(city());sim.cars=[];
      advance(sim,3,{moveZ:1,...gait},fps);
      return sim.player.z;
    });
    assert.ok(Math.abs(positions[0]-positions[1])<.001);
    distances.push(positions[0]);
  }
  assert.ok(distances[0]>5 && distances[0]<6 && distances[1]>11 && distances[1]<12 && distances[2]>22);
});

test('a sprint reversal brakes on the approach foot before turning, while walking stops within a step', () => {
  const sim = new Simulation(city());
  sim.cars = [];
  const p = sim.player;
  advance(sim, 1.2, {moveZ:1, run:true});
  const start = p.z;
  advance(sim, .1, {moveZ:-1, run:true});
  assert.ok(p.z > start + .5 && p.velocityZ > 5, 'the first braking step still travels forward');
  assert.ok(Math.abs(p.angle) < .25 && p.strideForward < -8, 'the runner braces facing the approach');
  let slowest = p.speed, peakAcceleration = 0;
  for (let i=0; i<120; i++) {
    const previous = p.velocityZ;
    sim.step({moveZ:-1,run:true}, 1/120);
    peakAcceleration = Math.max(peakAcceleration, Math.abs(p.velocityZ - previous) * 120);
    slowest = Math.min(slowest, p.speed);
  }
  assert.ok(slowest < .15 && peakAcceleration < 21);
  assert.ok(p.velocityZ < -5 && Math.cos(p.angle) < -.95);
  advance(sim, 1, {moveZ:-1});
  const stop = p.z;
  advance(sim, .4);
  assert.equal(p.speed, 0);
  assert.ok(Math.abs(p.z - stop) < .18);
});

test('a skateboard coasts, carves, ollies, brakes, and passes a hard impact to the rider', () => {
  for(const fps of [10,60]){
    const sim=new Simulation(city()), p=sim.player;sim.cars=[];
    assert.ok(sim.toggleSkateboard());
    advance(sim,1.5,{forward:1},fps);const speed=p.speed;
    assert.ok(speed>4);
    advance(sim,.5,{turn:1},fps);
    assert.ok(p.speed<speed && p.speed>speed-1 && p.angle<-.3);
    advance(sim,.1,{handbrake:true},fps);
    assert.ok(!p.grounded && p.y>.2);
    assert.equal(sim.toggleSkateboard(),false);
    advance(sim,.8,{},fps);assert.ok(p.grounded);
    advance(sim,2,{forward:-1},fps);assert.equal(p.speed,0);
    assert.ok(sim.interact());assert.equal(p.mode,'walk');
    assert.ok(sim.toggleSkateboard());
    sim.pushPlayer(3,0,{fall:true,lift:1});assert.equal(p.mode,'walk');assert.ok(p.reaction.fall && !p.board);
  }
});

test('a knockdown carries momentum until ground contact and gives control back after recovery', () => {
  const snapshots = [];
  for (const fps of [30, 120]) {
    const sim = new Simulation(city()), p = sim.player;
    sim.cars = [];
    Object.assign(p, { x: 0, z: 0, y: 5, grounded: false });
    sim.pushPlayer(4, 2, { fall: true, lift: 1.2, rest: .2 });
    assert.equal(p.angle,0);
    advance(sim, .3, { moveX: -1 }, fps);
    assert.ok(p.x > 1 && p.z > .5 && p.y > 4.6 && p.y < 5.1);
    assert.equal(p.reaction.recover, 0);
    assert.ok(p.reaction.angle > .5 && p.vy < 0);
    assert.equal(p.angle,0,'a diagonal impact tips the torso without spinning the feet to face the hit');
    assert.ok(p.reaction.side>p.reaction.forward && p.reaction.forward>0);
    snapshots.push([p.x, p.y, p.z]);
    advance(sim, 4, {}, fps);
    assert.equal(p.reaction, null); assert.equal(p.grounded, true); assert.equal(p.y, 0);
    const x = p.x;
    advance(sim, .5, { moveX: -1 }, fps);
    assert.ok(p.x < x - .5);
  }
  assert.ok(snapshots[0].every((v,i) => Math.abs(v-snapshots[1][i]) < .04));
});

test('jumping inside a raised shop lands on its own floor', () => {
  const sim = new Simulation(city()), p = sim.player;
  sim.cars = []; Object.assign(p, { x: 0, z: 0, y: 3 });
  const room = { name: 'Cafe', x: 0, z: 0, nx: 0, nz: -1, tx: 1, tz: 0, width: 6, depth: 8, things: [] };
  assert.ok(sim.enterRoom(room)); p.z = 2;
  advance(sim, .1, { handbrake: true });
  assert.ok(p.y > 3.25 && p.vy > 0 && !p.grounded);
  advance(sim, 1.2);
  assert.equal(p.y, 3); assert.equal(p.grounded, true);
});

test('a van side blocks an airborne walker and its roof carries the player after a climb', () => {
  const sim = new Simulation(city()), p = sim.player;
  const van = sim._makeCar('van', 'sedan', { x: 0, z: 3 }, Math.PI/2);
  van.shape = 'van'; van.identity = { make:'Ford',model:'Transit',year:2019,shape:'van',asset:designFor('Ford','Transit',2019,'van') }; sim.cars = [van]; sim.moves = true;
  Object.assign(p, { x:0, y:1, z:1.6, angle:0, grounded:false, vy:2, velocityZ:3 });
  advance(sim, .4, { moveZ:1 });
  assert.ok(p.z < 2, 'feet below the roof stay outside');
  Object.assign(p, { y:0, z:1.6, angle:0, grounded:true, vy:0, velocityZ:0 });
  sim.step({ handbrake:true },1/60);
  assert.equal(p.move?.kind,'climb');
  advance(sim,.45);
  assert.ok(p.y>0 && p.y<2.1 && !p.grounded);
  advance(sim,1.3);
  assert.equal(p.standing?.id,van.id);
  const dx=p.x-van.x, dz=p.z-van.z;
  van.x+=.2; van.angle+=Math.PI/2;
  sim.step({},1/60);
  assert.ok(Math.abs(p.x-van.x-dz)<.02 && Math.abs(p.z-van.z+dx)<.02);
  assert.ok(Math.abs(p.y-carTop(van,p.x,p.z))<.02 && p.grounded);
});

test('walking from the hood across the windshield and back keeps feet on the same car', () => {
  const minivan = generateVehicle(designFor('Toyota','Sienna',2015,'minivan'));
  const assets = new URL('../dist/assets/vehicles/',import.meta.url);
  const spec = JSON.parse(readFileSync(new URL('index.json',assets))).models.find(car=>car.id==='hyundai-tucson-tl');
  const scan = decodeVehicleMesh(Uint8Array.from(readFileSync(new URL('../dist/'+spec.url,import.meta.url))).buffer,spec);
  for (const mesh of [createCar({type:'taxi'}), createCar({model:minivan}), createCar({model:scan}), null]) {
    const sim = new Simulation(city()), p = sim.player;
    const car = sim._makeCar('parked', 'sedan', {x:0,z:0}, 0);
    car.shape = 'minivan';
    sim.moves = true; sim.cars = [car];
    const shell = mesh?.userData.contactShell;
    setCarShell(car,shell);
    const nose = shell?.boundingBox.max.z ?? 1.95;
    Object.assign(p,{x:.15,z:nose+.42,angle:Math.PI,y:0});
    sim.step({handbrake:true},1/120);
    assert.equal(p.move?.kind,'climb');
    advance(sim,1.8);
    assert.equal(p.standing?.id,car.id);
    const hoodHeight = p.y;
    for (const [direction,target] of [[-1,-.35],[1,nose-.4]]) {
      for (let i=0; i<240 && direction*(target-p.z)>0; i++) {
        const x=p.x, z=p.z;
        sim.step({moveZ:direction},1/120);
        assert.ok(Math.hypot(p.x-x,p.z-z)<.025,'a walking step stays within walking speed');
        assert.equal(p.standing?.id,car.id);
        assert.ok(p.y>=hoodHeight-.12,'feet stay above the hood across panel seams');
      }
      assert.ok(direction*(p.z-target)>=0,'reached the other end of the windshield');
      assert.ok(Math.abs(p.y-carTop(car,p.x,p.z))<.001);
      if (direction<0) assert.ok(p.y>hoodHeight+.3);
    }
    advance(sim,1.5,{moveZ:1});
    assert.equal(p.standing,null);
    assert.ok(p.grounded && p.y===0,'stepping off the bumper returns the player to the street');
  }
});

test('a seat owns the approach, hold and exit, including an interrupted descent', () => {
  for (const fps of [20, 120]) {
    const sim = new Simulation(city()), p = sim.player;
    Object.assign(p, { angle: Math.PI - .12, x: 4, y: 0, z: 3 });
    const seat = { x: 5, y: 0, z: 3, heading: -Math.PI + .12, seatKind: 'stool', seatHeight: .75 };
    assert.ok(sim.sit(seat));
    assert.equal(p.x, 4);
    advance(sim, .4, { moveZ: 1 }, fps);
    assert.ok(p.x > 4 && p.x < 5 && p.z === 3 && p.angle > Math.PI - .12);
    const mid = p.x;
    assert.ok(sim.stand()); assert.equal(sim.stand(), false);
    assert.equal(p.x, mid);
    advance(sim, .6, {}, fps);
    assert.equal(sim.seat, null); assert.equal(p.x, 4);
    assert.ok(sim.sit(seat)); advance(sim, 1.5, { moveX: 1, handbrake: true }, fps);
    assert.equal(sim.seat.weight, 1); assert.equal(p.x, 5); assert.equal(p.z, 3);
    assert.equal(sim.kick(), false); assert.equal(sim.fight(), false);
    assert.ok(sim.interact()); advance(sim, 1.5, {}, fps); assert.equal(p.x, 4);
    assert.equal(sim.seat, null); assert.equal(sim.draw(), true);
  }
});

test('approaching a backrest uses a clear side and rejects a seat behind shelter glass', () => {
  const seat = {x:0,z:0,heading:0,seatKind:'chair'}, player = {x:.05,z:-.9};
  const path = seatApproach(player, seat, (from,to)=>to.x<=.1);
  assert.equal(path.points.length,2);
  assert.ok(path.points.every(p=>p.x<-.3));
  assert.equal(seatApproach(player,seat,()=>false),null);
  assert.equal(seatApproach(player,{...seat,shelter:true}),null);
});

test('arriving on foot does not summon a personal taxi', () => {
  const sim = new Simulation(city());
  assert.equal(sim.player.mode,'walk');
  assert.equal(sim.cars.includes(sim.ownedCab),false);
  sim.reset();
  assert.equal(sim.getNearbyCar(),null);
});

test('riding a docked bike, braking, parking beside it and remounting', () => {
  const sim = new Simulation(city());
  sim.cars = [];
  sim.dockedBikes = [{ id: 'test/3', x: 1, y: 0, z: 0, angle: 0 }];
  assert.equal(sim.interact(), true); assert.equal(sim.player.mode, 'bike');
  advance(sim, 2, { forward: 1 });
  assert.ok(sim.player.speed > 4 && sim.player.z > 4);
  advance(sim, .4, { forward: 1, turn: 1 });
  assert.ok(sim.player.x < 1);
  advance(sim, 2, { handbrake: true });
  assert.equal(sim.player.speed, 0);
  const stop = { ...sim.player };
  assert.equal(sim.interact(), true); assert.equal(sim.player.mode, 'walk');
  assert.equal(sim.bike.x, stop.x); assert.equal(sim.bike.z, stop.z);
  assert.equal(sim.getNearbyBike().id, 'test/3'); sim.interact();
  assert.equal(sim.player.z, stop.z); assert.equal(sim.player.mode, 'bike');
  sim.reset(); assert.equal(sim.bike, null);
});

test('a coasting car hits cross traffic side-on while the player is on foot', () => {
  const sim = new Simulation(city());
  const cross = sim._makeCar('cross', 'sedan', { x: 60, z: 0 }, Math.PI / 2);
  const incoming = sim._makeCar('incoming', 'sedan', { x: 60, z: -5 }, 0);
  Object.assign(incoming, { parked: false, _loose: 3, speed: 15, velocityZ: 15 });
  Object.assign(cross, { parked: false, _loose: 3, speed: 1, velocityX: 1 });
  sim.cars = [cross, incoming];
  advance(sim, .6);
  assert.ok(cross.z > 1 && incoming.z < cross.z, 'cross traffic receives forward momentum');
  assert.ok(cross.velocityZ > incoming.velocityZ && incoming.velocityZ > 0);
  assert.ok(incoming.damage > 0 && cross.damage > 0);
  assert.equal(sim._vehicleHit(incoming), null);
  assert.equal(sim.heat, 0); assert.equal(sim.health, 100);
  cross.y = 6; incoming.y = 0; incoming.z = cross.z;
  assert.equal(sim._vehicleHit(incoming), null, 'overlapping map coordinates on separate decks');
});

test('player and unoccupied cars make physical contact with pedestrians at street level', () => {
  for (const controlled of [false, true]) {
    const sim = drivingCity(city());
    if (controlled) sim.interact();
    sim.police._random = () => 0;
    const car = sim.cars[0];
    car.x = 30; car.z = 0; car.angle = 0; car.speed = 12; car.velocityZ = 12;
    if (!controlled) Object.assign(car, { parked: false, _loose: 2 });
    const walker = { x: 30, z: 3, y: 0, state: 'walk' };
    const upstairs = { ...walker, y: 7 };
    const vendor = { x: 30.7, z: 3.1, y: 0 };
    sim.bystanders.push(vendor);
    sim.setWalkers([], [walker, upstairs]);
    const heard=[];
    sim.onVehicleContact=(kind,source,other,speed)=>heard.push({kind,source,other,speed});
    advance(sim, .2);
    assert.ok(heard.some(hit=>hit.kind==='person' && hit.source===car && hit.other===walker && hit.speed>3));
    assert.ok(!heard.some(hit=>hit.other===upstairs));
    assert.equal(walker.state, 'down'); assert.ok(walker.z > 3);
    assert.equal(sim._nearCar(walker.x, walker.z, .4, null, walker.y), null);
    assert.equal(upstairs.state, 'walk');
    assert.ok(vendor.downUntil > sim.elapsed);
    // Nothing is known to the police until the vendor who saw it has made the call.
    assert.equal(sim.heat, 0); assert.equal(sim.police.calls.length > 0, controlled);
    assert.ok(car.speed < 10);
  }
});

test('a moving car pushes a walker or cyclist clear and inflicts one impact', () => {
  for (const cycling of [false, true]) {
    const sim = drivingCity(city());
    const car = sim.cars[0];
    Object.assign(car, { x: 0, z: -5, angle: 0, parked: false, _loose: 3, speed: 14, velocityZ: 14 });
    if (cycling) {
      sim.dockedBikes = [{ id: 'bike', x: 0, y: 0, z: 0, angle: 0 }];
      assert.ok(sim.interact()); assert.equal(sim.player.mode, 'bike');
    }
    advance(sim, .35);
    assert.ok(sim.player.z > .5 && sim.health < 100 && sim.health > 75);
    assert.equal(sim._nearCar(sim.player.x, sim.player.z, .4, null, sim.player.y), null);
    assert.equal(sim.heat, 0);
  }
});

test('acceleration and steering are consistent at 30, 60 and 144 Hz', () => {
  const states = [30, 60, 144].map(fps => {
    const sim = drivingCity(city());
    sim.interact();
    advance(sim, 4, { forward: 1 }, fps);
    advance(sim, 1, { forward: 1, turn: 0.3 }, fps);
    advance(sim, 1, { brake: true }, fps);
    return sim.player;
  });
  for (const state of states.slice(1)) {
    assert.ok(Math.abs(state.x - states[0].x) < 0.02);
    assert.ok(Math.abs(state.z - states[0].z) < 0.02);
    assert.ok(Math.abs(state.angle - states[0].angle) < 0.002);
    assert.ok(Math.abs(state.speed - states[0].speed) < 0.02);
  }
  assert.ok(states[0].x < 0, 'right steering moves toward screen-right when the chase camera looks along +Z');
});

test('forward and reverse follow the vehicle nose at every cardinal heading', () => {
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) for (const forward of [-1, 1]) {
    const sim = drivingCity(city({ spawn: { x: 0, z: 0, angle } }));
    sim.interact();
    const start = { ...sim.player };
    advance(sim, 1, { forward });
    const dx = sim.player.x - start.x, dz = sim.player.z - start.z;
    assert.ok((dx * Math.sin(angle) + dz * Math.cos(angle)) * forward > 2);
    assert.ok(Math.abs(dx * Math.cos(angle) - dz * Math.sin(angle)) < 0.001, 'straight throttle has no lateral motion');
    assert.equal(Math.sign(sim.player.speed), forward);
  }
});

test('right and left steering follow the chase camera in forward and reverse at every heading', () => {
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) for (const turn of [-1, 1]) for (const forward of [-1, 1]) {
    const sim = drivingCity(city({ spawn: { x: 0, z: 0, angle } }));
    sim.interact();
    const start = { ...sim.player }, car = sim.cars.find(car => car.controlled);
    advance(sim, 0.8, { forward, turn });
    // Camera-forward is +Z in the car's frame. Its right vector is -X.
    const rightX = -Math.cos(angle), rightZ = Math.sin(angle);
    const lateral = (sim.player.x - start.x) * rightX + (sim.player.z - start.z) * rightZ;
    assert.ok(lateral * turn > 0.1, `heading=${angle}, gear=${forward}, steering=${turn}`);
    const noseRight = Math.sin(sim.player.angle) * rightX + Math.cos(sim.player.angle) * rightZ;
    assert.ok(noseRight * turn * forward > 0, 'reverse changes nose yaw while the rear follows the steering direction');
    assert.equal(Math.sign(car._steering), -turn, 'physical wheel yaw can drive the visual steering directly');
  }
});

test('brake overrides either accelerator and holds a stationary vehicle still', () => {
  for (const forward of [-1, 1]) {
    const sim = drivingCity(city());sim.interact();
    const initial = { ...sim.player };
    advance(sim, 2, { forward, brake: true });
    assert.equal(sim.player.speed, 0);
    assert.equal(sim.player.x, initial.x);assert.equal(sim.player.z, initial.z);
    const car = sim.cars.find(car => car.controlled);car.speed = forward * 15;
    advance(sim, 2, { forward, brake: true });
    assert.equal(sim.player.speed, 0, 'a held throttle cannot weaken braking or cause creep');
  }
});

test('opposing throttle stops before engaging the other direction', () => {
  for (const direction of [-1, 1]) for (const initialSpeed of [0.19, 10]) {
    const sim = drivingCity(city());sim.interact();
    const car = sim.cars.find(car => car.controlled);car.speed = direction * initialSpeed;
    let stopped = false, neutralSteps = 0;
    for (let step = 0; step < 240; step++) {
      sim.step({ forward: -direction }, 1 / 120);
      if (car.speed === 0) { stopped = true;neutralSteps++; }
      if (car.speed * direction < 0) {
        assert.ok(stopped, 'braking must reach an actual stop before reversing');
        break;
      }
    }
    assert.ok(neutralSteps >= 12, 'direction changes include a short predictable neutral hold');
    assert.ok(car.speed * direction < 0, 'holding the opposite throttle eventually changes direction');
  }
});

test('high-speed steering stays controlled and released steering recenters smoothly', () => {
  const high = drivingCity(city()), low = drivingCity(city());high.interact();low.interact();
  const highCar = high.cars.find(car => car.controlled), lowCar = low.cars.find(car => car.controlled);
  highCar.speed = 30;lowCar.speed = 4;
  high.step({ forward: 1, turn: 1 }, 1 / 120);
  assert.ok(highCar._steering < 0 && highCar._steering > -0.01, 'steering turns in progressively');
  advance(high, 1, { forward: 1, turn: 1 });advance(low, 1, { forward: 0.1, turn: 1 });
  assert.ok(Math.abs(high.player.angle) < 0.5, 'full steering at top speed cannot spin the car in one second');
  // Parking needs greater wheel lock, not a fixed yaw ratio: the faster car
  // travels much farther, and yaw now builds through a damped response.
  assert.ok(Math.abs(lowCar._steering) > Math.abs(highCar._steering) * 2, 'slow parking retains greater wheel lock');
  assert.ok(Math.abs(low.player.angle) > 0.45, 'parking steering still produces a useful maneuver');
  advance(high, 0.5, { forward: 1 });
  assert.ok(Math.abs(highCar._steering) < 0.0001);
  const settledAngle = high.player.angle;
  advance(high, 0.5, { forward: 1 });
  // The wheels recenter before the body finishes settling. Permit the small
  // physical yaw tail while excluding a persistent curve after release.
  assert.ok(Math.abs(high.player.angle - settledAngle) < 0.01, 'released steering settles without a persistent curve');
});

test('traffic lanes lie to each driver’s right on roads in every cardinal direction', () => {
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const dx = Math.sin(angle) * 150, dz = Math.cos(angle) * 150;
    const sim = new Simulation(city({ roads: [{ id: 'avenue', name: 'Avenue', points: [[-dx, -dz], [dx, dz]], width: 14 }] }));
    assert.equal(sim._graph.edges.length, 2);
    const points = [];
    for (const edge of sim._graph.edges) {
      const lane = sim._lanePoint(edge, 0.5);
      const rightOffset = lane.x * -Math.cos(edge.angle) + lane.z * Math.sin(edge.angle);
      assert.ok(rightOffset > 1, 'traffic occupies the right-hand side, including the reverse road direction');
      points.push(lane);
    }
    assert.ok(Math.hypot(points[0].x - points[1].x, points[0].z - points[1].z) > 3, 'opposing traffic has separated lanes');
  }
});

test('brakes stop without turning forward speed into reverse speed', () => {
  const sim = drivingCity(city());
  sim.interact();
  advance(sim, 3, { forward: 1 });
  assert.ok(sim.player.speed > 10);
  advance(sim, 3, { brake: true });
  assert.equal(sim.player.speed, 0);
});

test('high speed and a long frame cannot tunnel through a thin building', () => {
  const sim = drivingCity(city({ buildings: [{ polygon: [[-30, 22], [30, 22], [30, 22.3], [-30, 22.3]] }] }));
  sim.interact();
  const car = sim.cars.find(item => item.controlled);
  car.z = 18;
  car.speed = 30;
  sim.step({ forward: 1 }, 0.25);
  assert.ok(car.z < 20.1, `car should remain on its original side, got ${car.z}`);
  assert.equal(sim._carContact(car.x, car.z, car.angle), null);
  assert.ok(sim.health < 100);
  assert.equal(sim.heat, 0, 'with nobody about, nobody reports it');
});

test('a sideways impact transfers momentum to a parked car and separates both bodies', () => {
  const sim = drivingCity(city());sim.interact();
  const car = sim.cars.find(item => item.controlled);
  car.speed = 3;sim.step({}, 1 / 120);
  Object.assign(car, { x: 0, z: 0, velocityX: 18 });
  const parked = sim._makeCar('parked-test', 'sedan', { x: 3, z: 0 }, 0);
  sim.cars.push(parked);
  sim.step({ handbrake: true }, .25);
  assert.ok(parked.x > 3 && car.x < parked.x, 'the parked car is shoved along the contact normal');
  assert.equal(sim._vehicleHit(car), null);
  assert.ok(car.velocityX > 0 && car.velocityX < parked.velocityX, 'the cars separate while carrying momentum');
  assert.ok(Math.abs(car.yawRate) < .2, 'a broad, near-centered hit produces little spin');
  assert.ok(sim.health < 100 && car.damage > 0 && parked.damage > 0);
  advance(sim, .5);
  assert.equal(sim._vehicleHit(car), null, 'the cars stay outside each other after the shove');
});

test('cover holds against a wall, permits a sidestep and releases when backing away',()=>{
  const sim=new Simulation(city({buildings:[{polygon:[[.8,-4],[2,-4],[2,4],[.8,4]]}]}));
  sim.cars=[];sim.player.angle=Math.PI/2;
  const start={x:sim.player.x,z:sim.player.z};
  assert.equal(sim.toggleCover(),true);
  advance(sim,.7,{moveX:.5,moveZ:.6});
  assert.ok(sim.player.cover);
  assert.ok(sim.player.z>start.z+.1);
  assert.ok(Math.abs(sim.player.x-start.x)<.03);
  advance(sim,.3,{moveX:-1});
  assert.equal(sim.player.cover,null);
  assert.ok(sim.player.x<start.x-.1);
});

test('walking slides along a wall and cannot cross it', () => {
  const sim = new Simulation(city({ buildings: [{ polygon: [[3, -60], [20, -60], [20, 60], [3, 60]] }] }));
  sim.cars = [];
  advance(sim, 3, { moveX: 1, moveZ: 1, run: true });
  assert.ok(sim.player.x <= 2.601);
  assert.ok(sim.player.z > 10);
  assert.equal(sim.isBlocked(sim.player.x, sim.player.z, 0.4), false);
});

test('a car stays inside world bounds without damage or heat from the map limit', () => {
  const sim = drivingCity(city({ bounds: { minX: -40, maxX: 40, minZ: -40, maxZ: 40 } }));
  sim.interact();
  advance(sim, 6, { forward: 1 });
  assert.ok(sim.player.z <= 37.961);
  assert.ok(sim.player.z > 30);
  assert.equal(sim.health, 100);
  assert.equal(sim.heat, 0);
});

test('both doors swing clear, carry the driver behind the wheel, and latch on a stopped exit',()=>{
  const model=generateVehicle(designFor('Honda','Civic',2016,'sedan'));
  const detail=createCar({model,shape:'sedan'}).userData.detail;
  const near=(a,b)=>assert.ok(Math.abs(a-b)<.012,a+' versus '+b);
  for(const fps of [15,60,120])for(const side of [-1,1]){
    const sim=drivingCity(city()),p=sim.player,car=sim.ownedCab;
    sim.moves=true;
    sim.carDetail=()=>detail;
    const a=1.243,c=Math.cos(a),s=Math.sin(a);
    Object.assign(car,{x:0,z:0,angle:a,_driven:true});
    Object.assign(p,{x:1.72*side*c-s*.41,z:-1.72*side*s-c*.41});
    assert.ok(sim.interact(car));
    assert.equal(car.doorSide,side);
    const entry=p.move;
    assert.equal(entry.kind,'door');
    assert.equal(sim.interact(),false);
    function complete(){
      let peak=0,closing=false;
      for(let i=0;p.move && i<fps*3;i++){
        const before=car.doorOpen||0;
        sim.step({},1/fps);
        if(car.doorOpen<before)closing=true;
        if(closing)assert.ok(car.doorOpen<=before+.0001);
        assert.ok(Math.abs(before-car.doorOpen)<.36);
        peak=Math.max(peak,car.doorOpen);
      }
      assert.ok(!p.move && peak>.7 && car.doorOpen===0);
    }
    complete();
    assert.equal(p.mode,'drive');
    near(entry.access.motion.x,detail.driver.position.x);
    near(entry.access.motion.z,detail.driver.position.z);
    assert.ok(sim.interact());
    const exit=p.move;
    assert.equal(exit.kind,'getOut');
    assert.ok(!car.doorOpen);
    near(p.x*c-p.z*s,entry.access.motion.x);
    near(p.x*s+p.z*c,entry.access.motion.z);
    complete();
    assert.equal(p.mode,'walk');
    near(p.x,exit.to.x);near(p.z,exit.to.z);
  }
});

test('you can bail out of a moving car, and a stop still uses the open door', () => {
  const sim = drivingCity(city({ buildings: [{ polygon: [[-8, -8], [-1.5, -8], [-1.5, 12], [-8, 12]] }] }));
  assert.equal(sim.interact(), true);
  const car = sim.cars.find(item => item.controlled);
  const started = { x: car.x, z: car.z };
  car.speed = 10;
  assert.equal(sim.interact(), true, 'a moving car can be exited');
  assert.equal(sim.player.mode, 'walk');
  assert.equal(car.controlled, false);
  assert.ok(Math.hypot(sim.player.velocityX, sim.player.velocityZ) > 4, 'you keep the car\'s speed');
  assert.equal(sim.player.grounded, false);
  advance(sim, 0.4);
  assert.ok(Math.hypot(car.x - started.x, car.z - started.z) > 1, 'the empty car keeps rolling');
  assert.equal(sim.interact(),false,'cannot reenter while leaving the seat');
  advance(sim,.32);
  assert.ok(sim.player.reaction?.fall,'the player has cleared the door and lost balance');
  advance(sim,2.83);
  assert.ok(!sim.player.move && !sim.player.reaction && sim.player.grounded);
  car.speed = 0; car.velocityX = 0; car.velocityZ = 0; car._loose = 0; car.parked = true;
  Object.assign(sim.player, { x: car.x + 2.2, z: car.z, velocityX: 0, velocityZ: 0, slide: 0, grounded: true });
  assert.equal(sim.interact(), true);
  car.speed = 0;
  assert.equal(sim.interact(), true);
  assert.equal(sim.player.mode, 'walk');
  assert.ok(sim.player.x > car.x);
  assert.equal(sim.isBlocked(sim.player.x, sim.player.z, 0.4), false);
  assert.equal(car.speed, 0);
  assert.equal(car.controlled, false);
});

test('a released jump survives a frame without a physics tick, fires once, and never crosses a reset',()=>{
  for(const press of [{jumpPressed:true},{handbrake:true}]){
    const sim=new Simulation(city({sampleSurface:()=>({elevation:0})}));
    sim.step(press,1/240);
    assert.equal(sim.player.grounded,true);
    sim.step({},1/240);
    assert.ok(!sim.player.grounded && sim.player.vy>3.9);
    advance(sim,1.4);
    assert.equal(sim.player.grounded,true);
    sim.step(press,1/240);
    sim.reset();
    sim.step({},1/60);
    assert.equal(sim.player.grounded,true);
    sim.step(press,1/240);
    sim.travelTo({x:5,z:8,exact:true});
    sim.step({},1/60);
    assert.equal(sim.player.grounded,true);
  }
});

test('stepping off a ledge gives a short grace period, jumping does not',()=>{
  const stepOff=()=>{
    const sim=new Simulation(city({sampleSurface:(_,z)=>({elevation:z<1?2:0})}));
    for(let i=0;i<180 && sim.player.grounded;i++)sim.step({moveZ:1},1/120);
    assert.ok(sim.player.vy<0);
    return sim;
  };
  const just=stepOff();
  just.step({},.05);
  just.step({jumpPressed:true},1/120);
  assert.ok(just.player.vy>4 && !just.player.grounded);
  just.step({},.025);
  const speed=just.player.vy;
  just.step({jumpPressed:true},1/120);
  assert.ok(just.player.vy<speed,'a second tap cannot add height');
  const late=stepOff();
  late.step({},.1);
  late.step({jumpPressed:true},1/120);
  assert.ok(late.player.vy<0);
  advance(late,1);
  assert.ok(late.player.grounded,'the late press expired before landing');
});

test('a fresh jump just before landing plants the feet briefly, never repeating a held button',()=>{
  for(const fps of [15,30,60,120,144]){
    const sim=new Simulation(city({sampleSurface:()=>({elevation:2})}));
    const p=sim.player;
    sim.step({handbrake:true},1/fps);
    for(let i=0;i<fps && p.vy> -3.2;i++)sim.step({},1/fps);
    assert.ok(!p.grounded);
    const held={handbrake:true};
    let plant=0;
    for(let i=0;i<35 && p.vy<=0;i++){
      sim.step(held,1/120);
      if(p.grounded)plant++;
    }
    assert.ok(plant>=5 && plant<=7 && p.vy>4,'brief foot contact at '+fps+' FPS');
    advance(sim,1.35,held,fps);
    assert.equal(p.grounded,true);
    assert.equal(p.y,2);
  }
});

test('an early press cannot cancel a hard landing or be banked across a seat or travel',()=>{
  for(const reason of ['speed','travel','seat']){
    const sim=new Simulation(city({sampleSurface:()=>({elevation:0})}));
    const p=sim.player;
    Object.assign(p,{y:.16,grounded:false,vy:reason==='speed'?-8:-3});
    sim.step({jumpPressed:true},1/120);
    for(let i=0;i<10 && !p.grounded;i++)sim.step({},1/120);
    assert.equal(p.grounded,true);
    if(reason==='travel')sim.travelTo({x:5,z:9,exact:true});
    if(reason==='seat'){
      assert.ok(sim.sit({x:1,y:0,z:0,heading:0,seatKind:'stool',seatHeight:.75}));
      sim.step({},1/120);
      assert.ok(sim.stand());
    }
    advance(sim,.22);
    assert.ok(p.grounded,reason);
  }
});

test('jumping leaves the ground and a ledge becomes a fall', () => {
  const flat = new Simulation(city({ sampleSurface: () => ({ elevation: 3 }) }));
  assert.equal(flat.player.y, 3);
  flat.step({ handbrake: true }, 1 / 60);
  assert.equal(flat.player.grounded, false);
  assert.ok(flat.player.y > 3.05 && flat.player.vy>3.9);
  for (let i = 0; i < 180 && flat.player.grounded === false; i++) flat.step({}, 1 / 120);
  assert.equal(flat.player.grounded, true);
  assert.equal(flat.player.y, 3);
  assert.equal(flat.health, 100, 'a hop is not a fall');
  const ledge = new Simulation(city({ sampleSurface: (x, z) => ({ elevation: z < 2 ? 8 : 0 }) }));
  assert.equal(ledge.player.y, 8);
  for(let i=0;i<360 && !ledge.player.reaction;i++)ledge.step({moveZ:1},1/120);
  assert.ok(ledge.player.reaction?.fall && !ledge.player.grounded && ledge.player.y>1,'the tumble begins before impact');
  assert.equal(ledge.health,100);
  advance(ledge, 3, { moveZ: 1 });
  assert.ok(ledge.player.z > 2, 'you can walk off the ledge');
  assert.ok(ledge.player.y < 1, 'and fall to the ground below');
  assert.ok(ledge.health < 100, 'a long fall hurts');
});

test('delivery pays once, can be repeated, and will not complete at high speed', () => {
  const sim = drivingCity(city());
  sim.interact();
  assert.equal(sim.startMission(), true);
  assert.equal(sim.startMission(), false);
  const car = sim.cars.find(item => item.controlled);
  Object.assign(car, { x: sim.mission.target.x, z: sim.mission.target.z, speed: 10 });
  sim.step({}, 1 / 60);
  assert.equal(sim.mission.phase, 'active');
  car.speed = 0;
  sim.step({}, 1 / 60);
  assert.equal(sim.mission.phase, 'complete');
  assert.equal(sim.deliveries, 1);
  const cash = sim.cash;
  advance(sim, 2);
  assert.equal(sim.cash, cash);
  const firstTarget = sim.mission.target.name;
  assert.equal(sim.startMission(), true);
  assert.notEqual(sim.mission.target.name, firstTarget);
  Object.assign(car, { x: sim.mission.target.x, z: sim.mission.target.z, speed: 0 });
  sim.step({}, 1 / 60);
  assert.equal(sim.deliveries, 2);
  assert.ok(sim.cash > cash);
});

test('an expired delivery fails without paying', () => {
  const sim = new Simulation(city());
  sim.startMission();
  sim.mission.timeLeft = 0.01;
  sim.step({}, 1 / 30);
  assert.equal(sim.mission.phase, 'failed');
  assert.equal(sim.cash, 0);
  assert.equal(sim.deliveries, 0);
});

test('heat clears after escaping patrol sight', () => {
  const sim = new Simulation(city());
  sim.heat = 2;
  advance(sim, 8);
  assert.equal(sim.heat, 2);
  advance(sim, 30);
  assert.equal(sim.heat, 0);
});

test('recovery retains completed progress and cancels an active job', () => {
  const sim = new Simulation(city());
  sim.cash = 250;
  sim.deliveries = 2;
  sim.startMission();
  sim.heat = 2;
  sim.health = 25;
  sim.reset();
  assert.equal(sim.cash, 250);
  assert.equal(sim.deliveries, 2);
  assert.equal(sim.health, 100);
  assert.equal(sim.heat, 0);
  assert.equal(sim.mission.phase, 'failed');
  assert.equal(sim.player.mode, 'walk');
});

test('road crossings become junctions and directed police routes obey one-way streets', () => {
  const roads = [
    { id: 'east', name: 'Prince Street', points: [[-80, 0], [80, 0]], width: 12, oneway: true },
    { id: 'north', name: 'Broadway', points: [[0, -80], [0, 80]], width: 14, oneway: true },
  ];
  const sim = new Simulation(city({ roads }));
  const junction = sim._graph.nodes.find(node => Math.abs(node.x) < 0.1 && Math.abs(node.z) < 0.1);
  assert.ok(junction, 'the crossing exists even without an explicit shared OSM vertex');
  assert.equal(junction.edges.length, 2);
  for (const edge of sim._graph.edges) {
    if (edge.road.id === 'east') assert.ok(edge.to.x > edge.from.x);
    if (edge.road.id === 'north') assert.ok(edge.to.z > edge.from.z);
  }
  const approach = sim._graph.edges.find(edge => edge.from.x === -80);
  const police = sim._makeCar('test-police', 'police', sim._lanePoint(approach, 0.5), approach.angle, approach);
  sim.player.x = 0;
  sim.player.z = 70;
  sim._routePolice(police);
  assert.ok(police._route.length > 0);
  assert.equal(police._route[0].road.id, 'north');
  assert.equal(police._route.at(-1).to.z, 80);
  assert.equal(sim.getStreet(), 'Broadway');
  // The south end of the block is closer to the call. Stopping the route
  // there used to leave the next turn to random traffic.
  sim._routePolice(police,{x:4,z:31});
  assert.equal(police._route.length,1);
  assert.equal(police._route[0].road.id,'north');
});

test('polygons with either winding and boundary points block placement', () => {
  const polygon = [[10, 10], [20, 10], [20, 20], [10, 20]];
  for (const ring of [polygon, [...polygon].reverse()]) {
    const sim = new Simulation(city({ buildings: [{ polygon: ring }] }));
    assert.equal(sim.isBlocked(15, 15), true);
    assert.equal(sim.isBlocked(10, 15), true);
    assert.equal(sim.isBlocked(9.7, 15, 0.4), true);
    assert.equal(sim.isBlocked(9, 15, 0.4), false);
    const point = sim._resolvePosition(10, 15, 0.4);
    assert.equal(sim.isBlocked(point.x, point.z, 0.4), false);
  }
});

test('clipped one-way exits recycle offscreen and keep actual SoHo traffic moving', () => {
  const soho = JSON.parse(readFileSync(new URL('../dist/city.json', import.meta.url), 'utf8'));
  const sim = new Simulation(soho);
  assert.equal(sim.cars.length, 15);
  assert.equal(sim.cars.includes(sim.ownedCab),false);
  for (let second = 0; second < 120; second++) {
    advance(sim, 1);
    for (const car of sim.cars) assert.equal(sim._carContact(car.x, car.z, car.angle), null, `${car.id} entered a building or crossed the world boundary`);
  }
  assert.ok(sim.cars.filter(car => car.speed > 2).length >= 8, 'traffic continues instead of accumulating permanently at map exits');
  assert.equal(sim.startMission(), true);
  assert.equal(sim.isBlocked(sim.mission.target.x, sim.mission.target.z, 1), false);
});


test('terrain grounding follows walking, vehicle wheel supports, exits and travel', () => {
  const elevation=(x,z)=>18+x*.08+z*.12;
  const sim=drivingCity(city({sampleSurface:(x,z)=>({elevation:elevation(x,z)})}));
  assert.equal(sim.player.y,elevation(sim.player.x,sim.player.z));
  advance(sim,.5,{moveZ:1});
  assert.equal(sim.player.y,elevation(sim.player.x,sim.player.z));
  sim.reset();assert.ok(sim.interact());
  advance(sim,2,{forward:1,turn:.2});
  const car=sim.cars.find(car=>car.controlled),s=Math.sin(car.angle),c=Math.cos(car.angle);
  assert.ok(Math.abs(car.pitch+Math.atan(.08*s+.12*c))<1e-10);
  assert.ok(Math.abs(car.roll-Math.atan(.08*c-.12*s))<1e-10);
  const {front,rear}=car.identity.asset.wheels,midpoint=(front+rear)/2;
  assert.ok(Math.abs(car.y-elevation(car.x+midpoint*s,car.z+midpoint*c))<1e-10);
  assert.equal(sim.player.y,car.y);
  car.speed=0;sim.player.speed=0;assert.ok(sim.interact());
  assert.equal(sim.player.y,elevation(sim.player.x,sim.player.z));
  sim.travelTo({x:100,z:150,angle:0});
  assert.equal(sim.player.y,elevation(sim.player.x,sim.player.z));
  sim.setActiveCity({sampleSurface:()=>({elevation:NaN})});
  assert.equal(sim.player.y,0,'unavailable measurements retain a finite fallback');
});

test('mapped inland water stops cars without damage and retains mapped crossings', () => {
  const water=(x,z,r)=>z+r>22?{kind:'water',nx:0,nz:-1,depth:z+r-22}:null;
  const sim=drivingCity(city({landscapeContact:water}));
  sim.interact();advance(sim,5,{forward:1});
  assert.ok(sim.player.z<22);assert.equal(sim.health,100);assert.equal(sim.heat,0);
  const crossing=drivingCity(city({landscapeContact:water,roads:[{id:'bridge',name:'Mapped crossing',width:12,points:[[0,-100],[0,100]]}]}));
  assert.equal(crossing.isBlocked(0,40,.5),false);
  assert.equal(crossing.isBlocked(20,40,.5),true);
  assert.equal(crossing.isBlocked(20,40,.5,{ignoreWater:true}),false,'camera can look above the water');
  crossing.setActiveCity({buildings:[{polygon:[[18,38],[22,38],[22,42],[18,42]]}]});
  assert.equal(crossing.isBlocked(20,40,.5,{ignoreWater:true}),true,'camera still avoids walls beside the pond');
});

test('kerbside cars appear in free spaces, leave with them, and stay once driven', () => {
  const sim = new Simulation(city());
  const before = sim.cars.length, spaces = [{ id: 'kerb:a', x: 40, z: 31 , angle: Math.PI / 2 }, { id: 'kerb:b', x: 47, z: 31, angle: Math.PI / 2 }, { id: 'kerb:bad', x: NaN, z: 0, angle: 0 }];
  const placed = sim.syncParkedCars(spaces);
  assert.ok(placed >= 1 && placed <= 2);
  const parked = sim.cars.filter(car => car._kerb);
  assert.equal(parked.length, placed);
  for (const car of parked) { assert.equal(car.parked, true); assert.equal(car.type, 'sedan'); assert.ok(Number.isFinite(car.y ?? 0)); }
  assert.equal(sim.syncParkedCars(spaces), placed, 'syncing again changes nothing');
  assert.equal(sim.cars.length, before + placed);
  // A space next to the player, or on top of another car, is left empty.
  assert.equal(sim.syncParkedCars([...spaces, { id: 'kerb:me', x: sim.player.x + 1, z: sim.player.z, angle: 0 }, { id: 'kerb:dup', x: parked[0].x + .5, z: parked[0].z, angle: parked[0].angle }]), placed);
  // Once driven, a kerbside car is the player's and outlives its space.
  parked[0].controlled = true;
  assert.equal(sim.syncParkedCars([]), 0);
  assert.ok(sim.cars.includes(parked[0]) && !parked[0]._kerb);
  assert.equal(sim.cars.length, before + 1);
  parked[0].controlled = false;
  sim.syncParkedCars([]);
  assert.ok(sim.cars.includes(parked[0]), 'it is not swept away when the player gets out');
});

test('kerbside cars keep their identity and leave the traffic sequence alone', () => {
  const spaces = Array.from({ length: 12 }, (_, i) => ({ id: `kerb:${i}`, x: 60 + i * 6, z: 40, angle: Math.PI / 2 }));
  const a = new Simulation(city()), b = new Simulation(city());
  const sequence = a._rngState;
  assert.equal(a.syncParkedCars(spaces), 12);
  assert.equal(a._rngState, sequence, 'parking cars draws nothing from the traffic generator');
  b.syncParkedCars([...spaces].reverse());
  const paint = sim => Object.fromEntries(sim.cars.filter(car => car._kerb).map(car => [car.id, car.color]));
  assert.deepEqual(paint(a), paint(b), 'a space holds the same car whatever order it was filled in');
  assert.ok(new Set(Object.values(paint(a))).size >= 4, 'the kerb is not one colour');
  // Traffic then behaves exactly as it would on empty kerbs far away.
  const plain = new Simulation(city());
  advance(a, 2); advance(plain, 2);
  const traffic = sim => sim.cars.filter(car => !car._kerb).map(car => [car.id, +car.x.toFixed(6), +car.z.toFixed(6)]);
  assert.deepEqual(traffic(a), traffic(plain));
});

test('getting into a kerbside car makes it an ordinary car at once', () => {
  const sim = new Simulation(city());
  sim.syncParkedCars([{ id: 'kerb:mine', x: sim.player.x - 3.2, z: sim.player.z - 8, angle: 0 }]);
  const car = sim.cars.find(item => item.id === 'kerb:mine');
  assert.ok(car?._kerb);
  sim.player.x = car.x - 2.2; sim.player.z = car.z;
  assert.equal(sim.getNearbyCar(), car);
  assert.equal(sim.interact(), true);
  assert.equal(sim.player.vehicleId, 'kerb:mine');
  assert.equal(car._kerb, false, 'so it is drawn and simulated as the player\'s car from this frame');
});

test('stopped cars share contact between ticks but refreshed terrain and player support still take effect', () => {
  let samples=0, rise=0;
  const sim=new Simulation(city({sampleSurface:(x,z)=>{samples++;return {elevation:x*.03+z*.02+rise};}}));
  const cars=sim.cars=Array.from({length:24},(_,id)=>({id:'standing'+id,x:id,z:10,angle:0,parked:true,
    identity:{asset:{wheels:{x:.8,front:1.25,rear:-1.25}}}}));
  sim.updateGrounding();
  const car=cars[3];
  samples=0;
  for(let i=0;i<24;i++)sim.updateGrounding(true);
  assert.equal(samples,24*(5+1),'one refresh for each car plus the player on foot every step');
  car.x+=.1;
  sim.updateGrounding(true);
  assert.ok(Math.abs(car.y-(car.x*.03+.2))<1e-5);
  const wheels=car.wheelHeights;
  car.angle=.5;
  sim.updateGrounding(true);
  assert.notDeepEqual(wheels,car.wheelHeights);
  sim.player.standing={id:car.id};
  for(let i=0;i<3;i++){
    rise+=.35;sim.updateGrounding(true);
    assert.ok(Math.abs(car.y-(car.x*.03+.2+rise))<1e-5);
  }
  sim.player.standing=null;
  rise=3;
  sim.updateGrounding();
  for(const c of cars)assert.ok(Math.abs(c.y-(c.x*.03+.2+rise))<1e-5);
});

test('standing kerbside cars are re-seated on the ground a few at a time', () => {
  let samples = 0;
  const sim = new Simulation(city({ sampleSurface: (x, z) => { samples++; return { elevation: x * .01 }; } }));
  const spaces = Array.from({ length: 96 }, (_, i) => ({ id: `kerb:${i}`, x: -300 + (i % 48) * 6, z: i < 48 ? 200 : 230, angle: Math.PI / 2 }));
  assert.equal(sim.syncParkedCars(spaces), 96);
  for (const car of sim.cars.filter(item => item._kerb)) assert.ok(Math.abs(car.y - car.x * .01) < .05, 'each is on the ground from the start');
  const others = sim.cars.length - 96;
  samples = 0; sim.updateGrounding();
  // Five samples a car: every other car each time, and one kerbside car in twenty-four.
  assert.ok(samples <= (others + 96 / 24 + 2) * 5, `${samples} samples for ${sim.cars.length} cars`);
  // Over a full rotation the ground under every one of them is read again.
  const seen = new Set(), original = sim._sampleSurface;
  sim._sampleSurface = (x, z, options) => { for (const car of sim.cars) if (car._kerb && Math.abs(car.x - x) < 1e-9 && Math.abs(car.z - z) < 1e-9) seen.add(car.id); return original(x, z, options); };
  for (let i = 0; i < 24; i++) sim.updateGrounding();
  assert.equal(seen.size, 96);
});

// A one-way avenue running north (toward -Z), crossed by a two-way street at the origin.
const street = (id, name, points, width, oneway = false) => ({ id, name, points, width, oneway, kind: 'residential', roadwayType: 1, fromLevel: 13, toLevel: 13 });
const crossing = (extra = {}) => city({ roads: [street('ave', '7 AVE', [[0, 400], [0, -400]], 18, 'yes'), street('st', 'W 42 ST', [[-400, 0], [400, 0]], 9)], spawn: { x: 150, z: 150, angle: 0 }, ...extra });
const edgeInto = (sim, from, to) => sim._graph.edges.find(edge => Math.hypot(edge.from.x - from[0], edge.from.z - from[1]) < 1 && Math.hypot(edge.to.x - to[0], edge.to.z - to[1]) < 1);
function lone(sim, edge, back) {
  // One car on `edge`, `back` metres before its end, and nothing else on the road.
  sim.cars = sim.cars.filter(car => car.id === 'player-taxi');
  const t = 1 - back / edge.length, point = sim._lanePoint(edge, t);
  const car = sim._makeCar('probe', 'sedan', point, edge.angle, edge);
  car.speed = car._cruise; sim.cars.push(car);
  return car;
}

test('a stopped queue behind parked cars gets one terrain refresh per car at any fleet offset',()=>{
  let rise=0,samples=0;
  const sim=new Simulation(crossing({sampleSurface:()=>{samples++;return {elevation:rise};}}));
  const edge=edgeInto(sim,[0,400],[0,0]);
  const cars=Array.from({length:24},(_,i)=>sim._makeCar('waiting-'+i,'sedan',sim._lanePoint(edge,.1+i/38),edge.angle,edge));
  sim.cars=[sim._makeCar('parked','sedan',{x:20,z:80},0),...cars];
  sim.updateGrounding();
  for(const c of cars)assert.equal(c.y,0);
  samples=0;rise=.3;
  for(let i=0;i<24;i++)sim.updateGrounding(true);
  for(const c of cars)assert.equal(c.y,rise);
  assert.equal(samples,25*5+24);
  samples=0;
  for(let i=0;i<24;i++){
    for(const car of cars)car.z-=.00005;
    sim.updateGrounding(true);
  }
  assert.equal(samples,25*5+24,'a driver settling at a stop keeps the same refresh interval');
  rise=2;
  sim.updateGrounding();
  for(const c of cars)assert.equal(c.y,rise);
});

test('rolling wheel samples follow cumulative movement, sharp changes, nearby cars and the player',()=>{
  const sim=new Simulation(crossing({sampleSurface:(x,z)=>({elevation:z*.04})}));
  const edge=edgeInto(sim,[0,400],[0,0]);
  const car=lone(sim,edge,180);
  Object.assign(sim.player,{x:car.x+23,z:car.z});
  sim.updateGrounding();
  let samples=0;
  for(let i=0;i<60;i++){
    const last=car.wheelHeights;
    car.z-=.023;
    sim.updateGrounding(true);
    if(car.wheelHeights!==last)samples++;
    assert.ok(Math.abs(car.z-car._groundContact.z)<.1);
  }
  assert.ok(samples>=15 && samples<24);
  car.angle+=.2;
  sim.updateGrounding(true);
  assert.equal(car._groundContact.angle,car.angle);
  car.z+=130;
  sim.updateGrounding(true);
  assert.equal(car._groundContact.z,car.z);
  for(const occupied of [true,false]){
    sim.player.standing=occupied?{id:car.id}:null;
    if(!occupied)Object.assign(sim.player,{x:car.x+7,z:car.z});
    for(let i=0;i<6;i++){
      car.z-=.01;
      sim.updateGrounding(true);
      assert.equal(car._groundContact.z,car.z);
    }
  }
});

test('wet traffic approaches a moving lead car more gently and keeps a longer buffer',()=>{
  function follow(wetness){
    const sim=new Simulation(crossing()),edge=edgeInto(sim,[0,400],[0,0]);
    sim.roadWetness=wetness;
    const leader=lone(sim,edge,280), follower=sim._makeCar('follower','sedan',sim._lanePoint(edge,.21),edge.angle,edge);
    leader._cruise=leader.speed=6;
    follower._cruise=follower.speed=12;
    sim.cars.push(follower);
    advance(sim,12);
    return {speed:leader.speed,gap:follower.z-leader.z};
  }
  const dry=follow(0),wet=follow(1);
  assert.ok(wet.speed<dry.speed*.95);
  assert.ok(wet.gap>dry.gap+1 && wet.gap<dry.gap+6);
});

test('drivers leave braking room behind a moving van and a bumper gap when it stops', () => {
  const sim = new Simulation(crossing()), edge = edgeInto(sim, [0,400], [0,0]);
  const leader = lone(sim,edge,280), follower = sim._makeCar('follower','sedan',sim._lanePoint(edge,.21),edge.angle,edge);
  leader.identity = {asset:{design:{L:6}}};
  leader._cruise = leader.speed = 6;
  follower._cruise = follower.speed = 12;
  sim.cars.push(follower);
  const gap = () => Math.hypot(leader.x-follower.x,leader.z-follower.z) - 5.3;
  advance(sim,12);
  assert.ok(gap()>9 && gap()<14);
  leader._cruise = 0;
  advance(sim,14);
  assert.ok(gap()>2 && gap()<3.5);
  assert.ok(follower.speed<.1);
});

test('a closing driver lifts off sooner when there is room to brake behind a slow vehicle',()=>{
  const run=metres=>{
    const sim=new Simulation(crossing()),edge=edgeInto(sim,[0,400],[0,0]);
    const front=lone(sim,edge,220);
    const tail=sim._makeCar('tail','sedan',sim._lanePoint(edge,1-(220+metres)/edge.length),edge.angle,edge);
    front.speed=front._cruise=1;
    tail.speed=tail._cruise=12;
    sim.cars.push(tail);
    let peak=0,jerk=0,last=0;
    for(let i=0;i<600;i++){
      const before=tail.speed;
      sim.step({},1/60);
      const a=(tail.speed-before)*60;
      peak=Math.max(peak,-a);
      jerk=Math.max(jerk,Math.abs(a-last)*60);
      last=a;
      assert.ok(tail.z-front.z>7);
    }
    assert.ok(Math.abs(tail.speed-front.speed)<.15);
    return {peak,jerk};
  };
  const close=run(30),early=run(55);
  assert.ok(early.peak<3.3 && early.jerk<8);
  assert.ok(close.peak>early.peak && close.peak<4.5);
});

test('drivers watch both ends of the car at a crossing and let people finish crossing',()=>{
  function drive(offset,side,along=0){
    const sim=new Simulation(crossing()),edge=edgeInto(sim,[0,400],[0,0]);
    const car=lone(sim,edge,238);
    sim.cars=[car];
    car.y=0;car._cruise=car.speed=9;
    const walker={x:car.x+offset,z:car.z-22,y:0,gaitX:side,gaitZ:along};
    sim.setWalkers([walker],[]);
    let peak=0,nearest=Infinity;
    for(let i=0;i<540;i++){
      const pace=car.speed;
      sim._traffic(car,1/60);
      sim.elapsed+=1/60;
      peak=Math.max(peak,(pace-car.speed)*60);
      if(Math.abs(walker.x-car.x)<1.65){
        nearest=Math.min(nearest,car.z-walker.z-car.identity.asset.design.L/2);
      }
      walker.x+=side/60;walker.z+=along/60;
    }
    return {peak,nearest,end:car.speed};
  }
  for(const [x,vx] of [[4.7,-1.44],[-6,1.7]]){
    const {peak,nearest,end}=drive(x,vx);
    assert.ok(peak>1.5 && peak<4);
    assert.ok(nearest>1 && nearest<5.5);
    assert.ok(end>7);
  }
  assert.equal(drive(1,1.61).peak,0,'cleared before arrival');
  assert.equal(drive(-2.5,0,-1.447).peak,0,'parallel sidewalk');
  assert.ok(drive(0,0,-1.447).nearest>2,'follow someone walking in the lane');
});

test('traffic stops behind a scheduled bus on the same road level and resumes when it leaves', () => {
  const sim=new Simulation(crossing()),edge=edgeInto(sim,[0,400],[0,0]);
  const car=lone(sim,edge,305),point=sim._lanePoint(edge,.45);
  const bus={...point,y:0,angle:edge.angle};
  sim.setRoadBuses([bus]);
  advance(sim,16);
  const gap=car.z-bus.z-6-2.3;
  assert.ok(gap>2 && gap<3.5,`stopped ${gap.toFixed(2)} m behind the bus`);
  assert.ok(car.speed<.1);
  bus.y=8;
  advance(sim,5);
  assert.ok(car.z<bus.z,'a bus on a higher road layer does not hold up the lane below');
});

test('parking does not stream a car into either end of an active bus',()=>{
  const sim=new Simulation(city());sim.cars=[];
  const spot={id:'kerb:bus',x:2,z:-30,angle:Math.PI/2};
  sim.setRoadBuses([{x:-5,z:-30,y:8,angle:Math.PI/2}]);
  assert.equal(sim.syncParkedCars([spot]),0);
  sim.setRoadBuses([]);
  assert.equal(sim.syncParkedCars([spot]),1);
  sim.setRoadBuses([{x:14,z:-30,y:8,angle:Math.PI/2}]);
  assert.equal(sim.syncParkedCars([{...spot,x:9}]),0);
});

test('a car cannot pass through the flank or end of a bus on a long frame',()=>{
  for(const angle of [0,.68,Math.PI/2]){
    const sim=drivingCity(city());sim.interact();
    const car=sim.cars.find(c=>c.controlled);
    const bus=Object.freeze({x:0,y:0,z:17,angle,speed:0});
    Object.assign(car,{z:6,speed:30});
    sim.setRoadBuses([bus]);
    sim.step({forward:1},.25);
    sim.step({forward:1},.25);
    assert.ok(car.z>6);
    // An oblique impact can slide along the side. Measure clearance on
    // the original side of that face, rather than on the world Z axis.
    if(angle===0)assert.ok(car.z<bus.z-8);
    else assert.ok(car.x*Math.cos(angle)-(car.z-bus.z)*Math.sin(angle)>2.1);
    assert.ok(Number.isFinite(car.speed) && car.damage>0);
    assert.equal(sim._vehicleHit(car),null);
  }
});

test('two NPC drivers make bumper contact when the follower has too little distance to brake', () => {
  const sim = new Simulation(crossing()), edge = edgeInto(sim, [0, 400], [0, 0]);
  const leader = sim._makeCar('slow', 'sedan', sim._lanePoint(edge, .5), edge.angle, edge);
  const follower = sim._makeCar('fast', 'sedan', sim._lanePoint(edge, .5 - 5 / edge.length), edge.angle, edge);
  leader.speed = leader._cruise = 2;
  follower.speed = follower._cruise = 16;
  sim.cars = [leader, follower];
  for (let i = 0; i < 60 && !follower.damage; i++) {
    sim.step({}, 1 / 120);
    assert.equal(sim._vehicleHit(follower), null);
  }
  assert.ok(follower.damage > 0 && leader.damage > 0);
  assert.ok(leader.speed > 2 && follower.speed < 16);
  assert.ok(leader.speed > follower.speed, 'the two bumpers separate after impact');
  assert.equal(sim.heat,0);
});

test('junctions are planned from the streets that meet, and from what the city lists', () => {
  const sim = new Simulation(crossing());
  assert.equal(sim.junctions.length, 1);
  const [junction] = sim.junctions;
  assert.deepEqual([junction.x, junction.z, junction.plan.control, junction.plan.cycle], [0, 0, 'signal', 90]);
  assert.deepEqual(junction.plan.widths, [18, 9]);
  assert.equal(junction.arms.length, 4);
  assert.deepEqual(junction.arms.map(arm => arm.name).sort(), ['7 AVE', '7 AVE', 'W 42 ST', 'W 42 ST']);
  // Each edge knows which street it arrives by: the avenue is the main one.
  assert.equal(edgeInto(sim, [0, 400], [0, 0]).arrives, 0); assert.equal(edgeInto(sim, [400, 0], [0, 0]).arrives, 1);
  // Two side streets get stop signs; the city's list makes the same corner a signal with a head start.
  const quiet = [street('a', 'A ST', [[0, 300], [0, -300]], 9), street('b', 'B ST', [[-300, 0], [300, 0]], 9)];
  assert.equal(new Simulation(city({ roads: quiet })).junctions[0].plan.control, 'allway');
  const listed = new Simulation(city({ roads: quiet, signalHints: (x, z) => ({ lpi: Math.hypot(x, z) < 30, exclusive: false, core: false }) })).junctions[0].plan;
  assert.equal(listed.control, 'signal'); assert.deepEqual(listed.lead, [7, 7]);
  // A plan depends only on place: reloading the streets does not restart the cycle.
  const again = new Simulation(crossing());
  again.setActiveCity({ roads: crossing().roads.map(road => ({ ...road })) });
  assert.deepEqual(again.junctions[0].plan, junction.plan);
  // A bridge passing over a street is not a junction.
  const over = new Simulation(city({ roads: [street('a', 'A ST', [[0, 300], [0, -300]], 18), { ...street('b', 'RAMP', [[-300, 0], [300, 0]], 12), kind: 'bridge', fromLevel: 15, toLevel: 15 }] }));
  assert.equal(over.junctions.length, 0);
});

test('traffic waits at a red light behind the stop line and goes on green', () => {
  const sim = new Simulation(crossing()), plan = sim.junctions[0].plan;
  const edge = edgeInto(sim, [400, 0], [0, 0]), line = stopDistance(plan, 1);
  // Start the side street's wait just after its green has ended.
  const greenStart = plan.offset + plan.lead[0] + plan.green[0] + 5 + plan.lead[1];
  sim.elapsed = greenStart + plan.green[1] + 3.5;
  assert.equal(vehicleAspect(plan, 1, sim.elapsed).aspect, 'red');
  const car = lone(sim, edge, 60);
  const wait = vehicleAspect(plan, 1, sim.elapsed).remaining;
  advance(sim, wait - 2);
  assert.ok(car.speed < .2, `stopped: ${car.speed.toFixed(2)} m/s`);
  const nose = car.x - 2.3;
  assert.ok(nose > line - .3 && nose < line + 3.5, `nose ${nose.toFixed(1)} m from the junction, line at ${line.toFixed(1)}`);
  advance(sim, 8);
  assert.ok(car.speed > 3 && car.x < line - 2, 'green: it has set off and crossed the line');
  // A patrol answering a call does not wait.
  sim.elapsed = greenStart + plan.green[1] + 3.5;
  const patrol = lone(sim, edge, 60); patrol.type = 'police'; sim.heat = 1;
  advance(sim, 9);
  assert.ok(patrol._edge !== edge || patrol.x < line - 3, 'the patrol went through on red');
});

test('a hired cab waits at a red light until its passenger asks the driver to hurry',()=>{
  const sim=new Simulation(crossing()),plan=sim.junctions[0].plan;
  const edge=edgeInto(sim,[400,0],[0,0]), next=edgeInto(sim,[0,0],[-400,0]);
  sim.elapsed=plan.offset+plan.lead[0]+plan.green[0]+5+plan.lead[1]+plan.green[1]+3.5;
  const car=lone(sim,edge,30);Object.assign(car,{hired:true,_route:[next]});
  advance(sim,6);
  assert.equal(vehicleAspect(plan,1,sim.elapsed).aspect,'red');
  assert.ok(car.x>stopDistance(plan,1));
  car.rideHurry=true;car._cruise=30;
  advance(sim,4);
  assert.equal(vehicleAspect(plan,1,sim.elapsed).aspect,'red');
  assert.ok(car.x<stopDistance(plan,1)-2);assert.equal(car.siren,false);
});

test('a hurried D Ride passes a queue of bikes and a car on the left, then rejoins its booked lane',()=>{
  const sim=new Simulation(crossing()),edge=edgeInto(sim,[0,400],[0,0]);
  const cab=lone(sim,edge,250);
  Object.assign(cab,{hired:true,rideHurry:true,speed:0,_cruise:28});
  const at=d=>sim._lanePoint(edge,(150+d)/edge.length);
  const bikes=[4.2,10,15].map(d=>({...at(d),y:0,speed:0,heading:edge.angle,edge:{lane:{}}}));
  sim.setWalkers(bikes);
  const stopped=sim._makeCar('queued-car','sedan',at(23),edge.angle);
  sim.cars.push(stopped);
  let left=0;
  for(let i=0;i<600 && cab.z>195;i++){
    sim.step({},1/30);
    left=Math.max(left,at(0).x-cab.x);
    for(const bike of bikes)assert.equal(sim._nearCar(bike.x,bike.z,.35,stopped.id)?.car===cab,false);
    assert.equal(sim._vehicleHit(cab),null);
  }
  assert.ok(left>2.4,'pulled left of the queue');
  assert.ok(cab.z<196,'cleared the last stopped car');
  assert.ok(Math.abs(cab.x-at(0).x)<.5,'returned to the booked lane');
});

test('a hurried D Ride completes a pass around moving traffic',()=>{
  const sim=new Simulation(crossing()),edge=edgeInto(sim,[0,400],[0,0]);
  const cab=lone(sim,edge,320),leader=sim._makeCar('leader','sedan',sim._lanePoint(edge,.24),edge.angle,edge);
  Object.assign(cab,{hired:true,rideHurry:true,speed:14,_cruise:32});
  leader.speed=leader._cruise=10.5;
  sim.cars.push(leader);
  for(let i=0;i<450 && cab.z>leader.z-12;i++){
    sim.step({},1/30);
    assert.equal(sim._vehicleHit(cab),null);
  }
  assert.ok(cab.z<leader.z-10,'accelerated past the moving car');
});

test('a hurried D Ride waits for an oncoming car before passing on a two-way street',()=>{
  const sim=new Simulation(crossing()),edge=edgeInto(sim,[400,0],[0,0]);
  const cab=lone(sim,edge,200);
  Object.assign(cab,{hired:true,rideHurry:true,speed:0,_cruise:26});
  const bike={...sim._lanePoint(edge, .515),y:0,speed:0,heading:edge.angle,edge:{lane:{}}};
  sim.setWalkers([bike]);
  const reverse=edgeInto(sim,[0,0],[400,0]);
  const oncoming=sim._makeCar('oncoming','sedan',sim._lanePoint(reverse,.43),reverse.angle,reverse);
  oncoming.speed=oncoming._cruise=11;
  sim.cars.push(oncoming);sim.updateGrounding();
  for(let i=0;i<25;i++){sim.step({},1/30);assert.ok(!cab._ridePlan.offset);assert.equal(sim._vehicleHit(cab),null);}
  for(let i=0;i<450 && cab.x>175;i++){sim.step({},1/30);assert.equal(sim._vehicleHit(cab),null);}
  assert.ok(cab.x<=175,'passed the bike once the opposing lane cleared');
});

test('a hurried D Ride yields to moving cross traffic and then clears the red light',()=>{
  const sim=new Simulation(crossing()),edge=edgeInto(sim,[400,0],[0,0]);
  const next=edgeInto(sim,[0,0],[-400,0]),cab=lone(sim,edge,23);
  const plan=edge.to.plan;
  sim.elapsed=plan.offset+plan.lead[0]+plan.green[0]+5+plan.lead[1]+plan.green[1]+3.5;
  Object.assign(cab,{hired:true,rideHurry:true,speed:13,_cruise:32,_route:[next]});
  const cross=edgeInto(sim,[0,400],[0,0]);
  const traffic=sim._makeCar('crossing','sedan',sim._lanePoint(cross,.9675),cross.angle,cross);
  traffic.speed=traffic._cruise=13;
  sim.cars.push(traffic);sim.updateGrounding();
  let slowest=cab.speed;
  for(let i=0;i<240 && cab.x>-15;i++){
    traffic.z-=traffic.speed/30;
    sim.elapsed+=1/30;sim._traffic(cab,1/30);
    slowest=Math.min(slowest,cab.speed);
    assert.equal(sim._vehicleHit(cab),null);
  }
  assert.ok(slowest<11,'braked for the car approaching from the side');
  assert.ok(cab.x<=-15,'continued across after the conflict cleared');
  assert.equal(vehicleAspect(plan,edge.arrives,sim.elapsed).aspect,'red');
});

test('a driver stops with the front bumper behind the painted stripe for its approach', () => {
  const sim = new Simulation(crossing()), plan = sim.junctions[0].plan;
  const edge = edgeInto(sim, [400, 0], [0, 0]), lane = sim._lanePoint(edge,1);
  const matches = [];
  matches[edge.arrivalArm] = {nx:1,nz:0,stopLine:{ax:24,az:lane.z-3,bx:24,bz:lane.z+3}};
  sim.paintedCrossings = new Map([[plan,matches]]);
  sim.elapsed = plan.offset + plan.lead[0] + plan.green[0] + 5 + plan.lead[1] + plan.green[1] + 3.5;
  const car = lone(sim,edge,65);
  advance(sim,vehicleAspect(plan,1,sim.elapsed).remaining-2);
  assert.ok(car.speed < .2 && car.x-2.3 >= 24 && car.x-2.3 < 27);
});

test('a signal is visible through short centreline pieces on both sides of the stop line',()=>{
  for(const cuts of [[4],[9],[12],[19],[34],[4,7,9,11,16,22]]){
    const roads=[street('ave','7 AVE',[[0,400],[0,-400]],18,'yes'),
      street('st','W 42 ST',[[-400,0],[0,0],...cuts.map(x=>[x,0]),[400,0]],9)];
    const sim=new Simulation(crossing({roads}));
    const final=edgeInto(sim,[cuts[0],0],[0,0]),first=edgeInto(sim,[400,0],[cuts.at(-1),0]);
    assert.equal(first.approach?.edge,final);
    const plan=final.to.plan,line=stopDistance(plan,final.arrives);
    const green=plan.offset+plan.lead[0]+plan.green[0]+5+plan.lead[1];
    sim.elapsed=green+plan.green[1]+4;
    const car=lone(sim,first,64-cuts.at(-1));
    car.speed=car._cruise=10;
    for(let i=0;i<840;i++){
      const before=car.speed;
      sim.step({},1/60);
      assert.ok((before-car.speed)*60<2.8,'normal braking throughout approach');
    }
    assert.ok(car.x>=line+2.3 && car.x<line+2.5 && car.speed<.05,'bumper at the stripe');
    sim.elapsed=green+.01;
    advance(sim,7);
    assert.ok(car.x<line-3 && car.speed>2,'continues past the junction on green');
  }
});

test('a booked cab signals and steers through a split approach without skipping a route leg',()=>{
  for(const cuts of [[4],[6],[9],[19],[34],[4,7,11,16]]){
    const roads=[street('ave','7 AVE',[[0,400],[0,-400]],18,'yes'),
      street('st','W 42 ST',[[-400,0],[0,0],...cuts.map(x=>[x,0]),[400,0]],9)];
    const sim=new Simulation(crossing({roads}));
    const entry=edgeInto(sim,[400,0],[cuts.at(-1),0]),exit=edgeInto(sim,[0,0],[0,-400]);
    const legs=cuts.map((x,i)=>edgeInto(sim,[x,0],[cuts[i-1]??0,0])).reverse();
    const car=lone(sim,entry,64-cuts.at(-1)),plan=legs.at(-1).to.plan;
    sim.elapsed=plan.offset+plan.lead[0]+plan.green[0]+5+plan.lead[1]+.01;
    Object.assign(car,{hired:true,speed:10,_cruise:10,_route:[...legs,exit],y:0});
    let blink,peak=0,brake=0;
    const seen=new Set();
    for(let i=0;i<840;i++){
      const before=car.speed;
      sim._traffic(car,1/60);
      sim.elapsed+=1/60;
      seen.add(car._edge.id);
      if(car.indicator)blink??=car.x;
      peak=Math.max(peak,Math.abs(car.lateralAcceleration));
      brake=Math.max(brake,(before-car.speed)*60);
    }
    assert.deepEqual([...seen],[entry,...legs,exit].map(edge=>edge.id));
    assert.ok(blink>30 && peak<3.2 && brake<2.8);
    assert.ok(car.z<-24 && !car.indicator && !car._route.length);
  }
});

test('drivers brake on approach and a green light releases a stopped queue in sequence', () => {
  const sim = new Simulation(crossing()), plan = sim.junctions[0].plan;
  const edge = edgeInto(sim,[400,0],[0,0]), line = stopDistance(plan,edge.arrives);
  const green = plan.offset + plan.lead[0] + plan.green[0] + 5 + plan.lead[1];
  sim.elapsed = green + plan.green[1] + 4;
  const leader = lone(sim,edge,line + 2.3 + 23);
  leader.speed = leader._cruise = 12;
  advance(sim,.25);
  assert.ok(leader.speed < 11.5 && leader.speed > 9, 'brakes progressively with room before the line');

  const follower = sim._makeCar('queued','sedan',sim._lanePoint(edge,1-(line+32)/edge.length),edge.angle,edge);
  sim.cars.push(follower);
  advance(sim,15);
  assert.ok(leader.speed < .12 && follower.speed < .12);
  sim.elapsed = green + .01;
  const started = new Map();
  for (let i=0; i<300; i++) {
    sim.step({},1/60);
    for (const car of [leader,follower]) if (!started.has(car) && car.speed > .2) started.set(car,i/60);
  }
  assert.ok(started.get(leader) > .3 && started.get(leader) < 1.1);
  assert.ok(started.get(follower) > started.get(leader) + .4 && started.get(follower) < 3);
  assert.ok(leader.speed > follower.speed && follower.speed > 1);
});

test('at a stop sign traffic comes to a full stop, then goes', () => {
  const sim = new Simulation(city({ roads: [street('a', 'A ST', [[0, 300], [0, -300]], 9), street('b', 'B ST', [[-300, 0], [300, 0]], 9)], spawn: { x: 150, z: 150, angle: 0 } }));
  const plan = sim.junctions[0].plan, edge = edgeInto(sim, [300, 0], [0, 0]), line = stopDistance(plan, edge.arrives);
  assert.equal(vehicleAspect(plan, edge.arrives, 0).aspect, 'stop');
  const car = lone(sim, edge, 50);
  let halted = 0, slowest = Infinity, where = null;
  for (let i = 0; i < 60 * 30 && car._edge === edge; i++) {
    sim.step({}, 1 / 60);
    if (car.speed < .3) { halted += 1 / 60; where = car.x; }
    slowest = Math.min(slowest, car.speed);
  }
  assert.ok(halted > .9 && halted < 6, `halted for ${halted.toFixed(1)} s`);
  assert.ok(where - 2.3 > line - .5 && where - 2.3 < line + 3, `stopped with its nose ${(where - 2.3).toFixed(1)} m out, line at ${line.toFixed(1)}`);
  assert.ok(car._edge !== edge, 'and then drove on');
});

test('running a red light is noticed by a camera or a patrol; yellow and green are not', () => {
  const drive = (setup = () => {}) => {
    const sim = drivingCity(crossing({ spawn: { x: 60, z: 2, angle: -Math.PI / 2 } }));
    sim.cars = sim.cars.filter(car => car.id === 'player-taxi');
    const cab = sim.cars[0]; Object.assign(cab, { x: 60, z: 2.2, angle: -Math.PI / 2 });
    sim.player.x = 58; sim.player.z = 4; sim.interact();
    assert.equal(sim.player.mode, 'drive');
    sim.cash = 80; setup(sim);
    return sim;
  };
  const plan = drivingCity(crossing()).junctions[0].plan;
  const red = plan.offset + plan.lead[0] + 4, green = plan.offset + plan.lead[0] + plan.green[0] + 5 + plan.lead[1] + 4;
  const through = sim => { for (let i = 0; i < 60 * 14 && sim.player.x > -25; i++) sim.step({ forward: 1 }, 1 / 60); assert.ok(sim.player.x < -20, 'drove through the junction'); return sim; };
  // On the side street's red, with a camera at the junction.
  const caught = through(drive(sim => { sim.elapsed = red; sim.junctions[0].camera = true; }));
  assert.equal(caught.redLights, 1); assert.equal(caught.cash, 30); assert.match(caught.notice, /camera/i);
  assert.ok(caught.cameraFlash && caught.cameraFlash.x === 0);
  // No camera, nobody watching: it is counted and nothing more.
  const unseen = through(drive(sim => { sim.elapsed = red; sim.junctions[0].camera = false; }));
  assert.equal(unseen.redLights, 1); assert.equal(unseen.cash, 80); assert.equal(unseen.heat, 0);
  // A first signal violation in view of a patrol gets a warning.
  const seen = through(drive(sim => { sim.elapsed = red; sim.junctions[0].camera = false; sim.cars.push(sim._makeCar('police-9', 'police', { x: 30, z: 30 }, -2.2)); }));
  assert.equal(seen.stars,0);assert.equal(seen.police.warningHeat,.5);assert.match(seen.notice,/patrol warning/i);
  // On green nothing happens.
  const legal = through(drive(sim => { sim.elapsed = green; sim.junctions[0].camera = true; }));
  assert.equal(legal.redLights || 0, 0); assert.equal(legal.cash, 80);
});

test('traffic thins and thickens with the hour, and its cabs are the right colour', () => {
  const roads = [];
  for (let i = -3; i <= 3; i++) { roads.push(street(`a${i}`, `A${i}`, [[i * 120, -420], [i * 120, 420]], 9)); roads.push(street(`s${i}`, `S${i}`, [[-420, i * 120], [420, i * 120]], 9)); }
  const sim = drivingCity(city({ roads, spawn: { x: 5, z: 5, angle: 0 } }));
  const moving = () => sim.cars.filter(car => car._edge && car.type !== 'police' && !car.controlled);
  const seeded = moving().length;
  advance(sim, 20);
  assert.equal(moving().length, seeded, 'untouched until the hour is given');
  sim.setTraffic({ level: 1, taxis: .9, green: true });
  advance(sim, 60);
  assert.ok(moving().length >= 54 && moving().length <= 62, `${moving().length} cars in the rush`);
  // Whatever came onto the map since is mostly cabs, and here they are green.
  const fresh = moving().filter(car => /^traffic-\d{3,}$/.test(car.id));
  assert.ok(fresh.length >= 8);
  assert.ok(fresh.filter(car => car.type === 'taxi').length / fresh.length > .6);
  assert.ok(fresh.filter(car => car.type === 'taxi').every(car => car.color === GREEN_CAB));
  assert.equal(new Set(sim.cars.map(car => car.id)).size, sim.cars.length, 'every car keeps a distinct identity');
  sim.setTraffic({ level: .15, taxis: .5, green: false });
  advance(sim, 120);
  assert.ok(moving().length <= 20, `${moving().length} cars in the small hours`);
  assert.ok(sim.cars.some(car => car.id === 'player-taxi' && car.color === YELLOW_CAB), 'the player\'s cab is never retired');
});

test('traffic is kept within a few blocks of the player, and comes and goes out of sight', () => {
  // Two kilometres of grid: left alone, a dozen cars would be scattered across all of it.
  const roads = [];
  for (let i = -8; i <= 8; i++) { roads.push(street(`a${i}`, `A${i}`, [[i * 120, -1000], [i * 120, 1000]], 9)); roads.push(street(`s${i}`, `S${i}`, [[-1000, i * 120], [1000, i * 120]], 9)); }
  const sim = drivingCity(city({ bounds: { minX: -1100, maxX: 1100, minZ: -1100, maxZ: 1100 }, roads, spawn: { x: 60, z: 6, angle: 0 } }));
  const moving = () => sim.cars.filter(car => car._edge && car.type !== 'police' && !car.controlled);
  const from = car => Math.hypot(car.x - sim.player.x, car.z - sim.player.z);
  advance(sim, 5);
  const before = moving().filter(car => from(car) < 230).length;
  sim.setTraffic({ level: .6, taxis: .3 });
  // Watch every car that appears, jumps or goes: none may do so nearer than 330 m, where a car is a few pixels
  // wide, since the player is taken to be looking everywhere until the game says otherwise.
  const watch = (seconds, input, nearest) => {
    let last = new Map(sim.cars.map(car => [car.id, { x: car.x, z: car.z, seen: from(car) }])), arrivals = 0, departures = 0;
    for (let i = 0; i < seconds * 30; i++) {
      sim.step(input, 1 / 30);
      const now = new Map();
      for (const car of sim.cars) {
        const was = last.get(car.id);
        if (!car.controlled && (!was || Math.hypot(car.x - was.x, car.z - was.z) > 20)) { arrivals++; assert.ok(from(car) >= nearest(car) - 1, `${car.id} appeared ${from(car).toFixed(0)} m away`); }
        now.set(car.id, { x: car.x, z: car.z, seen: from(car) });
      }
      for (const [id, was] of last) if (!now.has(id)) { departures++; assert.ok(was.seen >= nearest(was) - 1, `${id} vanished ${was.seen.toFixed(0)} m away`); }
      last = now;
    }
    return { arrivals, departures };
  };
  const first = watch(90, {}, () => 330);
  assert.ok(first.arrivals > 25, `${first.arrivals} arrivals`);
  assert.equal(moving().length, 41, 'as many as the hour calls for');
  const near = moving().filter(car => from(car) < 230).length, reach = moving().filter(car => from(car) < 460).length;
  assert.ok(before <= 3 && near >= 12, `${before} cars within 230 m before, ${near} after`);
  assert.ok(reach >= 38, `${reach} of 41 within a few blocks`);
  assert.equal(new Set(sim.cars.map(car => car.id)).size, sim.cars.length);
  // Told where the player is looking, traffic joins much nearer everywhere else.
  sim.setLookout(0, 2);
  const ahead = car => (car.z - sim.player.z) > .5 * from(car);
  const second = watch(90, {}, car => ahead(car) ? 330 : 150);
  const close = moving().filter(car => from(car) < 230).length;
  assert.ok(second.arrivals > 10 && close >= 12, `${close} within 230 m, ${second.arrivals} arrivals`);
  sim.setLookout(0, 0);
  assert.equal(sim._lookout, null, 'a camera looking straight down looks everywhere');
  sim.setLookout(0, 2);
  // Driving off flat out, the traffic keeps up: there is as much in sight five blocks on, and some of it ahead.
  sim.interact();
  const third = watch(20, { forward: 1 }, car => ahead(car) ? 330 : 150);
  const sight = moving().filter(car => from(car) < 400).length;
  assert.ok(from({ x: 60, z: 6 }) > 400, 'the player has left the neighbourhood');
  assert.ok(third.arrivals > 10 && sight >= 24 && moving().filter(ahead).length >= 8, `${sight} in sight, ${moving().filter(ahead).length} of ${moving().length} ahead`);
});

test('a car left standing in the only lane shuts its block: those behind wait, the rest turn off', () => {
  const sim = new Simulation(crossing());
  // The street has one lane each way. A car is left in the eastbound one, 80 m past the junction.
  const beyond = edgeInto(sim, [0, 0], [400, 0]), into = edgeInto(sim, [-400, 0], [0, 0]);
  assert.equal(beyond.lanes, 1);
  const first = lone(sim, beyond, 400 - 40);
  const spot = sim._lanePoint(beyond, 80 / 400), left = sim._makeCar('left', 'sedan', spot, beyond.angle);
  sim.cars.push(left);
  assert.equal(left.parked, true);
  const choose = () => { const probe = sim._makeCar('chooser', 'sedan', sim._lanePoint(into, 1), into.angle, into); return sim._pickNextEdge(probe); };
  const straight = () => Array.from({ length: 60 }, choose).filter(edge => edge === beyond).length;
  assert.ok(straight() > 20, 'most traffic goes straight on while the street is open');
  advance(sim, 12);
  assert.ok(first.speed < .1 && first.x < spot.x - 4 && first.x > spot.x - 9, `waiting ${(spot.x - first.x).toFixed(1)} m behind it`);
  assert.equal(straight(), 0, 'nobody else comes into the block');
  // A second car already on the block queues behind the first, and keeps the block shut.
  const second = sim._makeCar('second', 'sedan', sim._lanePoint(beyond, 20 / 400), beyond.angle, beyond); second.speed = 6; sim.cars.push(second);
  advance(sim, 14);
  assert.ok(second.speed < .1 && second._held > 4 && straight() === 0);
  // The car is driven away: the queue moves off and the block opens again.
  sim.cars.splice(sim.cars.indexOf(left), 1);
  advance(sim, 10);
  assert.ok(first.speed > 3 && second.speed > 3, 'the queue has moved off');
  assert.ok(straight() > 20, 'and the street is open again');
  // Waiting at a red light shuts nothing.
  const plan = sim.junctions[0].plan, side = edgeInto(sim, [400, 0], [0, 0]);
  sim.elapsed = plan.offset + plan.lead[0] + plan.green[0] + 5 + plan.lead[1] + plan.green[1] + 3.5;
  const leader = lone(sim, side, 60), follower = sim._makeCar('follower', 'sedan', sim._lanePoint(side, 1 - 75 / side.length), side.angle, side); follower.speed = 6; sim.cars.push(follower);
  advance(sim, 15);
  assert.ok(leader.speed < .2 && follower.speed < .2, 'both stand at the red light');
  assert.ok(!(follower._held > 0) && !(sim.elapsed - side._blockedAt < 60), 'and the block stays open');
});

test('a wide street carries traffic in every lane: turns are made from the lane on that side, and the files run abreast', () => {
  const sim = new Simulation(crossing());
  // The avenue is 18 m wide and runs one way toward -Z; the street is 9 m wide and runs both ways.
  const avenue = edgeInto(sim, [0, 400], [0, 0]), beyond = edgeInto(sim, [0, 0], [0, -400]), fromEast = edgeInto(sim, [400, 0], [0, 0]), fromWest = edgeInto(sim, [-400, 0], [0, 0]);
  assert.deepEqual([avenue.lanes, fromEast.lanes], [4, 1]);
  const near = (actual, expected) => actual.length === expected.length && actual.every((value, i) => Math.abs(value - expected[i]) < .02);
  // Between its parking lanes the avenue has four lanes of 3.35 m. Heading -Z the driver's right is +X: lane 0 is the right-hand one.
  const files = [5.025, 1.675, -1.675, -5.025];
  assert.ok(near([0, 1, 2, 3, 9].map(lane => sim._lanePoint(avenue, .5, lane).x), [...files, -5.025]));
  assert.ok(near([0, 3].map(lane => sim._lanePoint(fromEast, .5, lane).z), [-1.71, -1.71]), 'a narrow street has the one file');
  // A two-way street 19 m wide has two lanes each way, the second nearer the kerb.
  const broad = new Simulation(city({ roads: [street('b', 'HOUSTON ST', [[-300, 0], [300, 0]], 19)], spawn: { x: 0, z: 60, angle: 0 } }));
  const east = broad._graph.edges.find(edge => edge.to.x > edge.from.x), west = broad._graph.edges.find(edge => edge.to.x < edge.from.x);
  assert.deepEqual([east.lanes, west.lanes], [2, 2]);
  assert.ok(near([0, 1].map(lane => broad._lanePoint(east, .5, lane).z), [1.8, 5.4]) && near([0, 1].map(lane => broad._lanePoint(west, .5, lane).z), [-1.8, -5.4]));
  // A street with no room for parking lanes, a bridge, and a street the data says little about keep to a single file.
  const single = new Simulation(city({ roads: [street('n', 'GREENE ST', [[-300, 0], [300, 0]], 7.9, 'yes'), { ...street('k', 'BKLYN BRIDGE', [[-300, 80], [300, 80]], 18, 'yes'), kind: 'bridge' }, { id: 'p', name: 'PLAIN', points: [[-300, 160], [300, 160]], width: 18, oneway: 'yes' }], spawn: { x: 0, z: 40, angle: 0 } }));
  assert.ok(single._graph.edges.length === 3 && single._graph.edges.every(edge => edge.lanes === 1));
  // At the junction the right-hand lane may turn right (toward +X), the left-hand lane left, and the lanes between neither.
  const goes = lane => {
    const seen = new Set();
    for (let i = 0; i < 300; i++) { const probe = sim._makeCar('chooser', 'sedan', sim._lanePoint(avenue, 1, lane), avenue.angle, avenue); probe._lane = lane; const next = sim._pickNextEdge(probe); seen.add(next.to.x > 1 ? 'right' : next.to.x < -1 ? 'left' : 'on'); }
    return [...seen].sort().join(' ');
  };
  assert.deepEqual([goes(0), goes(1), goes(2), goes(3)], ['on right', 'on', 'on', 'left on']);
  const patrol = sim._makeCar('patrol', 'police', sim._lanePoint(avenue, 1), avenue.angle, avenue), ways = new Set();
  for (let i = 0; i < 300; i++) ways.add(sim._pickNextEdge(patrol).to.x);
  assert.equal(ways.size, 3, 'a patrol goes where it likes');
  // Going straight on, a car keeps its lane; coming round a corner it takes the near one.
  assert.deepEqual([0, 1, 2, 3].map(lane => sim._laneOnto(avenue, beyond, lane)), [0, 1, 2, 3]);
  assert.equal(sim._laneOnto(fromEast, beyond, 0), 0, 'a right turn into the right-hand lane');
  assert.equal(sim._laneOnto(fromWest, beyond, 0), 3, 'a left turn into the left-hand lane');
  assert.equal(sim._laneOnto(avenue, edgeInto(sim, [0, 0], [400, 0]), 3), 0, 'and onto a narrow street, into its one lane');
  assert.equal(broad._laneOnto(east, east, 1), 1);
  // Four cars abreast neither hold each other up nor drift together, and all four stop at the same line.
  const plan = sim.junctions[0].plan, line = stopDistance(plan, 0);
  sim.elapsed = plan.offset + plan.lead[0] + plan.green[0] + 3.5;
  assert.equal(vehicleAspect(plan, 0, sim.elapsed).aspect, 'red');
  sim.cars = sim.cars.filter(car => car.id === 'player-taxi');
  const abreast = [0, 1, 2, 3].map(lane => { const car = sim._makeCar(`file-${lane}`, 'sedan', sim._lanePoint(avenue, 1 - 90 / avenue.length, lane), avenue.angle, avenue); car._lane = lane; car._cruise = 8; car.speed = 8; sim.cars.push(car); return car; });
  advance(sim, 4);
  assert.ok(abreast.every(car => car.speed > 6.5), `still at speed side by side: ${abreast.map(car => car.speed.toFixed(1))}`);
  assert.ok(near(abreast.map(car => car.x), files));
  advance(sim, 14);
  assert.ok(abreast.every(car => car.speed < .2), 'all four stand at the red light');
  const noses = abreast.map(car => car.z - car.identity.asset.design.L / 2);
  assert.ok(noses.every(nose => nose > line - .3 && nose < line + 3.5) && Math.max(...noses) - Math.min(...noses) < .5, `noses ${noses.map(nose => nose.toFixed(1))} at a line ${line.toFixed(1)} m out`);
  assert.ok(near(abreast.map(car => car.x), files));
  // On green each goes its own way: the two in the middle straight on, in their lanes.
  advance(sim, vehicleAspect(plan, 0, sim.elapsed).remaining + 12);
  for (const lane of [1, 2]) assert.ok(abreast[lane]._edge === beyond && Math.abs(abreast[lane].x - files[lane]) < .3, 'a middle lane carries on in its lane');
  assert.ok(abreast[0]._edge === beyond ? Math.abs(abreast[0].x - files[0]) < .3 : abreast[0].x > 6, 'the right-hand lane went on or right');
  assert.ok(abreast[3]._edge === beyond ? Math.abs(abreast[3].x - files[3]) < .3 : abreast[3].x < -6, 'the left-hand lane went on or left');
});

test('a driver signals and slows for the planned corner and cancels after straightening', () => {
  const roads = [street('in','IN',[[0,180],[0,0]],9,'yes'),street('out','OUT',[[0,0],[200,0]],9,'yes')];
  const sim = new Simulation(city({roads,spawn:{x:80,z:80,angle:0}}));
  const edge = edgeInto(sim,[0,180],[0,0]), exit = edgeInto(sim,[0,0],[200,0]);
  const car = lone(sim,edge,18);
  car.speed = car._cruise = 10;
  advance(sim,.2);
  assert.equal(car.indicator,-1);
  assert.ok(car.speed<10);
  advance(sim,8);
  assert.equal(car._edge,exit);
  assert.ok(car.x>12);
  assert.equal(car.indicator,0);
});

test('drivers steer into both corners, keeping the tyres planted through a stop',()=>{
  for(const side of [-1,1]){
    const roads=[street('in','IN',[[0,180],[0,0]],9,'yes'),
      street('out','OUT',[[0,0],[side*200,0]],9,'yes')];
    const sim=new Simulation(city({roads,spawn:{x:80,z:80,angle:0}}));
    const edge=edgeInto(sim,[0,180],[0,0]),car=lone(sim,edge,33);
    car._cruise=car.speed=10;
    let stopped=false,peak=0,steering=0;
    for(let i=0;i<12*60;i++){
      if(!stopped && Math.abs(car.yawRate)>.375){
        stopped=true;
        car._wait=.71;
        car.speed=car.longitudinalAcceleration=0;
        const yaw=car.angle;
        advance(sim,.6);
        assert.equal(car.angle,yaw);
      }
      const prev=car._steering;
      sim.step({},1/60);
      assert.ok(Math.abs(car._steering-prev)<.026);
      peak=Math.max(peak,Math.abs(car.lateralAcceleration));
      steering=Math.max(steering,-side*car._steering);
    }
    assert.ok(stopped && steering>.25);
    assert.ok(peak>1.5 && peak<3.45);
    assert.ok(Math.abs(car.z-sim._lanePoint(car._edge,.5).z)<.1);
    assert.ok(Math.abs(car._steering)<.01 && car.x*side>20);
  }
});

test('a one-way street ends in a rolling stop with room for the bumper, even at the map edge',()=>{
  for(const end of [0,-500]){
    const roads=[street('end','ST',[[0,end+155],[0,end]],9,'yes')];
    const sim=new Simulation(city({roads,spawn:{x:18,z:end+10,angle:0}}));
    const edge=edgeInto(sim,[0,end+155],[0,end]),car=lone(sim,edge,39);
    Object.assign(car,{y:0,speed:10,_cruise:10});
    sim.cars=[car];
    for(let i=0;i<600;i++){
      const z=car.z;
      sim._traffic(car,1/60);
      sim.elapsed+=1/60;
      assert.ok(Math.abs(z-car.z-car.speed/60)<1e-6);
      assert.ok(car.longitudinalAcceleration>-3.1);
    }
    assert.ok(car.speed<.03);
    assert.ok(car.braking && !car.reversing);
    const nose=car.z-end-(car.identity?.asset?.design?.L??4.6)/2;
    assert.ok(nose>.15 && nose<.38,String(nose));
  }
});

test('a short one-way stub is avoided when the street continues, and stays visible until out of range',()=>{
  const roads=[street('street','ST',[[0,180],[0,0]],9,'yes'),street('stub','DEAD END',[[0,0],[-7,0]],9,'yes'),
    street('exit','AVE',[[0,0],[0,-420]],9,'yes')];
  const sim=new Simulation(city({roads,spawn:{x:0,z:152,angle:0}}));
  const edge=edgeInto(sim,[0,180],[0,0]),car=lone(sim,edge,42);
  for(let i=0;i<50;i++)assert.equal(sim._pickNextEdge(car).road.id,'exit');
  sim._trafficMix={};
  sim.setLookout(0,-1);
  sim._joinTraffic=()=>true;
  assert.equal(sim._recycleTraffic(car),false);
  sim.player.z=407;
  assert.equal(sim._recycleTraffic(car),true);
});

test('a fork prefers a through street over a reversal onto the adjacent ramp',()=>{
  const roads=[street('street','ST',[[0,180],[0,0]],9,'yes'),street('ramp','RAMP',[[0,0],[27,141]],9,'yes'),
    street('exit','AVE',[[0,0],[210,0]],9,'yes')];
  const sim=new Simulation(city({roads,spawn:{x:80,z:80,angle:0}}));
  const edge=edgeInto(sim,[0,180],[0,0]),car=lone(sim,edge,42);
  for(let i=0;i<20;i++)assert.equal(sim._pickNextEdge(car).road.id,'exit');
});

test('a blocked driver signals while waiting and the next driver eases off to admit the merge', () => {
  const sim = new Simulation(crossing()), edge = edgeInto(sim,[0,0],[0,-400]);
  function carAt(id,metres,lane,parked=false) {
    const car = sim._makeCar(id,'sedan',sim._lanePoint(edge,metres/edge.length,lane),edge.angle,parked ? null : edge);
    car._lane = lane;
    return car;
  }
  const van = carAt('van',160,0,true), cab = carAt('cab',153,0), alongside = carAt('alongside',153,1,true);
  sim.cars = [van,cab,alongside];
  advance(sim,3);
  assert.equal(cab._merge.to,1);
  assert.equal(cab._lane,0);
  const flashes = new Set();
  for (let i=0;i<60;i++) { sim.step({},1/60); flashes.add(cab.indicator); }
  assert.deepEqual([...flashes].sort(),[0,1]);
  const yielding = carAt('yielding',136,1);
  yielding._cruise = yielding.speed = 6;
  sim.cars.push(yielding);
  sim.cars.splice(sim.cars.indexOf(alongside),1);
  advance(sim,.4);
  assert.ok(yielding.speed<5.5, 'eases off for the cab before it reaches the lane');
  advance(sim,7);
  assert.equal(cab._lane,1);
  assert.ok(cab.z < van.z && yielding.z > cab.z+4);
  assert.equal(cab.indicator,0);
});

test('a signalling driver waits for a fast car that is too close to yield', () => {
  const sim = new Simulation(crossing()), edge = edgeInto(sim,[0,0],[0,-400]);
  const make = (id,at,lane,moving) => sim._makeCar(id,'sedan',sim._lanePoint(edge,at/edge.length,lane),edge.angle,moving ? edge : null);
  const van = make('van',160,0,false), cab = make('cab',153,0,true), blocker = make('blocker',153,1,false);
  sim.cars = [van,cab,blocker];
  advance(sim,3.2);
  const passing = make('passing',143,1,true);
  passing.speed = passing._cruise = 11;
  passing._lane = 1;
  sim.cars[2] = passing;
  advance(sim,1);
  assert.ok(passing.speed>10 && passing.z<cab.z);
  assert.equal(cab._lane || 0,0,'waits while the passing car is alongside');
  advance(sim,5);
  assert.equal(cab._lane,1);
  assert.ok(passing.z < cab.z-4);
});

test('on a street with several lanes, traffic pulls out round a car left standing in one of them', () => {
  const sim = new Simulation(crossing());
  const beyond = edgeInto(sim, [0, 0], [0, -400]);
  // A car is left in the right-hand lane 150 m down the avenue, and another stands a lane over, just short of it.
  sim.cars = sim.cars.filter(car => car.id === 'player-taxi');
  const spot = sim._lanePoint(beyond, 150 / 400, 0), left = sim._makeCar('left', 'sedan', spot, beyond.angle);
  const alongside = sim._makeCar('alongside', 'sedan', sim._lanePoint(beyond, 144 / 400, 1), beyond.angle);
  const behind = sim._makeCar('behind', 'sedan', sim._lanePoint(beyond, 110 / 400, 0), beyond.angle, beyond); behind._cruise = 8; behind.speed = 8;
  sim.cars.push(left, alongside, behind);
  advance(sim, 9);
  assert.ok(behind.speed < .2 && behind.z > spot.z + 4 && behind.z < spot.z + 9, 'it has stopped behind the standing car');
  assert.ok((behind._lane || 0) === 0 && behind._held > 2, 'and stays there while the next lane is taken alongside it');
  // That lane clears.
  sim.cars.splice(sim.cars.indexOf(alongside), 1);
  advance(sim, 9);
  assert.equal(behind._lane, 1, 'with the lane clear it pulls out');
  assert.ok(behind.z < spot.z - 8 && behind.speed > 4, `and goes by: ${(spot.z - behind.z).toFixed(0)} m past at ${behind.speed.toFixed(1)} m/s`);
  assert.ok(Math.abs(behind.x - sim._lanePoint(beyond, .5, 1).x) < .4, 'in the next lane');
  assert.ok(!(sim.elapsed - beyond._blockedAt < 5), 'and the street is open');
  // With every lane stopped up there is nowhere to go: it waits, and the block is shut after all.
  const wall = [1, 2, 3].map(lane => sim._makeCar(`left-${lane}`, 'sedan', sim._lanePoint(beyond, 250 / 400, lane), beyond.angle));
  const row = sim._makeCar('left-0', 'sedan', sim._lanePoint(beyond, 250 / 400, 0), beyond.angle);
  sim.cars.push(...wall, row);
  advance(sim, 25);
  assert.ok(behind.speed < .2 && behind._held > 4 && sim.elapsed - beyond._blockedAt < 1, 'it stands behind the row and the block is shut');
});

test('the carriageways of a boulevard share one signal plan with the street that crosses them', () => {
  // Four one-way carriageways 14 m apart, as on the Grand Concourse, crossed by one street.
  const roads = [street('x', 'E 161 ST', [[-300, 0], [300, 0]], 11)];
  [-21, -7, 7, 21].forEach((x, i) => roads.push(street(`c${i}`, 'GRAND CONC', i < 2 ? [[x, -300], [x, 300]] : [[x, 300], [x, -300]], 10, 'yes')));
  const sim = new Simulation(city({ roads, spawn: { x: 150, z: 150, angle: 0 } }));
  assert.equal(sim.junctions.length, 4);
  for (const junction of sim.junctions) {
    assert.equal(junction.plan.control, 'signal'); assert.equal(junction.plan.cycle, 120);
    const boulevard = junction.arms.findIndex(a => a.name === 'GRAND CONC');
    assert.equal(junction.plan.groups[boulevard], 0, 'the Concourse is the main street at each of them');
  }
  // All four change together, so a car crossing the boulevard is not stopped in the middle of it.
  for (let t = 0; t < 120; t += 1.5) assert.equal(new Set(sim.junctions.map(junction => vehicleAspect(junction.plan, 1, t).aspect)).size, 1, `at ${t} s`);
});

test('a loaded flip rotates only the deck, catches a grab, and a sideways landing throws the skater',()=>{
  const sim=new Simulation(city());sim.cars=[];sim.toggleSkateboard();
  const p=sim.player;p.speed=4;
  sim.step({skateTrick:'kickflip',charge:1},.001);
  sim.step({},.20);assert.equal(p.board.trick,'kickflip');assert.ok(Math.abs(p.board.roll)>1 && p.board.spin===0);
  advance(sim,.5,{grab:1});assert.equal(p.board.grab,1);
  advance(sim,.5);assert.equal(p.grounded,true);assert.match(p.board.last,/Kickflip.*Indy/);
  sim.step({skateTrick:'ollie',charge:1},1/60);
  advance(sim,.60,{turn:1});advance(sim,.5);
  assert.equal(p.mode,'skate');assert.ok(p.board.switch);assert.match(p.board.last,/180/);
  sim.step({skateTrick:'ollie',charge:1},1/60);
  advance(sim,.31,{turn:1});advance(sim,.8);
  assert.equal(p.mode,'walk');assert.ok(p.reaction.fall);
});

test('a descending skateboard locks to the top of a streamed rail and can pop off it',()=>{
  const sim=new Simulation(city());sim.cars=[];sim.toggleSkateboard();
  const p=sim.player;
  sim.streetObjects.replace('median',[{id:'rail1',kind:'rail',x:0,z:0,y:0,tx:0,tz:1,half:8,height:1,radius:.035}]);
  Object.assign(p,{x:.07,y:1.16,z:-3,speed:3,grounded:false,vy:-1.1});
  advance(sim,.3);assert.ok(p.board.grind);assert.equal(p.y,1);assert.equal(p.x,0);
  const z=p.z;advance(sim,.5);assert.ok(p.z>z+1);assert.equal(p.y,1);
  sim.step({skateTrick:'ollie',charge:.8},1/60);advance(sim,.1);assert.ok(p.y>1.35);
  assert.equal(p.board.grind,null);assert.equal(p.board.trick,'ollie');
});

test('loading protected lane geometry moves an occupied parking space without changing the car',()=>{
  const sim=new Simulation(city());sim.cars=[];
  const space={id:'kerb:cycle',x:32,z:45,angle:0};
  sim.syncParkedCars([space]);const same=sim.cars[0];
  sim.syncParkedCars([{...space,x:35.1}]);
  assert.equal(sim.cars[0],same);assert.equal(same.x,35.1);
});

test('jumping into a reversal plants the braking foot then pushes off once',()=>{
  for(const fps of [15,30,60,120,144]){
    const sim=new Simulation(city({sampleSurface:()=>({elevation:0})}));
    const p=sim.player;
    advance(sim,.75,{moveZ:-1},fps);
    const start=p.z;
    sim.step({moveZ:1,jumpPressed:true},1/fps);
    assert.ok(p.grounded && p.velocityZ<0);
    for(let i=0;i<fps*.19 && p.grounded;i++)sim.step({moveZ:1},1/fps);
    assert.ok(!p.grounded && p.vy>3 && p.velocityZ>=-.05);
    advance(sim,.5,{moveZ:1},fps);
    assert.ok(p.z>start && p.vy<0);
    advance(sim,.75,{moveZ:1},fps);
    assert.ok(p.grounded);
    sim.step({moveZ:1,jumpPressed:true},1/60);
    assert.ok(!p.grounded && p.vy>3.8,'forward jumps leave immediately');
  }
});

test('traffic waits for a medic between crossing updates and releases the lane when they board',()=>{
  const sim=new Simulation(crossing()),edge=edgeInto(sim,[0,400],[0,0]);
  const car=lone(sim,edge,238);
  sim.cars=[car];
  car.y=0;car._cruise=car.speed=9;
  const medic={x:car.x,z:car.z-19,y:0,gaitX:0,gaitZ:0};
  const crossingList=[{x:400,z:400,y:0}];
  sim.setWalkers(crossingList,[]);
  sim.police.responders.people.push(medic);
  sim._trafficTimer=15;
  for(let i=0;i<180;i++)sim.step({},1/30);
  assert.ok(car.speed<.6 && car.z-medic.z>car.identity.asset.design.L/2);
  assert.equal(crossingList.length,1);
  sim.police.responders.people.length=0;
  for(let i=0;i<180;i++)sim.step({},1/30);
  assert.ok(car.z<medic.z-6);
  assert.equal(sim._walkers,crossingList);
});
