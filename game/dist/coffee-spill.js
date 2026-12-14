import * as THREE from './vendor/three.module.min.js';
import {servingGeometry} from './serving-models.js';
import {coffeeVessel} from './drink-motion.js';

const up=new THREE.Vector3(0,1,0),turn=new THREE.Quaternion();
const half=.0543,baseRadius=.0299,rimRadius=.04316;
const pitch=Math.asin((rimRadius-baseRadius)/(2*half));
const water=new THREE.MeshStandardMaterial({color:0x241b12,roughness:.32,transparent:true,opacity:.72,depthWrite:false});
const bead=new THREE.SphereGeometry(1,20,7);
// Irregular contact line around a thin film on rough paving.
for(let i=0;i<bead.attributes.position.count;i++){
  const p=bead.attributes.position,a=Math.atan2(p.getX(i),p.getZ(i));
  const k=1+.065*Math.sin(a*3)+.082*Math.sin(a*5+2)+.036*Math.cos(a*7);
  p.setX(i,k*p.getX(i));p.setZ(i,k*p.getZ(i));
}
const stamp=new THREE.Object3D();

// The airborne drops and the marks they make on landing are the same
// instances. Predict the floor under each arc so we only need to confirm
// the landing, then leave the stain still.
function splash(group,origin,direction,speed,fall,groundAt,seed){
  const count=23,mesh=new THREE.InstancedMesh(bead,water,count);
  mesh.name='Spilt coffee';
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.receiveShadow=true;
  const drops=[],ground=groundAt(origin.x,origin.z,origin.y);
  const unit=i=>.5+.5*Math.sin(seed+23.117*i);
  for(let i=0;i<count;i++){
    const a=i*2.4+seed,major=i%5===2,delay=i*.006;
    const scatter=major?.12+.17*unit(i):.18+unit(i)*1.24;
    const radius=major?.012+.005*unit(i+.1):.002+.005*unit(i+.1);
    const p=origin.clone().addScaledVector(direction,speed*delay);
    p.y+=(fall-4.905*delay)*delay;
    const velocity=new THREE.Vector3(direction.x*speed+Math.sin(a)*scatter,
      fall-9.81*delay-.27+unit(i+.23)*1.23,direction.z*speed+Math.cos(a)*scatter);
    const t=(velocity.y+Math.sqrt(velocity.y**2+19.62*Math.max(0,p.y-ground)))/9.81;
    const floor=groundAt(p.x+velocity.x*t,p.z+velocity.z*t,ground);
    const pose=new THREE.Quaternion().setFromAxisAngle(up,i*1.4);
    drops.push({p,velocity,radius,pose,floor,delay,major,spread:major?.08:.016*unit(i+.37),age:0});
  }
  mesh.count=0;
  group.add(mesh);
  return {mesh,update(dt){
    let changing=false;
    for(let i=0;i<drops.length;i++){
      const drop=drops[i],{p,velocity,radius}=drop;
      if(drop.age>=.33)continue;
      changing=true;
      let width=radius,height=radius*2.1;
      if(!drop.age){
        const step=dt-drop.delay;
        if(step<=0){drop.delay-=dt;continue;}
        drop.delay=0;
        mesh.count=Math.max(i+1,mesh.count);
        p.addScaledVector(velocity,step);p.y-=4.905*step*step;
        velocity.y-=9.81*step;
        if(velocity.y<=0 && p.y<=drop.floor+.005){
          const y=drop.floor=groundAt(p.x,p.z,drop.floor);
          if(p.y<=y+.005){
            p.y=y+.0025;drop.age=step;
            if(drop.major){
              const d=.073,hx=groundAt(p.x+d,p.z,y),hz=groundAt(p.x,p.z+d,y);
              if(Math.abs(hx-y)+Math.abs(hz-y)<.036){
                const normal=new THREE.Vector3(y-hx,d,y-hz).normalize();
                drop.pose.premultiply(turn.setFromUnitVectors(up,normal));
              }else drop.spread*=.32; // curb edge
            }
          }
        }
      }else drop.age+=dt;
      if(drop.age){
        width+=drop.spread*(1-Math.exp(-drop.age*13));
        height=.0011;
      }
      stamp.position.copy(p);
      stamp.scale.set(width,height,width*(.68+.3*unit(i+.15)));
      stamp.quaternion.copy(drop.pose);
      stamp.updateMatrix();mesh.setMatrixAt(i,stamp.matrix);
    }
    if(changing)mesh.instanceMatrix.needsUpdate=true;
    return changing;
  }};
}

