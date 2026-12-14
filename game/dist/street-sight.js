import { inFootprint } from './places.js';

// A wall alone is a poor occluder. A shop may have an open door or a
// corner glazed on both sides. Only use broad, deep parts of a surveyed
// footprint. A disk is wholly inside the shell, clear of all courtyard
// edges, even for a concave plan or a detached part of the same building.
function inset(building,x,z){
  if(!inFootprint(building,x,z))return 0;
  let min=Infinity;
  const holes=building.holes;
  for(let k=-1;k<(holes?.length||0);k++){
    const ring=k<0?building.polygon:holes[k];
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[j], b=ring[i], dx=b[0]-a[0], dz=b[1]-a[1];
      const u=x-a[0],v=z-a[1],len=dx*dx+dz*dz;
      const t=len?Math.max(0,Math.min(1,(u*dx+v*dz)/len)):0;
      min=Math.min(min,(u-t*dx)**2+(v-t*dz)**2);
    }
  }
  return Math.sqrt(min);
}

function fill(building){
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
  for(const [x,z] of building.polygon){
    x0=Math.min(x0,x);x1=Math.max(x1,x);
    z0=Math.min(z0,z);z1=Math.max(z1,z);
  }
  const cores=[];
  const w=x1-x0,d=z1-z0;
  if(w<12 || d<12)return cores;
  const nx=Math.min(9,Math.ceil(w/16)*2-1), nz=Math.min(9,Math.ceil(d/16)*2-1);
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const x=x0+w*(i+.5)/nx, z=z0+d*(j+.5)/nz;
    const r=inset(building,x,z);
    if(r>6)cores.push({x,z,r});
  }
  cores.sort((a,b)=>b.r-a.r);
  // Prefer several separate solid sections to many almost identical ones.
  const kept=[];
  for(const a of cores)if(!kept.some(b=>(a.x-b.x)**2+(a.z-b.z)**2<(b.r*.74)**2))kept.push(a);
  return kept;
}

// Culling affects render submissions only. The pavement walkers, traffic
// and their interactions keep advancing on both sides of a city block.
export function streetSight(){
  const cached=new WeakMap(), cells=[];
  let index,revision,atX,atZ,eye,shadow;
  function hidden(x,y,z,radius){
    const dx=x-eye.x,dz=z-eye.z,d2=dx*dx+dz*dz;
    if(d2<32**2 || !Number.isFinite(y) || Math.abs(y-eye.y)>8)return false;
    // At a fraction t along the view ray, a ball around the complete actor
    // projects to a ball of radius t*r. Fit that whole section behind
    // several metres of solid footprint, including room for a moving shadow.
    const inv=1/d2, extra=shadow+radius;
    for(const c of cells){
      const u=c.x-eye.x,v=c.z-eye.z,t=(dx*u+dz*v)*inv;
      if(t<.04 || t>.92)continue;
      const space=c.r-4.6-t*extra;
      if(space<=0 || (u-t*dx)**2+(v-t*dz)**2>=space*space)continue;
      const high=Math.max(eye.y,y+radius);
      if(high<c.roof && Math.min(eye.y,y)>c.base-2)return true;
    }
    return false;
  }
  return function look(position,footprints,ground,terrainRevision,direction){
    if(!position || !footprints?.count)return null;
    eye=position;
    const {x,z}=eye;
    if(index && index!==footprints && footprints.unchanged?.(index,atX,atZ,135))index=footprints;
    if(index!==footprints || terrainRevision!==revision || (atX-x)**2+(atZ-z)**2>12**2){
      cells.length=0;index=footprints;revision=terrainRevision;atX=x;atZ=z;
      for(const b of footprints.near(x,z,135)){
        if(!(b.height>=14) || b.heightEstimated)continue;
        let parts=cached.get(b);
        if(!parts){parts=fill(b);cached.set(b,parts);}
        for(const p of parts){
          const d2=(p.x-x)**2+(p.z-z)**2;
          if(d2>145**2)continue;
          const base=ground(p.x,p.z);
          if(Number.isFinite(base))cells.push({...p,d2,base,roof:base+Math.min(16,b.height*.55)});
        }
      }
      cells.sort((a,b)=>a.d2-b.d2);
    }
    const sun=direction?.[1]??0;
    shadow=sun>.2?Math.min(11,2.65*Math.sqrt(Math.max(0,1-sun*sun))/sun):11;
    return cells.length?hidden:null;
  };
}
