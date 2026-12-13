// A glass case can hold a ring, a handset or an optical frame. Its
// contents, fittings and surroundings are specific to the business.
import {bays,wallBays,displayUnit,salesDesk} from './retail-plan.js';
import {placeName} from './places.js';
import {fittingStock,recordShop} from './shop-stock.js';

// wall, floor, joinery, millwork, metal, lining, floor finish, fascia
const shops={
  exchange:['#d7c8b1','#936c47','#24382e','#674326','#d9ae6d','#4c5047','wood','BUY  •  SELL  •  TRADE'],
  curios:['#d4c2aa','#976848','#5e2b2b','#5f3822','#bc904a','#9c7657','wood','ANTIQUES  •  OBJECTS'],
  resale:['#dfd5b6','#a89f89','#1e4138','#a6643d','#d9ab56','#344847','stone','VINTAGE  •  RESALE'],
  hifi:['#ceb79c','#795338','#30332e','#7a4029','#b99d72','#334547','wood','SECOND HAND  /  SOUND'],
  dealer:['#d7d1c1','#9c9586','#24444b','#51413a','#b9a07d','#1f2b35','tile','BUY  •  SELL  •  LOANS'],
  loan:['#d7b492','#86664b','#612727','#3d281e','#bf9253','#622938','wood','PAWNBROKERS'],
  estate:['#e5ded2','#a59583','#143635','#54311f','#c39553','#244041','stone','ESTATE  •  APPRAISAL'],
  pearl:['#f1e4d3','#c9bbaa','#836446','#cea67f','#c3a574','#dfcdb8','stone','FINE JEWELRY'],
  emerald:['#e7dbbd','#b6a187','#123938','#69442d','#caa462','#173a33','wood','GOLD  •  DIAMONDS'],
  midnight:['#cdc9bf','#787775','#162432','#3a3938','#c3afb0','#222938','stone','WATCHES  •  FINE JEWELRY'],
  rose:['#e9d4c7','#a47f6d','#703637','#6d352b','#c4866c','#c8927d','stone','JEWELRY  /  STUDIO'],
  lens:['#eceadd','#beb8a8','#303d43','#ab8961','#aa976f','#c0b395','stone','OPTICAL  •  EYE EXAMS'],
  shade:['#dadcce','#888b87','#163537','#313738','#b5ab81','#6d7e79','tile','OPTICAL  /  SUN'],
  acetate:['#e5d7bd','#9f7a56','#844132','#6f4628','#d19757','#ba9a7c','wood','OPTICIANS'],
  cellular:['#e6e4e0','#a6a8a8','#282832','#444447','#e54a34','#b9bdc1','tile','PHONES  •  ACCESSORIES'],
  kiosk:['#eaf0df','#a9afa2','#0b5f50','#705d50','#bace44','#283b34','stone','TRADE IN  /  UPGRADE'],
  carrier:['#ebe6de','#aaa399','#20304a','#8e776a','#3387a8','#20374d','stone','MOBILE  /  DATA'],
  signal:['#ece2d9','#a6a29b','#4a1630','#672744','#d44375','#4d3237','tile','MOBILE  /  WIRELESS'],
  pixels:['#dbdde0','#676769','#122031','#272b32','#5699e3','#3f4d59','tile','PICTURE  •  SOUND'],
  audio:['#dcc9a8','#806044','#281d19','#744926','#d19047','#4d3929','wood','AUDIO  •  ELECTRONICS'],
  lab:['#e5e8dd','#b4b1a8','#245260','#415e61','#a4e7d5','#7f9597','stone','SALES  /  SERVICE'],
  vinyl:['#ccb794','#6b4839','#322726','#603624','#d1a128','#5c3e31','wood','NEW  •  USED  •  VINYL'],
  jazz:['#dcc49f','#835834','#263b39','#4f352a','#ce8447','#233236','wood','RECORDS  •  TAPES'],
  strings:['#d8c4a2','#8a5d39','#4f251c','#582d1e','#bb9149','#673c2a','wood','INSTRUMENTS  &  REPAIRS'],
  stage:['#c9baac','#565455','#191d26','#443c36','#a44737','#182733','wood','GUITARS  /  SOUND'],
};
const editions={
  pawn:['loan','dealer','estate'],
  jewelry:['emerald','pearl','midnight','rose'],
  secondhand:['exchange','curios','resale','hifi'],
  phones:['cellular','carrier','signal'],
  electronics:['audio','pixels','lab'],
  music:['strings','stage'],
  optician:['lens','shade','acetate']
};
function identity(r){
  const kind=r.place.kind,name=r.place.registeredName||r.place.name||'',seed=r.seed;
  const keys=editions[kind],pick=xs=>xs[(seed>>>5)%xs.length];
  let k=pick(keys);
  if(kind==='secondhand'){
    if(/\bantiques?|collectibles?|estates?|furniture/i.test(name))k='curios';
    if(/\b(?:thrift|vintage|consignment|resale)\b/i.test(name))k='resale';
    if(/\b(?:gold|silver|diamonds?|jewelry|watch|jewelers?)\b/i.test(name))k='estate';
  }else if(kind==='music'){
    if(recordShop(r.place))k=pick(['vinyl','jazz']);
    else if(/^rudy/i.test(name))k='strings';
  }else if(kind==='jewelry' && /watch/i.test(name))k='midnight';
  else if(kind==='phones'){
    if(/^ecoatm\b/i.test(name))k='kiosk';
    else if(/verizon/i.test(name))k='cellular';
    else if(/t-mobile/i.test(name))k='signal';
    else if(/at&t/i.test(name))k='carrier';
  }
  if(kind==='electronics' && /audio|sound/i.test(name))k='audio';
  if(kind==='optician' && /sunglass|ray-ban/i.test(name))k='shade';
  const [wall,floor,feature,wood,accent,felt,surface,line]=shops[k];
  const cool=['phones','electronics','optician'].includes(kind) && !['audio','acetate'].includes(k);
  const fine=kind==='jewelry'||k==='estate',sound=kind==='music'||k==='hifi';
  r.wall=wall;r.floor=floor;
  r.light={color:cool?0xeff8ff:fine?0xffedd6:0xffe4c5,power:cool?77:fine?65:62,recessed:true,height:2.766};
  return r.finish={dealer:k,brick:false,fine,sound,cool,feature,wood,accent,felt,ink:'#ffeed2',title:placeName(r.place),line,
    floor:surface,zones:[],prints:[],sheet:7,layout:(seed>>>8)%4,hand:(seed>>>13)%2?1:-1};
}

