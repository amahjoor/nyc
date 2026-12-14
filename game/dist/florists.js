import {placeName} from './places.js';
import {botanicalSheet} from './cut-flowers.js';

// A wholesale floor is organised by harvest. A designer needs cutting space,
// a nursery tiers pots toward the glass, and a florist mixes seasonal stems.
const shops={
  line:{wall:'#e1decf',feature:'#1e4045',wood:'#aa7346',accent:'#9c3626',second:'#8ec1b8',floor:'#88877f',
    picks:[0,1,2,11,9,6,7,8],art:[14,12],label:'Cut flowers',lamp:0xfff9ee},
  nursery:{wall:'#c6c5a5',feature:'#223e30',wood:'#875231',accent:'#687443',second:'#ca8b52',floor:'#b69a77',
    picks:[1,11,3,4,10,8,9,5],art:[13,14],label:'Plants & pottery',lamp:0xffedd8},
  studio:{wall:'#e9d7c9',feature:'#76383b',wood:'#c4926a',accent:'#a95542',second:'#a7aa89',floor:'#bac1b4',
    picks:[2,10,8,1,11,7,2,0],art:[12,15],label:'Floral design',lamp:0xfff0dc},
  market:{wall:'#ecdabb',feature:'#514232',wood:'#6a4026',accent:'#9e3222',second:'#6b847c',floor:'#a99d87',
    picks:[4,0,5,2,7,9,3,11],art:[15,13],label:'Bouquets & stems',lamp:0xffebca},
};

function trade(title,seed){
  if(/DUTCH|WHOLESALE|IMPORT|\bLINE\b/.test(title))return 'line';
  if(/FOLIAGE|PLANT|TROPICAL|NURSERY|GREEN|GARDEN/.test(title))return 'nursery';
  if(/DESIGN|EVENT|ORCHID|WEDDING|STUDIO/.test(title))return 'studio';
  if(/SUPERIOR|ROSE|DAISY|& GIFT/.test(title))return 'market';
  return Object.keys(shops)[seed>>>9&3];
}

function display(r,prop,side,end,primary){
  const f=r.finish;
  const start=.887,span=end-start;
  if(span<1.02)return;
  const length=Math.min(1.793,span);
  let from=start;
  const x=side*(r.half-.553),face=[-side,0];
  if(primary){
    prop('flowers',x,start+length/2,.865,length,1.254,f.wood,{face});
    from+=length+.179;
  }
  const free=end-from;
  const sequence={
    line:['stems','stems','sleeves','stems'],
    studio:['vases','stems','vases','sleeves'],
    nursery:['pots','cuttings','pots','stems'],
    market:['stems','pots','vases','stems']
  }[f.florist];
  const count=Math.min(4,Math.floor(free/1.233));
  const pitch=count>0?free/count:0;
  const bright=side!==f.side;
  const glass=r.returns.find(q=>q.side===side)?.length||0;
  for(let i=0;i<count;i++){
    const type=sequence[(i+f.shift+(bright?2:0))%4];
    const w=Math.min(pitch-.114,2.272),b=from+pitch*(i+.5);
    const open=b-w/2<glass;
    const h=open?1.152:type==='stems'?1.37:type==='pots'?1.641:1.739;
    const t=r.add(x,b,.843,w,h,f.wood,0,true,'floralStand',face);
    t.display={type,open,selection:((primary?0:2)+3*i+f.pick)%8};
  }
  const edge=Math.max(glass+.212,start),run=end-edge;
  if(run<.83)return;
  const n=Math.min(3,Math.ceil(run/3.173)),bay=run/n;
  for(let i=0;i<n;i++){
    const b=edge+bay*(i+.5);
    const h=Math.min(.898,bay*.78);
    if(f.florist==='nursery'&&i%2===0||i===1&&bright){
      f.trails.push({side,b});
    }else{
      f.prints.push({a:side*r.half,b,side,up:1.857,h,tile:f.art[(i+Number(!bright))%2],offset:.016});
    }
  }
}

export function florist(r,prop){
  const {seed,width:w,half,depth:d}=r;
  const title=placeName(r.place),style=trade(title.toUpperCase(),seed),shop=shops[style];
  const side=seed&1?1:-1,pick=seed>>>6&7,shift=seed>>>2&3;
  // Size both cabinets around a staff passage of at least 1.05 m.
  const available=w-.151-.145-1.053;
  const span=Math.min(3.04+(seed%5)*.11,available*.553),a=side*(half-.151-span/2),b=d-1.616;
  r.wall=shop.wall;r.floor=shop.floor;
  const f=r.finish={...shop,florist:style,side,pick,shift,sheet:botanicalSheet,prints:[],trails:[],title,
    floor:style==='nursery'?'wood':style==='studio'?'tile':'stone',desk:a,span,ink:'#fff5da',entry:'tile',entryDepth:d>5?.99:0};
  r.light={color:shop.lamp,power:style==='line'?74:61,recessed:true,height:style==='line'?2.712:2.61,ceiling:style==='nursery'?'#b39a76':'#e9e3d6'};
  const desk=r.add(a,b,span,.847,.955,shop.wood);
  desk.counter='flowers';
  prop('register',a+side*Math.min(.949,span/2-.309),b-.041,.524,.384,.358,shop.feature,{y:desk.h,solid:false,face:[0,1]});
  r.staff(a,b+.776,0,-1);
  if(span>=2.276)r.people[0].bouquet={a,b:b+.244,y:desk.h,kind:style};
  const cold=Math.min(3.497,available-span);
  prop('cooler',-side*(half-.145-cold/2),d-.467,cold,.843,2.347,shop.feature,{face:[0,-1],floral:true});
  display(r,prop,-side,d-1.693,true);
  display(r,prop,side,b-1.001,false);
  // A central aisle continues from the door past either end of the table.
  if(w>5.94&&d>7.4){
    const island=style==='market'||style==='nursery'?'planters':style==='line'?'crates':'wrapping';
    const tableW=island==='wrapping'?1.481:1.136;
    const tableD=Math.min(2.449,d*.209+(shift-1)*.186);
    const table=r.add(-side*.142,2.895+tableD*.5,tableW,tableD,island==='wrapping'?.902:.693,shop.wood,0,true,'floralIsland',[0,-1]);
    table.display={type:island,selection:f.pick};
  }
}
