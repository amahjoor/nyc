import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';
import {CORE_MARK,traceOutline} from './core-mark.js';
import {stationSigns} from './station-signs.js';
import {packMesh,unpackMesh} from './mesh-transfer.js';
import {paintScreens,screenPlacements} from './core-screens.js';

// One batched surface for the whole store, including furniture. The different
// finishes use local metre coordinates so the grain wraps the table edges,
// and masonry lines up across openings without a texture per facade.
export const ALLOY=1,OAK=2,STONE=3,BRICK=4,LIMESTONE=5,LEAF=6,SLATS=7;
export const trim=0xd0d5d4,iron=0x353436,wood=0xe4b279,chalk=0xf4f2ea;

const finishShader=`
varying vec3 coreP,coreNormal,coreEye;
varying float coreFinish;
uniform vec4 coreBounds;
uniform float coreDim;
float coreHash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float coreVein(vec2 p) {
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(coreHash(i),coreHash(i+vec2(1,0)),f.x),
             mix(coreHash(i+vec2(0,1)),coreHash(i+1.),f.x),f.y);
}
vec3 coreGrain(vec3 base,vec3 n) {
  vec2 p=abs(n.y)>.6 ? coreP.xz : vec2(abs(n.x)>.68?coreP.z:coreP.x,coreP.y);
  if(coreFinish>1.5 && coreFinish<2.5 || coreFinish>6.5) {
    vec2 q=p*vec2(2.4,17.);
    q.y+=1.7*coreVein(q*vec2(.27,.15))+.52*coreVein(q*.72);
    float t=coreVein(q*vec2(.8,4.7));
    base*=.83+vec3(.13,.27,.32)*(t-.17)+.13*coreVein(q*vec2(.55,.23));
    if(coreFinish>6.5) {
      float ridge=abs(fract(p.x*7.5)-.5);
      base*=1.-.52*smoothstep(.44,.483,ridge)/(1.+50.*fwidth(p.x));
    }
  }else if(coreFinish>2.5 && coreFinish<5.5) {
    bool brick=coreFinish>3.5 && coreFinish<4.5;
    vec2 size=brick ? vec2(.264,.088) : coreFinish<3.5?vec2(1.35,.9):vec2(1.47,.68);
    vec2 q=p/size;
    if(coreFinish>3.5)q.x+=.5*mod(floor(q.y),2.);
    vec2 d=(.5-abs(fract(q)-.5))*size;
    float line=min(d.x,d.y),blur=min(.12,.53*max(fwidth(p.x),fwidth(p.y)));
    float rng=coreHash(floor(q));
    float vein=coreVein(p*2.3);
    float micro=coreVein(p*69.);
    base*=(brick?.69+.58*rng:.926+.092*rng)+.135*(vein-.5)+.12*(micro-.5);
    float seam=brick?.005:.0028;
    float shade=1.-smoothstep(seam-blur,seam+blur+.001,line);
    base=mix(base,brick?vec3(.29,.224,.173):base*.42,shade*seam/(seam+blur*.56));
  }
  return base;
}
vec3 litCore(vec3 pigment) {
  vec3 n=normalize(coreNormal);
  vec3 eye=normalize(coreEye);
  if(dot(n,eye)<0.)n=-n;
  vec3 ray=reflect(-eye,n);
  vec3 base=coreGrain(pigment,n);
  float floorY=coreBounds.w;
  float wall=min(coreBounds.x-abs(coreP.x),coreBounds.y+coreP.z);
  float high=coreBounds.z-coreP.y;
  float up=clamp(n.y*.5+.5,0.,1.);
  float ao=1.-.34*exp(-abs(coreP.y-floorY)*4.)*(1.-abs(n.y));
  ao*=1.-.26*exp(-abs(wall)*2.9)*abs(n.y);
  vec3 key=vec3(1.0,.932,.834);
  vec3 cool=vec3(.43,.53,.655);
  vec3 lighting=key*(.393+.52*up+.19*max(0.,dot(n,normalize(vec3(-.45,.65,-.33)))));
  lighting+=cool*(.35+.41*max(n.z,0.))*smoothstep(-14.,0.,coreP.z);
  lighting+=key*(.27*exp(-abs(high)*.98)+.15*exp(-abs(wall)*.96));
  float edge=pow(1.-abs(dot(n,eye)),3.);
  vec3 result=base*lighting*ao;
  if(coreFinish>.5 && coreFinish<1.5){
    vec3 mirror=mix(vec3(.17,.13,.096),vec3(.86,.89,.92),smoothstep(-.57,.28,ray.y));
    mirror+=.58*exp(-abs(ray.y+.17)*18.);
    float side=ray.z+ray.x*.89;
    mirror*=.67+.23*sin(side*17.)+.16*sin(side*41.);
    result=mix(result,mirror,.63)+edge*.36;
  }else if(coreFinish>5.5 && coreFinish<6.5){
    result*=1.2+.51*coreVein(coreP.xz*6.);
  }else{
    float forward=ray.z;
    float opening=smoothstep(.39,.98,forward)*exp(min(0.,coreP.z*.049));
    vec2 roof=coreP.xz+ray.xz*max(.1,high)/max(.2,ray.y);
    float halo=exp(-length(fract(roof/3.2)-.5)*8.)*smoothstep(.21,.89,ray.y);
    result+=key*halo*.145+edge*vec3(.21,.24,.27)*(opening+.08);
    result+=.054*cool*opening*max(n.y,0.);
  }
  return result*coreDim;
}
`;

