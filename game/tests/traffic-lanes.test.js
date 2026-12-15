import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Simulation} from '../dist/simulation.js';
import {fitTrafficLanes,sampleLanes,fittedOffset} from '../dist/traffic-lanes.js';
import {buildCell,cellBounds} from '../dist/streetscape.js';

const straight=()=>({
  road:{kind:'street'},from:{x:0,z:0},length:100,angle:0,oneWay:true,
  first:3,step:-3,lane:2.4,lanes:3
});
const bulb=(x,z)=>x<-2.7 && z>=40 && z<=58?'sidewalk':'road';

test('a mid-block bulb narrows a one-way file gradually and releases all lanes downstream',()=>{
  const edge=straight();
  edge.kerbFit=sampleLanes(edge,bulb);
  assert.ok(edge.kerbFit);
  const at=(d,i=0)=>fittedOffset(edge,d/100,i);
  assert.equal(at(0),3);
  assert.equal(at(100),3);
  assert.ok(at(25)<3 && at(25)>at(36));
  assert.ok(at(46)<1.4 && at(46)>1);
  assert.ok(at(55)<at(66) && at(66)<3);
  for(let d=0;d<=100;d+=.25){
    for(let i=0;i<2;i++)assert.ok(at(d,i)-at(d,i+1)>2.4499);
    assert.ok(Math.abs(at(d)-at(d+.25))<.06);
  }
  const mirror=straight();
  mirror.kerbFit=sampleLanes(mirror,(x,z)=>bulb(-x,z));
  for(let d=0;d<=100;d++)assert.ok(Math.abs(at(d,0)+fittedOffset(mirror,d/100,2))<.0001);
});

test('two-way narrowing preserves opposing traffic, including narrow single-file streets',()=>{
  for(const lanes of [1,2]){
    const edge={...straight(),lanes,first:1.5,lane:1.5,step:lanes===1?0:3,oneWay:false};
    edge.kerbFit=sampleLanes(edge,(x,z)=>bulb(x-1,z));
    assert.ok(fittedOffset(edge,.45,0)>=1.225-.0001);
    assert.equal(fittedOffset(edge,.89,0),1.5);
    if(lanes>1)assert.ok(fittedOffset(edge,.45,1)<4.5);
  }
  const tiny={...straight(),lanes:1,oneWay:false,first:.86,lane:.86,step:0};
  tiny.kerbFit=sampleLanes(tiny,(x,z)=>bulb(x-2,z));
  assert.equal(fittedOffset(tiny,.45,0),.86);
  assert.equal(fittedOffset(tiny,.91,0),.86);
});

test('missing tiles, grade separation and wide straight streets keep their original markings',()=>{
  assert.equal(sampleLanes(straight(),()=>null),null);
  assert.equal(sampleLanes(straight(),()=>'road'),null);
  for(const road of [{kind:'bridge'},{kind:'tunnel'},{fromLevel:14},{toLevel:10}]){
    assert.equal(sampleLanes({...straight(),road},()=>assert.fail('sampled underneath a deck')),null);
  }
});

test('streaming has a bounded queue and a new survey can undo a fit without moving any cars',()=>{
  const cars=Array.from({length:13},()=>({_edge:straight(),x:22,z:2}));
  for(let revision=0;revision<3;revision++){
    fitTrafficLanes(cars,bulb,revision);
    assert.equal(cars.filter(c=>c._edge.kerbFit).length,Math.min((revision+1)*5,cars.length));
  }
  for(let i=0;i<3;i++)fitTrafficLanes(cars,()=>'road',5);
  assert.ok(cars.every(c=>c._edge.kerbFit===null && c.x===22 && c.z===2));
  fitTrafficLanes(cars,()=>assert.fail('unchanged tile was resampled'),5);
});

test('drivers steer clear of mapped SoHo street furniture where the surveyed kerb cuts into a painted lane',async()=>{
  const read=path=>JSON.parse(readFileSync(new URL('../dist/'+path,import.meta.url)));
  const roads=new Map();
  for(const key of ['0_-1','0_0'])for(const road of read('roads/'+key+'.json').roads)roads.set(road.id,road);
  const lines=[...roads.values()];
  const grids=new Map();
  for(const key of ['0_-1','0_0']){
    const {grid}=await buildCell(read('street-detail/'+key+'.json').surfaces,lines,
      {bounds:cellBounds(key.replace('_',','),500),census:[]});
    grids.set(key,grid);
  }
  const surface=(x,z)=>{
    const entry=grids.get(Math.floor(x/500)+'_'+Math.floor(z/500))?.find(x,z);
    return entry?(entry.road?'road':'sidewalk'):null;
  };
  const sim=new Simulation({bounds:{minX:-1800,maxX:1800,minZ:-1800,maxZ:1800},
    roads:lines,buildings:[],spawn:{x:1401,z:1401,angle:0},missionPoints:[]});
  for(const node of sim._graph.nodes)node.plan=null;
  // Surveyed lamp, crossing pole and basket centres on Broadway, Houston and Prince.
  for(const [id,lane,x,z] of [[401,0,210.79,70.24],[403,2,318.71,-84.92],[65949,0,391.91,-231.67],
    [1536,0,342.7,-69],[1536,0,320.78,-80.67]]){
    const edge=sim._graph.edges.find(e=>e.road.id==='cscl:'+id);
    edge.kerbFit=sampleLanes(edge,surface);
    const car=sim._makeCar('local','sedan',sim._lanePoint(edge,0,lane),edge.angle,edge);
    Object.assign(car,{speed:8,_cruise:8,_lane:lane});
    sim.cars=[car];
    let closest=Infinity,passed=false;
    for(let i=0;i<3600;i++){
      sim.elapsed+=1/120;
      sim._traffic(car,1/120);
      const dx=x-car.x,dz=z-car.z;
      closest=Math.min(closest,Math.hypot(dx,dz));
      const ahead=dx*Math.sin(edge.angle)+dz*Math.cos(edge.angle);
      if(ahead<-2){passed=true;break;}
      if(ahead>3)assert.ok(Math.abs(car.lateralAcceleration)<3.5,'jerky avoidance on '+id);
    }
    assert.ok(passed && closest>1.6,id+' passed at '+closest+' m');
  }
});
