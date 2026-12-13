import * as THREE from './vendor/three.module.min.js';

export const WEATHER = {
  clear: { name:'Clear', wet:0, rain:0, cover:.42 },
  drying: { name:'After rain', wet:.83, rain:0, cover:.53 },
  rain: { name:'Rain', wet:1, rain:1, cover:1 },
};

// Adjust the sky solution together with the light falling on the street.
// Work on a fresh skyState so toggling weather never compounds the changes.
export function weatherLight(state, weather) {
  const storm=weather.rain;
  state.cloudCover=weather.cover;
  state.rain=storm;
  if(!storm)return state;
  const scale=(rgb,k)=>rgb.map(v=>v*k);
  state.starVisibility=0;
  state.keyColor=scale(state.keyColor,.09);
  state.sunColor=scale(state.sunColor,.13);
  state.moonColor=scale(state.moonColor,.15);
  state.bounce=scale(state.bounce,.18);
  state.ambientSky=scale(state.ambientSky,.7);
  state.groundRadiance=scale(state.groundRadiance,.52);
  state.ambientGround=scale(state.ambientGround,.64);
  const haze=[.23,.295,.39].map(v=>v*(1-.90*state.night));
  state.fogColor=state.fogColor.map((v,i)=>.14*v+.7*haze[i]);
  state.fogSunColor=state.fogColor;
  state.fogDensity+=.00155;
  state.lightsOn=Math.max(.38,state.lightsOn);
  state.exposure*=1+.18*(1-state.night);
  return state;
}

// A single draw of world-space drops. Wrap the field around the viewer,
// not the individual streaks in screen space, so they stay put when turning.
// Orient narrow ribbons on the film plane to remain visible near edge-on.
const RAIN_VERTEX = /* glsl */`
attribute vec4 aSeed;
uniform float uSeconds;
uniform float uFloor;
uniform float uNight;
varying vec2 vRibbon;
varying float vFade;
void main(){
  float speed=8.+aSeed.w*4.;
  vec3 moving=aSeed.xyz+vec3(uSeconds*1.65,-speed*uSeconds,-uSeconds*.47);
  vec3 delta=mod(moving-cameraPosition+vec3(17.,10.,17.),vec3(34.,20.,34.))-vec3(17.,10.,17.);
  vec3 world=cameraPosition+delta;
  vec3 axis=mat3(viewMatrix)*vec3(-.165,1.,.047);
  vec3 point=mat3(viewMatrix)*delta;
  float d=length(delta);
  vec2 across=normalize(vec2(-axis.y,axis.x)+vec2(.00001));
  float width=clamp(.00105*(-point.z),.0035,.014);
  point.xy+=across*position.x*width;
  point+=axis*position.y*(.075+.105*aSeed.w);
  vRibbon=position.xy;
  vFade=smoothstep(1.25,3.5,d)*(1.-smoothstep(9.,17.,d));
  vFade*=smoothstep(-.15,.3,world.y-uFloor)*(1.-smoothstep(8.6,10.,delta.y));
  vFade*=mix(.12,.65,aSeed.w*aSeed.w);
  gl_Position=projectionMatrix*vec4(point,1.);
}`;
const RAIN_FRAGMENT = /* glsl */`
varying vec2 vRibbon;
varying float vFade;
uniform float uNight;
void main(){
  float alpha=vFade*(1.-abs(vRibbon.x))*(1.-abs(vRibbon.y));
  vec3 drop=mix(vec3(.84,.95,1.2),vec3(.18,.22,.30),uNight);
  gl_FragColor=vec4(drop,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createRain() {
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, -1,1,0, 1,1,0],3));
  geometry.setIndex([0,1,2,2,1,3]);
  let seed=978462;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const drops=16000, scatter=new Float32Array(drops*4);
  for(let i=0;i<scatter.length;i+=4){
    scatter[i]=random()*34; scatter[i+1]=random()*20; scatter[i+2]=random()*34; scatter[i+3]=random();
  }
  geometry.setAttribute('aSeed',new THREE.InstancedBufferAttribute(scatter,4));
  geometry.instanceCount=drops;
  const uniforms={uSeconds:{value:0},uFloor:{value:0},uNight:{value:0}};
  const material=new THREE.ShaderMaterial({
    vertexShader:RAIN_VERTEX, fragmentShader:RAIN_FRAGMENT, uniforms,
    transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true,
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.frustumCulled=false; mesh.renderOrder=8; mesh.name='Rain';
  return {
    mesh,
    update(visible, floor, seconds, night, low){
      mesh.visible=visible;
      geometry.instanceCount=low?6000:drops;
      uniforms.uFloor.value=floor;
      uniforms.uSeconds.value=seconds;
      uniforms.uNight.value=night;
    },
    dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();},
  };
}
