import {cafeHouse,counterOrder} from './cafe-houses.js';
import {blocksShopEntry} from './room.js';

// Each line describes the bar, floor, wall, chair, trim and stone or timber top.
const houses={
  roast:{label:'Small batches',subtitle:'Coffee roasted in New York',floor:'wood',lead:13,
    sets:[['#31433b','#86613e','#ece1d0','#25403c','#bb9049','#f1debe'],['#50251c','#75513e','#efe8d6','#734731','#edb477','#eedcba']]},
  espresso:{label:'Espresso bar',subtitle:'Caffè  •  Pasticceria',floor:'stone',lead:12,
    sets:[['#183e38','#b2aaa0','#e8e0d0','#733929','#cc9b57','#eee0c7'],['#6a2a28','#bdaa92','#ffe4b6','#5c222b','#d4a351','#e3cda4']]},
  pearl:{label:'Milk bar',subtitle:'Brewed tea  •  Tapioca  •  Ice',floor:'tile',lead:9,
    sets:[['#873333','#f1d8c8','#f0b6aa','#c55040','#ffbd55','#fff4dc'],['#215d68','#a3caba','#fcdfce','#456f62','#fab654','#f6f0be']]},
  morning:{label:'Morning service',subtitle:'Fresh bagels  •  Lox  •  Coffee',floor:'tile',lead:15,
    sets:[['#244c74','#c9c6b5','#eddfc3','#a33b21','#dfa84b','#ebddb1'],['#97532c','#d8ba97','#f9e7ca','#225759','#e9a53f','#f5eedd']]},
  press:{label:'Pressed daily',subtitle:'Fruit  •  Juices  •  Bowls',floor:'stone',lead:10,
    sets:[['#36603c','#ddd4b3','#f5ead4','#418a67','#e89933','#ffd89a'],['#99422c','#ceb08e','#f4eaca','#535427','#ffc63f','#e9e3c6']]},
  matcha:{label:'Tea & matcha',subtitle:'Green tea  •  Hand whisked',floor:'wood',lead:14,
    sets:[['#526331','#ba8f5e','#e9e2bb','#7a8233','#d7ab6d','#c5ab78'],['#303b25','#9c714f','#dbcda6','#383c2c','#be893a','#99764c']]},
};

function furnishBar(r,prop,cafe,variant){
  const {feature,worktop}=r.finish;
  let inset=1.23;
  const tight=r.width<4.68;
  // Shift a shallow cabinet towards the wall on the narrowest lots.
  // Behind the station the operator still has 0.77 m to stand in.
  if(tight)inset=1.09;
  const a=-r.half+inset;
  const angled=blocksShopEntry(r,{a,b:.9,w:.7,d:1.8});
  const start=angled?1.56:cafe==='matcha'?.97:cafe==='pearl'?.415:.584;
  const target=({roast:6.45,espresso:7.01,pearl:5.38,matcha:5.79,press:5.34,morning:6.13})[cafe];
  const end=Math.min(r.depth-(r.depth-start<2.82?.174:.723),target+(variant?.238:0));
  const top=1.01, length=end-start, short=length<3.51;
  const tiny=length<2.35,caseSpan=tiny?.39:short?.518:cafe==='morning'?1.26:.961;
  const unit=tiny?.506:short?.633:.902;
  const box=start+caseSpan*.5+.038,machine=box+caseSpan*.5+unit*.5+.081;
  const till=machine+unit*.5+(tiny?.292:.318);
  const pickup=short?end-.129:end-.278;
  r.add(a,(start+end)*.5,.64,length,top,feature).counter='coffee';
  r.add(a,(start+end)*.5,.69,length,.035,worktop,top,false).counter='worktop';
  const staffA=a-(tight?.671:.73);
  r.staff(staffA,machine,1,0);
  const up=top+.035;
  prop('showcase',a,box,.57,caseSpan,.41,feature,{y:up,face:[1,0],solid:false,
    items:cafe==='press'?'fruit':cafe==='pearl'?'boba':'pastry',felt:'#e9dbbb'});
  const shape=cafe==='press'?'blenders':cafe==='pearl'?'teaSealer':cafe==='matcha'?'teaWhisk':'espresso';
  prop(shape,a,machine,.49,unit,shape==='teaSealer'?.617:.56,'#b9c2b9',{y:up,solid:false,face:[-1,0]});
  prop('register',a,till,.36,.377,.38,'#41494a',{y:up,solid:false,face:[-1,0]});
  prop('cup',a+.12,pickup,.17,.17,.095,'#f4edde',{y:up,solid:false,pickup:true});
  if(!short)r.add(a+.12,pickup-.208,.13,.055,.17,feature,up,false).counter='pickup';
  if(cafe==='roast'){
    for(let b=start+.043;b<end-.029;b+=.15)r.add(a+.323,b,.026,.037,.70,'#715540',.16,false);
  }
  return end;
}

