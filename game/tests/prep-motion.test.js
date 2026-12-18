import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {createRig,qrot} from '../dist/body.js';
import {limbFit} from '../dist/limb-fit.js';
import {prepHands,fitPrepHands,techniques} from '../dist/prep-motion.js';
import {prepTool} from '../dist/prep-tools.js';
import {lidProfile,lidContact} from '../dist/drink-profile.js';
import {pinchOffset} from '../dist/hand-poses.js';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {planRoom} from '../dist/interiors.js';
import {roomPoint} from '../dist/room.js';
import {workSteps} from '../dist/kitchen-line.js';
import {recipeFor} from '../dist/recipes.js';
import {isServing} from '../dist/serving-models.js';

const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
const bytes=readFileSync(new URL('../dist/motion.bin',import.meta.url));
const motion=createMotion(meta,new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2));

test('menu items select the actual working sequence even on a shared fixture',()=>{
  const actions=(item,kind)=>recipeFor(item,kind).flatMap(step=>step.actions);
  assert.deepEqual(actions('Latte','coffee'),['dose','tamp','lock','extract','steam','milkArt']);
  assert.deepEqual(actions('Stout','pub'),['tap','settle','topOff']);
  assert.deepEqual(actions('Beer','thai'),['open']);
  assert.deepEqual(actions('Martini','bar'),['barStir','strain','garnish']);
  assert.deepEqual(actions('sushi'),['spread','place','roll','slice','place']);
});

test('the juice press stays under the pusher across both service sides and staff heights',()=>{
  const faces=new Set();
  for(const width of [4.3,7])for(const skew of [-.54,.54])for(const tx of [-1,1]){
    const x=2,z=-11;
    const room=planRoom({x,z,tx,tz:0,nx:0,nz:1,width,skew,place:{kind:'sandwiches',name:'Chopt',x,z}});
    const device=room.things.find(t=>t.shape==='blenders');
    const {u,v,lip}=device.more.chute,[fa,fb]=device.face;
    faces.add(fb);
    const [X,Z]=roomPoint(room,device.a+fb*u+fa*v,device.b-fa*u+fb*v);
    const spot=room.staff.find(s=>s.checkout);
    const [a,b]=roomPoint(room,spot.a,spot.b),actor={x:a,z:b,y:0,spot};
    const visit={view:{floor:0,plan:room},room};
    let fed=false,poured=false;
    for(const task of workSteps(visit,actor,{name:'Green juice'})){
      if(fed)assert.ok(!task.point,'the pour uses the pressing stance');
      if(task.point)[actor.x,actor.z]=roomPoint(room,task.point.a,task.point.b);
      const work=actor.preparation;
      if(work?.action==='pour'){
        const yaw=Math.atan2(work.x-actor.x,work.z-actor.z);
        const mat=new Matrix4().makeRotationY(yaw).setPosition(actor.x,0,actor.z);
        const rig=createRig(meta,{height:1.51});
        for(const p of [.16,.51,.91]){
          task.time=(1-p)*work.duration;
          const pose=fitPose(motion,rig,motion.sample('idle',p));
          const tools=fitPrepHands(rig,pose,work,mat);
          const jug=tools.find(t=>t.tool==='prepJug'),cup=tools.find(t=>t.tool.startsWith('drink'));
          for(const t of [jug,cup])assert.ok(Math.hypot(t.point.x-X,t.point.z-Z)>.17);
        }
        poured=true;
      }
      if(!work?.chute)continue;
      fed=true;
      const yaw=Math.atan2(work.x-actor.x,work.z-actor.z);
      const mat=new Matrix4().makeRotationY(yaw).setPosition(actor.x,0,actor.z);
      for(const height of [1.51,1.89]){
        const rig=createRig(meta,{height});
        for(const p of [.055,.257,.5,.887]){
          task.time=(1-p)*work.duration;
          const pose=fitPose(motion,rig,motion.sample('idle',p));
          const tool=fitPrepHands(rig,pose,work,mat).find(v=>v.tool==='prepPusher');
          const tip=new Vector3(0,-.094,0).applyQuaternion(tool.rotation).add(tool.point);
          const y=device.y+lip-.012-.065*Math.sin(p*Math.PI);
          assert.ok(Math.hypot(X-tip.x,Z-tip.z,y-tip.y)<.005);
        }
      }
    }
    assert.ok(fed && poured);
  }
  assert.equal(faces.size,2);
});

