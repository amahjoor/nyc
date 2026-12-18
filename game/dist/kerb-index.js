const CELL=32;
// Streetscape publishes a new list when any loaded run changes.
const indices=new WeakMap();

/** Index the kerb runs of a streetscape (see streetscape.js walks()) by segment. */
export function indexKerbs(walks = []) {
  if(indices.has(walks))return indices.get(walks);
  const grid = new Map();
  for (const run of walks) for (let i = 0, before = 0; i + 1 < run.points.length; i++) {
    const a = run.points[i], b = run.points[i + 1], span = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // `before` and `after`: how much of the same kerb lies either side of this piece.
    const total = run.lengths?.at(-1) || run.length || run.points.slice(1).reduce((sum, point, n) => sum + Math.hypot(point[0] - run.points[n][0], point[1] - run.points[n][1]), 0);
    const segment = { ax: a[0], az: a[1], bx: b[0], bz: b[1], nx: run.normals[i][0], nz: run.normals[i][1], depth:run.depth, before, after: total - before - span };
    before += span;
    for (let gx = Math.floor(Math.min(a[0], b[0]) / CELL); gx <= Math.floor(Math.max(a[0], b[0]) / CELL); gx++) for (let gz = Math.floor(Math.min(a[1], b[1]) / CELL); gz <= Math.floor(Math.max(a[1], b[1]) / CELL); gz++) {
      const key = `${gx},${gz}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(segment);
    }
  }
  indices.set(walks,grid);
  return grid;
}

/**
 * The nearest point of any kerb within `reach` of (x, z): where it is, which
 * way the roadway lies (`nx`, `nz`) and which way the kerb runs. Null if none.
 */
export function snapToKerb(kerbs, x, z, reach = 9, matches = null) {
  return findKerb(kerbs,x,z,reach,matches);
}

// A corner can have a short return, a median, and several long kerbs
// all within reach. Try each distinct segment in order of walking distance.
export function nearbyKerbs(kerbs,x,z,reach,matches=null){
  const results=new Map();
  findKerb(kerbs,x,z,reach,matches,results);
  return [...results.values()].sort((a,b)=>a.distance-b.distance);
}

function findKerb(kerbs,x,z,reach,matches,results){
  let best = null;
  for (let gx = Math.floor((x - reach) / CELL); gx <= Math.floor((x + reach) / CELL); gx++) for (let gz = Math.floor((z - reach) / CELL); gz <= Math.floor((z + reach) / CELL); gz++) {
    for (const s of kerbs.get(`${gx},${gz}`) || []) {
      if((results && results.has(s)) || (matches && !matches(s)))continue;
      const dx = s.bx - s.ax, dz = s.bz - s.az, length2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / length2)), px = s.ax + dx * t, pz = s.az + dz * t, d = Math.hypot(px - x, pz - z);
      if (d > reach || (!results && best && d >= best.distance)) continue;
      const length=Math.sqrt(length2),before=s.before+t*length,after=s.after+(1-t)*length;
      best={x:px,z:pz,nx:s.nx,nz:s.nz,tx:dx/length,tz:dz/length,depth:s.depth,
        distance:d,before,after,room:Math.min(before,after)};
      if(results)results.set(s,best);
    }
  }
  return best;
}

// Tree points, sidewalk polygons and lamps may come from three different
// loaded cells. Reconcile them after joining the kerb runs. Keep the
// distance along the block and move only trunks in the lip of the kerb
// or in the pedestrian path. The same list drives pictures and physics.
export function fitPlanting(trees,lamps,walks,surface,heightAt){
  const kerbs=indexKerbs(walks),near=new Map();
  const key=(x,z)=>Math.floor(x/4)*32768+Math.floor(z/4);
  for(let i=0;i<trees.length;i++){
    const tree=trees[i],edge=snapToKerb(kerbs,tree.x,tree.z,1.66);
    if(!edge || edge.room<1.25)continue;
    const {nx,nz}=edge, setback=Math.max(.765,tree.girth*.5+.26);
    const u=edge.x-nx*setback,v=edge.z-nz*setback;
    if((edge.distance<.62 || edge.distance>1.18) &&
        surface(edge.x+.53*nx,edge.z+.53*nz)==='road' &&
        surface(tree.x,tree.z)==='sidewalk' && surface(u,v)==='sidewalk' &&
        surface(edge.x-1.95*nx,edge.z-1.95*nz)==='sidewalk'){
      trees[i]={...tree,x:u,z:v,y:heightAt(u,v)};
    }
    const {x,z}=trees[i];
    for(const a of [-1.71,1.71])for(const b of [-1.71,1.71]){
      const cell=key(x+a,z+b);
      if(!near.has(cell))near.set(cell,[]);
      if(near.get(cell).at(-1)!==trees[i])near.get(cell).push(trees[i]);
    }
  }
  // Lamp spacing is procedural. Slide a conflicting lamp along the kerb
  // before sacrificing a census tree or blocking a pedestrian route.
  const clear=(x,z)=>!near.get(key(x,z))?.some(t=>Math.hypot(t.x-x,t.z-z)<1.57);
  for(let i=0;i<lamps.length;i++){
    const lamp=lamps[i],{x,z,nx,nz}=lamp;
    if(clear(x,z))continue;
    for(const t of [2.15,-2.15,3.72,-3.72]){
      const u=x+nz*t,v=z-nx*t;
      if(!clear(u,v)||surface(u,v)!=='sidewalk'||surface(u+nx*1.1,v+nz*1.1)!=='road')continue;
      lamps[i]={...lamp,x:u,z:v,y:heightAt(u,v)};
      break;
    }
  }
}
