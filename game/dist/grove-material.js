import {DoubleSide, MeshDepthMaterial, MeshLambertMaterial, RGBADepthPacking} from './vendor/three.module.min.js';
import {shared} from './gfx-common.js';
import {summerLeaves} from './summer-leaves.js';
import {bindCitySurface,CITY_SURFACE_GLSL} from './city-materials.js';

// The silhouette in the sun map must be exactly the bent silhouette in
// the colour pass, including during loading or if an image is unavailable.
const vertex=/* glsl */`
#include <begin_vertex>
  vec2 tree=instanceMatrix[3].xz;
  vGrove=vec4(uv,aBough.x,aBough.z);
  if(aBough.x<.5){
    float rings=max(1.,floor(length(instanceMatrix[0].xyz)*.32+.5));
    vGrove.xy=uv*vec2(rings,length(instanceMatrix[1].xyz)*.286)+fract(tree*.173);
  }
  vec2 wind=vec2(.88,.47);
  vec2 ax=instanceMatrix[0].xz,az=instanceMatrix[2].xz;
  vec2 localWind=vec2(dot(ax,wind),dot(az,wind))/max(vec2(.001),vec2(length(ax),length(az)));
  float phase=dot(tree,vec2(.085,.048));
  float gust=sin(phase-uBranchClock*1.28+position.y*.81);
  float flutter=sin(dot(position,vec3(1.7,5.3,2.7))+phase*2.+uBranchClock*3.6);
  float flex=position.y*position.y*.019;
  transformed.xz+=localWind*(gust*flex+(.017*gust+.011*flutter)*aBough.y);
  transformed.y+=.004*flutter*aBough.y;
`;

const trim=/* glsl */`
#include <map_fragment>
  vec3 spray=vec3(.113,.197,.057);
  if(vGrove.z>.5){
    if(uGroveReady){
      vec4 texel=texture2D(uGroveMap,vGrove.xy);
      if(texel.a<.34)discard;
      spray=texel.rgb;
    }else{
      vec2 p=fract(vGrove.xy*2.)-.5;
      if(dot(p,p)>.179)discard;
    }
  }
`;

// One instanced draw per form, including its roots, wood and leaves.
export function groveMaterial(){
  const material=new MeshLambertMaterial({side:DoubleSide});
  const depth=new MeshDepthMaterial({depthPacking:RGBADepthPacking,side:DoubleSide});
  material.name='Park branches';
  material.shadowSide=DoubleSide;
  let sheet;
  function silhouette(shader,renderer){
    if(renderer?.isWebGLRenderer)sheet??=summerLeaves();
    shader.uniforms.uBranchClock=shared.uNycTime;
    shader.uniforms.uGroveMap={value:sheet?.map||null};
    shader.uniforms.uGroveReady=sheet?.ready||{value:false};
    shader.vertexShader=`attribute vec3 aBough;
      uniform float uBranchClock;
      varying vec4 vGrove;
      `+shader.vertexShader.replace('#include <begin_vertex>',vertex);
    shader.fragmentShader=`varying vec4 vGrove;
      uniform sampler2D uGroveMap;
      uniform bool uGroveReady;
      `+shader.fragmentShader.replace('#include <map_fragment>',trim);
  }
  depth.onBeforeCompile=silhouette;
  depth.customProgramCacheKey=()=> 'nyc-grove-shadow';
  material.customProgramCacheKey=()=> 'nyc-grove';
  material.onBeforeCompile=(shader,renderer)=>{
    silhouette(shader,renderer);
    bindCitySurface(shader,renderer,'bark');
    shader.fragmentShader=CITY_SURFACE_GLSL+shader.fragmentShader
      .replace('#include <color_fragment>',/* glsl */`
        #include <color_fragment>
        vec3 fibre=vec3(.5);
        if(vGrove.z>.5){
          // Vary chlorophyll, warmth and density with the per-tree tint.
          // Broad fans in the distance stand for several layers of leaves.
          float exposure=vGrove.z>2.5?.53:vGrove.z>1.5?.73:1.;
          float luma=dot(spray,vec3(.24,.7,.06));
          vec3 leaf=mix(spray,vec3(luma),.19);
          diffuseColor.rgb=leaf*vGrove.w*exposure*(.143+diffuseColor.rgb*vec3(4.26,3.35,9.6));
          diffuseColor.rgb*=1.-uNycNight*vec3(.54,.59,.47);
        }else{
          if(uCitySurfaceReady)fibre=texture2D(uCitySurface,vGrove.xy).rgb;
          float ridge=clamp(2.89*fibre.r-.42,.18,1.94);
          diffuseColor.rgb=vec3(.159,.119,.086)*vGrove.w*ridge*ridge;
        }
      `)
      .replace('#include <emissivemap_fragment>',/* glsl */`
        #include <emissivemap_fragment>
        if(vGrove.z>.5){
          // Both faces of a cluster follow the crown envelope.
          normal*=faceDirection;
          float through=pow(max(0.,dot(-normalize(vViewPosition)*mat3(viewMatrix),uNycSunDir)),4.);
          totalEmissiveRadiance+=diffuseColor.rgb*uNycKeyColor*(.038*through);
        }else{
          vec3 up=viewMatrix[1].xyz;
          normal=normalize(normal+.76*(cross(up,normal)*(fibre.g-.5)+up*(fibre.b-.5)));
        }
        // The rough canopy needs diffuse sky irradiance, even beneath a
        // neighbouring crown. No reflected environment lookup per leaf.
        float skyShare=.40+.31*dot(normal,viewMatrix[1].xyz);
        vec3 ambient=mix(uNycAmbientGround,uNycAmbientSky,skyShare);
        vec3 fill=ambient+uNycBounce*vec3(1.91,1.53,1.18);
        // A little of the sky reflects even on very rough, dark bark.
        totalEmissiveRadiance+=(diffuseColor.rgb+.017)*fill*RECIPROCAL_PI;
      `);
  };
  return {material,depth,dispose(){material.dispose();depth.dispose();sheet?.dispose();}};
}
