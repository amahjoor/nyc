import * as THREE from './vendor/three.module.min.js';
import { builder as metalwork } from './metalwork.js';
import { shared } from './gfx-common.js';
import { pedalPoint } from './cycling.js';

// Metres. The front points along +Z. Keep the contact points shared with
// the leg/arm solver in cycling.js and the axle height used by the odometer.
const tyre=0x23242a, tread=0x17191c, black=0x181c21, rubber=0x2d3031;
const steel=0x818b91, bright=0xc7cccb, graphite=0x404449, silver=0xa7b0b8;
const blue=0x0853b2, orange=0xec8b24, red=0xb61715, ivory=0xf5f0d3;
const PAINT=0,METAL=1,SOFT=2,LENS=3,MARK=4,SIGN=5;
const tau=2*Math.PI;

function builder() {
  const model=metalwork(), {loft,add}=model;
  function hoop(z,profile,c,s,n,start=0,span=tau) {
    const full=span===tau;
    const rings=Array.from({length:n+(full?0:1)},(_,i)=>{
      const t=start+span*i/n;
      return profile.map(([x,r])=>[x,.345+r*Math.cos(t),z+r*Math.sin(t)]);
    });
    loft(rings,c,s,full);
  }
  function wordmark(side,x,y,z,w,h,tilt) {
    const g=new THREE.PlaneGeometry(w,h);g.rotateY(side*Math.PI/2);g.rotateX(tilt);g.translate(x,y,z);
    add(g,0xffffff,MARK);
  }
  return {...model,hoop,wordmark};
}

function wheel(m,z,n,personal,paint) {
  // A shaped sidewall, a dark contact patch, a reflective bead and
  // machined rim lips on both sides. All dimensions meet at r=.345.
  const half=personal?.021:.028;
  m.hoop(z,[[-half*.56,.291],[-half,.309],[-half*.94,.329],[-half*.61,.34],
    [half*.61,.34],[half*.94,.329],[half,.309],[half*.56,.291]],tyre,SOFT,n);
  m.hoop(z,[[-half*.82,.335],[-half*.43,.344],[0,.345],[half*.43,.344],[half*.82,.335]],tread,SOFT,n);
  m.hoop(z,[[.016,.296],[.016,.281],[.008,.267],[-.008,.267],[-.016,.281],[-.016,.296]],graphite,METAL,n);
  const disc=(x,r,to,c)=>m.rod([x,.345,z],[to,.345,z],r,c,METAL,r,14,true);
  disc(-.092,.009,.092,steel);
  disc(-.045,z>0?.029:.047,.045,silver);
  for(const side of [-1,1]){
    const p=(x,r)=>[side*x,r];
    const hoop=(p,c,s)=>m.hoop(z,side>0?p:p.reverse(),c,s,n);
    hoop([p(.0166,.284),p(.0166,.298),p(.012,.299)],bright,METAL);
    hoop([p(half*.827,.301),p(half*.953,.306)],0xb3aba0,SOFT);
    disc(side*.032,z>0?.042:.053,side*.04,steel);
    disc(side*.062,.016,side*.078,bright);
    disc(side*.078,.011,side*.084,black);
  }
  if(personal)return;
  const start=z>0?-1.61:-1.94,span=z>0?2.54:2.82;
  m.hoop(z,[[-.047,.344],[-.043,.365],[-.023,.374],[.023,.374],[.043,.365],[.047,.344]],
    paint,PAINT,n/2,start,span);
  for(const s of [-1,1])m.hoop(z,[[s*.0475,.345],[s*.047,.354]],black,SOFT,n/2,start,span);
  m.hoop(z,[[-.046,.343],[.046,.343]],graphite,SOFT,n/2,start,span);
}

// Cross-laced spokes with a moving wheel reflector and a valve. An entire
// spoked wheel is one instance, shared by every cyclist in the batch.
function lace(m,y,z,count) {
  const polar=(x,r,t)=>[x,y+r*Math.cos(t),z+r*Math.sin(t)];
  for(let i=0;i<count;i++){
    const t=tau*i/count,side=i%2?1:-1;
    m.rod(polar(.033*side,.027,t+(i%4<2?.48:-.48)),polar(0,.274,t),.00155,silver,METAL,.00132,3);
  }
  m.rod(polar(0,.215,0),polar(0,.271,0),.003,graphite,METAL,.004,5);
  const t=tau*3.5/count;
  for(const angle of [t,t+Math.PI]){
    m.box(0,y+.21*Math.cos(angle),z+.21*Math.sin(angle),.012,.025,.074,orange,LENS,angle);
    m.box(0,y+.21*Math.cos(angle),z+.21*Math.sin(angle),.014,.013,.063,0xf7af44,LENS,angle);
  }
}

