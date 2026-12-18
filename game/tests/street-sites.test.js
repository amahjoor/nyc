import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {shared} from '../dist/gfx-common.js';
import {createStreetSites,sitePlans} from '../dist/street-sites.js';
import {SitePhysics} from '../dist/site-physics.js';

function garage(x=0){
  return {x,z:0,nx:0,nz:-1,tx:1,tz:0,width:7,
    place:{id:'park'+x,x,z:0,kind:'parking',bin:1001380,name:'Public Parking'},
    building:{id:'lot'+x,height:11,polygon:[[x-9,0],[x+13,0],[x+13,22],[x-9,22]]}};
}

test('the scene installs one full garage per lot, holds the floor during a visit and releases all resources together',()=>{
  const scene=new THREE.Scene(),player={x:0,z:-9};
  const sim={player};sim.sites=new SitePhysics(sim);
  const f=garage(),alias={...f,place:{...f.place,id:'zz'}};let ground=1;
  const street=createStreetSites(scene,sim,()=>ground);
  const fronts=[alias,f],sites=sim.sites;
  assert.equal(sitePlans(fronts,()=>ground).length,1);
  street.update(fronts,player,true,0);
  const old=sites.active.get('lot0'),slots=sites.spaces.map(s=>s.id),stub={depth:2};
  assert.ok(slots.length>1);
  assert.equal(street.shops.length,0,'neither parking licence paints a shop over the garage');
  assert.equal(shared.uNycSiteCount.value,1);
  assert.equal(scene.children.length,1);
  assert.equal(sites.contact(f.building,stub,0,1,.25,1,1.78),null);
  assert.equal(sites.contact(f.building,stub,0,1,.25,8,1.78),stub);
  assert.equal(sites.contact(f.building,stub,0,1,.25),stub);
  assert.equal(sites.driveway({x:4,z:-4},.61),true);
  assert.equal(sites.driveway({x:4,z:-4},.22),false);
  assert.equal(sites.driveway({x:0,z:-14}),false);
  assert.equal(sites.surfaceAt(2,12).elevation,old.plan.floor);
  assert.equal(sites.surfaceAt(2,12,{referenceHeight:12}),undefined);
  assert.equal(sites.surfaceAt(8,-2),undefined);

  const tracked=new Set();
  old.view.group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.geometry.computeBoundingSphere();
    assert.ok(Number.isFinite(mesh.geometry.boundingSphere.radius));
    for(const resource of [mesh.geometry,mesh.material]){
      tracked.add(resource);
      resource.addEventListener('dispose',()=>tracked.delete(resource));
    }
  });
  assert.ok(tracked.size>=6);
  street.update(fronts,player,false,0);
  assert.equal(shared.uNycSiteCount.value,0);
  assert.equal(old.view.group.visible,false);
  street.update(fronts,player,true,0);
  assert.equal(old.view.group.visible,true);

  old.gate.broken=12;player.z=6;
  ground+=.8;
  street.update(fronts,player,true,1);
  assert.equal(sites.active.get('lot0'),old);
  assert.deepEqual(sites.spaces.map(s=>s.id),slots);
  player.z=-12;
  street.update(fronts,player,true,1);
  assert.equal(tracked.size,0);
  assert.equal(sites.active.get('lot0').gate.broken,12);
  assert.equal(sites.surfaceAt(2,12).elevation,old.plan.floor+.8);
  street.update(fronts,{x:0,z:-87},true,1);
  assert.equal(scene.children.length,1,'retain a shell near the streaming boundary');
  street.update(fronts,{x:0,z:-100},true,1);
  assert.equal(scene.children.length,0);
  assert.equal(shared.uNycSiteCount.value,0);
  assert.equal(sites.contact(f.building,stub,0,1,.25,1,1.78),stub);
  assert.deepEqual(sites.spaces,[]);
  street.update(fronts,player,true,1);
  assert.deepEqual(sites.spaces.map(s=>s.id),slots);
  street.dispose();
  assert.equal(scene.children.length,0);
  assert.equal(sites.active.size,0);
  assert.equal(shared.uNycSiteCount.value,0);
});

test('large halls build over separate frames and multiple listings do not oversubscribe the wall shader',()=>{
  const scene=new THREE.Scene(),player={x:0,z:-8};
  const sim={player};sim.sites=new SitePhysics(sim);
  const street=createStreetSites(scene,sim,()=>1);
  const fronts=Array.from({length:10},(_,i)=>garage(i*5));
  for(let i=0;i<10;i++){
    street.update(fronts,player,true,1);
    assert.equal(shared.uNycSiteCount.value,Math.min(8,i+1));
    assert.equal(shared.uNycSiteCount.value,scene.children.length);
  }
  street.dispose();
});

test('a shared campus reserves the old shop doors before building and releases a cancelled model',()=>{
  const front=garage();
  front.place.kind='school';front.place.name='Chelsea Career and Technical';
  const alias={...front,x:3,place:{...front.place,name:'NYC iSchool',id:'alias'}};
  const elsewhere={place:{kind:'school',id:'tiny'},building:{height:4}};
  const fronts=[front,alias,elsewhere];
  const scene=new THREE.Scene(),player={x:0,y:1,z:-8,mode:'walk'};
  const sim={player,elapsed:0};sim.sites=new SitePhysics(sim);
  const street=createStreetSites(scene,sim,()=>1);
  const frame=(on=true,hours=12)=>{
    sim.elapsed+=1/60;
    street.update(fronts,player,on,0,hours);
  };
  frame();
  assert.deepEqual(street.shops,[elsewhere]);
  assert.ok(street.isCampus(front) && street.isCampus(alias));
  frame(false);
  assert.equal(shared.uNycSiteCount.value,0);
  for(let i=0;i<170 && (!sim.sites.active.size || !scene.children[0].visible);i++)frame();
  assert.equal(scene.children.length,1);
  assert.equal(shared.uNycSiteCount.value,1);
  const s=sim.sites.active.get('lot0'),f=s.plan;
  assert.equal(f.campus.length,2);
  assert.equal(sim.sites.forFront(front),sim.sites.forFront(alias));
  assert.ok(sim.sites.approach({x:f.x,z:-5},.14));
  assert.ok(s.open);
  let stored=0,drawn=0;
  const instances=[];
  s.view.group.traverse(o=>{
    if(!o.isMesh)return;
    if(o.isInstancedMesh)instances.push(o);
    const g=o.geometry;
    assert.ok(!g.attributes.position.array.some(n=>!Number.isFinite(n)));
    stored+=g.index.count;
    drawn+=g.index.count*(o.count??1);
  });
  assert.ok(drawn>stored && instances.length>0);
  const count=()=>instances.reduce((n,o)=>n+o.count,0);
  const all=instances.reduce((n,o)=>n+o.instanceMatrix.count,0);
  player.x=f.x;player.z=5;
  frame(true,21);
  assert.ok(count()>0&&count()<all,'the hidden floor desks are skipped');
  assert.equal(s.open,true,'people in the building can still walk out');
  player.z=-2;frame(true,21);
  assert.equal(s.open,false);
  assert.ok(s.contact(0,0,.41,0,1.6));
  assert.match(sim.sites.visit()?.hint??'',/Closed/);
  frame();
  assert.equal(s.open,true);
  const tracked=new Set(instances);
  for(const mesh of tracked)mesh.addEventListener('dispose',()=>tracked.delete(mesh));
  street.dispose();
  assert.equal(tracked.size,0);
  assert.equal(scene.children.length,0);
  assert.equal(shared.uNycSiteCount.value,0);
});
