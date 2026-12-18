import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildBody, createRig, restWorld, heightOf, palette, PAINT, HAIR, TOPS, BOTTOMS } from '../dist/body.js';
import { createMotion, createAnimator, fitPose, WALK_CLIP_SPEED, walkClip } from '../dist/body-motion.js';
import { receiveImpulse,stepImpulse } from '../dist/character-physics.js';
import { nearestShotActor, shotPose } from '../dist/weapon-aim.js';
import { fitFallPose } from '../dist/fall-pose.js';
import { fitBarberHands, fitHaircutCustomer } from '../dist/haircut-motion.js';
import { fitBasketballHands } from '../dist/basketball-motion.js';
import { fitPitchFeet, fitSoccerGrip } from '../dist/soccer-pose.js';
import {fitDrink,coffeeVessel,vesselGrip,sipCycle,lipPosition,sidewalkCoffee,streetCups} from '../dist/drink-motion.js';
import {createConversation,gesture} from '../dist/conversation-motion.js';
import {faceHairMask,fittedMetal,whiskerTips} from '../dist/street-features.js';
import {cupGrip} from '../dist/hand-poses.js';
import {handleGrip,rimGrip} from '../dist/cup-handle.js';
import {fitHurry} from '../dist/hurry-motion.js';
import {hurry} from '../dist/pedestrian-run.js';
import {streetStance} from '../dist/street-stance.js';
import { limbFit } from '../dist/limb-fit.js';
import { writeMovements } from '../dist/body-moves.js';
import { createHuman, plainRig } from '../dist/human.js';
import { reviveRig } from '../dist/human-shop.js';
import { fitAccessories } from '../dist/human-accessories.js';
import { portionBase } from '../dist/food-catalog.js';
import { footHeight, previewSeats, sheetSeats } from '../dist/seating.js';
import { FIELDS, DEFAULT_DESIGN, tidy, randomDesign, loadDesign, saveDesign } from '../dist/body-designs.js';
import { createFigures } from '../dist/people-figures.js';
import { STREET_CLIPS, streetStarterSheet, sheetRows, posePages, poseSheet, streetWardrobe, packStreetAttributes } from '../dist/human-crowd.js';
import { castGait, castWalkStyle, OFFICERS, VARIANT_STEP, patrolAppearance, patrolLookForMember, memberFor, memberInfo, designOf } from '../dist/human-cast.js';
import { lookOf } from '../dist/human-looks.js';
import { loadPerson, savePerson } from '../dist/human-designs.js';
import { gripOffsetFor } from '../dist/body-motion.js';
import { qrot } from '../dist/body.js';
import { inviteCustomer, populateShop } from '../dist/shop-life.js';
import { planRoom } from '../dist/interiors.js';
import { Bone, Matrix4, Quaternion, Vector3, Vector4, DataUtils } from '../dist/vendor/three.module.min.js';
import { createCrowd, dress, seeded, memberOf, KIT } from '../dist/crowd.js';
import { MOVE, startKick, tryVault, beginEntry, stepMove, lockedAt, carTop, carUnder, toggleGun, fireGun, reloadGun, GUN } from '../dist/player-moves.js';

const meta = JSON.parse(readFileSync(new URL('../dist/motion.json', import.meta.url), 'utf8'));
const file = readFileSync(new URL('../dist/motion.bin', import.meta.url)), words = new Int16Array(file.buffer, file.byteOffset, file.byteLength / 2);
const motion = writeMovements(createMotion(meta, words));

test('facing diners take turns, pause for voiced speech and release the pairing when someone moves',()=>{
  const a={sitting:true,seat:{weight:1},x:0,y:3,z:0,heading:0};
  const b={...a,seat:{weight:1},z:1.32,heading:Math.PI};
  const motion=createConversation();
  let turns=0,was=null,nods=0,raises=0;
  function frame(room=1,speech=null){
    motion.begin(1/30,null,-1);
    return [motion.cue(a,17,1,speech),motion.cue(b,67,room)];
  }
  for(let i=0;i<45;i++){
    const [x,y]=frame(2);
    assert.ok(!x&&!y,'no exchange across a wall');
  }
  for(let i=0;i<625;i++){
    const [x,y]=frame();
    if(!x?.target || !y?.target)continue;
    assert.equal(x.target,b);assert.equal(y.target,a);
    assert.ok(!x.mouth || !y.mouth);
    const speaking=x.mouth?'first':y.mouth?'second':null;
    if(speaking && speaking!==was){was=speaking;turns++;}
    if(Math.abs(x.nod)+Math.abs(y.nod)>.25)nods++;
    if(Math.max(x.lift,y.lift)>.6)raises++;
  }
  assert.ok(turns>=3 && nods>=9 && raises>30);
  const [words]=frame(1,[.57,.1,.04,0]);
  assert.equal(words.mouth,0,'authored audio cues own the mouth');
  b.seat.leaving=true;
  for(let i=0;i<55;i++)frame();
  assert.ok(frame().every(c=>!c));
});

test('shop greeting follows an arrival once, leading with the free hand and planted feet',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  const {rig}=human.build({...designOf(19,human),wear:[]},{detail:'near'});
  const a={x:0,y:0,z:0,heading:0,spot:{},phase:.06}, visitor={x:0,z:1.5};
  const event=createConversation();
  const frame=room=>{
    event.begin(1/60,visitor,room);
    return event.cue(a,7019,4);
  };
  for(let i=0;i<150;i++)assert.ok(!frame(-1));
  let count=0,up=false,last=null,peak=0;
  for(let i=0;i<560;i++){
    const cue=frame(4),t=i/60;
    if(!up && cue?.lift>.6)count++;
    up=cue?.lift>.6;
    if(!cue && !last)continue;
    const pose=fitPose(motion,rig,motion.sample('idle',t,motion.newPose()));
    streetStance(rig,pose,t,0,true);
    const chain=limbFit(rig,pose),foot=rig.index.get('foot_r'),hand=rig.index.get('hand_r');
    const anchor=chain.frame(foot).p,arm=rig.index.get('lowerarm_l');
    const free=pose.q[arm].slice();
    gesture(rig,pose,cue,true);
    assert.deepEqual(pose.q[arm],free);
    assert.ok(anchor.distanceTo(chain.frame(foot).p)<.0001);
    const p=chain.frame(hand).p;
    if(last)assert.ok(p.distanceTo(last)<.092,'a lift or release must stay continuous');
    peak=Math.max(peak,p.y);
    last=cue?p:null;
  }
  assert.equal(count,1);
  assert.ok(peak>rig.height*.7);
});

test('eyewear fits different faces and beard fibres follow the speaking jaw',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  for(const member of [1,24,48,53,71,96]){
    const d=designOf(member,human);
    const {pieces,marks,rig}=human.build({...d,wear:[]},{detail:'close',speech:true});
    const skin=pieces[0],head=rig.index.get('Head');
    assert.equal(fittedMetal(skin,marks,rig,{}),null);
    for(const glasses of ['rectangular','round']){
      const piece=fittedMetal(skin,marks,rig,{glasses,earring:'hoop'});
      assert.ok(piece.index.length/3<1200);
      assert.ok(piece.position.every(Number.isFinite));
      assert.ok(piece.uv.every(n=>n>.875 && n<1));
      for(let i=0;i<piece.skinIndex.length;i+=4)assert.equal(piece.skinIndex[i],head);
      for(const [x,y,z] of [marks.eye_l,marks.eye_r]){
        const front=[];
        for(let i=0;i<piece.position.length;i+=3){
          const [u,v,w]=piece.position.subarray(i,i+3);
          if(w>z && Math.sign(u)===Math.sign(x))front.push(Math.hypot(u-x,v-y));
        }
        assert.ok(front.length>120 && Math.min(...front)>.009,'the rim leaves a clear pupil');
      }
    }
    const counts=['moustache','goatee','beard'].map(style=>{
      const mask=faceHairMask(skin,marks,style);
      const piece=whiskerTips(skin,marks,style);
      assert.ok(piece.position.every(Number.isFinite) && piece.index.length<=3000);
      assert.ok(piece.mouth.filter(x=>x!==0).length>piece.mouth.length*.6);
      assert.ok(piece.uv.every((n,i)=>i%2?n>.906 && n<1:n>.499 && n<.625));
      return mask.filter(x=>x>.1).length;
    });
    assert.ok(counts[0]>80 && counts[1]>counts[0] && counts[2]>counts[1]*2);
  }
  const styles=new Set();
  for(let id=0;id<OFFICERS[0];id++){
    const a=designOf(id,human),b=designOf(id+VARIANT_STEP,human);
    for(const key of ['expression','glasses','beard','earring'])assert.deepEqual(a[key],b[key]);
    if(a.age<20)assert.equal(a.beard,'none');
    styles.add([a.beard,a.glasses,a.earring].join('/'));
  }
  assert.ok(styles.size>=10);
});

test('free hands settle onto the person’s own thighs in a lounge seat or on a bench',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  for(const member of [1,15,26,48,73,92]){
    const {rig}=human.build({...designOf(member,human),wear:[]},{detail:'near'});
    for(const height of [.43,.52])for(const carry of [null,'cup'])for(const kind of ['bench','lounge']){
      const seat={seatKind:kind,seatHeight:height,weight:1};
      const pose=fitPose(motion,rig,motion.sample(kind==='bench'?'seatBench':'seatLounge',.44),undefined,seat,carry);
      const chain=limbFit(rig,pose);
      for(const side of carry?['r']:['r','l']){
        const joint=name=>chain.frame(rig.index.get(name+'_'+side)).p;
        const hip=joint('thigh'),knee=joint('calf');
        for(const digit of ['index_01','middle_01','pinky_01']){
          const knuckle=joint(digit);
          const t=(knuckle.z-hip.z)/(knee.z-hip.z);
          const support=hip.clone().lerp(knee,t);
          const gap=(knuckle.y-support.y)/rig.stride;
          assert.ok(t>.45 && t<1 && Math.abs(support.x-knuckle.x)<.087);
          assert.ok(gap>.096 && gap<.145,[member,height,side,digit,gap].join(' '));
        }
      }
    }
  }
});

test('cups follow the fingers, meet the lip seam and tilt around it while the body moves',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  for(const member of [1,15,26,48,73,92]){
    const built=human.build({...designOf(member,human),wear:[]},{detail:'near'});
    // Exercise the serialized rig used when a player takes a cup at checkout.
    const rig=reviveRig(structuredClone(plainRig(built.rig)));
    assert.deepEqual(rig.lips,built.marks.lips);
    for(const clip of ['idle','walk','seatChair','seatLounge','seatStool'])for(const item of ['cup','mug@1','drink-latte','drink-boba','drink-espresso','drink-hk-milk-tea']){
      const vessel=coffeeVessel(item),seat=sheetSeats[clip],scale=member%2?.96:1.035;
      const label=[member,clip,item].join(' ');
      let last,prev;
      for(let frame=0;frame<=40;frame++){
        const time=frame*.07,phase=sipCycle(time,0);
        const pose=fitPose(motion,rig,motion.sample(clip,time),undefined,seat,item);
        if(!seat)streetStance(rig,pose,time,clip==='idle'?0:1,true);
        const {rotation,position,gripCentre}=fitDrink(rig,pose,vessel,{...phase,time,scale,seated:!!seat,motion:clip==='walk'?1:0});
        const chain=limbFit(rig,pose),wrist=chain.frame(rig.index.get('hand_l')),arm=chain.frame(rig.index.get('lowerarm_l'));
        const grip=vessel.handle?handleGrip(rig,'l',scale):
          seat && vessel.height<.095?rimGrip(rig,'l',vessel.body,scale):vesselGrip(rig,vessel,'l',scale);
        const fingers=wrist.p.clone().add(new Vector3(...qrot(wrist.q,grip.offset)));
        // Check the actual side of the handle as well as the distance.
        const point=new Vector3(vessel.handle?(vessel.radius+(vessel.reach??.026))/scale:0,0,0);
        assert.ok(point.applyQuaternion(rotation).add(gripCentre).distanceTo(fingers)<.001,label);
        const lip=lipPosition(rig,chain).sub(position).applyQuaternion(rotation.invert()).multiplyScalar(scale);
        if(phase.lift>.999){
          const gap=vessel.straw?lip.distanceTo(new Vector3(...vessel.straw)):
            Math.hypot(Math.hypot(lip.x,lip.z)-vessel.radius,lip.y-vessel.height);
          assert.ok(gap<.004,label+' reaches lip');
        }
        if(last){
          assert.ok(last.distanceTo(position)<.094,label+' cup moves continuously');
          assert.ok(arm.p.distanceTo(prev)<.096,label+' elbow moves continuously');
        }
        last=position;prev=arm.p;
      }
    }
  }
});

