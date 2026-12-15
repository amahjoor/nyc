import {MeshStandardMaterial} from './vendor/three.module.min.js';
import {TRAIN_X} from './subway-seating.js';

// Shared by every instanced fitting. The survey lighting hook remains
// active, including outside and elevated stations.
const fields=/* glsl */`
varying vec4 vCoach;
varying vec3 vCoachN;
varying vec3 vCoachEye;
`;
const stockFinish=/* glsl */`
// Strip lights and the windows are long sources. Intersect the reflected
// eye ray with them in car coordinates, so the reflections turn with the
// carriage without another view render or any new scene lights.
vec3 p=vCoach.xyz;
vec3 n=normalize(vCoachN);
vec3 eye=normalize(vCoachEye);
vec3 bounce=reflect(-eye,n);
float y=p.y;
float across=abs(p.x);
float along=abs(mod(p.z-2.,20.)-10.);
float gloss=max(0.,dot(n,eye));
float fresnel=(1.-gloss)*(1.-gloss);
float ceiling=max(bounce.y,.001);
float lampX=abs(p.x+bounce.x*clamp((2.473-y)/ceiling,0.,12.));
float beam=abs(lampX-.692);
float blur=clamp(.45*fwidth(lampX),.017,.38);
float spec=(1.-smoothstep(.082,.11+blur,beam))*smoothstep(.04,.32,bounce.y);
float soft=(1.-smoothstep(.063,.39+blur,beam))*smoothstep(.055,.28,bounce.y);
float windowY=y+bounce.y*(1.45-sign(bounce.x)*p.x)/max(abs(bounce.x),.01);
float windowBand=smoothstep(.46,.87,windowY)*(1.-smoothstep(1.95,2.42,windowY));
float nearSeat=smoothstep(.715,1.15,across)*smoothstep(.69,1.12,min(abs(along-6.),along));
float stock=vCoach.w;
vec3 tube=vec3(1.,.986,.95);
float shade=1.;
float shine=.08;
if(stock>7.5){
  // The uprights, roof structure and cable banks are stationary in
  // platform coordinates. The same finishes continue into the bore.
  vec2 uv=vec2(p.z+n.z*p.x,p.y+n.y*p.x);
  vec4 dust=texture2D(uNycNoise,uv*.56);
  vec4 grain=texture2D(uNycNoise,uv*vec2(2.16,.58));
  float grime=(dust.r-.5)*.59+(dust.g-.5)*.27+(grain.b-.5)*.31;
  float edge=1.-smoothstep(.0,.6,y);
  shade=.96+grime*.56-.19*edge;
  if(stock>9.5){
    metalnessFactor=.59;
    roughnessFactor=.426+.16*(grain.b-.5);
    vec3 rolled=vec3(.073,.081,.095)+tube*.27*smoothstep(-.35,.956,bounce.y);
    rolled+=tube*.22*smoothstep(.79,.94,bounce.y);
    totalEmissiveRadiance+=diffuseColor.rgb*rolled*(.51+.88*fresnel);
  }else if(stock>8.5){
    roughnessFactor=.91;
    diffuseColor.rgb*=.83+grime*.67+dust.a*.18;
  }else{
    roughnessFactor=.49+.15*grime;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.207,.085,.041),.38*smoothstep(.755,.87,dust.g)*grain.a);
    totalEmissiveRadiance+=diffuseColor.rgb*(.036+.122*fresnel+.096*smoothstep(.62,.927,bounce.y));
  }
}else if(stock>6.5){
  // Slight brightness variation through the strip light diffusers.
  float ribs=texture2D(uNycNoise,vec2(p.z*.21,p.x*3.)).a;
  totalEmissiveRadiance+=diffuseColor.rgb*(2.92+.18*ribs);
}else if(stock>4.5){
  vec2 uv=p.zx;
  vec4 fleck=texture2D(uNycNoise,uv*.94);
  float spray=texture2D(uNycNoise,uv*1.42).a;
  float buff=(1.-smoothstep(.42,.91,across));
  diffuseColor.rgb*=.37+fleck.g*.52+spray*.36;
  diffuseColor.rgb+=vec3(.19,.174,.15)*smoothstep(.72,.985,fleck.a)*(.22+spray);
  roughnessFactor=.41+.26*fleck.b-.076*buff;
  shade=(1.-.81*nearSeat)*mix(.42,1.,smoothstep(.015,.22,1.41-across));
  float scuff=.46+.57*spray+.59*(fleck.g-.45)+.23*(fleck.b-.52);
  float smudge=1.-smoothstep(.055,.47+blur,abs(lampX-.69+.14*(fleck.b-.5)));
  shine=0.;
  totalEmissiveRadiance+=tube*(.003+smudge*scuff*(.018+.029*fresnel))*smoothstep(.02,.24,bounce.y);
}else if(stock>3.5 || (stock>.5 && stock<1.5)){
  bool brushed=stock>3.5;
  vec2 uv=vec2(p.z+p.x*.7,y+.05*across);
  vec4 grain=texture2D(uNycNoise,uv*vec2(.024,1.65));
  float grainY=texture2D(uNycNoise,uv*vec2(.12,7.)).g;
  float streak=brushed?.048*(grainY-.5)+.077*(grain.b-.5)+.13*(grain.g-.5):0.;
  float bright=.5+.5*bounce.y;
  float band=smoothstep(.76,.91,bright);
  vec3 steelTone=mix(vec3(.072,.082,.096),vec3(.58,.61,.62),bright);
  steelTone*=1.-.48*windowBand;
  metalnessFactor=brushed?.67:.84;
  roughnessFactor=brushed?.41+streak:.196;
  float white=brushed?.56:1.24;
  shine=brushed?.29:1.3;
  // A dark line below the light edge makes the round stanchions
  // legible even against a bright wall.
  vec3 roll=steelTone+vec3(.37)*band+vec3(.74)*smoothstep(.967,.997,bright);
  totalEmissiveRadiance+=diffuseColor.rgb*(roll*(white+fresnel)+streak);
  if(brushed && across>1.435){
    float reflection=y+3.21*bounce.y/max(.44,abs(bounce.x));
    float platform=1.-smoothstep(.015,.72,abs(reflection-3.32));
    float stripe=1.-smoothstep(.06,.22,abs(reflection-3.32));
    totalEmissiveRadiance+=tube*(.32*stripe+.23*platform);
  }
  shade=mix(.36,1.,smoothstep(.02,.46,y));
}else if(stock>2.5){
  vec2 uv=vec2(p.z,(p.x+y)*32.);
  vec4 wood=texture2D(uNycNoise,uv*.42);
  float figure=.7+wood.r*.26+wood.b*.16+wood.g*.22;
  diffuseColor.rgb*=vec3(.74,.86,.91)*figure;
  roughnessFactor=.46+.22*(wood.g-.5);
  shade=.73+.27*smoothstep(.12,.4,y);
  shine=.047;
}else if(stock>1.5){
  float recess=1.-smoothstep(.024,.193,abs(y-.51)+.5*abs(across-1.27));
  shade=(1.-recess*.49)*mix(.32,1.,smoothstep(.38,.485,y));
  roughnessFactor=.31;
  shine=.235;
  totalEmissiveRadiance+=vec3(.13,.21,.37)*(.14+.25*fresnel);
}else{
  shade=mix(.46,1.,smoothstep(.13,1.42,y));
  shade*=.72+.28*smoothstep(.935,1.18,y);
  shine=.05;
}
diffuseColor.rgb*=shade;
totalEmissiveRadiance*=shade;
if(stock<6.5)totalEmissiveRadiance+=tube*shine*shade*(spec*.61+soft*.43)*(.69+1.4*fresnel);
`;

export function subwayFinish(lamps){
  const material=lamps.apply(new MeshStandardMaterial({vertexColors:true,roughness:.47}));
  const light=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{
    light(shader);
    shader.vertexShader=fields+'attribute float finish;\n'+shader.vertexShader.replace('#include <project_vertex>',/* glsl */`
      #include <project_vertex>
      vec3 pCar=(instanceMatrix*vec4(transformed,1.)).xyz;
      vCoach=vec4(pCar-vec3(${TRAIN_X},0.,0.),finish);
      vCoachN=mat3(instanceMatrix)*normal;
      vCoachEye=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz)-pCar;
    `);
    shader.fragmentShader=fields+shader.fragmentShader.replace('#include <emissivemap_fragment>',stockFinish);
  };
  material.customProgramCacheKey=()=> 'subway finishes';
  return material;
}
