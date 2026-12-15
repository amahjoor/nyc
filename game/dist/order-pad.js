// A pocket guest-check book. Model units are cm, like the food props.
// The local origin sits in the book's centre, page up and clip at +Z.
import {writing} from './service-timing.js';
import {BoxGeometry,Quaternion,Vector3} from './vendor/three.module.min.js';
import {bake,kitchen,lathe,tube} from './food-kit.js';
import {qaxis,qinv,qmul,qrot} from './body.js';
import {bookGrip,pinchOffset} from './hand-poses.js';
import {limbFit} from './limb-fit.js';
import {reachHand,toolWrist,wrist} from './hand-contact.js';

const paper=.006,pitch=.009;
const stroke=t=>.0029*Math.sin(4*Math.PI*t)*(.78+.22*Math.sin(6.28*t))+.0017*t;
function ticket(part){
  const k=kitchen(part);
  const box=(x,y,z,w,h,d,color)=>k.ware(new BoxGeometry(w,h,d),{at:[x,y,z],color});
  const band=(profile,color)=>k.ware(lathe(profile,12),{color});
  const brass=0xd2ab62,ink=0x17355c;
  if(part==='pad'){
    box(0,-.41,0,11.2,.38,17.9,0x4a241b);
    box(0,.19,0,10.6,.82,17.1,0xfff6cc);
    box(0,.612,6.2,9.8,.018,1.17,0x357567);
    for(let i=0;i<9;i++)box(0,.613,4.31-1.29*i,9.8,.018,.065,0x5b978a);
    for(const x of [-3.14,3.88])box(x,.615,-.95,.063,.018,13.1,0xb65a42);
    for(let i=0;i<6;i++)box(3.23-i*1.27,.633,6.2,.96,.016,.4,0xfff3ce);
    box(0,.68,8.25,10.75,.16,1.23,0x5e2f21);
    box(0,.88,7.74,5.3,.3,.54,brass);
    for(const x of [-1.93,1.93])box(x,.928,8.15,.29,.36,.89,brass);
  }else if(part==='pen'){
    band([[0,0],[.067,0],[.236,1.21],[.32,1.93],[.31,2.32],[0,2.32]],brass);
    band([[0,2.3],[.369,2.3],[.419,3.67],[.38,12.68],[.283,13.24],[0,13.24]],ink);
    for(const y of [2.3,7.34,12.42])band([[.37,y],[.438,y],[.438,y+.155],[.37,y+.155]],brass);
    box(.374,10.68,0,.165,3.53,.214,brass);
  }else{
    const line=Array.from({length:17},(_,i)=>[-100*pitch*i/16,0,100*stroke(i/16)]);
    k.ware(tube(line,.053,{sides:4,curve:false,caps:false}),{color:ink});
  }
  return [[bake(k),0xffffff]];
}
export const orderTools={prepOrderPad:()=>ticket('pad'),prepOrderPen:()=>ticket('pen'),prepOrderInk:()=>ticket('ink')};

// Keep the book in one palm, and write in its local frame. Pen nib,
// hand and ink all move together as the server breathes and looks up.
const ease=p=>p<=0?0:p>=1?1:p*p*(3-2*p);
const up=new Vector3(0,1,0),X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const bearing=wrist([0,1,0],[-1,0,0]);
export function fitOrderPad(rig,pose,task,matrix,props){
  const {count,duration}=task.notes;
  const p=1-task.time/duration;
  const hold=ease(p/.134)*ease((1-p)/.142);
  if(hold<=0)return;
  const raise=ease((p-.143)/.185)*ease((.858-p)/.159);
  const look=ease((p-.084)/.193)*ease((.789-p)/.163);
  const scale=new Vector3().setFromMatrixScale(matrix).x;
  const head=rig.index.get('Head'),neck=rig.index.get('neck_01');
  const nod=.067*Math.sin(6.28*ease((p-.731)/.209));
  pose.q[neck]=qmul(pose.q[neck],qaxis(X,.318*look+nod));
  pose.q[head]=qmul(pose.q[head],qmul(qaxis(X,.253*look),qaxis(Y,.081*look)));
  const chain=limbFit(rig,pose);
  const book=bookGrip(rig,scale,.056,paper);
  const yaw=.054*Math.sin(7.6*p);
  const tilt=-1.346+.762*raise+.05*Math.sin(14*p);
  const rotation=qmul(qaxis(Y,yaw),qmul(qaxis(X,tilt),qaxis(Z,-.112*raise)));
  const q=new Quaternion().fromArray(rotation);
  const aim=new Vector3(.076-.042*raise,rig.height*(.544+.094*raise),.171+.197*raise);
  aim.x*=rig.scale;aim.z*=rig.scale;
  const page=reachHand(rig,pose,chain,'l','support',qmul(rotation,bearing),aim,
    {offset:book.offset,rotations:book.rotations,bendLimit:.49,amount:hold,pole:new Vector3(.871,-1,-.42)});
  if(page)q.fromArray(qmul(chain.frame(rig.index.get('hand_l')).q,qinv(bearing)));
  const centre=page?.actual||aim;
  const world=centre.clone().applyMatrix4(matrix);
  const body=new Quaternion().setFromAxisAngle(up,Math.atan2(matrix.elements[8],matrix.elements[10]));
  const orient=body.clone().multiply(q);
  const local=(x,y,z)=>new Vector3(x,y,z).divideScalar(scale).applyQuaternion(q).add(centre);
  const visible=hold===1;
  if(visible)props.add('prepOrderPad',world,0,orient);
  const mark=(p-writing.start)/writing.span*count;
  const ink=paper+.00048;
  let x,z,lift;
  for(let i=0;i<count;i++){
    const t=mark-i,letters=6-(i%3),at=letters*Math.min(1,Math.max(0,t/writing.stroke));
    const row=.0468-i*.0129;
    if(visible)for(let j=0;j<at;j++){
      const pos=local(.031-j*pitch,ink,row).applyMatrix4(matrix);
      props.add('prepOrderInk',pos,0,orient,null,new Vector3(Math.min(1,at-j),1,1));
    }
    if(i===Math.max(0,Math.min(count-1,Math.floor(mark)))){
      const back=ease((t-writing.stroke)/(1-writing.stroke));
      x=.031-pitch*at;
      z=row+stroke(at%1);
      lift=0;
      if(t<0)lift=.024*ease(-t/.231);
      else if(t>=writing.stroke && i<count-1){
        x+=pitch*letters*back;z-=.0129*back;
        lift=.009*Math.sin(Math.PI*back);
      }else if(t>writing.stroke)lift=.024*back;
    }
  }
  const nib=local(x-.133*(1-raise),ink+lift,z);
  const direction=new Vector3(.437+.093*Math.sin(mark*28),-.861,.27).normalize().applyQuaternion(q);
  const grip=toolWrist('r',direction,new Vector3(.649,-.323,.77));
  const offset=new Vector3(...pinchOffset(rig,'r')).addScaledVector(grip.shaft,.043/scale);
  const tip=reachHand(rig,pose,chain,'r','pinch',grip.q,nib,
    {offset:offset.toArray(),bendLimit:.684,amount:hold,pole:new Vector3(-.83,-.933,-.36)});
  if(!visible)return;
  const pen=tip.actual.applyMatrix4(matrix);
  const hand=chain.frame(rig.index.get('hand_r'));
  const axis=new Vector3(...qrot(hand.q,grip.shaft.toArray())).negate().applyQuaternion(body);
  props.add('prepOrderPen',pen,0,new Quaternion().setFromUnitVectors(up,axis));
}
