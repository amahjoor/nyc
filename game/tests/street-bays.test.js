import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import { createFoundry } from '../dist/foundry.js';
import { STYLES, STYLE_INDEX, FLAG } from '../dist/facade.js';
import { buildFacadeDepth, collectFacadeWalls, createFacadeDepth } from '../dist/facade-depth.js';
import { lobbyRise, frontSegments, reservedSpans, streetClear } from '../dist/street-bays.js';

const wall = {x:0,z:0,tx:1,tz:0,length:9,from:0,to:9,bottom:0,top:24,wallLength:9,seed:30,type:STYLE_INDEX.loft,height:11,flags:0};
const tenant = {x:4.5,z:0,tx:1,tz:0,nx:0,nz:-1,width:3,depth:5,place:{}};

test('corner glazing reserves its own street and leaves the far end available', () => {
  const shop = {...tenant,x:4.5,z:0,width:9,returns:[{side:1,length:5}]};
  const side = {...wall,x:9,z:9,tx:0,tz:-1,from:3,to:12};
  const reserved = reservedSpans(side,frontSegments([shop]));
  assert.equal(reserved.length,1);
  assert.ok(streetClear({...side,reserved},3,6.75));
  assert.ok(!streetClear({...side,reserved},6.9,7.2));
  assert.ok(!streetClear({...side,reserved},10,11));
  assert.equal(reservedSpans(wall,[{...tenant,z:1.4}]).length,0);
  assert.equal(reservedSpans(wall,[],[{...tenant,z:-10}]).length,0);
  assert.equal(reservedSpans(wall,[],[{...tenant,z:-3}]).length,1);
});

function insetBays(frame) {
  const {aStyle,position} = frame.getObjectByName('Recessed window openings').geometry.attributes;
  const bays = [];
  let area = 0;
  for (let i=0; i<position.count; i+=4) {
    const b=position.getY(i), t=position.getY(i+1);
    if (b >= 4.8999) continue;
    const l=-position.getX(i), r=-position.getX(i+2);
    area += (r-l)*(Math.min(4.9,t)-b);
    if (aStyle.array[i*4+3] & FLAG.INSET) {
      assert.ok(b>.01, 'no inset vertex gets extruded down to the terrain');
      assert.ok(position.getZ(i)<-.19);
      bays.push(Math.floor((l+r)/6));
    }
  }
  assert.ok(Math.abs(area-9*4.9)<1e-4, 'the new panels cover exactly the street storey');
  return bays;
}

test('shop and partial frontages keep a continuous original panel at the places where a jamb cannot fit', t => {
  const cube=new THREE.BoxGeometry(), paint=new THREE.MeshStandardMaterial();
  t.after(()=>{cube.dispose();paint.dispose();});
  for (const [flags,reserved,expected] of [
    [0,[],[0,1,2]], [0,[[3.14,4.5]],[0,2]], [0,[[.4,.52]],[1,2]], [FLAG.SHOP,[],[]],
  ]) {
    const detail=buildFacadeDepth({...wall,flags,reserved},paint,paint,cube,paint);
    t.after(()=>detail.dispose());
    assert.deepEqual(insetBays(detail.frame),expected);
    if (!reserved.length) continue;
    const parts=detail.frame.getObjectByName('Sills, frames and ironwork'), matrix=new THREE.Matrix4();
    for (let i=0; i<parts.count; i++) {
      parts.getMatrixAt(i,matrix);
      const [a,b] = reserved[0], half=matrix.elements[0]/2, x=-matrix.elements[12];
      if (matrix.elements[13]>STYLES[wall.type].ground-.24) continue;
      assert.ok(x+half<=a || x-half>=b, 'no jamb or threshold crosses reserved glass');
    }
  }
});

test('a doorstep follows its local pavement in both directions, within the headroom of the street storey', () => {
  assert.ok(Math.abs(lobbyRise(wall,9,(x,z)=>x===4.5 && z===-.42 ? 10.16 : 0)-1.16)<1e-6);
  assert.ok(Math.abs(lobbyRise(wall,9,()=>8.35)+.33)<1e-6);
  assert.equal(lobbyRise(wall,9,()=>8.8),0);
  assert.equal(lobbyRise(wall,9,()=>NaN),0);
  assert.equal(lobbyRise({...wall,flags:FLAG.SHOP},9,()=>10),0);
  assert.ok(lobbyRise(wall,9,()=>17)<1.7);
});

test('a neighbouring party wall cannot push columns or trim into a furnished shop', () => {
  const room = {...tenant,x:0,z:-2,tx:0,tz:1,nx:-1,nz:0,width:4,depth:5};
  const reserved = reservedSpans(wall,[],[room]);
  assert.equal(reserved.length,1);
  assert.ok(!streetClear({...wall,reserved},2.8,3.2));
  assert.ok(streetClear({...wall,reserved},5.7,6.2));
  assert.deepEqual(reservedSpans(wall,[],[room,room]),reserved);
  assert.deepEqual(reservedSpans(wall,[],[{...room,z:-2.7}]),[]);
});

