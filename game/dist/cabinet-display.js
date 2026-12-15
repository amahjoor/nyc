import {fixtureFrame} from './room-model.js';
import {displayCase} from './trade-cases.js';
import {lobbyPalm} from './house-plants.js';

const paper=0xe3cca7,slate=0x272526,gold=0xc49248;
const glass=[0x615337,0x574439,0x433929,0x193834,0x635641];
const colors=[0x47817a,0xbc6540,0xb39a60,0xe4d5b6,0x804738,0x455b64];

// A sealed display sample. Short jars, paper bands and raised lids
// register different highlights under the lights in the cabinet.
function sample(f,u,v,y,id){
  const r=id%2?.073:.064,h=id%2?.097:.141;
  f.lathe(u,v,[[y,r-.005],[y+.011,r],[y+h,r],[y+h+.016,r-.012]],glass[id%5],10,8);
  f.lathe(u,v,[[y+.017,r+.001],[y+h-.009,r+.001]],colors[id%6],0,8,false);
  f.lathe(u,v,[[y+h+.012,r],[y+h+.045,r]],id%3?slate:gold,5,8);
  f.label(u,v+r+.002,.083,.044,y+h*.36,paper);
  f.label(u,v+r+.003,.054,.012,y+h*.36+.016,slate);
}

function boxSet(f,u,v,y,id,stacked=false){
  const c=id%3?0x8c5132:0x4b3331;
  if(stacked){
    // Stacked boxes hide one another's lids. Set the trim into the
    // outward face instead of building hundreds of hidden inlays.
    f.box(u,v,.258,.172,.101,y,c,1);
    f.label(u,v+.087,.256,.013,y+.051,gold,5);
    f.label(u,v+.088,.147,.057,y+.021,colors[id%6]);
    f.label(u,v+.089,.082,.015,y+.036,paper);
    return;
  }
  f.box(u,v,.258,.172,.061,y,c,1);
  f.box(u,v,.26,.174,.013,y+.061,gold,5);
  f.box(u,v,.256,.171,.024,y+.074,c,1);
  f.label(u,v+.09,.083,.043,y+.023,paper);
  f.label(u,v+.091,.058,.014,y+.037,slate);
  f.box(u,v,.226,.147,.002,y+.098,colors[id%6],11);
  f.lathe(u,v,[[y+.1,.052],[y+.103,.052]],gold,5,9);
}

function underGlass(m,f,t,h){
  const {width:w,depth:d,box}=f,base=t.h-.322,n=Math.max(1,Math.floor((w-.1)/.373));
  const pitch=(w-.113)/n,modern=h.cabinet==='gallery';
  box(0,0,w-.094,d-.081,.016,base,modern?paper:slate,3);
  for(let i=0;i<n;i++){
    const key=t.more.seed+i,x=(i+.5-n*.5)*pitch;
    const z=-.108;
    box(x,z,pitch-.026,.227,.079,base+.016,h.wood,1);
    if(modern)sample(f,x,z,base+.095,key);
    else boxSet(f,x,z,base+.095,key);
    if(modern || i%2){
      for(const s of [-1,1])sample(f,x+s*.082,.098,base+.017,key+2+(s+1));
    }else boxSet(f,x,.119,base+.017,key+2);
    box(x,.224,.115,.057,.009,base+.017,paper);
    box(x,.224,.061,.013,.002,base+.026,slate);
  }
}

function cabinets(m,t,h,crystal){
  const f=fixtureFrame(m,t),gl=fixtureFrame(crystal,t);
  const {width:w,depth:d,box}=f;
  const modern=h.cabinet==='gallery';
  const {seed}=t.more;
  const y0=modern?.347:.672,rows=modern?4:5,pitch=(t.h-y0-.044)/rows;
  const v=d*.5;
  box(0,.009,w-.073,d-.06,.073,.002,slate,4);
  box(0,0,w-.018,d-.012,y0-.068,.074,h.wood,1);
  box(0,-v+.024,w,.037,t.h,0,h.feature,1);
  for(let i=0;i<=rows;i++){
    const y=y0+i*pitch;
    box(0,0,w,d,.031,y,h.wood,1);
    box(0,v,w,.009,.011,y+.022,h.accent,5);
    if(i>0 && (modern || i%2))box(0,v-.054,w-.128,.024,.009,y-.011,0xffe9af,7);
    if(i===rows)break;
    const boxes=!modern || i===0;
    const n=Math.max(1,Math.min(10,Math.floor((w-.113)/(boxes?.271:.212))));
    for(let j=0;j<n;j++){
      const key=seed+i*7+Math.floor(j/3);
      const u=(j+.5-n/2)*(w-.113)/n;
      if(boxes){
        boxSet(f,u,.009,y+.031,key,true);
        if(!modern && (seed+j)%5!==0)boxSet(f,u,-.004,y+.133,key+1,true);
      }else sample(f,u,.026,y+.032,key);
    }
  }
  for(const s of [-1,1]){
    box(s*(w*.5-.017),0,.043,d,t.h,.002,h.wood,1);
    box(s*w*.163,v,.125,.031,.018,y0-.111,h.metal,5);
    if(!modern){
      const up=y0+.021,high=t.h-up;
      gl.box(s*w*.243,v-.007,w*.45,.006,high-.035,up,0xeaecdb,13);
      box(s*.018,v-.008,.031,.024,high,up,h.wood,1);
      box(s*.069,v+.009,.012,.031,.124,1.075,h.metal,5);
    }
  }
}

function plinth(m,t,h,crystal){
  const f=fixtureFrame(m,t),v=fixtureFrame(crystal,t);
  f.lathe(0,0,[[.006,.291],[.06,.312],[.133,.284],[.772,.214],[.885,.344],[.934,.351]],t.color,1,20);
  f.lathe(0,0,[[.934,.382],[.963,.382]],h.metal,5,22);
  f.lathe(0,0,[[.963,.379],[.974,.367]],paper,2,22);
  for(let j=0;j<6;j++){
    const a=j*Math.PI/3;
    sample(f,.207*Math.cos(a),.207*Math.sin(a),.974,t.more.seed+j);
  }
  v.lathe(0,0,[[.974,.334],[1.164,.334],[1.252,.271],[1.275,.16],[1.28,.036]],0xdcf4ee,13,20,false);
  f.lathe(0,0,[[1.267,.042],[1.338,.027]],h.metal,5);
}

export function cabinetFixture(m,t,h,crystal){
  if(t.shape==='showcase')displayCase(m,t,h,crystal,underGlass);
  else if(t.shape==='specimenWall')cabinets(m,t,h,crystal);
  else if(t.shape==='samplePlinth')plinth(m,t,h,crystal);
  else if(t.shape==='palm')lobbyPalm(m,t,h);
  else return false;
  return true;
}