test('a passerby keeps their cup at crossings and hands stay free for errands',()=>{
  const run={},clip='walk',look={member:11,height:1.8};
  const holds=(state,opts={})=>sidewalkCoffee({run,state,...opts},look,clip,null,0,-1);
  for(let i=0;i<400 && !holds('walk');i++)look.height+=.0001;
  assert.ok(holds('wait') && holds('walk') && holds('cross'));
  for(const key of ['visit','serviceOwner','onPhone','sitting','preparation','reaction','suspendCarry','talkingTo'])assert.ok(!holds('walk',{[key]:true}));
  assert.ok(!holds('flee'));
});

test('a takeaway can join the patio only after a recent low grip',()=>{
  const cups=streetCups(),actor={},grip=new Vector3(0,1,0),rotation=new Quaternion();
  assert.equal(cups.ready(actor,10),false);
  cups.follow(actor,10,.9,grip,rotation,null,null,.86);
  assert.equal(cups.ready(actor,11),false);
  cups.follow(actor,11,.94,grip,rotation,null,null,.007);
  assert.equal(cups.ready(actor,12),true);
  assert.equal(cups.ready(actor,13),false);
});

test('a startled walker releases one cup from their last grip without duplicating stale props',()=>{
  const drops=[],cups=streetCups(item=>drops.push(item));
  const person={heading:0,state:'walk'},other={heading:1,state:'rest'};
  const grip=new Vector3(1,2,3),rotation=new Quaternion();
  assert.ok(cups.available(person,4));
  cups.follow(person,4,1,grip,rotation);
  cups.follow(other,4,1,grip,rotation);
  grip.x+=.05;grip.y-=.24;
  const rig={index:new Map([['lowerarm_l',0],['index_02_l',1],['hand_r',2]])};
  const q=[[0,1,0,0],[1,0,0,0],[0,0,1,0]];
  cups.follow(person,5,1.05,grip,rotation,rig,{q});
  q[0][1]=0;
  grip.x=20;rotation.x=1;
  assert.equal(cups.available({state:'walk'},6),true);
  person.trafficDodge={urgent:true};
  assert.equal(cups.available(person,6),false);
  other.state='flee';
  assert.equal(cups.available(other,6),false);
  person.trafficDodge=null;
  assert.equal(cups.available(person,7),false);
  assert.equal(drops.length,1);
  assert.equal(drops[0].grip.x,1.05);
  assert.equal(drops[0].rotation.x,0);
  assert.equal(drops[0].vy,-2.6);
  assert.ok(Math.abs(drops[0].vx-1.78)<1e-6);
  const pose={q:Array.from({length:3},()=>[0,0,0,1])};
  cups.recovering(person,1.15)(pose);
  assert.ok(pose.q[0][1]>.55 && pose.q[0][1]<1);
  assert.deepEqual(pose.q[1],[0,0,0,1],'fingers open first');
  assert.deepEqual(pose.q[2],[0,0,0,1],'other hand keeps its new motion');
  assert.equal(cups.recovering(person,1.32),null);
});

test('a customer lifts their hat to their lap and the barber cuts along their seated crown',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  const build=member=>human.build({...designOf(member,human),wear:[]},{detail:'near'});
  const chair=new Matrix4().makeRotationY(1.6).setPosition(15,4.54,20);
  const mark=chair.clone().multiply(new Matrix4().makeTranslation(0,-.54,-.70));
  for(const [customer,barber] of [[48,7],[30,51]]){
    const guest=build(customer),worker=build(barber),service={duration:1,task:{}};
    function hatAt(stage,progress,worn=true){
      service.stage=stage;service.task.time=1-progress;
      const pose=fitPose(motion,guest.rig,motion.sample('seatLounge',.25),undefined,sheetSeats.seatLounge);
      return fitHaircutCustomer(guest.rig,pose,service,guest.marks.crown,worn,chair);
    }
    assert.equal(hatAt('settling into the chair',0).length(),0);
    assert.ok(hatAt('settling into the chair',.5).y>.08);
    const lap=hatAt('settling into the chair',1);
    assert.ok(lap.y<-.4 && lap.z>.15);
    // Check each hand and the stage boundaries. The worker must be able
    // to hold the tool without folding the wrist back onto the forearm.
    const previous=new Map();
    let clock=0;
    for(const [stage,duration] of [['combing sections',2.4],['cutting hair',6.6],['styling hair',2.8]]){
      for(let i=0;i<=duration*20;i++){
        const progress=i/(duration*20);
        hatAt(stage,progress,false);
        const pose=fitPose(motion,worker.rig,motion.sample('idle',clock));
        fitBarberHands(worker.rig,pose,service,mark);
        const chain=limbFit(worker.rig,pose);
        for(const side of ['l','r']){
          const at=name=>chain.frame(worker.rig.index.get(name+'_'+side)).p;
          const elbow=at('lowerarm'),hand=at('hand'),knuckle=at('middle_01');
          const bend=hand.clone().sub(elbow).angleTo(knuckle.sub(hand));
          const where=[stage,i,side].join(' ');
          assert.ok(bend<1.11,where+' excessive wrist bend '+bend);
          if(previous.has(side))assert.ok(hand.distanceTo(previous.get(side))<.18,where+' hand jump');
          previous.set(side,hand);
        }
        clock+=.05;
      }
    }
    const tips=[],openings=[];
    for(const elapsed of [.125,.167,.54,.91]){
      assert.equal(hatAt('cutting hair',elapsed,false),null);
      const pose=fitPose(motion,worker.rig,motion.sample('idle',elapsed));
      const [comb,left,right]=fitBarberHands(worker.rig,pose,service,mark);
      const tip=new Vector3(0,0,.073).applyQuaternion(left.rotation).add(left.point);
      const teeth=new Vector3(0,-.016,.09).applyQuaternion(comb.rotation).add(comb.point);
      assert.ok(tip.distanceTo(service.crown)<.16 && teeth.distanceTo(service.crown)<.16);
      tips.push(tip);openings.push(left.rotation.angleTo(right.rotation));
    }
    assert.ok(tips.some(tip=>tip.distanceTo(tips[0])>.06));
    assert.ok(Math.max(...openings)-Math.min(...openings)>.35);
    assert.ok(hatAt('checking the mirror',0).distanceTo(lap)<.001);
    assert.equal(hatAt('checking the mirror',1).length(),0);
  }
});

test('the folded polo and buttons move with the wearer without editing the stock mesh',async()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),
    binary('body.bin'),binary('parts.bin'),meta);
  for(const top of ['service-polo','relay-polo'])for(const id of [1,92017,62]){
    const design={...designOf(id,human),top,wear:['garment/'+top]};
    const build=detail=>human.build(design,{detail}).pieces.find(p=>p.id===top);
    const before=build('far'),original=before.index.slice();
    const p=build('near');
    assert.equal(p.map,before.map);
    assert.deepEqual(build('far').index,original);
    assert.ok(p.index.length>original.length && p.index.length<original.length+3*1800);
    const n=p.position.length/3;
    assert.equal(p.uv.length,n*2);
    assert.equal(p.skinWeight.length,n*4);
    for(let i=0;i<n;i++){
      assert.ok(Math.abs(Math.hypot(...p.normal.subarray(3*i,3*i+3))-1)<1e-5);
      const weight=p.skinWeight.subarray(4*i,4*i+4);
      assert.ok(Math.abs(weight.reduce((a,b)=>a+b)-1)<1e-5);
    }
    for(let j=0;j<p.index.length;j++){
      const a=p.index[j]*3,b=p.index[j%3===2?j-2:j+1]*3,q=p.position;
      const d=Math.hypot(q[a]-q[b],q[a+1]-q[b+1],q[a+2]-q[b+2]);
      assert.ok(d>0 && d<.12);
    }
    // The two outer rows of the hem used to jump 30 mm on a single edge.
    const hem=i=>p.uv[i*2]>.89 && p.uv[i*2]<.911;
    let segments=0;
    for(let j=0;j<p.index.length;j++){
      const a=p.index[j],b=p.index[j%3===2?j-2:j+1];
      if(!hem(a)||!hem(b))continue;
      segments++;
      assert.ok(Math.abs(p.position[a*3+1]-p.position[b*3+1])<.017);
    }
    assert.ok(segments>=40);
    // Every bevel of a button shares its centre's skinning transform.
    const buttons=new Map();
    for(let i=0;i<n;i++){
      if(Math.abs(p.uv[i*2]-.554)>1e-6 || Math.abs(p.uv[i*2+1]-.545)>1e-6)continue;
      const key=[...p.skinIndex.slice(i*4,i*4+4),...p.skinWeight.slice(i*4,i*4+4)].join(',');
      buttons.set(key,(buttons.get(key)||0)+1);
    }
    assert.equal(buttons.size,2);
    for(const count of buttons.values())assert.ok(count>=36);
  }
});

test('shop clothes follow the actual cast member and every apron follows their skeleton',async()=>{
  const {shopApron}=await import('../dist/shop-apron.js');
  const {dressStaff,outfitCount,clothesFor}=await import('../dist/human-cast.js');
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),
    binary('body.bin'),binary('parts.bin'),meta,name=>binary(name+'.bin'));
  const jobs=[{kind:'eat'},{style:'salon'},{kind:'bar'},{style:'books'},{style:'clothes'},
    {finish:{provision:'prime'}},{finish:{provision:'shore',sea:true}}];
  for(let member=0;member<OFFICERS[0];member++){
    if(memberInfo(member).outfit!=='business')continue;
    for(const job of jobs){
      const look={member};
      dressStaff(look,job);
      assert.ok(look.variant<outfitCount(member));
      const design=designOf(member+look.variant*VARIANT_STEP,human);
      assert.equal(design.top,clothesFor(member,look.variant).top);
      assert.equal(parseInt(design.topColour.slice(1),16),look.top);
      assert.equal(design.bottom,'broadcloth-trousers');
      assert.equal(!!design.apron,job.kind==='eat'||job.kind==='bar'||job.style==='salon'||!!job.finish?.provision);
      if(!design.apron || job.kind==='bar')continue;
      const {wear}=lookOf(design,human);
      await human.ready(wear);
      const fit=human.build({...design,wear},{detail:'near'});
      const piece=shopApron(fit);
      assert.ok(piece && piece.index.length/3<1500);
      for(let i=0;i<piece.position.length;i+=3){
        const k=i/3*4;
        const sum=piece.skinWeight.slice(k,k+4).reduce((a,b)=>a+b,0);
        assert.ok(Math.abs(sum-1)<1e-5 && piece.skinIndex[k]<fit.rig.bones.length);
        assert.ok(Math.abs(Math.hypot(...piece.normal.subarray(i,i+3))-1)<1e-4);
      }
      for(let j=0;j<piece.index.length;j++){
        const u=piece.index[j]*3,v=piece.index[j%3===2?j-2:j+1]*3,p=piece.position;
        assert.ok(Math.hypot(p[u]-p[v],p[u+1]-p[v+1],p[u+2]-p[v+2])<.12);
      }
    }
  }
});

test('basketball palms meet the top of a live dribble in either hand and stay above the knee at floor contact',()=>{
  for(const height of [1.55,1.74,1.94])for(const side of ['r','l']){
    const rig=createRig(meta,{height,sex:.45,weight:.5});
    const readPalm=(clip,z,y)=>{
      const ball=new Vector3(side==='r'?-.37:.37,y,z);
      const pose=fitPose(motion,rig,motion.sample(clip,.14));
      fitBasketballHands(rig,pose,{...ball,dribbleHand:side});
      const wrist=limbFit(rig,pose).frame(rig.index.get('hand_'+side));
      const knuckle=rig.bones[rig.index.get('middle_01_'+side)].t;
      return wrist.p.add(new Vector3(...qrot(wrist.q,knuckle.map(n=>n*.73))));
    };
    const palm=readPalm('jog',.29,1.02);
    assert.ok(Math.abs(palm.y-1.13)<.04 && Math.abs(palm.z-.27)<.045);
    assert.ok(readPalm('sprint',.35,.12).y>.62);
    for(const action of ['basketballLayup','basketballDribble','basketballShuffle'])
      assert.ok(STREET_CLIPS.includes(action+(side==='r'?'Right':'Left')));
  }
});

test('practice players meet the ball with both hands on the turf and when carrying it', () => {
  for (const height of [1.55,1.74,1.94]) {
    const rig = createRig(meta,{height,sex:.45,weight:.5});
    const keyframes = [['soccerPracticeCollect',.39,.11,.48],['walk',.30,height*.54,.36]];
    for (const [clip,time,ballHeight,forward] of keyframes) {
      const pose = fitPose(motion,rig,motion.sample(clip,time));
      fitPitchFeet(rig,pose);
      const ball = new Vector3(0,ballHeight,forward);
      fitSoccerGrip(rig,pose,new Matrix4().makeTranslation(0,.036,0),{point:ball,weight:1});
      const {frame} = limbFit(rig,pose);
      for (const side of ['l','r']) {
        const wrist=frame(rig.index.get('hand_'+side)),knuckle=rig.bones[rig.index.get('middle_01_'+side)].t;
        const palm=wrist.p.add(new Vector3(...qrot(wrist.q,knuckle.map(n=>n*.73))));palm.y+=.036;
        assert.ok(Math.abs(palm.distanceTo(ball)-.11)<.026,`${side} palm at ${clip}, height ${height}`);
      }
    }
  }
});

