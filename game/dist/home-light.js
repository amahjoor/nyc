import * as THREE from './vendor/three.module.min.js';
import { roomBlockers } from './shop-daylight.js';

// Window reveals and the sun projection must agree down to the sash.
export function homeGlazing(r) {
  const wide=r.panoramic || r.style==='showroom',panes=Math.max(2,Math.round(r.width/(wide?1.75:2)));
  return {wide,sill:wide?.26:.83,head:r.ceiling-(wide?.27:.48),panes,bay:r.width/panes};
}

export function blindLength(r,index){
  return r.style==='residence'?.08+.061*((r.property.variant>>>index)%5):0;
}

// Both the art hangers and the lamps use these solid stretches of
// plaster. A railroad opening can split one partition into two pieces.
export function galleryWalls(r){
  const front=r.rooms[0],rear=r.rooms.at(-1),result=[];
  for(const wall of r.walls){
    if(wall.w<1.31)continue;
    const entry=Math.abs(wall.b-rear.front)<.001;
    if(!entry && Math.abs(wall.b-front.back)>.001)continue;
    const hearth=!entry && front.kind==='living' && wall.w>2.28 && r.property.layout==='parlor' &&
      !r.things.some(t=>t.solid && t.kind==='model' && t.b<wall.b && t.b+t.d/2>wall.b-.39 &&
        Math.abs(t.a-wall.a)<.91+t.w/2);
    const side=entry?1:-1;
    result.push({a:wall.a,b:wall.b+side*wall.d/2,side,w:wall.w,hearth,entry});
  }
  return result;
}

const LIGHTS=12;

// A single set of small uniforms is shared with the fixture builders.
// The number of Three lights and shader programs stays fixed on entry.
export function homeFixtures(r) {
  const {width:w,depth:d,ceiling:h}=r,lamps=[];
  const add=(kind,a,b,y,power)=>lamps.push({kind,a,b,y,power});
  if(r.style!=='residence') {
    for(const a of [-.26*w,.26*w])for(const b of [.28*d,.73*d])add('strip',a,b,h-.091,2.95);
    return lamps;
  }
  const front=r.rooms[0],high=h>2.72;
  const bays=w>8.5?[-w*.235,w*.235]:[0];
  for(const a of bays)add(high?'pendant':'flush',a,front.back*.50,high?h-.48:h-.12,2.66);
  for(const t of r.things)if(t.model==='lampRoundFloor')add('floor',t.a,t.b,1.34,.66);
  const start=front.back,run=d-start,count=Math.max(1,Math.round(run/3.58));
  for(let i=0;i<count;i++)add('hall',r.entry.a,start+run*(i+.5)/count,h-.117,1.47);
  for(const room of r.rooms.slice(1,-1)){
    const {left,right,front,back,kind}=room;
    const pendant=high && kind==='dining';
    add(pendant?'pendant':'flush',(left+right)/2,(front+back)/2,h-(pendant?.62:.12),kind==='kitchen'?2.51:1.93);
  }
  for(const wall of galleryWalls(r)){
    if(wall.entry || wall.w<2.85 || lamps.length+2>LIGHTS)continue;
    for(const sign of [-1,1])add('sconce',wall.a+sign*wall.w*.32,wall.b-.176,2.115,.53);
  }
  return lamps;
}

// Keep air under tables and between chair legs, include high cupboards
// even though they do not stop the player, and keep walls in the map.
function homeBlockers(r) {
  const things=[];
  for(const t of r.things){
    const m=t.model||'';
    if(!t.solid && !/^(kitchenCabinetUpper|hoodModern|televisionModern)/.test(m))continue;
    const piece={y:0,...t,solid:true};
    if(/^table|^desk/.test(m))piece.shape='table';
    if(/^chair/.test(m)){
      piece.shape='chair';
      piece.h=.47;
      piece.face=[[0,-1],[-1,0],[0,1],[1,0]][t.turn||0];
    }
    if(m==='lampRoundFloor')piece.w=piece.d=.072;
    if(m==='pottedPlant')piece.shape='palm';
    things.push(piece);
  }
  return roomBlockers({...r,things});
}

