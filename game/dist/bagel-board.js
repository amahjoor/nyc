// The food and the hands use the same cutting-board coordinates.
// +X is the worker's left, +Z is away from the apron.
import {DynamicDrawUsage,Float32BufferAttribute,Mesh} from './vendor/three.module.min.js';
import {roomModel} from './room-model.js';
import {roomPoint} from './room.js';

const local={x:0,z:0,tx:1,tz:0,nx:0,nz:-1};
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t);
const tau=2*Math.PI,cut=.035,cream=0xfff6de,base=.016;
const colors=[0xc87a33,0xd58c44,0xb75f22,0xe4a450,0xeabb78];
const x0=-.021,z0=.002;
function ringPoint(theta,r,h){
  const radius=r*(1+.036*Math.sin(5*theta)+.017*Math.sin(13*theta));
  return [x0+radius*Math.cos(theta),z0+radius*Math.sin(theta),h];
}

// A sandwich stays in the same place between implements. Split the
// baked shell at its equator and across its diameter for the two cuts.
export function bagelBoard(room,y,spot,{action,closing},material){
  const m=roomModel(local,0),parts=[];
  const mark=(part,build)=>{
    part.start=m.mark();build();part.end=m.mark();parts.push(part);
  };
  m.box(0,0,.392,.242,base,0,0xd49a5c,1);
  for(let i=-3;i<=3;i++)m.box(i*.049,0,.0014,.241,.00045,base,0xa2663a,1);
  m.lathe(-.143,.018,[[base,.039],[base+.05,.045],[base+.053,.048],[base+.055,.048],[base+.055,.042],[base+.047,.042]],0xe5e9df,6,24,false);
  m.lathe(-.143,.018,[[base+.041,.042],[base+.048,.042],[base+.051,.027],[base+.044,.002]],cream,8,20);
  m.lathe(-.143,.018,[[base+.014,.043],[base+.027,.044]],0x527da5,6,20,false);
  for(let i=0;i<32;i++){
    const a=i*tau/32+Math.PI/2,b=a+tau/32,c=(a+b)/2;
    const side=Math.sign(Math.cos(c)),across=.5+.5*Math.cos(c);
    const strip=(r,h,R,H,color)=>m.quad(ringPoint(a,r,h),ringPoint(b,r,h),ringPoint(b,R,H),ringPoint(a,R,H),color,8);
    for(const top of [0,1])mark({top,side},()=>{
      for(let k=0;k<7;k++){
        const u=k*Math.PI/7,v=(k+1)*Math.PI/7;
        const h=(top?1:-1)*(.0187+.0012*Math.cos(c*5));
        const paint=k<2||k>5?4:k===2||k===5?3:(3*i+k)%3;
        strip(.035+.021*Math.cos(u),cut+h*Math.sin(u),.035+.021*Math.cos(v),cut+h*Math.sin(v),colors[paint]);
      }
      strip(.014,cut,.056,cut,0xf2ce95);
      if(top){
        const seed=ringPoint(c,.033+.009*Math.sin(i*3),cut+.0186);
        m.rod(seed,[seed[0]+.0023,seed[1]-.001,seed[2]+.0006],.00095,i%6?0xffdb99:0x713b1a,8,.00065,4);
      }
    });
    mark({spread:true,across,side},()=>{
      const h=cut+.0096+.0012*Math.cos(11*c);
      strip(.013,cut,.011,h-.002,cream);
      strip(.011,h-.002,.035,h+.001,cream);
      strip(.035,h+.001,.057,h,cream);
      strip(.057,h,.058,cut,0xf5e4cd);
    });
  }
  const g=m.buildGeometry(),attr=g.attributes.position,data=attr.array,stock=data.slice();
  attr.setUsage(DynamicDrawUsage);
  const mesh=new Mesh(g,material),[x,z]=roomPoint(room,spot.a,spot.b);
  const [fa,fb]=spot.face,across=fa+fb*(room.skew||0);
  const forward=Math.atan2(room.nx*fb-room.tx*across,room.nz*fb-room.tz*across);
  mesh.name='Cookware in use';mesh.frustumCulled=false;
  const state=mesh.userData;state.ware='board';state.shape='cookware';
  state.bagel=(p,heading=forward)=>{
    const split=action==='slice'&&!closing,seal=action==='place';
    const travel=split?ease((p-.685)/.277):seal?1-ease((p-.154)/.642):closing?0:1;
    const made=split?0:action==='spread'?ease((p-.32)/.465):1;
    const half=closing&&!seal?ease((p-.576)/.267)*.009:0;
    const rise=.066*Math.sin(Math.PI*travel)+(closing?.01*(1-travel):0);
    data.set(stock);
    for(const part of parts){
      const grow=part.spread?ease((made-part.across+.04)/.08):1;
      for(let j=part.start;j<part.end;j+=3){
        data[j]+=part.side*half;
        if(part.top){data[j]+=.14*travel;data[j+1]+=rise;}
        if(part.spread){
          if(grow===0){data[j]=x0;data[j+1]=cut;data[j+2]=0;}
          else data[j+1]=cut+(data[j+1]-cut)*grow;
        }
      }
    }
    const cos=Math.cos(heading),sin=Math.sin(heading);
    for(let j=0;j<data.length;j+=3){
      const u=data[j],v=data[j+2];
      data[j]=x+u*cos+v*sin;
      data[j+1]+=y+spot.y;
      data[j+2]=z+v*cos-u*sin;
    }
    attr.needsUpdate=true;
    return {topX:x0+.14*travel,topY:cut+.019+rise,made,half,split,seal};
  };
  state.bagel(0);
  g.setAttribute('normal',new Float32BufferAttribute(new Float32Array(data.length),3));
  return mesh;
}