test('cast members keep their gait and the three walking styles have distinct arm and leg motion', () => {
  const styles = Array.from({length:100},(_,id)=>castWalkStyle(id));
  assert.equal(new Set(styles).size,3);
  assert.deepEqual(styles,styles.map((_,id)=>castWalkStyle(id)));
  for(const name of ['upperarm_l','thigh_l']){
    const index=motion.index.get(name);
    const variants=['relaxed','natural','purposeful'].map(style=>{
      const pose=motion.sample(walkClip(style),.12);
      return [...pose.q.subarray(index*4,index*4+4)].map(v=>v.toFixed(4)).join(',');
    });
    assert.equal(new Set(variants).size,3);
  }
});

test('walking plants a foot at travel speed and clears the ground less than sprinting', () => {
  function joints(clip, phase) {
    const pose = motion.sample(clip, phase * motion.clip(clip).seconds);
    return restWorld(meta.bones.map((bone, i) => ({
      ...bone, t: i === motion.pelvis ? pose.pelvis : bone.t, q: pose.q.subarray(i * 4, i * 4 + 4)
    })));
  }
  const ankle = motion.index.get('foot_l'), left = motion.index.get('ball_l'), right = motion.index.get('ball_r');
  const travel = .2 * motion.clip('walk').seconds * WALK_CLIP_SPEED;
  assert.ok(Math.abs(joints('walk', .1)[ankle].p[2] - joints('walk', .3)[ankle].p[2] - travel) < .025);
  let walkingToe = 0, sprintingToe = 0;
  for (let i = 0; i < 40; i++) {
    const walk = joints('walk', i / 40), sprint = joints('sprint', i / 40);
    assert.ok(Math.min(walk[left].p[1], walk[right].p[1]) < .085);
    walkingToe = Math.max(walkingToe, walk[left].p[1]);
    sprintingToe = Math.max(sprintingToe, sprint[left].p[1]);
  }
  assert.ok(walkingToe < .12 && sprintingToe > .35);
});

test('every furniture pose fits the cushion and foot support across body sizes', () => {
  const binary = name => Uint8Array.from(readFileSync(new URL('../dist/human/' + name, import.meta.url))).buffer;
  const human = createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json', import.meta.url))), binary('body.bin'), binary('parts.bin'), meta);
  for (const rig of [createRig(meta), ...[1.2, 1.77, 2.15].map(height => human.build({height}, {detail:'far'}).rig)]) {
    for (const [clip, seat] of Object.entries(previewSeats)) {
      let first;
      for (const t of [0,.6,1.2,2.3999]) {
        const pose = motion.sample(clip, t), fit = fitPose(motion, rig, pose, undefined, seat);
        const world = restWorld(rig.bones.map((b,i)=>({...b,q:fit.q[i],t:i===motion.pelvis?fit.pelvis:b.t})));
        const hips = world[motion.pelvis].p;
        assert.ok(Math.abs(hips[0])<.01 && Math.abs(hips[2])<.13, clip + ' keeps hips over cushion');
        assert.ok(Math.abs(hips[1]-seat.seatHeight-.086*rig.stride)<.005);
        for (const side of ['l','r']) {
          const foot=rig.index.get('foot_'+side), sole=world[foot].p[1]-(rig.bind||rig.world)[foot].p[1];
          assert.ok(sole>=footHeight(seat)-.007, clip + ' clears its support');
          if(rig.height>1.9)assert.ok(Math.abs(sole-footHeight(seat))<.008, clip + ' plants reachable feet');
        }
        if (!first) first=hips;
        assert.ok(hips.every((v,i)=>Math.abs(v-first[i])<.0001),'breathing keeps the pelvis planted');
        const sheet=fitPose(motion, rig, pose, undefined, sheetSeats[clip]);
        const baked=restWorld(rig.bones.map((b,i)=>({...b,q:sheet.q[i],t:i===motion.pelvis?sheet.pelvis:b.t})));
        assert.ok(Math.abs(baked[motion.pelvis].p[1]+seat.seatHeight-hips[1])<.0001);
      }
      const halfway = {...seat,clip,weight:.5};
      const mid = fitPose(motion,rig,createAnimator(motion).update(0,{seat:halfway}),undefined,halfway);
      const legs = restWorld(rig.bones.map((b,i)=>({...b,q:mid.q[i],t:i===motion.pelvis?mid.pelvis:b.t})));
      for (const side of ['l','r']) {
        const ankle = rig.index.get('foot_'+side);
        assert.ok(legs[ankle].p[1]-(rig.bind||rig.world)[ankle].p[1]>=footHeight(seat)*.5-.01,clip+' clears support during descent');
      }
    }
  }
});
const extent = (built, test = () => true) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < built.position.length; i += 3) { if (!test(built.position[i], built.position[i + 1], built.position[i + 2], built.paint[i / 3])) continue; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], built.position[i + k]); hi[k] = Math.max(hi[k], built.position[i + k]); } } return { lo, hi }; };

test('the skeleton and its recorded movements are baked from a public-domain library', () => {
  assert.equal(meta.source.licence, 'CC0 1.0'); assert.equal(meta.bones.length, 53);
  assert.ok(meta.bones.every((bone, i) => bone.parent < i), 'parents come before children');
  for (const id of ['idle', 'walk', 'jog', 'sprint', 'air', 'land', 'jab', 'cross', 'roll', 'death', 'drive', 'sit', 'aim', 'shoot']) assert.ok(meta.clips.some(clip => clip.id === id), id);
  assert.equal(words.length, meta.clips.reduce((sum, clip) => sum + clip.frames, 0) * (3 + 53 * 4));
});

test('a body is grown from a design: it stands on the ground at its height, clothed, and every vertex is held by bones', () => {
  const built = buildBody({ ...DEFAULT_DESIGN }, meta, { detail: 'crowd' }), count = built.position.length / 3, { lo, hi } = extent(built);
  assert.ok(count > 3000 && count < 9000 && built.index.length % 3 === 0, `${count} vertices`);
  assert.ok(lo[1] > -.03 && lo[1] < .03 && Math.abs(hi[1] - 1.76) < .04, `feet at ${lo[1].toFixed(3)}, crown at ${hi[1].toFixed(3)}`);
  // It is modelled with the arms straight out, the way the skeleton rests.
  assert.ok(hi[0] > .8 && lo[0] < -.8 && hi[2] < .3 && lo[2] > -.3);
  for (let i = 0; i < count; i++) { const sum = built.skinWeight[i * 4] + built.skinWeight[i * 4 + 1] + built.skinWeight[i * 4 + 2] + built.skinWeight[i * 4 + 3]; assert.ok(Math.abs(sum - 1) < 1e-3); }
  for (const paint of ['skin', 'top', 'bottom', 'hair', 'shoe', 'iris']) assert.ok(built.paint.includes(PAINT[paint]), paint);
  assert.ok(built.position.every(Number.isFinite) && built.normal.every(Number.isFinite));
  // A hand is moved by the hand, a shin by the calf.
  const bone = name => built.rig.index.get(name), most = i => built.skinIndex[i * 4];
  let hands = 0, shins = 0;
  for (let i = 0; i < count; i++) { const x = built.position[i * 3], y = built.position[i * 3 + 1]; if (x > .8 && most(i) === bone('hand_l')) hands++; if (x > 0 && y > .2 && y < .4 && most(i) === bone('calf_l')) shins++; }
  assert.ok(hands > 10 && shins > 10);
});

test('builds differ: heavy and thin, tall and short, young and old, and nobody is a superhero by default', () => {
  const waist = design => { const built = buildBody({ top: 'bare', ...design }, meta, { detail: 'distant' }), mid = built.height * .62, { lo, hi } = extent(built, (x, y) => Math.abs(y - mid) < .04 && Math.abs(x) < .3); return { wide: hi[0] - lo[0], deep: hi[2] - lo[2], built }; };
  const thin = waist({ weight: -.8 }), plain = waist({}), heavy = waist({ weight: .9 }), strong = waist({ muscle: 1 });
  assert.ok(thin.wide < plain.wide - .015 && heavy.wide > plain.wide + .06 && heavy.deep > plain.deep + .08, `${thin.wide.toFixed(2)} / ${plain.wide.toFixed(2)} / ${heavy.wide.toFixed(2)} wide`);
  // An ordinary man is about 28 cm through the waist and a third of a metre across it, not a wedge.
  assert.ok(plain.wide > .26 && plain.wide < .34 && plain.deep > .17 && plain.deep < .25);
  const shoulders = built => { const y = built.rig.at('upperarm_l')[1], { lo, hi } = extent(built, (x, py, z) => Math.abs(py - y) < .12 && Math.abs(x) < .3); return hi[2] - lo[2]; };
  assert.ok(shoulders(strong.built) > shoulders(plain.built), 'muscle is a dial, and it is not turned up');
  assert.equal(heightOf({ height: 1.9 }), 1.9); assert.ok(heightOf({ age: 8 }) < 1.4 && heightOf({ age: 8 }) > 1.1); assert.ok(heightOf({ age: 85 }) < heightOf({ age: 30 }));
  const child = createRig(meta, { age: 8 }), adult = createRig(meta, {});
  assert.ok(child.factor.head > adult.factor.head && child.factor.legs < adult.factor.legs, 'a child has a large head and short legs for its height');
  const grey = palette({ age: 80, hair: '#101010' })[PAINT.hair], dark = palette({ age: 25, hair: '#101010' })[PAINT.hair];
  assert.ok(grey[0] > dark[0] * 5, 'hair greys');
  assert.ok(createRig(meta, { sex: 1 }).at('upperarm_l')[0] < adult.at('upperarm_l')[0], 'narrower shoulders');
  assert.ok(createRig(meta, { weight: 1 }).spread > .2 && adult.spread === 0, 'a broad body carries its arms wider');
});

test('every hair style and garment the designer offers can be grown', () => {
  for (const hairStyle of HAIR) { const built = buildBody({ hairStyle }, meta, { detail: 'distant' }); assert.equal(built.paint.includes(PAINT.hair), hairStyle !== 'bald', hairStyle); }
  for (const top of TOPS) assert.equal(buildBody({ top }, meta, { detail: 'distant' }).paint.includes(PAINT.top), top !== 'bare', top);
  for (const bottom of BOTTOMS) assert.ok(buildBody({ bottom, sex: 1 }, meta, { detail: 'distant' }).paint.includes(PAINT.bottom), bottom);
  const dressed = buildBody({ coat: 'puffer', hat: 'beanie', bag: 'backpack', glasses: 'shades', beard: 'beard', shoes: 'boots' }, meta, { detail: 'distant' });
  for (const paint of ['coat', 'hat', 'trim', 'frame', 'sole']) assert.ok(dressed.paint.includes(PAINT[paint]), paint);
});

test('designs: the dials are bounded, saved in the browser, and anybody can be drawn at random', () => {
  const keys = FIELDS.flatMap(({ sliders = [], choices = [], colours = [] }) => [...sliders, ...choices, ...colours].map(field => field[0]));
  assert.equal(new Set(keys).size, keys.length); assert.ok(keys.length > 60, `${keys.length} things to set`);
  const wild = tidy({ weight: 9, age: 2, hairStyle: 'wig', skin: 'red', top: 'hoodie' });
  assert.deepEqual([wild.weight, wild.age, wild.hairStyle, wild.skin, wild.top], [1, 6, DEFAULT_DESIGN.hairStyle, DEFAULT_DESIGN.skin, 'hoodie']);
  const kept = new Map(), storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  assert.deepEqual(loadDesign(storage), tidy(null)); saveDesign({ ...DEFAULT_DESIGN, weight: .5, hat: 'cap' }, storage);
  assert.equal(loadDesign(storage).weight, .5); assert.equal(loadDesign(storage).hat, 'cap');
  const random = seeded(5), drawn = Array.from({ length: 200 }, () => randomDesign(random));
  assert.ok(drawn.some(d => d.weight > .5) && drawn.some(d => d.weight < -.3) && drawn.some(d => d.age < 16) && drawn.some(d => d.age > 65) && drawn.some(d => d.sex > .5) && drawn.some(d => d.sex < .5));
  for (const design of drawn.slice(0, 3)) assert.ok(buildBody(design, meta, { detail: 'distant' }).position.length > 3000);
});

