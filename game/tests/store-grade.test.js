import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import { FLAG, STYLES, STYLE_INDEX } from '../dist/facade.js';
import { gradeShell, gradedPanels, storeGrade } from '../dist/store-grade.js';
import { buildFacadeDepth, createFacadeDepth } from '../dist/facade-depth.js';

// Approximate the 33.44 m return of survey feature 492390, opposite the
// Brooklyn Bridge–City Hall entrance. The sidewalk rises above its anchor.
const wall = {x:-311,z:1302,tx:.6,tz:.8,from:7.39,to:40.83,length:33.44,
  wallLength:172.78,top:36,bottom:0,seed:169,type:STYLE_INDEX.postwar,height:36,flags:FLAG.SHOP};
const street = (x,z) => 9.68-(z-1302)*.059;
const near = (a,b) => assert.ok(Math.abs(a-b)<.0051, a+' ≠ '+b);

test('each shop sits on its own stretch of curb and rejoins the original window grid',()=>{
  for (const seed of [7,169]) {
    const w={...wall,seed};
    const plan=storeGrade(w,6.32,street);
    const style=STYLES[w.type];
    const {ground,offsets}=plan;
    let cursor=wall.from;
    assert.ok(offsets.length>=5);
    for (const {l,r,bottom,head,seal} of offsets) {
      near(l,cursor);
      assert.ok(r>l && head>bottom+2.95 && seal>=head);
      near((seal-ground)/style.floor,Math.round((seal-ground)/style.floor));
      const y=street(0,1302+(l-wall.from)*.8-.65*.6);
      assert.ok(Math.abs(bottom+6.32-y)<.08);
      cursor=r;
    }
    near(cursor,wall.to);
    assert.ok(offsets[0].bottom-offsets.at(-1).bottom>1.15);
    assert.equal(plan.join,Math.max(...offsets.map(v=>v.seal)));
    const panels=[];
    gradedPanels(plan,(l,r,b,t,d,pane,low=b,high=t)=>{
      assert.ok(r>l && t>b && low>=0 && high>low && high<655.35);
      panels.push({l,r,b,t,low});
    });
    for (const o of offsets) {
      let y=o.bottom;
      for (const panel of panels.filter(p=>o.l===p.l)) { near(panel.b,y);y=panel.t; }
      near(y,plan.join);
    }
  }
});

test('downhill displays stay on the sidewalk with unsigned texture coordinates and a continuous foundation',()=>{
  const grade=storeGrade(wall,6.32,()=>4.04);
  const entries=new Map([[17,{wall,grade,base:6.32}]]);
  const s=gradeShell(entries);
  const {position,normal,aFacade}=s.mesh.geometry.attributes;
  let feet=0;
  for(let i=0;i<position.count;i++) {
    assert.ok(aFacade.getY(i)<=wall.top*100);
    if(aFacade.getY(i)===0) {near(position.getY(i),4.02);feet++;}
    near(normal.getX(i),wall.tz);
    near(normal.getZ(i),-wall.tx);
  }
  assert.equal(feet,grade.offsets.length*2);
  const indices=s.mesh.geometry.index.array.slice();
  assert.equal(s.show(5,false),false);
  s.show(17,false);
  assert.equal(new Set(s.mesh.geometry.index.array).size,1);
  s.show(17,true);
  assert.deepEqual(s.mesh.geometry.index.array,indices);
  s.dispose();
});

test('close-up recessed windows start above the refitted signs and match the street view',()=>{
  const grade=storeGrade(wall,6.32,street);
  const cube=new THREE.BoxGeometry();
  const detail=buildFacadeDepth({...wall,grade},undefined,undefined,cube);
  const {position,aFacade,aStyle}=detail.frame.children[0].geometry.attributes;
  let recessed=0,feet=0;
  for(let i=0;i<position.count;i++) {
    if((aStyle.getW(i)*255 & (FLAG.INSET | FLAG.BLANK))===FLAG.INSET) {assert.ok(position.getY(i)>grade.join);recessed++;}
    if(aFacade.getY(i)===0) {
      assert.ok(grade.offsets.some(o=>Math.abs(position.getY(i)-o.bottom)<.005));feet++;
    }
  }
  assert.ok(recessed>0 && feet===grade.offsets.length*2);
  detail.dispose();cube.dispose();
});

test('flat streets, roofs, invalid samples and non-shopfronts keep their survey geometry',()=>{
  for(const v of [NaN,undefined,6.32,6.49,6.09])assert.equal(storeGrade(wall,6.32,()=>v),null);
  for(const patch of [{height:0},{bottom:4},{flags:0},{top:3.2}])assert.equal(storeGrade({...wall,...patch},6.32,street),null);
});

test('streaming, level of detail and terrain revisions never leave duplicate or missing walls',()=>{
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, 0,21,0, 14,21,0, 0,0,0, 14,21,0, 14,0,0],3));
  const mesh=new THREE.Mesh(geometry);
  const flags=FLAG.SHOP*16777216+12*65536+STYLE_INDEX.postwar*256+45;
  const record={mesh,node:{id:7,x:7,z:0,radius:14,children:[]},bytes:0,
    anchors:[{fronts:new Uint32Array([0,16,1400<<16,1400,flags]),elevation:0}]};
  const lookup=new Map([[7,record]]), eye={x:7,z:-75};
  const depth=createFacadeDepth(mesh.material,mesh.material,()=>2);
  const update=(z,on=true)=>depth.update(lookup,{...eye,z},on);
  const shell=()=>mesh.getObjectByName('Street-level storefronts');
  const detail=()=>mesh.getObjectByName('Modeled facade');
  update(-75);
  const first=shell();
  assert.ok(first && !detail());
  assert.equal(new Set(geometry.index.array).size,1);
  update(-12);
  assert.ok(detail());
  assert.equal(new Set(shell().geometry.index.array).size,1);
  depth.reanchor(()=>2);
  update(-12);
  assert.equal(shell(),first);
  update(-76);
  assert.ok(!detail() && new Set(shell().geometry.index.array).size>1);
  depth.reanchor(()=>-2);
  update(-10);
  assert.ok(detail() && shell()!==first);
  depth.reanchor(()=>0);
  update(-10);
  assert.ok(detail() && !shell());
  update(-55);
  assert.deepEqual([...geometry.index.array],[0,1,2,3,4,5]);
  depth.reanchor(()=>2);
  update(-10);update(-10,false);
  assert.equal(mesh.children.length,0);
  assert.deepEqual([...geometry.index.array],[0,1,2,3,4,5]);
  update(-10);depth.forget(record);
  assert.equal(mesh.children.length,0);
  assert.deepEqual([...geometry.index.array],[0,1,2,3,4,5]);
  depth.dispose();geometry.dispose();mesh.material.dispose();
});
