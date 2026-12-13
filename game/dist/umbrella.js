import {bindSightLine,fadeThreshold} from './figure-view.js';
import * as THREE from './vendor/three.module.min.js';
import { shareUniforms } from './gfx-common.js';

const covers=[0x262a2f,0x333944,0x2c4d78,0xaa2832,0x22232b,0x735e8b,
  0x266863,0xe7a839,0x476283,0x22282b,0xcebfad,0x283441,0xb1614d,0x3e4449];
const TAU=Math.PI*2;

// The decision follows a person, independent of crowd order, camera moves
// or time spent waiting to cross. Never occupy a hand reserved by gameplay.
export function rainCover(actor,look,clip,from,blend,carry,reaction,room){
  if(!actor?.run || room>=0 || carry || reaction || actor.sitting || actor.seat || actor.visit ||
    actor.escape || actor.serviceOwner || actor.talkingTo || actor.busPassenger || actor.preparation ||
    actor.onPhone || actor.contactActor || actor.player)return -1;
  if(clip!=='walk' && clip!=='idle')return -1;
  if(from && blend>0 && from!=='walk' && from!=='idle')return -1;
  if(!['walk','rest','wait','cross'].includes(actor.state) || !Number.isFinite(look?.height))return -1;
  const seed=Math.imul(Math.floor(look.height*1e7)+7919*(look.member||0),0x45d9f3b)>>>0;
  if(seed%100>=42)return -1;
  return (seed>>>8)%covers.length;
}

