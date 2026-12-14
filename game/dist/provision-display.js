import {fixtureFrame} from './room-model.js';
import {hangingLamp} from './room-lamps.js';
import {cooler} from './market-display.js';
import {coolerPanels} from './grocery-stock.js';
import {iceTray,refrigeratedCase,checkoutCounter} from './provision-cases.js';

const steel=0xa0abab,black=0x21272a,cream=0xe7dabb,paper=0xf5edde,brass=0xb48c46;
const both=[-1,1];

// Draw flush labels, end grain and fluting as surface details, with no
// back or side faces hidden inside the neighbouring board.
function marketFrame(m,t){
  const f=fixtureFrame(m,t),p=f.point;
  f.top=(x,v,w,d,y,color,tile=0)=>{
    const a=x-w/2,b=x+w/2,l=v-d/2,r=v+d/2;
    m.quad(p(a,l,y),p(b,l,y),p(b,r,y),p(a,r,y),color,tile);
  };
  f.front=(x,v,w,h,y,color,tile=0)=>{
    const a=x-w/2,b=x+w/2;
    m.quad(p(a,v,y),p(b,v,y),p(b,v,y+h),p(a,v,y+h),color,tile);
  };
  return f;
}

function wrapped(f,x,v,y,w,d,h,n){
  const color=n%3?0xeee1c1:0xbf805c;
  f.box(x,v,w,d,h,y,color,3);
  const edge=y+h+.0015;
  f.top(x,v,.004,d,edge,0xa77350,3);
  f.top(x,v,w,.005,edge+.0005,0xa47358,3);
  f.front(x,v+d/2+.001,.004,h+.001,y,0xa77350,3);
  f.top(x+w*.18,v,.066,.043,edge,paper);
  for(let i=-1;i<2;i++)f.top(x+w*.18,v+i*.009,.051,.004,edge+.0006,black);
}

function can(f,x,v,y,n,large){
  const r=large?.064:.048,h=large?.17:.113;
  const ink=[0x32545a,0xb73426,0xe4a944,0x678340,0xc08157][n%5];
  f.lathe(x,v,[[y,r],[y+h,r]],ink,6,8);
  f.lathe(x,v,[[y+h*.3,r+.001],[y+h*.762,r+.001]],cream,0,8,false);
  f.lathe(x,v,[[y+h-.006,r+.001],[y+h+.002,r+.001]],steel,5,8);
  f.box(x,v+r+.003,r*1.13,.006,.011,y+h*.56,ink);
}

function crate(f,x,v,y,w,d,h,color){
  f.box(x,v,w-.021,d-.021,h-.028,y+.009,color,11);
  f.box(x,v,w,d,.022,y+h-.025,color,6);
  f.box(x,v,w-.032,d-.029,.009,y+h-.004,black);
  for(const s of both){
    f.box(x,v+s*(d/2-.006),w,.021,.021,y+.009,color);
    f.box(x,v+s*(d/2-.002),Math.min(w*.21,.143),.011,.024,y+h-.071,black);
  }
  for(let k=-3;k<=3;k++)f.front(x+k*w*.147,v+d/2+.002,.009,h-.04,y+.017,0x645850,6);
}

function cured(f,x,v,y,n){
  const h=.367+.096*Math.sin(n*2.74),r=.046+.006*Math.cos(n*8);
  f.rod([x,v,y],[x,v,y-.081],.0039,cream,3);
  const base=y-.072-h;
  f.lathe(x,v,[[base,.007],[base+.023,r*.81],[base+.062,r],[base+h*.894,r],[base+h,.009]],
    [0x873c2c,0xab4b3f,0x9d4837,0xefe1bf][n%4],12,8);
  f.lathe(x,v,[[base+h*.49,r+.001],[base+h*.64,r+.001]],cream,0,8,false);
  for(const t of [.321,.799])f.lathe(x,v,[[base+h*t,r+.002],[base+h*t+.004,r+.002]],0xbfaa88,3,6,false);
}

