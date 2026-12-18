import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {createRig} from '../dist/body.js';
import {writeMovements} from '../dist/body-moves.js';
import {servingGeometry} from '../dist/serving-models.js';
import {Group,Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {droppedSetting} from '../dist/spill-model.js';
import {cleaningStroke} from '../dist/spill-motion.js';
import {fitCleanup} from '../dist/cleanup-pose.js';

const plan={tx:1,tz:0,nx:0,nz:-1,x:3,z:2,width:7,depth:8,things:[]};

test('a dropped tray sheds food, liquid and shards independently and frees every instance on cleanup',()=>{
  const parent=new Group();parent.position.y=11;
  const plate=servingGeometry('plate-ramen');
  const n=plate.attributes.position.count;
  let released=0,disposed=0;
  plate.addEventListener('dispose',()=>released++);
  const spill={x:3,y:11,z:4,a:0,b:2,age:0,stage:'fall',source:{x:3,z:3.45,heading:.6,height:1.78},
    wet:true,items:[
      {key:'serviceTray',origin:{x:3.18,y:12.05,z:3.74}},
      {key:'plate-ramen',full:true,wet:true,material:'ceramic'},
      {key:'drink-red-wine@0',drink:true,material:'glass'},
      {key:'cup',drink:true,full:true,wet:true}
    ]};
  const art=droppedSetting(plan,spill),part=name=>art.group.getObjectByName(name);
  parent.add(art.group);
  try{
    art.update();
    const tray=part('serviceTray');
    assert.deepEqual(tray.getWorldPosition(new Vector3()).toArray(),[3.18,12.05,3.74]);
    assert.ok(tray.visible && part('plate-ramen').visible);
    assert.deepEqual(tray.children.map(m=>m.geometry.type),['CylinderGeometry','TorusGeometry']);
    assert.ok(!part('Spilled food').visible && !part('Broken crockery').visible);
    assert.ok(spill.impact>.35 && spill.impact<.55);
    spill.age=.31;art.update();
    assert.ok(tray.position.y<12 && tray.position.y>11.45);
    spill.age=1.12;art.update();
    assert.ok(!part('plate-ramen').visible && !part('drink-red-wine@0').visible);
    const meal=part('Spilled food');
    assert.ok(meal.visible && meal.geometry.attributes.position.count<n);
    const ground=meal.getWorldPosition(new Vector3()).y;
    assert.ok(ground>=11 && ground<11.04);
    for(const k of ['Glass splinters','Broken crockery','cup','Spilled drink','serviceTray'])assert.ok(part(k).visible,k);
    let instances=0;
    art.group.traverse(p=>{
      if(!p.isInstancedMesh)return;
      assert.ok(p.instanceMatrix.array.every(Number.isFinite));
      p.addEventListener('dispose',()=>disposed++);
      instances++;
    });
    assert.equal(instances,4);
    spill.worker={x:3,z:3.45,heading:0};
    spill.stage='sweep';spill.progress=.92;art.update();
    spill.stage='wipe';spill.progress=.01;art.update();
    assert.ok(part('Spilled drink').visible);
    assert.ok(!part('Glass splinters').visible && !tray.visible && !meal.visible);
    spill.stage='rise';art.update();
    assert.equal(art.group.children.filter(m=>m.visible).length,0);
  }finally{art.dispose();assert.equal(parent.children.length,0);}
  assert.equal(disposed,4);
  assert.equal(released,0);
  assert.equal(plate.attributes.position.count,n);
});

test('the brush, pan and cleaning pad meet the floor across server heights, reaches and headings',()=>{
  const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
  const data=readFileSync(new URL('../dist/motion.bin',import.meta.url));
  const motion=writeMovements(createMotion(meta,new Int16Array(data.buffer,data.byteOffset,data.byteLength/2)));
  for(const height of [1.54,1.76,1.94])for(const scale of [.96,1.04])for(const gap of [.35,.54,.78]){
    const rig=createRig(meta,{height}),heading=height*4;
    const matrix=new Matrix4().makeRotationY(heading).scale(new Vector3(scale,scale,scale)).setPosition(346,11.8,133);
    const worker={x:346,y:11.8,z:133,heading};
    for(const stage of ['sweep','wipe'])for(let j=0;j<=32;j++){
      const spill={worker,x:346+Math.sin(heading)*gap,z:133+Math.cos(heading)*gap,stage,progress:j/32};
      const pose=fitPose(motion,rig,motion.sample('kneel',j/32));
      const tools=new Map();
      fitCleanup(rig,pose,spill,matrix,{add:(kind,p)=>tools.set(kind,p)});
      const {pan,brush}=cleaningStroke(spill);
      for(const [kind,p] of tools){
        const mark=kind==='prepDustpan'?pan:brush;
        const h=kind==='prepDustpan'?.174:kind==='prepWiper'?.20:.188+brush.h;
        const aim=new Vector3(mark.x,h,mark.z).divideScalar(scale).applyMatrix4(matrix);
        assert.ok(p.distanceTo(aim)<.012,kind+' at '+height+' m is '+p.distanceTo(aim)+' m off');
      }
      assert.equal(tools.size,stage==='sweep'?2:1);
    }
  }
});