// One tensioned, eight-panel canopy. Local origin is the gripping hand.
// Separate vertices at the radial seams preserve the fold on each rib.
export function umbrellaGeometry(){
  const position=[],colour=[],index=[],fabric=[],tone=new THREE.Color();
  function vertex(p,c,dye=0){
    position.push(...p);
    tone.setHex(c);
    colour.push(tone.r,tone.g,tone.b);fabric.push(dye);
    return fabric.length-1;
  }
  function strut(p,q,r,c,n=5,r2=r){
    const a=new THREE.Vector3(...p),b=new THREE.Vector3(...q);
    const dir=b.clone().sub(a).normalize();
    const u=new THREE.Vector3(Math.abs(dir.y)>.9?1:0,Math.abs(dir.y)>.9?0:1,0).cross(dir).normalize();
    const v=dir.clone().cross(u);
    const start=fabric.length;
    for(let i=0;i<n;i++){
      const f=i*TAU/n,h=u.clone().multiplyScalar(Math.cos(f)).addScaledVector(v,Math.sin(f));
      vertex(a.clone().addScaledVector(h,r).toArray(),c);
      vertex(b.clone().addScaledVector(h,r2).toArray(),c);
      const j=start+2*i,k=start+2*((i+1)%n);
      index.push(j,k,k+1,j,k+1,j+1);
    }
  }
  const dome=(s,t)=>{
    const angle=s*TAU/8,pleat=Math.abs(Math.sin(Math.PI*s));
    const radius=.561*t*(1-.055*pleat*t*t);
    return [radius*Math.cos(angle),.895-.274*(.155*t+.845*t*t)-.018*t*pleat,radius*Math.sin(angle)];
  };
  const nickel=0xb2b9b6,black=0x222327;
  for(let sector=0;sector<8;sector++){
    const panel=sector%2?0xf1f3f2:0xfafafa;
    for(const [k,t] of [.008,.25,.5,.7,.84,.94,.982,1].entries()){
      for(let j=0;j<=6;j++){
        const p=dome(sector+j/6,t);
        const i=vertex(p,t===1?0x999a9a:j===0||j===6?0xc5c9cd:panel,1);
        if(k && j)index.push(i-8,i-7,i-1,i-7,i,i-1);
      }
    }
    const rib=t=>{const p=dome(sector,t);p[1]-=.007;return p;};
    for(let j=0;j<4;j++)strut(rib(j/4),rib((j+1)/4),.0038,black,4);
    strut([0,.651,0],rib(.51),.0039,nickel);
    strut(rib(.984),rib(1.018),.006,black);
  }
  strut([0,-.07,0],[0,.91,0],.008,nickel,8);
  strut([0,.594,0],[0,.671,0],.018,black,8,.023);
  strut([0,.883,0],[0,.911,0],.043,black,10,.013);
  strut([0,.908,0],[0,.954,0],.011,black,8,.006);
  // A curved grip with a brass ferrule.
  const grip=0x513728;
  strut([0,-.087,0],[0,.053,0],.013,grip,9);
  strut([0,.049,0],[0,.065,0],.014,0xbd965c,9);
  const arc=i=>[0,-.086-.041*Math.sin(i*Math.PI/7),.041*(1-Math.cos(i*Math.PI/7))];
  for(let i=0;i<7;i++)strut(arc(i),arc(i+1),.013,grip,6);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colour,3));
  g.setAttribute('fabric',new THREE.Uint8BufferAttribute(fabric,1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function canopyMaterial(){
  const material=new THREE.MeshStandardMaterial({color:0xffffff,side:THREE.DoubleSide,
    roughness:.43,metalness:.075,vertexColors:true});
  material.onBeforeCompile=shader=>{
    const vars='flat varying float umbrellaFade; varying vec3 umbrellaLocal; varying float nylon;\n';
    shader.vertexShader=vars+'attribute vec3 clothTone; attribute float fabric;\n'+
      shader.vertexShader.replace('#include <color_vertex>',`
        #include <color_vertex>
        vColor.rgb*=mix(vec3(1.),clothTone,fabric);
        umbrellaLocal=position;nylon=fabric;
        umbrellaFade=sight((modelMatrix*instanceMatrix[3]).xyz-vec3(0.,1.27,0.),.54);`);
    bindSightLine(shader);
    shader.fragmentShader=vars+shader.fragmentShader
      .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        if(umbrellaFade<1. && umbrellaFade<=${fadeThreshold})discard;`)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        // The ripples and bead highlights move down the taut nylon,
        // independently of the walk cycle. Mip away before they sparkle.
        vec2 panel=umbrellaLocal.xz;
        float r=max(length(panel),.004);
        vec2 slope=panel/r;
        vec4 pearls=texture2D(uNycNoise,panel*.94);
        vec4 runoff=texture2D(uNycNoise,vec2(atan(slope.y,slope.x)*.63662,r*.71-uNycTime*.088));
        float drop=clamp(smoothstep(.736,.94,pearls.a)*.86+
          smoothstep(.735,.92,runoff.a)*smoothstep(.38,.65,pearls.g),0.,1.);
        if(nylon>.5){
          roughnessFactor=gl_FrontFacing?.385-drop*.24:.61;
          diffuseColor.rgb*=gl_FrontFacing?.97+.13*pearls.g:.53;
        }`)
      .replace('#include <opaque_fragment>',`
        if(nylon>.5 && gl_FrontFacing){
          float edge=pow(clamp(1.-dot(normal,normalize(vViewPosition)),0.,1.),3.);
          vec3 sky=vec3(.53,.68,.92)*(1.-uNycNight*.75);
          outgoingLight+=sky*(.13*edge+drop*(.24+.46*edge));
        }
        #include <opaque_fragment>`);
  };
  shareUniforms(material);
  return material;
}

// Body movement already includes shoulder sway, wrist bend and weight
// transfer. Rotate a rigid umbrella around that moving point of support.
export function createUmbrellas(capacity){
  const geometry=umbrellaGeometry(),material=canopyMaterial();
  const shades=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3);
  shades.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('clothTone',shades);
  const mesh=new THREE.InstancedMesh(geometry,material,capacity);
  mesh.name='Rain umbrellas';mesh.count=0;mesh.visible=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.receiveShadow=true;mesh.castShadow=true;
  const scale=new THREE.Vector3(),colour=new THREE.Color(),turn=new THREE.Euler(0,0,0,'YXZ'),frame=new THREE.Matrix4();
  return {
    mesh,
    begin(){mesh.count=0;},
    add(shade,grip,heading,height,time){
      if(mesh.count>=capacity)return;
      const i=mesh.count++,size=Math.min(1.14,Math.max(.83,height/1.74));
      const roll=.011*Math.sin(time*3.3+shade)+.016*(shade%4);
      turn.set(-.163+.013*Math.sin(time*2.3+shade),heading,roll);
      frame.makeRotationFromEuler(turn).scale(scale.setScalar(size)).setPosition(grip);
      mesh.setMatrixAt(i,frame);
      colour.setHex(covers[shade]);
      shades.setXYZ(i,colour.r,colour.g,colour.b);
    },
    end(){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)return;
      for(const attr of [mesh.instanceMatrix,shades]){
        attr.clearUpdateRanges();
        attr.addUpdateRange(0,mesh.count*attr.itemSize);
        attr.needsUpdate=true;
      }
      mesh.computeBoundingSphere();
    },
    dispose(){mesh.removeFromParent();mesh.dispose();geometry.dispose();material.dispose();},
  };
}
