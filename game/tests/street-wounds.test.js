import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCrowd, dress, seeded } from '../dist/crowd.js';
import { createRig } from '../dist/body.js';
import { createMotion, fitPose } from '../dist/body-motion.js';
import { writeMovements } from '../dist/body-moves.js';
import { receiveImpulse, stepImpulse } from '../dist/character-physics.js';
import { fitFallPose } from '../dist/fall-pose.js';
import { limbFit } from '../dist/limb-fit.js';
import { fitWound, fitDucking } from '../dist/wound-pose.js';
import { nearestShotActor, shotPart } from '../dist/weapon-aim.js';
import { TRAUMA, partOf, partForZone, woundFrom, worse, isLeg, isArm } from '../dist/street-wounds.js';
import { pedestrianSituation, situations } from '../dist/street-reactions.js';
import { createHuman } from '../dist/human.js';
import { createFigures } from '../dist/people-figures.js';
import { poseSheet } from '../dist/human-crowd.js';
import { designOf } from '../dist/human-cast.js';
import { hurry } from '../dist/pedestrian-run.js';
import { Vector3 } from '../dist/vendor/three.module.min.js';

const meta = JSON.parse(readFileSync(new URL('../dist/motion.json', import.meta.url), 'utf8'));
const file = readFileSync(new URL('../dist/motion.bin', import.meta.url)), words = new Int16Array(file.buffer, file.byteOffset, file.byteLength / 2);
const motion = writeMovements(createMotion(meta, words));

test('a round is placed on the part of the body it met', () => {
  assert.equal(shotPart('neck_01',.5),'head');
  assert.equal(shotPart('pelvis',.2),'gut');assert.equal(shotPart('pelvis',.7),'chest');
  assert.equal(shotPart('upperarm_l',.5),'arm_l');assert.equal(shotPart('lowerarm_r',.3),'arm_r');assert.equal(shotPart('lowerarm_r',.95),'hand_r');
  assert.equal(shotPart('thigh_l',.4),'thigh_l');assert.equal(shotPart('thigh_l',.92),'knee_l');
  assert.equal(shotPart('calf_r',.05),'knee_r');assert.equal(shotPart('calf_r',.5),'shin_r');assert.equal(shotPart('calf_r',.95),'foot_r');
  assert.equal(shotPart('foot_l',.5),'foot_l');
  assert.deepEqual(partOf('knee_r'),{region:'knee',side:-1});assert.deepEqual(partOf('gut'),{region:'gut',side:0});
  assert.deepEqual(partOf('thigh_l'),{region:'thigh',side:1});assert.deepEqual(partOf(undefined),{region:'chest',side:0});
  assert.ok(isLeg('foot') && isLeg('knee') && !isLeg('hand') && isArm('hand') && !isArm('gut'));
  assert.equal(partForZone('head'),'head');assert.equal(partForZone('legs',-1),'shin_r');assert.equal(partForZone('legs',1),'shin_l');
  assert.equal(partForZone('torso',1,.1),'gut');assert.equal(partForZone('torso',1,.9),'chest');
  // A standing figure nobody has posed: the part comes from the height, and the side from where the round came in.
  const actor={x:0,y:0,z:0,heading:0,look:{height:1.76}};
  const level=(height,x=0)=>nearestShotActor({x,y:height,z:-6},{x:0,y:0,z:1},20,[actor],[]);
  assert.equal(level(1.68).part,'head');assert.equal(level(1.3).part,'chest');assert.equal(level(.95).part,'gut');
  assert.equal(level(.66,.1).part,'thigh_l');assert.equal(level(.48,-.1).part,'knee_r');
  assert.equal(level(.25,.1).part,'shin_l');assert.equal(level(.04,-.1).part,'foot_r');
  assert.deepEqual([level(1.68).zone,level(1.3).zone,level(.48).zone],['head','torso','legs']);
  // Turned round, their left is on the other side of the street.
  assert.equal(nearestShotActor({x:.1,y:.25,z:-6},{x:0,y:0,z:1},20,[{...actor,heading:Math.PI}],[]).part,'shin_r');
  // A posed skeleton: the bone the round meets decides. Here an arm held out to the side, and the knee below the hip.
  const joints={pelvis:[0,.95,0],neck_01:[0,1.5,0],Head:[0,1.62,0],upperarm_l:[.2,1.42,0],lowerarm_l:[.48,1.42,0],hand_l:[.74,1.42,0],
    upperarm_r:[-.2,1.42,0],lowerarm_r:[-.22,1.14,0],hand_r:[-.24,.88,0],thigh_l:[.1,.92,0],calf_l:[.1,.5,0],foot_l:[.1,.09,0],ball_l:[.1,.02,.14],
    thigh_r:[-.1,.92,0],calf_r:[-.1,.5,0],foot_r:[-.1,.09,0],ball_r:[-.1,.02,.14]};
  const body=Object.entries({neck_01:['Head',.15,'head'],pelvis:['neck_01',.225,'torso'],upperarm_l:['lowerarm_l',.1,'torso'],lowerarm_l:['hand_l',.09,'torso'],
    upperarm_r:['lowerarm_r',.1,'torso'],lowerarm_r:['hand_r',.09,'torso'],thigh_l:['calf_l',.145,'legs'],calf_l:['foot_l',.11,'legs'],foot_l:['ball_l',.085,'legs'],
    thigh_r:['calf_r',.145,'legs'],calf_r:['foot_r',.11,'legs'],foot_r:['ball_r',.085,'legs']}).map(([from,[to,radius,zone]])=>{
    const a=joints[from],b=joints[to],d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],length=Math.hypot(...d),up={x:d[0]/length,y:d[1]/length,z:d[2]/length};
    return {base:{x:a[0]-up.x*radius*.4,y:a[1]-up.y*radius*.4,z:a[2]-up.z*radius*.4},up,length:length+radius*.8,radius,zone,bone:from,span:length,inset:radius*.4};
  });
  const at=(x,y)=>nearestShotActor({x,y,z:-6},{x:0,y:0,z:1},20,[actor],[],()=>body);
  assert.equal(at(.72,1.42).part,'hand_l');assert.equal(at(.6,1.42).part,'arm_l');assert.equal(at(.35,1.42).part,'arm_l');
  assert.equal(at(-.1,.5).part,'knee_r');assert.equal(at(.1,.72).part,'thigh_l');assert.equal(at(.1,.3).part,'shin_l');
  assert.equal(at(-.1,.1).part,'foot_r');assert.equal(at(0,1.1).part,'gut');assert.equal(at(0,1.4).part,'chest');
  // The old three zones are still what the police and the lobby are told.
  assert.deepEqual([at(.66,1.42).zone,at(-.1,.5).zone,at(0,1.62).zone],['torso','legs','head']);
});

