import {Matrix4,Quaternion,Vector3} from './vendor/three.module.min.js';
import {qaxis,qinv,qmul,qrot} from './body.js';
import {limbFit} from './limb-fit.js';
import {fingerPose} from './hand-poses.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const mix=(a,b,t)=>a+(b-a)*t;
const v=(x,y,z)=>new Vector3(x,y,z);
const add=(point,axis,length)=>point.clone().addScaledVector(axis,length);

// Local Y runs out through the knuckles and Z along the grip. These axes
// roll with the forearm so the fingers keep wrapping the same handle.
export function handFrame(side,along,normal){
  const y=along.normalize(),x=normal.multiplyScalar(side);
  const z=new Vector3().crossVectors(x,y).normalize();
  x.crossVectors(y,z);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)).toArray();
}

export function fitFigure(rig,pose){
  const {frame,solve,pronate}=limbFit(rig,pose);
  const bones=rig.bones,idx=key=>rig.index.get(key),base=rig.bind??rig.world;
  const pelvis=idx('pelvis');
  const size=(rig.height||1.76)/1.76;
  const height=rig.world[pelvis].p[1];
  const wrist=idx('hand_l'),knuckle=bones[idx('middle_01_l')].t[1];
  const arm=Math.hypot(...bones[idx('lowerarm_l')].t)+Math.hypot(...bones[wrist].t);
  const handles=[],feet=[];
  function body(x,y,z,tilt=0,twist=0,head=tilt,roll=0){
    const root=frame(bones[pelvis].parent).q;
    pose.pelvis=qrot(qinv(root),[x,y,z]);
    for(const name of ['pelvis','spine_01','spine_02','spine_03','clavicle_l','clavicle_r','neck_01','Head']){
      const i=idx(name);
      const look=name==='Head'?head:name==='neck_01'?mix(tilt,head,.45):tilt;
      const yaw=twist*(name==='pelvis' ? .3:name==='spine_01' ? .6:name==='Head' ? .15:1);
      const q=qmul(qaxis(Y,yaw),qmul(qaxis(Z,roll),qaxis(X,look)));
      pose.q[i]=qmul(qinv(frame(bones[i].parent).q),qmul(q,rig.world[i].q));
    }
  }
  function leg(side,x,y,z,pitch=0,bend=v(side*.108,.07,1),toe=false){
    const id=name=>idx(name+(side===1?'_l':'_r'));
    const ankle=base[id('foot')],ball=base[id('ball')];
    const rotation=qaxis(X,pitch);
    const from=[toe?ankle.p[0]-ball.p[0]:0,ankle.p[1]+(rig.soleHeight||0),toe?ankle.p[2]-ball.p[2]:0];
    const goal=v(x,y,z).add(new Vector3().fromArray(qrot(rotation,from)));
    solve(id('thigh'),id('calf'),id('foot'),goal,qmul(rotation,ankle.q),bend);
    pose.q[id('ball')]=bones[id('ball')].q.slice();
    feet.push({s:side,goal,actual:frame(id('foot')).p});
  }
  function hand(s,point,along,normal,bend,style='wrap',item=null){
    const suffix=s===1?'l':'r',id=name=>idx(name+'_'+suffix),i=id('hand');
    const q=handFrame(s,along,normal);
    const depth=style==='support' ? .018:style==='relaxed' ? .005:.039;
    const contact=[s*depth*size,knuckle*(style==='wrap' ? .89:.755),0];
    const target=point.clone().sub(new Vector3().fromArray(qrot(q,contact)));
    const armRoot=id('upperarm'),start=frame(armRoot).p;
    const direction=target.clone().sub(start);
    const excess=direction.length()-arm;
    if(excess>0){
      // Roll the shoulder forward for the last centimetres of extension.
      // The humerus and forearm retain the lengths of this character.
      const collar=id('clavicle'),at=frame(collar);
      const old=start.sub(at.p);
      const next=add(old,direction.normalize(),Math.min(.082,excess*1.21+.006));
      const adjust=new Quaternion().setFromUnitVectors(old.normalize(),next.normalize());
      pose.q[collar]=qmul(qinv(frame(bones[collar].parent).q),qmul(adjust.toArray(),at.q));
    }
    solve(armRoot,id('lowerarm'),i,target,q,bend);
    pronate(id('lowerarm'),i);
    for(const [i,joint] of fingerPose(rig,style,suffix))pose.q[i]=joint.slice();
    handles.push({s,i,contact,item,goal:point});
  }
  const shoulder=s=>frame(idx(s===1?'upperarm_l':'upperarm_r')).p;
  return {body,leg,hand,handles,feet,frame,shoulder,arm,size,height,reach:arm+.84*knuckle};
}
