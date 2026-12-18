// One coordinate for the serving, the utensil target and each subsequent
// portion. Use the occupied side of a table, keeping the centre of a
// barbecue free and leaving space for the cutlery at the near edge.
import {roomPoint,roomLocal} from './room.js';
import {formalSetting} from './place-setting.js';
import {dishStyle,liftFromPlate} from './food-catalog.js';

// A wall ledge can be one collision surface but several independent
// places. Assign them after clipping the room to the building footprint.
export function seatLedges(room){
  for(const ledge of room.things){
    if(ledge.shape!=='barShelf' && (!ledge.ledge || ledge.shape==='table'))continue;
    const seats=room.seats.filter(s=>!s.counterPlace && s.seatKind==='stool' && s.da===1 &&
      Math.abs(s.b-ledge.b)<ledge.d/2 && ledge.a>s.a && ledge.a-s.a<.865);
    for(const s of seats){
      const end=ledge.d/2-Math.abs(s.b-ledge.b);
      let d=Math.min(.947,2*end);
      for(const other of seats)if(s!==other)d=Math.min(d,Math.abs(s.b-other.b));
      s.counterPlace={shape:'table',shelf:true,face:[-1,0],a:ledge.a,b:s.b,
        w:ledge.w,d,h:(ledge.y||0)+ledge.h,drinkOffset:0,drinkSide:s.b>room.depth-.84?1:-1};
    }
  }
}

// A table beside the stool, on the far side of the next guest, cannot
// take this order even if its centre is slightly ahead of the player.
export function tableForSeat(room,seat){
  if(seat.counterPlace)return seat.counterPlace;
  let best,near=1.66;
  for(const t of room.things){
    if(t.shape!=='table')continue;
    const a=t.a-seat.a,b=t.b-seat.b;
    if(a*seat.da+b*seat.db<=0 || Math.abs(a*seat.db-b*seat.da)>(seat.da?t.d:t.w)/2+.02)continue;
    const gap=Math.hypot(a,b);
    if(gap<near){best=t;near=gap;}
  }
  return best||null;
}

// Orders, utensils and service meshes are keyed by place, while staff
// clear a whole physical top. Keep the original key for the first place.
// Tiny two-tops that cannot hold two plates still have just one setting.
const places=new WeakMap();
export function serviceTable(room,seat){
  if(seat.counterPlace)return seat.counterPlace;
  let keys=places.get(room);
  if(!keys){
    keys=new Map();
    const grouped=new Map();
    for(const s of room.seats){
      if(s.counterPlace)continue;
      const table=tableForSeat(room,s);
      if(!table)continue;
      if(!grouped.has(table))grouped.set(table,[]);
      const others=grouped.get(table);
      const p=plateSeat(room,table,s);
      const [x,z]=roomPoint(room,p.a,p.b);
      let mark=others.find(m=>Math.hypot(x-m.x,z-m.z)<.335);
      if(!mark){
        mark={x,z,key:others.length?{...table,sharedTop:table}:table};
        others.push(mark);
      }
      keys.set(s,mark.key);
    }
    places.set(room,keys);
  }
  return keys.get(seat)||null;
}
export const tabletop=place=>place?.sharedTop||place;

const limit=(value,n)=>Math.max(-n,Math.min(n,value));
const spoons=new Set(['miso','mushroom-soup','soup','wonton-soup','tom-yum','kimchi-jjigae',
  'bibimbap','borscht','goulash','chowder','matzo-ball','acai','ice-cream-cup','sundae','banana-split']);
const sticks=new Set(['sushi','kimbap','nigiri','lo-mein','ramen','pho','mixian','japchae','gyoza','tempura',
  'dumplings','scallion-pancake','chow-fun','dim-sum','tteokbokki','bulgogi','edamame','stir-fry','orange-chicken','korean-fried-chicken']);
const riceRolls=new Set(['sushi','kimbap']);
const noodles=new Set(['ramen','pho','mixian','japchae','lo-mein','pasta','meatballs','pad-thai','chow-fun','alfredo']);

// A charger is part of the room mesh. Serve on the one by this chair
// rather than putting the order over a lamp or halfway across the table.
function charger(room,table,seat){
  if(room.style!=='fine')return null;
  const fixture=room.things.find(t=>t.shape==='placeSetting' && t.a===table.a && t.b===table.b);
  if(!fixture)return null;
  const distance=({x,z})=>Math.hypot(x-seat.a,z-seat.b);
  return formalSetting(fixture,room).settings.reduce((a,b)=>distance(a)<=distance(b)?a:b);
}

