// Led displays and printed bus shelter campaigns share one GPU atlas.
// Keeping a shelter alive across a trip out of Times Square must keep its
// poster available even after the last tower has left the scene.
import * as THREE from './vendor/three.module.min.js';
import {shared} from './gfx-common.js';
const atlas={value:null},ready={value:false};
let users=0;

export function screenMaterial() {
  users++;
  const material = new THREE.MeshBasicMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  material.name = 'Times Square LED displays';
  material.onBeforeCompile = (shader, renderer) => {
    if (renderer?.isWebGLRenderer && !atlas.value) {
      atlas.value = new THREE.TextureLoader().load(
        new URL('./assets/times-square-campaigns.webp', import.meta.url).href,
        () => {
          ready.value = true;
        },
      );
      atlas.value.colorSpace = THREE.SRGBColorSpace;
      atlas.value.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
    Object.assign(shader.uniforms, { adAtlas: atlas, adReady: ready, adTime: shared.uNycTime, adNight: shared.uNycNight });
    shader.vertexShader = 'attribute vec4 aSign; varying vec4 vSign; varying vec2 vAdUV;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSign = aSign; vAdUV = uv;');
    shader.fragmentShader = `varying vec4 vSign; varying vec2 vAdUV;
      uniform sampler2D adAtlas; uniform bool adReady; uniform float adTime; uniform float adNight;
      vec3 campaign(float id, vec2 uv, float aspect){
        bool wide = aspect > 1.55;
        float imageRatio = wide ? 418.0/174.0 : 1.0;
        // Preserve the proportions of the photography. Very long ribbons repeat a complete campaign.
        float repeats = max(1.0, floor(aspect/imageRatio + .5));
        vec2 tile = vec2(fract(uv.x*repeats),uv.y);
        float ratio = aspect / (imageRatio*repeats);
        tile = (tile-.5)*vec2(min(1.0,ratio),min(1.0,1.0/ratio))+.5;
        vec2 extent = vec2(418.0,wide?174.0:418.0);
        vec2 origin = vec2(mod(id,3.0)*418.0,(2.0-floor(id/3.0))*592.0 + (wide?0.0:174.0));
        vec2 at = (origin + 2.0 + tile*(extent-4.0))/vec2(1254.0,1776.0);
        // Derive the mip level before wrapping repeated content or changing campaigns.
        vec2 slope = vec2(repeats,1.0)*vec2(min(1.0,ratio),min(1.0,1.0/ratio))*(extent-4.0)/vec2(1254.0,1776.0);
        return textureGrad(adAtlas,at,dFdx(uv)*slope,dFdy(uv)*slope).rgb;
      }
      ` + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
        float sequence = adTime*vSign.z + vSign.w;
        // Interpolation can put an integer campaign just below an atlas row boundary.
        float id = mod(floor(vSign.x+.5) + floor(sequence)*4.0,9.0);
        vec3 picture = vec3(.13,.16,.2);
        if(adReady){
          picture = campaign(id,vAdUV,vSign.y);
          float fade = smoothstep(.94,1.0,fract(sequence));
          if(fade>0.0) picture=mix(picture,campaign(mod(id+4.0,9.0),vAdUV,vSign.y),fade);
        }
        // Zero-rate panels are printed and lit from inside. Leave out
        // the cabinet grid and let fluorescent tubes fall off at the edge.
        if(vSign.z==0.0){
          vec2 d=abs(vAdUV-.5);
          float rim=1.-.21*smoothstep(.41,.5,max(d.x,d.y));
          diffuseColor.rgb=picture*rim*mix(1.18,.94,adNight);
        }else{
        vec2 cabinet=vAdUV*vec2(vSign.y,1.0)*12.0;
        vec2 edge=min(fract(cabinet),1.0-fract(cabinet));
        vec2 px=max(fwidth(cabinet),vec2(.001));
        vec2 joint=(1.0-smoothstep(vec2(.001),px+.002,edge))*(1.0-smoothstep(vec2(.015),vec2(.12),px));
        diffuseColor.rgb=picture*(1.0-.18*max(joint.x,joint.y))*mix(1.58,1.13,adNight);
        }
      `,
    );
  };
  function release(){
    material.removeEventListener('dispose',release);
    if(--users===0){
      atlas.value?.dispose();atlas.value=null;ready.value=false;
    }
  }
  material.addEventListener('dispose',release);
  return material;
}
