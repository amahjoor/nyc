import {Vector3,Quaternion} from './vendor/three.module.min.js';
import {qaxis,qinv,qmul,qrot,qslerp} from './body.js';
import {fingerPose} from './hand-poses.js';
import {TOUCH,KEY_TOP,struckTop} from './piano-layout.js';
import {pressure} from './recital.js';

export const fingers=['','thumb','index','middle','ring','pinky'];
const X=[1,0,0],Y=[0,1,0];
const normal=[0,-.054,-.026,-.002,.02,.043];
const spread=[0,-.094,-.036,-.001,.029,.069];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+t*(b-a);
const mul=(...q)=>q.reduce(qmul);

// A curved finger forms three links with two similar interphalangeal
// bends. Solve the bend from the length of the chord, then rotate that
// arc into the plane through the knuckle and the moving key.
function curl(rig,digit,orientation,target){
  const {joints,lengths}=digit,[a,b,c]=lengths;
  const d=target.length(),ac=4*a*c,ab=2*b*(a+c);
  const disc=ab*ab-4*ac*((a-c)**2+b*b-d*d);
  const angle=Math.acos(clamp((Math.sqrt(Math.max(0,disc))-ab)/(2*ac),.37,1));
  const start=Math.atan2((c-a)*Math.sin(angle),b+(a+c)*Math.cos(angle));
  const line=target.normalize(),up=new Vector3(0,1,0);
  up.addScaledVector(line,-line.y).normalize();
  const poses=[];
  let rest=orientation,parent=orientation;
  for(let j=0;j<3;j++){
    const q=rig.bones[joints[j]].q,t=start+(1-j)*angle;
    const direction=line.clone().multiplyScalar(Math.cos(t)).addScaledVector(up,Math.sin(t));
    rest=qmul(rest,q);
    const along=j<2?rig.bones[joints[j+1]].t:qrot(qinv(q),rig.bones[joints[j]].t);
    const initial=new Vector3(...qrot(rest,along)).normalize();
    const rotated=qmul(new Quaternion().setFromUnitVectors(initial,direction).toArray(),rest);
    poses.push(qmul(qinv(parent),rotated));
    parent=rotated;
  }
  return poses;
}

function digitFor(rig,side,note,scale,orientation){
  const name=fingers[note.finger];
  const joints=[1,2,3].map(i=>rig.index.get(name+'_0'+i+'_'+side));
  const root=new Vector3(...qrot(orientation,rig.bones[joints[0]].t)).multiplyScalar(scale);
  const lengths=joints.slice(1).map(i=>Math.hypot(...rig.bones[i].t)*scale);
  const radius=(name==='thumb'?.0085:.0065)*scale;
  lengths.push((rig.tips?.[name+'_'+side]||.021)*scale-radius*.8);
  const reach=lengths.reduce((a,b)=>a+b);
  return {joints,root,lengths,reach,radius,note};
}

// Wrist and fingers are expressed in the rigid frame of the keyboard,
// with +X towards the pianist's left and +Z away from the bench.
function handShape(rig,group,scale){
  const {left,notes}=group,side=left?'l':'r',sign=left?1:-1;
  const black=notes.filter(n=>n.k.black).length/notes.length;
  const span=Math.max(...notes.map(n=>n.k.x))-Math.min(...notes.map(n=>n.k.x));
  const wide=clamp((span-.072)/.092);
  const thumb=notes.some(n=>n.finger===1);
  const index=rig.index.get('hand_'+side);
  const orientation=mul(qaxis(X,.254+.056*wide),qaxis(Y,-sign*Math.PI/2),rig.world[index].q);
  const digits=notes.map(n=>digitFor(rig,side,n,scale,orientation));
  const x=notes.reduce((sum,n)=>sum+n.k.x-sign*mix(normal[n.finger],spread[n.finger],wide),0)/notes.length;
  const handSize=Math.hypot(...rig.bones[rig.index.get('middle_01_'+side)].t)*scale/.093;
  const wrist=new Vector3(x,(.067-.012*wide)*handSize+.030*black,
    (-.143+.028*wide+(thumb?.018:0))*handSize+.061*black);
  // Leave some key length free to distribute the fingers of a chord.
  // Spread the hand for octaves and lower the palm under the reach limit.
  const target=(d,down)=>{
    const k=d.note.k;
    const z=clamp(wrist.z+d.root.z+d.lengths[0]*.74,
      k.black?.059:-.031,k.black?.116:.027);
    const y=struckTop(k,TOUCH-z,down)-KEY_TOP+d.radius+(1-down)*.009;
    return new Vector3(k.x,y,z);
  };
  for(let i=0;i<7;i++)for(const d of digits){
    const v=target(d,1).sub(wrist).sub(d.root);
    const distance=v.length(),excess=distance-d.reach*.954;
    if(excess>0)wrist.addScaledVector(v,excess/distance);
  }
  const ready=fingerPose(rig,'piano_ready',side);
  const joints=ready.map(([i,q])=>({i,q}));
  const base=rig.index.get('thumb_01_'+side);
  const thumbQ=joints.find(j=>j.i===base);
  thumbQ.q=mul(qinv(orientation),qaxis(X,-.673),orientation,thumbQ.q);
  for(const d of digits){
    const solve=down=>curl(rig,d,orientation,target(d,down).sub(wrist).sub(d.root));
    const on=solve(1),off=solve(0);
    d.joints.forEach((i,k)=>{
      const j=joints.find(o=>o.i===i);
      j.note=d.note;j.on=on[k];j.q=off[k];
    });
  }
  return {wrist,joints,orientation};
}

// Keep just the current and next shapes for each hand. The same model
// can play in several theatres without retaining every bar on the rig.
const poses=new WeakMap();
function shape(rig,group,scale){
  if(!poses.has(rig))poses.set(rig,new Map());
  const cache=poses.get(rig);
  let value=cache.get(group);
  if(!value || value.scale!==scale){
    value=handShape(rig,group,scale);value.scale=scale;
    if(cache.size>=12)cache.delete(cache.keys().next().value);
    cache.set(group,value);
  }
  return value;
}

export function playHand(rig,pose,frame,scale,t){
  const {from,to,motion}=frame;
  const first=shape(rig,from,scale),next=shape(rig,to,scale);
  const rotation=j=>j.note?qslerp(j.q,j.on,pressure(j.note,t)):j.q;
  for(let i=0;i<first.joints.length;i++){
    const j=first.joints[i];
    pose.q[j.i]=qslerp(rotation(j),rotation(next.joints[i]),motion);
  }
  const wrist=first.wrist.clone().lerp(next.wrist,motion);
  const lift=Math.sin(Math.PI*motion);
  wrist.y+=lift*Math.min(.063,.006+.112*first.wrist.distanceTo(next.wrist));
  wrist.y+=.036*clamp((from.at-t)/.7)+.038*clamp((t-to.up)/.7);
  return {wrist,q:qslerp(first.orientation,next.orientation,motion)};
}
