import { DOCKS } from './bikes.js';
import * as THREE from './vendor/three.module.min.js';
import { builder } from './metalwork.js';
import { bindCitySurface, CITY_SURFACE_GLSL } from './city-materials.js';
import { snapToKerb } from './kerb-index.js';

const length=1.155, depth=.55;
const {sin,cos,PI}=Math;

// Open soil at pavement grade. Both variants share one surface material.
// The leaves fold along the midrib. Only the trunk carries a collider.
export function treeBed(garden){
  const model=builder(), {box,rod,loft}=model;
  let seed=garden?713:137;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const soil=[];
  for(let j=-3;j<=3;j++){
    const row=[];
    for(let i=-6;i<=6;i++){
      const x=i*length/6,z=j*depth/3;
      const h=.008+.054*Math.exp(-14*(x*x+z*z))+rand()*.006;
      row.push([x,h,z]);
    }
    soil.push(row);
  }
  loft(soil,0x634a36,0);
  for(const side of [-1,1]){
    box(0,.001,side*depth,2*length+.074,.023,.039,0x786e5f,2);
    box(side*(length+.016),.001,0,.041,.023,2*depth,0x847969,2);
  }
  for(let i=0;i<7;i++){
    const a=i*.897+rand()*.48,d=.24+.23*rand(),k=a+rand()*.32;
    const fork=[sin(k)*d*.58,.029,cos(k)*d*.58];
    rod([sin(a)*.051,.071,cos(a)*.051],fork,.055,0x453224,1,.023,6);
    rod(fork,[sin(a)*d,.005,cos(a)*d],.023,0x493829,1,.009,6);
  }
  // A little litter accumulates at the ends of the opening.
  for(let i=0;i<34;i++){
    const x=(rand()-.5)*2.22,z=(rand()-.5)*1.;
    const a=rand()*PI*2,w=.008+rand()*.04;
    const colour=[0x796151,0x937851,0x514333,0xac8044,0x8a6944][i%5];
    const g=new THREE.OctahedronGeometry(1,0);
    g.scale(w,.006+rand()*.007,w*.54).rotateY(a);
    model.add(g.translate(x,.015+.047*Math.exp(-14*(x*x+z*z)),z),colour,2);
  }
  function leaves(x,z,count,height,wide){
    for(let l=0;l<count;l++){
      const a=l*2.4+rand()*.81,d=.082+rand()*.119;
      const h=height*(.58+rand()*.51),w=wide*(.66+rand()*.45);
      const strip=[];
      for(const t of [0,.49,.86,1]){
        const spread=w*(.012+sin(t*PI));
        const r=d*(t*t*.56+.44*t),y=.023+h*(1.83*t-t*t);
        const dx=x+r*sin(a),dz=z+r*cos(a);
        strip.push([[dx-spread*cos(a),y-spread*.46,dz+spread*sin(a)],
          [dx,y,dz],[dx+spread*cos(a),y-spread*.54,dz-spread*sin(a)]]);
      }
      const c=[0x5e792d,0x99a754,0x708937,0x425f26,0x527033,0x607742][Math.floor(6*rand())];
      loft(strip,c,3);
    }
  }
  if(garden){
    for(const side of [-1,1]){
      for(let i=-1;i<=1;i++){
        leaves(side*(.96-.108*rand()),i*.289,9,.21+rand()*.122,.033);
        leaves(side*(.51+.131*rand()),i*.29,7,.138+rand()*.082,.025);
      }
      leaves(.02,side*.356,8,.19,.019);
    }
  }else{
    for(let i=0;i<5;i++)leaves((i%2?1:-1)*(.56+rand()*.47),.396*(i>2?1:-1),4,.067,.01);
  }
  return model.geometry();
}

export function treeBedMaterial(){
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94,side:THREE.DoubleSide});
  material.name='Soil and ground cover';
  material.onBeforeCompile=(shader,renderer)=>{
    bindCitySurface(shader,renderer,'soil');
    shader.vertexShader='attribute float finish; varying vec4 vSoil;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
        vSoil=vec4(position,finish);`);
    shader.fragmentShader=CITY_SURFACE_GLSL+'varying vec4 vSoil;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
        vec3 soil=uCitySurfaceReady?texture2D(uCitySurface,vSoil.xz*.58).rgb:vec3(.5);
        float r=length(vSoil.xz);
        float grain=clamp(3.15*soil.r-.56,.23,1.9);
        if(vSoil.w<.5){
          diffuseColor.rgb*=grain*grain*(.21+.77*smoothstep(.08,.54,r));
          float d=min(.55-abs(vSoil.z),1.155-abs(vSoil.x));
          diffuseColor.rgb*=.53+.47*smoothstep(.013,.092,d);
        }else if(vSoil.w>2.5){
          diffuseColor.rgb*=.34+.94*smoothstep(.04,.28,vSoil.y);
        }else diffuseColor.rgb*=.58+.64*soil.r;
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        if(vSoil.w<.5)normal=normalize(normal+mat3(viewMatrix)*vec3(soil.g-.5,0.,.5-soil.b));`);
  };
  return material;
}

