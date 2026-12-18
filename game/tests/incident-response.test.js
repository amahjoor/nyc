import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchCost,dispatchSpace} from '../dist/dispatch-lanes.js';
import {Simulation} from '../dist/simulation.js';
import {sendResponseCar,atResponseStop,parkResponseCar,leaveResponseStop} from '../dist/incident-vehicles.js';
import {workPosition,reachPosition} from '../dist/incident-walk.js';
import {carryAisle,carryStreet,handles,stepLitter,HALF} from '../dist/stretcher.js';
import {ShopDoor,crossesFixture,roomPoint,roomLocal,DOOR} from '../dist/room.js';
import {hasDriver} from '../dist/vehicle-damage.js';
import {needsTransport} from '../dist/incident-reports.js';

const city=()=>({bounds:{minX:-600,maxX:600,minZ:-600,maxZ:600},roads:[],buildings:[],spawn:{x:5,z:5}});
const patient=(x=2,z=3)=>({x,z,y:0,reaction:{fall:true,rest:Infinity},state:'down'});
const shop=(id,x=1,y=0)=>({plan:{place:{id},x,z:5},floor:y,actors:[]});

test('a received report keeps the actual person and shop while a pursuit moves away',()=>{
  const s=new Simulation(city()), v=shop('bakery'), p=patient();
  s.offence('assault',{x:p.x,z:p.z,weapon:true,witnessReport:true,impactTarget:p,roomView:v});
  assert.equal(s.police.cases.length,0);
  s.elapsed=10;s.police.update(.01);
  const file=s.police.cases[0];
  assert.deepEqual(file.units,[]);
  assert.equal(file.patients[0],p);
  assert.equal(file.view,v);
  assert.equal(s.police.searchRoom,null,'the suspect is still outside');
  assert.equal(file.x,v.plan.x);
  assert.equal(file.point.x,p.x);
  s.police.clear();
  const next=s.doorway=shop('bakery');s.room={place:next.plan.place};s.police.roomEntered();
  assert.equal(file.view,next);
  p.x=6;
  assert.equal(file.patients[0].x,6);
});

test('duplicate calls, a later fatality, two doors and another floor resolve independently',()=>{
  const s=new Simulation(city()), a=shop('a'), b=shop('b',6), upstairs=shop('a',1,4);
  const call=(kind,person,roomView)=>s.offence(kind,{x:person.x,z:person.z,impactTarget:person,roomView,seen:true});
  const p=patient();call('assault',p,a);call('assault',p,a);
  const list=s.police.cases;
  assert.equal(list[0].patients.length,1);
  p.dead=true;call('killing',p,a);
  assert.equal(list[0].patients.length,0);
  call('killing',p,a);
  assert.equal(list[1].patients.length,1);
  call('killing',{...patient(),dead:true},a);
  assert.equal(list[1].patients.length,2);
  call('killing',{...patient(),dead:true},b);
  call('killing',{...patient(),dead:true},upstairs);
  assert.deepEqual(list.map(c=>c.view),[a,a,b,upstairs]);
});

test('a temporary stumble or recovering patient, a remote player and a seated driver are left alone',()=>{
  const p=patient();
  for(const change of [{reaction:null},{reaction:{fall:true,rest:2}},{transported:true},{gone:true},{onlinePeer:'peer'},{driverCar:{}}]){
    assert.equal(needsTransport({...p,...change}),false);
  }
  const s=new Simulation(city());
  s.offence('assault',{seen:true,impactTarget:{...p,reaction:{fall:true,rest:1}}});
  assert.equal(s.police.cases.length,0);
});

