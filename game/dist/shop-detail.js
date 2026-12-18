import {trainingFinish} from './fitness-detail.js';
import {kitchenWall} from './kitchen-panels.js';
import {stepDepth,stepTop} from './seating.js';
import {fixtureFrame} from './room-model.js';
import {tableGlasses} from './stemware.js';
import {pianoClock} from './piano-keys.js';
import {venueFixture,venueDetails} from './venue-detail.js';
import {projection} from './matinee.js';
import {cabinetFixture} from './cabinet-display.js';
import {showroomFixture} from './furniture-display.js';
import {petFixture} from './pet-display.js';
import {hardwareFixture} from './hardware-display.js';
import {stockFixture} from './stock-display.js';
import {displayMotion} from './display-motion.js';
import {inkFixture} from './tattoo-display.js';
import {mailFixture,postalHall} from './mail-display.js';
import {beautyFixture} from './beauty-display.js';
import {cycleFixture} from './cycle-display.js';
import {shelfEdition} from './gift-mount.js';
import { giftFixture,giftDetails } from './keepsake-display.js';
import {footwearFixture,footwearDetails} from './footwear-display.js';
import {fillShoes} from './shoe-displays.js';
import {bookshopDetails,bookFixture} from './book-display.js';
import {caseCards,ticketFace} from './case-cards.js';
import {provisionDetails,provisionFixture} from './provision-display.js';
import {floristDetails,floristFixture} from './flower-display.js';
import {hotelDetails,layRugs} from './hotel-detail.js';
import {hotelFixture} from './hotel-furniture.js';
import {clockFaces,clockMotion} from './travel-clocks.js';
import {receptionDetails,receptionFixture} from './reception-detail.js';
import {fillCase} from './case-dishes.js';
import {grillDetails,grillFixture} from './grill-detail.js';
import {supperDetails} from './supper-detail.js';
import {supperFurniture} from './supper-furniture.js';
import {bakeryFixture,pastryLights} from './bakery-detail.js';
import {garmentDetails,garmentFixture} from './garment-detail.js';
import {laundryMotion} from './laundry-motion.js';
import {noodleDetails,noodleFixture} from './noodle-detail.js';
import {clubStairHall} from './club-hall.js';
import {nightFixture,nightDetails} from './nightlife-detail.js';
import {serveHot} from './lunch-line.js';
import {comedorDetails,comedorFixture} from './comedor-detail.js';
import {caseOrders} from './by-the-slice.js';
import {sliceDetails,sliceFixture} from './slice-shop.js';
import {turnFixtures} from './rotating-fixtures.js';
import {dealerDetails,dealerFixture} from './dealer-detail.js';
import {bayTags} from './service-bay.js';
import {lightRoomSurface} from './room-finish.js';
import {garageFixture,garageDetails} from './garage-detail.js';
import {coolerDoors} from './market-doors.js';
import {drinkCase,marketDetails,marketFixture} from './market-display.js';
import {hallDetails,hallFixture} from './civic-detail.js';
import {merchantFixture,wineLights} from './wine-display.js';
import {studioLights,studioFixture} from './studio-detail.js';
import {windowReveals} from './shop-reveals.js';
import {dinerDetails,dinerFixture} from './diner-detail.js';
import {roastShelves} from './roast-shelves.js';
import {fitCafe,cafeFixture,brewWare} from './cafe-detail.js';
import {lunchRoom,lunchFixture} from './lunch-detail.js';
import {collectionFixture} from './clothing-fixtures.js';
import {fashionInterior,fashionFixture,fittingMirror} from './fashion-interiors.js';
import {salonFitOut,salonDetails} from './salon-detail.js';
import { diningDetails } from './dining-detail.js';
import { diningAxis } from './place-setting.js';
import { apparelDetails, displayLighting } from './apparel-detail.js';
import {houseBlend,roastGallery} from './roast-prints.js';
import { menuMount } from './menu-board.js';
import { pastryDisplay } from './pastry-case.js';
import { roomModel,roomSurface } from './room-model.js';
import { LOFT_FINISHES, PENDANT_LIGHTS } from './shop-light.js';
import { WINDOW_HEAD, WINDOW_SILL } from './room.js';

