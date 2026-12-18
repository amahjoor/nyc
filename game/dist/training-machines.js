import {roomPoint} from './room.js';

// Machines still share one room draw. Only retain a second copy of the
// moving faces of the occupied machine, in their exact resting positions.
export function trainingMachines(room,geometry,floor,moving){
  const position=geometry.attributes.position,vertices=position.array;
  const hand=room.tx*room.nz-room.tz*room.nx>0 ? 1:-1;
  const occupied=new Map();
  function dirty({start,end}){
    // A hidden room may go many frames between renderer uploads.
    if(!position.updateRanges.some(r=>r.start===start && r.count===end-start))
      position.addUpdateRange(start,end-start);
  }
  return function update(a,frame,owner=null){
    const machine=a?.blend>0?a.machine:null;
    let parts=occupied.get(machine)?.parts;
    for(const [fixture,entry] of occupied){
      if(entry.owner!==owner || fixture===machine)continue;
      for(const part of entry.parts){
        vertices.set(part.rest,part.start);
        dirty(part);
      }
      if(entry.parts.length)position.needsUpdate=true;
      occupied.delete(fixture);
    }
    if(!machine)return;
    if(!parts)parts=moving.filter(p=>p.fixture===machine)
      .map(p=>({...p,rest:vertices.slice(p.start,p.end)}));
    if(occupied.get(machine)?.owner!==owner)occupied.set(machine,{owner,parts});
    if(!parts.length)return;
    const {angle}=a.spot,dx=Math.sin(angle),dz=Math.cos(angle);
    const [fa,fb]=machine.face||[0,-1];
    const offset=machine.shape==='spinBike' ? .12:0;
    const [cx,cz]=roomPoint(room,machine.a+fa*offset,machine.b+fb*offset);
    const base=floor+(machine.y||0);
    for(const part of parts){
      const {name,side,rest,start}=part;
      let rise=0,advance=0,c=1,s=0,roll=0,y=0;
      if(name==='saddle' || name==='stem' || name==='stack')rise=frame[name];
      if(name==='bar' && frame.bar)[,rise,advance]=frame.bar;
      if(name==='carriage')advance=frame.slide;
      if(name==='belt'){
        const cycles=a.phase*(a.drill.id==='jog'?12:16);
        advance=-(cycles-Math.round(cycles))*.15*machine.d;
      }
      if(name==='pedal'){
        const h=.15*side*hand;
        rise=h*(Math.cos(frame.crank)-1);
        advance=h*Math.sin(frame.crank);
      }
      if(name==='crank' || name==='bag'){
        const angle=name==='crank'?frame.crank:-frame.swing;
        c=Math.cos(angle);s=Math.sin(angle);
        roll=name==='crank'?0:frame.sway;
        y=base+(name==='crank' ? .355:machine.h-.37);
      }
      const cr=Math.cos(roll),sr=Math.sin(roll);
      for(let j=0;j<rest.length;j+=3){
        let up=rise,fwd=advance,out=0;
        if(name==='crank' || name==='bag'){
          const x=rest[j]-cx,z=rest[j+2]-cz,h=rest[j+1]-y;
          const f=x*dx+z*dz,u=x*dz-z*dx;
          const height=h*c-f*s;
          up=height*cr-u*sr-h;
          fwd=h*s+f*(c-1);
          out=height*sr+u*(cr-1);
        }
        vertices[start+j]=rest[j]+dx*fwd+dz*out;
        vertices[start+j+1]=rest[j+1]+up;
        vertices[start+j+2]=rest[j+2]+dz*fwd-dx*out;
      }
      dirty(part);
    }
    position.needsUpdate=true;
  };
}