test('the movements nobody recorded are written out, and all of them leave the body in one piece', () => {
  for (const id of ['skateRoll','skatePush','skateCrouch','skateReach','skateTuck','skateAbsorb','guard', 'kick', 'lowKick', 'fall', 'vault', 'climb', 'door', 'getIn', 'getOut', 'carjack', 'thrown', 'breakIn', 'handsUp', 'cower', 'flinch', 'knocked', 'lying', 'getUp', 'stumble', 'kneel', 'cuffed', 'cuffing']) {
    const clip = motion.clip(id); assert.ok(clip.written && clip.seconds > .3, id);
    for (let t = 0; t <= clip.seconds; t += clip.seconds / 6) { const pose = motion.sample(id, t); assert.ok(pose.q.every(Number.isFinite) && pose.pelvis.every(Number.isFinite)); for (let i = 0; i < motion.count; i++) assert.ok(Math.abs(Math.hypot(...pose.q.subarray(i * 4, i * 4 + 4)) - 1) < 1e-3, `${id}: a turn is a turn`); }
  }
  for (const [move, seconds] of Object.entries(MOVE)) assert.equal(motion.clip(move).seconds, seconds, `${move} is drawn for as long as it takes`);
  // Where a bone ends up: follow the turns down from the root.
  const rig = createRig(meta, {}), fitted = { q: [], pelvis: [0, 0, 0] };
  const where = (id, time, name) => {
    fitPose(motion, rig, motion.sample(id, time), fitted); const world = [];
    rig.bones.forEach((bone, i) => { const t = i === motion.pelvis ? fitted.pelvis : bone.t; if (bone.parent < 0) { world[i] = { p: t, q: fitted.q[i] }; return; } const parent = world[bone.parent], [x, y, z, w] = parent.q, tx = 2 * (y * t[2] - z * t[1]), ty = 2 * (z * t[0] - x * t[2]), tz = 2 * (x * t[1] - y * t[0]); const r = [t[0] + w * tx + y * tz - z * ty, t[1] + w * ty + z * tx - x * tz, t[2] + w * tz + x * ty - y * tx]; const a = parent.q, b = fitted.q[i]; world[i] = { p: [parent.p[0] + r[0], parent.p[1] + r[1], parent.p[2] + r[2]], q: [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]] }; });
    return world[rig.index.get(name)].p;
  };
  assert.ok(Math.abs(where('idle', 0, 'foot_l')[1] - .1) < .06 && where('idle', 0, 'Head')[1] > 1.45, 'standing, the feet are on the ground');
  assert.ok(where('kick', .29, 'foot_r')[1] > .8 && where('kick', .29, 'foot_r')[2] > .5, 'a kick puts the foot out in front at waist height');
  const finger=motion.index.get('middle_02_r')*4;
  const rotation=(clip,time)=>motion.sample(clip,time).q.slice(finger,finger+4);
  assert.deepEqual(rotation('slap',.17),rotation('backhand',.21));
  assert.notDeepEqual(rotation('slap',.17),rotation('hookRight',.24));
  for (const [clip,foot] of [['stompRight','foot_r'],['stompLeft','foot_l']]) {
    const lifted=where(clip,.176,foot), planted=where(clip,.32,foot);
    assert.ok(lifted[1]-planted[1]>.25 && planted[1]<.2,clip+' drops the foot to roof height');
  }
  assert.ok(where('lowKick', .29, 'foot_r')[1]<.4 && where('lowKick', .29, 'foot_r')[2]>.25, 'a low kick extends near the ground');
  assert.ok(where('handsUp', 0, 'hand_l')[1] > 1.6 && where('handsUp', 0, 'hand_r')[1] > 1.6);
  assert.ok(where('lying', 0, 'Head')[1] < .45 && where('kneel', 0, 'pelvis')[1] < .65);
  assert.ok(where('cuffed', 0, 'hand_l')[2] < -.05 && where('cuffed', 0, 'hand_r')[2] < -.05, 'hands behind the back');
  assert.ok(where('climb', .22, 'hand_l')[1] > where('idle', 0, 'Head')[1] + .15, `reaching up for the edge: ${where('climb', .22, 'hand_l')[1].toFixed(2)}`);
  assert.ok(where('vault', .4, 'foot_r')[1] > where('idle', 0, 'foot_r')[1]+.35, 'the legs tuck above the collision root');
});

test('falls follow the impact direction, articulate loose limbs and settle into recovery',()=>{
  const rig=createRig(meta,{});
  function drop(vx,vz,wall=false){
    const actor={x:0,y:0,z:0,angle:0},r=receiveImpulse(actor,vx,vz,{fall:true,lift:2});
    const samples=[];
    for(let i=0;i<270 && actor.reaction;i++){
      stepImpulse(actor,1/60,(_,x,z)=>wall && x>.6?{x:.6,z,hit:{nx:-1,nz:0}}:{x,z},()=>0);
      const pose=fitPose(motion,rig,motion.sample(r.clip,r.time));
      fitFallPose(rig,pose,r,actor.angle);
      const world=restWorld(rig.bones.map((bone,j)=>({...bone,q:pose.q[j],t:j===motion.pelvis?pose.pelvis:bone.t})));
      const at=name=>new Vector3().fromArray(world[rig.index.get(name)].p);
      const head=at('Head'),hip=at('pelvis'),hand=at('hand_l'),elbow=at('lowerarm_l');
      assert.ok(Math.abs(hand.distanceTo(elbow)-Math.hypot(...rig.bones[rig.index.get('hand_l')].t))<.001);
      assert.ok(Number.isFinite(head.y) && head.y+actor.y>-.02);
      for(const name of ['calf_l','calf_r','hand_l','hand_r','lowerarm_l','lowerarm_r','foot_l','foot_r']){
        const clearance=at(name).y+actor.y;
        assert.ok(clearance>-.04,name+' went below the landing surface by '+(-clearance)+' at '+i);
      }
      samples.push({lean:head.sub(hip),hand,arm:pose.q[rig.index.get('lowerarm_l')].slice(),recover:r.recover});
    }
    assert.equal(actor.reaction,null);
    assert.ok(samples.at(-1).recover>=1.5);
    return samples;
  }
  const left=drop(6,0),right=drop(-6,0),forward=drop(0,6),blocked=drop(6,0,true);
  assert.ok(left[24].lean.x>.3 && right[24].lean.x<-.3 && forward[24].lean.z>.3);
  assert.ok(left[18].hand.distanceTo(blocked[18].hand)>.04,'the wrist responds to the sudden stop at a wall');
  assert.notDeepEqual(left[24].arm,right[24].arm);
});

test('the animator runs standing into walking into sprinting, and puts a punch, a jump and a fall over them', () => {
  const animator = createAnimator(motion), still = motion.newPose(), dt = 1 / 60;
  for (let i = 0; i < 30; i++) animator.update(dt, { speed: 0 });
  motion.blend(animator.update(dt, { speed: 0 }), animator.update(dt, { speed: 0 }), 0, still);
  const idle = motion.sample('idle', 0), differs = (a, b) => { let d = 0; for (let i = 0; i < a.q.length; i++) d += Math.abs(Math.abs(a.q[i]) - Math.abs(b.q[i])); return d; };
  assert.ok(differs(still, idle) < 2, 'at rest it is the idle');
  let pose; for (let i = 0; i < 60; i++) pose = animator.update(dt, { speed: 7.5 });
  assert.ok(differs(pose, idle) > 4, 'sprinting is not standing');
  animator.punch(false); assert.equal(animator.playing, 'jab'); for (let i = 0; i < 40; i++) animator.update(dt, { speed: 0 });
  assert.equal(animator.playing, null, 'a punch is over in half a second');
  animator.punch(true); assert.equal(animator.playing, 'cross', 'left, then right');
  for (let i = 0; i < 90; i++) pose = animator.update(dt, { speed: 0, grounded: false });
  assert.ok(differs(pose, motion.sample('air', 0)) > 1, 'a long drop becomes a fall');
  animator.update(dt, { speed: 0, grounded: true, impact: 12 }); assert.equal(animator.playing, 'roll', 'a hard landing is rolled out of');
  animator.play('kick'); for (let i = 0; i < 60; i++) pose = animator.update(dt, { speed: 0, guard: true });
  assert.ok(pose.q.every(Number.isFinite));
  for (let i = 0; i < 60; i++) pose = animator.update(dt, { speed: 0, held: 'kneel' });
  assert.ok(differs(pose, motion.sample('kneel', 0)) < 3);
});

test('a legacy appearance migrates from the editor and a newer saved design takes precedence', () => {
  const kept=new Map(), storage={getItem:key=>kept.get(key),setItem:(key,value)=>kept.set(key,value)};
  const old={...DEFAULT_DESIGN,hairStyle:'braids',skin:'#664422',legs:.54,browRidge:.35,eyeSpacing:-.24,muscle:-.6,age:12,topColour:'#b62441',glasses:'aviators',bag:'tote',beard:'goatee'};
  saveDesign(old,storage);
  const migrated=loadPerson(storage);
  assert.equal(migrated.height,heightOf(old)); assert.equal(migrated.hair,'braid01'); assert.equal(migrated.tone,old.skin);
  assert.equal(migrated.dials['upperlegs-height-decr-incr'],.54); assert.equal(migrated.topColour,old.topColour);
  assert.equal(migrated.dials['eyebrows-trans-backward-forward'],.35);
  assert.equal(migrated.dials['r-eye-trans-in-out'],-.24);
  assert.deepEqual([migrated.glasses,migrated.bag,migrated.beard],['aviators','tote','goatee']);
  kept.set('nyc.person','{');
  assert.deepEqual(loadPerson(storage),migrated);
  const next={...migrated,hat:'fedora01',bottomColour:null}; assert.ok(savePerson(next,storage));
  assert.deepEqual(loadPerson(storage),next); assert.deepEqual(JSON.parse(kept.get('nyc.character')),tidy(old));
});

test('saved glasses, beard and bag fit the eyes, jaw and torso of the updated body',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  for(const height of [1.5,1.95]){
    const built=human.build({v:2,height,age:40});
    const bones=built.rig.bones.map(()=>new Bone()), inverses=bones.map(()=>new Matrix4());
    const parts=fitAccessories(built,{glasses:'aviators',beard:'goatee',bag:'tote',hair:'#332211'},bones,inverses);
    for(const [name,joint] of [['Glasses lens','Head'],['Facial hair','Head'],['Bag','spine_03']]){
      const mesh=parts.find(p=>p.name===name);
      assert.equal(mesh.parent,bones[built.rig.index.get(joint)]);
      mesh.geometry.computeBoundingBox();
      const center=mesh.geometry.boundingBox.getCenter(new Vector3());
      assert.ok(center.toArray().every(Number.isFinite));
      if(name==='Glasses lens')assert.ok(center.distanceTo(new Vector3(...built.marks.eye_l))<.035);
      if(name==='Facial hair')assert.ok(center.y>built.marks.chin[1]-.02 && center.y<built.marks.eye_l[1]);
    }
    for(const p of parts){p.geometry.dispose();p.material.dispose();}
  }
});

test('each patrol crew wears the same fitted uniform in the car and on foot', () => {
  const binary = name => Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human = createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  assert.deepEqual(patrolAppearance('patrol-42'),patrolAppearance('patrol-42',0));
  assert.notEqual(patrolAppearance('patrol-42').member,patrolAppearance('patrol-42',1).member);
  for (const member of OFFICERS) {
    const look = patrolLookForMember(member), design = designOf(member,human);
    assert.equal(design.height,look.height);
    assert.equal(parseInt(design.tone.slice(1),16),look.skin);
    const wear = lookOf(design,human).wear;
    for (const detail of ['near','close']) {
      const {pieces,rig,marks} = human.build({...design,wear},{detail});
      const jacket = pieces.find(p=>p.id==='patrol-jacket'), kit = pieces.find(p=>p.kind==='uniform');
      assert.ok(jacket.fixedColour && jacket.map === kit.map);
      assert.ok(kit.position.every(Number.isFinite) && kit.normal.every(Number.isFinite));
      const head = rig.index.get('Head'), pelvis = rig.index.get('pelvis');
      const cap = [], belt = [];
      for (let i=0; i<kit.position.length/3; i++) {
        const joint = kit.skinIndex[4*i];
        assert.ok(joint===head || joint===pelvis);
        (joint===head ? cap : belt).push(kit.position[3*i+1]);
      }
      assert.ok(Math.min(...cap)>marks.eye_l[1] && Math.max(...cap)>marks.crown[1]-.025);
      assert.ok(Math.min(...belt)>rig.bind[pelvis].p[1]-.1 && Math.max(...belt)<rig.bind[pelvis].p[1]+.24);
    }
  }
});

