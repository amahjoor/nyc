import {tenantName} from './places.js';
import { blocksShopEntry } from './room.js';
import { passDepth } from './kitchens.js';

// Each house owns the plan, wall treatment, table covering and light fittings.
// The footprint and the clearances of the working kitchen come from the building.
const houses = {
  trattoria: ['#70372a','#eed5ae','#832724','#b88945','#a6583d','#f3dcb5','checked','brick','pairs','alcove','globe'],
  osteria:   ['#483124','#dab681','#425748','#b58751','#79513c','#452e24','runner','wood','alcove','pairs','bell'],
  riviera:   ['#3d535c','#f0ecd2','#397b97','#c29963','#dbc7a5','#e6ddc2','ivory','inlay','salon','pairs','pleat'],
  enoteca:   ['#432132','#b5846a','#96632c','#c89647','#895947','#47242c','walnut','wood','pairs','salon','drum'],
  zinc:      ['#502c24','#efdebb','#982f2f','#c19b5d','#cbb99d','#ddceae','ivory','mosaic','salon','salon','school'],
  bistro:    ['#293c33','#c8b798','#aa6e42','#d9b261','#d2c5a9','#4d5543','marble','diamond','salon','pairs','globe'],
  provence:  ['#647057','#fce6b7','#5d7890','#ce9b5b','#b57553','#f5e4cd','runner','brick','pairs','salon','pleat'],
  palais:    ['#362d43','#d1b095','#6e3348','#d1a54b','#915f46','#503747','ivory','wood','alcove','salon','drum'],
  oyster:    ['#244645','#cbe0cf','#7c392f','#ae8750','#d9cbb0','#eddcbe','marble','mosaic','salon','pairs','school'],
  yacht:     ['#543c2d','#d6c7ae','#153855','#bf9554','#855b41','#553f2f','ivory','wood','alcove','alcove','drum'],
  fishhouse: ['#235064','#d9e5db','#557977','#b4bdb4','#85a1a4','#d0d4c8','walnut','inlay','pairs','salon','bell'],
  wharf:     ['#71422c','#e6c7a0','#a73e29','#979582','#bdad8a','#dbc8aa','runner','diamond','alcove','pairs','globe'],
  chophouse: ['#3c241e','#93684b','#642023','#bc894a','#75503d','#34201a','ivory','wood','alcove','pairs','pleat'],
  grill:     ['#42332e','#caad87','#295848','#bc8943','#a57d59','#4d3527','walnut','wood','pairs','alcove','bell'],
  lounge:    ['#312832','#876252','#863142','#d7a450','#d7ba8b','#28171d','ivory','diamond','salon','alcove','drum'],
  porter:    ['#402c20','#dda977','#68503b','#b38642','#d3b48d','#daba8b','runner','mosaic','pairs','pairs','school']
};
const menus={
  italian:['trattoria','osteria','riviera','enoteca'],french:['zinc','bistro','provence','palais'],
  seafood:['oyster','yacht','fishhouse','wharf'],steakhouse:['chophouse','grill','lounge','porter']
};

function house(place,seed){
  const name=tenantName(place);
  switch(place.kind){
    case 'italian':
      if(/john.s of 12th|trattoria|little italy|parmigiana/i.test(name))return 'trattoria';
      if(/\bosteria|tuscan/i.test(name))return 'osteria';
      if(/\benoteca|vino|wine bar/i.test(name))return 'enoteca';
      if(/cipriani|capri\b|amalfi|mare\b/i.test(name))return 'riviera';
      break;
    case 'french':
      if(/balthazar|brasserie/i.test(name))return 'zinc';
      if(/\bbistrot?\b|pastis/i.test(name))return 'bistro';
      if(/proven[cç]|riviera/i.test(name))return 'provence';
      break;
    case 'seafood':
      if(/oyster/i.test(name))return 'oyster';
      if(/lure fish|yacht|sail/i.test(name))return 'yacht';
      if(/crab|lobster|shrimp/i.test(name))return 'wharf';
      break;
    case 'steakhouse':
      if(/keen.s|keens|chop house/i.test(name))return 'chophouse';
      if(/lounge|jazz|club/i.test(name))return 'lounge';
      if(/porter|luger/i.test(name))return 'porter';
  }
  return menus[place.kind][(seed>>>4)%4];
}

