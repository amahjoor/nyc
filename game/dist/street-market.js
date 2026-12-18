import {nearbyKerbs,snapToKerb} from './kerb-index.js';
import {blocksApproach} from './door-access.js';

// These are seed points along the mapped street centre lines. A vending
// pitch is resolved on the actual loaded sidewalk, never in the roadway.
// The last field selects the construction of the cart.
const corners=[
  ['The Halal Pals','W 53 St & Sixth Ave',1885,-4244,0],
  ['Abel’s Famous Halal','W 49 St & Sixth Ave',1743,-3989,1],
  ['Falafel Royal','W 52 St & Sixth Ave',1845,-4175,2],
  ['Quick Feast','W 45 St & Sixth Ave',1590,-3715,3],
  ['Sixth Avenue Grill','W 44 St & Sixth Ave',1537,-3616,1],
  ['Midnight Mix','W 27 St & Sixth Ave',880,-2425,3],
  ['SoHo Halal','Broadway & Spring St',218,66,2],
  ['Prince of Pita','Broadway & Prince St',321,-97,1],
  ['Third Avenue Halal','E 14 St & Third Ave',1216,-1104,0],
  ['Steinway Flame','Astoria · Steinway St & 34 Ave',6782,-3684,3],
  ['Sammy’s Cousin','Jackson Heights · 74 St & Broadway',9287,-2571,0],
  ['Borough Grill','Downtown Brooklyn · Jay St & Fulton St',1202,3575,1],
  ['Fordham Gyro','The Bronx · Third Ave & Fordham Rd',9360,-15305,2],
  ['Ferry Grill','St. George · Richmond Terrace',-6249,8954,3],
];
const names=['Moonlight','Golden','Nile','Empire','Crescent','Star','Five Borough','King','Atlas','Desert','City','Express','Metro','Jasmine','Diamond','Pyramid','Royal','Pasha','Saffron','Garden','Silk Road','New York','Olive','Corner'];
const suffix=['Halal','Gyro & Grill','Halal Kitchen','Falafel House','Kebab Express','Halal Food','Mix Grill','Gyros'];
const place=(id,kind,name,address,x,z,style)=>({id:'pitch-'+id,kind,name,address,x,z,style});
export const pugBooth=place('loaf','pugbooth','Pumpernickel & Pug','Lafayette St near Jersey St',480,-118,0);

export const mainCarts=corners.map(([name,address,x,z,style],i)=>place('cart-'+i,'halalcart',name,address,x,z,style));
export const canalMarket=[];
// The busiest stretches on both sides of Canal and around the corner on
// Broadway. Each row follows the curb tangent, even at an oblique corner.
for(const [x,z,count,tx,tz,side] of [
  [-32,455,6,.734,.679,-1],[-32,455,5,.734,.679,1],
  [-32,455,5,-.734,-.679,-1],[-32,455,4,-.734,-.679,1],
  [-32,455,4,.53,-.848,-1],[-32,455,3,-.53,.848,-1],
  [-93,399,4,-.734,-.679,1],[81,563,4,-.734,-.679,1],
]){
  for(let i=0;i<count;i++){
    const step=17+i*5.9,index=canalMarket.length;
    const name=['Canal Carryalls','The Case Exchange','Broadway Shades','Canal Leather'][index%4];
    const stall=place('blanket-'+index,'canal',name,'Canal St near Broadway',
      x+tx*step-side*tz*9,z+tz*step+side*tx*9,index%4);
    stall.along={tx,tz};
    canalMarket.push(stall);
  }
}

const pitches=new WeakMap();
const empty=[];
export function marketPitches(stations=empty){
  if(pitches.has(stations))return pitches.get(stations);
  const list=[pugBooth,...mainCarts,...canalMarket];
  // Use the station exits already in transit.json. A busy transfer is
  // more likely to have a cart. This coverage is a game design choice.
  for(const stop of stations){
    const id=String(stop.id);
    let seed=7;
    for(const c of id)seed=(Math.imul(seed,16777619)^c.charCodeAt(0))>>>0;
    const exits=stop.entrances;
    if(!exits?.length || exits.length<6 && seed%5>1)continue;
    const [x,z]=exits[seed%exits.length];
    if(list.some(p=>Math.hypot(x-p.x,z-p.z)<134))continue;
    const name=names[(seed>>>8)%names.length]+' '+suffix[(seed>>>17)%suffix.length];
    list.push(place('station-'+id,'halalcart',name,stop.name,x,z,(seed>>>10)%4));
  }
  pitches.set(stations,list);
  return list;
}