function sign(r,side,b,tile,size=1,up=1.222){
  if(b-size*.5<.091+(r.returns.find(p=>p.side===side)?.length||0)||b+size*.5>r.depth-.086)return;
  r.finish.prints.push({side,a:side*r.half,b,h:size,up,tile,offset:.019});
}

function dealerDesk(r,a,b,width=1.53){
  const t=salesDesk(r,a,b,[0,-1],width,.693,r.finish.wood,{height:.958});
  r.people[0].role='cashier';
  if(r.place.kind==='pawn')t.more.grille=true;
  return t;
}

function showcase(r,a,b,face,width,items,style='case',height=.997,depth=.647){
  const f=r.finish;
  return displayUnit(r,'showcase',a,b,face,width,depth,height,f.wood,{
    more:{items,felt:f.felt,style,collection:f.dealer}
  });
}

function loose(r,t,a,b,w,d,h,y,face,color,more){
  return displayUnit(r,t,a,b,face,w,d,h,color,{solid:false,y,more});
}

function fixture(r,side,b,width,type){
  const f=r.finish,face=[-side,0];
  const [d,h]={
    guitars:[.421,2.345],vinyl:[.561,.876],mixing:[.48,1.761],curios:[.431,2.175],
    rail:[.559,1.746],bags:[.441,2.037],tech:[.337,2.197],phones:[.411,1.103],tape:[.349,1.633],
    lamps:[.461,.811],optics:[.301,2.197],necklaces:[.389,1.971],amp:[.517,1.148],screen:[.463,.826],
    turntable:[.468,.949],kiosk:[.682,1.784],watch:[.373,2.067],low:[.442,.69]
  }[type];
  const a=side*(r.half-d*.5-.038);
  const unit=displayUnit(r,'dealerUnit',a,b,face,width,d,h,f.wood,{more:{type}});
  if(type==='guitars'){
    const n=Math.max(1,Math.floor(width/.522));
    const stock=fittingStock('music');
    for(let i=0;i<n;i++){
      const item=stock[(unit.more.seed+i)%stock.length];
      const sku=r.place.kind==='music'?item.sku:undefined;
      loose(r,'guitar',a-side*.051,b+(i+.5-n*.5)*(width-.024)/n,.391,.148,1.071,.989,face,item.color,{sku,wall:true});
    }
  }
  if(type==='screen')loose(r,'tv',a,b,width-.129,.062,Math.min(.778,(width-.129)*.563),1.184,face,'#111416',{ad:unit.more.seed%2?7:11});
  return unit;
}

