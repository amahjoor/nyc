import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { qinv, qmul, qmulTo, qrot, qrotTo, restWorld } from '../dist/body.js';
import { createAnimator, createMotion, fitPose, walkClip, walkingPace, WALK_CLIP_SPEED } from '../dist/body-motion.js';
import { JOG_PACE, SPRINT_PACE } from '../dist/running-motion.js';
import { writeMovements } from '../dist/body-moves.js';
import { shortStride } from '../dist/pedestrian-balance.js';
import { fitCarExit } from '../dist/exit-pose.js';
import { leaveMovingCar,stepCarExit } from '../dist/car-exit.js';
import { fitFallPose } from '../dist/fall-pose.js';
import { fitJump } from '../dist/jump-motion.js';
import { fitDrink, coffeeVessel } from '../dist/drink-motion.js';
import { limbFit } from '../dist/limb-fit.js';
import {hipClearance,settlePlayer} from '../dist/player-rest.js';
import {createPlayerAttention} from '../dist/player-attention.js';
import { makeRoom, passingCue, fitBrace } from '../dist/street-balance.js';
import {fitFareTap} from '../dist/fare-tap.js';
import {advanceTap,GATE_Z,READER} from '../dist/subway-service.js';
import {climbStride,stairFlight} from '../dist/stair-flight.js';
import {createFootwork} from '../dist/stride-contacts.js';
import { GRAVITY, JUMP_SPEED, stepGroundStride, receiveImpulse, stepImpulse, beginDrop } from '../dist/character-physics.js';
import { designOf, castGait } from '../dist/human-cast.js';
import { PANELS, hangingPanels, panelSkin } from '../dist/drape.js';
import { streetBones, writeSkinRow } from '../dist/human-crowd.js';
import { walkingPose } from '../dist/room-walk.js';
import { createPhoneChecks, fitStreetPhone } from '../dist/street-phone.js';
import { gesture } from '../dist/conversation-motion.js';
import { streetStance } from '../dist/street-stance.js';
import { barberCuts } from '../dist/barber-cuts.js';
import { fittingStock, fittedLook } from '../dist/shop-stock.js';
import {ponytailEdge} from '../dist/ponytail-edge.js';
import { Ray, Triangle, Vector3 } from '../dist/vendor/three.module.min.js';
import { previewSeats } from '../dist/seating.js';
import { createHuman } from '../dist/human.js';
import { DEFAULT_PERSON } from '../dist/human-designs.js';
import { lookOf } from '../dist/human-looks.js';
import { fringeSurface, forelocks } from '../dist/fringe.js';
import { mulberry } from '../dist/human-looks.js';
import { ponytailBand, surfaceLocks } from '../dist/hair-locks.js';
import { browMask } from '../dist/brow-fit.js';
import { HEAD_UV,PORTRAIT } from '../dist/face-detail.js';
import { faceTargets } from '../dist/speech-face.js';

const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));
const binary=name=>Uint8Array.from(read(name)).buffer;
const meta=JSON.parse(read('motion.json'));
const motion=writeMovements(createMotion(meta,new Int16Array(binary('motion.bin'))));
const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),
  binary('human/parts.bin'),meta,name=>binary('human/'+name+'.bin'));
function outfit(overrides) {
  const design={...DEFAULT_PERSON,...overrides};
  return {...design,wear:lookOf(design,human).wear};
}

test('the visible eye centre follows both fitted lid rims and survives a distance change',()=>{
  let low=Infinity,high=-Infinity;
  for(const id of [1,12,7019,83003,23064,92017]){
    const design=designOf(id,human);
    const close=human.build(design,{skinOnly:true}),near=human.build(design,{detail:'near',skinOnly:true});
    const {eye_l:eye,iris}=close.marks;
    assert.deepEqual(iris,near.marks.iris);
    const v=close.pieces[0].position;
    const upper=v[8438*3+1],lower=v[8468*3+1];
    assert.ok(lower<iris[1]&&iris[1]<upper);
    assert.ok(Math.abs(iris[1]-(upper+lower)*.5)<.00001);
    const offset=iris[1]-eye[1];
    low=Math.min(low,offset);high=Math.max(high,offset);
  }
  assert.ok(high-low>.0018);
});

test('crowd brow and eyelid rows reproduce the fitted facial expressions without driving the mouth',()=>{
  const shapes=['eyebrows-*-up','eyebrows-*-down','eyebrows-*-inner-up','eye-*-slit','eye-*-opened-up'];
  for(const design of [outfit({}),outfit({sex:1,height:1.59,asian:.48,african:.44})]){
    const crowd=human.build(design,{speech:true,skinOnly:true});
    const skin=crowd.pieces[0];
    for(const [column,name] of shapes.entries()){
      const expression={[name.replace('*','left')]:1,[name.replace('*','right')]:1};
      const goal=human.build({...design,expression},{skinOnly:true}).pieces[0];
      let changed=0;
      for(let i=0;i<skin.mouth.length;i++){
        const row=skin.mouth[i]*faceTargets*4;
        const upper=crowd.mouthShapes[row+19]===1;
        if(upper)assert.ok(skin.position[3*i+1]>crowd.marks.eye_l[1]-.026);
        for(let axis=0;axis<3;axis++){
          const move=upper?crowd.mouthShapes[row+column*4+axis]:0;
          if(Math.abs(move)>.001)changed++;
          const expected=goal.position[3*i+axis]-skin.position[3*i+axis];
          assert.ok(Math.abs(expected-move)<.00012,name);
        }
      }
      assert.ok(changed>12,name);
    }
  }
});

test('the fitted eyelids close with the lashes and have the same motion in the speech atlas',()=>{
  for(const design of [outfit({}),outfit({sex:1,height:1.61,asian:.74,european:.22})]){
    const player=human.build(design);
    const crowd=human.build(design,{speech:true,skinOnly:true});
    const skin=player.pieces[0], lashes=player.pieces.find(p=>p.kind==='lashes');
    const closed=human.build({...design,expression:{'eye-left-closure':1,'eye-right-closure':1}});
    assert.equal(skin.lid.length,skin.position.length);
    assert.ok(Math.min(...lashes.lid)<-.006);
    const fringe=crowd.pieces.find(p=>p.kind==='lashes');
    assert.ok(fringe.index.length<lashes.index.length);
    assert.ok(fringe.index.every(i=>i<fringe.mouth.length));
    assert.ok(fringe.position.every(Number.isFinite));
    let attached=0;
    for(const [i,index] of fringe.mouth.entries()){
      const row=index*faceTargets*4;
      assert.equal(crowd.mouthShapes[row+19],1);
      // At a control point the base is directly above or below
      // the source vertex. Its blink follows all three axes.
      for(let j=0;j<lashes.lid.length;j+=3){
        if(lashes.position[j]!==fringe.position[3*i] ||
          Math.abs(lashes.position[j+2]+.00037*player.marks.eye_l[0]/.03-fringe.position[3*i+2])>.000001)continue;
        for(let k=0;k<3;k++)assert.ok(Math.abs(crowd.mouthShapes[row+4*k+3]-lashes.lid[j+k])<.000001);
        attached++;break;
      }
    }
    assert.ok(attached>=40);
    let left=0,right=0;
    for(let i=0;i<skin.lid.length;i+=3) {
      const row=crowd.pieces[0].mouth[i/3]*faceTargets*4;
      for(let k=0;k<3;k++)assert.equal(skin.lid[i+k],crowd.mouthShapes[row+4*k+3]);
      if(!skin.lid[i+1])continue;
      assert.ok(Math.abs(skin.position[i+1]+skin.lid[i+1]-closed.pieces[0].position[i+1])<.0001);
      if(skin.lid[i+1]<-.004)skin.position[i]>0?left++:right++;
    }
    assert.ok(left>10 && right>10);
  }
});

// Sample the actual weighted shoe vertices. A level ankle by itself can
// leave the toe of a thick sole underground.
function contact({rig,pieces},id,speed,phase) {
  const t=phase*motion.clip(id).seconds;
  const pose=streetStance(rig,fitPose(motion,rig,motion.sample(id,t)),t,speed);
  return measureShoe({rig,pieces},pose);
}
function vertexPosition(rig,world,piece,i,axis=1) {
  const point=piece.position.subarray(i*3,i*3+3);
  let coord=0;
  for(let k=i*4;k<i*4+4;k++) {
    const weight=piece.skinWeight[k];
    if(!weight)continue;
    const j=piece.skinIndex[k], bind=rig.bind[j], b=world[j];
    const offset=point.map((v,a)=>v-bind.p[a]);
    coord+=weight*(b.p[axis]+qrot(qmul(b.q,qinv(bind.q)),offset)[axis]);
  }
  return coord;
}
function measureShoe({rig,pieces},pose,side=1) {
  const world=restWorld(rig.bones.map((bone,i)=>({...bone,
    t:i===motion.pelvis?pose.pelvis:bone.t,q:pose.q[i]})));
  let sole=Infinity;
  for(const shoe of pieces.filter(p=>p.kind==='shoes'||p.kind==='trim'))for(let i=0;i<shoe.position.length/3;i++) {
    const point=shoe.position.subarray(i*3,i*3+3);
    if(side*point[0]<0 || point[1]>.18)continue;
    sole=Math.min(sole,vertexPosition(rig,world,shoe,i));
  }
  return {sole,z:world[rig.index.get(side>0?'ball_l':'ball_r')].p[2]};
}

function pedestrianPose(rig,id,phase,carry=null,limp=0){
  const clip=motion.clip(id), time=phase*clip.seconds;
  const sample=motion.sample(id==='walk'?walkClip(rig.gait?.style):id,time);
  return streetStance(rig,fitPose(motion,rig,sample,undefined,null,carry),time,id==='idle'?0:1,!!carry,1,clip,limp);
}

