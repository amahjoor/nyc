// One coordinate for the serving, the utensil target and each subsequent
// portion. Use the occupied side of a table, keeping the centre of a
// barbecue free and leaving space for the cutlery at the near edge.
import {roomPoint} from './room.js';
import {dishStyle} from './food-catalog.js';

const limit=(value,n)=>Math.max(-n,Math.min(n,value));
const spoons=new Set(['miso','mushroom-soup','soup','wonton-soup','tom-yum','kimchi-jjigae',
  'bibimbap','borscht','goulash','chowder','matzo-ball','acai','ice-cream-cup','sundae','banana-split']);
const sticks=new Set(['sushi','kimbap','nigiri','lo-mein','ramen','pho','mixian','japchae','gyoza','tempura',
  'dumplings','scallion-pancake','chow-fun','dim-sum','tteokbokki','bulgogi','edamame','stir-fry','orange-chicken','korean-fried-chicken']);
const riceRolls=new Set(['sushi','kimbap']);
const noodles=new Set(['ramen','pho','mixian','japchae','lo-mein','pasta','meatballs','pad-thai','chow-fun','alfredo']);

export function diningPlace(room,floor,table,seat,item){
  const food=dishStyle(item.preparation||item.name);
  const spoon=spoons.has(food);
  const chop=sticks.has(food)||!spoon && room.place.kind==='chinese';
  const style=riceRolls.has(food)?'roll':noodles.has(food)?'noodles':spoon?'soup':food==='nigiri'?'fish':'bite';
  const up=style==='noodles'?.074:spoon?.057:style==='roll'?.034:.047;
  const inset=width=>Math.max(0,width*.5-.194);
  const delta=(p,q,span)=>limit((p-q)*.57,inset(span));
  const skew=room.skew||0;
  const b=table.b+delta(seat.b,table.b,table.d);
  const a=table.a+(table.plateOffset??limit(delta(seat.a,table.a,table.w)
    +skew*(seat.b-b),Math.min(.24,inset(table.w))));
  const [x,z]=roomPoint(room,a,b);
  return {a,b,x,z,y:floor+(table.y||0)+table.h+up,food,style,
    utensil:spoon?'spoon':chop?'sticks':'fork'};
}

// Prefer the occupied end of the table, leaving the wall-side storage
// strip free. A server must be able to get there carrying a tray.
export function servingEdge(aisle,room,from,table,seat,setting){
  const point=setting||platePosition(room,table);
  if(table.bar){
    // Follow the rail from the staff side. Walking to the nearest point
    // without a side constraint can lead right round the counter to a stool.
    const mark={a:table.a-.738,b:point.b,reach:true};
    if(aisle.clear(mark,mark)&&aisle.route(from,mark))return mark;
  }
  // A stem or check can be on the opposite side of a small table from the guest.
  // Find an actual standing point between grid nodes before resorting to
  // the ordinary tray approach. Walking still has to clear every fixture.
  if(point.stem || point.receipt){
    const skew=room.skew||0;
    const angle=Math.atan2(from.b-point.b,from.a-point.a+skew*(from.b-point.b));
    for(const radius of [.586,.677,.758,.813,.858]){
      for(let i=0;i<32;i++){
        const t=angle+Math.ceil(i/2)*(i%2?-1:1)*Math.PI/16;
        const da=radius*Math.cos(t),db=radius*Math.sin(t);
        const mark={a:point.a+da-skew*db,b:point.b+db,reach:true};
        if(Math.abs(mark.a)>room.width*.5-.243||mark.b<.264||mark.b>room.depth-.248||
           Math.hypot(mark.a-seat.a+skew*(mark.b-seat.b),mark.b-seat.b)<.587)continue;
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
    const guest=Math.hypot(node.a-seat.a,node.b-seat.b);
    if(distance>1.51 || guest<.61)continue;
    const wall=Math.min(room.width*.5-Math.abs(node.a),room.depth-node.b);
    const travel=Math.hypot(from.a-node.a,from.b-node.b);
    const cost=distance+.031*travel+Math.max(0,.713-wall)+Math.max(0,.79-guest);
    candidates.push({node,cost});
  }
  candidates.sort((p,q)=>p.cost-q.cost);
  return candidates.find(({node})=>aisle.route(from,node))?.node;
}

export function platePosition(room,table,setting){
  const f=room.finish;
  const direct=setting || table.bar || table.pass || f?.noodle || f?.comedor || f?.family || f?.cafe || f?.diner;
  return {a:setting?.a??table.a+(table.plateOffset??(direct?0:.1)),b:setting?.b??table.b,
    y:(table.y||0)+table.h+(direct?.001:.022)};
}

export function tableTarget(view,table,setting){
  const room=view.plan,place=platePosition(room,table,setting);
  const [x,z]=roomPoint(room,place.a,place.b),[da,db]=table.face||[0,-1];
  const [u,v]=roomPoint(room,place.a+db,place.b-da);
  return {x,z,y:(view.floor||0)+place.y,heading:Math.atan2(z-v,u-x)};
}
