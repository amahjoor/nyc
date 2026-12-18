import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {qrot} from '../dist/body.js';
import {Vector3} from '../dist/vendor/three.module.min.js';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {steeringGrip} from '../dist/hand-poses.js';
import {createHuman} from '../dist/human.js';
import {designOf,responseAppearance} from '../dist/human-cast.js';
import {limbFit} from '../dist/limb-fit.js';
import {fitResponseHands,responseGrip} from '../dist/response-pose.js';
import {HALF,COMPACT_HALF,NARROW_HALF,STREET_HALF,frameGrip} from '../dist/stretcher.js';
import {stepPace} from '../dist/incident-walk.js';

const file=name=>readFileSync(new URL('../dist/'+name,import.meta.url));
const binary=name=>Uint8Array.from(file('human/'+name)).buffer;
const meta=JSON.parse(file('motion.json'));
const human=createHuman(JSON.parse(file('human/human.json')),binary('body.bin'),binary('parts.bin'),meta);
const motion=writeMovements(createMotion(meta,new Int16Array(Uint8Array.from(file('motion.bin')).buffer)));

function person(role,i){
  const look=responseAppearance('response2',i,role);
  const {rig}=human.build({...designOf(look.member,human),wear:[]},{detail:'near'});
  return {look,rig};
}
function checkHands(rig,pose,grip,accuracy){
  fitResponseHands(rig,pose,grip);
  const chain=limbFit(rig,pose);
  for(const sign of [-1,1]){
    const side=sign>0?'l':'r',hand=chain.frame(rig.index.get('hand_'+side));
    const palm=hand.p.clone().add(new Vector3(...qrot(hand.q,steeringGrip(rig,side).offset)));
    const miss=palm.distanceTo(new Vector3(sign*grip.side,grip.y,grip.forward));
    assert.ok(miss<accuracy,'palm is '+miss+' away from '+JSON.stringify(grip));
  }
}

test('the carriers keep both grips through the lift and when travelling in either direction',()=>{
  for(const role of ['medical','recovery','examiner'])for(const i of [0,1]){
    const {rig}=person(role,i);
    for(const half of [HALF,COMPACT_HALF,NARROW_HALF,STREET_HALF]){
      const base=motion.sample('crouch',.31),stand=motion.sample('idle',.45);
      for(let j=0;j<=8;j++){
        const lift=j/8,cue=motion.blend(base,stand,lift*lift*(3-2*lift),motion.newPose());
        const contact={...frameGrip({half,lift}),engage:1};
        checkHands(rig,fitPose(motion,rig,cue),responseGrip({task:'carry',contact}),.027);
      }
      for(let k=-6;k<6;k++){
        const contact={...frameGrip({half,lift:1}),engage:1},grip=responseGrip({task:'carry',contact});
        for(const clip of ['walk','soccerShuffleLeft','soccerShuffleRight']){
          const pose=fitPose(motion,rig,motion.sample(clip,k/6));
          checkHands(rig,pose,grip,.005);
          if(half<1)assert.ok(limbFit(rig,pose).frame(rig.index.get('Head')).p.z<.09);
        }
      }
    }
  }
});
test('investigators hold up a camera or notebook only during their own task',()=>{
  for(const role of ['scene','homicide'])for(const i of [0,1]){
    const {look,rig}=person(role,i);
    assert.equal(responseGrip({look}),null);
    for(const task of ['photograph','notes']){
      checkHands(rig,fitPose(motion,rig,motion.sample('reach',.42)),responseGrip({task,look}),.01);
    }
  }
});
test('the head and elbows stay within the rails and the feet tuck down in the evacuation chair',()=>{
  for(const i of [0,1]){
    const {rig}=person('recovery',i);
    for(const id of ['stretcherRest','slingRest']){
      const chain=limbFit(rig,fitPose(motion,rig,motion.sample(id,.35)));
      const joint=k=>chain.frame(rig.index.get(k)).p;
      for(const name of ['hand_l','lowerarm_l','hand_r','lowerarm_r','Head'])assert.ok(Math.abs(joint(name).x)<.28);
      if(id==='stretcherRest')assert.ok(joint('Head').z<-.56 && joint('foot_r').z>.64);
      else assert.ok(joint('Head').y>.6 && joint('foot_r').y<-.22 && joint('foot_r').z<.22);
    }
  }
});
test('the carrier at the front walks backward and both can side step',()=>{
  const a={x:0,z:0,heading:0,clip:'walk',phase:0,time:.5};
  stepPace(a,{x:0,z:.14},.1,{x:0,z:.98});
  assert.ok(a.time<.5 && a.clip==='walk');
  stepPace(a,{x:.13,z:0},.1,{x:0,z:.98});
  assert.equal(a.clip,'soccerShuffleRight');
});
