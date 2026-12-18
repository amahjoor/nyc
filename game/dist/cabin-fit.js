// Rigid bodies and the pedestrians in them share these measurements. The
// upholstery and driving camera use the same placement as the pelvis.
import {steeringGrip} from './hand-poses.js';
import {Matrix4,Vector3,Quaternion} from './vendor/three.module.min.js';
import {qmul,qinv,qaxis,qrot} from './body.js';
import {limbFit} from './limb-fit.js';

const profiles=new WeakMap();
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

// Intersect the exterior with a vertical plane just outside the driver's
// ear. A narrow height strip is enough to see both sloping windows without
// building a collision index for every parked car on the block.
function roofStrip(geometry,x,centre,H){
  const p=geometry.attributes.position,index=geometry.index?.array;
  const strip=new Float32Array(112),step=.025,start=centre-1.85;
  const vertices=new Int32Array(3);
  for(let i=0,n=index?.length||p.count;i<n;i+=3){
    const a=vertices[0]=index?index[i]:i,b=vertices[1]=index?index[i+1]:i+1,c=vertices[2]=index?index[i+2]:i+2;
    if(Math.max(p.getY(a),p.getY(b),p.getY(c))<H*.54 ||
        Math.min(p.getX(a),p.getX(b),p.getX(c))>x || Math.max(p.getX(a),p.getX(b),p.getX(c))<=x)continue;
    let z0,y0;
    for(let j=0;j<3;j++){
      const u=vertices[j],v=vertices[(j+1)%3],xu=p.getX(u),xv=p.getX(v);
      if((xu>x)===(xv>x))continue;
      const t=(x-xu)/(xv-xu),z=p.getZ(u)+(p.getZ(v)-p.getZ(u))*t;
      const y=p.getY(u)+(p.getY(v)-p.getY(u))*t;
      if(z0===undefined){z0=z;y0=y;continue;}
      const from=Math.max(0,Math.ceil((Math.min(z0,z)-start)/step));
      const to=Math.min(strip.length-1,Math.floor((Math.max(z0,z)-start)/step));
      for(let k=from;k<=to;k++){
        const h=y0+(y-y0)*(start+k*step-z0)/(z-z0||1);
        if(h>strip[k])strip[k]=h;
      }
      break;
    }
  }
  return z=>strip[Math.round((z-start)/step)]||H*.92;
}

export function measureCabin(geometry,{width,height,hinge,latch,sill,openTop,seatZ}){
  if(profiles.has(geometry))return profiles.get(geometry);
  // Much of an SUV's extra height is beneath the floor. Raise the
  // seat and floor together instead of stretching the wheel, dash and
  // doors until the driver's eyes barely reach the windshield sill.
  const bodyScale=height/1.44,sy=Math.min(bodyScale,1.04);
  const span=hinge-latch,sx=width/.93;
  if(openTop && Number.isFinite(seatZ)){
    // There is no roof to measure above a roadster. A vertical sample
    // would see the rear deck instead and drag the driver under the dash.
    const profile={sx,sy,sz:1,z:seatZ,y:.56*sy,front:height+.055,rear:height+.085};
    profiles.set(geometry,profile);
    return profile;
  }
  const z0=latch+.36*span,sz=Math.min(1.16,span/1.2);
  const top=roofStrip(geometry,.39*sx+.108,z0,height);
  // The forward samples leave room to look down towards the dashboard.
  const clearance=z=>Math.min(top(z-.14)+.046,top(z),top(z+.14)+.022,top(z+.285)+.128,top(z+.44)+.225);
  // Tall delivery vans have a low cowl and a great deal of space above
  // the head. Use the base of the windshield to limit the floor rise.
  const base=.56*bodyScale;
  const standard=base+clamp((sill ?? 0)-.49*sy-base,0,.59*(bodyScale-sy));
  let score=-Infinity,z=z0;
  for(let i=0;i<=18;i++){
    const shift=i*.025,front=z0-shift;
    const room=Math.min(standard+.88,clearance(front));
    const value=room-.102*shift-.32*Math.max(0,standard+.78-clearance(front-.76*sz));
    if(value>score){score=value;z=front;}
  }
  const front=clearance(z),rear=clearance(z-.76*sz);
  const y=clamp(front-.857,standard-Math.min(.135,.16*sy),standard);
  const data={sx,sy,sz,z,y,front,rear};
  profiles.set(geometry,data);
  return data;
}

