import { drivingCity } from './fixtures/parked-cab.js';
import test from 'node:test';
import assert from 'node:assert/strict';

const STEP = 1 / 120;
const radians = degrees => degrees * Math.PI / 180;
const angleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

function driving(speed = 15, overrides = {}) {
  const sim = drivingCity({
    bounds: { minX: -2000, maxX: 2000, minZ: -2000, maxZ: 2000 },
    roads: [], buildings: [], spawn: { x: 0, z: 0, angle: 0 },
    missionPoints: [{ x: 100, z: 100, name: 'Destination' }], ...overrides,
  });
  assert.ok(sim.interact());
  const car = sim.cars.find(item => item.controlled);
  sim.cars = [car];
  Object.assign(car, { x: 0, z: 0, angle: 0, speed });
  // Let the documented signed-speed setter synchronize the dynamics before
  // tests deliberately inject independent lateral velocity.
  sim.step({}, STEP);
  return { sim, car };
}

function sample(sim, car, input) {
  const before = { x: car.x, z: car.z, angle: car.angle };
  sim.step(input, STEP);
  const vx = (car.x - before.x) / STEP, vz = (car.z - before.z) / STEP;
  const along = vx * Math.sin(car.angle) + vz * Math.cos(car.angle);
  const lateral = vx * Math.cos(car.angle) - vz * Math.sin(car.angle);
  return { x: car.x, z: car.z, vx, vz, lateral, along,
    speed: Math.hypot(vx, vz), yaw: angleDelta(before.angle, car.angle) / STEP,
    slip: Math.atan2(lateral, Math.abs(along)), angle: car.angle };
}

function run(sim, car, seconds, input) {
  return Array.from({ length: Math.round(seconds / STEP) }, () => sample(sim, car,
    typeof input === 'function' ? input(car) : input));
}

// A small test driver holds approximately the requested city speed. Tests
// constrain the path and transient response, not the engine's throttle curve.
const cruise = (car, speed = 15) => clamp(.3 + (speed - Math.abs(car.speed)) * .2, 0, 1);
const peak = (rows, field) => Math.max(...rows.map(row => Math.abs(row[field])));
const yawAcceleration = rows => Math.max(...rows.slice(1).map((row, i) => Math.abs(row.yaw - rows[i].yaw) / STEP));
const lateralAcceleration = rows => Math.max(...rows.slice(1).map((row, i) => Math.abs(
  ((row.vx - rows[i].vx) * Math.cos(row.angle) - (row.vz - rows[i].vz) * Math.sin(row.angle)) / STEP)));

test('city-speed 90-degree corners turn progressively and settle without a spin', () => {
  for (const speed of [10, 15]) for (const turn of [-1, 1]) {
    const { sim, car } = driving(speed);
    const rows = [];let turned = 0;
    for (let tick = 0; tick < 6 / STEP && Math.abs(turned) < radians(85); tick++) {
      const row = sample(sim, car, { forward: cruise(car, speed), turn });
      rows.push(row);turned += row.yaw * STEP;
    }
    assert.ok(Math.abs(turned) >= radians(85), `a useful corner is possible at ${speed}m/s`);
    assert.ok(turned * turn < 0);
    assert.ok(yawAcceleration(rows) <= 7, 'normal corner entry has bounded angular acceleration');
    assert.ok(lateralAcceleration(rows) < 14, 'sampled normal tire acceleration stays bounded through the corner');
    const released = run(sim, car, 1.5, current => ({ forward: cruise(current, speed) }));
    turned += released.reduce((sum, row) => sum + row.yaw * STEP, 0);
    assert.ok(Math.abs(turned) < radians(115), 'steering release does not continue into a spin');
    assert.ok(Math.abs(released.at(-1).yaw) < .08, 'the heading settles after release');
    assert.ok(Math.abs(released.at(-1).lateral) < .3, 'ordinary cornering does not leave persistent sideways drift');
    assert.equal(sim.health, 100);
  }
});

