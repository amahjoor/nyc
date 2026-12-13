import {Quaternion,Vector3,Matrix4} from './vendor/three.module.min.js';
import {qaxis,qinv,qmul,qrot} from './body.js';
import {fingerPose,pinchOffset} from './hand-poses.js';
import {limbFit} from './limb-fit.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const mul=(...qs)=>qs.reduce(qmul);
const smooth=v=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
const fingertips=[.073,.096,.116,.136];
const digits=['index','middle','ring','pinky'];
const varnish=[0xa62436,0xcb4546,0xcf6569];
const extension=[.012,0,.012,.037];

// Both rigs follow this one clock in table space. A stroke returns in
// the air, a change of nail clears the hand, and the artist straightens
// and rolls the brush between hands.
export function studioBeat(t){
  const n=Math.floor(t/2.27),phase=t/2.27-n;
  const i=n%4,next=(i+1)%4,s=n%8<4?-1:1;
  const change=smooth((phase-.757)/.24);
  const hand=mix(s,next===0?-s:s,change);
  const cycle=phase*4%1;
  const lift=smooth((cycle-.57)/.33)+1-smooth(cycle/.15);
  const check=smooth((phase-.725)/.109)*(1-smooth((phase-.884)/.115));
  const high=check*(i===3?1:.35);
  const stroke=smooth((cycle-.09)/.50)*(1-smooth((cycle-.66)/.34));
  return {pass:Math.floor(n/8),index:n%8,phase,stroke,cycle,change,x:mix(s*fingertips[i],(next===0?-s:s)*fingertips[next],change),
    y:.064+.013*lift+.104*high,z:mix(extension[i],extension[next],change)+.012*(1-stroke)-high*.081,
    hand,high};
}

function hinge(rig,pose,chain,name,axis,angle){
  const i=rig.index.get(name),q=chain.frame(rig.bones[i].parent).q;
  pose.q[i]=mul(qinv(q),qaxis(axis,angle),q,pose.q[i]);
}

function palm(rig,pose,chain,side,target,q,grip,bend){
  const hand=rig.index.get('hand_'+side),elbow=rig.index.get('lowerarm_'+side);
  const wrist=target.clone().sub(new Vector3(...qrot(q,grip)));
  chain.solve(rig.index.get('upperarm_'+side),elbow,hand,wrist,q,bend);
  chain.pronate(elbow,hand,.75);
  const placed=chain.frame(hand);
  return placed.p.add(new Vector3(...qrot(placed.q,grip)));
}

// Skin the last few millimetres once per mesh. A joint alone does not
// specify the nail bed, even on opposite hands of the same character.
// The held palm has a fixed orientation, so the offsets from each
// fingertip joint stay valid when the actor moves or turns.
const measured=new WeakMap();
function nailBed(rig,chain,geometry,kept,side){
  let record=measured.get(geometry);
  if(!record){record={};measured.set(geometry,record);}
  if(record[side])return record[side];
  const {position,skinWeight,skinIndex}=geometry.attributes;
  const ends=digits.map(name=>rig.index.get(name+'_03_'+side));
  const target=kept.map(id=>ends.indexOf(id));
  const poses=[],points=ends.map(()=>[]);
  for(let i=0;i<position.count;i++){
    const slot=target[skinIndex.getX(i)];
    if(slot<0)continue;
    const p=new Vector3().fromBufferAttribute(position,i);
    const posed=new Vector3();
    for(let k=0;k<4;k++){
      const weight=skinWeight.getComponent(i,k);
      if(!weight)continue;
      const bone=kept[skinIndex.getComponent(i,k)];
      const frame=poses[bone]??=chain.frame(bone);
      const bind=rig.bind[bone];
      const local=[p.x-bind.p[0],p.y-bind.p[1],p.z-bind.p[2]];
      const offset=new Vector3(...qrot(qmul(frame.q,qinv(bind.q)),local));
      posed.addScaledVector(offset.add(frame.p),weight);
    }
    points[slot].push(posed);
  }
  return record[side]=points.map((cloud,k)=>{
    if(cloud.length<5)return null;
    const reach=Math.max(...cloud.map(p=>p.z));
    const scale=rig.stride*(k===3?.81:1);
    const tip=cloud.filter(p=>reach-p.z<.014*scale);
    const left=Math.min(...tip.map(p=>p.x)),right=Math.max(...tip.map(p=>p.x));
    const x=(left+right)/2,z=reach-.0107*scale;
    const top=(u,v)=>Math.max(...cloud.map(p=>p.y-96*((p.x-u)**2+(p.z-v)**2)));
    const y=top(x,z);
    const up=new Vector3(top(x-.004,z)-top(x+.004,z),.008,top(x,z-.004)-top(x,z+.004)).normalize();
    const offset=new Vector3(x,y-.00029,z).sub(chain.frame(ends[k]).p);
    return {offset,turn:new Quaternion().setFromUnitVectors(new Vector3(0,1,0),up),
      size:new Vector3(Math.min(.0059*scale,(right-left)*.32),.0022*scale,.0082*scale)};
  });
}

