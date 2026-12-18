import {markGLSL,stainFabric,MARK_SCALE} from './wound-mark.js';
import {screenBounce,screenSource} from './handset-light.js';
import {shadeFabric} from './fabric-light.js';
import {expressionGLSL} from './face-motion.js';
import {beginCounterShades,lightCounter} from './counter-shade.js';
import * as THREE from './vendor/three.module.min.js';
import { lightHeight } from './shop-light.js';
import { shared } from './gfx-common.js';

// Select a room per person on the CPU. A crowd still costs the same number
// of draws, and a figure on the street never loops over nearby shops.
const LIMIT=16, lamps=Array.from({length:LIMIT},()=>new THREE.Vector4());
const frames=Array.from({length:LIMIT},()=>new THREE.Vector4()), paint=Array.from({length:LIMIT},()=>new THREE.Vector4());
const windows=Array.from({length:LIMIT},()=>new THREE.Vector4());
const finishes=new WeakMap();
const playerRoom={value:-1}, colour=new THREE.Color();
let count=0;
const visibleShops={value:0};

export function roomLightAt(x,y,z) {
  for(let i=0;i<count;i++) {
    const f=frames[i], l=lamps[i], dx=x-f.x, dz=z-f.y;
    if(Math.abs(dx)>17 || Math.abs(dz)>17 || y<l.x-.6 || y>l.x+2.85)continue;
    const b=-dx*f.z-dz*f.w, a=dx*f.w-dz*f.z-paint[i].w*b;
    if(b>-.22 && b<l.z+.03 && Math.abs(a)<l.y+.08)return i;
  }
  return -1;
}

export function updateHumanLights(rooms,player) {
  beginCounterShades();
  count=0;
  if(rooms)for(const {plan,floor} of rooms){
    if(count===LIMIT)break;
    lightCounter(plan,floor);
    const {x,z,nx,nz,tx,tz,width,depth,style,light,skew=0}=plan;
    const sign=Math.sign(tx*nz-tz*nx);
    frames[count].set(x,z,nx,nz);
    lamps[count].set(floor,width/2,depth,light?.height??lightHeight(style));
    colour.set(light?.color??0xffecda);
    paint[count].set(colour.r,colour.g,colour.b,sign*skew);
    // Corners can be fitted in either winding. Store glazed runs in the
    // shader's tangent direction, which can be opposite to the shop's.
    let bounce=finishes.get(plan);
    if(!bounce){
      const span=side=>plan.returns?.find(edge=>edge.side===side)?.length||0;
      const wall=colour.set(plan.wall??0xd8d2c4);
      const luma=.21*wall.r+.72*wall.g+.07*wall.b;
      bounce=new THREE.Vector4(span(-sign),span(sign),Math.min(1.4,(light?.power??60)/62),luma);
      finishes.set(plan,bounce);
    }
    windows[count].copy(bounce);
    count++;
  }
  visibleShops.value=count;
  playerRoom.value=player?roomLightAt(player.x,player.y,player.z):-1;
}

const expression=/* glsl */`
uniform float figureTime;
uniform vec3 figureEye;
float expressionSeed() {
  return fract(dot(figureEye,vec3(3141.59,912.7,512.4)));
}
float figureBlink() {
  #ifdef NY_PLAYER_FACE
    if(figureAction>1.)return faceAct(figureAction).w;
  #endif
  float seed=expressionSeed();
  float t=mod(figureTime+seed*13.2,3.68+seed*2.18);
  return .07+.93*smoothstep(0.,.075,t)*(1.-smoothstep(.105,.24,t));
}
`;

