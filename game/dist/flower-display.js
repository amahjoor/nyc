import {fixtureFrame} from './room-model.js';
import {hangingLamp} from './room-lamps.js';
import {cooler} from './market-display.js';
import {coolerPanels} from './grocery-stock.js';
import {wrapper,bunch,cutBucket,houseplant,trail} from './flower-bunch.js';
import {leaf} from './house-plants.js';

const black=0x232723,brass=0xb88d52,iron=0x414c44,steel=0x999c9b,paper=0xf3ead1;
const both=[-1,1];

function porcelain(f,x,v,up,h,r,seed,c){
  const neck=r*(.37+.167*(seed%3)),bulge=h*(.268+.07*(seed%5));
  f.lathe(x,v,[[up,r*.678],[up+bulge,r],[up+h*.723,r*.833],
    [up+h*.89,neck],[up+h,neck*1.053],[up+h,neck*.805]],c,6,r>.109?12:8,false);
  f.lathe(x,v,[[up+h*.873,neck*.95],[up+h*.897,neck*.947]],black,0,6);
  f.lathe(x,v,[[up+h*.943,neck*1.03],[up+h*.972,neck*1.054]],brass,5,8,false);
}

function freight(m,t,f,house,glass,panes){
  cooler(m,f,t,house,glass,panes);
  const {width:w,depth:d}=f;
  const panels=coolerPanels(w),pitch=(w-.096)/panels;
  for(let i=0;i<3;i++){
    const up=.179+i*.659;
    if(i)f.box(0,0,w-.083,d-.049,.032,up-.032,steel,5);
    f.box(0,d*.363,w-.102,.062,.024,up+.593,0xe6fee9,7);
    const count=Math.max(1,Math.floor(pitch/.323));
    for(let k=0;k<panels;k++)for(let j=0;j<count;j++){
      const seed=i*3+k*5+j+house.pick;
      const x=(k+(j+.5)/count-panels/2)*pitch;
      const [a,z]=f.point(x,.041);
      const height=.202+.034*(seed%3);
      if(i!==1){
        porcelain(f,x,.041,up,height,.091,seed,[house.second,paper,house.accent][seed%3]);
        bunch(m,a,z,up+height*.79,.303,.117,house.picks[seed%8],6,seed,8,true);
      }else{
        f.lathe(x,.041,[[up,.098],[up+.15,.105],[up+.178,.114]],black,11,10);
        wrapper(m,a,z,up+.086,.136,.358,seed%2?0xb88656:paper);
        bunch(m,a,z,up+.129,.402,.12,seed%2?-1:0,7,seed*.71);
      }
    }
  }
}

function boxOfPots(m,f,x,v,y,level,seed,r){
  const [a,z]=f.point(x,v);
  if(level===0||seed%4===1){
    const h=r*1.014;
    f.lathe(x,v,[[y,r*.683],[y+h*.773,r*.915],[y+h*.81,r],[y+h,r]],0x99482f,2,9);
    for(let i=0;i<3;i++)f.lathe(x,v,[[y+h+i*.043,r*.964],[y+h+.03+i*.043,r]],0xba664a,2,8,false);
    f.lathe(x,v,[[y+h+.109,r*.893],[y+h+.111,r*.908]],0x542613,0,7);
  }else houseplant(m,a,z,y,r,seed,level===2);
}

