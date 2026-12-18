import * as T from './vendor/three.module.min.js';
import {lightServing} from './human-light.js';
import {servingMaterial} from './food-surface.js';
import {readyServing} from './serving-models.js';
import {prepTool} from './prep-tools.js';
import {shard} from './ware-fragments.js';
import {roomLocal,crossesFixture} from './room.js';
import {cleaningStroke,smooth} from './spill-motion.js';

const up=new T.Vector3(0,1,0),stamp=new T.Object3D(),tint=new T.Color();
const mix=(a,b,t)=>a+(b-a)*t;
const unit=i=>.5+.5*Math.sin(i*42.1281);
let drop,wet,hard;
function puddle(){
  if(!drop){
    drop=new T.SphereGeometry(1,12,6);
    const p=drop.attributes.position;
    for(let i=0;i<p.count;i++){
      const a=Math.atan2(p.getX(i),p.getZ(i)),r=1+.087*Math.sin(a*3)+.059*Math.sin(a*5+1);
      p.setX(i,r*p.getX(i));p.setZ(i,r*p.getZ(i));
    }
    wet=new T.MeshStandardMaterial({transparent:true,opacity:.83,roughness:.14,depthWrite:false});
  }
  return drop;
}
function liquid(key){
  if(/Claret|red-wine|stout/.test(key))return 0x661e2b;
  if(/Chardonnay|white-wine|beer|juice/.test(key))return 0xe7af52;
  if(/matcha|green-tea/.test(key))return 0x789847;
  if(/water|seltzer/.test(key))return 0xabc6cb;
  if(key.startsWith('plate-'))return 0xb2762f;
  return /latte|chai|cappuccino/.test(key)?0xb87c49:0x4a2c1b;
}

// Keep the actual food from the plated model. Only these triangles are
// copied into the fallen portion. Never modify the shared serving or ask
// the main thread to prepare a new dish as someone falls.
function leftovers(g){
  const runs=g.userData.portions;
  if(!runs)return;
  const count=runs.reduce((n,x,i)=>n+(i%2?x:-x),0);
  if(!count)return;
  const bits=new T.BufferGeometry();
  for(const [name,{array,itemSize:s}] of Object.entries(g.attributes)){
    const result=new array.constructor(s*count);
    let at=0;
    for(let i=0;i<runs.length;i+=2){
      const start=s*runs[i],end=s*runs[i+1];
      result.set(array.subarray(start,end),at);
      at+=end-start;
    }
    bits.setAttribute(name,new T.BufferAttribute(result,s));
  }
  bits.computeBoundingBox();
  bits.translate(0,-bits.boundingBox.min.y,0);
  return bits;
}

function spread(plan,spill,angle,r){
  const dx=Math.sin(angle)*r,dz=Math.cos(angle)*r;
  for(const scale of [1,.61,.29]){
    const x=spill.x+dx*scale,z=spill.z+dz*scale,p=roomLocal(plan,x,z);
    if(p.b>.07 && p.b<plan.depth-.07 && Math.abs(p.a)<plan.width/2-.09 &&
       !plan.things.some(t=>t.solid && crossesFixture(spill,p,t,.035)))return {x,z};
  }
  return {x:spill.x,z:spill.z};
}