// Rotate the eyes together in their sockets, before bone transforms.
// Quick changes of focus alternate with longer steady fixations.
const gaze=/* glsl */`
{
  vec3 centre=vec3(sign(position.x)*figureEye.x,figureEye.yz);
  vec3 delta=position-centre;
  float t=figureTime*.76+expressionSeed()*48.;
  float beat=floor(t)+smoothstep(.0,.091,fract(t));
  // The irises are drawn slightly outside the centre of each globe.
  // Aim both visual axes at one point before adding a shared saccade.
  vIris=delta.xy*30./max(.02,figureEye.x)-vec2(sign(position.x)*1.82,.19);
  vec2 angle=vec2(.051*sin(beat*2.42)-.119*sign(position.x),.023*cos(beat*1.73));
  #ifdef SCREEN_LIGHT
    if(abs(aGroom.w)>1.)angle=vec2(-.119*sign(position.x),0.)+faceAct(aGroom.w).xy;
  #elif defined(NY_PLAYER_FACE)
    if(figureAction>1.)angle=vec2(-.119*sign(position.x),0.)+faceAct(figureAction).xy;
  #endif
  // Rotate from +Z to the requested direction without flattening the
  // cornea on a long glance or pushing the globe through the lid.
  vec3 forward=normalize(vec3(angle,1.));
  float a=dot(forward.xy,delta.xy);
  transformed=centre+vec3(delta.xy+forward.xy*(delta.z-a/(1.+forward.z)),delta.z*forward.z-a);
  vBind=transformed;
}
`;

const roomBounce=/* glsl */`
    vec4 f=figureFrame[id], l=figureLamps[id], tint=figureTint[id];
    vec2 tangent=vec2(f.w,-f.z);
    vec2 delta=P.xz-f.xy;
    float z=-dot(delta,f.zw), x=dot(delta,tangent)-z*tint.w;
    float inside=smoothstep(-.16,.48,z)*(1.-smoothstep(l.y,l.y+.26,abs(x)));
    inside*=1.-smoothstep(l.z,l.z+.24,z);
    float h=P.y-l.x;
    vec4 glass=figureWindows[id];
    vec3 warm=mix(tint.rgb,vec3(1.,.735,.505),.43);
    float wall=sqrt(glass.w);
    float lamps=.52+.48*glass.z;
    float up=smoothstep(-.75,.86,N.y);
    // Reflected light reaches the dark side of a face. Keep the floor
    // warm and let pale plaster return more light than dark timber.
    vec3 indirect=mix(warm,vec3(1.,.91,.85),.42*wall);
    vec3 light=indirect*lamps*(.126+.116*wall+.089*up)*(.72+.28*smoothstep(.01,1.36,h));
    vec3 windowColor=mix(vec3(.097,.134,.22),vec3(1.12,1.24,1.41),day);
    vec3 highlight=vec3(0.);
    // Use the broad front opening and both glazed returns of corner
    // premises. The nearest part of a window shapes the soft reflection.
    for(int k=0;k<3;k++){
      float span=k==0?l.z:(k==1?glass.x:glass.y);
      if(span<.5)continue;
      float a=k==0?clamp(x,-l.y*.68,l.y*.68):(k==1?-1.:1.)*(l.y+.43);
      float b=k==0?-.72:clamp(z,.24,span-.24);
      vec2 local=tangent*(a-x+(b-z)*tint.w)-f.zw*(b-z);
      vec3 ray=vec3(local.x,1.73-h,local.y);
      float r2=max(.014,dot(ray,ray));
      vec3 L=ray*inversesqrt(r2);
      float through=k==0?1./(1.+.15*r2):.81/(1.+.244*r2);
      float facing=max(.0,dot(N,L));
      float broad=dot(N,normalize(L+V));
      float gloss=pow(max(0.,broad),18.+99.*glaze);
      light+=windowColor*through*(.26+.77*facing+.073*wall);
      highlight+=windowColor*through*(skyEdge*(.17+.19*hair)+gloss*(.016+.052*skin+.092*hair+.32*glaze));
    }
    float row=floor((z-1.5)/3.);
    for(int j=0;j<2;j++){
      float b=1.5+3.*(row+float(j));
      if(b>l.z || b<0.)continue;
      for(int k=0;k<2;k++){
        float a=(float(k)-.5)*l.y*.96;
        vec2 flatRay=tangent*(a-x+(b-z)*tint.w)-f.zw*(b-z);
        vec3 ray=vec3(flatRay.x,l.w-h,flatRay.y);
        float r2=max(.01,dot(ray,ray));
        vec3 L=ray*inversesqrt(r2);
        float reach=(1.-smoothstep(1.9,3.,abs(b-z)))/(1.+.54*r2);
        float nl=dot(N,L), wrap=.1+.14*skin;
        float power=(.21+1.57*L.y*L.y)*reach;
        light+=warm*lamps*(power*max(0.,(nl+wrap)/(1.+wrap))+.083*reach);
        float lobe=pow(max(0.,dot(N,normalize(L+V))),mix(14.,58.,skin)+197.*glaze);
        highlight+=warm*power*(lobe*(.018+.062*skin+.085*hair+.56*glaze)+edge*max(nl,0.)*.084);
      }
    }
    float floorShade=.58+.42*smoothstep(.03,.46,h);
    vec3 indoor=(albedo*light+highlight)*floorShade*mix(.81,1.,day);
    outgoingLight=mix(outgoingLight,indoor+(.055-.04*glaze)*min(outgoingLight,vec3(1.)),inside);
`;