test('free fingers trail the arm, gather at speed and leave the carrying hand fitted',async()=>{
  for(const id of [null,3,2019,66]){
    const design=outfit(id==null?{}:designOf(id,human));
    await human.ready(design.wear);
    const {rig}=human.build(design);
    for(const side of ['l','r']){
      const joint=name=>rig.index.get(name+'_'+side);
      const spans={};
      for(const clip of ['idle','walk','jog','sprint']){
        const reach=[];
        for(let j=0;j<16;j++){
          const pose=pedestrianPose(rig,clip,j/16),fit=limbFit(rig,pose);
          const wrist=fit.frame(joint('hand'));
          const forward=qrot(wrist.q,[0,1,0]);
          const tip=fit.frame(joint('middle_03')).p;
          tip.sub(fit.frame(joint('middle_01')).p);
          reach.push(tip.toArray().reduce((d,v,i)=>d+v*forward[i],0)/rig.stride);
          if(clip==='walk'){
            const lower=fit.frame(joint('lowerarm')).p;
            const along=wrist.p.sub(lower).normalize().toArray();
            assert.ok(along.reduce((d,v,i)=>d+v*forward[i],0)>.96);
          }
        }
        if(clip==='walk')assert.ok(Math.max(...reach)-Math.min(...reach)>.003);
        spans[clip]=reach.reduce((sum,x)=>sum+x,0)/reach.length;
      }
      assert.ok(spans.idle>.033 && spans.walk>.033);
      assert.ok(spans.walk>spans.jog && spans.jog>spans.sprint);
    }
    const grip=pedestrianPose(rig,'idle',0,'cup');
    for(const clip of ['walk','jog','sprint']){
      const pose=pedestrianPose(rig,clip,.39,'cup');
      for(const finger of ['thumb','index','middle','ring','pinky'])for(const n of [1,2,3]){
        const i=rig.index.get(finger+'_0'+n+'_l');
        assert.deepEqual(pose.q[i],grip.q[i]);
      }
    }
  }
});

function checkFingerClearance(rig,chain,side,label){
  const at=key=>chain.frame(rig.index.get(key+'_'+side)).p;
  const hip=at('thigh'),leg=at('calf').sub(hip);
  for(const key of ['index_03','middle_03','pinky_03','thumb_03']){
    const point=at(key).sub(hip);
    const t=Math.max(0,Math.min(1,point.dot(leg)/leg.lengthSq()));
    const gap=point.addScaledVector(leg,-t).length();
    assert.ok(gap>.084*rig.stride,label+' '+key+' '+gap);
  }
}

test('the arc into a walking gesture clears the leg on either side',async()=>{
  for(const id of [1,25,50,52,62]){
    const design=outfit(designOf(id,human));
    await human.ready(design.wear);
    const {rig}=human.build(design,{detail:'near'});
    for(const side of ['l','r'])for(const seed of [.06,.38,.83]){
      const toward=side==='l'?1:-1;
      for(let i=0;i<48;i++){
        const pose=pedestrianPose(rig,'walk',i/48);
        const beat=Math.sin(i*.27),accent=Math.cos(i*.22);
        const lift=.32+.22*Math.sin(i*.31);
        gesture(rig,pose,{walking:true,toward,accent,wave:0,seed,hello:0,lift,lean:.54,beat});
        checkFingerClearance(rig,limbFit(rig,pose),side,[id,side,seed,i].join(' '));
      }
    }
  }
});

test('a stride clears the fitted trousers without a sideways snap as the knee rises',async()=>{
  for(const id of [66,25,80,87,22072,null]){
    const design=outfit(id==null?{}:designOf(id,human));
    await human.ready(design.wear);
    const {rig}=human.build(design,{detail:'near'});
    const {armSpace}=rig;
    assert.ok(armSpace.radius>.07*rig.stride);
    for(const clip of ['walk','jog','sprint'])for(const side of ['l','r']){
      let previous,delta;
      for(let f=0;f<=73;f++){
        const pose=pedestrianPose(rig,clip,f/72);
        const chain=limbFit(rig,pose);
        checkFingerClearance(rig,chain,side,[id,clip,side,f].join(' '));
        const x=chain.frame(rig.index.get('hand_'+side)).p.x/rig.stride;
        if(delta!=null)assert.ok(Math.abs(x-previous-delta)<.021,id+' '+clip+' '+side+' '+f);
        if(previous!=null)delta=x-previous;
        previous=x;
      }
    }
  }
});

test('a pedestrian keeps their gait across outfits and walks the same distance in a shop',async()=>{
  const traits=new Set(),rests=new Set();
  for(let id=0;id<100;id++){
    const g=castGait(id);
    traits.add(g.step);
    rests.add(g.rest);
    assert.equal(designOf(id+2000,human).gait,g);
    const actor={look:{member:id,height:1.52+.005*id}};
    walkingPose(actor,.124,.1);
    assert.equal(actor.clip,'walk');
    assert.ok(Math.abs(actor.time*walkingPace(g)*actor.look.height/1.76-.124)<1e-6);
  }
  assert.equal(traits.size,100);
  assert.deepEqual(rests,new Set(['wrist','hip','loose']));
});

test('individual stride sheets roll on the fitted sole without sliding at midstance or popping on wrap',async()=>{
  for(const id of [83003,7019,23064,12,22072,48,77]){
    const design=outfit(designOf(id,human));
    await human.ready(design.wear);
    const body=human.build(design,{detail:'near'}),{rig}=body;
    const g=rig.gait;
    for(const [clip,speed,duty] of [['idle',0,1],['walk',walkingPace(g),.567],['jog',JOG_PACE*g.run,.303],['sprint',SPRINT_PACE*g.run,.206]]){
      const pose=t=>pedestrianPose(rig,clip,t);
      const positions=phase=>limbFit(rig,pose(phase));
      const before=positions(.99999),after=positions(.00001);
      for(const name of ['foot_l','calf_r','pelvis','Head','hand_l','hand_r']){
        const i=rig.index.get(name);
        assert.ok(before.frame(i).p.distanceTo(after.frame(i).p)<.001);
      }
      for(const sign of [1,-1]){
        const shoe=t=>measureShoe(body,pose(t*duty+(sign<0?.5:0)),sign);
        for(const t of [.003,.24,.5,.72,.978]){
          const p=shoe(t);
          assert.ok(Math.abs(p.sole)<.011,`${id} ${clip} ${sign} ${t} sole ${p.sole}`);
        }
        const a=clip==='walk'?.26:.345, b=clip==='walk'?.638:.418;
        const travel=speed*rig.height/1.76*motion.clip(clip).seconds*(b-a)*duty;
        assert.ok(Math.abs(shoe(a).z-shoe(b).z-travel)<.004,`${id} ${clip} slide`);
      }
    }
  }
});

test('fitted outsoles and laces stay on the shoe skeleton with a level tread',async()=>{
  for(const part of human.meta.parts.filter(p=>p.kind==='shoes')){
    const design=outfit({shoes:part.id});
    await human.ready(design.wear);
    const {rig,pieces}=human.build(design,{detail:'near'});
    const trim=pieces.find(p=>p.kind==='trim');
    if(!trim){
      assert.match(part.id,/armadillo|pumps|platform|kiss-|rocking-horse|prosthetic-leg|ghillie|shoes03|santiag/);
      continue;
    }
    const count=trim.position.length/3;
    assert.ok(count<800);
    assert.ok(trim.index.every(i=>i<count) && trim.uv.every(u=>u>=0&&u<=1));
    const heights=[Infinity,Infinity];
    for(let i=0;i<count;i++){
      const p=3*i,side=+(trim.position[p]>0);
      heights[side]=Math.min(heights[side],trim.position[p+1]);
      assert.ok(Math.abs(Math.hypot(...trim.normal.subarray(p,p+3))-1)<.001);
      const w=trim.skinWeight.subarray(i*4,i*4+4);
      assert.ok(Math.abs(w[0]+w[1]+w[2]+w[3]-1)<.001);
      for(let k=0;k<4;k++)if(w[k]>.001)
        assert.ok(rig.bones[trim.skinIndex[i*4+k]].name.endsWith(side?'_l':'_r'));
    }
    for(const sole of heights)assert.ok(Math.abs(sole+rig.soleHeight)<.007,part.id);
    if(part.id==='shoes06')assert.ok(trim.position.some((n,i)=>i%3===1&&n>.07),'raised lacing');
  }
});

test('shoe soles carry weight above the pavement and plant at travel speed across builds',async()=>{
  for(const design of [outfit({}),outfit({sex:1,height:1.63,weight:.58}),outfit({height:2.15,muscle:1}),
    outfit({height:1.87,shoes:'foldover-boots'}),outfit({height:1.67,shoes:'shoes02'})]){
    await human.ready(design.wear);
    const body=human.build(design,{detail:'near'});
    for(const [clip,speed,duty] of [['idle',0,1],['walk',WALK_CLIP_SPEED,.55],['jog',JOG_PACE,.303],['sprint',SPRINT_PACE,.206]]) {
      const planted=[.25,.4,.5,.6,.73].map(f=>contact(body,clip,speed,f*duty));
      for(const p of planted)assert.ok(Math.abs(p.sole)<.025,`${clip} ${design.shoes} height ${p.sole}m`);
      const velocity=(planted[0].z-planted.at(-1).z)/(duty*.48*motion.clip(clip).seconds);
      const expected=speed*body.rig.stride;
      assert.ok(Math.abs(velocity-expected)<Math.max(.01,expected*.06),`${clip} ${velocity}m/s vs ${expected}`);
    }
  }
});


test('a long drop keeps reaching, braces on contact and rolls only with forward travel',async()=>{
  const design=outfit({});
  await human.ready(design.wear);
  const {rig}=human.build(design,{detail:'near'}),scratch={q:[],pelvis:[0,0,0]};
  for(const [y,travel,fps] of [[23,.6,60],[11,7,30],[5,-3,60],[68,1,12]]){
    const p={x:0,y,z:0,vy:-7.1};
    const r=receiveImpulse(p,1,travel,{fall:true,impact:7});
    beginDrop(r,y);
    let high=-Infinity,low=Infinity,seen=false,contact=0;
    for(let i=0;i<fps*8 && p.reaction;i++){
      stepImpulse(p,1/fps,(_,x,z)=>({x,z}),()=>0);
      const pose=fitPose(motion,rig,motion.sample(r.clip,r.time),scratch);
      fitFallPose(rig,pose,r);
      const fit=limbFit(rig,pose),at=name=>fit.frame(rig.index.get(name)).p;
      assert.ok(at('Head').y+p.y>.113);
      if(!r.grounded){
        assert.equal(r.clip,'air');
        assert.equal(r.down,0);
        assert.equal(r.recover,0);
        assert.ok(at('Head').y>1.14);
        if(r.age>.23 && p.y>6){
          const wrist=at('hand_r');
          low=Math.min(low,wrist.y);high=Math.max(high,wrist.y);
        }
      }else{
        assert.ok(r.drop.impact>0);
        if(!contact)contact=r.drop.impact;
        assert.equal(r.drop.impact,contact);
        seen ||= at('Head').y<.48;
      }
    }
    if(y>20)assert.ok(high-low>.4,'upper body continues to change while high above the street');
    assert.equal(Boolean(r.roll),travel>5);
    assert.ok(seen && !p.reaction && r.landingSpeed<=32);
  }
});

