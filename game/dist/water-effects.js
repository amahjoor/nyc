import * as THREE from './vendor/three.module.min.js';
import {shared} from './gfx-common.js';

// A bounded pool for drops, bubbles and silt. The first contact with
// water allocates one draw call. Nothing runs while the pool is empty.
const CAPACITY=512;
const PI2=2*Math.PI;
const particleVertex=`
  attribute vec3 surface;
  varying vec2 vSurface;
  uniform float screenHeight;
  void main(){
    vec4 eye=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(surface.x*screenHeight*projectionMatrix[1][1]/max(.12,-eye.z),1.,45.);
    vSurface=surface.yz;
  }`;
const particleFragment=`
  uniform vec3 light;
  varying vec2 vSurface;
  void main(){
    vec2 uv=gl_PointCoord*2.-1.;
    float r=dot(uv,uv);
    if(r>=1.)discard;
    float bubble=step(.5,vSurface.y);
    vec2 shine=uv+vec2(.29,.4);
    float glint=exp(-dot(shine,shine)*21.);
    float alpha=mix(.74-.45*r,.1+.66*smoothstep(.48,.89,r),bubble)+glint;
    vec3 tint=mix(vec3(.81,.94,.99),vec3(.39,.81,.78),bubble);
    gl_FragColor=vec4(tint*(light+.19)*(1.1+glint),vSurface.x*alpha*(1.-smoothstep(.78,1.,r)));
  }`;

export function createWaterEffects(scene){
  let siltAmount=0,spray=null,screen=null,write=0,busy=false;
  const pool=[],impact=new THREE.Vector4(0,0,5,0);
  function allocate(){
    const geometry=new THREE.BufferGeometry();
    for(const name of ['position','surface'])geometry.setAttribute(name,
      new THREE.BufferAttribute(new Float32Array(CAPACITY*3),3).setUsage(THREE.DynamicDrawUsage));
    const material=new THREE.ShaderMaterial({
      uniforms:{screenHeight:{value:720},light:shared.uNycAmbientSky},
      transparent:true,depthWrite:false,vertexShader:particleVertex,fragmentShader:particleFragment});
    spray=new THREE.Points(geometry,material);spray.frustumCulled=false;spray.renderOrder=3;
    spray.name='Surface spray and bubbles';spray.visible=false;scene?.add(spray);
  }
  function particle(x,y,z,vx,vy,vz,radius,life,kind,level){
    busy=true;
    const p=pool[write]??={};
    Object.assign(p,{x,y,z,vx,vy,vz,radius,life,kind,level,age:0});
    write=(write+1)%CAPACITY;
  }
  function emit({kind,x,y,z,amount=1,angle=0,depth=0,beam=0}){
    const big=kind==='splash', under=kind==='bubbles'||kind==='duckUnder';
    const r=big?Math.min(2,amount):kind==='resurface'?.53:.15+amount*.19;
    if(big || kind==='resurface' && impact.z>1)impact.set(x,z,0,r);
    if(!spray)allocate();
    const count=under?12:big?Math.ceil(170*r):14;
    const sin=Math.sin(angle),cos=Math.cos(angle);
    for(let i=0;i<count;i++){
      const t=Math.random()*PI2, lateral=Math.sin(t),forward=Math.cos(t);
      if(under){
        const f=.28+Math.random()*.24;
        particle(x+f*sin+lateral*.09,y-Math.max(.14,depth)+Math.random()*.09-.1,
          z+f*cos+forward*.09,.09*lateral,.45+Math.random()*.38,.09*forward,
          .005+Math.random()*.023,1.65+Math.random()*.9,1,y);
        continue;
      }
      const speed=r*(.66+Math.random()*1.94), rise=(.63+Math.random()*3)*r;
      const ahead=beam?forward*beam*1.6:forward*.27;
      const side=beam?lateral*beam:lateral*.24;
      const px=x+side*cos+ahead*sin,pz=z+ahead*cos-side*sin;
      const vx=(lateral*cos+forward*sin)*speed,vz=(forward*cos-lateral*sin)*speed;
      particle(px,y+.022,pz,vx,rise,vz,(.004+Math.random()**2*.016)*Math.min(1.25,r),rise*.21+.055,0,y);
      if(big && i%4===0)particle(px,y-.13-Math.random()*.85*r,pz,vx*.11,.58,vz*.11,.014,1.8,1,y);
    }
  }
  function update(dt,height,eye,immersed){
    dt=Math.max(0,Math.min(.12,dt));
    if(impact.z<4)impact.z+=dt;
    if(immersed){
      // Occlude distant sky/harbor geometry beyond the underwater fog.
      if(!screen){
        screen=new THREE.Mesh(new THREE.SphereGeometry(23,24,14),
          new THREE.MeshBasicMaterial({color:0x061819,side:THREE.BackSide}));
        screen.renderOrder=-40;screen.name='Underwater visibility limit';scene?.add(screen);
      }
      screen.position.copy(eye);
      if(!spray)allocate();
      siltAmount+=dt*65;
      while(siltAmount>=1){
        siltAmount--;
        particle(eye.x+(Math.random()-.5)*11,eye.y+(Math.random()-.5)*9,eye.z+(Math.random()-.5)*11,
          .048,-.018,.026,.003+Math.random()*.008,3.1,2,eye.y+4.5);
      }
    }else siltAmount=0;
    if(screen)screen.visible=immersed;
    if(!busy)return;
    const {geometry,material}=spray;
    const {position,surface}=geometry.attributes;
    let n=0;
    for(const p of pool){
      if((p.age+=dt)>=p.life)continue;
      const bubble=p.kind===1,silt=p.kind===2;
      if(silt && !immersed){p.age=p.life;continue;}
      if(!p.kind)p.vy-=9.81*dt;
      p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
      if(!silt && (bubble?p.y>=p.level:p.y<p.level)){p.age=p.life;continue;}
      const fade=1-p.age/p.life;
      position.setXYZ(n,p.x+(bubble?.04*Math.sin(p.age*11):0),p.y,p.z);
      surface.setXYZ(n++,p.radius,silt?.24*Math.sin(fade*Math.PI):Math.min(1,fade*2),bubble?1:0);
    }
    spray.visible=n>0;
    if(!n){busy=false;return;}
    material.uniforms.screenHeight.value=height||720;
    geometry.setDrawRange(0,n);position.needsUpdate=surface.needsUpdate=true;
  }
  function dispose(){
    for(const object of [screen,spray])if(object){
      scene?.remove(object);object.geometry.dispose();object.material.dispose();
    }
  }
  return {impact,emit,update,dispose};
}