// Sample the same ground beneath all four corners. A rigid bed or grate
// can follow grade but cannot span a discontinuity in the survey.
export function fitSlab(matrix,x,z,nx,nz,a,b,surface,pavement,heightAt){
  const corners=[];
  for(const i of [-a,a])for(const j of [-b,b]){
    const u=x+nz*i+nx*j,v=z-nx*i+nz*j;
    if(pavement && pavement(u,v)!==surface)return false;
    corners.push(heightAt(u,v));
  }
  if(pavement && pavement(x,z)!==surface)return false;
  const [p,q,r,s]=corners,y=(p+q+r+s)*.25;
  if(!Number.isFinite(y) || Math.abs(p+s-q-r)>.038 ||
     Math.abs(heightAt(x,z)-y)>.012 || Math.max(...corners)-Math.min(...corners)>.185)return false;
  matrix.set(nz,0,nx,x, (r+s-p-q)/(4*a),1,(q+s-p-r)/(4*b),y, -nx,0,nz,z, 0,0,0,1);
  return true;
}

export function plantBeds({trees,kerbs,wells,beds,pavement,heightAt,occupied,focus,range,poles,lamps,bases,stops,docks}){
  wells.count=beds.count=0;
  if(!trees || !pavement)return;
  const matrix=new THREE.Matrix4(),scale=new THREE.Vector3(),placed=[];
  for(const tree of trees){
    const {x,z,radius}=tree;
    if(radius>.327 || Math.hypot(x-focus.x,z-focus.z)>Math.min(106,range))continue;
    const edge=snapToKerb(kerbs,x,z,1.34);
    if(!edge || edge.room<1.57 || edge.distance<.53 || occupied?.(x,z))continue;
    const {nx,nz}=edge;
    if(pavement(edge.x+.44*nx,edge.z+.44*nz)!=='road')continue;
    const overlaps=p=>{
      const dx=p.x-x,dz=p.z-z;
      return Math.abs(dx*nz-dz*nx)<length+(p.radius??.18) &&
        Math.abs(dx*nx+dz*nz)<depth+(p.radius??.18);
    };
    if(poles?.some(overlaps) || lamps?.some(overlaps) || bases.some(overlaps) ||
       stops.some(p=>Math.hypot(p.x-x,p.z-z)<3.68) ||
       placed.some(p=>Math.hypot(p.x-x,p.z-z)<2.6))continue;
    // A gap around the tree may split one continuous dock foundation.
    if(docks?.some(row=>{
      const dx=x-row.x,dz=z-row.z,a=dx*row.tx+dz*row.tz;
      if(Math.abs(dx*row.nx+dz*row.nz)>1.71)return false;
      if(Math.abs(a-(row.terminal??(-row.docks*DOCKS.pitch*.5-.32)))<1.44)return true;
      for(let i=0;i<row.docks;i++)if(!(row.blocked&(1<<i)) &&
        Math.abs(a-(i-(row.docks-1)/2)*DOCKS.pitch)<1.44)return true;
      return false;
    }))continue;
    // Keep a continuous route on the inside of the bed. On the
    // narrowest streets shrink the opening and omit the planting.
    let b=Math.min(depth,edge.distance-.211);
    while(b>=.335 && pavement(x-nx*(b+1.21),z-nz*(b+1.21))!=='sidewalk')b-=.084;
    if(b<.335 || radius>b-.15)continue;
    const a=b<.45?.905:length;
    if(!fitSlab(matrix,x,z,nx,nz,a,b,'sidewalk',pavement,heightAt))continue;
    const seed=Math.abs(Math.sin(x*97+z*5));
    const to=b>.422 && seed>.32 && !tree.pose?beds:wells;
    if(to.count>=to.instanceMatrix.count)continue;
    scale.set(a/length,1,b/depth);
    matrix.scale(scale);
    to.setMatrixAt(to.count++,matrix);
    placed.push(tree);
  }
}
