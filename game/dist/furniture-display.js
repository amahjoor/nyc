import {fixtureFrame} from './room-model.js';
import {hotelFixture,bedsideLamp,hardbacks} from './hotel-furniture.js';
import {displayBed} from './hotel-bedroom.js';
import {vase} from './house-plants.js';
import {clubSeat} from './upholstery.js';

const woven=[0x7b7966,0x573332,0xb47d43,0xd7c4a6,0x466057,0x25313b,0x888b80,0xa4462f,0x3d595b,0xd8c094];
const black=0x24201c;
function fabrics(f,t,h){
  const {width:w,box,rod}=f,n=Math.floor((w-.085)/.29),pitch=(w-.085)/n;
  box(0,-.097,w,.064,t.h,0,h.wood,1);
  box(0,0,w,.248,.561,.072,h.wood,1);
  box(0,0,w,.211,.084,0,black,4);
  for(const s of [-1,1]){
    box(s*(w/2-.018),0,.035,.255,t.h,0,h.wood,1);
    box(0,.014,w,.236,.053,s>0?t.h-.053:.612,h.wood,1);
  }
  rod([w/2,.051,1.754],[-w/2,.051,1.754],.023,h.metal);
  box(0,.08,w-.087,.038,.011,t.h-.058,0xffdfb8,7);
  for(let i=0;i<n;i++){
    const x=(i+.5-n*.5)*pitch;
    box(x,.067,.047,.012,.068,1.68,h.metal,5);
    box(x,.075,pitch-.009,.044,.056,1.672,h.wood,1);
    for(let k=0;k<6;k++){
      const color=woven[(t.more.seed+i*3+k)%woven.length];
      const top=1.674-k*.141;
      box(x,.081-k*.007,pitch-.021,.009,.172,top-.172,color,3);
      box(x,.089-k*.007,pitch-.021,.022,.012,top-.169,color,3);
    }
    box(x,.124,.081,.025,.018,.483,h.metal,5);
  }
}

function credenza(m,f,t,h){
  const {box,rod,width:w,depth:d}=f,up=t.h;
  for(const s of [-1,1])for(const q of [-1,1]){
    rod([s*(w*.5-.062),q*.209,0],[s*(w*.5-.128),q*.139,.231],.018,h.wood,1,.034);
  }
  f.rounded(0,0,w-.024,d-.032,up-.236,.193,.036,h.wood,1);
  box(0,d*.5-.021,w-.053,.02,up-.329,.238,black);
  const n=Math.max(2,Math.round(w/.462)),pitch=(w-.077)/n;
  for(let j=0;j<n;j++){
    const x=(j+.5-n/2)*pitch;
    f.rounded(x,d*.5-.008,pitch-.009,.034,up-.345,.247,.009,j%2?h.wood:t.color,1);
    box(x,d*.5+.022,.133,.032,.014,.614,h.metal,5);
  }
  f.rounded(0,0,w,d,.058,up-.058,.036,h.wood,1);
  if(w>.853){
    bedsideLamp(f,-w*.317,.011,up,h);
    hardbacks(m,f,w*.267,0,up,h.second,h.art[1]);
  }
  if(w>1.594){
    const [x,z]=f.point(.037,-.067);
    vase(m,x,z,up,.179,h.feature);
  }
}

function coffeeTable(m,f,t,h){
  const {width:w,depth:d,rod,lathe}=f;
  if(h.showroom==='loft'){
    for(const s of [-1,1]){
      for(const q of [-1,1])rod([s*w*.356,q*d*.391,.022],[-s*w*.356,q*d*.391,t.h-.049],.022,black,5);
      rod([s*w*.356,d*.391,.022],[s*w*.356,-d*.391,.022],.023,black,5);
    }
  }else for(const s of [-1,1]){
    lathe(s*w*.254,0,[[.01,.129],[.054,.122],[t.h-.055,.097]],h.wood,1,16);
    lathe(s*w*.254,0,[[.01,.134],[.034,.134]],h.metal,5,16);
  }
  f.rounded(0,0,w,d,.058,t.h-.058,.187,h.wood,1);
  hardbacks(m,f,.229,.041,t.h,h.second,h.art[2]);
  lathe(-.251,0,[[t.h,.085],[t.h+.05,.133],[t.h+.131,.102],[t.h+.153,.048],
    [t.h+.264,.039],[t.h+.264,.029],[t.h+.16,.024]],h.feature,6,16);
}

export function showroomFixture(m,t,room){
  const f=fixtureFrame(m,t),h=room.finish;
  if(t.shape==='finishLibrary')fabrics(f,t,h);
  else if(t.shape==='materialChest')credenza(m,f,t,h);
  else if(t.shape==='displayBed')displayBed(m,f,t,h);
  else if(t.shape==='lowTable')coffeeTable(m,f,t,h);
  else if(t.shape==='bench' && (h.showroom==='atelier' || t.d<1.2))clubSeat(m,t);
  else return hotelFixture(m,t,room);
  return true;
}
