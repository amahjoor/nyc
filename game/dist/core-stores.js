import {parseStreet} from './local-search.js';
import {KIND} from './places.js';
import {furnishedOverlap} from './room-fit.js';
import {OCULUS,DOOR,WALL} from './oculus-plan.js';
import {worldPoint} from './subway-space.js';

// Door thresholds in game metres. A centroid at the registered address
// can be across a road, inside a tower, or on the wrong floor of a mall.
// Existing hosts are feature ids from OTI's building survey. The plaza
// and two sites missing from that survey supply their own street walls.
function store(id,branch,borough,address,design,host,x,z,nx,nz,width,depth,height){
  const len=Math.hypot(nx,nz);
  nx/=len;nz/=len;
  const core={id,branch,borough,address,design,host,width,depth,height,x,z,nx,nz};
  const night=id==='fifth',hub=id==='wtc';
  const target=hub?worldPoint({...OCULUS,y:0},DOOR+1.1,0,0):{x,z};
  return {id:'core-'+id,name:'Core '+branch,kind:'phones',group:'shop',fictional:true,core,
    x:target.x,z:target.z,alwaysOpen:night,area:Math.round(width*depth*10.764),bin:0,grade:'',
    storeSign:{background:'#24282b',lettering:'#fbfaf5',tagline:branch.toUpperCase()}};
}

const north=worldPoint({...OCULUS,y:0},DOOR/3,0,-WALL);
export const CORE_STORES=[
  store('fifth','Fifth Avenue',1,'767 Fifth Avenue','cube',null,
    2400.42,-4487.12,-.872,-.49,26,32,5.18),
  store('grand','Grand Central',1,'45 Grand Central Terminal','terminal',492522,
    2023.659,-3211.728,-.48939,.87207,62,60,34),
  store('soho','SoHo',1,'103 Prince Street','post',479936,
    202.119,-164.515,-.54889,.83589,18,21,6.9),
  store('wtc','World Trade Center',1,'185 Greenwich Street','oculus',null,
    north.x,north.z,Math.sin(OCULUS.angle),Math.cos(OCULUS.angle),17.66,17,5.27),
  store('west14','West 14th Street',1,'401 W 14th Street','warehouse',481757,
    -347.966,-1968.618,-.48839,.87263,36,23,12.9),
  store('east','Upper East Side',1,'940 Madison Avenue','bank',465251,
    3137.248,-5572.208,.87551,.4832,24,12.3,6.82),
  store('west','Upper West Side',1,'1981 Broadway','pavilion',459921,
    1604.462,-5732.8,.99921,.0398,15.2,14.6,9.72),
  store('bay','Bay Plaza',2,'200 Baychester Avenue','pickup',104028,
    14734.682,-15592.494,.82845,.56006,26,20,5.4),
  store('flatbush','Downtown Brooklyn',3,'123 Flatbush Avenue','canopy',null,
    1947,4215,-.87,.495,18,15,7.66),
  store('bedford','Williamsburg',3,'247 Bedford Avenue','foundry',325861,
    3506,869.426,-.77073,-.63716,20,19,6.9),
  store('queens','Queens Center',4,'90-15 Queens Boulevard','atrium',null,
    11178,-1211,-.36,.933,23,22,6.55),
  store('richmond','Staten Island',5,'2655 Richmond Avenue','garden',585743,
    -13881.577,15650.476,-.9589,-.28374,20,19,5.45)
];

export const coreNearby={
  version:0,ready:false,request(){},
  near(x,z,radius){
    return CORE_STORES.filter(p=>Math.abs(p.x-x)<=radius && Math.hypot(p.x-x,p.z-z)<=radius);
  }
};

// GeoSearch supplies a lot point and a postal address. A large corner
// parcel can be closer to the side street than its public entrance.
function addressKey(name){
  const match=/^(\d+(?:-\d+)?[a-z]?)\s+([^·,]+)/i.exec(name);
  return match && match[1].toUpperCase()+' '+parseStreet(match[2]).key;
}
export function coreArrivalDoor(place){
  const key=addressKey(place.name);
  return coreNearby.near(place.x,place.z,55).find(p=>p.core.id!=='wtc' &&
    (key?addressKey(p.core.address)===key:Math.hypot(p.x-place.x,p.z-place.z)<1))?.core;
}

export function addCorePlaces(data){
  const kind=KIND.phones.index;
  for(const p of CORE_STORES)data.places.push([p.name,p.x,p.z,kind,p.core.borough,p]);
}

export function coreFront(place,building=null){
  const {x,z,nx,nz,width,depth}=place.core;
  return {x,z,nx,nz,tx:nz,tz:-nx,width,depth,place,building};
}

// Reserve the real bays before adding filler tenants. Don't displace an
// independent business in the rest of a large shopping centre or tower.
export function installCoreStores(fronts,places,footprints){
  for(const place of places){
    if(!place.core || place.core.id==='wtc')continue; // reached through the Oculus
    const {x,z,nx,nz,host}=place.core;
    const building=host ? footprints.at(x-nx,z-nz) : null;
    if(host && building?.id!=='nyc:'+host+':0')continue;
    const front=coreFront(place,building);
    const footprint=place.core.design==='cube'?{...front,width:10.8,depth:10.8}:front;
    for(let i=fronts.length-1;i>=0;i--){
      const other=fronts[i];
      if(Math.abs(other.x-x)>front.depth+front.width || Math.abs(other.z-z)>front.depth+front.width)continue;
      if(other.place.id===place.id || furnishedOverlap(footprint,{...other,width:Math.min(9,other.width),depth:Math.min(12,other.maxDepth??12)}))
        fronts.splice(i,1);
    }
    fronts.unshift(front);
  }
  return fronts;
}

// The building survey predates both the Flatbush pavilion and the Queens
// entrance. Close their perimeter (and the cube) to vehicles and passers-by.
// On foot the existing door controller takes over before this inner stop.
export function showroomWalls(fronts,heightAt){
  const bodies=[];
  for(const f of fronts){
    const site=f.place.core;
    if(!site || site.host || site.id==='wtc')continue;
    const cube=site.design==='cube';
    const w=cube?10.8:f.width,d=cube?w:f.depth;
    const y=heightAt(f.x,f.z);
    const segment=(a,b,tx,tz,len)=>{
      const x=f.x+f.tx*a-f.nx*b,z=f.z+f.tz*a-f.nz*b;
      bodies.push({id:f.place.id+'/'+bodies.length,x,y,z,tx,tz,radius:.112,half:len/2,height:cube?w:site.height,fixed:true});
    };
    for(const s of [-1,1])segment(s*w/2,d*.5,f.nx,f.nz,d);
    segment(0,d,f.tx,f.tz,w);
    segment(0,.073,f.tx,f.tz,w);
  }
  return bodies;
}

// Use the active model as the cut in both the survey and the paving. The
// next nearest Core branch is well outside the street streaming radius.
export function openShowroom(view,shared,openings){
  openings?.landmark?.(view);
  const centre=shared.uNycLandmark.value;
  if(!view){centre.w=0;return;}
  const room=view.plan,site=room.place.core;
  const height=({post:8.99,warehouse:13.03,bank:10.49,foundry:10.44})[site.design]??site.height;
  centre.set(room.x,view.floor+room.core.entryY,room.z,room.core.span/2);
  shared.uNycLandmarkSize.value.set(room.nx,room.nz,height,site.design==='cube'?room.core.span:room.depth-.07);
}