function stand(m,t,f,house){
  const w=f.width,depth=f.depth,{type,selection,open}=t.display;
  const stems=type==='stems',pots=type==='pots'||type==='cuttings';
  const timber=house.florist==='line'?0xa1825b:house.wood;
  const frame=house.florist==='studio'?brass:iron;
  const n=Math.max(3,Math.floor(w/(stems?.391:pots?.374:.363)));
  const count=stems||open?2:3;
  const rise=stems?.468:open?.413:.536;
  for(const s of both){
    const x=s*(w/2-.051),height=rise*(count-1)+.221;
    f.box(x,-depth*.412,.047,.057,height,0,frame,5);
    if(!stems)f.box(x,.16,.042,.046,height-.061,0,frame,5);
    f.box(x,depth*.424,.047,.045,.169,0,frame,5);
    f.box(x,0,.056,depth-.064,.063,.05,timber,1);
    f.rod([x,.333,.1],[x,-.344,height-.041],.027,frame);
  }
  const tiles=house.picks;
  for(let j=0;j<count;j++){
    const up=.192+rise*j,v=stems?.219-j*.403:open?.144-j*.291:.032-j*.072;
    const d=stems?.406:open?.438:.57;
    f.box(0,v,w,d,.049,up-.049,timber,1);
    f.box(0,v+d/2,w,.019,.084,up-.072,frame,5);
    for(const s of both){
      const x=s*(w/2-.049);
      f.box(x,v,.043,d-.014,.07,up-.101,frame,5);
    }
    for(let i=0;i<n;i++){
      const seed=selection+3*j+i,x=(i-(n-1)/2)*(w-.064)/n;
      const tint=tiles[seed%8],[a,b]=f.point(x,v);
      if(stems){
        cutBucket(m,a,b,up,seed,tint,house.florist==='line'?[black,0x247371,black][seed%3]:seed%2?iron:steel,true);
      }else if(pots){
        if(type==='cuttings')houseplant(m,a,b,up,j===2?.112:.091,seed,j>1);
        else boxOfPots(m,f,x,v,up,j,seed,.117);
      }else if(type==='sleeves'){
        const materials=[paper,0xa87a50,0x697155,0xe8b9c0,0x94594f];
        for(let k=0;k<3;k++){
          const u=x+(k-1)*.099;
          const top=up+.32+.048*((seed+k)%3);
          f.lathe(u,v,[[up,.047],[top,.047]],materials[(seed+k)%5],3,7);
          f.lathe(u,v,[[top,.018],[top+.002,.02]],black,11,6);
        }
        f.box(x,v+.061,.258,.042,.144,up,house.feature,1);
        f.box(x,v+.085,.096,.008,.044,up+.049,paper);
      }else{
        const h=.174+.035*(seed%4);
        porcelain(f,x,v,up,h,.084,seed,[paper,house.second,house.accent,0x326573][seed%4]);
        if(j===count-1||seed%4===0)bunch(m,a,b,up+h*.724,.254,.109,tint,5,seed);
      }
      if(i%2===0){
        f.box(x,v+d*.5+.016,.124,.008,.067,up-.063,paper);
        for(let k=0;k<2;k++)f.box(x-.016,v+d*.5+.022,.064-.016*k,.003,.005,up-.047+k*.018,black);
      }
    }
  }
}

function ribbons(f,u,v,y,count){
  const colors=[0xb34137,0xe3d8bd,0x99692e,0x234844,0xde8b86,0x89794a,0x4b262a,0x182922];
  for(let i=0;i<count;i++){
    const x=u+i*.081;
    f.rod([x-.038,v,y],[x+.038,v,y],.081,colors[(i+count)%8],3,.081,10);
    for(const s of both)f.rod([x+s*.034,v,y],[x+s*.039,v,y],.087,paper,0,.087,10);
    f.box(x,v+.08,.052,.007,.105,y-.106,colors[(i+count)%8],3);
  }
  f.rod([u-.068,v,y],[u+count*.081,v,y],.014,iron);
  for(const x of [u-.054,u+count*.081-.023])f.box(x,v,.019,.134,.171,y-.119,iron,5);
}

function island(m,t,f,house){
  const w=f.width,d=f.depth,{type,selection}=t.display;
  const booth=type==='wrapping',top=t.h,wood=house.wood;
  for(const s of both){
    const x=s*(w/2-.073);
    for(const q of both)f.box(x,q*(d/2-.113),.085,.092,top,0,wood,1);
    f.box(x,0,.093,d-.124,.062,.11,iron,5);
  }
  f.box(0,0,w-.084,d-.076,.061,.148,wood,1);
  f.rounded(0,0,w,d,.074,top-.074,.036,wood);
  for(const s of both){
    for(let i=-1;i<=1;i++)boxOfPots(m,f,s*(w/2-.313),i*d*.239,.212,0,i+selection+2,.115);
  }
  if(booth){
    f.box(0,-d*.263,w*.832,.851,.011,top,house.feature,4);
    for(let i=0;i<4;i++){
      const v=-d*.264+.111*i;
      f.rod([-.571,v,top+.067],[.563,v,top+.067],.054,[paper,0x7d8776,0xb48960,0xcdb0a4][i],3,.054,10);
      f.rod([-.576,v,top+.067],[-.569,v,top+.067],.026,black,0);
    }
    ribbons(f,-.442,.234,top+.125,7);
    const [a,z]=f.point(.441,.154);
    porcelain(f,.441,.154,top,.368,.148,selection,house.second);
    bunch(m,a,z,top+.335,.471,.201,house.picks[selection],12,selection,24,true);
    // Several freshly cut stems laid out before wrapping.
    for(let i=0;i<5;i++){
      const v=.421+i*.077;
      const last=[.156+i*.064,v,top+.054];
      f.rod([-.474,v+.032,top+.01],last,.006,0x446338,0);
      const [x,b]=f.point(...last);
      leaf(m,x,b,top+.067,.61*i,.102,-.024,.015,.034,i);
    }
  }else{
    const count=Math.max(3,Math.floor(d/.449));
    for(const side of both)for(let i=0;i<count;i++){
      const seed=selection+i+(side>0?4:0),v=(i-(count-1)*.5)*(d-.048)/count;
      const [a,z]=f.point(side*.276,v);
      if(type==='crates'||seed%4===1){
        cutBucket(m,a,z,top,seed,type==='crates'?house.picks[seed%8]:-1,seed%2?black:house.second,true);
      }else houseplant(m,a,z,top,seed%2?.163:.147,seed,i%3===1);
    }
  }
}

