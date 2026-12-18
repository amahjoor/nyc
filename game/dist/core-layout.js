import {placeSeed} from './places.js';
import {corePhones} from './core-products.js';

// A room's zero is its trading floor. The Fifth Avenue entrance is above
// that datum and the terminal's street entrance below it. All measurements
// shared by the camera, pedestrian collision and meshes are in metres.
export const CUBE=10.8;
export const GRAND={start:10.2,end:20,b:30,half:3.8,rise:5.32,count:32};
export const POST={start:5.2,end:12.75,half:1.87,rise:3.67,count:22};
export const OCULUS_STAIR={start:4,end:13.6,a:5.9,half:1.19,rise:5.27,count:31};
export const HELIX={a:0,b:CUBE/2,r:2.57,half:1.04,rise:5.18,count:32,sweep:Math.PI*1.5};

export function planCore(front){
  const {x,z,nx,nz,tx,tz,place}=front;
  const site=place.core,{width,depth,height,design}=site,half=width/2;
  const fifth=design==='cube',terminal=design==='terminal',post=design==='post',wtc=design==='oculus';
  const entryY=fifth?HELIX.rise:terminal?-GRAND.rise:0;
  const seed=placeSeed(place),things=[],staff=[],seats=[],upper=[];
  const plan={
    name:place.name,place,x,z,nx,nz,tx,tz,skew:0,kind:'shop',style:'tech',width,depth,
    ceiling:fifth?height+CUBE:terminal?height-GRAND.rise:wtc?height*2:height,
    core:{design,entryY,upper,span:fifth?CUBE:width},things,staff,seats,wall:'#f9f7ee',floor:'#ddd8d2',
    returns:[],board:null,shopScenes:[],light:{color:0xfff6ea,power:72},
    finish:{seed,floor:'tile',feature:'#e4dfd5',accent:'#c19465',ink:'#252526',title:'Core',line:site.branch,zones:[]}
  };
  function fixture(shape,a,b,w,d,h,more=null,y=0,solid=true){
    const t={shape,a,b,w,d,h,solid,y,more,color:'#d5aa77'};
    things.push(t);
    return t;
  }
  function table(a,b,across,along,type,index=0){
    const top=fixture('coreTable',a,b,across,along,.838,{type,index});
    top.face=across>along?[0,-1]:[-1,0];
    if(type!=='phones')return top;
    const wide=across>along;
    const count=Math.max(3,Math.round(Math.max(across,along)/.58));
    for(let i=0;i<count;i++){
      const item=corePhones[(i+index)%corePhones.length];
      for(const side of [-1,1]){
        const u=(i-(count-1)/2)*.56;
        const x=a+(wide?u:side*.29),z=b+(wide?side*.29:u);
        const t=fixture('phone',x,z,.08,.152,.134,{sku:item.sku,color:item.color},.84,false);
        t.face=wide?[0,side]:[side,0];
      }
    }
    return top;
  }
  function register(a,b,w=3.35){
    fixture('serviceDesk',a,b,w,.93,.892);
    plan.register={a,b,up:.892,da:0,db:1,clerk:0};
    staff.push({a,b:b+.98,da:0,db:-1,role:'cashier',checkout:true});
  }
  function tree(a,b){fixture('coreTree',a,b,1.5,1.5,.52);}
  function forum(a,b,count){
    for(let i=0;i<count;i++){
      const x=a+(i-(count-1)*.5)*1.03;
      const t=fixture('coreStool',x,b+i%2*.23,.455,.455,.447);
      seats.push({a:x,b:t.b,da:0,db:1,fixture:t,lift:.447,kind:'stool'});
    }
  }
  const guard=(a,b,w,d,y=0,h=1.13)=>fixture('coreRail',a,b,w,d,h,null,y);
  if(terminal){
    // The east balcony runs across the long side of the concourse.
    register(25,49.7,4.9);
    for(let i=0;i<7;i++)table(25.62,9+i*5.4,5.78,1.24,['laptops','phones','tablets','phones'][i%4],i);
    for(const b of [14,34])staff.push({a:22,b:b+2,da:.9,db:-.4});
    for(const s of [-1,1]){
      guard(GRAND.end,30+s*(15+GRAND.half/2),.28,30-GRAND.half,entryY,-entryY+1.1);
      guard(15.1,30+s*GRAND.half,9.82,.3,entryY,-entryY+1.1);
    }
    fixture('coreClock',-3,30,6.55,6.55,5.62,null,entryY);
    return plan;
  }
  const mobile=design==='canopy',bank=design==='bank',factory=design==='foundry';
  const pickup=design==='pickup',hall=design==='warehouse';
  const hasTrees=fifth||mobile||design==='garden';
  const deskX=fifth?-7.82:wtc?-4.33:mobile?-4.45:pickup?7.31:bank?5.54:post?-4.68:factory?-5.14:0;
  register(deskX,depth-2.46,bank?4.18:3.47);
  const columns=fifth||hall||pickup?4:bank?4:width>=19?3:2;
  const back=depth-(fifth||mobile||factory||post?6.73:5.08);
  const near=fifth?12.84:mobile?3.33:bank?4.67:4.46;
  const rows=Math.max(1,Math.min(4,1+Math.floor((back-near)/3.93)));
  const spacing=fifth?5.32:bank?4.64:Math.min(6,(width-5.84)/(columns-1));
  const length=Math.min(3.14,spacing-1.87);
  for(let i=0;i<columns;i++){
    let a=(i-(columns-1)*.5)*spacing;
    if(wtc)a=i===0?-5.08:.34;
    if(post)a=i===0?-5.22:5.22;
    if(hall && i>=2)a+=2.53;
    for(let k=0;k<rows;k++){
      const b=near+(rows===1?0:(back-near)*k/(rows-1));
      const type=!k || (k+i)%3===1?'phones':['laptops','watches','tablets'][i%3];
      table(a,b,length,1.25,type,i*3+k);
    }
  }
  if(fifth){
    for(const s of [-1,1]){
      for(const b of [5.2,16.45,24.32])tree(s*11.06,b);
      table(s*6.63,6.2,1.25,4.1,'laptops');
    }
    forum(1.42,depth-4.03,6);
    forum(1.42,depth-2.56,6);
    for(const a of [-5.331,5.331])for(const b of [10.785,19.34])fixture('coreColumn',a,b,.72,.72,4.76);
    // Reserve the central lift on both levels.
    guard(0,HELIX.b,2.26,2.26,0,HELIX.rise+2.55);
  }else if(hasTrees){
    for(const s of [-1,1])tree((half-1.62)*s,mobile?6.28:7.25);
    if(mobile)forum(1.18,depth-2.88,4);
  }else if(factory)forum(1.52,depth-2.91,6);
  if(pickup){
    fixture('serviceDesk',-6.5,depth-2.44,5.94,.9,.892);
    staff.push({a:-6.45,b:depth-1.47,da:0,db:-1});
  }
  const sideStart=mobile?8.1:fifth?2.98:1.51;
  const span=depth-1.456-sideStart;
  for(const s of [-1,1]){
    const bay=fixture('coreCabinet',s*(half-.189),sideStart+span/2,.378,span,2.99);
    upper.push({...bay,y:1});
  }
  if(post || wtc){
    const flight=post?POST:OCULUS_STAIR;
    const {start,end,half,rise}=flight,a=flight.a||0;
    for(const sign of [-1,1])guard(a+sign*half,(start+end)/2,.092,end-start);
    upper.push({a,b:start,w:half*2+.09,d:.093,h:1.1,y:rise,solid:true});
    for(const side of [-1,1]){
      const x=post?5.19*side:side<0?-4.48:.4;
      for(const b of [4.45,9.23])upper.push({a:x,b,w:3,d:1.25,h:.838,y:rise,solid:true,shape:'coreTable',more:{type:b<6?'tablets':'laptops'}});
    }
    const z=depth-1.88;
    upper.push({a:0,b:z,w:7,d:1,h:.9,y:rise,solid:true,shape:'serviceDesk'});
    plan.core.gallery=flight;
  }
  if(hall){
    // Two stacked glass flights on the west side of the warehouse.
    const s={start:4.3,end:13.2,a:-13.3,half:1.51,rise:4.28,count:25,levels:2};
    for(const sign of [-1,1])guard(s.a+sign*s.half,(s.start+s.end)/2,.092,s.end-s.start);
    plan.core.gallery=s;
    for(let level=1;level<=s.levels;level++)for(let i=0;i<3;i++)for(const b of [6,12.14,17.81]){
      const type=level===2?'laptops':i===0?'watches':'tablets';
      upper.push({a:i*8-6,b,w:4.2,d:1.23,h:.838,y:s.rise*level,solid:true,shape:'coreTable',more:{type}});
    }
  }
  if(plan.core.gallery){
    const {start,end,half,a=0}=plan.core.gallery;
    const walls=[-1,1].map(s=>({a:a+s*half,b:(start+end)/2,w:.094,d:end-start,h:1.09,solid:true}));
    plan.core.balcony={width,depth,things:[...upper.filter(t=>t.y===plan.core.gallery.rise || t.shape==='coreCabinet'),...walls]};
  }
  if(fifth)plan.core.lower={width,depth,things:things.filter(t=>t.shape!=='coreRail')};
  if(!pickup){
    const a=wtc?-2.55:post?3.14:fifth?4.8:bank?-2:spacing*.5-.2;
    staff.push({a,b:near+1.61,da:-.16,db:-1});
  }
  if(width>17 && !bank && !pickup)staff.push({a:half*.45,b:back+1.7,da:-.85,db:-.4});
  return plan;
}
