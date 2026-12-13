import {serviceBay,serviceWheel} from './service-bay.js';
import {fixtureFrame} from './room-model.js';

const black=0x191c1e,steel=0x606767,silver=0xb0b5b0,ivory=0xeaddc8,amber=0xd59131,rust=0xab4932;
function wheels(m,t){
  const {point,box,width,depth}=fixtureFrame(m,t);
  const n=Math.max(1,Math.floor((width-.103)/.588)),rows=t.h<1.65?2:3,r=Math.min(.315,(width-.115)/n*.49);
  for(const u of [-1,1])for(const v of [-1,1])box(u*(width/2-.027),v*(depth/2-.031),.042,.042,rows*.697,.031,steel,5);
  for(let j=0;j<rows;j++){
    const h=.058+j*.679;
    for(const v of [-1,1])box(0,v*depth*.314,width,.047,.039,h,t.color,5);
    for(let i=0;i<n;i++){
      const x=(i+.5-n/2)*(width-.115)/n;
      serviceWheel(m,(a,b,y)=>point(a+x,b,h+.038+r+y),r,t.more.seed+i+j,{alloy:j!==1});
    }
  }
}

const spray=[0xb32e29,0x37516d,0x438082,0xe1d593,0xc7cecb,0x763236,0x292927,0x40396c,0xd87333,0x789f53];
const oil=[0x23556e,0x544b3b,0xf6ad20,0xb12729,0x18704e];
function jug(f,x,v,y,h,color){
  const s=h/.276;
  f.box(x,v,.129*s,.09*s,.212*s,y,color,11);
  f.box(x,v+.046*s,.096*s,.004,.131*s,y+.053*s,ivory);
  f.box(x,v+.05*s,.096*s,.003,.062*s,y+.106*s,black,5);
  f.box(x,v+.052*s,.076*s,.002,.012*s,y+.115*s,amber,11);
  f.rod([x+.044*s,v,y+.214*s],[x-.029*s,v,y+.228*s],.018*s,color,11);
  f.lathe(x-.031*s,v,[[y+.19*s,.048*s],[y+.232*s,.018*s],[y+.243*s,.018*s]],color,11,7);
  f.lathe(x-.031*s,v,[[y+.241*s,.024*s],[y+h,.024*s]],black,4,7);
}
function can(f,x,v,y,r,height,color,small=false){
  f.lathe(x,v,[[y,r],[y+height,r]],color,11,small?6:9);
  f.lathe(x,v,[[y+height-.017,r+.005],[y+height+.008,r+.005]],small?black:silver,5,small?6:9);
  f.box(x,v+r,.911*r,.003,height*.54,y+height*.142,ivory);
  f.box(x,v+r+.003,.693*r,.002,height*.164,y+height*.303,black);
}

function stores(m,t){
  const f=fixtureFrame(m,t),{box,width:w,depth:d}=f,h=t.h,n=t.more.seed;
  const paint=t.shape==='sprayStock',shelves=paint?6:5;
  const pitch=(h-.113)/shelves;
  box(0,-d*.46,w-.014,.027,h,0,steel,5);
  for(const s of [-1,1])for(const v of [-1,1])box(s*(w/2-.021),v*(d/2-.028),.032,.036,h,0,steel,5);
  for(let i=0;i<=shelves;i++){
    const y=.093+i*pitch;
    box(0,0,w,d,.031,y-.033,silver,5);
    box(0,d*.5,w,.028,.046,y-.046,t.color,5);
    if(i===shelves)break;
    const type=(n+i)%4,pack=paint?.185:type===0?.316:type===1?.155:.244;
    const total=Math.min(11,Math.max(1,Math.floor((w-.113)/pack)));
    const step=(w-.113)/total;
    for(let j=0;j<total;j++){
      const x=(j+.5-.5*total)*step;
      const color=oil[(Math.floor(j/3)+i+n)%oil.length];
      if((j*7+n+i*3)%16===0 && total>4)continue;
      if(paint){
        const pigment=spray[(j+3*i+n)%spray.length];
        const small=i===shelves-1;
        can(f,x,d*.184,y,small?.05:.082,small?.155:.217,pigment,small);
        if(small)can(f,x,-d*.18,y,.049,.211,spray[(j+1+n)%spray.length],true);
        box(x,d*.5+.016,.097,.006,.036,y-.042,pigment);
      }else if(type===1)jug(f,x,d*.24,y,.281,color);
      else if(type===0){
        box(x,.02,.284,.197,.18,y,black,4);
        box(x,.02,.297,.204,.022,y+.175,color,11);
        for(const s of [-1,1])f.lathe(x+.106*s,.064,[[y+.19,.016],[y+.219,.017]],s>0?rust:silver,5,6);
        f.print(x,.12,y+.01,.206,.161,7);
      }else{
        const width=step-.014,size=.173+(i%2)*.037;
        box(x,.025,width,.247,size,y,color,0);
        box(x,.025,width+.007,.251,.037,y+size,color,11);
        f.print(x,.151,y+.008,width*.8,size-.012,type===2?1:5);
        for(let k=0;k<3;k++)box(x+width*.45,.151,.01,.003,.008,y+.089+.022*k,ivory);
      }
      if(!paint && j%2===0){
        box(x,d/2+.014,.128,.004,.038,y-.042,ivory);
        box(x+.024,d/2+.018,.052,.003,.015,y-.03,rust);
      }
    }
  }
}

