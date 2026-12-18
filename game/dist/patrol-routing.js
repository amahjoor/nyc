import {Heap} from './route-heap.js';

// Start at the reported address and work backwards along incoming lanes.
// A single search can price every nearby car. Stop expanding once we have
// settled the requested junction and reuse the frontier for the next car.
export function patrolRoutes(graph,target,nearest){
  const {x,z}=target;
  const costs=new Map(),frontier=new Heap(),approaches=new Map();
  function relax(edge,f,next){
    const node=edge.from,old=costs.get(node);
    if(old && old.f<=f)return;
    const entry={edge,f,next};
    costs.set(node,entry);
    frontier.push(entry);
  }
  function approach(edge,t){
    approaches.set(edge,edge.length*t);
    relax(edge,edge.length*t,null);
  }
  if(nearest){
    const {edge,t}=nearest;
    approach(edge,t);
    const reverse=edge.to.edges.find(other=>other.to===edge.from);
    if(reverse)approach(reverse,1-t);
  }
  function reach(node,limit){
    if(costs.get(node)?.settled)return costs.get(node);
    // An unreachable service lane must not cause a scan of the city.
    // Leave the frontier intact for callers with a longer travel budget.
    while(frontier.values.length && frontier.values[0].f<=limit){
      const step=frontier.pop(),from=step.edge.from;
      if(costs.get(from)!==step)continue;
      step.settled=true;
      for(const edge of from.incoming)relax(edge,step.f+edge.length,step);
      if(from===node)return step;
    }
    return null;
  }
  function plan(car,maxMeters=Infinity){
    const edge=car._edge;
    if(!edge || !nearest)return null;
    const along=Math.max(0,Math.min(edge.length,
      (car.x-edge.from.x)*Math.sin(edge.angle)+(car.z-edge.from.z)*Math.cos(edge.angle)));
    const stop=approaches.get(edge);
    if(stop!=null && stop>=along)return stop-along<=maxMeters ? {meters:stop-along,first:null} : null;
    const remaining=maxMeters-(edge.length-along);
    const first=remaining>=0 && reach(edge.to,remaining);
    return first && first.f<=remaining ? {meters:edge.length-along+first.f,first} : null;
  }
  function route(car){
    const edges=[];
    for(let step=plan(car)?.first;step;step=step.next)edges.push(step.edge);
    return edges;
  }
  return {graph,x,z,plan,route};
}