export function cabinTransform({sx,sy,sz,z,y},driver=false){
  return new Matrix4().makeScale(sx,sy,sz).setPosition(driver ? .39*sx:0,y-.56*sy,z);
}

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
function tilt(arm,rig,pose,name,axis,angle){
  const i=rig.index.get(name);
  const parent=arm.frame(rig.bones[i].parent).q;
  pose.q[i]=qmul(qmul(qmul(qinv(parent),qaxis(axis,angle)),parent),pose.q[i]);
}

// The front cushions have short height adjusters. Long torsos also
// recline a little, leaving the neck free to keep the eye line level.
export function seatDrop(profile,height,rear=false){
  const roof=rear?profile.rear:profile.front;
  return clamp(roof-profile.y-height*.47-.036,rear?-.226:-.164,0);
}

// The rim is tilted towards the driver, then turned about its own axis.
// Both the individual rig and the crowd use the same two contact patches.
const rimAngle=(side,turn)=>(side==='l' ? .38:Math.PI-.38)+clamp(turn,-1.62,1.62);
export function rimPoint(v,side,turn){
  const a=rimAngle(side,turn);
  return v.set(.16*Math.cos(a),.86+.16*Math.sin(a)*Math.cos(.38),.28+.16*Math.sin(a)*Math.sin(.38));
}

// The line across the knuckles (+Z of either wrist) follows the tangent,
// including the elliptical section caused by nonuniform cabin scaling.
function wristAtRim(side,turn,{sx,sy,sz}){
  const sign=side==='l'?1:-1,a=rimAngle(side,turn);
  const tangent=new Vector3(-sx*Math.sin(a),sy*Math.cos(a)*Math.cos(.38),sz*Math.cos(a)*Math.sin(.38)).normalize().multiplyScalar(sign);
  const through=new Vector3(0,-Math.sin(.38)/sy,Math.cos(.38)/sz).normalize();
  const palm=new Vector3().crossVectors(through,tangent);
  const frame=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(palm,through,tangent));
  // Roll into the upper grip, then ease the wrists back towards
  // the forearm as the hands pass vertically through a tight turn.
  const roll=.22+.71*Math.sin(a)-.24*Math.cos(a)*sign;
  const incline=.55*Math.cos(clamp(turn,-1.62,1.62)*1.12);
  return {q:qmul(qmul(frame.toArray(),qaxis([0,0,1],roll*sign)),qaxis(X,incline)),incline};
}

