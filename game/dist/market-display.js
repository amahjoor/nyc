import {milkCrates} from './pet-fittings.js';
import {coolerPanels} from './grocery-stock.js';
import {fixtureFrame} from './room-model.js';
import {hangingLamp} from './room-lamps.js';

const iron=0x262824,metal=0x9ca19f,paper=0xf2e9cd,warm=0xffedc7;
const black=0x171d1f;

export function cooler(m,f,t,finish,glass,panes){
  const {box,rod,point,width:w,depth:d}=f,h=t.h;
  const n=coolerPanels(w),dx=(w-.096)/n;
  const border=finish.grocer==='overnight'?0x25394d:black;
  box(0,-d*.456,w,.039,h,0,metal,5);
  box(0,-d*.413,w-.043,.018,h-.19,.108,0xb1c3bf,5);
  for(let i=0;i<3;i++)box(0,-d*.386,w-.113,.021,.035,.926+i*.056,iron,5);
  box(0,0,w,d,.163,0,border,5);
  box(0,0,w,d,.189,h-.189,border,5);
  box(0,d*.5,w-.06,.016,.114,h-.139,finish.second,11);
  for(let i=0;i<4;i++)box(0,d*.5,w-.11,.014,.011,.042+.019*i,0x666b65,5);
  for(const s of [-1,1])box(s*(w*.5-.02),0,.041,d,h-.31,.141,border,5);
  for(let i=0;i<n;i++){
    const x=(i+.5-n*.5)*dx,hi=h-.185;
    const start=m.mark(),windowStart=glass.mark();
    const direction=i%2===0?1:-1,track=d/2+(direction>0?.057:.003);
    for(const s of [-1,1]){
      const a=x+s*(dx*.5-.012);
      box(a,track,.021,.021,hi-.124,.124,border,5);
      box(a,track-.012,.008,.009,hi-.2,.173,0xd5f6ff,7);
    }
    const u=x+direction*(.5*dx-.051),v=track+.026;
    rod([u,v,.68],[u,v,1.58],.009,iron);
    for(const y of [.682,1.574])rod([u,v,y],[u,track,y],.009,metal);
    // The end posts and the light strips remain opaque. Only the thin
    // plane in front of the stock catches the real shop window reflection.
    const pane=(s,y)=>point(x+s*(dx/2-.018),track+.003,y);
    glass.quad(pane(-1,.166),pane(1,.166),pane(1,hi),pane(-1,hi),0xcae4df,13);
    panes.push({t,x,dx,direction,frame:[start,m.mark()],glass:[windowStart,glass.mark()]});
    for(const k of [-1,1]){
      box(x+k*dx*.29,d/2+.011,.152,.013,.016,h-.078,metal,5);
      box(x+k*dx*.29,d/2+.012,.094,.012,.011,h-.102,metal,5);
    }
    box(x,d/2+.012,.082,.016,.045,h-.111,black,5);
    box(x+.007,d/2+.021,.036,.003,.016,h-.101,0x93e9d5,7);
  }
}

// A reach-in drinks case shares the grocery glass and tracks. Cafés buy
// from the same bottlers, and have their own label and shelf sequences.
export function drinkCase(m,t,finish,glass,panes){
  const f=fixtureFrame(m,t),{box,lathe,width:w,depth:d}=f;
  cooler(m,f,t,{second:finish.feature},glass,panes);
  const heights=[.18,.431,.686,.948,1.258,1.535].filter(y=>y+.337<t.h);
  if(!heights.length)return;
  const hues=[0xa7281c,0xc97b2e,0x3c6625,0x246788,0x244682,0xc89226,0x295b4c,0x742023];
  const count=Math.floor((w-.117)/.075),pitch=(w-.119)/count;
  for(let i=0;i<heights.length;i++){
    const y=heights[i],z=d/2-.127;
    box(0,0,w-.075,d-.093,.013,y-.013,metal,5);
    box(0,z+.073,w-.089,.017,.029,y-.023,0xe5e1cb,4);
    const bottle=i>=2 && t.h-y>.423;
    const tint=j=>hues[(finish.seed+i*3+Math.floor(j*.43))%hues.length];
    for(let j=0;j<count;j++){
      const x=(j+.5-count/2)*pitch;
      if(Math.abs(x)<w/2-.144 && (j*23+i*7+finish.seed)%16===2)continue;
      const color=tint(j);
      if(bottle){
        const shell=i>3?0x73959e:j%3===0?0x34522b:0x3f271e;
        lathe(x,z,[[y,.029],[y+.011,.032],[y+.132,.032],[y+.159,.016],[y+.203,.014]],shell,10,8);
        lathe(x,z,[[y+.041,.033],[y+.12,.033]],color,6,8);
        lathe(x,z,[[y+.19,.016],[y+.209,.016]],color,4,7);
      }else{
        lathe(x,z,[[y,.029],[y+.008,.032],[y+.132,.032],[y+.143,.027]],color,6,9);
        lathe(x,z,[[y+.142,.028],[y+.146,.028]],metal,5,9);
      }
      const mark=i%2?.089:.076;
      box(x,z+.032,.036,.002,.012,y+mark,paper,3);
      box(x,z+.032,.026,.002,.004,y+mark-.008,paper,3);
    }
    for(let j=0;j<4;j++)box((j-1.5)*w*.21,z+.083,.058,.003,.023,y-.019,0xe5b563,3);
  }
}

