import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation} from '../dist/simulation.js';

function street({queue=1,width=10,at=12,avenue=false,bike=false,hired=false,hurry=false}={}){
  const sim=new Simulation({bounds:{minX:-550,maxX:550,minZ:-550,maxZ:550},
    roads:[{id:1,name:'Canal St',width,...(avenue?{oneway:'yes',kind:'residential',roadwayType:1,fromLevel:13,toLevel:13}:{}),points:[[0,-350],[0,350]]}],buildings:[],spawn:{x:18,z:10,angle:0},missionPoints:[]});
  const [edge,opposing]=sim._graph.edges;
  const lane=z=>sim._lanePoint(edge,(350+z)/700);
  const cars=Array.from({length:queue},(_,i)=>sim._makeCar('driver'+i,hired?'taxi':'sedan',lane(-i*8),0,edge));
  for(const c of cars)Object.assign(c,{_pace:.42,hired,rideHurry:hurry,_cruise:7.7,y:0});
  sim.cars=[...cars];
  const actor=bike?{...lane(at),edge:{lane:{}},speed:0,heading:0,y:0}:sim._makeCar('parked','sedan',lane(at),0);
  if(bike)sim.setWalkers([actor]);else sim.cars.push(actor);
  sim.fitRoads(x=>Math.abs(x)<=width/2?'road':'sidewalk',1);
  let left=0,back=0,signal=false;
  const lead=cars[0],x=lead.x;
  function step(seconds,check=()=>{},hz=30){
    for(let i=0;i<seconds*hz;i++){
      const old=cars.map(c=>[c.x,c.z,c.angle]);
      sim.step({},1/hz);
      for(const [j,c] of cars.entries()){
        const [a,b,angle]=old[j];
        assert.ok(Math.hypot(a-c.x,b-c.z)<8/hz,'no jumps');
        assert.ok(Math.abs(Math.sin(angle-c.angle))<2.5/hz,'bounded turn rate');
        assert.equal(sim._vehicleHit(c),null);
        if(bike)assert.equal(sim._nearCar(actor.x,actor.z,.45,null)?.car===c,false);
      }
      signal||=!!lead.indicator;
      left=Math.max(left,lead.x-x);
      back=Math.min(back,lead.z);
      check(lead);
    }
    return {back,left,signal};
  }
  return {sim,cars,actor,lead,edge,opposing,x,step};
}

test('a driver angled towards a parked car completes a clear sweeping turn without cutting through it',()=>{
  for(const sign of [-1,1]){
    const {lead,actor,x,step}=street({at:5.92});
    lead.x=x-.70*sign;
    lead.angle=.453*sign;
    actor.x=lead.x+3.7*sign;
    actor._kerb=true;
    step(4,car=>assert.ok(!car._bypass));
    assert.ok(lead.z>8 && Math.abs(lead.x-x)<.2);
  }
});

test('turning off Elizabeth, roll through the junction past a car at the far kerb',()=>{
  const both={oneway:'yes',kind:'residential',roadwayType:1,fromLevel:13,toLevel:13};
  const sim=new Simulation({bounds:{minX:-550,maxX:550,minZ:-550,maxZ:550},
    roads:[{...both,id:1,name:'Elizabeth',width:7.32,points:[[0,-350],[0,0]]},
      {...both,id:2,name:'Bleecker',width:9.83,points:[[0,0],[350,0]]}],
    buildings:[],spawn:{x:18,z:24,angle:0},missionPoints:[]});
  const [approach,exit]=sim._graph.edges;
  const far=sim._lanePoint(exit,0),bend=sim._lanePoint(approach,1);
  const car=sim._makeCar('turning','sedan',sim._lanePoint(approach,.94),0,approach);
  const parked=sim._makeCar('kerb','sedan',{x:bend.x+6,z:far.z+3.03},exit.angle);
  sim.cars=[car,parked];sim.fitRoads(()=>'road',1);
  Object.assign(car,{speed:3,_cruise:5,_lane:0});
  for(let i=0;i<16*30;i++){
    sim.step({},1/30);
    assert.equal(sim._vehicleHit(car),null);
  }
  assert.equal(car._edge,exit);
  assert.ok(car.x>24);
});

test('a file of ordinary drivers passes a stranded cyclist or empty car and rejoins its block',()=>{
  for(const bike of [true,false]){
    const {cars,step,x,edge}=street({queue:3,bike});
    const result=step(43);
    assert.ok(result.signal && result.left>1.8);
    for(const car of cars){
      assert.equal(car._edge,edge);
      assert.ok(car.z>25 && Math.abs(car.x-x)<.2);
    }
  }
});

test('a stopped pedestrian at the start of a merge still leaves the driver a way round',()=>{
  const {sim,step,lead,edge,actor,x}=street({width:10.97,avenue:true});
  sim.cars.splice(sim.cars.indexOf(actor),1);
  Object.assign(lead,{speed:0,_lane:1,_merge:{edge,to:1,side:1,committed:true,since:0}});
  Object.assign(sim.player,{x,z:4.9});
  step(3,c=>assert.ok(c.z<1.2 && !c._bypass));
  step(16,()=>assert.equal(sim._nearCar(x,4.9,.5),null));
  assert.ok(lead.z>28 && lead._lane===1 && Math.abs(lead.x-sim._lanePoint(edge,.5,1).x)<.15);
});