test('a moving exit folds at the knee and settles through the shoulder without a sudden half turn',async()=>{
  const design=outfit({});
  await human.ready(design.wear);
  const {rig}=human.build(design,{detail:'near'});
  const tracked=['calf_r','calf_l','hand_l','hand_r','foot_l','foot_r','Head'].map(key=>rig.index.get(key));
  const scratch={q:[],pelvis:[0,0,0]};
  for(const speed of [-5,7,8,13,24]){
    const p={x:0,y:0,z:0,mode:'drive'},c={x:0,y:0,z:0,id:'cab',angle:0,velocityX:0,velocityZ:speed,doorOpen:1};
    const sim={cars:[c],player:p,_resolvePosition:(x,z)=>({x,z}),
      pushPlayer:(x,z,options)=>receiveImpulse(p,x,z,options)};
    leaveMovingCar(p,c,{side:2.2,x:2.2,z:0},1,0,false);
    let last,upsideDown=false;
    for(let i=0;i<230 && (p.move||p.reaction);i++){
      if(p.move)stepCarExit(sim,1/60,.38);
      else stepImpulse(p,1/60,(_,x,z)=>({x,z}),()=>0);
      const r=p.reaction;
      if(!p.move&&!r)break;
      const pose=fitPose(motion,rig,motion.sample(r?.clip||'drive',r?.time||0),scratch);
      if(r)fitFallPose(rig,pose,r);
      fitCarExit(rig,pose,p,null,1/60);
      const fit=limbFit(rig,pose);
      const points=tracked.map(i=>fit.frame(i));
      const head=points.at(-1).p;
      assert.ok(head.y+p.y>.122,'head height '+[speed,i,r?.age,head.y,p.y].join(' '));
      if(points[4].p.y>head.y+.22 && points[5].p.y>head.y+.22)upsideDown=true;
      if(last)for(const [i,{q}] of points.entries()){
        const dot=q.reduce((sum,v,j)=>sum+v*last[i].q[j],0);
        assert.ok(Math.abs(dot)>.80,[speed,rig.bones[tracked[i]].name,r?.age,dot].join(' '));
      }
      last=points;
    }
    assert.equal(upsideDown,speed>=13);
  }
});

// The poses here have already been fitted to an individual skeleton, just
// as in the player renderer. Check actual shoes, including the toe in front
// of the joint. A foot can reach the pavement before the ankle reaches it.
test('the visible hands and feet find support through a fall, a pause and the push back up',async()=>{
  for(const design of [outfit({}),outfit({sex:1,height:1.62,weight:.38,shoes:'shoes02'})]){
    await human.ready(design.wear);
    const body=human.build(design,{detail:'near'}),{rig,pieces}=body;
    const skin=pieces.find(p=>p.kind==='skin');
    const palms=[[],[]];
    for(const i of new Set(skin.index)){
      const bone=rig.bones[skin.skinIndex[4*i]].name;
      if(/hand|middle|index|ring|thumb|pinky/.test(bone))palms[+(bone.endsWith('_r'))].push(i);
    }
    const original=rig.bones.map(b=>b.q.slice());
    const scratch={q:[],pelvis:[0,0,0]};
    for(const [x,z,fps] of [[0,1,60],[0,-1,60],[1,0,30],[-.8,.6,30]]){
      const actor={x:0,z:0,y:0,angle:0};
      const r=receiveImpulse(actor,x*5,z*5,{fall:true,lift:.7});
      let last,down=false,up=false;
      for(let n=0;actor.reaction&&n<4*fps;n++){
        stepImpulse(actor,1/fps,(_,x,z)=>({x,z}),()=>0);
        const pose=fitPose(motion,rig,motion.sample(r.clip,r.time),scratch);
        fitFallPose(rig,pose,r);
        const {frame}=limbFit(rig,pose),at=name=>frame(rig.index.get(name));
        const now=['hand_l','hand_r','foot_l','foot_r'].map(at);
        if(last)for(let i=0;i<now.length;i++){
          const dot=now[i].q.reduce((v,q,k)=>v+last[i].q[k]*q,0);
          assert.ok(Math.abs(dot)>.90,'no sudden turn of the hand or shoe');
          assert.ok(now[i].p.distanceTo(last[i].p)<11/fps);
        }
        last=now;
        if(n%2===0 && r.grounded && r.angle<1.37){
          const y=Math.min(measureShoe(body,pose,1).sole,measureShoe(body,pose,-1).sole);
          assert.ok(y>-.019 && y<.029,'a sole supports the descending hips '+y);
        }
        if(!down && r.down>.31){
          down=true;
          const head=at('Head').p;
          assert.ok(head.y<.415 && head.x*x+head.z*z>.53,'land along the actual impact');
          for(const sign of [1,-1]){
            const {sole}=measureShoe(body,pose,sign);
            assert.ok(sole>-.012 && sole<.036,'shoe contact '+sole);
          }
          if(z===1){
            const world=rig.bones.map((b,i)=>{const {q,p}=frame(i);return {q,p:p.toArray()};});
            for(const vertices of palms){
              let min=Infinity;
              for(const i of vertices)min=Math.min(min,vertexPosition(rig,world,skin,i));
              assert.ok(min>-.008 && min<.022,'palm support '+min);
            }
          }
        }
        if(r.recover>.87 && at('pelvis').p.y>.4 && at('Head').p.y>.8)up=true;
      }
      assert.ok(down&&up&&!actor.reaction);
      assert.deepEqual(rig.bones.map(b=>b.q),original,'reusing the crowd pose preserves bind rotations');
    }
  }
});

test('jumps land in step and absorb impact without arresting a run',async()=>{
  for(const design of [outfit({}),outfit({sex:1,height:1.63}),outfit({height:1.95,shoes:'foldover-boots'})]){
    await human.ready(design.wear);
    const body=human.build(design,{detail:'near'}),{rig}=body;
    for(const speed of [0,3.95,8.6])for(const drop of [0,1.53]){
      const animator=createAnimator(motion),dt=1/60;
      const input={speed,grounded:true,strideScale:rig.stride,jump:true};
      for(let i=0;i<71;i++)animator.update(dt,input);
      const launch=drop?0:JUMP_SPEED;
      let previous,landing,air=false;
      for(let i=1;i<=82;i++){
        const t=i*dt,vy=launch-GRAVITY*t,gap=drop+launch*t-GRAVITY*t*t*.5;
        const onGround=gap<=0;
        const step=animator.update(dt,{...input,grounded:onGround,vy:onGround?0:vy,
          clearance:Math.max(0,gap),impact:onGround&&air?-vy:0});
        const pose=streetStance(rig,fitPose(motion,rig,step),t,speed);
        if(animator.jump)fitJump(rig,pose,animator.jump);
        assert.equal(animator.playing,null);
        assert.ok(pose.q.every(q=>q.every(Number.isFinite)));
        const current=restWorld(rig.bones.map((b,i)=>({...b,t:i===motion.pelvis?pose.pelvis:b.t,q:pose.q[i]})));
        if(previous)for(const name of ['hand_l','hand_r','Head']){
          const id=rig.index.get(name);
          const travel=Math.hypot(...current[id].p.map((v,j)=>v-previous[id].p[j]));
          assert.ok(travel<.145,name+' moved '+travel+' m in a single frame');
        }
        previous=current;
        if(i===25 && !drop){
          const ankles=['l','r'].map(s=>current[rig.index.get('foot_'+s)].p);
          assert.ok(ankles.every(p=>p[1]>.20));
          if(speed)assert.ok(Math.abs(ankles[0][2]-ankles[1][2])>.48);
        }
        if(onGround && air){
          const contact=animator.strideCycle%1;
          assert.ok(contact===0 || contact===.5);
          const lead=contact===0?1:-1;
          const plant=measureShoe(body,pose,lead);
          assert.ok(Math.abs(plant.sole)<.031,'landing '+plant.sole);
          landing={cycle:animator.strideCycle,side:lead};
        }
        if(landing&&animator.strideCycle-landing.cycle<.105){
          const planted=measureShoe(body,pose,landing.side);
          assert.ok(Math.abs(planted.sole)<.032,'load '+planted.sole);
        }
        air=!onGround;
      }
      assert.ok(landing);
      if(speed)assert.ok(animator.strideCycle>landing.cycle+.42);
      assert.equal(animator.jump,null);
    }
  }
});


// Use the same post-fit contacts as the live player. Measure actual world
// travel on both sides of a reversal, including fractional-speed frames.
function walkTrace(rig,pacing,dt,samples,floorAt){
  const p={x:16,z:-11,y:0,angle:0,velocityX:0,velocityZ:0};
  const animator=createAnimator(motion),feet=createFootwork(floorAt);
  const trace=[];
  for(let i=-3;i<samples;i++){
    const [v,bearing]=i<0?[0,0]:pacing(i*dt);
    stepGroundStride(p,v*Math.sin(bearing),v*Math.cos(bearing),dt);
    p.x+=p.velocityX*dt;p.z+=p.velocityZ*dt;p.speed=Math.hypot(p.velocityX,p.velocityZ);
    const frame=animator.update(dt,{speed:p.speed,strideScale:rig.stride,strideEffort:p,grounded:true,jump:true});
    const fitted=streetStance(rig,fitPose(motion,rig,frame),i*dt,p.speed);
    feet(rig,fitted,p,animator.strideCycle,dt);
    const fit=limbFit(rig,fitted),pos=name=>{
      const {p:q}=fit.frame(rig.index.get(name));
      const c=Math.cos(p.angle),s=Math.sin(p.angle);
      return q.set(p.x+c*q.x+s*q.z,q.y,p.z+c*q.z-s*q.x);
    };
    trace.push({time:i*dt,speed:p.speed,ankles:[pos('foot_l'),pos('foot_r')],toes:[pos('ball_l'),pos('ball_r')],
      head:pos('Head'),cycle:animator.strideCycle});
  }
  return trace;
}