function surface(room,dim,glass){
  const {width,height,depth}=room.place.core;
  const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:glass,depthWrite:!glass});
  mat.forceSinglePass=true;
  mat.customProgramCacheKey=()=>glass?'core-glass':'core-surface';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.coreBounds={value:new THREE.Vector4(width/2,depth,height,Math.min(0,room.core.entryY))};
    shader.uniforms.coreDim=dim;
    shader.vertexShader='attribute float finish; varying vec3 coreP,coreNormal,coreEye; varying float coreFinish;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        coreP=position;
        coreNormal=normal;
        coreEye=(cameraPosition-(modelMatrix*vec4(position,1.)).xyz)*mat3(modelMatrix);
        coreFinish=finish;`);
    const glassShade=`
      vec3 n=normalize(coreNormal),eye=normalize(coreEye);
      float edge=pow(1.-abs(dot(n,eye)),3.);
      vec3 ray=reflect(-eye,n);
      float r=smoothstep(-.22,.08,ray.y);
      float band=.5+.5*cos((ray.x+ray.z*.85)*17.);
      vec3 sky=mix(vec3(.18,.26,.29),vec3(.52,.77,.91),r);
      diffuseColor.rgb=mix(diffuseColor.rgb,sky,.5)+band*.066;
      diffuseColor.a=.083+edge*.41+band*.037+coreFinish*.014;`;
    shader.fragmentShader=finishShader+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n'+(glass?glassShade:'diffuseColor.rgb=litCore(diffuseColor.rgb);'));
  };
  return mat;
}

function logoGeometry(){
  const body=traceOutline(new THREE.Shape(),CORE_MARK.body);
  for(const path of CORE_MARK.seeds)body.holes.push(traceOutline(new THREE.Path(),path));
  const stem=traceOutline(new THREE.Shape(),CORE_MARK.stem);
  const shape=new THREE.ExtrudeGeometry([body,stem],{depth:4,curveSegments:8,bevelEnabled:false});
  return shape.translate(-100,-103,-2).scale(1/154,-1/154,1/154);
}
let logo;
export function coreKit(){
  const m=builder(),glass=builder(),lights=builder(),stamps=[],screens=screenPlacements(stamps);
  const shadowPos=[],shadowUv=[],shadowIndex=[];
  const mark=(x,y,z,h,angle=0,color=0xffffff,batch=lights)=>{
    logo??=logoGeometry();
    batch.add(logo.clone().scale(h,h,h).rotateY(angle).translate(x,y,z),color);
  };
  function shade(x,y,z,w,d){
    const i=shadowPos.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      shadowPos.push(x+u*w*.79,y+.005,z+v*d*.79);shadowUv.push(u,v);
    }
    shadowIndex.push(i,i+2,i+1,i,i+3,i+2);
  }
  function bake(){
    const shadow=new THREE.BufferGeometry();
    shadow.setAttribute('position',new THREE.Float32BufferAttribute(shadowPos,3));
    shadow.setAttribute('uv',new THREE.Float32BufferAttribute(shadowUv,2));shadow.setIndex(shadowIndex);
    const transfer=new Set();
    const parts=[m.geometry(),glass.geometry(),lights.geometry(),shadow].map(g=>packMesh(g,transfer));
    return {result:{parts,stamps},transfer:[...transfer]};
  }
  return {m,glass,lights,screens,mark,shade,bake};
}

export function mountCore(root,room,{parts,stamps}){
  const dim={value:1};
  const [walls,panes,lamps,shadow]=parts.map(unpackMesh);
  function part(geometry,material,name){
    const mesh=new THREE.Mesh(geometry,material);mesh.name=name;
    root.add(mesh);
    return mesh;
  }
  part(walls,surface(room,dim,false),'Core · structure and fittings');
  const glazing=surface(room,dim,true);
  part(panes,glazing,'Core · glass');
  const lighting=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  part(lamps,lighting,'Core · lighting');
  const signs=paintScreens(room,stationSigns(2048,2048),stamps);
  root.add(signs);
  signs.name='Core · displays and lettering';
  const occlusion=new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;void main(){
      vec2 d=max(abs(v)-.43,0.);
      gl_FragColor=vec4(.125,.082,.039,.36*(1.-smoothstep(.0,.56,length(d))));
    }`});
  const contact=new THREE.Mesh(shadow,occlusion);
  contact.name='Core · contact shadows';contact.renderOrder=-3;root.add(contact);
  function closed(on){
    dim.value=on?.33:1;
    lighting.color.setScalar(on?.27:1);
    signs.material.color.setScalar(on?.22:1);
  }
  return {glazing,closed};
}