function stock(m,t,f,house){
  const {box,width:w,depth:d}=f,h=t.h,type=t.stock;
  if(type==='iceBin'||type==='hamper'){
    const fish=type==='iceBin',up=h-.246;
    for(const s of both)for(const k of both){
      const x=s*(w/2-.09),b=k*(d/2-.085);
      f.lathe(x,b,[[.013,.044],[.089,.044]],black,0,6);
      box(x,b,.044,.048,up-.068,.068,steel,5);
    }
    box(0,0,w,d,.122,up-.108,fish?steel:house.wood,fish?5:1);
    box(0,0,w-.072,d-.081,.041,.156,steel,5);
    const count=Math.max(2,Math.floor(w/.51)),pitch=(w-.052)/count;
    for(let j=0;j<count;j++){
      const x=(j+.5-count/2)*pitch;
      if(fish){
        iceTray(m,f,j%2?'shellfish':'catch',x,pitch-.013,0,d-.075,up+.046,j+t.batch);
      }else{
        crate(f,x,0,up+.008,pitch-.031,d-.053,.098,house.wood);
        for(const k of both)wrapped(f,x,k*.115,up+.114,Math.min(.296,pitch-.061),.19,.073,j);
      }
      crate(f,x,0,.199,pitch-.056,d-.146,.216,j%2?house.feature:0x815739);
    }
    return;
  }
  const shelf=type==='pantry'||type==='tins',rack=type==='salami';
  const edge=shelf||rack?house.wood:steel;
  box(0,-d/2+.027,w,.048,h-.079,.043,house.feature,6);
  for(const s of both)box(s*(w/2-.029),0,.043,d,h,.003,edge,shelf?1:5);
  const rows=rack?1:h>1.3?3:2;
  const count=Math.max(2,Math.min(6,Math.floor(w/(shelf?.293:.48)))),pitch=(w-.109)/count;
  for(let j=0;j<rows;j++){
    const y=.137+(h-.135)*j/rows;
    box(0,0,w,d,.032,y-.032,edge,shelf?1:5);
    box(0,d/2,w,.024,.052,y-.037,house.second,6);
    for(let k=0;k<count;k++){
      const x=(k+.5-count/2)*pitch,n=t.batch*4+j+k;
      if(shelf){
        const large=(j+k)%3===0;
        can(f,x,.094,y,n,large);
        if(pitch>.226)can(f,x-.105,.087,y,n+1,false);
        if(j===1||k%2===0){
          const b=-d*.242,sw=Math.min(.209,pitch-.022),height=.264+(n%4)*.034;
          box(x,b,sw,.143,height,y,cream,3);
          f.print(x,b+.072,y+.055,sw*.946,height*.611,house.sea?14+n%2:12+n%2);
        }
      }else if(rack||type==='freight'){
        crate(f,x,0,y,pitch-.019,d-.071,.272,n%3?house.second:house.accent);
        if(j%2===0&&h>1.5)crate(f,x,.008,y+.277,pitch-.021,d-.069,.187,house.feature);
      }else{
        box(x,0,pitch-.021,d-.035,.027,y,steel,5);
        for(let i=0;i<2;i++)wrapped(f,x,0,y+.028+.071*i,pitch*.821,d*.598,.07,n+i);
      }
    }
  }
  if(rack){
    const y=h-.054;
    f.rod([-w/2,0,y],[w/2,0,y],.015,steel);
    const count=Math.floor(w/.179);
    for(let k=0;k<count;k++)cured(f,(k+.5-count*.5)*(w-.105)/count,0,y,t.batch+k);
  }
  box(0,0,w,d,.041,h-.029,edge,shelf?1:5);
}

// End-grain butcher block, paper feed and a short stack of parcels.
function workbench(f,t,house){
  const {box,width:w,depth:d}=f,h=t.h,island=d>.28;
  const wood=!house.sea && island;
  box(0,0,w-.047,d-.013,.099,0,black);
  box(0,0,w-.008,d-.016,h-.181,.093,wood?house.wood:steel,wood?1:5);
  const bays=Math.ceil(w/.709),pitch=(w-.084)/bays;
  for(let i=0;i<bays;i++){
    const a=(i+.5-bays/2)*pitch;
    box(a,d*.488,pitch-.011,.023,h-.231,.124,wood?0x72482d:0xa4aeaa,wood?1:5);
    box(a,d*.49+.021,.217,.028,.021,h-.177,wood?brass:black,5);
  }
  box(0,0,w,d,.088,h-.088,wood?0x996037:steel,wood?1:5);
  if(!island)return;
  if(wood){
    const count=Math.max(4,Math.round(w/.094));
    for(let j=0;j<6;j++)for(let i=0;i<count;i++){
      const c=[0xbd8850,0xc79763,0xaf7743,0xc4925e][(i*3+j+((i*j)%3))%4];
      f.top((i+.5-count/2)*w/count,(j-2.5)*d/6,w/count,d/6,h+.002,c,1);
    }
  }
  const u=Math.min(.45,w*.242);
  if(t.batch%2===0){
    for(const s of both)box(u+s*.194,-.097,.019,.176,.243,h,steel,5);
    f.rod([u-.235,-.102,h+.149],[u+.235,-.102,h+.149],.022,black);
    f.rod([u-.183,-.102,h+.149],[u+.183,-.102,h+.149],.101,paper,3,.101,14);
    box(u,.083,.363,.327,.003,h+.007,paper);
    if(w>.896)wrapped(f,-u,.062,h+.002,.303,.197,.089,3);
  }else{
    const v=Math.min(.254,d*.37);
    crate(f,-u,0,h+.006,Math.min(.497,w*.46),v*2,.245,house.feature);
    for(let i=0;i<3;i++)can(f,u+(i-1)*.122,0,h+.002,i,false);
  }
}

