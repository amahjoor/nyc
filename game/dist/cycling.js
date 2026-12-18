// All contact points are in bicycle coordinates, with the front wheel toward +Z.
import { Vector3, Quaternion } from './vendor/three.module.min.js';
import { qmul, qinv, qrot, qaxis } from './body.js';
import { limbFit } from './limb-fit.js';

export const PEDAL_PERIOD=.92;
export function pedalPoint(side,phase){
  return [side*.15,.395+side*.15*Math.cos(phase),-.03+side*.15*Math.sin(phase)];
}

// A rider banks into the turn about the tyre contacts. Use the yaw
// difference across the wrap at north and filter it before applying it
// equally to the rider, the frame and the moving parts.
export function cycleBalance(state,heading,speed,dt) {
  const delta=heading-(state.balanceHeading??heading);
  const rate=dt>0?Math.atan2(Math.sin(delta),Math.cos(delta))/dt:0;
  const target=Math.max(-.35,Math.min(.35,-Math.atan(rate*speed/9.81)));
  const start=state.bank||0;
  state.balanceHeading=heading;
  state.bank=start+(target-start)*(1-Math.exp(-dt*7.5));
  const stopped=speed<.18?1:0,foot=state.footDown??stopped;
  state.footDown=foot+Math.max(-dt*3.5,Math.min(dt*3.5,stopped-foot));
}

// Rotate the frame and the rider about the rear hub. A pitch about
// the model origin would bury the rear wheel on every pedal stroke.
export function placeCycle(mesh,at,scale,bank,grade=0,lift=0){
  const hub=.345*Math.cos(bank),s=Math.sin(lift),c=Math.cos(lift);
  const up=(hub*(1-c)+.52*s)*scale,ahead=(hub*s+.52*(c-1))*scale;
  const height=up*Math.cos(grade)+ahead*Math.sin(grade);
  const forward=ahead*Math.cos(grade)-up*Math.sin(grade);
  mesh.position.set(at.x+Math.sin(at.angle)*forward,at.y+height,at.z+Math.cos(at.angle)*forward);
  mesh.rotation.set(-grade-lift,at.angle,bank,'YXZ');
}

// Fit both hands and the balls of the feet to one full-size bicycle even
// when the rider has different limb lengths. Used by the live skeleton and
// the crowd's baked frames, so the same crank phase drives both renderers.
export function fitCyclist(rig,pose,phase,footDown=0,ride=null){
  const pelvis=rig.index.get('pelvis'), bones=rig.bones,scale=(rig.height||1.76)/1.76;
  const {frame,solve}=limbFit(rig,pose);
  const plant=footDown*footDown*(3-2*footDown);
  const back=ride?.backing||0,step=ride?.shuffle||0,lift=ride?.lift||0;
  const seat=new Vector3(.07*plant*(1-back)+.029*back*Math.sin(step),
    1.082-.182*plant-.052*back+.012*back*Math.cos(step*2),-.21+.11*plant-.022*lift).multiplyScalar(scale);
  if(lift>.001 || back>.001){
    // Keep the eyes down the road as the front wheel rises, and
    // look back over one shoulder when walking backwards.
    for(const [name,pitch,yaw] of [['spine_02',.15*lift,.18*back],['neck_01',.36*lift,.57*back],['head',.23*lift,.28*back]]){
      const i=rig.index.get(name);
      if(i==null)continue;
      const turn=qmul(qaxis([0,1,0],yaw),qaxis([1,0,0],pitch));
      pose.q[i]=qmul(qinv(frame(bones[i].parent).q),qmul(turn,frame(i).q));
    }
  }
  const shift=qrot(qinv(frame(bones[pelvis].parent).q),seat.sub(frame(pelvis).p).toArray());
  for(let axis=0;axis<3;axis++)pose.pelvis[axis]+=shift[axis];

  for(const suffix of ['l','r']){
    const id=name=>rig.index.get(name+'_'+suffix);
    const foot=id('foot'),hand=id('hand'),side=Math.sign(rig.world[foot].p[0])||1;
    const shoe=new Vector3(...pedalPoint(side,phase));
    if(plant && suffix==='l'){
      shoe.lerp(new Vector3(side*.25,.001,-.18),plant);
      // Swing outside the crank before setting down the balancing foot.
      shoe.x+=side*.1*Math.sin(Math.PI*plant);
    }
    if(back>.001){
      // During the planted half of a step the shoe travels forwards
      // relative to the frame at the rate the frame rolls backwards.
      const t=(step/(2*Math.PI)+(suffix==='l'?0:.5))%1;
      const reach=t<.5?t*1.08-.27:.27*Math.cos((t-.5)*2*Math.PI);
      const height=t<.5?.004:.004+.095*Math.sin((t-.5)*2*Math.PI);
      shoe.lerp(new Vector3(side*.263,height,reach-.067),back);
    }
    // Fit the sole to the top of the platform. The ankle offset depends
    // on shoe size, and on the neutral rotation of this particular mesh.
    const bind=rig.bind??rig.world,ankle=bind[foot],toe=bind[id('ball')];
    const down=suffix==='l'?plant:back;
    shoe.multiplyScalar(scale);
    shoe.y+=ankle.p[1]+(rig.soleHeight||0)+.016*scale*(1-down);
    if(rig.bind){
      shoe.z+=ankle.p[2]-toe.p[2];
      shoe.x+=ankle.p[0]-toe.p[0];
    }else{
      // The simple player model has a shorter one-piece shoe.
      shoe.z-=.075*scale;
    }
    solve(id('thigh'),id('calf'),foot,shoe,ankle.q,new Vector3(side*.15,.05,1));
    const grip=new Vector3(side*.232,1.08,.36).multiplyScalar(scale),rest=frame(hand).q;
    const knuckle=bones[id('middle_01')].t;
    const curled=new Vector3(...qrot(rest,knuckle)).normalize();
    const wrist=qmul(new Quaternion().setFromUnitVectors(curled,new Vector3(side*.15,-.64,.75).normalize()).toArray(),rest);
    grip.sub(new Vector3(...qrot(wrist,knuckle.map(v=>v*.7))));
    solve(id('upperarm'),id('lowerarm'),hand,grip,wrist,new Vector3(side*.6,-1,-.45));
  }
  return pose;
}
