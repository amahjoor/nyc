// The line. Where each kind of cooking is done in a room, and the staff who
// work a ticket through it: every dish is made step by step at the equipment
// that step needs (recipes.js), and what is on the heat can be seen there.
import { roomPoint } from './room.js';
import { servingFor,drinkStyle,dishStyle,isSliceServing } from './food-catalog.js';
import { recipeFor, foodTone } from './recipes.js';
import { floorAt, facePoint, shopAisle } from './room-walk.js';
import { ask, done, walking, pause, reached } from './facility-visits.js';

const gap=(p,q)=>Math.hypot(p.a-q.a,p.b-q.b);
// The fixtures that can do the work of a station, the proper one first. A
// slice shop bakes, reheats and holds everything at its one oven and counter.
const EQUIPMENT={
  range:['gasRange','kitchenRange','cookline','stockBurner','flatTop','grill','tandoor','oven','hotServery'],
  wok:['wokRange','kitchenRange','gasRange','cookline','flatTop','grill'],
  flat:['flatTop','grill','cookline','kitchenRange','gasRange','oven'],
  grill:['charGrill','flatTop','grill','cookline','kitchenRange','gasRange','oven'],
  fry:['fryer','donutFryer','kitchenRange','cookline','gasRange','flatTop','grill','oven'],
  oven:['oven','rackOven','tandoor','gasRange','cookline','kitchenRange','toaster','grill','flatTop'],
  board:['prepTable','doughBench','sandwichUnit','packingBench','sushiStation','passShelf','checkoutCounter','serviceDesk'],
  cold:['reachIn','sandwichUnit','cooler','prepTable','showcase','dipCabinet','packingBench'],
  steam:['hotServery','stockBurner','riceCooker','kitchenRange','cookline','gasRange'],
  sushi:['sushiStation','showcase','prepTable'],
  spit:['spit','flatTop','grill','kitchenRange'],
  smoker:['smoker','rackOven','oven','flatTop','kitchenRange'],
  espresso:['espresso','coffeeBrewer','blenders','sodaFountain'],
  blender:['blenders','shakeMixer','softServe','espresso','sodaFountain','draftTaps'],
  fountain:['sodaFountain','cooler','blenders','draftTaps','coffeeBrewer','espresso'],
  brew:['coffeeBrewer','espresso','sodaFountain','blenders','draftTaps'],
  bar:['draftTaps','bottleShelf','sodaFountain','cooler','espresso'],
  case:['showcase','cooler','breadrack','pizza','hotServery','dipCabinet','reachIn'],
  scoop:['dipCabinet','softServe','showcase','cooler'],
  pass:['passShelf','plates','packingBench','pickupSupplies','checkoutCounter','serviceDesk'],
};
// How high the working surface of each fixture is, where it is not its full height.
const TOP={kitchenRange:.87,cookline:.93,gasRange:.93,wokRange:.9,flatTop:.93,charGrill:.93,fryer:.86,oven:1.02,grill:.93,spit:1.0,prepTable:.92,doughBench:.94,
  sandwichUnit:.9,passShelf:.97,hotServery:.93,stockBurner:.98,tandoor:.93,smoker:1.0,donutFryer:.88,rackOven:1.0,dipCabinet:.9,softServe:1.0,
  packingBench:.93,reachIn:1.0,cooler:1.0,showcase:.98,breadrack:1.0};
// What is seen on the equipment while a step is under way, and how the cook moves doing it.
const WARE={range:'pan',wok:'wok',flat:'griddle',grill:'griddle',fry:'basket',oven:'tray',board:'board',cold:'bowl',steam:'ladle',sushi:'board',
  spit:'board',smoker:'tray',espresso:'cup',blender:'cup',fountain:'cup',brew:'cup',bar:'cup',scoop:'cup',pass:'plate'};
const CLIP={chop:'chop',slice:'chop',carve:'chop',stir:'stir',whisk:'stir',baste:'stir',barStir:'stir',toss:'toss',turn:'flip',press:'flip',rest:'idle',settle:'idle'};
export const FRONT_OF_HOUSE=['espresso','blender','fountain','brew','bar','case','scoop'];