function coldStore(m,f,t,house,glass,panes){
  cooler(m,f,t,house,glass,panes);
  const {width:w,depth:d}=f,doors=coolerPanels(w),pitch=(w-.096)/doors;
  for(let j=0;j<4;j++){
    const y=.221+j*.449;
    f.box(0,0,w-.112,d-.093,.027,y-.027,steel,5);
    for(let i=0;i<doors;i++){
      const x=(i+.5-doors*.5)*pitch;
      if(house.sea){
        crate(f,x,0,y,pitch-.061,d-.193,.277,j%2?0x478286:0xe5e6d8);
        if(j%2)wrapped(f,x,.038,y+.286,.241,.19,.071,i);
      }else{
        const n=Math.max(2,Math.floor(pitch/.286));
        for(let k=0;k<n;k++){
          const a=x+(k+.5-n/2)*(pitch-.096)/n;
          const width=(pitch-.121)/n;
          for(let p=0;p<2+(k+j)%2;p++)wrapped(f,a,d*.178,y+.091*p,width,.34,.09,p+k);
        }
      }
    }
  }
}

export function provisionDetails(m,room){
  const {width:w,depth:d,finish:f}=room;
  for(const side of both){
    const from=room.returns.find(p=>p.side===side)?.length||.06,x=side*(w*.5-.048);
    if(d-from<.16)continue;
    for(const h of [.061,1.01,2.856]){
      m.box(x,(d+from)/2,.063,d-from,.067,h,f.vintage?f.wood:f.feature,f.vintage?1:5);
    }
    if(f.along && f.side===side && !f.sea){
      const start=Math.max(1.902,from+.186),end=d-1.885;
      if(end>start+.423){
        const rail=side*(w*.5-.261);
        m.rod([rail,start,2.377],[rail,end,2.377],.023,steel);
        const n=Math.ceil((end-start)/1.148);
        for(let i=0;i<=n;i++){
          const b=start+i*(end-start)/n;
          m.rod([x,b,2.377],[rail,b,2.377],.013,steel);
          m.rod([rail,b,2.377],[x,b,2.561],.009,steel);
        }
        const frame=fixtureFrame(m,{a:rail,b:(start+end)/2,face:[-side,0],w:.5,d:end-start});
        const count=Math.floor((end-start)/.287);
        for(let j=0;j<count;j++)if(j%6!==3)cured(frame,(j+.5-count/2)*(end-start)/count,0,2.368,j+f.shift);
      }
    }
  }
  for(let b=1.5;b<d;b+=3)for(const s of both){
    const a=s*w*.24;
    if(f.plant||f.provision==='ice'){
      const len=Math.min(1.612,2*(d-b-.05));
      if(len<.26)continue;
      m.box(a,b,.258,len,.062,2.705,steel,5);
      for(const k of both){
        m.box(a+k*.063,b,.073,len-.106,.02,2.688,0xfffce5,7);
        m.rod([a,b+k*len*.35,2.76],[a,b+k*len*.35,3.072],.007,black);
      }
    }else hangingLamp(m,a,b,2.647,f.lamp,f.feature,f.vintage?brass:steel);
  }
}

export function provisionFixture(m,t,room,glass,panes,tickets){
  const f=marketFrame(m,t),house=room.finish;
  if(t.shape==='showcase')refrigeratedCase(m,glass,t,house,tickets);
  else if(t.shape==='marketPrep')workbench(f,t,house);
  else if(t.shape==='marketBay')stock(m,t,f,house);
  else if(t.shape==='cooler')coldStore(m,f,t,house,glass,panes);
  else if(t.counter==='market')checkoutCounter(f,t,house);
  else return false;
  return true;
}
