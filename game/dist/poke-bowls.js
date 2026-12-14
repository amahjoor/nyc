import {blob,brick,mottle,sheet,smooth,toward,TAU} from './food-kit.js';
import * as F from './food-parts.js';
import * as W from './food-ware.js';
import {rice} from './food-relief.js';

function poke(k,tuna){
  const bowl=W.bowl(k,9.47,6.11,{color:tuna?0x18716d:0xe6d6b8,inner:0xfff1dc,band:tuna?0xf4c871:0x266978});
  k.cut=false;
  if(!k.level){
    k.sprinkle('grain',37,{r:4.37,color:[0xe3c395,0xf1ede0,0xb69a52],size:.45,ware:true,flat:true});
    return;
  }
  const y=W.fill(k,bowl,.79,0xf4edd3,{gloss:.26,dome:.21,relief:rice,paint:mottle(.13,2)});
  const r=bowl.width(y),share=Math.sqrt(k.amount);
  F.riceGrains(k,0,0,{r:r*.98,short:true,density:1.03,minY:y-.2});
  // Overlapping rows of marinated fish. The diagonal grain follows each
  // cut, independent of the direction the chef drops the piece.
  const pale=tuna?0xd35058:0xffd4ae;
  const grain=toward(pale,(_p,_n,l)=>smooth(.71,.96,Math.sin((l.x+.6*l.y-l.z*.34)*8.12))*(tuna?.12:.63));
  const fish=tuna?[0x9c1d35,0xb62a39,0xb43543]:[0xe96739,0xf48147,0xf69757];
  const die=brick(1.94,1.48,1.78,.31,{n:12,bump:.087,freq:1.5,seed:8});
  for(let j=0;j<Math.ceil(13*k.amount);j++){
    const a=2.4*j,d=.96*Math.sqrt(j)*share;
    k.drop(die,-1.64*share+d*Math.cos(a),.61+d*Math.sin(a),{rot:[k.rand(-.28,.24),k.rand(TAU),k.rand(-.31,.29)],
      lift:-.24,settle:.19,roll:2,color:k.pick(fish),paint:[grain,mottle(.12,1.89)],gloss:.62,whole:true});
  }
  // A fan of sliced avocado, with darker flesh close to the skin.
  for(let i=0;i<Math.ceil(6*share);i++){
    const arc=sheet((u,v)=>{
      const t=(u-.5)*2.24;
      const d=1.8+v*(.77+.55*Math.sin(u*Math.PI));
      return [d*Math.sin(t),.13+.64*v+.06*Math.sin(4*u),d*Math.cos(t)-2];
    },14,4);
    k.drop(arc,.56*(i-2)*share,r*.61,{rot:[.14,-1.2+.062*i,0],color:0xe3dc63,whole:true,gloss:.37,cast:i%3===0,
      paint:[toward(0x6da12c,(_p,_n,l)=>smooth(.19,.67,l.y)),mottle(.12,2)]});
  }
  const bean=blob({detail:1,r:[.61,.4,.43],bump:.043});
  const mango=brick(1.17,1.0,1.36,.15,{n:10});
  for(let i=0;i<Math.ceil((tuna?10:22)*k.amount);i++){
    const a=i*2.4,d=Math.sqrt(i+.5)*(tuna?.916:.58),x=r*.55+d*Math.cos(a),z=d*Math.sin(a);
    k.drop(tuna?mango:bean,x,z,{lift:-.091,settle:.082,roll:2,cast:i<13,rot:[.16,k.rand(TAU),k.rand(-.41,.41)],
      color:k.pick(tuna?[0xffcd25,0xffa317]:[0x7eae14,0x99c22a,0xb3d041]),gloss:.54,whole:true});
  }
  for(let i=0;i<Math.ceil(23*k.amount);i++){
    const [x,z]=k.spot(.73,-r*.59,r*.227);
    const ribbon=sheet((u,v)=>[(u-.5)*3.05,.11+.21*Math.sin(8*u+i)+.18*v,(v-.5)*.45+.18*Math.cos(7*u+i)],7,1);
    k.drop(ribbon,x,z,{color:k.pick(tuna?[0x172719,0x254828]:[0xa13979,0x672049,0xd379a7]),
      whole:true,cast:i<10,rot:[.27,k.rand(-.67,.67),k.rand(-.37,.37)],gloss:.48});
  }
  F.sesame(k,-1.3,.61,46,{r:3.96,color:[0x201616,0xfaf0c6,0xe7c57e]});
  F.scallions(k,-1.73,.3,9,{r:2.69,size:.83});
}
export const pokeBowls={'salmon-poke':k=>poke(k,false),'ahi-poke':k=>poke(k,true)};