test('skin along a fitted shirt is recessed at covered corners and unchanged on exposed faces', () => {
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  const garment='garment/male_casualsuit05-top';
  for (const detail of ['close','near']) {
    const body = wear => human.build({height:1.76,wear},{detail,skinOnly:true}).pieces[0];
    const bare = body([]), clothed = body([garment]);
    assert.ok(clothed.index.length<bare.index.length,'fully covered triangles are omitted');
    assert.ok(clothed.index.some(i=>Math.abs(clothed.position[3*i]-bare.position[3*i])>.008),
      'remaining covered corners sit farther under the cloth');
    for (const i of clothed.index) if (bare.position[3*i+1]>1.60) {
      assert.equal(clothed.position[3*i],bare.position[3*i]);
      assert.equal(clothed.position[3*i+1],bare.position[3*i+1]);
      assert.equal(clothed.position[3*i+2],bare.position[3*i+2]);
    }
  }
});

test('street outfits retain source textures, underlayers and independent garment dyes', () => {
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  const design={...designOf(8,human),top:'male_casualsuit05-top',bottom:'female_casualsuit01-bottom',
    shoes:'shoes04',hat:'fedora01',hatColour:'#524031'};
  const {wear,look}=lookOf(design,human);
  const {pieces}=human.build({...design,wear},{detail:'near'});
  const base=new URL('../dist/human/',import.meta.url);
  const {clothing,wardrobe}=streetWardrobe(pieces,design,look,base);
  const layer=id=>wardrobe[clothing.get(pieces.find(p=>p.id===id))-1];
  assert.equal(layer(design.top).tint,'top');
  assert.equal(layer(design.bottom).tint,'bottom');
  for(const id of [design.top+'2',design.top+'3']){
    assert.equal(layer(id).map,layer(design.top).map);
  }
  assert.equal(layer(design.top+'2').tint,null,'the striped undershirt keeps its print');
  assert.equal(layer(design.top+'3').tint,'top','the matching lapel takes the jacket dye');
  assert.equal(look.colours['garment/'+design.top+'3'],design.topColour);
  assert.equal(look.colours['garment/'+design.top+'2'],undefined);
  assert.equal(layer(design.hat).colour,design.hatColour);
  assert.equal(layer(design.hat).tint,'fixed');
  assert.equal(layer(design.shoes).tint,null);
  for(const piece of pieces.filter(p=>clothing.has(p))){
    assert.equal(layer(piece.id).map,new URL('tex/'+piece.map,base).href);
    assert.equal(layer(piece.id).normalMap,new URL('tex/'+piece.normalMap,base).href);
    assert.match(layer(piece.id).dyeBase,/^#[\da-f]{6}$/);
  }
  assert.ok(!clothing.has(pieces.find(p=>p.kind==='skin')));
});

test('packed street vertices preserve skin influence, lighting and tiled fabrics',()=>{
  const w=[1,0,0,0,.15,.34,.22,.29,.25,.25,.25,.25];
  const n=[-.87,.26,.12,0,1,0,0,-1,0],uv=[.17,.78,0,.016,1,.3];
  const packed=packStreetAttributes(n,uv,w);
  for(let i=0;i<w.length;i+=4){
    assert.equal(packed.skinWeight.slice(i,i+4).reduce((a,b)=>a+b,0),255);
    for(let k=0;k<4;k++)assert.ok(Math.abs(packed.skinWeight[i+k]/255-w[i+k])<1/255);
  }
  n.forEach((v,i)=>assert.ok(Math.abs(packed.normal[i]/127-v)<.004));
  uv.forEach((v,i)=>assert.ok(Math.abs(packed.uv[i]/65535-v)<.00001));
  assert.equal(packed.skinWeight.byteLength+packed.normal.byteLength+packed.uv.byteLength,33);
  assert.deepEqual([...packStreetAttributes([],[-1,2],[]).uv],[-1,2]);
});

test('on-demand street poses and grips exactly match a full animation sheet out of order',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  const design=designOf(5,human),{rig}=human.build(design,{detail:'near'});
  const full=poseSheet(motion,rig,STREET_CLIPS,design.walkStyle);
  const first=streetStarterSheet(motion,rig,design.walkStyle);
  assert.ok(first.poses.byteLength<full.poses.byteLength/10);
  const {rows}=sheetRows(motion),cache=posePages(motion,rows,rig,design.walkStyle,first);
  assert.ok(first.frames<=232,'stay within the old worker budget');
  for(const name of ['idle','walk','umbrella/walk','flinch','jog','cup/jog']){
    const row=rows.get(name);
    assert.ok(row.first+row.count<=first.frames,name);
    assert.equal(cache.page(row.first+row.count-1).poses,first.poses);
  }
  const stride=first.wide*4;
  for(const row of [...rows.values()].reverse().concat(rows.get('cutHair'))){
    for(let f=row.count-1;f>=0;f--){
      const at=row.first+f,part=cache.page(at),j=at-part.first;
      assert.deepEqual(part.poses.subarray(j*stride,(j+1)*stride),full.poses.subarray(at*stride,(at+1)*stride),row.id);
      assert.deepEqual(part.palms.subarray(j*3,j*3+3),full.palms.subarray(at*3,at*3+3),row.id);
    }
  }
  assert.deepEqual(cache.shears,full.shears);
});

test('street LODs share the textured cast, colours, fitted pose frames and the grip on a carried prop', async () => {
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  const look=dress('office',seeded(18)), member=look.member, design=designOf(member,human);
  assert.deepEqual(designOf(member,human),design);
  for(const woman of [true,false]) assert.equal(memberInfo(memberFor(seeded(3),null,'office',woman)).woman,woman);
  assert.ok(STREET_CLIPS.every(id=>motion.clips.has(id)));
  const built=human.build(design,{detail:'near'}), rig=built.rig, sheet=poseSheet(motion,rig);
  const geometry=body=>({...body,cloth:new Uint16Array(body.position.length/3)});
  const payload={...sheet,rig,height:built.height,near:geometry(built.pieces[0]),far:geometry(human.build(design,{detail:'far'}).pieces[0]),atlas:{close(){}}};
  let requests=0;
  let finishOutfit;
  const outfit=member+VARIANT_STEP;
  const figures=createFigures({motion,capacity:8,castOnly:true,grow:{member:async id=>{
    requests++;
    return id===outfit?new Promise(resolve=>{finishOutfit=()=>resolve(payload);}):payload;
  }}});
  try {
    figures.ask(member); figures.ask(member); await new Promise(resolve=>setImmediate(resolve)); assert.equal(requests,1);
    const type=figures.types.get(member), height=1.86;
    const falling={heading:.4,x:0,y:0,z:0};
    const reaction=receiveImpulse(falling,3,1,{fall:true,lift:1});
    stepImpulse(falling,.12,(_,x,z)=>({x,z}),()=>0);
    figures.begin();
    figures.trackContact(falling);
    figures.add(member,0,falling.y,0,.4,height,look,6,reaction.clip,reaction.time,null,0,0,null,reaction,falling);
    const second={heading:0,x:4,y:0,z:0},other=receiveImpulse(second,-4,1,{fall:true});
    stepImpulse(second,.16,(_,x,z)=>({x,z}),()=>0);
    figures.add(member,4,0,0,0,height,look,32,other.clip,other.time,null,0,0,null,other);
    figures.end();
    const marker=new Vector3();
    assert.ok(figures.contactJoint(falling,'pelvis',marker));
    assert.ok(Number.isFinite(marker.length()) && marker.y>falling.y && marker.y<falling.y+height);
    assert.ok(!figures.contactJoint(second,'pelvis',marker));
    const joint=(actor,name)=>{
      const point=new Vector3();
      return figures.posedJoint(actor,name,point) ? point : null;
    };
    const head=joint(falling,'Head');
    const fired=nearestShotActor({x:head.x,y:head.y+3,z:head.z},{x:0,y:-1,z:0},6,[falling],[],
      actor=>shotPose(joint,actor));
    assert.equal(fired?.zone,'head','the shot meets the posed head of the falling rig');
    const shader={uniforms:{},vertexShader:'',fragmentShader:''};
    type.material.onBeforeCompile(shader);
    const palette=shader.uniforms.uNycFalls.value, rowSize=palette.image.width*4;
    assert.deepEqual(palette.updateRanges,[],'the fitted rows are sent whole: sending them row by row makes three ask the card for its settings and wait');
    assert.ok(palette.version>0);
    const sharedPoses=shader.uniforms.uNycPoses.value;
    assert.ok(sharedPoses.image.height<sheet.frames);
    assert.equal(sharedPoses.image.width,sheet.wide);
    assert.equal(type.near.anim.itemSize,4,'two poses, blend and room light index');
    assert.equal(type.near.anim.getW(0),-1,'outside the lit shops');
    const inputs=type.near.anim.data;
    assert.ok(inputs.isInstancedInterleavedBuffer);
    const attributes=['anim','top','bottom','groom','swing','speech'].map(key=>type.near[key]).filter(Boolean);
    assert.equal(inputs.stride,attributes.length*4);
    for(const [i,attr] of attributes.entries()){
      assert.equal(attr.data,inputs);
      assert.equal(attr.offset,i*4);
    }
    assert.deepEqual(inputs.updateRanges,[{start:0,count:type.near.mesh.count*inputs.stride}],'only visible instances are sent');
    assert.deepEqual(type.near.mesh.instanceMatrix.updateRanges,[{start:0,count:type.near.mesh.count*16}]);
    assert.notDeepEqual(palette.image.data.subarray(0,rowSize),palette.image.data.subarray(rowSize,rowSize*2));
    assert.equal(type.far.anim.getX(0),-2);
    assert.equal(type.near.anim.getX(0),-1,'the falling citizen draws their own simulated joint matrices');
    // Drink models sit on their base. Read the point at sleeve height
    // in world space, including any tilt of the drawn cup.
    const heldPoint=(kind,placed)=>{
      const vessel=coffeeVessel(kind);
      return new Vector3(0,vessel?vessel.height*vessel.grip:0,0).applyMatrix4(placed);
    };
    for(const [carry,clip,weight,dist] of [['cup','walk',1,6],['cup','walk',.6,36],['tray','seatChair',.4,6],['tray','seatChair',1,45],
      ['umbrella','walk',.65,6],['umbrella','idle',1,34]]) {
      const rain=carry==='umbrella';
      figures.begin(.016,null,rain);
      const y=12+(clip==='seatChair'?.45*weight:0), heading=1.6, time=.32;
      const person=rain?{...look,member:2,height}:look;
      assert.ok(figures.add(member,7,y,-9,heading,height,person,dist,clip,time,'idle',.2,1-weight,
        rain?null:carry,null,rain?{state:'walk',run:{}}:null));
      figures.end();
      const to=dist>30?type.far:type.near, matrix=new Matrix4();
      assert.equal(to.mesh.count,1);to.mesh.getMatrixAt(0,matrix);
      const lighting=to.anim.getW(0);
      assert.equal(Math.floor(lighting),-1);
      assert.equal(lighting-Math.floor(lighting),clip==='seatChair'?.5:0,'the hem can hang below the cushion');
      const prop=figures.group.getObjectByName(rain?'Rain umbrellas':carry), placed=new Matrix4();
      assert.equal(prop.count,1);prop.getMatrixAt(0,placed);
      const offset=gripOffsetFor(rig,rain?'cup':carry), hand=rig.index.get('hand_l');
      const modelPoint=qrot(rig.bind[hand].q,offset).map((v,i)=>v+rig.bind[hand].p[i]);
      // Read back exactly the two skinning matrices sampled by the GPU, then
      // move the same point on the bind hand to the drawn instance in the room.
      const compact=motion.bones.slice(0,hand).filter(b=>!/^(index|middle|ring|pinky|thumb)_/.test(b.name)).length;
      const at=(f,k)=>{const start=(f*sheet.wide+compact*3+k)*4;
        return [...modelPoint,1].reduce((sum,v,i)=>sum+v*DataUtils.fromHalfFloat(shader.uniforms.uNycPoses.value.image.data[start+i]),0);};
      const a=to.anim.getX(0), b=to.anim.getY(0), t=to.anim.getZ(0);
      const grip=new Vector3(...[0,1,2].map(i=>at(a,i)*(1-t)+at(b,i)*t)).applyMatrix4(matrix);
      assert.ok(grip.distanceTo(heldPoint(carry,placed))<.002,carry+' stays in the drawn palm at '+dist+' m');
    }
    // A near-stationary pivot can have a chair clip with both feet still
    // carrying the body. The cup must meet the next stride at that height.
    const walker={seat:{seatKind:'chair',seatHeight:.47},sitting:true,patioStop:{},look};
    let previous;
    for(const [clip,w] of [['seatChair',.003],['seatChair',0],['walk',0]]){
      walker.seat.weight=w;
      figures.begin(1/60);
      assert.ok(figures.add(member,0,.47*w,0,0,height,look,4,clip,.4,'idle',.2,1-w,'cup',null,walker));
      figures.end();
      const cup=figures.group.getObjectByName('cup'),matrix=new Matrix4();
      assert.equal(cup.count,1);
      cup.getMatrixAt(0,matrix);
      const grip=heldPoint('cup',matrix);
      if(previous)assert.ok(grip.distanceTo(previous)<.012,'cup jumped '+grip.distanceTo(previous)+' metres');
      previous=grip;
    }
    assert.ok(type.near.mesh.geometry.getAttribute('position').count>type.far.mesh.geometry.getAttribute('position').count);
    figures.begin();
    const submitOutfit=()=>figures.add(outfit,0,0,0,0,height,look,5,'idle',0,null,0,0);
    assert.equal(submitOutfit(),false,'even a loaded version of their face does not substitute for their outfit');
    figures.end();
    assert.equal(type.near.mesh.count,0);
    assert.equal(figures.group.getObjectByName('Rain umbrellas').visible,false);
    finishOutfit();await new Promise(resolve=>setImmediate(resolve));
    figures.begin();assert.equal(submitOutfit(),true);figures.end();
    assert.equal(figures.types.get(outfit).near.mesh.count,1);
    figures.begin();
    const before=sharedPoses.image.height;
    assert.ok(figures.add(member,0,0,0,0,height,look,5,'walk',.037,null,0,0));
    const first=sharedPoses.image.data.slice(0,rowSize);
    for(const who of [member,outfit])for(const distance of [5,32]){
      for(let i=(who===member && distance===5?1:0);i<8;i++)
        assert.ok(figures.add(who,i,0,0,.7,height,look,distance,'walk',i*.087,null,0,0));
    }
    figures.end();
    assert.ok(sharedPoses.image.height>before,'several appearances and distances can outgrow the initial pose table');
    const otherShader={uniforms:{},vertexShader:'',fragmentShader:''};
    figures.types.get(outfit).material.onBeforeCompile(otherShader);
    assert.strictEqual(otherShader.uniforms.uNycPoses.value,sharedPoses);
    assert.deepEqual(sharedPoses.image.data.slice(0,rowSize),first,'growing the table preserves the first actor');
    assert.equal(type.near.anim.getX(0),0);
    assert.ok(figures.types.get(outfit).far.anim.getX(7)>=before);
  } finally {figures.dispose();}
});

