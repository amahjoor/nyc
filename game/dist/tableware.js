import {roomLocal} from './room.js';
import {drinkAtSeat} from './service-timing.js';
import {shopAisle} from './room-walk.js';
import {flatwarePlace,platePosition,plateSeat,tableTarget} from './dining-place.js';
import {formalSetting} from './place-setting.js';

export function tableware(room,table,items){
  const {a,b}=table,marks=[];
  const mark=([a,b],radius)=>marks.push({a,b,radius});
  const setting=room.style==='fine' && room.things.find(t=>t.shape==='placeSetting' && t.a===a && t.b===b);
  if(setting){
    const {settings,light,across}=formalSetting(setting,room);
    mark(light,.077);
    for(const {x,z,p,stem,cloth} of settings){
      mark([x,z],.126);mark(stem,.046);
      for(const t of [-.074,0,.074]){
        for(const side of [-1,1])mark(p(.154*side,t),.013);
        mark([cloth[0]+(across?t:0),cloth[1]+(across?0:t)],.048);
      }
    }
  }
  if(table.cafeSet){
    // Footprints of the metal napkin dispenser and the two shakers.
    mark([a+.172,b+.084],.082);
    for(const side of [-1,1])mark([a+.045,b+.084+side*.043],.031);
  }else if(table.bar){
    const taps=room.things.find(t=>t.shape==='draftTaps');
    if(taps)for(const db of [-.19,0,.19])mark([taps.a,taps.b+db],.161);
  }else if(room.finish?.night){
    mark([a+(table.round && !room.finish.dance ? .141 : 0),b],.075);
    for(const s of [-1,1])mark([a-.113*s,b+.174*s],.064);
  }else if(table.plateOffset!=null)mark([a,b],.238);
  else if(!setting)mark([a,b],.089);
  for(const item of items){
    if(item.state!=='table' && item.state!=='eating')continue;
    if(item.drink && item.spot)mark([item.spot.a,item.spot.b],.072);
    else {
      const plate=platePosition(room,table,item.setting);
      mark([plate.a,plate.b],.163);
    }
  }
  return marks;
}

// Account for furniture, walls and the seated guest when choosing a spot
// on an otherwise clear tabletop. Refine the exact stance in servingEdge.
export function serviceReach(view,table,guest,paths=shopAisle(view)){
  const room=view.plan,skew=room.skew||0;
  const aisle=table.bar?[]:paths.nodes.filter(n=>Math.abs(n.a)<room.width*.5-.243 &&
    n.b>.264 && n.b<room.depth-.248 && Math.hypot(n.a-table.a,n.b-table.b)<1.57 &&
    Math.hypot(n.a-guest.a,n.b-guest.b)>.587 && (table.h>.95 || paths.clear(n,n,.212)));
  return (a,b)=>{
    if(!aisle.length)return 0;
    let near=Infinity;
    for(const edge of aisle){
      const dz=edge.b-b,dx=edge.a-a+skew*dz;
      near=Math.min(near,dx*dx+dz*dz);
    }
    return Math.max(0,Math.sqrt(near)-.734);
  };
}

// Reserve the same plate space whether the guest orders food or a drink
// first. Measure clearances in metres, including along skew frontages.
export function glassPlace(view,table,seat,{reservePlate=true,clearAfter=true}={}){
  const room=view.plan;
  const spot=(u,v)=>{
    const a=table.a+u,b=table.b+v;
    // Turn the handle toward the hand beside the plate, even on a
    // mirrored frontage. A mug's handle is on its local positive X axis.
    const face=Math.abs(seat.a-table.a)>Math.abs(seat.b-table.b)?
      [Math.sign(seat.b-b)||1,0]:[0,Math.sign(a-seat.a)||1];
    return {...table,a,b,y:(table.y||0)+table.h,face,temporary:true};
  };
  // Bakery tables keep the napkin holder and sugar jars on the
  // positive side. Give each guest the near corner of the clear half.
  if(table.cafeSet && !reservePlate && !clearAfter)return spot(-.146,.152*Math.sign(seat.b-table.b));
  if(table.bar){
    // Where the tap tower pushes a plate down the rail, slide the
    // glass along the guest's side of the taps, within an arm's reach.
    const shift=seat.b-table.b;
    if(Math.abs(shift)>.151)return spot(.14,Math.sign(shift)*(reservePlate?.268:.232));
    const side=table.drinkSide*.278;
    // A diagonal lot carries the far end of the glass row away from
    // the guest. Use the spare depth on the guest's side of the bar.
    const depth=seat.a-table.a+(room.skew||0)*(shift-side);
    return spot(Math.max(table.drinkOffset||0,Math.min(.14,depth-.681)),side);
  }
  if(table.shelf){
    // With no plate to make room for, leave the mug near the inner
    // edge so a server can reach over the stool after the guest leaves.
    if(clearAfter && !reservePlate)return spot(.114*Math.sign(seat.a-table.a),table.drinkSide*.173);
    return spot(0,table.drinkSide*.26);
  }
  const plate=plateSeat(room,table,seat),extra=reservePlate || clearAfter?serviceReach(view,table,seat):()=>0;
  const marks=tableware(room,table,[]);
  const tool=reservePlate && flatwarePlace(room,table,seat,plate);
  if(tool)for(const u of [-.081,-.024,.034,.092,.15]){
    const p=roomLocal(room,tool.gx+tool.dx*u,tool.gz+tool.dz*u);
    marks.push({...p,radius:.038});
  }
  const skew=room.skew||0;
  const distance=(a,b,p)=>Math.hypot(a-p.a+skew*(b-p.b),b-p.b);
  const across=Math.abs(seat.a-table.a)>Math.abs(seat.b-table.b);
  const aw=table.w*.5-.082,bw=table.d*.5-.082;
  const na=Math.max(2,Math.ceil(aw/.039)),nb=Math.max(2,Math.ceil(bw/.039));
  let best=Infinity,x=0,z=0;
  for(let i=-na;i<=na;i++)for(let j=-nb;j<=nb;j++){
    const u=aw*i/na,v=bw*j/nb;
    if(table.round && Math.hypot(u,v)>Math.min(aw,bw))continue;
    const a=table.a+u,b=table.b+v;
    const gap=distance(a,b,plate);
    const side=Math.abs(across?b-plate.b:a-plate.a);
    const hand=distance(a,b,seat);
    let score=Math.max(0,hand-.74)*4+Math.abs(hand-.532)+.46*Math.abs(side-.26)+.38*Math.abs(gap-.267);
    if(reservePlate)score+=Math.max(0,.232-gap)*32+1.65*extra(a,b);
    else if(clearAfter)score+=3.28*extra(a,b);
    for(const mark of marks)score+=Math.max(0,mark.radius+.066-distance(a,b,mark))*12;
    if(score<best){x=u;z=v;best=score;}
  }
  return spot(x,z);
}

export function glassTarget(view,spot){
  return tableTarget(view,spot,{a:spot.a,b:spot.b,surface:spot.y,face:spot.face});
}

export function guestGlass(view,spot){
  const {x,z}=view.plan;
  return drinkAtSeat({...glassTarget(view,spot),street:{x,z}});
}
