import {roomPoint} from './room.js';

// A rib fixed to the drum circles its axle. Fabric is picked up with
// it, then drops through the middle much faster than it was raised.
// Animate from rest coordinates to keep successive cycles drift-free.
export function laundryMotion(room,floor,drums,mesh){
  const attr=mesh.geometry.getAttribute('position'),positions=attr.array;
  const dx=room.tx*(room.skew||0)-room.nx,dz=room.tz*(room.skew||0)-room.nz;
  const turns=drums.map(({pivot:[a,b,y],start,end,loads,period,delay})=>{
    const [x,z]=roomPoint(room,a,b),center=floor+y,rest=positions.slice(start,end);
    // A curved or sloping facade may shear the b axis. Measure the
    // horizontal radius in shop coordinates before applying the rotation.
    const radius=new Float32Array(rest.length/3);
    for(let j=0;j<rest.length;j+=3){
      radius[j/3]=-(rest[j]-x)*room.nx-(rest[j+2]-z)*room.nz;
      rest[j+1]-=center;
    }
    return {start,end,loads,period,time:delay,center,rest,radius};
  });
  return dt=>{
    for(const t of turns){
      const {start,end,loads,period,rest,radius,center}=t;
      t.time=(t.time+dt)%(period*10);
      // Ramp to a standstill and reverse every four turns.
      let p=t.time/period%5;
      const sign=t.time/period<5?1:-1;
      p=p<.6?p*p/1.2:p<4?p-.3:p<4.6?4-(4.6-p)**2/1.2:4;
      const spin=p*sign*2*Math.PI,cs=Math.cos(spin),sn=Math.sin(spin);
      let lo=start;
      for(const part of loads){
        let u=0,v=0;
        if(part.r){
          const step=(p+part.phase)%1,theta=Math.min(1,step/.64)*2.28;
          const fall=Math.max(0,(step-.64)/.36);
          const reach=sign*part.r*Math.sin(theta)*(1-fall**1.47);
          const rise=-part.r*(Math.cos(theta)*(1-fall*fall)+fall*fall);
          const run=Math.min(1,p*1.5,(4-p)*1.5),ease=run*run*(3-2*run);
          const {b,h}=part;
          u=b+ease*(reach-b)-(b*cs-h*sn);
          v=h+ease*(rise-h)-(b*sn+h*cs);
        }
        for(let i=lo;i<part.end;i+=3){
          const j=i-start,h=rest[j+1],b=radius[j/3],move=b*(cs-1)-h*sn+u;
          positions[i]=rest[j]+dx*move;
          positions[i+1]=center+b*sn+h*cs+v;
          positions[i+2]=rest[j+2]+dz*move;
        }
        lo=part.end;
      }
      if(attr.updateRanges.length>=64){
        attr.clearUpdateRanges();attr.addUpdateRange(0,positions.length);
      }else attr.addUpdateRange(start,end-start);
    }
    attr.needsUpdate=true;
  };
}
