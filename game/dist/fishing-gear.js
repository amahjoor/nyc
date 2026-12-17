import * as THREE from './vendor/three.module.min.js';
import {Parts} from './transport-models.js';
import {fingerPose,pinchOffset,cupGrip,steeringGrip} from './hand-poses.js';
import {limbFit} from './limb-fit.js';
import {reachHand,wrist} from './hand-contact.js';
import {turn} from './standing-reach.js';
import {qaxis,qmul,qslerp} from './body.js';
import {createHarborFish} from './harbor-fish.js';

const smooth=THREE.MathUtils.smoothstep,lerp=THREE.MathUtils.lerp;
const point=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const steel=0xb0b8bd,cork=0xab7540,ink=0x14252e,gold=0xe49729;
const steps=18,rings=8;
const lineColor=0xd4ebe3;
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const corkWrist=wrist([-1,0,0],[0,-1,0]);
const reelWrist=wrist([0,-1,0],[0,0,1]);
const lineWrist=wrist([-.84,.09,.26],[.15,.51,1]);

function spinningRod(){
  const p=new Parts();
  p.rod([0,0,-.34],[0,0,.143],.023,cork,.019);
  for(const z of [-.34,-.19,-.051,.085,.141])p.rod([0,0,z],[0,0,z+.022],.0245,ink);
  p.rod([0,-.019,0],[0,-.12,.045],.012,steel);
  p.rod([0,-.12,-.071],[0,-.12,.09],.047,ink,.035);
  p.rod([0,-.12,.077],[0,-.12,.154],.042,gold);
  p.rod([0,-.12,.09],[0,-.12,.144],.044,steel);
  p.add(new THREE.TorusGeometry(.071,.004,6,25),steel,[0,-.12,.093],[0,1.16,0]);
  p.rod([-.035,-.12,0],[.122,-.12,0],.012,steel);
  const holder=p.finish();
  const handle=new Parts();
  handle.rod([0,0,0],[.022,0,.071],.012,gold);
  handle.rod([.022,0,.071],[.098,0,.071],.018,ink);
  const crank=handle.finish();
  crank.position.set(.122,-.12,0);holder.add(crank);

  // A continuous tapered tube, bent progressively from the reel.
  const geo=new THREE.BufferGeometry(),indices=[];
  const positions=new THREE.BufferAttribute(new Float32Array((steps+1)*rings*3),3);
  positions.setUsage(THREE.DynamicDrawUsage);
  for(let j=1;j<=steps;j++)for(let i=0;i<rings;i++){
    const a=(j-1)*rings+i,b=(j-1)*rings+(i+1)%rings;
    indices.push(a,b,a+rings,b,b+rings,a+rings);
  }
  geo.setIndex(indices);geo.setAttribute('position',positions);
  const graphite=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x213842,metalness:.42,roughness:.36}));
  graphite.frustumCulled=false;holder.add(graphite);
  const loop=new THREE.TorusGeometry(.016,.0037,5,10);
  const guideMaterial=new THREE.MeshStandardMaterial({color:gold});
  const guides=Array.from({length:6},()=>{const guide=new THREE.Mesh(loop,guideMaterial);holder.add(guide);return guide;});
  function bend(force){
    let z=.13,y=0;
    for(let j=0;j<=steps;j++){
      const t=j/steps,angle=-force*t*t,r=lerp(.016,.005,t);
      if(j){z+=Math.cos(angle)*2.26/steps;y+=Math.sin(angle)*2.26/steps;}
      for(let i=0;i<rings;i++){
        const a=Math.PI*2*i/rings;
        positions.setXYZ(j*rings+i,r*Math.cos(a),y+r*Math.sin(a)*Math.cos(angle),z-r*Math.sin(a)*Math.sin(angle));
      }
      if(j && j%3===0){
        const ring=guides[j/3-1];
        ring.position.set(0,y-.021,z);ring.rotation.x=-angle;
      }
    }
    positions.needsUpdate=true;geo.computeVertexNormals();
  }
  return {holder,crank,bend,tip:guides.at(-1)};
}

function makeFloat(){
  const p=new Parts();
  p.oval([0,0,0],[.046,.068,.046],0xf8efdf);
  p.oval([0,.031,0],[.048,.045,.048],0xff5523,'lamp');
  p.rod([0,0,0],[0,.19,0],.012,ink);
  p.rod([0,.118,0],[0,.187,0],.014,0xff8c2d);
  p.rod([0,.165,0],[0,.193,0],.014,0xfffabb);
  return p.finish();
}

function lineMesh(length,dashed=false){
  const geometry=new THREE.BufferGeometry(),positions=new THREE.BufferAttribute(new Float32Array(length*3),3);
  positions.setUsage(THREE.DynamicDrawUsage);geometry.setAttribute('position',positions);
  const material=dashed?new THREE.LineDashedMaterial({color:0xeef7c7,transparent:true,opacity:.57,dashSize:.24,gapSize:.22}):
    new THREE.LineBasicMaterial({color:lineColor,transparent:true,opacity:.92});
  if(dashed)geometry.setAttribute('lineDistance',new THREE.BufferAttribute(new Float32Array(length),1).setUsage(THREE.DynamicDrawUsage));
  const mesh=new THREE.Line(geometry,material);
  mesh.frustumCulled=false;
  return mesh;
}