// Prepared food and the person carrying it share the same daylight and
// pendants. Resolve the centre of the serving in world space, including
// the camera-relative hand and small crowds spanning adjoining shops.
const servingVarying='flat varying int vServingRoom;\n';
const lightUniforms=/* glsl */`
uniform vec4 figureFrame[${LIMIT}],figureLamps[${LIMIT}],figureTint[${LIMIT}],figureWindows[${LIMIT}];
`;
const servingRoom=/* glsl */`
{
  vServingRoom=-1;
  #ifdef USE_INSTANCING
    vec3 centre=(modelMatrix*instanceMatrix[3]).xyz;
  #else
    vec3 centre=modelMatrix[3].xyz;
  #endif
  for(int i=0;i<${LIMIT};i++){
    if(i>=visibleShops)break;
    vec4 f=figureFrame[i],l=figureLamps[i];
    vec2 delta=centre.xz-f.xy;
    float z=-dot(delta,f.zw),x=dot(delta,vec2(f.w,-f.z))-z*figureTint[i].w;
    if(z>-.22 && z<l.z+.03 && abs(x)<l.y+.08 && centre.y>l.x-.6 && centre.y<l.x+2.85){
      vServingRoom=i;break;
    }
  }
}
`;

function bindShopLights(uniforms){
  uniforms.figureFrame={value:frames};
  uniforms.figureLamps={value:lamps};
  uniforms.figureTint={value:paint};
  uniforms.figureWindows={value:windows};
  uniforms.figureNight=shared.uNycNight;
}

export function lightServing(material){
  const prepare=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-shop';
  material.onBeforeCompile=(shader,renderer)=>{
    prepare.call(material,shader,renderer);
    bindShopLights(shader.uniforms);
    shader.uniforms.visibleShops=visibleShops;
    shader.vertexShader=lightUniforms+servingVarying+'uniform int visibleShops;\n'+shader.vertexShader
      .replace('#include <project_vertex>',servingRoom+'\n#include <project_vertex>');
    shader.fragmentShader=lightUniforms+servingVarying+'uniform float figureNight;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        if(vServingRoom>=0){
          int id=vServingRoom;
          vec3 N=normal*mat3(viewMatrix);
          vec3 eye=vViewPosition*mat3(viewMatrix),V=normalize(eye),P=cameraPosition-eye;
          vec3 albedo=max(vec3(0.),diffuseColor.rgb);
          float day=1.-figureNight;
          float grazing=1.-max(0.,dot(N,V)),edge=grazing*grazing;
          float skyEdge=edge*smoothstep(-.42,.47,N.y);
          float skin=0.,hair=0.,glaze=vGloss*vGloss;
          ${roomBounce}
        }
        #include <opaque_fragment>`);
  };
  return material;
}