test('what a round does depends on where it lands', () => {
  const draws=[[.05,.05],[.3,.3],[.5,.5],[.7,.7],[.95,.95],[.1,.9],[.9,.1]];
  const all=(part,options)=>draws.map(([chance,luck])=>woundFrom(part,{chance,luck,...options}));
  // The head: at once, whatever the luck.
  assert.ok(all('head').every(w=>w.fatal && w.falls && w.keeps==='none'));
  // A hand or an arm is never the end of anybody and does not take their legs: they spin with it and run.
  for(const part of ['hand_l','hand_r','arm_l','arm_r']){
    assert.ok(all(part).every(w=>!w.fatal && !w.falls && w.keeps==='run' && !w.limp && !w.sinks));
    assert.ok(all(part).every(w=>w.recoil===(part.endsWith('l')?'reelLeft':'reelRight')));
  }
  assert.ok(all('arm_l',{speed:5}).some(w=>w.falls && w.rises<5) && all('arm_l',{speed:5}).some(w=>!w.falls),'at a sprint a few lose their footing, and are up again');
  // A knee cannot hold anybody: down every time, on that leg, and not up again.
  for(const part of ['knee_l','knee_r']){
    assert.ok(all(part,{caught:true}).every(w=>w.falls && !w.fatal && w.rises===Infinity && w.keeps==='drag'));
    assert.ok(all(part).every(w=>w.limp===(part.endsWith('l')?1:-1)));
  }
  // A foot is hobbled on. With the weight on the other one it is a stumble, not a fall.
  assert.ok(all('foot_r',{caught:true}).every(w=>!w.falls && w.keeps==='limp' && w.limp<0 && w.rises===0));
  assert.ok(all('foot_r',{speed:4}).every(w=>w.falls && w.rises>2 && w.rises<6),'caught mid-stride at a run they go down, and get up');
  // A shin or a thigh takes most people off their feet for some seconds, and a few for good.
  for(const part of ['shin_l','thigh_r']){
    const hits=all(part);
    assert.ok(hits.every(w=>w.falls && !w.fatal && Math.abs(w.limp)>.9));
    assert.ok(hits.some(w=>w.keeps==='limp' && w.rises>4 && w.rises<12) && hits.some(w=>w.keeps==='drag' && w.rises===Infinity));
  }
  assert.ok(all('shin_l',{caught:true}).every(w=>!w.falls));
  // The other leg already hurt: no standing on either.
  assert.ok(all('foot_l',{lame:true}).every(w=>w.keeps==='drag' && (w.rises===Infinity || !w.falls)));
  // The belly doubles somebody over. It does not kill at once, and it is not walked off: on their feet for a few
  // seconds more at most.
  const belly=all('gut');
  assert.ok(belly.every(w=>!w.fatal && w.recoil==='foldBack') && belly.some(w=>w.falls) && belly.some(w=>!w.falls));
  assert.ok(belly.filter(w=>!w.falls).every(w=>w.keeps==='stagger' && w.sinks>=4 && w.sinks<=11));
  assert.ok(belly.filter(w=>w.falls).every(w=>w.keeps==='drag'));
  // The chest: about half do not survive it, and most of the rest go straight down.
  const chest=all('chest');
  assert.ok(chest.some(w=>w.fatal) && chest.some(w=>!w.fatal && w.falls) && chest.some(w=>!w.falls && w.sinks>=3));
  // Wounds add up: a second round in the body, or one in the body after one in the leg.
  assert.ok(all('chest',{trauma:TRAUMA.chest}).every(w=>w.fatal) && all('gut',{trauma:TRAUMA.gut}).every(w=>w.fatal));
  assert.ok(all('chest',{trauma:TRAUMA.shin,down:true}).every(w=>w.fatal));
  assert.ok(all('arm_l',{trauma:TRAUMA.arm+TRAUMA.hand}).every(w=>!w.fatal),'three in the arms is not');
  assert.ok(all('thigh_l',{trauma:4.2}).every(w=>w.fatal && w.keeps==='none'));
  // Already on the ground, anything keeps them there.
  assert.ok(all('arm_r',{down:true}).every(w=>w.falls) && all('foot_l',{down:true,caught:true}).every(w=>w.falls));
  // What the body favours is the wound that leaves it least.
  const knee=woundFrom('knee_l',{}), hand=woundFrom('hand_r',{});
  assert.equal(worse(hand,knee),knee);assert.equal(worse(knee,hand),knee);assert.equal(worse(null,hand),hand);
});

