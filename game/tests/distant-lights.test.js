import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera} from '../dist/vendor/three.module.min.js';
import {lampCell,distantLights} from '../dist/distant-lights.js';
import {createRoutePlanner} from '../dist/route-planner.js';
import {encodeNavigationData} from '../scripts/build-navigation-data.mjs';

function fixture(){
  const segments=[
    ['residential',[[450,94],[500,94],[515,137]]],
    ['bridge',[[80,94],[80,295]]],
    ['tunnel',[[255,94],[255,412]]],
    ['service',[[357,94],[357,421]]],
  ];
  const roads=segments.map(([kind,points],i)=>({
    id:'cscl:'+i,name:'STREET '+i,points,kind,oneway:false,borough:1,
    fromLevel:kind==='bridge'?17:13,toLevel:kind==='bridge'?17:13
  }));
  return createRoutePlanner(encodeNavigationData(roads,{origin:{lat:40.7235,lon:-74.0015},
    bounds:{minX:-1000,maxX:1000,minZ:-1000,maxZ:1000}})).streetGrid;
}

test('night lights follow measured bends across cell edges, including elevated routes and excluding tunnels',()=>{
  const grid=fixture(),height=()=>12;
  const left=lampCell(grid,0,0,height),right=lampCell(grid,1,0,height);
  assert.deepEqual(lampCell(grid,0,0,height),left);
  assert.ok(left.length && right.length);
  const data=[...left,...right];
  let block=0,bridge=0;
  for(let i=0;i<data.length;i+=5){
    const [x,y,z]=data.slice(i,i+3);
    if(x<90){
      assert.ok(y>22 && y<25);bridge++;
    }else{
      assert.ok(x>445 && x<522 && y>16 && z<137);block++;
    }
  }
  assert.equal(block,4);assert.equal(bridge,10);
});

test('the wide night shot blends with local lighting, reuses tiles and switches off at ground level',()=>{
  let samples=0;
  const scene=new Group(),grid=fixture(),cam=new PerspectiveCamera(46,1.72,.1,8100);
  const lights=distantLights(scene,()=>{samples++;return 3;});
  const update=(h,night=1,source=grid)=>lights.update(source,cam,{x:0,z:0},h,night,720);
  assert.equal(update(2700,0),1);
  assert.equal(update(2700,1,null),1);
  assert.equal(scene.children.length,0);
  assert.equal(update(2800),0);
  const mesh=scene.children[0],first=samples;
  assert.ok(mesh.visible && mesh.material.depthTest && !mesh.material.depthWrite);
  assert.equal(mesh.geometry.drawRange.count,14);
  assert.equal(update(650),0);
  assert.ok(update(315)>.12 && update(315)<.91);
  assert.equal(update(150),1);
  assert.equal(first,samples);
  assert.equal(update(63),1);
  assert.ok(!mesh.visible);
  lights.dispose();assert.equal(scene.children.length,0);
});

test('the five-borough map and the first descent share a single citywide sample',()=>{
  const scene=new Group(),grid=fixture(),cam=new PerspectiveCamera(46,1.76,.1,91000);
  const lights=distantLights(scene,()=>1);
  const update=h=>lights.update(grid,cam,{x:0,z:0},h,1,720);
  assert.equal(update(38500),0);
  const [near,far]=scene.children;
  assert.ok(!near.visible && far.visible);
  assert.equal(far.geometry.drawRange.count,2);
  update(4600);
  assert.ok(near.visible && far.visible);
  update(2800);
  assert.ok(near.visible && !far.visible);
  update(11000);
  assert.equal(scene.children[1],far);
  lights.dispose();assert.equal(scene.children.length,0);
});
