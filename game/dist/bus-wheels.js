import * as THREE from './vendor/three.module.min.js';
import { Parts } from './transport-models.js';
import { finishTyres } from './vehicle-finish.js';
import { BUS_AXLES as AXLES, BUS_TRACK } from './passenger-bus.js';

export const RADIUS=.51;
const TAU=Math.PI*2,steel=0x9ca2a7,rubber=0x15171a,shade=0x2b2b2d;

// Cross sections from the inside out. A wheel is symmetric about the axle,
// so all four instances use a positive scale, even through the mirrored shell.
function rollingStock(){
  const parts=new Parts();
  function lathe(profile,tint){
    const points=profile.map(([r,x])=>new THREE.Vector2(r,x));
    parts.add(new THREE.LatheGeometry(points,48).rotateZ(-Math.PI/2),tint,[0,0,0]);
  }
  lathe([[.274,-.135],[.31,-.145],[.391,-.154],[.453,-.15],[.493,-.131],
    [.51,-.102],[.51,.102],[.493,.131],[.453,.15],[.391,.154],[.31,.145],[.274,.135]],rubber);
  lathe([[.1,-.055],[.17,-.072],[.229,-.063],[.246,-.102],[.252,-.133],[.274,-.145],
    [.284,-.133],[.284,.133],[.274,.145],[.252,.133],[.246,.102],[.229,.063],[.17,.072],[.1,.055]],steel);
  function disc(x,y,z,r,d,n,color){
    parts.add(new THREE.CylinderGeometry(r,r,d,n),color,[x,y,z],[0,0,Math.PI*.5]);
  }
  disc(0,0,0,.114,.218,28,shade);
  for(const side of [-1,1]){
    disc(side*.117,0,0,.089,.052,24,0x747a7f);
    disc(side*.147,0,0,.072,.021,16,0x47494b);
    parts.add(new THREE.TorusGeometry(.27,.007,5,32),0xd2d3cd,[side*.144,0,0],[0,Math.PI/2,0]);
    for(let i=0;i<10;i++){
      const a=i*TAU/10,y=Math.cos(a),z=Math.sin(a);
      disc(side*.071,.202*y,.202*z,.03,.012,9,0x101114);
      disc(side*.077,.141*y,.141*z,.019,.017,8,0x44474a);
      disc(side*.094,.141*y,.141*z,.013,.025,6,i%3?0xc3c5c2:0x939498);
    }
  }
  return parts.finish().children[0].geometry;
}

export function wheelTemplate(){
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.61,metalness:.19});
  finishTyres(material,RADIUS);
  return {geometry:rollingStock(),material};
}

export function busWheels(root,{geometry,material}){
  const wheels=new THREE.InstancedMesh(geometry,material,4);
  wheels.name='Rolling bus wheels';
  wheels.castShadow=wheels.receiveShadow=true;
  wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(wheels);
  const matrix=new THREE.Matrix4(),rot=new THREE.Matrix4(),pose=root.position.clone();
  const last=[0,0,0,0];
  let angle,steer=0;
  function tick(){
    const yaw=root.rotation.y;
    if(angle===yaw && pose.equals(root.position))return;
    let d=0,delta=0;
    if(angle!=null && root.position.distanceToSquared(pose)<25){
      delta=Math.atan2(Math.sin(yaw-angle),Math.cos(yaw-angle));
      const mean=angle+delta*.5;
      d=Math.sin(mean)*(root.position.x-pose.x)+Math.cos(mean)*(root.position.z-pose.z);
      const aim=Math.atan2((AXLES[1]-AXLES[0])*delta,Math.max(.01,d));
      steer+=(THREE.MathUtils.clamp(aim,-.57,.57)-steer)*(1-Math.exp(-Math.abs(d)*2.28));
    }else steer=0;
    pose.copy(root.position);angle=yaw;
    let index=0;
    for(const x of BUS_TRACK)for(const z of AXLES){
      const front=z>0;
      const travel=(d-x*delta)/(front?Math.cos(steer):1);
      last[index]=(last[index]+travel/RADIUS)%TAU;
      matrix.makeRotationY(front?steer:0).multiply(rot.makeRotationX(last[index]));
      matrix.setPosition(x,RADIUS,z);
      wheels.setMatrixAt(index++,matrix);
    }
    wheels.instanceMatrix.needsUpdate=true;
  }
  tick();
  return {tick,dispose(){wheels.dispose();}};
}

// A lined wheel arch with a rolled rubber lip, open all the way through
// the side skirt. The suspension housing stays fixed while the tyre turns.
export function wheelArch(body,side,z){
  const x=side*1.297;
  const arc=(r,tint,at,d)=>{
    const points=[];
    for(const radius of [r,r-d]){
      for(let i=0;i<=19;i++){
        const a=Math.PI*(radius===r?i:19-i)/19;
        points.push([z+radius*Math.cos(a),RADIUS+radius*Math.sin(a)]);
      }
    }
    body.plate(points,.033,tint,[at+.0165,0,0]);
    for(const s of [-1,1])body.box([at,.397,z+s*(r-d*.5)],[.032,.228,d],tint);
  };
  arc(.574,shade,side*1.274,.044);
  arc(.586,0x171c21,x,.027);
  arc(.589,0x65737f,x+side*.005,.007);
  body.box([side*1.142,.304,z-.584],[.279,.364,.042],rubber);
  const cover=[[z-.54,.363],[z+.54,.363],[z+.54,.541]];
  for(let j=0;j<=20;j++)cover.push([z+.532*Math.cos(j*Math.PI/20),.519+.534*Math.sin(j*Math.PI/20)]);
  body.plate(cover,.237,0x334553,[side*.967+.1185,0,0]);
  body.box([side*.957,1.061,z],[.451,.035,.448],0x596472);
  body.rod([side*.769,1.076,z],[side*.769,1.31,z],.02,steel);
  body.rod([side*.769,1.31,z],[side*1.171,1.31,z],.02,steel);
}
