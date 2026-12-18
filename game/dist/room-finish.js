import {flashWall} from './flash-wall.js';
import {keepsakeFloor,keepsakeWall,giftShadow} from './keepsake-walls.js';
import {footwearWall,footwearFloor} from './footwear-walls.js';
import {bookshopWall,bookshopFloor} from './bookshop-walls.js';
import {provisionWall,provisionSide,provisionFloor} from './provision-signs.js';
import {floristWall,floristSide,floristFloor} from './floral-finish.js';
import {hotelFloor,hotelWall,hotelSide,hotelShadow} from './hotel-finish.js';
import {clockLabels} from './travel-clocks.js';
import {foodRelief} from './food-relief.js';
import {grillFloor,grillWall} from './grill-finish.js';
import {supperFloor,supperWall} from './supper-finish.js';
import {bakeryFloor,bakeryWall} from './bakery-finish.js';
import {bindCounterShades,COUNTER_UNIFORMS,COUNTER_SHADE} from './counter-shade.js';
import {garmentFloor,garmentWall} from './garment-finish.js';
import {noodleFloor,noodleWall} from './noodle-finish.js';
import {nightFloor,nightWall} from './nightlife-finish.js';
import {comedorFloor,comedorWall} from './comedor-finish.js';
import {sliceFloor,sliceWall} from './slice-shop.js';
import {dealerWall,dealerFloor} from './dealer-finish.js';
import {garageFloor,garageWall} from './garage-finish.js';
import {marketFloor,marketWall} from './market-finish.js';
import {hallFloor,hallWall} from './civic-finish.js';
import {merchantWall,merchantFloor} from './merchant-finish.js';
import {studioFloor,studioWall} from './studio-finish.js';
import {shadeMap,blindDrop,displayStrips,ROOM_SUN} from './shop-daylight.js';
import {dinerFloor,dinerWall} from './diner-finish.js';
import {cafeFloor,cafeWall} from './cafe-finish.js';
import { lunchFloor,lunchWall } from './lunch-finish.js';
import { bindCitySurface } from './city-materials.js';
import { bindFloorContacts } from './street-contact.js';
import { LOFT_FINISHES, lightHeight, SHOP_LIGHT, CRYSTAL_LIGHT } from './shop-light.js';
import {kitchenWall} from './counter-service.js';
import * as THREE from './vendor/three.module.min.js';
import { CEILING, roomPoint } from './room.js';
import { buildBankFinish } from './bank-finish.js';
import { paintSalonWall, paintServiceMenu } from './shop-prints.js';
import { paintPrescriptionWall } from './pharmacy-display.js';

// The floor and finished walls share one texture and draw call. Paint in
// metres so a tile, plank or line of lettering keeps its size in a small room.
function surface(ctx, type, color, width, from, to, random) {
  if (from >= to) return;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, from, width, to - from); ctx.clip();
  ctx.fillStyle = color; ctx.fillRect(0, from, width, to - from);
  const wood = type === 'wood', rubber = type === 'rubber';
  const pitch = wood ? .19 : rubber ? 1 : .58, length = wood ? 1.65 : pitch;
  ctx.lineWidth = type==='vinyl' ? .004 : wood ? .009 : .014;
  for (let x = 0, i = 0; x < width; x += pitch, i++) {
    const stagger = wood ? length * (i % 3) / 3 : 0;
    for (let b = from - stagger; b < to; b += length) {
      ctx.fillStyle = `rgba(255,251,236,${random() * (wood ? .13 : .042)})`;
      ctx.fillRect(x, b, pitch, length);
      ctx.strokeStyle = rubber ? '#383a3a' : 'rgba(48,45,42,.23)';
      ctx.strokeRect(x, b, pitch, length);
      if (wood) {
        ctx.fillStyle = 'rgba(85,58,41,.13)';
        for (let k = 0; k < 3; k++) ctx.fillRect(x + .02 + random() * .14, b + random(), .008, .18 + random() * .46);
      }
    }
  }
  if (rubber || type === 'stone') {
    for (let i = 0; i < width * (to - from) * 15; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(246,235,213,.19)' : 'rgba(0,0,0,.15)';
      ctx.fillRect(random() * width, from + random() * (to - from), .015 + random() * .016, .011);
    }
  }
  ctx.restore();
}

