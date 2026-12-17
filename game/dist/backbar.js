import {setStem} from './stemware.js';
// The counter and service side use the same dimensions as the order and
// preparation stations. Stock, glass and fittings render in two batches.
import {fixtureFrame} from './room-model.js';
import {bottle} from './wine-display.js';

const ink=0x20191c,chrome=0xc6bca6,cream=0xf9e3a9;
const arch=(f,w,x,y,z,wood,accent)=>{
  const point=(i,off)=>[x+Math.cos(i*Math.PI/12)*(w/2+off),z,y+Math.sin(i*Math.PI/12)*(.265+off)];
  for(let i=0;i<12;i++){
    f.rod(point(i,0),point(i+1,0),.036,wood,1,.036,8);
    f.rod(point(i,-.04),point(i+1,-.04),.009,accent,5);
  }
};

function backbar(m,t,p){
  const f=fixtureFrame(m,t);
  const {box,width:w,depth:d}=f;
  const u=w/2-.043,hi=t.y+t.h,lo=t.y;
  const {wood,accent}=p;
  const i=t.more.bay;
  box(0,-d/2+.022,w,.043,t.h,lo,wood,1);
  box(0,-d/2+.047,w-.089,.016,t.h-.119,lo+.047,p.dance?0x2c263c:p.tall?0x76624a:0x352521,5);
  box(0,0,w,.242,lo-.169,.12,wood,1);
  box(0,0,w-.033,.211,.137,0,ink,4);
  // Recessed doors beneath the spill ledge.
  for(const s of [-1,1]){
    box(s*w*.246,.126,w*.482,.021,.623,.163,wood,1);
    box(s*w*.246,.136,w*.442,.019,.572,.191,p.tall?wood:ink,1);
    box(s*.068,.168,.062,.044,.018,.561,accent,5);
    box(s*u,.008,.076,.238,t.h+.109,lo,wood,1);
    box(s*u,.129,.025,.014,t.h-.124,lo+.12,accent,5);
    for(const y of [lo+.062,hi-.102,hi+.042])box(s*u,.009,.102,.258,.062,y,wood,1);
  }
  box(0,0,w+.006,.269,.086,hi+.081,wood,1);
  box(0,.011,w,.298,.018,hi+.142,accent,5);
  const rows=p.tall?3:4;
  if(p.tall)arch(f,w-.095,0,hi-.249,.104,wood,accent);
  const wine=p.night==='cellar',start=(i*5+p.variant*11);
  for(let j=0;j<rows;j++){
    const y=lo+(j+1)*.397-.374-(p.tall?.013:0);
    box(0,.018,w-.059,j===0?.287:.221,.039,y,wood,1);
    box(0,j===0?.166:.132,w-.064,.011,.012,y+.009,accent,5);
    if(j>0 || !p.tall)box(0,.072,w-.094,.034,.011,y-.013,p.dance?0xf689cd:0xffce76,7);
    // A vinyl bar uses a run of LPs in the lowest cubbies. A wine bar
    // keeps a reserve of horizontal corked bottles above the service shelf.
    if(p.vinyl && j===1 && i%2===1){
      const n=Math.ceil((w-.112)/.39);
      for(let k=0;k<n;k++){
        const width=(w-.112)/n,x=(k+.5-n/2)*width;
        box(x,.013,width-.012,.179,.316,y+.04,ink,1);
        f.print(x,.105,y+.044,width-.018,.307,13);
      }
      continue;
    }
    if(wine && j===3 && i%2===0){
      const n=Math.floor((w-.129)/.147);
      for(let k=0;k<n;k++){
        const x=(k+.5-n/2)*.147;
        if(k>0)box(x-.073,0,.011,.233,.352,y+.036,wood,1);
        for(const h of [y+.13,y+.303]){
          f.rod([x,-.061,h],[x,.096,h],.048,0x302524,10,.042,9);
          f.rod([x,.098,h],[x,.171,h],.042,0x223723,10,.017,8);
          f.rod([x,.164,h],[x,.204,h],.019,k%3?0x872734:chrome);
        }
      }
      box(0,0,w-.093,.232,.021,y+.214,wood,1);
      continue;
    }
    const n=Math.min(10,Math.floor((w-.213)/.122));
    for(let k=0;k<n;k++){
      const id=(Math.floor((k+i%2)/2)+j*3+start)%16;
      if((id*3+i+k+j*2)%10===0)continue;
      const x=(k+.5-n/2)*(w-.181)/n;
      const label=(wine?[0,1,9,10]:[0,3,10,1,2,5])[id%(wine?4:6)];
      bottle(m,f,x,.016+((id+k)%3)*.019,y+.039,wine?id%8:id,false,1,label);
    }
  }
}