test('S-bend countersteering carries momentum through the reversal without snapping yaw', () => {
  const { sim, car } = driving();
  const approach = run(sim, car, 1, current => ({ forward: cruise(current), turn: 1 }));
  assert.ok(approach.at(-1).yaw < -.15, 'the first bend establishes measurable yaw');
  const reversal = run(sim, car, 1, current => ({ forward: cruise(current), turn: -1 }));
  const crossing = reversal.findIndex(row => row.yaw > 0);
  assert.ok(crossing >= 0, 'countersteering eventually turns into the second bend');
  const crossingTime = (crossing + 1) * STEP;
  assert.ok(crossingTime >= .09 && crossingTime <= .5, `controlled reversal takes time, got ${crossingTime}s`);
  assert.ok(yawAcceleration([approach.at(-1), ...reversal]) <= 7, 'yaw inertia avoids an abrupt steering-sign jump');
  const release = run(sim, car, 2, current => ({ forward: cruise(current) }));
  assert.ok(Math.abs(release.at(-1).yaw) < .08);
  assert.ok(Math.abs(release.at(-1).lateral) < .3);
});

test('handbrake opens a recoverable slide while service braking retains more grip', () => {
  function maneuver(handbrake) {
    const { sim, car } = driving(18);
    run(sim, car, .6, current => ({ forward: cruise(current, 18), turn: .65 }));
    const slide = run(sim, car, .55, { turn: .65, ...(handbrake ? { handbrake: true } : { brake: true }) });
    const settled = run(sim, car, 2, { forward: .35 });
    return { slide, settled, sim };
  }
  const service = maneuver(false), hand = maneuver(true);
  assert.ok(peak(hand.slide, 'slip') > peak(service.slide, 'slip') + radians(3), 'handbrake creates a distinct loss of lateral grip');
  assert.ok(peak(hand.slide, 'slip') < radians(75), 'a short handbrake pulse stays recoverable');
  for (const outcome of [service, hand]) {
    assert.ok(outcome.slide.at(-1).speed < outcome.slide[0].speed, 'unpowered braking reduces total movement');
    assert.ok(Math.abs(outcome.settled.at(-1).lateral) < .3);
    assert.ok(Math.abs(outcome.settled.at(-1).yaw) < .08);
    assert.equal(outcome.sim.health, 100);
  }
});

test('the driven axle changes the line on corner exit, and cornering consumes braking grip', () => {
  function powerExit(drive) {
    const {sim, car} = driving(15);
    car.identity = {performance:{drive}};
    run(sim, car, 1, {turn:.8, forward:1});
    return {yaw:Math.abs(car.yawRate), slip:Math.abs(car.slipAngle)};
  }
  const front = powerExit('F'), rear = powerExit('R');
  assert.ok(rear.yaw > front.yaw * 1.15);
  assert.ok(rear.slip > front.slip + .02);

  function braking(turn) {
    const {sim, car} = driving(18);
    run(sim, car, .7, current => ({forward:cruise(current,18), turn}));
    const start = Math.hypot(car.velocityX, car.velocityZ);
    run(sim, car, .18, {brake:true, turn});
    return start - Math.hypot(car.velocityX, car.velocityZ);
  }
  assert.ok(braking(0) > braking(.9) + .05);
});

test('reverse turns remain symmetric and preserve backward travel under steering', () => {
  const paths = [-1, 1].map(turn => {
    const { sim, car } = driving(-6);
    const start = { x: car.x, z: car.z };
    const rows = run(sim, car, .7, { forward: -.2, turn: turn * .65 });
    assert.ok(rows.every(row => row.along < 0), 'reverse steering cannot silently select a forward gear');
    assert.ok(rows.at(-1).yaw * turn > 0, 'the nose yaws opposite a forward turn');
    return { x: car.x - start.x, z: car.z - start.z, angle: car.angle };
  });
  assert.ok(Math.abs(paths[0].x + paths[1].x) < .02);
  assert.ok(Math.abs(paths[0].z - paths[1].z) < .02);
  assert.ok(Math.abs(paths[0].angle + paths[1].angle) < .002);
  assert.ok(Math.abs(paths[0].x) > .1, 'reverse steering produces a useful maneuver');
});

