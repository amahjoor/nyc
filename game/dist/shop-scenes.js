import { blocksShopEntry } from './room.js';
import { checkoutAxes } from './checkout-model.js';
import { clothingDisplays,forms } from './display-stock.js';

// Each display belongs to a particular activity. Narrow rooms can use the
// counter alone. The existing room plan owns the aisles, stock and staff.
const counters = [
  ['market-scale', .55,.32,.36, ['grocery','supermarket','bodega','butcher','fishmarket','produce']],
  ['barber-tools', .55,.30,.25, ['barber','salon']],
  ['florist-wrap', .52,.32,.47, ['florist']],
  ['book-display', .52,.30,.36, ['books','library','stationery']],
  ['repair-bench', .52,.30,.32, ['hardware','bikes','repair','bodyshop','electronics','phones']],
  ['tailor-table', .54,.32,.24, ['tailor','clothes','cleaners','department']],
  ['reception-desk', .50,.31,.29, ['hotel','travel','massage','vet','dentist','clinic','museum','college','courthouse']],
];
const foodPass = ['service-pass', .58,.33,.22];
const overlaps = (a,b,margin=0) => Math.abs(a.a-b.a)<(a.w+b.w)/2+margin && Math.abs(a.b-b.b)<(a.d+b.d)/2+margin;

function counterDisplay(room, definition) {
  const [id,width,depth,height] = definition;
  const surfaces = [];
  for (const t of room.things) {
    if (!t.solid || t.y || t===room.register?.podium) continue;
    // Pastry cases fit the counter supplies between the board and
    // pickup spots. A generic service tray would occupy the same space.
    if (t.counter==='pastry') continue;
    let top=t.h, rank=1;
    if (id==='service-pass' && t.shape==='passShelf') { top=Math.min(.95,t.h-.42);rank=5; }
    else if (id==='barber-tools' && t.shape==='salonBackbar') rank=5;
    else if (id==='tailor-table' && t.shape==='table') rank=4;
    else if (t.shape==='serviceDesk') rank=2;
    else if (t.shape || t.h<.70 || t.h>1.18) continue;
    surfaces.push({t,top,rank});
  }
  surfaces.sort((a,b)=>b.rank-a.rank || b.t.w*b.t.d-a.t.w*a.t.d);
  const till=room.register;
  for (const {t,top} of surfaces) {
    // The painted surface and the returns of a long counter determine its
    // usable area. Keep the checkout, prep positions and stock pickups clear.
    const along=t.w>=t.d;
    const seed=room.finish?.seed||0;
    const offsets=(seed&1)?[-1,1,-.5,.5,0]:[1,-1,.5,-.5,0];
    for(const scale of [1,.82])for(const wide of [along,!along]) {
      const face=wide?[0,t.b>room.depth*.45?-1:1]:[-Math.sign(t.a)||1,0];
      const axes=checkoutAxes(room,...face);
      const w=(Math.abs(axes.ua)*width+Math.abs(axes.va)*depth)*scale;
      const d=(Math.abs(axes.ub)*width+Math.abs(axes.vb)*depth)*scale;
      if(t.w<w+.035 || t.d<d+.035)continue;
      for(const off of offsets){
        const a=t.a+(along?(t.w-w-.04)*off/2:0), b=t.b+(along?0:(t.d-d-.04)*off/2);
        const spot={a,b,w,d};
        if(t.shape==='passShelf' || t.shape==='salonBackbar'){
          const [da,db]=t.face||[0,-1],span=da?t.d:t.w;
          const u=(a-t.a)*db-(b-t.b)*da,half=(da?d:w)/2;
          const occupied=t.shape==='salonBackbar'
            ? [[span*.22,.155],[-span*.33+.137,.19]]
            : [[span/2-.13,.14],[-span/2+.055,.035],...(span>2.3?[[0,.035]]:[])];
          if(occupied.some(([center,radius])=>Math.abs(u-center)<half+radius+.012))continue;
        }
        let surface=top;
        for(const cap of room.things)if(!cap.solid && !cap.shape && cap.h<=.085 && Math.abs(cap.y-top)<.012 &&
          Math.abs(a-cap.a)+w/2<=cap.w/2+.005 && Math.abs(b-cap.b)+d/2<=cap.d/2+.005)surface=Math.max(surface,cap.y+cap.h);
        // Leave the run beside the register for the barista's hand and
        // the live order. Its only occupant at build time is the worktop.
        if(t.counter==='coffee' && till && b+d/2>till.b && b-d/2<till.b+1.04)continue;
        if(till && Math.abs(till.up-surface)<.45 && overlaps(spot,{...till,w:.53,d:.48},.035))continue;
        if(room.things.some(o=>o!==t && o.y+o.h>surface+.008 && o.y<surface+height*scale && overlaps(spot,o,.018)))continue;
        if(room.kitchen?.stations.some(s=>Math.abs(s.top-surface)<.34 && overlaps(spot,{...s,w:.32,d:.28},.035)))continue;
        if(room.grocerySlots?.some(s=>overlaps(spot,{...s,w:.22,d:.20},.025) && Math.abs(s.y-surface)<.32))continue;
        return {id,a,b,y:surface+.002,face,size:[width*scale,height*scale,depth*scale]};
      }
    }
  }
}

