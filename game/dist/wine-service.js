import {walking,pause,setGlass} from './facility-visits.js';
import {servingEdge} from './dining-place.js';
import {floorAt,shopAisle} from './room-walk.js';
import {stationOf,standAt} from './kitchen-line.js';
import {roomPoint} from './room.js';
import {drinkStyle} from './food-catalog.js';
import {pourBeat} from './wine-motion.js';

export function wineFor(food){
  const style=drinkStyle(food.preparation||food.name);
  return style==='red-wine'||style==='white-wine'?style:null;
}

function cellar(view,server){
  const cabinet=view.plan.things.find(t=>['wineHutch','serviceBuffet','iceBar'].includes(t.shape));
  if(cabinet){
    const face=cabinet.face||[0,-1];
    const next=standAt(view,{...cabinet,thing:cabinet,face,depth:face[1]?cabinet.d:cabinet.w},server);
    if(next)return {point:next,face:cabinet};
  }
  const bar=stationOf(view,'bar'),point=bar&&standAt(view,bar,server);
  if(point)return {point,face:bar};
  const {a,b,da,db}=server.spot;
  return {point:server.spot,face:{a:a+da,b:b+db}};
}

// This is a front-of-house ticket. The cook is free to start the food.
// A glass in the place setting is reused, down to its exact room position.
export function* pourWine(o,server,name,d,guest,fallback){
  const {view,table,room}=o,art=view.group?.userData;
  const wine=wineFor(d.food),white=wine==='white-wine',kind=white?'white':'red';
  const stem=art?.stemAt?.(table,guest);
  const spot=d.spot=stem?{a:stem.a,b:stem.b,y:stem.y,stem,wine,temporary:true}:{...fallback,wine};
  const [x,z]=roomPoint(room,spot.a,spot.b);
  const target={x,z,y:(view.floor||0)+spot.y};
  const stand=cellar(view,server);
  const tableSide=()=>servingEdge(shopAisle(view),room,floorAt(view,server),table,guest,spot);
  const motion=(task,phase)=>Object.assign(task,{wine:{phase,duration:task.time,white,target}});
  const backstage=name+' goes to the sideboard';
  yield walking(server,stand.point,backstage);
  o.pouring=d;
  if(!stem){
    // At a bare counter, set a clean glass down before bringing the bottle.
    yield pause(server,name+' picks up a clean glass',.64,stand.face);
    server.carry='drink-'+wine+'@0';
    yield walking(server,tableSide()||server.spot,name+' brings a glass');
    yield setGlass(view,server,name+' sets down the glass',spot);
    server.carry=null;
    art?.drinkAt?.(spot,'mug',true,d.food,0);
    yield walking(server,stand.point,backstage);
  }
  const collect=name+' selects the '+kind;
  yield pause(server,collect,.428,stand.face);
  yield motion(pause(server,collect,.729,stand.face),'collect');
  const approach=name+' brings the bottle';
  yield motion(walking(server,tableSide()||server.spot,approach),'carry');
  yield motion(pause(server,approach,.574,spot,'idle'),'carry');
  yield motion(pause(server,name+' pours the '+kind,3.68,spot,'idle'),'pour');
  art?.drinkAt?.(spot,'mug',true,d.food,2);
  o.pouring=null;
  d.state='table';
  const away=name+' returns the bottle';
  yield motion(walking(server,stand.point,away),'carry');
  yield motion(pause(server,away,.688,stand.face),'return');
}

export function fillGlass(o,task){
  const d=o.pouring;
  if(task.wine?.phase!=='pour'||!d)return;
  const {amount}=pourBeat(task);
  if(amount>0)o.view.group?.userData.drinkAt?.(d.spot,'mug',true,d.food,2*amount);
}
