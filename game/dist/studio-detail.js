import { fixtureFrame } from './room-model.js';
import { hangingLamp } from './room-lamps.js';
import { polishColors } from './nail-studios.js';

const white=0xf6f1e6,brass=0xc2955a,chalk=0xe5ded4,carbon=0x241e1e,steel=0xb9babb;
const colorAt=i=>polishColors[i%polishColors.length];

// Coordinates are in a seated person's frame. Keep all the details in
// the room batch, down to the small lacquer bottles and the tap fittings.
function frame(m,t){
  const f=fixtureFrame(m,t);
  f.pad=(u,v,w,d,h,y,r,color,tile=11)=>{
    const [a,b]=f.point(u,v,y);
    const sideways=!!t.face[0];
    m.rounded(a,b,sideways?d:w,sideways?w:d,h,y,r,color,tile);
  };
  return f;
}

function polish(f,u,v,height,tone,scale=1){
  const {lathe}=f;
  const size=.021*scale;
  const body=height+.047*scale;
  lathe(u,v,[[height,size*.9],[body-.008,size],[body,size*.713]],colorAt(tone),6,7);
  lathe(u,v,[[body,.013*scale],[body+.041*scale,.012*scale]],tone%7===3?chalk:carbon,6,6);
}

function library(f,t,finish){
  const {width:w,depth:d,box}=f,y=t.y;
  const {feature,stone,metal,seed}=finish;
  box(0,-d*.4,w,.039,t.h,y,feature,1);
  box(0,-d*.24,w-.084,.027,t.h-.03,y+.017,stone,6);
  for(const side of [-1,1])box(side*(w/2-.024),0,.049,d,t.h,y,metal,5);
  box(0,0,w,d,.043,y+t.h-.043,feature,1);
  const count=Math.floor((w-.156)/.065),pitch=(w-.136)/count;
  for(let row=0;row<5;row++){
    const up=y+.034+row*.157;
    box(0,.01,w-.053,d-.014,.028,up-.028,feature,1);
    box(0,d*.5,w-.052,.008,.015,up-.024,metal,5);
    box(0,-.002,w-.107,.06,.009,up+.123,0xffeecf,7);
    for(let i=0;i<count;i++){
      const stock=(Math.imul(seed,937)+i*3+row*17)>>>0;
      if(stock%23===7)continue;
      polish(f,pitch*(i-(count-1)/2),.027,up,Math.floor(i*.231)+row*4+(seed>>>13),stock%9===1?.86:1.11);
    }
  }
}

function credenza(f,t,finish){
  const {width:w,depth:d,pad,box,rod,lathe}=f,{feature,stone,metal}=finish;
  const frontDesk=t.shape==='serviceDesk';
  const edge=d/2,h=t.h;
  pad(0,0,w-.177,d-.131,.092,0,.066,carbon,4);
  pad(0,0,w-.052,d-.044,.032,.083,.081,metal,5);
  pad(0,0,w-.021,d-.043,h-.149,.112,.083,feature,1);
  pad(0,0,w,d,.05,h-.05,.091,stone,2);
  if(frontDesk){
    for(let x=-w/2+.114;x<=w/2-.11;x+=.043)rod([x,edge-.019,.132],[x,edge-.019,h-.077],.016,feature,1);
    // A vase of flowering branches on the far corner of reception.
    lathe(-.487,-.047,[[h,.067],[h+.13,.087],[h+.195,.026],[h+.212,.028]],chalk,6);
    for(const [i,x] of [-.135,-.073,.132,.049].entries()){
      const a=x-.487,b=.033*(i-2),top=h+.423+(i%3)*.072;
      rod([-.487,-.047,h+.172],[a,b,top],.004,0x625538,1);
      for(const side of [-1,1]){
        rod([a,b,top-.03],[a+.04*side,b,top],.013,0x717845,3,.003);
        lathe(a+.013*side,b,[[top-.02,.009],[top+.02,.025],[top+.045,.023]],i%2?0xcf7368:white,3,6);
      }
    }
    const x=.49;
    for(let i=0;i<3;i++)box(x,.036,.147,.201,.01,h+.011*i,i===2?feature:chalk,3);
    box(x,.041,.079,.017,.003,h+.032,metal,5);
  }else{
    const n=Math.ceil((w-.16)/.612),pitch=(w-.146)/n;
    for(let i=0;i<n;i++){
      const u=(i-(n-1)/2)*pitch;
      box(u,edge-.011,pitch-.016,.028,h-.224,.142,feature,1);
      rod([u-.067,edge+.017,h-.146],[u+.067,edge+.017,h-.146],.01,metal);
    }
    for(const side of [-1,1])for(let i=0;i<4;i++)
      pad(side*(w*.5-.316),0,.365,.256,.047,h+.047*i,.046,i===1?finish.upholstery:chalk,3);
    for(let i=0;i<4;i++)pump(f,.085*(i-1.5),-.017,h,metal,i%2===1);
  }
}