function floorDisplays(room) {
  const kind=room.place.kind;
  let shape,id;
  if(kind==='barber'){shape='cuttingChair';id='barber-chair';}
  if(kind==='florist'){shape='flowers';id='florist-stand';}
  if(kind==='books'){shape='bookcase';id='reading-shelf';}
  if(room.style==='clothes'){
    shape='mannequin';
    id=room.place.id==='mercer-clothes'?'mercer-form':'dress-form';
  }
  if(room.style==='diner'){shape='bench';id='diner-booth';}
  if(!shape)return [];
  const booths=new Set(room.seats.filter(s=>s.seatKind==='booth').map(s=>s.fixture));
  const candidates=room.things.filter(t=>t.shape===shape && (id!=='diner-booth'||booths.has(t))).sort((a,b)=>a.b-b.b);
  return candidates.map(t=>{
    if(shape==='mannequin'){
      // Keep the proportions of the posed model. Only the plinth occupies
      // the walking surface, the sleeves extend a little past either edge.
      const model=t.more?.model||id;
      const [width,nativeHeight,depth]=forms[model],height=t.h-.033,scale=height/nativeHeight;
      return {id:model,a:t.a,b:t.b,y:t.y+.033,face:t.face,size:[width*scale,height,depth*scale],fixture:t};
    }
    const side=t.face[0]!==0;
    // The 1.10 m chair's cushion measures .56 m in the generated mesh.
    const height=id==='barber-chair'?t.h*1.10/.56:id==='diner-booth'?t.h*2:t.h;
    return {id,a:t.a,b:t.b,y:t.y,face:t.face,size:[side?t.d:t.w,height,side?t.w:t.d],fixture:t};
  });
}

function entryBaskets(room) {
  for(const b of [.44,1.02,1.6])for(const side of [-1,1]){
    const t={a:side*(room.width/2-.22),b,w:.38,d:.52,h:.60,y:0,solid:true,color:'#9f3a31',shape:'basketStack',face:[-side,0],more:{seed:room.finish.seed}};
    if(blocksShopEntry(room,t) || room.returns?.some(r=>r.side===side && r.length>b-.26))continue;
    if(room.things.some(o=>o.y<1.4 && overlaps(t,o,o.solid ? .77 : .045)))continue;
    if([...room.staff,...room.seats].some(s=>overlaps(t,{...s,w:.65,d:.65},.18)))continue;
    if(room.register && Math.hypot(t.a-room.register.a,t.b-room.register.b)<1.2)continue;
    room.things.push(t);
    return {id:'market-baskets',a:t.a,b:t.b,y:0,face:t.face,size:[.52,.60,.38],fixture:t};
  }
}

export function furnishShopScenes(room) {
  if(!room.place)return [];
  const scenes=floorDisplays(room), kind=room.place.kind;
  if(room.style==='clothes')scenes.push(...clothingDisplays(room));
  const counter=counters.find(row=>row[4].includes(kind)) || (room.kind==='eat' && foodPass);
  if(counter){
    const display=counterDisplay(room,counter);
    if(display)scenes.push(display);
  }
  if(['grocery','bodega','supermarket','produce'].includes(kind)){
    const baskets=entryBaskets(room);
    if(baskets)scenes.push(baskets);
  }
  return scenes;
}