const figureLight=/* glsl */`
{
  vec3 N=normal*mat3(viewMatrix);
  vec3 eye=vViewPosition*mat3(viewMatrix);
  vec3 V=normalize(eye);
  vec3 P=cameraPosition-eye;
  float grazing=1.-max(dot(N,V),0.);
  float edge=grazing*grazing;
  float skin=float(vFigure.y==1.);
  bool coil=vFigure.y==6.;
  float hair=float(vFigure.y==2. || coil);
  float textile=float(vFigure.y==0.);
  // Retain the standard material's normal maps, shadowing and local street
  // lights. Keep sky fill out of downward-facing folds and under the jaw.
  outgoingLight*=.76+.24*smoothstep(-.67,.61,N.y);
  float skyEdge=edge*smoothstep(-.42,.47,N.y);
  vec3 albedo=max(vec3(.0),diffuseColor.rgb);
  bool byStrip=dot(figureRail.xy,figureRail.xy)>.5;
  float day=byStrip?.61:1.-figureNight;
  vec3 skyRim=vec3(.71,.85,1.)*(.052+.11*day);
  vec3 sheen=skyRim*skyEdge*(.14+.3*hair+.34*textile+.22*skin);
  sheen*=.35+sqrt(albedo);
  float backScatter=max(0.,dot(-V,figureSun));
  outgoingLight+=albedo*vec3(.35,.095,.052)*skin*edge*backScatter*backScatter*day;
  outgoingLight+=sheen;
  if(byStrip){
    // Resolve the nearest point on the long fluorescent strip for each
    // fragment. A moving train carries the same light through a turn.
    float across=figureRail.w-dot(figureRail.xy,P.xz);
    vec3 ray=vec3(across*figureRail.x,max(.24,figureRail.z-P.y),across*figureRail.y);
    float reach=1./(1.+.076*dot(ray,ray));
    vec3 L=normalize(ray);
    float diffuse=max(.0,dot(L,N)*.72+.28);
    vec3 h=L+V;
    float glint=pow(clamp(dot(h,N)*inversesqrt(max(.0001,dot(h,h))),0.,1.),23.);
    vec3 porcelain=vec3(1.,.917,.803);
    outgoingLight+=porcelain*reach*(albedo*(.236+.624*diffuse)
      +(.012+.066*skin+.052*hair)*glint+.054*edge*diffuse);
  }
  // A storefront or headlight should pick out folds as they turn past it.
  // Reuse the street-light direction recovered for diffuse shading. There's
  // no extra texture lookup or light loop on a crowd.
  if(vFigure.x<0. && dot(eye,eye)<1225. && (figureNight>0. || figureWet>0.)) {
    float reach=1.-smoothstep(484.,1225.,dot(eye,eye));
    float wrapped=max(0.,.49+.51*dot(N,figureToLamp));
    vec3 bounce=figureSpill/(1.+figureSpill);
    vec3 H=figureToLamp+V;
    float gloss=pow(clamp(dot(N,H)*inversesqrt(max(.0001,dot(H,H))),.0,1.),
      13.+26.*skin+figureWet*18.);
    float rim=edge*wrapped*(.33+.47*hair+.31*textile);
    float shine=.026+.034*hair+.082*skin+figureWet*(.029+.066*textile);
    vec3 fill=albedo*vec3(.034,.052,.078)*(.66+.54*N.y)*figureNight;
    fill+=bounce*(albedo*(.085+.08*skin)*wrapped+.22*rim+shine*gloss);
    fill+=skyRim*(.27+.38*figureWet)*skyEdge*figureNight;
    outgoingLight+=fill*reach;
  }
  #ifdef USE_MAP
  if(hair>0. && dot(eye,eye)<62.) {
    // A narrow highlight follows the fibre direction. Work from the
    // deformed position so a moving head carries its sheen with it.
    vec2 a=dFdx(vMapUv), b=dFdy(vMapUv);
    vec3 axis=dFdy(P)*a.x-dFdx(P)*b.x;
    float scale=dot(axis,axis);
    vec3 T=axis*inversesqrt(max(1.e-18,scale));
    vec3 key=normalize(figureSun+vec3(-.21,.32,.07));
    vec3 H=normalize(V+key);
    float h=dot(T,H);
    // A subpixel wisp should carry the broad sheen of the cut. Its
    // tangent can change by a quarter turn between neighbouring pixels.
    float filament=smoothstep(.012,.095,max(abs(a.x),abs(b.x)));
    float gloss=exp2(-29.*h*h);
    float soft=exp2(-6.*h*h);
    float facing=clamp(.32+dot(N,key),.0,1.);
    float light=facing*day*clamp(.21+length(outgoingLight)*3.,.25,1.);
    vec3 spec=mix(vec3(.94,.83,.69),sqrt(albedo),.51);
    outgoingLight=mix(outgoingLight,albedo*(.46+.62*day),.22);
    outgoingLight+=spec*(.095*gloss+.026*soft)*light*(coil?.21:1.)*(1.-.91*filament);
  }
  #endif
  // A part near the crown gives the underlying cut its comb direction.
  // Filter each band of fibres independently as it becomes subpixel.
  if(coil && figureEye.x>.001 && dot(eye,eye)<25.) {
    // A coiled fibre has no single comb direction. Break the sheen into
    // ringlets in bind space so each one moves with the head.
    vec3 p=(vBind-vec3(.0,figureEye.yz))*(.03/figureEye.x);
    vec3 u=p*421.;
    vec3 fine=sin(1.91*u.yzx+cos(u.zxy));
    vec3 wave=sin(u+sin(u.zxy*.47)+.48*fine);
    float twist=dot(wave.xzy,cos(u.zyx*1.43+fine));
    float visible=1.-smoothstep(.0012,.005,length(fwidth(p)));
    float ring=1.-smoothstep(.14,.65,abs(twist+.4));
    outgoingLight*=1.+(.25*twist-.16*ring)*visible;
    outgoingLight+=vec3(.034,.031,.027)*ring*visible*day*max(.0,N.y+.32);
  }else if(hair>0. && figureEye.x>.001 && dot(eye,eye)<25.) {
    float scale=clamp(figureEye.x/.03,.65,1.4);
    vec3 q=(vBind-vec3(.0,figureEye.yz))/scale;
    vec2 radial=vec2(q.x-.022,q.z+.125);
    // Pulled-back hair converges at the tie on the occiput.
    if(figureTied)radial=vec2(q.x*1.25,q.y-.038+.32*(q.z+.17));
    float angle=atan(radial.x,radial.y);
    float arc=.094*angle+.015*sin(angle*2.+q.y*22.)+.0013*sin(9.*angle+42.*q.y);
    float spread=min(.012,max(.00002,fwidth(arc)));
    float resolve=1.-smoothstep(.0007,.0028,spread);
    float large=sin(arc*864.+.45*sin(260.*q.y));
    float thin=sin(arc*2380.+1.7*sin(arc*700.+q.y*16.));
    float fibre=sin(arc*4780.+2.4*sin(arc*1011.+q.y*29.));
    float dye=.154*large*(1.-smoothstep(.002,.005,spread));
    dye+=.29*thin*resolve+.32*fibre*(1.-smoothstep(.00025,.0012,spread));
    // Scalp shadows remain visible through even the darkest dye.
    dye*=mix(.65,.43,smoothstep(.06,.7,albedo.r));
    outgoingLight*=1.+dye;
    outgoingLight+=vec3(.006,.005,.004)*(.5+day)*max(.0,N.y+.4)*dye;
  }
  int id=int(vFigure.x);
  if(id>=0) {
    float glaze=0.;
    ${roomBounce}
  }
  #ifdef SCREEN_LIGHT
    ${screenBounce}
  #endif
  outgoingLight*=1.-(.49*skin+.60*hair+.79*textile)*vOcclusion;
  if(vFigure.y==5.) {
    outgoingLight=mix(outgoingLight,albedo*(.46+.35*day),.14);
  }
  if(vFigure.y==4.) {
    // Narrow rim and cool highlight on polished metal.
    float panel=pow(max(0.,dot(reflect(-V,N),vec3(.20,.932,.30))),34.);
    outgoingLight+=vec3(.72,.84,.96)*(.052+.15*day)*(.94*edge+1.75*panel);
  }
  if(vFigure.y==3.) {
    // The pupil follows the moving iris. Lid shadow and the wet lower
    // rim belong to the socket, so they stay put as the eye turns.
    vec2 opening=vec2(abs(vBind.x)-figureEye.x,vBind.y-figureEye.y)*30./max(.02,figureEye.x);
    float r=length(vIris);
    float shade=1.-smoothstep(-1.75,5.16,opening.y+.012*opening.x*opening.x);
    float corner=smoothstep(7.4,13.25,abs(opening.x));
    float socket=shade*(1.-.84*corner);
    float indoor=step(-.5,vFigure.x);
    float luma=dot(albedo,vec3(.265,.65,.085));
    float light=.33+.67*day+.17*indoor*figureNight;
    float adapt=1.-day*(1.-.34*indoor);
    float aa=clamp(.48*fwidth(r),.21,1.39);
    float radius=1.92+.88*adapt;
    float pupil=1.-smoothstep(radius-aa,radius+aa,r);
    float iris=1.-smoothstep(5.81-aa,5.81+aa,r);
    float rim=1.-smoothstep(4.72,5.92,r);
    float angle=atan(vIris.y,vIris.x);
    float spokes=sin(66.*angle+sin(45.*angle)*1.4+r*1.3);
    float radial=1.+.19*spokes*(1.-smoothstep(.08,.62,fwidth(r)));
    vec3 pigment=mix(albedo/max(luma,.034),vec3(1.26,1.07,.9),.41);
    vec3 stroma=(pigment*.024+albedo*.31+vec3(.009,.006,.004))*radial;
    stroma=mix(stroma,stroma*vec3(.49,1.38,1.18),smoothstep(1.27,1.72,pigment.r));
    stroma=mix(stroma,vec3(dot(stroma,vec3(.3,.58,.12))),.22);
    stroma=mix(vec3(.009,.006,.005),stroma,rim);
    stroma=mix(stroma,vec3(.0024,.0022,.002),pupil);
    vec3 white=mix(vec3(.29,.28,.27),vec3(.17,.095,.074),corner)*(.21+.72*socket);
    white*=1.-.42*smoothstep(2.3,5.1,abs(opening.y));
    vec3 available=mix(white,stroma*(.43+.8*socket),iris);
    outgoingLight=available*light+min(outgoingLight,available)*.21;
    // A little skylight on a curved cornea, the bright edge of a
    // window, and a pinpoint at the light-facing side of the eye.
    vec3 reflection=reflect(-V,N);
    float sky=smoothstep(-.26,.62,reflection.y);
    float streak=1.-smoothstep(.0,.19,abs(reflection.y-.18));
    vec2 d=vIris-vec2(1.47,.61);
    float glint=1.-smoothstep(.16,.91+aa*.23,length(d*vec2(.89,1.12)));
    glint+=.34*(1.-smoothstep(.085,.52,length(d-vec2(1.04,.22))));
    float rimY=opening.y+4.03-.013*opening.x*opening.x;
    float water=(1.-smoothstep(.03,.38+aa*.22,abs(rimY)))*(1.-corner);
    vec3 tint=mix(vec3(.68,.81,1.),vec3(.96,.89,.76),indoor);
    outgoingLight+=tint*(.53+.47*day)*(.026*sky+.031*streak+.066*water+glint*.73);
  }
  ${stainFabric}
}
`;

