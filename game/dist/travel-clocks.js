import {roomPoint} from './room.js';

const zones=[['LOS ANGELES',-3],['CHICAGO',-1],['NEW YORK',0]];

export function cities(room){
  const w=room.width,footprint=w-Math.min(w*.64,4.84);
  const hand=room.tx*room.nz-room.tz*room.nx>0?1:-1;
  const pitch=Math.min(.872,(footprint-.132)/3),r=Math.min(.296,pitch*.384);
  const mid=-room.finish.side*(w-footprint)/2;
  return zones.map(([label,offset],i)=>({label,offset,r,a:mid+hand*(i-1)*pitch,b:room.depth-.122,y:2.296,hand}));
}

export function clockLabels(ctx,room,inscription){
  for(const {a,y,label,r,hand} of cities(room))
    inscription(ctx,label,room.width/2+hand*a,3.1-y+r+.142,r*2.245,.116,'Arial, sans-serif','#283b46');
}

export function clockFaces(m,room,marks){
  for(const {a,b,r,y,hand,offset} of cities(room)){
    const point=(u,z,v)=>[a+hand*u,b+z,y+v];
    m.rod(point(0,.099,0),point(0,.024,0),r,0x433a31,5,r,32);
    m.rod(point(0,.037,0),point(0,.013,0),r*.929,0xf5f0d9,6,r*.934,32);
    for(let i=0;i<12;i++){
      const q=i*Math.PI/6;
      const at=d=>point(Math.sin(q)*d*r,.01,Math.cos(q)*d*r);
      m.rod(at(i%3?.76:.637),at(.846),r*.028,0x193140,5);
    }
    for(const minute of [false,true]){
      const start=m.mark(),z=minute?-.01:0;
      const width=r*(minute?.053:.076);
      m.box(a,b+z,width,.009,r*(minute?.923:.639),y-.084*r,minute?0x315465:0x16232d,5);
      marks.push({start,end:m.mark(),offset,minute,a,b:b+z,y,hand});
    }
    m.rod(point(0,.018,0),point(0,-.023,0),r*.063,0xa14833,5,r*.063,10);
  }
}

// Rotate the hands in the furniture batch only when the displayed minute
// changes. All angles refer to the original coordinates, so jumping to a
// different time of day does not accumulate error or require a new mesh.
export function clockMotion(room,floor,geometry,marks){
  const p=geometry.attributes.position,{array:buffer}=p;
  const {tx,tz}=room;
  const hands=marks.map(mark=>{
    const [x,z]=roomPoint(room,mark.a,mark.b);
    const flat=buffer.slice(mark.start,mark.end);
    return {...mark,flat,x,z,y:floor+mark.y};
  });
  let previous=-1;
  function set(hours){
    const mins=Math.floor(((hours*60)%1440+1440)%1440+.000001);
    if(previous===mins||!Number.isFinite(mins))return;
    previous=mins;
    for(const {minute,offset,flat,start,x,z,y,hand} of hands){
      const angle=2*Math.PI*(mins+offset*60)/(minute?60:720);
      const c=Math.cos(angle),s=Math.sin(angle)*hand;
      for(let i=0;i<flat.length;i+=3){
        const u=(flat[i]-x)*tx+(flat[i+2]-z)*tz;
        const v=flat[i+1]-y,move=u*(c-1)+v*s;
        buffer[start+i]=flat[i]+move*tx;
        buffer[start+i+1]=y+v*c-u*s;
        buffer[start+i+2]=flat[i+2]+move*tz;
      }
    }
    const from=hands[0].start,to=hands.at(-1).end;
    if(p.updateRanges.length>=4)p.clearUpdateRanges();
    p.addUpdateRange(from,to-from);
    p.needsUpdate=true;
  }
  set(12);
  return set;
}
