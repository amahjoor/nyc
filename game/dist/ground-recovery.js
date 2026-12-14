// The free fall is driven by the collision and damped joints. When there
// is ground to push against, solve for palms and shoes in that same
// direction. Positions are in the actor's frame, metres at reference size.
import { Vector3 } from './vendor/three.module.min.js';
import { qaxis,qinv,qmul,qrot,qslerp } from './body.js';
import { limbFit } from './limb-fit.js';
import { streetStance } from './street-stance.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],DEG=Math.PI/180;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
const mul=(...q)=>q.reduce(qmul);
const pitch=a=>qaxis(X,a*DEG),turn=a=>qaxis(Y,a),roll=a=>qaxis(Z,a);
const rotate=(a,x,y,z)=>new Vector3(x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a));

// Hermite tracks with no overshoot across a stationary support or a
// reversal of direction. A planted hand stays in exactly one place.
function track(t,frames){
  let i=0;
  while(i+2<frames.length && t>frames[i+1][0])i++;
  const a=frames[i],b=frames[i+1],c=frames[i-1]||a,d=frames[i+2]||b;
  const span=b[0]-a[0],s=clamp((t-a[0])/span);
  const slope=(x,y,k)=>(y[k]-x[k])/(y[0]-x[0]||1);
  const rate=(x,y)=>x*y<=0?0:2*x*y/(x+y);
  const out=[];
  for(let k=1;k<a.length;k++){
    const v=slope(a,b,k);
    const from=rate(v,slope(c,a,k)),to=rate(v,slope(b,d,k));
    out.push(mix(a[k],b[k],s*s*(3-2*s))+s*(1-s)*span*((1-s)*from-s*to));
  }
  return out;
}

// Seconds of recovery, hip height, travel, pelvis, chest and head pitch.
// Front contact unfolds through the palms and a trailing knee. From the
// back, sit up over one forearm, bring the heels in and rock onto the feet.
const frontBody=[
  [0,.165,.233,89,91,87],[.16,.167,.226,86,76,58],
  [.365,.265,.135,76,66,37],[.54,.371,.018,59,68,33],
  [.785,.458,-.063,39,55,29],[1.04,.625,-.075,22,39,17],
  [1.28,.812,-.048,10,18,5],[1.5,.884,-.026,2,3,0]
];
const backBody=[
  [0,.143,-.251,-96,-96,-86],[.16,.146,-.25,-87,-72,-40],
  [.37,.16,-.238,-63,-33,6],[.59,.19,-.19,-22,18,24],
  [.801,.296,-.136,23,54,25],[1.02,.53,-.083,24,44,16],
  [1.28,.799,-.065,12,22,7],[1.5,.884,-.026,2,3,0]
];

// Lateral distance, longitudinal distance, pitch, clearance, toe-out.
const strideFront=[
  [0,.209,-.558,142,0,.34],[.23,.222,-.558,139,0,.29],
  [.37,.249,-.482,100,.026,.33],[.585,.29,-.064,53,.091,.253],
  [.768,.215,.205,0,0,.21],[1.17,.215,.205,0,0,.21],
  [1.5,.149,.128,0,0,.04]
];
const kneeFront=[
  [0,.166,-.58,147,0,.18],[.246,.181,-.58,143,0,.17],
  [.434,.18,-.474,98,0,.116],[.716,.176,-.416,86,0,.069],
  [.926,.16,-.392,74,0,.035],[1.084,.175,-.318,59,.014,.04],
  [1.28,.189,-.097,13,.062,.064],[1.418,.15,.031,0,0,.053],[1.5,.14,.043,0,0,.03]
];
const strideBack=[
  [0,.232,.589,-75,0,.34],[.31,.226,.405,-43,0,.31],
  [.585,.204,.179,0,0,.2],[1.19,.204,.179,0,0,.2],[1.5,.141,.117,0,0,.04]
];
const kneeBack=[
  [0,.167,.482,-53,0,.45],[.26,.213,.299,-21,0,.48],
  [.52,.25,.084,5,.012,.49],[.71,.211,-.104,22,0,.39],
  [1.063,.211,-.104,22,0,.39],[1.24,.167,-.078,5,.025,.088],
  [1.39,.143,.034,0,0,.047],[1.5,.14,.043,0,0,.026]
];