function seating(r,barEnd){
  const {cafe,variant,seat,worktop}=r.finish;
  const tight=r.width<5, generous=r.width>6.63;
  const two=(a,b,sign=1)=>{
    r.add(a,b,.79,.68,.742,worktop,0,true,'table');
    for(const s of [-1,1])r.seat(a,b+s*.659,0,-s,0,sign===1?seat:r.finish.feature,.429,.437,.456);
  };
  const ledge=(from,to)=>{
    const a=r.half-.281;
    if(to-from<.766 || blocksShopEntry(r,{a:a-.57,b:(from+to)/2,w:.4,d:to-from}))return;
    r.add(a,(from+to)/2,.468,to-from,.066,worktop,.94,true,'barShelf');
    const n=Math.floor((to-from)/.762);
    for(let i=0;i<n;i++)r.seat(a-.572,from+(to-from)*(i+.5)/n,1,0,.271,seat,.375,.375,.733);
  };
  const from=tight?1.56:.616;
  const limit=r.depth-.185;
  if(!tight && (cafe==='morning' || cafe==='matcha' && variant===1 && generous)){
    const a=r.half-.816;
    let b=from+1.027;
    for(;b+1.026<limit;b+=2.258)r.booth(a,b,seat);
    if(b-1.03<limit-.76)ledge(b-1.009,limit-.035);
  }else if(cafe==='espresso' && !variant && generous || cafe==='press' && r.depth>5.4){
    const end=Math.min(limit,from+(cafe==='press'?2.48:4.02));
    ledge(from,end);
    for(let b=end+1.086;b+.95<limit;b+=2.06)two(r.half-.747,b);
  }else{
    const stools=cafe==='pearl'?variant===1:cafe!=='matcha';
    const h=stools?Math.min(limit,from+1.667):from;
    if(stools)ledge(from,h);
    const pitch=cafe==='pearl'?2.043:cafe==='matcha'?2.161:2.073;
    for(let b=h+.959;b+.874<limit;b+=pitch)two(r.half-(cafe==='matcha'?.879:.713),b);
  }
  // Deep rooms have a reading table or extra window seating beyond the
  // service bar. Keep the end of the pickup queue and the exit clear.
  if(r.width>5.73 && barEnd+2.84<limit){
    for(let b=barEnd+1.79;b+.899<limit;b+=2.13)two(-r.half+.771,b,-1);
  }
}


// A second seating area or an island where the room is genuinely wide.
// Keep the busy door to till to pickup route down the operator's side.
function middleBay(r){
  if(r.width<6.72 || r.depth<7.15)return;
  const {cafe,feature,worktop,seat,variant}=r.finish;
  const add=(shape,a,b,w,d,h)=>r.add(a,b,w,d,h,feature,0,true,shape);
  const a=.325+(variant?.091:0),b=r.depth*.572;
  if(cafe==='press'){
    add('marketCart',a,b,.934,Math.min(2.424,r.depth*.254),.992);
  }else if(cafe==='matcha'){
    add('teaGarden',a,b,.947,1.733,.609);
    // A backless bench at either end of the planted divider.
    for(const sign of [-1,1])r.seat(a,b+sign*1.18,0,sign,0,seat,1.089,.518,.442,'bench');
  }else if(cafe==='morning' || cafe==='pearl'){
    const colour=variant?seat:feature;
    for(const sign of [-1,1]){
      const center=b+sign*1.201;
      if(cafe==='morning')r.booth(a,center,colour);
      else {
        r.add(a,center,.78,.73,.746,worktop,0,true,'table');
        r.seat(a,center+sign*.681,0,-sign,0,seat,.435,.438,.457);
        r.seat(a,center-sign*.719,0,sign,0,feature,.968,.506,.456,'booth');
      }
    }
    add('planterDivider',a,b,1.223,.33,1.029);
  }else {
    const high=cafe==='espresso' && variant===0;
    const count=r.depth>=10.6?4:2;
    for(let i=0;i<count;i++){
      const z=b+(i-(count-1)/2)*.939;
      r.add(a,z,.828,.936,high?1.01:.754,worktop,0,true,'table').more={shared:true,index:i};
      for(const s of [-1,1])r.seat(a+s*.723,z,-s,0,high?.271:0,seat,.401,.399,high?.735:.45);
    }
  }
}

// A small stock shelf below the board. Ingredient canisters, takeaway
// boxes or fresh produce use the same footprint as retail bags of beans.
function backStock(r){
  const {cafe,feature,accent}=r.finish;
  const span=Math.min(r.width-2.87,3.04);
  const n=Math.max(3,Math.floor(span/.36));
  for(const up of [.997,1.462]){
    const b=r.depth-.173;
    const shelf=r.add(0,b,span,.312,.046,feature,up,false);
    shelf.counter='display';
    if(cafe==='roast')for(let i=0;i<n;i++){
      // Keep partly sold rows, with the house blend occupying a double
      // facing on each shelf when space permits. Stay inside the shelf.
      const high=up>1,slot=span/n,centre=slot*(i+.5-n*.5);
      const label=(i+(high?3:0))%4,code=(r.seed>>>(i+Number(high)*9));
      const pair=slot>=.36 && (label===0 || !(code&1));
      const color=label%2?'#af7955':'#c19c70';
      for(const dx of pair?[-.084,.084]:[0]){
        const dz=dx>0?.021:code&2?-.058:-.021;
        const bag=r.add(centre+dx,b+dz,.16,.106,.242,color,up+.046,false,'coffeeBag');
        bag.blend=label;
      }
    }else r.add(0,b,span-.04,.278,.289,accent,up+.046,false,'drinkStock');
  }
}

export function coffee(r,prop) {
  const cafe=cafeHouse(r.place,r.seed)||'roast',spec=houses[cafe];
  const variant=(r.seed>>>17)%2;
  const [feature,floor,wall,seat,accent,worktop]=spec.sets[variant];
  r.finish={cafe,variant,signature:counterOrder[cafe],floor:spec.floor,feature,accent,worktop,seat,
    ink:'#ffeed5',zones:[spec.label.toUpperCase(),'PICKUP'],brick:cafe==='roast',
    label:spec.label,tagline:spec.subtitle,cover:[spec.lead]};
  r.floor=floor;r.wall=wall;
  const soft=cafe==='roast'||cafe==='matcha';
  r.light={color:soft?0xffe2b4:0xffefd5,power:soft?59:65,
    ceiling:cafe==='espresso'?'#534439':soft?'#e7d5b8':'#fff2d9'};
  const end=furnishBar(r,prop,cafe,variant);
  seating(r,end);
  middleBay(r);
  backStock(r);
}
