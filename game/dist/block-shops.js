// Original neighbourhood tenants in *unassigned* retail bays. These never
// enter the business register. The survey determines the whole lease, down
// to the position of the entrance and the back wall.
import { KIND, wallFinder, placeSeed } from './places.js';
import { roomDepth, builtDepth, roomsOverlap } from './room-fit.js';
import { frontSegments, reservedSpans } from './street-bays.js';

const trades=[
  ['coffee','ESPRESSO   •   SINGLE ORIGIN','PORTER COFFEE|SLOW MAIL|DUSK ROASTERS|RAIL COFFEE|SECOND CUPPA|NOON & CO.'],
  ['gifts','CARDS   •   PRINTS   •   GIFTS','INK & TIN|LOCAL COLOR|PAPER BIRD|THE NICKEL|PARCEL POST|BLUE MOTH'],
  ['bodega','GROCERY   •   HOT & COLD DELI','BONO MARKET|FRANKIE’S DELI|BEST MART|EL SOL FOODS|TITO GROCERY|MORNING DELI'],
  ['shoes','FOOTWEAR   •   NEW YORK','HIGH TOPS|TREAD NY|GUM SOLE|LAST PAIR|MILE ZERO|TRIPLE LACE'],
  ['chinese','NOODLES   •   DUMPLINGS','LUCKY REED|FIVE BELLS|WOK & WILLOW|TWO CRANES|PLUM GARDEN|RED PEONY'],
  ['books','BOOKSELLERS   •   BUY & SELL','DOGEAR|JUNE BOOKS|THE MARGIN|OWL & PINE|CLOTHBOUND|CROW BOOKS'],
  ['bakery','BREAD   •   PASTRY   •   CAKES','FLOUR BOX|OVEN NO. 8|CITRON|CRUMB & CAKE|THE LITTLE LOAF|MILL STREET'],
  ['barber','BARBER SHOP   •   WALK INS','LOU’S CHAIR|MISTER LEE|FIRST CUT|RAY’S CLIPPERS|NICO & SONS|POINT FADE'],
  ['salon','HAIR   •   COLOR   •   STYLING','STUDIO VEE|CURL CLUB|HAIR BY MINA|SELENA|GLOSS SALON|PARLOR EIGHT'],
  ['florist','FLOWERS   •   PLANTS   •   DESIGN','WAXFLOWER|NORTH FERN|FIELD NOTES|RAMBLER|CUT STEM|PINK DAHLIA'],
  ['clothes','NEW YORK   •   READY TO WEAR','CROSS GRAIN|ODD HOURS|FIVE FOLD|RAG GOODS|ELM & ROSE|WARP STUDIO'],
  ['bar','TAP ROOM   •   COCKTAILS','THE ORIOLE|WIRE ROOM|THE QUARTER|BESSIE’S|BRASS RAIL|HOP YARD'],
  ['italian','TRATTORIA   •   PASTA FRESCA','DELL’ORTO|LIMONE|GRANO E SALE|CIAO ROSA|CIPOLLA|CANALE'],
  ['japanese','JAPANESE KITCHEN','NORI HOUSE|KOMUGI|YUCHO|SORA DINING|GOHAN CLUB|UMI TABLE'],
  ['pizza','PIZZERIA   •   BY THE SLICE','GIO’S PIE|SLICE STOP|PIANO PIZZA|TONY & LEO|SAL’S CORNER|MARIO’S OVEN'],
  ['music','VINYL   •   NEW & USED','TRACK NINE RECORDS|DUB CRATE VINYL|DEEP WAX RECORDS|RHYTHM TAPES|GOLD GROOVE RECORDS|B SIDE VINYL'],
  ['laundromat','WASH   •   DRY   •   FOLD','DAYBREAK|SUDS BOX|BUBBLE BEE|LUCKY SPIN|CLOUD WASH|CITY LAUNDRY'],
  ['bagels','HAND ROLLED   •   KETTLE BOILED','POP’S BAGELS|SCHMEAR NY|THE BAGEL BAG|SAMMY’S|SESAME CIRCLE|RYE BAGELS'],
  ['american','DINER   •   BREAKFAST ALL DAY','MOONLIGHT|RUBY’S GRILL|THE BLUE MUG|NELL’S DINER|BIG RED|GOLDEN GRIDDLE'],
].map(([kind,tagline,names])=>({kind,tagline,names:names.split('|')}));
const paints=[
  ['#10312b','#f9e2b9'],['#761e1b','#fff3ca'],['#1e2631','#fbf5e8'],['#dbb278','#341e18'],
  ['#152222','#eac379'],['#1a3c56','#e7f2fb'],['#dedbc7','#232d28'],['#522630','#f8db96'],
  ['#c24020','#fff5e4'],['#323635','#f0ebe6'],['#ded0bc','#a0321a'],['#203d34','#e5d782'],
];

