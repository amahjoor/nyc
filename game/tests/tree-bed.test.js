import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from '../dist/vendor/three.module.min.js';
import { StreetObjects } from '../dist/street-objects.js';
import { fitPlanting } from '../dist/kerb-index.js';
import { flaredTrunk } from '../dist/tree-trunk.js';
import { createStreetProps } from '../dist/street-props.js';
import { planBikeDocks, createBikeDocks } from '../dist/bikes.js';
import { buildCell,roadElevation,SIDEWALK_LIFT } from '../dist/streetscape.js';

const walks=[{points:[[-24,0],[24,0]],normals:[[0,1]],length:48}];
const surface=(x,z)=>z>0?'road':z>=-3.36?'sidewalk':null;
const grade=(x,z)=>.026*x-.035*z;
test('the street tree, shifted lamp and bed share the surveyed grade and the same pedestrian clearing',()=>{
  const census={x:3,z:-.072,y:.1,girth:.23};
  const tree=[census],lamp=[{x:3,y:0,z:-.54,nx:0,nz:1}];
  fitPlanting(tree,lamp,walks,surface,grade);
  assert.equal(census.z,-.072);
  assert.equal(tree[0].x,3);
  assert.ok(tree[0].z<-.7);
  assert.equal(tree[0].y,grade(3,tree[0].z));
  assert.ok(Math.abs(lamp[0].x-3)>1.74);
  const physics=new StreetObjects();
  physics.replace('tree',tree.map(t=>({...t,radius:t.girth/2})));
  physics.replace('lamp',lamp);
  const props=createStreetProps({heightAt:grade,pavement:surface,physics});
  props.update(walks);
  const {wells,beds}=props.meshes;
  assert.equal(wells.count+beds.count,1);
  const mat=new Matrix4();
  (wells.count?wells:beds).getMatrixAt(0,mat);
  for(const a of [-1,1])for(const b of [-.5,.5]){
    const pt=new Vector3(a,0,b).applyMatrix4(mat);
    assert.ok(Math.abs(grade(pt.x,pt.z)-pt.y)<.0001);
    assert.equal(surface(pt.x,pt.z),'sidewalk');
    assert.ok(pt.z<-.20);
  }
  physics.replace('tree',[]);
  props.update(walks);
  assert.equal(wells.count+beds.count,0);
  props.dispose();
});

test('a station can straddle a trunk without docking a rental in it',()=>{
  const tree={x:0,z:-.77,radius:.16,kind:'tree'};
  const kerb=()=>({x:0,z:0,nx:0,nz:1,tx:1,tz:0,before:8,after:8});
  const stations=[{x:2,z:-1,docks:15,name:'Mercer'}];
  const rows=planBikeDocks(stations,kerb,[tree]);
  assert.equal(rows.length,1);
  assert.ok(rows[0].blocked);
  const docks=createBikeDocks();
  docks.update(rows);
  const point=new Vector3(),m=new Matrix4();
  for(const name of ['Citi Bike docks','Citi Bikes','Citi Bike terminals','Citi Bike plates']){
    const mesh=docks.group.getObjectByName(name);
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);point.setFromMatrixPosition(m);
      const w=name==='Citi Bike plates'?new Vector3().setFromMatrixScale(m).x*.5:.22;
      assert.ok(Math.abs(point.x)-w>.94,name+' overlaps the opening');
    }
  }
  const ids=docks.available.map(b=>b.id);
  assert.ok(ids.length>=2);
  docks.update(planBikeDocks(stations,kerb,[tree]),ids[0]);
  assert.deepEqual(docks.available.map(b=>b.id),ids.slice(1));
  docks.dispose();
});

test('bed anchors can use the actual sidewalk triangles and trunks face out',async()=>{
  const heightAt=(x,z)=>.02*Math.sin(x)*Math.cos(z);
  const shape={kind:'sidewalk',polygon:[[-3,-2],[-3,0],[3,0],[3,-2]]};
  const {grid}=await buildCell([shape],[],{heightAt});
  const y=roadElevation(grid.find(1,-.21),1,-.21);
  assert.ok(Math.abs(y-SIDEWALK_LIFT)<.004);
  assert.ok(Math.abs(y-heightAt(1,-.21)-SIDEWALK_LIFT)>.009);
  const g=flaredTrunk(),p=g.attributes.position,n=g.attributes.normal;
  for(let i=0;i<p.count;i++)assert.ok(n.getX(i)*p.getX(i)+n.getZ(i)*p.getZ(i)>0);
  g.dispose();
});