function saddle(m) {
  const n=14;
  const cross=(y,z,w,h)=>Array.from({length:n},(_,i)=>{
    const t=-i*tau/n;
    return [w*Math.cos(t),y+h*Math.sin(t),z];
  });
  const rings=[[-.427,.005,1.012,.004],[-.406,.074,1.012,.031],[-.36,.105,1.006,.039],
    [-.294,.088,1.001,.041],[-.235,.047,.997,.03],[-.158,.032,.997,.024],[-.125,.004,.995,.004]];
  m.loft(rings.map(([z,w,y,h])=>cross(y,z,w,h)),black,SOFT,false,true);
  for(const s of [-1,1]){
    m.wire([[.06*s,.99,-.377],[.023*s,.949,-.324],[.023*s,.947,-.221],[.025*s,.984,-.157]],.005,steel);
    m.wire(rings.map(([z,w,y])=>[w*s,y-.004,z]),.0026,graphite,SOFT);
  }
}

function cockpit(m,paint,personal,fine) {
  const {rod,wire,box}=m;
  rod([0,.841,.393],[0,1.026,.354],.019,graphite,METAL);
  rod([0,.896,.378],[0,.931,.373],.023,bright,METAL);
  rod([0,1.017,.355],[0,1.074,.43],.021,steel,METAL,.018);
  rod([-.034,1.077,.43],[.034,1.077,.43],.023,black,METAL,.023,9,true);
  for(const s of [-1,1]){
    wire([[0,1.077,.43],[.088*s,1.078,.424],[.168*s,1.08,.37],[.245*s,1.08,.36]],.014,bright,METAL,7);
    const across=(x,end,h,z,r,c,surface)=>rod([s*x,h,z],[s*end,h,z],r,c,surface,r,9,true);
    across(.176,.281,1.08,.36,.019,black,SOFT);
    across(.163,.178,1.08,.36,.023,steel,METAL);
    across(.277,.283,1.08,.36,.02,graphite,METAL);
    if(fine)for(let i=0;i<11;i++)across(.188+i*.008,.191+i*.008,1.08,.36,.021,rubber,SOFT);
    // Brake pivot, levers with rounded tips and hanging cable housings.
    box(s*.156,1.068,.381,.033,.033,.069,black,SOFT,.46);
    wire([[s*.148,1.056,.403],[s*.19,1.042,.411],[s*.238,1.027,.407],[s*.26,1.027,.4]],.006,steel,METAL,6);
    wire([[s*.154,1.05,.39],[s*.129,.951,.456],[s*.052,.914,.465],
      [s*.05,.855,.392],[s*.047,.709,.422],[s*.057,.577,.471]],.004,black,SOFT);
  }
  // Bell, bicycle light and instrument pod.
  rod([-.135,1.069,.4],[-.135,1.106,.4],.021,black,SOFT);
  rod([-.135,1.104,.4],[-.135,1.121,.4],.026,bright,METAL,.015,10,true);
  if(personal){
    box(0,1.107,.414,.053,.024,.067,black,SOFT,-.3);
    box(0,1.119,.414,.043,.003,.051,0x749892,LENS,-.3);
    return;
  }
  // Front carrier with a slotted bed and elastic retention straps.
  box(0,.813,.614,.331,.024,.286,graphite,METAL);
  for(let i=-4;i<=4;i++)box(i*.036,.829,.614,.019,.008,.264,steel,METAL);
  for(const s of [-1,1]){
    rod([s*.056,.375,.52],[s*.154,.797,.694],.009,steel);
    rod([s*.051,.387,.52],[s*.148,.802,.538],.008,steel);
    wire([[s*.156,.824,.477],[s*.166,.938,.474],[s*.166,.951,.541],[s*.166,.907,.737],[s*.155,.819,.746]],.012,silver,METAL,8);
    for(let i=0;i<4;i++)rod([s*.158,.827,.534+i*.049],[s*.165,.945-i*.011,.534+i*.049],.006,steel);
    rod([s*.039,.759,.434],[s*.151,.813,.499],.013,paint,PAINT);
    wire([[s*.124,.834,.699],[s*.082,.845,.606],[s*.114,.937,.487]],.006,black,SOFT,5);
    box(s*.165,.873,.616,.01,.042,.133,blue,PAINT,.193);
  }
  rod([-.163,.947,.49],[.163,.947,.49],.011,silver);
  rod([-.163,.907,.737],[.163,.907,.737],.012,silver);
  box(0,.87,.742,.278,.081,.021,paint);
  box(0,.879,.756,.138,.057,.026,black,SOFT);
  box(0,.879,.773,.116,.038,.016,ivory,LENS);
}

