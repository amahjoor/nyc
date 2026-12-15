import {fixtureFrame} from './room-model.js';
import {blocks,robot,rocket,trainSet} from './toy-shop.js';

const metal=0xbabbbc,ivory=0xe7deca,dark=0x242831;
const paper=0xeae8de;
const pantry=[0xa13d29,0xd4ae55,0x456a79,0xebe2cf,0x487953,0xad6847,0x2f537f];
const porcelain=[0x38756f,0xffe9c5,0x6f8288,0xb07962,0x9a5228];

function dishes(f,u,v,y,k){
  const tint=porcelain[k%5];
  // One lathe profile retains the lip of every nested dish.
  const rim=[[y,.062]];
  for(let i=0;i<3;i++)rim.push([y+.027+i*.027,.114],[y+.032+i*.027,.093]);
  rim.push([y+.104,.108],[y+.108,.101],[y+.096,.072]);
  f.lathe(u,v,rim,tint,6,7);
}

function cookware(f,u,v,y,k,small=false){
  const r=small?.088:.126,tint=porcelain[k%5],sides=small?8:12;
  f.lathe(u,v,[[y,r-.022],[y+.016,r],[y+r,r]],tint,6,sides);
  f.lathe(u,v,[[y+r,r+.007],[y+r+.017,r+.007],[y+r+.038,r*.391]],metal,5,sides);
  f.lathe(u,v,[[y+r+.037,.028],[y+r+.064,.034]],dark,5,6);
  for(const s of [-1,1])f.box(u+s*r,v,.09,.049,.017,y+r-.026,dark,5);
}

function cups(f,u,v,y,k){
  const color=porcelain[k%5];
  f.lathe(u,v,[[y,.031],[y+.092,.051],[y+.094,.045],[y+.019,.024]],color,6,12);
  f.rod([u+.037,v,y+.024],[u+.067,v,y+.03],.007,color,6);
  f.rod([u+.068,v,y+.03],[u+.068,v,y+.08],.007,color,6);
  f.rod([u+.069,v,y+.081],[u+.042,v,y+.078],.007,color,6);
}

function service(f,t){
  const {width:w,box}=f,h=t.h;
  box(0,0,w-.021,.433,.009,h,0xd6bd93,3);
  const n=Math.floor((w-.047)/.547);
  for(let i=0;i<n;i++){
    const u=(i+.5-n*.5)*(w-.061)/n;
    if(t.more.slot){
      cookware(f,u,.083,h+.011,i+3);
      cookware(f,u,-.199,h+.011,i+1,true);
      continue;
    }
    for(const s of [-1,1]){
      const v=s*.311;
      box(u,v,.484,.324,.005,h+.001,0x5f7562,3);
      f.lathe(u,v,[[h+.009,.079],[h+.021,.127],[h+.028,.126],[h+.017,.083]],ivory,6,20);
      f.lathe(u,v,[[h+.026,.05],[h+.091,.077],[h+.094,.069],[h+.038,.048]],porcelain[i%5],6,14);
      cups(f,u+.159,-.109*s+v,h+.007,i);
      for(const a of [-1,1])box(u+a*.169,v+.037*s,.017,.147,.011,h+.008,metal,5);
    }
  }
  if(!t.more.slot)f.lathe(0,0,[[h+.009,.082],[h+.144,.117],[h+.235,.041],[h+.34,.039],[h+.344,.03],
    [h+.308,.028]],0xb5804a,6,14);
}

// The central island and the cabinets share the same products. A
// shelf has a wood backing, adjustable uprights and a light under the lip.
export function displayShelves(f,t,finish,fill){
  const {box,width:w,depth:d}=f,back=-d*.5+.028;
  const short=t.h<1.05,top=t.h-.035,low=short?.108:.379,n=short?2:4;
  const color=t.color;
  box(0,back,w,.043,t.h,0,finish.feature,1);
  box(0,0,w-.048,d-.048,.103,.012,dark,4);
  if(!short)box(0,0,w-.041,d-.026,low-.095,.095,color,1);
  for(const s of [-1,1]){
    box(s*(w*.5-.021),0,.035,d,t.h,.002,color,1);
    if(!short)box(s*w*.231,d*.5-.006,.167,.019,.017,.275,metal,5);
  }
  for(let i=0;i<=n;i++){
    const h=low+i*(top-low)/n;
    box(0,0,w,d,.037,h-.037,color,1);
    box(0,d*.5,w,.021,.022,h-.038,finish.accent,5);
    if(i>0 && i%2===0)box(0,d*.5-.061,w-.075,.026,.011,h-.048,0xffdfae,7);
    if(i<n)fill(f,w-.094,h,i,t.more.seed,t.more.slot);
  }
}