test('climbing both ways plants alternate soles on the treads and keeps the head level above the incline',async()=>{
  // Test a short stride, trainers and raised soles on the narrow flight,
  // then the wider platform steps. Measure each skinned vertex against the
  // tread below it, including toes hanging over an edge into the next step.
  for(const [id,run,rate,fps] of [[0,.318,3.36,24],[9,.318,3.36,60],[23,.318,5.26,30],[26,.42,5.26,120]]){
    const d=outfit(designOf(id,human));
    await human.ready(d.wear);
    const {rig,pieces}=human.build(d,{detail:'near'});
    const soles=pieces.filter(p=>p.kind==='shoes'||p.kind==='trim');
    assert.ok(soles.length);
    for(const dir of [1,-1]){
      const animator=createAnimator(motion),feet=createFootwork(),rise=run===.42?-.16:.165;
      const angle=.971,dt=1/fps,speed=run*rate;
      const p={angle:angle+(dir<0?Math.PI:0),speed,velocityX:dir*speed*Math.sin(angle),velocityZ:dir*speed*Math.cos(angle)};
      const steps=new Set(),heights=[];
      // Leave one tread to acquire the walk cycle from idle.
      for(let i=-Math.floor(fps/rate);i*dt*rate<8;i++){
        const u=5+dir*(i*dt*rate-4);
        const stair=stairFlight(u,run,rise,10,angle);
        const climb=climbStride(stair,p);
        p.x=u*run*Math.sin(angle);p.z=u*run*Math.cos(angle);p.y=stair.index*rise;
        const frame=animator.update(dt,{speed,strideScale:rig.stride,strideEffort:p,grounded:true,jump:true,climb});
        const pose=streetStance(rig,fitPose(motion,rig,frame),i*dt,speed);
        feet(rig,pose,p,animator.strideCycle,dt,climb);
        if(i<0)continue;
        const world=restWorld(rig.bones.map((bone,i)=>({...bone,t:i===motion.pelvis?pose.pelvis:bone.t,q:pose.q[i]})));
        heights.push(world[rig.index.get('Head')].p[1]);
        assert.equal(stair.index*rise,p.y);
        if(i%Math.max(1,Math.floor(fps/18)))continue;
        let low=Infinity,contact=Infinity;
        for(const shoe of soles)for(let j=0;j<shoe.position.length/3;j++){
          if(shoe.position[3*j+1]>.168)continue;
          const step=Math.floor(u+dir*vertexPosition(rig,world,shoe,j,2)/run+.5);
          const gap=vertexPosition(rig,world,shoe,j,1)+p.y+climb.offset-step*rise;
          low=Math.min(low,gap);
          if((shoe.position[3*j]>0)===(stair.index%2===0) && step===stair.index)contact=Math.min(contact,gap);
        }
        assert.ok(low>-.012 && contact<.01,[id,dir,u,low,contact].join(' '));
        steps.add(stair.index);
      }
      assert.ok(steps.size>=8);
      assert.ok(Math.max(...heights)-Math.min(...heights)<.042,[id,dir,Math.min(...heights),Math.max(...heights)].join(' '));
    }
  }
});

test('the travel pass meets the same glass as the display and comes away in the hand',async()=>{
  const up=new Vector3(0,1,0),across=new Vector3(1,0,0);
  for(const id of [0,1,9,20,29,71]){
    const design=outfit(designOf(id,human));
    await human.ready(design.wear);
    const {rig}=human.build(design,{detail:'near'}),motionAt=t=>
      streetStance(rig,fitPose(motion,rig,motion.sample('idle',t)),t,0);
    for(const dir of [-1,1])for(const x of [-.175,0,.175])for(const d of [.35,.74])for(const face of [-.34,0,.34]){
      const angle=.528,heading=angle+(dir>0?0:Math.PI)+face;
      const j={x:dir*x,z:GATE_Z-dir*d,tap:{dir,angle,reach:1,away:0}};
      const p={angle:heading};
      const pose=motionAt(1);
      const before=limbFit(rig,pose);
      const feet=['foot_l','foot_r'].map(s=>before.frame(rig.index.get(s)).p);
      let card;
      fitFareTap(rig,pose,j,p,{add(kind,point,yaw,rotation){
        assert.equal(kind,'card');
        card=new Vector3(.026,0,-.014).applyQuaternion(rotation).add(point);
        card.applyAxisAngle(up,face).add(new Vector3(x+READER.x,-READER.y,READER.z-d));
        card.applyAxisAngle(across,Math.PI/2-READER.tilt);
      }});
      assert.ok(card.y>.01 && card.y<.053 && Math.abs(card.x)<.088 && Math.abs(card.z)<.105,[id,x,d,face,card.toArray()].join(' '));
      const posed=limbFit(rig,pose);
      for(const [i,name] of ['foot_l','foot_r'].entries()){
        const drift=feet[i].distanceTo(posed.frame(rig.index.get(name)).p);
        assert.ok(drift<.014,'shoe drift '+[id,x,d,face,drift]);
      }
    }
    const j={x:0,z:GATE_Z-.35,tap:{dir:1,angle:0,reach:0,away:0}},p={angle:0};
    let last;
    for(let i=0;i<50;i++){
      advanceTap(j,1/60,p);
      if(j.tap?.read)j.z+=8.6/60;
      const pose=motionAt(i/60);
      fitFareTap(rig,pose,j,p,{add(){}});
      const fit=limbFit(rig,pose),joint=name=>fit.frame(rig.index.get(name+'_r')).p;
      const hand=joint('hand');
      const angle=hand.clone().sub(joint('lowerarm')).angleTo(joint('middle_01').sub(hand));
      assert.ok(angle<1.17);
      if(last)assert.ok(last.distanceTo(hand)<.081);
      last=hand;
    }
    assert.equal(j.tap,null);
  }
});

test('push off a planted foot and close to the idle marks one foot at a time',async()=>{
  const d=outfit({});
  await human.ready(d.wear);
  const body=human.build(d,{detail:'near'});
  for(const fps of [24,30,60]){
    const samples=[];
    const trace=walkTrace(body.rig,t=>[t<.55?1.85:0,0],1/fps,Math.ceil(1.34*fps),
      (x,z)=>{samples.push([x,z]);return 0;});
    // The support ankle is firmly down through the first push.
    const first=trace[0];
    for(const f of trace.filter(f=>f.time<.184)){
      assert.ok(f.ankles[0].distanceTo(first.ankles[0])<.013);
    }
    assert.ok(samples.length>=1 && samples.length<4,'sample the ground once on a new contact');
    const end=trace.at(-1),reach=trace.filter(f=>f.speed<.08 && f.time>.55);
    assert.ok(reach.length>5);
    assert.ok(reach[0].ankles.some((p,i)=>p.distanceTo(end.ankles[i])>.064));
    for(const row of reach){
      assert.ok(Math.min(...row.toes.map(p=>p.y))<.063);
    }
    for(const foot of [0,1]){
      const a=end.ankles[foot];
      assert.ok(a.distanceTo(trace.at(-4).ankles[foot])<.0001);
      assert.ok(Math.abs(a.y-first.ankles[foot].y)<.001);
    }
  }
});

test('a turn or interrupted stop never teleports a boot or swaps knees',async()=>{
  for(const spec of [{},{sex:1,height:1.57,weight:.41,shoes:'shoes02'},{height:1.94,weight:-.44,shoes:'foldover-boots'}]){
    const d=outfit(spec);
    await human.ready(d.wear);
    const {rig}=human.build(d,{detail:'near'});
    for(const [speed,hold,bearing] of [[1.85,.32,1.57],[1.85,.44,-Math.PI],[3.95,.85,-Math.PI],[8.6,.75,Math.PI]]){
      for(const fps of [24,60]){
        const trace=walkTrace(rig,t=>[t<hold*2?speed:0,t<hold?0:bearing],1/fps,Math.ceil((hold*2+1.2)*fps));
        for(let i=1;i<trace.length;i++){
          const a=trace[i-1],b=trace[i];
          const slow=Math.max(a.speed,b.speed)<2.1;
          const label=[spec.height,speed,hold,bearing,fps,b.time].join(' ');
          for(const foot of [0,1]){
            assert.ok(a.ankles[foot].distanceTo(b.ankles[foot])*fps<(slow?10.5:17),label);
            assert.ok(b.toes[foot].y>-.015,label);
          }
          assert.ok(b.ankles[0].distanceTo(b.ankles[1])>.067,label);
          if(slow)assert.ok(Math.abs(b.head.y-a.head.y)*fps<4.4,label);
        }
      }
    }
  }
});

test('walkers make room for approaching shoulders, ignoring companions and other floors',()=>{
  const a={x:0,y:1,z:0,gaitX:0,gaitZ:1.4,state:'walk',heading:0};
  const b={...a,x:.756,z:.18};
  const update=()=>passingCue(a,[a,b],1/60);
  update();assert.ok(!a.nearPass);
  b.gaitZ=-1.4;b.y=4.7;update();assert.ok(!a.nearPass);
  b.y=1;
  for(let i=0;i<11;i++)update();
  assert.equal(a.nearPass.side,1);
  assert.ok(a.nearPass.amount>.71);
  b.x*=-1;update();assert.equal(a.nearPass.side,1);
  b.z=-1.8;
  for(let i=0;i<55;i++)update();
  assert.equal(a.nearPass,null);
  b.z=.32;
  for(let i=0;i<11;i++)update();
  assert.equal(a.nearPass.side,-1);
  for(const actor of [a,b])assert.equal(actor.gaitX,0);
});

test('a near pass draws in the drink, changes shoulder clearance and preserves the walking contacts',async()=>{
  const d=outfit({});
  await human.ready(d.wear);
  const {rig}=human.build(d);
  for(const time of [.08,.41,.77,1.05]){
    const pose=streetStance(rig,fitPose(motion,rig,motion.sample('walk',time)),time,1.6,true);
    const other=makeRoom(rig,structuredClone(pose),{side:1,amount:1},true);
    const frame=(p,key)=>limbFit(rig,p).frame(rig.index.get(key)).p;
    assert.ok(frame(other,'upperarm_l').z<frame(pose,'upperarm_l').z-.038);
    const drink=p=>fitDrink(rig,p,coffeeVessel('cup'),{time,shelter:p===pose?0:1});
    const plain=drink(pose),careful=drink(other);
    assert.ok(careful.position.x<plain.position.x-.07);
    assert.ok(careful.rotation.angleTo(plain.rotation)<.001);
    for(const foot of ['foot_l','foot_r'])assert.ok(frame(pose,foot).distanceTo(frame(other,foot))<1e-6);
  }
});

