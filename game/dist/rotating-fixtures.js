import {roomPoint} from './room.js';

// Only update the marked band of the furniture buffer. Use world-space
// radii so even an oblique shop front cannot stretch a rigid moving piece.
// The surfaces in these bands use geometric normals from screen derivatives.
export function turnFixtures(room,marks,mesh){
  const attr=mesh.geometry.getAttribute('position'),positions=attr.array;
  const parts=marks.map(({pivot:[a,b],start,end,period})=>{
    const [x,z]=roomPoint(room,a,b);
    const local=positions.slice(start,end);
    for(let j=0;j<local.length;j+=3){local[j]-=x;local[j+2]-=z;}
    return {x,z,start,end,local,period,phase:0};
  });
  return dt=>{
    for(const p of parts){
      const {start,end,local,x,z}=p;
      p.phase=(p.phase+dt/p.period)%1;
      const c=Math.cos(p.phase*Math.PI*2),s=Math.sin(p.phase*Math.PI*2);
      for(let k=start;k<end;k+=3){
        const u=local[k-start],v=local[k-start+2];
        positions[k]=x+c*u-s*v;positions[k+2]=z+s*u+c*v;
      }
      if(attr.updateRanges.length>=64){
        attr.clearUpdateRanges();attr.addUpdateRange(0,positions.length);
      }else attr.addUpdateRange(start,end-start);
    }
    attr.needsUpdate=true;
  };
}