function pump(f,u,v,y,metal,amber){
  const {lathe,rod}=f;
  lathe(u,v,[[y,.032],[y+.105,.034],[y+.116,.018]],amber?0x8c4324:chalk,6,9);
  lathe(u,v,[[y+.026,.035],[y+.083,.035]],amber?chalk:0xd38d76,3,9,false);
  lathe(u,v,[[y+.116,.017],[y+.129,.018],[y+.132,.005],[y+.151,.005]],metal,5,7);
  rod([u-.012,v,y+.151],[u+.035,v,y+.15],.005,carbon,4);
}

function station(f,t,finish){
  const {width:w,depth:d,pad,box,rod,lathe}=f,h=t.h;
  const {metal,feature,stone}=finish;
  // Open through the centre so the sitter's elbows and knees can pass.
  const x=w/2-.124;
  pad(x,0,.215,d-.112,.07,.003,.02,metal,5);
  pad(x,0,.226,d-.082,h-.103,.068,.03,feature,1);
  for(let i=0;i<4;i++){
    const y=.089+i*.151;
    box(x,-d*.5+.037,.188,.014,.138,y,feature,1);
    box(x,-d*.5+.021,.075,.018,.013,y+.092,metal,5);
  }
  for(const sign of [-1,1])rod([-x-.045,sign*.169,.008],[-x-.045,sign*.169,h-.023],.023,metal);
  rod([-x-.045,-.18,.033],[-x-.045,.18,.033],.021,metal);
  pad(0,0,w-.028,d-.035,.031,h-.059,.036,metal,5);
  pad(0,0,w,d,.041,h-.041,.049,stone,2);
  // Work mat and padded wrist roll. Pose constraints use this height.
  pad(0,.057,.426,.349,.008,h,.016,white,3);
  pad(0,.162,.358,.089,.046,h+.008,.039,finish.upholstery,11);
  pad(-.383,.049,.232,.279,.015,h,.014,metal,5);
  for(let i=0;i<3;i++)polish(f,-.446+.063*i,.112,h+.015,t.tone+i,1.05);
  pump(f,-.436,-.024,h+.015,metal,true);
  lathe(-.331,-.019,[[h+.015,.039],[h+.093,.041]],white,6,9);
  for(let i=0;i<4;i++){
    const lean=(i-1.5)*.03;
    rod([-.331,-.015,h+.041],[-.331+lean,-.009+i*.014,h+.169+(i%3)*.018],.007,i%2?metal:0x934636,5,.005,5);
  }
  // A UV hood, hollow on the client's side, beside the lamp.
  pad(.334,.112,.195,.206,.015,h,.043,white,6);
  for(const sign of [-1,1])box(.334+sign*.084,.109,.027,.177,.081,h+.013,white,6);
  box(.334,.028,.171,.047,.079,h+.014,0x8b84a0,6);
  pad(.334,.104,.207,.212,.032,h+.081,.057,white,6);
  box(.334,.103,.058,.025,.003,h+.114,carbon,6);
  box(.334,.185,.112,.022,.009,h+.076,0x898cfe,7);
  // A jointed anglepoise light, with its spring and hinges.
  const base=[.434,-.132,h+.021],elbow=[.502,-.105,h+.342],tip=[.205,-.041,h+.422];
  lathe(.434,-.132,[[h,.081],[h+.014,.078],[h+.028,.039]],metal,5);
  for(const [a,b] of [[base,elbow],[elbow,tip]])rod(a,b,.012,metal);
  for(const [x,z,y] of [elbow,tip])rod([x,z-.018,y],[x,z+.018,y],.021,feature,5);
  rod(tip,[.123,.004,h+.382],.016,metal);
  pad(.084,.032,.312,.065,.026,h+.358,.029,metal,5);
  box(.084,.032,.284,.043,.007,h+.353,0xfff3de,7);
}

