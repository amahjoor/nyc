import { hangingLamp } from './room-lamps.js';
import { luncheonSetting } from './lunch-counter.js';

const steel=0xbec4c7,steelShadow=0x515853,brass=0xa77642,cream=0xf6e4c0;
const lamps={chrome:'school',rail:'bell',fountain:'globe',sunrise:'pleat',club:'bell',stream:'drum'};

function passFront(m,pass,f,metal){
  const {a,b,w,d}=pass;
  const lip=b-d/2;
  m.box(a,lip,w,.044,.702,.147,f.feature,1);
  const rails=['chrome','stream'].includes(f.diner);
  if(rails){
    for(let i=0;i<9;i++){
      const y=.153+i*.078;
      m.box(a,lip-.026,w-.05,.018,.041,y,metal,5);
      m.box(a,lip-.024,w-.05,.02,.022,y+.042,steelShadow,5);
    }
  }else{
    const n=Math.floor(w/.071);
    for(let i=0;i<n;i++)m.box(a+((i+.5)/n-.5)*w,lip-.028,.047,.037,.669,.162,f.feature,1);
  }
  m.box(a,lip-.015,w,.083,.036,.137,metal,5);
  m.box(a,lip-.015,w,.079,.045,.844,metal,5);
  m.box(a,lip-.016,w,.083,.008,.838,cream,7);
}

export function dinerDetails(m,room){
  const {width:w,depth:d,finish:f,board}=room;
  const lamp=lamps[f.diner];
  const metal=lamp==='school'||lamp==='globe'?steel:brass;
  const formal=f.diner==='club'||f.diner==='stream';
  const pass=room.things.find(t=>t.shape==='passShelf');
  const stop=(board?.b||pass?.b||d)-.49;
  for(let b=1.5;b<stop;b+=3){
    for(const side of [-1,1]){
      const a=side*w*.24;
      hangingLamp(m,a,b,room.light.height,lamp,lamp==='pleat'?cream:f.feature,metal);
    }
  }
  if(pass){
    passFront(m,pass,f,metal);
    for(const side of [-1,1]){
      const a=side*w*.235,b=d-.87;
      m.box(a,b,w*.303,.189,.042,2.993,steelShadow,5);
      m.box(a,b,w*.29,.152,.012,2.982,cream,7);
    }
  }
  for(const s of [-1,1]){
    const start=Math.max(.09,room.returns.find(edge=>edge.side===s)?.length||0);
    const span=d-start;
    if(span<.2)continue;
    const strip=(inset,z,h,colour,tile)=>m.box(s*(w-inset)/2,d-span*.5,inset,span-.004,h,z,colour,tile);
    strip(.073,1.114,.049,f.feature,1);
    strip(.077,1.142,.014,metal,5);
    strip(.048,.016,.089,f.feature,1);
    strip(.143,2.899,.158,f.feature,1);
    strip(.149,2.895,.022,metal,5);
    strip(.193,2.963,.026,cream,7);
    if(formal)strip(.273,2.992,.061,f.feature,1);
  }
  if(formal || f.diner==='rail'){
    for(let b=2.978;b<stop;b+=3){
      m.box(0,b,w,.156,.115,2.938,f.feature,1);
      m.box(0,b,w,.096,.018,2.921,metal,5);
    }
    for(const side of [-1,1])m.box(side*w*.241,stop*.5,.103,stop,.09,2.958,f.feature,1);
  }
}

export function dinerFixture(m,t,room){
  const {a,b,y,w,d,h,shape}=t,f=room.finish;
  if(shape==='placeSetting'){
    luncheonSetting(m,t,f);
    return true;
  }
  if(shape!=='table')return false;
  const steelBand=f.diner==='chrome'||f.diner==='fountain';
  const rim=steelBand?steel:brass;
  const top=y+h;
  if(steelBand||t.ledge){
    m.rounded(a,b,w,d,.053,top-.053,.034,rim,5);
    m.rounded(a,b,w+.002,d+.002,.01,top-.042,.033,steelShadow,5);
    m.rounded(a,b,w-.019,d-.016,.017,top-.012,.027,steelBand?0xe3d6ae:0x8e592e,steelBand?2:1);
    if(t.ledge){
      const s=Math.sign(t.a);
      m.box(a+s*.07,b,w-.131,d,.762,.088,f.feature,1);
      for(const dz of [-.36,.36])m.box(a,b+dz*d,w-.083,.052,.243,top-.27,rim,5);
      const edge=a-s*(w/2+.021);
      m.rod([edge,b-d/2,.248],[edge,b+d/2,.248],.019,rim);
      m.rod([edge,b,.248],[a,b,.248],.013,rim);
    }else{
      m.lathe(a,b,[[y,.206],[y+.047,.196],[y+.114,.062],[top-.109,.053],[top-.067,.172]],steelShadow,5,10);
      m.lathe(a,b,[[y+.132,.066],[top-.126,.057]],rim,5,10);
    }
    return true;
  }
  return false;
}