export function displayCatch(r){
  return r.stage==='landed'?1:r.stage==='lift'?smooth(r.age,.19,1.26):
    r.stage==='release'?1-smooth(r.age,0,.94):0;
}

export function rodMotion(r,time){
  let pitch=.49+.034*Math.sin(time*3),swing=0,pump=0;
  const display=displayCatch(r);
  if(r.stage==='power')swing=smooth(r.age,0,.58);
  if(r.stage==='cast'){
    swing=smooth(r.charge,0,.58)*(1-smooth(r.age,.01,.255));
    pitch-=Math.sin(smooth(r.age,.01,.52)*Math.PI)*.42;
  }
  pitch+=swing*1.66;
  if(r.stage==='wait')pitch=.39+.012*Math.sin(time*3);
  if(r.stage==='bite')pitch=.32-.12*smooth(r.age,0,.15);
  if(r.stage==='fight'){
    pump=(r.reeling?0:.095)*Math.sin(r.age*4.5);
    pitch=.38+.28*r.tension+.42*Math.sin(smooth(r.age,0,.54)*Math.PI)+pump;
  }
  if(r.stage==='lift')pitch+=.48*smooth(r.age,0,.64);
  return {pitch:lerp(pitch,1.21,display),swing,pump,display,
    bend:.044+(r.stage==='fight'?r.tension*.98+Math.sin(r.age*13)*.046:
      r.stage==='bite' ? .5:r.stage==='lift' ? .38*(1-display):r.stage==='cast' ? .24*Math.sin(smooth(r.age,0,.31)*Math.PI):0)};
}