const brass=0xba8a4f, iron=0x302e2b, walnut=0x794b31, linen=0xffecc4;
const signs=[0x1b352d,0xcd542b,0xbc8a55,0x2a3c65,0xf5e4c1,0xa83825,0x26382e,0xdfbb84,0x963920,0x1a5361,0x20366b,0xeabcd2];

// Use the same footprint, facing and seat height as the walker and the
// seated pose. Recesses, upholstery and the bent back fit within it.
function chair(m,{a,b,w,d,h,y,color,face=[0,1]}) {
  const [da,db]=face, span=da?d:w, depth=da?w:d, top=y+h;
  const at=(u,v,up)=>[a+db*u+da*v,b-da*u+db*v,up];
  const u=span*.5-.032, v=depth*.5-.032;
  for(const s of [-1,1]) {
    for(const t of [-1,1]) {
      const foot=at(s*u,t*v,y+.001), shoulder=at(s*u*.86,t*v*.84,top-.049);
      m.rod(foot,shoulder,.012,walnut,1,.022);
      m.rod(foot,at(s*u,t*v,y+.087),.015,brass,5);
    }
    m.rod(at(s*u*.86,-v*.84,top-.048),at(s*u*.92,-v*.86,top+.39),.019,walnut,1,.014);
    m.rod(at(s*u*.95,-v*.94,y+.16),at(s*u*.95,v*.94,y+.16),.009,walnut,1);
  }
  m.rounded(a,b,w-.014,d-.014,.031,top-.072,.059,walnut);
  m.rounded(a,b,w,d,.049,top-.049,.072,color,3);
  // Continuous curved rail and back cushion.
  const back=(from,to,thickness,finish,tile)=>{
    const profile=[];
    for(let i=-3;i<=3;i++){
      const x=i/3, offset=x*x*.055-v-.027;
      const p=(z,near)=>at(x*u*1.11,offset+(near?thickness:0)+(top+.39-z)*.08,z);
      profile.push([p(from,false),p(from,true),p(to,true),p(to,false)]);
    }
    m.skin(profile,finish,tile);
  };
  back(top+.204,top+.39,.029,walnut,1);
  back(top+.221,top+.371,.038,color,3);
}

function stool(m,t) {
  const {a,b,w,d,h,y,color}=t;
  const r=Math.min(w,d)/2, top=y+h;
  m.lathe(a,b,[[y+.001,r*.81],[y+.024,r*.78],[y+.06,r*.36],[y+.085,.036],[top-.125,.026],[top-.08,r*.7]],iron,5);
  m.lathe(a,b,[[top-.084,r*.88],[top-.068,r*.94]],brass,5);
  m.lathe(a,b,[[top-.068,r*.94],[top-.046,r],[top-.016,r],[top,r*.91]],color,3,16);
  const step=y+stepTop(h)-.012,{rod}=fixtureFrame(m,t);
  for(const s of [-1,1]){
    rod([s*.018,0,step-.065],[s*.152,stepDepth,step],.009,brass,5);
    rod([s*.202,stepDepth,step],[s*.202,stepDepth,step+.019],.014,brass,5);
  }
  rod([-.205,stepDepth,step],[.205,stepDepth,step],.012,brass,5,.012,12);
}

function table(m,{a,b,w,d,h,y,color},room) {
  const top=y+h, r=Math.min(w,d)*.32;
  const setting=room.style==='fine' && room.things.find(t=>t.shape==='placeSetting' && t.a===a && t.b===b);
  const marks=setting?(diningAxis(setting,room)?'across':'along'):null;
  m.rounded(a,b,w,d,.049,top-.049,.048,color,1,marks);
  m.rounded(a,b,w-.04,d-.04,.021,top-.068,.035,walnut);
  if(Math.max(w,d)>1.3) {
    for(const sa of [-1,1])for(const sb of [-1,1]){
      m.rod([a+sa*(w/2-.08),b+sb*(d/2-.08),y+.001],
        [a+sa*(w/2-.135),b+sb*(d/2-.135),top-.061],.022,walnut,1,.038,8);
    }
  } else {
    m.lathe(a,b,[[y+.001,r],[y+.025,r*.95],[y+.054,r*.42],[y+.107,.054],[top-.11,.042],[top-.068,r*.61]],iron,5);
    m.lathe(a,b,[[y+.105,.055],[y+.128,.055]],brass,5);
  }
}