/** Where a station's work is done in this room: { kind, thing, a, b, y, face }, or null where the room has nothing for it. */
export function stationOf(view,kind) {
  const found=view.stations??=new Map();
  if(found.has(kind))return found.get(kind);
  const room=view.plan, planned=room.kitchen?.stations?.find(s=>s.kind===kind);
  let station=null;
  if(planned)station={top:TOP[planned.thing?.shape],...planned};
  else for(const shape of EQUIPMENT[kind]||[]){
    // A wok is a bay of the range only where that range has one.
    const thing=room.things.find(t=>t.shape===shape && (kind!=='wok' || shape!=='kitchenRange' || t.more?.wok));
    if(!thing)continue;
    const [fa,fb]=thing.face||[0,-1], along=fb?thing.w:thing.d;
    // Two jobs on one long line are done at different ends of it.
    const shift=along>1.5?({range:-.24,wok:-.3,steam:.05,flat:.22,grill:.24,fry:.36,spit:.3,oven:0,board:.2,pass:-.2}[kind]||0)*along:0;
    station={kind,thing,a:thing.a-fb*shift,b:thing.b+fa*shift,face:[fa,fb]};
    break;
  }
  if(station){
    const {thing}=station;
    station.y=station.top ?? (thing ? (thing.y>0 || !thing.solid ? thing.y+(thing.h<.2?thing.h:.02) : TOP[thing.shape] ?? Math.min(thing.h,.95)) : .92);
    station.depth=thing ? (station.face[1]?thing.d:thing.w) : .6;
    // What goes into a cabinet is seen at its door: a tray drawn from the oven, a pie on the lip of the deck.
    const reach=!thing ? 0 : thing.shape==='oven' ? station.depth/2-.14 : ['rackOven','smoker','reachIn','cooler','softServe'].includes(thing.shape) ? station.depth/2+(thing.shape==='softServe'?-.12:.16) : 0;
    if(reach){station.wareAt={a:station.a+station.face[0]*reach,b:station.b+station.face[1]*reach};}
  }
  found.set(kind,station);
  return station;
}
/** The floor a worker stands on to use a station: on the side of it they can walk to, nearest their own post. */
export function standAt(view,station,actor) {
  const aisle=shopAisle(view), [fa,fb]=station.face, reachOut=station.depth/2+.42, home=actor.spot||floorAt(view,actor);
  let best=null, cost=Infinity;
  for(const side of [1,-1]){
    const point={a:station.a+fa*reachOut*side,b:station.b+fb*reachOut*side}, node=aisle.nearest(point);
    if(!node || gap(node,point)>.75 || !aisle.route(floorAt(view,actor),node))continue;
    const score=gap(node,home)+gap(node,point)*2+(side<0 && station.thing?.solid && station.thing.h>1.5?9:0);
    if(score<cost){cost=score;best=node;}
  }
  return best;
}

// Convert a point on the model's face to the same room axes roomProps draws.
function workPoint(station,action,actor,view){
  const thing=station.thing,[fa,fb]=station.face,at=floorAt(view,actor);
  const side=(at.a-station.a)*fa+(at.b-station.b)*fb>=0?1:-1;
  const width=fb?thing.w:thing.d,depth=station.depth;
  let u=0,v=side*Math.max(0,depth/2-.095),y=station.y;
  if(station.wareAt){
    v=(station.wareAt.a-station.a)*fa+(station.wareAt.b-station.b)*fb;
  }
  if(station.kind==='pass' && view.plan.kitchen?.pickup){
    const pass=passOf(view);
    const held=actor.serviceOwner?.portion;
    const slot=held?.handed?held.index:pass.slots.findIndex(s=>typeof s==='number');
    if(slot>=0)return {...pass.pickup[slot],y,face:[fa*side,fb*side]};
  }
  if(station.portion)return {a:station.portion.a,b:station.portion.b,y:station.portion.base,face:station.face};
  if(thing.shape==='espresso'){
    const group=-width*.13-width*.65*.23;
    if(action==='dose'){u=width*.365;v=.079;}
    else if(['lock','extract'].includes(action)){u=group;v=depth*.19;}
    else if(['steam','steamFoam'].includes(action)){u=-width*.13-width*.65*.36;v=depth*.35+.044;}
    else {u=width/2+.064;v=depth*.32;}
    y=thing.y;
  }else if(thing.shape==='gelatoWell' && action==='scoop'){
    // Offset the stance so the working pans are both within reach of
    // the right hand, even on the opposite face of a corner building.
    const {nz,tx,nx,tz,skew=0}=view.plan;
    const across=Math.sign(nz*tx-nx*tz);
    u=side*(.099*across+(fa?skew*.285:0));
    v=side*.176;
  }else if(thing.shape==='teaSealer'){
    u=action==='seal'?0:width*.256;
    v=action==='seal'?.128:.207;
    y=thing.y+(action==='seal'?.059:0);
  }else if(thing.shape==='teaWhisk'){
    u=0;v=.152;y=thing.y;
  }else if(thing.counter==='pastry' && station.kind==='board'){
    // Leave enough room for the cutting board on the staff side of the case.
    v=side*(depth/2-.167);
  }else if(thing.shape==='flatTop'){
    // The last 115 mm are the grease trough and knobs. Centre the
    // cooking footprint on the iron, including on the narrow grill.
    v=side*Math.max(0,depth/2-.268);
    y=thing.y+thing.h+(thing.more?.char?.001:.003);
  }else if(thing.shape==='sushiStation'){
    v=.031*side;
  }else if(thing.shape==='draftTaps'){
    u=['tap','topOff','settle'].includes(action)?0:width/2+.12;
    v=.06;y=thing.y;
  }else if(thing.more?.chute){
    const c=thing.more.chute;
    if(action==='juice'){
      // The pusher finishes 94 mm below its grip. Start it just inside
      // the lip and let the hand push down from there over the stroke.
      u=c.u;v=c.v;y=thing.y+c.lip+.094-.248-.012;
    }else{
      // Lift the glass and pitcher clear of the rim, on the staff side
      // of the press. Keep the same stance and heading on a skewed lot.
      const pull=side*c.pour;
      u=c.u-pull*(view.plan.skew||0);v=c.v+pull;y=thing.y+.118;
    }
  }else if(thing.shape==='blenders' && action==='blend'){
    u=-width*.22;v=0;y=thing.y;
  }
  return {a:station.a+fb*u+fa*v,b:station.b-fa*u+fb*v,y,face:[fa*side,fb*side]};
}

