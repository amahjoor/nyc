import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.min.js';
import {mainCarts,canalMarket,pugBooth,vendorAt,marketPoint,marketStops} from '../dist/street-market.js';
import {createStandMesh,vendorOf} from '../dist/stands.js';
import {matchPresets,resultName} from '../dist/local-search.js';

const stand=(place,x=10)=>({kind:place.kind,place,x,z:-108,nx:0,nz:-1,tx:1,tz:0});
test('reach is measured from the wares, only on the customer side of a cart',()=>{
  const s=stand(mainCarts[0]),p=stand(canalMarket[0],15);
  const vendors=[p,s].map(stand=>({...vendorOf(stand),stand,y:9}));
  assert.equal(vendorAt(vendors,marketPoint(s,1.5,1.2),96,15),s);
  assert.equal(vendorAt(vendors,marketPoint(s,0,-1.3),96,15),null);
  assert.equal(vendorAt(vendors,{...marketPoint(s,0,1.3),y:11.35},96,15),null);
  assert.equal(vendorAt(vendors,marketPoint(p,1.52,1.47),96,15),p);
  assert.equal(vendorAt(vendors,marketPoint(p,1.52,1.47),96,3),null);
  vendors[0].downUntil=101;
  assert.equal(vendorAt(vendors,marketPoint(p,1.52,1.47),96,15),null);
  assert.equal(vendorAt(vendors,marketPoint(s,0,1.7),96,3),s);
});

test('map searches resolve the street markets and include hours',()=>{
  assert.equal(matchPresets('pet the pug',marketStops)[0].x,pugBooth.x);
  assert.equal(matchPresets('canal market',marketStops)[0].what,'canal');
  const carts=matchPresets('Halal cart',marketStops);
  assert.equal(carts.length,mainCarts.length);
  assert.match(resultName(carts[0]),/ · Halal cart · /);
  assert.match(resultName(marketStops[0]),/ · Pug booth · /);
  assert.ok(carts.every(p=>p.detail.includes('24 hours')));
});

test('streaming removes only the per-pitch work, and the hand target follows the pug',()=>{
  const scene=new T.Scene(),bodies=new Map(),decks=new Map();
  const physics={replace:(id,parts)=>bodies.set(id,parts),platforms:{replace:(id,parts)=>decks.set(id,parts)}};
  const m=createStandMesh({scene,heightAt:()=>5,physics});
  const p=stand(pugBooth),c=stand(mainCarts[0],5),a=stand(canalMarket[0],15);
  assert.equal(m.update([p,c,a]),3);
  assert.equal(bodies.get('stands').length,7);
  assert.equal(decks.get('newsstands')[0].y,7.52);
  const count=()=>m.mesh.children.length;
  m.market.step(p,0,false);
  assert.equal(count(),3);
  const tip=m.market.crown(p,new T.Vector3());
  assert.ok(tip.distanceTo(new T.Vector3(p.x+1,5.96,p.z+.2))<.1);
  const spit=scene.getObjectByName('Rotisserie');
  let drops=0;
  spit.geometry.addEventListener('dispose',()=>drops++);
  m.market.step(marketPoint(p,.94,1),.98,true,{stroke:.7,cooking:()=>true});
  assert.ok(tip.distanceTo(m.market.crown(p,new T.Vector3()))>.005);
  assert.ok(spit.rotation.y>.5);
  m.update([p,c]);
  assert.equal(count(),2);
  assert.equal(scene.getObjectByName('Rotisserie'),spit);
  m.update([]);
  assert.equal(count(),0);
  assert.equal(drops,0);
  m.update([c]);m.market.step(c,2,true);
  assert.equal(spit.geometry,scene.getObjectByName('Rotisserie').geometry);
  m.dispose();
  assert.equal(drops,1);assert.equal(scene.children.length,0);
  assert.equal(bodies.get('stands').length,0);
});
