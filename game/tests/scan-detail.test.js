import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {BoxGeometry,BufferGeometry,BufferAttribute,InstancedMesh,Matrix4,PerspectiveCamera,OrthographicCamera} from '../dist/vendor/three.module.min.js';
import {scanDetails,distantBatch} from '../dist/scan-detail.js';
import {streetShadows} from '../dist/street-shadows.js';

const assets=new URL('../dist/assets/',import.meta.url);
const binary=file=>Uint8Array.from(readFileSync(file)).buffer;

test('street detail levels reuse the original scan vertices and are independent of the shadow index',()=>{
  const lookup=scanDetails(binary(new URL('street-details.bin',assets)));
  let matched=0;
  for(const name of readdirSync(new URL('scans/',assets))){
    const file=new URL('scans/'+name+'/'+name+'.gltf',assets);
    const data=JSON.parse(readFileSync(file));
    const bytes=data.buffers.map(b=>binary(new URL(b.uri,file)));
    function array(i,type,size){
      const a=data.accessors[i],b=data.bufferViews[a.bufferView];
      return new type(bytes[b.buffer],(a.byteOffset||0)+(b.byteOffset||0),a.count*size);
    }
    for(const {primitives} of data.meshes)for(const p of primitives){
      const g=new BufferGeometry();
      const full=array(p.indices,Uint16Array,1);
      g.setAttribute('position',new BufferAttribute(array(p.attributes.POSITION,Float32Array,3),3));
      g.setIndex(new BufferAttribute(full,1));
      const level=lookup(name,g);
      if(!level)continue;
      matched++;
      assert.ok(level.indices.length>0 && level.indices.length<=full.length*.63,name);
      assert.equal(level.indices.length%3,0);
      assert.ok(level.error<.013);
      assert.equal(lookup(name+'-different',g),null);
      const mesh=new InstancedMesh(g,null,2);
      const range=streetShadows(mesh,.032,level.indices);
      assert.deepEqual(g.index.array.subarray(0,full.length),full);
      assert.deepEqual(g.index.array.subarray(range.offset),level.indices);
      mesh.onBeforeShadow(null,null,null,{userData:{nycCascade:1}});
      assert.ok(g.drawRange.start+g.drawRange.count<=range.offset);
      mesh.onAfterShadow();
      assert.deepEqual(g.drawRange,{start:0,count:full.length});
    }
  }
  assert.equal(matched,16);
});

test('projected detail accounts for camera zoom, screen resolution and the closest visible copy',()=>{
  const g=new BoxGeometry(.5,.5,.5);
  g.computeBoundingSphere();
  const mesh=new InstancedMesh(g,null,2);
  const put=(i,z)=>mesh.setMatrixAt(i,new Matrix4().makeTranslation(0,0,z));
  const camera=new PerspectiveCamera(60,1,.1,100);
  const far=(last=false,h=800)=>distantBatch(mesh,camera,h,.01,last);
  put(0,-38);put(1,-10);
  assert.ok(far());
  assert.ok(!far(true,2000));
  assert.ok(!distantBatch(mesh,new OrthographicCamera(),800,.01,true));
  camera.zoom=2;camera.updateProjectionMatrix();
  assert.ok(!far(true));
  camera.zoom=1;camera.updateProjectionMatrix();
  put(1,-8);
  assert.ok(!far());assert.ok(far(true));
  put(1,-1);
  assert.ok(!far(true));
  mesh.count=1;
  assert.ok(far());
  put(0,.02);
  assert.ok(!far());
});
