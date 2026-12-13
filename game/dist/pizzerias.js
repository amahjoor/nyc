// An address keeps its shopfront identity even as the available shell changes.
// The chef works on the left, with clear routes to the oven, pass and display.
import {menuFor} from './menu.js';
import {houseSlice,sliceNames,sliceOrder} from './slice-menu.js';
import {placeName} from './places.js';

const shops={
  parlor: ['#9e2920','#d9ab5a','#ffe8c5','#b03d2a','#5b2e1b','#f3dac5','pleat',12],
  slice:  ['#0b5437','#b6bbad','#eeeade','#24583e','#b5b9b2','#e3e8e1','bell',13],
  sicily: ['#193762','#ce6d39','#f8efce','#27476a','#b98351','#d4ceb6','school',14],
  coal:   ['#4f3026','#ac824d','#b67858','#762f23','#41271c','#4c3930','globe',15],
  corner: ['#c7841b','#363e33','#f4eacd','#a84121','#cbbead','#ede6d0','drum',12],
  pan:    ['#8a2e23','#c49651','#ecdfc8','#263335','#352921','#332c2d','school',14]
};

function pizzeria(place,seed){
  const signature=houseSlice(place);
  if(signature==='Palermo slice')return 'sicily';
  if(signature==='Vodka slice')return 'slice';
  const name=place.registeredName||place.name||'';
  if(/coal|brick.?oven|lombardi|grimaldi|john.s of|juliana|lucali|patsy.s/i.test(name))return 'coal';
  if(/sicil|spumoni|prince st|grandma|leonard/i.test(name))return 'sicily';
  if(/detroit|square|pan pizza/i.test(name))return 'pan';
  if(/fini|l.industri|scarr.s|upside|paulie/i.test(name))return 'slice';
  if(/\$|dollar|99\s*(¢|c)|fresh pizza/i.test(name))return 'corner';
  if(/joe.s\s+pizza|ray.s|pizza palace/i.test(name))return 'parlor';
  return Object.keys(shops)[(seed>>>6)%6];
}

function seats(r,f){
  const narrow=r.width<5.49,rails=!narrow && (f.pizza==='corner'||f.pizza==='slice');
  const pairs=f.pizza==='coal' && r.width>=5.69;
  const booths=r.depth>=3.91 && !narrow && !pairs && !rails && f.pizza!=='pan';
  const back=r.depth-(f.cooler?1.49:.17);
  const start=booths?1.2:1.04;
  const interval=rails?.91:pairs?1.491:booths?2.31:2.02;
  const n=Math.floor((back-start)/interval);
  if(n<1)return;
  const pitch=Math.min(interval+.17,(back-start)/n);
  const offset=start+((back-start)-n*pitch)*.43;
  const wooden=f.pizza==='coal';
  for(let j=0;j<n;j++){
    const b=offset+pitch*(j+.5);
    if(rails){
      const a=r.half-.309;
      const table=r.add(a,b,.506,pitch-.003,1.018,f.wood,0,true,'table');
      table.more={rail:true};
      r.seat(a-.605,b,1,0,.26,f.seat,.395,.395,.72,'stool');
    }else if(pairs){
      r.table(r.half-.966,b,f.wood,f.seat);
    }else if(booths){
      r.booth(r.half-.826,b,f.seat);
    }else{
      const w=narrow?.639:.867,a=r.half-w/2-.099;
      r.add(a,b,w,.673,.748,wooden?f.wood:'#ede3ca',0,true,'table');
      for(const k of [-1,1])r.seat(a,b+k*.641,0,-k,0,f.seat,.437,.428,.46);
    }
  }
}

function pictures(r,f){
  const photos=[];
  let key=(r.seed>>>10)%4;
  const first=side=>r.returns.find(edge=>edge.side===side)?.length||0;
  const tables=r.things.filter(t=>t.shape==='table');
  let last=-3;
  const square=f.pizza==='corner'||f.pizza==='slice';
  const size=square?.719:.813;
  for(const table of tables){
    const b=table.b;
    if(b<first(1)+size*.5+.093 || b-last<1.64 || b>r.depth-(f.cooler?1.87:size*.5+.141))continue;
    photos.push({a:r.half,b,side:1,up:square?1.427:1.363,h:size,tile:8+key++%4,offset:.016});
    last=b;
  }
  return photos;
}

export function sliceShop(r,prop){
  const pizza=pizzeria(r.place,r.seed);
  const [feature,accent,wall,seat,wood,ceiling,lamp,box]=shops[pizza];
  const small=r.depth<5.9,metal=pizza==='corner'||pizza==='slice';
  const color=metal?0xfff2d8:pizza==='coal'?0xffdea8:0xffebc7;
  r.wall=wall;r.floor=metal?'#aba698':pizza==='pan'?'#814531':'#d6c399';
  r.light={color,power:metal?72:pizza==='coal'?58:66,ceiling,recessed:true,height:metal?2.586:2.437};
  const f=r.finish={pizza,feature,ink:wall,accent,wood,lamp,box,seat,metal,sheet:8,brick:pizza==='coal',
    cooler:r.depth>5.64 && r.width>4.92,title:placeName(r.place),zones:[],floor:pizza==='coal'?'wood':'tile'};
  const start=small?1.583:1.793+(r.seed%7)*.046;
  const end=Math.max(start+1.71,r.depth-(small?.286:r.depth<7.72?1.46:1.902+(r.seed>>>11)%4*.174));
  const a=-r.half+2.04,length=end-start;
  const counter=r.add(a,(start+end)/2,.8,length,1.05,feature);
  counter.sliceCounter=true;
  const at=start+Math.min(.591,length*.275);
  r.staff(a-.915,at,1,0);
  prop('register',a+.06,at,.46,.42,.368,'#383735',{y:1.05,solid:false,face:[-1,0]});
  const tray=small?.529:pizza==='slice'?.581:.607;
  const lo=at+.224+.092+tray/2,hi=end-tray/2-(length>2.425?.49:.052);
  const count=1+Math.max(0,Math.floor((hi-lo)/(tray+.067)));
  const pitch=count===1?0:Math.min((hi-lo)/(count-1),tray+.179);
  const menu=menuFor(r.place),flavors=sliceOrder(r.place,menu,pizza);
  for(let j=0;j<count;j++){
    const kind=flavors[j%flavors.length],cut=!!((r.seed>>>j)&1);
    const square=pizza==='pan'||kind===6||kind===8;
    prop('pizza',a,lo+j*pitch,tray,tray,.061,'#cb7c30',{solid:false,y:1.05,kind,order:sliceNames[kind],face:[-1,0],
      missing:cut?1+(r.seed+j)%3:0,square,cut});
  }
  // The vertical pane sits in the room's common glazing batch. The
  // sloping shoulder and horizontal shelf are fitted to its top edge.
  const from=lo-tray/2-.051,to=lo+(count-1)*pitch+tray/2+.05;
  const guard=r.add(a+.382,(from+to)/2,.013,to-from,.315,'#a9cbd8',counter.h,false);
  guard.glass=true;
  counter.guard=guard;
  prop('oven',-r.half+.4,end-.668,.7,1.263,2.5,'#8d9498',{face:[1,0]});
  if(f.cooler)prop('cooler',r.half-.391,r.depth-.721,.682,1.069,2.056,'#ebe6df',{face:[-1,0]});
  seats(r,f);
  f.prints=pictures(r,f);
  const boardW=Math.min(3.4,r.width-1.4);
  r.boardAt=r.depth-.324;
  prop('menuboard',0,r.boardAt,boardW+.074,.074,.833,feature,
    {y:2.093,solid:false,lines:menu.length});
}
