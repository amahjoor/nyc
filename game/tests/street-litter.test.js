import test from 'node:test';
import assert from 'node:assert/strict';
import {createStreetLitter} from '../dist/street-litter.js';
import {indexKerbs} from '../dist/street-props.js';
import {buildCell,roadElevation,ROAD_LIFT} from '../dist/streetscape.js';
import {Scene} from '../dist/vendor/three.module.min.js';

test('thin objects ride the actual tilted road triangle between terrain samples',async()=>{
  const polygon=[[0,0],[5,0],[5,5],[0,5]];
  const ground=(x,z)=>3+x*.015+z*.02+(x>1&&x<4?.026:0);
  const {grid}=await buildCell([{id:'slope',kind:'roadbed',polygon}],[],{heightAt:ground});
  for(const [x,z] of [[.1,.15],[2,2],[2.5,2.5],[4.6,.31],[3.7,2.3]]){
    const y=roadElevation(grid.find(x,z),x,z);
    // The drape subdivides the long diagonal at (2.5,2.5). The raised
    // midpoint influences all four triangles and fades to their edges.
    const rise=.026*Math.min(x,z,5-x,5-z)/2.5;
    assert.ok(Math.abs(y-3-x*.015-z*.02-ROAD_LIFT-rise)<1e-6);
  }
  assert.equal(roadElevation(grid.find(2,2),5.1,2),null);
  assert.equal(roadElevation(null,0,0),null);
});

test('light paper and rolling cans respond to nearby traffic, persist on a kerb refresh and stay out of voids',()=>{
  const scene=new Scene(), street=createStreetLitter({scene});
  const kerbs=()=>indexKerbs([{points:[[-94,0],[94,0]],normals:[[0,1]]}]);
  const focus={x:0,z:0}, surface=(x,z)=>z>.07&&x<65?3+.007*x:null;
  let index=kerbs();
  const frame=(cars=[])=>street.update(1/30,focus,index,surface,cars);
  frame();
  assert.equal(street.mesh.children.length,6);
  for(const mesh of street.mesh.children){
    assert.ok(mesh.count>0 && mesh.geometry.attributes.position.count>6);
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
  }
  const can=street.pieces.find(p=>p.kind[0]===3);
  const paper=street.pieces.find(p=>p.kind[0]===0);
  const cars=[can,paper].map(p=>({x:p.x+2,y:p.y,z:p.z,angle:Math.PI/2,speed:11}));
  frame(cars.map(c=>({...c,y:13})));
  assert.equal(paper.x,paper.originX);
  frame(cars);
  assert.ok(can.x>can.originX && paper.x>paper.originX && paper.lift>can.lift);
  assert.notEqual(can.roll,0);
  for(let i=0;i<150;i++)frame();
  assert.equal(can.lift,0);
  const x=can.x;
  index=kerbs();frame();
  assert.ok(street.pieces.includes(can) && can.x===x);
  assert.ok(street.pieces.every(p=>p.y===surface(p.x,p.z)));
  street.update(0,focus,index,surface,[],false);
  assert.equal(street.mesh.visible,false);
  street.dispose();
  assert.equal(scene.children.length,0);
});