function drivetrain(m,personal,fine) {
  const {rod,box}=m;
  const disc=(x,x1,r,c)=>rod([x,.395,-.03],[x1,.395,-.03],r,c,METAL,r,fine?28:16,true);
  disc(-.058,.058,.047,graphite);
  disc(-.063,-.055,.093,steel);
  disc(-.071,-.063,.083,black);
  disc(-.074,-.071,.058,graphite);
  disc(-.088,-.073,.018,bright);
  for(const h of [-1,1]){
    if(personal){
      rod([-.058,.395+h*.088,-.03],[-.058,.345+h*.047,-.52],.005,black);
    }else {
      box(-.066,.399+h*.071,-.273,.036,.052,.51,graphite,METAL,-.096+h*.075);
    }
  }
  if(!personal) {
    box(-.061,.399,-.27,.039,.125,.486,black,SOFT,-.095);
    rod([-.099,.345,-.52],[-.05,.345,-.52],.063,graphite,METAL,.064,15,true);
    box(-.087,.426,-.291,.005,.023,.396,steel,METAL,-.12);
  }else if(fine){
    for(let j=0;j<8;j++){
      const a=tau*j/8;
      rod([-.074,.395+.069*Math.cos(a),-.03+.069*Math.sin(a)],[-.08,.395+.069*Math.cos(a),-.03+.069*Math.sin(a)],.008,silver,METAL,.008,6,true);
    }
  }
}

function pedal(m,x,y,z) {
  m.rod([x-.067,y,z],[x+.067,y,z],.009,steel,METAL,.009,7,true);
  m.box(x,y,z,.11,.023,.087,graphite,SOFT);
  for(const s of [-1,1]){
    m.box(x,y,z+s*.042,.117,.032,.014,black,SOFT);
    m.box(x,y,z+s*.05,.073,.014,.003,orange,LENS);
    m.box(x+s*.051,y,z,.012,.033,.079,black,SOFT);
  }
}

export function rotatingParts() {
  const wheel=builder();lace(wheel,0,0,28);
  const platform=builder();pedal(platform,0,0,0);
  return {wheel:wheel.geometry(),platform:platform.geometry()};
}