function paintFloor(ctx, room, right, random) {
  const { width, depth, finish } = room, entry = Math.min(depth, finish.entryDepth || 0);
  if(finish.floor==='carpet'){
    ctx.save();ctx.beginPath();ctx.rect(0,0,width,depth);ctx.clip();
    ctx.fillStyle=room.floor;
    ctx.fillRect(0,0,width,depth);
    // Repeating woven lozenges and a continuous border either side
    // of the aisle. Both edges stay aligned with the audience seats.
    ctx.fillStyle=finish.feature;
    ctx.beginPath();
    for(let a=0;a<=width;a+=.303)for(let b=.13;b<depth;b+=.306){
      ctx.moveTo(a-.059,b);ctx.lineTo(a,b+.084);
      ctx.lineTo(a+.059,b);ctx.lineTo(a,b-.084);ctx.closePath();
    }
    ctx.fill();
    const margin=room.seats.find(s=>s.fixture.more?.aisle);
    const edge=margin?Math.abs(margin.a)-margin.seatWidth*.5-.093:.829;
    for(const q of [-1,1]){
      ctx.fillStyle=finish.feature;ctx.fillRect(width/2+q*edge-.069,0,.138,depth);
      ctx.fillStyle=finish.accent;
      for(const t of [-1,1])ctx.fillRect(width/2+q*edge+t*.04,0,.014,depth);
    }
    ctx.restore();
  }else surface(ctx, finish.floor, room.floor, width, entry, depth, random);
  if (entry) {
    const colors = { wood: '#bc9d7c', stone: '#aaa79d', tile: '#a7a59e' };
    surface(ctx, finish.entry, colors[finish.entry], width, 0, entry, random);
    ctx.fillStyle = finish.accent; ctx.fillRect(0, entry - .025, width, .025);
    // Ribbed entrance mat set flush with the reception floor.
    ctx.fillStyle = '#414446'; ctx.fillRect(width / 2 - .7, .09, 1.4, .90);
    ctx.fillStyle = '#525455';
    for (let b = .15; b < .96; b += .075) ctx.fillRect(width / 2 - .66, b, 1.32, .022);
  }
  if (finish.mail==='hall') {
    for(const [inset,tint,weight] of [[.56,'#776048',.104],[.681,'#aa835a',.035]]){
      ctx.strokeStyle=tint;ctx.lineWidth=weight;
      ctx.strokeRect(inset,inset,width-inset*2,depth-inset*2);
    }
  }
  if (room.style === 'bank') {
    ctx.strokeStyle = '#85765c'; ctx.lineWidth = .055;
    ctx.strokeRect(.37, .38, width - .74, depth - .76);
    ctx.strokeStyle = '#d9c99f'; ctx.lineWidth = .025;
    ctx.strokeRect(.45, .46, width - .90, depth - .92);
  }
  if (!entry && LOFT_FINISHES.has(room.style)) {
    const mat=Math.min(width*.48,1.54);
    ctx.fillStyle='#282629'; ctx.fillRect((width-mat)/2,.085,mat,.87);
    ctx.fillStyle='#44403c';
    for(let i=.13;i<.92;i+=.042)ctx.fillRect((width-mat)/2+.04,i,mat-.08,.021);
  }
  if(finish.house==='track'){
    // Inlaid lane marks turn down the length of the rubber floor.
    for(const sign of [-1,1]){
      const a=width/2+sign*.904;
      ctx.fillStyle=finish.accent;
      ctx.fillRect(a-.031,.153,.062,depth-.52);
      ctx.fillStyle='#f6f2d8';
      ctx.fillRect(a+sign*.093-.013,.153,.026,depth-.52);
      for(let i=0;i<depth-1;i+=.5)ctx.fillRect(a-.037,i+.57,.074,.023);
    }
  }
  if(finish.house==='gallery'){
    for(const inset of [.27,.316]){
      ctx.lineWidth=.014;ctx.strokeStyle=finish.accent;
      ctx.strokeRect(inset,inset,width-inset*2,depth-inset*2);
    }
  }
  if(finish.footwear)footwearFloor(ctx,room,right);
  if(finish.gift)keepsakeFloor(ctx,room);
  if(finish.bookshop)bookshopFloor(ctx,room,right);
  if(finish.provision)provisionFloor(ctx,room,right,random);
  if(finish.florist)floristFloor(ctx,room);
  if(finish.hotel)hotelFloor(ctx,room);
  if(finish.pizza)sliceFloor(ctx,room,random);
  if(finish.dealer)dealerFloor(ctx,room,random);
  if(finish.garage)garageFloor(ctx,room,right,random);
  if(finish.grocer)marketFloor(ctx,room,random);
  if(finish.hall)hallFloor(ctx,room,random);
  if(finish.merchant)merchantFloor(ctx,room,random);
  if(finish.studio)studioFloor(ctx,room,random);
  if(finish.quick)grillFloor(ctx,room,random);
  if(finish.supper)supperFloor(ctx,room,random);
  if(finish.diner)dinerFloor(ctx,room,random);
  if(finish.cafe)cafeFloor(ctx,room);
  if(finish.bakery)bakeryFloor(ctx,room,random);
  if(finish.care)garmentFloor(ctx,room,random);
  if(finish.noodle)noodleFloor(ctx,room,random);
  if(finish.night)nightFloor(ctx,room,random);
  if(finish.comedor)comedorFloor(ctx,room,random);
  if(finish.family)lunchFloor(ctx,room);
  // Bake wide penumbrae and the much sharper contact at individual feet
  // once in plan view. This stays put even if the player looks away.
  const shadow=(x,z,w,d,spread,density)=>{
    for(let i=8;i>=0;i--){
      const r=.007+spread*(i/8)**1.55;
      ctx.fillStyle='rgba(12,10,12,'+(density*(1-i*.09)*.17)+')';
      ctx.beginPath();
      if(ctx.roundRect)ctx.roundRect(x-w/2-r,z-d/2-r,w+2*r,d+2*r,r);
      else ctx.rect(x-w/2-r,z-d/2-r,w+2*r,d+2*r);
      ctx.fill();
    }
  };
  for (const thing of room.things) {
    if (!thing.solid || thing.y > .5) continue;
    const x = width / 2 + right * thing.a, {w,d,b,shape}=thing;
    if(shape==='inkStation'){
      const along=thing.more.hand*right;
      shadow(x+along*.257,b,.614,1.74,.334,.363);
      shadow(x+along*.257,b,.441,.441,.152,.72);
      shadow(x-along*.488,b+.102,.418,.522,.232,.527);
      shadow(x-along*.399,b-.74,.419,.382,.157,.398);
      continue;
    }
    if(shape==='bike'){
      const raised=thing.more.mount!=='plinth';
      shadow(x,b,w*.86,d*.86,raised?.41:.209,raised?.14:.47);
      if(!raised)shadow(x,b,w-.134,d-.134,.084,.52);
      else if(thing.more.mount==='stand')shadow(x-.238*thing.face[1]*right,b+.238*thing.face[0],.197,.172,.093,.72);
      continue;
    }
    if(finish.gift && giftShadow(shadow,x,thing))continue;
    if(shape==='floralIsland'){
      shadow(x,b,w-.17,d-.19,.375,.413);
      for(const s of [-1,1])for(const q of [-1,1])shadow(x+s*(w/2-.073),b+q*(d/2-.113),.082,.088,.132,.79);
      continue;
    }
    if(finish.hotel&&hotelShadow(shadow,x,thing))continue;
    if(shape==='massageBed'){
      shadow(x,b,.552,1.467,.397,.348);
      for(const s of [-1,1])for(const v of [-1,1])shadow(x+s*.242,b+v*.683,.073,.073,.119,.726);
      continue;
    }
    if(shape==='dentalChair'||shape==='vetTable'||shape==='examTable'){
      const table=shape==='examTable';
      shadow(x,b,.492,1.67,.41,.284);
      shadow(x,b,table?.594:.603,table?1.526:1.287,.135,.55);
      continue;
    }
    if(shape==='serviceBay'){
      const tall=thing.more.style==='posts';
      shadow(x,b+.12,1.35,3.853,tall?.884:.539,.473);
      shadow(x,b,1.976,4.237,.456,.384);
      for(const s of [-1,1]){
        if(tall)shadow(x+s*1.306,b,.481,.522,.156,.82);
        else shadow(x+s*.779,b,.576,4.611,.21,.728);
      }
      continue;
    }
    const chair=shape==='chair' && !thing.manicure, table=shape==='table'||shape==='travelTable'||shape==='readingDesk'||shape==='maniTable', stool=shape==='stool'||thing.manicure;
    const airy=chair||table||stool||shape==='garmentRail';
    shadow(x+(x-width/2)*.024,b+.06,w,d,airy?.31:.42,airy?.31:.48);
    if(!airy)shadow(x,b,w,d,.165,.67);
    else if(chair || table && Math.max(w,d)>1.3) {
      for(const u of [-1,1])for(const v of [-1,1])
        shadow(x+u*(w*.5-(chair?.031:.08)),b+v*(d*.5-(chair?.031:.08)),.04,.04,.105,.83);
    } else if(table||stool)shadow(x,b,w*.55,d*.55,.108,.73);
  }
  for(const side of [0,width])shadow(side,depth/2,0,depth,.27,.56);
  shadow(width/2,depth,width,0,.27,.56);
}