export const marketKind=kind=>kind==='halalcart'||kind==='pugbooth'||kind==='canal';
export function selling(kind,hours){
  if(kind==='halalcart')return true;
  if(kind==='canal')return hours>=9 && hours<22;
  if(kind==='pugbooth')return hours>=9 && hours<20;
  return kind==='fruitstand'?hours>=7 && hours<20:hours>=5 && hours<23;
}
const layouts={
  halalcart:{setback:.94,half:1.66,radius:.79},
  canal:{setback:.89,half:1.73,radius:.68},
  pugbooth:{setback:1.08,half:1.86,radius:.93},
};

// Local +z is always the customer side. Preserving that convention on
// both sides of the street also keeps signs and handed poses readable.
export function marketPoint(stand,x=0,z=0){
  return {x:stand.x+x*stand.tx-z*stand.nx,z:stand.z+x*stand.tz-z*stand.nz};
}
export function marketSeller(stand){
  const [x,z]=stand.kind==='canal'?[-1.43,.03]:stand.kind==='pugbooth'?[-.51,-.48]:[-.21,-.085];
  return {...marketPoint(stand,x,z),heading:Math.atan2(-stand.nx,-stand.nz)+(stand.kind==='canal'?.59:0)};
}

function freeSite(stand,existing,{lanes,fronts,clear,shelters,stops}){
  const {x,z,tx,tz,kind}=stand,{half,radius}=layouts[kind];
  const length=half-radius;
  if(existing.some(s=>Math.hypot(s.x-x,s.z-z)<4.45))return false;
  // Allow passengers to wait at the front and to board at the pole.
  if(stops?.some(p=>Math.hypot(x-p.x,z-p.z)<half+2.6))return false;
  if(shelters?.some(p=>{
    const dx=x-p.x,dz=z-p.z;
    return Math.abs(dx*p.tx+dz*p.tz)<2.26+half+1.7 &&
      Math.abs(dx*p.nx+dz*p.nz)<.82+radius+1.2;
  }))return false;
  if(blocksApproach(fronts,x,z,radius+.18,length,tx,tz) ||
      lanes?.overlaps(x,z,radius+.24,length,tx,tz))return false;
  if(!clear)return true;
  for(const offset of [-half+.36,0,half-.36]){
    // Check the four corners as well as the unobstructed pedestrian strip.
    for(const side of [-1,1]){
      const a=marketPoint(stand,offset,side*(radius-.34));
      if(!clear(a.x,a.z,.365))return false;
    }
    const b=marketPoint(stand,offset,radius+.61);
    if(!clear(b.x,b.z,.55))return false;
  }
  return true;
}

export function planMarkets(focus,pitches,kerbs,existing,checks={},hours=12,previous=[]){
  const result=[],occupied=existing.slice();
  const last=new Map(previous.filter(s=>marketKind(s.kind)).map(s=>[s.place.id,s]));
  for(const p of pitches){
    const {kind}=p;
    if(Math.hypot(p.x-focus.x,p.z-focus.z)>184 || !selling(kind,hours))continue;
    const spec=layouts[kind],old=last.get(p.id);
    if(old && freeSite(old,occupied,checks)){result.push(old);occupied.push(old);continue;}
    const row=kind==='canal',reach=row?6.8:26;
    // Blanket rows belong on one specific side of the street. A cart or
    // the pug booth may move around the corner when its first pitch is full.
    const edges=row?[snapToKerb(kerbs,p.x,p.z,reach,s=>!p.along ||
      Math.abs((s.bx-s.ax)*p.along.tx+(s.bz-s.az)*p.along.tz)>.93*Math.hypot(s.bx-s.ax,s.bz-s.az))]
      :nearbyKerbs(kerbs,p.x,p.z,reach);
    search:for(const edge of edges){
      if(!edge)continue;
      const {nx,nz}=edge;
      for(let n=0;n<=(row?8:42);n++){
        const shift=(n%2?1:-1)*Math.ceil(n/2)*(row?.76:1.15);
        if(edge.before+shift<spec.half+.8 || edge.after-shift<spec.half+.8)continue;
        const x=edge.x+edge.tx*shift-nx*spec.setback,z=edge.z+edge.tz*shift-nz*spec.setback;
        if(!row && Math.hypot(x-p.x,z-p.z)>reach)continue;
        const stand={kind,place:p,x,z,nx,nz,tx:-nz,tz:nx};
        if(!freeSite(stand,occupied,checks))continue;
        result.push(stand);occupied.push(stand);
        break search;
      }
    }
  }
  return result;
}