// The held mesh is centred on the palm, the shared serving mesh stands
// on its base. Conserve that transform on release and rotate about the
// middle of the paper shell. Both the wide rim and the base can touch.
export function dropCoffee({grip,rotation,vx,vz,vy=0,empty=false},material,groundAt,blocked,impact){
  const cup=new THREE.Mesh(servingGeometry(empty?'cup@0':'cup'),material);
  const group=empty?cup:new THREE.Group();
  if(!empty){
    group.name='Dropped paper cup';
    cup.name='Paper cup';
    group.add(cup);
  }
  cup.receiveShadow=true;
  cup.quaternion.copy(rotation);
  const axis=up.clone().applyQuaternion(rotation);
  const vessel=coffeeVessel('cup');
  const centre=grip.clone().addScaledVector(axis,half-vessel.height*vessel.grip);
  const speed=Math.hypot(vx,vz),direction=new THREE.Vector3(vx,0,vz);
  if(speed)direction.normalize();else direction.set(0,0,1);
  const spin=new THREE.Vector3(direction.z,0,-direction.x);
  let roll=3.45+Math.min(3,speed),landing,spill,rest=0,halfFull=false;
  let floor,fx,fz;
  const place=()=>cup.position.copy(centre).addScaledVector(axis,-half);
  place();
  function advance(dt){
    const x=centre.x+vx*dt,z=centre.z+vz*dt;
    if(!blocked(x,centre.y,z)){
      centre.x=x;centre.z=z;
    }else{
      vx*=-.31;vz*=-.31;roll*=-.51;
    }
    centre.y+=(vy-4.905*dt)*dt;
    vy-=9.81*dt;
    if(landing){
      cup.quaternion.slerp(landing,1-Math.exp(-dt*19));
      vx*=Math.exp(-dt*8);vz*=Math.exp(-dt*8);
    }else cup.quaternion.premultiply(turn.setFromAxisAngle(spin,roll*dt));
    axis.copy(up).applyQuaternion(cup.quaternion);
    const rim=Math.sqrt(Math.max(0,1-axis.y*axis.y));
    const bottom=Math.max(half*axis.y+baseRadius*rim,-half*axis.y+rimRadius*rim);
    if(floor==null || (centre.x-fx)**2+(centre.z-fz)**2>.032**2 || rest+dt>=.38){
      fx=centre.x;fz=centre.z;
      floor=groundAt(fx,fz,centre.y)+.0042;
    }
    if(centre.y-bottom<=floor){
      centre.y=floor+bottom;
      if(!landing){
        const side=new THREE.Vector3(axis.x,0,axis.z);
        if(side.lengthSq()<.001)side.copy(direction);
        side.normalize().multiplyScalar(Math.cos(pitch)).y=Math.sin(pitch);
        landing=turn.setFromUnitVectors(axis,side).multiply(cup.quaternion).clone();
        impact?.(centre,!empty);
      }
      if(vy<-.9)vy*=-.26;
      else{vy=0;rest+=dt;}
    }
    if(!empty && !halfFull && (axis.y<.81 || landing)){
      halfFull=true;
      cup.geometry=servingGeometry('cup@1');
    }
    if(!empty && !spill && (axis.y<.54 || landing)){
      cup.geometry=servingGeometry('cup@0');
      const mouth=centre.clone().addScaledVector(axis,half);
      spill=splash(group,mouth,direction,Math.min(speed,1.7),Math.min(0,vy),groundAt,centre.x*47+centre.z*31);
    }
    place();
  }
  return {group,
    update(dt){
      let wetTime=0;
      const n=Math.ceil(dt*120);
      for(let i=0;i<n;i++){
        if(rest<.38)advance(dt/n);
        if(spill)wetTime+=dt/n;
      }
      const wet=wetTime && spill.update(wetTime);
      if(rest<.38 || wet)return false;
      if(spill){
        spill.mesh.computeBoundingSphere();
        spill.mesh.frustumCulled=true;
      }
      return true;
    },
    dispose(){spill?.mesh.dispose();group.removeFromParent();}
  };
}