// Palm paths. Wrist position, then angle toward the ground and outward.
// Offset the two arms in time so one continues to carry body weight while
// the other reaches across the knee.
const prone=[
  [0,.32,.038,.681,0,.12],[.352,.32,.038,.681,0,.12],
  [.555,.326,.063,.644,6,.16],[.727,.307,.262,.504,37,.1],
  [.972,.294,.456,.405,59,-.14],[1.236,.315,.746,.27,72,-.22],
  [1.48,.301,.881,.105,83,-.34]
];
const supine=[
  [0,.605,.053,-.486,-5,1.29],[.244,.527,.042,-.533,0,1.42],
  [.435,.365,.04,-.442,0,1.49],[.585,.322,.044,-.324,0,1.37],
  [.77,.349,.195,-.158,57,1.06],[.98,.349,.397,.1,83,.11],
  [1.19,.321,.621,.313,63,-.19],[1.5,.298,.883,.107,82,-.31]
];
const reach=[
  [0,.664,.047,-.391,-8,1.36],[.165,.56,.117,-.277,-7,1.29],
  [.379,.307,.328,.105,14,.25],[.61,.158,.409,.432,23,-.36],
  [.83,.206,.546,.571,35,-.16],[1.092,.29,.634,.511,51,.03],
  [1.345,.31,.78,.204,76,-.13],[1.5,.289,.883,.105,84,-.19]
];

function sole(rig,angle){
  const t=rig.shoeRoll;
  if(!t)return (.076+.11*Math.max(0,Math.sin(angle*DEG)))*rig.scale;
  const u=clamp(12+angle/7.5,0,t.length-1.001),a=Math.floor(u);
  return mix(t[a],t[a+1],u-a);
}

// Clamp the elbow/knee on the circle allowed by the two bone lengths.
// If the unconstrained bend goes below the pavement, slide it around
// that circle until the joint just clears it.
function aboveFloor(pole,start,end,ab,bc,y){
  const axis=end.clone().sub(start);
  const d=clamp(axis.length(),Math.abs(ab-bc)+.001,ab+bc-.0003);
  axis.normalize();
  end.copy(start).addScaledVector(axis,d);
  const along=(ab*ab-bc*bc+d*d)/(2*d),radius=Math.sqrt(Math.max(0,ab*ab-along*along));
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  if(start.y+axis.y*along+radius*pole.y>=y)return pole;
  const up=new Vector3(0,1,0).addScaledVector(axis,-axis.y);
  const bend=clamp((y-start.y-axis.y*along)/Math.max(.0001,up.length()*radius),-1,1);
  up.normalize();
  const side=pole.clone().addScaledVector(up,-pole.dot(up));
  if(side.lengthSq()<1e-8)side.crossVectors(axis,up);
  return up.multiplyScalar(bend).addScaledVector(side.normalize(),Math.sqrt(1-bend*bend));
}

// The shortest turn that aims the calf at the ankle is ambiguous as
// the leg folds. Resolve the axial rotation from the knee hinge instead.
// Hold the foot in its solved frame so its sole stays planted.
function kneeHinge(rig,pose,fit,leg,shin,foot){
  const hip=fit.frame(leg),knee=fit.frame(shin),ankle=fit.frame(foot);
  const axis=ankle.p.sub(knee.p).normalize();
  const hinge=knee.p.sub(hip.p).cross(axis);
  if(hinge.lengthSq()<1e-8)return;
  const right=new Vector3(...qrot(qmul(knee.q,qinv(rig.world[shin].q)),X));
  right.addScaledVector(axis,-right.dot(axis)).normalize();
  const angle=Math.atan2(axis.dot(right.clone().cross(hinge)),right.dot(hinge));
  const q=qmul(qaxis(axis.toArray(),angle),knee.q);
  pose.q[shin]=qmul(qinv(hip.q),q);
  pose.q[foot]=qmul(qinv(q),ankle.q);
}

