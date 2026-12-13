import {Vector4,InstancedBufferAttribute,DynamicDrawUsage} from './vendor/three.module.min.js';

// A pass-by should briefly dissolve around the lens, never push the boom
// into the player's back. Only the main chase view gets a sight line.
const lens={value:new Vector4()}, line={value:new Vector4()};
export function followFigure(camera,target) {
  const a=lens.value, b=line.value;
  if(!camera || !target){a.w=0;return;}
  const {x,y,z}=camera.position, dx=target.x-x,dz=target.z-z;
  const length=Math.hypot(dx,dz);
  a.set(x,y,z,length>.48?1:0);
  const f=1/Math.max(.48,length);
  b.set(dx*f,dz*f,length,target.y+1.35-y);
}

export function bindSightLine(shader) {
  shader.uniforms.figureLens=lens;
  shader.uniforms.figureLine=line;
  shader.vertexShader=/* glsl */`
    uniform vec4 figureLens,figureLine;
    float sight(vec3 root, float radius) {
      vec3 eye=cameraPosition-root;
      vec3 gap=eye;
      gap.y-=clamp(eye.y,.04,2.18);
      float nearEye=smoothstep(.285,.455,length(gap));
      if(figureLens.w<.5 || distance(cameraPosition,figureLens.xyz)>.04)return nearEye;
      vec2 dir=figureLine.xy;
      float along=-dot(eye.xz,dir);
      float side=abs(dot(eye.xz,vec2(dir.y,-dir.x)));
      float y=eye.y+figureLine.w*along/max(.48,figureLine.z);
      float height=smoothstep(-.12,.12,y)*(1.-smoothstep(1.98,2.35,y));
      float reach=smoothstep(-.34,.08,along)*(1.-smoothstep(figureLine.z-.46,figureLine.z-.05,along));
      float width=radius+.14*(1.-smoothstep(.7,2.4,along));
      float occludes=1.-smoothstep(width-.13,width+.14,side);
      return min(nearEye,1.-height*reach*occludes);
    }
  `+shader.vertexShader;
}

export const fadeThreshold='fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))';

// The centre of a raised cup or phone may be half a metre from the
// owner's root. Fade by that same root, including when several people
// hold instances of the same item in one draw.
const litProps=new WeakSet();
export function propOwner(mesh,at,root){
  let link=mesh.geometry.attributes.propRoot;
  if(!link){
    link=new InstancedBufferAttribute(new Float32Array(3*mesh.instanceMatrix.count),3);
    link.setUsage(DynamicDrawUsage);
    mesh.geometry.setAttribute('propRoot',link);
  }
  link.setXYZ(at,root.x,root.y,root.z);
  link.needsUpdate=true;
  const m=mesh.material;
  if(litProps.has(m))return;
  litProps.add(m);
  const key=m.customProgramCacheKey(),before=m.onBeforeCompile;
  m.customProgramCacheKey=()=>key+'-carried';
  m.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    bindSightLine(shader);
    const fade='flat varying float ownerFade;\n';
    shader.vertexShader=fade+'attribute vec3 propRoot;\n'+shader.vertexShader.replace(
      '#include <project_vertex>', 'ownerFade=sight((modelMatrix*vec4(propRoot,1.)).xyz,.39);\n#include <project_vertex>');
    shader.fragmentShader=fade+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\nif(ownerFade<1. && ownerFade<='+fadeThreshold+')discard;');
  };
  m.needsUpdate=true;
}
