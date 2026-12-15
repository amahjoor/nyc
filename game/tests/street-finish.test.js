import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createStreetLife } from '../dist/streetlife.js';
import { StreetContacts, bindStreetContacts } from '../dist/street-contact.js';
import { indexFootprints } from '../dist/places.js';
import { roadFinish } from '../dist/road-finish.js';
import { buildCell, insideIndexed, indexPolygon, entrancePaving, SIDEWALK_LIFT } from '../dist/streetscape.js';

const read = name => JSON.parse(readFileSync(new URL('../dist/'+name,import.meta.url)));

test('the surveyed Mercer sidewalk reaches the doorway in both the ground lookup and mesh',async()=>{
  const idx=read('street-detail-index.json');
  const {grid}=await buildCell(read(idx.cells['0,-1'].url).surfaces,[],{census:[]});
  const front={x:187.627,z:-50.7,tx:-.538535,tz:.842603,nx:.842603,nz:.538535,width:7.46};
  const find=(x,z)=>grid.find(x,z),ground=(x,z)=>8-.01*z;
  const at=d=>[front.x+front.nx*d,front.z+front.nz*d];
  const patch=entrancePaving([front],front,find,ground);
  const p=patch.geometry.attributes.position;
  assert.ok(p.count>0);
  for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getY(i)-ground(p.getX(i),p.getZ(i))-SIDEWALK_LIFT)<.0001);
  for(let i=1;i<=40;i++){
    const point=at(.05*i);
    assert.ok(find(...point)?.raised||patch.grid.find(...point),'continuous raised surface at '+i);
  }
  assert.equal(patch.grid.find(...at(-.12)),null);
  assert.equal(patch.grid.find(...at(2.6)),null);
  const road=()=>({street:false,road:true});
  assert.equal(entrancePaving([front],front,road,ground).geometry,null);
  assert.equal(entrancePaving([front],front,()=>null,ground).geometry,null);
  patch.geometry.dispose();
});

test('the shopping block stays paved across neighbouring property lines, leaving recessed lots alone',async()=>{
  const idx=read('street-detail-index.json');
  const {grid}=await buildCell(read(idx.cells['0,-1'].url).surfaces,[],{census:[]});
  // At Mercer, the wall facing the hydrant is two metres behind the
  // sidewalk polygon. Only the first building has a registered business.
  const x=214.6752,z=-85.91485,nx=Math.sin(.99598936),nz=Math.cos(.99598936);
  const point=(a,b)=>[x+a*nz+b*nx,z-a*nx+b*nz];
  const buildings=[[12.90,-2.28,-3.81],[-2.28,-17.49,-3.81],[-17.49,-25.1,-4.91]].map(([a,b,d])=>({
    polygon:[point(a,d),point(b,d),point(b,-19),point(a,-19)]
  }));
  const [fx,fz]=point(1.2,-3.81);
  const front={x:fx,z:fz,width:7,nx,nz,tx:nz,tz:-nx};
  const find=(x,z)=>grid.find(x,z);
  const patch=entrancePaving([front],front,find,()=>8,indexFootprints(buildings));
  for(let i=-17;i<=11;i+=.25){
    for(const d of [-3.71,-3,-2.5,-2]){
      const p=point(i,d);
      assert.ok(find(...p)?.raised||patch.grid.find(...p),'a continuous walk at '+[i,d]);
    }
    assert.equal(patch.grid.find(...point(i,-3.97)),null);
  }
  assert.equal(patch.grid.find(...point(-20,-2.5)),null);
  patch.geometry.dispose();
});

test('SoHo stone follows the centreline on the surveyed Mercer roadbed, leaving intersections and Broadway alone', async () => {
  const surfaceIndex=read('street-detail-index.json'), roads=read('roads/0_-1.json').roads;
  const surfaces=read(surfaceIndex.cells['0,-1'].url).surfaces.filter(s=>s.kind==='roadbed');
  const at = (x,z) => surfaces.find(s=>insideIndexed(indexPolygon(s.polygon,s.holes),x,z));
  const mercer=roads.find(r=>r.id==='cscl:999');
  const street=at(191.69,-45.53);
  const junction=at(...mercer.points[1]);
  const broadway=at(270,-16);
  assert.equal(street.subtype,'roadbed');
  assert.equal(junction.subtype,'intersection');
  assert.equal(broadway.subtype,'roadbed');
  const build=async (s,lines=roads)=> (await buildCell([s],lines,{census:[]})).road;
  const bed=await build(street);
  assert.ok(bed.count>0);
  assert.equal(bed.extra.length,bed.count*4);
  const tx=bed.extra[0], tz=bed.extra[1];
  assert.ok(Math.abs(Math.hypot(tx,tz)-1)<1e-6);
  assert.equal(bed.extra[3],-mercer.width);
  const width=road=>road.extra.filter((_,i)=>i%4===3);
  assert.ok(width(await build(junction)).every(w=>w===0));
  assert.ok(width(await build(broadway)).every(w=>w>0));
  assert.ok(width(await build(street,[])).every(w=>w===0));
  assert.equal(roadFinish({...mercer,surface:'asphalt'},...mercer.points).width,mercer.width);
  assert.equal(roadFinish(mercer,[1,1],[1,1]),null);
});