test('dine-in and takeaway shoppers keep their appearance and carry their order to the right place',()=>{
  const place={kind:'coffee',id:'test',name:'Cafe',x:0,z:0};
  const plan=planRoom({place,x:0,z:0,width:9,tx:1,tz:0,nx:0,nz:1});
  const view={plan,actors:[],occupied:new Set(),floor:6,door:{push(){}}};
  populateShop(view);const before=new Set(view.occupied);
  view.menu=[{name:'Coffee',effect:'pep',price:3}];
  const look=dress('casual',seeded(7)), person={look,x:0,y:6,z:2,age:3,phase:0,state:'walk',run:{}};
  let sales=0,seated=false,rising=false;
  inviteCustomer(view,[person],40,()=>sales++);
  assert.ok(person.visit);
  for(let t=40;t<160 && person.visit;t+=.05){
    person.visit.step(person,.05,t);
    if(person.seat?.weight===1 && person.visit?.phase==='drinking') {seated=true;assert.equal(portionBase(person.carry),'mug');assert.ok(view.occupied.has(person.spot));}
    if(person.seat?.leaving && person.seat.weight>0 && person.seat.weight<1) rising=true;
    assert.strictEqual(person.look,look);
  }
  assert.ok(seated && rising);assert.equal(person.state,'walk');assert.equal(person.carry,null);
  assert.equal(sales,1);assert.deepEqual(view.occupied,before);assert.equal(view.visitor,null);assert.equal(person.z,2);
  const next={...person,look:dress('office',seeded(5)),shoppedUntil:0};
  const outfit=next.look;
  inviteCustomer(view,[next],250,()=>sales++);
  assert.ok(next.visit);
  for(let t=250;t<370 && next.visit;t+=.05)next.visit.step(next,.05,t);
  assert.equal(sales,2);assert.equal(next.state,'walk');assert.equal(next.carry,'drink-togo-coffee');assert.strictEqual(next.look,outfit);
});

test('a look made elsewhere is given a consistent adult cast member', () => {
  const man={top:0x112233,bottom:0x445566,hair:0x101010,skin:0xb98563,kit:0}, woman={...man,kit:KIT.woman};
  assert.equal(memberInfo(memberOf(man)).woman,false); assert.equal(memberInfo(memberOf(woman)).woman,true);
  assert.equal(memberOf(man),memberOf({...man,member:undefined}));assert.ok(!memberInfo(memberOf(man)).child);
});

const street = () => { const points = [[-40, 3], [40, 3]]; return [{ id: 'walk', points, lengths: [0, 80], normals: [[0, 1]], length: 80, depth: 3 }]; };
const someone = (x, z, extra = {}) => ({ run: null, s: 40, way: 1, lane: 1, look: dress('casual', seeded(3)), state: 'walk', hop: null, wait: 0, bold: false, phase: 0, y: 0, sample: 1, age: 5, shove: [0, 0], x, z, heading: 0, ...extra });

test('street witnesses take in a gun from their own line of sight, and answer it in their own time', () => {
  const walks=street(), crowd=createCrowd({life:{crowding:()=>0,wardrobe:()=>({})},random:()=>.05});
  try {
    // The gunman stands on the sidewalk at the origin, pointing along it.
    const on=(x,extra)=>someone(x,1.5,{run:walks[0],s:40+x,...extra});
    const facing=on(6,{heading:-Math.PI/2,way:-1}), turned=on(14,{heading:Math.PI/2}), hidden=on(3,{heading:-Math.PI/2,way:-1});
    const upstairs=on(4,{y:8,heading:-Math.PI/2,way:-1}), behind=on(-2,{heading:Math.PI/2}), vendor=someone(-3,2.5);
    crowd.people.push(facing,turned,hidden,upstairs,behind);
    const gun={kind:'gun',angle:Math.PI/2,raised:true,y:0,sight:person=>person!==hidden,bystanders:[vendor],time:5};
    assert.equal(crowd.alarm(0,1.5,20,0,gun),3);
    assert.ok(facing.fear && behind.fear);assert.equal(vendor.absentUntil,65);
    for (const person of [turned,hidden,upstairs]) assert.equal(person.fear,undefined);
    // It takes a moment to believe: nobody has moved yet.
    for (const person of [facing,behind]) assert.equal(person.state,'walk');
    assert.equal(crowd.people.length,6,'the vendor joined the crowd once');
    const frame={walks,focus:{x:0,z:0},junctions:[],cars:[],time:5,player:{x:0,z:1.5,y:0,mode:'walk',armed:true,angle:Math.PI/2}};
    let since=0;
    const tick=(seconds,armed=true)=>{
      for(let i=0;i<seconds*30;i++){
        frame.time+=1/30;crowd.update(1/30,frame);
        if(armed && (since+=1/30)>=.4){since=0;crowd.alarm(0,1.5,20,0,{...gun,bystanders:[],time:frame.time});}
      }
    };
    tick(4.5);
    // With the muzzle on them at six metres they stop with their hands up, turned to it.
    assert.equal(facing.state,'cower');assert.equal(facing.held,true);
    assert.ok(Math.abs(facing.x-6)<1 && Math.cos(facing.heading+Math.PI/2)>.95);
    // Two metres behind the gun and not covered by it: a few steps backwards with eyes on it, then away.
    assert.equal(behind.state,'flee');assert.ok(behind.x<-2.3);
    tick(1.5);
    assert.ok(behind.x<-9,'they keep going while the gun is out');
    // The gun is put away: the hands come down and they leave, and do not walk back past where it was.
    tick(4,false);
    assert.equal(facing.held,false);assert.ok(facing.x>8);
    tick(8,false);
    assert.equal(facing.state,'walk');assert.ok(facing.avoid && facing.way>0 && facing.x>12);
  } finally { crowd.dispose(); }
});
test('a car that hits someone knocks them down, one that nearly does makes them start back, and being barged into staggers them', () => {
  const life = { crowding: () => 0, wardrobe: () => ({ casual: 1 }) }, walks = street();
  const crowd = createCrowd({ life, capacity: 8, range: 60, random: seeded(4) }), context = cars => ({ walks, focus: { x: 0, z: 0 }, hours: 12, time: 0, junctions: [], cars, player: null });
  const person = someone(0, 2, { run: walks[0] }); crowd.people.push(person);
  // Fast, and straight into them.
  crowd.update(.016, context([{ id: 'a', x: 0, z: 1.2, angle: 0, speed: 9, velocityX: 0, velocityZ: 9, controlled: true }]));
  assert.equal(person.state, 'down'); assert.equal(person.clip, 'knocked'); assert.ok(person.vz > 4, 'thrown the way the car was going');
  assert.deepEqual(crowd.struck.map(hit => [hit.player, hit.speed]), [[true, 9]]);
  const z = person.z; crowd.update(.1, context([])); assert.ok(person.z > z + .3 && crowd.struck.length === 0);
  for (let i = 0; i < 120 && person.state === 'down'; i++) crowd.update(.1, context([]));
  assert.notEqual(person.state, 'down', 'at that speed they get up again');
  // Faster still, and they do not.
  const other = someone(10, 3, { run: walks[0] }); crowd.people.push(other);
  crowd.update(.016, context([{ id: 'b', x: 10, z: 2.5, angle: 0, speed: 16, velocityX: 0, velocityZ: 16, controlled: true }]));
  for (let i = 0; i < 300; i++) crowd.update(.1, context([]));
  assert.equal(other.state, 'down'); assert.equal(other.out, true);
  // Bearing down fast from twelve metres off: out of its line, by a step for some and a dive for others
  // (street-threat.test.js has who does which). Either way they are clear of it and back on their feet.
  const third = someone(-20, 3, { run: walks[0], s: 20 }); crowd.people.push(third);
  const beforeDodge = third.x;
  crowd.update(.016, context([{ id: 'c', x: -20.4, z: -9, angle: 0, speed: 12, velocityX: 0, velocityZ: 12, controlled: true }]));
  assert.equal(crowd.scares, 1);
  assert.ok(third.trafficDodge || third.state === 'down', 'on their way out of its line');
  for (let i = 0; i < 8; i++) crowd.update(.05, context([]));
  assert.ok(third.x > beforeDodge + .5, 'clear of the car’s line');
  for (let i = 0; i < 60 && third.state === 'down'; i++) crowd.update(.1, context([]));
  assert.equal(third.state, 'walk'); assert.ok(!third.dead && !third.out);
  // Traffic passing in its lane does not make the sidewalk jump.
  const fourth = someone(-30, 3, { run: walks[0], s: 10 }); crowd.people.push(fourth);
  crowd.update(.016, context([{ id: 'd', x: -30.4, z: -9, angle: 0, speed: 12, velocityX: 0, velocityZ: 12, _edge: {} }]));
  assert.notEqual(fourth.clip, 'flinch');
  // On foot: walking into someone staggers them, running into them puts them on the ground for a moment.
  const fifth = someone(30, 3, { run: walks[0], s: 70 }); crowd.people.push(fifth);
  crowd.update(.016, { ...context([]), player: { mode: 'walk', x: 30, z: 2.6, velocityX: 0, velocityZ: 4 } });
  assert.equal(fifth.clip, 'stumble'); assert.equal(fifth.state, 'walk'); assert.deepEqual(crowd.bumps, [{ person:fifth, pace:4, hard:false }]);
  fifth.bumped = 0;
  crowd.update(.016, { ...context([]), player: { mode: 'walk', x: fifth.x + fifth.shove[0], z: fifth.z + fifth.shove[1] - .4, velocityX: 0, velocityZ: 8 } });
  assert.equal(fifth.state, 'down'); assert.equal(fifth.calm, true);
  for (let i = 0; i < 50 && fifth.state === 'down'; i++) crowd.update(.1, context([]));
  assert.equal(fifth.state, 'walk', 'up again and on their way, not running');
  crowd.dispose();
});