function club(m,f,t,finish){
  const {width:w,depth:d,pad,point,rod,lathe}=f,{h,color,spa}=t;
  const {feature,metal}=finish;
  const tech=t.manicure==='artist';
  if(spa||t.waiting){
    pad(0,0,w-.139,d-.145,.113,.004,.061,metal,5);
    pad(0,-.006,w-.003,d-.017,h-.182,.088,.086,feature,1);
    pad(0,0,w-.04,d-.01,.126,h-.126,.082,color);
  }else{
    lathe(0,0,[[.029,.203],[.052,.202],[.067,.111],[.104,.045],[h-.112,.025],[h-.076,.141]],metal,5);
    for(let i=0;i<5;i++){
      const a=i*1.2566;
      lathe(Math.sin(a)*.171,Math.cos(a)*.171,[[.001,.022],[.038,.026]],carbon,4,7);
    }
    pad(0,0,w,d,.091,h-.091,d*.453,color);
  }
  const up=spa?.853:tech?.217:.461;
  const side=spa?.803:tech?.79:.71;
  const rings=[],angle=spa?1.23:tech?1.01:1.36;
  function curve(u,height,v=0){
    const r=height/up,rise=height+.027*Math.cos(u*angle);
    return point((w/2-.038+v)*Math.sin(u*angle),-(d/2-(spa?.125:.067)+v+r*.062)*Math.cos(u*angle),h+rise);
  }
  for(let i=-8;i<=8;i++){
    const u=i/8,y=up*(1-(1-side)*u**4);
    rings.push([curve(u,-.092),curve(u,y-.023),curve(u,y,-.024),curve(u,y-.022,-.067),curve(u,.092,-.064),curve(u,-.092,-.035)]);
  }
  m.skin(rings,color,11);
  for(let i=0;i<16;i++)m.rod(rings[i][2],rings[i+1][2],.006,metal,5,.006,5);
  if(tech)return;
  for(let i=-4;i<=4;i++){
    const u=i*.165;
    const y=up*(1-(1-side)*u**4);
    m.rod(curve(u,.043,-.069),curve(u,y-.043,-.071),.0057,color,3);
  }
  if(!spa)return;
  for(const sign of [-1,1]){
    pad(sign*.401,.053,.118,.596,.233,h-.044,.043,feature,1);
    pad(sign*.401,.053,.131,.618,.059,h+.177,.061,color);
    rod([sign*.42,.338,h-.007],[sign*.42,.338,h+.196],.009,metal);
  }
  pad(0,-.229,.343,.164,.161,h+.56,.072,color);
  pad(0,-.217,.296,.171,.142,h+.574,.064,chalk,3);
}

function tub(m,f,t,finish){
  const {pad,lathe,rod}=f,{feature,metal}=finish;
  pad(0,0,.717,.703,.054,.007,.113,metal,5);
  pad(0,0,.748,.711,.144,.049,.113,feature,1);
  pad(0,0,.75,.716,.046,.158,.126,finish.stone,2);
  // Rolled enamel lip with a recessed centre and visible drain and jets.
  lathe(0,.023,[[.204,.271],[.264,.292],[.283,.29],[.286,.253],[.269,.245],[.213,.197],[.21,.192]],white,6,24);
  lathe(0,.023,[[.211,.035],[.218,.032]],steel,5);
  for(let i=0;i<5;i++){
    const a=(i-2)*1.257;
    rod([Math.sin(a)*.239,.023+Math.cos(a)*.239,.225],
        [Math.sin(a)*.206,.023+Math.cos(a)*.206,.248],.016,steel);
  }
  pad(0,-.286,.383,.122,.061,.203,.044,finish.upholstery);
  for(const side of [-1,1]){
    lathe(.315,side*.092,[[.207,.028],[.244,.026]],steel,5);
    lathe(.315,side*.092,[[.245,.017],[.25,.017]],side===1?0x765050:0x4d707d,6);
  }
  rod([.316,0,.202],[.316,0,.354],.015,metal);
  rod([.316,0,.354],[.195,0,.354],.015,metal);
  rod([.195,0,.354],[.195,0,.331],.015,steel);
}

export function studioLights(m,room){
  const {studio,metal,feature}=room.finish;
  const type=studio==='petal'?'pleat':studio==='graphite'?'drum':'globe';
  for(const sign of [-1,1])for(let b=1.5;b<room.depth-.14;b+=3)
    hangingLamp(m,sign*room.width*.24,b,room.light.height,type,type==='pleat'?chalk:feature,metal);
  for(const sign of [-1,1]){
    const a=sign*(room.width*.5-.063);
    m.box(a,room.depth*.5,.095,room.depth-.031,.058,2.988,feature,1);
    m.box(a,room.depth*.5,.053,room.depth-.046,.014,2.98,0xffe3bb,7);
  }
}

export function studioFixture(m,t,{finish}){
  const f=frame(m,t);
  if(t.shape==='colorLibrary')library(f,t,finish);
  else if(t.shape==='linenCabinet'||t.shape==='serviceDesk')credenza(f,t,finish);
  else if(t.shape==='maniTable')station(f,t,finish);
  else if(t.shape==='footBath')tub(m,f,t,finish);
  else if(t.spa||t.waiting||t.manicure)club(m,f,t,finish);
  else return false;
  return true;
}
