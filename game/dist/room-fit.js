import {roomPoint} from './room.js';

/** How many metres of building lie straight in from a front's door, up to 13. `inside(x, z)` says whether a point is within its building. */
export function roomDepth(front, inside = () => true) {
  let depth = 0;
  if (front.width < 4) return 0;
  const edge = Math.min(9, front.width) / 2 - .07;
  const lanes = [-edge, -edge / 2, 0, edge / 2, edge];
  const limit=Math.min(13,front.maxDepth??13);
  while (depth < limit && lanes.every(a => inside(...roomPoint(front, a, depth + 1)))) depth++;
  return depth;
}

// Separating axes for two rectangular or skewed shops. A common party
// wall is fine. The tolerance absorbs survey rounding at shared corners.
export function roomsOverlap(a,b,da=a.depth,db=b.depth){
  return overlap(a,b,da,db,Math.min(9,a.width)*.5,Math.min(9,b.width)*.5);
}

// The nine-metre limit belongs to planning street shops. A furnished
// showroom or an apartment across the whole floor can be wider.
export function furnishedOverlap(a,b){
  return overlap(a,b,a.depth,b.depth,a.width*.5,b.width*.5);
}
function overlap(a,b,da,db,wa,wb){
  const dx=b.x-a.x,dz=b.z-a.z,sa=a.skew||0,sb=b.skew||0;
  function separated(x,z){
    const u=a.tx*x+a.tz*z,v=b.tx*x+b.tz*z;
    const p=da*(sa*u-a.nx*x-a.nz*z),q=db*(sb*v-b.nx*x-b.nz*z);
    const gap=Math.abs(dx*x+dz*z+(q-p)*.5);
    return gap+.047>=wa*Math.abs(u)+wb*Math.abs(v)+.5*(Math.abs(p)+Math.abs(q));
  }
  return !(separated(a.nx,a.nz) || separated(a.tx+sa*a.nx,a.tz+sa*a.nz) ||
    separated(b.nx,b.nz) || separated(b.tx+sb*b.nx,b.tz+sb*b.nz));
}

export const builtDepth=n=>Math.min(12,n-.4);

function capDepth(front,limit){
  front.maxDepth=limit;
  for(const r of front.returns||[])r.length=Math.min(builtDepth(limit),r.length);
}

// Only test the footprint when two candidate shops could share floor
// space. Measure first so an empty back yard or a sign on a shallow wall
// cannot shrink the real shop on the opposite side of the block.
export function shareFloor(tenants,inside){
  if(tenants.length<2)return;
  const measured=new Map();
  // Keep tie-breaking independent of the order of incoming map tiles.
  const sorted=tenants.slice().sort((a,b)=>a.x-b.x || a.z-b.z);
  function limit(f){
    if(!measured.has(f))measured.set(f,roomDepth(f,inside));
    return Math.min(measured.get(f),f.maxDepth??13);
  }
  for(let i=0;i<tenants.length;i++)for(let j=0;j<i;j++){
    const a=sorted[i],b=sorted[j];
    if(Math.abs(a.x-b.x)>36 || Math.abs(a.z-b.z)>36 || !roomsOverlap(a,b,12,12))continue;
    const na=limit(a),nb=limit(b);
    if(Math.min(na,nb)<4 || !roomsOverlap(a,b,builtDepth(na),builtDepth(nb)))continue;
    // No allocation can fit two walkable rooms here. These corners
    // are handled by the visible interior pass when the player enters.
    if(roomsOverlap(a,b,3.6,3.6))continue;
    // Score the usable area plus a bonus for depth shared equally.
    // Only try whole survey metres, just like roomDepth.
    let score=-1,u=na,v=nb;
    const wa=Math.min(9,a.width),wb=Math.min(9,b.width);
    for(let n=na;n>=4;n--){
      const d=builtDepth(n);
      for(let k=nb;k>=4;k--){
        const e=builtDepth(k);
        if(roomsOverlap(a,b,d,e))continue;
        const value=wa*d+wb*e+Math.min(d,e)*.5*(wa+wb);
        if(value>score){score=value;u=n;v=k;}
        break;
      }
    }
    if(u<na)capDepth(a,u);
    if(v<nb)capDepth(b,v);
  }
}

// The entrance remains fixed. A room leaning by s has side walls at
// x = ±half + s*z, with +z going into the lot. The permitted lean is no
// greater than the angle already used for glazed corner entrances.
const lean=.55;
const near=.002;

function localEdges(front,rings){
  const edges=[];
  const project=([x,z])=>{
    const dx=x-front.x,dz=z-front.z;
    return [dx*front.tx+dz*front.tz,-dx*front.nx-dz*front.nz];
  };
  for(const ring of rings){
    if(!ring?.length)continue;
    let p=project(ring.at(-1));
    for(const v of ring){
      const q=project(v);
      if(Math.max(p[1],q[1])>=near && Math.min(p[1],q[1])<=13){
        edges.push(p[1]<q[1]?[p,q]:[q,p]);
      }
      p=q;
    }
  }
  return edges;
}