test('a kick lands harder than a punch, a driver can be thrown out, and a street takes fright', () => {
  const life = { crowding: () => 0, wardrobe: () => ({ casual: 1 }) }, walks = street(), crowd = createCrowd({ life, capacity: 16, range: 60, random: seeded(8) });
  const person = someone(0, 1.6, { run: walks[0] }); crowd.people.push(person);
  assert.equal(crowd.strike(0, 0, 0, { reach: 2.1, power: 2 }), person); assert.equal(person.hp, 1); assert.equal(person.clip, 'stumble');
  crowd.strike(0, 0, 0, { reach: 2.1, power: 2 }); assert.equal(person.state, 'down'); assert.equal(person.clip, 'knocked');
  Object.assign(person,{z:1,dead:false,out:false});
  const player={x:0,z:0,y:0,angle:0};
  assert.equal(crowd.meleeTarget(player),person);
  assert.equal(crowd.strike(0,0,0),null);
  assert.equal(crowd.strike(0,0,0,{low:true,power:2}),person);
  assert.equal(person.state,'down'); assert.equal(person.reaction.clip,'lying');
  person.dead=true;
  assert.equal(crowd.meleeTarget(player),null);
  const driver = crowd.throwOut(5, 0, 1, 12); assert.equal(driver.state, 'down'); assert.equal(driver.clip, 'thrown'); assert.equal(crowd.count, 2);
  const context = { walks, focus: { x: 0, z: 0 }, hours: 12, time: 0, junctions: [], cars: [], player: { mode: 'drive', x: 0, z: 0 } };
  for (let i = 0; i < 60 && driver.state === 'down'; i++) crowd.update(.1, context);
  assert.equal(driver.state, 'flee', 'and runs');
  for (let i = 0; i < 60 && driver.state === 'flee'; i++) crowd.update(.1, context);
  assert.equal(driver.run, walks[0], 'onto the nearest sidewalk'); assert.equal(driver.state, 'walk');
  for (let i = 0; i < 6; i++) crowd.people.push(someone(i * 2 - 6, 3, { run: walks[0], s: 34 + i * 2 }));
  // A scuffle between two of them: the rest hear it.
  assert.ok(crowd.alarm(1, 3, 9) >= 6);
  const startled = crowd.people.filter(p => p.fear), gaps = startled.map(p => Math.hypot(p.x - 1, p.z - 3));
  assert.ok(startled.length >= 6 && startled.every(p => p.state === 'walk'), 'it takes each of them a moment');
  for (let i = 0; i < 40; i++) crowd.update(.1, context);
  assert.ok(startled.some(p => p.state === 'flee') && startled.every((p, i) => Math.hypot(p.x - 1, p.z - 3) > gaps[i] - .7), 'they back off, hurry away or stop to look');
  crowd.dispose();
});

test('the player kicks, vaults a car, and takes a moment over a car door', () => {
  const car = { id: 'car-7', x: 0, z: 3, angle: Math.PI / 2, parked: true, _kerb: true, type: 'sedan' };
  const sim = { player: { mode: 'walk', x: 0, z: 0, y: 0, angle: 0, grounded: true, speed: 3 }, cars: [car], room: null, moveEvents: [],
    _nearCar: (x, z) => Math.abs(z - 3) < 1.3 && Math.abs(x) < 2.6 ? { car } : null, isBlocked: () => false, _sampleSurface: () => ({ elevation: 0 }), entered: 0,
    interact() { if (this._entering === car) { this.entered++; this.player.mode = 'drive'; } return true; } };
  assert.ok(startKick(sim)); assert.equal(sim.player.move.kind, 'kick'); assert.equal(startKick(sim), false, 'one at a time');
  let ticks = 0; while (stepMove(sim, .05)) ticks++;
  assert.ok(Math.abs(ticks * .05 - MOVE.kick) < .11); assert.deepEqual(sim.moveEvents.map(event => event.kind), ['swing','kick']); assert.ok(sim.player.guard > 3, 'squared up afterwards');
  // Walked up to the side of a car a pace away: up onto it.
  sim.player.z = 1; sim.moveEvents.length = 0; car.y = 0;
  assert.ok(tryVault(sim)); assert.equal(sim.player.move.kind, 'climb'); while (stepMove(sim, .05));
  assert.ok(Math.abs(sim.player.y - carTop(car, sim.player.x, sim.player.z)) < 1e-6 && sim.player.y > .9, 'standing on the car');
  assert.equal(carUnder(sim, sim.player.x, sim.player.z, sim.player.y).car, car); assert.equal(carUnder(sim, 0, 0, 0), null, 'beside it is not on it');
  // Run at it: over it.
  Object.assign(sim.player, { z: 1, y: 0, velocityZ: 7 }); sim.moveEvents.length = 0;
  assert.ok(tryVault(sim)); assert.equal(sim.player.move.kind, 'vault');
  // A van stands too tall to go over: run at it and it is still climbed.
  sim.player.move = null; sim.player.grounded=true; car.shape = 'van'; sim.player.velocityZ = 7;
  assert.ok(tryVault(sim)); assert.equal(sim.player.move.kind, 'climb'); assert.ok(sim.player.move.to.y > 1.9);
  sim.player.move = null; car.shape = undefined; sim.player.velocityZ = 7; assert.ok(tryVault(sim)); assert.equal(sim.player.move.kind, 'vault');
  let highest = 0; while (stepMove(sim,.05)) { highest=Math.max(highest,sim.player.y); assert.equal(sim.player.grounded,false); }
  assert.ok(sim.player.z > 4.3 && highest > 1.42 && sim.player.grounded && sim.player.velocityZ>2, `landed at ${sim.player.z.toFixed(1)}`);
  // Nothing in the way: an ordinary jump.
  assert.equal(tryVault(sim), false);
  // A ledge at head height is climbed.
  sim._sampleSurface = (x, z) => ({ elevation: z > 5.2 ? 1.8 : 0 }); sim.player.z = 4.8;
  assert.ok(tryVault(sim)); assert.equal(sim.player.move.kind, 'climb'); while (stepMove(sim, .05));
  assert.ok(Math.abs(sim.player.y - 1.8) < 1e-6 && sim.player.z > 5.2);
  // A car left at the kerb: locked or not is the same each time, and getting in takes as long as the movement does.
  assert.equal(lockedAt(car), lockedAt({ id: 'car-7' })); assert.ok([...Array(200)].filter((_, i) => lockedAt({ id: 'car-' + i })).length > 70);
  Object.assign(sim.player, { x: -1.5, z: 1.2, y: 0 }); sim._sampleSurface = () => ({ elevation: 0 }); sim.moveEvents.length = 0;
  assert.ok(beginEntry(sim, car)); const kind = sim.player.move.kind; assert.equal(kind, lockedAt(car) ? 'breakIn' : 'door');
  let seconds = 0; while (stepMove(sim, .05)) seconds += .05;
  assert.equal(sim.entered, 1); assert.ok(Math.abs(seconds - MOVE[kind]) < .11); assert.equal(car._driven, true);
  sim.player.mode = 'walk'; assert.ok(beginEntry(sim, car)); assert.equal(sim.player.move.kind, 'door', 'a car already driven is just opened');
  while (stepMove(sim, .05));
  // Somebody is driving this one.
  const taxi = { id: 'taxi-1', x: 0, z: 3, angle: Math.PI / 2, parked: false, _edge: {}, speed: 2, type: 'taxi' };
  // The taxi replaces the first car at the same coordinates. Retiring the
  // original collider leaves the panel clear on the second interaction.
  sim.cars=[taxi];sim._nearCar=()=>null;sim.player.mode='walk';sim.moveEvents.length=0;
  sim.interact = function () { this.entered++; this.player.mode = 'drive'; return true; };
  assert.ok(beginEntry(sim, taxi)); assert.equal(sim.player.move.kind, 'carjack'); assert.equal(taxi.speed, 0); while (stepMove(sim, .05));
  assert.deepEqual(sim.moveEvents.map(event => event.kind), ['thrown', 'entered']);
});

test('the pistol comes out, fires a round at a time, and takes a moment over a new magazine', () => {
  const sim = { player: { mode: 'walk', x: 0, z: 0, y: 0, angle: 0, grounded: true }, cars: [], room: null, moveEvents: [], elapsed: 0 };
  assert.equal(fireGun(sim), false, 'not while it is put away');
  assert.ok(toggleGun(sim)); assert.equal(sim.player.armed, true); assert.equal(sim.player.rounds, GUN.rounds);
  assert.ok(fireGun(sim)); assert.equal(fireGun(sim), false, 'not twice in the same instant');
  assert.deepEqual(sim.moveEvents.map(event => event.kind), ['shot']); assert.ok(sim.moveEvents[0].y > 1);
  let shots = 1;
  for (let t = 0; t < 6 && shots < GUN.rounds; t += .05) { stepMove(sim, .05); if (fireGun(sim)) shots++; }
  assert.equal(shots, GUN.rounds); assert.ok(sim.player.reloading > 0);
  stepMove(sim, .4); assert.equal(fireGun(sim), false, 'empty');
  for (let t = 0; t < GUN.reload; t += .05) stepMove(sim, .05);
  assert.equal(sim.player.rounds, GUN.rounds); assert.ok(fireGun(sim));
  assert.ok(toggleGun(sim)); assert.equal(sim.player.armed, false);
});

test('reloading early and holstering preserve the remaining game ammo',()=>{
  const sim={player:{mode:'walk'},elapsed:1};
  toggleGun(sim);assert.equal(reloadGun(sim),false);
  fireGun(sim);assert.equal(reloadGun(sim),true);assert.equal(reloadGun(sim),false);
  stepMove(sim,.2);toggleGun(sim);stepMove(sim,3);toggleGun(sim);
  assert.equal(sim.player.rounds,GUN.rounds-1);
  sim.player.rounds=1;assert.equal(fireGun(sim),true);
  toggleGun(sim);toggleGun(sim);assert.equal(sim.player.rounds,0);
  assert.equal(fireGun(sim),false);stepMove(sim,GUN.reload);
  assert.equal(sim.player.rounds,GUN.rounds);
});

test('both hands keep the thumb and index in contact with a pinched utensil across builds',async()=>{
  const {fingerPose,pinchOffset}=await import('../dist/hand-poses.js');
  const {qinv}=await import('../dist/body.js');
  for(const height of [1.53,1.78,2.05])for(const side of ['l','r']){
    const rig=createRig(meta,{height}),bones=rig.bones.map(b=>({...b}));
    for(const [i,q] of fingerPose(rig,'pinch',side))bones[i].q=q;
    const frame=restWorld(bones),wrist=frame[rig.index.get('hand_'+side)];
    const centre=qrot(wrist.q,pinchOffset(rig,side)).map((v,i)=>v+wrist.p[i]);
    for(const digit of ['thumb','index']){
      const i=rig.index.get(digit+'_03_'+side),rest=rig.bones[i];
      const pad=qrot(frame[i].q,qrot(qinv(rest.q),rest.t)).map((v,j)=>frame[i].p[j]+v*.74);
      assert.ok(Math.hypot(...pad.map((v,j)=>v-centre[j]))<.012,side+' '+digit+' touches the handle');
    }
  }
});

test('cycling keeps the rider on the saddle with grips on the bars and shoes on opposite pedals',async()=>{
  const {fitCyclist,pedalPoint}=await import('../dist/cycling.js');
  for(const height of [1.55,1.76,1.93]){
    const rig=createRig(motion,{height}),scale=rig.height/1.76;
    for(const stop of [false,true])for(let i=0;i<8;i++){
      const phase=i*Math.PI/4;
      const pose=fitCyclist(rig,fitPose(motion,rig,motion.sample(stop?'cycleStop':'cycle',i*.92/8)),phase,stop);
      const at=restWorld(rig.bones.map((b,id)=>({...b,q:pose.q[id],t:id===motion.pelvis?pose.pelvis:b.t})));
      for(const suffix of ['l','r']){
        const foot=rig.index.get('foot_'+suffix),side=Math.sign(rig.world[foot].p[0]),ankle=at[foot].p;
        const pedal=(stop && suffix==='l'?[side*.25,.013,-.18]:pedalPoint(side,phase)).map(v=>v*scale);
        assert.ok(Math.hypot(ankle[0]-pedal[0],ankle[1]-rig.world[foot].p[1]-pedal[1],ankle[2]+.075*scale-pedal[2])<.045,'shoe at '+height+' '+suffix+' '+stop);
        const hand=at[rig.index.get('hand_'+suffix)],knuckle=rig.bones[rig.index.get('middle_01_'+suffix)].t;
        const offset=qrot(hand.q,knuckle.map(v=>v*.7)),grip=hand.p.map((v,j)=>v+offset[j]);
        const distance=Math.hypot(grip[0]-side*.232*scale,grip[1]-1.08*scale,grip[2]-.36*scale);
        assert.ok(distance<.045,'hand at '+height+' '+suffix+' '+distance);
      }
    }
  }
});

