import {railPath,raisedStation} from './subway-space.js';

const CELL=128,MAX_SPAN=18;

// The same tracks appear in both directions, in short turns and in
// expresses. Lay the shorter runs first and skip a longer service if the
// local tracks already connect its endpoints along a comparable distance.
function linked(graph,start,end,limit){
  const queue=[start],dist=new Map([[start,0]]);
  for(let i=0;i<queue.length;i++){
    const at=queue[i];
    for(const [next,length] of graph.get(at)||[]){
      const d=dist.get(at)+length;
      if(d>limit || d>=(dist.get(next)??Infinity))continue;
      if(next===end)return true;
      dist.set(next,d);queue.push(next);
    }
  }
  return false;
}

export function elevatedLinks(data){
  const pairs=new Map(),graph=new Map(),links=[];
  for(const p of data?.patterns||[]){
    for(let i=0;i<p.stops.length-1;i++){
      const s=p.stops[i],e=p.stops[i+1];
      const a=data.platforms[s],b=data.platforms[e];
      if(!raisedStation(a.structure) || !raisedStation(b.structure))continue;
      const key=s<e?s+'/'+e:e+'/'+s;
      if(pairs.has(key))continue;
      const flat=data.tracks?.[p.tracks?.[i]];
      if(!flat || flat.length<4)continue;
      const path=railPath(flat,a,b);
      if(path.length>0)pairs.set(key,{a,b,path});
    }
  }
  const join=(a,b,length)=>{
    if(!graph.has(a))graph.set(a,[]);
    graph.get(a).push([b,length]);
  };
  for(const link of [...pairs.values()].sort((u,v)=>u.path.length-v.path.length)){
    const {a,b,path:{length}}=link;
    if(linked(graph,a,b,length*1.08+12))continue;
    links.push(link);
    join(a,b,length);join(b,a,length);
  }
  return links;
}

// Lay out the horizontal spans once. The renderer samples the terrain
// only for nearby links so the height follows streamed survey updates.
export function elevatedIndex(links){
  const grid=new Map(),served=new Set();
  for(const link of links){
    const {a,b,path}=link;
    served.add(a);served.add(b);
    const n=Math.ceil(path.length/MAX_SPAN);
    let left=path.at(0);
    for(let i=0;i<n;i++){
      const right=path.at(path.length*(i+1)/n);
      const x=(left.x+right.x)/2,z=(left.z+right.z)/2;
      const key=Math.floor(x/CELL)+','+Math.floor(z/CELL);
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push({x,z,left,right,link,start:i/n,end:(i+1)/n});
      left=right;
    }
  }
  function nearby(x,z,radius){
    const list=[];
    for(let u=Math.floor((x-radius)/CELL);u<=Math.floor((x+radius)/CELL);u++){
      for(let v=Math.floor((z-radius)/CELL);v<=Math.floor((z+radius)/CELL);v++){
        const bucket=grid.get(u+','+v);
        if(bucket)for(const s of bucket)if((s.x-x)**2+(s.z-z)**2<radius*radius)list.push(s);
      }
    }
    return list;
  }
  return {nearby,served};
}