test('a shoulder bump loads the right foot for a rightward push and takes the actual displacement into account',async()=>{
  const d=outfit({});await human.ready(d.wear);
  const body=human.build(d,{detail:'near'}),{rig}=body;
  const frame=(pose,name)=>limbFit(rig,pose).frame(rig.index.get(name)).p;
  const y=1.65;
  for(const heading of [0,.53,2.2])for(const side of [-1,1])for(const wall of [true,false]){
    const sx=Math.sin(heading),sz=Math.cos(heading);
    const actor={x:5,z:4,y,heading};
    const r=receiveImpulse(actor,sz*side*3.1,-sx*side*3.1);
    const pose=()=>fitPose(motion,rig,motion.sample('idle',r.age));
    const neutral=streetStance(rig,pose(),0,0);
    const step=(_,x,z)=>wall?{x:5,z:4,hit:{nx:-sz*side,nz:sx*side}}:{x,z};
    let last=null;
    for(let i=0;i<24;i++){
      if(i)stepImpulse(actor,1/60,step,()=>y);
      const p=fitBrace(rig,pose(),r,heading);
      const head=frame(p,'Head');
      if(last)assert.ok(last.distanceTo(head)<.085);
      last=head;
      if(i===6){
        assert.ok((head.x-frame(neutral,'Head').x)*side>.128);
        const moving=side>0?'foot_l':'foot_r',planted=side>0?'foot_r':'foot_l';
        assert.ok(frame(p,moving).y>frame(p,planted).y+.063);
        assert.ok(Math.abs(measureShoe(body,p,-side).sole)<.027);
        const displacement=frame(p,planted).x-frame(neutral,planted).x;
        assert.ok(Math.abs(displacement+r.brace.dx*sz-r.brace.dz*sx)<.014);
      }
    }
    assert.equal(actor.reaction,null);
    assert.ok(last.distanceTo(frame(neutral,'Head'))<.025);
  }
});

test('a looping run remains continuous from the last frame to the first',()=>{
  for(const id of ['jog','sprint']){
    const seconds=motion.clip(id).seconds;
    const a=motion.sample(id,seconds-.0001),b=motion.sample(id,.0001);
    for(let i=0;i<motion.count*4;i+=4){
      let dot=0;
      for(let k=i;k<i+4;k++)dot+=a.q[k]*b.q[k];
      assert.ok(Math.abs(dot)>.9999);
    }
  }
});

test('both brim slopes compress the crown but keep the lower bob and restore it for service',async()=>{
  for(const design of [outfit({height:1.6,sex:1,hat:'fedora01',hair:'bob01'}),outfit({height:1.87,hat:'fedora_cocked',hair:'bob02'})]){
    await human.ready(design.wear);
    const hair=body=>body.pieces.find(p=>p.kind==='hair').position;
    const worn=human.build(design,{detail:'close'});
    const free=hair(human.build(design,{detail:'near',movingHat:true}));
    const plain=hair(human.build({...design,wear:design.wear.filter(key=>!key.startsWith('hat/'))},{detail:'near'}));
    assert.deepEqual(free,plain);
    const p=hair(worn),{origin:[x,y,z],shape:[a,b,rx,rz]}=worn.brim;
    assert.equal(a<-.1,design.hat==='fedora_cocked');
    let crown=0,loose=0;
    for(let i=0;i<p.length;i+=3){
      const dx=free[i]-x,dz=free[i+2]-z;
      const h=free[i+1]-y-a*dx-b*dz;
      if(h>.011){
        assert.ok(p[i+1]<=free[i+1]);
        assert.ok(Math.hypot((p[i]-x+a*h)/rx,(p[i+2]-z+b*h)/rz)<1.001);
        crown++;
      }else if(h<-.065){
        assert.ok(p[i]===free[i] && p[i+1]===free[i+1] && p[i+2]===free[i+2]);
        loose++;
      }
    }
    assert.ok(crown>0 && loose>0);
  }
});

test('barber and salon fit the same tapered cuts to the head and moving nape',async()=>{
  for(const {id,map} of barberCuts){
    const choice=kind=>fittingStock({kind}).find(item=>item.design?.hair===id);
    const item=choice('barber');
    assert.equal(item.design.hair,id);
    assert.equal(item,choice('salon'));
    assert.ok(human.has('hair/'+id) && read('human/tex/'+map).length>1000);
    for(const person of [{age:62,height:1.79,weight:.78},{age:20,height:1.58,sex:1}]){
      const design=outfit(fittedLook(person,item));
      const {pieces}=human.build(design,{detail:'close'});
      const hair=pieces.find(p=>p.kind==='hair');
      assert.equal(hair.id,id);
      assert.ok(hair.index.length/3<2500);
      assert.ok(hair.position.every(Number.isFinite) && hair.normal.every(Number.isFinite));
      assert.ok(hair.skinWeight.some((v,i)=>i%4===1 && v>.15));
      const n=hair.position.length/3;
      for(let i=0;i<n;i++){
        assert.ok(Math.abs(hair.skinWeight[i*4]+hair.skinWeight[i*4+1]-1)<.001);
        if(hair.uv[2*i]!==0)continue;
        const other=hair.uv.findIndex((u,j)=>j%2===0 && u===1 && hair.uv[j+1]===hair.uv[i*2+1])/2;
        assert.ok(other>0);
        for(let k=0;k<3;k++)assert.ok(Math.abs(hair.position[i*3+k]-hair.position[other*3+k])<.0001);
      }
    }
  }
});

// Measure against the actual rendered triangles, including the seam at
// the nape. A wisp can be bound to the right bone and still float.
function hairGap(cut,card){
  const {position:p,grid:{columns,rows}}=cut,stride=rows+1;
  const tri=new Triangle(),point=new Vector3(),closest=new Vector3();
  function distance(a,b,c){
    tri.a.fromArray(p,3*a);
    tri.b.fromArray(p,3*b);
    tri.c.fromArray(p,3*c);
    return tri.closestPointToPoint(point,closest).distanceTo(point);
  }
  let max=0;
  for(let i=0;i<card.roots.length;i++){
    const j=card.roots[i],column=Math.floor(j/stride),row=j%stride;
    point.fromArray(card.position,3*i);
    let gap=Infinity;
    for(let x=column-1;x<=column;x++)for(let y=Math.max(0,row-1);y<=Math.min(rows-1,row);y++){
      const a=(x+columns)%columns*stride+y,b=a+stride;
      if(y)gap=Math.min(gap,distance(a,a+1,b));
      gap=Math.min(gap,distance(b,a+1,b+1));
    }
    max=Math.max(max,gap);
  }
  return max;
}

test('short strands stay on the taper through both temples and the crown',()=>{
  for(const [age,height,sex] of [[24,1.6,1],[45,1.91,0],[84,1.73,1]]){
    const design=outfit({age,height,sex,hair:'low-taper'});
    const {pieces,marks}=human.build(design,{detail:'near'});
    const cut=pieces.find(p=>p.kind==='hair'),card=surfaceLocks(cut,marks);
    const scale=Math.abs(marks.eye_l[0])/.03;
    assert.ok(card.position.every(Number.isFinite));
    assert.ok(cut.uv.every(v=>v>=0 && v<=1));
    assert.ok(hairGap(cut,card)<.0029*scale);
    assert.ok(card.roots.some(i=>cut.uv[2*i+1]>.85));
    assert.ok(card.roots.some(i=>cut.uv[2*i+1]<.08));
  }
});

test('pulled-back hair clears the scalp below the tie',async()=>{
  const ray=new Ray(undefined,new Vector3(0,0,1)),hit=new Vector3();
  for(const id of [14,50,82,93]){
    const design={...designOf(id,human),hat:'none',hair:'ponytail01'};
    design.wear=lookOf(design,human).wear;
    await human.ready(design.wear);
    const {pieces,marks}=human.build(design);
    const {position,index}=pieces.find(p=>p.kind==='hair');
    const skin=pieces.find(p=>p.kind==='skin').position;
    const [ex,ey,ez]=marks.eye_l,scale=ex/.03;
    const cap=[];
    for(let j=0;j<index.length;j+=3){
      if(index[j]<2937 || index[j]>=3533)continue;
      cap.push([0,1,2].map(k=>new Vector3().fromArray(position,index[j+k]*3)));
    }
    let checked=0;
    for(let i=0;i<skin.length;i+=3){
      const p=ray.origin.fromArray(skin,i);
      if(Math.abs(p.x)>.027*scale || Math.abs(p.y-ey)>.019*scale || ez-p.z<.117*scale)continue;
      const z=p.z;
      p.z-=.03;
      assert.ok(cap.some(([a,b,c])=>ray.intersectTriangle(a,b,c,false,hit) && hit.z<z-.0004),[id,i].join(' '));
      checked++;
    }
    assert.ok(checked>=3);
  }
});

test('the elastic covers the ponytail opening and follows the same head joint',async()=>{
  assert.equal(ponytailBand(null),null);
  assert.equal(ponytailBand({id:'low-taper'}),null);
  for(const [age,height,sex] of [[23,1.66,1],[57,1.78,0],[76,1.51,1]]){
    const design=outfit({age,height,sex,hair:'ponytail01'});
    await human.ready(design.wear);
    const {pieces,rig}=human.build(design,{detail:'near'});
    const cut=pieces.find(p=>p.kind==='hair'),band=ponytailBand(cut);
    assert.equal(band.userData.joint,rig.index.get('Head'));
    assert.ok(band.attributes.normal.array.every(Number.isFinite));
    assert.ok(band.index.count/3<=480);
    band.computeBoundingBox();
    const box=band.boundingBox;
    for(const i of [3384,3425,3389,3400]){
      assert.ok(box.containsPoint(new Vector3().fromArray(cut.position,3*i)));
    }
    const {x,y,z}=box.getSize(new Vector3());
    assert.ok(x>.026 && x<.049 && y<.052 && z<.05);
  }
});

test('pulled-back wisps follow the visible contour on different heads',async()=>{
  for(const [age,height,sex] of [[23,1.66,1],[57,1.78,0],[76,1.51,1]]){
    const design=outfit({age,height,sex,hair:'ponytail01'});
    await human.ready(design.wear);
    const {pieces,marks}=human.build(design,{detail:'near'});
    const cut=pieces.find(p=>p.kind==='hair'),card=surfaceLocks(cut,marks);
    const {index,position}=cut;
    assert.ok(cut.hairline);
    const edge=i=>{
      const j=ponytailEdge[i],k=j%3===2?j-2:j+1;
      const point=a=>new Vector3().fromArray(position,3*index[a]);
      assert.ok(ponytailEdge[i+1]<=1000);
      return point(j).lerp(point(k),ponytailEdge[i+1]*.001);
    };
    const segments=[];
    for(let i=0;i<ponytailEdge.length;i+=4){
      assert.equal(Math.floor(ponytailEdge[i]/3),Math.floor(ponytailEdge[i+2]/3));
      segments.push([edge(i),edge(i+2)]);
    }
    // The last 455 locks start on this visible outline. Check both
    // temples, the forehead and the back of the neck.
    const [eyeX,eyeY,eyeZ]=marks.eye_l;
    const sides=new Set(),p=new Vector3(),closest=new Vector3(),along=new Vector3();
    for(let i=card.position.length/3-455*8;i<card.position.length/3;i+=8){
      p.fromArray(card.position,i*3);
      const gap=Math.min(...segments.map(([a,b])=>{
        along.subVectors(b,a);
        const t=closest.subVectors(p,a).dot(along)/along.lengthSq();
        return closest.copy(a).addScaledVector(along,Math.max(0,Math.min(1,t))).distanceTo(p);
      }));
      assert.ok(gap<.003*eyeX/.03,[i,age,gap,eyeX].join(' '));
      if(p.z>eyeZ)sides.add('forehead');
      if(p.y<eyeY-.033 && p.z<eyeZ-.083)sides.add('nape');
      if(Math.abs(p.x)>1.86*eyeX)sides.add(Math.sign(p.x));
    }
    assert.equal(sides.size,4);
    assert.ok(card.position.every(Number.isFinite));
    assert.ok(card.index.length/3<=3370);
  }
});

