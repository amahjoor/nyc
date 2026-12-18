import {Group,Vector3} from './vendor/three.module.min.js';
import {memberClock} from './training-stations.js';
import {roomPoint} from './room.js';
import {Parts} from './transport-models.js';
import {fitWorkout} from './workout-motion.js';

const nickel=0xb6bbc1,grip=0x25262a,mark=0xffad4c;
const up=new Vector3(0,1,0);
function equipment(item,side,load){
  const p=new Parts();
  if(item==='weight'){
    const r=.069+.039*Math.min(1,load/48);
    p.rod([0,0,-.139],[0,0,.139],.016,nickel);
    for(const s of [-1,1]){
      p.rod([0,0,s*.065],[0,0,s*.084],.026,0x697075);
      p.rod([0,0,s*.082],[0,0,s*.096],r*.85,grip,r);
      p.rod([0,0,s*.096],[0,0,s*.153],r,grip);
      p.rod([0,0,s*.153],[0,0,s*.165],r,0x36383b,r*.85);
      p.rod([0,0,s*.165],[0,0,s*.168],r*.58,mark);
      p.rod([0,0,s*.168],[0,0,s*.17],r*.47,grip);
    }
  }else if(item==='glove'){
    p.oval([0,.021,0],[.081,.105,.091],0xb23623);
    p.oval([side*.055,-.004,.041*side],[.046,.064,.048],0xd54b30);
    p.rod([-.027*side,-.113,0],[-.022*side,-.04,0],.068,grip,.073);
    p.rod([-.027*side,-.102,0],[-.027*side,-.094,0],.069,0xebe6db);
    p.box([-side*.096,-.072,0],[.007,.036,.052],0xf1dfc5);
    p.box([-side*.10,-.072,0],[.005,.022,.036],0x802921);
  }else{
    p.rod([0,0,-.084],[0,0,.084],.019,grip);
    for(const s of [-1,1]){
      p.rod([0,0,.084*s],[0,.096,.033*s],.009,nickel);
      p.rod([0,.096,.033*s],[0,.109,0],.009,nickel);
    }
  }
  return p.finish();
}

function kitFor(body,a,m,layer){
  const root=new Group();
  const grips=[];
  for(const {item,s} of m.handles){
    if(!item)continue;
    const bit=equipment(item,s,a.load);
    root.add(bit);
    const hold={bit};
    if(item==='handle'){
      const t=a.machine,p=new Parts();
      p.rod([0,0,0],[0,1,0],.006,0x3d454c);
      hold.cord=p.finish();
      const [fa,fb]=t.face||[0,-1],yaw=a.spot.angle;
      const [x,z]=roomPoint(a.view.plan,t.a+fa*t.d*.13,t.b+fb*t.d*.13);
      hold.anchor=new Vector3(x+s*t.w*.39*Math.cos(yaw),a.view.floor+t.h-.266,z-s*t.w*.39*Math.sin(yaw));
      root.add(hold.cord);
    }else if(item==='glove')hold.size=Math.min(1.19,body.rig.height/1.76);
    grips.push(hold);
  }
  if(m.footRest){
    const p=new Parts(),h=body.rig.height/1.76;
    for(const s of [-1,1])
      p.box([s*.297*h,m.footRest/2,.44*h],[.205,m.footRest,.325],grip);
    root.add(p.finish());
  }
  const layers=Array.isArray(layer)?layer:[layer];
  root.traverse(obj=>layers.forEach(l=>obj.layers.enable(l)));
  body.mesh.add(root);
  const dispose=()=>{
    root.removeFromParent();
    // Parts owns the shared materials. Each kit owns only its geometry.
    root.traverse(obj=>obj.geometry?.dispose());
    delete body.trainingKit;
    delete a.cleanup;
  };
  a.cleanup=dispose;
  return {grips,root,dispose};
}

// Held objects follow actual fitted finger contacts even while getting on
// or off. The other end of each cable stays on its pulley in room space.
export function showWorkout(body,pose,a,layer,owner=null){
  const m=fitWorkout(body.rig,pose,a);
  a.view.group?.userData.train?.(a,m,owner);
  if(!m || !(m.footRest || m.handles[0]?.item))return;
  const kit=body.trainingKit??=kitFor(body,a,m,layer);
  const weight=Math.min(1,a.blend*2);
  kit.root.visible=weight>.01;
  for(let i=0;i<kit.grips.length;i++){
    const {bit,cord,anchor,size}=kit.grips[i],h=m.handles[i];
    bit.position.copy(h.actual);
    bit.quaternion.fromArray(h.q);
    bit.scale.setScalar(weight*(size||1));
    if(cord){
      cord.position.set(0,.109*weight,0).applyQuaternion(bit.quaternion).add(bit.position);
      const diff=body.mesh.worldToLocal(anchor.clone()).sub(cord.position);
      cord.scale.set(weight,diff.length(),weight);
      cord.quaternion.setFromUnitVectors(up,diff.normalize());
    }
  }
}

// The crowd is GPU instanced. Keep just the attachment transform for
// each set being drawn. Dropping out of view or getting interrupted
// returns that set's machine without moving a neighbour's equipment.
export function trainingFloor(group,layers){
  const members=new Map();
  function release(a,body){
    a.view.group?.userData.train?.(null,null,a);
    a.cleanup?.();
    body.mesh.removeFromParent();
    members.delete(a);
  }
  function pose(a,rig,local,matrix,tick,time,remaining){
    let body=members.get(a);
    if(body && body.rig!==rig){release(a,body);body=null;}
    if(!body){
      const mesh=new Group();
      mesh.matrixAutoUpdate=false;
      group.add(mesh);
      body={mesh,rig};
      members.set(a,body);
    }
    body.tick=tick;
    body.mesh.matrix.copy(matrix);
    body.mesh.matrixWorldNeedsUpdate=true;
    memberClock(a,time,remaining);
    showWorkout(body,local,a,layers,a);
  }
  function finish(tick){
    for(const [a,body] of members)if(body.tick!==tick)release(a,body);
  }
  return {pose,finish};
}
