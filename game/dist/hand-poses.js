// Flexion at the knuckle, middle joint and tip, in degrees. The thumb
// opposes the fingers across the palm on a different axis.
import { qaxis, qmul, qinv, qrot, qslerp } from './body.js';
import { groceries } from './grocery-stock.js';

import { frozenGrip } from './frozen-servings.js';
import { isWrappedServing } from './food-catalog.js';

const digits=['index','middle','ring','pinky','thumb'];
const poses={
  relaxed:[[6,13,6],[10,17,8],[14,23,10],[20,26,12],[7,10,7]],
  running:[[31,49,21],[35,56,25],[39,58,30],[45,65,33],[8,14,8]],
  wrap:[[38,61,32],[47,67,38],[53,73,40],[58,78,43],[14,25,15]],
  phone:[[12,83,55],[15,88,52],[20,85,49],[35,74,43],[8,23,17]],
  piano_ready:[[-15,15,9],[-17,16,7],[-14,16,7],[-8,12,5],[3,8,5]],
  turn:[[-2,3,2],[1,6,2],[2,12,6],[5,19,8],[4,8,4]],
  manicure:[[-2,3,2],[-2,4,2],[-2,3,1],[-4,1,0],[4,8,4]],
  support:[[3,8,5],[4,10,7],[7,14,9],[12,17,12],[4,9,6]],
  platter:[[3,8,5],[4,10,7],[7,14,9],[5,17,12],[4,9,6]],
  sticks:[[44,67.6,34],[49.5,67.4,36],[51,69.2,36],[58,77,39],[26,38,23]],
  pinch:[[61,79,37],[45,63,32],[56,71,41],[63,78,43],[26,38,23]],
  shears:[[14,17,9],[37,44,19],[47,63,32],[24,31,14],[22,33,16]],
  point:[[3,6,4],[43,71,36],[52,77,46],[63,80,44],[20,31,19]],
  ball:[[24,48,24],[31,53,28],[40,59,34],[48,63,36],[11,21,16]],
};
export function gripForItem(id){
  id=id?.split('@')[0];
  if(frozenGrip(id))return 'wrap';
  const shape=groceries[id]?.shape;
  if(id?.startsWith('plate-hand-') || isWrappedServing(id) || shape==='apple'||shape==='orange')return 'ball';
  if(id?.startsWith('folio-'))return 'support';
  if(id==='phone'||id?.startsWith('phone-'))return 'phone';
  if(id?.startsWith('lp-')||['fork','jewelBag','cash','card'].includes(id))return 'pinch';
  if(id?.startsWith('pizza')||id?.startsWith('plate-')||['box','pouch'].includes(shape)||['tray','takeout','dishes','shoebox','jewel','guitar','guitar-mahogany'].includes(id))return 'support';
  return 'wrap';
}

// For a flat press use the pads of the two longest fingers as the
// contact. A palm-centred target leaves the fingertips above the food
// on large hands and drives small wrists below the preparation board.
export function fingertipOffset(rig,side){
  const rotations=fingerPose(rig,'support',side),saved=cache.get(rig),key='press_'+side;
  if(!saved.has(key)){
    const a=digitChain(rig,rotations,side,'index').tip,b=digitChain(rig,rotations,side,'middle').tip;
    saved.set(key,a.map((v,j)=>(v+b[j])*.5));
  }
  return saved.get(key);
}

export function shapeDigit(rig,rotations,side,name,points){
  for(let k=0;k<points.length;k++){
    const {joints,tip}=digitChain(rig,rotations,side,name);
    const {p,parent,entry}=joints[k],end=joints[k+1]?.p||tip;
    const target=points[k];
    const a=end.map((v,j)=>v-p[j]),b=target.map((v,j)=>v-p[j]);
    const axis=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=Math.hypot(...axis);
    if(length<1e-9)continue;
    const angle=Math.atan2(length,a.reduce((sum,v,j)=>sum+v*b[j],0));
    entry[1]=qmul(qaxis(qrot(qinv(parent),axis.map(v=>v/length)),angle),entry[1]);
  }
}

