import {roomPoint} from './room.js';

// A pair of cooler panes has two parallel tracks. Keep the handles and
// reflections in the existing opaque and glass draws. Only their ranges
// of vertices change. Always translate from the closed position, as these
// are single precision world coordinates, sometimes kilometres from zero.
function slidingPart(mesh,[first,end],dx,dz){
  const attr=mesh.geometry.attributes.position;
  const from=attr.array.slice(first,end);
  return slide=>{
    const x=slide*dx,z=slide*dz;
    for(let i=0;i<from.length;i+=3){
      attr.array[first+i]=from[i]+x;attr.array[first+i+2]=from[i+2]+z;
    }
    if(attr.updateRanges.length<64)attr.addUpdateRange(first,end-first);
    else{
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,attr.array.length);
    }
    attr.needsUpdate=true;
  };
}

export function coolerDoors(room,panes,model,glass){
  const pairs=[];
  for(let i=0;i<panes.length;i+=2){
    const {t,x,dx}=panes[i],[da,db]=t.face,front=(da?t.w:t.d)/2;
    const [cx,cz]=roomPoint(room,0,0),[nx,nz]=roomPoint(room,dx*db,-dx*da);
    const parts=panes.slice(i,i+2).map(p=>{
      const draw=slidingPart(model,p.frame,nx-cx,nz-cz),pane=slidingPart(glass,p.glass,nx-cx,nz-cz);
      return s=>{draw(s);pane(s)};
    });
    pairs.push({fixture:t,a:t.a+da*front,b:t.b+db*front,da,db,mid:x+dx/2,dx,parts,at:0,wish:0,delay:0});
  }
  function open(at,weight,fixture){
    if(!at)return;
    for(const p of pairs){
      if(fixture && fixture!==p.fixture)continue;
      const a=at.a-p.a,b=at.b-p.b,d=p.da*a+p.db*b,u=a*p.db-b*p.da-p.mid;
      if(d<-.224 || d>.884 || Math.abs(u)>=p.dx || Math.abs(p.wish)>=weight)continue;
      p.wish=u<0?weight:-weight;
    }
  }
  function attend(person){
    const job=person.visit||person.serviceOwner;
    if(!job?.slot || job.collected && !job.task?.shelf)return;
    const at=job.slot;
    const [x,z]=roomPoint(room,at.a,at.b);
    if(Math.hypot(x-person.x,z-person.z)<1.2)open(at,2);
  }
  return (view,browse,dt)=>{
    if(dt<=0)return;
    for(const p of pairs)p.wish=0;
    // Standing next to glass is not a request to open it. The shopping
    // panel owns this intent, including the item inspection screen.
    if(browse?.room?.place.id===room.place.id){
      const {slot}=browse;
      if(!browse.room.grocerySlots)open(browse.room,1);
      else if(slot && Math.hypot(browse.room.a-slot.a,browse.room.b-slot.b)<=1.23)open(slot,1,slot.fixture);
    }
    for(const a of view.actors)attend(a);
    for(const a of view.visitors||[])attend(a);
    for(const p of pairs){
      const sign=Math.sign(p.wish);
      p.delay=sign?.39:Math.max(0,p.delay-dt);
      const target=sign || (p.delay?Math.sign(p.at):0);
      const limit=Math.min(.1,dt)*(target?3.17:1.96);
      const value=p.at+Math.max(-limit,Math.min(limit,target-p.at));
      if(p.at===value)continue;
      const ease=s=>s*s*(3-2*s);
      for(let i=0;i<2;i++){
        const m=i===0?1:-1;
        if(m*p.at>0 || m*value>0)p.parts[i](m*ease(Math.max(0,m*value)));
      }
      p.at=value;
    }
  };
}
