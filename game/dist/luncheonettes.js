import {tenantName} from './places.js';
import { blocksShopEntry } from './room.js';
import { passDepth } from './kitchens.js';

// The kitchen reserves its line along the back and puts drinks on the
// right. Tables, stools and booths remain live seats in the normal plan.
const houses={
  chrome: { upholstery:'#ad3230',wall:'#f4ead3',wood:'#385657',edge:'#dbd4c6',floor:'#dfd7c3',lid:'#eee4cf',light:0xffe7c1,power:68 },
  fountain:{ upholstery:'#287c79',wall:'#ebe6cf',wood:'#285758',edge:'#cb9574',floor:'#ddd0b1',lid:'#eee6d5',light:0xffedcd,power:61 },
  rail: { upholstery:'#884426',wall:'#ead8b9',wood:'#704831',edge:'#d1984d',floor:'#9d8677',lid:'#51392d',light:0xffd1a1,power:48 },
  club: { upholstery:'#396152',wall:'#cbb697',wood:'#482c22',edge:'#bf934f',floor:'#905f43',lid:'#523125',light:0xffc48b,power:36 },
  sunrise: { upholstery:'#c48c38',wall:'#eddac3',wood:'#596446',edge:'#dcaa68',floor:'#c5a38b',lid:'#e2d5bf',light:0xffedcd,power:64 },
  stream: { upholstery:'#345b7c',wall:'#e4e1d3',wood:'#34444c',edge:'#c69d64',floor:'#ada194',lid:'#24363b',light:0xffd3ae,power:49 }
};
const names=Object.keys(houses);
function style(r){
  const name=tenantName(r.place);
  const i=r.seed>>>2;
  if(/\b(diner|luncheonette)\b/i.test(name))return ['chrome','fountain','stream'][i%3];
  if(/\b(grill|tavern|inn|chop|social|club)\b/i.test(name))return ['rail','club','stream'][i%3];
  if(/\b(breakfast|pancake|brunch|egg|waffle|cafe)\b/i.test(name))return ['sunrise','fountain','chrome'][i%3];
  if(r.place.kind==='european')return ['club','stream','sunrise','rail'][i%4];
  return names[i%names.length];
}

export function luncheonette(r,prop) {
  const diner=style(r), h=houses[diner], {width,half,depth,seed}=r;
  const side=(seed&1)?1:-1;
  const bright=['chrome','fountain','sunrise'].includes(diner);
  r.wall=h.wall;r.floor=h.floor;
  r.light={color:h.light,power:h.power,ceiling:h.lid,height:bright?2.55:2.46};
  r.finish={diner,upholstery:h.upholstery,feature:h.wood,accent:h.edge,brick:diner==='rail',
    floor:diner==='club'?'wood':diner==='stream'?'stone':'tile',ink:'#fff7de',zones:[]};

  const pass=depth-passDepth(depth)+.3;
  // Hang the menu above the pass, clear of the exhaust hood.
  r.boardAt=pass;
  r.boardA=Math.min(.66,half-1.85);
  const start=(a,w)=>blocksShopEntry(r,{a,w,b:.8,d:1.6})?1.61:.31;
  const limit=s=>pass-(s>0 && width>=5.2?2.33:1);
  function set(a,b,w,d,y,mode){
    prop('placeSetting',a,b,w-.06,d-.07,.121,'#f2e6c9',{y,solid:false,mode});
  }
  function bench(s,paired){
    const a=s*(half-.74), from=start(a,1.2), to=limit(s);
    const step=diner==='stream'?2.31:2.12;
    for(let b=from+1.085,j=0; b+1.02<=to; b+=step,j++){
      if(paired && (j%2===1)){
        r.add(a,b,.85,.746,.74,h.wood,0,true,'table');
        for(const end of [-1,1])r.seat(a,b+end*.693,0,-end,0,h.upholstery,.484,.43);
        set(a,b,.85,.746,.74,'pair');
      }else{
        r.booth(a,b,h.upholstery);
        set(a,b,1.2,.7,.74,'booth');
      }
    }
  }
  function counter(s){
    // Individual settings meet at flush joints. A receipt, meal and seat
    // belong to one segment so strangers can use neighbouring stools.
    const a=s*(half-.356), from=start(a-s*.62,.386)+.24, to=limit(s);
    const count=Math.floor((to-from)/.864);
    if(count<1)return;
    const pitch=Math.min(1.015,(to-from)/count);
    for(let i=0;i<count;i++){
      const b=from+(i+.5)*pitch;
      const t=r.add(a,b,.576,pitch-.004,1.035,h.wood,0,true,'table');
      t.ledge=true;
      r.seat(a-s*.615,b,s,0,.28,h.upholstery,.385,.385,.73);
      set(a,b,t.w,t.d,t.h,'counter');
    }
  }
  function cafeTables(s){
    const a=s*(half-1.257), from=start(a,1.74),to=limit(s);
    const pitch=diner==='club'?2.14:1.76;
    for(let b=from+.81; b+.48<=to; b+=pitch){
      r.table(a,b,bright?'#decca4':'#875039',h.upholstery);
      set(a,b,.8,.8,.74,'across');
    }
  }
  // Put a whole booth on the longer wall in short or narrow rooms.
  const first=width<5.34 || depth<8 || start(side*(half-.74),1.2)>1?-1:side;
  bench(first,diner==='sunrise'||diner==='rail');
  if(width>=4.92){
    if(width<5.53 || diner==='chrome'||diner==='rail')counter(-first);
    else if(diner==='stream'||diner==='fountain')bench(-first,diner==='stream');
    else cafeTables(-first);
  }
  if(width>=6.42 && depth>8.6 && (diner==='stream'||diner==='fountain'||diner==='rail'||width>=8)){
    const a=first*.144;
    for(let b=3.18;b<pass-2.43;b+=2.38){
      r.add(a,b,.84,.77,.74,'#cba175',0,true,'table');
      for(const end of [-1,1])r.seat(a,b+end*.714,0,-end,0,h.upholstery,.46,.437);
      set(a,b,.84,.77,.74,'pair');
    }
  }
}
