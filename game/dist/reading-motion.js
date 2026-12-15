import {Vector3,Quaternion,Matrix4} from './vendor/three.module.min.js';
import {qaxis,qinv,qmul,qrot} from './body.js';
import {fingerPose,bookGrip} from './hand-poses.js';
import {reachHand,wrist} from './hand-contact.js';
import {limbFit} from './limb-fit.js';
import {EDGE,SECTIONS,STOCK} from './reading-props.js';

const X=[1,0,0],Y=[0,1,0],Z=new Vector3(0,0,1);
const curve=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const mix=(a,b,k)=>a+(b-a)*k;
const mul=(...parts)=>parts.reduce(qmul);

// Right to left in the reader's frame (+x is their left). The fingertips
// trace the outside of a sheet whose *length* is fixed as the spine flexes.
export function readingBeat(time,period=10.4){
  const u=((time%period)+period)%period;
  const turn=curve((u-.64)/1.19),hold=curve(u/.61)*(1-curve((u-1.86)/.77));
  const release=curve((u-.73)/.57)*(1-curve((u-2.05)/.66));
  const line=(u-2.69)/(period-2.69);
  const row=line*8,phase=row-Math.floor(row);
  const track=curve(phase/.84)-curve((phase-.84)/.16);
  return {turn,hold,release,track:line>0?track:0,down:line>0?line:1-curve(u/1.83)};
}

export function bookLeaf(beat,emit){
  const {turn}=beat;
  const roll=.622*Math.sin(turn*Math.PI);
  let x=0,y=STOCK+.004;
  for(let i=0;i<SECTIONS;i++){
    const bend=(.5-(i+.5)/SECTIONS)*2*roll;
    const phi=Math.PI*(1-turn)-bend;
    emit?.(i,x,y,phi);
    x+=EDGE*Math.cos(phi);y+=EDGE*Math.sin(phi);
  }
  return {x,y};
}

const underneath=qmul(qaxis(Y,-.42),wrist([0,1,0],[0,0,1]));
function supportBook(rig,pose,chain,aim,tilt){
  // Slide four fingers under the lower board and curl the opposing
  // thumb around the near edge. The binding is a fixed physical size.
  const pad=.0186*rig.scale;
  const {offset,rotations,thumb}=bookGrip(rig,1,.1225,pad);
  const contact=qrot(underneath,thumb);
  const target=aim(.112-contact[0],pad-.0106-offset[0],-.1132-contact[2]);
  return reachHand(rig,pose,chain,'l','support',qmul(tilt,underneath),target,
    {offset:[0,0,0],rotations,pole:new Vector3(.575,-1,-.32)});
}

function pitch(rig,pose,chain,bone,axis,radians){
  const i=rig.index.get(bone),p=chain.frame(rig.bones[i].parent).q;
  pose.q[i]=mul(qinv(p),qaxis(axis,radians),p,pose.q[i]);
}