const fillShare={milkArt:2,milkPour:2,pour:2,bottlePour:1,winePour:1,dispense:1,extract:.5,
  strain:1,tap:3,topOff:1,ladle:1};
// A mixer or a shaker is a separate vessel. Only transfers into the serving
// glass contribute to its level, which survives tool changes and garnishing.
function fillWeight(step,action){
  if(step.at==='range' || action==='extract' && step.at!=='espresso')return 0;
  return fillShare[action]||0;
}
function startWork(v,worker,station,step,action,duration,phase,item,level=[0,1]){
  const clip=CLIP[action]||'reach';
  const spot=station && workPoint(station,action,worker,v.view);
  if(v.pie && step.at==='pass' && station?.thing.sliceCounter){
    spot.a=station.a-.111;
    spot.b=station.b-.057;
  }
  const task=pause(worker,phase,duration,spot,clip);
  if(!spot || gap(floorAt(v.view,worker),spot)>.87){
    if(v.pie)leavePeel(v,false);
    return task;
  }
  const [x,z]=roomPoint(v.view.plan,spot.a,spot.b);
  const ware=step.ware??WARE[step.at],cup=servingFor(item,true);
  const preparingDrink=!!drinkStyle(typeof item==='string'?item:item?.preparation||item?.name);
  const work={task,duration,action,x,z,y:(v.view.floor||0)+spot.y,ware,cup:cup==='drink-boba'?'drink-boba-open':preparingDrink?cup:'cup',
    level,drink:preparingDrink,pack:preparingDrink && /soda-can|soda-bottle|water|ginger-beer|soju|drink-wine$/.test(cup)?cup:null,station:station.thing.shape};
  if(action==='juice' && station.thing.more?.chute)work.chute=true;
  worker.preparation=work;v.preparing=worker;
  if(v.pie && (step.at==='case'||step.at==='oven'||step.at==='pass')){
    work.stage=step.at;work.slice=v.pie.slice;
    return task;
  }
  // Cups in a worker's hand and machine fittings already supply their vessel.
  const frozen=action==='scoop' && station.thing.shape==='gelatoWell' && dishStyle(item?.preparation||item?.name||item);
  if(['cone','italian-ice','ice-cream-cup','sundae'].includes(frozen)){
    // A cone and Italian ice have two named recipe steps but one continuous
    // hand movement. The scoop and receiver replace the static cookware.
    work.frozen=frozen;
    work.pans=station.thing.more.pans.filter(p=>p.flavor).map(p=>{
      const [x,z]=roomPoint(v.view.plan,p.a,p.b);
      return {x,z};
    });
  }else if(action==='seal' && station.thing.shape==='teaSealer'){
    v.ware=spot;
    work.mesh=v.view.group?.userData.cookAt?.(spot,'filmPress',foodTone(item));
  }else if(ware && (!preparingDrink || ['pot','bowl'].includes(ware)) && !(ware==='cup' && work.pack)){
    v.ware=spot;
    work.mesh=v.view.group?.userData.cookAt?.(spot,ware,step.tone??foodTone(item),{action,item,at:step.at,style:dishStyle(item?.preparation||item?.name),closing:step.actions?.includes('place')});
  }
  return task;
}
function leavePeel(v,sold){
  const {worker,slice}=v.pie;
  if(sold)slice.serve();else slice.restore();
  worker.peel=null;v.pie=null;
}
export function clearWare(v,advance=false){
  if(v.pie){
    if(!advance)leavePeel(v,false);
    else if(v.preparing?.preparation?.stage==='pass')leavePeel(v,true);
    else if(v.preparing?.preparation?.slice){
      // Maintain the two-hand grip through the walk to the deck and pass.
      v.pie.worker.peel={slice:v.pie.slice,stage:'carry',action:'peel',task:{time:.5},duration:1};
    }
  }
  if(v.preparing && v.preparing.preparation?.task===v.prepTask)v.preparing.preparation=null;
  v.preparing=null;v.prepTask=null;
  if(v.ware)v.view.group?.userData.cookAt?.(v.ware,null);
  v.ware=null;
}
const voice=actor=>actor.spot?.role==='cook' || actor.spot?.role==='deliCook' || actor.spot?.role==='prep' ? 'Chef' : actor.spot?.role==='server' ? 'Server' : 'Counter';

