import {roomPoint} from './room.js';
import {facePoint,floorAt,followRoute,shopAisle} from './room-walk.js';

// Heights are measured from the store floor. Customers can reach out to
// inspect a label or just watch something moving behind glass.
const heights={
  coreTable:.935,
  stacks:1.362,stockBay:1.36,bookcase:1.274,bookBay:1.25,bookTable:.93,
  trainSet:.979,buildingBlocks:1.007,discountRack:1.092,tableSetting:.947,
  pegboard:1.451,paintChips:1.38,paintBay:1.191,partsDrawers:1.107,hardwareRack:1.172,
  petStock:1.32,tank:1.29,petRack:1.075,petStation:.988,bike:1.024,wheelRack:1.282,
  beautyShelf:1.38,testerBar:.981,showcase:1.035,careShelves:.956,dealerUnit:1.001,
  displayBed:.889,materialChest:.867,finishLibrary:1.33,mailSupplies:1.274,
  floralIsland:.91,floralStand:1.12,flowers:1.087,bolts:1.27,dressForm:1.335,garmentRail:1.263
};
const lookOnly=new Set(['tank','trainSet','showcase','displayBed','dressForm','bike']);
const feature=new Set(['tank','trainSet','bike','paintChips','bookTable','testerBar','tableSetting','displayBed']);

export function shopDisplays(room){
  if(room.core)return room.core.entryY===0?room.things.filter(t=>t.shape==='coreTable'):[];
  if(!['library','variety','books','toys','pets','bikes','furniture','housewares','cosmetics','hardware','florist',
       'optician','pharmacy','electronics','pawn','secondhand','tailor','copyshop','postoffice'].includes(room.place.kind))return [];
  return room.things.filter(t=>t.solid && t.face && heights[t.shape] && t.b>1.18);
}

// The stand point is on the public side, out of the line through the
// entrance. Look across oblique window bays in actual metres.
function browseSpot(view,t,random){
  const room=view.plan,[da,db]=t.face;
  const w=db?t.w:t.d,d=db?t.d:t.w;
  const u=(random()-.5)*Math.max(0,w-.852);
  const a=t.a+da*d*.5+db*u,b=t.b+db*d*.5-da*u;
  const surface={a,b},aisle=shopAisle(view);
  const h=Math.min(heights[t.shape],t.h+.121);
  for(const distance of [.61,.527,.705]){
    const spot={a:a+da*distance,b:b+db*distance};
    if(Math.abs(spot.a)>room.width/2-.34 || spot.b<1.235 || spot.b>room.depth-.33)continue;
    if(!aisle.clear(spot,spot,.276) || !aisle.clear(spot,surface,.128,t))continue;
    const [wx,wz]=roomPoint(room,spot.a,spot.b);
    if(view.player && Math.hypot(view.player.x-wx,view.player.z-wz)<.845)continue;
    if(view.actors.some(g=>!g.gone && Math.hypot(g.x-wx,g.z-wz)<.824))continue;
    const [x,z]=roomPoint(room,a,b);
    const watch=lookOnly.has(t.shape) || random()<.324;
    const linger=t.shape==='tank'||t.shape==='trainSet';
    return {spot,surface,x,z,y:view.floor+h,watch,shape:t.shape,side:random()>.5?1:-1,
      duration:(linger?4.03:2.28)+random()*(linger?2.952:2.071),time:0};
  }
  return null;
}

export function browseStops(view,gate,only){
  const random=view.random;
  if(!view.displays?.length || !only && random()<.25)return null;
  const pool=view.displays.slice();
  const count=random()<(only?.732:.4)?2:1,stops=[];
  const special=pool.filter(t=>feature.has(t.shape));
  let from=gate;
  for(let i=0;i<8 && pool.length && stops.length<count;i++){
    const t=!i && special.length && random()<.84 ? special[Math.floor(random()*special.length)] :
      pool[Math.floor(random()*pool.length)];
    pool.splice(pool.indexOf(t),1);
    const stop=browseSpot(view,t,random);
    if(!stop || Math.hypot(from.a-stop.spot.a,from.b-stop.spot.b)<1.126)continue;
    if(stops.length && stops[0].shape===stop.shape && pool.length>1)continue;
    const path=shopAisle(view).route(from,stop.spot);
    if(!path)continue;
    stops.push(stop);
    from=stop.spot;
  }
  return stops.length?{stops,only,active:false}:null;
}

// While shopping keep the normal entrance, stair and exit route intact.
// Rejoin it at the till, or at the threshold if just looking around.
export function browseStep(actor,visit,dt){
  const {browse,view}=visit;
  if(visit.scared && !browse.cancelled){
    browse.stops.length=0;
    browse.walk=null;
    browse.inspection=null;
    browse.cancelled=true;
  }
  const stop=browse.stops[0];
  const finish=browse.cancelled||browse.only?visit.path.length-1-browse.gate:visit.counter;
  if(!browse.walk){
    const to=stop?.spot || visit.path[finish];
    const path=shopAisle(view).route(floorAt(view,actor),to);
    if(!path && stop){browse.stops.shift();return;}
    browse.walk={path:path||[to],at:0,phase:!stop && (browse.cancelled||browse.only)?'leaving':'browsing',time:0};
  }
  const leg=browse.walk;
  if(!followRoute(view,actor,leg,dt)){
    leg.time+=dt;
    if(stop && leg.time>12){browse.stops.shift();browse.walk=null;}
    return;
  }
  if(!stop){
    visit.at=finish;
    visit.browse=null;
    return;
  }
  // Someone can reach the mark first. Keep the shopper's arm clear of
  // the new arrival and move on instead of reaching through a person.
  const [x,z]=roomPoint(view.plan,stop.spot.a,stop.spot.b);
  if(Math.hypot(x-actor.x,z-actor.z)>.138){
    browse.stops.shift();browse.walk=null;return;
  }
  actor.stride=0;
  if(!facePoint(view,actor,stop.surface,dt))return;
  browse.inspection=stop;
  stop.time+=dt;
  if(stop.time>=stop.duration){
    browse.inspection=null;
    browse.walk=null;
    browse.stops.shift();
  }
}