// Keep a long branch name in proportion as the frontage narrows.
function inscription(ctx, text, x, y, width, size, font, ink) {
  ctx.save(); ctx.scale(.01, .01);
  ctx.font = size * 100 + 'px ' + font;
  const measured = ctx.measureText(text).width;
  if (measured > width * 100) ctx.font = (size * 100 * width * 100 / measured) + 'px ' + font;
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x * 100, y * 100);
  ctx.restore();
}

function bankWall(ctx, room) {
  const w = room.width, f = room.finish;
  ctx.fillStyle = room.wall; ctx.fillRect(0, 0, w, CEILING);
  // Limestone courses behind a metal-edged enamel frieze.
  for (let i = 0; i < 6; i++) {
    const y = i * .57;
    ctx.fillStyle = '#b9af9e'; ctx.fillRect(0, y, w, .014);
    for (let x = .37 + i % 2 * .71; x < w; x += 1.42) ctx.fillRect(x, y, .012, .57);
  }
  const x = .68, panel = w - x * 2;
  ctx.fillStyle = '#999282'; ctx.fillRect(x + .025, .22, panel, .96);
  ctx.fillStyle = f.accent; ctx.fillRect(x, .18, panel, .96);
  ctx.fillStyle = f.feature; ctx.fillRect(x + .034, .214, panel - .068, .89);
  ctx.fillStyle = 'rgba(16,33,36,.25)'; ctx.fillRect(x + .034, .214, panel - .068, .89);
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(w / 2 + side * (panel / 2 - .13), .66); ctx.scale(-side, 1);
    ctx.strokeStyle = f.accent; ctx.lineWidth = .014;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(0, -.29 + i * .09); ctx.lineTo(.18 - i * .045, 0); ctx.lineTo(0, .29 - i * .09); ctx.stroke();
    }
    ctx.restore();
  }
  inscription(ctx, f.title, w / 2, .53, panel - .83, .39, 'Georgia, serif', f.ink);
  inscription(ctx, f.line.toUpperCase(), w / 2, .88, panel - .70, .135, 'Arial, sans-serif', f.ink);
  ctx.fillStyle = '#a69a83'; ctx.fillRect(0, 1.55, w, .04);
}