/** Walk once to each working position. Compound recipe steps have time for
 * distinct grips, including setting a vessel down to change implements. */
export function* workSteps(v,worker,item,{kinds=null,label=voice(worker)}={}) {
  const steps=recipeFor(item,v.room.place.kind)||[];
  if(steps.length)v.view.group?.userData.prepareServing?.(servingFor(item,true));
  const total=steps.reduce((n,step)=>n+step.actions.reduce((sum,act)=>sum+fillWeight(step,act),0),0)||1;
  let last=null,volume=0;
  const frozen=v.room?.finish?.ice && steps.filter(step=>step.at==='scoop' && step.actions.includes('scoop'));
  const duration=frozen?frozen.reduce((sum,step)=>sum+step.secs,0):0;
  let elapsed=0;
  for(const step of steps){
    if(kinds && !kinds.includes(step.at))continue;
    let station=stationOf(v.view,step.at)||stationOf(v.view,'board')||stationOf(v.view,'pass');
    if(step.at==='case' && v.room.finish?.pizza && isSliceServing(dishStyle(item.name))){
      const slice=v.view.group?.userData.sliceOrder?.(item.name);
      if(slice){
        v.pie={worker,slice};
        const t=slice.tray;
        station={kind:'case',thing:t,a:t.a,b:t.b,depth:t.w,y:slice.base,face:t.face,portion:slice};
      }
    }
    const phase=label+' · '+step.say;
    for(const action of step.actions){
      if(station){
        const spot=workPoint(station,action,worker,v.view);
        const [fa,fb]=spot.face;
        // Centre the worker in the lane. Keep space between the apron and
        // the handle when the blade extends through the oven opening.
        const chute=station.thing.more?.chute;
        const cold=chute || station.thing.shape==='gelatoWell' && action==='scoop';
        const surface=station.thing.shape==='flatTop'||station.thing.counter==='pastry' && step.at==='board';
        const reach=surface?(station.thing.shape==='flatTop'?.579:.492):chute ? .424-(action==='juice'?0:chute.pour):cold?.51:
          v.pie && step.at==='oven'?.59:v.pie && step.at==='case'?.666:.39;
        const desired={a:spot.a+fa*reach,b:spot.b+fb*reach};
        if(cold||surface)desired.a-=fb*(v.room.skew||0)*reach;
        const aisle=shopAisle(v.view),node=aisle.nearest(desired);
        const mark=(v.pie||cold||surface) && aisle.clear(desired,desired,cold?.24:.28)?desired:node;
        const stand=mark && gap(mark,desired)<.32 && aisle.route(floorAt(v.view,worker),mark)?mark:standAt(v.view,station,worker);
        if(stand && gap(floorAt(v.view,worker),stand)>(cold||surface?.035:.16)){
          yield walking(worker,v.pie||cold||surface?{...stand,reach:true}:stand,phase);
        }
        last=station;
      }
      v.cooking=step;
      const before=volume;volume+=fillWeight(step,action)/total;
      const time=step.secs/step.actions.length;
      v.prepTask=startWork(v,worker,station,step,action,time,phase,item,[before,volume]);
      if(duration && v.preparing?.preparation?.frozen){
        v.preparing.preparation.scoopTime={elapsed,duration};
        elapsed+=time;
      }
      yield v.prepTask;
      clearWare(v,true);v.cooking=null;
    }
  }
  if(v.pie)leavePeel(v,false);
  return last;
}
/** Whether an item is made behind the counter by whoever serves (a drink, a pastry from the case) and not on the line. */
export function frontOfHouse(item,kind) {
  const steps=recipeFor(item,kind);
  return Boolean(steps?.length) && steps.every(step=>FRONT_OF_HOUSE.includes(step.at) || step.at==='pass');
}

