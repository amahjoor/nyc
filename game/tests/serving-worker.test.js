import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from '../dist/vendor/three.module.min.js';
import { carriedItems } from '../dist/carried-items.js';
import { prepareBite, prepareRemainder, makeServing, servingGeometry, servingLine, dishRadius } from '../dist/serving-models.js';

test('held props upload just the active prefix as people arrive and leave',t=>{
  const props=carriedItems(400);
  t.after(()=>props.dispose());
  for(const count of [3,1,2,0]){
    props.begin();
    for(let i=0;i<count;i++)props.add('cup',new Vector3(i,0,0),0,null,0xaaaaaa);
    const cup=props.group.getObjectByName('cup');
    assert.equal(cup.visible,count>0);
    assert.equal(cup.count,count);
    if(!count)continue;
    assert.deepEqual(cup.instanceMatrix.updateRanges,[{start:0,count:16*count}]);
    assert.deepEqual(cup.instanceColor.updateRanges,[{start:0,count:3*count}]);
  }
});

test('only visible orders cook and the crowd keeps its grip through the serving swap',async t=>{
  const old=globalThis.self,waiting=[];
  let reply;
  const kitchen=globalThis.self={
    postMessage(data,transfer){
      reply=structuredClone(data,{transfer});
      assert.ok(transfer.every(buffer=>!buffer.byteLength));
    }
  };
  t.after(()=>{if(old===undefined)delete globalThis.self;else globalThis.self=old;});
  await import('../dist/serving-worker.js');
  const worker={postMessage:key=>waiting.push(key)};
  const ready=servingLine(()=>worker);
  const dishes=carriedItems(4,false,true,ready);
  t.after(()=>dishes.dispose());
  const pos=new Vector3(4,1.12,-9.4);
  const plate='plate-banana-split@1.42';
  const add=key=>dishes.add(key,pos,.73);
  dishes.begin();
  add(plate);add(plate);add('plate-sundae@1.36');
  assert.deepEqual(waiting,[plate]);
  const tray=dishes.group.getObjectByName('tray');
  assert.equal(tray.count,3);
  const first=new Matrix4();tray.getMatrixAt(0,first);
  kitchen.onmessage({data:waiting.shift()});
  worker.onmessage({data:reply});
  assert.equal(tray.visible,true);
  dishes.begin();add(plate);
  const mesh=dishes.group.getObjectByName(plate);
  assert.equal(tray.visible,false);
  assert.equal(mesh.count,1);
  const next=new Matrix4();mesh.getMatrixAt(0,next);
  assert.deepEqual(next,first);
  assert.equal(mesh.geometry,servingGeometry(plate));
  const full=makeServing(plate);
  for(const [name,attr] of Object.entries(full.attributes)){
    assert.equal(mesh.geometry.attributes[name].itemSize,attr.itemSize);
    assert.deepEqual(mesh.geometry.attributes[name].array,attr.array,name);
  }
  assert.deepEqual(mesh.geometry.boundingBox,full.boundingBox);
  assert.deepEqual(mesh.geometry.boundingSphere,full.boundingSphere);
  assert.deepEqual(waiting,[],'the second person left before the first order was ready');
  add('drink-espresso@1.45');
  assert.deepEqual(waiting,['drink-hand-espresso@1.45']);
  assert.equal(dishes.group.getObjectByName('palmCup').count,1);
  // A shop can need the result immediately. A late reply must keep the
  // original on-screen model alive and shared with the crowd.
  const original=servingGeometry(waiting[0]);
  kitchen.onmessage({data:waiting.shift()});
  worker.onmessage({data:reply});
  assert.equal(servingGeometry(reply.key),original);
  dishes.begin();add('drink-espresso@1.45');
  assert.equal(dishes.group.getObjectByName('palmCup').visible,false);
  assert.equal(dishes.group.getObjectByName('drink-espresso@1.45').count,1);
  const noodles='plate-lo-mein@1.21';
  assert.equal(ready(noodles),false);
  kitchen.onmessage({data:waiting.shift()});
  worker.onmessage({data:reply});
  const baked=servingGeometry(noodles);
  assert.ok(Math.abs(dishRadius(noodles)-.0487)<.001);
  assert.ok(baked.userData.sticks.count>0);
  assert.ok(baked.userData.foodHeight>.043);
  assert.deepEqual(baked.userData,makeServing(noodles).userData);
});

test('the same lower edge supports a full dish and its empty return trip',()=>{
  const reach=key=>{
    const full=servingGeometry(key),empty=servingGeometry(key+'@0');
    assert.ok(Math.abs(full.userData.dishRadius-empty.userData.dishRadius)<.0001);
    return dishRadius(key);
  };
  assert.ok(Math.abs(reach('plate-kimbap')-.115)<.001);
  assert.ok(reach('plate-wonton-soup')<reach('plate-pasta'));
});

