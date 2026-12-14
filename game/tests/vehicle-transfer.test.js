import assert from 'node:assert/strict';
import test from 'node:test';
import {createVehicleMeshLibrary} from '../dist/vehicle-assets.js';
import {generateVehicle} from '../dist/vehicle-generator.js';
import {designFor} from '../dist/vehicle-designs.js';
import {packVehicle,unpackVehicle} from '../dist/vehicle-transfer.js';

const spec=designFor('Honda','Civic',2018,'sedan');
const next=designFor('Toyota','Corolla',2017,'sedan');
function send(model){
  const {result,transfer}=packVehicle(model);
  return structuredClone(result,{transfer});
}

test('shipping a generated car preserves paint, windows, lamps, plates, wheel placement and climbable panels',()=>{
  const model=generateVehicle(spec),original=generateVehicle(spec);
  const data=send(model);
  assert.equal(model.body.attributes.position.array.byteLength,0);
  const {body,lamps,...profile}=unpackVehicle(data);
  const {body:a,lamps:b,...before}=original;
  assert.deepEqual(profile,before);
  for(const [g,ref] of [[body,a],[lamps,b]]){
    assert.deepEqual(g.userData,ref.userData);
    assert.deepEqual(g.boundingSphere,ref.boundingSphere);
    assert.deepEqual(g.index.array,ref.index.array);
    for(const [channel,attr] of Object.entries(ref.attributes)){
      assert.deepEqual(g.attributes[channel].array,attr.array);
      assert.equal(g.attributes[channel].itemSize,attr.itemSize);
      assert.equal(g.attributes[channel].normalized,attr.normalized);
    }
  }
});

test('approaching a queued car keeps its immediate model when the worker finishes',async()=>{
  const sent=[],started=Promise.withResolvers();
  const thread={postMessage(request){sent.push(request);started.resolve();}};
  let built=0;
  const library=createVehicleMeshLibrary(undefined,s=>{built++;return generateVehicle(s);},()=>thread);
  assert.equal(library.get(spec),null);
  assert.equal(library.get(next),null);
  assert.equal(library.get(spec),null);
  await started.promise;
  assert.deepEqual(sent,[spec]);
  const driver=library.get(spec,true);
  assert.equal(built,1);
  thread.onmessage({data:send(generateVehicle(spec))});
  assert.equal(library.get(spec),driver);
  assert.deepEqual(sent,[spec,next]);
  thread.onmessage({data:send(generateVehicle(next))});
  assert.equal(library.get(next,true).id,next.id);
  assert.equal(built,1);
});

test('a blocked worker falls back to local builds without losing or duplicating requests',async()=>{
  for(const failure of ['load','policy','message']){
    const done=Promise.withResolvers(),seen=[];
    let attempts=0;
    const library=createVehicleMeshLibrary(undefined,request=>{
      seen.push(request.id);
      if(seen.length===2)done.resolve();
      return generateVehicle(request);
    },()=>{
      attempts++;
      if(failure==='policy')throw Error('blocked');
      return {postMessage(){
        if(failure==='load')this.onerror({preventDefault(){}});
        else this.onmessage({data:null});
      },terminate(){}};
    });
    library.get(spec);library.get(next);
    await done.promise;
    assert.deepEqual(seen,[spec.id,next.id]);
    assert.equal(attempts,1);
    assert.ok(library.get(spec) && library.get(next));
  }
});
