import {lanePoint} from './bike-lanes.js';
import {PARKED_FROM,PARKING_LANE} from './lanes.js';

export function cyclePoint(edge,d){
  const {lane,reverse}=edge,sign=reverse?-1:1;
  const p=lanePoint(lane,reverse?lane.length-d:d,lane.both?sign*lane.halfWidth*.52:0);
  return {...p,dx:p.dx*sign,dz:p.dz*sign};
}

// Wheel travel, braking and steering all measure the same curve. Using
// the raw cubic parameter as distance makes the rider lurch in a turn.
function cubic({a,b,arm,lead=arm},t){
  const u=1-t, x1=a.x+a.dx*lead,z1=a.z+a.dz*lead,x2=b.x-b.dx*arm,z2=b.z-b.dz*arm;
  const x=u*u*u*a.x+3*u*u*t*x1+3*u*t*t*x2+t*t*t*b.x;
  const z=u*u*u*a.z+3*u*u*t*z1+3*u*t*t*z2+t*t*t*b.z;
  const dx=u*u*(x1-a.x)+2*u*t*(x2-x1)+t*t*(b.x-x2);
  const dz=u*u*(z1-a.z)+2*u*t*(z2-z1)+t*t*(b.z-z2),norm=Math.hypot(dx,dz);
  return {x,z,dx:norm?dx/norm:b.dx,dz:norm?dz/norm:b.dz};
}

export function onCycleLink(link,d){
  if(d<=0)return link.a;
  if(d>=link.length)return link.b;
  const {lengths}=link;
  let lo=0,hi=lengths.length-1;
  while(hi-lo>1){
    const m=lo+hi>>1;
    if(lengths[m]<=d)lo=m;else hi=m;
  }
  return cubic(link,(lo+(d-lengths[lo])/(lengths[hi]-lengths[lo]))/(lengths.length-1));
}

function join(a,edge,r,ctx,heightAt,requireRoad=false,arrive=0,lead,clear){
  const b=cyclePoint(edge,arrive),gap=Math.hypot(b.x-a.x,b.z-a.z);
  const dot=a.dx*b.dx+a.dz*b.dz;
  const arm=gap*(dot<-.94?.66:.42);
  const lengths=[0],link={a,b,arm,lead,lengths,d:0,edge,arrive,start:r.edge.lane.length};
  let prev=a,length=0,unknown=0;
  const n=Math.max(12,Math.ceil(clear?(gap+lead)/.27:gap/.39));
  for(let i=1;i<=n;i++){
    const p=cubic(link,i/n);
    const y=heightAt(p.x,p.z,edge.lane.level);
    if(y==null || Math.abs(y-r.y)>2.5 || ctx.blocked?.(p.x,p.z,y))return null;
    const step=Math.hypot(p.x-prev.x,p.z-prev.z);
    if(clear && (!clear(p,length+step) || p.dx*prev.dx+p.dz*prev.dz<.94))return null;
    if(requireRoad && !ctx.rideable?.(p.x,p.z,y,edge.lane) && !ctx.onTrack?.(p.x,p.z)){
      // An unlabelled seam between two pavement polygons is different
      // from a mapped sidewalk. Bound its actual run along the curve.
      unknown+=step;
      if(!ctx.surfaceAt || ctx.surfaceAt(p.x,p.z)!=null || unknown>4.15)return null;
    }else unknown=0;
    length+=step;
    lengths.push(length);
    prev=p;
  }
  link.length=length;
  link.speed=dot>.88?r.cruise:Math.max(1.45,Math.min(r.cruise,Math.sqrt(2.5*length/Math.acos(Math.max(-1,dot)))));
  return link;
}