test('a missing worker falls back to the synchronous kitchen without retrying every frame',()=>{
  let attempts=0;
  const denied=servingLine(()=>{attempts++;throw Error('not supported');});
  assert.ok(denied('plate-bibimbap@1.253'));
  assert.ok(denied('plate-bibimbap@1.253'));
  assert.equal(attempts,1);
  const worker={postMessage(){},terminate(){this.done=true;}};
  const failed=servingLine(()=>worker);
  assert.equal(failed('plate-sundae@1.52'),false);
  worker.onerror();
  assert.equal(worker.done,true);
  assert.equal(failed('plate-sundae@1.52'),true);
});

test('a full setting travels with the server while only the cup leaves a seated guest’s saucer',t=>{
  const requested=[],items=carriedItems(4,false,true,key=>{requested.push(key);return true;});
  t.after(()=>items.dispose());
  const pos=new Vector3(1,1,1);
  for(const name of ['espresso','shot','sake','water']){
    const drink='drink-'+name;
    items.begin();
    items.add('set-'+drink,pos,0);
    items.add(drink,pos,0);
    assert.deepEqual(requested.splice(0),[drink,'drink-hand-'+name]);
    const set=items.group.getObjectByName('set-'+drink);
    const cup=items.group.getObjectByName(drink);
    assert.equal(set.count,1);
    assert.equal(cup.count,1);
    assert.ok(set.geometry.attributes.position.count>cup.geometry.attributes.position.count,name);
    assert.equal(set.geometry.attributes.position.count,servingGeometry(drink).attributes.position.count);
  }
});

test('an occupied table keeps only the resting part of the setting during a sip',t=>{
  const items=carriedItems(4,false,true,()=>true);
  t.after(()=>items.dispose());
  const point=new Vector3(3,1.242,-9.275);
  for(const name of ['espresso','shot','sake']){
    const drink='drink-'+name;
    items.begin();items.add('rest-'+drink,point,1.4);
    const rendered=items.group.getObjectByName('rest-'+drink).geometry;
    const original=servingGeometry(drink);
    assert.ok(rendered.drawRange.count>0 && rendered.drawRange.count<original.attributes.position.count);
    assert.equal(rendered.drawRange.count,original.userData.resting);
    assert.equal(original.drawRange.count,Infinity);
  }
});

test('a hot plate arriving during other work preloads its bite only once',()=>{
  const waiting=[],worker={postMessage:key=>waiting.push(key)},ready=servingLine(()=>worker);
  const plate='plate-fried-rice@1.024887';
  const pending='bite-egg',second='bite-fruit';
  const answer=()=>{
    const key=waiting.shift();
    const {attributes,boundingBox,boundingSphere,userData}=makeServing(key);
    worker.onmessage({data:{key,attributes:Object.entries(attributes).map(([k,a])=>[k,a.array,a.itemSize]),
      min:boundingBox.min.toArray(),max:boundingBox.max.toArray(),center:boundingSphere.center.toArray(),
      radius:boundingSphere.radius,service:userData}});
  };
  assert.equal(ready(plate),false);
  for(let i=0;i<4;i++)ready(pending,true);
  ready(second,true);
  ready('plate-cornbread@1.167');
  // The player can use a fallback immediately and queue the first
  // bite behind it. Its late reply must still advance the line.
  servingGeometry(plate);
  assert.deepEqual(waiting,[plate]);
  answer();assert.deepEqual(waiting,[pending]);
  answer();assert.deepEqual(waiting,[second]);
  answer();assert.deepEqual(waiting,[]);
  assert.ok(ready(pending)&&ready(second));
  assert.ok(servingGeometry(pending).boundingSphere.radius<.025);
});

test('a served pastry queues the hand, plate and next portion before contact',()=>{
  const jobs=[],enqueue=(key,ordered)=>{assert.equal(ordered,true);jobs.push(key);};
  prepareBite('plate-bagel',enqueue);
  assert.deepEqual(jobs.splice(0),['plate-hand-bagel','plate-bagel@0']);
  prepareRemainder('plate-hand-bagel',4/3,true,enqueue);
  assert.deepEqual(jobs.splice(0),['plate-hand-bagel@'+4/3,'plate-bagel@'+4/3]);
  prepareRemainder('plate-hand-bagel',2/3,false,enqueue);
  prepareRemainder('plate-hand-bagel',0,true,enqueue);
  assert.deepEqual(jobs,['plate-hand-bagel@'+2/3]);
});