// One frame for the rental, one simpler version repeated along the kerb
// and on the bicycle network. Rotating parts are instanced separately.
export function bikeGeometry(personal=false,moving=false,fine=moving) {
  const m=builder(),{rod,box,wire}=m,paint=personal?0xa53b25:blue;
  const n=fine?48:28;
  for(const z of [-.52,.52]){
    wheel(m,z,n,personal,paint);
    if(!moving)lace(m,.345,z,16);
  }
  const seat=[0,.88,-.24],head=[0,.865,.392],crank=[0,.395,-.03];
  rod(crank,head,personal?.025:.036,paint,PAINT,personal?.027:.041,fine?16:10);
  rod(crank,seat,.026,paint,PAINT,.028,10);
  rod(seat,[0,.953,-.274],.017,silver,METAL);
  rod([0,.853,-.229],[0,.887,-.245],.032,black,METAL);
  rod([0,.721,.434],[0,.901,.385],.04,paint,PAINT,.037,12);
  rod([0,.71,.436],[0,.74,.428],.043,steel,METAL,.04);
  if(personal){
    rod(seat,head,.021,paint,PAINT);
    for(let i=0;i<3;i++)rod([0,.868,.295+i*.026],[0,.868,.303+i*.026],.022,ivory,PAINT);
  }else{
    wire([[0,.597,-.117],[0,.611,.008],[0,.684,.216],[0,.784,.405]],.028,paint,PAINT,8);
    // Hydroformed down tube with a painted trade mark on both faces.
    box(0,.626,.175,.096,.119,.553,paint,PAINT,-.84);
    for(const s of [-1,1])m.wordmark(s,.0492*s,.626,.175,.405,.076,-.84);
    wire([[0,.893,.372],[0,.829,.31],[0,.732,.242],[0,.61,.045],[0,.58,-.13]],.006,graphite,SOFT);
  }
  for(const s of [-1,1]){
    const back=[s*.057,.345,-.52],front=[s*.054,.345,.52];
    rod(back,[s*.046,.395,-.03],.015,paint,PAINT,.019);
    rod(back,[s*.018,.822,-.217],.012,paint,PAINT,.018);
    rod(front,[s*.048,.734,.428],.015,paint,PAINT,.026);
    rod([s*.048,.735,.428],[s*.01,.748,.423],.024,paint,PAINT);
    box(.058*s,.568,.478,.024,.105,.026,graphite,METAL,-.232);
    box(.072*s,.567,.477,.007,.09,.017,orange,LENS,-.232);
    if(!personal){
      rod(back,[s*.045,.7,-.641],.007,steel);
      rod(front,[s*.041,.366,.17],.006,steel);
      rod([s*.034,.704,-.407],[s*.024,.765,-.196],.013,paint,PAINT);
      // Skirt guards behind the seat stays leave the rim visible.
      const shape=[[-.789,.482,.489],[-.728,.495,.577],[-.633,.511,.651],[-.559,.517,.669],
        [-.464,.521,.669],[-.36,.535,.639],[-.26,.55,.598],[-.24,.555,.57]];
      const skin=shape.map(([z,lo,hi])=>[[s*.042,lo,z],[s*.042,hi,z]]);
      m.loft(skin,paint,PAINT);
      wire(shape.map(([z,lo])=>[s*.041,lo,z]),.006,steel,METAL,7);
      m.wordmark(s,s*.044,.584,-.516,.264,.057,0);
    }
  }
  box(0,.905,-.281,.054,.032,.041,graphite,METAL);
  box(0,.907,-.305,.05,.026,.01,red,LENS);
  if(!personal){
    box(0,.496,-.861,.092,.07,.038,black,SOFT,-.4);
    box(0,.505,-.886,.068,.048,.018,red,LENS,-.4);
  }
  cockpit(m,paint,personal,fine);drivetrain(m,personal,fine);saddle(m);
  if(!moving)for(const side of [-1,1]){
    const [x,y,z]=pedalPoint(side,0);
    rod([x*.61,.395,-.03],[x*.68,y,z],.014,graphite);
    pedal(m,x,y,z);
  }
  return m.geometry();
}