// A stopped rider can turn the bars and push off away from a bumper.
// Aim back at the same wheel track, carrying on across a short junction
// only along the exit that was already chosen.
export function cyclePullout(r,ctx,heightAt,clear){
  const next=r.bridge || (r.edge.lane.length-r.d<7.6 && r.next);
  const edge=next?next.edge:r.edge;
  if(edge.lane.level!==r.edge.lane.level)return null;
  const arrive=Math.min(edge.lane.length-.5,next?next.arrive+7.6:r.d+9.6);
  const b=cyclePoint(edge,arrive),gap=Math.hypot(b.x-r.x,b.z-r.z);
  if(gap<5.8 || gap>16)return null;
  const yaw=Math.atan2(b.x-r.x,b.z-r.z),prefer=edge.lane.trafficSide||1;
  for(const width of [0,1.22,1.86,2.5,3.1]){
    for(const side of (width?[prefer,-prefer]:[1])){
      const offset=side*width*2.25,forward=gap*(width?.22:.42);
      const angle=yaw+Math.atan2(offset,forward);
      if(Math.cos(angle-r.heading)<.18)continue;
      const a={x:r.x,z:r.z,dx:Math.sin(angle),dz:Math.cos(angle)};
      const link=join(a,edge,r,ctx,heightAt,true,arrive,Math.hypot(forward,offset),clear);
      if(link)return link;
    }
  }
  return null;
}

// Use the directed road graph beyond a marked lane. Keep to the right
// of moving traffic and out of parked cars. The short, local edge never
// gets added to the map, shared graph or random rider spawn pool.
function shoulder(road,offset,lead){
  const {from,to,id,length,angle}=road;
  const dx=Math.sin(angle),dz=Math.cos(angle);
  const end=length-Math.min(3.35,length*.19);
  const start=Math.min(end*.64,lead);
  const at=d=>[from.x+dx*d-dz*offset,from.z+dz*d+dx*offset];
  const lane={id:'road-'+id,kind:'shared',level:13,street:road.road.name,
    length:end-start,cumulative:[0,end-start],points:[at(start),at(end)],halfWidth:.68,
    both:false,entry:0,exit:0,trafficSide:-1};
  return {road,lane,reverse:false,junction:[to.x*10,to.z*10]};
}

function streetLinks(a,r,ctx){
  const options=[];
  const graph=ctx.roadGraph;
  if(!graph || !ctx.rideable || r.edge.lane.level!==13)return options;
  const current=r.edge.road;
  // Once on an unpainted street, stay connected to this exact junction.
  // Only the transition off the survey needs a search of the local graph.
  const roads=current && graph.edges[current.id]===current?current.to.edges:graph.edges;
  for(const e of roads){
    if(e===current || e.length<.45 || Math.abs(e.from.x-a.x)>16 || Math.abs(e.from.z-a.z)>16)continue;
    const road=e.road;
    if((road.fromLevel??13)!==13 || (road.toLevel??13)!==13 ||
       ['ramp','motorway','highway','expressway','bridge','tunnel'].includes(road.kind))continue;
    const alignment=a.dx*Math.sin(e.angle)+a.dz*Math.cos(e.angle);
    const gap=Math.hypot(e.from.x-a.x,e.from.z-a.z);
    const width=road.width??8;
    const shoulderLine=width*.5-(width>=PARKED_FROM?PARKING_LANE:0)-.89;
    const side=Math.max(.72,shoulderLine);
    const score=4*alignment-gap*.53+(road.name===r.edge.lane.street?2:0)+(e.length>9?.8:0);
    for(const inset of [0,.94,1.94]){
      if(side-inset<.55)continue;
      const edge=shoulder(e,side-inset,Math.min(e.length*.3,3.8));
      options.push({edge,score:score-inset*.44});
    }
  }
  return options.sort((p,q)=>q.score-p.score);
}

// DOT connects the centre lines at a node, but its painted stripes
// are offset from those lines. Some endpoints actually lie behind the
// rider on both axes. Join the tangents before the rider overshoots
// the corner and keep the turn beyond the marked stop line.
function cornerJoin(a,edge,r,ctx,heightAt,requireRoad) {
  const e=r.edge,b=cyclePoint(edge,0),x=b.x-a.x,z=b.z-a.z;
  const turn=a.dx*b.dz-a.dz*b.dx,dot=a.dx*b.dx+a.dz*b.dz;
  const crossing=e.reverse?e.lane.entry:e.lane.exit;
  const round=Math.abs(turn)>.28;
  const inset=round?(dot<-.35?4.85:2.85):0;
  const along=round?(x*b.dz-z*b.dx)/turn:x*a.dx+z*a.dz;
  const beyond=round?(x*a.dz-z*a.dx)/turn:0;
  const arrive=Math.max(0,Math.min(edge.lane.length*.46,beyond+inset));
  const cut=Math.max(0,Math.min(crossing>0?crossing-.22:9.8,e.lane.length-r.d-.15,inset-along));
  const start=e.lane.length-cut;
  const link=join(cyclePoint(e,start),edge,r,ctx,heightAt,requireRoad,arrive);
  if(link)link.start=start;
  return link;
}

