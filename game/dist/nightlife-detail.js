import {clubStairHall} from './club-hall.js';
import {fixtureFrame} from './room-model.js';
import {deck,speakers,tuner} from './music-display.js';
import {hangingLamp} from './room-lamps.js';
import {barFixture} from './backbar.js';

const steel=0xb9b5a9,black=0x1c1a1e,iron=0x38343a,ivory=0xf5deb0;
const colors=[0x2ce8d1,0xfd823a,0xb76cff,0xff4858];
function player(m,f,t,p,turns){
  const {box,lathe}=f,h=t.y;
  for(const s of [-1,1])deck(m,f,s*.437,0,h,s>0?0:1,turns);
  f.rounded(0,0,.394,.467,.104,h,.014,black,4);
  box(0,0,.388,.463,.009,h+.104,iron,5);
  // Four channels, gain pots, LED ladders, cue pads and a crossfader.
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.088;
    for(let j=0;j<4;j++){
      const z=-.183+j*.041;
      lathe(x,z,[[h+.113,.013],[h+.14,.011]],black,4,7);
      box(x,z-.004,.003,.012,.003,h+.139,ivory);
    }
    for(let j=0;j<6-i%3;j++)box(x+.027,-.176+j*.016,.006,.009,.003,h+.113,j>3?colors[1]:colors[0],7);
    box(x,.037,.007,.149,.006,h+.111,black,4);
    box(x,-.019+.029*i,.033,.021,.017,h+.116,i===1?ivory:black,5);
    box(x,.131,.039,.026,.011,h+.114,colors[i],7);
  }
  box(0,.198,.247,.008,.008,h+.11,black,4);
  box(.039,.198,.023,.04,.024,h+.114,steel,5);
  for(const s of [-1,1]){
    f.rod([s*.474,-.166,h+.044],[s*.46,-.203,h+.194],.006,black);
    f.rod([s*.46,-.203,h+.194],[s*.356,-.217,h+.193],.009,steel);
    f.rod([s*.356,-.217,h+.193],[s*.338,-.207,h+.186],.011,colors[0],7);
  }
}

function consoleFront(m,t,p,turns){
  const f=fixtureFrame(m,{...t,face:[0,-1]});
  const {box,rounded,width:w,depth:d}=f,h=t.h;
  box(0,0,w-.101,d-.094,.127,0,black,4);
  rounded(0,0,w-.028,d-.069,h-.198,.112,.023,p.wood,1);
  box(0,d/2-.033,w-.121,.027,h-.227,.119,black,4);
  if(t.music){
    for(let i=-2;i<=2;i++){
      const x=.431*i;
      box(x,0,.033,d-.054,h-.189,.119,p.wood,1);
      for(const s of [-1,1]){
        if(i===0&&s===1)continue;
        f.print(x,d/2-.017,.43+.152*s,.406,.284,13);
      }
    }
    tuner(f,0,d/2-.14,.449,.409,1);
    tuner(f,0,d/2-.14,.593,.409,0);
    box(0,d/2-.017,w-.027,.045,.032,.417,p.wood,1);
    for(const s of [-1,1])speakers(f,s*.793,.013,h,.401,.651,.381,1);
    deck(m,f,0,.038,h,1,turns);
  }else{
    const shade=p.night==='dance'?colors[2]:colors[1];
    for(let i=0;i<19;i++){
      const x=(i-9)*.084;
      box(x,d/2-.018,.047,.042,.733,.127,p.wood,1);
      const len=.114+.338*Math.sin((i+4)*.76)**2;
      box(x,d/2+.005,.013,.01,len,.488-len*.5,shade,7);
    }
    box(0,d/2,w-.134,.027,.014,.851,p.accent,5);
  }
  rounded(0,0,w+.035,d+.037,.097,h-.097,.034,p.vinyl?p.wood:black,p.vinyl?1:5);
}

