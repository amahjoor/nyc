import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import { roomPoint, ShopDoor } from '../dist/room.js';
import { seesStreet, renderEnclosedShop, doorwayFraming } from '../dist/shop-view.js';

test('passing a shop does not zoom the camera into the player',()=>{
  const r={x:20,z:-7,nx:.6,nz:.8};
  const across=Math.atan2(.6,.8),along=across+Math.PI/2;
  const at=(a,b)=>({x:20+b*.6+a*.8,z:-7+b*.8-a*.6});
  for(const side of [-1,1])for(const out of [.38,.86,1.51]){
    for(let a=-3;a<3;a+=.1)assert.ok(doorwayFraming(at(a,out),r,along+side*.12)>4);
    assert.ok(Math.abs(doorwayFraming(at(0,out),r,across+Math.PI)-out)<1e-4);
  }
  assert.ok(doorwayFraming(at(0,0),r,along)<.001);
  assert.ok(doorwayFraming(at(0,.05),r,across)<.051);
  assert.equal(doorwayFraming(at(0,.62),null,along),Infinity);
});

test('only the inward swing between a chase camera and the player blocks the view',()=>{
  for(const mirror of [1,-1])for(const skew of [-.3,0,.3]){
    const room={x:260,z:-20,tx:mirror*.6,tz:mirror*.8,nx:-.8,nz:.6,skew};
    const at=(a,b)=>{const [x,z]=roomPoint(room,a-b*skew,b);return {x,z};};
    const door=new ShopDoor(),eye=at(0,.16),player=at(0,2.26);
    assert.ok(!door.coversView(room,eye,player));
    door.angle=.84;
    assert.ok(door.coversView(room,eye,player));
    assert.ok(!door.coversView(room,at(0,.93),player));
    assert.ok(!door.coversView(room,at(1.05,.18),at(1.05,1.6)));
    door.angle=-.84;
    assert.ok(!door.coversView(room,eye,player));
    door.angle=1.56;
    assert.ok(!door.coversView(room,eye,player));
  }
});

test('street visibility keeps side glass, a glimpse of the front at the edge and views from outside',()=>{
  const camera=new THREE.PerspectiveCamera(60,1.5,.025,6500);
  for(const tx of [-1,1])for(const skew of [-.55,0,.55]){
    const plan={x:250,z:-45,tx,tz:0,nx:0,nz:1,width:7,depth:12,skew,returns:[]};
    const view={plan,floor:4};
    const at=(a,b)=>{const [x,z]=roomPoint(plan,a,b);return new THREE.Vector3(x,5.6,z);};
    camera.position.copy(at(0,3));
    camera.lookAt(at(0,-1));assert.ok(seesStreet(view,camera));
    // The forward vector is along the middle of the aisle.
    camera.lookAt(at(0,8));assert.equal(seesStreet(view,camera),false);
    // Aim a few degrees beyond the far right jamb, with the jamb itself
    // still inside the frame regardless of the lot's angle.
    camera.lookAt(at(4.3,0));assert.ok(seesStreet(view,camera));
    camera.position.copy(at(0,7));
    camera.lookAt(at(-3,7));
    plan.returns=[{side:-1,length:8}];
    assert.ok(seesStreet(view,camera));
    camera.position.copy(at(0,-.1));camera.lookAt(at(0,3));assert.ok(seesStreet(view,camera));
  }
});

test('only the interior draw can skip exterior objects, even if the draw fails',()=>{
  const group=()=>({visible:true});
  const own={group:group()}, other={group:group()}, roads=group(), dark={visible:false};
  const shadowMap={autoUpdate:true,needsUpdate:true};
  const gfx={renderer:{shadowMap},render(){
    assert.ok(own.group.visible);
    assert.ok(!roads.visible && !other.group.visible && !shadowMap.autoUpdate && !shadowMap.needsUpdate);
    throw new Error('aborted render');
  }};
  assert.throws(()=>renderEnclosedShop(gfx,own,[own,other],[roads,dark]),/aborted render/);
  assert.ok(own.group.visible && other.group.visible && roads.visible && !dark.visible);
  assert.ok(shadowMap.autoUpdate && shadowMap.needsUpdate);
});