function pendants(m,room) {
  const shade=room.style==='bar'?0xc5793b:0x343f3b;
  for(let b=1.5;b<room.depth-.25;b+=3)for(const side of [-1,1]) {
    const a=side*room.width*.24;
    m.lathe(a,b,[[2.721,.011],[3.02,.011],[3.039,.064],[3.06,.064]],iron,5,8);
    m.lathe(a,b,[[2.68,.05],[2.77,.038]],brass,5,10);
    m.lathe(a,b,[[2.582,.193],[2.606,.195],[2.688,.11],[2.702,.051]],shade,5,16);
    m.lathe(a,b,[[2.572,.196],[2.587,.197]],brass,5,16);
    m.lathe(a,b,[[2.556,.092],[2.562,.158],[2.575,.179]],linen,7,16);
  }
}

function frameArt(m,room,side,b,up,w,h,index,blend) {
  const near=room.width/2;
  const put=(x,z,d,width,height,color,tile)=>{
    if(side)m.box(side*(near-x),b,d,width,height,z,color,tile);
    else m.box(b,room.depth-x,width,d,height,z,color,tile);
  };
  put(.034,up,.045,w,h,iron,1);
  put(.055,up+.024,.01,w-.048,h-.048,0xe4d2aa,5);
  put(.064,up+.032,.011,w-.064,h-.064,0xf4ecd8);
  const pad=Math.min(w,h)*.085;
  if(blend && index===0){
    blend.labels.push({a:side*(near-.074),b,up:up+pad,w:w-2*pad,h:h-2*pad,side});
  }else m.picture(side?side*(near-.074):b,side?b:room.depth-.074,up+pad,w-2*pad,h-2*pad,index,side);
}

