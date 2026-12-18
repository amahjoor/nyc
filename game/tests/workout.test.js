import {Simulation} from '../dist/simulation.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,planUpstairs} from '../dist/interiors.js';
import {nearbyStation,stationFor,stationPath,trainingSpot,drills,STATIONS} from '../dist/training-stations.js';
import {roomPoint,AISLE_RADIUS,crossesFixture} from '../dist/room.js';
import {populateShop} from '../dist/shop-life.js';

const front=(name,tx=1,width=9,maxDepth=24)=>({x:0,z:0,nx:0,nz:1,tx,tz:0,width,maxDepth,
  building:{height:12},place:{id:'home',kind:'gym',x:0,z:0,name}});
function staging(id='jog',hand=1){
  const sim=new Simulation({bounds:{minX:-500,minZ:-500,maxX:500,maxZ:500},
    roads:[],buildings:[],missionPoints:[],spawn:{x:0,z:2,angle:Math.PI}});
  const drill=drills.find(row=>row.id===id),shape=Object.keys(STATIONS).find(key=>STATIONS[key].drills.includes(drill));
  const floor=planRoom(front(shape==='reformer'?'Club Pilates':'Equinox',hand));
  const plan=floor.things.some(t=>t.shape===shape)?floor:planUpstairs(floor);
  const view=sim.doorway={plan,actors:[],floor:1.2,claims:new Map()};
  const t=plan.things.find(t=>t.shape===shape);
  assert.ok(t,shape);
  const {end}=stationPath(view,t,{a:0,b:1});
  sim.room={...plan,...end,floor:view.floor};
  const [x,z]=roomPoint(plan,end.a,end.b);
  Object.assign(sim.player,{x,y:view.floor,z,angle:Math.atan2((t.a-end.a)*plan.tx,end.b-t.b)});
  assert.equal(nearbyStation(sim),t);
  const w=sim.workout;
  return {sim,w,t,view,drill,end};
}

test('a player can approach the equipment the prompt selects, including in shallow and mirrored rooms',()=>{
  for(const [width,depth] of [[4,4],[4.5,7],[5.2,16],[7,14],[9,24]]){
    for(const name of ['Equinox','Powerhouse Gym','Planet Fitness','Sui Yoga','UFC Gym','Club Pilates']){
      const base=planRoom(front(name,-1,width,depth));
      for(const r of [base,planUpstairs(base)].filter(Boolean)){
        const view={plan:r,floor:3,actors:[],occupied:new Set()};
        populateShop(view);
        const player={mode:'walk',x:0,y:3,z:-1};
        for(const t of r.things.filter(stationFor)){
          const available={...view,actors:view.actors.filter(x=>x.spot.equipment!==t)};
          const route=stationPath(available,t,{a:0,b:1},player);
          view.aisle=available.aisle;
          assert.ok(route,[name,width,depth,t.shape,t.a,t.b].join(' '));
          const {end,spot}=route;
          assert.ok(!r.things.some(u=>u.solid && crossesFixture(end,end,u,AISLE_RADIUS)));
          assert.ok(!r.things.some(u=>u.solid && t!==u && crossesFixture(end,spot,u,.205)));
        }
      }
    }
  }
});

test('all drills finish at varied frame rates with one award per set and a safe step back to the floor',()=>{
  assert.equal(new Set(drills.map(d=>d.id)).size,20);
  for(const [i,drill] of drills.entries()){
    const {sim,w,t,view,end}=staging(drill.id,i%2?1:-1);
    let result=null;
    w.onFinish=r=>{assert.equal(result,null);result=r;};
    assert.ok(w.start(t,drill,i%2===0));
    assert.equal(w.active,view.claims.get(t));
    const hz=[18,30,60,144][i%4],spot=trainingSpot(sim.room,t);
    const p=sim.player;
    let frames=0,prior={...p};
    while(w.active && frames++<hz*26){
      const a=w.active;
      if(a.stage==='set'){
        assert.ok(Math.abs(p.y-view.floor-spot.up)<1e-6);
        if(a.phase>=.52 && !a.pressed){
          assert.ok(w.tap());
          assert.ok(!w.tap());
        }
      }
      sim.step({},1/hz);
      assert.ok(Math.hypot(p.x-prior.x,p.y-prior.y,p.z-prior.z)<.32,drill.name);
      prior={x:p.x,y:p.y,z:p.z};
    }
    assert.ok(!w.active,drill.name);
    assert.equal(view.claims.size,0);
    assert.equal(result.stat,drill.stat);
    assert.equal(sim.fitness.sets,1);
    assert.equal(sim.fitness.reps,drill.reps);
    assert.ok(sim.fitness.stats[drill.stat]>=7);
    assert.ok(Math.hypot(sim.room.a-end.a,sim.room.b-end.b)<.001);
    assert.equal(p.y,view.floor);
    assert.ok(!w.start(t,drill));
  }
});

test('busy equipment, fights, leaving, interrupted mounts and spamming early never grant a set',()=>{
  for(const cancel of ['move','jump','hit','early','late','reset','no input','leave','mount']){
    const {sim,w,t,view,drill}=staging('bench');
    view.claims.set(t,{});
    assert.ok(!w.start(t,drill));
    view.claims.delete(t);view.actors.push({spot:{equipment:t}});
    assert.ok(!w.start(t,drill));
    view.actors.pop();
    assert.ok(w.start(t,drill));
    const advance=seconds=>{for(let i=0;i<seconds*60;i++)sim.step({},1/60);};
    if(cancel==='mount'){advance(.49);w.stop();}
    else advance(1.8);
    if(cancel==='jump')sim.step({jumpPressed:true},1/30);
    if(cancel==='move')sim.step({moveX:1},1/30);
    if(cancel==='leave')sim.doorway=null;
    if(cancel==='reset'){
      sim.reset();
      assert.deepEqual([sim.player.x,sim.player.z],[0,2]);
    }
    if(cancel==='hit'){
      sim.player.reaction={clip:'stumble'};
      w.step({},.04,false);sim.player.reaction=null;
    }
    for(let i=0;i<8*30 && w.active;i++){
      if(cancel==='early' || (cancel==='late' && w.active.phase>.8))w.tap();
      sim.step({},1/30);
    }
    assert.ok(!w.active,cancel);
    assert.ok(!view.claims.has(t),cancel);
    assert.equal(sim.fitness.sets,0);
    assert.ok(sim.fitness.free);
  }
});