const street=(id,points,oneway=false)=>({id,name:id,points,width:10,oneway,kind:'residential',roadwayType:1,fromLevel:13,toLevel:13});
function longBlock(){
  const road=street('through',Array.from({length:21},(_,i)=>[0,500-i*50]),true);
  const ramps=[150,200,250,300,350].map(z=>street('island'+z,[[8,z+30],[8,z]],true));
  const sim=new Simulation({...city(),roads:[road,...ramps]});
  sim.cars=[];sim.setLookout(0,-1);
  return sim;
}
test('a new unit starts on a connected upstream lane out of view, never on the disconnected ramps',()=>{
  const s=longBlock();
  for(let i=0;i<5;i++){
    const car=s.police._addPatrol(false,true,s.player);
    assert.ok(car);
    assert.equal(car._edge.road.id,'through');
    assert.ok(car.z-s.player.z>220);
    assert.ok(s._patrolRoutes(s.player).plan(car,720));
    s.cars.pop();
  }
  s.setLookout(0,1);
  const car=s.police._addPatrol(false,true,s.player);
  assert.ok(car.z-s.player.z>330);
});

test('traffic moves and brakes response cars and vans on the correct block, then releases them to traffic',()=>{
  for(const unit of ['medical','recovery','investigation']){
    const s=longBlock();
    const car=sendResponseCar(s,s.player,unit);
    assert.ok(hasDriver(car));assert.equal(car.unit,unit);
    assert.equal(car.shape,unit==='investigation'?'suv':'van');
    assert.equal(s._recycleTraffic(car),false);
    const original=car.z;
    let d=0,braked=false;
    while(d<45 && !atResponseStop(car,.05)){
      const z=car.z;
      s.step({},.05);
      assert.ok(Math.abs(car.z-z)<.92,'never jumps forward');
      if(car.braking)braked=true;
      d+=.05;
    }
    assert.ok(d<45 && d>8 && car.z<original-130 && car.z>s.player.z && car.z<s.player.z+16);
    assert.ok(braked);
    parkResponseCar(car);
    const z=car.z;
    assert.equal(hasDriver(car),false);
    for(let i=0;i<80;i++)s.step({},.05);
    assert.equal(car.z,z);assert.equal(car.speed,0);
    leaveResponseStop(car);
    assert.ok(hasDriver(car));
    for(let i=0;i<80;i++)s.step({},.05);
    assert.ok(car.z<z-2);
  }
});

test('a blocked crew walks the last part but a bridge above the stop does not trigger arrival',()=>{
  const s=longBlock(), car=sendResponseCar(s,s.player,'medical');
  Object.assign(car,{...car._response.stop,y:car._response.curbY+8,speed:0});
  assert.equal(atResponseStop(car,5),false);
  car.y-=8;car.z+=34;
  assert.equal(atResponseStop(car,1),false);
  assert.equal(atResponseStop(car,2),true);
});

function shopOnBlock(s){
  const view=shop('diner',9);
  Object.assign(view.plan,{nx:-1,nz:0,tx:0,tz:1,width:9,depth:9,
    things:[{a:0,b:3,w:5,d:1,y:0,h:2.1,solid:true}]});
  view.door=new ShopDoor();
  s.doorway=view;
  return view;
}

test('working positions reach opposite sides of a patient behind a long counter and lead back to the street',()=>{
  const sim=longBlock(),v=shopOnBlock(sim),at=patient(15,5);
  const lead={x:5,z:12,y:0,heading:0,angle:0,phase:0,speed:0};
  const one=workPosition(sim.police,lead,at,v);
  const two=workPosition(sim.police,lead,at,v,one);
  assert.ok(Math.hypot(one.x-two.x,one.z-two.z)>1.6);
  for(const [dest,room] of [[one,v],[{x:6,z:12},null]]){
    let detour=false;
    for(let t=0;t<1000;t++){
      sim.elapsed+=1/45;
      if(reachPosition(sim.police,lead,dest,room,1.6,1/45))break;
      if(Math.abs(lead.x-12)<.4){
        assert.ok(Math.abs(lead.z-5)>2.6);detour=true;
      }
    }
    assert.ok(detour);
    assert.ok(Math.hypot(lead.x-dest.x,lead.z-dest.z)<.21);
    assert.equal(lead.room,room);
  }
});

