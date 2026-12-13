import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {createStreetProps} from '../dist/street-props.js';
import {StreetObjects} from '../dist/street-objects.js';
import {curbPointsNear} from '../dist/curb-models.js';

test('the packed inventory stays sorted, unique and usable without allocating a citywide index',()=>{
  for(const name of ['hydrants','basins']) {
    const file=readFileSync(new URL('../dist/'+name+'.bin',import.meta.url));
    const data=new Int16Array(file.buffer,file.byteOffset,file.length/2);
    assert.equal(file.length%4,0);
    assert.ok(data.length>180000);
    for(let i=2;i<data.length;i+=2)assert.ok(data[i]>data[i-2] || data[i]===data[i-2]&&data[i+1]>data[i-1]);
    const soho=curbPointsNear(data,0,0,190);
    assert.ok(soho.length>20 && soho.every(([x,z])=>x*x+z*z<=190**2));
    for(const at of [0,330,data.length-2]){
      const x=data[at],z=data[at+1];
      assert.deepEqual(curbPointsNear(data,x,z,0),[[x,z]]);
    }
  }
});

test('depth, collision and the curb-facing meshes track inventory, other props and bike station changes',()=>{
  const physics=new StreetObjects();
  const walks=[{points:[[0,0],[120,0]],normals:[[0,1]]}];
  const props=createStreetProps({physics,pavement:(x,z)=>x===49?null:z<0?'sidewalk':'road',
    occupied:x=>x===45,heightAt:()=>5,data:{baskets:[25,0],shelters:[34,0]}});
  props.update(walks,{x:0,z:0});
  props.setInventory('hydrants',new Int16Array([0,0, 4,10, 14,1, 22,-1, 25,-1, 32,-1, 39,1, 45,1, 49,1, 55,1, 68,1, 84,1]).buffer);
  physics.replace('tree',[{x:39,y:5,z:-.4,radius:.15,height:4,id:'maple'}]);
  const poles=[{x:22,z:-.5}],dock={x:55,z:-1,tx:1,tz:0,nx:0,nz:1,docks:8};
  props.update(walks,{x:0,z:0},poles,[dock]);
  assert.deepEqual(props.hydrants.map(h=>h.x),[14,68,84]);
  assert.equal(props.meshes.hydrants.count,1);
  assert.equal(props.meshes.distant.count,2);
  const m=new Matrix4();
  props.meshes.hydrants.getMatrixAt(0,m);
  const body=physics.groups.get('hydrant')[0];
  assert.ok(body.fixed && new Vector3().setFromMatrixPosition(m).distanceTo(body)<1e-5);
  assert.equal(body.z,-.56);
  assert.ok(new Vector3(0,0,1).transformDirection(m).z>.99);
  assert.ok(physics.contact(body.x,body.z,.22,5,null,0));
  props.update(walks,{x:65,z:0},poles,[]);
  assert.equal(props.meshes.hydrants.count,4);
  assert.equal(props.meshes.distant.count,0);
  assert.equal(physics.groups.get('hydrant').length,4);
  props.dispose();
  assert.ok(!physics.groups.has('hydrant'));
});

test('a grate follows the road slope, rejects curb overlap and casts no false collision',()=>{
  const physics=new StreetObjects();
  const walks=[{points:[[0,0],[120,0]],normals:[[0,1]]}];
  const ground=(x,z)=>5+x*.044+z*.029;
  const props=createStreetProps({physics,pavement:(x,z)=>z<0 || (x>20&&z<.3)?'sidewalk':'road',heightAt:ground});
  props.setInventory('basins',new Int16Array([1,8, 7,0, 7,1, 42,0]).buffer);
  props.update(walks);
  assert.equal(props.meshes.grates.count,1);
  const m=new Matrix4();
  props.meshes.grates.getMatrixAt(0,m);
  for(const x of [-.475,.475])for(const z of [-.29,.29]){
    const point=new Vector3(x,0,z).applyMatrix4(m);
    assert.ok(Math.abs(ground(point.x,point.z)-point.y)<1e-5);
  }
  assert.equal(physics.groups.size,0);
  props.dispose();
});
