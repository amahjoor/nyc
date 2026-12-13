import * as THREE from './vendor/three.module.min.js';
import { bindCitySurface, CITY_SURFACE_GLSL } from './city-materials.js';

// The trunk is one metre tall and one diameter across. The instance
// supplies the census girth and height below the crown. Closely spaced
// rings at the bottom form the buttresses where the bark meets soil.
export function flaredTrunk(){
  const sides=12,positions=[],uv=[],indices=[];
  const profile=[[-.014,.72],[.014,.632],[.055,.52],[.14,.47],[.47,.413],[.79,.383],[1,.335]];
  for(let j=0;j<profile.length;j++){
    const [y,r]=profile[j];
    const flare=Math.max(.0,1-y*11.);
    for(let i=0;i<=sides;i++){
      const a=2*Math.PI*i/sides;
      const twist=a+.063*Math.sin(y*5.3);
      const rib=1+.054*Math.sin(3*a)+.023*Math.sin(7*a)+flare*.227*Math.cos(5*a);
      positions.push(r*rib*Math.sin(twist)+.071*Math.sin(y*7),y,r*rib*Math.cos(twist)-.082*y*y);
      uv.push(i/sides,y);
      if(j>0 && i>0){
        const b=j*(sides+1)+i,a=b-sides-1;
        indices.push(a-1,a,b,b,b-1,a-1);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  const n=g.attributes.normal,v=new THREE.Vector3(),w=v.clone();
  for(let i=0;i<n.count;i+=sides+1){
    v.fromBufferAttribute(n,i).add(w.fromBufferAttribute(n,i+sides)).normalize();
    n.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i+sides,v.x,v.y,v.z);
  }
  return g;
}

export function trunkMaterial(){
  const material=new THREE.MeshStandardMaterial({color:0x655447,roughness:.95});
  material.name='Tree bark';
  material.onBeforeCompile=(shader,renderer)=>{
    bindCitySurface(shader,renderer,'bark');
    shader.vertexShader='varying vec4 vBark;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float width=length(instanceMatrix[0].xyz);
      float height=length(instanceMatrix[1].xyz)*position.y;
      float phase=fract(dot(instanceMatrix[3].xz,vec2(.131,-.241)));
      vBark=vec4(uv.x*max(1.,floor(width*3.4+.5))+.43*phase,height*.942+phase,height,phase);`);
    shader.fragmentShader=CITY_SURFACE_GLSL+'varying vec4 vBark;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
        vec3 fibre=uCitySurfaceReady?texture2D(uCitySurface,vBark.xy).rgb:vec3(.5);
        float ridge=clamp(2.89*fibre.r-.42,.18,1.94);
        float bottom=smoothstep(.0,.43,vBark.z);
        diffuseColor.rgb*=ridge*ridge*(.43+.59*bottom)*(.78+.41*vBark.w);
        diffuseColor.g+=.012*(1.-bottom)*ridge;
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 up=viewMatrix[1].xyz;
        vec3 side=cross(up,normal);
        normal=normalize(normal+.72*(side*(fibre.g-.5)+up*(fibre.b-.5)));`);
  };
  return material;
}
