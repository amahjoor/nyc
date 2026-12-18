import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {roomProps} from '../dist/room-props.js';
import {trainingMachines} from '../dist/training-machines.js';
import {trainingSpot} from '../dist/training-stations.js';
import {showWorkout} from '../dist/training-gear.js';
import {Float32BufferAttribute,BufferGeometry,Group,Vector3} from '../dist/vendor/three.module.min.js';
import {limbFit} from '../dist/limb-fit.js';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {createHuman} from '../dist/human.js';
import {DEFAULT_PERSON} from '../dist/human-designs.js';
const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));
const binary=name=>Uint8Array.from(read(name)).buffer;
const meta=JSON.parse(read('motion.json'));
const motion=writeMovements(createMotion(meta,new Int16Array(binary('motion.bin'))));
const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),binary('human/parts.bin'),meta,name=>binary('human/'+name+'.bin'));
import {fitWorkout} from '../dist/workout-motion.js';
import {drills,STATIONS} from '../dist/training-stations.js';

const build=(options={})=>human.build({...DEFAULT_PERSON,...options},{skinOnly:true}).rig;
const sizes={weightBench:[1.53,.67],spinBike:[1.15,1.17],barbellRack:[1.42,2.3],exerciseMat:[1.87,.14],
  reformer:[2.06,.72],cableStation:[1.05,2.23],heavyBag:[.64,3.065]};

function start(drill,phase,blend=1){
  const shape=Object.keys(STATIONS).find(s=>STATIONS[s].drills.includes(drill));
  const [d,h]=sizes[shape]||[1,1];
  const machine={shape,d,h,a:1,b:4,w:1.8,color:'#252628',face:[0,-1],more:{accent:'#b8a561'}};
  return {drill,machine,phase,blend,round:0,load:drill.load};
}
const resting=rig=>fitPose(motion,rig,motion.sample('idle',.37));

test('drives and returns reach both targets with character-specific arms, legs and hand spans',()=>{
  for(let i=0;i<14;i++){
    const rig=build({height:1.10+i*.08,age:i%3===0?8:35,sex:i%2,weight:i%3-1,muscle:i%4===0?1:0});
    for(const drill of drills)for(const phase of [0,.231,.36,.557,.81,1]){
      const pose=resting(rig);
      const a=start(drill,phase);
      const frame=fitWorkout(rig,pose,a);
      if(a.machine.shape==='treadmill'){assert.equal(frame,null);continue;}
      assert.equal(frame.handles.length,2);
      assert.equal(frame.feet.length,2);
      for(const t of [...frame.handles,...frame.feet])
        assert.ok(t.actual.distanceTo(t.goal)<.0005,drill.id+' at '+phase+' with height '+rig.height);
      for(const q of pose.q)assert.ok(Math.abs(Math.hypot(...q)-1)<.0001,drill.id);
    }
  }
});

function machineMesh(a,hand){
  const r={tx:.6,tz:.8,nx:-.8*hand,nz:.6*hand,x:100,z:-153};
  const floor=13.45,group=new Group();
  const vertices=[],props=roomProps(r,floor,vertices,[]);
  props.draw(a.machine);
  const geometry=new BufferGeometry();
  const position=new Float32BufferAttribute(vertices,3);
  geometry.setAttribute('position',position);
  const update=trainingMachines(r,geometry,floor,props.moving);
  group.userData.train=update;
  a.view={group,plan:r,floor};
  a.spot=trainingSpot(r,a.machine);
  return {position,parts:props.moving,floor,update};
}

test('machines animate only the occupied parts and restore them exactly on interruption',()=>{
  const rig=build();
  for(const drill of drills){
    const a=start(drill,.377);
    const {parts,position,update}=machineMesh(a,1);
    const rest=position.array.slice();
    if(!parts.length)continue;
    for(let n=0;n<7;n++){
      a.phase+=.01;
      update(a,fitWorkout(rig,resting(rig),a));
    }
    assert.equal(position.updateRanges.length,parts.length);
    assert.ok(position.array.every(Number.isFinite));
    if(!['pull','bridge'].includes(drill.id))assert.ok(position.array.some((x,i)=>x!==rest[i]),drill.id);
    update(null);
    assert.deepEqual(position.array,rest,drill.id);
  }
});