export function plateSeat(room,table,seat){
  const inset=width=>Math.max(0,width*.5-.194);
  const delta=(p,q,span)=>limit((p-q)*.57,inset(span));
  const skew=room.skew||0;
  const base=charger(room,table,seat);
  const b=base?.z??(table.bar?table.b:table.b+delta(seat.b,table.b,table.d));
  const a=base?.x??table.a+(table.plateOffset??limit(delta(seat.a,table.a,table.w)
    +skew*(seat.b-b),Math.min(.24,inset(table.w))));
  return {a,b,surface:(table.y||0)+table.h+(base?.022:.001)};
}

// Lay a loose utensil alongside the plate for a casual place setting.
// Reserve the same space when a drink arrives before the food. Measure
// reach in metres, but keep both ends within the local tabletop outline.
export function flatwarePlace(room,table,seat,plate){
  if(room.style==='fine' || !table.w || !table.d)return;
  const {a,b}=plate;
  const across=Math.abs(seat.a-table.a)>Math.abs(seat.b-table.b);
  const [x,z]=roomPoint(room,a,b),[cx,cz]=roomPoint(room,seat.a,seat.b);
  const [ax,az]=across?roomPoint(room,a+Math.sign(table.a-seat.a),b):
    roomPoint(room,a,b+Math.sign(table.b-seat.b));
  const size=Math.hypot(ax-x,az-z);
  if(!size)return;
  const dx=(ax-x)/size,dz=(az-z)/size;
  let best,score=Infinity;
  for(const side of [1,-1])for(const near of [.111,.084,.043]){
    const gx=x-dz*side*.153-dx*near,gz=z+dx*side*.153-dz*near;
    let clearance=Infinity;
    for(const along of [-.083,.151]){
      const p=roomLocal(room,gx+dx*along,gz+dz*along);
      const u=p.a-table.a,v=p.b-table.b;
      clearance=Math.min(clearance,table.w/2-Math.abs(u),table.d/2-Math.abs(v));
      if(table.round)clearance=Math.min(clearance,Math.min(table.w,table.d)*.5-Math.hypot(u,v));
    }
    if(clearance<.023)continue;
    const reach=Math.hypot(gx-cx,gz-cz);
    const cost=Math.abs(reach-.46)+.25*Math.abs(near-.084);
    if(cost<score){best={gx,gz,dx,dz};score=cost;}
  }
  return best;
}

export function diningPlace(room,floor=0,table,seat,item){
  const food=dishStyle(item.preparation||item.name);
  const spoon=spoons.has(food);
  const chop=sticks.has(food)||!spoon && room.place.kind==='chinese';
  const style=riceRolls.has(food)?'roll':noodles.has(food)?'noodles':spoon?'soup':food==='nigiri'?'fish':'bite';
  const up=style==='noodles'?.074:spoon?.057:style==='roll'?.034:.047;
  const {a,b,surface}=plateSeat(room,table,seat);
  const [x,z]=roomPoint(room,a,b);
  // Face the dish and any resting utensils toward this diner. On a
  // side ledge, leaving the room's default heading would point the
  // tips at the guest and put the handle across the far rim.
  const da=seat.a-table.a,db=seat.b-table.b;
  const face=Math.abs(da)>Math.abs(db)?[Math.sign(da),0]:[0,Math.sign(db)||-1];
  // The cut runs across local +X. Present that edge to the diner,
  // with no loose utensil where their hand needs to reach the crust.
  if(liftFromPlate(food))return {a,b,x,z,floor,surface,face:[-face[1],face[0]],y:floor+surface,food,style:'pastry'};
  return {a,b,x,z,floor,surface,face,flatware:flatwarePlace(room,table,seat,{a,b}),y:floor+surface+up,food,style,
    utensil:spoon?'spoon':chop?'sticks':'fork'};
}

