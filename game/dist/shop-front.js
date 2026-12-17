import * as THREE from './vendor/three.module.min.js';
import { roomModel } from './room-model.js';
import { DOOR, WINDOW_HEAD, WINDOW_SILL, WINDOW_JAMB } from './room.js';
import { districtSign,districtLettering } from './district-signs.js';
import { bindCitySurface } from './city-materials.js';

// Signs, millwork and the shade above the entrance all belong to the
// surveyed wall, even where the plan behind the glass is skewed.
const iron=0x212627, brass=0xc39756, antique=0x87633c, pearl=0xf6ecd0;
const MERCER = {
  coffee:  { paint:0x183c36, sign:0, awning:0x1e493c, piping:0xeed8a8, serif:true },
  books:   { paint:0x4e2523, sign:1, awning:0x802a26, piping:0xe1c492, serif:true },
  bar:     { paint:0x312822, sign:2, serif:true },
  italian: { paint:0x26332c, sign:3, awning:0x36452b, stripe:0xd5be97, piping:0x5b4225, serif:true },
  bakery:  { paint:0x854531, sign:4, awning:0xc27550, stripe:0xf2dbac, piping:0x622e1d, serif:true },
  clothes: { paint:0x26272b, sign:5 },
  florist: { paint:0x333f31, awning:0x45563f, piping:0xf4ead6, serif:true },
  shoes:   { paint:0x232322, flat:true },
};
function styleOf({place}){
  if(!place)return null;
  if(place.storeSign?.style?.district)return place.storeSign.style;
  const local=districtSign(place);
  if(local)return local.style;
  if(place.fictional && place.storeSign)return place.storeSign.style ?? MERCER[place.kind];
}
const palette=[0x363839,0x273333,0x41302a,0x38413d,0x373e46,0x563b30,0x384034,0x564b3b];
const paintFor=room=>styleOf(room)?.paint ?? palette[Math.abs(Math.floor(room.x*3+room.z*19))%palette.length];

// One small mask per original sign, only while its building is near.
// Real business signs stay on the city's name/wordmark atlas.
function lettering(place,style) {
  if(typeof document==='undefined')return null;
  const sheet=document.createElement('canvas');
  sheet.width=1024;sheet.height=style.district?256:128;
  const ctx=sheet.getContext('2d');
  if(!ctx)return null;
  ctx.fillStyle='#000';ctx.fillRect(0,0,1024,sheet.height);ctx.fillStyle='#fff';
  ctx.textAlign='center';ctx.textBaseline='middle';
  function line(words,font,y,tracking,max) {
    ctx.font=font;
    const widths=Array.from(words,ch=>ctx.measureText(ch).width);
    const length=widths.reduce((a,b)=>a+b,0)+tracking*(words.length-1);
    ctx.save();ctx.translate(512,y);ctx.scale(Math.min(max/length,1),1);
    let x=-length/2,i=0;
    for(const ch of words){
      const w=widths[i++];ctx.fillText(ch,x+w*.5,0);x+=w+tracking;
    }
    ctx.restore();
  }
  const name=place.name, coffee=place.kind==='coffee';
  const font=coffee?'bold 78px Georgia,serif':style.serif?'bold 72px Georgia,serif':'500 72px Arial,sans-serif';
  if(style.district){
    const {tagline}=place.storeSign;
    districtLettering(ctx,{name,tagline,style},0,0,1024,128);
    if(style.district==='china'){
      ctx.font='700 104px "Canal TC","Noto Sans CJK TC","PingFang TC",sans-serif';
      Array.from(tagline).forEach((ch,i)=>ctx.fillText(ch,(i+.5)*1024/tagline.length,194,232));
    }else line(tagline,'bold 91px Georgia,serif',194,14,923);
  }else{
    line(name,font,53,style.serif?6:21,864);
    line(place.storeSign.tagline,'bold 19px Arial,sans-serif',105,4,720);
    if(!style.flat)for(const s of [-1,1]) {
      ctx.save();ctx.translate(512+s*419,104);ctx.fillRect(-46,-1,92,2);
      ctx.rotate(Math.PI/4);ctx.fillRect(-5,-5,10,10);ctx.restore();
    }
  }
  const map=new THREE.CanvasTexture(sheet);map.anisotropy=8;
  map.name='Lettering on '+name;return map;
}