function scatter(plan,spill,item,liquidDrop,seed){
  const g=liquidDrop?puddle():shard();
  hard??=new T.MeshStandardMaterial({roughness:.28,side:T.DoubleSide});
  const glass=item.material==='glass',meal=!item.drink;
  const count=liquidDrop?24:glass?18:14;
  const mesh=new T.InstancedMesh(g,liquidDrop?wet:hard,count);
  mesh.name=liquidDrop?'Spilled drink':glass?'Glass splinters':'Broken crockery';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.visible=false;
  const chips=[],color=liquidDrop?liquid(item.key):glass?/prep/.test(item.key)?0x486751:0xcbebf3:0xf1ede2;
  for(let i=0;i<count;i++){
    const k=seed+i*1.327,angle=k*1.821;
    const pool=liquidDrop && i<5;
    const r=pool?.066*unit(k):.076+unit(k)*.338;
    const end=spread(plan,spill,angle,r);
    const size=(pool?.115:liquidDrop?.017:glass?.027:meal?.062:.037)*(.54+.61*unit(k+.2));
    chips.push({end,size,angle,t:.13+unit(k+.1)*.25,width:.46+.48*unit(k-.1),pool});
    mesh.setColorAt(i,tint.setHex(color).multiplyScalar(.74+unit(k+.41)*.43));
  }
  mesh.position.set(spill.x,spill.y+.005,spill.z);
  function update(time,clean,pan){
    mesh.visible=time>=0 && clean<1;
    if(!mesh.visible)return;
    for(const [i,p] of chips.entries()){
      const t=Math.min(1,time/p.t);
      const side=pan?(p.end.x-spill.x)*pan.sin+(p.end.z-spill.z)*pan.cos:0;
      const row=pan?Math.max(0,Math.min(2,Math.round(side/.125)+1)):0;
      const remove=smooth(liquidDrop?clean*1.72-i%5*.18:clean*3.75-row-.17);
      const scale=p.size*(1-remove);
      const arc=4.9*p.t*p.t*t*(1-t);
      const s=t*(2-t);
      stamp.position.set((p.end.x-spill.x)*s,p.pool?i*.00045:arc,(p.end.z-spill.z)*s);
      if(pan && remove>0 && !liquidDrop)stamp.position.lerp(pan.point,remove);
      stamp.rotation.set(p.pool?0:Math.sin(Math.PI*t)*3.5,p.angle+s,0);
      if(liquidDrop){
        const flat=p.pool?s:smooth((t-.67)/.33);
        const w=scale*(.24+.76*flat);
        stamp.scale.set(w,mix(.009,.0018,flat)*(1-remove),w*p.width);
      }else stamp.scale.set(scale,.005*(1-remove),scale*p.width);
      stamp.updateMatrix();mesh.setMatrixAt(i,stamp.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
  return {mesh,update};
}

// Grips and trajectories are in world space. A storefront is built at
// roomY and lifted to street level by its parent. Its baked food shader
// expects stationary vertices, so use the same material as carried dishes.
const finishes=new Map();
function finish(printed){
  if(!finishes.has(printed))finishes.set(printed,lightServing(servingMaterial(printed)));
  return finishes.get(printed);
}
export function droppedSetting(plan,spill,roomY=0){
  const group=new T.Group(),owned=[],props=[];
  spill.impact=Infinity;
  group.name='Dropped service';
  group.position.y=roomY-spill.y;
  function simple(parts){
    const prop=new T.Group();
    for(const [g,c] of parts){
      const m=new T.MeshStandardMaterial({color:c,vertexColors:!!g.attributes.color,roughness:.64,...g.userData.finish});
      prop.add(new T.Mesh(g,m));owned.push(g,m);
    }
    return prop;
  }
  for(const [i,item] of spill.items.entries()){
    const {source}=spill,seed=i+source.x*.1+source.z;
    const geometry=readyServing(item.key),record=item.key==='serviceTray';
    const bottle=item.key.startsWith('prep');
    const prop=geometry?new T.Mesh(geometry,finish(item.key.startsWith('drink-togo-'))):
      simple(bottle || record?prepTool(item.key):[[new T.CylinderGeometry(
        ...(item.drink?[.043,.034,.101]:[.138,.119,.02]),24),0xe3dfd4]]);
    group.add(prop);prop.name=item.key;
    const g=item.origin,theta=g?.heading??source.heading;
    const rotation=g?.rotation||new T.Quaternion().setFromAxisAngle(up,theta);
    const from=g?new T.Vector3(g.x,g.y,g.z):new T.Vector3(
      source.x+Math.sin(theta)*.35,spill.y+source.height*.56+.018*i,source.z+Math.cos(theta)*.35);
    if(g?.offset)from.addScaledVector(up.clone().applyQuaternion(rotation),-g.offset);
    const direction=theta+Math.PI*.48+i*2.4;
    const spot=spread(plan,spill,direction,i===0?.05:.085+.057*unit(seed));
    const radius=record?.232:item.drink?.043:.105;
    const end=new T.Vector3(spot.x,spill.y+(record?.002:.009)+(item.drink?radius:0),spot.z);
    const fall=Math.sqrt(Math.max(.14,from.y-end.y)/4.905);
    spill.impact=Math.min(spill.impact,fall);
    const chips=item.material?scatter(plan,spill,item,false,seed):null;
    const film=item.wet?scatter(plan,spill,item,true,seed):null;
    for(const part of [chips,film])if(part){owned.push(part.mesh);group.add(part.mesh);}
    let remains;
    if(geometry && item.full && !item.drink){
      const bits=leftovers(geometry);
      if(bits){
        owned.push(bits);
        remains=new T.Mesh(bits,prop.material);
        remains.visible=false;remains.name='Spilled food';
        group.add(remains);
      }
    }
    const spin=new T.Vector3(Math.cos(direction),0,-Math.sin(direction));
    function update(age,sweep,wipe,pan){
      const t=Math.min(1,age/fall),dt=age-fall;
      const intact=dt<0 || !chips;
      const collected=smooth((sweep-.34)*1.8);
      prop.visible=intact && collected<1;
      if(prop.visible){
        prop.position.lerpVectors(from,end,t);
        const angle=record?.47*Math.sin(t*Math.PI):item.drink?1.46*t:1.1*t;
        prop.position.y=mix(from.y,end.y,t*t)+radius*.46*Math.sin(t*Math.PI);
        prop.quaternion.setFromAxisAngle(spin,angle).multiply(rotation);
        if(dt>=0){
          const bounce=Math.max(0,1-dt/.37);
          prop.position.y+=.054*Math.abs(Math.sin(19*dt))*bounce;
          if(!item.drink)prop.quaternion.setFromAxisAngle(spin,bounce*.24*Math.cos(dt*21)).multiply(rotation);
          prop.scale.setScalar(1-collected);
        }
      }
      if(remains){
        remains.visible=dt>=0 && collected<1;
        if(remains.visible){
          const landing=smooth(dt/.335);
          remains.position.copy(end).addScaledVector(spin,.106*landing);
          remains.position.y+=.036*Math.sin(landing*Math.PI);
          remains.rotation.y=theta+landing;
          remains.scale.set(1+.26*landing,1-.47*landing,1+.16*landing).multiplyScalar(1-collected);
          if(pan)remains.position.lerp(pan.point.clone().add(new T.Vector3(spill.x,spill.y+.013,spill.z)),collected);
        }
      }
      chips?.update(dt,sweep,pan);
      film?.update(dt+.032,wipe,null);
    }
    props.push(update);
  }
  let settled=false;
  return {group,update(){
    const {stage,age,progress}=spill;
    const sweep=stage==='sweep'?progress:stage==='wipe'||stage==='rise'?1:0;
    const wipe=stage==='wipe'?progress:stage==='rise'?1:0;
    if(settled && !sweep && !wipe)return;
    let pan=null;
    if(stage==='sweep' && spill.worker){
      const stroke=cleaningStroke(spill),p=stroke.pan;
      const sin=Math.sin(stroke.heading),cos=Math.cos(stroke.heading);
      pan={sin,cos,point:new T.Vector3(spill.worker.x+p.z*sin+p.x*cos-spill.x,
        .017,spill.worker.z+p.z*cos-p.x*sin-spill.z)};
    }
    for(const update of props)update(age,sweep,wipe,pan);
    settled=age>1 && !sweep && !wipe;
  },dispose(){
    group.removeFromParent();
    for(const resource of owned)resource.dispose();
    owned.length=0;
  }};
}