test('corner, countersteer, handbrake and recovery are invariant across display frame rates', () => {
  const segments = [
    [1, { forward: .45, turn: .6 }], [1, { forward: .45, turn: -.6 }],
    [.5, { turn: -.6, handbrake: true }], [1.5, { forward: .4 }], [1, { brake: true }],
  ];
  function replay(schedule) {
    const { sim, car } = driving();let frame = 0;
    for (const [seconds, input] of segments) {
      let remaining = seconds;
      // Split a display frame at each input boundary so every replay receives
      // the same physical input timeline, including a jittered display clock.
      while (remaining > 1e-10) {
        const dt = Math.min(remaining, schedule[frame++ % schedule.length]);
        sim.step(input, dt);remaining -= dt;
      }
    }
    return { x: car.x, z: car.z, angle: car.angle, speed: car.speed,
      velocityX: car.velocityX, velocityZ: car.velocityZ, yawRate: car.yawRate };
  }
  const schedules = [30, 60, 120, 144].map(fps => [1 / fps]);
  schedules.push([1 / 40, 1 / 90, 1 / 144, 1 / 55]);
  const states = schedules.map(replay);
  for (const state of states.slice(1)) for (const key of Object.keys(state)) {
    const tolerance = key === 'angle' || key === 'yawRate' ? .003 : .03;
    assert.ok(Number.isFinite(state[key]) && Math.abs(state[key] - states[0][key]) < tolerance,
      `${key} differs with display frame rate`);
  }
});

test('lateral drift cannot tunnel through a thin wall during a long display frame', () => {
  const wall = { polygon: [[1.5, -100], [1.8, -100], [1.8, 100], [1.5, 100]] };
  const { sim, car } = driving(12, { buildings: [wall] });
  car.velocityX = 18;
  const heard = [];
  sim.onVehicleContact = (kind, source, other, speed) => heard.push({kind,source,speed});
  sim.step({ handbrake: true }, .25);
  assert.ok(car.x < .581, `the car remains on its original side of the wall, x=${car.x}`);
  assert.ok(heard.some(hit=>hit.kind==='crash' && hit.source===car && hit.speed>8));
  assert.equal(sim._carContact(car.x, car.z, car.angle), null);
  assert.ok(car.velocityX <= .05, 'the wall removes inward lateral velocity');
  assert.ok(sim.health < 100, 'sideways impact energy counts even though the nose points along the wall');
});

test('sideways drift stops at map and loading boundaries without a crash or stored launch velocity', () => {
  const bounds = { minX: -100, maxX: 1.5, minZ: -100, maxZ: 100 };
  for (const restriction of [
    { bounds }, { loadedBounds: bounds },
    { isReadyAt: (x, z, radius) => x + radius < 1.5 },
  ]) {
    const { sim, car } = driving(10, restriction);
    car.velocityX = 18;
    sim.step({ handbrake: true }, .25);
    assert.ok(car.x < .581);
    assert.equal(sim._carContact(car.x, car.z, car.angle), null);
    assert.ok(car.velocityX <= .05, 'blocked motion cannot retain a sideways launch');
    assert.equal(sim.health, 100);assert.equal(sim.heat, 0);
    sim.setActiveCity({ bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 }, loadedBounds: null, isReadyAt: null });
    const x = car.x;run(sim, car, .3, {});
    assert.ok(Math.abs(car.x - x) < .15, 'newly loaded space does not restore canceled velocity');
  }
});

test('loading rejection rolls back yaw as well as position to retain a fully loaded car footprint', () => {
  for (const restriction of [
    { loadedBounds: { minX: -100, maxX: 1.5, minZ: -100, maxZ: 100 } },
    { isReadyAt: (x, z, radius) => x + radius < 1.5 },
  ]) {
    const { sim, car } = driving(3, restriction);
    car.x = .579;car.yawRate = -.5;
    const before = { x: car.x, z: car.z, angle: car.angle };
    assert.equal(sim._carContact(car.x, car.z, car.angle), null);
    sim.step({ forward: .3, turn: 1 }, STEP);
    assert.equal(car.x, before.x);assert.equal(car.z, before.z);assert.equal(car.angle, before.angle);
    assert.equal(sim._carContact(car.x, car.z, car.angle), null, 'rotation cannot move an axle into missing geometry');
    assert.equal(Math.hypot(car.velocityX, car.velocityZ), 0);assert.equal(car.yawRate, 0);
    assert.equal(sim.health, 100);assert.equal(sim.heat, 0);
  }
});