function lease(id,x,z,previous){
  const hash=placeSeed({name:id,x,z});
  let n=hash%trades.length;
  if(trades[n].kind===previous)n=(n+1)%trades.length;
  const {kind,tagline,names}=trades[n];
  const name=names[(hash>>>6)%names.length];
  const [background,lettering]=paints[(hash>>>12)%paints.length];
  const bold=kind==='bodega'||kind==='laundromat'||kind==='shoes';
  const contrast=(hash&0x80000)||parseInt(background[1],16)>9;
  const paint=parseInt((contrast?paints[(hash>>>23)%3][0]:background).slice(1),16);
  const style={paint,serif:!bold&&Boolean(hash&0x20000),flat:bold||Boolean(hash&0x40000)};
  if(hash&0x10000){
    style.awning=paint;style.piping=0xe6c68e;
    if(hash&0x100000)style.stripe=0xebdfc7;
  }
  return {id,kind,group:KIND[kind].group,name,x,z,area:0,bin:0,grade:'',fictional:true,
    storeSign:{background,lettering,tagline,style}};
}

// Only the set we keep is distance sorted. Decide leases for a *whole*
// building in survey order so turning a corner can't evict its other shops.
export function neighborhoodShops(mapped,footprints,isStreet,focus){
  const walls=wallFinder(footprints,isStreet);
  const claimed=new Map(),shops=[];
  for(const f of mapped){
    const id=f.building?.id;
    if(!claimed.has(id))claimed.set(id,[]);
    claimed.get(id).push(f);
  }
  const radius=100;
  const distance=f=>Math.hypot(f.x-focus.x,f.z-focus.z);
  for(const building of footprints.near(focus.x,focus.z,radius)){
    if(!building.shopBay)continue;
    const existing=claimed.get(building.id)||[];
    if(existing.some(f=>f.place.fictional))continue;
    const inside=(x,z)=>footprints.at(x,z)===building;
    const reserved=frontSegments(existing);
    const rooms=existing.filter(f=>f.width>=4).map(f=>({...f,depth:builtDepth(f.maxDepth??13)}));
    let previous=null;
    for(const wall of walls(building)){
      const {a,length,tx,tz,nx,nz}=wall;
      if(length<5)continue;
      const taken=reservedSpans({x:a[0],z:a[1],tx,tz,length,from:0,to:length},reserved,rooms);
      let start=0;
      for(const [end,next] of [...taken,[length,length]]){
        const span=end-start,first=start;
        start=next;
        if(span<5)continue;
        const target=Math.max(6.6,Math.min(9,building.shopBay*3));
        const slots=Math.max(1,Math.round(span/target)),step=span/slots;
        const width=Math.min(9,step-.28);
        if(width<4.65)continue;
        for(let i=0;i<slots;i++){
          const u=first+(i+.5)*step,x=a[0]+tx*u,z=a[1]+tz*u;
          if(!inside(x-nx*.3,z-nz*.3)||
             !(isStreet(x+nx*2.2,z+nz*2.2)||isStreet(x+nx*4.5,z+nz*4.5)))continue;
          // Leave space to pass on both sides of a swinging door.
          const blocked=d=>footprints.at(x+nx*d,z+nz*d)||
            footprints.at(x+nx*d+tx*.63,z+nz*d+tz*.63)||footprints.at(x+nx*d-tx*.63,z+nz*d-tz*.63);
          if(blocked(.41)||blocked(1.05)||blocked(1.65))continue;
          const front={building,x,z,tx,tz,nx,nz,width};
          let depth=roomDepth(front,inside);
          // Keep every mapped room at its original depth, including skewed
          // corner units, even while it's shuttered or outside render range.
          while(depth>=4 && rooms.some(r=>roomsOverlap(front,r,builtDepth(depth))))depth--;
          if(depth<4)continue;
          const id='block-'+building.id+'-'+Math.round(x*10)+'-'+Math.round(z*10);
          front.place=lease(id,x,z,previous);
          front.maxDepth=depth;
          previous=front.place.kind;
          rooms.push({...front,depth:builtDepth(depth)});
          if(distance(front)<=radius)shops.push(front);
        }
      }
    }
  }
  return shops.sort((a,b)=>distance(a)-distance(b)).slice(0,36);
}