function rail(m,t,p,g){
  const f=fixtureFrame(m,t),{box,rounded,rod,width:w,depth:d}=f;
  // Recess the whole cabinet behind the serving edge for seated knees.
  // The trim, the glass top and the till stay at serving distance.
  const inset=p.rail.seated?.144:0;
  const {wood,accent,top}=p,lip=d/2-inset;
  box(0,-inset/2,w-.078,d-.125-inset,.16,.012,ink,4);
  box(0,-inset/2,w-.046,d-.083-inset,.799,.121,wood,1);
  const n=Math.max(1,Math.floor(w/(p.vinyl?.316:.549))),pitch=(w-.034)/n;
  for(let i=0;i<n;i++){
    const u=(i+.5-n/2)*pitch;
    box(u,lip-.029,pitch-.011,.036,.696,.144,p.dance?ink:wood,1);
    if(p.tall||p.night==='social'||p.night==='cellar'){
      for(const s of [-1,1]){
        box(u+s*(pitch/2-.042),lip-.008,.017,.014,.633,.18,wood,1);
        box(u,lip-.01,pitch-.072,.015,.017,s<0?.177:.804,wood,1);
      }
      box(u,lip,pitch-.117,.009,.552,.221,wood,1);
    }else if(p.vinyl){
      f.print(u,lip-.006,.227,pitch-.037,.554,15);
    }else box(u,lip-.009,.014,.018,.689,.148,accent,5);
    if(i%2===0)rod([u,lip-.068,.16],[u,lip+.109,.244],.019,accent,5,.026);
  }
  rod([-.5*w+.049,lip+.106,.242],[.5*w-.049,lip+.106,.242],.027,accent,5,.027,12);
  rounded(0,-inset/2,w,d-inset,.103,.829,.032,wood,1);
  box(0,lip+.008,w-.111,.024,.021,.863,p.dance?0xaa64ee:accent,p.dance?7:5);
  rounded(0,0,w+.044,d+.032,.045,.918,.034,accent,5);
  rounded(0,0,w+.073,d+.086,.083,.957,.041,top,p.vinyl||p.night==='cellar'?2:p.dance?11:1);
  if(p.tall)rod([-.5*w,d/2+.041,.984],[.5*w,d/2+.041,.984],.048,wood,1,.048,12);
  // The register and taps share the centre. The pass is at the far end.
  // Leave the customer edge empty at seated rails. The bartender owns
  // the garnish tray, so keep it on the inside of the bar.
  if(w>4.58){
    for(const s of [-1,1]){
      const u=(w*.5-.243)*s,v=.189;
      f.lathe(u,v,[[t.h,.074],[t.h+.024,.061],[t.h+.04,.022],[t.h+.208,.014],[t.h+.24,.046]],accent,5,12);
      f.lathe(u,v,[[t.h+.219,.104],[t.h+.327,.048]],p.dance?0xea63c5:0xffcf81,7,14);
      f.lathe(u,v,[[t.h+.324,.049],[t.h+.334,.051],[t.h+.346,.017]],accent,5,12);
      if(w<5.45||p.rail.seated)continue;
      const x=s*(w*.5-1.108);
      for(let i=0;i<3;i++){
        const at=x+.134*(i-1),z=.135+.039*(i%2);
        const height=i?.114:.16,r=i?.041:.036;
        g.lathe(t.a+z,t.b-at,[[t.h,.034],[t.h+.009,.035],[t.h+height,r]],0xfbf5e3,13,12,false);
        m.lathe(t.a+z,t.b-at,[[t.h+.008,.032],[t.h+height*.684,r-.004]],i===1?0xa54616:0xf48621,10,12);
        if(!i)m.lathe(t.a+z,t.b-at,[[t.h+.109,.033],[t.h+.131,.034]],cream,8,12);
        else f.rod([at,z+.031,t.h+height+.005],[at,z+.037,t.h+height+.006],.022,0xc3ce56,6,.021,12);
      }
    }
    const x=w*.5-1.36,tray=p.rail.seated?-.21:0;
    bottle(m,f,x,tray+.007,t.h,8,true,1,3);
    f.lathe(x-.122,tray-.012,[[t.h,.045],[t.h+.148,.057],[t.h+.198,.022],[t.h+.22,.021]],chrome,5,14);
    f.lathe(x-.248,tray+.021,[[t.h,.055],[t.h+.081,.066]],ink,11,10);
    for(let j=0;j<6;j++)rod([x-.247,tray+.021,t.h+.074],[x-.28+.016*j,tray+.017,t.h+.2-(j%3)*.011],.005,j%2?cream:ink,4);
  }
  // Non-slip mats and a card coaster, clipped to the free ends of the rail.
  if(w>2.334)for(const s of [-1,1]){
    const u=(w*.5-.386)*s;
    rounded(u,0,.502,.184,.007,t.h,.012,ink,4);
    for(let i=-6;i<=6;i++)box(u+i*.034,0,.003,.15,.003,t.h+.006,0x64574a,4);
    f.lathe(u,.189,[[t.h,.055],[t.h+.005,.055]],p.tall?cream:accent,3,10);
  }
}

