// A chair is a support, not a loop. Derive the quieter moments from a
// visitor's own clock and the food service, never from the current shot.
import {stepDepth} from './seating.js';
import {Vector3} from './vendor/three.module.min.js';
import {qaxis,qmul,qslerp} from './body.js';
import {fingerPose} from './hand-poses.js';
import {limbFit} from './limb-fit.js';
import {turn} from './standing-reach.js';
import {sipElapsed} from './service-timing.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const {sin,cos}=Math;
const offset={bench:0,booth:.035,chair:.159,stool:.193};
const clamp=(n,max)=>Math.min(max,Math.max(-max,n));

export function fitStoolStep(rig,pose,scale,weight,support){
  if(weight<=.55)return;
  const chain=limbFit(rig,pose),t=Math.min(1,(weight-.55)/.45),blend=t*t*(3-2*t);
  for(const side of ['l','r']){
    const bone=id=>rig.index.get(id+'_'+side);
    const foot=bone('foot'),sign=side==='l'?1:-1;
    const ankle=chain.frame(foot),toe=chain.frame(bone('ball'));
    // The front part of each sole sits across the rung, with room for
    // a pair of shoes between the uprights. Keep the recorded toe-out.
    const reach=(toe.p.z-ankle.p.z)*(sign>0?.49:.36);
    const sole=Math.max((rig.bind||rig.world)[foot].p[1]+(rig.soleHeight||0),rig.shoeRoll?.[12]||0);
    ankle.p.y+=(support+sole-ankle.p.y)*blend;
    ankle.p.z+=(stepDepth/scale-reach-ankle.p.z)*blend;
    ankle.p.x+=(sign*(sign>0?.128:.138)/scale-ankle.p.x)*blend;
    const thigh=bone('thigh'),calf=bone('calf');
    const hip=chain.frame(thigh).p;
    const bend=chain.frame(calf).p.sub(hip).normalize().lerp(new Vector3(.18*sign,0,1),blend);
    chain.solve(thigh,calf,foot,ankle.p,ankle.q,bend);
  }
}

// Time between sitting down and the next task, including customers who
// left the phone in their pocket. A carried drink never gets put on a lap.
export function seatedRest(actor,time,distance,phone,company){
  const {seat,spot,visit,tableGlass:cup,look,busTrip}=actor;
  if(!seat || seat.leaving || (seat.weight??1)<1 || seat.bed || actor.rising ||
    actor.escape || actor.gone || actor.player || actor.reaction || actor.suspendCarry ||
    actor.onPhone || (actor.contactActor || actor.onTransport) && !busTrip || actor.busPassenger ||
    actor.talkingTo || actor.serviceOwner || actor.piano || actor.manicure || actor.reading ||
    actor.replicaHaircut || actor.carry && !cup || spot?.recital || spot?.treadmill ||
    spot?.station || spot?.fixture?.spa || !look)return;
  let amount=ease((10-distance)/2);
  if(visit){
    if(visit.interrupted || visit.bailed || !visit.recess)return;
    const now=visit.view.lastServiceTime;
    amount*=ease(Math.min((now-visit.recess.start)/.72,(visit.recess.end-now)/.56));
  }else if(actor.patioStop){
    const {age,duration,sip=0}=actor.patioStop;
    amount*=ease((age-sip)/.65)*ease((duration-age-sip)/.58);
  }else if(cup){
    if(cup.timed)return;
    const elapsed=sipElapsed(cup,time);
    amount*=ease(Math.min((elapsed-cup.duration)/.72,(cup.interval-elapsed)/.57));
  }else if(busTrip){
    amount*=ease(busTrip.age/.64)*ease((busTrip.remaining+.33)/.84);
  }else if(!actor.subway && !spot)return;
  if(phone)amount*=1-phone.lift;
  if(company)amount*=1-ease((company.lean||0)/.31);
  if(!(amount>0))return;

  // Each person favours one side and a different angle of the back.
  // Shoulders turn just after a glance and return a little later too.
  const id=Math.round(look.height*1e7)+13133*(look.member||0);
  const n=Math.imul(id^(id>>>16),0x7feb352d)>>>0;
  const style=(n&1023)/1023,phase=(n>>>10&1023)/1023,side=(n>>>20&1)?1:-1;
  const period=10+phase*7.83,cycle=time/period+n/4294967296;
  const age=(cycle-Math.floor(cycle))*period;
  const pulse=t=>ease(t/.53)*ease((2.38+1.6*style-t)/.76);
  const lookUp=pulse(age),follow=pulse(age-.25);
  const street=cup?.street || visit?.room;
  let aim=side*(.46+.32*phase);
  const scene=Math.floor(cycle)+id;
  let down=false;
  if(scene%4===1){
    // A look into the cup or at the hands resting together.
    down=true;
    aim=cup?angleTo(actor,cup)*.68:.06*side;
  }else if(scene%4!==0 && Number.isFinite(street?.x)){
    aim=clamp(angleTo(actor,street),1.03);
  }else if(scene%4===0)aim=-aim;
  const breath=sin(time*(1.04+.57*style)+phase*6.28);
  const shift=sin(time*(.38+.16*phase)+style*6.28);
  const lounge=seat.seatKind==='lounge';
  const pitch=lounge?.04+.18*style:-.38+.29*style;
  const baseline=offset[seat.seatKind]||0;
  const forward=pitch+baseline+.067*shift+.013*breath+follow*(down?.09:.048);
  const bank=(seat.seatKind==='bench'?.06:0)+.055*side+.062*shift;
  return {amount,forward,bank,twist:.29*follow*aim+.036*side,
    yaw:lookUp*aim*.73,pitch:lookUp*(down?.39:-.089),lookUp};
}