// The thumb runs across the handles. The ring finger supports the
// lower stick while the two forefingers roll the upper one against
// the web of the thumb. Scale the grip with the palm, not the torso.
export function chopstickGrip(rig,side,gap,scale=1){
  const grip=fingerPose(rig,'sticks',side),saved=cache.get(rig),key='pair_'+side;
  const sign=side==='l'?1:-1;
  if(!saved.has(key)){
    const s=rig.bones[rig.index.get('middle_01_'+side)].t[1]/.103;
    const rotations=grip.map(([i,q])=>[i,q.slice()]);
    const thumb=[[28,59,21],[56,85,25],[54,79,-12]];
    shapeDigit(rig,rotations,side,'thumb',thumb.map(([x,y,z])=>[sign*x,y,z].map(v=>v*s*.001)));
    const offset=[.0513*sign*s,.0921*s,.0102*s];
    saved.set(key,{s,rotations,offset});
  }
  const {s,rotations:rest,offset}=saved.get(key),rotations=rest.slice();
  // Opening about the thumb web moves the high stick a few mm at
  // the fingers. Keep clearance between the lacquered ends as well.
  const opening=(gap-.011)/scale;
  const fan=[-.028-1.88*opening,-.0227-5.37*opening,.0367+2.82*opening];
  for(let k=0;k<3;k++){
    const [i,q]=rest[k*3];
    rotations[k*3]=[i,qmul(qaxis([0,sign,0],fan[k]),q)];
  }
  return {rotations,offset,spacing:Math.max(.0101,.0113*s*scale),travel:.155*(gap-.011)};
}

// Fit around the actual handset. In the holding wrist's frame X runs
// through the glass, Y spans the screen and Z runs up its long edge.
// The short finger cradles the bottom instead of going through a corner.
export function handsetGrip(rig,scale=1,transfer=0){
  if(transfer>0 && transfer<1){
    const a=handsetGrip(rig,scale),b=handsetGrip(rig,scale,1);
    return {offset:a.offset.map((v,j)=>v+(b.offset[j]-v)*transfer),
      rotations:a.rotations.map(([i,q],j)=>[i,qslerp(q,b.rotations[j][1],transfer)])};
  }
  if(!cache.has(rig))cache.set(rig,new Map());
  const saved=cache.get(rig),key=transfer?'passing':'handset';
  const last=saved.get(key);
  if(last && Math.abs(last.scale-scale)<1e-6)return last;
  const rotations=fingerPose(rig,'phone').map(([i,q])=>[i,q.slice()]);
  const left=digitChain(rig,rotations,'l','index').joints[0].p;
  const low=digitChain(rig,rotations,'l','pinky').joints[0].p;
  // Seat the handset across the first phalanges. Reach across the
  // back before curling around the right rail, leaving the full width
  // of the keyboard free for the other hand.
  // Move into the palm when handing it to someone else so two hands
  // can reach the same device from opposite sides of the counter.
  const offset=transfer?[.022/scale,left[1]-.032/scale,.089/scale+low[2]]
    :[.030/scale,left[1]+.0105/scale,.079/scale+low[2]];
  function shape(name,points){
    shapeDigit(rig,rotations,'l',name,points.map(([x,y,z])=>[z,x,y].map((v,j)=>v/scale+offset[j])));
  }
  // Spread along the rail, so the longer middle finger can curl
  // without overshooting it. The palm length predicts its reach.
  const hand=Math.max(-.019,Math.min(.024,rig.bones[rig.index.get('middle_01_l')].t[1]*scale-.102));
  for(const name of ['index','middle','ring']){
    const p=digitChain(rig,rotations,'l',name).joints[0].p;
    const y=(p[2]-offset[2])*scale;
    const rise=(name==='index'?.029:name==='middle'?.023:.012)+hand*.54;
    const edge=name==='index'?.057:name==='ring'?.052:.046;
    shape(name,transfer?[[.055,y,-.014],[.049,y,.017],[.026,y,.018]]
      :[[.021,y+rise*.54,-.019],[name==='middle'?.047:.05,y+rise,-.018],[edge,y+rise*1.18,.009]]);
  }
  const heel=-.081-hand*.067;
  shape('pinky',transfer?[[.027,-.088,-.012],[.031,-.086,.012],[.019,-.08,.017]]
    :[[.004,heel,-.014],[.022,heel,.002],[.036,heel+.002,.014]]);
  // A fixed thumb pose leaves air between a small hand and the rail.
  // Estimate pad thickness from this hand's last joint and give the
  // larger hands room to curl without covering the screen.
  const rail=-.0315-.42*scale*Math.hypot(...rig.bones[rig.index.get('thumb_03_l')].t);
  shape('thumb',transfer?[[-.049,-.021,-.002],[-.05,.019,.017],[-.033,.028,.021]]
    :[[rail-.012,-.018,-.014],[rail-.002,.015,.001],[rail-.001,.041,.003]]);
  const result={scale,rotations,offset};saved.set(key,result);return result;
}

