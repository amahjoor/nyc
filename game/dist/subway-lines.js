import {railPath,raisedStation,turnBetween,RAISED_LEVEL} from './subway-space.js';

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

function stationJoint(angle,platform){
  const offset=angle-platform;
  const t=Math.tan(offset);
  return Math.max(-.4,Math.min(.4,t));
}

// Space paired suspension rods along the straight spine. Both ends of
// the crossbar need steel overhead and neither rod can block a branch.
function hangers(points,heightAt,nearby){
  const ties=[],level=railLevels(heightAt);
  for(let i=1;i<points.length && points[i-1].along!=null;i++){
    const a=points[i-1],b=points[i];
    if(b.openL || b.openR)continue;
    const length=Math.hypot(b.x-a.x,b.z-a.z);
    if(length<.55)continue;
    const n=Math.ceil(length/4.7);
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,y=a.y+(b.y-a.y)*t;
      const {angle,width}=a;
      let h=0,best=1.48;
      for(const s of nearby(x,z,12)){
        if(Math.abs(Math.cos(s.angle-angle))<.936)continue;
        const dx=s.right.x-s.left.x,dz=s.right.z-s.left.z;
        const f=((x-s.left.x)*dx+(z-s.left.z)*dz)/(dx*dx+dz*dz);
        if(!(f>=0 && f<=1))continue;
        const d=Math.hypot(s.left.x+dx*f-x,s.left.z+dz*f-z);
        if(d>=best)continue;
        const r=s.start+f*(s.end-s.start);
        const rail=level(s.link.a)*(1-r)+level(s.link.b)*r;
        best=d;h=rail-y-1.49;
      }
      if(h>2.46 && h<6.1)ties.push({x,y,z,angle,width,h});
    }
  }
  return ties;
}

export function railLevels(heightAt){
  const levels=new Map();
  return platform=>{
    if(!levels.has(platform))levels.set(platform,heightAt(platform.x,platform.z)+RAISED_LEVEL);
    return levels.get(platform);
  };
}

// Lay out the horizontal spans once. The renderer samples the terrain
// only for nearby links so the height follows streamed survey updates.
export function elevatedIndex(links,platforms={}){
  const grid=new Map(),served=new Set(),ends=new Map();
  function mark(p,angle){
    const bit=Math.cos(angle-p.angle)>0?1:2;
    ends.set(p,(ends.get(p)||0)|bit);
    served.add(p);
  }
  function add(link){
    const {a,b,path}=link;
    const n=Math.ceil(path.length/MAX_SPAN);
    let left=path.at(0),last;
    for(let i=0;i<n;i++){
      const right=path.at(path.length*(i+1)/n);
      const x=(left.x+right.x)/2,z=(left.z+right.z)/2;
      const key=Math.floor(x/CELL)+','+Math.floor(z/CELL);
      if(!grid.has(key))grid.set(key,[]);
      const angle=Math.atan2(right.x-left.x,right.z-left.z);
      const span={x,z,left,right,link,start:i/n,end:(i+1)/n,angle,near:0,far:0};
      if(!i)mark(a,angle);
      if(!link.apron && i===n-1)mark(b,angle+Math.PI);
      if(last){
        span.near=Math.tan(turnBetween(last.angle,angle)*.5);
        last.far=-span.near;
      }else span.near=stationJoint(angle,a.angle);
      if(i===n-1)span.far=stationJoint(angle,b.angle);
      grid.get(key).push(span);
      left=right;last=span;
    }
  }
  for(const link of links)add(link);
  // The trip shapes stop at the platform centre. Complete the local bed
  // under a berthed train at terminals and at changes of structure. These
  // pieces have one elevation and never create an extra scheduled link.
  for(const p of new Set([...served,...Object.values(platforms).filter(p=>raisedStation(p.structure))])){
    const covered=ends.get(p)||0;
    for(const side of [1,-1]){
      if(covered&(side>0?1:2))continue;
      const x=Math.sin(p.angle)*side,z=Math.cos(p.angle)*side;
      const path={length:70,at:d=>({x:p.x+d*x,z:p.z+d*z})};
      add({a:p,b:p,path,apron:side});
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
  return {nearby,served,hangers:(points,heightAt)=>hangers(points,heightAt,nearby)};
}
