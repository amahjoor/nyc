import {qaxis,qinv,qmul,qrot} from './body.js';

// The same walk has to clear both a fitted shirt and an overcoat.
// Measure the outside of the hips once, in the fitted mesh, excluding
// the sleeves, the hands themselves and long skirt hems.
export function swingSpace(rig,pieces){
  const {index,bind,bones,stride:s}=rig;
  const hip=bind[index.get('thigh_l')].p, knee=bind[index.get('calf_l')].p;
  const torso=bones.map(b=>/^(pelvis|spine_|thigh_)/.test(b.name));
  let radius=.076*s,front=.11*s,back=.11*s,upperThigh=0,lap=0,kneeCloth=0;
  for(const piece of pieces){
    if(!['garment','suit','uniform','skin'].includes(piece.kind))continue;
    const {position:v,skinIndex:j}=piece;
    for(let i=0,k=0;i<v.length;i+=3,k+=4){
      const y=v[i+1]-hip[1];
      if(y>.134*s || !torso[j[k]])continue;
      // The front of a long coat rotates up with the thigh when seated.
      // Sample the cloth between the hip and knee under the two palms.
      const t=y/(knee[1]-hip[1]);
      if(t>.42 && t<.94 && Math.abs(Math.abs(v[i])-hip[0]-t*(knee[0]-hip[0]))<.065*s){
        const depth=v[i+2]-hip[2]-t*(knee[2]-hip[2]);
        if(t<=.53)upperThigh=Math.max(upperThigh,depth);
        else if(t<.83)lap=Math.max(lap,depth);
        if(t>.77)kneeCloth=Math.max(kneeCloth,depth);
      }
      if(y<-.222*s)continue;
      radius=Math.max(radius,Math.abs(v[i])-hip[0]);
      front=Math.max(front,v[i+2]-hip[2]);
      back=Math.max(back,hip[2]-v[i+2]);
    }
  }
  const palm=Math.hypot(...bones[index.get('middle_01_l')].t);
  return {radius:Math.min(.174*s,radius),front:Math.min(.23*s,front),back:Math.min(.21*s,back),lap:Math.min(.248*s,lap),upperThigh,kneeCloth,palm};
}

function softMax(a,b,width){
  const d=Math.max(0,width-Math.abs(a-b));
  return Math.max(a,b)+.25*d*d/width;
}

// Guide the free arm around the *posed* leg. The hand can cross toward
// the midline once clear of the hip. A curved approach avoids knocking the
// elbow sideways on contact. Rotate at the shoulder so the elbow bend,
// wrist lag and the finger rotations all survive the adjustment.
export function clearStride(rig,pose,chain,side,weight=1){
  const {armSpace,bones,index,stride:s}=rig;
  if(!armSpace || weight<=0)return;
  const sign=side==='l'?1:-1;
  const {p:hand,q}=chain.frame(index.get('hand_'+side));
  const {p:hip,q:leg}=chain.frame(index.get('thigh_'+side));
  const {radius,front,back,palm}=armSpace;
  if(hand.y-hip.y>.57*s || Math.abs(hand.z-hip.z)>.74*s)return;
  const [dx,dy,dz]=qrot(leg,bones[index.get('calf_'+side)].t);
  const inv=1/(dy*dy+dz*dz+.00001);
  const upper=index.get('upperarm_'+side),parent=chain.frame(bones[upper].parent);
  const shoulderY=parent.p.y+qrot(parent.q,bones[upper].t)[1];
  const x=hand.x-hip.x,y=hand.y-hip.y,z=hand.z-hip.z;
  let bend=-1;
  function contact(inside,reach,across,pad){
    const [u,v,w]=qrot(q,[sign*inside*palm,reach*palm,across*palm]);
    const h=y+v,d=z+w;
    const t=Math.min(.8,Math.max(0,(h*dy+d*dz)*inv));
    const deep=d-t*dz,rise=h-t*dy;
    const depth=(deep>0?front:back)+.308*s;
    const margin=radius+pad*s-sign*(x+u-t*dx)-
      .174*s*((deep/depth)**2+(rise/(.384*s))**2);
    const lever=Math.max(.26*s,shoulderY-hand.y-v);
    bend=softMax(bend,margin/lever,.045);
  }
  // Support points on the palm, thumb and curled fingertips in wrist
  // coordinates. Scale along the fingers by the measured palm length.
  contact(.06,.5,0,.041);
  contact(.365,1.23,.318,.022);
  contact(.578,1.54,-.048,.021);
  bend=softMax(bend,0,.084);
  if(bend<=0)return;
  const axis=qrot(qinv(parent.q),[0,0,sign]);
  pose.q[upper]=qmul(qaxis(axis,Math.min(.395,bend)*weight),pose.q[upper]);
}