test('a scoop leaves the cold well in the dipper and stays on the cone or in the moving cup',()=>{
  const world=new Matrix4().makeRotationY(2.134).setPosition(13,4,999);
  for(const height of [1.51,1.72,1.92])for(const gap of [.395,.493,.57,.668]){
    const rig=createRig(meta,{height});
    const at=new Vector3(0,1.204,gap).applyMatrix4(world);
    for(const frozen of ['cone','ice-cream-cup']){
      const work={action:'scoop',station:'gelatoWell',frozen,task:{},duration:4,ware:'cup',x:at.x,y:at.y,z:at.z};
      const cone=frozen==='cone';
      const frame=p=>{
        work.task.time=work.duration*(1-p);
        const pose=fitPose(motion,rig,motion.sample('idle',.1));
        const props=fitPrepHands(rig,pose,work,world);
        for(const side of ['l','r']){
          const j=rig.index.get('hand_'+side),q=rig.bones[j].q;
          const angle=Math.abs(pose.q[j].reduce((a,n,k)=>a+n*q[k],0));
          assert.ok(angle>Math.cos(Math.PI/6),'wrist bend < 60 degrees');
        }
        return props;
      };
      for(let i=0;i<(cone?1:2);i++){
        const sample=p=>frame(cone?p:(i+p)/2);
        assert.equal(sample(.183).length,2+i);
        for(const p of [.32,.55,.66,.69,.85]){
          const [cup,tool,...balls]=sample(p);
          assert.equal(cup.tool,cone?'prepWaffle':'prepIceCup');
          assert.equal(tool.tool,'prepDipper');
          assert.equal(balls.length,i+1);
          assert.equal(balls[i].tool,i?'prepBerry':'prepVanilla');
          const rim=x=>new Vector3(x,cone?.073:.052,0).applyQuaternion(cup.rotation).add(cup.point);
          const bowl=new Vector3(0,-.127,0).applyQuaternion(tool.rotation).add(tool.point);
          const target=rim(cone?0:i?.021:-.016);
          if(i)assert.ok(balls[0].point.distanceTo(rim(-.016))<.001);
          if(p<.6)assert.ok(balls[i].point.distanceTo(bowl)<.001);
          if(p>.65&&p<.705)assert.ok(bowl.distanceTo(target)<.01);
          if(p>.8)assert.ok(balls[i].point.distanceTo(target)<.001);
        }
      }
      if(cone){
        work.duration=3;work.scoopTime={elapsed:0,duration:5};
        const end=frame(1);
        work.duration=2;work.scoopTime.elapsed=3;
        const next=frame(0);
        for(let i=0;i<3;i++)assert.ok(end[i].point.distanceTo(next[i].point)<.002);
      }
    }
  }
});

test('a short server can dip both flavours on either side of a skewed shop without a jump between pans',()=>{
  const sides=new Set();
  for(const x of [1,2,3,4,5,13])for(const skew of [-.54,.54])for(const tx of [1,-1]){
    const z=-11;
    const room=planRoom({x,z,tx,tz:0,nx:0,nz:1,width:5.46,skew,
      place:{kind:'icecream',name:'Soda Fountain',x,z}},(_,b)=>b>=z-9);
    const spot=room.staff.find(s=>s.role==='cook');
    const [a,b]=roomPoint(room,spot.a,spot.b),actor={x:a,z:b,y:0,spot};
    const v={view:{floor:0,plan:room},room};
    let dipped=false;
    for(const task of workSteps(v,actor,{name:'Two scoops in a cup'})){
      if(task.point)[actor.x,actor.z]=roomPoint(room,task.point.a,task.point.b);
      const work=actor.preparation;
      if(!work)continue;
      assert.equal(work.frozen,'ice-cream-cup');
      sides.add(room.finish.bar.face[0]);
      const rig=createRig(meta,{height:1.51});
      const yaw=Math.atan2(work.x-actor.x,work.z-actor.z);
      const mat=new Matrix4().makeRotationY(yaw).setPosition(actor.x,0,actor.z);
      function bowl(p){
        task.time=(1-p)*work.duration;
        const pose=fitPose(motion,rig,motion.sample('idle',.1));
        const tool=fitPrepHands(rig,pose,work,mat)[1];
        return new Vector3(0,-.127,0).applyQuaternion(tool.rotation).add(tool.point);
      }
      const pans=room.things.find(t=>t.shape==='gelatoWell').more.pans;
      for(const [k,flavour] of ['vanilla','berry'].entries()){
        const pan=pans.find(t=>t.flavor===flavour);
        const [u,w]=roomPoint(room,pan.a,pan.b);
        assert.ok(bowl((k+.278)/2).distanceTo(new Vector3(u,work.y+.016,w))<.052);
      }
      assert.ok(bowl(.498).distanceTo(bowl(.502))<.027);
      dipped=true;
    }
    assert.ok(dipped && !actor.preparation);
  }
  assert.equal(sides.size,2);
});

