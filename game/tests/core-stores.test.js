import test from 'node:test';
import assert from 'node:assert/strict';
import {KIND,KINDS,aliasForPlace,isOpen,setOpeningHours,signFor} from '../dist/places.js';
import {createPlaceIndex} from '../dist/local-search.js';
import {blipOpen,doorBlips} from '../dist/map-blips.js';
import {listPlaces} from '../dist/phone.js';
import {CORE_STORES,coreFront,coreNearby,coreArrivalDoor,installCoreStores,addCorePlaces} from '../dist/core-stores.js';

test('all twelve stores retain their names and stable keys on the map, phone and in the street',()=>{
  const data={kinds:KINDS.map(k=>k.label),places:[]};
  addCorePlaces(data);
  const index=createPlaceIndex(data);
  assert.equal(index.count,12);
  assert.equal(new Set(CORE_STORES.map(p=>p.id)).size,12);
  assert.equal(new Set(CORE_STORES.map(p=>p.core.address)).size,12);
  assert.deepEqual([1,2,3,4,5].map(borough=>index.search('core',{borough,limit:99}).length),[7,1,2,1,1]);
  for(const p of CORE_STORES){
    assert.ok(coreNearby.near(p.x,p.z,30).includes(p));
    assert.equal(index.search(p.name,{listings:true})[0],p);
    assert.equal(index.search(p.name)[0].name,p.name);
    assert.equal(signFor(p).name,p.name);
    assert.equal(listPlaces([p],{query:p.name.toLowerCase()})[0].name,p.name);
    const f=coreFront(p);
    assert.ok(Math.abs(f.tx*f.nz-f.tz*f.nx-1)<1e-6);
    assert.ok(Math.abs(f.tx*f.nx+f.tz*f.nz)<1e-6);
  }
  assert.equal(aliasForPlace('APPLE STORE',KIND.phones,1,1),'Core');
  assert.equal(aliasForPlace('APPLE BANK',KIND.bank,1,1),'Apple Turnover Bank');
});

test('Fifth Avenue stays open all night, except for incident closures',()=>{
  setOpeningHours(true);
  const [fifth,soho]=doorBlips([coreFront(CORE_STORES[0]),coreFront(CORE_STORES[2])]);
  assert.ok(blipOpen(fifth,3) && !blipOpen(soho,3));
  assert.equal(listPlaces([CORE_STORES[0]],{hours:3})[0].note.endsWith('OPEN'),true);
  assert.equal(blipOpen({...fifth,closed:true},3),false);
  assert.equal(isOpen('phones',3),false);
});

test('reserve only a confirmed wall and do not put a second street door over an underground store',()=>{
  const p=CORE_STORES.find(s=>s.core.id==='soho'),f=coreFront(p);
  const other={...f,x:f.x-40,place:{id:'bank'}},overlap={...f,place:{id:'generic'}};
  const premises=[other,overlap];
  const hosts={at:()=>null};
  assert.deepEqual(installCoreStores(premises,CORE_STORES.filter(s=>['soho','wtc'].includes(s.core.id)),hosts),[other,overlap]);
  hosts.at=()=>({id:'nyc:479936:0'});
  installCoreStores(premises,[p],hosts);
  assert.equal(premises[0].place,p);assert.equal(premises[1],other);assert.equal(premises.length,2);
});

test('a street number on the far side of a Core lot resolves to the correct public entrance',()=>{
  for(const place of CORE_STORES){
    const c=place.core;
    const lot={name:c.address.replace('Fifth Avenue','5 AVENUE').replace('W 14th Street','WEST 14 ST')+' · New York',x:place.x-19*c.nx,z:place.z-19*c.nz};
    assert.equal(coreArrivalDoor(lot),c.id==='wtc'?undefined:c);
    assert.equal(coreArrivalDoor({...lot,name:'483 Riverside Drive'}),undefined);
    assert.equal(coreArrivalDoor({...lot,x:lot.x+130}),undefined);
    assert.equal(coreArrivalDoor(place),c.id==='wtc'?undefined:c);
  }
});
