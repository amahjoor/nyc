import {tiles,species} from './tree-census/index.js';

// Neighbouring streets share a small tile. A player crossing a cell boundary
// can cancel the first cell while the next one is waiting for the very same
// file. Keep the transfer independent of any individual cell's lifetime.
export function treeCensus(fetcher){
  const pending=new Map();
  async function load(tile){
    const response=await fetcher('./tree-census/'+tile+'.bin');
    if(!response.ok)throw Error('Tree tile unavailable');
    const data=new DataView(await response.arrayBuffer());
    if(data.getUint32(0,true)!==260 || data.getUint32(256,true)!==data.byteLength)throw Error('Incomplete tree tile');
    return data;
  }
  return async (key,signal)=>{
    const [x,z]=key.split(',').map(Number);
    const i=Math.floor(x/8),j=Math.floor(z/8),tile=i+'_'+j;
    if(!tiles.has(tile))return null;
    signal?.throwIfAborted?.();
    if(!pending.has(tile)){
      const request=load(tile).catch(error=>{
        if(pending.get(tile)===request)pending.delete(tile);
        throw error;
      });
      pending.set(tile,request);
      if(pending.size>8)pending.delete(pending.keys().next().value);
    }
    const data=await pending.get(tile);
    signal?.throwIfAborted?.();
    const at=((z-j*8)*8+x-i*8)*4;
    const start=data.getUint32(at,true),end=data.getUint32(at+4,true);
    if(start<260 || end<start || end>data.byteLength || (end-start)%6)throw Error('Invalid tree range');
    const trees=[];
    for(let n=start;n<end;n+=6){
      trees.push({x:500*x+data.getUint16(n,true)*.01,z:500*z+data.getUint16(n+2,true)*.01,
        girth:Math.max(.08,Math.min(1.4,data.getUint8(n+4)*.0254)),species:species[data.getUint8(n+5)]});
    }
    return trees;
  };
}
