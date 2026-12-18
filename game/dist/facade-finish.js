import * as THREE from './vendor/three.module.min.js';
import { bindCitySurface } from './city-materials.js';
import { foundryPlates } from './foundry-plate.js';
import { OCCUPIED_ROOM_GLSL } from './facade.js';
import { MASONRY_SAMPLE } from './masonry.js';

// Repeat in wall metres, independently of the lengths of the instanced
// rails and mouldings. The masonry texture is shared with the survey mesh.
export function facadeFinish(casting=false) {
  const material = new THREE.MeshStandardMaterial(casting
    ? {vertexColors:true,roughness:.54,metalness:.21}
    : {roughness:.73,metalness:.17});
  material.name = casting ? 'Painted cast iron' : 'Sills and ironwork';
  let plates;
  if (casting) {
    material.defines.NYC_CASTING = 1;
    material.addEventListener('dispose',() => plates?.dispose());
  }
  material.onBeforeCompile = (shader,renderer) => {
    if (casting) shader.uniforms.uFoundry = {value: plates ||= foundryPlates()};
    bindCitySurface(shader,renderer,'masonry','uMasonry','uMasonryReady');
    shader.vertexShader = `
      #ifdef NYC_CASTING
      attribute float finish;
      varying vec3 vCast;
      #endif
      varying vec3 vFitting;
      flat varying vec2 vFitAxis;
      `+shader.vertexShader.replace('#include <project_vertex>', /* glsl */`
      #include <project_vertex>
      vec3 local = ( instanceMatrix * vec4(transformed,1.) ).xyz;
      #ifdef NYC_CASTING
      float mark = mod(floor(dot(modelMatrix[3].xz,vec2(1.17,2.57))),4.);
      vCast = vec3(.5*(uv+vec2(mod(mark,2.),floor(mark*.5))),finish);
      #endif
      vFitAxis = modelMatrix[0].xz;
      vFitting = vec3( local.xy + local.z * vec2(.76,.63) + mod(modelMatrix[3].xz, 4.73), local.y );
    `);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n'+OCCUPIED_ROOM_GLSL)
      .replace('#include <clipping_planes_fragment>', /* glsl */`
        #include <clipping_planes_fragment>
        if((uNycHouseCount>0 || uNycSiteCount>0 || uNycLandmark.w>0.) && nycFrontRoom(cameraPosition-vViewPosition*mat3(viewMatrix)))discard;
        if(uNycRoom.w>1.5 && nycInsidePrivateRoom(nycOccupiedShopLocal(cameraPosition-vViewPosition*mat3(viewMatrix))))discard;
      `);
    shader.fragmentShader = MASONRY_SAMPLE + `
      #ifdef NYC_CASTING
      uniform sampler2D uFoundry;
      varying vec3 vCast;
      #endif
      varying vec3 vFitting;
      flat varying vec2 vFitAxis;
      `+shader.fragmentShader.replace('#include <normal_fragment_maps>', /* glsl */`
      #include <normal_fragment_maps>
      vec2 size = fwidth(vFitting.xy);
      float nearFit = 1. - smoothstep(.012,.055,max(size.x,size.y));
      if (uMasonryReady && nearFit>.001) {
        vec4 paint = nycMasonrySample(vFitting.xy/1.94,size/1.94,1.);
        // Reflect an interior cut of the scan so the joints of its original
        // formwork never appear on the turned metal.
        vec2 local = mat2(.956,.293,-.293,.956)*vFitting.xy;
        vec2 fold = fract(local*vec2(.57,1.68))*2.-1.;
        vec2 p = vec2(.052,.026) + abs(fold)*vec2(.896,.277);
        vec4 pits = nycMasonrySample(p,size,0.);
        float chip = 1.-smoothstep(.27,.433,paint.r+.65*(pits.r-.5));
        float splatter = 1.-smoothstep(-.22,.54,vFitting.z+.18*paint.r);
        float flake = min(1.,chip*(.57+.4*splatter));
        float patina = clamp(2.6*(paint.r-.5)+5.5*(pits.r-.5),-2.3,.6);
        vec3 aged = mix(diffuseColor.rgb*exp2(patina),vec3(.098,.043,.019),flake);
        diffuseColor.rgb = mix(diffuseColor.rgb,aged*(1.-.46*splatter),nearFit);
        roughnessFactor = mix(roughnessFactor,clamp(.55*pits.a+.17*paint.a+.32*flake,.38,.98),nearFit);
        vec2 relief = mat2(.956,-.293,.293,.956)*((pits.gb-.5)*sign(fold))*4.1 + (paint.gb-.5)*vec2(.54,2.7);
        normal = normalize(normal + mat3(viewMatrix)*vec3(vFitAxis.x*relief.x,relief.y,vFitAxis.y*relief.x)*nearFit);
      }
      #ifdef NYC_CASTING
      if (vCast.z > 1.5) {
        vec3 mark = texture2D(uFoundry,vCast.xy).rgb;
        vec2 face = (mark.gb-.5)*2.;
        float patina = clamp(.34+dot(diffuseColor.rgb,vec3(.4)),.45,1.2);
        diffuseColor.rgb = mix(vec3(.043,.046,.039),vec3(.59,.427,.224),mark.r)*patina;
        roughnessFactor = .67-.32*mark.r;
        metalnessFactor = .57+.24*mark.r;
        normal = normalize(normal + mat3(viewMatrix)*vec3(vFitAxis.x*face.x,face.y,vFitAxis.y*face.x));
      } else if (vCast.z > .5) {
        roughnessFactor = .37;
        metalnessFactor = .75;
      }
      #endif
    `);
  };
  return material;
}
