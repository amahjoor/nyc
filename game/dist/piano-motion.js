import {Vector3,Matrix4} from './vendor/three.module.min.js';
import {qslerp} from './body.js';
import {limbFit} from './limb-fit.js';
import {turn} from './standing-reach.js';
import {handFrame,recital,ease} from './recital.js';
import {playHand} from './piano-fingers.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];

function centre(groups,time){
  const {from,to,motion}=handFrame(groups,time);
  const x=g=>g.notes.reduce((sum,n)=>sum+n.k.x,0)/g.notes.length;
  return x(from)*(1-motion)+x(to)*motion;
}

// The gaze anticipates a leap and the torso follows the phrase. Keep the
// elbows free, solving the wrists in the keyboard frame after leaning.
export function fitPianist(rig,pose,work,matrix){
  const {previous,time}=work.playhead;
  const scale=new Vector3().setFromMatrixScale(matrix);
  const origin=new Vector3(work.x,work.y,work.z).applyMatrix4(new Matrix4().copy(matrix).invert());
  const mix=ease((time+.92)/.84);
  const old=previous && mix<1?{q:pose.q.slice(),pelvis:pose.pelvis.slice()}:null;
  perform(rig,pose,work.playhead,origin,scale);
  if(old){
    perform(rig,old,previous,origin,scale);
    for(let i=0;i<pose.q.length;i++)if(old.q[i]!==pose.q[i] && pose.q[i])pose.q[i]=qslerp(old.q[i],pose.q[i],mix);
  }
}

function perform(rig,pose,{time:t,index},origin,scale){
  const song=recital(index),chain=limbFit(rig,pose);
  const beat=t*Math.PI/(index===0?.837:1.012);
  const sway=Math.sin(beat*.5),breath=Math.sin(beat*2);
  const left=handFrame(song.left,t),right=handFrame(song.right,t);
  const a=playHand(rig,pose,left,scale.y,t),b=playHand(rig,pose,right,scale.y,t);
  const imminent=centre(song.right,t+.168)*.647+centre(song.left,t+.168)*.353;
  const reach=Math.min(1,Math.max(-1,(a.wrist.x+b.wrist.x)*1.21+imminent*.45));
  const down=.119+.026*sway+.184*Math.abs(reach);
  const pitch=(bone,axis,value)=>turn(rig,pose,chain,bone,axis,value);
  pitch('spine_01',X,down*.61);
  pitch('spine_03',X,down*.39+.029*Math.sin(beat-.44));
  pitch('spine_01',Z,-.319*reach+.030*sway);
  pitch('spine_03',Y,.29*imminent);
  pitch('Head',X,.339+.037*breath-.042*ease((t-song.duration)/.76));
  pitch('Head',Y,imminent*.905);
  for(const leftSide of [true,false]){
    const {wrist,q}=leftSide?a:b,side=leftSide?'l':'r',sign=leftSide?1:-1;
    const hand=rig.index.get('hand_'+side),forearm=rig.index.get('lowerarm_'+side);
    const target=wrist.divide(scale).add(origin);
    chain.solve(rig.index.get('upperarm_'+side),forearm,hand,target,q,new Vector3(sign*.973,-.476,-.234));
    chain.pronate(forearm,hand,.786);
  }
}
