import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {streetTraces,TRACE_LIMIT} from '../dist/street-traces.js';
import {addMark,MARK_SCALE,markCode} from '../dist/wound-mark.js';
import {partOf,TRAUMA} from '../dist/street-wounds.js';

test('two wound locations round trip in the animation row without changing the seat or room',()=>{
  const seen=new Set();
  for(const region of Object.keys(TRAUMA))for(const side of ['l','r']){
    const wound=partOf(region+'_'+side),old=partOf('shin_l');
    const key=markCode(wound),marks=addMark(wound,old);
    assert.ok(key && !seen.has(key));seen.add(key);
    assert.equal(marks&31,key);
    if(key!==markCode(old))assert.equal(marks>>5,markCode(old));
    assert.equal(addMark(wound,{marks}),marks);
    for(const room of [-1,0,31,1024])for(const raised of [false,true]){
      const w=Math.fround(room+(raised ? .5:0)+marks/MARK_SCALE),fraction=w-Math.floor(w);
      assert.equal(Math.floor(w),room);
      assert.equal(fraction>.25,raised);
      assert.equal(Math.round(fraction%.5*MARK_SCALE),marks);
    }
  }
});

test('a wound darkens the floor only after ground contact, stays put, then clears',()=>{
  const scene=new Group();
  const sim={elapsed:22,player:{x:0,z:0},_sampleSurface:(x,z)=>({elevation:.1*x})};
  const traces=streetTraces(scene,3,(a,name,out)=>{
    assert.equal(name,'calf_r');
    return out.set(a.x+.23,.11,a.z-.13);
  });
  const actor={x:0,y:0,z:1,wound:partOf('knee_r'),reaction:{fall:true,grounded:false,angle:1.55}};
  traces.update(sim,true,[actor]);
  assert.equal(scene.children.length,0);
  actor.reaction.grounded=true;sim.elapsed+=.25;
  traces.update(sim,true,[actor],[actor]);
  const mesh=scene.children[0];
  assert.equal(mesh.count,1);
  const at=()=>{const m=new Matrix4();mesh.getMatrixAt(0,m);return new Vector3().setFromMatrixPosition(m)};
  const initial=at();
  assert.ok(initial.distanceTo(new Vector3(.23,.035,.87))<.001);
  actor.x+=1;sim.elapsed+=.7;
  traces.update(sim,true,[actor]);
  assert.deepEqual(at(),initial);
  sim.elapsed+=55;traces.update(sim,true,[]);
  assert.ok(!mesh.visible);
});

test('even a crowded street uses one bounded mesh and travel clears the collection',()=>{
  const scene=new Group();
  const sim={elapsed:50,player:{x:0,z:0}};
  const traces=streetTraces(scene,2,()=>false);
  const people=Array.from({length:100},(_,i)=>({x:i%10,z:i/10,y:0,wounds:1,dead:true}));
  traces.update(sim,true,people);
  assert.equal(scene.children.length,1);
  const mesh=scene.children[0];
  assert.equal(mesh.count,TRACE_LIMIT);
  traces.update(sim,false,people);
  assert.ok(!mesh.visible);
  sim.player.x=1200;sim.elapsed+=1;
  traces.update(sim,true,[]);
  assert.equal(mesh.count,0);
});

test('a fresh injury leaves occasional drops on this floor only while moving, then a separate contact mark',()=>{
  const scene=new Group(),sim={elapsed:17,player:{x:0,z:0},_sampleSurface:()=>({elevation:-3})};
  const actor={x:0,y:8,z:2,wound:{...partOf('arm_l'),age:0},wounds:1,room:{floor:8}};
  const traces=streetTraces(scene,2,(a,name,out)=>{
    assert.equal(name,'lowerarm_l');
    return out.set(a.x+.28,a.reaction?8.15:9.1,a.z);
  });
  const step=(dx=0)=>{
    actor.x+=dx;sim.elapsed+=.25;actor.wound.age+=.25;
    traces.update(sim,true,[actor],[{...actor,contactActor:actor}]);
  };
  for(let i=0;i<5;i++)step();
  assert.equal(scene.children.length,0);
  step(1);
  const mesh=scene.children[0],m=new Matrix4(),at=()=>{mesh.getMatrixAt(0,m);return new Vector3().setFromMatrixPosition(m)};
  assert.equal(mesh.count,1);
  assert.ok(at().distanceTo(new Vector3(1.28,8.012,2))<.001);
  for(let i=0;i<42;i++)step(.28);
  assert.equal(mesh.count,6);
  const last=at();
  actor.reaction={fall:true,grounded:false,angle:1.56};
  step(1.2);assert.deepEqual(at(),last);
  actor.reaction.grounded=true;
  step();
  assert.equal(mesh.count,7);
  assert.ok(at().distanceTo(new Vector3(actor.x+.28,8.012,2))<.001);
});

test('no moving trails under passengers, seated or airborne people, old injuries or teleports',()=>{
  for(const extra of [{onTransport:true},{vehicleSeat:{}},{sitting:true},{airborne:true},
    {reaction:{fall:true,grounded:false}},{driverCar:{}},{wound:{at:2,part:'hand_l'}},{}]){
    const scene=new Group(),sim={elapsed:50,player:{x:0,z:0}};
    const actor={x:0,y:0,z:2,wound:{at:50,part:'arm_l'},wounds:1,...extra};
    const traces=streetTraces(scene,2,()=>false);
    traces.update(sim,true,[actor]);
    actor.x=Object.keys(extra).length?2:27;sim.elapsed++;
    traces.update(sim,true,[actor]);
    assert.equal(scene.children.length,0);
  }
});

test('moving trails share one bounded draw and leave room for settled contacts',()=>{
  const scene=new Group(),sim={elapsed:0,player:{x:0,z:0}};
  const traces=streetTraces(scene,2,()=>false);
  const people=Array.from({length:45},(_,i)=>({x:i%10,z:i/10,y:0,wound:{at:0,part:'hand_l'},wounds:1}));
  traces.update(sim,true,people);
  for(const a of people)a.z+=1;
  sim.elapsed=1;traces.update(sim,true,people);
  const mesh=scene.children[0];
  assert.equal(mesh.count,TRACE_LIMIT/2);
  for(const a of people.slice(0,27))a.dead=true;
  sim.elapsed++;traces.update(sim,true,people);
  sim.elapsed+=3;traces.update(sim,true,people);
  const m=new Matrix4();
  let settled=0;
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);
    if(new Vector3().setFromMatrixScale(m).x>.15)settled++;
  }
  assert.equal(mesh.count,TRACE_LIMIT);
  assert.equal(settled,27);
  assert.equal(scene.children.length,1);
});

test('a prepared trace remains invisible and reuses its geometry at the first contact',()=>{
  const scene=new Group(),sim={elapsed:5,player:{x:0,z:0}};
  const traces=streetTraces(scene,2,()=>false);
  const mesh=traces.prepare();
  assert.equal(traces.prepare(),mesh);
  assert.equal(mesh.count,0);assert.equal(mesh.visible,false);
  traces.update(sim,true,[{x:1,y:0,z:1,dead:true,wounds:1}]);
  assert.equal(scene.children.length,1);
  assert.equal(mesh.count,1);assert.equal(mesh.visible,true);
});