function millwork(m,room,blend) {
  const {width:w,depth:d,style,finish}=room;
  const dark=style==='clothes'?0x312921:0x4a3329;
  const rails=[[.074,.103,.046,dark,1],[1.132,.05,.071,dark,1],[1.18,.013,.074,brass,5],
    [2.918,.113,.094,dark,1],[2.91,.013,.097,brass,5],[3.027,.034,.156,dark,1]];
  for(const side of [-1,1]) {
    const start=Math.max(.11,room.returns?.find(edge=>edge.side===side)?.length||0), span=d-start;
    if(span<.2)continue;
    for(const [up,h,g,color,tile] of rails)m.box(side*(w-g)/2,d-span/2,g,span,h,up,color,tile);
    for(let b=start+.15;b<d-.15;b+=3.15) {
      if(room.things.some(t=>t.shape==='bottleShelf' && side*t.a+t.w/2>w/2-.18 &&
          Math.abs(t.b-b)<t.d*.5+.114))continue;
      m.box(side*(w/2-.057),b,.074,.135,2.76,.161,dark,1);
      for(const up of [.092,1.144,2.79])m.box(side*(w/2-.068),b,.109,.211,.108,up,dark,1);
      m.box(side*(w/2-.074),b,.116,.212,.016,2.784,brass,5);
    }
    if(style==='coffee'&&side<0)continue;
    const posters=style==='coffee'?roastGallery(room):style==='clothes'?[8,14,10,11]:
      style==='bakery'?[1,12,13,15]:style==='music'?[11,10,9,8]:[7,14,12,15];
    const sites=[];
    for(let b=start+1.73,index=0;b<d-.75;b+=3.15,index++) {
      const blocked=room.things.some(t=>side*t.a+t.w/2>w/2-.18 && t.y+t.h>1.42 && Math.abs(t.b-b)<(t.d+1.24)/2);
      if(!blocked)sites.push({b,index});
    }
    for(const [i,{b,index}] of sites.entries()){
      const slot=style==='coffee'?i:index+Number(side>0);
      const tile=blend && sites.length===1?0:posters[slot%posters.length];
      frameArt(m,room,side,b,1.444,1.155,1.188,tile,blend);
    }
  }
  // Overhead timber and built-up capitals, plus a lit reveal around the
  // storefront. Keep the walking aperture completely clear.
  for(let b=2.96;b<d-.14;b+=3) {
    m.box(0,b,w-.1,.183,.151,2.90,dark,1);
    m.box(0,b,w-.1,.206,.035,2.87,dark,1);
    for(const side of [-1,1])m.box(side*(w/2-.151),b,.30,.26,.104,2.793,dark,1);
  }
  for(const [up,h,g,color,tile] of rails)m.box(0,d-g*.5,w-.08,g,h,up,color,tile);
  m.box(0,.109,w-.012,.118,.118,WINDOW_HEAD,dark,1);
  m.box(0,.154,w-.07,.031,.019,WINDOW_HEAD,linen,7);
  m.box(0,.081,w-.014,.027,.762,WINDOW_HEAD+.03,dark,1);
  for(const up of [2.436,2.943])m.box(0,.097,w-.048,.03,.022,up,brass,5);
  const count=Math.round(w/.77);
  for(let i=0;i<count;i++) {
    const a=w*((i+.5)/count-.5);
    m.box(a,.105,w/count-.06,.028,.44,2.469,finish.feature||dark,1);
    m.box(a,.123,w/count-.115,.014,.386,2.496,dark,1);
  }
  for(const s of [-1,1]){
    m.box(s*.63,.084,.109,.16,WINDOW_HEAD,.05,dark,1);
    m.box(s*.582,.121,.021,.062,WINDOW_HEAD,.05,brass,5);
    const span=w*.5-.67;
    m.box(s*(.67+span*.5),.095,span,.047,WINDOW_SILL-.03,0,finish.feature||dark,1);
    m.box(s*(.67+span*.5),.109,span,.054,.061,.015,dark,1);
    if(w>6)m.box(s*(w*.5+.48)*.5,.076,.043,.047,WINDOW_HEAD-WINDOW_SILL,WINDOW_SILL,dark,1);
    m.box(s*(.67+span*.5),.107,span,.228,.042,WINDOW_SILL-.044,finish.accent||walnut,1);
  }
}

// A paper gusset and heat seal, with the printed face on the bag itself.
function coffeeBag(m,a,b,y,label,blend,side=0,scale=1) {
  const point=(u,v,h)=>side?[a+side*v*scale,b+u*scale,y+h*scale]:[a+u*scale,b+v*scale,y+h*scale];
  const body=(w,d,z)=>[point(-w,-d,z),point(w,-d,z),point(w,d,z),point(-w,d,z)];
  const kraft=blend && label===0?blend.edition.colors[5]:label===2?0xbf915b:signs[label];
  m.skin([body(.074,.05,0),body(.078,.05,.17),body(.073,.012,.219),body(.077,.012,.242)],kraft,1);
  const [x,z]=point(0,-.052,.02);
  if(blend && label===0){
    blend.labels.push({a:x,b:z,up:y+.02*scale,w:.14*scale,h:.144*scale,side});
  }else m.picture(x,z,y+.02*scale,.14*scale,.144*scale,label,side);
  m.rod(point(-.077,0,.23),point(.077,0,.23),.011*scale,kraft,0);
}

