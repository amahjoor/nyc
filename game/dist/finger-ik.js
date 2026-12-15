import {Vector3,Quaternion} from './vendor/three.module.min.js';
import {qinv,qmul,qrot} from './body.js';

export const fingers=['','thumb','index','middle','ring','pinky'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

// A curved finger forms three links with two similar interphalangeal
// bends. Solve the bend from the length of the chord, then rotate that
// arc into the plane through the knuckle and the tip target.
export function bendFinger(rig,digit,orientation,target,up=new Vector3(0,1,0)){
  const {joints,lengths}=digit,[a,b,c]=lengths;
  const d=target.length(),ac=4*a*c,ab=2*b*(a+c);
  const disc=ab*ab-4*ac*((a-c)**2+b*b-d*d);
  const angle=Math.acos(clamp((Math.sqrt(Math.max(0,disc))-ab)/(2*ac),.37,1));
  const start=Math.atan2((c-a)*Math.sin(angle),b+(a+c)*Math.cos(angle));
  const line=target.normalize();
  up.addScaledVector(line,-up.dot(line)).normalize();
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

export function fingerLinks(rig,side,finger,scale,orientation){
  const name=fingers[finger];
  const joints=[1,2,3].map(i=>rig.index.get(name+'_0'+i+'_'+side));
  const root=new Vector3(...qrot(orientation,rig.bones[joints[0]].t)).multiplyScalar(scale);
  const lengths=joints.slice(1).map(i=>Math.hypot(...rig.bones[i].t)*scale);
  const radius=(name==='thumb'?.0085:.0065)*scale;
  lengths.push((rig.tips?.[name+'_'+side]||.021)*scale-radius*.8);
  const reach=lengths.reduce((a,b)=>a+b);
  return {joints,root,lengths,reach,radius};
}