export function marketBodies(stand,y){
  const {tx,tz,place,kind}=stand;
  const part=(name,a,b,half,radius,height)=>({
    id:'stand:'+place.id+':'+name,kind:'stand',...marketPoint(stand,a,b),y,tx,tz,half,radius,height
  });
  if(kind==='pugbooth')return [part('desk',-.53,.08,.64,.43,.83),part('seat',-.51,-.48,0,.32,1),part('wagon',1.02,.09,.22,.41,1)];
  if(kind==='canal')return [part('bags',.22,-.31,.99,.28,.52),part('wares',.22,.27,1.04,.24,.22)];
  return [part('cart',0,0,.96,.73,2.48),part('ledge',0,.64,1.32,.17,1.04)];
}

export function vendorAt(vendors,p,time,hours){
  if(p.armed)return null;
  let pick=null,best=3.2;
  for(const v of vendors){
    const s=v.stand;
    if(!selling(s.kind,hours) || v.absentUntil>time || v.downUntil>time ||
       v.reaction?.fall || v.escape || Math.abs((p.y??v.y)-v.y)>1.4)continue;
    let d=Math.hypot(p.x-v.x,p.z-v.z);
    if(marketKind(s.kind)){
      const dx=p.x-s.x,dz=p.z-s.z,front=-dx*s.nx-dz*s.nz;
      if(front<(s.kind==='halalcart'?.55:-.25))continue;
      const along=Math.abs(dx*s.tx+dz*s.tz);
      if(along>2.18)continue;
      d=Math.hypot(Math.max(0,along-1.08),front-.53)+.62;
    }
    if(d<best){best=d;pick=s;}
  }
  return pick;
}

export const marketStops=[
  {...pugBooth,keywords:'pug booth pet the pug rye bread soho',hours:'9 am – 8 pm'},
  {name:'Canal Street Vendors',x:-32,z:455,address:'Canal St & Broadway',hours:'9 am – 10 pm',
    keywords:'Canal Street market fake bags knockoffs Chinatown',kind:'canal'},
  ...mainCarts.map(p=>({...p,keywords:'Halal cart food gyro over rice 24 hours '+p.address,hours:'Open 24 hours'}))
].map(p=>({name:p.name,x:p.x,z:p.z,keywords:p.keywords,kind:'place',what:p.kind,
  categoryName:p.kind==='halalcart'?'Halal cart':p.kind==='pugbooth'?'Pug booth':'Street market',
  detail:p.address+' · '+p.hours}));

// A search pin points to a named corner. Land on the public side of the
// loaded serving window, with the player facing the seller. addressArrival
// still validates space, water, cycle lanes and an onward walking route.
export function marketDoor(pin,stands){
  const stop=marketStops.find(p=>p.x===pin.x && p.z===pin.z);
  if(!stop)return;
  let nearest,best=52;
  for(const s of stands||[]){
    if(s.kind!==stop.what || s.kind!=='canal' && s.place.name!==stop.name)continue;
    const d=Math.hypot(s.x-stop.x,s.z-stop.z);
    if(d<best){nearest=s;best=d;}
  }
  if(!nearest)return;
  return {...marketPoint(nearest,0,.25),nx:-nearest.nx,nz:-nearest.nz};
}
