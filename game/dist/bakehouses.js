// Choose the trade before fitting the furniture. A counter on a narrow
// frontage can turn through ninety degrees and keep the same case, kitchen
// and hand-off marks as the wider version of the shop.
import {tenantName} from './places.js';
import {pastrySpecialty} from './bakery-trades.js';
import {bays,displayUnit} from './retail-plan.js';

const shops={
  // plaster, joinery, worktop, seating, sign, trim, pictures
  viennoiserie:['#dfc7a8','#5e402d','#efe2ca','#7d382d','#374f42','#b38f54',[2,0,11,14]],
  pasticceria:['#e0bb91','#5d2e1f','#fff0da','#903830','#763626','#bb9358',[1,11,2,13]],
  bread:['#c4b194','#8b552b','#d9a868','#506845','#32473d','#794526',[0,8,14,11]],
  cupcakes:['#fbe3e3','#fff4e9','#faf3e5','#593d50','#72405d','#e4a265',[12,3,14,5]],
  buns:['#f0e3bf','#872c25','#f3e1bd','#5a2924','#87241a','#e2b34b',[2,3,8,5]],
  dulce:['#f1c796','#a45536','#ffe6b6','#1a7475','#19646b','#dfa746',[5,11,12,1]],
  cookies:['#e6cdab','#85523d','#f7e0c5','#793638','#482c3a','#d89357',[3,12,5,2]],
  counter:['#e6d2ab','#6b3520','#ecdfc8','#902922','#64251c','#af8849',[4,11,5,3]],
  commuter:['#efdfcb','#7f4d39','#d8b899','#bb4d1b','#6f2344','#f89140',[4,5,3,15]],
  glaze:['#f1cdc0','#526869','#ffe0cb','#d67276','#2d494e','#bc8b71',[5,12,4,15]],
  kettle:['#d3b991','#804729','#d8c6ad','#265c59','#224344','#b48a54',[10,9,11,14]],
  hearth:['#b0896e','#633926','#b2834d','#68422a','#462b22','#bb8253',[8,10,0,9]],
  appetizing:['#d6ddce','#4d6258','#efdfc5','#27525a','#1b383c','#ae894c',[9,11,10,13]],
  fountain:['#e8d9bc','#673927','#f2dfbf','#8a341d','#6d291e','#b99a57',[6,11,7,4]],
  gelato:['#dae1ca','#79664b','#f4ecda','#6e846f','#404e39','#929359',[7,1,6,11]],
  swirl:['#f4dcca','#c96765','#f8ecd9','#53a19f','#7b3948','#de8764',[6,15,7,12]],
};

export function bakeryStyle(place,seed){
  const name=tenantName(place);
  const choose=items=>items[(seed>>>6)%items.length];
  if(place.kind==='icecream'){
    if(/gelat|sorbet|italian ice|amorino/i.test(name))return 'gelato';
    if(/soda|candy|eddie|sundae|fountain|farmacy/i.test(name))return 'fountain';
    if(/swirl|soft|yogurt|mister|cone/i.test(name))return 'swirl';
    return choose(['swirl','gelato','fountain','swirl']);
  }
  if(place.kind==='donuts'){
    if(/dunkin|tim horton/i.test(name))return 'commuter';
    if(/pub|din(?:er|ette)|coffee|luncheonette/i.test(name))return 'counter';
    if(/plant|dough\b|mochi|glaz/i.test(name))return 'glaze';
    return choose(['counter','glaze','commuter']);
  }
  if(place.kind==='bagels'){
    if(/black seed|wood[- ]?fire|oven|montreal/i.test(name))return 'hearth';
    if(/fish|lox|salmon|russ & daughters|appetiz/i.test(name))return 'appetizing';
    if(/kettle|ess[- ]a[- ]bagel|h[ &]+h/i.test(name))return 'kettle';
    return choose(['kettle','hearth','appetizing','kettle']);
  }
  const specialty=pastrySpecialty(name);
  if(specialty)return specialty;
  if(/ital|veniero|ferrara|pastic|cannol|biscott/i.test(name))return 'pasticceria';
  if(/cookie|crumbl|cupcake|cake|levain|brownie/i.test(name))return 'cookies';
  if(/bread|boulange|sourdough|rye|baguette|loaf/i.test(name))return 'bread';
  if(/p[aâ]tis|croissant|mille|maison|brioche/i.test(name))return 'viennoiserie';
  return choose(['bread','viennoiserie','cookies','pasticceria','viennoiserie']);
}

