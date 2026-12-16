import {ice,drinkingStraw as straw} from './iced-drinks.js';
import {takeawayHot,takeawayLid} from './takeaway-cups.js';
import {packedDrink,strawAxis,tumblerProfile,glassFloor,glassWall,milkStraw} from './drink-profile.js';
// Drinks: the vessel, what is in it and how much is left.
import { blob,lathe,puck,tube,sheet,brick,circle,TAU,fbm,sn,smooth,mottle,toward,spots,volumeHeight } from './food-kit.js';
import { sodaCan } from './food-packaging.js';
import {crema,chilledGlass,milkSwirl} from './food-relief.js';
import { CHINA,PAPER,FOIL } from './food-ware.js';

const GLASS=0xdcecea;
/**
 * A vessel turned from its outer profile, bottom to rim. Returns how wide it is
 * inside at a height, so that it can be filled.
 */
function vessel(k,profile,{wall=.14,floor=.5,color=CHINA,opacity=1,gloss=.7,paint=null,seg=28,chilled=false}={}){
  const top=profile.at(-1),base=profile[0][1]+floor,inner=[];
  // Continue the slope to the floor. Dropping the last ring vertically
  // exposes the inside wall through the foot of a tapered glass.
  for(let i=profile.length-1;i>0;i--){
    const [r,y]=profile[i],[r0,y0]=profile[i-1];
    inner.push([Math.max(.05,r-wall),y]);
    if(y0<=base){
      const u=(base-y0)/(y-y0);
      inner.push([Math.max(.05,r0+u*(r-r0)-wall),base],[0,base]);
      break;
    }
  }
  const [r,y]=top;
  const rim=chilled?[[r+.037,y+.037],[r-wall*.5,y+.091],[r-wall-.021,y+.04]]:[[r-wall*.5,y+wall*.4]];
  k.ware(lathe([[0,profile[0][1]],...profile,...rim,...inner],seg),{color,opacity,gloss,paint,shade:opacity===1,relief:chilled?chilledGlass:0});
  const width=y=>{
    if(y<=base)return inner.at(-2)[0];
    for(let i=1;i<inner.length-1;i++){
      const [r0,y0]=inner[i-1],[r1,y1]=inner[i];
      if(y<=y0 && y>=y1)return y0===y1?r1:r1+(r0-r1)*(y-y1)/(y0-y1);
    }
    return inner[0][0];
  };
  return {width,floor:base,top:y,r,chilled};
}
/** Decrease the volume while leaving the vessel and its rim in place. */
function pour(k,v,share,color,{gloss=.85,paint=null,headroom=.9,relief=0}={}){
  if(k.amount<=0)return v.floor;
  const base=v.lift||0;
  const full=v.floor+(base+(v.top-base)*headroom-v.floor)*share;
  const y=volumeHeight(v.floor,full,v.width,k.amount),rings=[[0,v.floor+.02]];
  for(let i=0;i<=6;i++){const h=v.floor+.02+(y-v.floor-.02)*i/6;rings.push([v.width(h)*(v.chilled?.992:.93),h]);}
  const r=rings.at(-1)[0];
  if(relief===crema){
    const lip=v.width(y);
    rings.push([lip,y+.094],[lip*.985,y+.062],[lip*.96,y+.042],[lip*.92,y+.025],
      [lip*.86,y+.023],[lip*.81,y+.022]);
  }else{
    const lip=v.width(y);
    rings.push([lip,y],[v.width(y+.046),y+.046],[lip*.965,y+.02]);
  }
  rings.push([r*.6,y+.02],[r*.3,y+.02],[0,y+.02]);
  k.add(lathe(rings,32),{color,gloss,relief,paint,whole:true,cast:false});
  return y+.02;
}
function wheel(k,v,color,flesh){
  const r=1.9,x=v.r-.2,y=v.top+.2;
  k.add(lathe([[0,-.14],[r,-.14],[r,.14],[0,.14]],18),{at:[x,y,0],rot:[0,0,Math.PI/2-.2],color:flesh,gloss:.65,paint:[toward(color,(P,N,L)=>smooth(r*.8,r*.92,Math.hypot(L.x,L.z))),toward(0xffffff,(P,N,L)=>.3*smooth(.6,.9,Math.abs(Math.sin(Math.atan2(L.z,L.x)*4))))],whole:true,cast:false});
}
function foam(k,v,y,color=0xf4ead2,h=.9){
  h*=Math.sqrt(k.amount);
  const base=v.lift||0,level=y-base,r=v.width(y)*.97;
  k.add(lathe([[0,level-.05],[r,level-.05],[v.width(y+h)*.97,level+h*.8],
    [r*.7,level+h],[r*.35,level+h*1.05],[0,level+h*1.05]],24,{bump:.03,freq:1.4}),{
    at:[0,base,0],color,gloss:.35,paint:mottle(.05,2.4),whole:true,cast:false
  });
}
function stem(k,{foot=3.4,h=7,r=.32,opacity=.3}={}){
  k.ware(lathe([[0,0],[foot,0],[foot,.15],[r*2,.5],[r,1.2],[r,h],[0,h]],24),{color:GLASS,opacity,gloss:.9,shade:false});
}
const mint=(k,x,y,z,n=4)=>{for(let i=0;i<n;i++)k.add(sheet((u,v)=>[(u-.5)*1.9,.25*Math.sin(u*3.1),(v-.5)*1.1*Math.sin(Math.PI*(.12+.76*u))],4,2),{at:[x+k.rand(-.6,.6),y+k.rand(.3),z+k.rand(-.6,.6)],rot:[k.rand(-.6,.6),k.rand(TAU),k.rand(-.6,.6)],color:0x4f9a3a,gloss:.4,whole:true,cast:false});};

