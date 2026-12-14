import {blob,brick,lathe,mottle,puck,sheet,spots,TAU} from './food-kit.js';
import {crust,flatbread,stew} from './food-relief.js';
import * as W from './food-ware.js';
import * as F from './food-parts.js';

// Shallow earthenware bowls, with torn injera rolled up along one edge.
// Leave the lip clear so a partly eaten portion still sits inside the pot.
function clayBowl(k,dish){
  const green=dish==='gomen',yellow=dish==='shiro';
  const pot=W.bowl(k,7.8,4.56,{color:0x86401c,inner:0x401e16,band:0xe4a350,gloss:.43});
  const body=green?0x30551b:yellow?0xd36a17:0xa6280b;
  k.cut=false;
  if(!k.level){
    k.sprinkle('fleck',24,{r:3.4,color:[body,0xb87032],size:.35,ware:true,flat:true});
    return;
  }
  const y=W.fill(k,pot,.86,body,{dome:.48,relief:stew,gloss:.39,paint:[spots(yellow?0xeb992e:0x772408,.2,2.1,3),mottle(.28,3)]});
  const r=pot.width(y)*.81;
  if(green){
    for(let i=0;i<47;i++){
      const [x,z]=k.spot(0,-.43,r*.89);
      const leaf=sheet((u,v)=>[(u-.5)*2.35,.22*Math.sin(9*u+i)+.27*Math.sin(5*v),1.8*(v-.5)*Math.sin(2.9*u+.13)],5,4);
      k.drop(leaf,x,z,{rot:[.14,k.rand(TAU),.4],lift:.027,color:k.pick([0x42752b,0x39561a,0x7baa31]),gloss:.46,cast:i<12});
    }
    k.sprinkle('fleck',21,{x:0,z:-.23,r:r*.84,size:.87,stretch:1.34,color:[0xd6d681,0x8eae44,0xacc825]});
  }else if(yellow){
    const oil=Array.from({length:29},(_,i)=>{
      const a=i*.36,r=.47+.28*i*.45;
      return [r*Math.cos(a),r*Math.sin(a)];
    });
    k.drizzle(oil,.113,0xf8c149,{ry:.06,gloss:.85});
    F.herbs(k,-.66,-.42,17,{size:.89,r:1.49});
  }else{
    F.dollop(k,0,0,{r:r*.69,h:.75,gloss:.59,color:body,bump:.45,relief:stew});
    k.sprinkle('bead',152,{size:.298,r,gloss:.55,flat:true,lift:.04,
      color:[0xfa6015,0xdd410b,0xaf220a,0xdb3912,0xeb5b0e,0xbc2c08]});
    for(let j=0;j<4;j++){
      k.drop(brick(.82,.35,.68,.08,{n:8}),1.8-j,j*.58-2,{rot:[0,j*.8,.32],color:0xaf3424,gloss:.69});
    }
    F.herbs(k,0,0,14,{size:.78,r:2.13});
  }
  if(!k.takeaway){
    const roll=sheet((u,v)=>{
      const a=TAU*v*1.66,t=.32+.71*v;
      return [(u-.5)*(6.3+Math.sin(a*3)*.44),t*Math.sin(a),t*Math.cos(a)];
    },14,26);
    k.drop(roll,-.33,r*.72,{rot:[0,.18,0],relief:flatbread,color:0xccac84,gloss:.2,paint:mottle(.17,3)});
  }
}

function sambusa(k){
  W.plate(k,10.6,{band:0x527042});
  W.leavings(k,{crumbs:[0xc88639],smear:0xb64109});
  const triangle=[[-3.8,-2.12],[3.8,-2.12],[0,4.17]];
  for(let i=0;i<(k.level===2?3:k.level);i++){
    const a=i*TAU/3;
    const pastry=puck(triangle,1.83,{edge:.35,dome:1.11,bump:.12,freq:.82,n:21,sharp:true});
    k.drop(pastry,6.29*Math.sin(a),6.29*Math.cos(a),{rot:[.06,a+Math.PI,.08],color:0xd48b2e,
      relief:crust,gloss:.39,paint:[mottle(.16,2.1),spots(0x9d4e13,.15,2,5)],inside:0x794414,whole:true});
  }
  k.ware(lathe([[0,0],[1.36,0],[1.96,1.53],[1.76,1.53],[1.23,.18],[0,.18]],20),{color:0xf4deba});
  if(k.level)k.add(blob({r:[1.57,.29,1.57],bump:.07,flat:.12}),{at:[0,1.08,0],color:0xb63d0b,gloss:.72});
}

export const ethiopian={
  misir:k=>clayBowl(k,'misir'),shiro:k=>clayBowl(k,'shiro'),gomen:k=>clayBowl(k,'gomen'),sambusa
};