// A rounded, illuminated coin-operated cabinet for older neighborhood bars.
function jukebox(m,t,p){
  const f=fixtureFrame(m,{...t,face:[0,-1]}),{box,rod,print}=f;
  const w=t.w,d=t.d,z=d/2,h=t.h-.416;
  box(0,0,w-.045,d-.034,h-.047,.032,p.wood,1);
  rod([0,-z+.026,h-.049],[0,z-.017,h-.049],.441,p.wood,1,.441,22);
  box(0,z-.018,.642,.043,.883,.098,black,5);
  print(0,z+.009,.15,.525,.513,15);
  for(let i=0;i<7;i++)box((i-3)*.073,z+.014,.009,.012,.504,.159,p.accent,5);
  for(const [r,c,tile] of [[.389,0xfc9539,7],[.356,steel,5],[.332,0xcf3335,11]]){
    for(const s of [-1,1])rod([s*r,z,.094],[s*r,z,h-.043],.017,c,tile);
    const arc=i=>[r*Math.cos(i*Math.PI/18),z,h-.043+r*Math.sin(i*Math.PI/18)];
    for(let i=0;i<18;i++)rod(arc(i),arc(i+1),.018,c,tile);
  }
  rod([0,z-.013,.942],[0,z+.018,.942],.131,black,11,.131,16);
  rod([0,z+.019,.942],[0,z+.023,.942],.052,ivory,3,.052,16);
  box(0,z+.026,.655,.039,.124,.678,p.accent,5);
  for(let k=-6;k<=6;k++)box(k*.046,z+.055,.032,.029,.058,.711,k%3?ivory:0xb92419,11);
}

export function nightFixture(m,t,room,g,turns){
  const p=room.finish;
  if(t.stage||t.music==='hifi')consoleFront(m,t,p,turns);
  else if(t.music==='jukebox')jukebox(m,t,p);
  else if(t.shape==='djDeck')player(m,fixtureFrame(m,t),t,p,turns);
  else if(t.shape==='clubSpeaker'){
    const f=fixtureFrame(m,t);
    f.box(0,-.185,t.w-.09,.125,.411,t.y+.117,black,5);
    speakers(f,0,0,t.y,t.w,t.h,t.d,p.dance?2:1);
    for(const s of [-1,1])f.rod([s*.168,0,t.y+t.h],[s*.168,0,3.071],.012,iron);
  }else if(t.tv){
    const f=fixtureFrame(m,t);
    f.box(0,-.036,.444,.088,.081,t.y+.312,iron,5);
    f.rounded(0,.023,t.d,.071,t.h,t.y,.013,black,4);
    const a=f.point(.619*m.right,.061,t.y+.023),b=f.point(-.619*m.right,.061,t.y+.023);
    m.quad(a,b,[b[0],b[1],b[2]+.713],[a[0],a[1],a[2]+.713],0xffffff,7,14);
    f.box(0,.061,.028,.014,.005,t.y+.012,colors[0],7);
  }else return barFixture(m,t,p,g);
  return true;
}

function tin(m,w,d){
  const cols=Math.round(w/.638),rows=Math.round(d/.638),x=w/cols,z=d/rows;
  for(let i=0;i<cols;i++){
    const a=x*i-w/2;
    m.box(a+.012,.5*d,.023,d,.018,3.062,0x48332a,5);
    for(let j=0;j<rows;j++){
      const b=z*j,h=3.078;
      m.quad([a,b,h],[a+x,b,h],[a+x,b+z,h],[a,b+z,h],0xdbc69c,5,12);
    }
  }
  for(let j=0;j<rows;j++)m.box(0,z*j+.013,w,.026,.021,3.058,0x48332a,5);
}

function truss(m,w,b,p){
  const x=w*.5-.134,r=.091,y=2.834;
  for(const s of [-1,1])m.rod([-x,b+s*r,y],[x,b+s*r,y],.022,steel,5,.022,7);
  m.rod([-x,b,3.014],[x,b,3.014],.021,steel);
  const n=Math.ceil(w/.263),pitch=2*x/n;
  for(let i=0;i<n;i++){
    const a=-x+i*pitch;
    for(const s of [-1,1])m.rod([a+pitch*(i%2),b+s*r,y],[a+pitch*(1-i%2),b,3.014],.011,iron);
  }
  for(const s of [-1,1]){
    m.rod([s*(x-.25),b,y],[s*(x-.25),b,3.087],.027,black);
    const a=w*.24*s;
    for(const sign of [-1,1]){
      const u=a+.137*sign;
      m.rod([u,b-.094,y],[u,b+.094,y],.018,black);
      m.rod([u,b,y],[u-.069*s,b+sign*.094,y-.186],.078,black,5,.099,10);
      m.rod([u-.069*s,b+sign*.094,y-.186],[u-.072*s,b+sign*.098,y-.193],
        .073,p.night==='dance'?sign<0?colors[2]:colors[0]:sign<0?colors[1]:colors[3],7,.077,10);
    }
  }
}