// The hand and the phone share a wrist. In that frame the glass
// is parallel to YZ and the thumb sweeps about its base on the X
// axis. Fit the bend over the case once per hand size.
export function thumbScroll(rig,scale,swipe,amount){
  const {rotations,offset}=handsetGrip(rig,scale);
  const saved=cache.get(rig);
  const start=rotations.length-3; // last digit in fingerPose
  let fit=saved.get('thumbScroll');
  if(!fit || Math.abs(fit.scale-scale)>1e-5){
    const thumb=rotations.slice(start).map(([i,q])=>[i,q.slice()]);
    const base=rig.bones[thumb[0][0]].t;
    const x=(base[1]-offset[1])*scale,y=(base[2]-offset[2])*scale;
    // From the joint at the base to the centre line is about 65 mm
    // for a small palm and 90 mm for a broad one.
    const size=(-x-.065)/.025;
    const at=(across,depth)=>[offset[0]+depth/scale,offset[1]+across/scale,base[2]];
    shapeDigit(rig,thumb,'l','thumb',[
      at(x+.008+.012*size,.002),at(-.037,.026+.003*size),at(-.014,.0102+.0064*size),
    ]);
    // Roll the thumb across the palm as it opposes the fingers. Share
    // the twist along the digit. Undo each turn at the next joint so
    // it moves the pad around the bone without changing the bend.
    const rolls=[.73,1.64,1.86];
    for(let j=0;j<3;j++){
      const bone=rig.bones[thumb[j][0]],child=thumb[j+1];
      const axis=child?rig.bones[child[0]].t:qrot(qinv(bone.q),bone.t);
      const length=Math.hypot(...axis);
      const turn=qaxis(axis.map(v=>v/length),rolls[j]);
      thumb[j][1]=qmul(thumb[j][1],turn);
      if(child)child[1]=qmul(qinv(turn),child[1]);
    }
    // Aim the actual pad at the glass, then rotate the stroke about
    // the base of the thumb. Only the last hinge corrects for depth.
    const {parent,p,entry}=digitChain(rig,thumb,'l','thumb').joints[2];
    const pad=qrot(qmul(parent,entry[1]),rig.thumbPad);
    const reach=Math.hypot(pad[0],pad[1]);
    const depth=offset[0]+.0078/scale-p[0];
    const bend=Math.atan2(pad[0],pad[1])-Math.asin(Math.max(-1,Math.min(1,depth/reach)));
    entry[1]=qmul(qaxis(qrot(qinv(parent),[0,0,1]),bend),entry[1]);
    const across=p[1]-base[1]+Math.sqrt(Math.max(0,reach*reach-depth*depth));
    const up=p[2]-base[2]+pad[2];
    const radius=Math.hypot(across,up)*scale;
    fit={scale,thumb,x,y,radius,angle:-Math.atan2(up,across)};
    saved.set('thumbScroll',fit);
  }
  const {thumb,x,y,radius,angle}=fit;
  // Centre the 40 mm drag on this joint. Preserve its vertical
  // travel so the page stays under the pad on either stroke.
  const dy=(swipe.y+.011)*amount;
  const curl=qaxis([1,0,0],angle+Math.asin(Math.min(1,Math.max(-1,dy/radius))));
  const hover=qaxis([0,0,1],-.161*(1-swipe.contact*amount)-.042*(1-amount));
  const root=qmul(qmul(curl,hover),thumb[0][1]);
  const pose=rotations.slice();
  pose[start]=[thumb[0][0],root];
  pose[start+1]=thumb[1];
  pose[start+2]=thumb[2];
  return {rotations:pose,offset,x:-(x+Math.sqrt(Math.max(0,radius*radius-dy*dy))),y:y+dy};
}

