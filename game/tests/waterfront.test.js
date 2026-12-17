import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {coastalHeight,createWaterfront} from '../dist/waterfront.js';
import {Simulation} from '../dist/simulation.js';
import {landPolygons, shorelineQuery, WATER_LEVEL} from '../dist/water.js';
import {harborLimits} from '../dist/harbor-limits.js';
import {BOARDINGS} from '../dist/transport-catalog.js';
import {FISHING_SPOTS,hullAt,castLane} from '../dist/fishing.js';
import {TransportFleet} from '../dist/transport.js';
import {Scene} from '../dist/vendor/three.module.min.js';

const read=name=>JSON.parse(readFileSync(new URL('../dist/'+name+'.json',import.meta.url)));

test('harbor depths retain measured elevations, interpolate missing neighbours and preserve unknown coverage',()=>{
  const small={cols:2,rows:2,x:0,z:0,step:1,scale:.1,noData:-32768,values:[-20,-40,-60,-32768]};
  assert.equal(coastalHeight(small,.5,.5),-4);
  assert.equal(coastalHeight(small,-1,0),null);
  const grid=read('landscape/coastal-depths');
  const bytes=readFileSync(new URL('../dist/landscape/coastal-depths.bin',import.meta.url));
  grid.values=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2);
  assert.equal(grid.values.length,grid.cols*grid.rows);
  assert.ok(coastalHeight(grid,-3080,2900)<-3,'the harbor off Ellis has measurable depth');
});

test('island ferry piers and the Chelsea marina are dry and open onto connected surveyed harbor waters',()=>{
  const boroughs=read('boroughs').boroughs, dry=shorelineQuery(landPolygons(boroughs)), tidal=shorelineQuery(harborLimits);
  const shore=createWaterfront(new Scene(),[],WATER_LEVEL);
  shore.setPiers(read('landscape/piers').piers);
  for(const id of ['ellis-ferry','liberty-ferry','governors-ferry','chelsea-yacht']){
    const {board,berth}=BOARDINGS.find(stop=>stop.id===id);
    assert.ok(shore.deckAt(board.x,board.z)?.y>WATER_LEVEL,id);
    assert.equal(shore.deckAt(berth.x,berth.z),null,id);
    assert.ok(tidal(berth.x,berth.z)&&!dry(berth.x,berth.z),id);
  }
  for(const [x,z] of [[-3490,3400],[-3000,3100],[-2700,3450]])assert.ok(tidal(x,z)&&!dry(x,z),'the state line is open water');
  // Both source boundaries follow the shipping channel. Their different
  // vintages once left a 50 m dead strip on the crossing to Governors Island.
  for(let x=-2750;x<=-1750;x+=2)assert.ok(tidal(x,3200)&&!dry(x,3200)&&!shore.deckAt(x,3200));
  shore.dispose();
});

test('a walker falls off a bank, floats, dives to the bed, resurfaces and regains dry footing',()=>{
  const sampleSurface=(x,z)=>({elevation:x<0?1.8:0});
  const waterColumn=(x,z)=>x>=0?{level:-.12,bed:-6}:null;
  const sim=new Simulation({roads:[],buildings:[],spawn:{x:-2,z:0},bounds:{minX:-100,maxX:100,minZ:-100,maxZ:100},sampleSurface,waterColumn});
  sim.cars=[];const p=sim.player;
  const run=(input,seconds)=>{for(let i=0;i<seconds*60;i++)sim.step(input,1/60);};
  run({moveX:1},2.5);run({},2);
  assert.ok(p.x>0 && p.water && !p.grounded);
  assert.ok(Math.abs(p.y+1.54)<.015);
  run({lift:-1},8);assert.equal(p.y,-6);
  sim.updateGrounding();assert.equal(p.y,-6);
  run({lift:1},5);assert.ok(Math.abs(p.y+1.54)<.015);
  run({moveX:-1},5);assert.ok(p.x<0 && p.grounded && !p.water);assert.equal(p.y,1.8);
});

function bank({height=1.5,bed=-9,blocked=false}={}){
  const sim=new Simulation({roads:[],buildings:[],spawn:{x:-1,z:0},
    bounds:{minX:-50,maxX:50,minZ:-50,maxZ:50},
    sampleSurface:x=>({elevation:x<0?height:bed}),
    waterColumn:x=>x<0?null:{level:0,bed,tidal:true}});
  sim.cars=[];
  if(blocked)sim.isBlocked=(x,z)=>x<-.25;
  const run=(input,seconds)=>{for(let i=0;i<Math.round(seconds*60);i++)sim.step(input,1/60);};
  return {sim,p:sim.player,run};
}

test('a jump into the river keeps the fall impulse, splashes once, goes under, then floats',()=>{
  const drops=[.8,12].map(height=>{
    const {sim,p,run}=bank({height});
    Object.assign(p,{x:1,y:height,grounded:false,vy:0});
    let deepest=0;
    for(let i=0;i<6*60;i++){
      run({},1/60);deepest=Math.max(deepest,p.water?.depth||0);
      assert.ok(!p.reaction && sim.health===100);
    }
    assert.equal(sim.moveEvents.filter(e=>e.kind==='splash').length,1);
    assert.ok(p.water && Math.abs(p.y+1.42)<.01);
    return {deepest,impact:sim.moveEvents.find(e=>e.kind==='splash').amount};
  });
  assert.ok(drops[1].deepest>drops[0].deepest+.5);
  assert.ok(drops[1].impact>drops[0].impact);
});

