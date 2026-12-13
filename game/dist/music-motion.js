import {Matrix4,Vector3} from './vendor/three.module.min.js';
import {qaxis,qinv,qmul,qrot} from './body.js';
import {fingerPose} from './hand-poses.js';
import {limbFit} from './limb-fit.js';
import {streetStance} from './street-stance.js';
import {turn} from './standing-reach.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],PI=Math.PI;
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const mul=(...args)=>args.reduce(qmul);

// Work in the body's upright axes, then put each planted ankle back on
// the floor. A lifted foot only travels across the floor on its off beat.
function lower(rig,pose,chain,bias,drop,reach,twist,roll,step){
  const {index,bones,world,scale}=rig;
  const root=world[bones[index.get('pelvis')].parent];
  const feet=['l','r'].map(side=>chain.frame(index.get('foot_'+side)));
  const shift=qrot(qinv(root.q),[bias*scale,-drop*scale,reach*scale]);
  for(let i=0;i<3;i++)pose.pelvis[i]+=shift[i];
  turn(rig,pose,chain,'pelvis',Y,twist);
  turn(rig,pose,chain,'pelvis',Z,roll);
  for(const [i,side] of ['l','r'].entries()){
    const s=i?-1:1,f=feet[i];
    let yaw=0;
    if(step){
      const {lift,stride,pivot}=step(s);
      f.p.x+=s*scale*.052;
      f.p.y+=scale*lift;
      f.p.z+=scale*stride;
      yaw=pivot;
    }
    chain.solve(index.get('thigh_'+side),index.get('calf_'+side),index.get('foot_'+side),
      f.p,qmul(qaxis(Y,yaw),f.q),new Vector3(s*.26+twist,0,1));
  }
}

// The input origin and two axes are the turntable surface in world
// space. This also handles a skew lot and a reversed shop frontage.
export function mixRecords(rig,pose,desk,matrix,time){
  const beat=(time+desk.start)*desk.bpm/60,t=beat*PI;
  const swing=Math.sin(t*.5),dip=Math.cos(t*2-.34);
  const phrase=(beat%16+16)%16;
  const cue=ease((phrase-5.5)/1.8)*(1-ease((phrase-13.5)/1.8));
  streetStance(rig,pose,time,0,true);
  const chain=limbFit(rig,pose);
  const inverse=new Matrix4().copy(matrix).invert();
  const point=(u,v,y)=>new Vector3(desk.x+desk.tx*u+desk.dx*v,desk.y+y,desk.z+desk.tz*u+desk.dz*v).applyMatrix4(inverse);
  const height=point(0,0,.127).y/rig.scale;
  const crouch=Math.max(0,1.177-height);
  lower(rig,pose,chain,.047-.094*cue+.016*swing,crouch*.383+.021+.011*dip,
    .059,.033-.066*cue,.015*swing);
  const lean=.261+crouch*.65+.025*dip+.192*ease((height-1.197)/.133);
  turn(rig,pose,chain,'spine_01',X,lean*.54);
  turn(rig,pose,chain,'spine_03',X,lean*.46);
  turn(rig,pose,chain,'spine_03',Y,.115-.23*cue);
  const crowd=ease((phrase-9)/.736)*(1-ease((phrase-10.853)/.83));
  turn(rig,pose,chain,'neck_01',X,.182-.217*crowd);
  turn(rig,pose,chain,'Head',X,.203-.349*crowd+.054*Math.sin(t*2-.733));
  turn(rig,pose,chain,'Head',Y,.277-.554*cue+.082*swing);
  const points=[];
  for(const side of ['l','r']){
    const sign=side==='l'?1:-1,dir=desk.hand*sign;
    // Lead with the hand going to the mixer. Keep the other hand on a
    // record for another beat before the next channel comes up.
    const exchange=ease((phrase-6.2)/1.39)*(1-ease((phrase-12.86)/1.428));
    const platter=sign<0?exchange:1-cue;
    const reach=Math.sin(platter*PI);
    const nudge=Math.sin(t*2+.117*sign);
    const u=mix(.132*dir,.437*dir-.036-.057*dir+.054*nudge,platter);
    const v=mix(dir>0?.068:-.019,.093+.017*swing,platter);
    const goal=point(u,v,.143+.104*reach+.009*platter);
    const hand=rig.index.get('hand_'+side),elbow=rig.index.get('lowerarm_'+side);
    const from=chain.frame(rig.index.get('upperarm_'+side)).p;
    const axis=.823*Math.atan2(goal.x-from.x,goal.z-from.z)-sign*(.24+.152*platter);
    const q=mul(qaxis(Y,axis),qaxis(X,.096+.036*dip),qaxis(Y,-sign*PI*.5),rig.world[hand].q);
    for(const [i,rot] of fingerPose(rig,'support',side))pose.q[i]=rot.slice();
    const wrist=chain.frame(hand),finger=rig.index.get('index_03_'+side);
    const pad=qrot(qinv(wrist.q),chain.frame(finger).p.sub(wrist.p).toArray());
    const target=goal.clone().sub(new Vector3(...qrot(q,pad)));
    chain.solve(rig.index.get('upperarm_'+side),elbow,hand,target,q,new Vector3(.796*sign,-.217,-.919));
    chain.pronate(elbow,hand,.71);
    points.push({actual:chain.frame(finger).p,goal});
  }
  return points;
}

