import {Matrix4,Quaternion,Vector3} from './vendor/three.module.min.js';
import {qaxis,qinv,qmul,qrot,qslerp} from './body.js';
import {limbFit} from './limb-fit.js';
import {fingerPose} from './hand-poses.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],TAU=2*Math.PI;
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
const wave=(t,peak=.54)=>smooth(t/peak)*smooth((1-t)/(1-peak));
const v=(x,y,z)=>new Vector3(x,y,z);
const add=(point,axis,length)=>point.clone().addScaledVector(axis,length);

// Local Y runs out through the knuckles and Z along the grip. These axes
// roll with the forearm so the fingers keep wrapping the same handle.
function handFrame(side,along,normal){
  const y=along.normalize(),x=normal.multiplyScalar(side);
  const z=new Vector3().crossVectors(x,y).normalize();
  x.crossVectors(y,z);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)).toArray();
}

function anatomy(rig,pose){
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

function standing(b,amount=0,slide=0){
  const {size:h,height}=b;
  b.body(0,height-(.032+amount*.414)*h,-(.015+slide)*h,.034+.419*amount,0,.055+.11*amount);
  for(const s of [1,-1])b.leg(s,s*(.157+.053*amount)*h,0,0);
}

function weights(b,a,m,t){
  const {hand,shoulder,reach,size:h,arm}=b;
  const id=a.drill.id;
  const heavy=clamp(a.load/80);
  if(id==='bench'||id==='fly'){
    // Seat pad at .49 m, with the back pad rising toward the window end.
    b.body(0,.603,-.022,-1.336,0,-1.094);
    for(const s of [1,-1]){
      const footRest=Math.max(0,.701-.896*h);
      m.footRest=footRest;
      b.leg(s,.297*s*h,footRest,.394*h,0,v(.37*s,1,.04));
      const fly=id==='fly',angle=(1-t)*(fly?1.32:.53);
      const out=fly?Math.sin(angle)*reach*.937:(.17-.116*t)*h;
      const up=fly?Math.cos(angle)*reach*.91:(.35+.608*t)*reach;
      const grip=shoulder(s).add(v(s*out,up,.059*h));
      hand(s,grip,fly?v(s*Math.sin(angle),Math.cos(angle),.068):v(0,1,.04),
        fly?v(-s*Math.cos(angle),Math.sin(angle),.013):v(0,.025,1),v(s*.75,-.24,.62),'wrap','weight');
    }
    return;
  }
  standing(b,.019+.027*heavy*t);
  for(const s of [1,-1]){
    const origin=shoulder(s);
    if(id==='curl'){
      // The elbow stays tucked near the rib cage through the arc.
      const theta=-1.207+2.476*t,axis=v(s*.062,Math.sin(theta),Math.cos(theta));
      const elbow=origin.add(v(s*(.071+.014*heavy)*h,-.451*arm,.051*h+.05*t));
      hand(s,add(elbow,axis,.507*arm+.079*h),axis,v(0,Math.cos(theta),-Math.sin(theta)),v(.071*s,-.246,.04),'wrap','weight');
    }else if(id==='press'){
      hand(s,origin.add(v(s*(.163-.112*t)*h,(.219+.727*t)*reach,.054*h)),
        v(-s*.087,1,.095),v(0,0,1),v(s*.792,-.52,-.04),'wrap','weight');
    }else{
      const theta=.214+1.277*t,dir=v(s*Math.sin(theta),-Math.cos(theta),.155).normalize();
      hand(s,add(origin,dir,reach*.938),dir,v(-s*Math.cos(theta),-Math.sin(theta),0),
        v(s*.32,.12,-1),'wrap','weight');
    }
  }
}

function powerRack(b,a,m,t){
  const {size:h,hand,reach}=b;
  if(a.drill.id==='squat'){
    standing(b,t,.223*t);
    const shoulders=b.shoulder(1);
    const y=shoulders.y+.031*h,z=shoulders.z-.089*h;
    const rackHeight=1.41-.066;
    m.bar=[0,mix(rackHeight,y,a.blend)-rackHeight,(z-.545)*a.blend];
    for(const s of [1,-1]){
      hand(s,v(.389*h*s,y,z),v(-s*.215,.89,-.314),v(0,.3,1),v(s*.21,-1,-.25));
    }
  }else{
    const height=a.machine.h-.121-.066;
    const up=height-.477*h-reach*.828+.407*t*h;
    b.body(0,up,.003-.043*t,-.09,0,-.36);
    for(const s of [1,-1]){
      b.leg(s,.097*h*s,Math.max(.031,up-.756*h),-.313*h,.814);
      hand(s,v(s*.293*h,height,.097),v(0,.92,.18),v(0,.18,-1),v(s*.73,-.14,-.58));
    }
  }
}

function cables(b,a,m,t){
  const {size:h,hand,shoulder,reach}=b;
  const row=a.drill.id==='row';
  b.body(0,b.height-.115*h,0,.052+(row ? .217*(1-t):.13),0,.08);
  for(const s of [1,-1]){
    b.leg(s,.163*s*h,0,.177*s*h);
    const width=row ? .217+.033*(1-t):.104+.466*(1-t);
    const end=shoulder(s);
    end.y-=h*(row ? .205:.115);
    end.x=s*width*h;
    end.z+=reach*(row ? .866-.665*t:.36+.485*t);
    hand(s,end,v(-s*.075,-.123,1),v(-s,.055,0),v(s*.615,-1,-.536),'wrap','handle');
  }
  m.stack=.19*t*a.blend;
}

function cycle(b,a,m){
  const standing=a.drill.id==='climb';
  const turns=a.phase*(standing?1:2);
  const angle=(turns-Math.round(turns)*(a.stage==='dismount'?1:0))*TAU*a.blend;
  const shift=standing ? .035*Math.cos(angle):0;
  const length=a.machine.d;
  const offset=.2*length;
  const rise=standing ? .074+.012*Math.sin(2*angle) : .004*Math.sin(2*angle);
  const top=Math.min(1.242,b.height+.156);
  const seat=top-.089;
  const reach=clamp((1-b.size)*2.45);
  const sweep=(standing ? .118 : 0)+reach*.069;
  m.saddle=(seat-1.118+.115*(1-b.size))*a.blend;
  m.stem=-.183*reach*a.blend;
  // The saddle and grips stay in place while the crank is steered by
  // the same phase as both shoes, including through a cancelled set.
  b.body(shift,seat+rise,sweep,.685-(standing ? .06 : 0),0,.262,-2*shift);
  m.crank=angle;
  for(const s of [1,-1]){
    const up=.355+.15*s*Math.cos(angle),ahead=offset-.12+.15*s*Math.sin(angle);
    b.leg(s,s*.144,up+.018,ahead,.099,v(.22*s,.037,1),true);
    b.hand(s,v(.183*s,a.machine.h-.063+m.stem,offset+.32*length-.03),v(s*.072,-.59,.81),v(-s,0,0),
      v(.39*s,-1,-.443));
  }
}

function floorWork(b,a,t){
  const {height,size:h,hand,leg}=b;
  const {id}=a.drill;
  if(id==='lunge'){
    const lead=a.round%2?1:-1;
    b.body(.039*lead*t,height-h*(.04+.343*t),.037*h,.091+.175*t,0,.044);
    for(const s of [1,-1]){
      const behind=s!==lead;
      leg(s,s*.127*h,behind ? .059*t:0,behind?-.545*t*h:.149*h*t,behind ? .925*t:0,v(.16*s,-.03,1));
      hand(s,v(s*.083,1.276*h-.243*t*h,(.372+.055*t)*h),v(-.292*s,.772,.517),v(-s,0,0),v(.57*s,-1,-.4),'running');
    }
    return;
  }
  // Align the torso between the toes and the palms. For mountain
  // climbers, only the driving knee comes off the floor.
  const moving=id==='climber';
  const down=moving ? .12:t;
  const tilt=1.283+.226*down;
  const hip=(.379-.169*down)*h;
  b.body(0,hip,-.024*h,tilt,0,1.083+.237*down);
  for(const s of [1,-1]){
    const knee=moving ? .5+.5*s*Math.cos(a.phase*TAU*2):0;
    leg(s,s*.096*h,knee*.145*h,(-.85+.569*knee)*h,1.205,v(.188*s,-1,.419),true);
    hand(s,v(s*.304*h,.026*h,.47*h),v(s*.15,0,1),v(0,-1,0),v(.543*s,.128,-.783),'support');
  }
}

function springs(b,a,m,t){
  const {size:h,hand,leg}=b;
  const bridge=a.drill.id==='bridge',rise=bridge ? .172*t:0;
  const travel=bridge?0:Math.min(.318,Math.max(.043,b.height-.624))*t;
  const z=.213+Math.max(0,.683-b.height)-travel;
  b.body(0,.609+rise,z,-1.533-rise*1.76,0,-1.307);
  m.slide=(z-.213)*a.blend;
  for(const s of [1,-1]){
    leg(s,.114*s,a.machine.h-.029,a.machine.d*.40,-.171,v(.07*s,1,.254),true);
    hand(s,v(s*.227*h,.551,z-.024),v(.018*s,-.121,1),v(0,-1,0),v(.572*s,.413,-.062),'relaxed');
  }
}

// The second impact follows the cue. A left jab extends, a right cross
// turns the hips, and the bag traces a damped arc from its suspension.
function boxing(b,a,m){
  const {size:h,hand,leg}=b;
  const hook=a.drill.id==='hook';
  const hit=t=>smooth((t+.189)/.189)*smooth((.245-t)/.245);
  const left=hit(a.phase-.231),right=hit(a.phase-.557),reach=Math.max(left,right);
  const body=right-left;
  const strike=hook ? .642:.375;
  const step=.077+Math.max(0,.604-.592*h);
  b.body(.021*h*body,b.height-h*(.164+.084*reach*(hook?1:0)),step+.067+Math.min(.131,.166*h)*reach,.218,body*strike,.119,-.129*body);
  const swing=t=>Math.sin(t*TAU*.928)*Math.exp(-t*3.605);
  const ring=t=>swing((1+t)%1)+swing((1+t)%1+1);
  m.swing=a.blend*(hook ? .026:.053)*(ring(a.phase-.231)+1.37*ring(a.phase-.557));
  m.sway=a.blend*(hook ? .063:.016)*(ring(a.phase-.231)-ring(a.phase-.557));
  for(const s of [1,-1]){
    const drive=s===1?left:right;
    leg(s,s*.18*h,0,step+s*.17*h,.094*drive);
    const guard=v(s*.138*h,1.369*h,step+.284*h);
    const target=v((hook ? .197*Math.min(1,h+.088):.065)*s-m.sway*1.353,(hook?1.097:1.417)*h,.72+1.329*m.swing);
    hand(s,guard.lerp(target,drive),v(-s*drive*(hook ? .777:.047),1-drive,.281+drive),
      v(-s,.145,-.042),v(.551*s,-1+drive*(hook ? .733:.11),-.485),'wrap','glove');
  }
}

// Produce the fitted human and the contact frames of all carried pieces
// together. Workout coordinates are metres, facing the local +Z axis.
export function fitWorkout(rig,pose,a){
  if(!a || !a.blend || a.machine.shape==='treadmill')return null;
  const prior=a.blend<1?{q:pose.q.slice(),pelvis:pose.pelvis}:null;
  // A body fitted from the resting joints avoids offsets inherited from
  // a shifting idle or a one-off adjustment from the street gait.
  for(const bone of ['root','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r','hand_l','hand_r',
    'thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r']){
    const i=rig.index.get(bone);
    pose.q[i]=rig.bones[i].q.slice();
  }
  const b=anatomy(rig,pose),t=wave(a.phase),m={handles:b.handles,feet:b.feet};
  switch(a.machine.shape){
    case 'spinBike':cycle(b,a,m);break;
    case 'dumbbells':case 'weightBench':weights(b,a,m,t);break;
    case 'cableStation':cables(b,a,m,t);break;
    case 'barbellRack':powerRack(b,a,m,t);break;
    case 'exerciseMat':floorWork(b,a,t);break;
    case 'reformer':springs(b,a,m,t);break;
    case 'heavyBag':boxing(b,a,m);break;
  }
  if(prior){
    for(let i=0;i<pose.q.length;i++)if(prior.q[i]!==pose.q[i])pose.q[i]=qslerp(prior.q[i],pose.q[i],a.blend);
    for(let j=0;j<3;j++)pose.pelvis[j]=mix(prior.pelvis[j],pose.pelvis[j],a.blend);
  }
  for(const grip of m.handles){
    const {p,q}=b.frame(grip.i);
    grip.actual=p.add(v(...qrot(q,grip.contact)));
    grip.q=q;
  }
  return m;
}
