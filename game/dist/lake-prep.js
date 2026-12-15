import {packMesh,unpackMesh} from './mesh-transfer.js';

// Keep the original shoreline polygons on the game thread for contact
// queries. The worker returns only their bounds and the draw buffers.
export function packLakes(water,{features,tiles}){
  const valid=new Map(features.map(f=>[f.polygon,f.bounds]));
  const bounds=water.map(f=>valid.get(f.polygon));
  const transfer=new Set();
  const surfaces=tiles.map(g=>({mesh:packMesh(g,transfer),sourceIds:g.userData.sourceIds}));
  return {result:{bounds,surfaces},transfer:[...transfer]};
}

function unpackLakes(water,{bounds,surfaces}){
  if(bounds?.length!==water.length || !Array.isArray(surfaces))return null;
  const features=[];
  for(let i=0;i<water.length;i++)if(bounds[i])features.push({...water[i],bounds:bounds[i]});
  const tiles=surfaces.map(({mesh,sourceIds})=>{
    const geometry=unpackMesh(mesh);
    geometry.userData.sourceIds=sourceIds;
    return geometry;
  });
  return {features,tiles};
}

// One short-lived worker per citywide load. Small regional surveys stay
// local. A blocked worker, timeout or bad transfer uses the same local
// triangulator. An aborted request must never attach a late result.
export function prepareLakes(water,terrain,signal,
  start=()=>new Worker(new URL('./lake-worker.js',import.meta.url),{type:'module',name:'Surveyed lakes'}),
  timeout=7000){
  return new Promise(resolve=>{
    let worker,timer,closed=false;
    function finish(value){
      if(closed)return;
      closed=true;
      clearTimeout(timer);
      signal.removeEventListener('abort',cancel);
      worker?.terminate();
      resolve(value);
    }
    function cancel(){finish(null);}
    if(signal.aborted)return cancel();
    try{
      worker=start();
      worker.onmessage=({data})=>{
        if(closed)return;
        try{finish(unpackLakes(water,data));}
        catch{cancel();}
      };
      worker.onmessageerror=cancel;
      worker.onerror=event=>{event.preventDefault?.();cancel();};
      signal.addEventListener('abort',cancel,{once:true});
      timer=setTimeout(cancel,timeout);
      // Cloning a hundred thousand coordinate pairs takes several frames.
      // Send a compact string and a copy of the contiguous elevation grid.
      const {bounds,width,height,frame,dx,dz,renderedHeights}=terrain;
      worker.postMessage({source:JSON.stringify(water),grid:{bounds,width,height,frame,dx,dz,renderedHeights}});
    }catch{cancel();}
  });
}
