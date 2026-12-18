import {fitSite,siteBounds} from './site-fit.js';
import {roomPoint} from './room.js';
import {placeSeed} from './places.js';
import {parkingRecord} from './parking-record.js';
import {deckSpaces,planDecks} from './garage-decks.js';

// Representative municipal rate bands. The private operators in the city
// files do not publish a tariff there. Use the borough of the building.
const rates={
  1:[16,24,4,40,50], 2:[7,10,2.25,14.5,19.5], 3:[4,6.75,2.75,12.5,19.5],
  4:[9,14,3,20,25], 5:[5,8,3,14,20]
};
export function parkingRates(place){
  const borough=place.borough || Math.floor(place.bin/1e6);
  return rates[borough]||rates[1];
}

export function parkingFee([first,second,add,ten,daily],minutes){
  const days=Math.floor(Math.max(0,minutes)/1440);
  const extra=Math.ceil((minutes-days*1440)/60);
  if(days && !extra)return days*daily;
  const partial=extra<=1?first:extra===2?second:extra>10?daily:Math.min(ten,second+add*(extra-2));
  return days*daily+partial;
}

export const parkingHeight=(site,b)=>site.street+(site.floor-site.street)*Math.max(0,Math.min(1,b/site.ramp));

// A separate path beside the reader stays open to pedestrians. The entire
// car lane, including its turning space and the end stall, stays empty.
function stalls(site){
  const spaces=[],{lo,hi,depth,joint,lane,seed}=site;
  function space(a,b,along,deep,angle,free=false){
    const [x,z]=roomPoint(site,a,b);
    const n=spaces.length+1;
    const label=(joint?'B':'A')+String(n).padStart(2,'0');
    const fill=free?1:((seed+n*3721)%113)/113;
    spaces.push({a,b,along,deep,angle,label,x,z,id:'deck-'+site.id+'-'+label,fill,garage:true});
  }
  const start=Math.max(joint,5.55);
  const cols=Math.floor((depth-start-.54)/2.87);
  for(const sign of [-1,1]){
    const gap=sign<0?lane-lo:hi-lane;
    if(gap<8.86 || cols<2)continue;
    const a=sign<0?lo+2.88:hi-2.88;
    const angle=Math.atan2(-site.tx*sign,-site.tz*sign);
    for(let i=0;i<cols;i++){
      const b=depth-.32-(i+.5)*2.87;
      space(a,b,5.28,2.87,angle,i===1);
    }
  }
  // A straight-in bay is easy to reverse out of on a narrow Manhattan
  // lot. On a wide floor also keep room on either side to turn around.
  const angle=Math.atan2(site.nx,site.nz);
  const b=depth-2.98;
  space(lane,b,2.98,5.38,angle,true);
  if(!cols)return spaces;
  for(const sign of [-1,1]){
    const gap=sign<0?lane-lo:hi-lane;
    for(let a=3.01;a<gap-1.71-(gap>=8.86?5.3:0);a+=3.01)space(lane+sign*a,b,3,5.38,angle);
  }
  return spaces;
}

export function garagePlan(front,neighbors=[],ground=()=>0){
  if(front.place.kind!=='parking' || front.building?.height<3.1)return;
  const record=parkingRecord(front.place),broad=record?.floors>1;
  const options={minWidth:4.46,maxWidth:broad?54:34,minDepth:8.9,
    maxDepth:broad?58:36,opening:4.46,neck:true};
  let site=fitSite(front,neighbors,options);
  // Canal St meets the street grid at a slant. Follow the measured
  // return wall when it opens a longer hall inside this same footprint.
  if(broad && Math.abs(front.skew)>.025 && Math.abs(front.skew)<.38){
    const skew=front.skew*Math.sign(front.nx*front.tz-front.nz*front.tx);
    const slanted=fitSite(front,neighbors,{...options,skew});
    if(slanted && (!site || slanted.score>site.score*1.06))site=slanted;
  }
  if(!site)return;
  const {left,right,depth,lo,hi}=site;
  const width=right-left;
  const pedestrian=Math.min(1.64,width-3.26);
  const arm=left+pedestrian;
  const lane=(arm+right-.25)/2;
  const ramp=Math.min(5.5,depth-5.1);
  const height=(a,b)=>ground(...roomPoint(site,a,b));
  const street=height(lane,0)+.051;
  let floor=street+.032;
  for(let j=0;j<=7;j++){
    const b=depth*(.02+.96*j/7);
    const min=b<site.joint?left:lo,max=b<site.joint?right:hi;
    for(let i=0;i<=5;i++)floor=Math.max(floor,height(min+.2+(max-min-.4)*i/5,b)+.069);
  }
  if(!Number.isFinite(floor+street) || floor-street>ramp*.25)return;
  const ceiling=Math.min(3.66,Math.max(2.76,(front.building.height??5)-.41-(floor-street)));
  const seed=placeSeed(front.place);
  Object.assign(site,{kind:'parking',lane,arm,ramp,floor,street,ceiling,seed,
    rates:parkingRates(front.place),gateAt:1.72,clearance:Math.floor((ceiling-.59)*10)/10,...siteBounds(site)});
  if(!site.joint && left-lo>2.6){
    site.booth={l:left-2.36,r:left-.24,start:.26,end:3.54};
  }
  planDecks(site,record);
  site.spaces=site.levels>1?deckSpaces(site):stalls(site);
  site.clearance=Math.floor((site.clearHeight-.59)*10)/10;
  return site;
}