// A screen-printed river landscape in four inks for the reception rooms.
function landscape(ctx, x, y, w, h, f) {
  ctx.save(); ctx.translate(x, y); ctx.scale(w, h);
  ctx.fillStyle = '#eee1c9'; ctx.fillRect(0, 0, 1, 1);
  ctx.fillStyle = '#d99d70'; ctx.beginPath();
  ctx.ellipse(.67, .27, .108 * h / w, .108, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = f.feature; ctx.beginPath(); ctx.moveTo(0, .43);
  ctx.bezierCurveTo(.26, .29, .38, .63, .62, .52); ctx.quadraticCurveTo(.85, .34, 1, .45);
  ctx.lineTo(1, 1); ctx.lineTo(0, 1); ctx.fill();
  ctx.fillStyle = '#758d80'; ctx.beginPath(); ctx.moveTo(0, .69);
  ctx.bezierCurveTo(.23, .76, .53, .42, .77, .57); ctx.quadraticCurveTo(.88, .62, 1, .55);
  ctx.lineTo(1, 1); ctx.lineTo(0, 1); ctx.fill();
  ctx.fillStyle = '#425d59'; ctx.beginPath(); ctx.moveTo(0, .85);
  ctx.bezierCurveTo(.30, .65, .45, .95, .71, .82); ctx.quadraticCurveTo(.89, .72, 1, .77);
  ctx.lineTo(1, 1); ctx.lineTo(0, 1); ctx.fill();
  ctx.restore();
}

function receptionWall(ctx, room) {
  const w = room.width, f = room.finish, right = room.tx * room.nz - room.tz * room.nx > 0;
  ctx.fillStyle = room.wall; ctx.fillRect(0, 0, w, CEILING);
  const end=f.side*(right?1:-1);
  const band=Math.min(w*.64,4.84),left=end>0?w-band:0;
  ctx.fillStyle=f.accent;
  ctx.fillRect(left,0,band,CEILING);
  if(f.panel==='glass'){
    const pane=band/5;
    for(let k=0;k<5;k++){
      ctx.fillStyle=k%2?'rgba(217,244,230,.12)':'rgba(16,55,62,.15)';
      ctx.fillRect(left+k*pane,0,pane-.012,CEILING);
    }
  }
  if(f.reception==='travel')clockLabels(ctx,room,inscription);
  else if(f.panel==='arch'){
    const artW=w-band-.26,x=end>0?.13:band+.13;
    ctx.save();ctx.beginPath();ctx.moveTo(x,CEILING);
    ctx.lineTo(x,1.29);ctx.bezierCurveTo(x,-.07,x+artW,-.07,x+artW,1.29);
    ctx.lineTo(x+artW,CEILING);ctx.clip();landscape(ctx,x,.25,artW,CEILING-.25,f);ctx.restore();
  }
  const cx=left+band/2;
  const font=f.panel==='flute'?'Georgia, serif':'Arial, sans-serif';
  inscription(ctx,f.title,cx,.721,band-.44,.323,font,f.ink);
  inscription(ctx,f.line.toUpperCase(),cx,1.096,band-.56,.134,'Arial, sans-serif',f.ink);
  ctx.fillStyle=f.metal;ctx.fillRect(cx-.247,1.269,.494,.018);
}

function skylinePrint(ctx, x, width) {
  ctx.save(); ctx.translate(x, .65);
  ctx.fillStyle = '#8f795c'; ctx.fillRect(-.035, -.035, width + .07, .91);
  ctx.fillStyle = '#e8deca'; ctx.fillRect(0, 0, width, .84);
  // Two layers of waterfront buildings, with stepped cornices and a spire.
  ctx.translate(.07, .07); ctx.scale((width - .14) / 2.6, 1);
  ctx.fillStyle = '#c0af91'; ctx.fillRect(0, 0, 2.6, .69);
  ctx.fillStyle = '#ded2b9'; ctx.beginPath(); ctx.arc(1.84, .19, .125, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 18; i++) {
    const h = [.22,.31,.19,.34,.21,.25,.37][i % 7];
    ctx.fillStyle = '#89928a'; ctx.fillRect(i * .146, .57 - h, .142, h);
  }
  ctx.fillStyle = '#485b58';
  for (let i = 0; i < 12; i++) {
    const x = i * .216, h = [.15,.28,.18,.20,.36,.22,.30][i % 7];
    ctx.fillRect(x, .59 - h, .204, h);
    if (i % 3 === 1) ctx.fillRect(x + .037, .55 - h, .131, .055);
    if (i === 4) { ctx.fillRect(x + .066, .50 - h, .074, .08); ctx.fillRect(x + .096, .42 - h, .012, .10); }
  }
  ctx.fillStyle = '#768981'; ctx.fillRect(0, .59, 2.6, .10);
  ctx.restore();
}


function paintWall(ctx, room) {
  if(room.finish?.footwear)return footwearWall(ctx,room,room.width,inscription);
  if(room.finish?.gift)return keepsakeWall(ctx,room,room.width,inscription);
  if(room.finish?.bookshop)return bookshopWall(ctx,room,room.width,inscription);
  if(room.finish?.provision)return provisionWall(ctx,room,inscription);
  if(room.finish?.florist)return floristWall(ctx,room,inscription);
  if(room.finish?.hotel)return hotelWall(ctx,room,inscription);
  if(room.finish.bakery)return bakeryWall(ctx,room,room.width,0,inscription);
  if(room.finish.care)return garmentWall(ctx,room,room.width,0,inscription);
  if(room.finish.noodle)return noodleWall(ctx,room,room.width);
  if(room.finish.night)return nightWall(ctx,room,room.width);
  if(room.finish.comedor)return comedorWall(ctx,room,room.width);
  if(room.finish.pizza)return sliceWall(ctx,room,room.width,0);
  if(room.finish.dealer)return dealerWall(ctx,room,room.width,0);
  if(room.finish.garage)return garageWall(ctx,room,room.width,0);
  if(room.finish.grocer)return marketWall(ctx,room,room.width,0);
  if(room.finish.hall)return hallWall(ctx,room,room.width,0);
  if(room.finish.merchant)return merchantWall(ctx,room,room.width,0);
  if(room.finish.studio)return studioWall(ctx,room,room.width,0);
  if(room.finish.quick)return grillWall(ctx,room,room.width,0);
  if(room.finish.supper)return supperWall(ctx,room,room.width,0);
  if(room.finish.diner)return dinerWall(ctx,room,room.width,0);
  if(room.finish.cafe && room.finish.cafe!=='roast')return cafeWall(ctx,room,room.width,0);
  if(room.finish.family)return lunchWall(ctx,room,room.width,0);
  if(room.finish.counterService)return kitchenWall(ctx,room,room.width);
  if(room.finish.portrait)return paintSalonWall(ctx,room);
  if(room.finish.pharmacy)return paintPrescriptionWall(ctx,room);
  if (room.style === 'bank') return bankWall(ctx, room);
  if (room.style === 'waiting') return receptionWall(ctx, room);
  const f = room.finish, w = room.width;
  ctx.fillStyle = f.feature; ctx.fillRect(0, 0, w, CEILING);
  if (f.slats) {
    for (let x = .02; x < w; x += .102) {
      ctx.fillStyle = 'rgba(24,18,15,.36)'; ctx.fillRect(x, 0, .022, CEILING);
      ctx.fillStyle = 'rgba(255,229,185,.16)'; ctx.fillRect(x + .023, 0, .012, CEILING);
    }
  }
  const wash = ctx.createLinearGradient(0, 0, 0, CEILING);
  wash.addColorStop(0, 'rgba(248,238,210,.16)'); wash.addColorStop(.56, 'rgba(23,24,24,.01)'); wash.addColorStop(1, 'rgba(23,24,24,.30)');
  ctx.fillStyle = wash; ctx.fillRect(0, 0, w, CEILING);
  if (f.mirror) {
    const silver = ctx.createLinearGradient(w * .4, 1.16, w * .6, CEILING);
    for (const [at, tint] of [[0, '#aab8b8'], [.32, '#d1d9d6'], [.55, '#a7b7b7'], [1, '#6e7877']]) silver.addColorStop(at, tint);
    ctx.fillStyle = silver; ctx.fillRect(.09, 1.23, w - .18, 1.52);
    for (let x = w / 2 % 1.25; x < w - .1; x += 1.25) {
      ctx.fillStyle = '#788786'; ctx.fillRect(x, 1.23, .016, 1.52);
      ctx.fillStyle = '#dce1dc'; ctx.fillRect(x + .016, 1.23, .011, 1.52);
    }
  }
  if(f.house!=='gallery'){ctx.fillStyle = f.accent; ctx.fillRect(0, 1.125, w, .028);}
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = f.ink;
  // Draw at pixel-sized font metrics. This also keeps browser text layout
  // consistent for small point sizes under a scaled canvas transform.
  ctx.save(); ctx.scale(.01, .01);
  ctx.font = f.house==='gallery'?'400 42px Georgia, serif':f.house==='track'?'italic 900 51px Arial, sans-serif':
    f.slats?'500 44px Georgia, serif':'700 45px Arial, sans-serif';
  ctx.fillText(f.title, w * 50, 46, (w - .65) * 100);
  ctx.font = '600 14px Arial, sans-serif'; ctx.fillText(f.line, w * 50, 87, (w - .5) * 100);
  ctx.restore();
}

// The side walls carry the wayfinding seen at eye level. At a corner the
// painted wall starts after the last pane of the shop window.
function paintSide(ctx, room, side, span) {
  if(room.finish?.venue && span>2){
    const f=room.finish;
    ctx.fillStyle=room.wall;ctx.fillRect(0,0,span,CEILING);
    ctx.fillStyle=f.feature;ctx.fillRect(0,2.269,span,.831);
    ctx.fillStyle=f.accent;
    for(const y of [.119,.54,2.268,2.319,2.973])ctx.fillRect(0,y,span,.019);
    inscription(ctx,f.title,span*.5,.329,span-.65,.214,'Georgia, serif',f.ink);
    return;
  }
  if(room.finish?.tattoo)return flashWall(ctx,room,span,side);
  if(room.finish?.footwear)return footwearWall(ctx,room,span,inscription,side);
  if(room.finish?.gift)return keepsakeWall(ctx,room,span,inscription,side);
  if(room.finish?.bookshop)return bookshopWall(ctx,room,span,inscription,side);
  if(room.finish?.provision)return provisionSide(ctx,room,span);
  if(room.finish?.florist)return floristSide(ctx,room,span);
  if(room.finish?.hotel)return hotelSide(ctx,room,span);
  if(room.finish.bakery)return bakeryWall(ctx,room,span,side,inscription);
  if(room.finish.care)return garmentWall(ctx,room,span,side,inscription);
  if(room.finish.noodle)return noodleWall(ctx,room,span,side);
  if(room.finish.night)return nightWall(ctx,room,span,side);
  if(room.finish.comedor)return comedorWall(ctx,room,span,side);
  if(room.finish.pizza)return sliceWall(ctx,room,span,side);
  if(room.finish.dealer)return dealerWall(ctx,room,span,side);
  if(room.finish.garage)return garageWall(ctx,room,span,side);
  if(room.finish.grocer)return marketWall(ctx,room,span,side);
  if(room.finish.hall)return hallWall(ctx,room,span,side);
  if(room.finish.merchant)return merchantWall(ctx,room,span,side);
  if(room.finish.studio)return studioWall(ctx,room,span,side);
  if(room.finish.quick)return grillWall(ctx,room,span,side);
  if(room.finish.supper)return supperWall(ctx,room,span,side);
  if(room.finish.diner)return dinerWall(ctx,room,span,side);
  if(room.finish.cafe && room.finish.cafe!=='roast')return cafeWall(ctx,room,span,side);
  if(room.finish.family)return lunchWall(ctx,room,span,side);
  if(room.finish.counterService)return kitchenWall(ctx,room,span,side);
  if(room.finish.house==='basics'){
    ctx.fillStyle=room.wall;ctx.fillRect(0,0,span,CEILING);
    const labels=side>0?['COTTON','FINE KNIT','TROUSERS','OUTERWEAR']:['BASICS','CREW NECK','OXFORD','FITTING'];
    for(let i=0,n=0;i<span;i+=.874,n++){
      ctx.fillStyle='#d5d0c8';ctx.fillRect(i,.26,.009,2.84);
      if(i+.85<span&&n%3===1){
        ctx.fillStyle=room.finish.feature;ctx.fillRect(i,.55,.87,.205);
        inscription(ctx,labels[Math.floor(n/3)%labels.length],i+.432,.654,.78,.1,'Arial, sans-serif',room.finish.ink);
      }
    }
    return;
  }
  if(room.finish.house==='gallery'){
    ctx.fillStyle=room.wall;ctx.fillRect(0,0,span,CEILING);
    ctx.fillStyle='#dccbb3';ctx.fillRect(0,2.87,span,.23);
    return;
  }
  const f = room.finish, gym = room.style === 'gym', laundry = room.style === 'laundromat';
  ctx.fillStyle = room.wall; ctx.fillRect(0, 0, span, CEILING);
  const wash = ctx.createLinearGradient(0, 0, 0, CEILING);
  wash.addColorStop(0, 'rgba(38,38,35,.21)'); wash.addColorStop(.21, 'rgba(255,244,219,.05)');
  wash.addColorStop(1, 'rgba(31,32,32,.28)');
  ctx.fillStyle = wash; ctx.fillRect(0, 0, span, CEILING);
  const dado = gym ? 2.26 : 1.95;
  ctx.fillStyle = f.feature; ctx.fillRect(0, dado, span, CEILING - dado);
  ctx.fillStyle = f.accent; ctx.fillRect(0, dado - .047, span, .032);
  ctx.fillStyle = 'rgba(25,26,25,.44)'; ctx.fillRect(0, CEILING - .12, span, .12);
  if (room.style === 'bank') {
    ctx.fillStyle = '#8b7259'; ctx.fillRect(0, dado, span, CEILING - dado - .12);
    const panels = Math.max(1, Math.round(span / .87)), step = span / panels;
    ctx.lineWidth = .014; ctx.strokeStyle = '#675740';
    for (let i = 0; i < panels; i++) ctx.strokeRect(i * step + .055, dado + .085, step - .11, CEILING - dado - .29);
    if (side < 0 && span > 2.1) {
      const width = Math.min(2.35, span - .7);
      skylinePrint(ctx, (span - width) / 2, width);
    }
    const machines = room.things.filter(t => t.shape === 'cashMachine' && Math.sign(t.a) === side && t.b >= room.depth - span);
    if (machines.length && span > 1.2) {
      const center = machines.reduce((b, t) => b + t.b, 0) / machines.length;
      const forward = side * (room.tx * room.nz - room.tz * room.nx) > 0;
      const x = Math.max(.57, Math.min(span - .57, forward ? room.depth - center : center - room.depth + span));
      ctx.fillStyle = '#e1d9c7'; ctx.fillRect(x - .49, .69, .98, .35);
      inscription(ctx, 'ATM', x, .865, .80, .19, 'Arial, sans-serif', '#36484a');
    }
  }
  if (laundry) {
    ctx.strokeStyle = 'rgba(74,108,109,.19)'; ctx.lineWidth = .012;
    ctx.beginPath();
    for (let y = .27; y < dado; y += .27) { ctx.moveTo(0, y); ctx.lineTo(span, y); }
    for (let x = .42; x < span; x += .42) { ctx.moveTo(x, 0); ctx.lineTo(x, dado); }
    ctx.stroke();
  }
  if((f.corner==='deli' && side===-1) || (f.portrait && side===1)){paintServiceMenu(ctx,room,side,span);return;}
  if (span < 1.65 || !f.zones.length || LOFT_FINISHES.has(room.style)) return;
  const w = Math.min(3.3, span - .46), x = (span - w) * .5;
  const zone = f.zones[side < 0 ? 0 : 1];
  // One band above each bank of equipment. Keep it above the stacked
  // dryers and PO boxes so it can be read from the opposite aisle.
  const up = f.beauty ? .105 : gym ? .78 : .27, high = f.beauty ? .401 : gym ? .92 : .64;
  ctx.fillStyle = 'rgba(35,33,31,.18)'; ctx.fillRect(x + .035, up + .038, w, high);
  ctx.fillStyle = f.feature; ctx.fillRect(x, up, w, high);
  ctx.fillStyle = f.accent; ctx.fillRect(x, up, .055, high);
  ctx.save(); ctx.scale(.01, .01);
  ctx.fillStyle = f.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = gym ? '600 26px Arial, sans-serif' : '700 23px Arial, sans-serif';
  ctx.fillText(zone, (x + .17) * 100, (up + high / 2) * 100, (w - .36) * 100);
  ctx.restore();
  if (span < 6.5 || !gym) return;
  // Vertical timber strips or acoustic panels break up the lengths of
  // painted plaster on either side of the sign.
  for (const center of [x / 2, span - x / 2]) {
    const wide = Math.min(x - .35, 1.65);
    ctx.fillStyle = f.slats ? '#947456' : f.feature;
    ctx.fillRect(center - wide / 2, .37, wide, dado - .37);
    for (let i = .045; i < wide; i += .085) {
      ctx.fillStyle = 'rgba(30,26,24,.33)'; ctx.fillRect(center - wide / 2 + i, .37, .018, dado - .37);
    }
  }
}

export function buildRoomFinish(room, y) {
  if (!room.finish || typeof document === 'undefined') return null;
  if (room.finish.bank) return buildBankFinish(room,y);
  const { width, depth } = room, scale = 72, wallTop = Math.ceil(depth * scale) + 4;
  const canvas = document.createElement('canvas'), floorPixels = Math.ceil(width * scale), sidePixels = Math.ceil(CEILING * scale);
  canvas.width = floorPixels + 2 * (sidePixels + 4); canvas.height = wallTop + sidePixels;
  // Read back once on upload. Avoid compiling a GPU raster pass for every
  // new combination of floor and wall finishes as a block streams in.
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const right = room.tx * room.nz - room.tz * room.nx > 0 ? 1 : -1;
  let seed = room.finish.seed;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  ctx.setTransform(floorPixels / width, 0, 0, scale, 0, 0);
  paintFloor(ctx, room, right, random);
  ctx.setTransform(floorPixels / width, 0, 0, scale, 0, wallTop);
  paintWall(ctx, room);

  const positions = [], uv = [], indices = [], h = canvas.height;
  function corner(a, b, up, u, v) {
    const [x, z] = roomPoint(room, a, b);
    positions.push(x, y + up, z); uv.push(u / canvas.width, 1 - v / h);
  }
  const floorY = .001, leftA = -right * width / 2, rightA = -leftA; // Wind toward the room.
  corner(leftA, .06, floorY, 0, .06 * scale); corner(rightA, .06, floorY, floorPixels, .06 * scale);
  corner(rightA, depth, floorY, floorPixels, depth * scale); corner(leftA, depth, floorY, 0, depth * scale);
  function backWall(start,end,bottom=0){
    const b=depth-.01,lo=start*right,hi=end*right;
    const u=floorPixels*(.5+start/width),v=floorPixels*(.5+end/width);
    corner(lo,b,bottom,u,h-bottom*scale);corner(hi,b,bottom,v,h-bottom*scale);
    corner(hi,b,CEILING,v,wallTop);corner(lo,b,CEILING,u,wallTop);
  }
  if(room.venue){
    const {portal,gap}=room.stairs,x=portal*right;
    backWall(-width/2,x-gap/2);
    backWall(x-gap/2,x+gap/2,2.38);
    backWall(x+gap/2,width/2);
  }else backWall(-width/2,width/2);
  for (const side of [-1, 1]) {
    const start = Math.max(.06, room.returns?.find(edge => edge.side === side)?.length || 0), span = depth - start;
    if (span < .025) continue;
    const u = floorPixels + 4 + (side > 0 ? sidePixels + 4 : 0), a = side * (width / 2 - .01);
    ctx.setTransform(0, scale, scale, 0, u, 2);
    paintSide(ctx, room, side, span);
    const [left, rightB] = side * right > 0 ? [depth, start] : [start, depth];
    corner(a, left, 0, u + sidePixels, 2); corner(a, rightB, 0, u + sidePixels, 2 + span * scale);
    corner(a, rightB, CEILING, u, 2 + span * scale); corner(a, left, CEILING, u, 2);
  }
  for (let i = 0; i < positions.length / 3; i += 4) indices.push(i, i+1, i+2, i, i+2, i+3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const mesh = new THREE.Mesh(geometry, material); mesh.name = 'Floor finish and feature wall';
  return mesh;
}

// Shade the batched architecture and props in room coordinates. Direct light
// falls off from the shop window and the two rows of ceiling fixtures. Keeping
// this local also works when a street has several open rooms in one city tile.
let surfaceAtlas;
function shopMaterials(){
  if(!surfaceAtlas && typeof Image!=='undefined'){
    surfaceAtlas=new THREE.TextureLoader().load(new URL('./assets/shop-materials.jpg',import.meta.url).href);
    surfaceAtlas.anisotropy=4;
  }
  return surfaceAtlas;
}
export function lightRoomSurface(material,room,y,textured=false,instanced=false,smooth=false,crystal=false) {
  const compile=material.onBeforeCompile, previous=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>previous+'|shop-material-'+Number(textured)+(instanced?'-instanced':'')+(smooth?'-smooth':'');
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    if(!crystal)bindCounterShades(shader,room);
    shader.uniforms.surfaceAtlas={value:shopMaterials()};
    shader.uniforms.floorTile={value:room.finish?.bank ? 0 : ({wood:1,stone:2,tile:2,carpet:3,rubber:4})[room.finish?.floor]||0};
    shader.uniforms.roomOrigin={value:new THREE.Vector3(room.x,y,room.z)};
    shader.uniforms.roomBasis={value:new THREE.Vector4(room.tx,room.tz,room.nx,room.nz)};
    shader.uniforms.roomSize={value:new THREE.Vector2(room.width,room.depth)};
    const span=side=>room.returns?.find(edge=>edge.side===side)?.length||0;
    shader.uniforms.roomWindows={value:new THREE.Vector3(span(-1),span(1),blindDrop(room))};
    shader.uniforms.roomBlockers={value:shadeMap(room)};
    shader.uniforms.fixtureLights={value:displayStrips(room)};
    shader.uniforms.roomTint={value:new THREE.Color(room.light?.color??0xffecda)};
    const night=room.finish?.night;
    shader.uniforms.venue={value:room.finish?.hotel?-2:room.finish?.reception==='massage'?-1:night==='dance'?5:night==='loft'?4:night==='cabaret'?3:night?1:0};
    shader.uniforms.roomTrack={value:room.style==='clothes' || !!room.finish?.portrait || !!room.light?.track};
    const stations=room.things.filter(t=>t.shape==='stylingStation');
    shader.uniforms.taskLamps={value:new THREE.Vector4(stations[0]?.b||0,stations.at(-1)?.b||0,stations[0]?.d/2||0,
      stations.length>1?stations[1].b-stations[0].b:1)};
    const brick=room.finish?.brick??['coffee','books','bar','fine','music'].includes(room.style);
    const bright=room.light?.power??60;
    // A single exposed wall leaves a clean plaster ground for signs opposite.
    const masonry=brick?(room.finish?.brickSide||0)*2||1:0;
    shader.uniforms.roomFinish={value:new THREE.Vector4(masonry,Math.min(1.4,bright/62),room.light?.height??lightHeight(room.style),brick?.31:.74)};
    shader.uniforms.roomSkew={value:room.skew||0};
    bindCitySurface(shader,renderer,'oak','oakScan','oakReady');
    bindCitySurface(shader,renderer,'brick','brickScan','brickReady');
    const curved=smooth?'varying vec3 roomNormal;\n':'';
    const tileAttribute=textured?'':'attribute float surfaceTile; varying float shopTile;\n';
    shader.vertexShader=curved+tileAttribute+'uniform vec3 roomOrigin; uniform vec4 roomBasis; uniform float roomSkew; varying vec3 roomPos,roomEye;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`vec3 rel=${instanced?'(instanceMatrix*vec4(position,1.)).xyz':'position'}-roomOrigin;
      vec3 toEye=cameraPosition-(modelMatrix*vec4(roomOrigin,1.)).xyz;
      roomEye=vec3(dot(toEye.xz,roomBasis.xy),toEye.y,-dot(toEye.xz,roomBasis.zw));
      roomPos=vec3(dot(rel.xz,roomBasis.xy),rel.y,-dot(rel.xz,roomBasis.zw));
      roomPos.x-=roomPos.z*roomSkew;
      roomEye.x-=roomEye.z*roomSkew;
      ${textured?'':'shopTile=surfaceTile;'}
      ${smooth?`vec3 fixtureNormal=${instanced?'mat3(instanceMatrix)*normal':'normal'};
      roomNormal=vec3(dot(fixtureNormal.xz,roomBasis.xy),fixtureNormal.y,-dot(fixtureNormal.xz,roomBasis.zw));
      roomNormal.z+=roomNormal.x*roomSkew;`:''}
      #include <project_vertex>`);
    shader.fragmentShader=curved+`${textured?'':'varying float shopTile;'} uniform float floorTile; uniform sampler2D surfaceAtlas;
      varying vec3 roomPos,roomEye; uniform vec3 roomOrigin; uniform vec4 roomBasis; uniform vec2 roomSize; uniform vec3 roomTint;
      uniform float venue; uniform vec4 roomFinish; uniform float roomSkew; uniform bool roomTrack; uniform vec4 taskLamps;
      uniform vec4 fixtureLights[4];
      uniform sampler2D oakScan,brickScan;
      uniform bool oakReady,brickReady;
      ${crystal?'':COUNTER_UNIFORMS}
      #ifdef PLATED_MEAL
      ${foodRelief}
      #endif
      ${ROOM_SUN}
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 p=roomPos;
      vec3 N=normalize(cross(dFdx(p),dFdy(p)));
      N*=sign(roomBasis.y*roomBasis.z-roomBasis.x*roomBasis.w);
      float tile=${textured?'(N.y>.70 && p.y<.1 ? floorTile : 0.)':'shopTile'};
      ${smooth?`if(${textured?'':'tile>7.5 && '}dot(roomNormal,roomNormal)>.002) {
        vec3 bent=normalize(roomNormal);
        if(dot(bent,N)<0.)bent=-bent;
        N=normalize(mix(N,bent,tile>31.5?.985:tile<9.5?.81:.94));
      }`:''}
      if(tile>31.5)tile-=32.;
      ${crystal?CRYSTAL_LIGHT:SHOP_LIGHT+COUNTER_SHADE}
      #include <opaque_fragment>`);
    bindFloorContacts(shader);
  };
}
