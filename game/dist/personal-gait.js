import { Vector3 } from './vendor/three.module.min.js';
import { qinv, qmul, qrot, qaxis } from './body.js';
import { clearStride } from './arm-swing.js';
import { limbFit } from './limb-fit.js';
import { shortStride } from './pedestrian-balance.js';
import { walkingPace } from './body-motion.js';
import { runningStep, JOG_PACE, SPRINT_PACE } from './running-motion.js';

const X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
const smooth=t=>t*t*(3-2*t);
const cycle=t=>t-Math.floor(t);

// The foot must already be sweeping back at road speed as it lands.
// Transfer the weight from heel to toe, push off, then clear the paving.
// Keep the knee folded a little longer for someone who picks up their feet.
function walkingStep(t,travel,gait,load=0){
  const duty=.567-.089*load, swing=Math.max(0,t-duty)/(1-duty);
  const heel=.175+.034*gait.lift, toe=.561+.055*gait.lift;
  const pitch=t<.119?-heel*(1-smooth(t/.119)):
    t<.387?0:t<=duty?toe*smooth((t-.387)/(duty-.387)):
    toe-(toe+heel)*smooth(Math.min(1,swing*1.17));
  const lift=(.047+.018*gait.lift)*Math.sin(Math.PI*swing)*(.965+.261*Math.sin(2*Math.PI*swing));
  const back=travel*(.242-.045*load-t+smooth(swing));
  // Roll the ankle forward about the planted edge of the sole.
  const z=back+.089*Math.sin(pitch)+(pitch<0?-.055:.145)*(1-Math.cos(pitch));
  return {z,lift,pitch};
}

// Rest a hand along a front pocket, or hold the opposite wrist loosely.
// Measure from the fitted belt line, so the hands keep their relationships
// as the shoulders breathe or the character leans onto the other leg.
export function restingHands(rig,pose,fit,breath){
  const {index,gait:g}=rig;
  if(g.rest==='loose')return;
  const s=rig.stride, belt=fit.frame(index.get('pelvis')).p;
  for(const sign of [1,-1]){
    const free=sign!==g.side;
    if(free && g.rest==='hip')continue;
    const side=sign===1?'l':'r', upper=index.get('upperarm_'+side);
    const lower=index.get('lowerarm_'+side),hand=index.get('hand_'+side);
    let offset,aim,pole;
    if(g.rest==='hip'){
      offset=new Vector3(sign*(.172+rig.spread),.065+.044*g.elbow,.122);
      aim=qmul(qaxis(Z,-sign*.32),fit.frame(hand).q);
      pole=new Vector3(sign*.64,-.44,-1);
    }else{
      offset=new Vector3(sign*(free ? .049:.065),free ? .043:.056,free ? .21:.27);
      aim=qmul(qaxis(Z,-sign*(free ? .56:.89)),fit.frame(hand).q);
      pole=new Vector3(sign*.72,-1,-.32);
    }
    offset.y+=breath*.004;
    fit.solve(upper,lower,hand,belt.clone().addScaledVector(offset,s),aim,pole);
    fit.pronate(lower,hand);
  }
}

export function shoeHeight(rig,pitch){
  const table=rig.shoeRoll;
  if(!table)return rig.bind[rig.index.get('foot_l')].p[1]+(rig.soleHeight||0)+
    rig.stride*Math.max(-.048*Math.sin(pitch),.15*Math.sin(pitch)+.085*(Math.cos(pitch)-1));
  const u=12+pitch*24/Math.PI,i=Math.floor(u);
  return table[i]+(table[i+1]-table[i])*(u-i);
}