// The wheel fits in the slot between two yokes. The reader faces the
// sidewalk. Repeated hardware, including the kiosk, shares the bike paint.
export function dockingHardware(){
  const dock=builder(),reader=builder(),kiosk=builder();
  const shape=(w,y,d,z,r)=>[
    [-w+r,y,z-d],[w-r,y,z-d],[w,y,z-d+r],[w,y,z+d-r],
    [w-r,y,z+d],[-w+r,y,z+d],[-w,y,z+d-r],[-w,y,z-d+r]];
  dock.box(0,.044,-.069,.256,.054,.318,graphite,METAL);
  dock.loft([shape(.112,.06,.099,0,.02),shape(.074,.522,.081,0,.03),
    shape(.108,.678,.106,-.031,.036),shape(.106,.723,.101,-.038,.033)],steel,METAL,false,true);
  dock.box(0,.113,.097,.16,.045,.012,black,SOFT);
  dock.box(0,.336,.091,.035,.335,.009,bright,METAL);
  dock.box(0,.71,-.064,.211,.081,.255,black,SOFT);
  dock.box(0,.616,-.1,.087,.077,.031,blue);
  dock.box(0,.618,-.119,.049,.015,.012,bright);
  for(const s of [-1,1]){
    dock.box(.083*s,.373,-.143,.054,.46,.12,graphite,SOFT);
    dock.box(.082*s,.24,-.209,.045,.23,.041,black,SOFT,.23);
    dock.box(.083*s,.536,-.226,.059,.103,.132,steel,METAL,-.24);
    dock.box(.108*s,.699,-.082,.012,.072,.128,blue);
    dock.rod([.091*s,.062,-.18],[.091*s,.076,-.18],.011,bright,METAL,.011,6,true);
    dock.box(s*.074,.767,-.064,.041,.039,.172,graphite,SOFT);
  }
  dock.box(0,.731,.016,.176,.066,.136,black,SOFT);
  dock.box(0,.755,-.05,.062,.011,.107,steel,METAL);
  for(let i=-1;i<=1;i++)dock.box(i*.017,.762,-.062,.011,.008,.052,black,SOFT);
  reader.box(0,.762,.04,.085,.012,.035,0xffffff,LENS);
  reader.box(0,.737,.084,.061,.016,.009,0xffffff,LENS);
  kiosk.loft([shape(.209,.036,.148,0,.023),shape(.182,.24,.102,0,.018),
    shape(.184,1.322,.108,0,.018),shape(.211,1.422,.111,0,.026)],graphite,METAL,false,true);
  kiosk.box(0,.14,0,.386,.126,.245,black,SOFT);
  kiosk.box(0,1.817,0,.449,.906,.226,black,METAL);
  kiosk.box(0,1.401,0,.458,.041,.245,steel,METAL);
  kiosk.box(0,2.219,0,.457,.054,.246,blue);
  kiosk.box(0,2.234,0,.492,.013,.262,silver,METAL);
  kiosk.box(0,2.27,.018,.46,.024,.31,graphite,METAL,-.165);
  for(let i=-3;i<=3;i++)kiosk.box(i*.062,2.284,.018,.057,.009,.292,0x253145,PAINT,-.165);
  for(const s of [-1,1]){
    kiosk.box(.223*s,1.796,0,.022,.781,.237,blue);
    kiosk.box(.187*s,1.034,0,.012,.537,.092,steel,METAL);
    kiosk.box(0,1.812,.114*s,.408,.77,.014,steel,METAL);
    kiosk.box(0,1.157,.119*s,.251,.221,.067,black,SOFT);
    kiosk.box(0,1.172,.153*s,.199,.125,.01,0x4682a1,LENS);
    kiosk.box(0,1.181,.159*s,.117,.018,.004,ivory,LENS);
    kiosk.box(0,1.155,.159*s,.153,.007,.004,0xaccde2,LENS);
    kiosk.box(0,1.26,.153*s,.228,.015,.055,steel,METAL);
    kiosk.box(0,.927,.126*s,.147,.095,.046,black,SOFT);
    kiosk.box(0,.929,.152*s,.118,.021,.014,steel,METAL);
    kiosk.box(0,.927,.161*s,.092,.008,.004,black,SOFT);
    kiosk.box(.102,.99,.12*s,.025,.014,.037,0x00be96,LENS);
    for(let i=0;i<8;i++)kiosk.box(0,.427+i*.026,.109*s,.205,.011,.028,black,SOFT);
    const poster=new THREE.PlaneGeometry(.399,.748);
    if(s<0)poster.rotateY(Math.PI);
    kiosk.add(poster.translate(0,1.812,s*.122),0xffffff,SIGN);
  }
  return { dock:dock.geometry(),reader:reader.geometry(),kiosk:kiosk.geometry() };
}

