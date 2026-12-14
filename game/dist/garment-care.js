// Each shop works around one actual counter, including the small rooms
// where the laundry has space for a single bank of machines.
import {placeName} from './places.js';
import {bays,displayUnit,salesDesk,wallBays} from './retail-plan.js';

const paint={
  // fascia, enamel, accent, top, walls, illumination
  coin:['#1a5279','#ecdcbf','#d73f2a','#e5bc88','#dad7c8',0xfff8e8],
  fold:['#b93b33','#bfc9cc','#f5ad35','#d0955b','#eedecf',0xffeed8],
  bright:['#256368','#a9c8c0','#acd53d','#dfddd1','#e7ebe3',0xf6fffe],
  spin:['#243d64','#778796','#f37933','#a17c59','#d0d2ce',0xf0faff],
  express:['#9f3429','#d7d8d5','#406579','#ead0ad','#eadaae',0xfff4de],
  green:['#1f5851','#b1c674','#f1d58b','#c99055','#dee4db',0xfafff3],
  valet:['#263951','#593a28','#c59656','#e3c995','#d1beb0',0xffe7c7],
  atelier:['#423532','#a79178','#e1b279','#d7ae78','#d0ba91',0xffe2be],
  bespoke:['#1e3832','#54352b','#bd8b4f','#99623e','#a48362',0xffe1b5],
  alterations:['#37567b','#6e665d','#dc6c37','#bd9367','#f0e6cc',0xfff5e9]
};
function identity(r){
  const name=placeName(r.place),kind=r.place.kind,v=r.seed>>>7,
    tailoring=kind==='tailor',wash=kind==='laundromat';
  const care=tailoring?(/bespoke|suit|custom/i.test(name)?'bespoke':['atelier','bespoke','alterations'][v%3]):
    wash?(/eco|green|fresh/i.test(name)?'bright':/fold/i.test(name)?'fold':['coin','fold','bright','spin'][v%4]):
    /eco|organ|green/i.test(name)?'green':/express|hour/i.test(name)?'express':['express','green','valet'][v%3];
  const [feature,wood,accent,top,wall,color]=paint[care];
  r.wall=wall;r.floor=tailoring?'#805738':'#aba895';
  r.light={color,power:tailoring?58:74,ceiling:tailoring?'#cfb18e':'#e5e5da',height:tailoring?2.36:2.74,recessed:true};
  return r.finish={care,tailoring,wash,floor:tailoring?'wood':'tile',feature,wood,accent,top,
    title:name,ink:'#fff1cf',sheet:13,prints:[],side:(r.seed>>>4)&1?1:-1};
}

const front=[0,-1];

function print(r,side,b,h,tile,up=1.26){
  if(b-h/2<(r.returns?.find(p=>p.side===side)?.length||0)+.063)return;
  r.finish.prints.push({a:side*r.half,side,b,h,up,tile,offset:.033});
}

function washerBank(r,side,to,dry){
  const f=r.finish;
  const start=r.half-Math.max(0,-r.skew*side)*1.55<1.58?1.58:.26;
  bays(start,to,f.care==='bright'?1.024:.884,.754,(b,span,i)=>{
    const stacked=dry && b-span/2>(r.returns?.find(p=>p.side===side)?.length||0);
    displayUnit(r,'laundryMachine',side*(r.half-.47),b,[-side,0],span,.914,stacked?2.02:1.131,
      f.wood,{more:{stacked,running:(i+(r.seed&3))%3!==2,number:i+(dry?21:1)}});
    if(!stacked && i%4===1)print(r,side,b,.895,(i>>2)+(dry?2:0),1.348);
  });
}