export function homeUniforms(){
  return {
    homeBase:{value:new THREE.Vector3()},
    streetPreview:{value:false},
    homeAxis:{value:new THREE.Vector2()},
    homeBlinds:{value:new Float32Array(8)},
    homeLoft:{value:false},
    stairLamp:{value:new THREE.Vector4()},
    homeWindows:{value:new THREE.Vector4()},
    homeLamps:{value:Array.from({length:LIGHTS},()=>new THREE.Vector4())},
    homeShade:{value:null},
  };
}

export function setHomeLights(u,r,lamps,y=0){
  u.streetPreview.value=!!r.streetPreview;
  u.homeBase.value.set(r.x??0,y,r.z??0);
  u.homeAxis.value.set(r.tx??1,r.tz??0);
  const {sill,head,bay}=homeGlazing(r),wrap=r.returns?.[0];
  const stairs=r.stairs;
  if(stairs)u.stairLamp.value.set(stairs.mid,stairs.rise*.5+1.72,stairs.end-.24,stairs.rise);
  else u.stairLamp.value.set(0,0,0,0);
  u.homeLoft.value=r.property?.layout==='loft' && r.style==='residence';
  for(let i=0;i<u.homeBlinds.value.length;i++)u.homeBlinds.value[i]=blindLength(r,i);
  u.homeWindows.value.set(sill,head,r.style==='homeGarage'?0:bay,wrap?wrap.side*wrap.length:0);
  u.homeLamps.value.forEach((v,i)=>{
    const f=lamps[i];
    if(f)v.set(f.a,f.y,f.b,f.power);
    else v.set(0,0,0,0);
  });
  const map=homeBlockers(r);
  u.homeShade.value=map;
  return ()=>{
    if(u.homeShade.value===map)u.homeShade.value=null;
    map.dispose();
  };
}

export const HOME_SUN=/* glsl */`
uniform vec4 homeWindows,homeLamps[${LIGHTS}];
uniform highp sampler3D homeShade;
uniform float homeBlinds[8];
uniform bool streetPreview;
uniform vec3 homeBase;
uniform vec2 homeAxis;
uniform bool homeLoft;
uniform vec4 stairLamp;
vec3 homeUVW(vec3 p){
  return vec3(vec2(.5,0.)+p.xz/roomSize.xy,p.y*.4);
}
float windowSun(vec3 p,vec3 ray){
  if(ray.y<.01 || homeWindows.z<=0.)return 0.;
  float side=sign(ray.x),width=.5*roomSize.x;
  float right=(width-side*p.x)/max(abs(ray.x),.0001);
  float front=p.z/max(-ray.z,.0001);
  float distanceToPane=min(right,front);
  if(distanceToPane<.07 || distanceToPane>13.)return 0.;
  vec3 hit=p+distanceToPane*ray;
  float edge;
  if(right<front) {
    float span=homeWindows.w*side;
    if(span<=.0 || hit.z>span)return 0.;
    float bay=span/ceil(span/1.75);
    edge=min(min(hit.y-.32,roomSize.z-.32-hit.y),abs(mod(hit.z+bay*.5,bay)-bay*.5)-.04);
  } else {
    float sill=homeWindows.x,head=homeWindows.y,bay=homeWindows.z;
    bool sash=sill>.5;
    float across=abs(mod(hit.x+width,bay)-.5*bay);
    edge=min(min(hit.y-sill-.056,head-.05-hit.y),.5*bay-across-(sash?.08:.035));
    if(sash){
      edge=min(edge,min(across-.021,abs(hit.y-mix(sill,head,.56))-.028));
      float tie=exp(-pow(abs((hit.y-sill)/(head-sill)-.38)/.155,2.));
      edge=min(edge,width-.14-min(.517,roomSize.x*.085)*(.92-.42*tie)-abs(hit.x));
    }else{
      int i=clamp(int((hit.x+width)/bay),0,7);
      edge=min(edge,head-homeBlinds[i]-hit.y);
      if(homeLoft)edge=min(edge,min(across-.016,abs(hit.y-head+.492)-.018));
    }
  }
  float spread=.013+distanceToPane*.0085;
  if(edge<=-spread)return 0.;
  float pass=smoothstep(-spread,spread,edge);
  for(int i=0;i<10;i++){
    vec3 q=p+ray*(.075+(float(i)+.39)*distanceToPane*.1);
    float blocker=textureLod(homeShade,homeUVW(q),0.).r;
    pass*=1.-smoothstep(.085,.9,blocker);
  }
  return pass;
}
`;

