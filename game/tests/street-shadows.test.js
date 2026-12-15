import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, InstancedMesh, Mesh, SphereGeometry, OrthographicCamera, Vector3 } from '../dist/vendor/three.module.min.js';
import { actorBounds, silhouette, streetShadows } from '../dist/street-shadows.js';
import { bikeGeometry } from '../dist/bicycle-model.js';

test('a smaller caster preserves triangles across joints and chooses the closest point to a cell centre',()=>{
  const vertices=[0,.019,0, 0,0,.001, .11,0,0, .11,.01,0];
  const bones=new Uint8Array(16);bones[4]=2;
  assert.deepEqual([...silhouette(vertices,[0,1,2,0,2,3],.06,bones)],[0,1,2]);
  assert.deepEqual([...silhouette(vertices,[0,1,2,0,2,3],.06)],[]);
  const shape=[.02,.011,.01, .2,.1,.4, .72,.6,.2, .001,.003,0];
  assert.deepEqual([...silhouette(shape,[0,1,2,0,2,3],.06)],[3,1,2]);
});

test('only the shadow pass uses a lower triangle count and the colour pass is restored',()=>{
  const g=bikeGeometry();
  const copy=g.index.array.slice(),node=new Mesh(g),camera=new OrthographicCamera();
  streetShadows(node);
  assert.equal(g.drawRange.start,0);
  assert.equal(g.drawRange.count,copy.length);
  const draw=(level,metresPerTexel)=>{
    Object.assign(camera.userData,{nycCascade:level,metresPerTexel});
    node.onBeforeShadow(null,node,null,camera);
    const range={...g.drawRange};
    node.onAfterShadow();
    assert.equal(g.drawRange.start,0);
    assert.equal(g.drawRange.count,copy.length);
    return range;
  };
  assert.equal(draw(2,1).count,0);
  const reduced=draw(0,.09);
  assert.equal(reduced.start,copy.length);
  assert.ok(reduced.count>0 && reduced.count<copy.length*.8);
  assert.equal(draw(1,.18).count,reduced.count);
  assert.equal(draw(0,.023).count,copy.length);
  assert.deepEqual(g.index.array.slice(0,copy.length),copy);
  assert.ok(g.index.array.every(id=>id<g.attributes.position.count));
  g.dispose();node.material.dispose();
});

test('a new batch of actors encloses animated extremities and releases old bounds',()=>{
  const mesh=new InstancedMesh(new SphereGeometry(.3),undefined,4);
  mesh.count=2;
  mesh.setMatrixAt(0,new Matrix4().makeTranslation(-9,8,3));
  mesh.setMatrixAt(1,new Matrix4().makeTranslation(17,1,-17));
  actorBounds(mesh);
  assert.ok(mesh.boundingSphere.containsPoint(new Vector3(-9,10.55,3)));
  assert.ok(mesh.boundingSphere.containsPoint(new Vector3(17,1,-19.15)));
  mesh.count=1;actorBounds(mesh);
  assert.equal(mesh.boundingSphere.containsPoint(new Vector3(17,1,-17)),false);
  mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();
});

test('shared castings keep one reduced index range and restore the full range after every batch',()=>{
  const geometry=new SphereGeometry(.21,64,24),original=geometry.index.array;
  const first=new InstancedMesh(geometry,undefined,2),second=new Mesh(geometry);
  streetShadows(first,.047);
  const combined=geometry.index.array;
  assert.ok(combined.length>original.length);
  streetShadows(second,.047);
  assert.equal(geometry.index.array,combined);
  for(const mesh of [first,second,first]){
    for(const [cascade,texel] of [[0,.023],[0,.047],[1,.185],[2,1.7]]){
      mesh.onBeforeShadow(null,null,null,{userData:{nycCascade:cascade,metresPerTexel:texel}});
      if(cascade===2)assert.equal(geometry.drawRange.count,0);
      else if(texel<.03)assert.equal(geometry.drawRange.count,original.length);
      else assert.equal(geometry.drawRange.count,combined.length-original.length);
      mesh.onAfterShadow();
      assert.deepEqual(geometry.drawRange,{start:0,count:original.length});
    }
  }
  first.dispose();first.material.dispose();second.material.dispose();geometry.dispose();
});