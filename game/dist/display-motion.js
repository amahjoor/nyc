import {roomLocal,roomPoint} from './room.js';

// Advance by distance around a flat oval. Equal coupling lengths hold
// through the bends of the model railway.
export function ovalPose({run,radius:r},distance){
  const half=run+Math.PI*r,loop=2*half;
  distance=(distance%loop+loop)%loop;
  const s=distance>=half?-1:1;
  const t=distance%half;
  if(t<run)return {x:(t-.5*run)*s,z:-r*s,c:s,s:0};
  const angle=(t-run)/r;
  const c=s*Math.cos(angle),sin=s*Math.sin(angle);
  return {x:.5*run*s+r*sin,z:-r*c,c,s:sin};
}

export function displayPose(mark,elapsed){
  const time=mark.offset+elapsed*mark.speed;
  if(!mark.swim)return ovalPose(mark,time);
  // Vary speed a little on the long strokes. Even during a glide, the
  // centre of the fish follows the same tangent as the body.
  const t=elapsed*mark.swim,phase=mark.phase;
  const p=ovalPose(mark,time+.026*(Math.sin(t+phase)-Math.sin(phase)));
  if(mark.speed<0){p.c=-p.c;p.s=-p.s;}
  p.z+=.034;
  p.lift=.027*Math.sin(t*.57+phase);
  p.beat=1.1*Math.sin(5.831*t+phase);
  return p;
}

// Recover the original coordinates only once. The room can be mirrored
// and sheared. Both the rails and the rolling stock pass through that
// same map, including when a worker prepared the buffers.
export function displayMotion(room,marks,mesh){
  const position=mesh.geometry.attributes.position,buffer=position.array;
  const skew=room.skew||0;
  const parts=marks.map(mark=>{
    const {a,b,face:[da,db],start,end}=mark;
    const {x,z,c,s,beat,lift=0}=displayPose(mark,0);
    const local=new Float32Array(end-start);
    for(let k=start;k<end;k+=3){
      const p=roomLocal(room,buffer[k],buffer[k+2]);
      const u=(p.a-a)*db-(p.b-b)*da-x,v=(p.a-a)*da+(p.b-b)*db-z;
      local[k-start]=u*c+v*s;
      local[k-start+1]=buffer[k+1]-lift;
      local[k-start+2]=v*c-u*s;
      if(mark.swim)local[k-start+2]-=beat*Math.min(0,local[k-start]-.027)**2;
    }
    const [ox,oz]=roomPoint(room,a,b);
    const ux=(db-skew*da)*room.tx+da*room.nx,uz=(db-skew*da)*room.tz+da*room.nz;
    const vx=(da+skew*db)*room.tx-db*room.nx,vz=(da+skew*db)*room.tz-db*room.nz;
    return {mark,local,ox,oz,ux,uz,vx,vz};
  });
  // Merge adjoining parts. Separate aquariums can have thousands of
  // static vertices between the moving bands in the same draw.
  const ranges=[];
  for(const {start,end} of marks){
    if(ranges.at(-1)?.end===start)ranges.at(-1).end=end;
    else ranges.push({start,end});
  }
  let elapsed=0;
  return dt=>{
    if(!(dt>0))return;
    elapsed+=dt;
    for(const {mark,local,ox,oz,ux,uz,vx,vz} of parts){
      const {x,z,c,s,lift,beat}=displayPose(mark,elapsed);
      for(let k=mark.start,j=0;k<mark.end;k+=3,j+=3){
        const along=local[j];
        let across=local[j+2];
        if(mark.swim){
          const tail=Math.min(0,along-.027);
          across+=beat*tail*tail;
          buffer[k+1]=local[j+1]+lift;
        }
        const u=x+c*along-s*across,v=z+s*along+c*across;
        buffer[k]=ox+u*ux+v*vx;
        buffer[k+2]=oz+u*uz+v*vz;
      }
    }
    position.clearUpdateRanges();
    for(const {start,end} of ranges)position.addUpdateRange(start,end-start);
    position.needsUpdate=true;
  };
}