test('the entire stretcher clears a tight turn, the counter and the jamb in both straight and skewed rooms',()=>{
  const v=shopOnBlock(longBlock());
  for(const skew of [0,-.19,.35]){
    v.plan.skew=skew;
    const target={x:15,z:5};
    const path=carryAisle(v,target);
    assert.ok(path?.length);
    const frame=path.shift();
    assert.ok(Math.hypot(frame.x-target.x,frame.z-target.z)<.3);
    let pivot=false;
    for(let i=0;i<900 && path.length;i++){
      stepLitter(frame,path,1/50);
      const [p,q]=handles(frame,v);
      assert.ok(Math.abs(Math.hypot(p.x-q.x,p.z-q.z)-2*HALF)<.001);
      assert.ok(!crossesFixture(p,q,v.plan.things[0],.27),'clear of the counter throughout the pivot');
      if(Math.abs(p.a-q.a)>.8)pivot=true;
      for(let j=0;j<=24;j++){
        const b=p.b+(q.b-p.b)*j/24,u=p.a+(q.a-p.a)*j/24+skew*b;
        if(Math.abs(b)<.29)assert.ok(Math.abs(u)<DOOR/2-Math.sqrt(.29**2-b*b),'both ends and middle clear the door jamb');
      }
    }
    assert.ok(pivot && handles(frame,v).every(p=>p.b<0));
  }
  v.plan.things[0].w=16;
  assert.equal(carryAisle(v,{x:15,z:5}),null,'no teleport through a sealed wall');
});

function planStreet(...args){
  const planner=carryStreet(...args);
  for(let i=0;i<170;i++){
    const step=planner.next();
    if(step.done)return step.value;
  }
  assert.fail('street search must be bounded');
}

test('the van receives both a street pickup and a carry around a stationary car from the entrance',()=>{
  const s=longBlock(),van=sendResponseCar(s,s.player,'recovery');
  Object.assign(van,{x:1,z:18,speed:0,angle:Math.PI});
  const obstacle=s._makeCar('parked','sedan',{x:5,z:16},Math.PI);
  s.cars.push(obstacle);
  for(const fromDoor of [false,true]){
    const path=planStreet(s,van,{x:10,z:11,angle:-Math.PI/2},fromDoor);
    assert.ok(path.length);
    assert.ok(Math.hypot(path[0].x-10,path[0].z-11)<.5);
    assert.ok(Math.hypot(path.at(-1).x-1,path.at(-1).z-22.3)<.5);
    const frame=path.shift();
    while(path.length){
      stepLitter(frame,path,1/30);
      for(const p of handles(frame))assert.equal(s._nearCar(p.x,p.z,.26),null);
    }
  }
});