const pavement=()=>{
  const path={id:'pavement',points:[[-80,2],[80,2]],normals:[[0,1]],length:160,lengths:[0,160],depth:6};
  const crowd=createCrowd({capacity:12,range:80,life:{crowding:()=>0},random:seeded(5)});
  // The gunman is twelve metres up the street, and the walker is coming towards them.
  const player={x:-12,z:0,y:0,mode:'walk',armed:true,angle:Math.PI/2};
  const frame={walks:[path],focus:{x:0,z:0},hours:12,junctions:[],cars:[],time:0,player};
  crowd.update(0,frame);
  const person={id:5,x:0,z:0,y:0,run:path,s:80,way:-1,lane:2,look:dress('casual',seeded(5)),state:'walk',time:.5,wait:0,phase:0,clip:'walk',
    heading:-Math.PI/2,sample:1,age:5,shove:[0,0],gaitSpeed:1.3};
  crowd.people.push(person);
  let glance=0;
  const tick=(seconds,each)=>{
    for(let i=0;i<Math.round(seconds*30);i++){
      frame.time+=1/30;crowd.update(1/30,frame);
      if(player.armed && (glance-=1/30)<=0){glance=.4;crowd.alarm(player.x,player.z,36,.6,{kind:'gun',raised:true,angle:player.angle,y:0,time:frame.time});}
      each?.();
    }
  };
  tick(.5);
  const shoot=part=>{
    const dead=crowd.hitByShot(person,{x:1,z:0},/head/.test(part)?'head':/gut|chest|arm|hand/.test(part)?'torso':'legs',part);
    crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0});
    return dead;
  };
  return {crowd,person,player,tick,shoot,gap:()=>Math.hypot(person.x-player.x,person.z-player.z)};
};