function wrapping(f,desk,room){
  const {finish:house}=room;
  const {width:w,depth:d}=f,y=desk.h;
  const color=house.florist==='line'?steel:house.wood;
  f.box(0,0,w-.083,d-.108,.097,0,black,1);
  f.box(0,0,w-.023,d-.066,y-.169,.097,color,1);
  const length=Math.round(w/.216);
  for(let i=0;i<length;i++){
    const x=(i-(length-1)/2)*(w-.063)/length;
    f.box(x,d*.5-.025,(w-.082)/length-.007,.028,y-.224,.133,house.feature,1);
  }
  f.rounded(0,0,w,d,.072,y-.072,.033,house.wood);
  if(w>=2.276){
    f.box(0,-.093,.736,.615,.006,y,0xccab7e,3);
    f.box(-.025,-.092,.711,.574,.005,y+.006,paper,3);
    for(let i=0;i<7;i++)f.box(.299,.139-.023*i,.045,.007,.002,y+.011,black);
  }
  const rail=room.depth;
  const b=desk.b-rail+.134;
  f.box(0,b,w,.259,.046,1.317,house.wood,1);
  for(const s of both)f.rod([s*w*.423,b,1.287],[s*w*.423,b-.077,1.077],.015,brass);
  const count=Math.min(10,Math.floor(w*.48/.081));
  ribbons(f,-w*.461,b+.031,1.484,count);
  for(let i=0;i<Math.floor(w*.42/.117);i++){
    const u=.083+i*.115;
    const h=.357+.141*Math.sin(i*.36+house.shift);
    f.lathe(u,b,[[1.37,.049],[1.364+h,.049]],i%3===0?house.second:i%3===1?paper:0xc59d6c,3,10);
    f.lathe(u,b,[[1.364+h,.019],[1.367+h,.021]],black,0,10);
  }
}

export function floristDetails(m,room){
  const {finish:f,width:w,depth:d}=room;
  for(const side of both){
    const start=room.returns.find(p=>p.side===side)?.length||.09;
    if(start>=d-.061)continue;
    const x=side*(w*.5-.049);
    for(const y of [.063,.938,2.812])m.box(x,(d+start)/2,.082,d-start,.069,y,f.wood,1);
    m.box(x-side*.058,(d+start)/2,.132,d-start,.036,2.884,brass,5);
  }
  for(const [i,{side,b}] of f.trails.entries()){
    const x=side*(w/2-.29);
    for(const s of both)m.rod([x,b+s*.122,2.263],[x,b,3.064],.008,0x957c4b,3);
    trail(m,x,b,2.129,f.pick+i,side);
  }
  const shade={studio:'pleat',market:'school',line:'drum',nursery:'globe'}[f.florist];
  for(let z=1.5;z<d;z+=3)for(const s of both){
    if(f.florist==='line'&&z+.86<d){
      const x=s*w*.24;
      m.box(x,z,.253,1.693,.068,2.731,iron,5);
      m.box(x,z,.204,1.659,.023,2.717,0xfff8e4,7);
      for(const q of both)m.rod([x,z+q*.63,2.788],[x,z+q*.63,3.06],.009,steel);
    }else hangingLamp(m,s*w*.24,z,2.616,shade,f.accent);
  }
}

export function floristFixture(m,t,room,glass,panes){
  const f=fixtureFrame(m,t),house=room.finish;
  if(t.shape==='cooler')freight(m,t,f,house,glass,panes);
  else if(t.shape==='floralStand')stand(m,t,f,house);
  else if(t.shape==='floralIsland')island(m,t,f,house);
  else if(t.counter==='flowers')wrapping(f,t,room);
  else return false;
  return true;
}