export const HOME_LIGHT=/* glsl */`
  // Eye and normals are in metres along the actual room axes.
  vec2 depthAxis=vec2(-homeAxis.y,homeAxis.x);
  vec3 deltaEye=cameraPosition-homeBase;
  vec3 eyeLocal=vec3(dot(deltaEye.xz,homeAxis),deltaEye.y,dot(deltaEye.xz,depthAxis));
  if(streetPreview){
    // The street only sees the shell through the plane of the front
    // wall. Never show the back of a room through a gap between lots.
    vec3 front=mix(eyeLocal,p,-eyeLocal.z/max(.001,p.z-eyeLocal.z));
    if(eyeLocal.z>-.04 || abs(front.x)>.5*roomSize.x-.021 || front.y<.0 || front.y>roomSize.z)discard;
  }
  vec3 V=normalize(eyeLocal-p);
  vec3 N=normalize(cross(dFdx(p),dFdy(p)));
  float sideDist=.5*roomSize.x-abs(p.x);
  float backDist=min(p.z,roomSize.y-p.z);
  float roof=roomSize.z-p.y;
  float border=max(0.,min(sideDist,backDist));
  float corner=1.-.51*exp(-6.*(border+max(0.,min(p.y,roof))));
  corner*=1.-.39*exp(-4.7*max(0.,sideDist+backDist));
  bool ground=N.y>.78 && p.y<.07;
  bool brass=vFinish>4.5 && vFinish<5.5;
  bool glass=vFinish>5.5 && vFinish<6.5;
  bool oak=vFinish>.5 && vFinish<1.5;
  float shine=brass?.39:(glass?.19:oak?.063:.019);
  float gloss=brass||glass?54.:(oak?mix(78.,21.,surfaceSample.a):8.);
  if(oak && ground)N=normalize(N+vec3(surfaceSample.b-.5,0.,surfaceSample.g-.5)*.17);
  if(vFinish>1.5 && vFinish<2.5)N=normalize(N+vec3(0.,surfaceSample.b-.5,surfaceSample.g-.5)*.57);
  vec3 sky=mix(vec3(1.04,1.19,1.41),vec3(.095,.141,.274),uNycNight);
  vec3 warmth=vec3(1.,.71,.465);
  vec3 direct=vec3(0.),highlight=vec3(0.);
  vec3 light=vec3(.14,.124,.113)*(.84+.16*N.y);
  if(homeWindows.z>.0){
    vec3 opening=vec3(clamp(p.x,-roomSize.x*.41,roomSize.x*.41),.5*(homeWindows.x+homeWindows.y),-.75)-p;
    float reach=1./(1.+.219*dot(opening,opening));
    light+=sky*reach*(.25+1.22*max(.0,dot(N,normalize(opening))));
    if(abs(homeWindows.w)>.25){
      vec3 edge=vec3(sign(homeWindows.w)*(.5*roomSize.x+.58),1.51,clamp(p.z,.26,abs(homeWindows.w)-.26))-p;
      light+=sky*(.21+max(0.,dot(N,normalize(edge))))/(1.+.224*dot(edge,edge));
    }
    vec3 ray=vec3(dot(uNycSunDir.xz,homeAxis),uNycSunDir.y,dot(uNycSunDir.xz,depthAxis));
    float nl=dot(N,ray);
    if(nl>.001 && uNycNight<.98){
      vec3 beam=windowSun(p,ray)*uNycKeyColor*(1.-.9*uNycNight);
      direct+=beam*(.043+.27*nl);
      highlight+=beam*shine*pow(max(.0,dot(N,normalize(V+ray))),gloss);
    }
  }

  for(int i=0;i<${LIGHTS};i++) {
    vec4 source=homeLamps[i];
    if(source.w<=.0)break;
    vec3 diff=source.xyz-p;
    float range=max(.002,dot(diff,diff));
    if(range>18.)continue;
    vec3 L=diff*inversesqrt(range);
    bool low=source.w<.7;
    float cone=low?.79:smoothstep(.04,.91,L.y);
    float energy=source.w*(1.-smoothstep(8.,18.,range))/(.66+.76*range);
    if(range>.24) {
      // Fade a neighbouring light when it lies beyond another partition.
      float mask=textureLod(homeShade,homeUVW(p+.43*diff),1.6).r;
      energy*=1.-.84*smoothstep(.24,1.68,range)*smoothstep(.12,.49,mask);
    }
    float diffuse=max(0.,dot(N,L));
    float lobe=pow(max(.0,dot(N,normalize(L+V))),gloss);
    light+=warmth*energy*(.071+.081*max(.0,-N.y)+(.24+1.26*cone*cone)*diffuse);
    highlight+=warmth*energy*shine*lobe*2.2;
  }
  if(brass||glass||oak){
    vec3 R=reflect(-V,N);
    vec2 pane=p.xy+R.xy*(p.z/max(.07,-R.z));
    float edge=min(.5*roomSize.x-abs(pane.x),min(pane.y-homeWindows.x,homeWindows.y-pane.y));
    float fade=1.-min(1.,abs(dot(V,N)));
    float width=max(.012,fwidth(pane.x)*.75+.05);
    float skyLight=homeWindows.z>0.?smoothstep(-width,width,edge)*smoothstep(.07,.37,-R.z):.0;
    highlight+=shine*sky*(.09+skyLight)*(.19+2.7*fade*fade);
  }
  float cavity=0.;
  if(p.y<2.48){
    vec3 up=vec3(.0,1.,.0);
    float small=textureLod(homeShade,homeUVW(p+.103*N+.036*up),.83).r;
    float medium=textureLod(homeShade,homeUVW(p+.223*N+.191*up),1.71).r;
    float broad=textureLod(homeShade,homeUVW(p+.366*N+.437*up),2.49).r;
    cavity=min(.68,.5*small+.47*medium+.45*broad)*(1.-smoothstep(2.,2.48,p.y));
    if(!ground && border>.03)cavity*=1.-.67*smoothstep(.72,.99,small);
  }
  vec3 bounce=outgoingLight/(vec3(1.)+.65*outgoingLight);
  outgoingLight=(diffuseColor.rgb*(light+direct)+bounce*.21)*corner;
  outgoingLight+=highlight*(brass?diffuseColor.rgb*1.47:vec3(1.));
  outgoingLight*=(1.-cavity)*mix(1.,.77,uNycNight);
  // Beyond the back wall the shade texture contains no room samples.
  // The landing sconce and ambient bounce light the return stair.
  if(stairLamp.z>0. && p.z>roomSize.y+.122){
    vec3 L=stairLamp.xyz-p;
    float energy=0.;
    for(int level=-1;level<=1;level++){
      vec3 ray=L+vec3(.0,float(level)*stairLamp.w,.0);
      float range=max(.002,dot(ray,ray));
      float incidence=max(0.,dot(N,ray*inversesqrt(range)));
      energy+=(.11+incidence)*2.92/(1.+range*.68)*(1.-smoothstep(9.,19.,range));
    }
    vec3 fill=vec3(.315,.284,.257)*(.92+.26*N.y);
    outgoingLight=diffuseColor.rgb*(fill+vec3(1.,.81,.55)*energy)+highlight*.34;
  }
  if(ground && uNycContactRect.z>.0){
    vec2 world=homeBase.xz+homeAxis*p.x+depthAxis*p.z;
    vec2 uv=(world-uNycContactRect.xy)*uNycContactRect.z;
    if(all(greaterThan(uv,vec2(0.))) && all(lessThan(uv,vec2(1.)))){
      vec2 stamp=textureLod(uNycContact,uv,.0).rg;
      float level=uNycContactRect.w+(stamp.g/max(stamp.r,.05)-.5)*24.;
      outgoingLight*=1.-stamp.r*(1.-smoothstep(.27,.75,abs(homeBase.y+p.y-level)));
    }
  }
  if(vFinish>6.5 && vFinish<7.5)outgoingLight=diffuseColor.rgb*mix(3.4,1.84,uNycNight);
`;
