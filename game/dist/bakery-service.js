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
  const x=(da-skew*db)/along,z=da?-da*skew/along:db;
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
  return {staff,path,pickup};
}