test('the barista keeps a level open cup under the moving film press without folding a wrist backward',()=>{
  const mesh={position:new Vector3()},instance=new Matrix4().makeRotationY(1.38).setPosition(31,4,19);
  for(const height of [1.51,1.69,1.92])for(const gap of [.368,.49,.641]){
    const rig=createRig(meta,{height});
    const at=new Vector3(0,1.104,gap).applyMatrix4(instance);
    const work={action:'seal',station:'teaSealer',task:{},duration:1.5,level:[1,1],drink:true,
      cup:'drink-boba-open',ware:'cup',x:at.x,y:at.y,z:at.z,mesh};
    for(let i=1;i<9;i++){
      work.task.time=1.5*(1-i/9);
      const pose=fitPose(motion,rig,motion.sample('idle',i*.1));
      const [cup]=fitPrepHands(rig,pose,work,instance);
      assert.ok(isServing(cup.tool));
      for(const side of ['l','r']){
        const wrist=rig.index.get('hand_'+side), q=rig.bones[wrist].q;
        const angle=Math.abs(pose.q[wrist].reduce((a,n,j)=>a+n*q[j],0));
        assert.ok(angle>Math.cos(Math.PI/6),'wrist bend < 60 degrees');
      }
      if(i===4||i===5){
        const centre=new Vector3(0,1.104,gap-.011).applyMatrix4(instance);
        assert.ok(cup.point.distanceTo(centre)<.011);
        assert.ok(Math.abs(mesh.position.y+.051)<.003);
      }
    }
  }
});

test('both grip centres reach the working area across heights and rotated counters',()=>{
  const instance=new Matrix4().makeRotationY(-1.23).setPosition(8,2,-14);
  const anchor=new Vector3(0,1,.37).applyMatrix4(instance);
  for(const height of [1.57,1.77,1.91]){
    const rig=createRig(meta,{height});
    for(const action of ['slice','shake','steam','tap','milkArt','strain','tamp','press']){
      const work={action,x:anchor.x,y:anchor.y,z:anchor.z,ware:'board',duration:2,task:{time:1},cup:'drink-latte',drink:true};
      const pose=fitPose(motion,rig,motion.sample('idle',1)),hands=prepHands(work);
      fitPrepHands(rig,pose,work,instance);
      for(const side of ['l','r']){
        const h=hands[side],wrist=limbFit(rig,pose).frame(rig.index.get('hand_'+side));
        const knuckle=rig.bones[rig.index.get('middle_01_'+side)].t;
        const offset=h.grip==='pinch'?pinchOffset(rig,side):knuckle.map((v,k)=>v*.73+(k===0 && h.grip==='wrap'?(side==='l'?1:-1)*.025:0));
        const actual=wrist.p.add(new Vector3(...qrot(wrist.q,offset))).applyMatrix4(instance);
        const target=new Vector3(h.x,1+h.y,.37+h.z).applyMatrix4(instance);
        assert.ok(actual.distanceTo(target)<.05,`${height} ${action} ${side} missed by ${actual.distanceTo(target).toFixed(3)} m`);
      }
    }
  }
});

test('all work phases produce finite rig poses and draw available implements',()=>{
  const rig=createRig(meta),checked=new Set(),instance=new Matrix4();
  for(const action of Object.keys(techniques)){
    for(const time of [2,1.92,1,.08,0]){
      const work={action,cup:'drink-beer',pack:'drink-water',x:0,y:1.02,z:.39,task:{time},duration:2,ware:'board',drink:true,station:'draftTaps'};
      const pose=fitPose(motion,rig,motion.sample('idle',time));
      const props=fitPrepHands(rig,pose,work,instance);
      assert.ok(pose.q.every(q=>q.every(Number.isFinite)),action);
      for(const prop of props){
        assert.ok([...prop.point.toArray(),...prop.rotation.toArray()].every(Number.isFinite),action);
        if(checked.has(prop.tool)||isServing(prop.tool))continue;
        const parts=prepTool(prop.tool);
        assert.ok(parts?.length,prop.tool);checked.add(prop.tool);
        for(const [geometry] of parts)geometry.dispose();
      }
    }
  }
});

