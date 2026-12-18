import test from 'node:test';
import assert from 'node:assert/strict';
import {packActor,packCar,unpackActor,validActor,validScene} from '../dist/shared-scene.js';
import {createOnlineCity} from '../dist/online-city.js';
import {createCrowd} from '../dist/crowd.js';
import {StreetObjects} from '../dist/street-objects.js';

test('nearby players see the same seated haircut, tool targets and finished style',()=>{
  const client={x:4,y:2,z:3,sitting:true,look:{height:1.75},clip:'idle'};
  const visit={person:client,seat:{seatKind:'lounge',seatHeight:.55},item:{design:{hair:'short03'}},
    haircut:{stage:'cutting hair',task:{time:2.4},duration:6.6,headScale:1.1,crown:{x:4.03,y:3.42,z:3.11}}};
  client.visit=visit;
  const barber={x:4,y:2,z:2.33,look:{height:1.82},clip:'cutHair',serviceOwner:visit};
  const record=(person,member)=>{
    const row=packActor(person,member,member);
    assert.ok(validActor(row));return unpackActor(row);
  };
  const guest=record(client,48),worker=record(barber,7);
  assert.equal(guest.seat.seatHeight,.55);assert.equal(guest.seat.seatKind,'lounge');
  assert.equal(guest.replicaHaircut.stage,'cutting hair');assert.equal(guest.replicaHaircut.style,'short03');
  assert.equal(worker.clip,'cutHair');assert.deepEqual(worker.replicaHaircut.crown,visit.haircut.crown);
  assert.equal(worker.replicaHaircut.task.time,2.4);
  client.visit=null;client.sitting=false;client.look.haircut='short03';
  const finished=record(client,48);assert.equal(finished.look.haircut,'short03');assert.equal(finished.replicaHaircut,null);
  const row=packActor(barber,7,7);row[19][4]=0;assert.equal(validActor(row),false);
});

test('scene records preserve actor outfits, patrol identity, vehicle glazing and collision geometry',()=>{
  const police={id:'unit',type:'police',unit:'esu',color:'#223344',x:11.123,y:3,z:20,
    speed:2,angle:.6,identity:{make:'Ford',model:'F-350',year:2023},siren:true,shotGlass:2};
  const actor=packActor({look:{height:1.73,skin:123},x:9,y:3,z:20,dead:true},22057,42,true);
  const city={cars:[packCar(police)],actors:[actor],doors:[],bikes:[],air:null,equipment:[],glass:[],props:[]};
  assert.equal(validScene(city),true);assert.equal(unpackActor(actor).member,22057);
  assert.equal(unpackActor(actor).dead,true);assert.equal(unpackActor(actor).pedestrian,true);
  assert.equal(validScene({...city,extra:'invalid'}),false);
  assert.equal(validScene({...city,cars:[[...city.cars[0],null]]}),false);
  assert.equal(validScene({...city,glass:[['shop','unknown-pane']]}),false);
  const props=new StreetObjects();
  props.replace('basket',[{id:'bin',x:0,z:0,y:0,radius:.4,height:1}]);
  props.applyPose('bin',[32,0,0,0,1,0,0,0,0,0,0,1,1]);
  assert.equal(props.contact(0,0,.3,0),null);assert.equal(props.contact(32,0,.3,0).body.id,'bin');
  assert.equal(props.moving.size,0);
});


test('the final status bit is independent of injury count across redraws',()=>{
  const figure={x:11,y:0,z:4,heading:0,look:{height:1.76},clip:'idle'};
  for(const dead of [false,true])for(const wounds of [0,1,2,3]){
    const row=packActor({...figure,wounds,dead},1,42);
    assert.ok(validActor(row));
    const remote=unpackActor(row);
    assert.equal(remote.dead,dead);
    assert.equal(remote.wounds,wounds);
    assert.equal(remote.sceneId,42);
  }
});