function pot(m,a,b,y,size,seed) {
  const r=size*.24;
  m.lathe(a,b,[[y,r*.70],[y+.98*r,r],[y+r,r*1.06],[y+1.15*r,r*1.06]],seed%2?0xb7673d:0xe2d5be,2);
  m.lathe(a,b,[[y+1.15*r,r*.91],[y+1.17*r,r*.92]],0x473328,1,10);
  for(let i=0;i<16;i++) {
    const theta=i*2.399+seed*.565, c=Math.cos(theta),s=Math.sin(theta);
    const reach=size*(.5-i*.021), rise=size*(.19+.034*i);
    const origin=y+r*1.05, tone=[0x577043,0x526136,0x76854a,0x364f34][(seed+i)&3];
    const rings=[];
    for(let k=0;k<=4;k++){
      const t=k/4, bend=Math.sin(Math.PI*t), w=size*(.006+.106*bend);
      const x=a+reach*c*t, z=b+reach*s*t, up=origin+rise*t+size*bend*.215;
      rings.push([[x-s*w,z+c*w,up],[x,z,up-.21*w],[x+s*w,z-c*w,up]]);
    }
    // Two sides of a folded leaf. Open edges meet along the stem.
    for(let k=1;k<rings.length;k++)for(let j=0;j<2;j++)
      m.quad(rings[k-1][j],rings[k-1][j+1],rings[k][j+1],rings[k][j],tone);
  }
}

function coffee(m,room,blend) {
  const bar=room.things.find(t=>t.counter==='coffee');
  if(bar) {
    const front=bar.b-bar.d/2, end=front+bar.d;
    for(const up of [.112,.878,.98])m.box(bar.a+.336,bar.b,.024,bar.d,.025,up,brass,5);
    const low=bar.a+.427;
    m.rod([low,front+.065,.185],[low,end-.065,.185],.023,brass,5,.023,10);
    for(let b=front+.08;b<end;b+=.96)m.rod([bar.a+.32,b,.185],[low,b,.185],.019,brass);
    // Warm task lighting and retail shelving along the working side.
    for(const {a,b,w,d,h,y,items} of roastShelves(room)){
      m.box(a,b,w,d,h,y,walnut,1);
      m.box(a+.076,b,.026,d-.07,.016,y-.018,linen,7);
      for(const s of [-1,1])m.rod([a-.09,b+s*.81,y-.162],[a+.063,b+s*.81,y],.012,brass);
      for(const t of items){
        if(t.kind==='bag')coffeeBag(m,t.a,t.b,y+h,t.label,blend,-1,t.scale);
        else if(t.kind==='plant')pot(m,t.a,t.b,y+h,.313,t.seed);
        else brewWare(m,t,y+h,room.finish.feature);
      }
    }
  }
  let counter=0;
  for(const t of room.things)if(t.shape==='table' && !t.more?.shared) {
    pot(m,t.a+.258,t.b+.17,t.y+t.h,.199,counter++);
    if(counter%2===0){
      const book=t.h+t.y;
      m.box(t.a-.15,t.b,.173,.225,.023,book,0xd8c1a1,1);
      const x=t.a-.15,z=t.b,h=book+.024;
      m.quad([x-.088*m.right,z-.115,h],[x+.088*m.right,z-.115,h],
        [x+.088*m.right,z+.115,h],[x-.088*m.right,z+.115,h],0xffffff,0,8+counter%4);
    }
  }
}

function knit(m,t) {
  const {a,b,y,color}=t;
  const style=t.more?.sku||'';
  const long=/hoodie|river|shirt|knit|long/.test(style);
  const garment=(height,width,thickness,spread=1)=>{
    const ring=[];
    for(const s of [-1,1])for(let j=0;j<=10;j++) {
      const side=(j/5-1)*s;
      const ripple=Math.sin(16*side+a*32+height)*spread;
      ring.push([a+side*width,b+s*(thickness+.009*ripple),y+height+.004*ripple]);
    }
    return ring;
  };
  m.skin([garment(.014,.193,.033),garment(.042,.201,.032),garment(.36,.19,.028),
    garment(.52,.204,.025,.72),garment(.57,.158,.022,.6),garment(.612,.062,.025,.1)],color,3);
  for(const s of [-1,1]){
    const end=[a+s*(long?.235:.263),b+.01,y+(long?.084:.388)];
    m.rod([a+s*.155,b,y+.503],end,.078,color,3,long?.044:.069,8);
    m.rod([a,b,y+.625],[a+s*.16,b,y+.558],.011,walnut,1);
  }
  m.rod([a,b,y+.609],[a,b,y+.687],.006,brass);
  m.lathe(a,b,[[y+.598,.064],[y+.618,.063]],color,3);
  m.box(a+.053,b-.046,.042,.007,.069,y+.477,0xe4d5b4);
}

