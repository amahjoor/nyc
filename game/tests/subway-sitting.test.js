import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Simulation} from '../dist/simulation.js';
import {createSubway} from '../dist/subway.js';
import {TRAIN_X,PLATFORM_ROWS} from '../dist/subway-seating.js';
import {boardingSeat} from '../dist/subway-sitting.js';
import {platformAt,worldPoint,turnBetween} from '../dist/subway-space.js';

const data=JSON.parse(readFileSync(new URL('../dist/transit.json',import.meta.url)));
function ride(){
  const net=createSubway(data),heightAt=()=>11;
  const resolveExit=(station,stop)=>({x:station.x,y:11,z:station.z,open:false,kind:0,station,stop,angle:.7});
  const entrance=resolveExit(net.table.stationAt('R22'),'R22');
  const sim=new Simulation({spawn:{...entrance},roads:[],buildings:[],
    bounds:{minX:-4000,maxX:4000,minZ:-4000,maxZ:4000},sampleSurface:()=>({elevation:11})});
  const panel={};
  const frame=stop=>platformAt(net.table.platforms[stop],resolveExit(net.table.stationAt(stop),stop),11);
  const view=net.visit(entrance,2*86400+43200,{sim,$:()=>panel,resolveExit,heightAt,
    exit:()=>{},stairSurface:()=>null,chime:()=>{},turnCamera:()=>{}});
  sim.cars=[];sim.subway=view;
  const j=view.journey;
  j.enterPaidArea();
  j.select(j.options().find(s=>s.route.name==='R'&&s.pattern.direction===1));
  const p=sim.player,step=(n,input={})=>{for(let i=0;i<n;i++)sim.step(input,1/60);};
  function start(x,z,angle){
    Object.assign(j,{x,z});
    Object.assign(p,worldPoint(frame(j.stop),x,0,z),{angle:frame(j.stop).angle+angle,grounded:true});
    step(1);
  }
  return {sim,j,view,p,start,frame,step};
}

test('an occupied interval, the back of a platform bench and the end rails are off limits',()=>{
  const j={x:1.2,z:8.65,inside:true,aboard:false};
  const get=(turn=Math.PI/2,clear=()=>true)=>boardingSeat(j,turn,clear);
  assert.equal(get(),PLATFORM_ROWS[0].seats[1]);
  assert.equal(get(-Math.PI/2),undefined);
  assert.equal(get(Math.PI/2,()=>false),undefined);
  j.x=2.88;assert.equal(get(),undefined);
  j.x=1.18;j.z=7.64;assert.equal(get(),undefined);
});

test('a second interaction reverses a platform sit without stopping service time',()=>{
  const {sim,view,start,step,j}=ride();
  start(1.15,7.95,Math.PI/2);
  const {x,z,now}=j;
  assert.equal(view.seatAction(),'SIT');
  view.interact();
  step(41);
  assert.ok(sim.seat.weight>0 && sim.seat.weight<1);
  assert.equal(view.seatAction(),'STAND');
  view.interact();
  step(44);
  assert.equal(sim.seat,null);
  assert.ok(Math.hypot(j.x-x,j.z-z)<.001);
  assert.ok(j.now>now);
});

test('a seated passenger rounds the curve and gets up in the same aisle at Canal Street',()=>{
  const {sim,view,start,step,j,p,frame}=ride();
  j.waitForTrain();
  for(let i=0;i<600 && !j.doorsOpen;i++)step(1);
  assert.ok(j.doorsOpen);
  j.aboard=true;j.hasRidden=true;
  start(TRAIN_X-.07,8.54,-Math.PI/2);
  const {x,z}=j;
  assert.equal(view.seatAction(),'SIT');
  view.interact();step(94);
  assert.equal(sim.seat.weight,1);
  const {anchor}=sim.seat.subway;
  let distance=0,running=false,arrived=false;
  for(let i=0;i<120*60;i++){
    const {x:ox,z:oz}=p;
    step(1,{moveX:1,moveZ:.15});
    distance+=Math.hypot(p.x-ox,p.z-oz);
    if(j.phase==='running')running=true;
    assert.ok(j.aboard && sim.seat.weight===1);
    assert.ok(Math.hypot(j.x-anchor.x,j.z-anchor.z)<.001);
    assert.equal(sim.seat.stepSpeed,0);
    assert.ok(Math.hypot(p.x-sim.seat.x,p.z-sim.seat.z)<1e-5);
    if(running && j.doorsOpen){arrived=true;break;}
  }
  assert.ok(arrived && distance>300,JSON.stringify({arrived,distance,phase:j.phase,remaining:j.remaining}));
  assert.equal(j.platform.name,'Canal St');
  const target=frame(j.stop);
  assert.ok(Math.abs(turnBetween(p.angle,target.angle+anchor.heading))<1e-5);
  view.interact();step(90);
  const point=worldPoint(target,x,0,z);
  assert.equal(sim.seat,null);
  assert.ok(Math.hypot(j.x-x,j.z-z)<.001);
  assert.ok(Math.hypot(p.x-point.x,p.z-point.z)<.001);
  assert.ok(Math.abs(turnBetween(p.angle,target.angle-Math.PI/2))<.001);
  view.interact();
  assert.ok(sim.seat);
  view.dispose();
  assert.equal(sim.seat,null);
});