test('the fingers guide a loose lid down the straw and let go on the sealed frame',()=>{
  for(const id of ['coffee','espresso','iced-coffee','smoothie']){
    const lid={...lidProfile(id),id},tool='prepLid-'+id;
    const [[mesh]]=prepTool(tool);
    mesh.computeBoundingBox();
    assert.ok(Math.abs(mesh.boundingBox.max.y)<.001 && mesh.boundingBox.min.y<-.006);
    mesh.dispose();
    for(const height of [1.46,1.58,1.74,1.94])for(const gap of [.626,.676])for(const yaw of [-2.6,.31]){
      const rig=createRig(meta,{height});
      const matrix=new Matrix4().makeRotationY(yaw).setPosition(5,1.3,-8);
      const anchor=new Vector3(0,1.045,gap).applyMatrix4(matrix);
      const work={action:'lid',heading:yaw+.21,x:anchor.x,y:anchor.y,z:anchor.z,lid,duration:1.76,task:{}};
      let high=1;
      for(const p of [.41,.46,.52,.615,lidContact-.001,.66,.79]){
        work.task.time=(1-p)*work.duration;
        const pose=fitPose(motion,rig,motion.sample('idle',p));
        const parts=fitPrepHands(rig,pose,work,matrix);
        if(p>=lidContact){assert.equal(parts.length,0);continue;}
        const [cap]=parts;
        assert.equal(cap.tool,tool);
        const wrist=limbFit(rig,pose).frame(rig.index.get('hand_r'));
        const tip=wrist.p.add(new Vector3(...qrot(wrist.q,pinchOffset(rig,'r')))).applyMatrix4(matrix);
        const grip=new Vector3(.005-lid.radius,.002,0).applyAxisAngle(new Vector3(0,1,0),yaw).add(cap.point);
        assert.ok(grip.distanceTo(tip)<.001,[id,height,gap,p,grip.distanceTo(tip)].join(' '));
        const offset=cap.point.clone().sub(anchor).applyQuaternion(cap.rotation.clone().invert());
        const dy=offset.y-lid.height;
        assert.ok(dy<high && dy>=0);
        assert.ok(Math.abs(dy*lid.run-offset.x)<.0001 && Math.abs(offset.z)<.0001);
        high=dy;
      }
      assert.ok(high<.0001);
    }
  }
});

test('the baker splits the bagel, sets the top aside, spreads, closes and cuts over the board',async()=>{
  const {buildRoom}=await import('../dist/interiors.js');
  const {stationOf}=await import('../dist/kitchen-line.js');
  for(const [hand,width,skew] of [[1,9,.42],[-1,4.8,-.27],[1,5,0]]){
    const x=12,z=-17,plan=planRoom({x,z,width,tx:hand,tz:0,nx:0,nz:1,skew,
      place:{kind:'bagels',name:'Black Seed',x,z,id:'shop'}},(_,b)=>b<z && b>z-11.42);
    const view={plan,group:buildRoom(plan),floor:0};
    try{
      const spot=plan.staff.find(a=>a.role==='cook'),[px,pz]=roomPoint(plan,spot.a,spot.b);
      const actor={x:px,z:pz,y:0,spot},visit={room:plan,view},station=stationOf(view,'board');
      const rig=createRig(meta,{height:hand<0?1.58:1.84});
      const seen=[];
      for(const task of workSteps(visit,actor,{name:'Bagel with cream cheese'})){
        if(task.point){[actor.x,actor.z]=roomPoint(plan,task.point.a,task.point.b);continue;}
        const w=actor.preparation,{mesh,duration}=w;
        assert.equal(mesh.userData.ware,'board');
        const yaw=Math.atan2(w.x-actor.x,w.z-actor.z);
        const frame=new Matrix4().makeRotationY(yaw).setPosition(actor.x,0,actor.z);
        const trace=mesh.userData.bagel;
        const early=trace(.01,yaw),late=trace(.97,yaw);
        if(!seen.length)assert.ok(late.topX>early.topX+.12);
        if(w.action==='spread')assert.ok(late.made===1 && early.made===0);
        if(w.action==='place')assert.ok(late.topX<early.topX-.12);
        if(seen.length===3)assert.ok(late.half>.005);
        task.time=.54*duration;
        const pose=fitPose(motion,rig,motion.sample('idle',.31));
        const props=fitPrepHands(rig,pose,w,frame),held=props[0];
        if(held){
          assert.ok(prepTool(held.tool));
          assert.ok(held.point.y>station.thing.h+.012 && held.point.y<station.thing.h+.19);
        }
        seen.push(held?.tool||w.action);
        mesh.geometry.computeBoundingBox();
        const bounds=mesh.geometry.boundingBox;
        assert.ok(Math.abs(bounds.min.y-station.thing.h)<.003);
        assert.ok(bounds.max.y>station.thing.h+.063);
      }
      assert.deepEqual(seen,['prepBreadKnife','prepSchmear','place','prepKnife']);
      assert.ok(!view.group.children.some(c=>c.userData.bagel));
    }finally{view.group.userData.dispose();}
  }
});