function roomOutline(peer){
  const h=Math.min(9,peer.width)/2;
  function point(x,z){
    x+=(peer.skew||0)*z;
    return [peer.x+peer.tx*x-peer.nx*z,peer.z+peer.tz*x-peer.nz*z];
  }
  const d=peer.maxDepth??13;
  return [point(-h,0),point(h,0),point(h,d),point(-h,d)];
}

// A point (x,z) on a boundary rules out slopes between (x-half)/z
// and (x+half)/z. Along a clipped straight edge these intervals join
// continuously. Their extremes are at the ends, including on concave
// lots and at courtyards too small to show up in a grid of samples.
function fit(edges,half,depth,allowed=[[-lean,lean]]){
  for(const [[x,z],[u,v]] of edges){
    if(z>depth)continue;
    const a=Math.max(near,z),b=Math.min(depth,v);
    const x0=z>=near?x:x+(u-x)*(near-z)/(v-z);
    const x1=v<=depth?u:x+(u-x)*(depth-z)/(v-z);
    const left=Math.min((x0-half)/a,(x1-half)/b);
    const right=Math.max((x0+half)/a,(x1+half)/b);
    if(left>=lean||right<=-lean)continue;
    const next=[];
    for(const [lo,hi] of allowed){
      if(lo<=left)next.push([lo,Math.min(hi,left)]);
      if(hi>=right)next.push([Math.max(lo,right),hi]);
    }
    if(!next.length)return;
    allowed=next;
  }
  let best=Infinity;
  for(const [lo,hi] of allowed){
    const value=Math.max(lo,Math.min(0,hi));
    if(Math.abs(value)<Math.abs(best))best=value;
  }
  return best;
}

// Check a fixed side wall against every boundary segment, including cuts
// between the depth samples used by roomDepth.
export function fitsOutline(front,depth){
  const {building,skew=0}=front;
  const edges=localEdges(front,[building.polygon,...(building.holes||[])]);
  return fit(edges,front.width/2-.07,depth,[[skew,skew]])!==undefined;
}

// Some library lots have a recess behind one end of a wide facade.
// Keep the doorway in its original lease. Project every wall segment,
// courtyard and adjacent lease onto it and use an uninterrupted span.
function fitLibrary(front,edges,half){
  let best;
  for(let depth=13;depth>=4;depth--){
    let bays=[[-half,half]];
    for(const [[x,z],[u,v]] of edges){
      if(z>depth)continue;
      const a=z>=near?x:x+(u-x)*(near-z)/(v-z);
      const b=v<=depth?u:x+(u-x)*(depth-z)/(v-z);
      const lo=Math.min(a,b)-.012,hi=Math.max(a,b)+.012;
      if(lo>=half||hi<=-half)continue;
      const free=[];
      for(const [from,to] of bays){
        if(lo-from>=4)free.push([from,Math.min(lo,to)]);
        if(to-hi>=4)free.push([Math.max(from,hi),to]);
      }
      bays=free;
      if(!bays.length)break;
    }
    for(const [from,to] of bays){
      const width=to-from,shift=(to+from)/2,area=width*builtDepth(depth);
      if(!best||area>best.area)best={depth,width,shift,area};
    }
  }
  if(!best)return;
  front.x+=best.shift*front.tx;
  front.z+=best.shift*front.tz;
  front.width=best.width;
  front.maxDepth=best.depth;
}

export function fitAngledLots(tenants){
  for(const front of tenants){
    if(front.returns?.length || front.skew || front.width<4)continue;
    const {building}=front,half=Math.min(9,front.width)/2;
    const edges=localEdges(front,[building.polygon,...(building.holes||[])]);
    // Keep straight rooms and every existing corner entrance unchanged.
    const initial=fit(edges,half-.07,4);
    const library=front.place?.kind==='library';
    if(initial===0 || (initial===undefined && !library))continue;
    let blocked=false;
    for(const other of tenants){
      if(other===front || other.width<4)continue;
      const x=front.x-other.x,z=front.z-other.z;
      const depth=-x*other.nx-z*other.nz;
      if(depth>near && depth<(other.maxDepth??13) &&
          Math.abs(x*other.tx+z*other.tz-depth*(other.skew||0))<Math.min(9,other.width)/2){
        blocked=true;break;
      }
      edges.push(...localEdges(front,[roomOutline(other)]));
    }
    if(blocked)continue;
    if(initial===undefined){
      fitLibrary(front,edges,half);
      continue;
    }
    for(let d=13;d>=4;d--){
      // A tenth of a millimetre accommodates shared survey vertices.
      const s=fit(edges,half-.0001,d);
      if(s===undefined)continue;
      front.skew=s;front.maxDepth=d;
      break;
    }
  }
}
