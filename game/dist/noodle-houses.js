// A chef's counter, a short lunch line or a grill-room pass. Seating,
// wall fittings and the working kitchen all use the same floor plan.
import {tenantName} from './places.js';

const houses={
  // plaster, woodwork, serving surface, upholstery, trim, light, prints
  hinoki:['#777c60','#99734e','#e9c892','#51443b','#b08752',0xffe6bd,[1,3,0,2]],
  sushi:['#d4bb91','#583621','#d3a775','#243a48','#936736',0xffe3bc,[5,0,2,1]],
  ramen:['#88352b','#4a2119','#b88b55','#a63926','#d09946',0xffc78d,[4,7,5,6]],
  izakaya:['#6d4831','#5d3221','#a6734d','#2d3740','#d39b56',0xffcf88,[6,7,0,5]],
  matcha:['#f2edce','#b7a279','#eee6cb','#5b673d','#a28b52',0xffefcf,[2,1,3,0]],
  grill:['#193f37','#412f29','#695049','#275a50','#c2985b',0xffd3a8,[11,10,9,8]],
  galbi:['#8f5337','#573226','#95806e','#79342b','#c69c62',0xffd49a,[9,8,11,10]],
  bunsik:['#e9d8b6','#b67d4f','#dfc3a6','#9f3825','#428076',0xffedd0,[8,11,10,9]],
  hansik:['#decaac','#64422d','#b47e50','#384752','#bb8d55',0xffe6bb,[10,8,11,9]],
};

export function noodleHouse(place,seed){
  const name=tenantName(place),n=(seed>>>9)%8;
  if(place.kind==='korean'){
    if(/c[oô]te|steak|jungsik|chophouse/i.test(name))return 'grill';
    if(/bbq|galbi|barbe(?:c|q)ue|gogi|jongro|hot pot|bulgogi/i.test(name))return 'galbi';
    if(/chicken|kimbap|gimbap|yubu|mandu|bunsik|toast|k-dog/i.test(name))return 'bunsik';
    if(/tofu|soup|bibim|noodle|kitchen|hansik/i.test(name))return 'hansik';
    return ['hansik','galbi','hansik','bunsik','grill','bunsik','hansik','hansik'][n];
  }
  if(/omakase|omen azen|hirohisa|yoshino|ikumi|kaiseki|sushi lin/i.test(name))return 'hinoki';
  if(/matcha|onigiri|sorate|mochi|cafe/i.test(name))return 'matcha';
  if(/ramen|udon|noodle|soba|ichiran/i.test(name))return 'ramen';
  if(/izakaya|sake|yakitori|tori|yakiniku|karaage|okonomiyaki/i.test(name))return 'izakaya';
  if(/sushi|maki|poke/i.test(name))return n<2?'hinoki':'sushi';
  return ['sushi','izakaya','ramen','sushi','hinoki','matcha','izakaya','sushi'][n];
}

function group(lo,hi,pitch,fn){
  const n=Math.floor((hi-lo)/pitch);
  for(let i=0;i<n;i++)fn(lo+(hi-lo)*(i+.5)/n,i,n);
}