test('a knee that is hit takes somebody down on that side, and they drag themselves away from the gun', () => {
  for(const [part,side] of [['knee_r',-1],['knee_l',1]]){
    const {crowd,person,tick,shoot,gap}=pavement();
    try{
      assert.equal(shoot(part),false);
      assert.equal(person.state,'down');assert.equal(person.dead,false);assert.equal(person.out,false);
      assert.deepEqual([person.wound.region,person.wound.side,person.wound.keeps],['knee',side,'drag']);
      assert.equal(Math.sign(person.limp),side);
      assert.ok(person.reaction.fall && person.reaction.rest===Infinity && person.reaction.side*side>.3,'down for good, and over on the leg that went');
      // Facing the gun when it happened, they go down away from it: on their back, head pointing where they will go.
      assert.ok(person.reaction.forward<.1);
      tick(3);
      assert.equal(person.reaction.clip,'lying');
      const from=gap(), where=[person.x,person.z];
      let pulls=0, hauling=false;
      tick(14,()=>{const now=person.wound.pull>0;if(now && !hauling)pulls++;hauling=now;});
      assert.ok(pulls>=3,'in heaves, with spells of holding the knee between them');
      const moved=Math.hypot(person.x-where[0],person.z-where[1]);
      assert.ok(gap()>from+.8 && moved>.8 && moved<6,'further from the gun, a little: '+moved.toFixed(2)+' m');
      assert.equal(person.state,'down');assert.ok(person.reaction && !person.reaction.recover,'and never up');
    }finally{crowd.dispose();}
  }
});

test('an arm or a hand is run with, a foot is hobbled on, and neither is walked off', () => {
  {
    const {crowd,person,tick,shoot,gap}=pavement();
    try{
      const from=gap();
      assert.equal(shoot('hand_l'),false);
      assert.equal(person.state,'flee');assert.equal(person.reaction.fall,false);assert.equal(person.reaction.clip,'reelLeft');
      assert.deepEqual([person.wound.region,person.wound.keeps,person.limp||0],['hand','run',0]);
      assert.equal(person.fear.plan,'bolt');
      tick(5);
      assert.ok(gap()>from+12,'away at a run: '+(gap()-from).toFixed(1)+' m in five seconds');
      assert.equal(person.state,'flee');assert.equal(person.wound.region,'hand');
    }finally{crowd.dispose();}
  }
  for(const [part,side] of [['foot_l',1],['foot_r',-1]]){
    const {crowd,person,tick,shoot,gap}=pavement();
    try{
      assert.equal(shoot(part),false);
      assert.equal(Math.sign(person.limp),side,'the limp is on the foot that was hit');
      assert.ok(Math.abs(person.limp)>.7 && person.wound.keeps==='limp');
      // Whether or not it put them down, they are up and hobbling within ten seconds.
      tick(10);
      assert.equal(person.state,'flee');assert.ok(!person.reaction);
      const from=gap(), limp=Math.abs(person.limp);
      tick(4);
      const pace=(gap()-from)/4;
      assert.ok(pace>.8 && pace<1.4,'no faster than the foot allows: '+pace.toFixed(2)+' m/s');
      tick(45);
      assert.ok(Math.abs(person.limp)>limp*.7 && Math.sign(person.limp)===side,'still lame a minute on');
    }finally{crowd.dispose();}
  }
});

