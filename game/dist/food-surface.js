import {shared,createNoiseTexture} from './gfx-common.js';
import {cupLabels} from './cup-art.js';
import {coldFinish} from './cold-surface.js';
import {foodRelief} from './food-relief.js';
// One material for every serving. Colour is carried by the vertices, and so is
// how wet each part is: sauce and glazed china shine, bread and paper do not.
import * as T from './vendor/three.module.min.js';

let atlas,ready;
// Grocery print shares one atlas with prepared servings, including room displays.
export const PLAIN_UV=[.995,.5];
export function printUV(tile,u,v){
  return [(tile%3+.012+.976*u)/3*(1536/1552),1-(Math.floor(tile/3)+1-.012-.976*v)/3];
}

export function ingredientMap(){
  if(!atlas && typeof document!=='undefined'){
    let finish;
    ready=new Promise(resolve=>{finish=resolve;});
    atlas=new T.TextureLoader().load(new URL('./assets/grocery-labels.jpg',import.meta.url).href,finish,undefined,()=>finish(null));
    atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=8;
  }
  return atlas||null;
}
// A gallery still is captured once, so its printed surfaces must finish loading first.
export function readyIngredientMap(){ingredientMap();return ready || Promise.resolve(null);}
export function servingMaterial(takeawayCup=false){
  const material=new T.MeshStandardMaterial({map:takeawayCup?cupLabels():ingredientMap(),vertexColors:true,roughness:.7,side:T.DoubleSide,transparent:true,forceSinglePass:true});
  material.onBeforeCompile=shader=>{
    shared.uNycNoise.value ||= createNoiseTexture();
    shader.uniforms.crumbNoise=shared.uNycNoise;
    const varying='varying float vGloss; varying vec4 vMeal;\n';
    shader.vertexShader=varying+'attribute float gloss; attribute float foodRelief;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvGloss=gloss; vMeal=vec4(position,foodRelief);');
    shader.fragmentShader=varying+'uniform sampler2D crumbNoise;\n'+foodRelief+'\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec4 crumbs=vec4(1.,0.,0.,0.);
        if(vMeal.w>.5 && vMeal.w<6.5){
          crumbs=crumbRelief(crumbNoise,vMeal.xyz,vMeal.w);
          diffuseColor.rgb*=crumbColour(crumbs);
        }`)
      .replace('#include <opaque_fragment>','#include <opaque_fragment>\n'+coldFinish)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(1.-vGloss,.06,1.);')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize(normal+.31*vec3(crumbs.z,crumbs.w,0.));`);
  };
  material.customProgramCacheKey=()=>'serving-relief';
  return material;
}