export function laundromat(r){
  const f=identity(r),{depth:d,width:w,half,seed}=r,{side:s,feature,top}=f;
  const full=w>=5.8 && d>=5.5,service=f.care==='fold',center=f.care==='spin';
  // Leave a way out behind the change desk. Add the second dispenser
  // only when the worker can round the end of the desk beside it.
  const pair=center && w>=7;
  const hand=center?-s*Math.min(.44,Math.max(0,(5.64-w)*.5)):Math.min(half-1.12,w*.23)*s,back=d-1.314;
  const span=pair?w-5.02:w-3.51+2*Math.abs(hand);
  const length=Math.min(center?Math.min(3.02,Math.max(1.37,span)):service?2.411:1.918,2*(half-Math.abs(hand)-.078));
  salesDesk(r,hand,back,front,length,.703,feature,{height:.957});
  washerBank(r,-s,d-(w<4.85?1.784:center?.98:.177),false);
  washerBank(r,s,d-1.804,true);
  const soapA=-(half-1.372)*s,soapB=d-.381;
  displayUnit(r,'soapVendor',soapA,soapB,front,.763,.576,1.83,feature);
  if(w>=5.45 && !center)r.seat(-s*(half-2.631),soapB,0,-1,0,f.accent,1.24,.523);
  if(pair)displayUnit(r,'soapVendor',-soapA,soapB,front,.763,.576,1.83,feature);
  if(full){
    const islandA=-s*Math.min(.746,w*.121),span=Math.min(service?3.63:center?1.575:2.305,d-4.218);
    const b=1.66+span/2+Math.max(0,(d-span-5.94)*.54);
    displayUnit(r,'foldingTable',islandA,b,front,.967,span,.898,top);
    displayUnit(r,'laundryCart',islandA,b+.466+span*.5,front,.663,.793,.83,feature);
    if(d>8 && w>=6.65){
      const offset=center?.872:1.34;
      if(center)displayUnit(r,'foldingTable',s*offset,b,front,.967,span,.898,top);
      else r.seat(offset*s,b-.37,s,0,0,f.feature,.54,1.355);
      displayUnit(r,'laundryCart',s*offset,b+.49+span*.5,[s,0],.665,.813,.83,f.accent);
    }
  }else if(w>=4.57 && d>=5.58){
    displayUnit(r,'laundryCart',-.701*s,2.28,front,.672,.84,.843,feature);
  }
  // On attended days an end of the counter is set up for drop-offs.
  if(d>7 && w>=5.76 && !((seed>>>12)%3))
    displayUnit(r,'weighScale',hand+s*(length*.5-.302),back,front,.445,.454,.13,feature,{y:.957,solid:false});
}

function rail(r,a,b,face,span,wrapped){
  displayUnit(r,'garmentRail',a,b,face,span,.704,wrapped?2.319:1.741,r.finish.wood,{more:{wrapped}});
}

export function cleaners(r){
  const f=identity(r),{half,depth:d,width:w}=r,{side:s}=f;
  const valet=f.care==='valet',eco=f.care==='green',small=d<4.76;
  const deskB=small?d-1.377:Math.min(d-2.371,valet?5.316:eco?4.288:3.166);
  const len=Math.min(w-1.5,valet?3.975:eco?2.527:3.27),a=s*(half-.534-len*.5);
  salesDesk(r,a,deskB,front,len,.771,f.feature,{height:.943});
  displayUnit(r,'weighScale',a+s*(len/2-.352),deskB,front,.495,.492,.137,f.wood,{y:.943,solid:false});
  if(!small){
    rail(r,0,d-.399,front,w-.257,true);
    if(d-deskB>=3.25){
      for(const side of [-1,1]){
        const from=side===s?deskB+1.428:deskB+.663,end=d-.839;
        if(end-from<.627)continue;
        if(eco && side===s)displayUnit(r,'linenShelf',side*(half-.303),(from+end)*.5,[-side,0],end-from,.54,2.16,f.wood);
        else rail(r,side*(half-.414),(from+end)*.5,[-side,0],end-from,true);
      }
    }
    if(d-deskB>4.68 && w>5.24){
      const a=-s*w*.117,b=(deskB+d)*.5+.387;
      const table=displayUnit(r,'foldingTable',a,b,front,1.324,1.765,.911,f.top);
      table.pressing=true;
      r.people[0].checkout=true;
      // Face square to the work surface, including in a skewed shop.
      r.staff(a-r.skew*.546,b+table.d/2+.277,r.skew,-1);
      Object.assign(r.people.at(-1),{role:'presser',board:{a,b:b+table.d/2-.269,h:table.h+.021}});
      displayUnit(r,'laundryCart',a+s*1.094,b,front,.641,.791,.875,f.wood);
    }
  }
  if(half*2-len-.534>=.898 || small)
    rail(r,-s*(half-.426),small?d-1.159:deskB,[s,0],small?1.947:1.16,true);
  const reach=deskB-.579;
  if(reach>1.47){
    const span=Math.min(1.52,reach-.326);
    r.seat(s*(half-.345),reach-span*.5,-s,0,0,f.wood,.564,span);
    print(r,s,reach-span*.5,.867,eco?3:valet?15:1);
    if(!small&&w>4.43){
      const limit=reach-.082;
      wallBays(r,-s,.24,limit,(b,pitch,i)=>{
        if(i===0&&valet)displayUnit(r,'dressForm',-s*(half-.469),b,[s,0],.783,.67,1.833,f.wood);
        else displayUnit(r,'linenShelf',-s*(half-.321),b,[s,0],pitch,.566,2.13,f.wood);
      },{span:1.64,min:.791});
    }
  }
}