export function lightHuman(material,kind,eyes,hasLids=false,shaded=false,fabric=0,face=null,tied=false,marks=null) {
  const crowd=kind==='crowd';
  // All player textiles share a shader. A garment without a turned
  // jersey edge supplies zero rather than another program permutation.
  if(!crowd && fabric)material.defaultAttributeValues={...material.defaultAttributeValues,aBinding:[0]};
  // Under a fallen hip or elbow, the extra volume of a loose coat should
  // compress against the pavement. Use the bind height to leave the soles
  // on their fitted contacts. The floor is in actor space after skinning.
  const soft=crowd || kind==='garment' || kind==='suit' || kind==='uniform' || kind==='hair' || kind==='hat';
  const hem=soft?`
    if(${crowd?'fract(aAnim.w)<.25 && ':''}transformed.y<.009 && position.y>.145){
      float pinch=.009-transformed.y;
      transformed.y=.001+.008/(1.+125.*pinch);
    }
  `:'';
  const id=kind==='curl'?6:kind==='skin'?1:kind==='hair'?2:kind==='eyes'?3:0;
  const focus=face && (id===3 || hasLids || kind==='brows');
  const compile=material.onBeforeCompile, previous=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>previous+'|figure-'+(crowd?'crowd':id)+(soft?'-hem':'')+(focus?'-focus-'+kind:'')+(hasLids?'-lids':'')+(shaded?'-contact':'')+(fabric?'-fabric':'');
  material.onBeforeCompile=function(shader,renderer) {
    compile.call(this,shader,renderer);
    const uniforms=shader.uniforms;
    bindShopLights(uniforms);
    uniforms.figureWet=shared.uNycWet;
    uniforms.figureRail=shared.uNycRailBand;
    uniforms.figureSun=shared.uNycSunDir;
    uniforms.figureRoom=playerRoom;
    if(!crowd)uniforms.figureMarks=marks||{value:0};
    if(focus)uniforms.figureAction=face;
    uniforms.figureTied={value:tied};
    uniforms.figureEye={value:new THREE.Vector3(...(eyes || [0,0,0]))};
    uniforms.figureTime=shared.uNycTime;
    const varying=(crowd?'#define SCREEN_LIGHT\nflat varying vec4 vScreen;\n':'')+'flat varying vec3 vFigure; varying vec2 vIris; varying float vOcclusion; varying vec3 vBind;\n';
    const shade=crowd?'cloth.y/255.':shaded?'aOcclusion':'0.';
    const pick=crowd?'vec2(floor(aAnim.w),(cloth.x==250.||cloth.x==249.)?6.:(cloth.x==255.||cloth.x==248.)?2.:(cloth.x==253.?3.:(cloth.x==252.?4.:(cloth.x==0.?1.:(cloth.x==251.?5.:0.)))))':'vec2(figureRoom,'+id+'.)';
    const motion=(hasLids?'transformed+=aLid*figureBlink();':'')
      +(focus && kind==='brows'?'if(figureAction>1.)transformed.y+=faceAct(figureAction).z*.007;':'')
      +(crowd?'if(cloth.x==253.)'+gaze:id===3?gaze:'');
    const marksAt=crowd?'floor(mod(aAnim.w,.5)*'+MARK_SCALE+'.+.5)':'figureMarks';
    shader.vertexShader=varying+'uniform float figureRoom,figureMarks;\n'+
      (focus?'#define NY_PLAYER_FACE\nuniform float figureAction;\n':'')+
      (crowd||focus?expressionGLSL:'')+expression+
      (shaded?'attribute float aOcclusion;\n':'')+(hasLids?'attribute vec3 aLid;\n':'')+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvIris=vec2(.0);vBind=position;'+motion)
        .replace('#include <project_vertex>',hem+(crowd?screenSource:'')+'vOcclusion='+shade+';vFigure=vec3('+pick+','+marksAt+');\n#include <project_vertex>');
    shader.fragmentShader=varying+`
      ${lightUniforms}
      ${markGLSL}
      #define NYC_FIGURE
      vec3 figureSpill=vec3(0.),figureToLamp=vec3(0.,1.,0.);
      uniform vec4 figureRail;
      uniform float figureNight,figureWet; uniform vec3 figureSun,figureEye; uniform bool figureTied;
      `+shader.fragmentShader.replace('#include <opaque_fragment>',figureLight+'\n#include <opaque_fragment>');
    shadeFabric(shader,fabric);
  };
  return material;
}
