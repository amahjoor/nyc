// Back-of-house partitions use the pass, the line cook and the actual
// service aisle in the fitted floor plan. Small counter rooms stay open.
import {CEILING,roomLocal,crossesFixture} from './room.js';
import {shutIn} from './service-way.js';

export function backKitchen(room){
  const {width,depth,things,kitchen,style,staff}=room;
  if(!kitchen || !staff.some(s=>s.role==='cook'))return;
  const bar=style==='bar' && room.finish.galley;
  const pass=things.find(t=>t.shape==='passShelf');
  if(bar?width<6.55 || depth<8.45:style!=='fine'||!pass||width<5.7||depth<8.4)return;
  const half=width/2,front=bar?depth-2.199:pass.b;
  const left=bar?half-2.654:-half,right=bar?half:pass.a-pass.w/2;
  const span=right-left;
  if(span<1.2)return;
  const w=Math.min(1.31,span-.035);
  const a=bar?left+.175+w/2:right-Math.min(.46,(span-w)*.33)-w/2;
  const lo=a-w/2,hi=a+w/2;
  const wall=[];
  function panel(start,end,y=0,b=front,d=.116,deep=0){
    if(end-start<=.018)return;
    wall.push({shape:'kitchenWall',a:(start+end)/2,b,w:end-start,d,h:CEILING-y,y,
      color:room.wall,solid:y===0,cover:true,deep});
  }
  panel(left,lo);
  panel(hi,right);
  panel(lo,hi,2.17);
  if(bar){
    panel(left-.116,left,0,(front+depth)/2,depth-front,1);
  }else{
    // Run the wall above the heat lamps. The hatch preserves the shelf,
    // hanging tickets, the pickup slots and the cook's working side.
    panel(right,half,1.534);
  }
  const clear={a,b:front-.67},inside={a,b:front+.76};
  if(things.some(t=>t.solid && crossesFixture(clear,inside,t,.342)))return;
  if(wall.some(t=>t.solid && (staff.some(s=>crossesFixture(s,s,t,.27)) ||
    things.some(s=>s.solid && Math.abs(s.a-t.a)<(s.w+t.w)/2-.004 &&
      Math.abs(s.b-t.b)<(s.d+t.d)/2-.004))))return;
  const candidate={...room,things:[...things,...wall]};
  if(shutIn(candidate).length)return;
  room.things=candidate.things;
  // A dirty load travels back through the swinging doors. Prefer a free
  // place by the dishwasher, keeping the grill side for the cooks.
  const sink=things.find(t=>t.shape==='dishSink');
  const drop=sink?{a:sink.a,b:sink.b-sink.d/2-.465}:inside;
  const free=p=>!staff.some(s=>Math.hypot(s.a-p.a,s.b-p.b)<.556)
    && !candidate.things.some(t=>t.solid && crossesFixture(p,p,t,.25));
  kitchen.gate={a,b:front,w,bar,angle:0,hold:0,drop:free(drop)?drop:free(inside)?inside:null};
  if(!bar && room.board){
    room.board.b=front-.114;
    room.board.w=Math.min(room.board.w,pass.w-.279);
    room.board.a=pass.a;
    room.board.up=1.951;
  }
}

// Two light double-acting leaves. Let traffic clear the entire doorway
// before reversing direction. An idle cook beside the opening is ignored.
export function swingGate(view,dt,player){
  const room=view.plan,door=room.kitchen.gate;
  let closest=Infinity,side=0;
  const notice=p=>{
    if(!p || p.gone || p.sitting || p.reaction?.fall)return;
    const q=roomLocal(room,p.x,p.z),dx=Math.abs(q.a-door.a),dz=door.b-q.b;
    if(dx>door.w/2+.095 || Math.abs(dz)>1.12)return;
    const distance=Math.abs(dz)+.51*dx;
    if(distance>=closest || p!==player && Math.abs(dz)>.54 && !p.stride && !p.returning && !p.serviceOwner && !p.escape)return;
    side=dz>=0?1:-1;
    closest=distance;
  };
  notice(player);
  for(const p of view.actors||[])notice(p);
  for(const p of view.visitors||[])notice(p);
  if(side){
    door.hold=.39;
    if(Math.abs(door.angle)<.29)door.push=side;
  }else door.hold=Math.max(0,door.hold-dt);
  const target=door.hold>0?1.488*(door.push||side||1):0;
  if(target===door.angle)return false;
  const t=1-Math.exp(-Math.max(0,dt)*(target?12.8:5.7));
  door.angle+=(target-door.angle)*t;
  if(Math.abs(target-door.angle)<.002)door.angle=target;
  return true;
}