// A book presses between two planes. The long fingers rest across the
// front board and the thumb turns behind the fore edge to meet the back.
// Solve in wrist space so the thickness stays fixed even on short hands.
export function bookGrip(rig,scale,halfWidth,halfThickness){
  const flat=fingerPose(rig,'manicure'),saved=cache.get(rig);
  const last=saved.get('book');
  const w=halfWidth/scale,t=halfThickness/scale;
  if(last?.w===w && last.t===t)return last;
  const rotations=flat.map(([i,q])=>[i,q.slice()]),size=rig.scale;
  const front=.014*size,back=front+2*t;
  const offset=[front+t,.086*size+w,.034/scale];
  for(const name of digits){
    const targets=name==='thumb'?[.046*size,back+.012*size,back+.009*size]:
      [front-.013*size,front-.011*size,front-.009*size];
    for(const [j,x] of targets.entries()){
      const {joints,tip}=digitChain(rig,rotations,'l',name);
      const {p,parent,entry}=joints[j],next=joints[j+1]?.p||tip;
      const dx=next[0]-p[0],dy=next[1]-p[1];
      const len=Math.hypot(dx,dy);
      if(len<1e-6)continue;
      const desired=Math.acos(Math.max(-.999,Math.min(.999,(x-p[0])/len)));
      const angle=desired-Math.atan2(dy,dx);
      entry[1]=qmul(qaxis(qrot(qinv(parent),[0,0,1]),angle),entry[1]);
    }
  }
  const thumb=digitChain(rig,rotations,'l','thumb').tip;
  const result={w,t,rotations,offset,thumb};
  saved.set('book',result);
  return result;
}

// Wrap around a cylinder in the wrist's local XY plane. A thumb crosses
// the near side while the four fingers come around the far side. Fit each
// joint to its own phalanx length, preserving the spread across the palm.
export function cupGrip(rig,radius,side='l',taper=null){
  return cylinderGrip(rig,side,radius,.628,0,taper);
}

// A steering rim bears against the knuckles. Its much smaller radius
// puts the center farther along the palm than a cup held by its sleeve.
export function steeringGrip(rig,side,incline=0){
  // Interpolate between cached grips so the index and little fingers
  // stay on the rubber as the hand tilts diagonally over the wheel.
  const k=Math.max(-1,Math.min(3,incline/.2)),a=Math.floor(k);
  const first=cylinderGrip(rig,side,.021,.774,a*.2);
  if(a===k)return first;
  const next=cylinderGrip(rig,side,.021,.774,(a+1)*.2);
  const rotations=first.rotations.map(([i,q],j)=>[i,qslerp(q,next.rotations[j][1],k-a)]);
  return {rotations,offset:first.offset};
}