// Leave gaps between product families. Tins and stacks alternate with
// cartons, which have separate tops, labels, bands and shelf tickets.
export function packaged(f,w,y,i,k,slot=0,series=8){
  const type=(slot+i)%4;
  const n=Math.max(2,Math.min(16,Math.floor(w/(type===1?.171:.226))));
  const pitch=w/n;
  for(let j=0;j<n;j++){
    const key=k+i*5+Math.floor(j/3),color=pantry[key%7];
    const x=(j+.5-n*.5)*pitch,h=.141+key%4*.03;
    if(type===1){
      const r=Math.min(.072,pitch*.408);
      f.lathe(x,0,[[y,r],[y+.139,r],[y+.16,r*.53],[y+.193,r*.52]],color,6,6);
      f.wrap(x,0,y+.013,r+.004,.118,series+key%4);
      f.box(x,0,r*.856,.071,.021,y+.193,key%2?dark:ivory,6);
    }else if(type===2){
      for(let q=0;q<3;q++){
        f.box(x,.01*q,pitch-.031,.218,.063,y+q*.064,q===1?paper:color,3);
        f.label(x-.035,.01*q+.111,.097,.048,y+q*.064+.006,q===1?color:paper);
        f.label(x-.035,.01*q+.112,.06,.008,y+q*.064+.024,dark);
      }
    }else{
      f.box(x,.011,pitch-.009,.194,h,y,color);
      f.print(x,.109,y+.009,pitch-.026,h-.018,series+key%4);
    }
    if(j%3===0){f.label(x,f.depth/2+.013,.089,.033,y-.039,ivory);f.label(x,f.depth/2+.014,.047,.011,y-.029,dark);}
  }
}

function smallGoods(kind){
  return (f,w,y,i,k,slot=0)=>{
    const chapter=(slot+i)%3;
    if(kind==='variety'||chapter===2)return packaged(f,w,y,i,k,slot);
    const home=kind==='housewares',step=home?.455:.384;
    const n=Math.max(1,Math.floor(w/step));
    for(let j=0;j<n;j++){
      const u=(j+.5-n*.5)*w/n,id=k+slot+j;
      if(home){
        if(chapter===0)cookware(f,u,0,y,id,true);
        else dishes(f,u,0,y,id);
      }else if(chapter===0){
        if(j%3===1)rocket(f,u,.017,y,id);
        else robot(f,u,.057,y,id);
      }
      else{
        const color=pantry[id%7];
        f.box(u,-.014,.24,.198,.135,y,color,1);
        f.box(u,.006,.188,.147,.106,y+.135,pantry[(id+4)%7],1);
        f.lathe(u,0,[[y+.241,.093],[y+.351,.017]],ivory,1,6);
        f.label(u,.086,.093,.079,y+.034,ivory);
      }
    }
  };
}

export function salesTable(f,t){
  const {box,width:w,depth:d}=f;
  for(const s of [-1,1])for(const j of [-1,1]){
    box(s*(w*.5-.103),j*(d*.5-.123),.092,.095,t.h-.03,.014,t.color,1);
    box(s*(w*.5-.103),j*(d*.5-.123),.093,.096,.071,.002,metal,5);
  }
  box(0,0,w-.226,d-.162,.043,.158,t.color,1);
  box(0,0,w-.133,d-.142,.087,t.h-.146,t.color,1);
  f.rounded(0,0,w,d,.065,t.h-.065,.057,t.color,1);
}

export function rack(m,f,t,finish,fill=packaged,endCap){
  const {box,width:w,depth:d}=f;
  box(0,0,w-.044,.047,t.h-.054,.029,t.color,1);
  box(0,0,w-.06,d-.042,.129,.002,finish.feature,1);
  for(const s of [-1,1]){
    box(s*(w*.5-.017),0,.036,d,t.h,0,t.color,1);
    box(s*(w*.5-.016),0,.038,d-.101,.14,t.h-.241,finish.accent);
    const [da,db]=t.face;
    const end=fixtureFrame(m,{a:t.a+s*db*w*.5,b:t.b-s*da*w*.5,face:[s*db,-s*da],w:da?d:.04,d:da?.04:d});
    if(endCap){
      endCap(m,end,t,finish);
      continue;
    }
    for(let j=0;j<3;j++){
      const u=s*(w*.5+.026),up=.166+j*.309;
      box(u,0,.059,d-.068,.038,up,finish.feature,5);
      for(let i=-1;i<=1;i++){
        const z=i*(d-.094)/3;
        box(u,z,.069,.162,.226,up+.038,pantry[(i+4+j+t.more.seed)%7]);
        end.print(i*(d-.094)/3,.063,.089+up,.138,.143,8+(i+5+j+t.more.seed)%4);
      }
    }
  }
  const faces=[-1,1].map(s=>{
    const [da,db]=t.face;
    const a=t.a+s*da*d*.25,b=t.b+s*db*d*.25;
    return fixtureFrame(m,{a,b,w:db?w:d*.5,d:db?d*.5:w,face:[s*da,s*db]});
  });
  for(let i=0;i<4;i++){
    const up=.161+(t.h-.167)*i/3;
    box(0,0,w-.028,d,.039,up-.039,t.color,1);
    if(i===3)break;
    for(const s of [-1,1]){
      fill(faces[s<0?0:1],w-.086,up,i,t.more.seed+2+s,t.more.slot);
      box(0,s*d*.5,w,.017,.041,up-.042,finish.accent);
    }
  }
}

export function stockFixture(m,t,room,turns){
  const f=fixtureFrame(m,t),finish=room.finish;
  switch(t.shape){
    case 'counterStock':case 'stockBay':
      displayShelves(f,t,finish,smallGoods(finish.department));break;
    case 'discountRack':rack(m,f,t,finish);break;
    case 'tableSetting':salesTable(f,t);service(f,t);break;
    case 'buildingBlocks':salesTable(f,t);blocks(f,t);break;
    case 'trainSet':salesTable(f,t);trainSet(m,f,t,turns);break;
    default:return false;
  }
  return true;
}