export function fitReader(rig,pose,work,matrix,time,props){
  const chain=limbFit(rig,pose),inverse=new Matrix4().copy(matrix).invert();
  const t=time+work.clock;
  const beat=readingBeat(t,work.period);
  const yaw=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(matrix));
  const tilt=work.held?qaxis(X,work.pitch):null;
  if(tilt)yaw.multiply(new Quaternion(...tilt));
  const book=new Vector3(work.x,work.y,work.z);
  const world=(x,y,z=0)=>new Vector3(x,y,z).applyQuaternion(yaw).add(book);
  const aim=(x,y,z)=>world(x,y,z).applyMatrix4(inverse);
  const spread=(Math.floor(t/(work.period||10.4))+(work.edition||0))%4;
  const tip=bookLeaf(beat,props && ((i,x,y,phi)=>{
    props.add('readerPage',world(x,y),0,yaw.clone().multiply(new Quaternion().setFromAxisAngle(Z,phi)),null,null,[i,spread,0,0]);
  }));
  const {turn,hold,release,track,down}=beat;
  work.leaf=turn;
  // During the scan, the index finger creeps down the outer margin and
  // resets as the sheet lifts. Its shadow follows the same contact.
  const margin=mix(tilt?-.154-.003*track:-.12-.012*track,tip.x*.979,hold);
  props?.add('readerBook',book,0,yaw,null,null,[0,spread,margin,tilt?-tip.y:tip.y]);
  const breath=.019*Math.sin(t*2.048);
  const lean=tilt?.069+breath*.7+hold*.035:.264+breath+hold*.087;
  pitch(rig,pose,chain,'spine_01',X,lean*.582);
  pitch(rig,pose,chain,'spine_03',X,lean*.418);
  pitch(rig,pose,chain,'spine_03',Y,turn*hold*(tilt?.026:.174));
  pitch(rig,pose,chain,'Head',X,(tilt?.46:.313)+down*.071-breath*.73-.133*Math.sin(turn*Math.PI));
  pitch(rig,pose,chain,'Head',Y,(tilt?.27:1)*mix(.084-.148*track,tip.x*.669,hold));
  const points=[],size=rig.stride*new Vector3().setFromMatrixScale(matrix).y;
  for(const side of ['l','r']){
    const left=side==='l',sign=left?1:-1;
    if(tilt&&left){
      points.push(supportBook(rig,pose,chain,aim,tilt));
      continue;
    }
    const index=rig.index.get('hand_'+side);
    const forearm=rig.index.get('lowerarm_'+side);
    const u=left?.133+release*.084:margin;
    // Offsets to the last joint include the fingertip pad. The sheet's
    // elevation is fixed in metres but the pad follows this character.
    const height=left?.03+.020*size+.041*release:
      mix(.031+.015*size,tip.y+.014*size,hold)+.046*Math.sin(hold*Math.PI);
    const v=left?.036-release*.076:mix(tilt?-.08-.011*down:.034-.102*down,-.049,hold);
    const axis=left?-.22:.169+turn*hold*.628+(tilt?.18*(1-hold):0);
    const lift=tilt?.446*Math.sin(turn*Math.PI):0;
    const palm=mul(qaxis(X,.26+turn*hold*.075-lift),qaxis(Y,-sign*Math.PI/2),rig.world[index].q);
    const hand=qmul(qaxis(Y,axis),tilt?qmul(qaxis([0,0,1],-.16),palm):palm);
    const downQ=tilt?qmul(tilt,hand):hand;
    for(const [i,q] of fingerPose(rig,left?'support':tilt?'turn':'manicure',side))pose.q[i]=q.slice();
    const wrist=chain.frame(index),end=rig.index.get((left?'middle':'index')+'_03_'+side);
    const grip=qrot(qinv(wrist.q),chain.frame(end).p.sub(wrist.p).toArray());
    const goal=aim(u,height,v);
    const point=goal.clone().sub(new Vector3(...qrot(downQ,grip)));
    chain.solve(rig.index.get('upperarm_'+side),forearm,index,point,downQ,new Vector3(sign*1.08,-.34+.25*hold*turn,-.235));
    chain.pronate(forearm,index,.786);
    // The thumb abducts out of the palm as it clears the binding.
    pitch(rig,pose,chain,'thumb_01_'+side,X,-.51-(left?0:.115*turn*hold));
    points.push({goal,actual:chain.frame(end).p});
  }
  return {beat,points};
}

const local=new Matrix4();
const turnTime=2.71;

// Manually turned leaves use the same geometry, reach and spine as NPCs.
// At rest only the gaze and margin finger advance, never the page itself.
export function deskFrame(state,props,dt){
  let w=state.work;
  if(!w||w.props!==props){
    w=state.work={props,slot:0,period:15.5,clock:0,edition:3,x:0,z:.566};
  }
  if(w.page!==state.page){
    const direction=w.page?state.turn:0;
    w.slot=(4+w.slot+direction)%4;
    props.printSpread(w.slot,state.page);
    w.page=state.page;
    w.reverse=direction<0;
    w.elapsed=direction?0:turnTime;
  }
  const elapsed=w.elapsed;
  w.elapsed+=dt;
  const back=w.reverse&&elapsed<turnTime;
  w.edition=back?w.slot:(w.slot+3)%4;
  w.time=back?turnTime-elapsed:elapsed<turnTime?elapsed:
    turnTime+((elapsed-turnTime)%(w.period-turnTime));
  return w;
}

export function fitPlayerReading(rig,pose,state,table,props,dt){
  const work=deskFrame(state,props,dt);
  if(state.held){
    work.held=true;
    work.breath=(work.breath||0)+dt*2.056;
    const lift=Math.sin(work.breath);
    work.pitch=-.566+.012*lift;
    work.y=.658*rig.height+.006*lift;
    work.z=Math.min(.425,.229*rig.height)+.003*Math.cos(work.breath);
  }else work.y=table.h+.005;
  return fitReader(rig,pose,work,local,work.time,props);
}
