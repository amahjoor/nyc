// In-place running clips need a contact interval tied to world travel.
// Bake the adjustments once on the reference skeleton, before fitting the
// same samples to a player, pedestrian pose sheet or carried prop.
import { strideHands } from './hand-poses.js';
import { Vector3, Quaternion } from './vendor/three.module.min.js';
import { qaxis, qmul, qrot, qinv, qslerp } from './body.js';
import { limbFit } from './limb-fit.js';

export const JOG_PACE=3.5, SPRINT_PACE=7;
const X=[1,0,0];
const smooth=t=>(3-2*t)*t*t;
const mix=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,t)=>smooth(Math.max(0,Math.min(1,(t-a)/(b-a))));

// Cubic interpolation with specified endpoint velocities. The foot must
// already be moving backwards at ground speed as the heel comes down.
function curve(a,b,va,vb,t){
  return mix(a,b,smooth(t))+t*(1-t)*((1-t)*va-t*vb);
}

export function runningStep(t,sprint,travel) {
  const duty=sprint?.206:.303;
  const pitchIn=sprint?.085:-.12, pitchOut=sprint?.93:.79;
  const forward=travel*(sprint?.079:.122);
  const roll=p=>.153*(1-Math.cos(p))+.079*Math.sin(p);
  let pitch,z,lift=0;
  if(t<=duty) {
    const s=t/duty;
    pitch=pitchIn*(1-ease(0,.34,s))+pitchOut*ease(.42,1,s);
    z=forward-travel*t+roll(pitch);
  } else {
    const s=(t-duty)/(1-duty), back=forward-travel*duty+roll(pitchOut);
    const speed=-travel*(1-duty), behind=sprint?-.534:-.486;
    const ahead=sprint?.437:.379;
    if(s<.22)z=curve(back,behind,speed*.22,0,s/.22);
    else if(s<.917)z=mix(behind,ahead,smooth((s-.22)/.697));
    else z=curve(ahead,forward+roll(pitchIn),0,speed*.083,(s-.917)/.083);
    const peak=sprint?1.42:1.14;
    pitch=mix(pitchOut,peak,ease(0,.28,s))+(pitchIn-peak)*ease(.37,.94,s);
    // Remain folded in recovery, then open the leg for the next strike.
    lift=(sprint?.365:.225)*Math.sin(Math.PI*s)*(.94+.22*Math.sin(2*Math.PI*s));
  }
  const toe=.151*Math.sin(pitch)+.092*(Math.cos(pitch)-1);
  return {z,pitch,lift,y:Math.max(-.046*Math.sin(pitch),toe)+lift+(sprint?-.003:.009)};
}

function runningArms(motion,pose,fit,side,phase,sprint) {
  const sign=side==='l'?1:-1;
  const swing=-Math.cos((phase+.034)*Math.PI*2);
  const pitch=sprint?.37-.88*swing:.225-.575*swing;
  const wrist=pitch-(sprint?1.47:1.37)-.17*swing;
  // Preserve the captured forearm twist. Keep the
  // elbows outside the jacket as the hands pass the hips.
  const place=(name,to,angle,out)=>{
    const i=motion.index.get(name+'_'+side), j=motion.index.get(to+'_'+side);
    const here=fit.frame(i),there=fit.frame(j);
    const aim=new Vector3(sign*out,-Math.cos(angle),-Math.sin(angle)).normalize();
    const delta=new Quaternion().setFromUnitVectors(there.p.sub(here.p).normalize(),aim).toArray();
    const parent=fit.frame(motion.bones[i].parent);
    pose.q[i]=qmul(qinv(parent.q),qmul(delta,here.q));
  };
  // Swing inside the shoulder at the top. Open the elbow on the
  // downward sweep before the knee rises through its path.
  const arc=.5+.5*Math.cos((phase+.119)*Math.PI*2);
  const travel=arc*(1.62-.62*arc);
  place('upperarm','lowerarm',pitch,.119+.206*travel);
  place('lowerarm','hand',wrist,-.31+.539*travel);
}

export function fitRunningClip(motion,id) {
  const raw=motion.clip(id),sprint=id==='sprint';
  const seconds=sprint?.636:.762, travel=seconds*(sprint?SPRINT_PACE:JOG_PACE);
  const samples=[],{bones,index,rest,pelvis}=motion;
  const root=rest[bones[pelvis].parent].q;
  for(let f=0;f<raw.frames;f++) {
    const phase=f/raw.frames,frame=motion.sample(id,phase*raw.seconds);
    const walk=motion.sample('walk',phase*motion.clip('walk').seconds);
    const q=bones.map((bone,i)=>Array.from(frame.q.subarray(i*4,i*4+4)));
    for(const joint of ['pelvis','spine_01','spine_02','spine_03','neck_01','Head']) {
      const i=index.get(joint);
      q[i]=qslerp(walk.q.subarray(i*4,i*4+4),q[i],sprint?.53:.27);
    }
    const sway=Math.sin(phase*2*Math.PI), low=sprint?.092:.123;
    const height=Math.cos((phase-low)*4*Math.PI);
    const shift=qrot(qinv(root),[.016*sway,-.038-(sprint?.056:.047)*height,-.012]);
    const pose={q,pelvis:bones[pelvis].t.map((p,i)=>p+shift[i])};
    const fit=limbFit(motion,pose);
    for(const [side,offset,sign] of [['l',0,1],['r',.5,-1]]) {
      const t=(phase+offset)%1;
      const thigh=index.get('thigh_'+side), calf=index.get('calf_'+side), foot=index.get('foot_'+side);
      const {z,y,pitch}=runningStep(t,sprint,travel);
      const goal=new Vector3(...rest[foot].p);
      goal.x=sign*(.064+.021*ease(.22,.5,t)*(1-ease(.55,.94,t)));
      goal.y+=y;
      goal.z+=z;
      const angle=qmul(qaxis(X,pitch),rest[foot].q);
      fit.solve(thigh,calf,foot,goal,angle,new Vector3(.09*sign,0,1));
      runningArms(motion,pose,fit,side,t,sprint);
    }
    pose.q.forEach((q,i)=>frame.q.set(q,i*4));
    frame.pelvis=pose.pelvis;
    strideHands(motion,frame,phase,sprint?.816:.632);
    samples.push(frame);
  }
  motion.clips.set(id,{...raw,seconds,sample(time,out){
    const at=(((time/seconds)%1+1)%1)*samples.length, i=Math.floor(at);
    return motion.blend(samples[i],samples[(i+1)%samples.length],at-i,out);
  }});
}
