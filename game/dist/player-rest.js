import {Vector3} from './vendor/three.module.min.js';
import {qrot,qinv,qmul} from './body.js';
import {limbFit} from './limb-fit.js';
import {wrist,reachHand} from './hand-contact.js';
import {turn} from './standing-reach.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
// A support plane near each front pocket. Measure the outside of the
// actual clothes as well as the body underneath, ignoring sleeves. Store
// the result in the belt's rest frame so it moves with the pelvis.
const outward=.825,front=Math.sqrt(1-outward*outward);
export function hipClearance({pieces,rig}){
  const {index,stride,bind,bones}=rig;
  const waist=bind[index.get('pelvis')].p;
  const nearWaist=bones.map(b=>/^(pelvis|spine_|thigh_)/.test(b.name));
  const distance={l:0,r:0};
  for(const piece of pieces){
    if(!['garment','suit','uniform','skin'].includes(piece.kind))continue;
    const {position,skinIndex}=piece;
    for(let i=0,j=0;i<position.length;i+=3,j+=4){
      const y=(position[i+1]-waist[1])/stride;
      if(y<-.086 || y>.094 || !nearWaist[skinIndex[j]])continue;
      const x=(position[i]-waist[0])/stride,z=(position[i+2]-waist[2])/stride;
      if(z<.012 || Math.abs(front*Math.abs(x)-outward*z)>.063)continue;
      const side=x<0?'r':'l';
      distance[side]=Math.max(distance[side],outward*Math.abs(x)+front*z);
    }
  }
  return distance;
}
const hips={
  l:wrist([-outward,0,-front],[-.163,-1,.199]),
  r:wrist([-outward,0,front],[.163,-1,.199]),
};

// Keep the last two contacts through each transfer of weight. The ankle
// rotations include shoe fitting, slope and any remaining brake step.
function balance(rig,pose,chain,load,bend,weight){
  const {index,stride}=rig;
  const contacts=['_l','_r'].map((side,i)=>{
    const leg=index.get('thigh'+side),knee=index.get('calf'+side),ankle=index.get('foot'+side);
    const heel=chain.frame(ankle);
    const pole=new Vector3(i?-.126:.126,0,1);
    // Blend the knee too. An abrupt resumption of a stride may already
    // be turning the knee inward or extending one leg behind the hips.
    if(weight<.99){
      const thigh=chain.frame(leg).p;
      const axis=heel.p.clone().sub(thigh).normalize();
      const bend=chain.frame(knee).p.sub(thigh);
      bend.addScaledVector(axis,-bend.dot(axis));
      if(bend.lengthSq()>.00001)pole.lerp(bend.normalize(),1-weight);
    }
    return {leg,knee,ankle,heel,pole};
  });
  const root=rig.world[rig.bones[index.get('pelvis')].parent];
  const shift=qrot(qinv(root.q),[load*stride,-bend*stride,0]);
  for(let i=0;i<3;i++)pose.pelvis[i]+=shift[i];
  turn(rig,pose,chain,'pelvis',Z,load*.781);
  for(const {leg,knee,ankle,heel,pole} of contacts){
    chain.solve(leg,knee,ankle,heel.p,heel.q,pole);
  }
  turn(rig,pose,chain,'spine_01',Z,-load*.944);
  turn(rig,pose,chain,'spine_03',Z,load*.766);
  turn(rig,pose,chain,'neck_01',Z,-load*.751);
}

// The fingers come to rest against the front of a hip. During the reach
// give the cuff clearance around the waistband, then let the elbow settle.
export function hookPocket(rig,pose,chain,side,amount,breath){
  const sign=side==='l'?1:-1;
  const belt=rig.index.get('pelvis'),origin=chain.frame(belt);
  const rotation=qmul(origin.q,qinv((rig.bind||rig.world)[belt].q));
  const arc=Math.sin(Math.PI*amount);
  const radius=(rig.hipClearance?.[side]||.182)+.034+.058*arc;
  const local=[sign*radius*outward,.006+.057*arc+.004*breath,radius*front+.028*arc];
  const goal=origin.p.addScaledVector(new Vector3(...qrot(rotation,local)),rig.stride);
  reachHand(rig,pose,chain,side,'support',qmul(rotation,hips[side]),goal,{amount,
    offset:[0,.082*rig.scale,0],pole:new Vector3(.619*sign,-.372,-1),bendLimit:.588});
}