export function cycleExit(r,index,ctx,heightAt){
  const e=r.edge,a=cyclePoint(e,e.lane.length);
  const routes=[],seen=new Set();
  function consider(edge,direct,arrive=0){
    if(edge===e || seen.has(edge) || !direct && edge.lane.level!==e.lane.level)return;
    seen.add(edge);
    const b=cyclePoint(edge,arrive),gap=Math.hypot(b.x-a.x,b.z-a.z);
    if(gap>(direct?26:edge.lane.kind==='path'?24:18))return;
    const dot=a.dx*b.dx+a.dz*b.dz;
    if(dot<-.8 && e.lane!==edge.lane && direct)return;
    const ahead=(b.x-a.x)*a.dx+(b.z-a.z)*a.dz;
    if(!direct && (ahead< -3 || e.lane===edge.lane))return;
    const score=dot+(e.lane.street && edge.lane.street===e.lane.street?.45:0)
      +.35*Math.sin(r.id*7+edge.lane.id*13)-(direct?0:gap*.08);
    routes.push({edge,score,arrive});
  }
  function best(requireRoad){
    routes.sort((p,q)=>q.score-p.score);
    for(const {edge,arrive} of routes){
      const link=!arrive && e.lane!==edge.lane?cornerJoin(a,edge,r,ctx,heightAt,requireRoad):
        join(a,edge,r,ctx,heightAt,requireRoad,arrive);
      if(link)return link;
    }
    routes.length=0;
  }
  if(e.end!==undefined)for(const edge of index.departures.get(e.end)||[])consider(edge,true);
  const primary=best(false);
  if(primary)return primary;
  if(!ctx.rideable || e.lane.level!==13)return null;
  // Parallel surveys may use different ids for the two sides of the
  // same junction. Only bridge such a gap across continuous roadway.
  for(const lane of index.within({minX:a.x-24,minZ:a.z-24,maxX:a.x+24,maxZ:a.z+24})){
    if(lane===e.lane || lane.level!==13)continue;
    // A path may run right through the intersection with its nearest
    // surveyed node an entire block away. Join at the nearest tangent.
    let dist=Infinity,d=0;
    for(let i=1;i<lane.points.length;i++){
      const [x,z]=lane.points[i-1],[u,v]=lane.points[i];
      const len=lane.cumulative[i]-lane.cumulative[i-1];
      if(len<=0)continue;
      const t=Math.max(0,Math.min(1,((a.x-x)*(u-x)+(a.z-z)*(v-z))/(len*len)));
      const gap=Math.hypot(x+(u-x)*t-a.x,z+(v-z)*t-a.z);
      if(gap<dist){dist=gap;d=lane.cumulative[i-1]+len*t;}
    }
    for(const edge of lane.edges){
      const along=edge.reverse?lane.length-d:d;
      if(along>1.2 && lane.length-along<2.5)continue;
      consider(edge,false,along<1.2?0:Math.min(lane.length-.8,along+2.3));
    }
  }
  const nearby=best(true);
  if(nearby)return nearby;
  for(const {edge} of streetLinks(a,r,ctx)){
    const link=cornerJoin(a,edge,r,ctx,heightAt,true);
    if(!link)continue;
    const ahead=cyclePoint(edge,Math.min(edge.lane.length,link.arrive+3.8)),y=heightAt(ahead.x,ahead.z,13);
    if(y==null || Math.abs(y-r.y)>2.5 || !ctx.rideable(ahead.x,ahead.z,y,edge.lane) || ctx.blocked?.(ahead.x,ahead.z,y))continue;
    return link;
  }
  return null;
}