test('the hairline tracks the front surface of bangs, plaits and both part directions',async()=>{
  for(const hair of ['braid01','littleright_bobcut_hair','toigo_blunt_bob_with_bangs','ponytail01','bob02']){
    const design=outfit({sex:1,age:24,height:1.68,hair});
    await human.ready(design.wear);
    const {pieces,marks}=human.build(design,{detail:'near'});
    const cut=pieces.find(p=>p.kind==='hair');
    const surface=fringeSurface(cut,marks);
    assert.ok(!fringeSurface(cut,marks,()=>0).edge.some(Boolean));
    const out={vertices:[],normals:[],triangles:[],uv:[],roots:[],joints:[],weights:[]};
    forelocks(cut,marks,out,160,surface,mulberry(44));
    assert.ok(out.triangles.length>24*32 && out.triangles.length<=24*160);
    for(let i=0;i<out.roots.length;i++){
      const root=out.roots[i];
      assert.ok(out.vertices[i*3+1]>marks.eye_l[1]+surface.unit*6);
      assert.ok(Math.abs(Math.hypot(...out.normals.slice(3*i,3*i+3))-1)<1e-4);
      assert.deepEqual(out.weights.slice(4*i,4*i+4),Array.from(cut.skinWeight.slice(4*root,4*root+4)));
    }
    assert.ok(surfaceLocks(cut,marks).index.length/3<=3370);
  }
});

test('a fitted fringe clears the eyes and hair wisps stay bound to the same bones',async()=>{
  for(const hair of ['bob01','short03','afro01','toigo_blunt_bob',...barberCuts.map(c=>c.id)]){
    const design=outfit({sex:1,age:31,height:1.6,hair});
    await human.ready(design.wear);
    const {pieces,marks}=human.build(design,{detail:'near'});
    const cut=pieces.find(p=>p.kind==='hair'), p=cut.position;
    const card=surfaceLocks(cut,marks);
    assert.ok(card?.index.length>240);
    assert.ok(card.index.length/3<3450);
    assert.ok(card.normal.every(Number.isFinite));
    assert.ok(card.index.every(i=>i<card.position.length/3));
    if(cut.grid){
      const edge=[false,false,false,false];
      for(const from of card.roots){
        const u=cut.uv[from*2],v=cut.uv[from*2+1];
        // Loose curls are not tapered. Their picture stays thick to the ends, and ringlets hang from the lowest fifth.
        if(v<(cut.full?.5:.198))edge[Math.min(3,Math.floor(u*4))]=true;
      }
      assert.ok(edge.every(Boolean),hair+(cut.full?' has ringlets down to its ends all the way round':' has tapered strands at the nape and temples'));
    }
    const [,eyeY,eyeZ]=marks.eye_l;
    if(hair==='bob01')for(let i=0;i<p.length;i+=3){
      if(Math.abs(p[i])<.042 && p[i+2]>eyeZ-.005)assert.ok(p[i+1]>eyeY+.012);
    }
    for(let i=0;i<card.roots.length;i+=17){
      const root=card.roots[i];
      assert.deepEqual(card.skinIndex.slice(i*4,i*4+4),cut.skinIndex.slice(root*4,root*4+4));
      assert.deepEqual(card.skinWeight.slice(i*4,i*4+4),cut.skinWeight.slice(root*4,root*4+4));
    }
    const skin=human.build(design,{detail:'close',skinOnly:true}).pieces[0];
    const brows=pieces.find(p=>p.kind==='brows');
    const pixels={width:32,height:32,data:new Uint8Array(32*32*4).fill(255)};
    const ink=browMask(skin,brows,PORTRAIT,HEAD_UV,pixels);
    const used=ink.filter(k=>k>.3).length;
    assert.ok(used>65 && used<800,'two brow islands project inside the portrait');
  }
});

test('a rigid skirt turns as one piece while textile hems still move between the legs',async()=>{
  for(const bottom of ['chalayan-coffee-table-skirt','bias-full-skirt']){
    const design=outfit({bottom,top:'issey-pleats-please-top',sex:1});
    await human.ready(design.wear);
    const {rig,pieces}=human.build(design,{detail:'near'});
    const skirt=pieces.find(p=>p.id===bottom),pelvis=rig.index.get('pelvis');
    let rigid=0,moving=0;
    for(let i=0;i<skirt.position.length/3;i++){
      if(skirt.position[i*3+1]>rig.bind[pelvis].p[1]-.22)continue;
      const weights=skirt.skinWeight.subarray(i*4,i*4+4);
      assert.ok(Math.abs(weights.reduce((a,b)=>a+b,0)-1)<1.e-5);
      if(skirt.skinIndex[i*4]===pelvis && weights[0]===1)rigid++;else moving++;
    }
    if(bottom.startsWith('chalayan'))assert.ok(rigid>170 && moving===0);
    else assert.ok(moving>200);
  }
});

test('front and back skirt panels share weights at seams and occupy valid crowd texture columns',async()=>{
  const design=outfit(designOf(12,human));
  await human.ready(design.wear);
  const {rig,pieces}=human.build(design,{detail:'near'});
  const {kept,compact}=streetBones(motion.bones),base=rig.bones.length;
  const skirt=pieces.find(p=>p.id===rig.drape);
  assert.ok(skirt.twoSided);
  const {skinWeight,skinIndex}=panelSkin(rig,skirt),sections=new Set();
  const at=new Map();
  for(let i=0,j=0;i<skinIndex.length;i+=4,j+=3){
    const weights=skinWeight.slice(i,i+4),indices=skinIndex.slice(i,i+4);
    assert.ok(Math.abs(weights.reduce((a,b)=>a+b,0)-1)<1e-5);
    for(const k of indices){
      assert.equal(kept[compact[k]],k);
      if(k>=base)sections.add(k);
    }
    const p=skirt.position.slice(j,j+3).join(',');
    if(at.has(p))assert.deepEqual(at.get(p),[indices,weights]);
    at.set(p,[indices,weights]);
  }
  assert.equal(sections.size,PANELS);
  const world=[],packed=new Uint16Array(kept.length*12);
  for(const clip of ['idle','walk','jog','sprint']){
    for(let i=0;i<24;i++){
      const pose=pedestrianPose(rig,clip,i/24);
      writeSkinRow(rig,pose,kept,world,packed,0);
      assert.ok(packed.every(v=>(v&0x7c00)!==0x7c00));
      const fit=limbFit(rig,pose);
      const panels=hangingPanels(rig,i=>{
        const {p,q}=fit.frame(i);
        return {p:p.toArray(),q};
      });
      for(let j=0;j<PANELS;j++){
        const a=panels[j],b=world[base+j];
        assert.ok(a.p.every((p,k)=>Math.abs(p-b.p[k])<.001));
        assert.ok(a.q.every((q,k)=>Math.abs(q-b.q[k])<.001));
      }
    }
  }
});

test('street readers keep the device through crossings, yielding both hands to tasks',()=>{
  const update=createPhoneChecks();
  const walkers=Array.from({length:100},(_,member)=>({
    run:{},state:'walk',look:{height:1.63+.0023*member,member}
  }));
  let readers=0;
  for(const actor of walkers){
    const read=(i,clip='idle',room=-1,busy=false)=>update(actor,actor.look,clip,i/30,room,busy);
    if(!read(0,'walk'))continue;
    readers++;
    actor.state='wait';
    for(let i=1;i<86;i++)read(i);
    const at=read(86);
    assert.equal(at.typing,1);
    assert.equal(at.lift,1);
    actor.state='cross';
    for(let i=87;i<=112;i++){
      const pose=read(i,'walk');
      assert.equal(pose.rose,at.rose);
      if(i===87)assert.ok(pose.lift>.95);
      if(i===112)assert.equal(pose.lift+pose.typing,0);
    }
    assert.equal(read(113,'idle',-1,true),undefined);
    assert.equal(read(114,'idle',0),undefined);
    for(const flag of ['seat','visit','serviceOwner','reaction','talkingTo','busPassenger']){
      actor[flag]=true;
      assert.equal(read(115),undefined);
      actor[flag]=false;
    }
  }
  assert.ok(readers>5 && readers<30);
});

test('the other fingertip follows the lit pixel as a held handset scrolls',async()=>{
  for(const id of [83003,7019,22072]){
    const design=outfit(designOf(id,human));
    await human.ready(design.wear);
    const {rig}=human.build(design,{detail:'near'});
    const scale=id===7019?.91:1.07;
    let low=1,high=0,hits=0;
    for(let i=0;i<60;i++){
      const pose=pedestrianPose(rig,'idle',i/60);
      const cue={time:i*.07,seed:.31,typing:1,lift:1};
      const {position,rotation,screen,left,right}=fitStreetPhone(rig,pose,cue,scale);
      assert.ok(left.goal.distanceTo(left.actual)<.001);
      if(screen[2]<.99)continue;
      hits++;
      if(screen[3]>.01 && screen[3]<.99){
        const travel=.144*(screen[1]-.5)+.03;
        assert.ok(Math.abs(travel-.144*(204/740)*screen[3])<.0001);
      }
      const tip=right.actual.clone().sub(position).multiplyScalar(scale).applyQuaternion(rotation.invert());
      assert.ok(Math.abs(tip.x-(screen[0]-.5)*.0674)<.002);
      assert.ok(Math.abs(tip.y-(screen[1]-.5)*.144)<.002);
      assert.ok(tip.z>.011 && tip.z<.019);
      low=Math.min(low,tip.y);
      high=Math.max(high,tip.y);
    }
    assert.ok(hits>=8 && high-low>.044);
  }
});