// Keep a wet oval on the last joint of each finger. The client's pose
// supplies all eight world-space targets for the artist's next stroke.
// Both use the same clock regardless of which instanced batch draws first.
function paintHand(rig,chain,side,beat,matrix,contact,props,geometry,kept){
  if(!geometry)return;
  const beds=nailBed(rig,chain,geometry,kept,side);
  const markers=contact.nails??=[];
  const rotation=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(matrix));
  const radius=new Vector3().setFromMatrixScale(matrix).x;
  const pass=beat.pass%varnish.length,prev=(pass+varnish.length-1)%varnish.length;
  for(let k=0;k<4;k++){
    const i=rig.index.get(digits[k]+'_03_'+side);
    const bed=beds[k];
    if(!bed)continue;
    const slot=k+(side==='l'?0:4);
    const point=markers[slot]??=new Vector3();
    point.copy(chain.frame(i).p).add(bed.offset).applyMatrix4(matrix);
    const wet=slot<beat.index || (slot===beat.index && beat.phase>.13);
    const size=bed.size.clone().multiplyScalar(radius);
    props?.add('lacquer',point,0,rotation.clone().multiply(bed.turn),varnish[wet?pass:prev],size);
  }
}

export function fitManicure(rig,pose,work,matrix,time,props=null,geometry=null,kept=null){
  // fitPose writes into the same scratch arrays for the next pedestrian.
  // Its output must never retain a reference to a cached finger rotation.
  const t=time+work.clock,artist=work.artist;
  const beat=studioBeat(t),chain=limbFit(rig,pose);
  const inverse=new Matrix4().copy(matrix).invert();
  const center=new Vector3(work.x,work.y,work.z).applyMatrix4(inverse);
  const scale=new Vector3().setFromMatrixScale(inverse).x;
  const at=(x,y,z)=>center.clone().addScaledVector(new Vector3(x,y,z),scale);
  const breath=Math.sin(2.16*t)*.019;
  const lean=artist?.391+breath-.086*beat.high:.14+breath;
  hinge(rig,pose,chain,'spine_01',X,lean*.54);
  hinge(rig,pose,chain,'spine_03',X,lean*.46);
  if(artist)hinge(rig,pose,chain,'spine_03',Y,.073+.063*beat.hand);
  hinge(rig,pose,chain,'neck_01',X,(artist?.23:.29)-.137*beat.high);
  hinge(rig,pose,chain,'Head',X,artist?.234:.201);
  hinge(rig,pose,chain,'Head',Y,(artist?.26:-.16)*beat.hand);
  for(const side of ['l','r']){
    const sign=side==='l'?1:-1;
    // The two pairs of shoes share a narrow gap under the desk.
    // Place the artist's heels slightly behind the line of the knees.
    const foot=rig.index.get('foot_'+side),frame=chain.frame(foot);
    const ankle=frame.p.clone();
    ankle.z=Math.min(ankle.z,center.z-(artist?.286:.261)*scale);
    ankle.y=rig.world[foot].p[1]-.457*scale;
    chain.solve(rig.index.get('thigh_'+side),rig.index.get('calf_'+side),foot,
      ankle,frame.q,new Vector3(sign*.224,.963,.92));
    const base=rig.world[rig.index.get('hand_'+side)].q;
    const down=qmul(qaxis(Y,-sign*Math.PI/2),base);
    if(!artist){
      for(const [i,q] of fingerPose(rig,'manicure',side))pose.q[i]=q.slice();
      const q=mul(qaxis(X,.11),down);
      // Register the middle finger, not the wrist. Longer hands then
      // come to rest a few centimetres further up the bolster.
      const wrist=chain.frame(rig.index.get('hand_'+side));
      const finger=chain.frame(rig.index.get('middle_03_'+side));
      const grip=qrot(qinv(wrist.q),finger.p.sub(wrist.p).toArray());
      palm(rig,pose,chain,side,at(sign*.101,.056,-.014),q,grip,new Vector3(sign*.9,-.53,-.48));
      if(work.contact)paintHand(rig,chain,side,beat,matrix,work.contact,props,geometry,kept);
    }else if(side==='l'){
      // Rest the supporting hand beside the client's palm.
      for(const [i,q] of fingerPose(rig,'support',side))pose.q[i]=q.slice();
      const q=mul(qaxis(Y,-.56),qaxis(X,.155),down);
      palm(rig,pose,chain,side,at(.218,.061,-.154),q,[0,0,0],new Vector3(1,-.41,-.59));
    }else{
      for(const [i,q] of fingerPose(rig,'pinch',side))pose.q[i]=q.slice();
      const angle=.24+beat.x*.85;
      const q=mul(qaxis(Y,angle+.144),qaxis(Z,-.488),qaxis(X,.226),down);
      const brush=mul(qaxis(X,-.37+beat.high*.63),qaxis(Z,.353+.14*beat.hand));
      const tip=at(beat.x,beat.y,beat.z);
      const nails=work.contact?.nails;
      if(nails?.[beat.index] && nails[(beat.index+1)%8]){
        tip.copy(nails[beat.index]).lerp(nails[(beat.index+1)%8],beat.change).applyMatrix4(inverse);
        tip.y+=(beat.y-.062)*scale;
        tip.z+=((.5-beat.stroke)*.012-beat.high*.081)*scale;
      }
      const grip=tip.clone().addScaledVector(new Vector3(...qrot(brush,[0,.06,0])),scale);
      const point=palm(rig,pose,chain,side,grip,q,pinchOffset(rig,side),new Vector3(-.75,-.56,-.54));
      point.applyMatrix4(matrix);
      const rotation=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(matrix));
      rotation.multiply(new Quaternion().fromArray(brush));
      return {point,rotation};
    }
  }
}