function cabinet(m,t,finish,glass,panes){
  const f=fixtureFrame(m,t),{box,width:w,depth:d}=f;
  const {market:type,levels}=t.more,h=t.h;
  const cold=type==='cold',rear=type==='back',island=type==='island',wood=finish.natural;
  const frame=wood?finish.wood:0x454c48,deck=wood?0xbf905c:0xc3c2af;
  const tile=wood?1:5;
  const faces=island?[-1,1]:[1];
  if(cold)cooler(m,f,t,finish,glass,panes);
  else{
    const back=island?0:-d/2+.034;
    box(0,back,w,.045,h-.069,.06,wood?0x73523b:0x73756a,tile);
    const n=Math.max(1,Math.round(w/1.165));
    for(let i=1;i<n;i++)box((i/n-.5)*w,back+.036,.026,.045,h-.17,.13,frame,tile);
    box(0,0,w-.019,d-.028,.149,.022,frame,tile);
    box(0,0,w-.057,d-.091,.037,0,iron);
    if(t.more.harvest){
      const n=t.more.crates,width=(w-.084)/n;
      const y=levels.at(-1),wood=finish.wood;
      for(let j=0;j<=n;j++){
        const x=(j-n/2)*width;
        box(x,0,.022,d-.026,.138,y,wood,1);
        box(x,0,.022,d*.53,.068,y+.136,wood,1);
      }
      for(const s of [-1,1]){
        for(let k=1;k<=2;k++)box(0,s*(d/2-.064-k*.082),w-.079,.081,.056*k,y,wood,1);
        box(0,s*(d*.5-.01),w-.032,.019,.056,y,wood,1);
      }
    }else box(0,0,w,d+.012,.052,h-.052,frame,tile);
    for(const s of [-1,1]){
      const x=s*(w/2-.014);
      box(x,0,.027,d,h-.154,.101,frame,tile);
      for(const side of faces)box(x,d*.5*side,.025,.019,h-.254,.192,wood?deck:metal,tile);
      if(island){
        // Returns at both ends of a freestanding shelf are real display
        // surfaces. A framed sign mounts between the metal corner caps.
        const a=s*(w/2+.001);
        box(a,0,.02,d-.021,h-.137,.111,finish.feature,11);
        for(const z of [-1,1])box(a+s*.01,z*(d/2-.08),.008,.009,h-.285,.193,finish.accent,5);
        for(let i=0;i<8;i++)box(a+s*.01,0,.018,d-.171,.019,.161+.028*i,iron,5);
      }
    }
  }
  for(let row=0;row<levels.length;row++){
    const y=levels[row],deep=d-(cold?.076:.019);
    box(0,0,w-.041,deep,.023,y-.023,cold?0xd6dcdb:deck,tile);
    for(const side of faces){
      const v=side*(deep*.5-.006);
      box(0,v,w-.035,.018,.044,y-.044,cold?black:frame,tile);
      box(0,v+side*.011,w-.04,.004,.008,y-.049,cold?0xb7f9ff:finish.accent,cold?7:5);
      if(cold)box(0,side*.097,w-.094,.016,.012,y-.036,0xc6eaff,7);
      if(rear && row===2){
        box(0,v,w-.042,.016,.041,y,finish.wood,1);
        box(0,0,.019,deep,.069,y,finish.wood,1);
      }
    }
  }
  if(!cold && !island){
    box(0,d*.5,w,.022,.137,h-.136,finish.feature,11);
    box(0,d*.5+.013,w-.025,.014,.014,h-.133,finish.accent,5);
  }
}

