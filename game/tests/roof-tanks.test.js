import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Group, Matrix4, PerspectiveCamera } from '../dist/vendor/three.module.min.js';
import { decodeI3S } from '../dist/city-stream.js';
import { createRoofTankModels, indexRoofTanks, matchRoofTanks } from '../dist/roof-tanks.js';

const read = path => readFileSync(new URL(path, import.meta.url));
const bufferOf = bytes => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

test('a SoHo leaf matches the city tank survey while coarser building meshes omit it', () => {
  const { nodes, origin } = JSON.parse(read('../dist/city-index.json'));
  const node = nodes.find(node => node.resource === 4341);
  const bytes = bufferOf(gunzipSync(read('./fixtures/i3s-soho.bin.gz')));
  const tankIndex = indexRoofTanks(bufferOf(read('../dist/roof-tanks.bin')));
  const leaf = decodeI3S(bytes, node, origin, { tankIndex });
  const tanks = leaf.anchors.flatMap(anchor => anchor.tanks || []);
  assert.ok(tanks.length > 0);
  assert.equal(new Set(tanks.map(tank => [tank.x,tank.z].join(','))).size, tanks.length);
  assert.ok(tanks.every(tank => tank.radius > 0 && tank.height > 0 && tank.roof > 0));
  const coarse = decodeI3S(bytes, node, origin, { collisions:false, tankIndex });
  assert.ok(coarse.anchors.every(anchor => !anchor.tanks));
});

test('a mapped tank needs roof support under the barrel and around its rim', () => {
  const tank = {x:5,z:5,radius:1.5,base:13,height:4};
  const index = new Map([['0,0',[tank]]]);
  const rectangle = (x1,z1,x2,z2,y) => [x1,y,z1, x2,y,z1, x1,y,z2, x1,y,z2, x2,y,z1, x2,y,z2];
  const match = positions => {
    const end = positions.length/3;
    const normals = new Int8Array(end*4);
    for (let i = 0; i < end; i++) normals[i*4+1] = 127;
    return matchRoofTanks(index,{minX:0,maxX:10,minZ:0,maxZ:10,start:0,end},positions,normals);
  };
  const deck = rectangle(0,0,10,10,10);
  assert.deepEqual(match(deck),[{...tank,roof:10}]);
  assert.deepEqual(match(rectangle(0,0,6,10,10)),[]);
  assert.deepEqual(match([...deck,...rectangle(3.5,3.5,6.5,6.5,15)]),[]);
});

test('terrain changes resize the frame and hide tanks on incompatible roofs', () => {
  const parent = new Group(), models = createRoofTankModels();
  const anchor = {elevation:3,tanks:[{x:5,z:6,radius:1.5,base:15,height:4,roof:10}]};
  const batch = models.batch(parent,[anchor]);
  const [barrel,frame] = parent.children, matrix = new Matrix4();
  function check(mesh, base, height) {
    mesh.getMatrixAt(0,matrix);
    assert.equal(mesh.count,1);
    assert.equal(matrix.elements[13],base);
    assert.equal(matrix.elements[5],height);
  }
  check(frame,13,2);
  check(barrel,15,4);
  anchor.elevation = 20;
  batch.update();
  assert.equal(barrel.count,0);
  assert.equal(frame.count,0);
  anchor.elevation = 4;
  batch.update();
  check(frame,14,1);
  check(barrel,15,4);
  batch.dispose();
  assert.equal(parent.children.length,0);
  models.dispose();
});

test('only visible roof hardware draws for the main camera without cutting shadows or a second view',()=>{
  const parent=new Group(),models=createRoofTankModels();
  const anchor={elevation:4,tanks:[20,-35,65,-25].map((z,i)=>
    ({x:i,z,radius:2,base:17+i,height:3+i,roof:11}))};
  const batch=models.batch(parent,[anchor]);
  const [barrel,stand]=parent.children;
  const camera=new PerspectiveCamera(50,1,.1,95),other=camera.clone();
  camera.position.y=18;
  const a=new Matrix4(),b=new Matrix4();
  function check(cam,n,sign){
    for(const part of parent.children)part.onBeforeRender(null,null,cam);
    assert.equal(barrel.count,n);
    assert.equal(stand.count,n);
    for(let i=0;i<n;i++){
      barrel.getMatrixAt(i,a);stand.getMatrixAt(i,b);
      if(sign)assert.equal(Math.sign(a.elements[14]),sign);
      assert.equal(a.elements[12],b.elements[12]);
      assert.equal(a.elements[14],b.elements[14]);
      assert.equal(a.elements[13],b.elements[13]+b.elements[5]);
      assert.equal(a.elements[13],anchor.tanks[a.elements[12]].base);
    }
    for(const part of parent.children)part.onAfterRender();
  }
  camera.updateMatrixWorld();models.look(camera);
  check(camera,2,-1);
  const version=barrel.instanceMatrix.version;
  models.look(camera);check(camera,2,-1);
  assert.equal(barrel.instanceMatrix.version,version);
  check(other,4);
  assert.equal(barrel.count,4);
  camera.rotation.y=Math.PI;
  camera.updateMatrixWorld();models.look(camera);
  check(camera,2,1);
  models.look(null);check(camera,4);
  camera.position.y=100;
  camera.updateMatrixWorld();models.look(camera);
  check(camera,0);check(other,4);
  anchor.elevation=1;batch.update();
  check(camera,4);
  anchor.elevation=38;batch.update();models.look(camera);
  check(camera,0);check(other,0);
  anchor.elevation=4;batch.update();
  parent.visible=false;models.look(camera);
  parent.visible=true;check(camera,4);
  batch.dispose();models.look(camera);models.dispose();
});

test('coarse shadows keep the roof and barrel while a close view retains the ladder and bands',()=>{
  const models=createRoofTankModels(),parent=new Group();
  const tank={x:2,z:2,radius:2,base:14,height:5,roof:12};
  const batch=models.batch(parent,[{elevation:1,tanks:[tank]}]);
  const [barrel]=parent.children,g=barrel.geometry,p=g.attributes.position;
  const cast=metresPerTexel=>{
    barrel.onBeforeShadow(null,null,null,{userData:{metresPerTexel}});
    const n=Math.min(p.count,g.drawRange.count);
    assert.equal(n%3,0);
    assert.ok(p.array.subarray(1,n*3).some((v,i)=>i%3===0 && v>.999));
    assert.ok(p.array.subarray(1,n*3).some((v,i)=>i%3===0 && Math.abs(v)<1e-6));
    barrel.onAfterShadow();
    assert.equal(g.drawRange.count,Infinity);
    return n;
  };
  const full=cast(.02),rungs=cast(.047),hull=cast(.19);
  assert.equal(p.count,full);
  assert.ok(hull<rungs && rungs<full);
  assert.equal(cast(.02),full);
  batch.dispose();models.dispose();
});