test('a shortened stride transfers weight early but both shoes still plant at walking speed',async()=>{
  const clip=motion.clip('walk');
  for(const id of [7019,23064,48]){
    const design=outfit(designOf(id,human));
    await human.ready(design.wear);
    const body=human.build(design,{detail:'near'}),{rig}=body;
    for(const limp of [-1,.82,1]){
      const distance=walkingPace(rig.gait)*rig.height/1.76*clip.seconds*shortStride(limp);
      for(const side of [1,-1]){
        const t0=side>0?0:.5-.089*limp;
        const foot=t=>measureShoe(body,pedestrianPose(rig,'walk',t0+t,null,limp),side);
        const a=foot(.14),b=foot(.36),c=foot(.59);
        assert.ok(Math.abs(a.sole)<.011 && Math.abs(b.sole)<.011);
        assert.ok(Math.abs(a.z-b.z-.22*distance)<.004);
        if(limp*side>0)assert.ok(c.sole>.008);
        else assert.ok(Math.abs(c.sole)<.012);
      }
    }
  }
});

test('on a close pass the elbow trails and fingers stay inside the sleeve width on both sides',async()=>{
  for(const build of [{},{height:1.54,weight:.8,sex:.95},{height:2.02,arms:.6,weight:.5}]){
    const d=outfit(build);
    await human.ready(d.wear);
    const {rig}=human.build(d);
    for(const id of ['walk','jog'])for(const side of [-1,1])for(let i=0;i<16;i++){
      const time=motion.clip(id).seconds*i/16;
      const pose=streetStance(rig,fitPose(motion,rig,motion.sample(id,time)),time,1.6);
      const fit=limbFit(rig,makeRoom(rig,pose,{side,amount:1}));
      const at=joint=>fit.frame(rig.index.get(joint+(side>0?'_l':'_r'))).p;
      assert.ok(at('hand').z>at('lowerarm').z+.078*rig.stride);
      for(const finger of ['index_03','pinky_03']){
        assert.ok(side*at(finger).x<.243*rig.stride);
        assert.ok(at(finger).z>.115*rig.stride);
      }
    }
  }
});

test('a quick look and a shoulder turn track a close pass without displacing either planted foot',async()=>{
  const d=outfit({});
  await human.ready(d.wear);
  const {rig}=human.build(d);
  const p=Object.freeze({angle:0,x:0,y:0,z:0,speed:0,velocityX:0,velocityZ:0});
  for(const fps of [15,60,144])for(const side of [-1,1]){
    const attend=createPlayerAttention(),dt=1/fps;
    const other={x:side*.734,y:0,gaitX:0,gaitZ:-1.52,look:{height:1.68}};
    const feet={};
    let previous,peak=0,twist=0,draw=0;
    for(let i=0;i<=fps*4;i++){
      const t=i*dt;
      other.z=4.21-t*1.52;
      const pose=streetStance(rig,fitPose(motion,rig,motion.sample('idle',t)),t,0,true);
      const aim=attend(dt,p,rig,pose,[other],null,0,true);
      const chain=limbFit(rig,pose);
      const direction=name=>{
        const i=rig.index.get(name);
        const [x,,z]=qrot(qmul(chain.frame(i).q,qinv(rig.bind[i].q)),[0,0,1]);
        return Math.atan2(x,z);
      };
      const yaw=direction('Head');
      assert.ok(Number.isInteger(aim.expression) && aim.expression>1);
      if(i)assert.ok(Math.abs(yaw-previous)<4.5*dt);
      previous=yaw;
      draw=Math.max(draw,aim.shelter);
      if(Math.abs(other.z)<.31){
        peak=Math.max(peak,side*yaw);
        twist=Math.max(twist,side*direction('spine_03'));
      }
      for(const foot of ['foot_l','foot_r']){
        const point=chain.frame(rig.index.get(foot)).p;
        feet[foot]??=point;
        assert.ok(feet[foot].distanceTo(point)<.0001);
      }
    }
    assert.ok(peak>.34 && twist>.213);
    assert.ok(side<0?draw===0:draw>.74);
  }
});

test('a listener keeps watching the speaker as eyes lead the turn, and orbiting behind never whips the neck',async()=>{
  const d=outfit({});
  await human.ready(d.wear);
  const {rig}=human.build(d),p={angle:0,x:6,y:3,z:2,speed:0};
  const partner={x:7.4,y:3,z:3,look:{height:1.88}},i=rig.index.get('Head');
  const attend=createPlayerAttention();
  function look(t,who,orbit){
    const pose=streetStance(rig,fitPose(motion,rig,motion.sample('idle',t)),t,0);
    const {expression}=attend(1/60,p,rig,pose,[],who,orbit,false);
    const head=limbFit(rig,pose).frame(i);
    const [x,,z]=qrot(qmul(head.q,qinv(rig.bind[i].q)),[0,0,1]);
    return {eye:((expression-1)%64-31)/80,yaw:Math.atan2(x,z)};
  }
  const start=look(0,partner,0);
  assert.ok(start.eye>start.yaw);
  let last=start;
  for(let n=1;n<=300;n++){
    last=look(n/60,partner,0);
    if(n>60)assert.ok(last.yaw>.72 && last.yaw<1.16);
  }
  for(let n=0;n<200;n++){
    const current=look(5+n/60,null,n<100?3.132:-3.132);
    assert.ok(Math.abs(current.yaw-last.yaw)<.071);
    last=current;
  }
  assert.equal(attend(0,null),null);
  assert.ok(Math.abs(look(10,null,0).yaw)<.146);
});

test('camera changes keep the current stance and release the automatic head turn in first person',async()=>{
  const d=outfit({});
  await human.ready(d.wear);
  const body=human.build(d),{rig}=body;
  rig.hipClearance=hipClearance(body);
  const p={angle:0,x:1,y:0,z:2,speed:0};
  const joints=['hand_l','hand_r','foot_l','foot_r','Head'].map(name=>rig.index.get(name));
  const attend=createPlayerAttention();
  function frame(t,dt,first){
    const pose=streetStance(rig,fitPose(motion,rig,motion.sample('idle',t)),t,0);
    attend(dt,p,rig,pose,[],null,.86,false,first);
    const chain=limbFit(rig,pose);
    return joints.map(i=>chain.frame(i));
  }
  function yaw(pose){
    const {q}=pose.at(-1);
    const [x,,z]=qrot(qmul(q,qinv(rig.bind[joints.at(-1)].q)),[0,0,1]);
    return Math.atan2(x,z);
  }
  for(let n=1;n<=260;n++){
    const at=n/60,first=n>222;
    const pose=frame(at,1/60,first);
    if(n===90 || n===222 || n===247){
      const changed=frame(at,0,!first);
      for(let i=0;i<joints.length;i++){
        assert.ok(changed[i].p.distanceTo(pose[i].p)<.00001);
        assert.deepEqual(changed[i].q,pose[i].q);
      }
    }
    if(n===222)assert.ok(yaw(pose)>.35);
    if(n===260)assert.ok(Math.abs(yaw(pose))<.15);
  }
});


test('after a run the player catches their breath, shifts weight on planted feet and rests a hand against the fitted coat',async()=>{
  for(const build of [{},{height:1.53,sex:.94,weight:.87,arms:-.92},{height:2.02,weight:.79}]){
    const d=outfit(build);
    await human.ready(d.wear);
    const body=human.build(d),{rig}=body,mem={};
    rig.hipClearance=hipClearance(body);
    const fps=build.height>2?60:15,dt=1/fps;
    const frame=(t,speed)=>{
      const pose=streetStance(rig,fitPose(motion,rig,motion.sample('idle',t)),t,speed);
      settlePlayer(mem,rig,pose,dt,speed,false);
      return limbFit(rig,pose);
    };
    for(let j=0;j<4*fps;j++)frame(j*dt,8.6);
    assert.ok(mem.rest.wind>.92);
    const feet={},hands={},visits=new Set();
    let min=1,max=-1;
    for(let j=0;j<16*fps;j++){
      const t=j*dt;
      const fit=frame(t,0);
      const belt=rig.index.get('pelvis'),hip=fit.frame(belt);
      min=Math.min(min,hip.p.x);
      max=Math.max(max,hip.p.x);
      for(const side of ['l','r']){
        const point=name=>fit.frame(rig.index.get(name+'_'+side)).p;
        const foot=point('foot'),hand=point('hand');
        feet[side]??=foot;
        assert.ok(foot.distanceTo(feet[side])<.0001);
        if(j)assert.ok(hand.distanceTo(hands[side])<1.15*dt);
        hands[side]=hand;
        if(mem.rest.pocket<1 || side!==(t<8?'l':'r'))continue;
        const tip=point('pinky_03').sub(hip.p).multiplyScalar(1/rig.stride);
        const [x,y,z]=qrot(qmul(rig.bind[belt].q,qinv(hip.q)),tip.toArray());
        const gap=.825*Math.abs(x)+.565*z-rig.hipClearance[side];
        assert.ok(y<.025 && y>-.139 && z>.04 && gap>.009 && gap<.029);
        visits.add(side);
      }
    }
    assert.ok(max-min>.081 && max-min<.161);
    assert.ok(mem.rest.wind<.04);
    assert.equal(visits.size,2);
  }
});

test('a step or close pass interrupts the reach and the player leaves occupied hands alone',async()=>{
  const d=outfit({});
  await human.ready(d.wear);
  const {rig}=human.build(d);
  for(const event of ['step','pass','occupied']){
    const mem={};
    for(let j=0;j<160;j++){
      const t=j/30,speed=event==='step' && t>3.69 ? 2:0;
      const busy=event==='occupied'||(event==='pass' && t>3.69 && t<4);
      const pose=streetStance(rig,fitPose(motion,rig,motion.sample('idle',t)),t,speed);
      settlePlayer(mem,rig,pose,1/30,speed,busy);
      if(t>4 || event==='occupied')assert.equal(mem.rest.pocket,0);
      else if(j===110)assert.equal(mem.rest.pocket,1);
    }
  }
});

