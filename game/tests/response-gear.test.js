import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Box3} from '../dist/vendor/three.module.min.js';
import {gearDisplay,gearFor,gearRows} from '../dist/response-gear.js';
import {HALF,COMPACT_HALF,NARROW_HALF,STREET_HALF,litterHeight,stepLitter,frameGrip} from '../dist/stretcher.js';
import {validResponseGear} from '../dist/shared-scene.js';

const player={x:1,z:1},patient={look:{member:6,height:1.74}};
const transport=(half,unit)=>({
  people:[],unit,time:1.23,phase:'carrying',car:{id:'van',x:0,y:5,z:10,angle:0},patient,
  frame:{x:0,z:5,y:5,angle:.1,half,lift:1,tilt:.098}
});

test('every carrier has a physical frame before loading, a continuous payload and a van handoff',()=>{
  for(const half of [HALF,COMPACT_HALF,NARROW_HALF])for(const unit of ['recovery','medical']){
    const team=transport(half,unit),rows=extras=>gearRows([team],player,extras);
    const extras=[],first=rows(extras)[0];
    assert.equal(extras.length,0);
    assert.ok(first && gearFor(first[1]));
    team.frame.loaded=true;
    const occupied=rows(extras)[0],model=gearFor(occupied[1]),box=new Box3().setFromObject(model);
    assert.ok(box.min.x<-.16 && box.max.x>.16 && box.max.x<.31);
    assert.ok(box.min.z>-half && box.max.z<half);
    if(unit==='medical'){
      assert.equal(extras[0].look,patient.look);
      assert.equal(extras[0].clip,half===HALF?'stretcherRest':'slingRest');
      assert.equal(extras[0].frameTilt,occupied[6]);
    }else{
      assert.notEqual(occupied[1],first[1]);
      assert.equal(extras.length,0);
      assert.ok(box.max.y>.32);
    }
    team.frame.load=.65;
    const carrying=[],mid=rows(carrying)[0];
    assert.ok(mid[4]>occupied[4] && mid[4]<team.car.z);
    if(unit==='medical'){
      assert.equal(carrying[0],extras[0]);
      assert.equal(carrying[0].z,mid[4]);
    }
    team.frame.load=1;
    assert.deepEqual(rows([]),[]);
  }
});
test('the same field equipment tracks the task, leaves with its owner and never draws duplicate models',()=>{
  const field=new Group(),show=gearDisplay(field);
  const teams=[{phase:'examining',people:['notes','photograph','treat'].map((task,i)=>({
    id:'c'+i,task,x:i,y:2,z:0,heading:Math.PI,time:1
  }))}];
  const showTeam=()=>show(gearRows(teams,player,[]));
  showTeam();const m=field.getObjectByName('camera');
  assert.equal(field.children.length,2);
  assert.ok(m.position.z<0 && m.position.y>3.4);
  teams[0].people[1].x=2.76;
  showTeam();assert.equal(m.position.x,2.76);
  assert.equal(field.children.length,2);
  teams[0].people[1].task='evidence';
  teams[0].people[0].task='treat';showTeam();
  assert.equal(m.parent,null);
  assert.ok(field.getObjectByName('marker') && field.getObjectByName('medicalKit'));
  teams[0].phase='returning';showTeam();
  assert.equal(field.children.length,0);
  assert.equal(gearFor('__proto__'),null);
});

test('the stair chair stays above the floor and extends its rails smoothly on the pavement',()=>{
  const team=transport(NARROW_HALF,'medical'),f=team.frame,field=new Group(),draw=gearDisplay(field);
  f.lift=0;f.tilt=0;
  const base=gearFor('chair'),box=new Box3().setFromObject(base);
  assert.ok(box.min.y+litterHeight(f)>0);
  f.lift=1;
  const path=[{...f,half:STREET_HALF}];
  let previous=0;
  for(let i=0;i<60 && path.length;i++){
    stepLitter(f,path,1/60);
    const rows=gearRows([team],player,[]);
    assert.ok(validResponseGear(rows));
    draw(rows);
    const dz=field.getObjectByName('rail1').position.z;
    assert.equal(field.getObjectByName('rail-1').position.z,-dz);
    assert.ok(dz>previous && dz-previous<.011);
    assert.ok(Math.abs(NARROW_HALF-.157+dz-f.half+frameGrip(f).forward)<1e-5);
    previous=dz;
  }
  assert.ok(previous>.2);
  assert.equal(f.half,STREET_HALF);
  assert.equal(path.length,0);
});
