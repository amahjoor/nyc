import {stopDistance,vehicleAspect} from './signal-plan.js';

// A centreline can end a few metres before a crosswalk. Cache the short,
// unbranched continuation to the next control without splicing the graph.
// A fork, sharp bend or intermediate signal ends the search.
export function linkApproaches(edges){
  for(const from of edges){
    from.approach=null;
    let edge=from,extra=0,count=0,lanes=from.lanes;
    while(!edge.to.plan && count<12){
      let onward;
      for(const candidate of edge.to.edges){
        if(candidate.to===edge.from)continue;
        if(onward){onward=null;break;}
        onward=candidate;
      }
      if(!onward || onward===from || extra+onward.length>52 ||
         Math.cos(onward.angle-edge.angle)<.924 || Math.cos(onward.angle-from.angle)<.824)break;
      extra+=onward.length;
      count++;
      edge=onward;
      lanes=Math.min(lanes,edge.lanes);
    }
    if(count && (edge.to.plan || edge.to.edges.some(n=>n.to!==edge.from && Math.cos(n.angle-edge.angle)<.924))){
      from.approach={edge,extra,count,lanes};
    }
  }
}

export function approachFor(car,edge){
  const via=edge.approach;
  return via && (!car.hired || car._route[via.count-1]===via.edge)?via:null;
}

// Use a signed distance. A car gets its new edge a few metres before
// the node, where clamping the projection would lose that last distance.
export function distanceToEnd(car,edge,end){
  return (end.x-car.x)*Math.sin(edge.angle)+(end.z-car.z)*Math.cos(edge.angle);
}

export function junctionSpeed(sim,car,current,lane,point,pace,halfLength){
  const via=approachFor(car,current);
  const edge=via?via.edge:current,plan=edge.to.plan;
  if(!plan || edge.arrives<0 || car.siren || car.rideHurry)return Infinity;
  const remaining=distanceToEnd(car,current,point)+(via?.extra||0);
  if(remaining>84 || remaining<0)return Infinity;
  const end=via?sim._lanePoint(edge,1,Math.min(lane,via.lanes-1)):point;
  let limit=Infinity;
  // From the car's nose to the stop line.
  const stripe = sim.paintedCrossings?.get(plan)?.[edge.arrivalArm];
  let setback = stopDistance(plan, edge.arrives);
  if (stripe?.stopLine) {
    const { ax, az, bx, bz } = stripe.stopLine;
    const ux = -Math.sin(edge.angle), uz = -Math.cos(edge.angle);
    const dot = ux * stripe.nx + uz * stripe.nz;
    if (dot > .5) {
      const t = ((ax - end.x) * stripe.nx + (az - end.z) * stripe.nz) / dot;
      const lineX = bx - ax, lineZ = bz - az;
      const along = ((end.x + ux * t - ax) * lineX + (end.z + uz * t - az) * lineZ) / (lineX * lineX + lineZ * lineZ);
      if (along >= -.05 && along <= 1.05 && t > 0) setback = t + .2 / dot;
    }
  }
  const gap = remaining - setback - halfLength;
  if (gap > -1.5 && gap < 45) {
    const { aspect } = vehicleAspect(plan, edge.arrives, sim.onlineClock ?? sim.elapsed);
    const braking = 1.8 + .6 * pace;
    if (aspect === 'yellow') {
      if (car._yellowEdge !== edge.id) {
        car._yellowEdge = edge.id;
        car._stopOnYellow = gap >= Math.max(0, car.speed) * .45 + car.speed ** 2 / (2 * braking);
      }
    } else car._yellowEdge = null;
    const stopSign = aspect === 'stop' && car._halted !== edge.id;
    if (aspect === 'red' || (aspect === 'yellow' && car._stopOnYellow) || stopSign) {
      const room = Math.max(0, gap);
      // Begin slowing while there is room for an ordinary deceleration.
      // Ease through the final metre without creeping past the line.
      const approach = Math.sqrt(2 * braking * room + 1) - 1;
      limit = Math.min(limit, approach, room * 1.1);
    }
    if (aspect === 'stop' && plan.control === 'allway' && car._halted === edge.id && gap > -1.5 && car._wait <= 0) {
      // At an all-way stop a single driver takes the intersection, then
      // the next arrival crosses after the previous car clears the corner.
      const crossing = edge.to._crossing;
      const occupied = crossing && crossing.car !== car && crossing.until > sim.elapsed &&
        !crossing.car.parked && Math.hypot(crossing.car.x-edge.to.x,crossing.car.z-edge.to.z) < stopDistance(plan,edge.arrives) + 6;
      if (occupied) limit = 0;
      else if (gap < 1.5) {
        if (crossing?.car === car) crossing.until = sim.elapsed + 6;
        else edge.to._crossing = {car, until:sim.elapsed+6};
      }
    }
    if (stopSign) {
      // A full stop at the line, a look both ways, then on.
      if (gap < 1 && car.speed < .3) { car._halted = edge.id; car._wait = 1; }
    }
  }
  return limit;
}