test('food stays inside the iron plate of a flat top, clear of the drain and front fascia',async()=>{
  const {stationOf}=await import('../dist/kitchen-line.js');
  const {roomLocal}=await import('../dist/room.js');
  for(const [kind,tx,skew] of [['american',1,0],['burgers',-1,.3],['pub',-1,.1]]){
    const x=12,z=-17;
    const plan=planRoom({x,z,width:10,tx,tz:0,nx:0,nz:1,skew,place:{kind,name:'Diner',x,z,id:kind}},(_,b)=>b<z && b>z-13.5);
    const view={plan,floor:1.7},spot=plan.staff.find(a=>a.role==='cook')||plan.staff[0];
    const [px,pz]=roomPoint(plan,spot.a,spot.b),actor={x:px,z:pz,y:view.floor,spot};
    const {thing,face:[da,db],depth}=stationOf(view,'flat');
    assert.equal(thing.shape,'flatTop');
    let seen=false;
    for(const task of workSteps({room:plan,view},actor,{name:'Cheeseburger'})){
      if(task.point){[actor.x,actor.z]=roomPoint(plan,task.point.a,task.point.b);continue;}
      const w=actor.preparation;
      if(w?.ware!=='griddle')continue;
      const {a,b}=roomLocal(plan,w.x,w.z);
      const offset=(a-thing.a)*da+(b-thing.b)*db;
      assert.ok(Math.abs(w.y-view.floor-thing.h)<.005);
      assert.ok(offset+.122<depth/2-.115);
      assert.ok(offset-.122>-.5*depth+.045);
      assert.ok(Math.hypot(w.x-actor.x,w.z-actor.z)<.71);
      seen=true;
    }
    assert.ok(seen,kind);
  }
});

test('cart sauces reach the platter from the actual squeeze tip across cook heights',()=>{
  const yaw=1.036;
  const matrix=new Matrix4().makeRotationY(yaw).setPosition(-42,11.247,45);
  const surface=new Vector3(.169,.869,.524).applyMatrix4(matrix);
  const work={...surface,action:'drizzle',duration:5.45,station:'griddle',task:{clip:'idle'}};
  for(const height of [1.52,1.57,1.69,1.85])for(const tool of ['prepWhiteSauce','prepGreenSauce','prepHotSauce']){
    const rig=createRig(meta,{height});
    for(const t of [.15,.25,.4,.55,.69,.8]){
      work.task.time=1.68-t;
      work.dressing={tool,progress:t};
      const pose=fitPose(motion,rig,motion.sample('idle',t));
      const props=fitPrepHands(rig,pose,work,matrix);
      const bottle=props.find(p=>p.tool===tool);
      const flow=props.find(p=>p.tool===tool+'Flow');
      assert.ok(bottle && flow);
      const tip=new Vector3(0,-.154,0).applyQuaternion(bottle.rotation).add(bottle.point);
      assert.ok(tip.distanceTo(new Vector3(0,flow.size.y/2,0).add(flow.point))<.0001);
      assert.ok(Math.hypot(tip.x-work.x,tip.z-work.z)<.071);
      assert.ok(Math.abs(flow.point.y-flow.size.y/2-work.y-.061)<.0001);
    }
  }
});
