import { fixtureFrame } from './room-model.js';

// Local U spans an item from left to right, V points towards the seat's
// occupant. The four cardinal turns match the seat and collision plan.
const faces=[[0,-1],[-1,0],[0,1],[1,0]],sides=[-1,1];
const iron=0x303535,brass=0xb58a50,linen=0xd5c5a8,porcelain=0xeee9d9,wood=0x603e2d;
const books=[0x833e2b,0x304e54,0xc7954c,0x394860,0xc6c5ac,0x4d694c,0x5b2d35];
const thread=0x8b7f68;
const ring=Array.from({length:20},(_,i)=>{
  const t=i*Math.PI/10,edge=x=>Math.sign(x)*Math.pow(Math.abs(x),.35);
  return [edge(Math.cos(t)),edge(Math.sin(t))];
});

// Rounded upholstery, softly crowned between the seams. A back cushion
// leans into the seat and has its own piping along the forward face.
function cushion(m,f,u,v,y,w,d,h,cloth,vertical=false,angle=0){
  const sn=Math.sin(angle),cs=Math.cos(angle);
  const profile=(scale,t)=>ring.map(([a,b])=>{
    const x=a*w*.5*scale,z=b*(vertical?h:d)*.5*scale;
    if(vertical)return f.point(u+x*cs-z*sn,v-z*.186+d*t*.5,y+z*cs+x*sn);
    return f.point(u+x,v+z,y+h*t*.5);
  });
  m.skin([[.71,-.98],[.944,-.83],[1,-.46],[1,.38],[.96,.78],[.84,.95],[.45,1]]
    .map(([s,t])=>profile(s,t)),cloth,4);
  m.skin([profile(.995,.494),profile(.992,.568)],thread,4,false);
}

function lounge(m,f,t,r){
  const {width:w,depth:d}=f,arm=w>.95?.133:.094;
  const variant=r.property.variant,classic=r.property.layout==='parlor';
  const cloth=classic?r.finish[4]:[r.finish[4],0x52635d,0xb79c76,0x5c6673,0xad8065][(variant>>>2)%5];
  const base=classic?wood:r.finish[5],n=w>2.26?3:w>1.22?2:1;
  for(const s of sides)for(const q of sides){
    const x=s*(w/2-.096),z=q*(d/2-.083);
    f.rod([x,z,.012],[x*.975,z*.947,.176],.024,base,1,.038,8);
    f.rod([x,z,.012],[x*.995,z*.99,.043],.024,brass,5,.028,8);
  }
  f.rounded(0,0,w-.046,d-.056,.119,.139,.062,base,1);
  f.rounded(0,0,w-.008,d-.013,.108,.211,.058,cloth,4);
  f.rounded(0,-d/2+.067,w-.036,.122,t.h-.299,.283,.057,cloth,4);
  const span=(w-2*arm)/n;
  for(let i=0;i<n;i++){
    const x=(i+.5-n*.5)*span;
    cushion(m,f,x,.079,.361,span-.009,d-.15,.142,cloth);
    cushion(m,f,x,-d/2+.173,.615,span-.016,.177,.474,cloth,true);
  }
  for(const s of sides){
    const x=s*(w-arm)*.5;
    f.rounded(x,.034,arm-.004,d-.095,.275,.293,arm*.36,cloth,4);
    cushion(m,f,x,.034,.582,arm,d-.096,.054,cloth);
    if(w>1.41){
      const swatch=s>0?linen:[0xb75c36,0xbc9141,0x3b5657][(variant>>>6)%3];
      const cx=s*(w*.5-arm-.244);
      cushion(m,f,cx,-d*.049,.603,.385,.156,.351,swatch,true,-s*.171);
      for(let j=-1;j<=1;j++){
        const u=cx+j*.077;
        f.rod([u,.043,.582-j*s*.013],[u,.052,.582-j*s*.013],.008,thread,4,.01);
      }
    }
  }
}