function cabinet(f,width,depth,h,color,seed){
  const {box}=f;
  box(0,0,width,depth,h-.114,.084,color,5);
  box(0,0,width+.007,depth+.006,.044,h-.044,black,4);
  const count=Math.max(1,Math.round(width/1.145)),gap=width/count;
  for(let i=0;i<count;i++){
    const x=(i+.5-count*.5)*gap;
    const n=h<1?6:9;
    for(let j=0;j<n;j++){
      const step=(h-.177)/(n+1),y=.118+(j===0?0:j+1)*step;
      const tall=step*(j===0?2:1)-.013;
      box(x,depth*.5,gap-.026,.023,tall,y,j===1 && seed%4===2?steel:color,11);
      box(x,depth*.5+.019,gap-.091,.026,.021,y+tall-.029,silver,5);
      box(x,depth*.5+.02,gap-.091,.018,.012,y+tall-.045,black,4);
      if(j===0 || (j+seed)%4===0)box(x+gap*.307,depth*.5+.014,.119,.006,.043,y+.023,ivory);
    }
    for(const u of [-1,1])for(const v of [-1,1]){
      const a=x+u*(gap*.5-.095);
      f.rod([a,v*depth*.373-.024,.063],[a,v*depth*.373+.024,.063],.062,black,4,.062,8);
    }
  }
}

// Air station, including the return loop, gauge, fan housing and frame.
function winding(m,t,finish){
  const {box,rod,lathe,width:w,depth:d}=fixtureFrame(m,t);
  const tank=Math.min(w-.127,1.232),blue=finish.second;
  rod([-tank*.416,0,.281],[tank*.416,0,.281],.211,blue,11,.211,13);
  for(const s of [-1,1]){
    const x=s*tank;
    rod([x*.416,0,.281],[x*.461,0,.281],.211,blue,11,.186,13);
    rod([x*.461,0,.281],[x*.483,0,.281],.186,blue,11,.107,13);
    rod([x*.482,0,.281],[x*.49,0,.281],.108,blue,11,.031,13);
    box(x*.296,0,.066,d*.84,.084,.017,black,4);
    box(x*.259,0,.027,.159,.053,.463,steel,5);
  }
  box(0,0,tank*.71,d*.689,.027,.509,steel,5);
  box(tank*.124,0,tank*.391,.244,.197,.536,black,4);
  for(let k=0;k<6;k++)box(tank*.124,.12,tank*.278,.013,.012,.549+k*.03,steel,5);
  rod([-tank*.189,0,.689],[-tank*.189,.167,.689],.156,steel,5,.157,11);
  rod([-tank*.189,.16,.689],[-tank*.189,.181,.689],.145,black,4,.145,11);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/6;
    const x=Math.cos(a)*.144,y=Math.sin(a)*.144;
    rod([-tank*.189+x,.186,.689+y],[-tank*.189-x,.186,.689-y],.006,silver);
  }
  rod([0,-.154,.471],[0,-.154,1.475],.021,steel);
  rod([0,-.154,1.406],[0,.047,1.406],.072,silver,5,.074,12);
  rod([0,.049,1.406],[0,.056,1.406],.062,ivory,0,.062,13);
  rod([-.021,.059,1.38],[.034,.059,1.444],.004,black);
  const turns=4,steps=turns*18;
  const coil=i=>{
    const theta=i*turns*2*Math.PI/steps,r=.294+.016*Math.sin(.27*i);
    return [r*Math.sin(theta),.027+.13*i/steps,1.244+r*Math.cos(theta)];
  };
  for(let i=0;i<steps;i++)rod(coil(i),coil(i+1),.015,finish.accent,11,.015,5);
  rod(coil(steps),[.344,.146,1.304],.015,finish.accent,11);
  rod([.344,.146,1.304],[.309,.179,.84],.015,finish.accent,11);
  lathe(.309,.179,[[.762,.021],[.843,.023]],silver,5,7);
}