const PAINT=0, METAL=1, BULB=2, SHADE=3, NAME=4, REED=5, SHUTTER=6, BANNER=7, LANTERN=8;
function frontMaterial(room,style,closed,letters) {
  const mat=new THREE.MeshStandardMaterial({
    color:0xffffff,vertexColors:true,side:THREE.DoubleSide,flatShading:true,
  });
  mat.customProgramCacheKey=()=>style?.district?'district-sign':style?'enamel-sign':'shop-paint';
  mat.onBeforeCompile=(shader,renderer)=>{
    const common='varying vec3 shopDetail; varying vec3 atFrame;\n';
    shader.uniforms.frameOrigin={value:new THREE.Vector2(room.x,room.z)};
    shader.uniforms.frameAxis={value:new THREE.Vector2(room.tx,room.tz)};
    shader.uniforms.openLight={value:closed?.035:1};
    shader.vertexShader=common+'attribute float surfaceTile;uniform vec2 frameOrigin, frameAxis;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      shopDetail=vec3(uv,surfaceTile);
      vec2 delta=position.xz-frameOrigin;
      atFrame=vec3(dot(delta,frameAxis), position.y, dot(delta,vec2(frameAxis.y,-frameAxis.x)));`);
    let sign='';
    if(style){
      bindCitySurface(shader,renderer,'trade-signs','signArt','signReady');
      shader.uniforms.wording={value:letters};
      shader.uniforms.gilt={value:new THREE.Color(room.place.storeSign.lettering)};
      shader.fragmentShader='uniform sampler2D signArt,wording;uniform bool signReady;uniform vec3 gilt;\n'+shader.fragmentShader;
      sign=`
        if(shopDetail.x>=0.) {
          vec2 p=shopDetail.xy;
          if(finish==${NAME} || finish==${BANNER}){
            vec2 glyph=p;
            ${style.district?'glyph.y=.5*(glyph.y+(finish==4?1.:0.));':''}
            float ink=texture2D(wording,glyph).r;
            vec2 extent=vec2(.5)-abs(p-.5);
            float bevel=min(extent.x*7.,extent.y*.86);
            vec3 enamel=diffuseColor.rgb*(.78+.22*smoothstep(.0,.08,bevel));
            diffuseColor.rgb=mix(enamel,gilt,ink);
            float halo=pow(.5+.5*cos((p.x-.5)*18.85),4.)*smoothstep(.0,.78,p.y);
            totalEmissiveRadiance+=diffuseColor.rgb * vec3(1.,.84,.59) * (.13+ink*.26+uNycLights*(.19+.85*ink+halo*.88));
          }else if(signReady) {
            diffuseColor.rgb*=texture2D(signArt,p).rgb;
            totalEmissiveRadiance+=diffuseColor.rgb*vec3(.96,.84,.66)*(.31+uNycLights*.73);
          }
        }`;
    }
    shader.fragmentShader=common+'uniform float openLight;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
        int finish=int(shopDetail.z+.5);
        vec2 grainUV=vec2(atFrame.x+atFrame.z*.61,atFrame.y);
        vec3 patina=texture2D(uNycNoise,grainUV*vec2(.97,.41)).rgb;
        float soil=(1.-smoothstep(.02,.52,atFrame.y))*(.19+.28*patina.r);
        diffuseColor.rgb*=.92+.16*patina.g-soil;
        if(finish==${LANTERN})totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.34,2.1,.52)*(.51+3.03*uNycLights);
        if(finish==${BULB})totalEmissiveRadiance+=vec3(1.,.7,.32)*(.58+3.4*uNycLights);
        if(finish==${REED}){
          float rib=sin(atFrame.x*132.);
          float edge=1.-smoothstep(.14,.33,abs(atFrame.y-2.65));
          totalEmissiveRadiance+=vec3(1.,.68,.37)*(.08+.39*edge)*(.94+.1*rib)*openLight;
        }
        if(finish==${SHUTTER}){
          float strip=fract(atFrame.y*13.);
          diffuseColor.rgb*=.5+.64*smoothstep(.06,.17,strip)-.23*smoothstep(.72,1.,strip);
        }
        ${sign}`).replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=finish==${METAL}?.33:finish==${REED}?.17:finish==${SHADE}?.91:.51;
        roughnessFactor+=.06*(patina.x-.5);`).replace('#include <metalnessmap_fragment>',`
        float metalnessFactor=finish==${METAL}?.58:finish==${PAINT}?.22:.04;`);
  };
  return mat;
}

// A round column on its cast pedestal and a return across the drip rail.
function column(m,x,top,paint) {
  m.box(x,-.112,.255,.224,.54,0,paint);
  m.box(x,-.116,.29,.252,.11,0,iron);
  m.box(x,-.128,.282,.254,.052,.49,paint);
  const foot=[ [.54,.114],[.58,.122],[.615,.097],[.658,.096],[.683,.077] ];
  const cap=[ [top-.26,.074],[top-.22,.09],[top-.186,.084],[top-.10,.135],[top-.063,.135] ];
  m.lathe(x,-.114,[...foot,...cap],paint,PAINT,14);
  for(const base of [.611,top-.218])m.lathe(x,-.114,[[base,.096],[base+.014,.103],[base+.026,.096]],antique,METAL,14);
  m.box(x,-.123,.282,.256,.063,top-.063,paint);
}

function shade(m,half,style) {
  const inset=half-.58, drop=style.stripe?.52:.44;
  const base=3.09-drop, edge=-1.18, n=2*Math.ceil(inset/.28)+1;
  const extent=i=>inset*(2*i/n-1);
  // A shallow catenary at the hem of each panel, with contrasting welt.
  for(let i=0;i<n;i++){
    const l=extent(i),r=extent(i+1), cloth=(i%2 && style.stripe)||style.awning;
    m.quad([l,edge,base],[r,edge,base],[r,-.113,3.09],[l,-.113,3.09],cloth,SHADE);
    const at=t=>[l+(r-l)*t,edge,base-.195+(style.stripe?.052:.013)*(2*t-1)**2];
    for(let k=0;k<4;k++){
      const a=at(k/4),b=at((k+1)/4);
      m.quad(a,b,[b[0],edge,base],[a[0],edge,base],cloth,SHADE);
      const rim=([x,z,h],lift)=>[x,z-.007,h+lift];
      m.quad(rim(a,.018),rim(b,.018),rim(b,.032),rim(a,.032),style.piping,SHADE);
    }
    if(i%3===2 || i===0)m.rod([l,edge,base-.02],[l,-.113,3.055],.011,iron);
  }
  m.rod([-inset,edge+.022,base-.025],[inset,edge+.022,base-.025],.022,iron);
  for(const x of [-inset,inset]){
    m.rod([x,-.1,base-.215],[x,-.72,base-.02],.014,iron);
    m.rod([x,-.1,base-.02],[x,edge+.02,base-.02],.015,iron);
    m.rod([x,edge-.001,base],[x,-.113,3.09],.014,style.piping,SHADE);
  }
}

function blade(m,half,style,paint) {
  const x=(half-.32)*m.right,b=-.735,size=style.sign===5?.701:.638;
  // Wrought iron bracket, chain eyes and a sign lettered on both faces.
  m.box(x,-.188,.111,.16,.56,3.225,iron);
  m.rod([x,-.22,3.49],[x,-1.25,3.49],.026,iron);
  m.rod([x,-.204,3.77],[x,-.92,3.49],.016,iron);
  m.rod([x,-1.22,3.49],[x,-1.32,3.49],.047,brass,METAL,.025,10);
  for(const offset of [-.233,.233]){
    m.rod([x,b+offset,3.49],[x,b+offset,3.34],.012,brass,METAL);
    m.rod([x-.056,b+offset,3.35],[x+.056,b+offset,3.35],.026,antique,METAL);
  }
  m.box(x,b,.085,size+.073,size+.073,3.31-size-.038,paint);
  m.box(x,b,.093,size+.034,size+.034,3.31-size-.017,brass,METAL);
  for(const s of [-1,1])m.picture(x+s*.048,b,3.31-size,size,size,style.sign,-s);
}

// Extra work on the same shop mesh and lettering sheet. Brackets and
// lanterns stand away from the facade, leaving doorways and glazing clear.
function districtTrim(m,half,sign,style,closed){
  const side=style.side*m.right,italy=style.district==='italy';
  const x=(half-.26)*side,b=-.781;
  if(style.projecting){
    const w=italy?1.08:.52,h=italy ? .47:sign.tagline.length*.482;
    const low=italy?3.21:3.06,top=low+h;
    for(const up of [low+.082,top-.082]){
      m.rod([x,-.09,up],[x,b,up],.032,iron,METAL);
      m.box(x,-.078,.152,.165,.144,up-.072,iron,METAL);
    }
    m.rod([x,-.09,top+.353],[x,b,top-.038],.014,antique,METAL);
    m.box(x,b,.145,w+.074,h+.082,low-.041,iron,METAL);
    m.box(x,b,.157,w+.026,h+.032,low-.016,italy?brass:pearl,italy?METAL:PAINT);
    for(const face of [-1,1]){
      const r=face*m.right*(w-.017)*.5,a=x+face*.08;
      const n=italy ? 1 : sign.tagline.length;
      for(let i=0;i<n;i++){
        const hi=top-h*i/n,lo=top-h*(i+1)/n;
        m.quad([a,b+r,lo],[a,b-r,lo],[a,b-r,hi],[a,b+r,hi],sign.background,BANNER,'full',i/n,(i+1)/n);
      }
    }
  }
  if(italy){
    // Brass sockets and individual bulbs along the hem.
    const span=half-.57, drop=style.stripe ? .52:.44;
    const up=3.09-drop-.23;
    m.rod([-span,-1.17,up],[span,-1.17,up],.012,iron);
    const count=Math.ceil(2*span/.231);
    for(let i=0;i<count;i++){
      const a=span*((i+.5)*2/count-1);
      m.box(a,-1.169,.032,.032,.049,up-.049,brass,METAL);
      m.lathe(a,-1.17,[[up-.104,.011],[up-.084,.029],[up-.064,.028],[up-.043,.012]],pearl,closed?PAINT:BULB,6);
    }
    const u=(-half+.32)*side;
    m.rod([u,-.137,3.67],[u,-1.18,4.46],.022,brass,METAL);
    for(let i=0;i<3;i++){
      const p=-1.143+.244*i,q=4.421-.182*i;
      m.quad([u,p,q],[u,p+.245,q-.182],[u+.113,p+.244,q-.672],[u+.113,p,q-.49],
        [0xad221b,0xfff5d8,0x106640][i],SHADE);
    }
  }else if(style.lanterns){
    for(const s of [-1,1]){
      const a=s*(half-.539),up=2.816;
      m.rod([a,-.08,3.034],[a,-.56,3.034],.021,iron);
      m.rod([a,-.51,3.029],[a,-.51,up+.146],.018,brass,METAL);
      const profile=[];
      for(let i=0;i<=12;i++){
        const h=(i-6)/6;
        profile.push([up+h*.195,.196*Math.sqrt(1-.8*h*h)-(i%2 ? .008:0)]);
      }
      m.lathe(a,-.51,profile,0xcd241b,closed?PAINT:LANTERN,14);
      for(const h of [up-.223,up+.19])m.lathe(a,-.51,[[h,.084],[h+.036,.086]],brass,METAL);
      m.lathe(a,-.51,[[up-.394,.028],[up-.291,.011],[up-.277,.022],[up-.22,.009]],0xa42114);
    }
  }
}

function fascia(m,width,paint,place,style) {
  const half=width/2, bg=place.storeSign.background, dx=(half-.163)*m.right;
  m.box(0,-.109,width,.20,.91,3.115,bg);
  m.quad([-dx,-.212,3.137],[dx,-.212,3.137],[dx,-.212,4.001],[-dx,-.212,4.001],bg,NAME,'full');
  if(style.flat){
    // Folded aluminium lightbox on square uprights with a drip cap.
    // The projecting lower rail also carries the light over the door.
    m.box(0,-.145,width,.304,.085,3.03,paint);
    m.box(0,-.168,width,.34,.073,4.02,paint);
    m.box(0,-.237,width-.43,.068,.019,3.018,pearl,BULB);
    for(const s of [-1,1]){
      m.box(s*(half-.074),-.132,.148,.259,.91,3.114,paint);
      m.box(s*(half-.052),-.102,.104,.214,3.046,0,paint);
      m.box(s*(half-.115),-.112,.019,.235,3.046,0,iron,METAL);
    }
    if(style.awning)shade(m,half,style);
    return;
  }
  for(const h of [3.136,3.978])m.box(0,-.22,width-.23,.021,.019,h,brass,METAL);
  for(const s of [-1,1]){
    m.box(s*(half-.06),-.148,.12,.26,.89,3.109,paint);
    m.box(s*(half-.133),-.218,.02,.027,.86,3.118,brass,METAL);
  }
  m.box(0,-.14,width,.28,.085,3.025,paint);
  m.box(0,-.15,width,.302,.036,3.11,iron);
  m.box(0,-.15,width,.3,.10,4.003,paint);
  const count=Math.floor(width/.169);
  for(let i=0;i<count;i++)m.box(width*((i+.5)/count-.5),-.322,.068,.09,.069,4.035,paint);
  m.box(0,-.206,width,.42,.055,4.103,paint);
  m.box(0,-.232,width,.469,.048,4.158,iron);
  for(const a of [-width/3,0,width/3]){
    // Bent gooseneck shade and inset warm bulb.
    m.rod([a,-.33,4.135],[a,-.54,4.236],.016,iron);
    m.rod([a,-.54,4.236],[a,-.64,4.236],.016,iron);
    m.rod([a,-.64,4.236],[a,-.697,4.118],.016,iron);
    m.lathe(a,-.697,[[4.003,.136],[4.029,.137],[4.074,.071],[4.096,.041],[4.14,.035]],paint);
    m.lathe(a,-.697,[[3.982,.038],[4.001,.119],[4.011,.122]],pearl,BULB);
  }
  if(style.awning)shade(m,half,style);
  if(style.sign!=null)blade(m,half,style,paint);
}

export function buildShopFront(room,closed=false) {
  const local=districtSign(room.place);
  if(local)room={...room,place:{...room.place,storeSign:local}};
  const width=room.width,half=width*.5,style=styleOf(room),paint=paintFor(room);
  const m=roomModel({...room,skew:0},0),head=WINDOW_HEAD,sill=WINDOW_SILL;
  // The pavement follows the hill. The threshold and the shop stay level.
  m.box(0,-.041,width,.081,.448,-.45,iron);
  m.box(0,-.115,DOOR+.025,.21,.137,-.14,0x837d70);
  m.box(0,-.123,DOOR+.025,.233,.029,-.03,0xb4a994);
  m.box(0,-.19,DOOR-.042,.023,.004,-.004,antique,METAL);
  const top=style?3.03:2.473, wood=style?.serif?0x513627:iron;
  for(const sign of [-1,1]){
    const inner=.7,outer=half-WINDOW_JAMB,length=outer-inner,c=sign*(outer+inner)*.5;
    // Raised panels on the bulkhead, with a slightly proud drip rail.
    m.box(c,-.043,length,.086,sill-.04,0,paint);
    m.box(c,-.066,length,.13,.092,0,iron);
    m.box(c,-.075,length,.146,.058,sill-.062,paint);
    m.box(c,-.089,length,.156,.017,sill-.025,antique,METAL);
    const panels=Math.max(1,Math.round(length/1.24));
    for(let i=0;i<panels;i++){
      const span=length/panels,x=c+(i+.5-panels*.5)*span;
      m.box(x,-.091,span-.093,.019,.391,.135,iron);
      m.box(x,-.102,span-.133,.021,.349,.155,paint);
      m.box(x,-.117,span-.143,.016,.018,.486,wood);
    }
    // Vertical moulding remains within the two fixed jambs. It can't
    // obstruct the swing or cover a pane that can be broken in play.
    m.box(sign*(DOOR/2+.075),-.053,.15,.103,head,0,paint);
    m.box(sign*.585,-.103,.034,.032,head,0,antique,METAL);
    m.box(sign*.68,-.093,.027,.054,head,0,wood);
    m.box(sign*(half-.114),-.052,.22,.104,top,0,paint);
    if(style&&!style.flat)column(m,sign*(half-.148),top,paint);
    if(half>3){
      m.box(c,-.047,.05,.095,head-sill,sill,paint);
      m.box(c,-.098,.017,.013,head-sill,sill,antique,METAL);
    }
    if(style){
      m.box(c,-.065,length,.09,.667,head+.076,0x706353,REED);
      const lights=Math.ceil(length/.476);
      for(let i=1;i<lights;i++)m.box(c+(i/lights-.5)*length,-.112,.027,.046,.667,head+.076,paint);
      m.box(c,-.118,length,.026,.019,head+.543,antique,METAL);
    }
  }
  m.box(0,-.06,DOOR,.119,head-2.22,2.22,paint);
  m.box(0,-.05,width,.1,top-head,head,paint);
  m.box(0,-.071,width,.135,.068,head,paint);
  m.box(0,-.092,width,.179,.018,head+.052,brass,METAL);
  if(style){
    m.box(0,-.105,width,.213,.075,top-.074,paint);
    m.box(0,-.094,DOOR,.076,.567,head+.105,0x675942,REED);
    if(!style.flat)for(let i=-2;i<=2;i++){
      m.rod([i*.211-.105,-.145,2.38],[i*.211+.105,-.145,2.943],.01,antique,METAL);
      m.rod([i*.211+.105,-.145,2.38],[i*.211-.105,-.145,2.943],.01,antique,METAL);
    }
    fascia(m,width,paint,room.place,style);
    if(local)districtTrim(m,half,local,style,closed);
    if(!closed && (style.sign===0||style.sign===1||style.sign===2)){
      const x=(style.sign===1?-1:1)*m.right*Math.min(1.19,half-.55),size=style.sign===1?.42:.258;
      const up=style.sign===1?1.196:1.54;
      for(const s of [-1,1])m.rod([x+s*size*.373,-.036,up+size],[x+s*size*.19,-.036,head],.004,iron);
      m.box(x,-.039,size+.026,.02,size+.034,up-.017,wood);
      m.picture(x,-.051,up,size,size,style.sign===1?7:6);
    }
  }
  if(closed){
    m.box(0,-.169,width-.446,.032,head,0,0x555859,SHUTTER);
    m.box(0,-.189,width-.446,.066,.072,.015,iron);
  }
  const geometry=m.buildGeometry(), letters=style?lettering(room.place,style):null;
  const mat=frontMaterial(room,style,closed,letters);
  const result=new THREE.Mesh(geometry,mat);
  result.castShadow=result.receiveShadow=true;
  result.name='Shopfront · '+room.name;
  result.userData.dispose=()=>{
    result.removeFromParent();geometry.dispose();mat.dispose();letters?.dispose();
  };
  return result;
}

// The moving leaf is a single draw, including both handles and the brass
// kick plates. Its origin stays exactly at the simulation's pivot.
export function shopDoorFrame(room) {
  const m=roomModel({x:0,z:0,tx:1,tz:0,nx:0,nz:1},0),paint=paintFor(room);
  for(const x of [.026,DOOR-.026])m.box(x,0,.052,.057,2.188,0,paint);
  m.box(DOOR/2,0,DOOR-.104,.051,.21,0,paint);
  m.box(DOOR/2,0,DOOR-.104,.051,.078,2.11,paint);
  for(const s of [-1,1]){
    m.box(DOOR/2,s*.029,DOOR-.145,.009,.151,.025,antique,METAL);
    m.box(DOOR/2,s*.029,DOOR-.113,.009,.013,2.125,brass,METAL);
    for(const h of [.877,1.219]){
      m.rod([DOOR-.03,s*.026,h],[DOOR-.03,s*.041,h],.026,antique,METAL);
      m.rod([DOOR-.03,s*.04,h],[DOOR-.117,s*.075,h],.011,brass,METAL);
    }
    m.lathe(DOOR-.117,s*.075,[[.846,.013],[.864,.021],[.89,.015],[1.206,.015],[1.231,.021],[1.246,.013]],brass,METAL);
  }
  for(const h of [.23,1.013,1.866])m.lathe(.008,0,[[h,.034],[h+.137,.034]],antique,METAL);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.22,side:THREE.DoubleSide,flatShading:true});
  const mesh=new THREE.Mesh(m.buildGeometry(),material);
  mesh.name='Storefront hinged frame';
  mesh.receiveShadow=true;
  return mesh;
}