test('a round in the belly leaves somebody on their feet for a few seconds, and then they are down for good', () => {
  let stayedUp=0;
  for(const seed of [1,2,3,4,5,6,7,8]){
    const path={id:'pavement',points:[[-80,2],[80,2]],normals:[[0,1]],length:160,lengths:[0,160],depth:6};
    const crowd=createCrowd({capacity:12,range:80,life:{crowding:()=>0},random:seeded(seed)});
    const frame={walks:[path],focus:{x:0,z:0},hours:12,junctions:[],cars:[],time:0,player:{x:-12,z:0,y:0,mode:'walk',armed:true,angle:Math.PI/2}};
    try{
      crowd.update(0,frame);
      const person={id:seed,x:0,z:0,y:0,run:path,s:80,way:-1,lane:2,look:dress('casual',seeded(seed)),state:'walk',time:.5,clip:'walk',heading:-Math.PI/2,sample:1,age:5,shove:[0,0],gaitSpeed:1.3};
      crowd.people.push(person);
      const tick=seconds=>{for(let i=0;i<seconds*30;i++){frame.time+=1/30;crowd.update(1/30,frame);}};
      tick(.5);
      assert.equal(crowd.hitByShot(person,{x:1,z:0},'torso','gut'),false);
      crowd.alarm(-12,0,80,.85,{kind:'shot',y:0});
      const upright=person.state!=='down';
      if(upright){
        stayedUp++;
        assert.equal(person.reaction.clip,'foldBack');assert.equal(person.wound.keeps,'stagger');
        const from=person.x;
        tick(3);
        assert.equal(person.state,'flee');
        const pace=(person.x-from)/3;
        assert.ok(pace>.5 && pace<1.8,'bent double and slow: '+pace.toFixed(2)+' m/s');
        tick(10);
      }else tick(4);
      assert.equal(person.state,'down');assert.ok(!person.dead && !person.out);assert.equal(person.wound.keeps,'drag');
      tick(25);
      assert.equal(person.state,'down');assert.ok(person.reaction?.fall && !person.reaction.recover,'they do not get up');
    }finally{crowd.dispose();}
  }
  assert.ok(stayedUp>=2 && stayedUp<=6,stayedUp+' of 8 kept their feet at first');
});

const rig=createRig(meta,{});
const copy=pose=>({q:pose.q.map(q=>q.slice()),pelvis:pose.pelvis.slice()});
function fallen(vx,vz){
  const actor={x:0,y:0,z:0,heading:0},r=receiveImpulse(actor,vx,vz,{fall:true,rest:Infinity});
  for(let i=0;i<240;i++){
    stepImpulse(actor,1/60,(_,x,z)=>({x,z}),()=>0);
    fitFallPose(rig,fitPose(motion,rig,motion.sample(r.clip,r.time),{q:[],pelvis:[0,0,0]}),r,0);
  }
  const pose=fitPose(motion,rig,motion.sample(r.clip,r.time),{q:[],pelvis:[0,0,0]});
  fitFallPose(rig,pose,r,0);
  return {r,pose};
}
const joints=pose=>{const fit=limbFit(rig,pose);return name=>fit.frame(rig.index.get(name)).p;};