test('online shots use the current world position and keep the same actor ID across redraws and injury',()=>{
  const sim={cars:[],player:{x:10,y:0,z:4},police:{},streetObjects:new StreetObjects()};
  const crowd=createCrowd(), owner={x:400,y:0,z:0}, look={height:1.76};
  const draw=()=>crowd.injuredFigure({contactActor:owner,member:1,x:11,y:0,z:4,heading:0,look},.05);
  const city=createOnlineCity(sim,crowd,{},()=>[draw()],()=>{},()=>({policeScene:{captureEquipment:()=>[]}}),
    (figure,ray,zone)=>crowd.hitRole(figure,ray,zone));
  try{
    const first=city.capture(), id=first.actors[0][17];
    city.contact(['shot',id,0,1,'legs'],sim.player);
    assert.equal(draw().state,'down');
    const wounded=unpackActor(city.capture().actors[0]);
    assert.equal(wounded.sceneId,id);assert.equal(wounded.wounds,1);
    city.contact(['shot',id,0,1,'torso'],sim.player);
    const frame=city.capture();
    assert.ok(validScene(frame));
    const local=draw(),remote=unpackActor(frame.actors[0]);
    assert.equal(local.state,'down');
    assert.equal(local.wounds,2);
    assert.equal(remote.wounds,local.wounds);
    assert.equal(remote.dead,local.dead);
    assert.equal(remote.sceneId,id);
  }finally{crowd.dispose();}
});

test('a peer sees the patient, carried equipment, grips and moving rear doors and resets all four on departure',()=>{
  const van={id:'med',unit:'medical',type:'sedan',color:'#eeffee',shape:'van',_crewOut:true,
    x:2,y:0,z:2,angle:.26,speed:0,rearAccess:.74,parked:true};
  const grip={side:.227,forward:.239,y:.92,engage:1};
  const worker={member:152,x:1,y:0,z:1,look:{height:1.72},clip:'walk',responseRole:'medical',task:'carry',contact:grip};
  const patient={member:31,x:1,y:1,z:2,look:{height:1.76},clip:'stretcherRest',responseRole:'patient',frameTilt:.16};
  const aid=[['med-lift','stretcher',1,.92,2,3.14,.16]];
  const env=()=>({policeScene:{captureEquipment:()=>[],captureResponse:()=>worker.task?{aid}:null}});
  const mock=()=>({cars:[],player:{x:0,y:1,z:0},police:{},streetObjects:new StreetObjects()});
  const sim=mock(),local=mock();sim.cars=[van];local.cars=[{id:'med'}];
  const host=createOnlineCity(sim,null,{},()=>worker.task?[worker,patient]:[worker],()=>{},env);
  const peer=createOnlineCity(local,null,{},()=>[],()=>{},env);
  const frame=JSON.parse(JSON.stringify(host.capture()));
  assert.equal(validScene(frame),true);
  assert.equal(validScene({...frame,aid:Array(9).fill(aid[0])}),false);
  assert.equal(validScene({...frame,aid:[['id','weird',0,1,2,3,0]]}),false);
  assert.equal(validScene({...frame,aid:[['id','pad',0,1,2,3,50]]}),false);
  const bad=JSON.parse(JSON.stringify(frame));
  bad.actors[0][19][5]=1.5;
  assert.equal(validScene(bad),false);
  peer.receive(frame);
  assert.deepEqual(peer.actors[0].contact,grip);
  assert.equal(peer.actors[1].frameTilt,.16);
  assert.deepEqual(peer.replica.aid,aid);
  assert.equal(local.cars[0]._crewOut,true);
  assert.ok(Math.abs(local.cars[0].rearAccess-.74)<.02);
  van.rearAccess=0;van._crewOut=false;worker.task=worker.contact=null;
  peer.receive(host.capture());
  assert.equal(local.cars[0]._crewOut,false);
  assert.equal(local.cars[0].rearAccess,0);
  assert.equal(peer.replica.aid,undefined);
  assert.equal(peer.actors[0].task,null);
  assert.equal(peer.actors.length,1);
});

test('a witness call shares the visible gesture and relinquishes the pose as soon as the call ends',()=>{
  const caller={x:7,y:2,z:11,look:{height:1.68,haircut:'short03'},calling:{active:true,spoken:2.5,talk:5.25}};
  const row=packActor(caller,1,4,true);
  assert.ok(validActor(row));
  const peer=unpackActor(row);
  assert.deepEqual(peer.replicaCall,{active:true,shop:true,spoken:2.5,talk:5.25});
  assert.equal(peer.look.haircut,'short03');
  row[19][2]=-1;
  assert.equal(validActor(row),false);
  caller.calling.active=false;
  Object.assign(peer,unpackActor(packActor(caller,1,4,true)));
  assert.equal(peer.replicaCall,null);
});