test('the phone grip places the skinned thumb on the glass across hand sizes and regrips for high taps',async()=>{
  const {setHandSource,viewHand}=await import('../dist/view-hand.js');
  const {createScreenGrip}=await import('../dist/phone-hand.js');
  const {MeshStandardMaterial}=await import('../dist/vendor/three.module.min.js');
  const asset=name=>readFileSync(new URL('../dist/human/'+name,import.meta.url));
  const human=createHuman(JSON.parse(asset('human.json')),Uint8Array.from(asset('body.bin')).buffer,
    Uint8Array.from(asset('parts.bin')).buffer,meta);
  for(const height of [1.1,1.55,1.76,1.95,2.15]){
    const built=human.build({height},{detail:'close'}),material=new MeshStandardMaterial();
    setHandSource(built,built.pieces.map(p=>({name:p.kind+'/'+p.id,material})));
    const hand=viewHand('r'),place=createScreenGrip(hand);
    place(.032,-.035);
    const lowerGrip=hand.group.position.y,mesh=hand.group.children[0];
    const ids=mesh.geometry.attributes.skinIndex, vertex=new Vector3();
    for(const x of [-.038,0,.038])for(const y of [-.072,0,.072]){
      place(x,y);
      const grip=hand.group.position.clone();
      if(y>0)assert.ok(grip.y-lowerGrip>.04,'the hand slides up the case');
      const target=new Vector3(x,y,.006);
      hand.group.updateMatrixWorld(true);
      let closest=Infinity;
      for(let i=0;i<ids.count;i++){
        const name=mesh.skeleton.bones[ids.getX(i)].name;
        if(!name.startsWith('thumb_'))continue;
        mesh.getVertexPosition(i,vertex).applyMatrix4(mesh.matrixWorld);
        if(name==='thumb_03_r')closest=Math.min(closest,vertex.distanceTo(target));
        if(Math.abs(vertex.x)<.038 && Math.abs(vertex.y)<.072)
          assert.ok(vertex.z>=.0058,'thumb skin clears the glass');
      }
      assert.ok(closest<.0035,'the pad lands within 3.5 mm of the target');
      place(x,y);
      assert.ok(hand.group.position.distanceTo(grip)<1e-8,'holding a target keeps the grip steady');
    }
    hand.dispose();material.dispose();
  }
});

test('a planted reversal shifts support without sliding both shoes or crossing the ankles',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  const up=new Vector3(0,1,0);
  for(const [id,height] of [[5,1.55],[29,1.76],[56,2.02]]){
    const {rig}=human.build({height,gait:castGait(id)},{detail:'near'});
    for(const arc of [1.21,-2.55,Math.PI]){
      const actor={x:3,z:5,heading:0,look:{height,member:id}};
      let previous,lift=0;
      for(let tick=1;tick<=60;tick++){
        hurry(actor,arc,1/60,[],()=>true);
        if(!actor.haste.pivot || actor.haste.speed>.53)break;
        const pose=fitPose(motion,rig,motion.sample('idle',tick/60));
        streetStance(rig,pose,tick/60,0,true);
        fitHurry(rig,pose,actor,1);
        const fit=limbFit(rig,pose);
        const feet=['l','r'].map(side=>{
          const i=rig.index.get('foot_'+side),foot=fit.frame(i).p;
          const above=foot.y-rig.bind[i].p[1]-(rig.soleHeight||0);
          assert.ok(above>-.002);
          lift=Math.max(lift,above);
          return foot;
        });
        assert.ok(feet[0].x>feet[1].x+.044);
        for(const foot of feet)foot.applyAxisAngle(up,actor.heading).add(new Vector3(actor.x,0,actor.z));
        if(previous)assert.ok(feet.some((foot,i)=>foot.distanceTo(previous[i])<.001));
        previous=feet;
      }
      assert.ok(lift>.025);
    }
  }
});

async function fittedWalkers(capacity){
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  const built=human.build(designOf(15,human),{detail:'near'});
  const {rig,height}=built,piece=built.pieces[0];
  const mesh={...piece,cloth:new Uint16Array(piece.position.length/3)};
  const guide={root:[0,height-.13,-.05],size:1,hang:.562,flex:.92};
  const sample={...poseSheet(motion,rig),rig,guide,height,near:mesh,far:mesh,atlas:{close(){}}};
  const figures=createFigures({motion,capacity,castOnly:true,grow:{member:async()=>sample}});
  figures.ask(15);
  await new Promise(resolve=>setImmediate(resolve));
  return {figures,height};
}

test('a café guest leaves the other hand free whichever side takes the cup',async t=>{
  const {figures,height}=await fittedWalkers(4);
  t.after(()=>figures.dispose());
  const look=dress('office',seeded(47));
  for(const clip of ['idle','walk']){
    const actors=[false,true].map(cupRight=>({x:0,y:0,z:0,visit:{cupRight,phase:'going to seat'}}));
    figures.begin(1/30);
    for(const guest of actors)
      assert.ok(figures.add(15,0,0,0,0,height,look,3,clip,.17,null,0,0,'cup',null,guest));
    figures.end();
    for(const guest of actors){
      const right=guest.visit.cupRight,free=new Vector3(),grip=new Vector3();
      assert.ok(figures.posedJoint(guest,right?'hand_l':'hand_r',free));
      assert.ok(figures.posedJoint(guest,right?'hand_r':'hand_l',grip));
      assert.ok(free.y+.11<grip.y,[clip,right,free.y,grip.y].join(' '));
      // An empty hand can swing out in front on a long step.
      assert.ok(grip.z>.13 && (right?free.x>grip.x:free.x<grip.x));
    }
  }
});

test('a café guest keeps the same drink in hand across the street detail boundary',async t=>{
  const {figures,height}=await fittedWalkers(4);
  t.after(()=>figures.dispose());
  const look=dress('office',seeded(47)),vessel=coffeeVessel('mug');
  for(const cupRight of [true,false]){
    const guest={x:0,y:0,z:0,visit:{cupRight,phase:'going to seat'}};
    const at=(distance,clip)=>{
      figures.begin();
      assert.ok(figures.add(15,0,guest.y,0,0,height,look,distance,clip,.17,null,0,0,'mug',null,guest));
      figures.end();
      const cup=figures.group.getObjectByName('mug'),matrix=new Matrix4();
      assert.equal(cup.count,1);
      cup.getMatrixAt(0,matrix);
      return new Vector3(0,vessel.height*vessel.grip,0).applyMatrix4(matrix);
    };
    const check=clip=>{
      const near=at(21.98,clip),far=at(22.02,clip);
      assert.ok(near.distanceTo(far)<.002,clip+' moved the mug '+near.distanceTo(far)+' m');
      assert.ok(far.distanceTo(at(21.98,clip))<.002);
    };
    check('walk');
    guest.sitting=true;
    guest.seat={seatKind:'chair',seatHeight:.47,weight:.6};
    guest.y=.47*guest.seat.weight;
    check('seatChair');
    guest.seat.weight=1;guest.y=.47;
    guest.tableGlass={x:cupRight?-.19:.19,y:.76,z:.32,heading:0,timed:true};
    guest.visit.phase='drinking';
    guest.visit.task={sip:2,time:1,fromHand:true};
    check('seatChair');
    guest.visit.task.time=.49;
    check('seatChair');
  }
});

test('the live pose texture grows without dropping people mid-stride or losing its shared binding',async t=>{
  const {figures,height}=await fittedWalkers(73);
  t.after(()=>figures.dispose());
  const look=dress('office',seeded(21)),type=figures.types.get(15);
  const palette=()=>{
    const shader={uniforms:{},vertexShader:'',fragmentShader:''};
    type.material.onBeforeCompile(shader);
    return shader.uniforms.uNycFalls.value;
  };
  const live=palette(),before=live.image.height,width=live.image.width*4;
  assert.ok(before<73);
  for(const count of [1,before+1,73,2]){
    figures.begin(1/30);
    for(let i=0;i<count;i++){
      assert.ok(figures.add(15,0,0,0,0,height,look,5,'walk',.1,'idle',.4,.5));
    }
    figures.end();
    assert.equal(palette(),live);
    assert.equal(type.near.anim.getX(count-1),-count);
    assert.ok(live.image.height>=count && live.image.height<=73);
    assert.equal(live.image.data.length,live.image.height*width);
    assert.ok(live.image.data.subarray(0,width).some(Boolean));
    assert.deepEqual(live.image.data.slice(0,width),live.image.data.slice((count-1)*width,count*width));
  }
});

test('two walkers sharing a long cut carry their own follow-through across draw slots',async()=>{
  const {figures,height}=await fittedWalkers(3);
  try {
    const look=dress('office',seeded(21));
    const a={heading:0,x:0,y:0,z:0},b={...a},c={...a};
    const draw=(people,dist=4)=>{
      figures.begin(1/30);
      for(const p of people)assert.ok(figures.add(15,p.x,p.y,p.z,0,height,look,dist,'idle',.1,null,0,0,null,null,p));
      figures.end();
      const batch=figures.types.get(15).near;
      assert.equal(batch.mesh.count,people.length);
      return people.flatMap((_,i)=>new Vector4().fromBufferAttribute(batch.swing,i).toArray());
    };
    let row;
    for(let j=0;j<18;j++){
      a.x+=.0015*j;b.x-=.0015*j;
      row=draw(j%2?[b,a]:[a,b]);
    }
    assert.ok(row[2]>.011 && row[6]<-.011);
    assert.deepEqual(draw([c]),[0,0,0,0]);
    assert.deepEqual(draw([a],18),[0,0,0,0]);
    assert.deepEqual(draw([a]),[0,0,0,0]);
  }finally{figures.dispose();}
});

test('guests at a bar or table grasp the near side, drink from the rim and leave the glass in place',()=>{
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  for(const member of [1,15,48,92]){
    const {rig}=human.build({...designOf(member,human),wear:[]},{detail:'near'});
    for(const side of ['l','r'])for(const bar of [true,false]){
      const vessel=coffeeVessel(bar?'drink-beer':'drink-red-wine@1.5');
      const seat={seatHeight:bar?.756:.465,weight:1,seatKind:bar?'stool':'chair'};
      const spot=new Vector3((bar?.278:.194)*(side==='l'?1:-1),bar?1.04:.756,bar?.66:.609);
      let prev;
      for(let i=0;i<=80;i++){
        const t=i/80,pose=fitPose(motion,rig,motion.sample(bar?'seatStool':'seatChair',0),undefined,seat);
        const u=Math.max(0,Math.min(1,(t-.183)/.325,(.83-t)/.265));
        const lift=Math.min(1,u*u*(3-2*u)*1.12);
        const {position,rotation,gripCentre}=fitDrink(rig,pose,vessel,{
          time:t*1.84,seated:true,lift,tilt:lift,table:{...spot,phase:t}
        });
        if(!lift)assert.ok(position.distanceTo(spot)<.001);
        const chain=limbFit(rig,pose);
        if(t>.19 && t<.814){
          const hand=chain.frame(rig.index.get('hand_'+side)),grip=cupGrip(rig,vessel.body,side);
          const actual=hand.p.add(new Vector3(...qrot(hand.q,grip.offset)));
          assert.ok(actual.distanceTo(gripCentre)<.001);
          const centre=position.clone().add(new Vector3(0,vessel.height*vessel.grip,0).applyQuaternion(rotation));
          assert.ok(actual.distanceTo(centre)<.012,'fingers on the glass for '+[member,side,bar,t,actual.distanceTo(centre)]);
        }
        if(lift===1){
          const local=lipPosition(rig,chain).sub(position).applyQuaternion(rotation.invert());
          assert.ok(Math.hypot(Math.hypot(local.x,local.z)-vessel.radius,local.y-vessel.height)<.005);
        }
        if(prev)assert.ok(position.distanceTo(prev)<.084,'no jump during pickup or set-down');
        prev=position;
      }
    }
  }
});

test('a café wall skips outdoor poses and keeps the threshold, guests and street through a window',async t=>{
  const {figures,height}=await fittedWalkers(9);
  t.after(()=>figures.dispose());
  const {PerspectiveCamera}=await import('../dist/vendor/three.module.min.js');
  const street=new PerspectiveCamera(26,1,.035,2048);
  street.position.set(0,1.4,4);street.updateMatrixWorld();
  const plan={x:0,z:0,nx:0,nz:-1,tx:1,tz:0,width:8,depth:10,skew:.4};
  const view={floor:0,plan};
  const look=dress('office',seeded(13));
  const people=[[0,0,-1.2],[7.1,.45,9.6],[1.3,0,-12],[1.3,0,20],[17,0,-2],[0,7,4]]
    .map(([x,y,z])=>({x,y,z,heading:0}));
  function draw(room,window){
    figures.indoorView(room,window);
    figures.begin(.025);
    for(const p of people)
      assert.ok(figures.add(15,p.x,p.y,p.z,0,height,look,8,'idle',.3,null,0,0,null,null,p));
    figures.end();
    return figures.types.get(15).near.mesh.count;
  }
  assert.equal(draw(null,null),6);
  assert.equal(draw(view,null),2);
  assert.equal(draw(view,street),4,'the near shadow margin also covers the person upstairs');
  figures.trackContact(people[4]);
  assert.equal(draw(view,null),3);
  assert.equal(draw(null,null),6,'turning to the door restores everyone in the same frame');
});

test('all four griddles use fitted aprons and the seated pug host keeps a charcoal tee',async()=>{
  const {dressStaff,clothesFor}=await import('../dist/human-cast.js');
  const look={member:4},colours=new Set();
  for(let style=0;style<4;style++){
    dressStaff(look,{kind:'halalcart',style},'grill');
    const clothes=clothesFor(look.member,look.variant);
    assert.ok(clothes.apron);
    colours.add(clothes.topColour);
  }
  assert.equal(colours.size,4);
  dressStaff(look,{kind:'pugbooth'},'host');
  assert.equal(clothesFor(look.member,look.variant).top,'auditorium-tee');
});
