import {spines,jackets} from './library-shelves.js';
import {fixtureFrame} from './room-model.js';

// Book stock shares a draw with the joinery. A few full-width gaps and
// books leaning against a neighbour break the rhythm of the spines.
const linen=[0x445246,0x9c4628,0x2b3859,0x523f2e,0xc48b39,0xebdebf,0x33565b,0x87363b,0xaba180,0x3f2b29];
const paperback=[0x1a6983,0xe7d9b2,0x32232a,0x8b302b,0xbda162,0x1a5445,0xe58c25,0x374056,0xe9dfce,0x53929b];
const paper=0xe6dfc8,brass=0xb1894b;
export function volumes(m,f,seed,y,width,back,height,cloth=true,offset=0){
  const {point}=f,colors=cloth?linen:paperback;
  let n=0,x=-width*.5+offset,end=x+width;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const gap=rand()<.67?4+Math.floor(rand()*9):-1;
  const series=seed%8,color=colors[seed%colors.length];
  while(x<end-.036 && n<90){
    const w=Math.min(end-x,.031+rand()*.036);
    const set=series<4&&n<6;
    const h=height*(set?.907:.646+rand()*.304);
    const d=back+.182+rand()*.049;
    const block=set?color:colors[Math.floor(rand()*10)];
    const step=n===gap&&end-x>.22?.068:0;
    const ring=(q)=>[[x+q*step,back],[x+w+q*step,back],[x+w+q*step,d],[x+q*step,d]]
      .map(([u,v])=>point(u,v,y+h*q));
    m.skin([ring(0),ring(1)],block,3);
    const stripe=(a,b,tone)=>{
      const p=(t,dx)=>point(x+w*dx+t*step,d+.002,y+h*t);
      m.quad(p(a,.04),p(a,.96),p(b,.96),p(b,.04),tone);
    };
    stripe(.122,.232,paper);
    if(set||rand()<.628){stripe(.719,.763,brass);stripe(.796,.807,paper);}
    x+=step+w+.002;n++;
  }
}

// Coupled covers and raised pages on a flat surface, from the binding out.
export function deskBook(m,f,u,v,up,color,open=false,size=1){
  const {point}=f;
  if(!open){
    f.box(u,v,.179*size,.248*size,.034,up,color,3);
    f.box(u,v,.17*size,.244*size,.026,up+.004,paper);
    f.box(u,v-.031,.082*size,.025,.001,up+.034,brass,5);
    return;
  }
  for(const s of [-1,1]){
    f.box(u+s*.09*size,v,.18*size,.251*size,.01,up,color,3);
    const leaf=(a,h)=>[point(u+s*a*size,v-.12*size,up+h),point(u+s*a*size,v+.12*size,up+h)];
    m.skin([[...leaf(.003,.009),...leaf(.167,.009).reverse()],
      [...leaf(.003,.026),...leaf(.167,.038).reverse()]],paper);
    for(let j=0;j<8;j++){
      const p=(a,v0)=>point(u+s*a*size,v+v0*size,up+.0268+.074*a);
      const z=-.076+j*.019;
      m.quad(p(.023,z),p(.137,z),p(.137,z+.002),p(.023,z+.002),0x76664f);
    }
  }
}

// Most books only expose the spine, boards and top edge. A recessed
// back on the case closes the gaps, with no buried faces per volume.
function boundRow(m,f,seed,y,width,back,height,offset=0){
  if(width<.035)return;
  const {point}=f;
  seed=Math.imul(seed,0x9e3779b1)>>>0;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const gap=rand()<.65?3+Math.floor(rand()*12):-1;
  const guides=width>.5 && rand()<.23?4+Math.floor(rand()*5):0;
  const first=Math.floor(rand()*56),stride=[5,9,13,15,17,23][Math.floor(rand()*6)];
  let x=offset-width/2,end=x+width;
  for(let i=0;x<end-.029 && i<90;i++){
    const set=i<guides;
    const w=Math.min(end-x,set?.042:.028+rand()*.036);
    const h=height*(set?.82:.63+rand()*.323);
    const d=back+(set?.196:.18+rand()*.051);
    const step=i===gap&&!set&&end-x>.189?.064:0;
    const id=set?56+i:(first+i*stride)%56;
    const p=(r,v,t)=>point(x+w*(.5-r*.5*m.right)+t*step,v,y+h*t);
    const a=p(-1,d,0),b=p(1,d,0),c=p(1,d,1),e=p(-1,d,1);
    const l=p(-1,back,1),r=p(1,back,1);
    m.art(a,b,c,e,spines[id]);
    m.quad(l,e,c,r,i%3===0?0xb99568:0xe0ccaa);
    m.quad(p(-1,back,0),a,e,l,0x683c2b);
    m.quad(b,p(1,back,0),r,c,0x594231);
    x+=step+w+.002;
  }
}