// ---- vessels --------------------------------------------------------------------
// The wall is turned in bands so that the print on it has edges to keep to.
const paperCup=(k,{color=PAPER,band=null,bandColor=0x2f5aa8,h=10.6,r=4.15}={})=>vessel(k,[[r*.7,0],[r*.72,.3],...[.1,.13,.38,.41,.59,.62,.87,.9].map(t=>[r*(.72+.28*t),h*t]),[r,h],[r*1.04,h+.06],[r*1.04,h+.22]],{wall:.1,floor:.5,color,gloss:.25,seg:32,
  paint:band?[toward(bandColor,(P,N,L)=>N.y<.5&&N.x*L.x+N.z*L.z>0?smooth(.1,.13,L.y/h)*smooth(.9,.87,L.y/h):0),toward(0xf4f1e8,(P,N,L)=>N.x*L.x+N.z*L.z>0?smooth(.38,.41,L.y/h)*smooth(.62,.59,L.y/h):0)]:null});
function mug(k,{color=CHINA,r=4.1,h=8.6}={}){
  const v=vessel(k,[[r*.86,0],[r*.94,.25],[r,1.4],[r,h]],{wall:.32,floor:.6,color,gloss:.72});
  k.ware(tube([[r*.96,h*.78,0],[r+2.3,h*.72,0],[r+2.7,h*.45,0],[r+2.1,h*.22,0],[r*.96,h*.2,0]],.5,{sides:8,ry:.62,caps:false,steps:16}),{color,gloss:.72});
  return v;
}
// A pour through the centre draws a fine stem between the waves of milk.
// Keep the microfoam on the liquid surface, below the edge of the cup.
function rosetta(k,v,y,matcha){
  const r=v.width(y)*.91;
  const coat={color:matcha?0xfaf8e3:0xfff6ed,relief:crema,gloss:.45,paint:mottle(.065,3.6),whole:true,cast:false};
  const stroke=(path,lift=.032,n=15)=>k.add(sheet((u,t)=>{
    const [x,z]=path(u,t-.5);
    return [r*x,y+lift+.021*Math.sin(Math.PI*t),-r*z];
  },n,3),coat);
  for(const s of [-1,1]){
    // Swing the jug to either side. The first waves are thin and long,
    // with a final, heavier pour inside. Keep the edge slightly uneven.
    for(let i=0;i<4;i++)stroke((u,t)=>{
      const f=u*(1.78-.16*i+.061*s);
      const width=[.787,.726,.669,.546][i],rise=[.754,.76,.714,.479][i];
      const mid=Math.sin(Math.PI*u);
      const b=(.016+.034*i)*(.4+.86*mid)+.013+.048*(1-u)**2*i;
      const z=[-.724,-.682,-.606,-.392][i]+rise*(1-Math.cos(f))-b*t*Math.cos(f);
      const x=width*Math.sin(f)+t*b*Math.sin(f);
      return [s*(x-.084*u**3+.009*Math.sin(12*u+i))+.014*Math.sin(8*z),z+.016*s*mid];
    },.028+i*.014);
    // Pinch the upper leaf at its tip and pull the spout through it.
    stroke((u,t)=>{
      const bow=Math.pow(Math.sin(Math.PI*u),.68);
      const x=.288*u+.075*bow+.211*t*bow;
      return [s*x-.023,.018+.376*u+.035*s*bow-.149*t*bow];
    },.087);
    stroke((u,t)=>{
      const bow=Math.pow(Math.sin(Math.PI*u),.72);
      const w=.012+.196*bow;
      return [s*(.114*bow+t*w)+.026*u-.015,.376+.267*u+.021*s*bow+.159*t*bow+.04*bow];
    },.095);
  }
  stroke((u,t)=>[.014*Math.sin(u*4.1)-.021+.065*t*Math.pow(Math.sin(Math.PI*u),.8),.52-1.23*u],.131);
}