function wing(r,side,start,end,types,ad){
  const small=(b,w,i)=>fixture(r,side,b,w,['low','turntable'][i%2]);
  wallBays(r,side,start,end,(b,w,i,n)=>{
    const type=types[i%types.length];
    if(type==='picture'){
      sign(r,side,b,ad+(i>2?1:0),Math.min(1.19,w-.195),1.129);return;
    }
    fixture(r,side,b,w,type);
    if(['vinyl','turntable','lamps','phones','low','amp'].includes(type))
      sign(r,side,b,ad+i%2,Math.min(1.104,w-.164),1.334);
  },{span:1.582,min:1.04,sill:small,limit:6});
}

// Leave a corridor *behind* the first case. The jeweler crosses it to
// meet a shopper, hands a real sample over, and replaces the sold piece.
function jewels(r){
  const f=r.finish,s=f.hand,w=r.width,d=r.depth;
  const style=f.dealer==='pearl'?'stone':f.dealer==='midnight'?'steel':'fluted';
  const lane=w>5.19?1.24:1.038;
  const x=s*(r.half-lane),desk=-s*(r.half-.997);
  const end=d-(d>=5.513?1.366:.912),near=w>5.9?.927:1.596;
  const depth=.601;
  dealerDesk(r,desk,d-1.284,1.475);
  const count=d>6.23?Math.min(f.layout===0?3:5,Math.floor((end-near)/1.386)):1;
  const spacing=(end-near)/Math.max(1,count),length=Math.min(1.969,spacing-.091);
  for(let i=0;i<count;i++){
    const b=near+spacing*(i+.5);
    showcase(r,x,b,[-s,0],length,['rings','watches','rings','chains','rings'][i%5],style,1.042,depth);
  }
  // A low ledge with a necklace bust marks the end of the private aisle.
  const a=s*(r.half-.876);
  const unit=displayUnit(r,'dealerUnit',a,d-.28,[0,-1],1.148,.431,.943,f.wood,{more:{type:'bust'}});
  loose(r,'bust',a,d-.28,.281,.219,.363,unit.h,[0,-1],f.felt);
  for(let i=0;i<count;i+=2)sign(r,s,near+(i+.5)*spacing,8+(i/2)%2,Math.min(1,w*.195),1.271);
  if(d>5.234){
    const b=d-2.581;
    if(w>5.644){
      displayUnit(r,'dealerUnit',desk,b,[0,-1],1.249,.586,.749,f.wood,{more:{type:'salon'}});
      r.seat(desk,b-.684,0,1,0,f.felt,.511,.524,.451);
    }
    const last=w>5.644?b-1.042:d-2.025;
    const show=showcase(r,-s*(r.half-.681),1.157,[s,0],1.051,'watches',style,1.034);
    if(w<5.574)show.b=2.096;
    const from=show.b+.531;
    if(from<last-.87)wing(r,-s,from,last,['necklaces','watch','picture','necklaces'],8);
    if(w>=7.25 && d>8.686 && f.layout>1){
      const pitch=f.layout===2?1.961:2.384;
      for(let b=2.728;b<d-3.672;b+=pitch)
        showcase(r,-s*.456,b,[0,-1],1.451,'chains',style,1.041,.694);
    }
  }else if(w>=5.1)showcase(r,desk,.838,[0,-1],1.003,'watches',style,1.026);
  else sign(r,-s,1.136,9,.814);
}