// Hardcover with separate boards, signatures, an arched spine and a
// folded brass support. Tilt the whole book about its lower edge.
function displayBook(m,f,{pick,offset},y,h){
  const v=f.depth/2-.078,w=h*.316,t=.034;
  const angle=.218,s=Math.sin(angle),c=Math.cos(angle);
  const p=(u,b,z)=>f.point(offset-m.right*u,v-b*s+z*c,y+b*c+z*s);
  const front=(z,color)=>{
    const a=p(-w,0,z),b=p(w,0,z),k=p(w,h,z),j=p(-w,h,z);
    if(color)m.quad(a,b,k,j,color,3);
    else m.art(a,b,k,j,jackets[pick]);
  };
  front(t);front(0,0x4b2921);
  const [l,b,r,u]=spines[pick];
  const spine=(a,y)=>p(-w-.004*Math.sin(a*Math.PI),y,t*a);
  for(let i=0;i<6;i++){
    const a=i/6,k=(i+1)/6;
    m.art(spine(a,0),spine(k,0),spine(k,h),spine(a,h),[l+(r-l)*a,b,l+(r-l)*k,u]);
  }
  let prev=0;
  for(let i=1;i<=12;i++){
    const k=t*i/12;
    const tone=i===1||i===12?0x502a27:i%3?paper:0xc0a177;
    m.quad(p(-w,h,prev),p(w,h,prev),p(w,h,k),p(-w,h,k),tone);
    m.quad(p(w,0,prev),p(w,0,k),p(w,h,k),p(w,h,prev),tone);
    prev=k;
  }
  f.box(offset,v-.031,w*1.6,.169,.004,y-.001,brass,5);
  f.box(offset,v+.046,w*1.6,.008,.019,y,brass,5);
  for(const sign of [-1,1]){
    const u=offset+sign*w*.63;
    f.rod([u,v-.111,y+.003],[u,v-s*h*.68,y+c*h*.68],.003,brass,5,.003,5);
  }
}


export function libraryBay(m,t,finish){
  const f=fixtureFrame(m,t),{width:w,depth:d,box}=f,wood=finish.wood,h=t.h;
  const classic=finish.classic;
  const rows=Math.max(2,Math.floor((h-.09)/.339)),dy=(h-.16)/rows;
  box(0,-d/2+.015,w,.024,h-.055,.045,classic?0x392116:0x625038,1);
  box(0,0,w-.021,d-.032,.093,0,wood,1);
  box(0,0,w+.01,d+.027,.059,h-.059,wood,1);
  if(classic)box(0,d*.5,w,.034,.017,h-.067,brass,5);
  for(const s of [-1,1]){
    box(s*(w*.5-.019),0,.038,d,h-.075,.06,wood,1);
    if(classic)box(s*(w*.5-.025),d/2,.049,.028,h-.165,.087,wood,1);
  }
  for(let j=0;j<rows;j++){
    const y=.092+dy*j;
    box(0,0,w-.072,d,.031,y,wood,1);
    if(j%2===0)box(w*.21,d*.5+.004,.121,.012,.029,y,brass,5);
    const seed=t.more.seed+j*16897,base=y+.032,back=-d/2+.094,span=w-.096;
    const display=t.more.display;
    if(display?.row===j){
      for(const s of [-1,1]){
        const width=span/2-.143-s*display.offset;
        boundRow(m,f,seed+s,base,width,back,dy-.044,s*(span-width)/2);
      }
      displayBook(m,f,display,base,Math.min(.278,dy-.048));
    }else boundRow(m,f,seed,base,span,back,dy-.044);
  }
}

export function readingLamp(f,u,v,h,classic=true){
  const {box,lathe,rod}=f;
  const metal=classic?brass:0x292d2c;
  lathe(u,v,[[h,.084],[h+.019,.084],[h+.026,.067],[h+.044,.041],[h+.051,.017],[h+.27,.009]],metal,5);
  if(classic){
    for(const s of [-1,1]){
      rod([u,v,h+.238],[u+.162*s,v,h+.303],.007,metal);
      rod([u+.162*s,v,h+.303],[u+.156*s,v,h+.36],.007,metal);
    }
    // Bent green shade over a brass yoke.
    for(let i=0;i<7;i++){
      const a=(i+.5)/7*Math.PI;
      rod([u-.148,v+.071*Math.cos(a),h+.339+.067*Math.sin(a)],
        [u+.148,v+.071*Math.cos(a),h+.339+.067*Math.sin(a)],.021,0x106146,11,.021,8);
    }
    box(u,v,.26,.115,.016,h+.332,0xfff1ce,7);
    rod([u+.089,v,h+.33],[u+.091,v,h+.179],.002,metal);
    lathe(u+.091,v,[[h+.171,.004],[h+.177,.007],[h+.184,.003]],metal,5,6);
  }else{
    lathe(u,v,[[h+.249,.011],[h+.369,.011],[h+.401,.025]],metal,5);
    box(u,v,.43,.094,.036,h+.389,metal,5);
    box(u,v,.407,.076,.008,h+.381,0xfffedb,7);
  }
}

export function readingDesk(m,t,finish){
  const f=fixtureFrame(m,t),{width:w,depth:d,box}=f;
  const h=t.h,side=Math.sign(t.a),wood=finish.wood;
  m.rounded(t.a,t.b,w,d,.064,h-.064,.044,wood);
  box(0,0,w-.079,d-.079,.011,h-.075,brass,5);
  for(const s of [-1,1]){
    const a=s*(w/2-.094);
    box(a,0,.066,d-.139,.064,.16,wood,1);
    for(const k of [-1,1]){
      box(a,k*(d/2-.105),.069,.069,h-.123,.048,wood,1);
      box(a,k*(d/2-.105),.072,.072,.054,0,brass,5);
    }
    box(side*.16,s*.241,.66,.397,.004,h,finish.accent,11);
  }
  readingLamp(f,-side*.549,0,h,finish.classic);
  for(let i=0;i<3;i++)deskBook(m,f,-side*(.564-i*.012),.277,h+.034*i,linen[i+1]);
  deskBook(m,f,side*.598,-.239,h,finish.second);
}