function milkFoam(k,matcha=false){
  const v=mug(k,matcha?{r:4.3,h:7.6,color:0xd9d2c4}:{r:4.4,h:8});
  const y=pour(k,v,1,matcha?0x79944d:0xab6c3b,{relief:crema,gloss:.493,paint:[
    toward(matcha?0xbad586:0xda9458,(P,N,L)=>N.y>.4?
      .65*smooth(3.723,2.35,Math.hypot(L.x,L.z)+.89*sn(3*L.z,L.x,1)):0),
    toward(matcha?0x6d8231:0x753815,(P,N,L)=>smooth(3.65,4.23,Math.hypot(L.x,L.z))),
    mottle(.249,2.86)]});
  if(k.amount===1)rosetta(k,v,y,matcha);
  else if(k.amount>0)foam(k,v,y,matcha?0xc5d799:0xe6d2b0,.1);
}

// The milk sits above the coffee in a shallow dome. At its edge
// espresso breaks through in a hazel ring. Cast the dome into the
// kitchen height field before sifting cocoa onto it.
function coffeeHead(k,v,y,milk){
  if(!k.amount)return;
  const r=v.width(y)*.973,h=(milk?.58:.089)*Math.sqrt(k.amount);
  const bands=[[0,-.025],[r,-.025],[r,.039]];
  for(const t of [.974,.933,.901,.876,.835,.788,.671,.593,.431,.331,.216,.107,0])
    bands.push([r*t,.039+h*(1-t**4)]);
  k.add(lathe(bands,36,{bump:.014,freq:.66}),{
    at:[0,y,0],color:milk?0xffeed6:0xbf7035,gloss:milk?.42:.55,relief:crema,whole:true,
    paint:[
      toward(milk?0xce8344:0xeab675,(P,N,L)=>{
        const a=Math.atan2(L.z,L.x),d=Math.hypot(L.x,L.z)/r;
        const ring=d+.035*Math.sin(a*3.3+d*17)+.068*sn(L.x*1.43,L.z*.85,2);
        return milk?smooth(.718,.9,ring):.27+.67*sn(L.x*.74,Math.sin(6*d+a)*.6,L.z);
      }),
      toward(milk?0x793810:0x562411,(P,N,L)=>.79*smooth(.854,1.013,
        Math.hypot(L.x,L.z)/r+.084*sn(L.z*2.3,L.x*1.81,1))),
      mottle(milk?.124:.272,2.74)
    ]
  });
  if(milk){
    const cocoa={color:[0x542915,0x8b4824,0x995122,0x63331a],onFood:y+.022,flat:true,lift:.028};
    k.sprinkle('fleck',Math.round(45*k.amount),{...cocoa,r:r*.68,size:.114});
    for(const x of [-1.06,.02,1.08])
      k.sprinkle('fleck',Math.round(21*k.amount),{...cocoa,x,z:x*.51,r:1.04,bias:1.26,size:.162});
  }
}

// A foot ring sits flat in the well. The bump and the pin line on
// the upturned rim repeat the coloured slip just below the cup lip.
function saucer(k,r,color,ink){
  const profile=[[0,.07],[r*.36,.07],[r*.39,0],[r*.43,0],[r*.45,.09],
    [r*.51,.13],[r*.61,.24],[r*.75,.46],[r*.96,.84],[r,.94],
    [r,1.03],[r*.987,1.09],[r*.954,1.09],[r*.947,1.08],[r*.915,1.03],
    [r*.909,1.02],[r*.7,.68],[r*.54,.467],[r*.5,.44],[r*.47,.31],[r*.44,.3],[0,.3]];
  k.ware(lathe(profile,36),{color,gloss:.76,cast:false,paint:[
    toward(ink,(P,N,L)=>L.y>1.025 && L.y<1.085?1:0),
    mottle(.032,3.72)
  ]});
  k.resting=k.parts[0].count;
}