// Fit each actual combination of shin, boot and stride length. The fixed
// point on the pavement is defined by the *actor's* distance travelled,
// independently of the capture skeleton's leg length.
export function walkingBody(rig,pose,clip,time,holding,turn,limp=0) {
  const {index,bones,gait:g,bind,world}=rig;
  const walk=clip.id==='walk',sprint=clip.id==='sprint';
  const phase=cycle(time/clip.seconds),theta=2*Math.PI*phase;
  const size=rig.height/1.76, pace=walk?walkingPace(g):(sprint?SPRINT_PACE:JOG_PACE)*g.run;
  // Positive favours the left shoe. Shorten that support phase and land
  // the other heel earlier. The sole still travels at the walker's speed.
  const travel=pace*clip.seconds*shortStride(limp);
  const weight=Math.sin(theta-.31);
  const pelvis=index.get('pelvis'), root=world[bones[pelvis].parent].q;
  function shift(x,y,z){
    const d=qrot(qinv(root),[x,y,z]);
    for(let j=0;j<3;j++)pose.pelvis[j]+=d[j];
  }
  // The advancing hip leads, the upper torso turns back. The head
  // counter-rotates so the line of sight stays near the road ahead.
  const lead=Math.cos(theta-.16)*(walk ? .158:.17);
  const swing=Math.cos(theta+.17*g.lag);
  turn('pelvis',Y,-lead);
  turn('spine_01',Y,lead);
  turn('spine_02',Y,(walk ? .059:.081)*swing*g.swing);
  turn('spine_03',Z,(walk ? .031:.055)*weight*g.roll);
  turn('neck_01',Z,-.025*weight*g.roll);
  const lean=(walk ? .084:.095)*g.lean-(walk ? .042:.008);
  turn('spine_02',X,lean);
  turn('neck_01',X,-.72*lean);
  turn('Head',Y,-.049*g.swing*swing+.035*g.gaze);
  const rise=Math.cos(2*theta-(walk ? .59:sprint?1.14:1.52));
  const fit=limbFit(rig,pose);
  if(walk){
    const reach=(travel-1.41)*.121;
    const down=(.037+reach+(.022+.005*g.lift)*rise)*size;
    for(let k=0;k<3;k++)pose.pelvis[k]=bones[pelvis].t[k];
    shift((.026+.011*g.roll)*size*weight,(rig.soleHeight||0)-down,0);
    if(limp){
      const press=Math.abs(limp)*(.5+.5*Math.sign(limp)*Math.sin(theta+.22))**2;
      shift(-limp*.032*size,-(.009*Math.abs(limp)+press*.058)*size,0);
      turn('spine_01',X,.148*Math.abs(limp)+.083*press);
      turn('spine_03',Z,limp*(.087+.13*press));
      turn('neck_01',X,-.056*Math.abs(limp));
      turn('neck_01',Z,-.068*limp);
    }
  }else{
    // Flex through foot strike. A longer stride needs more knee travel.
    const compression=(.058+.055*(g.run-.956))+(sprint ? .056:.047)*Math.cos(2*theta-(sprint ? .914:1.094));
    const y=world[pelvis].p[1]+(rig.soleHeight||0)-compression*size;
    shift(.009*g.roll*weight*size,y-fit.frame(pelvis).p.y,0);
  }

  const goals=[];
  let drop=0;
  for(const sign of [1,-1]){
    const side=sign>0?'l':'r', t=cycle(phase+(sign>0?0:.5+.089*limp));
    const thigh=index.get('thigh_'+side),calf=index.get('calf_'+side),foot=index.get('foot_'+side);
    let {pitch,lift,z}=walk?walkingStep(t,travel,g,sign*limp):runningStep(t,sprint,travel);
    if(limp*sign>0)lift*=1-.53*Math.abs(limp);
    const air=walk?Math.sin(Math.PI*Math.max(0,t-.567)/.433):lift/(sprint ? .365:.225);
    // In a long skirt the foot recovers low. Reduce the heel kick
    // during flight without shortening the ground contact or slowing it.
    if(rig.drape && !walk){
      const gather=smooth(Math.min(1,air*1.46));
      lift*=1-(sprint ? .61:.47)*gather;
      pitch*=1-.284*gather;
    }
    const height=shoeHeight(rig,pitch)+lift*size*(walk?1:1+.219*g.lift);
    const width=(walk ? .086:.062)+.023*g.track+(.017+.008*g.roll)*air;
    const goal=new Vector3(sign*width*size,height,z*size);
    const yaw=sign*g.turnout*(walk?1:.49);
    const angle=qmul(qmul(qaxis(Y,yaw),qaxis(X,pitch)),bind[foot].q);
    const hip=fit.frame(thigh).p;
    const length=Math.hypot(...bones[calf].t)+Math.hypot(...bones[foot].t)-.002;
    const limit=goal.y+Math.sqrt(Math.max(0,length**2-(hip.x-goal.x)**2-(hip.z-goal.z)**2));
    // During flight shorten the reach of the free leg, without ever
    // dragging the hips down behind the leading heel.
    const delta=hip.y-limit;
    const excess=(delta+Math.hypot(delta,.009*size))*.5;
    const riseToReach=excess*smooth(Math.min(1,air*(walk?6:18)));
    goal.y+=riseToReach;
    drop=Math.max(drop,excess-riseToReach);
    goals.push({thigh,calf,foot,goal,angle,yaw,sign,side});
  }
  if(drop)shift(0,-drop,0);
  for(const {thigh,calf,foot,goal,angle,yaw,sign,side} of goals){
    fit.solve(thigh,calf,foot,goal,angle,new Vector3(sign*.077+yaw*.75,0,1));
    // The fitted shoe rolls about its toe. The capture's toe bones
    // would flex the sole up again, most visibly with a thick outsole.
    const ball=index.get('ball_'+side);
    pose.q[ball]=bones[ball].q.slice();
    if(holding && sign>0)continue;
    const lag=sign*Math.sin(theta)*.107*g.lag;
    const arc=sign*swing*g.swing*(walk ? .149:.197);
    const bend=(g.elbow-.35)*(walk ? .32:.42)+.044*sign*g.side;
    turn('upperarm_'+side,X,arc+lag+.53*bend-lean*.76+(walk ? .077:0));
    turn('lowerarm_'+side,X,-bend-.041*sign*weight);
    turn('upperarm_'+side,Z,sign*(.071*g.loose-.036));
    turn('hand_'+side,Y,sign*(g.loose-.5)*.29);
    if(limp){
      const brace=sign*limp>0;
      turn('upperarm_'+side,Z,sign*Math.abs(limp)*(brace?.062:.295));
      turn('upperarm_'+side,X,-.079*Math.abs(limp));
      turn('lowerarm_'+side,X,-Math.abs(limp)*(brace?.69:.32));
    }
    clearStride(rig,pose,fit,side);
  }
  return pose;
}
