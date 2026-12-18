// A serving by its key, as one mesh: `plate-<dish>`, `drink-<drink>`, or the
// house `cup` and `mug` of coffee, with a suffix for the amount left.
import { BufferAttribute,BufferGeometry,Box3,Sphere } from './vendor/three.module.min.js';
import {biteModel,biteGeometry,isBite} from './bite-models.js';
import { kitchen,bake } from './food-kit.js';
import { dishes } from './food-dishes.js';
import { drink,drinkIds } from './food-drinks.js';
import { portionBase,portionLevel,portionKey,isSliceServing,liftFromPlate } from './food-catalog.js';

const cache=new Map(),poured=new Set(drinkIds);
const dishOf=base=>base?.startsWith('plate-')?base.slice(6).replace(/^(togo|hand)-/,''):null;
const drinkOf=base=>base==='cup'||base==='mug'?base:base?.startsWith('drink-')?base.slice(6).replace(/^(togo|hand)-/,''):null;
export function isServing(key){
  const base=portionBase(key),pour=drinkOf(base);
  return Boolean(isBite(key) || dishes[dishOf(base)] || pour && (pour==='cup' || pour==='mug' || poured.has(pour)));
}
// A slice shop uses the same paper plate for both orders, including the leftovers.
function sharedKey(key){
  if(!key.startsWith('plate-togo-'))return key;
  const dish=dishOf(portionBase(key));
  return isSliceServing(dish)?portionKey('plate-'+dish,portionLevel(key)):key;
}
export function servingGeometry(key){
  key=sharedKey(key);
  if(!cache.has(key))cache.set(key,makeServing(key));
  return cache.get(key);
}

// Animation can start while a worker is still building the visible dish.
// Never cook the same meal synchronously just to measure the rim.
export function readyServing(key){
  return cache.get(sharedKey(key));
}
export function dishRadius(key){
  return readyServing(key)?.userData.dishRadius;
}

export function makeServing(key){
  if(isBite(key))return biteGeometry(key);
  const base=portionBase(key),level=portionLevel(key),dish=dishOf(base);
  const takeaway=base.startsWith('plate-togo-');
  // A cup leaving its saucer keeps the very same ice and cocoa.
  const seed=dish?'plate-'+dish:base.replace(/^drink-(hand|togo)-/,'drink-');
  const bench=kitchen(seed,level>0?2:0,level/2);
  if(dish){
    if(!dishes[dish])throw Error('Missing dish geometry: '+dish);
    bench.takeaway=takeaway;
    bench.inHand=base.startsWith('plate-hand-');
    dishes[dish](bench);
    // At a table the plate is a separate prop while a pastry is lifted to the mouth.
    if(base.startsWith('plate-hand-'))bench.parts=bench.parts.filter(part=>!part.ware);
  }else {
    bench.inHand=base.startsWith('drink-hand-');
    bench.takeaway=base.startsWith('drink-togo-');
    drink(bench,drinkOf(base));
  }
  const model=bake(bench,{progressive:Boolean(dish)});
  // The fingers slide out under the bottom 2.5 cm of the dish. Ignore a
  // flared soup bowl's upper lip, garnish and any cutlery laid across it.
  if(dish){
    const ware=bench.parts.find(p=>p.ware && p.bottom<.31);
    if(ware){
      let r2=0;
      const {pos}=ware;
      for(let i=0;i<pos.length;i+=3){
        if(pos[i+1]<=2.5)r2=Math.max(r2,pos[i]**2+pos[i+2]**2);
      }
      model.userData.dishRadius=Math.sqrt(r2)*.01;
    }
  }
  if(bench.resting)model.userData.resting=bench.resting;
  // The rim and carrying loop can be much higher than the last mouthful.
  // Sample just off centre, where utensils touch down, in the same height
  // field that keeps the garnish on the noodles. The bench is in cm.
  if(dish && level){
    const depth=bench.top(1.9,2.2)+bench.top(-1.9,2.2)+bench.top(1.9,-2.2)+bench.top(-1.9,-2.2);
    model.userData.foodHeight=depth*.0025;
  }
  return model;
}

// Visible diners ask once per frame until their order is ready. Keep
// only one order in flight, so walking away cancels the rest of the line.
// Shop and player code can still request a serving synchronously.
export function servingLine(start=()=>new Worker(new URL('./serving-worker.js',import.meta.url),{type:'module',name:'Dishes'})){
  let worker,pending,disabled=false;
  const orders=new Set();
  function stop(){
    disabled=true;
    orders.clear();
    worker?.terminate();
    worker=null;
    pending=null;
  }
  function receive({data}){
    if(data.key!==pending)return stop();
    pending=null;
    // Most requests are transient (a customer in view). A served meal
    // has a known next prop even before the hand starts to rise.
    for(const next of orders){
      orders.delete(next);
      if(!ready(next))break;
    }
    if(cache.has(data.key))return;
    const mesh=new BufferGeometry();
    for(const [name,values,size] of data.attributes)
      mesh.setAttribute(name,new BufferAttribute(values,size));
    Object.assign(mesh.userData,data.service);
    const {min,max,center,radius}=data;
    mesh.boundingBox=new Box3();
    mesh.boundingBox.min.fromArray(min);mesh.boundingBox.max.fromArray(max);
    mesh.boundingSphere=new Sphere();
    mesh.boundingSphere.center.fromArray(center);mesh.boundingSphere.radius=radius;
    cache.set(data.key,mesh);
  }
  function ready(key,ordered=false){
    key=sharedKey(key);
    if(cache.has(key) || disabled)return true;
    if(pending){
      if(ordered && pending!==key)orders.add(key);
      return false;
    }
    try{
      if(!worker){
        worker=start();
        worker.onerror=worker.onmessageerror=stop;
        worker.onmessage=receive;
      }
      pending=key;
      worker.postMessage(key);
    }catch{
      // Module workers are unavailable in some embedded browsers.
      stop();
    }
    return disabled;
  }
  return ready;
}
export const servingReady=servingLine();

export function prepareBite(serving,ready=servingReady){
  const dish=dishOf(portionBase(serving));
  if(liftFromPlate(dish)){
    // Separate the food from the plate while the guest is deciding.
    // The first active frame needs both the crust and the empty plate.
    ready(portionKey('plate-hand-'+dish,portionLevel(serving)),true);
    ready(portionKey('plate-'+dish,0),true);
    return;
  }
  const key=biteModel(dish);
  if(key)ready(key,true);
}

// Only queue the next visible portion. Taking one bite also needs a
// version resting on the plate. Continuing a meal skips that extra bake.
export function prepareRemainder(base,level,putDown,ready=servingReady){
  if(level<=0)return;
  ready(portionKey(base,level),true);
  if(putDown)ready(portionKey('plate-'+base.slice(11),level),true);
}
