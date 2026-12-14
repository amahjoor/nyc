import * as THREE from './vendor/three.module.min.js';

// R is diffuse luminance centred on 0.5, GB are the OpenGL tangent normal's
// X/Y components and A is roughness. Each surface needs one texture unit.
export const CITY_SURFACE_GLSL = `
uniform sampler2D uCitySurface;
uniform bool uCitySurfaceReady;
`;

const surfaces = new Map();

export function bindCitySurface(shader, renderer, name, textureKey='uCitySurface', readyKey='uCitySurfaceReady') {
  let uniforms = surfaces.get(name);
  if (!uniforms) {
    uniforms = {uCitySurface: {value: null}, uCitySurfaceReady: {value: false}};
    surfaces.set(name, uniforms);
  }
  shader.uniforms[textureKey]=uniforms.uCitySurface;
  shader.uniforms[readyKey]=uniforms.uCitySurfaceReady;
  if (!renderer?.isWebGLRenderer || uniforms.uCitySurface.value) return;

  const url = new URL('./assets/materials/' + name + '.webp', import.meta.url);
  const texture = new THREE.TextureLoader().load(url.href, () => {
    uniforms.uCitySurfaceReady.value = true;
  }, undefined, () => {
    // The procedural material stays available if this optional image fails.
    uniforms.uCitySurface.value = null;
    texture.dispose();
  });
  texture.name = name;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  // Packed scalar maps are data. Display photographs and prints are in sRGB.
  texture.colorSpace = ['window-rooms','shop-prints','trade-signs','sedge'].includes(name) ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  uniforms.uCitySurface.value = texture;
}