function taps(m,t,p){
  const {lathe,rod,box}=fixtureFrame(m,t),metal=p.dance?chrome:p.accent,y=t.y;
  box(0,.073,.559,.166,.009,y,chrome,5);
  for(let i=-6;i<=6;i++)box(i*.04,.071,.018,.132,.006,y+.008,ink,4);
  for(const side of [-1,1]){
    const x=side*.236;
    lathe(x,-.069,[[y,.061],[y+.021,.062],[y+.04,.039],[y+.212,.032],[y+.249,.043]],metal,5,10);
  }
  rod([-.293,-.069,y+.237],[.293,-.069,y+.237],.049,metal,5,.049,12);
  // Centre handle and spout are aligned to the tap action in kitchen-line.
  for(let i=-2;i<=2;i++){
    const x=i*.11;
    rod([x,-.056,y+.243],[x,.039,y+.243],.025,chrome,5,.019,8);
    rod([x,.031,y+.247],[x,.06,y+.151],.014,chrome,5,.011);
    rod([x,.033,y+.251],[x,.04,y+.309],.008,metal);
    lathe(x,.04,[[y+.291,.017],[y+.312,.013],[y+.413,.026],[y+.433,.022]],
      [p.wood,0xaa3622,cream,p.seat,ink][i+2],11,8);
    rod([x,-.011,y+.249],[x,-.139,y+.249],.041,metal,5,.044,10);
    rod([x,-.137,y+.249],[x,-.143,y+.249],.036,i%2?0x9f3528:cream,11,.036,10);
  }
}

function lounge(m,t){
  const f=fixtureFrame(m,t),{box,rounded,width:w,depth:d}=f,c=t.color;
  box(0,-.008,w-.084,d-.089,.186,.031,ink,4);
  box(0,-.014,w-.041,d-.041,.216,.134,c,11);
  rounded(0,.033,w-.018,d-.069,.112,.333,.052,c,11);
  const n=Math.round(w/.188),pitch=(w-.007)/n;
  for(let i=0;i<n;i++){
    const u=(i+.5-n*.5)*pitch;
    rounded(u,-d/2+.078,pitch,.153,.624,.377,.045,c,11);
    f.rod([u,-d/2+.15,.754],[u,-d/2+.16,.754],.009,ink,5);
  }
  rounded(0,-d/2+.083,w,.169,.035,.984,.039,c,11);
}