// Left/right and front/back use the same legible artwork. A single atlas
// holds the enamel frame decal and the laminated wayfinding sign.
function wayfinding(ctx){
  ctx.translate(8,108);
  const text=(string,size,x,y,color)=>{
    ctx.fillStyle=color;ctx.font='bold '+size+'px Arial,sans-serif';ctx.fillText(string,x,y);
  };
  ctx.textAlign='left';ctx.textBaseline='alphabetic';
  ctx.fillStyle='#1553ad';ctx.fillRect(0,0,496,908);
  ctx.fillStyle='#f2f6f0';ctx.fillRect(0,167,496,633);
  text('nyc ride',90,25,95,'#fff');
  text('BICYCLE SHARE    /    NEW YORK CITY',22,29,141,'#cfedff');
  text('Start a ride',52,26,240,'#143157');
  const steps=['Select a bike','Enter your code','Pull back to unlock'];
  for(let i=0;i<steps.length;i++){
    const y=307+i*64;
    ctx.fillStyle='#2365be';ctx.beginPath();ctx.arc(54,y-12,23,0,tau);ctx.fill();
    text(i+1,29,46,y-2,'#fff');text(steps[i],34,94,y,'#122c54');
  }
  ctx.save();ctx.beginPath();ctx.rect(0,486,496,314);ctx.clip();
  ctx.fillStyle='#b8d3df';ctx.fillRect(0,486,496,314);
  ctx.translate(241,620);ctx.rotate(.51);
  ctx.fillStyle='#e1dccd';ctx.fillRect(-171,-360,342,720);
  ctx.fillStyle='#aac38f';ctx.fillRect(-37,-185,68,163);
  ctx.fillRect(51,101,69,37);
  ctx.fillStyle='#fff';
  for(let j=-4;j<=4;j++)ctx.fillRect(j*37-2,-360,5,720);
  for(let i=-18;i<18;i++)ctx.fillRect(-167,i*18-2,334,i%6?2:6);
  for(let i=-3;i<=3;i++){
    const x=i*37,y=(Math.abs(i)%2?1:-1)*90+i*36;
    ctx.fillStyle='#1b48a5';ctx.fillRect(x-3,-310,6,620);ctx.fillRect(-148,y-3,296,6);
    ctx.beginPath();ctx.arc(x,y,10,0,tau);ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke();
  }
  ctx.restore();
  text('Ride safe.  Dock securely.',34,26,861,'#fff');
}

let lettering;
function label() {
  if(lettering || typeof document==='undefined')return lettering;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=1024;
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  ctx.font='italic 900 81px Arial,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#fff';ctx.fillText('nyc ride',256,44,360);
  for(const x of [27,48,444,465]){
    ctx.beginPath();ctx.moveTo(x,31);ctx.lineTo(x+14,47);ctx.lineTo(x,63);
    ctx.lineCap='round';ctx.lineWidth=8;ctx.strokeStyle='white';ctx.stroke();
  }
  wayfinding(ctx);
  lettering=new THREE.CanvasTexture(canvas);lettering.name='Bike share and wayfinding';
  lettering.colorSpace=THREE.SRGBColorSpace;
  lettering.anisotropy=4;
  return lettering;
}

export function bicyclePaint() {
  const material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.4,metalness:.3});
  material.customProgramCacheKey=()=> 'city-bicycle';
  material.onBeforeCompile=shader=>{
    shader.uniforms.bikeLights=shared.uNycLights;
    shader.uniforms.bikeMark={value:label()};
    shader.vertexShader='attribute float finish; varying vec3 bikeSurface;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nbikeSurface=vec3(uv,finish);');
    shader.fragmentShader='uniform float bikeLights; uniform sampler2D bikeMark; varying vec3 bikeSurface;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      int part=int(bikeSurface.z+.5);
      if(part==${MARK}){
        float ink=texture2D(bikeMark,vec2(bikeSurface.x,(928.+96.*bikeSurface.y)/1024.)).a;
        if(ink<.18)discard;
        diffuseColor.rgb=mix(vec3(.007,.092,.45),vec3(.91,.93,.91),ink);
      }
      if(part==${SIGN}){
        vec2 st=(vec2(8.)+bikeSurface.xy*vec2(496.,908.))/vec2(512.,1024.);
        diffuseColor.rgb=texture2D(bikeMark,st).rgb;
        totalEmissiveRadiance+=diffuseColor.rgb*(.06+.17*bikeLights);
      }
      if(part==${LENS})totalEmissiveRadiance+=diffuseColor.rgb*(.27+.71*bikeLights);`).replace(
      '#include <roughnessmap_fragment>',`float roughnessFactor=part==${SOFT}?.83:part==${METAL}?.31:.29;`).replace(
      '#include <metalnessmap_fragment>',`float metalnessFactor=part==${SOFT}?.018:part==${METAL}?.68:.21;`);
  };
  return material;
}