function watchCall(kind,{inside=true,dt=.05}={}){
  const s=longBlock(), police=s.police, v=inside?shopOnBlock(s):null;
  const p=patient(inside?15:5,inside?5:2);
  if(kind==='killing')p.dead=true;
  s.player.x=8;s.player.z=-5;
  s.offence(kind,{x:p.x,y:0,z:p.z,impactTarget:kind==='carjack'?null:p,roomView:v,seen:true});
  s.heat=0;police.clear();
  const r=police.responders,file=police.cases[0],actions=[],tasks=new Set(),cars=new Set();
  let last,walkedIn=false,crossed=false;
  for(let i=0;i<200/dt;i++){
    s.step({},dt);
    const crew=r.teams[0];
    if(!crew){
      assert.equal(r.people.length,0);
      if(p.transported || (kind==='carjack' && file.surveyed))break;
      continue;
    }
    const {unit,phase,car,people,frame}=crew;
    if(last!==unit+'/'+phase){
      actions.push(unit+'/'+phase);last=actions.at(-1);
      if(phase==='driving'){
        assert.ok(!people.length && Math.hypot(car.x-s.player.x,car.z-s.player.z)>155);
        cars.add(car);
      }
      if(phase==='exiting'){
        assert.ok(car.parked && !car.speed && !hasDriver(car));
        assert.equal(people[0].look,car.driverAppearance);
        if(people[1])assert.equal(people[1].look,car.partner);
      }
      if(phase==='examining'){
        assert.ok(people.every(a=>Math.hypot(a.x-p.x,a.z-p.z)<1.6));
        if(inside)assert.ok(people.every(a=>a.room===v));
        assert.ok(!p.gone,'the workers see the original person');
      }
    }
    if(people.some(a=>a.room===v && a.x>12))walkedIn=true;
    for(const a of people)if(a.task)tasks.add(a.task);
    if(frame?.loaded){
      assert.ok(p.gone && frame.patient===p);
      if(frame.x<8 && people.every(a=>!a.room))crossed=true;
    }
  }
  assert.equal(r.teams.length,0,actions.join(' '));
  if(inside)assert.ok(walkedIn);
  assert.ok([...cars].every(c=>!c._crewOut && !c.crewDoors && !c.parked && !c._response));
  if(kind!=='carjack')assert.ok(crossed && p.transported);
  return {actions,tasks};
}
test('investigators photograph a reported death, then the examiner and transport crew come by van',()=>{
  const {actions,tasks}=watchCall('killing');
  assert.deepEqual(actions,['investigation/driving','investigation/exiting','investigation/approaching',
    'investigation/examining','investigation/returning','recovery/driving','recovery/exiting',
    'recovery/approaching','recovery/examining','recovery/lifting','recovery/carrying','recovery/loading','recovery/returning']);
  for(const task of ['photograph','evidence','notes','check','carry'])assert.ok(tasks.has(task));
});
test('both medics enter the shop, reach a patient around the shelf and take them out together',()=>{
  for(const options of [{inside:false},{dt:1/60}]){
    const {actions,tasks}=watchCall('assault',options);
    assert.ok(tasks.has('treat') && actions.includes('medical/loading'));
    assert.ok(actions.every(a=>a.startsWith('medical/')));
  }
});
test('a solo investigator enters a tight store, takes notes and leaves without a fictitious casualty',()=>{
  const {actions,tasks}=watchCall('carjack');
  assert.ok(tasks.has('notes'));
  assert.equal(actions.length,5);
  assert.ok(actions.every(a=>a.startsWith('investigation/')));
});

// Counter and display dimensions measured in the Spring Street bakery.
function atBakery(aisle=2.07){
 const s=longBlock();
 const v=shop('cupcakes',9);
 Object.assign(v.plan,{nx:-1,nz:0,tx:0,tz:1,width:7,depth:3.6,skew:-.19665162,
   things:[[.395,2.047,4.65,.817],...[-2.7131,-1.3553,.0025,1.3603,2.7181].map(a=>[a,3.382,1.3438,.389])].map(([a,b,w,d])=>({a,b,w,d,solid:true}))});
 v.door=new ShopDoor();s.doorway=v;
 const p=patient(9+2.72,5+aisle+v.plan.skew*2.72);
 p.dead=true;p.reaction.angle=Math.PI/2;p.reaction.grounded=true;v.actors=[p];
 s.player.x=8;s.player.z=-5;
 s.offence('killing',{x:p.x,y:0,z:p.z,impactTarget:p,roomView:v,seen:true});
 s.heat=0;s.police.clear();
 return {s,v,p}
};

test('a folded sling can get behind the Spring Street bakery counter in single file',()=>{
  const {s,v,p}=atBakery();
  const path=carryAisle(v,p);
  assert.ok(path[0].half<HALF);
  const frame=path.shift();
  while(path.length){
    stepLitter(frame,path,.025);
    const [a,b]=handles(frame,v);
    for(const t of v.plan.things)assert.ok(!crossesFixture(a,b,t,.245));
  }
  const phases=new Set();
  for(let i=0;i<3600;i++){
    s.step({},.05);
    const team=s.police.responders.teams[0];
    if(team)phases.add(team.unit+'-'+team.phase);
    else if(p.transported)break;
  }
  assert.ok(phases.has('investigation-examining') && phases.has('recovery-loading'));
  assert.ok(p.transported);
  assert.equal(s.police.responders.teams.length,0);
});