function cylinderGrip(rig,side,radius,depth,incline=0,taper=null){
  if(!cache.has(rig))cache.set(rig,new Map());
  const saved=cache.get(rig),key=side+depth+'-'+radius+'-'+incline+'-'+taper;
  if(saved.has(key))return saved.get(key);
  const mirror=side==='l'?1:-1;
  const rotations=fingerPose(rig,'wrap',side).map(([i,q])=>[i,q.slice()]);
  const y=rig.bones[rig.index.get('middle_01_'+side)].t[1]*depth;
  // Leave room for the fleshy part of the thumb. For a flared cup
  // the upper digits have to wrap around a wider circle than the last
  // two. The hand scales with the wearer, the cup stays the same size.
  const sleeve=taper!==null;
  const offset=[mirror*(radius+(sleeve?.0315*rig.scale:.007)),y,.002];
  const c=Math.cos(incline),s=Math.sin(incline);
  for(const name of digits){
    const sign=name==='thumb'?1:-1;
    for(let k=0;k<3;k++){
      const {joints,tip}=digitChain(rig,rotations,side,name);
      const {p,parent,entry}=joints[k],q=k===2?tip:joints[k+1].p;
      const x=mirror*(p[0]-offset[0]),z=c*(p[1]-y)-s*(p[2]-offset[2]),d=Math.hypot(x,z);
      const across=c*(q[1]-p[1])-s*(q[2]-p[2]);
      const len=Math.hypot(q[0]-p[0],across);
      if(d*len<1e-7)continue;
      const pad=sleeve?(name==='thumb'?.0115:name==='middle'?.0165:.0145)*rig.scale:.008;
      const r=radius+pad+p[2]*(.043+(taper??0));
      const step=Math.acos(Math.min(1,Math.max(-1,(d*d+r*r-len*len)/(2*d*r))));
      const target=Math.atan2(z,x)+sign*step;
      const delta=Math.atan2(r*Math.sin(target)-z,r*Math.cos(target)-x)-Math.atan2(across,mirror*(q[0]-p[0]));
      const axis=qrot(qinv(parent),[0,mirror*s,mirror*c]);
      entry[1]=qmul(qaxis(axis,delta),entry[1]);
    }
  }
  const grip={rotations,offset};saved.set(key,grip);return grip;
}
const cache=new WeakMap();
export function fingerPose(rig,style,side='l'){
  if(!cache.has(rig))cache.set(rig,new Map());
  const saved=cache.get(rig), key=side+style;
  if(saved.has(key))return saved.get(key);
  const rest=rig.world??rig.rest,wrist=rest[rig.index.get('hand_'+side)].q, result=[];
  for(const [digit,name] of digits.entries())for(let joint=0;joint<3;joint++){
    const i=rig.index.get(name+'_0'+(joint+1)+'_'+side);
    const local=qmul(qinv(rest[i].q),wrist);
    // The long fingers sweep toward the palm normal. The thumb flexes
    // across the knuckles as well as inward.
    const axis=name==='thumb'?[side==='l'?-.90:.90,0,-.436]:[0,0,-1];
    let bend=qaxis(axis,poses[style][digit][joint]*Math.PI/180*(side==='l'?1:-1));
    if(name==='thumb' && joint===0){
      const adduction=style==='phone'?.46:style==='relaxed'?-.232:style==='running'?-.113:0;
      if(adduction)bend=qmul(qaxis([0,0,side==='l'?-1:1],adduction),bend);
      // Open the thumb out beside the index so its tip stays below
      // the same plane as the four pads supporting the dish.
      if(style==='platter')bend=qmul(qaxis([0,1,0],-.82),bend);
    }
    result.push([i,qmul(rig.bones[i].q,qmul(qmul(local,bend),qinv(local)))]);
  }
  if(style==='pinch')opposeThumb(rig,result,side);
  saved.set(key,result);return result;
}

// Bake into the locomotion clips once. An action layer can then take over
// either hand, including during the transition to or from a carrying pose.
// Let the wrist trail the forearm at mid-swing. The little finger stays
// more curled than the index and the outer joints follow a fraction later.
export function strideHands(motion,frame,phase,effort){
  for(const side of ['l','r']){
    const sign=side==='l'?1:-1,angle=phase*2*Math.PI;
    const i=motion.index.get('hand_'+side),offset=i*4;
    const rest=motion.bones[i].q,capture=frame.q.subarray(offset,offset+4);
    const wrist=qslerp(rest,capture,.29-.13*effort);
    const trail=sign*(.102-.04*effort)*Math.sin(angle-.19);
    frame.q.set(qmul(wrist,qaxis([1,0,0],trail-.043)),offset);
    const open=fingerPose(motion,'relaxed',side),run=fingerPose(motion,'running',side);
    const pulse=sign*.11*Math.cos(angle-.48),delay=sign*.023*Math.sin(angle-.48);
    for(let k=0;k<open.length;k++){
      const [joint,a]=open[k];
      const load=effort-pulse-delay*(k%3);
      frame.q.set(qslerp(a,run[k][1],load),joint*4);
    }
  }
}

