import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group} from '../dist/vendor/three.module.min.js';
import {shared} from '../dist/gfx-common.js';
import {createHousing} from '../dist/property-market.js';
import {homePlan} from '../dist/home-plans.js';
import {houseGeometry,housePalette} from '../dist/house-front.js';
import {createHomeStreet,thresholdHeight} from '../dist/home-street.js';

const read=file=>JSON.parse(readFileSync(new URL('../dist/'+file,import.meta.url)));
const catalog=createHousing(read('residential-lots.json'));
const houses=catalog.buildings.filter(b=>b.homes[0].whole);

test('all whole houses keep a visible, clear door and a shutter range for each storey',()=>{
  const kinds=new Set();
  for(const b of houses){
    const home=b.homes[0],plan=homePlan(home),door=plan.frontDoor;
    assert.ok(door && Math.abs(door.a)<home.width*.5-.6);
    for(const t of plan.things)if(t.solid){
      assert.ok(Math.abs(t.a-door.a)>=t.w*.5+.33 || t.b-t.d*.5>=1.04,home.name+' blocked entrance');
    }
    if(home.design==='semidetached')assert.ok(b.klass==='A5' && b.clearance>=2.2);
    if(home.design==='frame')assert.equal(b.klass,'B2');
    kinds.add(home.design);
    const {structure,panes,shutterEnds}=houseGeometry(b,plan,1.21);
    assert.ok(structure.index.count/3<7000);
    structure.computeBoundingBox();
    assert.ok(structure.boundingBox.max.y>=home.rise*home.stories);
    assert.ok(Math.abs(structure.boundingBox.min.x)<=b.wall/2+.33);
    assert.equal(shutterEnds.length,home.stories+1);
    assert.equal(shutterEnds.at(-1),panes.index.count);
    for(let i=0;i<home.stories;i++)assert.ok(shutterEnds[i+1]>shutterEnds[i]);
    if(home.design==='detached')assert.ok(housePalette(home).pitched);
    structure.dispose();panes.dispose();
  }
  assert.ok(kinds.size>=9);
});

test('only two homes expose interiors, one additional floor per frame, then release their walls and rooms',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'document');
  const context={fillRect(){},strokeRect(){},fillText(){}};
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>context})}});
  t.after(()=>{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document;});
  const scene=new Group(),ground=(x,z)=>x*.14;
  const entries=houses.slice(0,3).map((b,i)=>({...b,x:5+i*10,z:0,nx:0,nz:1,tx:-1,tz:0}));
  const pack=read('assets/homes/furniture.json'),p={x:8,z:10};
  const keys={revision:1,layout:()=>null};
  const street=createHomeStreet(scene,ground,keys);
  const see=()=>scene.children.filter(c=>c.name.startsWith('Street view'));
  street.update(entries,p,null,pack);
  assert.equal(see().length,1);
  assert.equal(shared.uNycHouseCount.value,1);
  const plan={...homePlan(entries[0].homes[0]),x:5,z:0,nx:0,nz:1,tx:-1,tz:0};
  assert.equal(see()[0].position.y,thresholdHeight(entries[0],plan,ground));
  assert.equal(see()[0].position.y,shared.uNycHouses.value[0].y);
  for(let i=0;i<9;i++)street.update(entries,p,null,pack);
  assert.equal(shared.uNycHouseCount.value,2);
  assert.ok(see().length<=6);
  const oldRooms=see();
  keys.revision++;
  street.update(entries,p,{source:entries[0]},pack);
  for(const room of oldRooms)assert.equal(room.parent,null);
  assert.equal(scene.getObjectByName(entries[0].address).visible,false);
  street.update([]);
  assert.equal(shared.uNycHouseCount.value,0);
  assert.equal(scene.children.length,0);
});