test('a slide does not finish a delivery, and you can bail out of it', () => {
  const { sim, car } = driving(0);
  assert.ok(sim.startMission());
  sim.mission.target = { x: car.x, z: car.z, name: 'Test delivery' };
  car.velocityX = 8;
  sim.step({ handbrake: true }, STEP);
  assert.equal(sim.player.mode, 'drive');
  assert.equal(sim.mission.phase, 'active');
  assert.equal(sim.deliveries, 0);
  assert.equal(sim.interact(), true, 'you can bail out of a slide');
  assert.equal(sim.player.mode, 'walk');
  assert.ok(Math.hypot(sim.player.velocityX, sim.player.velocityZ) > 4);
  assert.equal(car.controlled, false);
  assert.equal(sim.mission.phase, 'active', 'bailing at speed does not complete the drop');
  for (let frame = 0; frame < 360 && Math.hypot(sim.player.velocityX, sim.player.velocityZ) > 1; frame++) sim.step({}, STEP);
  sim.mission.target = { x: sim.player.x, z: sim.player.z, name: 'Test delivery' };
  sim.step({}, STEP);
  assert.equal(sim.deliveries, 1);
});

test('recovery clears old drift and yaw before the recovered cab is driven again', () => {
  const { sim, car } = driving();
  Object.assign(car, { velocityX: 8, yawRate: .7, slipAngle: .4,
    lateralAcceleration: 5, longitudinalAcceleration: -4 });
  sim.reset();
  const recovered = sim.cars.find(item => item.id === 'player-taxi');
  for (const field of ['speed', 'velocityX', 'velocityZ', 'yawRate', 'slipAngle', 'lateralAcceleration', 'longitudinalAcceleration']) {
    assert.equal(recovered[field], 0, `${field} cannot survive recovery`);
  }
  assert.ok(sim.interact());
  const start = { x: recovered.x, z: recovered.z, angle: recovered.angle };
  run(sim, recovered, .5, {});
  assert.equal(recovered.x, start.x);assert.equal(recovered.z, start.z);assert.equal(recovered.angle, start.angle);
});

test('entry and exit clear residual yaw and drift while unsafe sideways entry remains blocked', () => {
  const { sim, car } = driving(0);
  Object.assign(car, { velocityX: 1, yawRate: .4, slipAngle: .3 });
  assert.ok(sim.interact(), 'low total speed permits an exit');
  assert.equal(sim.player.mode, 'walk');
  assert.equal(Math.hypot(car.velocityX, car.velocityZ), 0);assert.equal(car.yawRate, 0);assert.equal(car.slipAngle, 0);
  car.velocityX = 8;
  assert.equal(sim.interact(), false, 'sideways speed also blocks entering a moving car');
  car.velocityX = 1;car.yawRate = .4;car.slipAngle = .3;
  assert.ok(sim.interact());
  assert.equal(Math.hypot(car.velocityX, car.velocityZ), 0);assert.equal(car.yawRate, 0);assert.equal(car.slipAngle, 0);
  const start = { x: car.x, z: car.z, angle: car.angle };
  run(sim, car, .5, {});
  assert.equal(car.x, start.x);assert.equal(car.z, start.z);assert.equal(car.angle, start.angle);
});

test('travel returns the drifting vehicle to the garage until requested again', () => {
  const { sim, car } = driving();
  sim.travelTo({ x:100,z:100,angle:Math.PI/2 });
  assert.equal(sim.player.mode,'walk');
  assert.equal(sim.cars.includes(car),false);
  assert.equal(sim.ownedCab.controlled,false);
});

test('a sideswipe retains speed down the street while a heavier parked car absorbs less velocity', () => {
  function collide(kg) {
    const {sim,car}=driving(20);
    car.identity={performance:{kg:1500}};
    car.velocityX=8;
    const target=sim._makeCar('parked','sedan',{x:1.86,z:1},0);
    target.identity={performance:{kg}};
    sim.cars.push(target);
    sim.step({},STEP);
    assert.ok(car.damage>0 && target.damage>0);
    assert.ok(car.velocityZ>17, 'the contact impulse is mainly across the street');
    return target.velocityX;
  }
  assert.ok(collide(1050)>collide(2900)*1.35);
});

test('braking and selecting reverse are distinct from slowing on a hill or coasting',()=>{
  const {sim,car}=driving(10);
  assert.equal(car.braking,false);
  assert.equal(car.reversing,false);
  sim.step({forward:-1},STEP);
  assert.ok(car.braking && !car.reversing);
  for(let i=0;i<300 && car.speed>.01;i++)sim.step({forward:-1},STEP);
  assert.ok(car.braking && !car.reversing);
  for(let i=0;i<36;i++)sim.step({forward:-1},STEP);
  assert.ok(car.speed<-.1 && !car.braking && car.reversing);
  sim.step({brake:true},STEP);
  assert.ok(car.braking && car.reversing);
  for(let i=0;i<80;i++)sim.step({forward:1},STEP);
  assert.ok(!car.braking && !car.reversing);
  sim.step({handbrake:true},STEP);
  assert.ok(car.braking && !car.reversing);
});