test('loose hair and a single braid cover the back of a flight jacket without losing the crown fit',async()=>{
  for(const hair of ['long01','braid01']){
    const design=outfit({hair,sex:.94,weight:-.14,height:1.727});
    await human.ready(design.wear);
    const {pieces,marks}=human.build(design);
    const cut=pieces.find(p=>p.kind==='hair');
    const shirt=pieces.find(p=>p.id===design.top);
    const loose=human.build({...design,wear:['hair/'+hair]}).pieces.find(p=>p.kind==='hair');
    const range=(part,h)=>{
      const v=part.position;
      let z=Infinity;
      for(let j=0;j<v.length;j+=3){
        const depth=marks.eye_l[1]-v[j+1];
        if(Math.abs(v[j])<.152 && depth>=h && depth<h+.05)z=Math.min(z,v[j+2]);
      }
      return z;
    };
    for(const h of [.2,.25,.3,.35,.4,.45]){
      const gap=range(shirt,h)-range(cut,h);
      assert.ok(gap>.01 && gap<.068);
    }
    for(let i=0;i<cut.position.length;i+=3){
      if(cut.position[i+1]>marks.eye_l[1]-.04)assert.equal(cut.position[i+2],loose.position[i+2]);
    }
    assert.ok(cut.normal.every(Number.isFinite));
  }
});

test('pose scratch vectors support in-place composition and never overwrite the source skeleton',()=>{
  const a=[.3,-.56,.13,.74],b=[-.8,.2,.1,.5],p=[.14,-.16,1.5];
  assert.deepEqual(qmulTo(a.slice(),a,b),qmul(a,b));
  const right=b.slice(),point=p.slice();
  qmulTo(right,a,right);
  qrotTo(point,right,point);
  assert.deepEqual(right,qmul(a,b));
  assert.deepEqual(point,qrot(right,p));
  const {rig}=human.build({...designOf(1,human),wear:[]},{detail:'near'});
  const {kept}=streetBones(motion.bones),world=[],first=pedestrianPose(rig,'walk',.15);
  const second=pedestrianPose(rig,'jog',.5),saved=structuredClone(first),base=structuredClone(rig.bones);
  const values=new Uint16Array(kept.length*12);
  writeSkinRow(rig,first,kept,world,values,0);
  const original=values.slice(),wrist=world[rig.index.get('hand_l')];
  writeSkinRow(rig,second,kept,world,values,0);
  assert.equal(world[rig.index.get('hand_l')],wrist);
  assert.notDeepEqual(values,original);
  assert.deepEqual(first,saved);
  assert.deepEqual(rig.bones,base);
  writeSkinRow(rig,first,kept,world,values,0);
  assert.deepEqual(values,original);
});

// Trace against the fitted trousers and coat. The rest skeleton alone
// cannot tell whether the fingers went through the front of the coat.
function outfitClearance({rig,pieces},pose,front=false) {
  const world = restWorld(rig.bones.map((b,i)=>({...b,q:pose.q[i],t:i===motion.pelvis?pose.pelvis:b.t})));
  const turns = world.map((b,i)=>qmul(b.q,qinv(rig.bind[i].q)));
  const hip = rig.bind[rig.index.get('thigh_l')].p[1], triangles=[];
  for(const part of pieces.filter(p=>p.kind==='garment')){
    const {position,skinIndex,skinWeight,index}=part;
    const points=Array.from({length:position.length/3},(_,i)=>{
      const v=new Vector3();
      for(let k=i*4;k<i*4+4;k++)if(skinWeight[k]){
        const j=skinIndex[k],p=rig.bind[j].p.map((x,a)=>position[i*3+a]-x);
        v.addScaledVector(new Vector3(...world[j].p).add(new Vector3(...qrot(turns[j],p))),skinWeight[k]);
      }
      return v;
    });
    for(let k=0;k<index.length;k+=3){
      const a=index[k];
      const bone=rig.bones[skinIndex[a*4]].name;
      if(front?!/^(spine|pelvis|clavicle)/.test(bone):
        position[a*3+1]>hip-.012 || !/^(thigh|calf|pelvis)/.test(bone))continue;
      triangles.push([points[a],points[index[k+1]],points[index[k+2]]]);
    }
  }
  const axis=front?'z':'y';
  const ray=new Ray(undefined,front?new Vector3(0,0,-1):new Vector3(0,-1,0)),hit=new Vector3();
  return p=>{
    let top=-Infinity;
    ray.origin.copy(p)[axis]=1.65;
    for(const [a,b,c] of triangles)if(ray.intersectTriangle(a,b,c,false,hit))top=Math.max(top,hit[axis]);
    return p[axis]-top;
  };
}

test('bench and lounge hands rest on the seated outfit through long and short hems',async()=>{
  for(const id of [86017,1044,44006,56,23007,29007,35031,88031]){
    const design=outfit(designOf(id,human));
    await human.ready(design.wear);
    const body=human.build(design,{detail:'near'}),{rig}=body;
    for(const name of ['seatBench','seatLounge']){
      const frame=motion.sample(name,.4);
      const pose=fitPose(motion,rig,frame,undefined,previewSeats[name]);
      const gap=outfitClearance(body,pose);
      const chain=limbFit(rig,pose);
      for(const side of ['l','r'])for(const digit of ['index_01','middle_01']){
        const d=gap(chain.frame(rig.index.get(digit+'_'+side)).p);
        assert.ok(d>.003 && d<.05,[id,name,side,digit,d].join(' '));
      }
      const cup=fitPose(motion,rig,frame,undefined,previewSeats[name],'cup');
      assert.deepEqual(cup.q[rig.index.get('hand_r')],pose.q[rig.index.get('hand_r')]);
      assert.notDeepEqual(cup.q[rig.index.get('hand_l')],pose.q[rig.index.get('hand_l')]);
    }
  }
});

test('a seated texter keeps the free wrist outside the fitted coat between taps and on a pause',async()=>{
  for(const id of [16,71,23064,83003]){
    const design=outfit(designOf(id,human));
    await human.ready(design.wear);
    const body=human.build(design,{detail:'near'}),{rig}=body;
    let checked=0;
    for(const t of [1.868,3.277,4.55])for(const up of [0,1]){
      const pose=fitPose(motion,rig,motion.sample('seatChair',t),undefined,previewSeats.seatChair);
      const glance=up?{head:1,eyes:1,yaw:-.87,pitch:-.25}:null;
      const cue={mode:'text',seated:true,lift:1,typing:1,thread:3,seed:.36,time:t,glance};
      const phone=fitStreetPhone(rig,pose,cue);
      assert.ok(phone.left.actual.distanceTo(phone.left.goal)<.001);
      const gap=outfitClearance(body,pose,true),chain=limbFit(rig,pose);
      for(const bone of ['hand_r','middle_01_r','pinky_01_r']){
        const p=chain.frame(rig.index.get(bone)).p,d=gap(p);
        if(Number.isFinite(d))checked++;
        assert.ok(d>.032,[id,t,bone,d].join(' '));
      }
    }
    assert.ok(checked>=9);
  }
});

function focusTrace(rig,bearing,heading,dt,n,stance=''){
 const p={x:12,y:0,z:2,angle:heading,velocityX:0,velocityZ:0};
 const animator=createAnimator(motion),feet=createFootwork(),trace=[];
 for(let i=-3;i<n;i++){
   const [speed,theta]=i<0?[0,0]:typeof bearing==='function'?bearing(i*dt):[1.85,bearing];
   stepGroundStride(p,speed*Math.sin(heading+theta),speed*Math.cos(heading+theta),dt,heading);
   p.x+=p.velocityX*dt;p.z+=p.velocityZ*dt;p.speed=Math.hypot(p.velocityX,p.velocityZ);
   const frame=animator.update(dt,{focused:true,speed:p.speed,guard:stance==='guard',aim:stance==='aim',strideScale:rig.stride,strideEffort:p,grounded:true});
   const pose=fitPose(motion,rig,frame);
   if(!stance)streetStance(rig,pose,i*dt,p.speed);
   feet(rig,pose,p,animator.strideCycle,dt,null,animator.shuffle);
   const fit=limbFit(rig,pose),pos=k=>fit.frame(rig.index.get(k)).p;
   const offsetX=(p.x-12)*Math.cos(heading)-(p.z-2)*Math.sin(heading);
   const offsetZ=(p.x-12)*Math.sin(heading)+(p.z-2)*Math.cos(heading);
   const legs=['l','r'].map((side,j)=>{
     const phase=(animator.strideCycle+j*.5)%1;
     const local=pos('foot_'+side);
     const world=local.clone();world.x+=offsetX;world.z+=offsetZ;
     return {local,world,phase,duty:animator.shuffle.duty};
   });
   trace.push({time:i*dt,angle:p.angle,legs,hip:pos('pelvis'),head:pos('Head'),blend:animator.shuffle.weight,cycle:animator.strideCycle});
 }
 return trace;
}

test('focused steps lead with the correct foot and keep the support anchored across directions, frame rates and guards',()=>{
  for(const height of [1.52,1.77,1.95])for(const [i,stance] of ['','aim','guard'].entries()){
    const rig=human.build({height},{detail:'far'}).rig;
    const fps=[24,30,60][i],dt=1/fps,heading=.81;
    for(const angle of [Math.PI/2,-Math.PI/2,Math.PI,.83,-2.47]){
      const rows=focusTrace(rig,t=>[t<2.41?1.85:0,t<1.48?angle:angle+Math.PI],heading,dt,fps*3,stance);
      const steady=rows.filter(r=>r.time>.75 && r.time<1.46);
      const range=v=>Math.max(...v)-Math.min(...v);
      const left=Math.sin(angle)>0?0:1;
      const first=rows.find(r=>r.time>0 && r.legs.some(l=>l.local.y>.114*rig.stride));
      assert.ok(rows.every(r=>r.angle===heading && r.legs[0].local.x>0 && r.legs[1].local.x<0));
      assert.ok(range(steady.map(r=>r.head.y))<.08);
      let contacts=0;
      for(let j=0;j<2;j++){
        const x=range(steady.map(r=>r.legs[j].local.x)),z=range(steady.map(r=>r.legs[j].local.z));
        if(angle===Math.PI)assert.ok(z>.4 && x<.04);
        else if(Math.abs(angle)===Math.PI/2){
          assert.ok(x>.23 && z<.065);
          assert.ok(first.legs[left].local.y>first.legs[1-left].local.y);
        }else assert.ok(x>.17 && z>.19);
        for(let n=1;n<steady.length;n++){
          const a=steady[n-1].legs[j],b=steady[n].legs[j];
          if(b.phase>a.phase && b.phase<b.duty-.015){
            assert.ok(b.world.distanceTo(a.world)<.025);
            contacts++;
          }
        }
        for(let n=1;n<rows.length;n++){
          const gap=rows[n].legs[j].world.distanceTo(rows[n-1].legs[j].world);
          assert.ok(gap<9.4*dt,'no one-frame switch to a new stance');
        }
      }
      assert.ok(contacts>4);
      assert.ok(rows.at(-1).blend<.01);
    }
  }
});