function till(m,t,finish){
  const {a,b,w,d,h}=t,wood=finish.natural;
  m.box(a,b,w-.138,d-.121,.113,0,iron);
  m.box(a,b,w-.051,d-.068,h-.153,.079,wood?finish.wood:finish.feature,wood?1:11);
  m.rounded(a,b,w,d,.076,h-.076,.047,wood?finish.wood:0xe7dfce,wood?1:2);
  for(const z of [-1,1]){
    m.box(a,b+z*(d/2-.023),w-.034,.022,.028,h-.137,finish.accent,5);
    m.box(a,b+z*(d/2-.023),w-.034,.022,.027,.11,metal,5);
  }
  // Impulse rack below the counter lip, open towards the aisle.
  for(let j=0;j<3;j++){
    const y=.176+.213*j;
    m.box(a+.069,b+d/2+.006,.878,.126,.021,y,metal,5);
    for(let k=0;k<10;k++){
      const x=a+.069+(k-4.5)*.081;
      const color=[0xa72d1c,0x2b655b,0xe1ad32,0x542a20,0x366d97][(Math.floor(k/2)+j)%5];
      const top=y+.164+.016*((k+3*j)%3);
      m.box(x,b+d/2+.02,.063,.039,top-y-.02,y+.021,color,11);
      m.box(x,b+d/2+.041,.057,.004,.026,top-.084,paper);
      m.box(x,b+d/2+.042,.049,.003,.008,top-.043,paper);
    }
    for(const x of [a-.368,a+.501])m.rod([x,b+d/2-.021,y],[x,b+d/2+.071,y+.063],.005,metal);
    m.rod([a-.368,b+d/2+.071,y+.064],[a+.501,b+d/2+.071,y+.064],.005,metal);
  }
}

export function marketDetails(m,room){
  const {width:w,depth:d,finish:f}=room;
  for(const side of [-1,1]){
    const a=side*w*.24;
    if(!f.natural){
      m.box(a,d/2,.171,d-.262,.074,2.959,0xb6b5a9,5);
      for(let i=.255;i<d-.23;i+=1.254){
        const length=Math.min(1.207,d-i-.18);
        for(const s of [-1,1])m.rod([a+s*.044,i,2.945],[a+s*.044,i+length,2.945],.023,0xe6f9fc,7);
      }
    }else{
      m.box(a,d/2,.055,d-.136,.05,3.007,iron,5);
      for(let b=1.5;b<d-.255;b+=3)hangingLamp(m,a,b,2.632,'school',f.feature,f.accent);
    }
  }
  if(!f.natural){
    for(let a=-w/2+.61;a<w/2-.02;a+=.61)m.box(a,d/2,.011,d-.035,.012,3.044,metal,5);
    for(let b=1.22;b<d-.02;b+=1.22)m.box(0,b,w-.03,.012,.011,3.045,metal,5);
  }
  // A suspended aisle marker above each island. Printed inserts are
  // mounted on the same stand with the shelf-edge cards.
  for(const t of room.things)if(t.more?.market==='island'){
    const {rod,box,width}=fixtureFrame(m,t),span=Math.min(width-.072,1.36);
    for(const u of [-.37,.37])rod([span*u,0,2.69],[span*u,0,3.046],.005,metal);
    box(0,0,span,.056,.352,2.402,f.feature,11);
    box(0,0,span+.014,.088,.018,2.401,f.accent,5);
    box(0,0,span+.014,.088,.018,2.754,metal,5);
  }
}

export function marketFixture(m,t,room,glass,panes){
  if(t.shape==='milkCrates')milkCrates(m,t,room.finish);
  else if(t.marketDesk)till(m,t,room.finish);
  else if(t.more?.market)cabinet(m,t,room.finish,glass,panes);
  else return false;
  return true;
}
