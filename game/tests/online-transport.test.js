import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Simulation } from '../dist/simulation.js';
import { TransportFleet } from '../dist/transport.js';
import { BOARDINGS } from '../dist/transport-catalog.js';
import { createOnlineTransport } from '../dist/online-transport.js';
import { validCraft, validAboard } from '../dist/shared-scene.js';
import { landPolygons, shorelineQuery, WATER_LEVEL } from '../dist/water.js';
import { harborLimits } from '../dist/harbor-limits.js';

const json = file => JSON.parse(readFileSync(new URL('../dist/'+file+'.json',import.meta.url)));
const boroughs = json('boroughs').boroughs, bounds = json('road-index').bounds;
const isLand = shorelineQuery(landPolygons(boroughs)), inCity = shorelineQuery(harborLimits);
const isNavigable = (x,z) => inCity(x,z) && !isLand(x,z);
const FPS = 30;

/** One player's game, standing on foot at a boarding point. */
function game(id) {
  const stop = BOARDINGS.find(s=>s.id===id);
  const sim = new Simulation({roads:[],buildings:[],bounds,boroughs,spawn:{...stop.board},sampleSurface:()=>({elevation:1})});
  sim.cars = []; sim.transport = new TransportFleet(sim,{isLand,isNavigable,waterLevel:WATER_LEVEL});
  Object.assign(sim.player,stop.board);sim.updateGrounding();
  const online = createOnlineTransport(sim.transport), home = [];
  online.onHome = craft => home.push(craft);
  return {sim,online,home,fleet:sim.transport,get craft(){return sim.transport.rides.find(ride=>ride.home.id===id);}};
}
/** Run every game. The lobby passes the pilot's report to the others ten times a second. */
function play(pilot, id, others, input, seconds) {
  for(let i=0;i<Math.round(seconds*FPS);i++){
    pilot.sim.step(input,1/FPS);
    const row=pilot.online.report();
    if(i%3===0 && row?.length===11)for(const other of others)other.online.pilot(id,structuredClone(row));
    for(const other of others){other.online.advance(1/FPS,other.sim.player);other.sim.step({forward:1,turn:1,lift:-1},1/FPS);}
  }
}
const apart = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

test('a second player rides along in a helicopter, gets out where it lands and takes the controls when the pilot leaves',()=>{
  const a=game('pier6'), b=game('pier6');
  assert.ok(a.sim.interact(),a.sim.notice);
  const report=a.online.report();
  assert.ok(validCraft(report));assert.equal(report[0],'pier6');

  // On the pad with its pilot aboard, the helicopter can be boarded from where it always could.
  play(a,1,[b],{},.5);
  assert.equal(b.craft.pilot,1);assert.equal(b.fleet.nearby(),b.craft);
  assert.ok(b.sim.interact(),b.sim.notice);
  assert.equal(b.sim.player.mode,'transport');assert.equal(b.fleet.riding,true);
  assert.deepEqual(b.online.report(),['pier6']);assert.ok(validAboard(b.online.report()));
  assert.match(b.sim.notice,/Riding along/);

  // The pilot's game flies it. The passenger's own controls do nothing and they cannot step out in the air.
  play(a,1,[b],{lift:1},3);play(a,1,[b],{forward:1},3);
  assert.ok(a.sim.player.y>30 && apart(a.sim.player,a.craft.home.berth)>25);
  assert.ok(apart(a.sim.player,b.sim.player)<8,'the passenger keeps up: '+apart(a.sim.player,b.sim.player));
  assert.ok(Math.abs(a.sim.player.y-b.sim.player.y)<4);
  assert.equal(b.sim.interact(),false);assert.match(b.sim.notice,/landed/);
  assert.equal(b.fleet.riding,true);

  play(a,1,[b],{forward:0,lift:-1},12);
  assert.equal(a.sim.player.grounded,true);
  assert.ok(apart(a.sim.player,b.sim.player)<.5);
  // Getting out leaves the pilot's helicopter exactly as it was.
  const before={x:b.craft.x,z:b.craft.z};
  assert.ok(b.sim.interact(),b.sim.notice);
  assert.equal(b.sim.player.mode,'walk');assert.equal(b.fleet.active,null);
  assert.ok(apart(b.sim.player,b.craft)<8);
  play(a,1,[b],{},.5);
  assert.deepEqual({x:b.craft.x,z:b.craft.z},before);assert.equal(b.craft.pilot,1);
  assert.equal(a.fleet.active,a.craft);

  // Back aboard beside it. The pilot gets out and the lobby says nobody has the controls.
  assert.equal(b.fleet.nearby(),b.craft);
  assert.ok(b.sim.interact(),b.sim.notice);assert.equal(b.fleet.riding,true);
  const resting=a.online.report();
  assert.ok(a.sim.interact(),a.sim.notice);assert.equal(a.online.report(),null);
  b.online.roster([[0,...resting]]);
  for(let i=0;i<FPS;i++){b.online.advance(1/FPS,b.sim.player);b.sim.step({},1/FPS);}
  assert.equal(b.fleet.riding,false);assert.match(b.sim.notice,/You have the controls/);
  assert.ok(validCraft(b.online.report()));
  for(let i=0;i<3*FPS;i++){b.online.advance(1/FPS,b.sim.player);b.sim.step({lift:1},1/FPS);}
  assert.ok(b.sim.player.y>30,'the new pilot can fly it');

  // The first pilot's game now follows the second one's reports, here of a level hover.
  for(let i=0;i<2*FPS;i++)b.sim.step({},1/FPS);
  a.online.roster([[2,...b.online.report()]]);
  for(let i=0;i<FPS;i++)a.online.advance(1/FPS,a.sim.player);
  assert.ok(Math.abs(a.craft.y-b.sim.player.y)<1);assert.equal(a.craft.pilot,2);
  assert.equal(a.fleet.nearby(),null,'a craft in the air has no way aboard');
});

