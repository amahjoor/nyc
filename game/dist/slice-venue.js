import { roomPoint } from './room.js';
import { pathsFromDoor } from './room-walk.js';

export function pizzaVenue(room,floor,drops=[]){
  if(room?.place?.kind!=='pizza' || !room.register || !Number.isFinite(floor))return null;
  const nodes=pathsFromDoor(room,.25,.35);
  if(!nodes.length)return null;
  const space='room/'+room.place.id;
  function point(a,b,height,face=[0,0],reach=.93){
    const [x,z]=roomPoint(room,a,b),[ax,az]=roomPoint(room,a+face[0]*.67,b+face[1]*.67);
    let best=Infinity,spot=null;
    for(const node of nodes){
      const [sx,sz]=roomPoint(room,node.a,node.b);
      if(Math.hypot(sx-x,sz-z)>1.5)continue;
      const d=Math.hypot(sx-ax,sz-az);
      if(d<best){best=d;spot={sx,sz};}
    }
    return spot && {x,z,y:floor+height,...spot,floor,space,reach};
  }
  const stations=room.kitchen?.stations||[],at=kind=>stations.find(s=>s.kind===kind);
  const oven=at('oven'),board=at('board'),pass=at('pass'),reg=room.register;
  if(!oven||!pass)return null;
  const counter=pass.thing,workFace=[-1,0];
  const p={
    register:point(reg.a,reg.b,reg.up+.17,[-reg.da,-reg.db],1.35),
    oven:point(oven.a+oven.thing.w*.5,oven.b,.652,[1,0]),
    pass:point(pass.a,pass.b,pass.top,workFace),
    board:board && point(board.a,board.b,board.top,board.thing===counter?workFace:board.face),
  };
  if(p.board && board.thing.more?.workBoard)p.board.stocked=true;
  if(!p.board)p.board=point(counter.a,counter.b+counter.d*.5-.28,pass.top,workFace);
  if(!Object.values(p).every(Boolean))return null;
  p.register.counter=true;
  const guest=point(reg.a-reg.da*.84,reg.b-reg.db*.84,0,[-reg.da,-reg.db]);
  const {x,z,nx,nz,tx,tz,width,depth,skew,returns}=room;
  const layout={x,z,nx,nz,tx,tz,width,depth,skew,returns,floor};
  return {id:room.place.id,name:room.name,door:{x,z},layout,...p,guest,drops};
}
export function deliveryStops(room,fronts,ground,blocked,nameOf){
  const ordered=fronts.map(f=>({f,dist:Math.hypot(f.x-room.x,f.z-room.z)}))
    .filter(({f,dist})=>f.place.id!==room.place.id && dist>=19 && dist<=155)
    .sort((a,b)=>a.dist-b.dist);
  const drops=[];
  for(const {f} of ordered){
    const x=f.x+f.nx*1.45,z=f.z+f.nz*1.45;
    if(blocked(x,z)||drops.some(p=>Math.hypot(p.x-x,p.z-z)<16))continue;
    const floor=ground(x,z);
    if(!Number.isFinite(floor))continue;
    drops.push({id:f.place.id,name:nameOf(f.place),x,z,y:floor+1.08,sx:x,sz:z,floor,reach:2.0,space:'street',angle:Math.atan2(f.nx,f.nz)});
    if(drops.length===3)break;
  }
  return drops;
}