function globe(m,b,turns){
  const x=0,y=2.539,r=.302;
  m.lathe(x,b,[[y+r-.024,.016],[3.078,.011]],black,5,8);
  const start=m.mark(),n=22;
  // Individual slightly offset facets catch the lamps as the ball rotates.
  const point=(i,j)=>{
    const u=i*Math.PI*2/n,v=j*Math.PI/12;
    return [x+r*Math.sin(v)*Math.cos(u),b+r*Math.sin(v)*Math.sin(u),y+r*Math.cos(v)];
  };
  const facets=[0x7a6382,0x94959e,0x533962,0xc1b1bc,0xb2b9cc,0x603b85,0xc5eced];
  for(let j=0;j<12;j++)for(let i=0;i<n;i++){
    const k=(i*67+j*43+i*j*37)%101;
    m.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),facets[k%facets.length],k<6?7:5);
  }
  turns.push({pivot:[x,b],start,end:m.mark(),period:14});
}


function serviceWindow(m,room){
  const p=room.finish,{depth:d,width:w}=room;
  const {wood,accent,night}=p;
  const hood=room.things.find(t=>t.shape==='exhaustHood');
  const gap=room.venue?2.07:hood?hood.w+.209:0,span=w-gap;
  if(hood){
    const x=w/2-gap/2-.018,z=d-.086,tile=night==='alehouse'?0xe8dec2:p.dance?iron:0xb09877;
    m.box(x,z,gap,.134,1.586,.827,0x675d56,2);
    for(let j=0;j<9;j++)for(let i=0;i<6;i++){
      const width=(gap-.036)/6;
      m.box(x+(i-2.5)*width,d-.162,width-.009,.026,.123,.912+j*.132,tile,6);
    }
    m.box(x-.076,d-.629,gap+.15,1.256,.694,2.382,wood,1);
    m.box(x-.092,d-1.276,gap+.192,.148,.186,2.267,wood,1);
    m.box(x-.1,d-1.354,gap+.204,.038,.029,2.284,accent,5);
    for(const s of [-1,1]){
      m.box(x+s*(gap*.5-.081),d-.584,.148,1.105,.113,2.135,wood,1);
      m.box(x+s*(gap*.5-.084),d-.554,.138,.954,.022,2.114,ivory,7);
    }
    // The pilaster sits in the return against the wall, behind the cook.
    m.box(x-gap*.5,d-.192,.107,.341,2.327,.026,wood,1);
    m.box(x-gap*.5,d-.358,.082,.04,2.124,.147,accent,5);
  }
  const x=-.5*gap,z=d-.087;
  if(p.stage){
    const a=p.console.a;
    const radius=Math.min(w/2+a-.133,w/2-a-gap-.161,1.712);
    if(radius>.619)for(let i=-9;i<=9;i++){
      const dx=i*radius/9,h=.244+Math.cos(i*Math.PI/6)**2*.558;
      m.box(a+dx,z,.043,.065,h,1.47-.5*h,wood,1);
      m.box(a+dx,z-.033,.019,.016,h-.032,1.484-.5*h,p.dance?(i%3?colors[2]:colors[0]):0xf19245,7);
    }
  }else{
    const width=Math.min(span-.441,p.vinyl?3.294:4.06);
    if(width<=.39)return;
    const n=Math.max(1,Math.floor(width/.627));
    for(let i=0;i<n;i++){
      const u=x+(i+.5-.5*n)*width/n;
      const size=Math.min(.686,width/n-.071);
      m.box(u,z,size,.071,size,1.521-size/2,wood,1);
      m.box(u,z-.039,size-.041,.016,size-.041,1.542-size/2,accent,5);
      const tile=p.vinyl?13:p.tiles[(i+p.variant)%4];
      m.picture(u,z-.049,1.56-size/2,size-.078,size-.078,tile);
    }
    if(!p.vinyl && night!=='corner'){
      m.box(x,z-.078,width+.134,.261,.083,1.066,wood,1);
      m.box(x,z-.209,width+.142,.013,.025,1.092,accent,5);
      m.box(x,z-.061,width+.101,.192,.083,1.921,wood,1);
      m.box(x,z-.069,width,.173,.014,1.906,ivory,7);
      for(const side of [-1,1])m.box(x+side*(width/2+.027),z-.038,.071,.201,.924,1.063,wood,1);
    }
  }
}

