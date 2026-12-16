// The register and the pickup shelf follow the case. The shop may
// have a second employee out on the floor with a much shorter route
// from the door, but that employee is not the one behind the glass.
import {shopAisle} from './room-walk.js';

function approach(view,target,side,bar=view.plan.finish.bar){
  const {plan}=view;
  const aisle=shopAisle(view),skew=plan.skew||0,[da,db]=bar.face;
  // Find the normal in metres. On a skew lot the long edge of a side
  // counter runs diagonally across the rectangular street frame.
  const along=da?Math.hypot(1,skew):1;
  const x=da/along,z=da?-da*skew/along:db;
  const across=(target.a-bar.a)*da+(target.b-bar.b)*db;
  const reach=side*(bar.depth/2+.328)-across;
  const point={a:target.a+reach*(x-z*skew),b:target.b+reach*z};
  // In a kiosk the pickup dot can be closer to the back wall than
  // the worker's shoulders. Slide along the bar, staying on this side.
  if(da)point.b=Math.max(.42,Math.min(plan.depth-.32,point.b));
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

// Coffee counters have a shallow pickup ledge on the long side of
// the machine. Both hands should meet at its painted cup position.
export function coffeePickup(view){
  const {things}=view.plan;
  const spot=things.find(t=>t.more?.pickup);
  const rail=things.find(t=>t.counter==='coffee');
  if(!spot || !rail)return null;
  const bar={a:rail.a,b:rail.b,depth:rail.w,face:[-1,0]};
  const customer=approach(view,spot,-1,bar);
  const worker=approach(view,spot,1,bar);
  return customer && worker?{customer,worker,spot}:null;
}


// The till stays in reach while the server sets the drink down.
export function counterLanding(view){
  const {things,register}=view.plan;
  const rail=things.find(t=>t.counter==='coffee');
  const top=things.find(t=>t.counter==='worktop');
  if(!rail || !top || !register)return null;
  const bar={a:rail.a,b:rail.b,depth:rail.w,face:[-1,0]};
  const y=top.y+top.h;
  for(const gap of [.62,.48,.79,.39]){
    const b=register.b+gap;
    if(b>top.b+top.d*.5-.096)continue;
    // Allow space for the handle and the server's fingers on both
    // sides. Keep the other pickup clear for a waiting guest.
    if(things.some(t=>t!==top && t.y>=y-.01 && Math.abs(t.a-rail.a)<.35+t.w*.5 &&
      Math.abs(t.b-b)<.152+t.d*.5))continue;
    const spot={a:rail.a-.018,b,y,face:[1,0],temporary:true};
    const worker=approach(view,spot,1,bar);
    if(worker)return {spot,worker};
  }
  // The pickup mark on a short one-person counter is right beside
  // the till. The same server handles every ticket in that lane.
  if(view.plan.staff.length===1){
    const rail=coffeePickup(view);
    if(rail && Math.hypot(rail.spot.a-register.a,rail.spot.b-register.b)<1.12){
      return {worker:rail.worker,spot:{...rail.spot,a:bar.a-.018,temporary:true}};
    }
  }
  return null;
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

// Both people can take a half-step closer when passing a cone.
export function conePickup(view,spot,route,height=1.7){
  const aisle=shopAisle(view);
  const distance=(p,q)=>Math.hypot(p.a-q.a+(view.plan.skew||0)*(p.b-q.b),p.b-q.b);
  function stepIn(from){
    const gap=distance(from,spot),step=Math.min(.117,gap-.58)/gap;
    if(step<=0)return from;
    const point={a:from.a+step*(spot.a-from.a),b:from.b+step*(spot.b-from.b),reach:true};
    return aisle.clear(from,point,.193)?point:from;
  }
  const worker=stepIn(route.worker),customer=stepIn(route.customer);
  // Offer over the near lip for a short guest. The clerk keeps
  // the upper grip until the other hand closes around the sleeve.
  const gap=distance(customer,spot);
  const shift=Math.max(0,Math.min(gap-.477,.184,(1.562-height)*1.01))/gap;
  if(shift>0){
    spot.a+=shift*(customer.a-spot.a);
    spot.b+=shift*(customer.b-spot.b);
  }
  return {worker,customer};
}
