import {roomPoint,roomLocal} from './room.js';
import {roomKind} from './places.js';

// Bigger sites use the same wall coordinates as shops. Standardise the
// tangent so that local +Z points into the building without mirroring signs.
export function siteFrame(front){
  const {x,z,nx,nz,building,place}=front;
  return {x,z,nx,nz,tx:-nz,tz:nx,building,place,id:place.id};
}

// Intersect horizontal lines in the entrance's frame with the exact lot
// outline, including light wells. Only the interval connected to the door
// is available. A wide back wing must not bridge a courtyard.
function section(rings,b){
  let lo=-Infinity,hi=Infinity;
  for(const [i,ring] of rings.entries()){
    let inside=false;
    for(let j=0,k=ring.length-1;j<ring.length;k=j++){
      const v=ring[j],w=ring[k];
      if((v.b>b)===(w.b>b))continue;
      const a=v.a+(b-v.b)*(w.a-v.a)/(w.b-v.b);
      if(a>0){hi=Math.min(hi,a);inside=!inside;}
      else lo=Math.max(lo,a);
    }
    if(inside!==(i===0))return null;
  }
  return {lo:lo+.13,hi:hi-.13};
}

function outlines(site,neighbors){
  const local=([x,z])=>roomLocal(site,x,z);
  const {building,place}=site;
  const rings=[building.polygon,...(building.holes||[])].map(r=>r.map(local));
  // Keep another tenant's actual sales floor clear, even when their
  // entrance is on the perpendicular face of the building.
  for(const f of neighbors){
    if(f.building!==building || f.place.id===place.id || f.place.kind===place.kind)continue;
    const w=Math.min(f.width,9)/2;
    const depth=roomKind(f.place)?Math.min(f.maxDepth??12,12):.5;
    rings.push([[-w,0],[w,0],[w,depth],[-w,depth]].map(([a,b])=>local(roomPoint(f,a,b))));
  }
  return rings;
}

export function fitSite(front,neighbors,{minWidth,maxWidth,minDepth,maxDepth,opening,neck=0,skew=0}){
  if(!front.building?.polygon || front.width<opening)return;
  const site=siteFrame(front);
  if(skew)site.skew=skew;
  const rings=outlines(site,neighbors);
  const samples=new Set([.05,maxDepth,minDepth]);
  // The ends of every slice are linear between consecutive vertices.
  // Include both sides of every vertex, even a very narrow recess.
  for(const ring of rings)for(const {b} of ring)for(const d of [b-.002,b+.002])
    if(d>.05 && d<maxDepth)samples.add(d);
  for(let b=1;b<maxDepth;b++)samples.add(b);
  const levels=[];
  for(const b of [...samples].sort((a,b)=>a-b)){
    const cut=section(rings,b);
    if(!cut || cut.hi-cut.lo<opening)break;
    levels.push({...cut,b});
  }
  let best=null;
  const door=Math.min(9.6,front.width)/2;
  for(const joint of neck?[0,6,9,13]:[0]){
    let lo=-maxWidth,hi=maxWidth,left=-door,right=door;
    for(const c of levels){
      if(c.b<=joint+.01){left=Math.max(left,c.lo);right=Math.min(right,c.hi);}
      if(c.b<joint-.01)continue;
      lo=Math.max(c.lo,lo);hi=Math.min(c.hi,hi);
      if(hi-lo<minWidth)break;
      const depth=c.b-.15;
      if(depth<minDepth || depth-joint<6)continue;
      const width=Math.min(maxWidth,hi-lo);
      const mid=Math.min(hi-width/2,Math.max(lo+width/2,0));
      const a0=mid-width/2,a1=mid+width/2;
      const b0=Math.max(left,a0),b1=Math.min(right,a1);
      if(b1-b0<opening)continue;
      const score=width*(depth-joint)+(b1-b0)*joint*.7;
      if(!best || score>best.score)best={score,lo:a0,hi:a1,depth,width,joint,left:b0,right:b1};
    }
  }
  if(!best)return;
  const {lo,hi,depth,joint,left,right}=best;
  const parts=[];
  function add(l,r,start,end){
    const [x,z]=roomPoint(site,(l+r)/2,start);
    parts.push({x,z,tx:site.tx,tz:site.tz,nx:site.nx,nz:site.nz,width:r-l,depth:end-start});
  }
  if(joint)add(left,right,0,joint);
  add(lo,hi,joint,depth);
  return Object.assign(site,best,{parts});
}

export function inSite(layout,a,b,margin=0){
  if(b< -margin || b>layout.depth+margin)return false;
  const hall=b>=layout.joint-margin;
  return a>=(hall?layout.lo:layout.left)-margin && a<=(hall?layout.hi:layout.right)+margin;
}

export function siteBounds(site){
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const a of [site.lo,site.hi])for(const b of [0,site.depth]){
    const [x,z]=roomPoint(site,a,b);
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);
    minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
  }
  return {minX,maxX,minZ,maxZ};
}