function demitasse(k,{r=3.1,h=5.2,tea=false}={}){
  const color=tea?0xeee4ce:0xede9e0,ink=tea?0x35547e:r>3.5?0x28554f:0x88351f;
  // The cup uses an explicit 3 mm base offset. The saucer does
  // not contribute to the height field or it would add that twice.
  if(!k.inHand)saucer(k,tea?7:r*1.65,color,ink);
  const foot=r*(tea?.52:.595);
  const rim=tea?1.25*r:r;
  const profile=[[foot*.93,0],[foot,.05],[foot,.198],[foot*1.05,.28],
    [r*(tea?.75:.83),h*.21],[r*(tea?.884:.928),h*.368],[r*(tea?1:.97),h*.536]];
  for(const t of [.763,.807,.818,.863,.874,.9,.91,.922,.933,.98,1]){
    const radius=tea?rim*(.58+.42*t):rim*(.955+.045*t);
    profile.push([radius,h*t]);
  }
  let v;
  k.at(0,0,0,()=>{
    v=vessel(k,profile,{wall:.256,floor:.55,color,gloss:.78,seg:36,paint:[
      toward(ink,(P,N,L)=>{
        if(N.x*L.x+N.z*L.z<0)return 0;
        const t=L.y/h;
        return (t>.81 && t<.87) || (t>.903 && t<.93)?1:0;
      }),mottle(.031,3.4)
    ]});
    k.ware(tube([[r*.88,h*.75,0],[r+1.5,h*.7,0],[r+1.7,h*.42,0],[r*.788,h*.25,0]],
      .31,{sides:12,ry:.4,caps:false,steps:21}),{color,gloss:.76});
  },{y:k.inHand?0:.3});
  if(k.inHand)return v;
  return {...v,floor:v.floor+.3,top:v.top+.3,width:y=>v.width(y-.3),lift:.3};
}
const yunomi=(k,{r=3.6,h=7.4,color=0x4a5a52}={})=>vessel(k,[[r*.6,0],[r*.66,.4],[r*.95,1.6],[r,h]],{wall:.3,floor:.7,color,gloss:.6,paint:[mottle(.12,1.2),toward(0xe9e2d0,(P,N,L)=>N.x*L.x+N.z*L.z<0||(N.y>.5&&L.y<h*.5)?1:0)]});
const glassOf=(k,profile,o={})=>vessel(k,profile,{wall:glassWall,floor:glassFloor,color:GLASS,opacity:.13,gloss:.95,seg:32,...o});
const SHAPES={
  tumbler:tumblerProfile,highball:[[3.1,0],[3.2,.2],[3.35,14]],rocks:[[3.6,0],[3.7,.2],[4.1,8.6]],
  pint:[[3,0],[3.1,.25],[3.5,7],[4.3,12],[4.3,15]],shot:[[1.9,0],[2,.2],[2.5,5.6]],shake:[[2.6,0],[2.9,.3],[3.3,4],[4.3,13],[4.6,16]],
  martini:[[.4,7],[5.6,11.6]],coupe:[[.4,7],[3.2,7.6],[4.8,9.4],[5.1,11.2]],wine:[[.4,8],[3,8.6],[4,11.5],[3.5,16]],flute:[[.4,8],[1.9,9.5],[2.6,14],[2.3,20]],
  margarita:[[.4,8],[2.2,8.6],[2.6,10.4],[5.6,11.6],[6,13.2]],
};
function bottle(k,{r=3,h=22,neck=.36,shoulder=.62,color=0x5a3a1a,opacity=.72,label=null,cap=0xd9d2c0,liquid=null}={}){
  const profile=[[r*.9,0],[r,.5],[r,h*shoulder],[r*.85,h*(shoulder+.07)],[r*neck*1.1,h*.82],[r*neck,h*.86],[r*neck,h*.97],[r*neck*1.15,h]];
  if(liquid!==null && k.amount>0){
    const width=y=>r*(.93-.23*smooth(h*shoulder,h*(shoulder+.08),y));
    const top=volumeHeight(.5,h*(shoulder+.08),width,k.amount);
    k.add(lathe([[0,.5],[width(.5),.5],...(top>h*shoulder?[[width(h*shoulder),h*shoulder]]:[]),[width(top),top],[0,top]],24),
      {color:liquid,gloss:.8,whole:true,cast:false});
  }
  k.ware(lathe([[0,0],...profile,[r*neck*.8,h],[r*neck*.8,h*.9]],28),{color,opacity,gloss:.95,shade:false});
  if(label!==null)k.ware(lathe([[r*1.012,h*.22],[r*1.012,h*.52]],28),{color:label,gloss:.3,cast:false});
  if(!k.inHand && cap!==null && k.amount===1)k.ware(lathe([[0,h],[r*neck*1.25,h],[r*neck*1.25,h+.6],[0,h+.65]],16),{color:cap,gloss:.6});
}
/** A counter soda, using the same can as the Borough Cola on the shelf. */
export function can(k,x=0,z=0){
  k.at(x,z,.14,()=>sodaCan(k));
}