function loanAndResale(r){
  const f=r.finish,{width:w,depth:d,half}=r,s=f.hand,pawn=r.place.kind==='pawn';
  const till=d-1.348,wide=pawn?Math.min(w-1.768,4.265):Math.min(2.479,w-1.977);
  const at=pawn?0:s*(half-wide*.5-.758);
  dealerDesk(r,at,till,wide);
  loose(r,'guitar',s*(half-.487),d-.143,.398,.177,1.092,1.06,[0,-1],'#ac5b32',{wall:true});
  loose(r,'tv',-s*(half-.845),d-.083,1.166,.099,.637,1.401,[0,-1],'#272831',{ad:f.fine?8:f.sound?14:11});
  const stock={
    exchange:['tech','mixing','bags','screen','curios'],resale:['rail','bags','lamps','rail','picture'],
    curios:['curios','lamps','curios','bags','turntable'],hifi:['guitars','amp','vinyl','mixing','turntable'],
    dealer:['tech','screen','guitars','bags'],loan:['guitars','mixing','tech','curios'],
    estate:['necklaces','watch','bags','picture']
  }[f.dealer];
  const ad=f.fine?8:f.sound?14:f.dealer==='curios'?8:10;
  const near=.34,limit=till-1.003,run=limit-near;
  const positions=f.fine?['watches','chains','rings']:['watches','phones','chains','rings'];
  const narrow=w<6.12||d<6.51;
  function row(side,from,to,inset,stockIndex){
    bays(from,to,1.572,.843,(b,width,i)=>{
      const items=positions[(stockIndex+i)%positions.length];
      showcase(r,side*(half-inset),b,[-side,0],width,items,pawn?'steel':'fluted');
    },4);
  }
  if(run<.902){
    // Even the smallest shop can take one low window display.
    showcase(r,-s*(half-.488),.755,[s,0],.917,positions[0]);
    if(w>=5.046)fixture(r,s,.991,.919,'low');
    return;
  }
  wing(r,s,near,limit,stock,ad);
  if(!narrow){
    wing(r,-s,near,limit,[...stock].reverse(),ad);
    if(f.layout===3){
      for(let b=2.528,i=0;b<limit-.52;i++,b+=1.982){
        const items=positions[i%positions.length];
        showcase(r,.377*s*(i%2?1:-1),b,[0,-1],Math.min(2.697,w-3.256),items,'fluted',1.02,.704);
      }
    }else{
      row(-s,1.721,limit,1.966,0);
      if(f.layout===2 && w>=7.314)row(s,2.044,limit,1.94,2);
      else if(w>=6.72)for(let b=2.486;b<limit-.572;b+=2.097)
        displayUnit(r,'dealerUnit',s*(half-2.143),b,[-s,0],1.339,.736,.953,f.wood,{more:{type:f.sound?'vinyl':f.dealer==='resale'?'low':'lamps'}});
    }
  }else{
    row(-s,near,limit,.584,1);
    for(let b=1.346;b<limit;b+=2.524)sign(r,-s,b,ad+1,.869,1.389);
  }
}

