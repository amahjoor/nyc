import {fixtureFrame} from './room-model.js';
import {hangingLamp} from './room-lamps.js';
import {libraryBay,readingDesk,readingLamp,deskBook} from './reading-room.js';
import {exhibition,trophyCase,lockers} from './civic-displays.js';

const steel=0xb7b7ac,dark=0x252627,linen=0xece2c7;

function arch(m,b,w,finish){
  const half=w*.5;
  const spring=2.424,height=.502;
  const at=(i,r,depth)=>{
    const phi=i/20*Math.PI;
    return [Math.cos(phi)*(half-.024+r*.045),b+depth,spring+(height+r*.106)*Math.sin(phi)];
  };
  const wood=finish.hall==='carnegie',color=wood?0xc4ad84:0xccb999;
  for(let i=0;i<20;i++){
    const j=i+1;
    for(const s of [-1,1]){
      const z=s*.082;
      m.quad(at(i,0,z),at(j,0,z),at(j,1,s*.08),at(i,1,s*.08),color,2);
      m.rod(at(i,0,s*.079),at(j,0,s*.079),.024,wood?finish.wood:finish.metal,wood?1:5);
    }
    m.quad(at(i,0,.079),at(j,0,.079),at(j,0,-.079),at(i,0,-.079),0x9e885f,2);
  }
  for(const s of [-1,1]){
    m.box(s*(half-.098),b,.174,.255,.094,spring-.071,color,2);
    m.box(s*(half-.088),b,.154,.222,.131,spring-.197,color,2);
    m.box(s*(half-.068),b,.112,.194,.043,spring-.234,finish.metal,5);
  }
}

function doors(m,room){
  const f=room.finish,y=room.depth-.034,x=f.doors;
  const publicBuilding=['hospital','school'].includes(room.place.kind);
  const trim=f.classic?f.wood:steel;
  m.box(x,y,1.777,.052,2.328,.002,dark);
  m.box(x,y-.041,1.817,.056,.076,2.273,trim,5);
  for(const s of [-1,1]){
    const a=x+s*.427;
    m.box(x+s*.864,y-.041,.074,.056,2.31,0,trim,5);
    m.box(a,y-.029,.826,.034,2.224,.025,publicBuilding?f.accent:f.wood,publicBuilding?11:1);
    m.box(a,y-.055,.812,.011,.218,.027,steel,5);
    const w=publicBuilding?.386:.609;
    m.box(a,y-.061,w+.066,.031,.921,1.146,trim,5);
    m.box(a,y-.08,w,.008,.852,1.179,0x465357,11);
    for(let k=0;k<(publicBuilding?0:2);k++)m.box(a,y-.087,w,.015,.022,1.389+k*.349,trim,5);
    m.box(x+s*.131,y-.06,.099,.026,.369,.837,steel,5);
    m.rod([x+s*.131,y-.108,.883],[x+s*.131,y-.108,1.173],.016,steel);
    for(const up of [.887,1.172])m.rod([x+s*.131,y-.066,up],[x+s*.131,y-.114,up],.016,steel);
    if(!publicBuilding){
      for(const k of [-1,1])m.box(a+.286*k,y-.066,.022,.035,.653,.371,trim,1);
      for(const up of [.358,1.018])m.box(a,y-.066,.594,.035,.02,up,trim,1);
    }
  }
}

export function hallDetails(m,room){
  const f=room.finish,w=room.width,d=room.depth;
  doors(m,room);
  for(const s of [-1,1]){
    const n=room.returns.find(e=>e.side===s)?.length||0,length=d-n;
    if(length<.056)continue;
    const a=s*(w/2-.043),b=d-length/2;
    m.box(a,b,.052,length,.097,.009,f.classic?f.wood:f.accent,1);
    if(f.classic){
      m.box(a,b,.098,length,.072,1.083,f.wood,1);
      m.box(a,b,.081,length,.061,2.917,f.wood,1);
      m.box(a,b,.153,length,.037,2.973,f.metal,5);
    }
  }
  if(f.classic){
    for(let b=1.5;b<d-.207;b+=3)for(const s of [-1,1]){
      hangingLamp(m,s*w*.24,b,room.light.height,room.place.kind==='school'?'school':'globe',f.accent,f.metal);
    }
    for(let b=3;b<d-.525;b+=3){
      if(room.returns.some(e=>e.length>b-.156))continue;
      arch(m,b,w,f);
    }
  }else{
    for(const s of [-1,1]){
      const a=s*(w/2-.832),gallery=room.place.kind==='museum';
      m.box(a,d/2,.053,d-.076,.037,3.021,gallery?dark:steel,5);
      if(gallery){
        for(let b=1.164;b<d-.421;b+=1.531){
          m.rod([a,b,3.044],[a,b,2.894],.019,dark);
          m.rod([a-s*.068,b,2.938],[a+s*.086,b,2.816],.062,dark,5,.07,10);
          m.rod([a+s*.085,b,2.816],[a+s*.096,b,2.806],.059,0xffedc5,7,.062,10);
        }
      }else m.box(a,d/2,.034,d-.2,.008,3.012,0xfffee9,7);
    }
  }
}