// Let the player's last movement inform the next stop. This state is
// cosmetic and changes neither stamina nor the timing of any input.
export function settlePlayer(memory,rig,pose,dt,speed,busy){
  const r=memory.rest??={still:0,wind:0,phase:0,weight:0,elapsed:0,pocket:0,side:1};
  const running=smooth((speed-2.36)/4.84);
  const effort=1-Math.exp(-dt*(running>r.wind?.741:.213));
  r.wind+=(running-r.wind)*effort;
  r.phase+=(1.76+2.39*r.wind)*dt;
  if(speed<.168)r.still+=dt;
  else r.still=0;
  const age=r.still;
  const approach=smooth((age-.445)/.652);
  const ease=1-Math.exp(-dt*(age>0?14.86:16.14));
  r.weight+=(approach-r.weight)*ease;
  if(age)r.elapsed+=dt;
  if(r.weight<.009 && !age){
    if(r.elapsed>1.77)r.side*=-1;
    r.pocket=r.elapsed=r.weight=0;
    r.skipped=-1;
    return;
  }
  if(!r.weight)return;
  const chain=limbFit(rig,pose);
  const breath=Math.sin(r.phase)+.161*Math.sin(r.phase*2-.492);
  // A long stop includes distinct transfers, with a still interval on
  // each side. No fixed period shared with the capture's breathing loop.
  const phase=r.elapsed+.396*Math.sin(.945*r.elapsed-.822);
  const side=r.side*Math.tanh(Math.sin(phase*.676-.207)*3.61);
  const shift=r.weight*(.041*side-.017+.0038*Math.sin(2.1*age));
  const tired=r.wind*r.weight;
  balance(rig,pose,chain,shift,r.weight*(.009+.006*Math.abs(side)+.0035*breath),r.weight);
  const lift=r.weight*(.012+.039*r.wind)*breath;
  turn(rig,pose,chain,'spine_01',X,tired*.147);
  turn(rig,pose,chain,'spine_02',X,tired*.089-lift);
  turn(rig,pose,chain,'spine_03',Y,shift*1.38);
  turn(rig,pose,chain,'neck_01',X,-tired*.113+.49*lift);
  for(const sign of [1,-1]){
    const suffix=sign>0?'_l':'_r';
    turn(rig,pose,chain,'clavicle'+suffix,Z,sign*(lift-.049*tired-.019*r.weight));
    turn(rig,pose,chain,'upperarm'+suffix,X,-.109*tired+lift*1.46+shift*sign+.044*r.weight);
    turn(rig,pose,chain,'lowerarm'+suffix,X,-.121*r.weight+.068*tired-lift*.863);
  }

  const period=8.671,clock=phase+.736*Math.sin(.368*phase-.61)*smooth((phase-5.8)/4.5);
  const cycle=Math.floor(clock/period),beat=clock-cycle*period;
  const reach=smooth((beat-2.664)/.79)*(1-smooth((beat-4.46+.343*Math.sin(cycle*3.915))/.693));
  // A conversation, pass or first step cancels the gesture. Finish
  // withdrawing the arm before considering another reach.
  if(reach && (busy || !age))r.skipped=cycle;
  const free=!busy && age>.6 && r.skipped!==cycle && cycle%5!==2;
  r.pocket=free?Math.min(reach,r.pocket+dt*3.1):Math.max(0,r.pocket-dt*4.93);
  if(r.pocket>.003){
    const left=(cycle%2===0)===(r.side===1);
    hookPocket(rig,pose,chain,left?'l':'r',r.pocket,breath);
  }
}
