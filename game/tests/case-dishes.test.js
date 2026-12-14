import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../dist/vendor/three.module.min.js';
import {readCaseDishes,caseDisplay,fillCase} from '../dist/case-dishes.js';
import {servingGeometry} from '../dist/serving-models.js';
import {buildRoom,planRoom} from '../dist/interiors.js';

const data=Uint8Array.from(readFileSync(new URL('../dist/assets/case-dishes.bin',import.meta.url)));
const models=readCaseDishes(data.buffer);
const plan=skew=>planRoom({x:0,z:0,nx:0,nz:1,tx:1,tz:0,width:7,skew,
  place:{kind:'indian',name:'Dosa',x:0,z:0}});
const slot={dish:'pho',a:.2,b:3,up:1.06,face:[1,0],pitch:.36,depth:.58,seed:72};

test('all display dishes preserve the overall plated serving dimensions within two millimetres',()=>{
  assert.equal(models.size,28);
  assert.ok(data.length<500000);
  for(const [key,model] of models){
    const original=servingGeometry('plate-'+key);
    assert.ok(model.index.length<original.attributes.position.count && model.index.length<=1750*3);
    for(const [j,axis] of ['x','z','y'].entries()){
      const p=model.position.filter((_,i)=>i%3===j);
      const box=original.boundingBox;
      assert.ok(Math.abs(box.min[axis]-Math.min(...p))<.002,key+' '+axis);
      assert.ok(Math.abs(box.max[axis]-Math.max(...p))<.002,key+' '+axis);
    }
  }
  assert.throws(()=>readCaseDishes(data.slice(0,-5).buffer));
  assert.throws(()=>readCaseDishes(new ArrayBuffer(5)));
  const bad=data.slice(),header=5+bad[4];
  const first=header+4+10*new DataView(bad.buffer).getUint16(header,true);
  bad[first]=1;
  assert.throws(()=>readCaseDishes(bad.buffer),/Bad dish index/);
  bad.fill(128,first,first+3);
  assert.throws(()=>readCaseDishes(bad.buffer),/Oversized dish index/);
});

test('case and plated servings keep the same crust, grain and stew finishes',()=>{
  for(const [dish,expected] of [['dosa',[2]],['injera',[3,5]],['jollof',[4]],['banh-mi',[1]]]){
    const full=servingGeometry('plate-'+dish),caseMeal=models.get(dish);
    const ids=new Set(full.attributes.foodRelief.array);
    const tiles=new Set(caseMeal.tile);
    for(const id of expected){
      assert.ok(ids.has(id) && tiles.has(16+id),dish);
    }
    assert.ok(full.attributes.foodRelief.count===full.attributes.position.count);
    assert.ok(servingGeometry('plate-'+dish+'@0').attributes.foodRelief.array.every(t=>!t),dish);
  }
});

test('the same soup bowl keeps its diameter and rests on its shelf across skewed rooms',()=>{
  const samples=[];
  for(const skew of [-.63,0,.63]){
    const room=plan(skew);
    const dish=caseDisplay(room,5,[slot],models);
    const p=dish.geometry.attributes.position;
    let low=Infinity,max=0;
    for(let i=0;i<p.count;i++){
      const r=Math.hypot(p.getX(i)-slot.a-skew*slot.b,p.getZ(i)+slot.b);
      max=Math.max(max,r);low=Math.min(low,p.getY(i));
    }
    assert.ok(Math.abs(low-(5+slot.up))<1e-5);
    samples.push(max);
    dish.geometry.dispose();dish.material.dispose();
  }
  assert.ok(samples[0]>.11 && Math.max(...samples)-Math.min(...samples)<1e-5);
});

test('one draw stocks the full case, even after another shop closes during the download',async()=>{
  const room=plan(0),wall=new THREE.Mesh(),gone=new THREE.Mesh();
  const plates=[slot,{...slot,b:3.46,dish:'dosa'}];
  const closing=fillCase(gone,room,0,plates,null,Promise.resolve(models));
  gone.geometry.dispose();
  await closing;
  assert.equal(gone.children.length,0);
  await fillCase(wall,room,0,plates,null,Promise.resolve(null));
  assert.equal(wall.children.length,0);
  await fillCase(wall,room,0,plates,null,Promise.resolve(models));
  assert.equal(wall.children.length,1);
  assert.equal(wall.children[0].geometry.index.count,models.get('dosa').index.length+models.get('pho').index.length);
  wall.traverse(o=>{o.geometry.dispose();o.material.dispose();});
  gone.material.dispose();
});

test('cases share a single load across buildings and release the extra geometry on departure',async t=>{
  let requests=0;
  t.mock.method(globalThis,'fetch',async url=>{
    assert.match(String(url),/assets\/case-dishes\.bin$/);requests++;
    return {arrayBuffer:async ()=>data.buffer};
  });
  const r=plan(.38),shops=[buildRoom(r),buildRoom(r,0,{streetView:true})];
  await Promise.all(shops.map(g=>g.userData.caseReady));
  assert.equal(requests,1);
  for(const shop of shops){
    const display=shop.getObjectByName('Plated counter dishes');
    assert.ok(display.geometry.attributes.position.array.every(Number.isFinite));
    assert.equal(display.parent,shop.getObjectByName('Joinery, furniture and merchandise'));
    let disposed=0;
    display.geometry.addEventListener('dispose',()=>disposed++);
    shop.userData.dispose();
    assert.equal(disposed,1);
  }
});