function pegwall(m,t,finish){
  const {box,rod,width:w}=fixtureFrame(m,t),y=t.y,h=t.h;
  box(0,0,w,.061,h,y,0x383d3c,5);
  for(const j of [-1,1]){
    box(j*(w*.5-.019),.03,.038,.087,h,y,steel,5);
    box(0,.045,w,.098,.054,y+.5*h+j*(.5*h-.027),finish.second,5);
  }
  for(let i=0;i<8;i++)box(0,.037,w-.128,.01,.013,y+.119+.128*i,black,4);
  box(0,.057,w-.167,.06,.027,y+1.041,silver,5);
  box(0,.098,w-.193,.035,.012,y+1.036,0xfff9c9,7);
  // A graduated set of spanners and color coded hand drivers.
  const n=Math.max(4,Math.floor(w/.237));
  for(let i=0;i<n;i++){
    const x=-w*.5+.124+i*.095,base=y+.914;
    const r=.024+i*.0024,l=.218+.037*i;
    rod([x,.071,base-.034],[x,.071,base-l],.013+i*.0006,silver,5);
    const ring=k=>[x+Math.cos(k)*r,.071,base+Math.sin(k)*r];
    for(let j=0;j<6;j++)rod(ring(.926+j*.879),ring(.926+(j+1)*.879),.009,silver,5,.009,5);
    rod([x,.061,base-l],[x,.084,base-l],r*.744,steel,5,r*.744,7);
    rod([x,.084,base-l],[x,.088,base-l],r*.426,black,4,r*.426,7);
    const b=w*.5-.109-i*.085;
    rod([b,.066,base-.112],[b,.066,base-.349-(i%4)*.034],.006,silver);
    rod([b,.066,base],[b,.066,base-.123],.028,i%2?rust:amber,4,.022,8);
    rod([b,.066,base-.128],[b,.066,base-.154],.024,steel);
  }
  for(let i=0;i<Math.floor(w/.248);i++){
    const x=-w/2+.147+i*.241;
    box(x,.098,.219,.153,.123,y+.123,oil[(i+2)%oil.length]);
    box(x,.17,.207,.023,.033,y+.156,ivory);
    box(x,.099,.199,.129,.012,y+.243,black);
  }
}

export function garageDetails(m,room){
  const {width:w,depth:d,finish:f}=room;
  for(const s of [-1,1]){
    const a=s*(w*.5-.426);
    m.rod([a,.103,2.931],[a,d-.06,2.931],s<0?.106:.055,steel,5,s<0?.106:.055,10);
    m.rod([a+s*.217,.053,2.961],[a+s*.217,d-.06,2.961],.034,s<0?rust:amber);
    for(let j=.46;j<d-.3;j+=1.32){
      m.rod([a,j,2.931],[a,j+.056,2.931],s<0?.119:.067,silver,5,s<0?.119:.067,10);
      m.box(a,j,.027,.018,.191,2.909,silver,5);
    }
    const x=s*(w*.5-.104);
    m.rod([x,d-.088,.11],[x,d-.088,3],.035,steel);
    m.box(x,d-.081,.142,.157,.31,1.342,steel,5);
  }
  if(f.bay){
    const z=f.bay.b,dir=f.bay.more.wall,x=f.bay.a+dir*1.306;
    m.rod([x,z,2.716],[x,z,2.981],.031,black,4);
    m.rod([x,z,2.956],[dir*(w*.5-.274),z,2.956],.027,black,4);
  }
  for(let b=1.5;b<room.depth-.412;b+=3){
    m.box(0,b,w,.093,.162,2.883,steel,5);
    for(const a of [-w*.24,w*.24]){
      m.box(a,b,.256,1.532,.037,2.844,ivory,5);
      for(const s of [-1,1])m.rod([a+s*.047,b-.737,2.818],[a+s*.047,b+.737,2.818],.023,0xeeffff,7);
    }
  }
}

export function garageFixture(m,t,room){
  if(t.shape==='servicePost')return true; // drawn together with the lift
  if(t.shape==='serviceBay')serviceBay(m,t,room);
  else if(t.shape==='tyreDisplay')wheels(m,t);
  else if(t.shape==='drawerUnit'||t.shape==='toolChest'){
    const f=fixtureFrame(m,t);
    cabinet(f,f.width,f.depth,t.h,t.color,t.more.seed);
    if(t.shape==='toolChest'){
      for(let i=0;i<3;i++)can(f,-f.width*.5+.13+i*.118,.11,t.h,.047,.164+.049*(i%2),oil[i],true);
      f.box(f.width*.5-.287,.106,.299,.198,.014,t.h,0x884731,1);
      f.box(f.width*.5-.287,.106,.265,.178,.007,t.h+.015,ivory);
    }
  }
  else if(t.shape==='sprayStock'||t.shape==='partsRack')stores(m,t);
  else if(t.shape==='winding')winding(m,t,room.finish);
  else if(t.shape==='pegboard')pegwall(m,t,room.finish);
  else return false;
  return true;
}
