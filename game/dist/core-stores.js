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
