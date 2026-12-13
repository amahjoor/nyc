// Coordinates within the 666 px head crop of the MakeHuman diffuse layout.
// The same neutral material can give detail to other skin tones. Only the
// matching base uses its full colour. Everywhere else use luminance detail
// measured against a blurred copy, so the original complexion stays intact.
const skinDetail = /* glsl */`
  vec2 p=(faceUV*2048.-vec2(1382.,720.))/666.;
  vec2 edgeDist=min(p,1.-p);
  float faceMask=smoothstep(.012,.135,min(edgeDist.x,edgeDist.y));
  // The two lids are slightly further apart in the new detail scan.
  float outer=abs(p.y-.508);
  float lid=1.-smoothstep(.0,.083,length(vec2(p.x-.489,outer-.105)));
  p.y+=(p.y-.508)*.138*lid;
  vec2 st=vec2(p.x,1.-p.y);
  vec3 detail=texture2D(faceMap,st).rgb;
  vec3 blurred=textureLod(faceMap,st,3.4).rgb;
  vec3 lum=vec3(.29,.58,.13);
  float grain=clamp(dot(detail,lum)/max(.06,dot(blurred,lum)),.54,1.53)-1.;
  vec2 density=fwidth(st)*1254.;
  float resolved=1.-smoothstep(6.,17.,max(density.x,density.y));
  float lip=1.-smoothstep(.036,.075,length(vec2(p.x-.718,outer*.47)));
  float weight=faceMask*resolved;
  vec3 neutral=detail*vec3(.99,1.01,1.14);
  vec3 base=diffuseColor.rgb;
  vec3 tint=mix(base,neutral*diffuse,faceColour*mix(.66,.96,max(lip,lid)));
  // Mid-scale anatomy and blood colour should survive the smaller
  // face chart without replacing the cast member's skin or eyebrows.
  vec3 mid=textureLod(faceMap,st,5.65).rgb;
  vec3 local=clamp(blurred/max(mid,vec3(.048)),.44,1.56);
  local=mix(vec3(1.),local,(1.-faceColour)*(.51-.23*lid));
  diffuseColor.rgb=mix(base,tint*local*(1.+grain*(1.21-.87*faceColour)),weight);
  float relief=weight*grain;
`;

const microNormal=/* glsl */`
  // Derivatives in screen space lift fine ridges into the highlight. Mip
  // filtering on the source keeps distant faces from sparkling in motion.
  vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
  vec3 bx=cross(py,normal),by=cross(normal,px);
  float area=dot(px,bx);
  vec3 slope=bx*dFdx(relief)+by*dFdy(relief);
  normal=normalize(normal-clamp(.000075*sign(area)/max(abs(area),1.e-9),-1800.,1800.)*slope);
  roughnessFactor=mix(roughnessFactor,clamp(.49-.08*lip-.21*grain,.37,.62),weight);
`;

export function faceDetail(material,texture,fullColour) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.faceMap={value:texture};
    shader.uniforms.faceColour={value:fullColour?1:0};
    shader.fragmentShader='uniform sampler2D faceMap; uniform float faceColour;\n'+
      shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nvec2 faceUV=vec2(vMapUv.x,1.-vMapUv.y);\n'+skinDetail)
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+microNormal);
  };
  material.customProgramCacheKey=()=>'face-detail';
  return material;
}

// The face chart in a pedestrian bitmap is upside down relative to the
// body texture. Recover the original UVs and add high frequencies only.
// Each member keeps the pigmentation and age detail of their own bitmap.
export const PORTRAIT=[256,0,256,336], HEAD_UV=[.636,.145,.998,.821];
export function crowdDetail(shader,texture){
  shader.uniforms.faceMap={value:texture};
  const [x,y,w,h]=PORTRAIT,[s,t,u,v]=HEAD_UV;
  const inverse=`vec2 portrait=(vMapUv*512.-vec2(${x}.,${y}.))/vec2(${w}.,${h}.);
    vec2 faceUV=mix(vec2(${s},${1-v}),vec2(${u},${1-t}),portrait);`;
  shader.fragmentShader='uniform sampler2D faceMap;\n'+shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    if(vLayer==0){
      roughnessFactor=.54;
      ${inverse}
      if(all(greaterThanEqual(portrait,vec2(0.))) && all(lessThan(portrait,vec2(1.))) && dot(vViewPosition,vViewPosition)<36.){
        float faceColour=0.;
        ${skinDetail}
        ${microNormal}
      }
    }`);
}

// Broken coverage across an otherwise smooth beard mask. Use the original
// UVs so individual short hairs follow the face when the head turns.
export function beardGrain(material) {
  material.onBeforeCompile=shader=>{
    const varying='varying vec2 vHairCell;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvHairCell=uv*vec2(470.,812.);');
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 grainCell=vec2(vHairCell.x*1.49,vHairCell.y*1.44+.16*vHairCell.x);
      vec2 dr=fwidth(grainCell);
      float sharp=1.-smoothstep(.47,1.7,max(dr.x,dr.y));
      vec3 seed=fract(floor(grainCell).xyx*vec3(.1031,.1030,.0973));
      seed+=dot(seed,seed.yzx+33.33);
      vec3 r=fract((seed.xxy+seed.yzz)*seed.zyx);
      vec2 d=fract(grainCell)-.5+(r.xy-.5)*.64;
      float strand=1.-smoothstep(.2,.66,length(d*vec2(.97,2.3)));
      float fiber=.38+.34*r.z+1.24*strand;
      diffuseColor.a*=mix(.84,fiber,sharp);
      diffuseColor.rgb*=mix(1.,.54+.9*r.z,sharp);
    `);
  };
  material.customProgramCacheKey=()=>'beard-grain';
  return material;
}
