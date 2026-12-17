import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';
import {disposeStation} from './station-signs.js';
import {vaultGeometry,vaultWidth,entranceBoards} from './oculus-vault.js';
import {concourseCrowd} from './oculus-commuters.js';
import {createConcourse} from './oculus-interior.js';
import {DOOR,OCULUS,hallPlan,HALL_GATES} from './oculus-plan.js';
import {worldPoint,localPoint,clamp} from './subway-space.js';
import {SUBWAY_LAYER} from './subway-light.js';

// Curved apron and columns use the same cross sections as the vault.
export function siteBodies(plan) {
  const objects=[];
  function segment(x,z,u,v,radius=.25,depth=34){
    const a=worldPoint(plan,x,0,z),b=worldPoint(plan,u,0,v);
    const d=Math.hypot(a.x-b.x,a.z-b.z);
    objects.push({id:'oculus/'+objects.length,x:(a.x+b.x)/2,y:plan.y+6,z:(a.z+b.z)/2,
      tx:(b.x-a.x)/d,tz:(b.z-a.z)/d,radius,half:d/2,height:depth,fixed:true});
  }
  for(const side of [-1,1]){
    for(let i=0;i<44;i++){
      const a=(i-22)*DOOR/22,b=(i-21)*DOOR/22;
      segment(a,side*vaultWidth(a),b,side*vaultWidth(b),.53);
    }
    for(const k of [-1,1])segment(DOOR*side,4.23*k,DOOR*side,2.14*k,.18,9);
    // The station controller takes over at the threshold. A bicycle or
    // car and any walker arriving sideways cannot enter the survey void.
    segment((DOOR-1.56)*side,-5.36,(DOOR-1.56)*side,5.36,.16,11);
  }
  return objects;
}