test('automatic ratios and tachometer advance on physics time even with audio muted', () => {
  const {sim,car}=driving(0);
  car.identity={performance:{fuel:'G',hp:160}};
  let shift,prior;
  for(let i=0;i<660;i++){
    sample(sim,car,{forward:1});
    const m=car._motor;
    assert.ok(m.rpm>=780 && m.rpm<=m.redline && m.revs>0);
    if(!shift && m.shifting){
      assert.equal(m.gear,1);
      assert.ok(car.speed>12 && prior>5500);
      shift={before:prior,tick:i};
    }
    if(i===shift?.tick+14)assert.ok(m.rpm<shift.before-900 && m.gear===1);
    prior=m.rpm;
  }
  assert.ok(shift);
  const gentle=driving(8);
  sample(gentle.sim,gentle.car,{forward:.12});
  assert.equal(gentle.car._motor.gear,1,'a light foot selects second around town');
  for(let i=0;i<80;i++)sample(gentle.sim,gentle.car,{forward:1});
  assert.equal(gentle.car._motor.gear,0,'the gearbox kicks down when asked to pass');
  for(let i=0;i<360;i++)sample(gentle.sim,gentle.car,{forward:-1});
  assert.ok(gentle.car._motor.reverse);
  assert.equal(gentle.car._motor.gear,0);
  car.identity.performance.fuel='E';
  sample(sim,car,{forward:1});
  assert.equal(car._motor.gear,0);
  assert.equal(car._motor.rpm,0);
  assert.equal(car._motor.shifting,false);
});

test('releasing the throttle to brake holds the current ratio until the next downshift',()=>{
  for(const input of [{forward:-1},{brake:true},{handbrake:true}]){
    const {sim,car}=driving(0);
    for(let i=0;i<720 && car.speed<19;i++)sample(sim,car,{forward:1});
    assert.equal(car._motor.gear,1);
    // A driver can release the accelerator a few frames before braking.
    // This gap also occurs when a busy frame separates two key events.
    for(let i=0;i<19;i++)sample(sim,car,{});
    assert.equal(car._motor.gear,1);
    let prior=car._motor.gear;
    for(let i=0;i<600 && car.speed>.1;i++){
      sample(sim,car,input);
      assert.ok(car._motor.gear<=prior,'upshift on braking at '+car.speed+' m/s');
      prior=car._motor.gear;
    }
    assert.equal(car._motor.gear,0);
  }
});

test('wet pavement lengthens a stop and reduces cornering grip at the same approach speed',()=>{
  function stop(wetness,fps){
    const {sim,car}=driving(19);
    sim.roadWetness=wetness;
    for(let i=0;i<fps*8 && car.speed>0;i++)sim.step({brake:true},1/fps);
    assert.equal(car.speed,0);
    return car.z;
  }
  function turn(wetness){
    const {sim,car}=driving(19);
    sim.roadWetness=wetness;
    for(let i=0;i<45;i++)sim.step({turn:.85},STEP);
    return Math.abs(car.x);
  }
  const dry=stop(0,60),drying=stop(.83,60),rain=stop(1,60);
  assert.ok(dry*1.08<drying && drying<rain && rain<dry*1.4);
  assert.ok(Math.abs(rain-stop(1,15))<.01,'frame independent');
  assert.ok(turn(0)>turn(1)*1.07,'reduced lateral force');
  const {sim,car}=driving(0);sim.roadWetness=1;
  for(let i=0;i<240;i++)sim.step({brake:true},STEP);
  assert.equal(car.speed,0);assert.equal(car.tireScrub,0);
});

test('a deliberate coast still settles into a cruising gear after the pedal transition',()=>{
  const {sim,car}=driving(0);
  for(let i=0;i<720 && car.speed<19;i++)sample(sim,car,{forward:1});
  assert.equal(car._motor.gear,1);
  for(let i=0;i<120;i++)sample(sim,car,{});
  assert.ok(car._motor.gear>=2 && car._motor.rpm<3500);
});
