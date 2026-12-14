// Oriented footprints in metres. A bus overhangs its axles by several
// metres, so checking only wheel positions misses a turning rear corner.
import {BUS_HALF_LENGTH,BUS_HALF_WIDTH} from './passenger-bus.js';

function box(p,l,w) {
  const a=p.angle||0;
  return {x:p.x,z:p.z,s:Math.sin(a),c:Math.cos(a),l,w};
}
export const busBody=p=>box(p,BUS_HALF_LENGTH,BUS_HALF_WIDTH);
export function carBody(car){
  const design=car.identity?.asset?.design;
  return box(car,(design?.L||4.6)*.5,(design?.W||1.84)*.5);
}

// Signed separation along the four possible separating axes. Positive
// leaves a gap. For contact, point from b back towards a on the shallowest
// axis and report the middle of the patch on the face of b.
export function roadGap(a,b,hit=null){
  const x=a.x-b.x,z=a.z-b.z;
  const f=Math.abs(a.c*b.c+a.s*b.s),t=Math.abs(a.c*b.s-a.s*b.c);
  const az=x*a.s+z*a.c,ax=x*a.c-z*a.s,bz=x*b.s+z*b.c,bx=x*b.c-z*b.s;
  const af=Math.abs(az)-a.l-(b.l*f+b.w*t);
  const ar=Math.abs(ax)-a.w-(b.w*f+b.l*t);
  const bf=Math.abs(bz)-b.l-(a.l*f+a.w*t);
  const br=Math.abs(bx)-b.w-(a.w*f+a.l*t);
  const gap=Math.max(af,ar,bf,br);
  if(hit && gap<0){
    let nx,nz;
    if(gap===bf){nx=b.s;nz=b.c;}
    else if(gap===br){nx=b.c;nz=-b.s;}
    else if(gap===af){nx=a.s;nz=a.c;}
    else {nx=a.c;nz=-a.s;}
    if(nx*x+nz*z<0){nx=-nx;nz=-nz;}
    const px=Math.max(-b.w,Math.min(b.w,bx)),pz=Math.max(-b.l,Math.min(b.l,bz));
    Object.assign(hit,{nx,nz,depth:-gap,x:b.x+px*b.c+pz*b.s,z:b.z-px*b.s+pz*b.c});
  }
  return gap;
}