// Prefer the occupied end of the table, leaving the wall-side storage
// strip free. A server must be able to get there carrying a tray.
export function servingEdge(aisle,room,from,table,seat,setting,clearance=0){
  const point=setting||platePosition(room,table);
  // A continuous row of high stools has narrow gaps between the seats.
  // Use the shoulder beside this guest before reaching over their back.
  if(table.shelf || table.ledge || table.more?.rail){
    const side=Math.sign(point.b-seat.b)||Math.sign(from.b-seat.b)||1;
    const back=Math.sign(seat.a-table.a);
    let best,nearest=Infinity;
    for(const offset of [.395,.412,.449,.496,.543,.61,.65,.672,.686,.708,.763])for(const s of [side,-side]){
      const b=seat.b+s*offset,dz=b-seat.b;
      const a=seat.a+back*Math.sqrt(Math.max(0,(clearance||.464)**2-dz**2))-(room.skew||0)*dz;
      const mark={a,b,reach:true};
      const gap=Math.hypot(a-point.a+(room.skew||0)*(b-point.b),b-point.b);
      if(gap>=nearest || Math.abs(a)>room.width/2-.24 || b<.254 || b>room.depth-.252)continue;
      if(aisle.clear(mark,mark,clearance?.177:.206) && aisle.route(from,mark)){best=mark;nearest=gap;}
    }
    if(best && nearest<=.896)return best;
  }
  if(table.bar){
    // Follow the rail from the staff side. Walking to the nearest point
    // without a side constraint can lead right round the counter to a stool.
    const mark={a:table.a-.738,b:point.b,reach:true};
    if(aisle.clear(mark,mark)&&aisle.route(from,mark))return mark;
  }
  // A plate, glass or check can be on the opposite side of a small table from the guest.
  // Find an actual standing point between grid nodes before resorting to
  // the ordinary tray approach. Walking still has to clear every fixture.
  clearance||=.587;
  const reach=point.stem || point.receipt || point.temporary || point.surface!=null;
  if(reach){
    const skew=room.skew||0;
    const angle=Math.atan2(from.b-point.b,from.a-point.a+skew*(from.b-point.b));
    for(const radius of [.586,.677,.758,.813,.858]){
      for(let i=0;i<32;i++){
        const t=angle+Math.ceil(i/2)*(i%2?-1:1)*Math.PI/16;
        const da=radius*Math.cos(t),db=radius*Math.sin(t);
        const mark={a:point.a+da-skew*db,b:point.b+db,reach:true};
        if(Math.abs(mark.a)>room.width*.5-.243||mark.b<.264||mark.b>room.depth-.248||
           Math.hypot(mark.a-seat.a+skew*(mark.b-seat.b),mark.b-seat.b)<clearance)continue;
        if(aisle.clear(mark,mark,.212) && aisle.route(from,mark))return mark;
      }
    }
  }
  const candidates=[];
  for(const node of aisle.nodes){
    const dx=node.a-point.a,dz=node.b-point.b;
    if(table.bar&&dx>-.55)continue;
    if(Math.abs(dx)>1.51 || Math.abs(dz)>1.51)continue;
    const distance=Math.hypot(dx+(room.skew||0)*dz,dz);
    const guest=Math.hypot(node.a-seat.a+(room.skew||0)*(node.b-seat.b),node.b-seat.b);
    if(distance>1.51 || guest<(reach?clearance:.61))continue;
    const wall=Math.min(room.width*.5-Math.abs(node.a),room.depth-node.b);
    const travel=Math.hypot(from.a-node.a,from.b-node.b);
    // A narrow opening between chairs can sit between successive
    // angles above. Keep a reachable grid point ahead of a roomy but
    // unreachable approach on the other side.
    const close=reach && distance<=.858 && wall>.243 && node.b>.264 && aisle.clear(node,node,.212);
    const cost=distance+.031*travel+Math.max(0,.713-wall)+Math.max(0,.79-guest)-(close?1:0);
    candidates.push({node,cost});
  }
  candidates.sort((p,q)=>p.cost-q.cost);
  return candidates.find(({node})=>aisle.route(from,node))?.node;
}

export function platePosition(room,table,setting){
  const f=room.finish;
  const direct=setting || table.shelf || table.bar || table.pass || f?.noodle || f?.comedor || f?.family || f?.cafe || f?.diner;
  return {a:setting?.a??table.a+(table.plateOffset??(direct?0:.1)),b:setting?.b??table.b,
    y:setting?.surface??(table.y||0)+table.h+(direct?.001:.022)};
}

export function tableTarget(view,table,setting){
  const room=view.plan,place=platePosition(room,table,setting);
  const [x,z]=roomPoint(room,place.a,place.b),[da,db]=setting?.face||table.face||[0,-1];
  const [u,v]=roomPoint(room,place.a+db,place.b-da);
  return {x,z,y:(view.floor||0)+place.y,heading:Math.atan2(z-v,u-x)};
}