test('a cab boxed in at the nose checks behind, backs up and keeps its itinerary',()=>{
  for(const hz of [15,60]){
    const {sim,lead,edge,step,x}=street({at:4.4,hired:true});
    const route=lead._route;
    const {back,signal}=step(16,undefined,hz);
    assert.ok(back< -1.2 && back>= -4 && signal);
    assert.ok(lead.z>30 && Math.abs(lead.x-x)<.12);
    assert.equal(lead._edge,edge);
    assert.equal(lead._route,route);
    assert.equal(sim._vehicleHit(lead),null);
  }
});

test('a driver can leave a recessed parking bay without steering deeper into the kerb',()=>{
  const {sim,lead,actor,edge}=street({width:10.36,avenue:true});
  Object.assign(lead,{x:-6.05,z:0,angle:-.029});
  Object.assign(actor,{x:-5.97,z:7.59});
  sim.cars.push(sim._makeCar('rear','sedan',{x:-6,z:-10},-.003));
  sim.fitRoads(x=>x> -6.84 && x<4.5?'road':'sidewalk',2);
  for(let i=0;i<30*14;i++){
    sim.step({},1/30);
    assert.ok(lead.x>= -6.09);
    assert.equal(sim._vehicleHit(lead),null);
  }
  assert.ok(lead.z>35 && Math.abs(lead.x-sim._lanePoint(edge,.5).x)<.15);
});

test('an angled queue on Chrystie breaks a nose-to-door deadlock and files back into traffic',()=>{
  const sim=new Simulation({bounds:{minX:-550,maxX:550,minZ:-550,maxZ:550},
    roads:[{id:1,name:'Chrystie',width:20.12,kind:'residential',roadwayType:1,fromLevel:13,toLevel:13,points:[[0,-350],[0,350]]}],
    buildings:[],spawn:{x:22,z:0,angle:0},missionPoints:[]});
  const [edge]=sim._graph.edges,x=sim._lanePoint(edge,.5).x;
  const taxi=sim._makeCar('merging','taxi',{x:x-2.401,z:1.194},.771,edge);
  const next=sim._makeCar('straight','sedan',{x,z:0},0,edge);
  const parked=sim._makeCar('kerb','sedan',{x:x-3.594,z:4.88},0);
  taxi._cruise=next._cruise=7.5;
  sim.cars=[taxi,next,parked];sim.fitRoads(u=>Math.abs(u)<10?'road':'sidewalk',1);
  let reversed=false;
  for(let i=0;i<18*30;i++){
    sim.step({},1/30);
    reversed||=next.z<-.55;
    assert.equal(sim._vehicleHit(next),null);
    assert.equal(sim._vehicleHit(taxi),null);
  }
  assert.ok(reversed && taxi.z>40 && next.z>28);
});

test('the outside queue clears its rear quarter at the Canal Street bend before steering back in',()=>{
  const sim=new Simulation({bounds:{minX:-1550,maxX:550,minZ:-550,maxZ:550},
    roads:[{id:1,name:'Canal',width:12.8,kind:'residential',roadwayType:1,fromLevel:13,toLevel:13,oneway:'yes',
      points:[[-720.91,-194.89],[-784.87,-255.53],[-794.18,-256.01],[-944.18,-255.44]]}],
    buildings:[],spawn:{x:-726,z:-169,angle:0},missionPoints:[]});
  const [a,b,c]=sim._graph.edges;
  const turning=sim._makeCar('outside','sedan',{x:-785.09,z:-252.28},-2.106,a);
  const next=sim._makeCar('inside','sedan',{x:-782.56,z:-253.41},-1.725,b);
  const kerb=sim._makeCar('parked','sedan',{x:-785.5,z:-248.1},-2.33);
  turning._lane=1;
  sim.cars=[turning,next,kerb];sim.fitRoads(()=>'road',1);
  for(let i=0;i<60*12;i++){
    sim.step({},1/60);
    assert.equal(sim._vehicleHit(turning),null);
    assert.equal(sim._vehicleHit(next),null);
  }
  assert.ok(turning._edge===c && next._edge===c && next.x< -820);
});

test('no reversing into a pedestrian, and no driving through an oncoming car',()=>{
  const {sim,lead,opposing,step}=street({at:4.4,width:6.6,hired:true});
  Object.assign(sim.player,{x:lead.x,z:-3.12});
  assert.equal(step(6).back,0);
  sim.player.x=18;
  const oncoming=sim._makeCar('passing','sedan',sim._lanePoint(opposing,.435),Math.PI,opposing);
  oncoming.speed=oncoming._cruise=9;
  sim.cars.push(oncoming);
  step(3,c=>assert.ok(c.z<.5));
  step(17);
  assert.ok(lead.z>23);
});

test('only a hurried cab uses a clear verge and it yields again if the player steps into the gap',()=>{
  const {sim,lead,step,x}=street({width:4,hired:true,at:8});
  step(7);
  assert.ok(lead.z<2 && !lead._bypass);
  lead.rideHurry=true;
  let cut=false;
  step(5,c=>{
    if(!cut && c._bypass?.verge){
      cut=true;
      Object.assign(sim.player,{x:x+2.35,z:7.2});
    }
    assert.equal(sim._nearCar(sim.player.x,sim.player.z,.46,null)?.car===c,false);
  });
  assert.ok(cut && lead.z<5);
  sim.player.x=18;
  step(20);
  assert.ok(lead.z>18 && Math.abs(lead.x-x)<.2);
});