function frontDesk(m,t,room){
  const f=fixtureFrame(m,t),{box,depth:d,width:w}=f;
  const h=t.h,finish=room.finish,classic=finish.classic;
  box(0,0,w-.224,d-.163,.124,0,dark);
  box(0,0,w-.124,d-.107,h-.154,.088,classic?finish.wood:finish.accent,classic?1:11);
  box(0,d/2-.058,w-.111,.034,.025,h-.147,finish.metal,5);
  box(0,d/2-.058,w-.108,.035,.026,.092,finish.metal,5);
  m.rounded(t.a,t.b,t.w,t.d,.084,h-.084,.067,classic?finish.wood:linen,classic?1:2);
  const n=Math.floor(w/(classic?.641:.064));
  for(let i=0;i<n;i++){
    const step=(w-.18)/n,x=(i+.5-n/2)*step;
    if(classic){
      for(const u of [-1,1])box(x+u*(step/2-.024),d/2-.031,.028,.047,h-.331,.166,finish.wood,1);
      for(const y of [.162,h-.183])box(x,d/2-.031,step-.027,.047,.024,y,finish.wood,1);
    }else box(x,d*.5-.041,.033,.038,h-.266,.112,finish.wood,1);
  }
  if(classic){
    const side=room.shopScenes?.find(p=>p.id==='book-display'||p.id==='reception-desk');
    let s=-1;
    if(side){
      const [dx,dz]=t.face;
      if((side.a-t.a)*dz-(side.b-t.b)*dx<0)s=1;
    }
    readingLamp(f,s*(w*.5-.26),.026,h,true);
  }
}

export function deskScreen(m,t){
  const f=fixtureFrame(m,t),{box}=f,h=t.y;
  box(0,.021,.239,.17,.02,h,dark);
  box(0,.046,.056,.034,.241,h+.01,steel,5);
  box(0,0,.478,.049,.288,h+.13,dark,4);
  box(0,.028,.382,.016,.209,h+.169,0x3b4042,5);
  box(0,.039,.046,.006,.028,h+.268,steel,5);
  box(0,-.026,.459,.008,.265,h+.142,0x3a7580,11);
  box(.068,-.034,.298,.009,.192,h+.183,linen);
  for(let j=0;j<5;j++)box(.061,-.041,.198+j*.012,.007,.007,h+.211+j*.029,0x365367);
  box(0,-.206,.393,.127,.017,h,dark);
  for(let k=0;k<4;k++)box(.007,k*.027-.245,.367,.02,.009,h+.017,0x474b50);
}

export function waitingSeat(m,t,finish){
  const f=fixtureFrame(m,t),{box,rod,depth:d,width:w}=f;
  const h=t.h,linked=t.linked,frame=linked?steel:finish.wood;
  const tile=linked?5:1;
  for(const s of [-1,1]){
    const x=s*(w/2-.097);
    if(linked){
      rod([x,0,.032],[x,0,h-.086],.027,frame);
      rod([x,-d*.421,.027],[x,d*.421,.027],.024,frame);
      rod([x,-d*.381,h-.105],[x,-d*.498,h+.32],.018,frame);
    }else{
      box(x,0,.088,d-.105,h-.114,.037,frame,1);
      box(x,0,.093,d-.048,.047,.003,finish.metal,5);
      box(x,-d*.411,.079,.061,.444,h-.051,frame,1);
      box(x,.03,.061,d-.134,.041,h+.191,frame,1);
      box(x,d*.327,.063,.067,.214,h-.005,frame,1);
    }
  }
  box(0,0,w-.022,d-.053,.043,h-.109,frame,tile);
  m.rounded(t.a,t.b,t.w-.016,t.d-.016,.071,h-.071,.058,t.color,11);
  box(0,-d*.422,w-.051,.075,.297,h+.059,t.color,11);
  box(0,-d*.467,w-.021,.031,.336,h+.039,frame,tile);
  if(!linked)box(0,-d*.427,w,.091,.037,h+.345,frame,tile);
}

export function hallFixture(m,t,room,glass){
  const finish=room.finish;
  if(t.shape==='serviceDesk')frontDesk(m,t,room);
  else if(t.shape==='hallTerminal')deskScreen(m,t);
  else if(t.shape==='stacks')libraryBay(m,t,finish);
  else if(t.shape==='readingDesk')readingDesk(m,t,finish);
  else if(t.shape==='lockers')lockers(m,t,finish);
  else if(t.shape==='honors')trophyCase(m,t,finish,glass);
  else if(t.shape==='exhibit')exhibition(m,t,room,glass);
  else if(t.linked||t.gallery)waitingSeat(m,t,finish);
  else if(t.shape==='periodicals'){
    const f=fixtureFrame(m,t),{box,width:w,depth:d}=f;
    box(0,0,w,d,t.h-.059,.036,t.color,1);
    box(0,0,w+.034,d+.029,.052,t.h-.052,finish.metal,5);
    box(0,d/2,w-.063,.025,t.h-.142,.072,finish.accent,11);
    const n=Math.max(1,Math.floor((w-.103)/.325));
    for(let k=0;k<n;k++)for(let j=0;j<=(k+finish.shift)%3;j++)
      deskBook(m,f,(k+.5-n/2)*.325+j*.017,.016,t.h+.034*j,j?finish.second:linen);
  }else return false;
  return true;
}