test('pedal spacing and side stay matched to the shoes in mirrored and rotated rooms',()=>{
  const rig=build();
  for(const hand of [-1,1]){
    const a=start(drills.find(d=>d.id==='ride'),0);
    const {parts,position,update,floor}=machineMesh(a,hand);
    for(const t of [0,.071,.125,.222,.356,.445]){
      a.phase=t;
      const m=fitWorkout(rig,resting(rig),a);
      update(a,m);
      for(const {name,side,start,end} of parts){
        if(name!=='pedal')continue;
        const center=new Vector3();
        for(let i=start;i<end;i+=3)center.add(new Vector3().fromArray(position.array,i));
        center.multiplyScalar(3/(end-start));
        const s=side*hand;
        const goal=m.feet.find(t=>t.s===s).goal;
        const left=Math.cos(a.spot.angle),front=Math.sin(a.spot.angle);
        const dx=center.x-(100+.6*a.spot.a+.8*hand*a.spot.b);
        const dz=center.z-(-153+.8*a.spot.a-.6*hand*a.spot.b);
        assert.ok(Math.abs(center.y-floor-.355-.15*s*Math.cos(m.crank))<.0001);
        assert.ok(Math.abs(dx*left-dz*front-.144*s)<.0001);
        assert.ok(Math.abs(dx*front+dz*left-(a.machine.d*.2-.12+.15*s*Math.sin(m.crank)))<.0001);
        assert.ok(goal.y>center.y-floor && goal.y<center.y-floor+.17);
      }
    }
  }
});

test('handheld weights, boxing gloves and pulley lines are released along with their geometry',()=>{
  const body={mesh:new Group(),rig:build()};
  for(const id of ['jab','row','curl','fly']){
    const a=start(drills.find(d=>d.id===id),.427);
    machineMesh(a,1);
    const pose=resting(body.rig);
    showWorkout(body,pose,a,3);
    const {grips,root}=body.trainingKit;
    assert.equal(grips.length,2);
    const {frame}=limbFit(body.rig,pose);
    for(const [i,g] of grips.entries()){
      const wrist=frame(body.rig.index.get(i===0?'hand_l':'hand_r')).p;
      assert.ok(g.bit.position.distanceTo(wrist)<.135);
      if(id==='row')assert.ok(g.cord.scale.y>0);
    }
    let disposed=0,expected=0;
    root.traverse(o=>{
      if(!o.geometry)return;
      expected++;o.geometry.addEventListener('dispose',()=>disposed++);
    });
    a.cleanup();
    assert.equal(disposed,expected);
    assert.equal(body.mesh.children.length,0);
    assert.ok(!body.trainingKit && !a.cleanup);
  }
});

test('returning one set leaves equipment on the neighbouring station exactly as it is',()=>{
  const rig=build(),r={tx:1,tz:0,nx:0,nz:1,x:500,z:-356};
  const bike=start(drills.find(d=>d.id==='ride'),.087);
  const press=start(drills.find(d=>d.id==='squat'),.39);
  press.machine.a=-2;
  const vertices=[],props=roomProps(r,0,vertices,[]);
  for(const a of [bike,press]){
    props.draw(a.machine);
    a.spot=trainingSpot(r,a.machine);
  }
  const g=new BufferGeometry(),pos=new Float32BufferAttribute(vertices,3);
  const update=trainingMachines(r,g.setAttribute('position',pos),0,props.moving);
  const raw=pos.array.slice();
  const active=a=>fitWorkout(rig,resting(rig),a);
  update(bike,active(bike),bike);
  const cycling=pos.array.slice();
  update(press,active(press));
  assert.notDeepEqual(pos.array,cycling);
  update(null);
  assert.deepEqual(pos.array,cycling);
  // A new occupant may already own the bike when last frame's
  // attachment is retired. Releasing the former owner must be safe.
  bike.phase=.21;
  update(bike,active(bike));
  const riding=pos.array.slice();
  update(null,null,bike);
  assert.deepEqual(pos.array,riding);
  update(null);
  assert.deepEqual(pos.array,raw);
});