export function riceHouse(r,prop){
  const name=noodleHouse(r.place,r.seed);
  const [wall,wood,top,seat,accent,color,tiles]=houses[name],{width:w,depth:d,half}=r;
  const variant=(r.seed>>>5)%3;
  const korean=r.place.kind==='korean',tea=name==='matcha',noodles=name==='ramen';
  const formal=name==='hinoki'||name==='grill',grill=name==='grill'||name==='galbi';
  const short=d<6.19,across=short||grill||name==='bunsik'||tea||name==='izakaya'&&variant===2;
  const red=noodles||name==='izakaya'||name==='galbi';
  const counterStart=noodles && half>2.418+Math.max(0,r.skew)*1.55?1.251:1.635+variant*.163;
  const counterEnd=d-2.18,depth=.744;
  const span=across?Math.min(w-1.501,tea?4.272:grill?4.174:5.291):counterEnd-counterStart;
  const a=across?Math.min(.349,w/2-span/2-.128):-half+(w<4.794?1.148:1.359);
  const b=across?Math.max(2.069,d-(short?1.55:2.522)):(counterStart+counterEnd)/2;
  const face=across?[0,1]:[-1,0];
  r.wall=wall;
  r.floor=red?'#745139':formal?'#48362b':tea?'#d5c1a3':'#9d866b';
  r.light={color,power:name==='grill'?50:tea?75:red?52:63,ceiling:red||grill?wood:tea?'#fcf1d9':'#b79569',
    height:red?2.407:formal?2.624:2.571,recessed:true};
  const f=r.finish={noodle:name,variant,korean,formal,tea,grill,red,noodles,across,short,
    floor:grill||korean||tea?'tile':'wood',wood,feature:wood,top,seat,accent,ink:'#ffedc4',tiles,sheet:12,
    prints:[],bar:{a,b,depth,span,face,start:counterStart,end:counterEnd}};
  if(!across)r.boardA=Math.min(half-1.809,1.057);
  else r.boardAt=b+.021;
  const rail=r.add(a,b,across?span:depth,across?depth:span,1.05,wood,0,true,null,face);
  rail.counter='sushi';
  const chef=.724;
  r.staff(a+face[0]*chef,b+face[1]*chef,-face[0],-face[1]);
  r.people.at(-1).role='cook';

  if(!across){
    if(w>5.557)r.add(half-.708,d-.222,1.17,.417,.979,wood).sideboard=true;
    group(counterStart+.106,counterEnd-.088,formal?.854:noodles?.737:.79,(z,i,n)=>{
      if(n>=4&&i===1)return;
      r.seat(a+.753,z,-1,0,.276,seat,.399,.411,.734);
    });
  }

  function setting(x,z,wide,style,side){
    const booth=style==='booth',banquette=style==='wall';
    const long=grill&&wide;
    const width=wide?(long?1.157:.979):.754,run=long?1.011:booth?.704:.671;
    const t=r.add(x,z,width,run,.748,top,0,true,'table');
    t.setting=style;
    if(long)t.plateOffset=-side*.394;
    if(banquette){
      r.seat(x+side*(width*.5+.363),z,-side,0,0,seat,.567,1.172,.456,'booth');
      r.seat(x-side*(width*.5+.274),z,side,0,0,seat,.411,.419,.461);
    }else for(const s of [-1,1]){
      const distance=run*.5+(booth?.326:.27);
      r.seat(x,z+s*distance,0,-s,0,seat,booth?width+.044:.409,booth?.527:.411,.457,booth?'booth':'chair');
    }
  }
  // A full barbecue table with a vent needs a deeper bay than a noodle
  // bench. Tables for two leave room for the inner pair of chair backs.
  const rear=across?b-.752:d-1.254;
  const start=grill?1.011:noodles?1.177:.931+variant*.203;
  for(const side of across?[1,-1]:[1]){
    if((side<0||!across)&&w<(across?4.99:5.42))continue;
    const wall=!grill&&!short && (tea||name==='sushi'||noodles&&variant===2)
      && w>(across?5.873:6.477);
    const booth=!wall&&(grill||name==='izakaya'||name==='hansik')&&w>5.45;
    const pitch=wall?1.618:booth?grill?2.834:2.447:2.101;
    const wide=w>=5.29;
    const x=side*(half-(wall?1.227:longOffset(grill,booth,wide)));
    const lo=Math.max(start,Math.abs(x)<1.681?1.592:start)+(side<0 && tea?.408:0);
    group(lo,rear,pitch,(z,i,n)=>setting(x,z,wide,wall?'wall':booth?'booth':'pair',side));
  }
  if(!r.seats.length && across){
    if(b>=3.77)setting(half-.764,2.139,false,'pair',1);
    else{
      // No floor dining fits. Keep at least one place at the counter.
      const x=half-(r.skew<-.384?.266:.473);
      r.seat(x,b-.753,0,1,.274,seat,.379,.369,.738);
    }
  }
  for(const side of [-1,1]){
    const from=r.returns.find(u=>u.side===side)?.length||0;
    const begin=Math.max(.442,from+.147);
    const end=across?b-.624:d-2.104;
    if(!across && side<0 && !formal){
      const left=Math.max(begin,counterStart-.157);
      group(left,counterEnd,red?1.16:1.479,(z,i,n)=>{
        const length=(counterEnd-left)/n;
        prop('sakeShelf',-half+.113,z,.213,length-.071,1.45,wood,
          {y:1.08,solid:false,face:[1,0],bay:i});
      });
      continue;
    }
    const h=formal?1.022:red?.623:tea?.754:.867;
    group(begin,end,formal?2.529:red?1.239:2.045,(z,i)=>{
      const t=tiles[(i+(r.seed>>>8)+(side<0?1:0))%4];
      f.prints.push({a:half*side,side,b:z,h,up:1.225+(red?.123+.123*(i%2):.034),tile:t,offset:.043});
    });
  }
}

function longOffset(grill,booth,wide){
  return !wide?.668:grill?.917:booth?.784:.933;
}
