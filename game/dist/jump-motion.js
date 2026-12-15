// A jump starts from a particular step. Keep the same lead foot through
// the apex and put the gait back at heel strike on the frame of contact.
// Height comes entirely from the simulation, including landings on cars.
import {Vector3,Quaternion} from './vendor/three.module.min.js';
import {qaxis,qinv,qrot,qmul,qslerp} from './body.js';
import {GRAVITY,JUMP_SPEED} from './character-physics.js';
import {limbFit} from './limb-fit.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
function ease(a,b,x){
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
}

export function jumpStep(previous,s,dt,stride){
  if(!s.jump || s.sliding || s.impact>9)return null;
  if(s.grounded!==false){
    if(!previous)return null;
    previous.since=previous.since<0?(s.landingAge??0):previous.since+dt;
    previous.remaining=0;
    if(previous.impact==null){
      previous.impact=Math.max(previous.fall,s.impact||0);
    }
    return previous.since<.40?previous:null;
  }
  const vy=s.vy||0;
  let flight=previous;
  if(!flight || flight.since>=0 || s.landingAge!=null){
    // The previous frame can still be descending when a buffered jump
    // has already left the ground. Only its rising part is a new flight.
    if(s.landingAge!=null && vy>0)dt=Math.min(dt,Math.max(0,(JUMP_SPEED-vy)/GRAVITY));
    const landing=Math.ceil((stride+.146)*2)/2;
    flight={landing,left:landing%1===0,age:0,since:-1,
      drive:vy>1,speed:Math.abs(s.speed||0)};
  }
  flight.age+=dt;
  flight.fall=Math.max(0,-vy);
  flight.remaining=Number.isFinite(s.clearance)?
    (vy+Math.sqrt(vy*vy+2*GRAVITY*Math.max(0,s.clearance)))/GRAVITY:
    Math.max(0,(JUMP_SPEED+vy)/GRAVITY);
  return flight;
}

export function jumpBlend(flight){
  // Preserve the takeoff pose instead of running in place through the air.
  return Math.max(ease(.045,.38,flight.age),1-ease(0,.143,flight.remaining));
}

function guide(rig,pose,fit,from,to,angle,out,weight){
  const shoulder=fit.frame(from);
  const along=fit.frame(to).p.sub(shoulder.p).normalize();
  const target=new Vector3(out,-Math.cos(angle),-Math.sin(angle)).normalize();
  const delta=new Quaternion().setFromUnitVectors(along,target);
  const dest=qmul(qinv(fit.frame(rig.bones[from].parent).q),qmul(delta.toArray(),shoulder.q));
  pose.q[from]=qslerp(pose.q[from],dest,weight);
}

// Move the hips down over the actual contact feet. During a running
// landing the unloaded foot can already swing forward for the next step.
export function fitJump(rig,pose,flight,occupied=false){
  const {index,bones,world,bind=world,stride:scale}=rig;
  const {age,remaining,since,drive,left}=flight;
  const running=ease(.35,4.9,flight.speed),sign=left?1:-1;
  const time=since<0?-remaining:since;
  const push=drive?ease(0,.083,age)*(1-ease(.083,.213,age)):0;
  const up=ease(.006,.218,age),floating=up*ease(0,.185,remaining);
  const tuck=ease(.015,.422,age)*ease(.037,.456,remaining);
  const extend=ease(.509,.054,remaining);
  const weight=ease(1.1,5.8,flight.impact??flight.fall);
  const compression=ease(-.055,.084,time)*(1-ease(.084,.34-.088*running,time))*weight;
  const settle=ease(-.069,.122,time)*(1-ease(.12,.395,time))*weight;
  const fit=limbFit(rig,pose);
  const feet=['l','r'].map(side=>fit.frame(index.get('foot_'+side)));
  const root=world[bones[index.get('pelvis')].parent];
  const lower=(.051*push+(.046+.135*weight)*(1-.57*running)*compression)*scale;
  const shift=qrot(qinv(root.q),[0,-lower,-.23*lower]);
  for(let k=0;k<3;k++)pose.pelvis[k]+=shift[k];
  const bend=(name,axis,angle)=>{
    const i=index.get(name),p=fit.frame(bones[i].parent).q;
    pose.q[i]=qmul(qmul(qinv(p),qaxis(axis,angle)),qmul(p,pose.q[i]));
  };
  const hinge=.078*push+(.176-.134*running)*tuck+(.244-.147*running)*settle;
  bend('spine_01',X,hinge);
  bend('spine_02',Y,sign*.158*running*tuck);
  bend('spine_03',Z,sign*.068*running*floating);
  bend('neck_01',X,-.76*hinge+(extend-.39)*.20*floating);
  bend('neck_01',Y,-sign*.133*running*tuck);

  for(const [side,direction,i] of [['l',1,0],['r',-1,1]]){
    const id=joint=>index.get(joint+'_'+side);
    const lead=sign===direction,foot=id('foot'),heel=feet[i];
    const flare=drive?1:.52;
    // Drive one knee forward and let the other heel trail. Leg extension
    // depends on the distance left to fall, even if the roof is higher.
    const pitch=(lead?.06+.47*tuck:.31+.77*tuck)*(1-.62*extend);
    const lift=lead?.315+.051*running:.201+.171*running;
    const height=bind[foot].p[1]+(rig.soleHeight||0);
    const toe=.154*Math.sin(pitch)+.09*(Math.cos(pitch)-1);
    const forward=lead?.092+.195*running+.089*extend:-.249-.294*running+.106*extend;
    const goal=new Vector3(direction*scale*(.107+.054*tuck-.026*running),
      height+scale*(flare*tuck*lift+toe),scale*forward);
    const angle=qmul(qaxis(X,pitch),bind[foot].q);
    goal.lerp(heel.p,1-floating);
    fit.solve(id('thigh'),id('calf'),foot,goal,qslerp(heel.q,angle,floating),
      new Vector3(direction*(.115+.094*tuck),0,1));

    if(occupied && side==='l')continue;
    const swing=ease(.007,.323,age)*ease(.015,.428,remaining);
    const reach=(lead?1-.89*running:1)*swing*flare;
    const arm=-(.863-.38*extend)*reach+(lead?.84*running*swing:0)+.21*push;
    const out=.25+.29*(1-running)+.47*extend;
    const take=Math.min(1,ease(0,.239,age)*ease(.077,-.298,time)+.105*push+.64*settle);
    guide(rig,pose,fit,id('upperarm'),id('lowerarm'),arm-.48*settle,direction*out,take);
    guide(rig,pose,fit,id('lowerarm'),id('hand'),arm-1.05-.33*running-.37*settle,
      direction*(.051-.23*reach+.13*extend),take);
  }
  return pose;
}
