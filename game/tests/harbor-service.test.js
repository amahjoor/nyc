import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation} from '../dist/simulation.js';
import {createHarborService,HARBOR_FARE} from '../dist/harbor-service.js';
import {LANDINGS,CIRCUIT,deckPoint} from '../dist/harbor-route.js';

function trip(time=0,cash=110){
  const sim=new Simulation({bounds:{minX:-5400,maxX:500,minZ:0,maxZ:4900},spawn:{...LANDINGS[0].board,angle:0},
    roads:[],buildings:[],missionPoints:[],sampleSurface:()=>({kind:'pier',elevation:1.75})});
  sim.cash=cash;sim.elapsed=time;
  const p=sim.player;
  let yaw=0,waited=0;
  const f=sim.ferry=createHarborService(sim,{turnCamera:a=>yaw+=a,wait:t=>waited+=t});
  const run=(seconds,input={})=>{
    for(let i=0;i<seconds*4;i++)sim.step(input,.25);
  };
  return {sim,p,f,run,yaw:()=>yaw,waited:()=>waited};
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('one fare covers the trip to both islands and the return, with walking off at all three docks',()=>{
  const {sim,p,f,run}=trip();
  const balance=sim.cash-HARBOR_FARE;
  for(const [i,stop] of [LANDINGS[1],LANDINGS[2],LANDINGS[0]].entries()){
    const start={...p};
    assert.ok(f.use());
    assert.equal(f.use(),false);
    assert.equal(sim.cash,balance);
    run(.5);
    assert.ok(gap(p,start)<1.2,'board via the ramp');
    run(6);assert.ok(p.y>3.3 && !p.water && !f.ride.path);
    run(36);
    assert.equal(f.ride.ship.at,null);
    if(i!==1)assert.ok(f.use(),'request the next stop');
    run((stop.at||CIRCUIT)-sim.elapsed+.25);
    assert.equal(f.ride.ship.at,stop);
    if(i===1)assert.ok(f.use(),'leave from the docked ferry');
    run(10);
    assert.ok(!f.ride && !sim.seat && !p.water && p.grounded);
    assert.ok(gap(p,stop.board)<.02);
    assert.equal(f.near(),stop);
  }
  assert.equal(sim.cash,balance);
  assert.ok(sim.distanceTravelled<.1);
});

test('a deck chair and a standing passenger rotate with the ship through turns and docking',()=>{
  const {f,run,sim,p,yaw}=trip();
  assert.ok(f.use());run(7);
  assert.equal(f.seatAction(),'SIT');
  assert.ok(f.useSeat());run(4);
  const anchor=sim.seat.ferry.anchor;
  for(let i=0;i<110;i++){
    run(3);
    const ship=f.ride.ship;
    assert.equal(sim.seat.weight,1);
    assert.ok(gap(p,deckPoint(ship,anchor.x,anchor.z))<.01);
    assert.ok(Math.abs(p.y-ship.y-3.63)<.001);
  }
  assert.ok(Math.abs(yaw())>.25);
  assert.equal(f.seatAction(),'STAND');
  assert.ok(f.useSeat());run(3);
  assert.equal(sim.seat,null);
  assert.ok(f.use());run(10);assert.equal(f.near(),LANDINGS[1]);
});

test('walking respects the stair rails, seats and wheelhouse, even at sea',()=>{
  const {f,p,run,sim}=trip();f.use();run(80);
  function walk(across,along,seconds){
    for(let i=0;i<seconds*4;i++){
      const {angle}=f.ride.ship,s=Math.sin(angle),c=Math.cos(angle);
      sim.step({moveX:c*across+s*along,moveZ:-s*across+c*along,run:true},.25);
    }
  }
  const local=f.ride.local;
  walk(1,0,1);assert.ok(local.x>0 && local.x<=.55);
  walk(0,1,4);assert.ok(local.z>1 && local.z<1.6);
  walk(1,0,2);assert.ok(local.x>2.9 && local.x<3.2);
  walk(0,-1,5);assert.ok(local.z<-8 && local.z>-8.5);
  assert.ok(!p.water && p.grounded && p.y>3.3);
  assert.ok(f.use());run(LANDINGS[1].at+1-sim.elapsed);
  assert.ok(f.ride.path);run(16);
  assert.equal(f.near(),LANDINGS[1]);
});

test('a missed boat, low balance, or the live lobby clock never duplicates or skips a fare',()=>{
  const {f,sim,p,waited}=trip(43,12);
  assert.ok(f.departure(LANDINGS[0]).wait>0);
  assert.ok(f.use());
  assert.ok(waited()>70 && !f.ride);
  assert.equal(f.use(),false);
  assert.equal(sim.cash,12);
  sim.cash=35;sim.onlineClock=43;
  assert.equal(f.use(),false);assert.equal(sim.cash,35);
  sim.onlineClock=120;
  assert.ok(f.use());assert.equal(f.ride.ship.index,1);
  assert.equal(sim.cash,35-HARBOR_FARE);
  sim.travelTo({...LANDINGS[2].board,angle:0,exact:true});
  assert.equal(f.ride,null);assert.equal(p.mode,'walk');
});

test('the docked ramp, moving wake and passengers share the sailing and seat anchors',async()=>{
  const {Scene}=await import('../dist/vendor/three.module.min.js');
  const {createHarborScene}=await import('../dist/harbor-scene.js');
  const {f,run,p}=trip();
  const view=createHarborScene(new Scene(),f);
  view.update(p,true);
  assert.ok(view.group.getObjectByName('Retractable gangway').visible);
  assert.ok(view.actors.length>=3);
  const rider=view.actors[0];
  assert.ok(rider.sitting && !rider.clip && rider.seat.weight===1);
  assert.equal(view.wake(),null);
  f.use();run(49);
  view.update(p,true);
  assert.ok(view.wake().speed>1 && view.wake().spec.kind==='boat');
  assert.ok(!view.group.getObjectByName('Retractable gangway').visible);
  assert.ok(view.actors.includes(rider));
  assert.ok(gap(rider,deckPoint(f.ride.ship,rider.seat.x,rider.seat.z))<.001);
  view.update(p,false);assert.equal(view.actors.length,0);
});