test('a wheel shadow stays on its own level and a moving actor leaves no trace', () => {
  const contacts=new StreetContacts(), focus={x:0,y:9,z:0};
  const shader={uniforms:{},fragmentShader:'#include <opaque_fragment>'};
  bindStreetContacts(shader);
  const {uNycContact,uNycContactRect}=shader.uniforms;
  const car={x:0,y:8,z:0,angle:0};
  contacts.update(focus,{cars:[car]});
  const {data,width}=uNycContact.value.image, center=width/2, at=(x,z)=>((center+z)*width+center+x)*2;
  const i=at(0,0);
  assert.ok(data[i]>210);
  assert.ok(Math.abs((data[i+1]/data[i]-.5)*24+uNycContactRect.value.w-car.y)<.1);
  assert.ok(data[at(0,11)]>100 && data[at(11,0)]===0);
  contacts.update(focus,{cars:[{...car,angle:Math.PI/2}]});
  assert.ok(data[at(11,0)]>100 && data[at(0,11)]===0);
  const wheels={x:1,front:1.76,rear:-1.4};
  const identity={asset:{wheels}};
  contacts.update(focus,{cars:[{...car,identity}]});
  assert.ok(data[at(7,12)]>230 && data[at(7,7)]<150);
  contacts.update(focus,{cars:[{...car,identity,angle:Math.PI/2}]});
  assert.ok(data[at(12,7)]>230 && data[at(7,7)]<150);
  contacts.update(focus,{buses:[car]});
  assert.ok(data[at(8,-27)]>220 && data[at(8,19)]>220);
  assert.ok(data[at(0,36)]>55 && data[at(36,0)]===0);
  contacts.update(focus,{buses:[{...car,angle:Math.PI/2}]});
  assert.ok(data[at(-27,-8)]>220 && data[at(19,-8)]>220);
  assert.equal(data[at(0,36)],0);
  contacts.update(focus,{people:[{x:2,y:9,z:0},{x:0,y:9,z:0,gone:true}]});
  assert.equal(data[i],0);assert.ok(data[at(14,0)]>0);
  const walker={x:0,y:9,z:0};
  const heel=(actor,joint,p)=>{
    if(actor!==walker)return false;
    const up=joint==='ball_l';
    p.set(up?.35:-.35,9+(up?.26:.048),.12);
    return true;
  };
  contacts.update(focus,{people:[walker],posedJoint:heel});
  assert.ok(data[at(-3,0)]>177 && data[at(2,0)]<80);
  contacts.update(focus,{people:[walker]});
  assert.ok(data[at(-3,0)]<80);
  contacts.update(focus,{enabled:false});
  assert.equal(uNycContactRect.value.z,0);
  contacts.dispose();
  assert.equal(uNycContact.value,null);
});

test('a fully enclosed shop keeps its floor contacts and restores the street on the first open frame',()=>{
  const life=createStreetLife(),focus={x:0,y:9,z:0};
  const shader={uniforms:{},fragmentShader:'#include <opaque_fragment>'};
  bindStreetContacts(shader);
  const actor=x=>({x,y:9,z:0,heading:0});
  const guest=actor(3),staff=actor(-3),player={...actor(0),mode:'walk',angle:0};
  const room={visitors:new Set([guest]),actors:[staff],floor:9},other={actors:[actor(-6)],floor:9};
  const street={rooms:[room,other],people:[guest],cars:[{...actor(6),angle:0}],player};
  function at(x){
    const {data,width}=shader.uniforms.uNycContact.value.image;
    return data[2*((width/2)*width+width/2+x)];
  }
  for(const roomOnly of [null,room,null]){
    life.updateContacts(focus,{...street,roomOnly});
    for(const x of [-21,0,21])assert.ok(at(x)>0);
    for(const x of [-43,43])assert.equal(at(x)>0,!roomOnly);
  }
  life.updateContacts(focus,{...street,roomOnly:{privateRoom:true}});
  assert.ok(at(0)>0 && !at(-21) && !at(21));
  life.dispose();
});
