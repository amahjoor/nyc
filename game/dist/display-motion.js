import {roomLocal,roomPoint} from './room.js';

// A stadium-shaped railway. Distance, not angle, drives the carriages,
// so equally spaced couplers stay together coming out of the bends.
export function trainPose({run,radius:r},distance){
  const half=run+Math.PI*r,loop=2*half;
  distance=(distance%loop+loop)%loop;
  const s=distance>=half?-1:1;
  const t=distance%half;
  if(t<run)return {x:(t-.5*run)*s,z:-r*s,c:s,s:0};
  const angle=(t-run)/r;
  const c=s*Math.cos(angle),sin=s*Math.sin(angle);
  return {x:.5*run*s+r*sin,z:-r*c,c,s:sin};
}

// Recover the original coordinates only once. The room can be mirrored
// and sheared. Both the rails and the rolling stock pass through that
// same map, including when a worker prepared the buffers.
export function displayMotion(room,marks,mesh){
  const position=mesh.geometry.attributes.position,buffer=position.array;
  const skew=room.skew||0;
  const parts=marks.map(mark=>{
    const {a,b,face:[da,db],start,end,offset}=mark;
    const {x,z,c,s}=trainPose(mark,offset);
    const local=new Float32Array(end-start);
    for(let k=start;k<end;k+=3){
      const p=roomLocal(room,buffer[k],buffer[k+2]);
      const u=(p.a-a)*db-(p.b-b)*da-x,v=(p.a-a)*da+(p.b-b)*db-z;
      local[k-start]=u*c+v*s;
      local[k-start+2]=v*c-u*s;
    }
    const [ox,oz]=roomPoint(room,a,b);
    const ux=(db-skew*da)*room.tx+da*room.nx,uz=(db-skew*da)*room.tz+da*room.nz;
    const vx=(da+skew*db)*room.tx-db*room.nx,vz=(da+skew*db)*room.tz-db*room.nz;
    return {mark,local,ox,oz,ux,uz,vx,vz};
  });
  let elapsed=0;
  return dt=>{
    if(!(dt>0))return;
    elapsed+=dt;
    for(const {mark,local,ox,oz,ux,uz,vx,vz} of parts){
      const {x,z,c,s}=trainPose(mark,mark.offset+elapsed*mark.speed);
      for(let k=mark.start,j=0;k<mark.end;k+=3,j+=3){
        const u=x+c*local[j]-s*local[j+2],v=z+s*local[j]+c*local[j+2];
        buffer[k]=ox+u*ux+v*vx;
        buffer[k+2]=oz+u*uz+v*vz;
      }
    }
    // All carriages form one contiguous band of the furniture buffer.
    // A shop can remain out of frame for hundreds of ticks.
    position.clearUpdateRanges();
    position.addUpdateRange(marks[0].start,marks.at(-1).end-marks[0].start);
    position.needsUpdate=true;
  };
}