export function fitLanding(rig,pose,r,state){
  const s=rig.scale,t=r.recover||0,tilt=clamp(r.angle/(Math.PI*.5));
  const entering=smooth(.002,.89,tilt),release=smooth(1.205,1.49,t);
  if(release)streetStance(rig,pose,t,0);
  if(release===1)return;
  const {bones,index,world,bind=world}=rig;
  const free=limbFit(rig,pose);
  // Lock the start orientation. Interpolating toward an ever-changing
  // wrist can change the shortest turn by 360 degrees halfway through.
  for(const name of ['hand_l','hand_r']){
    const i=index.get(name);
    state.support[i]||=free.frame(i).q;
  }
  if(!entering)return;
  const front=r.forward>.1,lead=Math.abs(r.side)>.11?Math.sign(r.side):front?1:-1;
  const direction=Math.atan2(front?r.side:-r.side,front?r.forward:-r.forward);
  const yaw=direction*(1-smooth(.41,1.31,t));
  const facing=yaw*smooth(.09,.894,tilt);
  const kneeYaw=yaw*smooth(.005,.51,tilt);
  const settle=smooth(.01,.32,r.down||0);
  const twist=-direction*(1-.23*smooth(.44,.94,tilt)-.17*settle)*(1-smooth(0,.49,t));
  const hip=index.get('pelvis'),root=bones[hip].parent;
  const result={q:bones.map(b=>b.q),pelvis:null};
  const fit=limbFit(rig,result);
  const rest=(i,q)=>result.q[i]=qmul(qinv(fit.frame(bones[i].parent).q),qmul(q,world[i].q));
  const [height,z,hips,chest,head]=track(t,front?frontBody:backBody);
  const load=smooth(.175,.487,t)*(1-smooth(.487,.92,t));
  const balance=(front?-.072:-.37)*lead*load;
  const rock=(r.rock||0)*.39*(front?1:-1);
  const spine=(angle,lean=balance)=>mul(turn(yaw),pitch(angle*tilt),turn(twist),roll(lean+rock));
  const travel=z*smooth(.05,.89,tilt);
  const shift=.032*lead*load;
  const centre=rotate(yaw,shift,height+(.9-height)*(1-smooth(.05,.96,tilt)),travel).multiplyScalar(s);
  result.pelvis=qrot(qinv(world[root].q),centre.toArray());
  rest(hip,spine(hips,balance*.32));
  rest(index.get('spine_01'),spine(mix(hips,chest,.36)));
  rest(index.get('spine_02'),spine(mix(hips,chest,.76)));
  rest(index.get('spine_03'),spine(chest));
  rest(index.get('neck_01'),spine(mix(chest,head,.65),balance*.57));
  const glance=lead*(front?.81:.26)*(1-smooth(.03,.52,t));
  rest(index.get('Head'),qmul(spine(head,balance*.32),turn(glance)));

  const blend=entering*(1-release);
  if(blend!==1){
    for(let i=0;i<3;i++)result.pelvis[i]=mix(pose.pelvis[i],result.pelvis[i],smooth(0,.124,tilt)*(1-release));
    for(let i=0;i<bones.length;i++)result.q[i]=qslerp(pose.q[i],result.q[i],blend);
  }
  const heightOf=name=>fit.frame(index.get(name)).p.y;
  const low=Math.min(heightOf('Head')-.129*s,heightOf('pelvis')-(front?.162:.135)*s,
    heightOf('upperarm_l')-.095*s,heightOf('upperarm_r')-.095*s,
    heightOf('thigh_l')-.101*s,heightOf('thigh_r')-.101*s);
  if(low<0){
    const lift=qrot(qinv(world[root].q),[0,-low,0]);
    for(let i=0;i<3;i++)result.pelvis[i]+=lift[i];
  }

  for(const sign of [1,-1]){
    const side=sign>0?'_l':'_r',first=sign===lead;
    const [x,forward,angle,clearance,out]=track(t,front?
      first?strideFront:kneeFront:first?strideBack:kneeBack);
    const shoe=rotate(yaw,x*sign,clearance,forward).multiplyScalar(s);
    shoe.y+=sole(rig,angle);
    const foot=index.get('foot'+side),shin=index.get('calf'+side),leg=index.get('thigh'+side);
    const rollIn=smooth(.055,.9,tilt);
    const inclined=angle*rollIn;
    const footQ=mul(turn((yaw+out*sign)*rollIn),pitch(inclined),bind[foot].q);
    const lag=(1-settle)*(1-smooth(0,.2,t));
    const before=free.frame(foot);
    shoe.lerp(before.p,1-blend*(1-.13*lag));
    const ground=sole(rig,inclined)-(r.clearance||0);
    // While the hips fold, the free pose pulls both knees up. Keep a
    // trailing shoe on its actual sole until the palms or hips can carry
    // the weight. In flight the ankle stays relative to the moving root.
    const plant=first && !t && !r.roll ? 1-smooth(.652,.948,tilt) : 0;
    shoe.y=Math.max(ground,mix(shoe.y,sole(rig,inclined),plant));
    const kneel=front?(1-smooth(.27,first?.652:1.015,t)):0;
    const sit=front?0:1-smooth(.15,.78,t);
    const pole=rotate(kneeYaw,sign*(.092+smooth(.01,.48,tilt)*(.052+.42*kneel+.25*sit)),rollIn*(sit-.21*kneel),1-.69*sit*rollIn);
    rest(leg,mul(turn(facing),pitch((kneel*72-sit*77)*rollIn)));
    const start=fit.frame(leg).p;
    fit.solve(leg,shin,foot,shoe,footQ,aboveFloor(pole,start,shoe,
      Math.hypot(...bones[shin].t),Math.hypot(...bones[foot].t),s*.083));
    kneeHinge(rig,result,fit,leg,shin,foot);

    const at=front && first?t+smooth(.2,.614,t)*.158:t;
    const [w,h,d,down,away]=track(at,front?prone:first?reach:supine);
    const palm=rotate(yaw,w*sign,h,d+(front?.14*lag:0)).multiplyScalar(s);
    const arm=index.get('upperarm'+side),elbow=index.get('lowerarm'+side),hand=index.get('hand'+side);
    const catchHand=smooth(.026,(front?.745:.95)+(first?-.028:.025),tilt)*(1-release);
    const wrist=free.frame(hand);
    const armLag=1-catchHand*(1-.23*lag);
    const handQ=qslerp(release?wrist.q:state.support[hand],mul(turn(yaw+sign*away),pitch(down),turn(-sign*Math.PI/2),world[hand].q),catchHand);
    palm.x=mix(palm.x,wrist.p.x,armLag);
    palm.z=mix(palm.z,wrist.p.z,armLag);
    // Let the forearm hang until it swings out to take the load. An
    // abrupt sideways turn would pull the trailing hand into the ribs.
    const swing=smooth(.025,.193,tilt)*(1-smooth(.21,.66,tilt));
    palm.x+=sign*.046*swing*s;
    const slope=qrot(qmul(handQ,qinv(world[hand].q)),[sign*.19,0,0])[1];
    palm.y=Math.max((.034-Math.min(0,slope))*s-(r.clearance||0),mix(wrist.p.y-.143*s*swing,palm.y,catchHand));
    rest(arm,mul(turn(facing),roll(-sign*.91)));
    const elbowOut=rotate(facing,sign*(1-.6*smooth(.34,1,t)),front?-.38:-.62,-.873);
    fit.solve(arm,elbow,hand,palm,handQ,aboveFloor(elbowOut,fit.frame(arm).p,palm,
      Math.hypot(...bones[elbow].t),Math.hypot(...bones[hand].t),s*.058));
    fit.pronate(elbow,hand,.69);
    // Open the thumb out of its relaxed curl before the palm takes weight.
    const thumb=index.get('thumb_01'+side);
    const flat=smooth(.15,.65,tilt)*(1-smooth(front?.51:.55,.83,at));
    if(flat && thumb!=null)result.q[thumb]=qslerp(result.q[thumb],
      mul(qinv(world[hand].q),roll(sign*.248),world[thumb].q),flat);
  }
  for(let i=0;i<3;i++)pose.pelvis[i]=result.pelvis[i];
  // Unmoved fingers still reference the bind rotations. Copy back into
  // the renderer’s reusable pose without exposing the skeleton to writes.
  for(let i=0;i<bones.length;i++)for(let j=0;j<4;j++)pose.q[i][j]=result.q[i][j];
}
