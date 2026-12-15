// A centreline's declared width describes a whole street segment. At a
// bus bulb, plaza or widened sidewalk the asphalt may end several metres
// earlier. Sample both outer lanes against the same survey as the renderer.
const MARGIN=1.36, MIN_PITCH=2.45, MAX_SHIFT=4.4;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

// Return the displacement away from a raised kerb. No observation is
// better than steering around a map seam or following a street under a deck.
function inset(surface,x,z,rx,rz){
  if(surface(x,z)!=='sidewalk')return 0;
  for(let i=1;i<=MAX_SHIFT*5;i++){
    const d=i/5;
    const kind=surface(x-rx*d,z-rz*d);
    if(kind==='road')return d;
    if(!kind)return 0;
  }
  return 0;
}

// Begin moving over before the front bumper gets there. The exit is
// eased too, so an isolated narrow section never causes a steering snap.
function spread(band,i,depth,pitch){
  if(!depth)return;
  const distance=9+depth*3;
  const count=Math.ceil((distance+3.6)/pitch);
  for(let j=Math.max(0,i-count);j<=Math.min(band.length-1,i+count);j++){
    const t=clamp((Math.abs(j-i)*pitch-3.6)/distance,0,1);
    band[j]=Math.max(band[j],depth*(1-t*t*(3-2*t)));
  }
}

export function sampleLanes(edge,surface){
  const {road,length,angle,from,lanes,first,step}=edge;
  if(!road || !Number.isFinite(first) || !Number.isFinite(step) ||
     road.kind==='bridge' || road.kind==='tunnel' || road.roadwayType===3 || road.roadwayType===4 ||
     (road.fromLevel??13)!==13 || (road.toLevel??13)!==13 || length<4)return null;
  const sin=Math.sin(angle),cos=Math.cos(angle);
  const count=Math.min(144,Math.ceil(length/2)),pitch=length/count;
  const outer=first+Math.max(0,(lanes-1)*step),inner=first+Math.min(0,(lanes-1)*step);
  const oneWay=edge.oneWay;
  const right=new Float32Array(count+1),left=new Float32Array(count+1);
  let changed=false;
  for(let i=0;i<=count;i++){
    const d=i*pitch,x=from.x+sin*d,z=from.z+cos*d;
    const r=inset(surface,x-cos*(outer+MARGIN),z+sin*(outer+MARGIN),-cos,sin);
    const l=oneWay?inset(surface,x-cos*(inner-MARGIN),z+sin*(inner-MARGIN),cos,-sin):0;
    if(r||l)changed=true;
    spread(right,i,r,pitch);
    spread(left,i,l,pitch);
  }
  if(!changed)return null;
  const slack=Math.max(0,(Math.abs(step)-MIN_PITCH)*(lanes-1));
  for(let i=0;i<=count;i++){
    // Give up spare lane width before shifting the whole file. The two
    // directions of a two-way street must never borrow the opposite lane.
    const r=right[i],l=left[i],take=Math.min(slack,r+l);
    // Split the available squeeze in proportion to the two intrusions.
    const shift=oneWay?(l-r)*(1-.5*take/(r+l||1))
      :Math.max(-r+take*.5,Math.min(0,MIN_PITCH*.5-inner)-take*.5);
    right[i]=shift-take*.5;
    left[i]=shift+take*.5;
  }
  return {right,left,count};
}

export function fittedOffset(edge,at,lane){
  const i=Math.min(lane,edge.lanes-1);
  const base=edge.lanes>1?edge.first+edge.step*i:edge.lane;
  const fit=edge.kerbFit;
  if(!fit)return base;
  const t=clamp(at,0,1)*fit.count,j=Math.min(fit.count-1,Math.floor(t)),mix=t-j;
  const r=fit.right[j]*(1-mix)+fit.right[j+1]*mix;
  const l=fit.left[j]*(1-mix)+fit.left[j+1]*mix;
  const side=edge.lanes===1?0:edge.step<0?i/(edge.lanes-1):1-i/(edge.lanes-1);
  return base+r+(l-r)*side;
}

// Sample a bounded number of occupied blocks per frame. Continue down
// each driver's chosen turn only after the current streets are ready.
export function fitTrafficLanes(cars,surface,revision=0){
  if(!surface)return;
  let budget=5;
  function fit(edge){
    if(!edge || edge.kerbRevision===revision)return;
    edge.kerbFit=sampleLanes(edge,surface);
    edge.kerbRevision=revision;
    budget--;
  }
  // During streaming, repeated revisions must not starve the last cars.
  for(const c of cars){
    if(c._edge?.kerbRevision==null)fit(c._edge);
    if(!budget)return;
  }
  for(const c of cars){
    fit(c._edge);
    if(!budget)return;
    fit(c._turn?.next||c._nextTurn?.next);
    if(!budget)return;
  }
}