function overMilk(k,id,color,paint,strawColor){
  const v=glassOf(k,SHAPES.tumbler,{chilled:true});
  const y=pour(k,v,1,color,{relief:milkSwirl,paint});
  ice(k,v,y,4,strawAxis(v,milkStraw.lean));
  straw(k,v,{...milkStraw,color:strawColor});
  if(k.takeaway)takeawayLid(k,id,v,milkStraw);
}
const coffee=0x3a2114,cola=0x3a1c12,beer=0xd79a2e;
const toGoColours={
  'iced-tea':0xa8561e,soda:cola,lemonade:0xf0e08a,jamaica:0x9a1f3a,sorrel:0x8a1a2e,horchata:0xeadfc4,
  'morir-sonando':0xf6b86a,smoothie:0xd96a8a,'protein-shake':0xd9c4a0,lassi:0xf3b03a,shake:0xf0d9b8,
  'orange-juice':0xf29a1f,'green-juice':0x6e9a3a,'carrot-juice':0xe86a1a,'egg-cream':0x8a5a3a
};
function packedCold(k,id,pack){
  const v=glassOf(k,SHAPES.tumbler,{chilled:true});
  const y=pour(k,v,1,toGoColours[id],{gloss:.67,paint:mottle(.052,1.5)});
  if(pack.iced)ice(k,v,y,id==='soda'||id==='lemonade'||id==='jamaica'?4:3,strawAxis(v,pack.lean));
  straw(k,v,pack);
  takeawayLid(k,id,v,pack);
}
const recipes={
  coffee:k=>pour(k,paperCup(k,{band:'key'}),1,coffee),
  espresso:k=>{const v=demitasse(k);const y=pour(k,v,1,0x2e170c);coffeeHead(k,v,y,false);},
  latte:k=>milkFoam(k),
  cappuccino:k=>{const v=demitasse(k,{r:4,h:6});const y=pour(k,v,.85,0xb98a5e);coffeeHead(k,v,y,true);},
  matcha:k=>milkFoam(k,true),
  'hot-chocolate':k=>{const v=mug(k,{color:0xb23a2a});const y=pour(k,v,1,0x5a3220);if(k.level===2){for(let i=0;i<5;i++){const a=i*1.3;k.add(brick(1.2,.9,1.2,.35,{n:10}),{at:[Math.cos(a)*1.7,y-.3,Math.sin(a)*1.7],rot:[0,a,0],color:0xfbf7f0,gloss:.3,whole:true,cast:false});}}},
  tea:k=>{const v=demitasse(k,{tea:true,r:3.4,h:5.4});pour(k,v,1,0xb5662a,{gloss:.9});if(k.level===2)wheel(k,{r:v.r+.4,top:v.top},0xe9c63a,0xf3e08a);},
  'hk-milk-tea':k=>{
    const v=demitasse(k,{tea:true,r:4,h:6.3});
    const y=pour(k,v,1,0xb56831,{gloss:.86,paint:mottle(.045,1.9)});
    if(k.amount)foam(k,v,y,0xd69961,.16);
  },
  chai:k=>{const v=glassOf(k,[[2.6,0],[2.7,.2],[3.3,8.4]]);const y=pour(k,v,1,0xc69462);if(k.level)foam(k,v,y,0xe9d2ae,.15);},
  'green-tea':k=>pour(k,yunomi(k),1,0xa9b24e,{gloss:.9}),
  'barley-tea':k=>pour(k,yunomi(k,{color:0x7a5a3a}),1,0xa86a2a,{gloss:.9}),
  'iced-coffee':k=>overMilk(k,'iced-coffee',0x6e4028,toward(0xc9a27a,(P,N,L)=>
    .5*smooth(2,9,L.y)*(.5+.5*sn(L.x*.5,L.y*.3,L.z*.5))),0x2f8a4a),
  soda:k=>{const v=glassOf(k,SHAPES.tumbler,{chilled:true});const y=pour(k,v,1,cola);ice(k,v,y);straw(k,v,{color:0xf1ece4,stripe:0xc9382c});},
  'soda-can':k=>can(k),
  lemonade:k=>{const v=glassOf(k,SHAPES.tumbler,{chilled:true});const y=pour(k,v,1,0xf0e08a);ice(k,v,y);if(k.level===2)wheel(k,v,0xe9c63a,0xf6eaa0);straw(k,v);},
  'iced-tea':k=>{const v=glassOf(k,SHAPES.highball,{chilled:true});const y=pour(k,v,1,0xa8561e);ice(k,v,y,3);if(k.level===2)wheel(k,v,0xe9c63a,0xf6eaa0);straw(k,v);},
  'thai-tea':k=>overMilk(k,'thai-tea',0xe08a3a,toward(0xf3d9b0,(P,N,L)=>.8*smooth(8,12,L.y))),
  horchata:k=>{const v=glassOf(k,SHAPES.tumbler,{chilled:true});const y=pour(k,v,1,0xeadfc4);const stick=[[-1,y-2,.6],[1.6,v.top+3,.2]];ice(k,v,y,3,stick);if(k.level===2){k.sprinkle('fleck',18,{r:3,color:[0x8a5a2e],size:.3,onFood:y-.5,flat:true});k.ware(tube(stick,.28,{sides:6,curve:false}),{color:0x8a5a2e,gloss:.2});}},
  'morir-sonando':k=>{const v=glassOf(k,SHAPES.tumbler,{chilled:true});const y=pour(k,v,1,0xf6b86a);ice(k,v,y,3);straw(k,v);},
  jamaica:k=>{const v=glassOf(k,SHAPES.tumbler,{chilled:true});const y=pour(k,v,1,0x9a1f3a);ice(k,v,y);straw(k,v);},
  sorrel:k=>{const v=glassOf(k,SHAPES.highball,{chilled:true});const y=pour(k,v,1,0x8a1a2e);ice(k,v,y,3,null);},
  boba:k=>{
    const v=glassOf(k,SHAPES.tumbler);
    pour(k,v,1,0xd9b488,{paint:toward(0x713219,(p,n,l)=>.55*smooth(6,0,l.y))});
    if(k.level)for(let i=0;i<34;i++){
      const a=i*2.4,d=2.99-.16*(i%3);
      // Dark translucent tapioca at the outside edge, visible through the milk.
      k.add(blob({r:.493,detail:1,bump:.038}),{at:[Math.cos(a)*d,1+(i%4)*.81,Math.sin(a)*d],
        color:0x331b17,gloss:.82,whole:true,cast:false});
    }
    if(!k.filling){
      k.ware(lathe([[0,13.07],[4.61,13.07],[4.61,13.22],[0,13.22]],28),{color:0xffe4ae,gloss:.81});
      straw(k,v,{color:0xf36d7b,r:.53,lean:.42});
    }
  },
  'orange-juice':k=>pour(k,glassOf(k,SHAPES.highball),1,0xf29a1f,{paint:mottle(.06,1.5)}),
  'carrot-juice':k=>pour(k,glassOf(k,SHAPES.highball),1,0xe86a1a),
  'green-juice':k=>pour(k,glassOf(k,SHAPES.highball),1,0x6e9a3a,{paint:mottle(.1,1.2)}),
  wheatgrass:k=>pour(k,glassOf(k,SHAPES.shot),1,0x3f8a2a),
  smoothie:k=>{const v=glassOf(k,SHAPES.tumbler);const y=pour(k,v,1,0xd96a8a,{gloss:.5,paint:mottle(.06,1)});if(k.level===2)k.add(blob({r:[1.1,1.2,1.1],bump:.1,detail:1}),{at:[1,y+.7,-.6],color:0xc92a3a,gloss:.5,whole:true,paint:spots(0xf3e08a,.2,5,1)});straw(k,v,{r:.42,lean:.42});},
  lassi:k=>{const v=glassOf(k,SHAPES.highball);const y=pour(k,v,1,0xf3b03a,{gloss:.5});if(k.level===2)k.sprinkle('fleck',10,{r:2.2,color:[0x6e9a3a,0xd96a2a],size:.36,onFood:y-.3,flat:true});straw(k,v,{r:.4});},
  'protein-shake':k=>{const v=glassOf(k,SHAPES.tumbler);const y=pour(k,v,1,0xd9c4a0,{gloss:.5});if(k.level)foam(k,v,y,0xefe2c8,.3);straw(k,v,{r:.42,color:0x2a2a2a});},
  shake:k=>{const v=glassOf(k,SHAPES.shake);const y=pour(k,v,1,0xf0d9b8,{gloss:.5});
    if(k.level===2){const pts=[];for(let i=0;i<=30;i++){const t=i/30,a=t*2.6*TAU,r=3.6*(1-t*.9);pts.push([Math.cos(a)*r,y+.5+t*3.2,Math.sin(a)*r]);}
      k.add(tube(pts,1,{sides:8,curve:false,taper:t=>1-.6*t,section:a=>1+.15*Math.cos(a*TAU*4)}),{color:0xfbf7ee,gloss:.4,whole:true,cast:false});
      k.add(blob({r:.85,detail:1,bump:0}),{at:[0,y+4.6,0],color:0xb01f2c,gloss:.8,whole:true});}
    straw(k,v,{stripe:0xc9382c,r:.36});},
  'egg-cream':k=>{const v=glassOf(k,SHAPES.pint);const y=pour(k,v,.86,0x8a5a3a,{paint:toward(0xd9c2a0,(P,N,L)=>.7*smooth(4,11,L.y))});if(k.level)foam(k,v,y,0xfaf5ea,1.3);straw(k,v);},
  beer:k=>{const v=glassOf(k,SHAPES.pint);const y=pour(k,v,.9,beer,{gloss:.9});if(k.level)foam(k,v,y,0xfbf3dc,k.level===2?1.3:.5);},
  stout:k=>{const v=glassOf(k,SHAPES.pint);const y=pour(k,v,.9,0x1c100c,{gloss:.9});if(k.level)foam(k,v,y,0xe6d2a8,k.level===2?1.2:.5);},
  'ginger-beer':k=>bottle(k,{r:2.9,h:19,color:0x6e4a22,opacity:.75,label:0xe6c13a,cap:0xb9382c,liquid:0xc99a4a}),
  'soda-bottle':k=>bottle(k,{r:2.8,h:20,color:GLASS,opacity:.25,label:0xd9382c,cap:0xc9c9c9,liquid:cola,shoulder:.55}),
  water:k=>bottle(k,{r:3.1,h:21,color:0xcfe6f0,opacity:.3,label:0x3a7ab8,cap:0x3a7ab8,liquid:0xbfe0ea,shoulder:.68,neck:.42}),
  wine:k=>bottle(k,{r:3.7,h:30,color:0x1f3a22,opacity:.9,label:0xf1ead2,cap:0x7a1f2a,liquid:0x2e0a14,shoulder:.6,neck:.38}),
  soju:k=>bottle(k,{r:3.2,h:21.5,color:0x4f9a5a,opacity:.6,label:0xf1ead2,cap:0x3a8a4a,liquid:0xdcecd8,shoulder:.6}),
  sake:k=>{
    if(!k.inHand){
      k.at(-6.2,-1.6,0,()=>vessel(k,[[2.6,0],[2.9,.4],[3.2,4],[2.6,7.5],[1.5,9.5],[1.4,11],[2,12.4]],{wall:.25,floor:.6,color:0xe9e4d8,gloss:.6,paint:toward(0x3a5a8a,(P,N,L)=>N.y<.6?smooth(.28,.31,L.y/12)*smooth(.4,.37,L.y/12):0)}));
      k.resting=k.parts[0].count;
    }
    const cup=vessel(k,[[1.6,0],[1.8,.3],[2.6,3.6]],{wall:.2,floor:.5,color:0xe9e4d8,gloss:.6});pour(k,cup,1,0xf1f0e2,{gloss:.95});
  },
  cocktail:k=>{stem(k);const v=glassOf(k,SHAPES.coupe,{floor:.3});const y=pour(k,v,1,0xe8845a,{gloss:.9});if(k.level===2){k.add(lathe([[0,0],[1.4,0],[0,.06]],12),{at:[.6,y+.03,.3],color:0xf29a3a,gloss:.6,whole:true,cast:false});}},
  martini:k=>{stem(k);const v=glassOf(k,SHAPES.martini,{floor:.25});const y=pour(k,v,1,0xe9ecd8,{gloss:.95});
    if(k.level){k.ware(tube([[-3.4,y+.6,-.4],[3.6,y+2.2,.5]],.07,{sides:4,curve:false}),{color:0xd9c08a,gloss:.4});for(const t of [.42,.56])k.add(blob({r:[.62,.52,.52],detail:1,bump:0}),{at:[-3.4+7*t,y+.6+1.6*t,-.4+.9*t],color:0x7a8a3a,gloss:.6,whole:true});}},
  margarita:k=>{stem(k,{h:8});const v=glassOf(k,SHAPES.margarita,{floor:.25});const y=pour(k,v,1,0xd9e08a,{gloss:.7});
    k.ware(lathe([[6,12.9],[6.12,13.2],[6,13.32],[5.84,13.2]],32,{bump:.01,freq:6}),{color:0xfbfbf6,gloss:.2,cast:false});if(k.level)ice(k,v,y,3,null);if(k.level===2)wheel(k,v,0x6f9f2e,0xcfe08a);},
  'old-fashioned':k=>{const v=glassOf(k,SHAPES.rocks,{floor:.9});const y=pour(k,v,.7,0xb9641f,{gloss:.95});
    if(k.level)k.add(brick(3.4,3.4,3.4,.4,{n:12}),{at:[0,Math.max(v.floor,y-2.9),0],rot:[0,.5,0],color:0xe9f1f1,gloss:.95,whole:true,cast:false});
    if(k.level===2)k.add(sheet((u,w)=>[(u-.5)*4.6,.4*Math.sin(u*3.1),(w-.5)*1.1],6,2),{at:[1.6,y+.8,-1.2],rot:[.3,.6,.4],color:0xf08a1f,gloss:.5,whole:true,cast:false});},
  whiskey:k=>pour(k,glassOf(k,SHAPES.rocks,{floor:.9}),.42,0xc0701f,{gloss:.95}),
  'vodka-soda':k=>{const v=glassOf(k,SHAPES.highball,{chilled:true});const y=pour(k,v,1,0xdfeceb,{gloss:.95});ice(k,v,y,3);if(k.level===2)wheel(k,v,0x6f9f2e,0xcfe08a);straw(k,v,{color:0x2a2a2a,r:.2});},
  mojito:k=>{const v=glassOf(k,SHAPES.highball,{chilled:true});const y=pour(k,v,1,0xdcecc4,{gloss:.9,paint:spots(0x4f9a3a,.3,1.1,2)});ice(k,v,y,3);if(k.level===2){mint(k,0,y+.4,0,5);wheel(k,v,0x6f9f2e,0xcfe08a);}straw(k,v,{color:0x2a2a2a,r:.2});},
  'red-wine':k=>{stem(k,{h:8});pour(k,glassOf(k,SHAPES.wine,{floor:.3}),.5,0x5a1220,{gloss:.95});},
  'white-wine':k=>{stem(k,{h:8});pour(k,glassOf(k,SHAPES.wine,{floor:.3}),.5,0xe9dc9a,{gloss:.95});},
  champagne:k=>{stem(k,{h:8,foot:3});const v=glassOf(k,SHAPES.flute,{floor:.3});const y=pour(k,v,.85,0xf0dc9a,{gloss:.95,paint:spots(0xfbf3d0,.2,3,1)});if(k.level===2)foam(k,v,y,0xfbf6e4,.2);},
  shot:k=>{
    if(!k.inHand && k.level){
      k.at(4.2,1,.7,()=>k.add(lathe([[0,-.3],[1.7,-.3],[1.7,.3],[0,.3]],16),{at:[0,1.4,0],rot:[0,0,1.2],color:0xcfe08a,gloss:.6,paint:toward(0x6f9f2e,(P,N,L)=>smooth(1.4,1.6,Math.hypot(L.x,L.z))),whole:true}));
      k.resting=k.parts[0].count;
    }
    pour(k,glassOf(k,SHAPES.shot,{floor:.9}),1,0xe9c46a,{gloss:.95});
  },
};
recipes['boba-open']=k=>{k.filling=true;recipes.boba(k);};
recipes.cup=recipes.coffee;
recipes.mug=k=>pour(k,mug(k),1,coffee);
export const drinkIds=Object.freeze(Object.keys(recipes).filter(id=>id!=='cup'&&id!=='mug'));
/** Build a drink on the bench: an id from `drinkIds`, or the house `cup` or `mug` of coffee. */
export function drink(k,id){
  const make=recipes[id];if(!make)throw Error('Missing drink: '+id);
  k.cut=false;
  const pack=k.takeaway && packedDrink(id);
  if(pack?.paper)return takeawayHot(k,id,pack);
  if(pack && !pack.milk)return packedCold(k,id,pack);
  make(k);
}
