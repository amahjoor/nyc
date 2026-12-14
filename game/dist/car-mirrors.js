import * as THREE from './vendor/three.module.min.js';
import {mirrorOutline} from './vehicle-trim.js';

const half=.106, rise=.029;
function rounded(w,h,r){
  const ring=[];
  for(let corner=0;corner<4;corner++){
    const cx=corner===0||corner===3 ? w-r : r-w;
    const cy=corner<2 ? h-r : r-h;
    for(let i=0;i<=4;i++){
      const a=(corner+i/4)*Math.PI/2;
      ring.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);
    }
  }
  return ring;
}

function lens(outline,side=0){
  const position=[],uv=[],index=[];
  // +X is the driver's left. A rear-facing camera sees +X on its
  // right, so a following vehicle keeps its physical side in the glass.
  for(const [u,v] of outline){
    const x=side?u*side*.84:u, y=side?v*.84:v;
    position.push(x,y,side?-.24*u*.84:0);
    uv.push(side?.5+(x-side*.007)/.184:.5+x/(2*half),side?.5+(y-.005)/.105:.5+y/(2*rise));
  }
  for(let i=1;i<outline.length-1;i++)index.push(0,i+1,i);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

function housing(){
  const position=[],index=[];
  for(const [extra,depth] of [[-.0003,.0002],[.002,-.001],[.005,-.001],[.007,.002],[.007,.014],[.003,.023],[-.01,.028]]){
    const ring=rounded(half+extra,rise+extra,.011),start=position.length/3,n=ring.length;
    for(const [x,y] of ring)position.push(x,y,depth);
    if(start===0)continue;
    for(let i=0;i<n;i++){
      const a=i+start,b=(i+1)%n+start;
      index.push(a-n,b,a,b,a-n,b-n);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  g.setIndex(index);g.computeVertexNormals();
  return g;
}

const shell=housing(),centre=lens(rounded(half,rise,.011));
const sides=[lens(mirrorOutline,1),lens(mirrorOutline,-1)];
const arm=new THREE.CylinderGeometry(.007,.009,1,10);
const foot=new THREE.SphereGeometry(1,14,8);
const plastic=new THREE.MeshStandardMaterial({color:0x181b20,roughness:.48,metalness:.21,side:THREE.DoubleSide});
const Y=new THREE.Vector3(0,1,0);

// At the centre of the actual glass, from the roof seam down to the
// defroster. In a van the screen can be much steeper than in a coupe.
function glassLine(detail){
  const g=detail.pieces.windshield?.geometry;
  if(!g)return [];
  const line=[];
  for(const i of new Set(g.index.array)){
    const p=new THREE.Vector3().fromBufferAttribute(g.attributes.position,i);
    if(Math.abs(p.x)<.015)line.push(p);
  }
  return line.sort((a,b)=>a.z-b.z);
}
function mount(detail){
  const line=glassLine(detail);
  if(line.length<2)return null;
  const top=line[0],bottom=line.at(-1),seat=detail.driver.position;
  const depth=bottom.z-top.z;
  if(depth<.075)return null;
  // On an upright screen mount high, close to the roof. On a short,
  // swept one keep enough clearance from the passenger's head.
  const reach=top.z+Math.max(.14*depth,Math.min(.51*depth,seat.z+.445-top.z));
  const z=reach-.064;
  const yaw=-.42*Math.atan2(seat.x,z-seat.z+.07);
  const k=line.findIndex(p=>p.z>reach);
  if(k<1)return null;
  const a=line[k-1],b=line[k];
  const anchor=a.clone().lerp(b,(reach-a.z)/(b.z-a.z));
  anchor.x=0;
  const hub=new THREE.Vector3(0,Math.min(anchor.y-.036,seat.y+.56*detail.driver.scale.y+.82),z);
  return {hub,yaw,anchor};
}

/** Fit the glass only while looking out from a seat. The housings on
 * the doors are already part of the exterior. All geometry is shared. */
export function fitMirrors(mesh){
  const {model,detail,chassis}=mesh.userData;
  const group=new THREE.Group(),views=[];
  group.name='Driver mirrors';chassis.add(group);
  const add=(geometry,side,point,yaw)=>{
    const material=new THREE.MeshBasicMaterial({color:0xdce4e9,side:THREE.DoubleSide,toneMapped:false});
    const pane=new THREE.Mesh(geometry,material);
    pane.name=side>0?'Left mirror':side<0?'Right mirror':'Rear view';
    pane.position.copy(point);pane.rotation.y=yaw;pane.visible=false;
    group.add(pane);
    views.push({side,pane});
    return pane;
  };
  const interior=mount(detail);
  if(interior){
    const {hub,yaw,anchor}=interior;
    const pane=add(centre,0,hub,yaw);
    const frame=new THREE.Mesh(shell,plastic);
    frame.position.copy(hub);frame.rotation.y=pane.rotation.y;
    group.add(frame);
    const button=new THREE.Mesh(foot,plastic);
    button.scale.set(.028,.013,.019);button.position.copy(anchor);
    group.add(button);
    const stem=new THREE.Mesh(arm,plastic);
    const hinge=new THREE.Vector3(0,.014,.019).applyQuaternion(frame.quaternion).add(hub);
    const direction=anchor.clone().sub(hinge);
    stem.position.lerpVectors(hinge,anchor,.5);stem.scale.y=direction.length();
    stem.quaternion.setFromUnitVectors(Y,direction.normalize());group.add(stem);
  }
  const location=model?.layout?.mirror;
  if(location)for(const [i,side] of [1,-1].entries()){
    const {x,y,z}=location;
    add(sides[i],side,new THREE.Vector3(side*x,y,z-.0555),0);
  }
  return {group,views,dispose(){
    group.removeFromParent();
    for(const {pane} of views)pane.material.dispose();
  }};
}