test('investigators take the long exit when a witness is already waiting or moves into a narrow aisle',()=>{
  for(const dt of [.05,.045,1/30,1/60,.01])for(const arrives of [0,1.1]){
    const {s,v}=atBakery(-1.5);
    const place=(a,b)=>{const [x,z]=roomPoint(v.plan,a,b);return {x,y:0,z};};
    const actor={...place(-.21,2.74),room:v,angle:0,heading:0,phase:0,clip:'idle',time:0};
    s.police.responders.people=[actor];
    Object.assign(s.player,place(-1,.48));
    const dest=place(0,-3);
    let around=false;
    while(s.elapsed<11 && actor.room){
      s.elapsed+=dt;
      if(s.elapsed>=arrives)Object.assign(s.player,place(-2.68,1.13));
      reachPosition(s.police,actor,dest,null,1.78,dt,.25);
      const {a}=roomLocal(v.plan,actor.x,actor.z);
      if(a>2.8)around=true;
      assert.ok(Math.hypot(actor.x-s.player.x,actor.z-s.player.z)>.62);
    }
    assert.ok(around && !actor.room,`exit at dt ${dt}, arrival ${arrives}`);
  }
});

test('a witness in the shorter aisle can stay put through interviews and a carry through the other opening',()=>{
  const {s,v,p}=atBakery(.26);
  Object.assign(s.player,{x:10.13,z:5-2.68+v.plan.skew*1.13});
  let interviewed=false,carried=false;
  for(let i=0;i<3600;i++){
    s.step({},.05);
    const team=s.police.responders.teams[0];
    if(!team){if(p.transported)break;continue;}
    if(team.people[1]?.task==='interview'){
      const actor=team.people[1];
      assert.equal(actor.witness,s.player);assert.ok(Math.hypot(actor.x-s.player.x,actor.z-s.player.z)<1.64);
      interviewed=true;
    }
    if(team.frame?.loaded){
      for(const actor of team.people){
        assert.ok(Math.hypot(actor.x-s.player.x,actor.z-s.player.z)>.61);
        if(actor.x>10.5 && actor.z>7.2)carried=true;
      }
    }
  }
  assert.ok(interviewed && carried && p.transported);
  assert.equal(s.police.responders.teams.length,0);
});

test('a clear inbound lane alongside a row of parked cars still admits a real van',()=>{
  const s=longBlock(),e=s._graph.edges.find(e=>e.road.id==='through');
  const {x}=s._lanePoint(e,.5);
  for(let z=110;z<410;z+=5.6)s.cars.push({x:x+3.44,z,angle:e.angle,parked:true});
  const van=sendResponseCar(s,s.player,'recovery');
  assert.ok(van && van.z>165 && van.z<401);
  assert.ok(dispatchSpace(s,van,van,van.angle));
  s.cars.push({x:van.x,z:van.z+5,angle:van.angle,parked:false,speed:11});
  assert.equal(dispatchSpace(s,van,van,van.angle),false);
});
test('dispatch prices a queue several turns ahead without modifying the shared routing tree',()=>{
  const sim=longBlock(),van=sendResponseCar(sim,sim.player,'medical');
  const tree=sim._patrolRoutes(sim.player),route=tree.plan(van);
  assert.ok(route.first.next);
  const meters=route.meters;
  const cost=()=>dispatchCost(sim,van)(van._edge,route);
  const light=cost(),busy=route.first.next.edge;
  for(let i=0;i<4;i++)sim.cars.push({_edge:busy,speed:0,_jam:9});
  assert.ok(cost()>light+100);
  assert.equal(tree.plan(van).meters,meters);
  sim.cars=[van];
  assert.equal(cost(),light);
});
test('steady progress through successive lights keeps the same car assigned past two minutes',()=>{
  const s=longBlock(),p=patient(2,0);
  s.offence('assault',{x:p.x,z:p.z,seen:true,impactTarget:p});
  s.heat=0;s.police.clear();
  const r=s.police.responders;
  s.elapsed=20;r.step(.1);
  const team=r.teams[0];
  assert.ok(team);
  const start=team.car.z;
  for(let i=1;i<=13;i++){
    team.car.z=start-i*5;
    s.elapsed+=11;
    r.step(11);
  }
  assert.equal(r.teams[0],team);
  assert.ok(team.time>130);
  for(let i=0;i<10;i++){s.elapsed+=11;r.step(11);}
  assert.ok(!r.teams.includes(team));
  assert.equal(needsTransport(p),true);
});

