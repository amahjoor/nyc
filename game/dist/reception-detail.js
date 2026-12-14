import {spaFixture,spaLighting} from './spa-detail.js';
import {animalStation} from './pet-fittings.js';
import {treatmentFixture} from './consultation.js';
import {fixtureFrame} from './room-model.js';
import {hangingLamp} from './room-lamps.js';
import {deskScreen,waitingSeat} from './civic-detail.js';

const white=0xebe5d6,dark=0x272927;

function frontDesk(m,t,f){
  const {box,rounded,width:w,depth:d}=fixtureFrame(m,t);
  const {wood,accent,metal,panel}=f;
  rounded(0,0,w-.152,d-.113,.131,0,.084,dark,5);
  rounded(0,0,w-.111,d-.065,.031,.098,.113,metal,5);
  const flute=panel==='flute'||panel==='rib';
  rounded(0,0,w-.08,d-.082,.779,.129,.083,flute?0x45342d:accent,flute?1:11);
  if(flute){
    const n=Math.round((w-.243)/(panel==='flute'?.053:.083)),pitch=(w-.243)/n;
    for(let i=0;i<n;i++)box((i+.5-n/2)*pitch,d/2-.038,pitch*.701,.045,.779,.129,wood,1);
  }else{
    for(let i=-1;i<=1;i++){
      const step=(w-.257)/3;
      box(i*step,d/2-.029,step-.008,.028,.729,.147,panel==='glass'?f.second:wood,panel==='glass'?6:1);
    }
  }
  rounded(0,0,w-.036,d-.053,.033,.893,.087,metal,5);
  rounded(0,0,w,d,.052,.926,.111,white,6);
}

function periodicals(m,t,f){
  const {box,lathe,point}=fixtureFrame(m,t);
  lathe(0,0,[[.018,.212],[.034,.216],[.045,.08],[.368,.035],[.402,.137]],f.metal,5,10);
  lathe(0,0,[[.397,.253],[.419,.265],[.431,.257]],f.wood,1,16);
  for(let j=0;j<2;j++){
    const x=j?.05:-.046,z=j?.028:-.052,y=.431+j*.025;
    box(x,z,.181,.229,.025,y,white);
    const cover=(a,b)=>point(x+a,z+b,y+.026);
    m.quad(cover(.09,.114),cover(-.09,.114),cover(-.09,-.114),cover(.09,-.114),white,0,j?t.cover^1:t.cover);
    box(x-.087,z,.013,.232,.028,y,f.accent);
  }
}

function brochures(m,t,f){
  const {box,rod,print,width:w}=fixtureFrame(m,t);
  box(0,0,w-.14,.335,.112,0,dark,1);
  box(0,-.025,w-.055,.341,.612,.081,f.wood,1);
  for(let i=-1;i<=1;i++){
    const width=(w-.089)/3;
    box(i*width,.145,width-.009,.038,.547,.109,f.wood,1);
    box(i*width,.169,.124,.023,.013,.581,f.metal,5);
  }
  box(0,-.178,w,.051,.481,.63,f.wood,1);
  box(0,0,w,.418,.043,.671,white,6);
  for(let k=0;k<2;k++){
    const y=.714+k*.165,z=.091-k*.179;
    box(0,z,w-.025,.159,.025,y,f.wood,1);
    box(0,z-.067,w-.025,.027,.191,y+.024,f.wood,1);
    rod([.5*w-.015,z+.071,y+.119],[-.5*w+.015,z+.071,y+.119],.008,f.metal);
    const n=Math.floor((w-.055)/.179);
    for(let i=0;i<n;i++){
      const a=(i+.5-n/2)*(w-.058)/n;
      const depth=.071+(i*7+k*5)%9*.004;
      box(a,z-.05+depth/2,.158,depth,.216,y+.025,white);
      print(a,z-.048+depth,y+.077,.149,.158,f.tiles[(i+k+f.shift)%4]);
      box(a,z-.049+depth,.133,.009,.011,y+.049,f.accent);
    }
  }
}

export function receptionDetails(m,room){
  const {finish:f,width:w,depth:d}=room;
  if(f.reception==='massage')spaLighting(m,room);
  const half=w/2,band=Math.min(w*.64,4.84),edge=f.side*(half-band);
  for(let i=0;i<2;i++){
    const a=i?edge:f.side*(half-.032);
    m.box(a,d-.034,.047,.061,3.04,0,f.metal,5);
  }
  m.box(f.side*(half-band/2),d-.136,band,.252,.135,2.941,f.wood,1);
  m.box(f.side*(half-band/2),d-.116,band-.04,.157,.017,2.924,0xfff2cf);
  if(f.reception!=='travel' && f.panel!=='arch'){
    const n=Math.floor((w-band-.17)/(f.panel==='glass'?.287:.106)),step=(w-band-.17)/n;
    for(let i=0;i<n;i++){
      const a=-f.side*(half-.083-(i+.5)*step);
      m.box(a,d-.049,step*.704,.078,3.029,.022,f.panel==='glass'?f.second:f.wood,f.panel==='glass'?6:1);
    }
  }
  if(f.panel!=='glass'){
    for(const side of [-1,1])
      hangingLamp(m,f.desk+side*(f.span*.5-.273),d-1.77,2.551,f.shift===1?'school':'globe',f.accent,f.metal);
  }
}

export function receptionFixture(m,t,room,glass){
  const f=room.finish;
  if(f.reception==='massage'&&spaFixture(m,t,f))return true;
  if(t.shape==='serviceDesk')frontDesk(m,t,f);
  else if(t.shape==='deskMonitor')deskScreen(m,t);
  else if(t.shape==='chair'||t.shape==='bench')waitingSeat(m,t,f);
  else if(t.shape==='petStation')animalStation(m,t,f);
  else if(t.shape==='magazines')periodicals(m,t,f);
  else if(t.shape==='brochures')brochures(m,t,f);
  else return f.area&&treatmentFixture(m,glass,t,room);
  return true;
}