/** Where finished plates wait for a server: { support, approach }. */
export function passOf(view) {
  if(view.pass!==undefined)return view.pass;
  const room=view.plan, planned=room.kitchen?.pass;
  if(planned)return view.pass=planned;
  const station=stationOf(view,'pass'), mark=station||room.things.find(t=>t.shape==='pizza')||stationOf(view,'range')||stationOf(view,'oven');
  if(!mark)return view.pass=null;
  const counter=t=>t.solid && t.y===0 && t.shape!=='table' && (t.shape==='passShelf' || t.shape==='packingBench' || t.h>.73 && t.h<1.3);
  const surfaces=room.things.filter(counter);
  const support=(station?.thing && counter(station.thing) && station.thing) || surfaces.find(t=>Math.abs(t.a-mark.a)<=t.w/2 && Math.abs(t.b-mark.b)<=t.d/2) ||
    surfaces.sort((s,t)=>gap(s,mark)-gap(t,mark))[0];
  if(!support)return view.pass=null;
  if(room.kitchen?.pickup){
    const pickup=room.kitchen.pickup;
    return view.pass={support,slots:pickup.map((_,i)=>i),pickup,mark,top:station.top};
  }
  const long=Math.max(support.w,support.d), run=Math.min(long,1.5);
  const slots=Array.from({length:Math.max(1,Math.min(3,Math.floor(run/.4)))},(_,i)=>i);
  // Plates go down around the marked spot of a long counter, not all along it.
  const centre=station?.thing===support?{a:station.a,b:station.b}:{a:support.a,b:support.b};
  return view.pass={support,slots,mark,run,centre,top:station?.thing===support && station.top ? station.top : TOP[support.shape] ?? support.h};
}
/** Set a finished dish on the pass, or take it off again. */
export function plateUp(v,item,drink=false) {
  const pass=passOf(v.view);
  if(!pass)return null;
  const {support,slots,run,centre,top}=pass, index=slots.findIndex(slot=>typeof slot==='number');
  if(index<0)return null;
  const wide=support.w>=support.d;
  let spot=pass.pickup?.[index];
  if(!spot){
    const t=((index+.5)/slots.length-.5)*.8*run, long=wide?support.w:support.d, mid=wide?support.a:support.b;
    const at=Math.max(mid-long/2+.2,Math.min(mid+long/2-.2,(wide?centre.a:centre.b)+t));
    spot=wide?{a:at,b:centre.b}:{a:centre.a,b:at};
  }
  const portion=slots[index]={...spot,y:drink?top:0,h:top,index,drink,temporary:drink};
  if(drink)v.view.group?.userData.drinkAt?.(portion,'mug',true,item);
  else v.view.group?.userData.mealAt?.(portion,true,item);
  return portion;
}
export function clearPlate(v,portion) {
  if(!portion)return;
  const pass=passOf(v.view);
  if(pass?.slots[portion.index]!==portion)return;
  pass.slots[portion.index]=portion.index;
  if(portion.handed)return;
  if(portion.drink)v.view.group?.userData.drinkAt?.(portion,'mug',false);
  else v.view.group?.userData.mealAt?.(portion,false);
}
/** Where a server stands to lift a plate off the pass. */
export function passApproach(view,portion,actor) {
  const pass=passOf(view);
  if(!pass)return null;
  if(pass.serverSide)return pass.serverSide;
  const {support}=pass, aisle=shopAisle(view);
  // Whichever open side of the pass they can walk to.
  const sides=[[0,-1],[0,1],[1,0],[-1,0]].map(([da,db])=>({a:(portion?.a??support.a)*(da?0:1)+(da?support.a+da*(support.w/2+.44):0),
    b:(portion?.b??support.b)*(db?0:1)+(db?support.b+db*(support.d/2+.44):0)}));
  let best=null, cost=Infinity;
  for(const point of sides){
    const node=aisle.nearest(point);
    if(!node || gap(node,point)>.6 || !aisle.route(floorAt(view,actor),node))continue;
    const score=gap(node,actor.spot||node)+gap(node,point);
    if(score<cost){cost=score;best=node;}
  }
  return best;
}