export function supperClub(r,prop){
  const {width,half,depth,place,seed}=r;
  const supper=house(place,seed);
  const [feature,wall,seat,accent,floor,ceiling,linen,paving,first,second,lamp]=houses[supper];
  const warm=place.kind==='steakhouse'||supper==='enoteca',sea=place.kind==='seafood';
  const pass=depth-passDepth(depth)+.3;
  r.wall=wall;r.floor=floor;
  r.boardAt=pass;r.boardA=Math.min(.84,half-1.91);
  r.light={color:warm?0xffd0a1:sea?0xffedcf:0xffdfa9,power:warm?47:sea?62:55,ceiling,height:warm?2.42:2.5};
  r.finish={supper,feature,accent,paving,linen,lamp,seat,sheet:15,floor:paving==='wood'?'wood':'tile',
    brick:supper==='osteria'||supper==='grill',ink:'#fbefd6',zones:[]};
  const end=s=>pass-(s>0 && width>=5.2?2.24:.968);
  const start=(a,w)=>blocksShopEntry(r,{a,w,b:.8,d:1.6})?1.59:.24;
  const mode=seed&1?1:-1;
  const table=(a,b,format)=>{
    const across=format==='salon', bench=format==='alcove', w=bench?1.16:.852, d=.836;
    const t=r.add(a,b,w,d,.752,feature,0,true,'table');
    t.format=format;
    for(const s of [-1,1]){
      const wall=across && s===Math.sign(a);
      if(across)r.seat(a+s*.701,b,-s,0,0,seat,.475,wall?.94:.47,.465,wall?'booth':'chair');
      else r.seat(a,b+s*.714,0,-s,0,seat,bench?w:.48,.48,.465,bench?'booth':'chair');
    }
    prop('placeSetting',a,b,w-.022,d-.022,.215,'#e5d8c0',{solid:false,y:t.h,across});
  };
  // A raw bar serves the dining room. Elsewhere a serving cabinet divides
  // the row of tables. A tall bottle rack needs solid wall behind it.
  const reserve=width>=4.84 && depth>7.5;
  const standSide=reserve && (sea||depth<9)?-1:mode;
  function row(s,format){
    if(width<5.58 && format==='salon')format='pairs';
    const wall=s*(half-.48),front=start(wall,.88);
    const window=r.returns.find(edge=>edge.side===s)?.length||0;
    const cabinet=sea?'iceBar':place.kind==='french'?'serviceBuffet':'wineHutch';
    const from=front+((seed>>>7)&1)*2.25,span=sea?2.05:1.41;
    const bay=reserve && s===standSide && from+span+.12<end(s) && (sea||from>window);
    if(bay)prop(cabinet,s*(half-.419),from+span/2,.71,span,sea?1.28:2.44,feature,{face:[-s,0]});
    const a=s*(half-(format==='salon'?1.082:format==='pairs'?.862:.724));
    const across=format==='salon', edge=across?.54:1,extent=across?1.92:format==='pairs'?1.24:1.16;
    const step=(across?1.67:2.115)+((seed>>>(s<0?9:11))&3)*.071;
    let b=start(a,extent)+edge;
    while(b+edge<=end(s)){
      if(bay && b+edge>from-.065 && b-edge<from+span+.09){b=from+span+.09+edge;continue;}
      table(a,b,format);
      b+=step;
    }
  }
  row(-1,mode<0?first:second);
  row(1,mode>0?first:second);
  // With no room for a facing pair, a single place faces the side wall
  // beside the front window. A narrow kitchen serves from the left, a
  // wider one serves from the right. Prefer the other side of the door.
  if(!r.seats.length){
    const side=width<5.2?1:-1;
    for(const s of [side,-side]){
      const a=s*(half-.342), b=.524, chair=a-s*.571;
      if(blocksShopEntry(r,{a:chair,b,w:.432,d:.417}))continue;
      const t=r.add(a,b,.554,.786,.752,feature,0,true,'table');
      t.format='single';
      r.seat(chair,b,s,0,0,seat,.432,.417,.465);
      prop('placeSetting',a,b,.54,.762,.194,'#f6eedf',{solid:false,y:t.h,across:true,single:s});
      break;
    }
  }
  if(width>=6.97 && depth>=8.4 && (width>=7.6||first!=='salon'||(seed&4))){
    for(let b=3.08;b<pass-2.53;b+=2.383)table(.12*mode,b,'island');
  }
}