export function bakehouse(r){
  const {half,width:w,depth:d,seed}=r,kind=r.place.kind;
  const bakery=bakeryStyle(r.place,seed);
  const [wall,wood,top,seat,feature,accent,tiles]=shops[bakery];
  const ice=kind==='icecream',bagels=kind==='bagels',rings=kind==='donuts';
  const copper=bakery==='pasticceria'||bakery==='viennoiserie'||bakery==='fountain';
  const modern=['commuter','glaze','swirl','cookies','cupcakes'].includes(bakery);
  const fountain=bakery==='counter'||bakery==='fountain';
  const woodFloor=bakery==='bread'||bakery==='hearth'||bakery==='cookies';
  const variant=(seed>>>12)%4;
  const short=d<5.113;
  const sideBar=d>6.32 && w>=4.32 && (fountain||['hearth','gelato','viennoiserie'].includes(bakery)&&variant!==0||
    ['kettle','swirl','commuter','glaze'].includes(bakery)&&variant===3);
  const sign=variant%2?1:-1;
  const depth=.817,start=1.832+variant*.084;
  const end=d-1.886;
  const span=sideBar?end-start:Math.min(w-1.27,modern?4.65:bagels?5.314:5.86);
  const a=sideBar?sign*(half-1.512):sign*Math.min(.395,(w-span)/2-.153);
  const b=sideBar?(end+start)/2:Math.max(2.022,d-(short?1.553:2.518));
  const face=sideBar?[sign,0]:[0,1];
  r.floor=woodFloor?'#9b6441':modern?'#d2b998':'#ddd1bc';
  r.wall=wall;
  r.light={color:modern?0xfff6e8:copper?0xffdda6:0xffe9bc,power:copper?64:74,ceiling:woodFloor?wood:modern?'#fff6ec':'#e3cda7',
    height:copper?2.418:2.566,recessed:true};
  const f=r.finish={bakery,variant,ice,bagels,rings,copper,modern,fountain,short,tiles,wood,top,seat,feature,accent,
    ink:'#fff0ca',floor:woodFloor?'wood':'tile',sheet:14,prints:[],bar:{a,b,face,span,depth,sideBar,start,end}};
  const rail=r.add(a,b,sideBar?depth:span,sideBar?span:depth,1.15,wood,0,true,null,face);
  rail.counter='pastry';
  if(sideBar)r.boardA=-sign*Math.min(.86,half-1.772);
  else r.boardAt=b-.067;
  const [da,db]=face;
  const till=span/2-.365;
  const clerk=till-.195;
  r.staff(a+da*.786+db*clerk,b+db*.786-da*clerk,-da,-db);
  r.people.at(-1).role='cook';
  const partner=[-da,-db];
  displayUnit(r,'register',a+db*till,b-da*till,face,.453,.374,.352,'#3f3d38',{y:rail.h,solid:false});
  displayUnit(r,'showcase',a-da*.158,b-db*.158,partner,span-.08,.484,.501,top,
    {solid:false,y:.551,more:{items:'pastry',deck:.052,felt:top}});

  // In the narrowest shop the shelves have to share a wall with the
  // equipment. Keep the front return free for the street-facing glass.
  const left=short?-half+.108:Math.min(half-.913,-half+3.576);
  bays(left,half-.103,1.34,.624,(x,width,i)=>{
    displayUnit(r,'breadrack',x,d-.218,[0,-1],width,.389,2.018,wood,{more:{bay:i}});
  });
  if(!short){
    const side=-sign;
    const pane=r.returns.find(e=>e.side===side)?.length||0;
    const deep=sideBar?d-.972:b-1.038;
    const from=Math.max(pane+.18,1.409);
    if(deep-from>.883){
      bays(from,deep,2.556,.834,(mid,width,i)=>{
        const height=Math.min(1.008,width-.253),y=1.82-height/2;
        f.prints.push({a:side*half,b:mid,side,tile:tiles[(i+variant)%tiles.length],h:height,up:y,offset:.021});
      },3);
    }
  }
  if(sideBar&&fountain){
    // Keep both pickup places and the register clear of stool backs.
    // The payment end reverses with the side of the shop.
    const from=start+(sign>0?1.82:.213),to=end-(sign<0?1.82:.213);
    bays(from,to,.754,.722,(z)=>{
      r.seat(a-sign*.781,z,sign,0,.288,seat,.387,.387,.746);
    });
  }
  // Set a short self-service run in the longer shops. A queue can still
  // pass between it and the centre display. Leave corner returns bare.
  const opposite=r.returns.find(e=>e.side===sign)?.length||0;
  const barStart=Math.max(1.697,opposite+.136);
  const fullTables=!sideBar&&w>6.675&&!modern;
  if(!sideBar){
    const length=Math.min(b-1.451-barStart,3.38);
    if(!fullTables && length>=1.31 && w>=4.578){
      displayUnit(r,'condimentBar',sign*(half-.271),barStart+length*.5,[-sign,0],length,.486,1.003,wood);
    }
  }
  const clearEnd=sideBar?end-.284:b-1.772;
  if(w>=6.767 && clearEnd>=5.159 && (!sideBar||!fountain&&w>7.42)){
    const length=Math.min(clearEnd-3.07,2.486);
    // Keep a clear lane from the entrance past the pastry island.
    displayUnit(r,'marketTable',sideBar?-sign*.62:sign*.657,3.036+length/2,[-sign,0],length,.868,.892,wood);
  }
  if(sideBar||fullTables){
    const from=sideBar?Math.max(opposite+.338,start):barStart;
    const to=sideBar?end:b-1.262;
    bays(from,to,2.484,1.361,(z,run,i)=>{
      const h=Math.min(run-.46,sideBar?.877:1.12);
      f.prints.push({a:sign*half,b:z,h,up:1.718-h*.5,side:sign,offset:.021,tile:tiles[(i+2+variant)%tiles.length]});
    },4);
  }
  const chairs=(side,z,bench)=>{
    const x=side*(half-.785);
    const t=r.add(x,z,.745,.654,.739,top,0,true,'table');
    t.cafeSet=true;
    for(const s of [-1,1])r.seat(x,z+s*.609,0,-s,0,seat,bench?.747:.401,bench?.453:.394,.451,bench?'booth':'chair');
  };
  // Keep the oven doors and the working strip across the rear line
  // clear even when the chair nearest the oven has a customer.
  // Across the back wall guests cross from the till to the pickup
  // shelf along the last row. Leave shoulder room behind the chair.
  const tableEnd=sideBar?end:b-1.231;
  const tableSide=-sign;
  const minWidth=sideBar?(fountain?5.51:4.807):4.356;
  if(w>minWidth){
    bays(1.279,tableEnd,2.346,1.921,(z,width,i)=>chairs(tableSide,z,(!modern&&copper)||i%3===2));
    if(fullTables)bays(1.665,tableEnd,2.62,2.142,z=>chairs(sign,z,bagels||fountain));
  }
}