function music(r){
  const f=r.finish,s=f.hand,{width:w,depth:d,half}=r;
  const records=['jazz','vinyl'].includes(f.dealer);
  const width=Math.min(2.615,w-2.055),end=d-2.191;
  dealerDesk(r,-s*(half-width/2-.647),d-1.317,width);
  const front=s*(half-.372);
  const stock=fittingStock(r.place);
  const face=[-s,0],demo=records?'crates':'stand';
  displayUnit(r,'dealerUnit',front,.829,face,1.107,.633,records?.832:.47,f.wood,{more:{type:demo}});
  if(records){
    for(const [i,item] of stock.entries()){
      const n=Math.floor(i/3);
      loose(r,'album',front-s*(.2-.166*n),.829+(i%3-1)*.343,.314,.019,.314,.832+n*.031,face,'#ddd5bd',
        {sku:item.sku,tile:item.tile});
    }
  }else for(const [i,item] of stock.entries()){
    loose(r,'guitar',front,.829+(i-.5)*.497,.394,.179,.97,.472,face,item.color,{sku:item.sku});
  }
  sign(r,s,.831,records?(f.dealer==='jazz'?0:4):15,.941,records?1.358:1.605);
  const main=records?['vinyl','turntable','tape','vinyl','vinyl','picture']:['guitars','amp','guitars','mixing','guitars'];
  const other=records?['turntable','vinyl','vinyl','tape','mixing','vinyl']:['mixing','guitars','guitars','amp','picture'];
  wing(r,s,1.411,end,main,14);
  wing(r,-s,.232,end,other,14);
  // A wall of featured sleeves or a row of hanging instruments above
  // the stock ledge, visible from the public side of the counter.
  const slots=Math.min(records?11:7,Math.floor((w-.48)/(records?.414:.571)));
  for(let i=0;i<slots;i++){
    const a=(i+.5-slots/2)*(w-.458)/slots;
    if(records){
      for(const j of [0,1]){
        const tile=(i*3+f.layout+j*5)%8;
        loose(r,'album',a,d-.124,.34,.019,.34,1.406+j*.451,[0,-1],'#f5e6cf',{tile,onWall:true});
      }
    }else if(Math.abs(a+s*(half-width/2-.647))>.47) {
      loose(r,'guitar',a,d-.119,.394,.174,.97,1.188,[0,-1],stock[i%2].color,{wall:true});
    }
  }
  if(w>=5.457 && d>5.097){
    const decks=records||f.layout<2,along=f.layout!==3;
    if(end<3.154){
      displayUnit(r,'dealerUnit',0,2.049,[0,-1],Math.min(w-3.734,2.293),.581,.881,f.wood,{more:{type:records?'vinyl':'amp'}});
    }else if(!along){
      for(let b=2.453;b<end-.605;b+=2.12){
        displayUnit(r,'dealerUnit',0,b,[0,-1],Math.min(w-3.373,3.013),.691,.904,f.wood,{more:{type:records?'vinyl':'mixing'}});
      }
    }else{
      const rows=w>=7.05 && (records||f.layout===1)?2:1;
      for(let j=0;j<rows;j++){
        const side=j?-s:s,a=side*(rows===1?.299:1.051);
        bays(2.029,end,1.357,1.013,(b,width,i)=>{
          const type=records?(i===1 && f.layout===2?'turntable':'vinyl'):decks?(i%2?'turntable':'mixing'):'amp';
          displayUnit(r,'dealerUnit',a,b,[-side,0],width,.646,type==='vinyl'?.865:.834,f.wood,{more:{type}});
        },5);
      }
    }
  }
  if(w>=5.341 && d>=5.57){
    r.seat(s*(half-.784),d-1.198,-s,0,.257,f.felt,.449,.449,.706);
    if(w>6)displayUnit(r,'dealerUnit',s*(half-.913),d-.325,[0,-1],1.406,.512,.858,f.wood,{more:{type:records?'turntable':'amp'}});
  }
}