export function nightDetails(m,room,turns){
  const {width:w,depth:d,finish:p}=room;
  const {wood,accent,night}=p;
  serviceWindow(m,room);
  if(room.style==='club' && room.board && p.console){
    const {a,lo:b}=p.rail;
    const width=Math.min(1.67,w*.33);
    m.box(a,b+.109,width+.064,.067,.59,2.056,wood,1);
    for(const side of [-1,1]){
      m.box(a,b+.063,width+.083,.016,.022,2.339+side*.276,accent,5);
      m.rod([a+side*width*.39,b+.11,2.62],[a+side*width*.39,b+.11,3.069],.019,accent,5);
    }
  }
  if(room.venue)clubStairHall(m,room);
  if(p.tall)tin(m,w,d);
  if(p.vinyl||night==='social'){
    for(let a=-w*.5+.156;a<w*.5-.065;a+=.207){
      m.box(a,d/2,.081,d,.119,2.969,wood,1);
      if(p.vinyl&&Math.abs(a)<w*.32)m.box(a,d/2,.016,d-.116,.014,2.963,0xde8a39,7);
    }
  }
  if(p.dance){
    for(let b=1.5;b<d-.239;b+=3)truss(m,w,b,p);
    if(night==='dance')globe(m,d>=7?6:d>=4.364?3:2.218,turns);
  }
  for(const s of [-1,1]){
    const start=room.returns.find(t=>t.side===s)?.length||0;
    const a=s*(w*.5-.033),b=.5*(d+start),run=d-start;
    if(run>.072){
      m.box(a,b,.061,run,.124,0,wood,1);
      m.box(a,b,.068,run,.036,1.049,wood,1);
      m.box(a,b,.066,run,.091,2.881,wood,1);
      m.box(a-s*.027,b,.116,run,.062,2.971,wood,1);
      m.box(a,b,.067,run,.014,2.866,p.dance?colors[s<0?2:1]:accent,p.dance?7:5);
    }
    const lamp=night==='alehouse'?'globe':night==='cabaret'?'pleat':p.vinyl?'drum':p.tall?'school':'bell';
    if(!p.dance)for(let z=1.5;z<d-.248;z+=3){
      hangingLamp(m,s*w*.24,z,room.light.height,lamp,night==='cabaret'?0xc14d42:p.seat,accent);
    }
    if(s<0)continue;
    for(const picture of p.prints){
      const {up,b:z,h}=picture,y=up+h+.177;
      m.rod([a,z,y+.056],[a-.161,z,y],.013,accent);
      if(night==='corner'||night==='league'||p.dance){
        m.rod([a-.161,z-h*.41,y],[a-.161,z+h*.41,y],.017,p.dance?colors[2]:0xf4b669,7);
      }else{
        m.rod([a-.161,z-h*.361,y],[a-.161,z+h*.361,y],.046,accent,5,.046,10);
        m.box(a-.163,z,.064,h*.677,.021,y-.047,ivory,7);
      }
    }
  }
  if(night==='cellar'||p.vinyl||p.tall){
    m.box(0,d-.045,w,.065,.105,2.917,wood,1);
    m.box(0,d-.062,w,.087,.021,2.908,accent,5);
  }
}