export function fitCabinPose(rig,pose,profile,{height=rig.height,passenger=false,rear=false,duck=0,crouch=0,turn=0,grip=true,detail=true,slump=null,surrender=0}={}){
  const arm=limbFit(rig,pose),scale=height/rig.height;
  const {sx,sy,sz}=profile,drop=seatDrop(profile,height,rear);
  // A short driver in a tall van sits more upright to reach the upper arc.
  const upright=Math.max(0,sy*1.76/height-1.14);
  const recline=(passenger?(rear ? .182:.237):Math.max(-.075,.107-.38*upright))-drop*(rear ? .26:.89)+duck*.104;
  tilt(arm,rig,pose,'spine_01',X,-recline);
  tilt(arm,rig,pose,'neck_01',X,recline*.73);
  // Somebody who is not the player getting down behind the wheel and the door, as far as the belt lets them, with
  // the head below the glass. The hands are fitted to the rim afterwards, from where that leaves the shoulders.
  if(crouch>0){
    tilt(arm,rig,pose,'spine_01',X,.47*crouch);tilt(arm,rig,pose,'spine_02',X,.4*crouch);
    tilt(arm,rig,pose,'spine_01',Z,.16*crouch);tilt(arm,rig,pose,'Head',X,.3*crouch);
  }
  if(!passenger && turn)tilt(arm,rig,pose,'Head',Y,-turn*.145);
  // Shot where they sit (simulation.js). `amount` runs from upright to all the way down: forward over the wheel with
  // the head hanging, or back into the seat and over to one `side` with the head against the glass. Dead they
  // are still. Alive they are breathing hard and trying to sit up. Either way their hands have come off the wheel.
  if(slump){
    const a=slump.amount*slump.amount*(3-2*slump.amount), side=slump.side||1;
    const stir=slump.dead?0:.045*Math.sin((slump.time||0)*2.3)+.02*Math.sin((slump.time||0)*5.1);
    if(slump.forward){
      tilt(arm,rig,pose,'spine_01',X,(.5+stir)*a);tilt(arm,rig,pose,'spine_02',X,.36*a);tilt(arm,rig,pose,'spine_03',X,.2*a);
      tilt(arm,rig,pose,'neck_01',X,.3*a);tilt(arm,rig,pose,'Head',X,.38*a);tilt(arm,rig,pose,'Head',Y,.5*side*a);
      tilt(arm,rig,pose,'spine_02',Z,.1*side*a);
    }else{
      tilt(arm,rig,pose,'spine_01',X,(-.1+stir)*a);tilt(arm,rig,pose,'spine_01',Z,.26*side*a);tilt(arm,rig,pose,'spine_02',Z,.2*side*a);
      tilt(arm,rig,pose,'neck_01',Z,.3*side*a);tilt(arm,rig,pose,'Head',Z,.26*side*a);tilt(arm,rig,pose,'Head',X,-.2*a);
    }
    // Arms that were holding the rim hang from the shoulders, the hands in the lap.
    for(const [name,sign] of [['l',1],['r',-1]]){
      tilt(arm,rig,pose,'upperarm_'+name,X,1.02*a);tilt(arm,rig,pose,'upperarm_'+name,Z,-.1*sign*a);
      tilt(arm,rig,pose,'lowerarm_'+name,X,-.22*a);
    }
    if(slump.amount>.3)grip=false;
  }
  // A gun on them through the glass: both hands off the wheel and up beside the head, where they can be seen.
  if(surrender>0){
    const a=surrender*surrender*(3-2*surrender);
    for(const [name,sign] of [['l',1],['r',-1]]){
      tilt(arm,rig,pose,'upperarm_'+name,X,-.55*a);tilt(arm,rig,pose,'upperarm_'+name,Z,.5*sign*a);
      tilt(arm,rig,pose,'lowerarm_'+name,X,-1.05*a);
    }
    tilt(arm,rig,pose,'spine_01',X,-.06*a);
    if(surrender>.25)grip=false;
  }
  if(!detail)return drop;
  const hip=arm.frame(rig.index.get('pelvis')).p;
  const target=new Vector3(),bend=new Vector3();
  for(const side of ['l','r']){
    const sign=side==='l'?1:-1;
    const joint=name=>rig.index.get(name+'_'+side);
    const ankle=joint('foot');
    // Rest the heels in the footwell with the right toe at the pedals.
    const reach=passenger?(rear ? .435:.491):side==='l' ? .53:.58;
    target.set(.138*sign*sx,-.256*sy-drop,reach*sz).divideScalar(scale).add(hip);
    arm.solve(joint('thigh'),joint('calf'),ankle,target,arm.frame(ankle).q,bend.set(.19*sign,1,.29));
    if(passenger || !grip)continue;
    const hand=joint('hand'),{q,incline}=wristAtRim(side,turn,profile);
    const {rotations,offset}=steeringGrip(rig,side,incline);
    for(const [i,bend] of rotations)pose.q[i]=bend.slice();
    rimPoint(target,side,turn);
    target.y-=.56;
    target.multiply(new Vector3(sx,sy,sz));target.y-=drop;
    target.divideScalar(scale).add(hip).sub(new Vector3(...qrot(q,offset)));
    arm.solve(joint('upperarm'),joint('lowerarm'),hand,target,q,bend.set(.19*sign,-.95,-.94));
    arm.pronate(joint('lowerarm'),hand);
  }
  return drop;
}
