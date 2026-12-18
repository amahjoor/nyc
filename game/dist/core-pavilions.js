import {ALLOY,SLATS,wood,trim,iron,chalk} from './core-materials.js';

const silver=0xbfc6c7,seam=0x828e91;

function vault(kit,room){
  const {m,glass,lights,mark}=kit,{depth:d,width:w,ceiling:h}=room;
  const radius=w*1.466;
  const arc=x=>h+Math.sqrt(radius*radius-x*x)-radius;
  const cross=(x,z,rise=0)=>[x,arc(x)+rise,z];
  const lines=[];
  for(let i=0;i<=24;i++){
    const x=(i/24-.5)*w,y=arc(x);
    lines.push([cross(x,0),cross(x,-d)]);
    if(i%3)continue;
    m.rod([x,y,-d],[x,y,0],.026,trim);
    m.box(x,y/2,.025,.045,y,.058,silver,ALLOY);
    for(let j=1;j<6;j++){
      const z=-j*d/6;
      m.rod([x,y,z],[x,y-.23,z],.017,trim);
      lights.rod([x,y-.211,z],[x,y-.268,z],.071,0xfff5db,0,.081,8,true);
    }
    for(let j=2.22;j<y;j+=2.22)m.box(x,j,.074,.115,.117,.097,iron,ALLOY);
  }
  glass.loft(lines,0xb2d0d7,0);
  for(let j=0;j<=7;j++){
    const z=-j*d/7;
    const strip=lines.map(([p])=>[cross(p[0],z,.026),cross(p[0],z,-.195)]);
    glass.loft(strip,0xb8d2d9,3);
    m.wire(strip.map(p=>p[0]),.035,silver,ALLOY,24);
  }
  for(let j=2.22;j<h-1.1;j+=2.22)m.box(0,j,.021,w,.028,.05,trim,ALLOY);
  for(const s of [-1,1]){
    m.box(s*(w/2+.283),h/2,-d/2,.626,h,d+.57,0xdfe3e2);
    m.box(s*(w/2+.29),h/2,.308,.651,h,.102,silver,ALLOY);
    for(let j=0;j<4;j++)m.box(s*(w/2+.291),h*j/4,.371,.658,.024,.029,seam);
  }
  for(const x of [-.197,.197])m.rod([x,h,-.66],[x,6.127,-.66],.011,trim);
  mark(0,5.794,-.66,2.32);
}

function canopy(kit,room){
  const {m,glass,mark,lights}=kit;
  const {depth:d,width:w,ceiling:h}=room;
  const right=w/2,left=-right;
  m.box(0,h-.062,-d*.5,w,.15,d,wood,SLATS);
  // Flatbush Avenue meets the cross street at an acute angle. The metal
  // nose carries past the first V with a continuous warm timber soffit.
  const tip=[left-3.2,h,2.1],end=[right+.55,h,.22],back=[left-.15,h,-6.89];
  m.loft([[[left,h,-.06],tip],[[right,h,-.06],end]],wood,SLATS);
  m.loft([[back,tip],[[left,h,-.07],[left,h,.12]]],wood,SLATS);
  for(const [a,b] of [[tip,end],[back,tip]]){
    m.loft([[a,[a[0],h+.98,a[2]]],[b,[b[0],h+.98,b[2]]]],silver,ALLOY);
    for(const dy of [0,.68,.96])
      m.rod([a[0],h+dy,a[2]],[b[0],h+dy,b[2]],.031,seam,ALLOY);
  }
  for(let i=0;i<=6;i++){
    const u=(i/6-.5)*w,v=(i+1)/6*w-w/2;
    m.box(u,h/2,.035,.056,h,.05,seam);
    if(i!==6)m.rod([u,i%2?h:.04,.26],[v,i%2?.04:h,.26],.216,chalk,0,.218,12,true);
  }
  for(const s of [-1,1]){
    const x=s*w*.5;
    glass.box(x,h/2,-3.885,.031,h,7.77,silver);
    for(let i=0;i<3;i++){
      m.box(x,h/2,-i*2.573,.054,h,.058,seam);
      m.rod([x,i%2?.04:h,-i*2.573],[x,i%2?h:.04,-(i+1)*2.573],.212,chalk,0,.212,12,true);
    }
  }
  for(let i=0;i<6;i++)lights.box((i-2.5)*2.83,h-.166,-d/2,.084,.047,d-.45,0xfff1ce);
  mark(0,4.872,.45,1.638);
}

function mall(kit,room){
  const {m,mark,lights,glass}=kit,{design}=room.core;
  const {width:w,ceiling:h,depth:d}=room;
  const hub=design==='oculus',express=design==='pickup',narrow=design==='atrium';
  m.box(0,h+.064,-d/2,w,.15,d,narrow?0x333336:chalk);
  if(!hub){
    const broad=express||!narrow;
    const inner=narrow?3.166:express?w*.395:w*.382;
    const outer=broad?w*.5:inner+1.169;
    const bottom=express?4.21:narrow?3.489:3.445;
    const top=express?h:narrow?h-.769:h+.01;
    const skin=express?0xe9e7e2:0xd0d6d9;
    for(const s of [-1,1]){
      const x=(inner+outer)*.5*s;
      m.box(x,bottom*.5,.216,outer-inner,bottom,.546,skin,express?0:ALLOY);
      for(let y=1.2;y<bottom-.1;y+=1.2)m.box(x,y,.49,outer-inner,.012,.008,seam);
    }
    if(!express){
      m.box(0,(bottom+top)/2,.216,2*outer,top-bottom,.546,skin,ALLOY);
      for(let x=-outer;x<=outer;x+=2.453)m.box(x,(bottom+top)/2,.492,.012,top-bottom,.007,seam);
      mark(0,(bottom+top)/2,.557,Math.min(1.21,(top-bottom)*.717));
    }else{
      m.box(0,h-.575,.206,w,1.155,.545,skin);
      mark(0,2.829,.2,1.36);
    }
    for(let i=0;i<=10;i++){
      const x=(i/10-.5)*w;
      if(Math.abs(x)>.75)m.box(x,h*.5,.014,.028,h,.049,trim,ALLOY);
    }
    for(let x=-w/2+1.15;x<w/2;x+=2.22){
      if(narrow || !express)lights.box(x,h-.034,-d/2,.116,.06,d-.636,0xfff9ee);
      else for(let z=1;z<d;z+=2.34){
        if(x<-w/2+1.16)m.box(0,h-.077,-z,w,.15,.19,0xe5e1dc);
        lights.rod([x,h-.169,-z],[x,h-.143,-z],.09,0xfff5ea,0,.088,8,true);
      }
    }
    return;
  }
  for(const s of [-1,1])mark(s*4.226,3.29,.149,.991);
  for(let i=0;i<=8;i++){
    const x=(i/8-.5)*w;
    if(i!==4)m.box(x,h/2,.002,.046,h,.079,silver,ALLOY);
  }
  glass.box(0,h*.75,.011,w,h*.5,.018,0xa5b8c9);
}

export const pavilions={pavilion:vault,canopy,atrium:mall,garden:mall,pickup:mall,oculus:mall};
