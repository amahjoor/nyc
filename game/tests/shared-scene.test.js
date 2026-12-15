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