test('on the ground a wound is held where it is: the knee drawn up and both hands on it', () => {
  for(const [region,side] of [['knee',-1],['knee',1],['shin',1],['thigh',-1],['foot',1]]){
    const tag=side>0?'_l':'_r';
    // On their back.
    const {r,pose}=fallen(side*.8,-.7), before=joints(copy(pose));
    fitWound(rig,pose,{region,side,age:5},{time:1.3,reaction:r,seed:3});
    const at=joints(pose);
    const spot=region==='knee'?at('calf'+tag):region==='thigh'?at('thigh'+tag).lerp(at('calf'+tag),.55):at('calf'+tag).lerp(at('foot'+tag),region==='foot'?.85:.45);
    assert.ok(at('hand_l').distanceTo(spot)<.12 && at('hand_r').distanceTo(spot)<.12,region+tag+': both hands on it');
    assert.ok(at('calf'+tag).y>before('calf'+tag).y+.12,'the knee is drawn up');
    assert.ok(at('Head').y>before('Head').y+.1,'and they are curled up to it');
    // The other leg is left lying.
    const other=side>0?'_r':'_l';
    assert.ok(at('calf'+other).distanceTo(before('calf'+other))<.2);
    for(const name of ['Head','hand_l','hand_r','lowerarm_l','lowerarm_r','calf_l','calf_r','foot_l','foot_r','pelvis'])
      assert.ok(at(name).y>-.03,name+' is under the pavement at '+at(name).y.toFixed(2));
    // It is not held still.
    const later=copy(fallen(side*.8,-.7).pose);
    fitWound(rig,later,{region,side,age:5},{time:2.4,reaction:r,seed:3});
    assert.ok(joints(later)('Head').distanceTo(at('Head'))>.004);
    // Face down only the hand on that side reaches it, with the knee out to the side.
    const prone=fallen(side*.8,.7), flat=joints(copy(prone.pose));
    fitWound(rig,prone.pose,{region,side,age:5},{time:1.3,reaction:prone.r,seed:3});
    const down=joints(prone.pose);
    const mark=region==='knee'?down('calf'+tag):region==='thigh'?down('thigh'+tag).lerp(down('calf'+tag),.55):down('calf'+tag).lerp(down('foot'+tag),region==='foot'?.85:.45);
    assert.ok(down('hand'+tag).distanceTo(mark)<.14,region+tag+' face down: the near hand is on it');
    assert.ok(down('calf'+tag).distanceTo(flat('calf'+tag))>.15);
    for(const name of ['Head','hand_l','hand_r','calf_l','calf_r','foot_l','foot_r','pelvis'])assert.ok(down(name).y>-.04,name+' face down at '+down(name).y.toFixed(2));
  }
  // Hauling themselves along, an arm lets go and is planted beyond the head, and the good leg shoves.
  const {r,pose}=fallen(-.8,-.7), held=copy(pose);
  fitWound(rig,held,{region:'knee',side:-1,age:9},{time:1,reaction:r,seed:3});
  fitWound(rig,pose,{region:'knee',side:-1,age:9},{time:1,reaction:r,pull:1,seed:3});
  const hold=joints(held), haul=joints(pose), along=hold('neck_01').sub(hold('pelvis')).setY(0).normalize();
  assert.ok(haul('hand_l').clone().sub(haul('upperarm_l')).dot(along)>.05 && haul('hand_l').y<.12,'the good-side arm reaches past the head to the ground');
  assert.ok(haul('hand_l').distanceTo(hold('hand_l'))>.3);
  // Nothing is done to somebody still falling, or pushing themselves up, or to the dead weight of a head wound.
  const falling={fall:true,forward:-1,side:0,down:0,recover:0,angle:.4}, rising={...r,recover:.8};
  for(const [wound,reaction] of [[{region:'knee',side:1,age:1},falling],[{region:'knee',side:1,age:1},rising],[{region:'head',side:0,age:1},r]]){
    const same=copy(held);
    fitWound(rig,same,wound,{time:1,reaction});
    assert.deepEqual(same,held);
  }
});

test('on their feet somebody holds a hit arm in, clamps a hand on a thigh, and folds over the belly', () => {
  const walking=time=>fitPose(motion,rig,motion.sample('walk',time),{q:[],pelvis:[0,0,0]});
  for(const time of [.1,.4,.7]){
    for(const [region,side] of [['arm',1],['arm',-1],['hand',1],['hand',-1]]){
      const plain=joints(walking(time)), pose=walking(time);
      fitWound(rig,pose,{region,side,age:3},{time:2});
      const at=joints(pose), tag=side>0?'_l':'_r', other=side>0?'_r':'_l';
      const spot=region==='hand'?at('lowerarm'+tag).lerp(at('hand'+tag),.8):at('upperarm'+tag).lerp(at('lowerarm'+tag),.55);
      assert.ok(at('hand'+other).distanceTo(spot)<.13,region+tag+': the other hand is on it');
      assert.ok(Math.abs(at('hand'+tag).x)<.14 && at('hand'+tag).z>at('pelvis').z+.08 && at('hand'+tag).y>at('pelvis').y+.1,'held in across the body');
      assert.ok(at('Head').z>plain('Head').z+.03,'hunched over it');
    }
    for(const region of ['gut','chest']){
      const plain=joints(walking(time)), pose=walking(time);
      fitWound(rig,pose,{region,side:0,age:3},{time:2});
      const at=joints(pose);
      assert.ok(at('Head').z>plain('Head').z+(region==='gut'?.2:.08) && at('Head').y<plain('Head').y-.03,region+': folded over');
      const press=region==='gut'?at('pelvis').setY(at('pelvis').y+.16):at('spine_03');
      const near=['hand_l','hand_r'].filter(name=>Math.hypot(at(name).x-press.x,at(name).y-press.y)<.2 && at(name).z>press.z+.05);
      assert.equal(near.length,region==='gut'?2:1);
    }
    const pose=walking(time);
    fitWound(rig,pose,{region:'thigh',side:1,age:3},{time:2});
    const at=joints(pose);
    assert.ok(at('hand_l').distanceTo(at('thigh_l').lerp(at('calf_l'),.2))<.14,'a hand on the top of the thigh');
  }
  // The hand goes to it as they find their feet after the blow, not during it.
  const pose=walking(.1), plain=copy(walking(.1));
  fitWound(rig,pose,{region:'arm',side:1,age:.1},{time:2});
  assert.deepEqual(copy(pose),plain);
  // A shin or a foot cannot be reached at a walk. The limp carries it.
  const shin=walking(.1);
  fitWound(rig,shin,{region:'shin',side:1,age:3},{time:2});
  assert.deepEqual(copy(shin),plain);
});