test('a craft someone else has is not flown twice, and goes back to its boarding point for everyone',()=>{
  const a=game('pier6'), late=game('pier6');
  assert.ok(a.sim.interact());
  play(a,1,[],{lift:1},3);play(a,1,[],{forward:1},4);
  const away=a.online.report();
  assert.ok(apart({x:away[1],z:away[3]},a.craft.home.berth)>60);

  // A game that has not heard yet still shows it on the pad. The lobby refuses the second pilot.
  const stood={x:late.sim.player.x,z:late.sim.player.z};
  assert.ok(late.sim.interact());assert.equal(late.sim.player.mode,'transport');
  late.online.taken('pier6',1,away);
  assert.equal(late.sim.player.mode,'walk');assert.equal(late.fleet.active,null);
  assert.deepEqual({x:late.sim.player.x,z:late.sim.player.z},stood);
  assert.match(late.sim.notice,/Another player has this tour helicopter/);
  late.online.advance(1/FPS,late.sim.player);
  assert.ok(apart(late.craft,{x:away[1],z:away[3]})<3);assert.equal(late.craft.y,away[2]);
  assert.equal(late.fleet.nearby(),null);

  // Two players who boarded on the pad at the same moment: the second one rides along.
  const b=game('pier6'), c=game('pier6');
  assert.ok(b.sim.interact());assert.ok(c.sim.interact());
  c.online.taken('pier6',2,b.online.report());
  assert.equal(c.sim.player.mode,'transport');assert.equal(c.fleet.riding,true);
  assert.deepEqual(c.online.report(),['pier6']);

  // Once the lobby no longer names it, it is back where it started.
  late.online.roster([]);
  assert.ok(apart(late.craft,late.craft.home.berth)<.01);assert.equal(late.craft.pilot,undefined);
  assert.equal(late.fleet.nearby(),late.craft);
  assert.deepEqual(late.home,[],'hearing that a craft went home is not passed back to the lobby');

  // Travelling away in a craft sends it home for everyone. Leaving one that someone else flies does not.
  a.fleet.abandon();assert.deepEqual(a.home,['pier6']);
  c.fleet.abandon();assert.deepEqual(c.home,[]);assert.equal(c.fleet.active,null);assert.equal(c.fleet.riding,false);
});

test('a motorcycle seats one passenger behind its rider and a kayak none',()=>{
  const a=game('greene'), b=game('greene');
  assert.ok(a.sim.interact(),a.sim.notice);
  play(a,1,[b],{},.5);
  b.online.countAboard=()=>1;
  assert.equal(b.sim.interact(),false);assert.match(b.sim.notice,/no free seat/);
  b.online.countAboard=()=>0;
  assert.ok(b.sim.interact(),b.sim.notice);
  const {x,z,angle}=b.craft;
  assert.ok(Math.abs(Math.hypot(b.sim.player.x-x,b.sim.player.z-z)-.62)<1e-6);
  assert.ok((b.sim.player.x-x)*Math.sin(angle)+(b.sim.player.z-z)*Math.cos(angle)<0,'behind the rider');

  const paddler=game('pier26'), swimmer=game('pier26');
  assert.ok(paddler.sim.interact(),paddler.sim.notice);
  play(paddler,1,[swimmer],{},.5);
  assert.equal(swimmer.fleet.nearby(),swimmer.craft);
  assert.equal(swimmer.sim.interact(),false);assert.match(swimmer.sim.notice,/no free seat/);

  // Losing the lobby gives a passenger the controls and returns what others were flying.
  b.online.disconnect();
  assert.equal(b.fleet.riding,false);assert.equal(b.fleet.active,b.craft);
  swimmer.online.disconnect();
  assert.equal(swimmer.craft.pilot,undefined);
});