test('breath drains only underwater, recovers at the surface and running out can end a dive',()=>{
  const {sim,p,run}=bank();
  run({moveX:1},2);run({},2);
  assert.equal(p.water.air,1);
  run({lift:-1},11);
  assert.equal(p.y,-9);
  assert.ok(p.water.air<.8 && p.water.air>.6);
  assert.ok(sim.moveEvents.some(e=>e.kind==='bubbles'));
  run({lift:1},9);
  assert.ok(sim.moveEvents.some(e=>e.kind==='resurface'));
  assert.equal(p.water.air,1);
  sim.endingSeconds=4;
  run({lift:-1},38);
  assert.equal(p.water.air,0);
  assert.ok(sim.health<100 && sim.health>0);
  run({lift:-1},7);
  assert.equal(sim.ending.kind,'wasted');
  assert.equal(sim._downed,'drowning');
});

test('bank exits lift and pull the body onto clear ground without crossing a blocked or high edge',()=>{
  for(const option of [{},{height:5},{blocked:true}]){
    const {sim,p,run}=bank(option);
    run({moveX:1},2.6);run({},1.8);
    let lifting=false;
    for(let t=0;t<360;t++){
      const old=p.y;
      run({moveX:-1},1/60);
      if(p.water?.exit)lifting=true;
      assert.ok(Math.abs(old-p.y)<.16);
    }
    if(option.height || option.blocked){
      assert.ok(!lifting && p.water && p.x>=0);
    }else{
      assert.ok(lifting && p.x<-.5 && p.grounded && !p.water);
      assert.equal(p.y,1.5);
    }
  }
});

test('shallow water supports wading and does not use air even when the dive button is held',()=>{
  const {sim,p,run}=bank({height:.1,bed:-.26});
  run({moveX:1},2);run({lift:-1},4);
  assert.ok(p.grounded && p.y===-.26 && p.water.air===1);
  run({moveX:-1},4);
  assert.ok(!p.water && p.grounded && sim.health===100);
});

test('a coarse coastal grid cannot put the player on foot under a ferry',()=>{
  const shore=createWaterfront(new Scene(),[],WATER_LEVEL);
  const {berth}=BOARDINGS.find(b=>b.id==='pier11');
  const grid={x:berth.x-200,z:berth.z-200,step:400,cols:2,rows:2,noData:-1,values:[2,2,2,2],scale:1};
  shore.setGrid(grid);
  assert.equal(shore.surveyedHeight(berth.x,berth.z),2);
  assert.ok(shore.bed(berth.x+10,berth.z)<-4);
  assert.ok(shore.bed(berth.x+60,berth.z)<-2);
  assert.equal(shore.bed(berth.x+110,berth.z),WATER_LEVEL-.35);
  shore.dispose();
});

test('a yellow ladder on a high pier connects real open water to a dry deck and is removed with the pier',()=>{
  const scene=new Scene(),shore=createWaterfront(scene,[],0);
  shore.setPiers([[3,3.1,[[[-6,-5],[0,-5],[0,5],[-6,5]]]]]);
  const ladder=shore.ladderAt(-.01,0);
  assert.deepEqual([ladder.x,ladder.z,ladder.nx],[0,0,1]);
  shore.update({x:-1,z:0},()=>3,1,false);
  const mesh=scene.getObjectByName('Pier access ladders');
  assert.ok(mesh?.visible && mesh.count>12 && mesh.count<=mesh.instanceMatrix.count);
  const {sim,p,run}=bank({height:ladder.top});
  sim.city.ladderAt=shore.ladderAt;
  sim._sampleSurface=x=>x<0?{kind:'pier',elevation:ladder.top}:{elevation:-9};
  Object.assign(p,{x:1.4,y:-1.42,grounded:false});
  run({moveX:-1},1.4);
  assert.equal(p.water?.exit?.ladder,ladder);
  const y=p.y;
  run({},.5);
  assert.ok(p.y>y && p.x>0);
  run({},4);
  assert.ok(!p.water && p.grounded && p.x<-.5 && p.y===ladder.top);
  shore.setPiers([]);
  shore.update({x:-1,z:0},()=>3,1,false);
  assert.equal(shore.ladderAt(-.1,0),null);
  assert.equal(mesh.visible,false);
  shore.dispose();
});

test('every fishing pin clears its real pier and parked vessels, including a cast alongside Pier 11',()=>{
  const polygons=landPolygons(read('boroughs').boroughs),dry=shorelineQuery(polygons);
  const waterfront=createWaterfront(new Scene(),polygons,WATER_LEVEL,dry);
  waterfront.setPiers(read('landscape/piers').piers);
  const boats=new TransportFleet({groundHeight:()=>1},{isLand:dry,isNavigable:()=>true,waterLevel:WATER_LEVEL}).rides;
  const waterAt=(x,z)=>dry(x,z)||waterfront.deckAt(x,z)?null:{level:WATER_LEVEL,bed:waterfront.bed(x,z)};
  for(const pin of FISHING_SPOTS){
    const y=waterfront.deckAt(pin.x,pin.z)?.y;
    assert.ok(y>WATER_LEVEL,pin.name);
    const lane=castLane({...pin,y},pin.angle,waterAt,(x,z)=>hullAt(boats,x,z));
    assert.ok(lane?.max>30,pin.name);
  }
  const boat=boats.find(v=>v.home.id==='pier11');
  assert.ok(hullAt(boats,boat.x,boat.z));
  assert.ok(hullAt(boats,boat.x+11*Math.sin(boat.angle),boat.z+11*Math.cos(boat.angle)));
  assert.ok(!hullAt(boats,boat.x+6*Math.cos(boat.angle),boat.z-6*Math.sin(boat.angle)));
  waterfront.dispose();
});