function plaza(plan,sample){
  const g=new THREE.BufferGeometry(),pos=[],uv=[],colors=[],ix=[];
  const swatches=[0xaea9a1,0xb2afaa,0xaaa7a3,0xbab7b2,0xa4a39f].map(k=>new THREE.Color(k));
  const trim=new THREE.Color(0x565a5b);
  // Short stone panels follow the grade on the Church Street approach.
  for(let i=-32;i<32;i++)for(let k=-17;k<17;k++){
    const x=(i+.5)*1.8,z=(k+.5)*1.52;
    if(Math.abs(z)<vaultWidth(x)-2.5 && Math.abs(x)<51)continue;
    if(x< -54 && z>6 || x< -55.9 && z> -12)continue;
    const color=Math.abs(i+.5)===30.5 || Math.abs(k+.5)===15.5 ? trim :
      swatches[Math.abs((i*323+k*713+i*k*57)%swatches.length)];
    const base=pos.length/3;
    for(const [a,b] of [[0,0],[0,1],[1,1],[1,0]]) {
      const u=(i+a)*1.8,v=(k+b)*1.52;
      const p=worldPoint(plan,u,0,v);
      pos.push(u,sample(p.x,p.z)-plan.y+.046,v);
      uv.push(a,b);colors.push(color.r,color.g,color.b);
    }
    ix.push(base,base+1,base+2,base,base+2,base+3);
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(ix);g.computeVertexNormals();
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.68});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 pavingUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npavingUV=uv;');
    shader.fragmentShader='varying vec2 pavingUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 rim=.5-abs(pavingUV-.5);
      vec2 blend=smoothstep(vec2(.002),vec2(.004)+fwidth(rim)*.5,rim);
      diffuseColor.rgb*=.9+.14*texture2D(uNycNoise,pavingUV*.48).r;
      diffuseColor.rgb*=.72+.28*blend.x*blend.y;
    `);
  };
  const mesh=new THREE.Mesh(g,mat);mesh.name='Oculus plaza • stone pavers';mesh.receiveShadow=true;
  return mesh;
}

function vestibule(plan,side,sign){
  const m=builder(),g=new THREE.Group();
  g.position.set(side*(DOOR-.47),side>0?plan.east:plan.west,0);
  g.rotation.y=side*Math.PI/2;
  const trim=0x70797b,bright=0xeae6df;
  {
    const x=sign*1.054;
    for(const u of [x-.993,x+.993])m.box(u,1.532,.02,.058,3.04,.092,trim);
    m.box(x,2.97,0,2.05,.13,.124,trim);
    m.box(x,.136,.016,2.05,.19,.116,trim);
    for(const y of [.86,1.15,1.206])m.box(x,y,.064,2.01,y<1?.077:.022,.044,bright);
    m.rod([sign*.31,.86,.14],[sign*.31,1.46,.14],.025,bright);
  }
  // Reflective doors stay at the top while the stairs descend behind them.
  const frame=new THREE.Mesh(m.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,metalness:.42,roughness:.39}));
  const panes=new THREE.Mesh(new THREE.BoxGeometry(2.108,2.83,.037),
    new THREE.MeshStandardMaterial({color:0x345163,roughness:.12,metalness:.25,emissive:0x10252b}));
  panes.position.set(sign*1.054,1.51,0);
  g.userData={side,sign};
  g.add(frame,panes);
  return g;
}

export function createOculusSite(group,physics,heightAt) {
  let model,plan,curb,inside,doors=[],canopy=[],visiting=false,near=false;
  function remove(){
    if(model){disposeStation(model);model=null;plan=null;doors=[];canopy=[];}
    if(inside){disposeStation(inside);inside=null;}
    if(near)physics?.replace('oculus',[]);
    near=false;
  }
  function show(p){
    if(!model)return;
    const q=localPoint(plan,p);
    for(const door of doors){
      const {side,sign}=door.userData;
      const distance=Math.hypot(q.x-door.position.x,q.z*.64);
      const t=clamp((4.7-distance)/2.65,0,1);
      door.position.z=-side*sign*2.09*t*t*(3-2*t);
    }
  }
  const site={
    get plan(){return plan;},
    get active(){return visiting;},
    prepare(gates=HALL_GATES){
      if(!model || inside)return;
      inside=createConcourse(plan,gates);
      inside.visible=visiting;
      const {people}=concourseCrowd(plan,gates);
      inside.userData.cast=people.filter(a=>Math.abs(a.localZ)<4).map(a=>a.member);
      group.add(inside);
      return inside;
    },
    visit(on,hall,gates){
      if(on && !model)site.update(hall);
      visiting=on;
      if(on)site.prepare(gates);
      if(inside)inside.visible=on;
      for(const o of canopy)o.layers[on?'enable':'disable'](SUBWAY_LAYER);
      if(model)model.visible=true;
      for(const door of doors)door.traverse(o=>o.layers[on?'enable':'disable'](SUBWAY_LAYER));
    },
    contacts(...args){inside?.userData.contacts(...args);},
    approach:show,
    update(p){
      const d=Math.hypot(p.x-OCULUS.x,p.z-OCULUS.z);
      if(d>790 && !visiting){remove();return;}
      if(d>670)return;
      const next=hallPlan(heightAt);
      if(plan && model && !visiting && (Math.abs(next.y-plan.y)>.09 || Math.abs(next.east-plan.east)>.1))remove();
      if(!model){
        plan=next;
        model=new THREE.Group();model.name='World Trade Center • Oculus';
        model.position.set(plan.x,plan.y,plan.z);model.rotation.y=plan.angle;
        canopy=vaultGeometry(plan);
        doors=[-1,1].flatMap(side=>[-1,1].map(sign=>vestibule(plan,side,sign)));
        model.add(...canopy,...doors,entranceBoards(plan));group.add(model);
        curb=null;
      }
      if(!curb && d<223){
        curb=plaza(plan,heightAt);model.add(curb);
        physics?.replace('oculus',siteBodies(plan));near=true;
      }
      show(p);
    },
    dispose:remove
  };
  return site;
}
