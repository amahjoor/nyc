import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from '../dist/vendor/three.module.min.js';
import {createTireTracks} from '../dist/tire-tracks.js';

const car=()=>({id:1,x:5,y:4,z:17,angle:0,frontSkid:0,rearSkid:1,skid:1,
  front:{x:-.85,z:1.21},rear:{x:-.85,z:-1.39},
  wheelHeights:[3.9,4.1,4.05,4.25],supported:[true,true,true,true]});
const close=(x,y)=>assert.ok(Math.abs(x-y)<.0001,x+' and '+y);

test('tire marks follow each supporting wheel around a bend and join at identical endpoints',()=>{
  const c=car(),tracks=createTireTracks(),g=tracks.mesh.geometry;
  const {position:p,tread:t}=g.attributes;
  tracks.update(.016,[c]);
  assert.equal(tracks.mesh.visible,false);
  c.z+=.25;tracks.update(.016,[c]);
  assert.equal(g.drawRange.count,12);
  close((p.getX(0)+p.getX(1))*.5,5-.85);
  close((p.getX(4)+p.getX(5))*.5,5+.85);
  close(p.getZ(0),17-1.39);
  close(p.getY(0),3.918);close(p.getY(4),4.068);
  assert.ok(t.getW(2)>t.getW(0));
  c.z+=.23;c.angle=.027;tracks.update(.016,[c]);
  assert.equal(g.drawRange.count,24);
  for(const [start,end] of [[8,2],[9,3],[12,6],[13,7]]){
    assert.deepEqual(p.array.slice(start*3,start*3+3),p.array.slice(end*3,end*3+3));
    assert.deepEqual(t.array.slice(start*4,start*4+4),t.array.slice(end*4,end*4+4));
  }
  tracks.dispose();
});

test('marks break at a lift, a pause in slip, a jump across the map and a change of deck',()=>{
  const c=car(),tracks=createTireTracks(),g=tracks.mesh.geometry;
  const step=()=>{c.z+=.3;tracks.update(.02,[c]);};
  c.rearSkid=0;c.frontSkid=.7;c.supported[1]=false;
  step();step();
  assert.equal(g.drawRange.count,6);
  close(g.attributes.position.getZ(0),17.3+1.21);
  close(g.attributes.position.getY(0),4.268);
  c.supported[3]=false;step();
  c.supported[1]=c.supported[3]=true;step();
  c.skid=0;step();c.skid=1;step();
  c.z+=50;step();c.transportId='bridge';step();
  tracks.update(0,[]);
  assert.equal(g.drawRange.count,6);
  step();assert.equal(g.drawRange.count,18);
  tracks.dispose();
});

test('wet tracks are lighter, reuse a bounded buffer, fade and release after leaving the scene',()=>{
  const scene=new Scene(),tracks=createTireTracks(scene,5),g=tracks.mesh.geometry,c=car();
  const {tread}=g.attributes;
  const step=(wet=0)=>{c.z+=.2;tracks.update(.025,[c],wet);};
  step();step();step(1);
  assert.ok(tread.getW(2)>4*tread.getW(10));
  for(let i=0;i<100;i++)step();
  assert.equal(g.drawRange.count,5*6);assert.equal(tread.count,5*4);
  assert.ok(tracks.mesh.visible);
  tracks.update(0,[]);assert.ok(tracks.mesh.visible);
  tracks.update(42,[]);assert.equal(g.drawRange.count,0);assert.equal(tracks.mesh.visible,false);
  step();step();
  assert.equal(g.drawRange.count,12);
  tracks.dispose();assert.equal(scene.children.length,0);
});
