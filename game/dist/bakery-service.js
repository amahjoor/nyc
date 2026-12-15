// The register and the pickup shelf follow the case. The shop may
// have a second employee out on the floor with a much shorter route
// from the door, but that employee is not the one behind the glass.
import {shopAisle} from './room-walk.js';

function approach(view,target,side){
  const {plan}=view,{bar}=plan.finish;
  const aisle=shopAisle(view),skew=plan.skew||0,[da,db]=bar.face;
  // Find the normal in metres. On a skew lot the long edge of a side
  // counter runs diagonally across the rectangular street frame.
  const along=da?Math.hypot(1,skew):1;
  const x=da/along,z=da?-da*skew/along:db;
  const across=(target.a-bar.a)*da+(target.b-bar.b)*db;
  const reach=side*(bar.depth/2+.328)-across;
  const point={a:target.a+reach*(x-z*skew),b:target.b+reach*z};
  let best=null,score=Infinity;
  function consider(p){
    if(p.b<.42 || p.b>plan.depth-.32 || Math.abs(p.a)>plan.width*.5-.32 ||
       side*((p.a-bar.a)*da+(p.b-bar.b)*db)<bar.depth/2+.271)return;
    const dx=p.a-target.a+skew*(p.b-target.b),dz=p.b-target.b;
    const d=Math.hypot(dx,dz);
    if(d>1.125 || d>=score || !aisle.clear(p,p,.287))return;
    best={a:p.a,b:p.b,reach:true};score=d;
  }
  consider(point);
  if(best && aisle.nearest(best,true))return best;
  best=null;score=Infinity;
  for(const n of aisle.nodes)consider(n);
  return best;
}

// Leave a lane from the pickup shelf to the door. In a small shop
// there may be space for only the person being served.
function line(view,till,pickup){
  const {plan}=view,bar=plan.finish.bar,[da,db]=bar.face,aisle=shopAisle(view);
  const skew=plan.skew||0;
  const gap=(p,q)=>Math.hypot(p.a-q.a+skew*(p.b-q.b),p.b-q.b);
  const guests=pickup.map(p=>p.customer).filter(Boolean);
  const clear=n=>n.b>1 && n.b<till.b+.2 &&
    (n.a-bar.a)*da+(n.b-bar.b)*db<-bar.depth/2-.36 &&
    (n.b>2.1 || Math.abs(n.a+n.b*skew)>.86) &&
    guests.every(p=>gap(n,p)>.93) &&
    plan.staff.every(s=>gap(n,s)>.79) && plan.seats.every(s=>gap(n,s)>1.08) &&
    aisle.clear(n,n,.305);
  const nodes=aisle.nodes.filter(n=>n.b>=till.b-3.7 && gap(n,till)<4 && clear(n));
  const spots=[till];
  for(let i=1;i<4;i++){
    const last=spots.at(-1);
    let best=null,cost=Infinity;
    for(const node of nodes){
      if(node.b>=last.b-.43 || !spots.every(s=>gap(s,node)>.85))continue;
      const d=gap(node,last);
      const score=d+.46*Math.abs(node.a-last.a+skew*(node.b-last.b));
      if(d>1.54 || score>=cost || !aisle.clear(node,last,.256))continue;
      best=node;cost=score;
    }
    if(!best)break;
    spots.push(best);
  }
  return spots;
}

export function pastryRoute(view){
  const room=view.plan,till=room.register;
  const staff=till && room.staff[till.clerk];
  if(!staff || !room.finish?.bakery || !room.kitchen?.pickup)return null;
  const service=approach(view,till,-1);
  if(!service)return null;
  const aisle=shopAisle(view);
  const path=aisle.route({a:0,b:.5},service);
  if(!path)return null;
  const pickup=room.kitchen.pickup.map(spot=>{
    const customer=approach(view,spot,-1),worker=approach(view,spot,1);
    return {customer,worker};
  });
  if(!pickup[0]?.worker || !pickup[0].customer)return null;
  return {staff,path,pickup,queue:line(view,service,pickup)};
}

// Reserve a real position before accepting payment. The two actors
// draw the order themselves, so no second serving is spawned here.
export function holdPickup(view,pass,drink){
  const routes=view.route.pickup;
  const index=pass.slots.findIndex((s,i)=>typeof s==='number' && routes[i]?.customer && routes[i].worker);
  if(index<0)return null;
  const {top}=pass;
  const spot={...pass.pickup[index],y:drink?top:0,h:top,surface:top,
    face:view.plan.finish.bar.face,index,drink,handed:true};
  pass.slots[index]=spot;
  return spot;
}