export function shopDetails(room,y) {
  const model=roomModel(room,y), loft=!room.finish?.gift && !room.finish?.footwear && !room.finish?.bookshop && !room.finish?.quick && !room.finish?.supper && !room.finish?.bakery && !room.finish?.care && !room.finish?.noodle && !room.finish?.night && !room.finish?.dealer && LOFT_FINISHES.has(room.style);
  let dishes,clocks;
  const lunch=room.finish?.family,panes=[],turns=[],servings=[],caseSlots=[];
  if(room.finish?.reception==='travel'){
    clocks=[];
    clockFaces(model,room,clocks);
  }
  const drinks=room.kind==='eat' && room.things.some(t=>t.shape==='cooler' && t.h>=1.7);
  const tickets=[];
  const editions=room.finish?.gift?new Map():null;
  const samples=room.finish?.footwear?footwearDetails(model,room,tickets):null;
  const crystal=room.finish?.bakery||room.finish?.venue||room.finish?.cabinet||room.finish?.department==='pets'||room.finish?.beauty||room.finish?.gift==='museum'||drinks||room.finish?.provision||room.finish?.florist||room.finish?.area||room.finish?.quick||room.finish?.care||room.finish?.night||room.finish?.pizza||room.finish?.dealer||room.finish?.grocer||room.things.some(t=>t.shape==='honors'||t.shape==='exhibit')||room.style==='fine'||lunch==='buns'||lunch==='teaRoom'?roomModel(room,y):null;
  if(lunch)lunchRoom(model,room);
  const fitted=new Set(room.shopScenes?.flatMap(p=>p.fixtures||[]));
  const cafe=room.finish?.cafe;
  const blend=houseBlend(room);
  const newBar=cafe && cafe!=='roast';
  if(room.finish?.fitness){
    if(room.venue)clubStairHall(model,room);
    trainingFinish(model,room);
  }
  else if(room.finish?.venue)venueDetails(model,room);
  else if(room.finish?.showroom)layRugs(model,room.finish.rugs);
  else if(room.finish?.mail==='hall')postalHall(model,room);
  else if(room.finish?.quick)grillDetails(model,room);
  else if(room.finish?.supper)supperDetails(model,room);
  else if(room.finish?.bakery)pastryLights(model,room);
  else if(room.finish?.care)garmentDetails(model,room);
  else if(room.finish?.noodle)noodleDetails(model,room);
  else if(room.finish?.night)nightDetails(model,room,turns);
  else if(room.finish?.comedor)comedorDetails(model,room,turns);
  else if(room.finish?.pizza)sliceDetails(model,room);
  else if(room.finish?.dealer)dealerDetails(model,room);
  else if(room.finish?.garage)garageDetails(model,room);
  else if(room.finish?.grocer)marketDetails(model,room);
  else if(room.finish?.gift)giftDetails(model,room);
  else if(room.finish?.bookshop)bookshopDetails(model,room);
  else if(room.finish?.provision)provisionDetails(model,room);
  else if(room.finish?.florist)floristDetails(model,room);
  else if(room.finish?.hotel)hotelDetails(model,room);
  else if(room.finish?.reception)receptionDetails(model,room);
  else if(room.finish?.hall)hallDetails(model,room);
  else if(room.finish?.merchant)wineLights(model,room);
  else if(room.finish?.studio)studioLights(model,room);
  else if(room.finish?.diner)dinerDetails(model,room);
  else if(newBar)fitCafe(model,room);
  else if(PENDANT_LIGHTS.has(room.style))pendants(model,room);
  const salon=Boolean(room.finish?.portrait);
  if(salon)salonFitOut(model,room);
  if((room.style==='clothes'&&room.finish?.house!=='basics')||salon||room.light?.track)displayLighting(model,room);
  if(room.light?.strip && (room.finish?.cycle || room.finish?.department)){
    for(const side of [-1,1])model.box(side*room.width*.26,room.depth*.5,.082,room.depth-.9,.014,2.929,room.light.strip,7);
  }
  const house=room.finish?.house;
  if(house)fittingMirror(model,room);
  if(house && house!=='loft')fashionInterior(model,room);
  else if(loft && !newBar)millwork(model,room,blend);
  windowReveals(model,room,!loft && !salon && !lunch && room.style!=='bank');
  menuMount(model,room);
  if(room.style==='coffee' && !newBar)coffee(model,room,blend);
  return {
    blend,
    // Return true only when this batch supplies the complete fixture. The
    // original plan remains the source of truth for interactions.
    draw(t) {
      if(t.shape==='kitchenWall'){kitchenWall(model,t,room);return true;}
      if(fitted.has(t))return false;
      if(room.finish?.venue && venueFixture(model,t,room.finish,crystal,turns))return true;
      if(room.finish?.cabinet && cabinetFixture(model,t,room.finish,crystal))return true;
      if(room.finish?.showroom && showroomFixture(model,t,room))return true;
      if(room.finish?.department==='pets' && petFixture(model,t,room.finish,crystal,turns))return true;
      if((room.finish?.department==='hardware'||room.finish?.cycle) && hardwareFixture(model,t,room.finish))return true;
      if(room.finish?.department && stockFixture(model,t,room,turns))return true;
      if(room.finish?.tattoo && inkFixture(model,t,room))return true;
      if(room.finish?.mail && mailFixture(model,t,room))return true;
      if(room.finish?.beauty && beautyFixture(model,t,room,crystal))return true;
      if(room.finish?.cycle && cycleFixture(model,t))return true;
      if(room.finish?.gift && giftFixture(model,t,room,crystal,turns,tickets,editions))return true;
      if(t.shape==='hotServery'){
        dishes??=roomModel(room,y,10);
        serveHot(model,t,room,dishes);
        return true;
      }
      if(drinks && t.shape==='cooler' && t.h>=1.7){
        drinkCase(model,t,room.finish,crystal,panes);
        return true;
      }
      if(samples && footwearFixture(model,t,room,samples))return true;
      if(room.finish?.quick && grillFixture(model,t,room,crystal,turns,caseSlots))return true;
      if(room.finish?.supper && supperFurniture(model,t,room))return true;
      if(room.finish?.bakery && bakeryFixture(model,t,room))return true;
      if(room.finish?.care && garmentFixture(model,t,room,crystal,turns))return true;
      if(room.finish?.noodle && noodleFixture(model,t,room))return true;
      if(room.finish?.night && nightFixture(model,t,room,crystal,turns))return true;
      if(room.finish?.comedor && comedorFixture(model,t,room))return true;
      if(room.finish?.pizza && sliceFixture(model,t,room,crystal,servings))return true;
      if(room.finish?.dealer && dealerFixture(model,t,room,crystal,turns))return true;
      if(room.finish?.garage && garageFixture(model,t,room))return true;
      if(room.finish?.grocer && marketFixture(model,t,room,crystal,panes))return true;
      if(room.finish?.bookshop && bookFixture(model,t,room))return true;
      if(room.finish?.provision && provisionFixture(model,t,room,crystal,panes,tickets))return true;
      if(room.finish?.florist && floristFixture(model,t,room,crystal,panes))return true;
      if(room.finish?.hotel && hotelFixture(model,t,room))return true;
      if(room.finish?.reception && receptionFixture(model,t,room,crystal))return true;
      if(room.finish?.hall && hallFixture(model,t,room,crystal))return true;
      if(room.finish?.merchant && merchantFixture(model,t,room))return true;
      if(room.finish?.studio && studioFixture(model,t,room))return true;
      if(room.finish?.diner && dinerFixture(model,t,room))return true;
      if(house && (fashionFixture(model,t,house)||collectionFixture(model,t,room)))return true;
      if(lunch && lunchFixture(model,t,room,crystal))return true;
      if(cafe && cafeFixture(model,t,room,pot))return true;
      if(salon && salonDetails(model,t))return true;
      if(pastryDisplay(model,room,t,crystal)||diningDetails(model,t,room,crystal)||apparelDetails(model,t,room))return true;
      if(t.shape==='mannequin' && room.style==='clothes'){
        model.rounded(t.a,t.b,t.w,t.d,.033,t.y,.039,iron,5);
        model.rounded(t.a,t.b,t.w+.002,t.d+.002,.005,t.y+.016,.04,brass,5);
        return false;
      }
      if(t.shape==='chair')chair(model,t);
      else if(t.shape==='stool')stool(model,t);
      else if(t.shape==='table')table(model,t,room);
      else if(room.style==='clothes' && t.shape==='shirt')knit(model,t);
      else if(t.shape==='coffeeBag')coffeeBag(model,t.a,t.b,t.y,t.blend,blend);
      else return false;
      return true;
    },
    parts(){
      return {
        blend,wood:model.buildGeometry(),glass:crystal?.buildGeometry(),hot:dishes?.buildGeometry(),
        tickets:tickets.map(t=>ticketFace(t,model.right)),
        editions:editions && Array.from(editions,([t,range])=>[room.things.indexOf(t),range]),
        stems:crystal?.stems,clocks,shoes:samples?.slots,caseSlots,servings,turns,panes,
      };
    },
    mesh(mask){return fitDetails(this,this.parts(),room,y,mask);},
  };
}