// Alternating heel pickups, a lead foot, opposing shoulders and hips,
// and an occasional arm accent. Each person shares the venue tempo but
// has a separate lead, energy, syncopation and phrase.
export function danceStep(rig,pose,dance,time){
  const {lead,energy,style,bpm,delay}=dance;
  const beat=(time+delay)*bpm/60,phase=beat*PI;
  const lift=.5+.5*Math.cos(phase*2+.31);
  const sway=lead*Math.cos(phase),roll=lead*Math.sin(phase-.49);
  const swing=lead*Math.cos(phase*.5-.58);
  const wave=Math.sin(phase*.25+.177);
  const accent=ease((Math.sin(phase*.125+style*1.73)-.083)/.794);
  streetStance(rig,pose,time,0,true);
  const chain=limbFit(rig,pose),size=rig.scale;
  const bias=energy*(.091*sway+.026*wave);
  const step=s=>{
    const at=beat+(s*lead===1?0:1),odd=Math.floor(at/2)%2===0;
    const k=ease(((at%2+2)%2-.54)/.899);
    const sign=odd?1:-1;
    return {lift:Math.sin(k*PI)*.065*energy,stride:sign*(k*2-1)*.095*energy,pivot:sign*s*(k*2-1)*.139*energy};
  };
  lower(rig,pose,chain,bias,.035+.061*energy*lift,.025*swing,
    -.173*roll*energy,.131*sway*energy,step);
  turn(rig,pose,chain,'spine_01',Z,-.203*sway*energy);
  turn(rig,pose,chain,'spine_02',Y,.267*roll*energy);
  turn(rig,pose,chain,'spine_03',Y,.134*swing*energy);
  turn(rig,pose,chain,'spine_03',X,.11+.047*Math.cos(2*phase-.68));
  turn(rig,pose,chain,'neck_01',X,.078*Math.cos(phase*2-.744)*energy);
  turn(rig,pose,chain,'Head',Y,-.18*swing+.124*wave);
  turn(rig,pose,chain,'Head',Z,.1*sway*energy);
  for(const side of ['l','r']){
    const s=side==='l'?1:-1;
    const up=accent*(s===lead?1:style===1?.862:.139);
    const groove=.5+.5*s*roll;
    const x=bias+s*(.271+.076*s*swing+.077*up);
    const low=style===0?.98:style===1?1.147:1.284;
    const y=low+.198*groove+.069*wave-lift*.075;
    const z=.242+.137*groove+.073*s*wave;
    const goal=new Vector3(x,mix(y,1.844+.139*groove,up),mix(z,.181+.069*wave,up)).multiplyScalar(size);
    const wrist=rig.index.get('hand_'+side),elbow=rig.index.get('lowerarm_'+side);
    const curl=style===0?'ball':style===1?'wrap':'support';
    for(const [i,q] of fingerPose(rig,curl,side))pose.q[i]=q.slice();
    // Retain a small elbow bend even at the highest accent. Ease into
    // the limit to avoid a joint snapping straight in a single frame.
    const upper=rig.index.get('upperarm_'+side),shoulder=chain.frame(upper).p;
    const max=Math.hypot(...rig.bones[elbow].t)+Math.hypot(...rig.bones[wrist].t);
    const u=goal.distanceTo(shoulder)/max;
    if(u>.762)goal.lerp(shoulder,1-(.762+.197*(1-Math.exp(-((u-.762)/.197))))/u);
    const pitch=Math.atan2(goal.y/size-1.248,Math.max(.186,goal.z/size))+.412;
    const q=mul(qaxis(X,-pitch),qaxis(Y,-s*1.73),rig.world[wrist].q);
    chain.solve(upper,elbow,wrist,goal,q,
      new Vector3(.654*s,-.649,-.456-.273*up));
    chain.pronate(elbow,wrist,.784);
  }
}