function angleTo(actor,target){
  const dx=target.x-actor.x,dz=target.z-actor.z,a=actor.heading;
  return Math.atan2(dx*cos(a)-dz*sin(a),dx*sin(a)+dz*cos(a));
}

// Work above the pelvis. Fit the hands afterwards so neither a shoulder
// shift nor a deep breath can pull the palms away from the thighs.
export function fitSeatedRest(rig,pose,rest){
  const {amount,forward,bank,twist}=rest,chain=limbFit(rig,pose);
  turn(rig,pose,chain,'spine_01',X,forward*.7*amount);
  turn(rig,pose,chain,'spine_02',X,forward*.3*amount);
  turn(rig,pose,chain,'spine_02',Z,bank*amount);
  turn(rig,pose,chain,'spine_03',Y,twist*amount);
  turn(rig,pose,chain,'neck_01',Z,-.62*bank*amount);
  turn(rig,pose,chain,'neck_01',X,-.87*forward*amount);
  turn(rig,pose,chain,'Head',Y,-.188*amount);
}

// The recorded sitting poses put the hands at a fixed height. The thigh
// slopes up for a tall sitter and down for a shorter one, so target the
// moving leg after the feet are planted. Approach the lap as weight
// settles. Leave the carrying hand to its own object and finger fit.
export function restOnLap(rig,pose,occupied,amount=1,chain=limbFit(rig,pose)){
  if(!(amount>0))return;
  const {tableScale}=pose;
  // A short jacket ends under the wrist. Slide out to the flatter cloth
  // beyond its hem. A knee-length coat supports the whole open palm.
  const {lap=0,upperThigh=lap,kneeCloth=lap}=rig.armSpace||{};
  const lift=Math.max(0,lap-.117*rig.stride);
  const short=Math.max(0,Math.min(.054,(upperThigh-lap)/rig.stride-.022));
  const drop=Math.max(0,Math.min(.078,(lap-kneeCloth)/rig.stride-.03));
  for(const side of ['l','r']){
    if(side===occupied)continue;
    const index=name=>rig.index.get(name+'_'+side),sign=side==='l'?1:-1;
    const shoulder=index('upperarm'),elbow=index('lowerarm'),wrist=index('hand');
    const hip=chain.frame(index('thigh')).p,knee=chain.frame(index('calf')).p;
    const rise=Math.atan2(knee.y-hip.y,knee.z-hip.z);
    const target=hip.lerp(knee,(sign===1?.531:.449)+lift*.72-drop*1.65+short*1.63);
    target.x+=sign*.026;
    target.y+=.135*rig.stride+lift+short*.54;
    // On a low chair a tall guest's knees slope upwards. Turn the
    // resting hand a little across the lap to clear the table apron.
    const tuck=tableScale?ease((target.y*tableScale-.167)/.064):0;
    target.z-=.081*tuck;
    target.y-=.081*tuck*Math.sin(rise);
    target.x+=sign*.041*tuck;
    const high=tableScale?ease((target.y*tableScale-.226)/.038):0;
    const flat=qmul(qaxis(Z,-sign*Math.PI/2),qaxis(X,Math.PI/2));
    const palm=qmul(qaxis(X,.117-rise+drop*.73+short*4.65),qmul(qaxis(Y,-sign*(.187+.506*tuck+.326*high)),flat));
    const prior=amount<1?[shoulder,elbow,wrist].map(i=>[i,pose.q[i]]):null;
    chain.solve(shoulder,elbow,wrist,target,palm,new Vector3(sign*.39,-.83,-.71));
    chain.pronate(elbow,wrist,.7);
    if(prior)for(const [i,q] of prior)pose.q[i]=qslerp(q,pose.q[i],amount);
    for(const [i,q] of fingerPose(rig,'support',side))pose.q[i]=qslerp(pose.q[i],q,amount);
  }
}
