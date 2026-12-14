import {Vector4} from './vendor/three.module.min.js';

export const SUBWAY_LAYER=3;

// PointLights parented to the hall or train change Three's light counts
// as soon as the camera sees that layer. That relinks almost every street
// program while the player is on the stairs. Keep these emitters local to
// the station materials and move their uniforms with the train instead.
export function stationLamps(){
  const lamps={value:Array.from({length:4},()=>new Vector4())};
  function position(i,group,x,y,z,power){
    const a=group.rotation.y,c=Math.cos(a),s=Math.sin(a),p=group.position;
    lamps.value[i].set(p.x+c*x+s*z,p.y+y,p.z-s*x+c*z,group.visible?power:0);
  }
  function apply(material){
    material.onBeforeCompile=shader=>{
      shader.uniforms.stationLamp=lamps;
      shader.fragmentShader='uniform vec4 stationLamp[4];\n'+shader.fragmentShader.replace(
        '#include <lights_fragment_end>',/* glsl */`
        for(int i=0;i<4;i++){
          vec4 lamp=stationLamp[i];
          vec3 ray=(viewMatrix*vec4(lamp.xyz,1.)).xyz+vViewPosition;
          float r2=max(dot(ray,ray),.31);
          float reach=clamp(1.-.0001*r2*r2,0.,1.);
          float facing=max(dot(geometryNormal,ray)*inversesqrt(r2),0.);
          irradiance+=vec3(1.,.888,.687)*lamp.w*facing*reach*reach/r2;
        }
        #include <lights_fragment_end>`);
    };
    return material;
  }
  return {position,apply};
}
