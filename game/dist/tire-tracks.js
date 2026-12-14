import * as THREE from './vendor/three.module.min.js';

// Four vertices per short ribbon. Age the rubber in the shader, so a
// driver looking back after a slide doesn't upload the same street again.
const lifetime=36;
const vertexShader=`
  attribute vec4 tread;
  varying vec4 mark;
  void main(){
    mark=tread;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader=`
  uniform float clock;
  varying vec4 mark;
  float hash(vec2 p){
    vec3 h=fract(p.xyx*vec3(.113,.101,.097));
    h+=dot(h,h.yzx+19.19);
    return fract((h.x+h.y)*h.z);
  }
  void main(){
    float age=clock-mark.z;
    float u=abs(mark.x);
    float coverage=1.-smoothstep(.7,1.,u);
    float grain=hash(floor(mark.xy*vec2(13.,22.)));
    float groove=1.-smoothstep(.024,.087,abs(u-.44));
    float fade=1.-smoothstep(${lifetime*.42},${lifetime}.0,age);
    float opacity=mark.w*coverage*fade*(.78+.22*grain-.3*groove);
    if(opacity<.007)discard;
    gl_FragColor=vec4(.005,.005,.006,opacity);
  }`;

export function createTireTracks(scene,capacity=1536){
  const position=new THREE.BufferAttribute(new Float32Array(capacity*12),3).setUsage(THREE.DynamicDrawUsage);
  const tread=new THREE.BufferAttribute(new Float32Array(capacity*16),4).setUsage(THREE.DynamicDrawUsage);
  const index=[];
  for(let i=0;i<capacity*4;i+=4)index.push(i,i+1,i+2,i+2,i+1,i+3);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',position);g.setAttribute('tread',tread);
  g.setIndex(index);g.setDrawRange(0,0);
  const clock={value:0};
  const material=new THREE.ShaderMaterial({
    uniforms:{clock},vertexShader,fragmentShader,transparent:true,depthWrite:false,
    side:THREE.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
  });
  const mesh=new THREE.Mesh(g,material);
  mesh.name='Rubber on pavement';mesh.frustumCulled=false;mesh.visible=false;
  mesh.renderOrder=-2;
  scene?.add(mesh);
  const rolling=new Map();
  let sequence=0,frame=0,last=-Infinity;

  function pair(i,p,nx,nz){
    const dx=nx*.102,dz=nz*.102;
    position.setXYZ(i,p.x-dx,p.y,p.z-dz);position.setXYZ(i+1,p.x+dx,p.y,p.z+dz);
    tread.setXYZW(i,-1,p.length,p.time,p.strength);
    tread.setXYZW(i+1,1,p.length,p.time,p.strength);
  }

  function contact(history,i,source,slip,wet,sin,cos){
    if(!(slip>.04) || source.supported?.[i]===false){history[i]=null;return;}
    const front=i%2===1, axle=front?source.front:source.rear;
    const sign=i<2?-1:1,side=sign*Math.abs(axle?.x??.76),along=axle?.z??(front?1.25:-1.23);
    const x=source.x+side*cos+along*sin,z=source.z-side*sin+along*cos;
    const y=(source.wheelHeights?.[i]??source.y)+.018;
    const p=history[i],strength=.65*slip*(1-.88*wet);
    const dx=p?x-p.x:0,dz=p?z-p.z:0,d=Math.hypot(dx,dz);
    // Do not bridge a missing contact, a teleport, or a change of deck.
    if(!p || p.deck!==source.transportId || clock.value-p.time>.26 || d>4 || Math.abs(y-p.y)>.08+.26*d){
      history[i]={x,y,z,deck:source.transportId,time:clock.value,length:0,strength:0};
      return;
    }
    if(d<.128)return;
    const nx=dz/d,nz=-dx/d;
    if(p.length && nx*p.nx+nz*p.nz<.3){history[i]=null;return;}
    const start=(sequence++%capacity)*4;
    pair(start,p,p.nx??nx,p.nz??nz);
    p.x=x;p.y=y;p.z=z;p.nx=nx;p.nz=nz;
    p.length+=d;p.time=last=clock.value;p.strength=strength;
    pair(start+2,p,nx,nz);
  }
  return {
    mesh,
    update(dt,sources,wet=0){
      if(!(dt>0))return;
      clock.value+=dt;frame++;
      const before=sequence;
      for(const source of sources){
        if(!(source.skid>0))continue;
        let history=rolling.get(source.id);
        if(!history){history=[];rolling.set(source.id,history);}
        history.frame=frame;
        const sin=Math.sin(source.angle),cos=Math.cos(source.angle);
        for(let i=0;i<4;i++)contact(history,i,source,i%2?source.frontSkid:source.rearSkid,wet,sin,cos);
      }
      for(const [key,history] of rolling)if(history.frame!==frame)rolling.delete(key);
      mesh.visible=clock.value-last<lifetime;
      if(!mesh.visible && sequence){
        sequence=0;g.setDrawRange(0,0);
      }else if(sequence>before){
        g.setDrawRange(0,6*Math.min(sequence,capacity));
        for(const attr of [position,tread]){
          const size=4*attr.itemSize,start=before%capacity,count=Math.min(capacity,sequence-before);
          const end=Math.min(capacity,start+count);
          attr.clearUpdateRanges();
          attr.addUpdateRange(start*size,(end-start)*size);
          if(start+count>end)attr.addUpdateRange(0,(start+count-end)*size);
          attr.needsUpdate=true;
        }
      }
    },
    dispose(){mesh.removeFromParent();g.dispose();material.dispose();rolling.clear();}
  };
}