test('a loft shares its iron castings and keeps them clear of an angled tenant', t => {
  const foundry = createFoundry();
  t.after(() => foundry.dispose());
  const plan = {bay:3,bays:3,ground:4.9,shop:false,localX:u => -u,enamel:new THREE.Color(0xb3a683)};
  const pair = foundry.place(wall,plan);
  t.after(() => pair.dispose());
  assert.equal(pair.count,2);
  pair.geometry.computeBoundingBox();
  const {min,max} = pair.geometry.boundingBox;
  assert.ok(min.x >= -.244 && max.x <= .244 && min.z >= -.011 && max.z < .25);
  assert.ok(Math.abs(max.y - (plan.ground-.22)) < 1e-5);
  // The visible casting and its lighter shadow share the index buffer.
  const visible = pair.geometry.drawRange.count;
  assert.equal(pair.geometry.drawRange.start,0);
  assert.ok(visible > 0 && visible/3 < 3000);
  pair.onBeforeShadow(null,null,null,{userData:{nycCascade:1}});
  const {start,count} = pair.geometry.drawRange;
  assert.equal(start,visible);
  assert.ok(count > 0 && count < visible);
  assert.equal(start+count,pair.geometry.index.count);
  pair.onAfterShadow();
  assert.deepEqual(pair.geometry.drawRange,{start:0,count:visible});
  const normals = pair.geometry.attributes.normal;
  for (let i=0; i<normals.count; i++) {
    assert.ok(Math.abs(1 - Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))) < .001);
  }
  const skewed = {...tenant,x:1.5,z:.15,tx:Math.cos(.08),tz:Math.sin(.08)};
  const shop = foundry.place({...wall,reserved:reservedSpans(wall,[skewed])},{...plan,shop:true});
  t.after(() => shop.dispose());
  assert.equal(shop.count,1);
  assert.equal(shop.geometry,pair.geometry);
  const matrix = new THREE.Matrix4();
  shop.getMatrixAt(0,matrix);
  assert.equal(matrix.elements[12],-6);
  assert.ok(Math.abs(max.y*matrix.elements[5]-plan.ground*.745) < 1e-5);
  assert.equal(foundry.place({...wall,reserved:[[2,7]]},plan),null);
});

test('streamed stores and occupied properties can arrive after the detailed wall', t => {
  const corners = [[0,0],[0,24],[9,24],[0,0],[9,24],[9,0]];
  const pos = Float32Array.from(corners.flatMap(([u,v]) => [u,v,0]));
  const fac = Uint16Array.from(corners.flatMap(([u,v]) => [100*u,100*v,900,2400]));
  const style = Uint8Array.from(corners.flatMap(() => [30,wall.type,11,0]));
  const fronts = collectFacadeWalls(pos,fac,style,0,6);
  const geom = new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(pos,3));
  const mesh = new THREE.Mesh(geom);
  const records=new Map([[1,{mesh,bytes:0,node:{id:1,x:0,z:0,radius:10,children:[]},anchors:[{fronts,elevation:0}]}]]);
  const near=createFacadeDepth(mesh.material,mesh.material);
  t.after(()=>{near.dispose();geom.dispose();mesh.material.dispose();});
  function update() {
    near.update(records,{x:5,z:-2},true);
    return mesh.getObjectByName('Modeled facade');
  }
  const original=update();
  assert.deepEqual(insetBays(original),[0,1,2]);
  const pulls = original.getObjectByName('Paired bronze door pulls');
  assert.equal(pulls.count,2);
  pulls.computeBoundingBox();
  assert.ok(pulls.boundingBox.max.z<-.14);
  assert.ok(pulls.boundingBox.min.y>.86 && pulls.boundingBox.max.y<1.38);
  near.setShopFronts([tenant]);
  assert.equal(original.parent,null);
  assert.deepEqual([...geom.index.array],[0,1,2,3,4,5]);
  const occupied=update();
  assert.deepEqual(insetBays(occupied),[0,2]);
  assert.equal(occupied.getObjectByName('Paired bronze door pulls'),undefined);
  near.setShopFronts([{...tenant}]);
  assert.equal(update(),occupied);
  near.setShopFronts([]);
  assert.deepEqual(insetBays(update()),[0,1,2]);
  near.setFurnishedRooms([tenant]);
  assert.deepEqual(insetBays(update()),[0,2]);
  near.setFurnishedRooms([]);
  assert.deepEqual(insetBays(update()),[0,1,2]);
  for (const grade of [1.1,-.73]) {
    near.reanchor(() => grade);
    const raised = update(), rise = lobbyRise(wall,0,() => grade);
    const {position,aFacade,aStyle} = raised.getObjectByName('Recessed window openings').geometry.attributes;
    let low = Infinity;
    for (let i=0; i<position.count; i++) {
      if ((aStyle.array[i*4+3] & FLAG.INSET) && aFacade.getY(i) === 3) low = Math.min(low,position.getY(i));
    }
    assert.ok(Math.abs(low-rise-.03)<.001);
    const handles = raised.getObjectByName('Paired bronze door pulls');
    handles.computeBoundingBox();
    assert.ok(Math.abs(handles.boundingBox.getCenter(new THREE.Vector3()).y-rise-1.12)<.001);
    near.reanchor(() => grade+.001);
    assert.equal(update(),raised);
  }
  near.update(records,{x:5,z:-102},true);
  assert.deepEqual([...geom.index.array],[0,1,2,3,4,5]);
});
