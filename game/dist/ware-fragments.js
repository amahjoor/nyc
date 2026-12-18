import {BufferGeometry,Float32BufferAttribute,InstancedMesh,MeshStandardMaterial,Vector3,Object3D,DoubleSide} from './vendor/three.module.min.js';
import {roomRayDistance} from './room.js';

// Each impact costs one draw call. A shallow, ragged wedge catches a
// highlight on its edge as it rolls over, then settles flat.
let chip;
const surfaces=new Map(),down=new Vector3(0,-1,0),along=new Vector3(),frame=new Object3D();
export function shard(){
  if(chip)return chip;
  const edge=[[-.72,-.49],[.42,-.37],[.66,.06],[-.55,.54]];
  const p=[];
  function face(...ids){
    for(const n of ids){
      const [x,z]=edge[n%4];
      p.push(x,n<4?-.5:.5,z);
    }
  }
  face(0,1,2,0,2,3,6,5,4,7,6,4);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    face(i,i+4,j+4,i,j+4,j);
  }
  chip=new BufferGeometry();
  chip.setAttribute('position',new Float32BufferAttribute(p,3));
  chip.computeVertexNormals();
  return chip;
}

export function fragments(source,material,forward,wall){
  const glass=material==='glass',size=glass?.014:source.userData.item.startsWith('plate-')?.039:.023;
  if(!surfaces.has(material))surfaces.set(material,new MeshStandardMaterial({
    color:glass?0xd3edee:0xf2ecdc,roughness:glass?.12:.4,side:DoubleSide,
    transparent:glass,opacity:glass?.71:1,depthWrite:!glass,
  }));
  const mesh=new InstancedMesh(shard(),surfaces.get(material),glass?19:13);
  mesh.layers.mask=source.layers.mask;mesh.position.copy(source.position);
  mesh.name='Broken '+material;mesh.frustumCulled=false;
  // World positions stay close to the collision. Instance transforms are
  // relative to it to preserve precision even at the edge of the city.
  const chips=[];
  for(let i=0;i<mesh.count;i++){
    const phi=2.39996*i,a=phi+Math.atan2(forward.x,forward.z);
    const vx=Math.sin(a),vz=Math.cos(a),bounce=wall?Math.max(0,vx*forward.x+vz*forward.z)*1.75+.21:-.36;
    const scale=size*(.4+1.02*Math.abs(Math.cos(i*1.717)));
    const speed=.52+1.47*(.5+.5*Math.sin(i*13.22));
    chips.push({p:mesh.position.clone(),vx:(vx-forward.x*bounce)*speed,vz:(vz-forward.z*bounce)*speed,
      vy:(wall?.56:1.24)*(.68+.62*Math.cos(i*1.945)),scale,yaw:a,spin:0,bounced:false,rest:false});
  }
  let age=0,quiet=false;
  function step(dt,room,groundAt,blocked){
    age+=dt;
    if(age>=15)return true;
    if(!mesh.visible || quiet && age<13)return false;
    const fade=Math.min(1,(15-age)/2);
    quiet=dt>0;
    for(const [i,c] of chips.entries()){
      const p=c.p;
      if(dt>0 && !c.rest){
        const dx=c.vx*dt,dz=c.vz*dt,d=Math.hypot(dx,dz);
        if(d && (room?roomRayDistance(room,p,along.set(dx/d,0,dz/d),d+.009)<d+.009:blocked(p.x+dx,p.y,p.z+dz))){
          c.vx*=-.22;c.vz*=-.22;
        }else{p.x+=dx;p.z+=dz;}
        const fall=(4.9*dt-c.vy)*dt;
        c.vy-=9.8*dt;
        const floor=room?room.floor:groundAt(p.x,p.z,p.y);
        const hit=room && fall>0?roomRayDistance(room,p,down,fall+.004):Infinity;
        if(fall>0 && (p.y-fall<=floor+.004 || hit<fall+.004)){
          p.y=Math.max(floor,p.y-hit)+.004;
          if(c.bounced || c.vy>-.8){c.rest=true;c.spin=0;}
          else{c.bounced=true;c.vy*=-.23;c.vx*=.44;c.vz*=.44;}
        }else{p.y-=fall;c.spin+=dt*(12+i*.55);}
        if(!c.rest)quiet=false;
      }
      frame.position.copy(p).sub(mesh.position);
      frame.rotation.set(c.spin,c.yaw,c.spin*.45,'YXZ');
      frame.scale.set(c.scale,.004,c.scale*(.36+Math.abs(Math.sin(i))*.47)).multiplyScalar(fade);
      frame.updateMatrix();mesh.setMatrixAt(i,frame.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
    return false;
  }
  return {mesh,step};
}
