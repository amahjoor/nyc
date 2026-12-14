import { giftHouse,giftsForSale } from './city-gifts.js';
import { citySheet } from './keepsake-models.js';
import { placeName } from './places.js';
import { displayUnit,bays } from './retail-plan.js';

// Paint, joinery, metal trim, wall plaster, floor and the line below the shop name.
const houses={
  souvenir:['#992b23','#25352e','#c58b37','#e1d6bd','#a3957a','FIVE BOROUGHS   •   GIFTS & POSTCARDS'],
  museum:['#1c3640','#ae6b40','#a1824d','#e2ddce','#b3a694','DESIGN    /    ARCHITECTURE    /    OBJECTS'],
  paper:['#395046','#b38350','#d9906b','#e3d2ab','#896448','PAPER  GOODS     ◆     FINE  WRITING'],
  press:['#5a2a20','#754126','#27382e','#c6b499','#865f40','LETTERPRESS   •   BROADSIDES   •   CARDS'],
  gallery:['#222625','#c1935b','#6c6759','#f1eee5','#a39f91','NEW  YORK    /    WORKS  ON  PAPER'],
  studio:['#364e62','#a37549','#c95232','#d8d3bf','#976b49','PIGMENTS   •   PENCILS   •   CANVAS'],
};

const layouts={
  souvenir:['cardWheel','modelTable','printBin'],
  museum:['glassCase','plinth','modelTable'],
  paper:['writingTable','cardWheel','writingTable'],
  press:['platenPress','printBin','cardWheel'],
  gallery:['easel','printBin','plinth'],
  studio:['workTable','easel','writingTable'],
};

function windowDisplay(r,side){
  const {finish:f,half}=r;
  const width=Math.min(half-1.54,1.36);
  if(width<.69)return .248;
  const t=displayUnit(r,'giftWindow',side*(half-.135-width*.5),.465,[0,-1],width,.527,.88,f.wood);
  t.featured=f.items[side===f.side?0:1];
  t.sku=t.featured.sku;
  return .843;
}

function salesFloor(r,side){
  const {finish:f,depth:d,width:w,half}=r;
  const pane=r.returns.find(edge=>edge.side===side)?.length||0;
  const from=windowDisplay(r,side),end=w>=5.873?d-.681:f.till-.542;
  const gallery=f.gift==='gallery',paper=f.gift==='paper',industrial=f.gift==='press';
  const style=gallery?1.609:industrial?1.616:paper?1.249:1.427;
  bays(from,end,style,.724,(b,width,i,n)=>{
    const low=b-width/2<pane+.022;
    const batch=i+(side===f.side?0:3);
    const stock=(batch+(f.seed>>>6))%f.items.length;
    const height=low?.907:gallery?2.329:paper?2.231:industrial?2.416:2.29;
    const shape=low?'lowCase':gallery?'galleryBay':industrial && i===0?'typeCase':'giftBay';
    const depth=gallery&&!low?.294:low?.4:industrial?.484:.392;
    const t=displayUnit(r,shape,side*(half-depth*.5-.072),b,[-side,0],width,depth,height,f.wood);
    t.featured=f.items[stock];t.sku=t.featured.sku;t.batch=batch;
    t.end=i===n-1;
  },8);
}

function islands(r){
  const {finish:f,width:w}=r;
  const range=f.till-3.666;
  if(range<.78 || w<4.906)return;
  const plan=layouts[f.gift];
  const count=Math.min(3,1+Math.floor((range-.78)/2.442));
  for(let i=0;i<count;i++){
    const b=2.333+(i+.5)*range/count;
    const shape=plan[i];
    const round=shape==='cardWheel',tall=shape==='easel'||shape==='platenPress';
    const narrow=round||shape==='plinth'||shape==='easel';
    const offset=f.side*(i%2?-1:1)*Math.min((w-4.88)*.151,narrow?.689:.407);
    const width=Math.min(narrow?(round?.9:1.077):tall?1.368:1.778,w-3.476-Math.abs(offset)*2);
    const depth=round?.908:shape==='platenPress'?1.02:shape==='easel'?.88:.779;
    const h=round?1.79:tall?1.809:shape==='glassCase'?1.285:.902;
    const t=displayUnit(r,shape,offset,b,[0,-1],width,depth,h,f.wood);
    const featured=shape==='easel'?'frame':round?'card':shape==='printBin'?'folio':null;
    t.featured=f.items.find(item=>item.form===featured)||f.items[i];
    t.sku=t.featured.sku;t.batch=i;
  }
}

export function keepsakeShop(r,prop){
  const {width:w,depth:d,place,seed}=r;
  const gift=giftHouse(place);
  const [feature,wood,accent,wall,floor,line]=houses[gift];
  const warm=gift==='press'||gift==='paper';
  const pale=gift==='gallery'||gift==='museum';
  r.wall=wall;r.floor=floor;
  r.light={color:warm?0xffdfb0:pale?0xfff7ed:0xffeac7,power:warm?64:pale?79:71,
    height:2.634,recessed:true,ceiling:warm?'#d4c0a0':'#eeeadd'};
  const side=seed&1?1:-1,till=Math.max(2.016,d-1.636);
  const f=r.finish={gift,title:placeName(place),items:giftsForSale(place),side,till,seed,feature,wood,accent,line,
    floor:warm||gift==='studio'?'wood':'stone',sheet:citySheet,brick:gift==='press'};
  f.edition=f.items.find(i=>['card','folio','frame','journal'].includes(i.form)).tile;
  const a=w>=6.2?-side*.275:0;
  const length=Math.min(gift==='gallery'?1.971:2.433,w-2.18);
  const desk=displayUnit(r,'serviceDesk',a,till,[0,-1],length,.727,.941,wood);
  desk.counter='gifts';
  const shift=side*Math.min(.49,length*.225);
  prop('register',a+shift,till+.151,.477,.372,.318,feature,{y:desk.h,solid:false,face:[0,1]});
  r.staff(a+shift,till+.806,0,-1);
  for(const sign of [-1,1])salesFloor(r,sign);
  islands(r);
}
