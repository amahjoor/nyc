import test from 'node:test';
import assert from 'node:assert/strict';
import { allocateWalkers } from '../dist/walk-demand.js';
import { createCrowd, seeded } from '../dist/crowd.js';
import { meetupSpot, sidewalkArrivals } from '../dist/sidewalk-arrival.js';
import { Simulation, GREEN_CAB } from '../dist/simulation.js';

test('a busy plaza leaves room on connecting sidewalks without boosting a quiet street',()=>{
  const section=(want,d,plaza=false)=>({want,d,reserve:0,run:{plaza}});
  const near=section(35,15),quiet=section(2,24),far=section(35,109);
  const plaza=section(315,60,true),parts=[near,quiet,far,plaza];
  assert.equal(allocateWalkers(parts,112,120),112);
  assert.ok(Math.abs(parts.reduce((n,p)=>n+p.want,0)-112)<1e-6);
  assert.ok(near.want>far.want*2 && near.want<=35);
  assert.ok(quiet.want<=2 && plaza.want>0 && far.want>0);
  const spare=[section(7,17),section(8,116)];
  assert.equal(allocateWalkers(spare,24,120),15);
  assert.deepEqual(spare.map(p=>p.want),[7,8]);
});

test('a long kerb receives walkers near its end even with the midpoint outside active range',()=>{
  const run={id:'south',points:[[0,0],[0,420]],normals:[[-1,0]],lengths:[0,420],length:420,depth:4};
  const life={crowding:()=>.2,wardrobe:()=>({casual:1})};
  const crowd=createCrowd({life,capacity:60,range:100,random:seeded(41)});
  try{
    crowd.update(0,{focus:{x:2,z:4},time:0,hours:15,walks:[run]});
    assert.ok(crowd.count>14 && crowd.count<26);
    assert.ok(crowd.people.every(p=>p.run===run && p.z<120));
    assert.ok(crowd.people.some(p=>p.z<15));
  }finally{crowd.dispose();}
});

function grid(){
  const roads=[];
  for(let i=-3;i<=3;i++){
    const points=Array.from({length:7},(_,j)=>[i*90,(j-3)*90]);
    const road={width:15,roadwayType:1,kind:'residential',fromLevel:13,toLevel:13,oneway:true};
    roads.push({...road,id:'v'+i,points},{...road,id:'h'+i,points:points.map(([x,z])=>[z,x])});
  }
  const spawn={x:2,z:5,angle:0};
  return {bounds:{minX:-320,minZ:-320,maxX:320,maxZ:320},roads,spawn,buildings:[],missionPoints:[]};
}
function arrive(level,replica=false){
  const city=grid(),sim=new Simulation(city);
  sim.onlineReplica=replica;
  sim.setActiveCity(city,{spawn:city.spawn,traffic:{level,taxis:1,green:true}});
  return sim;
}
const fresh=sim=>sim.cars.filter(c=>/^traffic-\d{3,}$/.test(c.id));
test('an arrival has local traffic in open lanes with the hourly mix and no online duplicates',()=>{
  const sim=arrive(1),busy=fresh(sim),quiet=fresh(arrive(.15));
  assert.ok(busy.length>quiet.length && quiet.length>0);
  assert.equal(fresh(arrive(1,true)).length,0);
  assert.ok(sim.cars.length<=sim._trafficTarget+3);
  assert.ok(busy.some(c=>Math.hypot(c.x-sim.player.x,c.z-sim.player.z)<70));
  for(const c of busy){
    const d=Math.hypot(c.x-sim.player.x,c.z-sim.player.z);
    assert.ok(d>=27 && d<=220 && c.color===GREEN_CAB && c.speed>0);
    const edge=c._edge;
    assert.equal(c.angle,edge.angle);
    assert.ok(c._lane>=0 && c._lane<edge.lanes);
    const s=(c.z-edge.from.z)*Math.cos(c.angle)+(c.x-edge.from.x)*Math.sin(c.angle);
    assert.ok(s>=13.99 && s<=edge.length-13.99);
    const lane=sim._lanePoint(edge,s/edge.length,c._lane);
    assert.ok(Math.hypot(lane.x-c.x,lane.z-c.z)<1e-6);
    assert.equal(sim._nearCar(c.x,c.z,6,c.id),null);
  }
  const ids=sim.cars.map(c=>c.id);
  sim.setActiveCity({buildings:[]},{traffic:{level:1}});
  assert.deepEqual(sim.cars.map(c=>c.id),ids);
});

test('walk-up travel finds a sidewalk with a clear approach and leaves an exact pin alone',()=>{
  const run={points:[[7,-48],[7,48]],normals:[[-1,0]],length:96};
  const target={x:0,z:8,angle:0},place={x:10,z:8};
  const streets={walks:()=>[run],trees:()=>[{x:9,z:8}],lamps:()=>[],
    surfaceAt:(x,z)=>x<7?'road':x<10?'sidewalk':null};
  const sidewalks=sidewalkArrivals(streets,target,place);
  assert.ok(sidewalks.length>0);
  const chosen=sidewalks[0];
  assert.ok(chosen.x>7.5 && chosen.x<9.5 && Math.abs(chosen.z-8)>4 && chosen.angle===0);
  const sim=new Simulation(grid());
  sim.setActiveCity({},{spawn:{...target,sidewalks}});
  assert.equal(sim.player.x,chosen.x);
  sim.setActiveCity({},{spawn:{...target,sidewalks,exact:true}});
  assert.equal(sim.player.x,target.x);
  assert.equal(sim.player.z,target.z);
  assert.deepEqual(sidewalkArrivals({...streets,surfaceAt:()=>null},target,place),[]);
});

test('players arriving together take different places on the same sidewalk',()=>{
  const sim={player:{mode:'walk',angle:0,x:0,y:7,z:0},city:{},isBlocked:()=>false,_nearCar:()=>false};
  const streets={surfaceAt:()=> 'sidewalk'};
  const players=Array.from({length:16},(_,i)=>({onlinePeer:i+1,x:0,y:7,z:0}));
  const places=players.map(self=>meetupSpot(sim,streets,players.filter(p=>p!==self),self.onlinePeer));
  assert.equal(places[0],null,'the player already there stays put');
  places[0]=sim.player;
  for(const a of places){
    assert.ok(a && Math.hypot(a.x,a.z)<7);
    for(const b of places)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>1.3);
  }
  assert.deepEqual(meetupSpot(sim,streets,players.slice(1,2),1,true),places[1],'a returning player makes room for whoever stayed');
  assert.equal(meetupSpot(sim,streets,[{...players[0],y:10}],2),null,'another floor is clear');
  assert.equal(meetupSpot(sim,streets,[{...players[0],x:2}],2),null,'a clear arrival never moves');
});

test('an online arrival stays on the sidewalk and leaves space for cars, street furniture and pedestrians',()=>{
  const sim={player:{mode:'walk',angle:0,x:0,y:0,z:0},city:{},isBlocked:(x,z)=>z<0,
    _nearCar:(x,z)=>z>2,nearbyPeople:()=>[{x:-1.65,z:0}]};
  const peers=[{onlinePeer:1,x:0,y:0,z:0},{onlinePeer:2,x:0,y:0,z:1.65}];
  const streets={surfaceAt:(x,z)=>x>.4||x< -2.5?'road':'sidewalk'};
  assert.deepEqual(meetupSpot(sim,streets,peers,3),{x:-1.65,z:1.65});
  sim.city.waterColumn=()=>true;
  assert.equal(meetupSpot(sim,streets,peers,3),null);
  assert.equal(meetupSpot(sim,null,peers,3),null);
});