test('the wounded say where it hurts, and then call for help', () => {
  const lines=part=>new Set([...situations[part].open,...situations[part].follow]);
  for(const [region,kind,word] of [['arm','shotArm','arm'],['hand','shotHand','hand'],['foot','shotFoot','foot'],['knee','shotKnee','knee'],['thigh','shotLeg','leg'],['shin','shotLeg','leg'],['gut','shotGut','stomach'],['chest','shotChest','chest']]){
    const person={state:'flee',wound:{region,age:1}};
    assert.equal(pedestrianSituation(person),kind);
    assert.ok(situations[kind].open.filter(line=>line.toLowerCase().includes(word)).length>=3,kind+' names the '+word);
    for(const other of ['arm','hand','foot','knee','leg','stomach','chest'])if(other!==word)
      assert.ok(![...lines(kind)].some(line=>new RegExp('\\b'+other+'\\b','i').test(line)),kind+' does not mention the '+other);
    assert.equal(pedestrianSituation({...person,state:'down'}),kind,'down or not, that comes first');
    assert.equal(pedestrianSituation({state:'down',wound:{region,age:20}}),'wounded');
    assert.equal(pedestrianSituation({state:'down',dead:true,wound:{region,age:1}}),null);
    assert.equal(pedestrianSituation({state:'down',out:true,wound:{region,age:1}}),null);
  }
  assert.equal(pedestrianSituation({state:'down'}),null,'somebody only knocked flat keeps quiet');
  assert.equal(pedestrianSituation({state:'flee',wound:{region:'arm',age:30}}),'flee');
  // Short enough to be cried out.
  for(const kind of Object.keys(situations).filter(kind=>kind.startsWith('shot')))
    assert.ok(situations[kind].open.every(line=>line.split(' ').length<=7 && line.endsWith('!')));
});