// The glass and opaque draws share the fixture marks. Attach motion,
// goods and signs to the live plan after its buffers are in place.
export function fitDetails(detail,stock,room,y,mask){
  const {tickets,editions,clocks,shoes,caseSlots,servings,turns,panes}=stock;
  const furniture=roomSurface(room,y,stock.wood,mask);
  const glasses=roomSurface(room,y,stock.glass,mask,true);
  if(glasses)furniture.add(glasses);
  if(furniture && (room.kind==='bar'||room.kind==='eat'))detail.wine=tableGlasses(room,y,mask,furniture,glasses,stock.stems);
  if(room.finish?.screen){
    const reel=projection(room,y,mask);
    furniture.add(reel.mesh);
    detail.spin=reel.step;
  }
  if(tickets.length){
    const cards=caseCards(room,tickets,y,mask);
    if(cards){
      lightRoomSurface(cards.material,room,y,true);
      furniture.add(cards);
    }
  }
  if(editions?.length)detail.giftAt=shelfEdition(furniture,new Map(editions.map(([id,range])=>[room.things[id],range])));
  if(clocks)detail.setHours=clockMotion(room,y,furniture.geometry,clocks);
  const meals=roomSurface(room,y,stock.hot,mask,false,10);
  if(meals){
    meals.name='Hot food in steam pans';
    furniture.add(meals);
  }
  if(room.finish?.bay){
    const plates=bayTags(room,y,mask);
    lightRoomSurface(plates.material,room,y,true);
    furniture.add(plates);
  }
  if(shoes?.length)detail.caseReady=fillShoes(furniture,room,y,shoes,mask);
  if(caseSlots.length)detail.caseReady=fillCase(furniture,room,y,caseSlots,mask);
  if(servings.length)detail.bySlice=caseOrders(room,y,servings,furniture);
  if(turns.length){
    if(room.finish?.recital){
      detail.recital=pianoClock(room,furniture,turns[0]);
      detail.spin=detail.recital.step;
    }else if(room.finish?.department)detail.spin=displayMotion(room,turns,furniture);
    else if(room.finish?.care)detail.spin=laundryMotion(room,y,turns,furniture);
    else detail.spin=turnFixtures(room,turns,furniture);
  }
  if(panes.length)detail.slide=coolerDoors(room,panes,furniture,glasses);
  return furniture;
}