function cup(f,x,z,y){
  f.lathe(x,z,[[y,.046],[y+.008,.078],[y+.016,.085],[y+.019,.077],[y+.012,.042]],porcelain,6,14);
  f.lathe(x,z,[[y+.011,.031],[y+.025,.038],[y+.084,.048],[y+.087,.044],[y+.049,.04]],0x456266,6,14);
  f.lathe(x,z,[[y+.071,.041],[y+.075,.042]],0x442619,6,14);
  const handle=i=>[x+.037+.034*Math.sin(i*Math.PI/7),z,y+.052+.022*Math.cos(i*Math.PI/7)];
  for(let i=0;i<7;i++)f.rod(handle(i),handle(i+1),.005,0x456266,6);
}

function coffeeTable(f,t,finish){
  const {width:w,depth:d}=f,modern=t.model==='tableCoffeeGlassSquare';
  const top=modern?0x465052:finish[2];
  f.rounded(0,0,w,d,.045,t.h-.045,.053,top,modern?6:1);
  f.rounded(0,0,w-.077,d-.079,.018,t.h-.061,.037,modern?brass:wood,modern?5:1);
  for(const s of sides)for(const q of sides){
    const x=s*(w/2-.077),v=q*(d/2-.063);
    f.rod([x,v,.021],[x*.93,v*.89,t.h-.04],.017,modern?iron:wood,modern?5:1,.032,9);
    f.rod([x,v,.016],[x*.992,v*.984,.059],.02,brass,5,.021,8);
  }
  if(!modern){
    f.rounded(0,0,w-.139,d-.093,.026,.126,.037,finish[2],1);
    for(let i=0;i<3;i++)f.box(.054+i*.006,-.02,.246,.194,.023,.152+i*.024,books[(i+3)%7],4);
  }
  // Keepsakes get the other end of this table. Keep the book stack
  // clear of the saucer and the brass stand even in a small studio.
  if(w>.72)cup(f,-w*.337,.028,t.h);
}

function bookStack(m,f,t,seed){
  const {width:w,depth:d}=f,y=t.y;
  for(let i=0;i<3;i++){
    const cover=books[(seed+i*3)%books.length],z=y+i*t.h/3;
    const a=w-i*.017,b=d-i*.019;
    f.box(0,0,a-.009,b-.011,.021,z+.003,linen,4);
    f.box(0,0,a,b,.003,z,cover,4);
    f.box(0,0,a,b,.003,z+.023,cover,4);
    f.box(0,b/2,a,.006,.026,z,cover,4);
    f.box(.044,b/2+.003,.07,.003,.006,z+.01,brass,5);
  }
  const u=w*.38,v=d*.358,h=y+t.h+.001;
  m.quad(f.point(-u,v,h),f.point(u,v,h),f.point(u,-v,h),f.point(-u,-v,h),porcelain,4,seed%16);
}

function consoleTable(f,t,finish){
  const {width:w,depth:d}=f;
  for(const side of sides)for(const end of sides){
    f.rod([side*(w/2-.093),end*(d/2-.065),.011],[side*(w/2-.129),end*(d/2-.103),.13],.016,iron,5,.023);
  }
  f.rounded(0,0,w,d,.036,t.h-.036,.021,finish[2],1);
  f.box(0,-.007,w-.023,d-.03,.034,.108,wood,1);
  f.box(0,-d/2+.03,w-.024,.03,t.h-.141,.121,iron,1);
  for(const end of sides){
    for(const x of [w*.5-.036,w*.18])f.box(end*x,0,.031,d-.028,t.h-.136,.114,wood,1);
    const stripe=w*.276/12;
    for(let i=0;i<12;i++){
      const u=end*(w*.199+stripe*(i+.5));
      f.rounded(u,d*.5-.043,stripe*.92,.054,t.h-.203,.152,.006,finish[2],1);
    }
    f.rod([end*.288,d*.5-.02,.312],[end*.288,d*.5+.012,.312],.014,brass,5,.014,8);
    f.rod([end*.288,d*.5+.012,.245],[end*.288,d*.5+.012,.379],.008,brass);
  }
  f.box(0,0,w*.343,d-.036,.024,.301,finish[2],1);
  f.rounded(.026,.02,.319,.25,.081,.325,.024,iron,5);
  f.box(.138,.149,.023,.004,.006,.366,0xc3f7cd,7);
  for(let i=0;i<4;i++)f.box(.031,.022,.219+i*.019,.212,.034,.143+i*.034,books[i],4);
}