test('the street draws the wound on a real figure: fallen, running, walking and limping', async () => {
  const binary=name=>Uint8Array.from(readFileSync(new URL('../dist/human/'+name,import.meta.url))).buffer;
  const human=createHuman(JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url))),binary('body.bin'),binary('parts.bin'),meta);
  const built=human.build(designOf(15,human),{detail:'near'});
  const {rig:street,height}=built,piece=built.pieces[0],mesh={...piece,cloth:new Uint16Array(piece.position.length/3)};
  const sample={...poseSheet(motion,street),rig:street,height,near:mesh,far:mesh,atlas:{close(){}}};
  const figures=createFigures({motion,capacity:6,castOnly:true,grow:{member:async()=>sample}});
  try{
    figures.ask(15);
    await new Promise(resolve=>setImmediate(resolve));
    const look=dress('office',seeded(21));
    // One frame with this actor in it, and where their joints were drawn.
    const drawn=(actor,clip,time,reaction=null,distance=5)=>{
      figures.begin(1/30);figures.trackContact(actor);
      assert.ok(figures.add(15,actor.x,actor.y,actor.z,actor.heading,height,look,distance,clip,time,null,0,0,null,reaction,actor));
      figures.end();
      // Read them now: next frame the record is somebody else's.
      const seen=new Map(['Head','pelvis','hand_l','hand_r','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r','thigh_l','thigh_r','calf_l','calf_r'].map(name=>{
        const v=new Vector3();assert.ok(figures.contactJoint(actor,name,v),name);return [name,v];
      }));
      return name=>seen.get(name).clone();
    };
    // On the ground with a knee wound: both hands at the knee, whichever knee.
    for(const side of [1,-1]){
      const actor={x:0,y:0,z:0,heading:0,state:'down',wound:{region:'knee',side,age:6,pull:0}};
      const r=receiveImpulse(actor,side*.8,-.7,{fall:true,rest:Infinity});
      for(let i=0;i<240;i++)stepImpulse(actor,1/60,(_,x,z)=>({x,z}),()=>0);
      const tag=side>0?'_l':'_r';
      const plain=drawn({...actor,wound:null},r.clip,r.time,r), flat=plain('hand_l').distanceTo(plain('calf'+tag));
      const at=drawn(actor,r.clip,r.time,r);
      assert.ok(at('hand_l').distanceTo(at('calf'+tag))<.16 && at('hand_r').distanceTo(at('calf'+tag))<.16,'both hands on the '+tag+' knee');
      assert.ok(flat>.4,'which they were nowhere near before');
      // Dead, the body lies as it fell.
      const still=drawn({...actor,dead:true},r.clip,r.time,r);
      assert.ok(still('hand_l').distanceTo(plain('hand_l'))<.01);
      // Across the street it is not worth the fitting.
      drawn(actor,r.clip,r.time,r,40);
    }
    // Running with a hit arm: the other hand on it. Walking with a round in the belly: folded over it.
    const runner={x:0,y:0,z:0,heading:0,state:'flee',look,wound:{region:'arm',side:1,age:4}};
    hurry(runner,0,.4,[],()=>true);
    const jog=drawn(runner,'jog',.2), free=drawn({...runner,wound:null},'jog',.2);
    assert.ok(jog('hand_r').distanceTo(jog('upperarm_l').lerp(jog('lowerarm_l'),.55))<.16,'a hand on the hit arm at a run');
    assert.ok(free('hand_r').distanceTo(free('upperarm_l'))>.3);
    const walker={x:0,y:0,z:0,heading:0,state:'walk',wound:{region:'gut',side:0,age:4}};
    const bent=drawn(walker,'walk',.3), upright=drawn({...walker,wound:null},'walk',.3);
    assert.ok(bent('Head').z>upright('Head').z+.15 && bent('hand_l').distanceTo(bent('hand_r'))<.2);
    // A limp and a hand on the thigh together.
    const lame={x:0,y:0,z:0,heading:0,state:'walk',limp:.95,wound:{region:'thigh',side:1,age:4,limp:.98}};
    const hobble=drawn(lame,'walk',.3);
    assert.ok(hobble('hand_l').distanceTo(hobble('thigh_l'))<.3);
    // A shin wound is carried by the limp alone, and somebody seated or in the rain under an umbrella is left be.
    drawn({x:0,y:0,z:0,heading:0,state:'walk',limp:-.95,wound:{region:'shin',side:-1,age:4,limp:-.95}},'walk',.3);
    drawn({x:0,y:0,z:0,heading:0,state:'walk',wound:{region:'arm',side:-1,age:.05}},'idle',.3);
  }finally{figures.dispose();}
});

test('running from shots people keep their heads down, and some throw an arm over them', () => {
  const running=()=>fitPose(motion,rig,motion.sample('jog',.2),{q:[],pelvis:[0,0,0]});
  const plain=joints(running());
  let covered=0;
  for(let seed=0;seed<12;seed++){
    const pose=running();
    fitDucking(rig,pose,1,seed);
    const at=joints(pose);
    assert.ok(at('Head').y<plain('Head').y-.04 && at('Head').z>plain('Head').z+.1,'bent low');
    assert.ok(at('upperarm_l').y-at('neck_01').y>plain('upperarm_l').y-plain('neck_01').y+.01,'shoulders up round the neck');
    const over=['hand_l','hand_r'].filter(name=>at(name).y>at('Head').y+.05 && at(name).distanceTo(at('Head'))<.22);
    assert.equal(over.length,seed%3===0?1:0);
    covered+=over.length;
    // Half way down again as the shots stop.
    const easing=running();
    fitDucking(rig,easing,.5,seed);
    const half=joints(easing);
    assert.ok(half('Head').y>at('Head').y+.01 && half('Head').y<plain('Head').y-.01);
  }
  assert.equal(covered,4);
  const untouched=running(), same=copy(running());
  fitDucking(rig,untouched,0,3);
  assert.deepEqual(copy(untouched),same);
});