function phones(r){
  const f=r.finish,s=f.hand,{width:w,depth:d,half}=r;
  const equipment=r.place.kind==='electronics',audio=f.dealer==='audio',kiosk=f.dealer==='kiosk';
  const width=Math.min(w-1.773,f.layout&1?3.725:2.227),end=d-2.365;
  dealerDesk(r,f.layout&1?0:s*(half-width*.5-.711),d-1.276,width);
  const stock=fittingStock('phones');
  function demonstration(a,b,side,length,depth=.578){
    const face=[-side,0];
    displayUnit(r,'dealerUnit',a,b,face,length,depth,.952,f.wood,{more:{type:'demo'}});
    const n=length<1.54?2:4;
    for(let i=0;i<n;i++){
      const item=stock[i%2],sku=equipment?undefined:item.sku;
      loose(r,'phone',a-side*.032,b+(i+.5-n*.5)*length/n,.083,.087,.18,.952,face,item.color,{sku});
    }
  }
  const compact=d<4.26;
  demonstration(s*(half-.361),compact?.709:.876,s,compact?1.038:1.134);
  sign(r,s,.879,10,1.053,1.298);
  const stock1=equipment?audio?['mixing','tape','amp','mixing','turntable']:['screen','tech','screen']:['tech','picture','phones','tech'];
  const stock2=equipment?['screen','mixing','screen','tech']:kiosk?['kiosk','tech','kiosk']:['phones','tech','picture','phones'];
  wing(r,s,1.476,end,stock1,10);
  if(equipment || w<5.75 || d<5.621){
    showcase(r,-s*(half-.448),compact?.723:.922,[s,0],compact?1.014:1.157,'phones','steel',1.015,.584);
    wing(r,-s,1.524,end,stock2,10);
  }else wing(r,-s,.208,end,stock2,10);
  if(w<5.75)return;
  const lanes=w>7.052 && f.layout!==3?2:1;
  for(let i=0;i<lanes;i++){
    const side=i?-s:s;
    const a=side*(lanes===1?.387:1.033);
    for(let b=2.834,j=0;b<end-.765;b+=2.432,j++){
      if(equipment && (j+i)%2===0)showcase(r,a,b,[-side,0],1.637,'phones','steel');
      else demonstration(a,b,side,f.layout===3?1.861:1.456,.786);
    }
  }
}

function optics(r){
  const f=r.finish,s=f.hand,{width:w,half,depth:d}=r;
  const chair=s*(half-.794),desk=-s*(half-1.139);
  dealerDesk(r,desk,d-1.274,w>6.721?1.996:1.577);
  displayUnit(r,'eyechart',chair,d-.106,[0,-1],.589,.14,.837,f.feature,{solid:false,y:1.468});
  displayUnit(r,'examchair',chair,d-1.179,[-s,0],.694,.931,1.332,f.felt);
  const end=d-2.176;
  function wall(side,start){
    const fits=(b,width,i)=>{
      if((f.dealer==='shade'||side===s) && i%3===1){
        fixture(r,side,b,width,'low');
        sign(r,side,b,12+((f.layout+i)%2),Math.min(1.083,width-.145),1.198);
      }
      else displayUnit(r,'frames',side*(half-.175),b,[-side,0],width,.277,2.196,f.wood);
    };
    wallBays(r,side,start,end,fits,{min:.872,span:1.455,sill:(b,width)=>showcase(r,side*(half-.384),b,[-side,0],width,'glasses','stone',.957,.586)});
  }
  showcase(r,-s*(half-.467),.866,[s,0],1.114,'glasses','stone',.984,.559);
  wall(-s,1.431);wall(s,.291);
  if(w>5.781 && d>=5.943){
    const rows=f.layout===0 && w>7.214?2:1;
    for(let i=0;i<rows;i++){
      const side=i?-s:s,a=side*(rows===1?.435:1.049);
      for(let b=2.529,j=0;b<end-.697;b+=2.436,j++){
        if((f.layout+j)%2){
          displayUnit(r,'dealerUnit',a,b,[-side,0],1.473,.791,.791,f.wood,{more:{type:'salon'}});
          r.seat(a-side*.779,b,side,0,0,f.felt,.48,.48,.451);
        }else showcase(r,a,b,[-side,0],1.459,'glasses','stone',.958);
      }
    }
  }
}

const types={music,tech:phones,electronics:phones,optician:optics,pawn:loanAndResale,cases:loanAndResale,jewelry:jewels};
export const dealerPlans=Object.fromEntries(Object.entries(types).map(([style,fit])=>[style,r=>{
  identity(r);fit(r);
}]));