function screen(f,t){
  const {width:w}=f,h=t.h-.08;
  for(const s of sides){
    f.rod([s*w*.26,-.026,t.y+.123],[s*w*.297,.074,t.y+.012],.014,iron,5,.017,7);
    f.rod([s*w*.26,-.026,t.y+.123],[s*w*.288,-.082,t.y+.011],.014,iron,5,.012,7);
  }
  f.box(0,0,w,.052,h,t.y+.08,0x242829,5);
  f.box(0,.029,w-.024,.009,h-.026,t.y+.094,0x172127,6);
  f.box(0,.034,.038,.003,.005,t.y+.083,0xbfc5bf,5);
}

function floorLamp(f){
  f.lathe(0,0,[[.019,.14],[.046,.137],[.067,.105],[.083,.037],[.098,.019],[1.405,.012]],brass,5,14);
  f.lathe(0,0,[[1.235,.181],[1.493,.129]],0xf9dfac,7,18,false);
  for(const [y,r] of [[1.229,.183],[1.487,.133]])f.lathe(0,0,[[y,r],[y+.013,r]],wood,1,18,false);
  f.lathe(0,0,[[1.283,.013],[1.309,.048],[1.359,.061],[1.387,.021]],0xffefc1,7);
  f.rod([.023,0,1.298],[.045,.029,1.139],.002,brass);
  f.rod([.045,.029,1.139],[.045,.029,1.112],.009,brass);
}

function rubberPlant(m,f,seed){
  f.lathe(0,0,[[.014,.111],[.036,.124],[.223,.153],[.243,.158],[.255,.156],[.255,.144],[.205,.137]],0xb46b4a,6,16);
  f.lathe(0,0,[[.233,.143],[.234,.143]],0x36271e,4,16);
  for(let j=0;j<4;j++){
    const a=2.4*j+seed,x=.069*Math.sin(a),v=.069*Math.cos(a),h=.93-.098*j;
    f.rod([x*.3,v*.3,.23],[x,v,h],.009,0x394831,1,.003,6);
    for(let i=0;i<8;i++){
      const angle=a+i*2.35,dx=Math.sin(angle),dz=Math.cos(angle),y=h-i*.051;
      const leaf=[0x315838,0x345b38,0x556d3a,0x69834c,0x204731][(i+j)%5];
      const point=(t,s)=>{
        const length=t*.146,wide=s*Math.sin(t*Math.PI)*.044;
        return f.point(x+dx*length-dz*wide,v+dz*length+dx*wide,y+.054*Math.sin(t*2.31)-.041*t*t-.011*Math.abs(s));
      };
      for(let k=0;k<4;k++){
        const t=k/4,next=t+.25;
        for(const s of sides)m.quad(point(t,0),point(t,s),point(next,s),point(next,0),leaf,4);
      }
    }
  }
}

export function furnishHome(m,r,stock){
  for(const t of r.things){
    // A piece placed off the square is drawn by itself and turned (home-interiors.js).
    if(t.kind!=='model' || t.spin)continue;
    const f=fixtureFrame(m,{...t,face:faces[t.turn||0]});
    if(t.model.startsWith('lounge'))lounge(m,f,t,r);
    else if(t.model.startsWith('tableCoffee'))coffeeTable(f,t,r.finish);
    else if(t.model==='books' && t.support?.startsWith('tableCoffee'))bookStack(m,f,t,r.property.variant);
    else if(t.model==='cabinetTelevision')consoleTable(f,t,r.finish);
    else if(t.model==='televisionModern')screen(f,t);
    else if(t.model==='pottedPlant')rubberPlant(m,f,r.property.variant%11);
    else if(t.model==='lampRoundFloor')floorLamp(f);
    else stock?.(t);
  }
}
