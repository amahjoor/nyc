import {Vector3} from './vendor/three.module.min.js';
import {qaxis,qinv,qmul} from './body.js';
import {gripOffsetFor} from './body-motion.js';
import {limbFit} from './limb-fit.js';
import {reachHand,wrist} from './hand-contact.js';
import {rimGrip} from './cup-handle.js';
import {rememberGrip} from './spill-motion.js';
import {coffeeVessel} from './drink-motion.js';

const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
const left=[.5,.5,.5,.5],right=wrist([0,-1,0],[.62,0,.79]);

function incline(rig,pose,chain,bone,radians){
  const i=rig.index.get(bone),q=chain.frame(rig.bones[i].parent).q;
  pose.q[i]=qmul(qmul(qinv(q),qaxis([1,0,0],radians)),qmul(q,pose.q[i]));
}

// The left palm takes the weight. Reach with the right, slide under
// the lip, lift over the previous dish and let go. The last glass
// stays in that hand for the walk back. Props use real metres, hands
// use the actor's scaled skeleton, and table marks are world points.
export function fitClearing(rig,pose,batch,task,matrix,props){
  const scale=new Vector3().setFromMatrixScale(matrix).x;
  const heading=Math.atan2(matrix.elements[8],matrix.elements[10]);
  const target=task?.delivery || task?.glass;
  const t=target?1-task.time/target.duration:0;
  const take=ease((t-.23)/.58),bend=ease(t/.243)*(1-ease((t-.34)/.355));
  const chain=limbFit(rig,pose),s=rig.stride||1;
  const start=target && new Vector3(target.x,target.y,target.z).applyMatrix4(matrix.clone().invert());
  if(start){
    const reach=ease((start.z-.46)/.398);
    incline(rig,pose,chain,'spine_01',bend*(.36+.423*reach));
    incline(rig,pose,chain,'neck_01',(.17-.125*reach)*bend);
  }
  const shoulder=chain.frame(rig.index.get('upperarm_l'));
  const support=shoulder.p.clone();
  support.x=(.214+.132*bend)*s;
  support.y-=(.173-.05*bend)*s;
  support.z=(.39+.068*bend)*s;
  const offset=gripOffsetFor(rig,'tray');
  const palm=reachHand(rig,pose,chain,'l','platter',left,support,{offset,pole:new Vector3(.37,-1,-.33)});
  const origin=palm.actual;
  if(batch.tray){
    const point=origin.clone().applyMatrix4(matrix);
    rememberGrip(batch,point,heading);
    props.add('serviceTray',point,heading);
  }
  const count=Math.min(batch.entries.length,batch.index+(target?1:0));
  for(let i=0;i<count;i++){
    const entry=batch.entries[i],active=i===batch.index;
    const vessel=entry.cup && coffeeVessel(entry.key);
    const grip=vessel?vessel.height*vessel.grip:0;
    const base=entry.right?new Vector3(-.226,1.02,.32).multiplyScalar(s):
      origin.clone().add(new Vector3(entry.x,entry.y+(batch.tray?.013:0),entry.z).divideScalar(scale));
    let angle=heading;
    if(active){
      base.lerp(start,1-take);
      // Keep the rim above the stack until the last few centimetres.
      base.y+=(entry.right?.072:.15)*Math.sin(Math.PI*take)/scale;
      const yaw=target.heading-heading;
      angle+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*(1-take);
    }
    if(active || entry.right){
      const amount=active?ease(t/.223)*(entry.right?1:1-ease((t-.79)/.21)):1;
      if(vessel){
        const hand=rimGrip(rig,'r',vessel.radius,scale);
        const mark=base.clone();mark.y+=vessel.height/scale;
        const contact=reachHand(rig,pose,chain,'r','ball',hand.q,mark,{...hand,amount});
        if(contact && entry.right)base.addScaledVector(contact.actual.sub(mark),active?take:1);
      }else{
        const mark=base.clone().add(new Vector3(-.062,.02,-.051).divideScalar(scale));
        reachHand(rig,pose,chain,'r','platter',right,mark,{offset:[-.023,.095,0],amount});
      }
    }
    const point=base.applyMatrix4(matrix);
    rememberGrip(entry,point,angle);
    point.y+=grip;
    const whole=vessel && (vessel.sideDish||vessel.saucer||vessel.bottle);
    props.add(whole?'set-'+entry.key:entry.key,point,angle);
  }
}