function table(m,g,t,p){
  const {a,b,w,d,h}=t,c=p.wood,metal=p.accent,stone=p.vinyl||p.night==='cellar';
  m.lathe(a,b,[[0,.288],[.02,.288],[.049,.169],[.074,.071],[.147,.046],[h-.154,.042],[h-.071,.146]],ink,5,14);
  for(const y of [.097,h-.129])m.lathe(a,b,[[y,.069],[y+.017,.066]],metal,5,12);
  if(t.round){
    const r=Math.min(d,w)/2;
    m.lathe(a,b,[[h-.076,r-.027],[h-.059,r],[h-.024,r]],metal,5,24);
    m.lathe(a,b,[[h-.029,r+.004],[h-.009,r+.004],[h,r-.007]],p.top,stone?2:1,24);
  }else{
    m.rounded(a,b,w-.016,d-.019,.049,h-.079,.039,c,1);
    m.rounded(a,b,w,d,.015,h-.043,.028,metal,5);
    m.rounded(a,b,w+.014,d+.011,.032,h-.032,.032,p.top,stone?2:1);
  }
  if(t.round&&!p.dance){
    const x=a+.141;
    m.lathe(x,b,[[h,.058],[h+.019,.054],[h+.03,.015],[h+.164,.012],[h+.182,.05]],metal,5,12);
    m.lathe(x,b,[[h+.167,.072],[h+.257,.047]],0xffbf68,7,16);
    m.lathe(x,b,[[h+.253,.049],[h+.263,.048]],metal,5,12);
  }else{
    m.lathe(a,b,[[h,.053],[h+.009,.054],[h+.094,.063]],p.seat,10,12);
    m.lathe(a,b,[[h+.087,.039],[h+.103,.029],[h+.121,.007]],0xffba69,7,10);
  }
  for(const s of [-1,1]){
    const x=a-.113*s,z=b+s*.174;
    m.lathe(x,z,[[h,.059],[h+.005,.059]],cream,3,12);
    const wine=p.night==='cellar'||p.night==='social',base=h+.005;
    if(wine){
      setStem(m,g,x,z,base);
    }else{
      g.lathe(x,z,[[base,.029],[base+.013,.031],[base+.123,.039]],0xf2f3ea,13,10,false);
      m.lathe(x,z,[[base+.011,.028],[base+.086,.033]],s<0?0xab4e13:0xcd7e25,10,10);
      if(p.tall)m.lathe(x,z,[[base+.085,.032],[base+.104,.035],[base+.11,.029]],cream,8,10);
      else m.box(x+.011,z,.026,.022,.024,base+.072,0xd5be82,6);
    }
  }
}

export function barFixture(m,t,p,g){
  if(t.shape==='serviceDesk')rail(m,t,p,g);
  else if(t.shape==='draftTaps')taps(m,t,p);
  else if(t.shape==='bottleShelf')backbar(m,t,p);
  else if(t.shape==='bench')lounge(m,t);
  else if(t.shape==='table')table(m,g,t,p);
  else if(t.ledge){
    m.box(t.a+.116,t.b,.119,t.d,t.h-.052,0,p.wood,1);
    m.rounded(t.a,t.b,t.w,t.d,.064,t.h-.064,.034,p.top,1);
    m.rod([t.a-.139,t.b-.51,.194],[t.a-.139,t.b+.51,.194],.023,p.accent);
    for(const s of [-1,1])m.rod([t.a+.086,t.b+s*.481,.238],[t.a-.139,t.b+s*.481,.194],.018,p.accent);
  }else return false;
  return true;
}
