// Original neighbourhood tenants in *unassigned* retail bays. These never
// enter the business register. The survey determines the whole lease, down
// to the position of the entrance and the back wall.
import { KIND, roomKind, wallFinder, placeSeed } from './places.js';
import { roomDepth, builtDepth, surveyLimit, fitsOutline, roomsOverlap } from './room-fit.js';
import { frontSegments, reservedSpans } from './street-bays.js';

const trades=[
  ['coffee','ESPRESSO   •   SINGLE ORIGIN','POURTER COFFEE|SLOW MILL|DUSK ROASTERS|THIRD RAIL COFFEE|SECOND CUPPA|HIGH BREW AT NOON'],
  ['gifts','CARDS   •   PRINTS   •   GIFTS','INK & THINK|LOCAL COLLAGE|PAPER NEST|THE NICKEL PRESS|PARCEL TO GO|BLUE MOTH PRINTS'],
  ['bodega','GROCERY   •   HOT & COLD DELI','BON APPETITO MARKET|FRANKIE’S DELI-CIOUS|ZEST MART|EL SOL Y SAL|TITO’S TASTES|MORNING BELLY'],
  ['shoes','FOOTWEAR   •   NEW YORK','HIGH TOP-IA|TREAD LIGHTLY NY|GUM & SOLE|LAST PAIR STANDING|MILE SHOE|LACE OF SPADES'],
  ['chinese','NOODLES   •   DUMPLINGS','LUCKY STEAM|FIVE BOWLS|WOK & ROLL|TWO GRAINS|PLUM GOOD GARDEN|RED PEA-ONY'],
  ['books','BOOKSELLERS   •   BUY & SELL','DOG-EARED|JUNE & VERSE|IN THE MARGINS|OWL READ IT|SPELLBOUND BOOKS|PROSE & CROWS'],
  ['bakery','BREAD   •   PASTRY   •   CAKES','FLOUR POWER|OVENLY NO. 8|CITRON TARTS|CRUMB WHAT MAY|THE LITTLE LOAFER|MILL SWEET'],
  ['barber','BARBER SHOP   •   WALK INS','LOU’S HAIR|MISTER CLEAN CUT|FIRST CUTS|RAY’S CLIP JOINT|SNIPCO & SONS|FADE POINT'],
  ['salon','HAIR   •   COLOR   •   STYLING','STUDIO V-CUT|CURLS’ CLUB|HAIR & THERE BY MINA|SHEARLENA|GLOSS & FOUND|PARLOR STRAIGHT'],
  ['florist','FLOWERS   •   PLANTS   •   DESIGN','WAX & BLOOM|NORTH & FERN|FIELD OF ROSES|RAMBLING ROSE|STEM & DELIVER|HELLO DAHLIA'],
  ['clothes','NEW YORK   •   READY TO WEAR','CROSS STITCH|ODD TROUSERS|FIVE FOLDS|RAG & GOODS|HEM & ROSE|WARP & WEFT'],
  ['bar','TAP ROOM   •   COCKTAILS','THE POURIOLE|WINE ROOM|THE QUART|BESSIE’S BEST|BRASS & ALE|HOP TO IT'],
  ['italian','TRATTORIA   •   PASTA FRESCA','DELL’ORTOLANO|LIMONCELLO|GRANO E SOLE|CHOW ROSA|CIAO POLLA|CANNOLI CANALE'],
  ['japanese','JAPANESE KITCHEN','NORI STORY|KOMUGOOD|YU CHOOSE|SORA & SOY|GOHAN & ON|UMAMI TABLE'],
  ['pizza','PIZZERIA   •   BY THE SLICE','GIO’S PI|SLICE OF STOP|PIEANO PIZZA|TONY & DOUGH|SAL’S CORNER SLICE|MARIO’S OVEN LOVIN’'],
  ['music','VINYL   •   NEW & USED','TRACK NINE LIVES RECORDS|DUB CRATE VINYL|DEEP CUT WAX RECORDS|RHYTHM & REELS TAPES|GOLDEN GROOVES RECORDS|BESIDE VINYL'],
  ['laundromat','WASH   •   DRY   •   FOLD','DAYBREAK & CLEAN|SUDS IN A BOX|BUBBLE BEE|LUCKY SPIN|CLOUD NINE WASH|SPIN CITY LAUNDRY'],
  ['bagels','HAND ROLLED   •   KETTLE BOILED','POPPY’S BAGELS|SCHMEAR & NOW|THE BAGEL BAGGAGE|SAMMY’S SCHMEARS|SESAME LOOP|RYE NOT BAGELS'],
  ['american','DINER   •   BREAKFAST ALL DAY','MOONLIT GRIDDLE|RUBY’S GRILLFRIEND|THE BLUE MUGSHOT|NELL’S DINE-IN|BIG BREAD|GOLDEN GRIDDLES'],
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
export function neighborhoodShops(mapped,footprints,isStreet,focus,homes=null){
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
    if(!building.shopBay || homes?.has(building))continue;
    const existing=claimed.get(building.id)||[];
    if(existing.some(f=>f.place.fictional))continue;
    const inside=(x,z)=>footprints.at(x,z)===building;
    const reserved=frontSegments(existing);
    const rooms=existing.filter(f=>f.width>=4).map(f=>({...f,depth:builtDepth(surveyLimit(f))}));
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

// Lease the block first. A new window must never reroll the shops around
// the corner or displace a door. A narrow sliver of leftover wall can hide
// twelve metres of a room behind an unrelated display on the next street.
export function fitCornerWindows(fronts,footprints,isStreet,focus){
  const walls=wallFinder(footprints,isStreet),byBuilding=new Map();
  for(const f of fronts){
    if(!byBuilding.has(f.building))byBuilding.set(f.building,[]);
    byBuilding.get(f.building).push(f);
  }
  for(const f of fronts){
    if(f.returns || f.skew || f.width<4 || f.width>=9 || !roomKind(f.place) ||
        (f.place.fictional && !f.place.id.startsWith('block-')) ||
        Math.hypot(f.x-focus.x,f.z-focus.z)>110)continue;
    const edges=walls(f.building);
    if(edges.length<2)continue;
    const wall=edges.find(e=>e.nx*f.nx+e.nz*f.nz>.9999 &&
      Math.abs((e.a[0]-f.x)*f.nx+(e.a[1]-f.z)*f.nz)<.01 &&
      Math.hypot(e.a[0]-f.x,e.a[1]-f.z)<e.length &&
      Math.hypot(e.b[0]-f.x,e.b[1]-f.z)<e.length);
    if(!wall)continue;
    for(const side of [-1,1]){
      const end=side<0?wall.a:wall.b;
      const extra=side*((end[0]-f.x)*f.tx+(end[1]-f.z)*f.tz)-f.width/2;
      const width=f.width+extra;
      if(extra<0 || extra>.8 || width>9)continue;
      const edge=edges.find(e=>e!==wall && (e.a===end || e.b===end) &&
        (e.nx*f.tx+e.nz*f.tz)*side>.87 && (e.a===end?-1:1)*(e.tx*f.nx+e.tz*f.nz)>.87);
      if(!edge)continue;
      const skew=(edge.nx*f.nx+edge.nz*f.nz)/(edge.nx*f.tx+edge.nz*f.tz);
      const inside=(x,z)=>footprints.at(x,z)===f.building;
      const maxDepth=roomDepth(f,inside);
      const fit={...f,x:end[0]-side*f.tx*width/2,z:end[1]-side*f.tz*width/2,width,skew,maxDepth};
      const depth=builtDepth(maxDepth);
      if(maxDepth<4 || roomDepth(fit,inside)<maxDepth || !fitsOutline(fit,depth))continue;
      const others=byBuilding.get(f.building).filter(g=>g!==f);
      if(others.some(g=>roomsOverlap(fit,g,depth,builtDepth(surveyLimit(g)))))continue;
      const direction=edge.a===end?1:-1;
      const span={x:end[0],z:end[1],tx:direction*edge.tx,tz:direction*edge.tz,
        length:edge.length,from:0,to:edge.length};
      const limit=reservedSpans(span,frontSegments(others))[0]?.[0]??edge.length;
      const length=Math.min(depth,limit/Math.hypot(1,skew));
      if(length<2)continue;
      Object.assign(f,fit,{returns:[{side,length}]});
      break;
    }
  }
}