export function createFishingGear(scene){
  const root=new THREE.Group();root.name='Pier fishing';root.visible=false;scene.add(root);
  const tackle=spinningRod(),bobber=makeFloat(),models=new Map();
  const mainLine=lineMesh(23),preview=lineMesh(25,true);
  const ring=new THREE.Mesh(new THREE.RingGeometry(.87,1,48),new THREE.MeshBasicMaterial({
    color:0xfff2c7,transparent:true,opacity:.78,side:THREE.DoubleSide,depthWrite:false}));
  ring.rotation.x=-Math.PI*.5;
  root.add(tackle.holder,mainLine,preview,bobber,ring);
  const hand=point(),other=point(),leader=point(),tip=point(),end=point(),offset=point(),world=point();
  const localToPose=new THREE.Matrix4();
  let catchModel,amount=0,draw=0,load=0,lean=0;
  function local(target,position){
    return root.worldToLocal(target.set(position.x,position.y,position.z));
  }
  function update(r,time,height=1.76){
    root.visible=Boolean(r);
    if(!r)return;
    root.position.set(r.origin.x,r.origin.y,r.origin.z);
    root.rotation.y=r.angle;root.updateMatrixWorld(true);
    const m=rodMotion(r,time),{swing,pitch,display}=m;
    amount=display;draw=swing;load=r.tension;lean=r.lean;
    const lineOut=['wait','bite','fight','cast'].includes(r.stage);
    const size=THREE.MathUtils.clamp(height/1.76,.84,1.16);
    hand.set((-.126-.073*r.lean-.131*display)*size,1.257*size+swing*.205+.078*r.tension,
      .311*size-.117*swing+.023*Math.sin(time*2)-.05*Math.abs(r.lean));
    const handle=tackle.holder;
    handle.position.copy(hand);
    handle.rotation.set(-pitch,-.15-.54*r.lean-.52*display,0,'YXZ');
    tackle.crank.rotation.x=r.crank;
    tackle.bend(m.bend);
    handle.updateMatrixWorld(true);
    local(tip,tackle.tip.getWorldPosition(world));
    other.set(.058,0,.071);
    root.worldToLocal(tackle.crank.localToWorld(other));
    leader.set(.322,1.57+.028*Math.sin(time*2.9),.42).multiplyScalar(size);
    other.lerp(leader,display);
    if(lineOut && r.float)local(end,r.float);
    else end.copy(tip).add(offset.set(.052*Math.sin(time*3),-.49,.035*Math.sin(time*4)));
    const showFish=['landed','release','lift'].includes(r.stage);
    if(catchModel)catchModel.model.visible=false;
    if(showFish){
      const {species,length}=r.fish;
      if(!models.has(species.id)){
        const fish=createHarborFish(species);
        models.set(species.id,fish);root.add(fish.model);
      }
      catchModel=models.get(species.id);
      const fish=catchModel.model;
      fish.visible=true;
      const rise=r.stage==='lift'?smooth(r.age,0,1.25):r.stage==='release'?1-r.age:1;
      const t=Math.max(0,Math.min(1,rise));
      local(end,r.hoistFrom).lerp(leader,t);
      end.y+=1.06*Math.sin(t*Math.PI)-.13*t;
      fish.scale.setScalar(length/100);
      fish.position.copy(end);
      const broadside=species.id==='fluke'?-Math.PI+.54:-1.02;
      fish.rotation.set(-Math.PI/2+.19*Math.sin(time*9),broadside+.25*Math.cos(time*4),.15*Math.sin(time*4.6),'ZYX');
      catchModel.flap(time,r.stage==='landed' ? .52:1);
      if(r.stage==='release')end.copy(tip).add(offset.set(0,-.44,0));
    }
    const aiming=r.stage==='power'||r.stage==='ready';
    const floatOnWater=r.stage==='wait'||r.stage==='bite'||r.stage==='fight';
    bobber.visible=!showFish && r.stage!=='fight';
    bobber.position.copy(end);bobber.rotation.z=.071*Math.sin(time*2.1)+(r.nibble ? .32:0);
    bobber.scale.setScalar(floatOnWater?1+r.line*.021:1);
    ring.visible=aiming||floatOnWater;
    if(ring.visible){
      if(aiming)local(ring.position,r.target);
      else ring.position.copy(end);
      ring.position.y=r.site.level-r.origin.y+.065;
      const mark=aiming ? .41+r.target.distance*.009:.19+r.line*.018+.065*Math.sin(time*6);
      ring.scale.setScalar(r.stage==='bite'?mark*2:mark);
      const color=aiming && !r.lane?0xff6c53:r.stage==='bite'?0xffb034:r.stage==='fight'?0xb5e8eb:0xfff6d7;
      ring.material.color.setHex(color);ring.material.opacity=aiming||r.stage==='bite' ? .95:.76;
    }
    preview.visible=r.stage==='power' && !!r.lane;
    const arc=preview.geometry.attributes.position;
    if(preview.visible){
      for(let i=0;i<arc.count;i++){
        const t=i/(arc.count-1);
        arc.setXYZ(i,0,lerp(2.06,r.site.level-r.origin.y,t)+(.46*r.target.distance+2.2)*t*(1-t),lerp(1.74,r.target.distance,t));
      }
      const distances=preview.geometry.attributes.lineDistance;
      for(let i=1;i<arc.count;i++)distances.setX(i,distances.getX(i-1)+
        Math.hypot(arc.getY(i)-arc.getY(i-1),arc.getZ(i)-arc.getZ(i-1)));
      distances.needsUpdate=true;arc.needsUpdate=true;
    }
    const line=mainLine.geometry.attributes.position;
    const sag=lineOut ? .22*(1-Math.min(1,r.tension)):0;
    for(let i=0;i<line.count;i++){
      const t=i/(line.count-1),v=display>.99 && r.stage!=='release';
      if(v && i===line.count-2)line.setXYZ(i,leader.x,leader.y,leader.z);
      else{
        const ratio=v && i<line.count-2?i/(line.count-2):t;
        const b=v && i<line.count-2?leader:end;
        line.setXYZ(i,lerp(tip.x,b.x,ratio),lerp(tip.y,b.y,ratio)-sag*Math.sin(ratio*Math.PI),lerp(tip.z,b.z,ratio));
      }
    }
    line.needsUpdate=true;
  }
  return {root,update,
    fit(rig,pose,matrix){
      if(!root.visible)return;
      const chain=limbFit(rig,pose);
      localToPose.copy(matrix).invert().multiply(root.matrix);
      turn(rig,pose,chain,'spine_01',X,.057-.109*draw+.039*load);
      turn(rig,pose,chain,'spine_03',Y,-lean*.22-.15*draw+.117*amount);
      turn(rig,pose,chain,'spine_03',Z,.067*lean);
      turn(rig,pose,chain,'Head',X,.082+.194*amount-.092*draw);
      turn(rig,pose,chain,'Head',Y,.423*amount);
      // Align the rod with the cylinder wrapped by the right fingers.
      // The other palm travels with the actual eccentric crank pin.
      const right=qmul(tackle.holder.quaternion.toArray(),corkWrist);
      const hold=steeringGrip(rig,'r');
      const scale=point().setFromMatrixScale(matrix).x;
      const reel=cupGrip(rig,.018/scale,'l');
      const left=qmul(qaxis(Y,tackle.holder.rotation.y*(1-amount)),reelWrist);
      const pinch=pinchOffset(rig),pinchPose=fingerPose(rig,'pinch','l');
      const contact={
        offset:reel.offset.map((x,i)=>lerp(x,pinch[i],amount)),
        rotations:amount>0?reel.rotations.map(([i,q],j)=>[i,qslerp(q,pinchPose[j][1],amount)]):reel.rotations
      };
      const rightFit=reachHand(rig,pose,chain,'r','wrap',right,hand.clone().applyMatrix4(localToPose),hold);
      const leftFit=reachHand(rig,pose,chain,'l','wrap',qslerp(left,lineWrist,amount),other.clone().applyMatrix4(localToPose),contact);
      return {rightFit,leftFit};
    }
  };
}
