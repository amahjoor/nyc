// Leave a continuous approach from the pavement into each usable doorway.
// The local axes can be mirrored. Measure the projected span of the whole
// collision capsule, including both ends of a bench or a row of bags.
export function blocksApproach(fronts,x,z,radius,half=0,tx=0,tz=0) {
  if(!fronts)return false;
  const reach=4+radius+half;
  for(const f of fronts) {
    const dx=x-f.x,dz=z-f.z;
    const driveway=f.place?.kind==='parking',space=driveway?reach+6:reach;
    if(Math.abs(dx)>space || Math.abs(dz)>space)continue;
    const along=dx*f.tx+dz*f.tz;
    const halfWidth=driveway?Math.min(4.8,(f.width??7)*.5)+.23:f.place?.kind==='school'?1.76:.62;
    if(Math.abs(along)>halfWidth+radius+half*Math.abs(tx*f.tx+tz*f.tz))continue;
    const out=dx*f.nx+dz*f.nz,extent=radius+half*Math.abs(tx*f.nx+tz*f.nz);
    if(out>=-extent && out<(driveway?8:3.55)+extent)return true;
  }
  return false;
}

// Furniture along a storefront can block a walk down the block even when
// every doorway opens freely. Project its footprint onto the kerb normal
// and leave a 1.25 m walking line, plus room for the fixtures at the edge.
export function fitsFrontage(edge,body) {
  if(!edge)return true;
  const out=(edge.x-body.x)*edge.nx+(edge.z-body.z)*edge.nz;
  const reach=body.radius+body.half*Math.abs(edge.nx*body.tx+edge.nz*body.tz);
  return out-reach>=1.25+.67;
}

// Slide an entire pile together, respecting the ends of its kerb run.
// If the block has no room for it, leave the path through to the street.
export function locatePile(fronts,edge,x,z,row,side=1,lanes=null,back=0) {
  const half=(row-1)*.26;
  for(const i of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6]) {
    const shift=i*side*.56;
    if(edge.before+shift<half+.6 || edge.after-shift<half+.6)continue;
    const px=x+edge.tx*shift,pz=z+edge.tz*shift;
    const blocked=(x,z)=>blocksApproach(fronts,x,z,.49,half,edge.tx,edge.tz) ||
      lanes?.overlaps(x,z,.49,half,edge.tx,edge.tz);
    if(!blocked(px,pz) && !(back && blocked(px-edge.nx*back,pz-edge.nz*back)))return {x:px,z:pz};
  }
  return null;
}