/**
 * The kitchen's part of a ticket: a cook takes it, makes the dish at the
 * stations its recipe names and sets it on the pass. Returns the portion
 * waiting there (null where the room has no pass and the cook still holds it).
 */
export function* cookDish(v,item,{onFire,role='cook'}={}) {
  const cook=yield* ask(v,role);
  if(!cook)return null;
  onFire?.(cook);
  yield* workSteps(v,cook,item);
  const portion=plateUp(v,item);
  if(!portion)return {held:cook};
  done(v);
  return portion;
}

// Between tickets a cook keeps the kitchen going: stock, prep, a clean griddle.
const CHORES=[
  ['board','board','Chopping onions for the line',5.5,'#e9e2c4','chop'],['range','pot','Stirring the stockpot',5,'#b98a4a','stir'],
  ['flat','griddle','Scraping down the flat-top',4,null,'scrape'],['board','board','Portioning for service',5,'#c9785a','slice'],
  ['steam','ladle','Topping up the steam table',4,'#b87940','ladle'],['cold','bowl','Restocking the cold station',4,'#7fa860','place'],
  ['oven','tray','Checking what is in the oven',3.5,'#d9a45a','tray'],['wok','wok','Seasoning the wok',4,null,'stir'],
  ['fry','basket','Skimming the fryer',3.5,null,'scoop'],['sushi','board','Slicing fish for the case',5,'#e98a6a','slice'],
  ['spit','board','Shaving the spit',4,'#8a4a2a','carve'],['board','bowl','Mixing a batch',5,'#e9dcb4','stir'],
];
/** Idle cooks do the work a kitchen never runs out of. They drop it the moment a ticket comes in. */
export function stepKitchenChores(view,dt) {
  if(!dt || view.closed || view.handoff)return;
  for(const actor of view.actors){
    const role=actor.spot?.role;
    if(role!=='cook' && role!=='deliCook' && role!=='prep')continue;
    const chore=actor.chore;
    if(actor.serviceOwner || actor.requests?.length || actor.escape || actor.gone || actor.dead){
      if(chore){clearWare(chore);actor.chore=null;}
      continue;
    }
    if(actor.returning || actor.reaction)continue;
    if(!chore){
      actor.rest=(actor.rest??1+view.random()*4)-dt;
      if(actor.rest>0)continue;
      // Only on the equipment the job is really done at: nobody seasons a wok on a pizza oven.
      const jobs=CHORES.filter(([kind])=>{const shape=stationOf(view,kind)?.thing?.shape, at=EQUIPMENT[kind].indexOf(shape);return at>=0 && at<(kind==='board'||kind==='cold'?4:kind==='range'||kind==='steam'?3:2);});
      if(!jobs.length){actor.rest=30;continue;}
      const [kind,ware,phase,time,tone,action]=jobs[Math.floor(view.random()*jobs.length)], station=stationOf(view,kind);
      const stand=standAt(view,station,actor);
      if(!stand){actor.rest=6;continue;}
      actor.chore={view,station,kind,ware,tone,phase,time,action,clip:CLIP[action]||'reach',trip:walking(actor,stand,phase)};
      continue;
    }
    if(chore.trip){
      if(!reached({view},chore.trip,dt))continue;
      chore.trip=null;
      chore.prepTask=startWork(chore,actor,chore.station,{at:chore.kind,ware:chore.ware,tone:chore.tone},chore.action,chore.time,chore.phase,null);
    }
    const at=floorAt(view,actor);
    if(gap(at,chore.station)>.05)facePoint(view,actor,chore.station);
    actor.clip=chore.clip;actor.stride=0;actor.time=(actor.time||0)+dt;
    chore.time-=dt;chore.prepTask.time=chore.time;
    if(chore.time<=0){
      clearWare(chore);actor.chore=null;actor.clip=null;actor.rest=2+view.random()*5;
      if(gap(at,actor.spot)>.6)actor.returning=true;
    }
  }
}
