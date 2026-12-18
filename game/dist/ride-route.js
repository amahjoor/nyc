// A local traffic report can arrive after the ride was booked. Splice
// in a short directed route round the closed block, then rejoin at the
// same junction. Keep the actual pickup and final curb unchanged.
export function avoidBlockedTurn(sim,trip) {
  const {car}=trip,edge=car._edge,next=car._route[0],after=car._route[1];
  if(!after || !(sim.elapsed-next._blockedAt<6) || trip.checkAt>sim.elapsed ||
     edge.to!==next.from || next.to!==after.from || car._bypass || car.cabBay || car._finishingTurn)return;
  const room=(edge.to.x-car.x)*Math.sin(edge.angle)+(edge.to.z-car.z)*Math.cos(edge.angle);
  if(room<8 || room>120)return;
  trip.checkAt=sim.elapsed+3;
  const start=edge.to,goal=next.to;
  const queue=[{node:start,cost:0,via:edge}],best=new Map([[start,0]]);
  let route;
  // This is a bounded search of the streets already in memory. Never
  // replace the citywide itinerary or introduce a U-turn on the spot.
  for(let n=0;n<120 && queue.length;n++){
    let index=0;
    for(let i=1;i<queue.length;i++)if(queue[i].cost<queue[index].cost)index=i;
    const current=queue.splice(index,1)[0];
    if(current.cost!==best.get(current.node))continue;
    if(current.node===goal){
      route=[];
      for(let p=current;p.parent;p=p.parent)route.unshift(p.via);
      break;
    }
    for(const via of current.node.edges){
      if(via===next || sim.elapsed-via._blockedAt<6 || via.to===current.via.from || via.to===after.to)continue;
      const dot=Math.cos(via.angle-current.via.angle);
      if(dot<-.85 || via.to===goal && Math.cos(via.angle-after.angle)<-.85)continue;
      const cost=current.cost+via.length+11*(1-dot);
      if(cost>next.length+580 || best.get(via.to)<=cost)continue;
      best.set(via.to,cost);
      queue.push({node:via.to,cost,via,parent:current});
    }
  }
  if(!route?.length)return;
  const extra=route.reduce((sum,e)=>sum+e.length,0)-next.length;
  car._route.splice(0,1,...route);
  car._turn=car._nextTurn=car._ridePlan=null;
  trip.best+=extra;
  if(trip.tripDistance!=null)trip.tripDistance+=extra;
  if(trip.phase==='traveling')sim._say('Road blocked. Taking '+(route[0].road.name||'a side street')+'. Same fare.',5);
}

// Resolve the citywide itinerary a leg at a time, as the street simulation
// streams in its lane layouts, junction signals and intermediate intersections.
export class RideRoute {
  constructor(legs) {
    this.legs=legs;
    this.next=0;
    this.unloaded=legs.reduce((sum,leg)=>sum+leg.distance,0);
  }

  fill(sim,car) {
    while(car._route.length<2 && this.next<this.legs.length) {
      const leg=this.legs[this.next++];
      this.unloaded-=leg.distance;
      if(this.graph!==sim._graph){
        this.graph=sim._graph;
        this.roads=new Map();
        for(const edge of this.graph.edges){
          if(!this.roads.has(edge.road.id))this.roads.set(edge.road.id,[]);
          this.roads.get(edge.road.id).push(edge);
        }
      }
      const local=this.roads.get(leg.roadId)||[];
      for(let i=1;i<leg.points.length;i++){
        const [ax,az]=leg.points[i-1], [bx,bz]=leg.points[i];
        const length=Math.hypot(bx-ax,bz-az);
        if(length<.4)continue;
        const dx=(bx-ax)/length, dz=(bz-az)/length;
        const station=p=>(p.x-ax)*dx+(p.z-az)*dz;
        const cross=p=>Math.abs((p.x-ax)*dz-(p.z-az)*dx);
        const edges=local.filter(e=>cross(e.from)<.6 && cross(e.to)<.6 && station(e.to)>station(e.from)
          && station(e.to)>.15 && station(e.from)<length-.15).sort((a,b)=>station(a.from)-station(b.from));
        if(!edges.length){
          const road={id:leg.roadId,name:leg.name,kind:leg.kind};
          car._route.push({from:{x:ax,z:az},to:{x:bx,z:bz},angle:Math.atan2(dx,dz),length,lanes:1,lane:1.9,step:0,road,arrives:-1});
          continue;
        }
        for(const edge of edges){
          const clipStart=station(edge.from)<-.15, clipEnd=station(edge.to)>length+.15;
          if(!clipStart && !clipEnd){car._route.push(edge);continue;}
          const from=clipStart?{x:ax,z:az}:edge.from, to=clipEnd?{x:bx,z:bz}:edge.to;
          car._route.push({...edge,from,to,length:Math.hypot(to.x-from.x,to.z-from.z)});
        }
      }
    }
  }
}