test('a pair that turns down a side street follows the pavement after leaving the shop footprint',()=>{
  const v=shopOnBlock(longBlock());
  v.floor=11.8;
  const downhill=(x,z)=>11.8-(z-5)*.04;
  const frame={x:11,z:5,half:.42,angle:0};
  assert.ok(handles(frame,v,downhill).every(p=>p.y===11.8));
  frame.z+=5;
  for(const p of handles(frame,v,downhill))assert.equal(p.y,downhill(p.x,p.z));
  frame.x+=38;frame.z+=7;
  for(const p of handles(frame,v,downhill)){
    assert.ok(p.b>v.plan.depth && p.y<v.floor);
    assert.equal(p.y,downhill(p.x,p.z));
  }
});

test('losing a van during a transfer leaves one patient and a new pickup at the actual position',()=>{
  for(const indoors of [false,true]){
    const {s,p,v}=atBakery(.29);
    p.look={height:1.74,member:5};
    let hold,firstVan,handedOff=false,cleared=false;
    const r=s.police.responders;
    for(let i=0;i<6100;i++){
      s.step({},.05);
      const team=r.teams[0];
      if(!team)continue;
      if(!hold && team.frame?.loaded && !!team.people[0].room===indoors && !!team.people[1].room===indoors){
        firstVan=team.car;
        const {x,z}=team.frame;
        firstVan.controlled=true;
        r.step(.05);
        assert.equal(team.phase,'withdraw');
        const replacement=s.police.cases.find(c=>c.handoff);
        hold=replacement.handoff;
        assert.equal(replacement.view,indoors?v:null);
        assert.deepEqual([hold.frame.x,hold.frame.z],[x,z]);
        assert.equal(hold.frame.lift,0);
        assert.equal(hold.patient.look,p.look);
        assert.equal(hold.patient.dead,true);
        assert.equal(replacement.patients[0],hold.patient);
        assert.equal(s.police.cases.flatMap(c=>c.patients.filter(needsTransport)).length,1);
        assert.ok(!team.frame && !firstVan._response);
        s.cars=s.cars.filter(c=>c!==firstVan);
      }
      if(hold && team.car!==firstVan){
        assert.equal(team.unit,'recovery');
        assert.equal(team.patient,hold.patient);
        assert.notEqual(team.car.id,firstVan.id);
        if(team.frame?.loaded)handedOff=true;
        if(team.phase==='loading'){cleared=true;break;}
      }
    }
    assert.ok(hold && handedOff && cleared);
    assert.equal(needsTransport(hold.patient),false);
    assert.equal(s.moveEvents.filter(e=>e.kind==='responseExit').length,2);
    assert.equal(s.police.cases.some(c=>c.handoff),false);
  }
});

test('a responding pair checks for traffic before walking into a lane and looks past an overhead vehicle',()=>{
  for(const dt of [1/10,1/30,1/60])for(const bus of [true,false]){
    const s=longBlock();
    const a={x:-2.12,y:0,z:3,angle:Math.PI/2,heading:Math.PI/2,time:0,phase:0};
    const goal={x:4,z:3};
    const vehicle={x:0,z:-4,angle:0,speed:9,y:0};
    if(bus)s._roadBuses=[vehicle];else s.cars.push(vehicle);
    for(let i=0;i<.64/dt;i++){
      reachPosition(s.police,a,goal,null,1.72,dt);
      vehicle.z+=vehicle.speed*dt;
      assert.equal(a.x,-2.12);
    }
    for(let i=0;i<7/dt && a.x<3.8;i++){
      vehicle.z+=vehicle.speed*dt;
      reachPosition(s.police,a,goal,null,1.72,dt);
      if(a.x>-1.5)assert.ok(vehicle.z>3+(bus?6:2.3));
    }
    assert.ok(a.x>3.78);
    a.x=-2.12;vehicle.z=-4;vehicle.y=6;
    reachPosition(s.police,a,goal,null,1.72,dt);
    assert.ok(a.x>-2.12 && a.gaitX>0);
  }
});