export function tailor(r){
  const f=identity(r),{depth:d,half,width:w}=r,{side:s,care}=f;
  const fine=care==='bespoke',open=care==='atelier',short=d<5.4,sideDesk=open&&!short&&w>=5.7;
  const cabin=short?1.106:1.283;
  displayUnit(r,'fittingRoom',-s*(half-cabin/2-.052),d-cabin/2-.055,front,cabin,cabin,2.235,f.wood);
  const gallery=w-cabin-.336,count=Math.min(3,Math.floor(gallery/1.084));
  for(let i=0;i<count;i++){
    const a=s*(half-.116-(i+.5)*(gallery/count));
    f.prints.push({a,b:d,h:.784,up:1.403,tile:[12,14,15][i],offset:.035});
  }
  const back=d-1.374,span=Math.min(w-cabin-.488,open?2.85:2.413);
  const deskA=s*(half-.2-span/2);
  const desk=sideDesk?salesDesk(r,s*(half-1.237),d-1.794,[-s,0],2.714,.833,f.wood,{height:.882}):
    salesDesk(r,deskA,back,front,span,.829,f.wood,{height:.882});
  const [da,db]=desk.face;
  const offset=(sideDesk?-.902:s*(span*.5-.397));
  displayUnit(r,'sewingMachine',desk.a-db*offset,desk.b+da*offset,[-da,-db],.579,.302,.381,'#3f433d',{y:.882,solid:false});
  const max=d-cabin-.241,start=.242;
  rail(r,-s*(half-.406),max-.70,[s,0],1.391,false);
  if(max>2.57)wallBays(r,-s,start,max-1.45,(b,pitch,i,n)=>{
    if(i===0)displayUnit(r,'dressForm',-s*(half-.47),b,[s,0],.737,.685,1.792,f.wood);
    else if(i===1||i===n-1)displayUnit(r,'bolts',-s*(half-.31),b,[s,0],pitch,.561,1.847,f.wood);
    else rail(r,-s*(half-.406),b,[s,0],pitch,false);
  },{span:1.49,min:.878});
  const end=sideDesk?d-3.267:back-.587;
  wallBays(r,s,start,end,(b,pitch,i,n)=>{
    if((i===0&&n>1&&fine)||(i===1&&open)){
      r.seat(s*(half-.414),b,-s,0,0,f.feature,.627,.592);
      print(r,s,b,.818,fine?15:13);
    }else if(i===n-1&&n>1&&!fine){
      displayUnit(r,'dressForm',s*(half-.458),b,[-s,0],.79,.696,1.869,f.wood);
      print(r,s,b,.663,14,1.934);
    }else displayUnit(r,'bolts',s*(half-.344),b,[-s,0],pitch,.578,2.213,f.wood);
  },{span:1.505,min:.814});
  if(w>=5.7 && d>=6.6){
    const long=Math.min(open?3.416:fine?2.64:1.674,d-4.426);
    const a=-s*(open?.468:.194),b=2.035+long/2;
    displayUnit(r,'table',a,b,front,1.218,long,.874,f.top,{more:{cutting:true}});
    if(w>6.18 && !open)displayUnit(r,'dressForm',s*1.337,b+.21,[-s,0],.767,.679,1.791,f.wood);
  }
}
