import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {bedSeat} from '../dist/hotel-bed.js';
import {guestPlan} from '../dist/hotel-plan.js';
import {buildGuestRoom} from '../dist/hotel-suite.js';
import {displayStrips} from '../dist/shop-daylight.js';
import {roomPoint} from '../dist/room.js';
import * as THREE from '../dist/vendor/three.module.min.js';

function suite(name,x,width=9,maxDepth=12,level=5){
  const plan=planRoom({place:{kind:'hotel',id:'r'+x,name,x,z:3},x,z:3,nx:0,nz:1,
    tx:x%2?-1:1,tz:0,skew:x%2?.232:-.084,width,maxDepth});
  return buildGuestRoom(guestPlan({plan,floor:9},level));
}

test('each house carries its reading lamps, upholstery and prints upstairs in a shared batch',()=>{
  const styles=new Set();
  for(const [i,name] of ['Moxy','Wythe Hotel','Soho Grand','Edison'].entries()){
    for(const w of [4,9]){
      const v=suite(name,i,w,w===4?4:12),p=v.plan;
      styles.add(p.finish.hotel);
      assert.equal(v.group.position.y,p.floor);
      const mesh=v.group.getObjectByName('Hotel bedroom and joinery'),g=mesh.geometry;
      assert.ok(g.index.count<150000);
      for(const attribute of Object.values(g.attributes))assert.ok(attribute.array.every(Number.isFinite));
      assert.ok(g.index.array.every(n=>n<g.attributes.position.count));
      const print=p.finish.art[(p.level+2)%4],uv=g.attributes.uv;
      const lo=(print%4+.016)/4,up=1-(Math.floor(print/4)+.016)/4;
      assert.ok(uv.array.some((u,j)=>j%2===0&&Math.abs(u-lo)<.0001&&Math.abs(uv.array[j+1]-up)<.0001));
      const lights=displayStrips(p);
      assert.equal(lights.length,4);
      for(const t of p.things.filter(t=>t.shape==='nightstand'))
        assert.ok(lights.slice(2).some(l=>l.x===t.a&&l.y===t.b&&l.z>t.h));
      const glass=v.group.getObjectByName('Window and shower glass');
      assert.equal(glass.material.transparent,true);
      assert.equal(glass.material.depthWrite,false);
      assert.ok(!glass.layers.isEnabled(0)&&glass.layers.isEnabled(1));
      let disposed=0;
      for(const object of [g,mesh.material,glass.geometry,glass.material])object.addEventListener('dispose',()=>disposed++);
      v.dispose();
      assert.equal(disposed,4);
    }
  }
  assert.equal(styles.size,4);
});

test('a vanity on either side reflects from the sink and skips the scene pass from behind the partition',()=>{
  for(const level of [2,3]){
    const v=suite('Moxy',1,8,12,level),{plan:p,group}=v;
    const mirror=group.getObjectByName('Vanity mirror');
    const camera=new THREE.PerspectiveCamera(),scene=new THREE.Scene();
    let passes=0;
    scene.add(group);group.updateMatrixWorld();
    const renderer={isWebGLRenderer:true,xr:{enabled:false},shadowMap:{autoUpdate:true},
      state:{buffers:{depth:{setMask(){}}}},clear(){},getRenderTarget(){return null;},
      getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,setRenderTarget(){},
      render(s,eye){assert.ok(eye.projectionMatrix.elements.every(Number.isFinite));passes++;}};
    function look(a,b){
      const [x,z]=roomPoint(p,a,b);
      camera.position.set(x,p.floor+1.6,z);
      camera.updateMatrixWorld();mirror.onBeforeRender(renderer,scene,camera);
    }
    look(0,1);
    assert.equal(passes,0);
    look(p.side*(p.width/2-.964),p.bath.start+.603);
    assert.equal(passes,1);
    v.dispose();
    assert.equal(group.parent,null);
  }
});

test('only occupied bedding shifts and darkens, then returns exactly, in the existing room draw',()=>{
  const v=suite('Moxy',7),p=v.plan,mesh=v.group.getObjectByName('Hotel bedroom and joinery');
  const {position,color,normal}=mesh.geometry.attributes;
  const made=position.array.slice(),base=color.array.slice(),lighting=normal.array.slice();
  try{
    for(const lane of [-1,1]){
      const seat=bedSeat({...p,a:p.bed.a,b:p.bed.b+lane*1.2});
      seat.progress=1;
      v.settle(seat);
      assert.ok(position.array.some((v,i)=>v!==made[i]));
      assert.ok(position.array.every(Number.isFinite));
      assert.ok(color.array.some((v,i)=>v<base[i]*.65));
      const version=position.version;
      v.settle(seat);
      assert.equal(position.version,version);
      v.settle(null);
      assert.deepEqual(position.array,made);
      assert.deepEqual(color.array,base);
      assert.deepEqual(normal.array,lighting);
    }
  }finally{v.dispose();}
});
