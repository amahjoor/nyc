import {fixtureFrame} from './room-model.js';
import {hangingLamp} from './room-lamps.js';
import {opticalRack,bust,displayCase,collectionWall} from './trade-cases.js';
import {curios,electronics,demoPhone} from './trade-objects.js';
import {instrument,recordDisplay,sleeve} from './music-display.js';

const steel=0xbeafa0,ink=0x1d2024;

function desk(f,t,finish){
  const {box,width:w,depth:d}=f,h=t.h;
  const c=finish.feature;
  box(0,0,w-.12,d-.129,.147,.021,ink,4);
  box(0,0,w-.064,d-.076,h-.164,.096,t.color,1);
  const n=Math.max(2,Math.round(w/.873)),pitch=(w-.134)/n;
  for(let i=0;i<n;i++){
    const u=(i+.5-n/2)*pitch;
    box(u,d/2-.028,pitch-.017,.031,h-.267,.157,c,1);
    if(finish.fine || finish.sound)for(const s of [-1,1]){
      box(u+s*(pitch/2-.051),d/2-.009,.016,.011,h-.347,.19,finish.accent,5);
      box(u,d/2-.01,pitch-.094,.009,.017,s<0?.186:h-.167,finish.accent,5);
    }
  }
  box(0,0,w-.019,d-.022,.018,h-.091,finish.accent,5);
  f.rounded(0,0,w,d,.067,h-.067,.013,finish.cool?0xc6bfb1:t.color,finish.fine?2:1);
  if(t.more?.grille){
    // Open payment window with a return at either end.
    for(const s of [-1,1]){
      box(s*(w/2-.047),d/2-.051,.048,.071,1.106,h,ink,5);
      const span=w/2-.507;
      const bars=Math.max(2,Math.floor(span/.084));
      for(let i=0;i<bars;i++)
        box(s*(.45+i*span/bars),d/2-.049,.011,.011,1.094,h,ink,5);
      for(let j=0;j<8;j++)box(s*(.441+span/2),d/2-.045,span,.011,.009,h+.111+.127*j,ink,5);
    }
    box(0,d/2-.051,w-.067,.071,.058,h+1.089,ink,5);
  }
}

export function dealerFixture(m,t,room,glass,turns){
  const finish=room.finish;
  if(t.shape==='showcase'){displayCase(m,t,finish,glass);return true;}
  if(t.shape==='guitar'){instrument(m,t);return true;}
  if(!t.face)return false;
  const f=fixtureFrame(m,t);
  if(t.shape==='serviceDesk')desk(f,t,finish);
  else if(t.shape==='album'){
    sleeve(m,f,0,0,t.y,f.width,t.more.tile,t.more.onWall?.077:.115);
    if(t.more.onWall)f.box(0,-.024,f.width+.062,.143,.033,t.y-.031,finish.wood,1);
  }
  else if(t.shape==='frames')opticalRack(m,f,t.more.seed,finish);
  else if(t.shape==='bust')bust(m,f,0,0,t.y,1,t.color,t.more.seed);
  else if(t.shape==='tv'){
    const {width:w}=f;
    f.rounded(0,0,w,.047,t.h,t.y,.011,ink,5);
    f.print(0,.026,t.y+.018,w-.039,t.h-.036,t.more.ad);
    f.box(0,.027,.067,.006,.006,t.y+.008,steel,5);
    if(t.face[0])f.box(0,-.099,w*.227,.169,.084,t.y+t.h*.487,ink,5);
  }
  else if(t.shape==='phone')demoPhone(f,0,0,t.y,t.color,t.more.seed);
  else if(t.shape==='dealerUnit'){
    const type=t.more.type;
    if(['guitars','vinyl','crates','mixing','stand','tape','turntable','amp'].includes(type))recordDisplay(m,f,t,finish,turns);
    else if(['watch','necklaces'].includes(type))collectionWall(m,f,t,finish);
    else if(['curios','rail','bags','bust','lamps','low'].includes(type))curios(m,f,t,finish);
    else electronics(m,f,t,finish);
  }else return false;
  return true;
}

export function dealerDetails(m,room){
  const f=room.finish,w=room.width,d=room.depth;
  const shade=f.cool?ink:f.feature;
  for(const s of [-1,1]){
    const start=room.returns.find(e=>e.side===s)?.length||0;
    if(d>start+.139){
      const b=(d+start)/2,a=s*(w/2-.021);
      m.box(a,b,.032,d-start,.128,.012,f.wood,1);
      m.box(a,b,.043,d-start,.111,2.961,shade,1);
      m.box(a,b,.041,d-start,.016,2.935,f.accent,5);
    }
    const x=s*w*.24;
    m.box(x,d/2,.053,d-.35,.042,2.98,f.cool?steel:ink,5);
    for(let b=1.5;b<d-.25;b+=3){
      if(f.cool){
        m.box(x,b,.069,1.991,.069,2.907,ink,5);
        m.box(x,b,.203,2.081,.074,2.828,steel,5);
        m.box(x,b,.171,2.059,.014,2.813,0xf8f7f4,7);
      }else hangingLamp(m,x,b,f.fine?2.591:2.681,f.fine?'drum':f.sound?'bell':'school',shade,f.accent);
      for(const dir of [-1,1]){
        const z=b+dir*.676;
        if(z>d-.104)continue;
        const tilt=f.fine?.065:.131;
        m.lathe(x,z,[[2.889,.018],[2.998,.016]],ink,5,8);
        m.rod([x,z,2.912],[x+s*tilt,z,2.772],.061,shade,5,.082,14);
        m.rod([x+s*tilt,z,2.772],[x+s*tilt*1.025,z,2.764],.062,0xfff1d3,7,.065,12);
      }
    }
  }
  m.box(0,d-.032,w-.05,.053,.029,2.246,f.accent,5);
  if(f.sound && !['jazz','vinyl'].includes(f.dealer)){
    m.box(0,d-.037,w-.167,.049,.058,2.002,f.wood,1);
  }
}
