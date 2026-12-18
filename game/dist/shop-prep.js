import {prepareCore} from './core-showroom.js';
import { fitDetails,shopDetails } from './shop-detail.js';
import { packMesh,unpackMesh } from './mesh-transfer.js';

export function fixtureInBatch(t) {
  // The live register, pickup and storefront panes have separate draws.
  return t.shape!=='register' && !t.more?.pickup && !t.glass && t.shape!=='tellerPane';
}

const layers=['wood','glass','hot'];

// Each window is built with the room floor at zero, then the whole group
// follows the measured pavement. Keep fixture indices in the original plan.
export function prepareFurnishings(plan){
  if(plan.core)return prepareCore(plan);
  const detail=shopDetails(plan,0),handled=[];
  for(const [i,t] of plan.things.entries()){
    if(fixtureInBatch(t) && detail.draw(t))handled.push(i);
  }
  const stock=detail.parts(),transfer=new Set();
  for(const layer of layers){
    const g=stock[layer];
    if(!g)continue;
    g.computeVertexNormals();
    stock[layer]=packMesh(g,transfer);
  }
  return {result:{stock,handled},transfer:[...transfer]};
}

export function unpackFurnishings(plan,{stock,handled}){
  const parts={...stock};
  for(const layer of layers)if(stock[layer])parts[layer]=unpackMesh(stock[layer]);
  const batch=new Set(handled.map(i=>plan.things[i]));
  return {
    blend:stock.blend,
    draw:t=>batch.has(t),
    mesh(mask){return fitDetails(this,parts,plan,0,mask);},
  };
}

// A single job and a single result bound memory in motion. A new plan for
// the same address cannot reuse stale counters or positions. Direct entry
// can always build locally, including on browsers without module workers.
export function shopWorkshop(
  start=()=>new Worker(new URL('./shop-worker.js',import.meta.url),{type:'module',name:'Shop furniture'}),
  now=()=>performance.now(),
){
  let worker,pending,done,started,disabled=false;
  function stop(){
    disabled=true;
    worker?.terminate();
    worker=null;
    pending=done=null;
  }
  function receive({data}){
    if(disabled)return;
    if(!data || !pending)return stop();
    done={plan:pending,data};
    pending=null;
  }
  function warm(){
    if(disabled || worker)return;
    try{
      worker=start();
      worker.onmessage=receive;
      worker.onerror=worker.onmessageerror=stop;
    }catch{stop();}
  }
  function ready(plan){
    if(disabled || done?.plan===plan)return true;
    if(pending){
      if(now()-started>5000)stop();
      return disabled;
    }
    done=null;
    warm();
    if(disabled)return true;
    try{
      pending=plan;
      started=now();
      worker.postMessage(plan);
    }catch{
      stop();
    }
    return disabled;
  }
  function take(plan){
    if(done?.plan!==plan)return null;
    const {data}=done;
    done=null;
    return plan.core?data:unpackFurnishings(plan,data);
  }
  return {warm,ready,take,dispose:stop};
}