// Bring the thumb pad against the index pad. Work in wrist space so that
// hand size and the arm's current pose do not affect the pinch.
function opposeThumb(rig,rotations,side){
  const target=digitChain(rig,rotations,side,'index').tip;
  target[1]-=.008;
  aimFinger(rig,rotations,side,'thumb',target);
}

function aimFinger(rig,rotations,side,digit,target){
  for(let pass=0;pass<16;pass++)for(const j of [2,1,0]){
    const {joints,tip}=digitChain(rig,rotations,side,digit),{p,parent,entry}=joints[j];
    const a=tip.map((v,i)=>v-p[i]),b=target.map((v,i)=>v-p[i]);
    const axis=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=Math.hypot(...axis);
    if(length<1e-8)continue;
    const angle=Math.min(.16,Math.atan2(length,a.reduce((sum,v,k)=>sum+v*b[k],0)));
    entry[1]=qmul(qaxis(qrot(qinv(parent),axis.map(v=>v/length)),angle),entry[1]);
  }
}

function digitChain(rig,rotations,side,name){
  let q=[0,0,0,1],p=[0,0,0];const joints=[];
  for(let n=1;n<=3;n++){
    const i=rig.index.get(name+'_0'+n+'_'+side),entry=rotations.find(e=>e[0]===i),t=rig.bones[i].t;
    const delta=qrot(q,t);p=p.map((v,j)=>v+delta[j]);
    joints.push({p,parent:q,entry});q=qmul(q,entry[1]);
  }
  const last=rig.bones[joints[2].entry[0]],tip=qrot(q,qrot(qinv(last.q),last.t));
  return {joints,tip:p.map((v,j)=>v+.74*tip[j])};
}

export function pointingOffset(rig,side){
  const rotations=fingerPose(rig,'point',side),saved=cache.get(rig),key='pointing_'+side;
  if(!saved.has(key))saved.set(key,digitChain(rig,rotations,side,'index').tip);
  return saved.get(key);
}

// A screen resting on the table is fixed. Drive the actual finger
// pad to its surface without moving the glass to meet a larger hand.
export function indexContact(rig){
  if(!rig.indexPad)return pointingOffset(rig,'r');
  const rotations=fingerPose(rig,'point','r'),saved=cache.get(rig);
  if(!saved.has('indexContact')){
    const {p,parent,entry}=digitChain(rig,rotations,'r','index').joints[2];
    const pad=qrot(qmul(parent,entry[1]),rig.indexPad);
    saved.set('indexContact',p.map((v,j)=>v+pad[j]));
  }
  return saved.get('indexContact');
}

export function pinchOffset(rig,side='l'){
  const rotations=fingerPose(rig,'pinch',side),saved=cache.get(rig),key='contact_'+side;
  if(!saved.has(key)){
    const index=digitChain(rig,rotations,side,'index').tip,thumb=digitChain(rig,rotations,side,'thumb').tip;
    saved.set(key,index.map((v,i)=>(v+thumb[i])*.5));
  }
  return saved.get(key);
}

// Pinch the sides of a pastry from above. The thumb is opposed to
// the first two fingers, leaving the cut face free for the next bite.
export function pastryGrip(rig,side,radius,scale){
  const base=fingerPose(rig,'ball',side),saved=cache.get(rig);
  const key='pastry_'+side;
  const span=radius/scale;
  const existing=saved.get(key);
  if(existing && Math.abs(existing.span-span)<1e-6)return existing;
  const rotations=base.map(([i,q])=>[i,q.slice()]);
  const s=rig.scale,sign=side==='l'?1:-1;
  const x=.054*s*sign,y=.106*s,z=.05*s;
  const edge=span+.005;
  const pad=(name,dx,dy,dz)=>aimFinger(rig,rotations,side,name,[x+dx*sign,y+dy,z+dz]);
  pad('thumb',0,-edge*.956,-.015*s);
  pad('index',0,edge*.94,-.015*s);
  pad('middle',-.003,edge*.62,-.038*s);
  pad('ring',-.019,edge*.56,-.064*s);
  pad('pinky',-.024,.009,-.089*s);
  const result={rotations,offset:[x,y,z],span};
  saved.set(key,result);
  return result;
}
