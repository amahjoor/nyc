import { punMode } from './business-puns.js';
import { placeRecords, indexPlaceRecords } from './local-search.js';
import { createPlaceLayer } from './map-places.js';

function request(worker,chunk,timeout){
  return new Promise(resolve=>{
    const fail=event=>{
      event?.preventDefault?.();
      clearTimeout(timer);
      resolve(null);
    };
    const timer=setTimeout(fail,timeout);
    worker.onerror=worker.onmessageerror=fail;
    worker.onmessage=({data})=>{
      if(!Array.isArray(data)||data.length!==chunk.places.length)return fail();
      clearTimeout(timer);
      resolve(data);
    };
    try{worker.postMessage(chunk);}catch{fail();}
  });
}

function yieldStreet(){
  if(typeof window==='undefined')return;
  return globalThis.scheduler?.yield?.() ?? new Promise(resolve=>setTimeout(resolve,0));
}

// Send bounded batches in register order. A single huge structured clone
// would still stop the street while the browser unpacked the results.
// Nothing becomes searchable until all map cells and recovery sites agree.
export async function buildCityDirectory({kinds,places},{
  start=()=>new Worker(new URL('./city-directory-worker.js',import.meta.url),{type:'module',name:'NYC place names'}),
  timeout=8000,usePuns=punMode,yieldTask=yieldStreet
}={}){
  const layer=createPlaceLayer(),records=[],pizzerias=[];
  function add(batch){
    for(const record of batch){
      records.push(record);
      layer.addRecord(record);
      if(record.kind==='Pizza'){
        const {name,x,z}=record;
        pizzerias.push({name,x,z});
      }
    }
  }

  let worker;
  try{worker=start();}catch{}
  try{
    while(worker && records.length<places.length){
      const chunk={kinds,usePuns,places:places.slice(records.length,records.length+512)};
      const rows=await request(worker,chunk,timeout);
      if(!rows)break;
      add(rows);
    }
  }finally{worker?.terminate();}

  // A blocked worker or failed import falls back to small main-thread
  // slices. Keep all completed batches, including their search order.
  let until=performance.now()+4;
  while(records.length<places.length){
    add(placeRecords({kinds,places:places.slice(records.length,records.length+64)},usePuns));
    if(performance.now()>=until){await yieldTask();until=performance.now()+4;}
  }
  return {layer,index:indexPlaceRecords(records),pizzerias};
}
