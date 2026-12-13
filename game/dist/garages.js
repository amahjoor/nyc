import {staffWheel} from './service-bay.js';
// A compact storefront is a parts counter and workshop. A longer frontage
// has room for a service bay as well. All spans below are clear dimensions.
import {displayUnit,salesDesk,wallBays} from './retail-plan.js';
import {placeName} from './places.js';

const shops={
  queens:  ['#d2c6a5','#776e5f','#263b48','#ad3327','#efb23c','AUTO SERVICE'],
  tire:    ['#e0dbca','#707574','#1b2a31','#bf3424','#ffd126','TIRES  •  WHEELS'],
  fleet:   ['#d2d6cb','#717465','#125147','#12635a','#e3a32a','FLEET SERVICE'],
  electric:['#eeeeec','#8b908e','#18374f','#196c94','#7fc1dd','AUTO ELECTRIC'],
  lacquer: ['#ebe7dc','#8d8a81','#2c343a','#a72427','#d4d7cb','COLOR STUDIO'],
  classic: ['#d0c2a9','#7c7665','#205464','#92271f','#daaa52','BODY & PAINT'],
  collision:['#dbdfd8','#828585','#38424a','#254b8b','#d98935','COLLISION CENTER']
};

function identity(r){
  const name=r.place.registeredName||r.place.name||'',n=r.seed>>>4;
  const paint=r.place.kind==='bodyshop';
  const key=paint?['lacquer','classic','collision'][n%3]:
    /\btires?\b|\bwheels?\b/i.test(name)?'tire':
    /\belectric|\bbatter/i.test(name)?'electric':
    /\bfleet|\btaxi\b/i.test(name)?'fleet':['queens','tire','fleet','electric','queens'][n%5];
  const [wall,floor,feature,second,accent,line]=shops[key];
  const vintage=key==='queens'||key==='classic'||key==='fleet';
  r.wall=wall;r.floor=floor;r.light={color:vintage?0xffebc6:0xedf7ff,power:vintage?68:76,recessed:true,height:2.858};
  return r.finish={garage:key,paint,vintage,feature,second,accent,line,title:placeName(r.place),
    ink:'#f8f1d8',floor:'stone',zones:[],sheet:6,prints:[]};
}

export function garageRoom(r){
  const f=identity(r),{depth:d,width:w,half,seed}=r;
  const s=(seed>>>12)%2?1:-1;
  const lift=w>=5.85 && d>=8.08 && Math.abs(r.skew)<.39;
  const offset=lift?(w>=6.69?2.452:1.822):0;
  const nose=!lift||f.paint||(seed>>>10)%3!==1;
  const since=(seed>>>15)%3;
  const far=!lift || since===2;
  const till=far?d-1.398:1.857+since*.463,desk=-s*(half-.958);
  salesDesk(r,desk,till,[0,-1],1.588,.72,f.feature,{height:.987});
  r.people[0].role='cashier';
  const posters=f.paint?[3,2,6,1,5]:f.garage==='tire'?[0,5,1,6,2]:[4,1,7,5,0,6];
  let art=0;
  const sign=(side,b,h,up)=>{
    const edge=r.returns.find(e=>e.side===side)?.length||0;
    if(b-h*.5-.046<edge || b+h*.5+.046>d)return;
    f.prints.push({side,a:side*half,b,h,up,tile:posters[art++%posters.length],offset:.022});
  };
  const bench=(a,b,face,width)=>{
    displayUnit(r,'toolChest',a,b,face,width,.651,.928,f.second);
    displayUnit(r,'pegboard',a-face[0]*.223,b-face[1]*.223,face,width,.204,1.297,
      '#625f54',{y:.937,solid:false,more:{tools:true}});
  };
  const along=(side,b,width,shape)=>{
    const [depth,height]=shape==='tyreDisplay'?[.447,2.176]:shape==='sprayStock'?[.373,1.993]:
      shape==='winding'?[.461,1.634]:shape==='drawerUnit'?[.477,1.403]:[.412,1.991];
    return displayUnit(r,shape,side*(half-depth*.5-.051),b,[-side,0],width,depth,height,f.feature);
  };
  // The tool wall is always on the solid rear face, even for a corner shop.
  const benchW=Math.min(2.55,w-2.016);
  bench(s*(half-.125-benchW*.5),d-.416,[0,-1],benchW);
  if(w>=5.07){
    const span=w-benchW-2.115;
    displayUnit(r,f.paint?'sprayStock':'tyreDisplay',s*(half-.193-benchW-span*.5),d-.351,[0,-1],
      span,.467,2.157,f.feature);
  }
  function workWall(side,lo,hi,pattern){
    wallBays(r,side,lo,hi,(b,width,i)=>{
      const type=pattern[i%pattern.length];
      if(type==='blank'){
        sign(side,b,Math.min(.995,width-.264),1.145);
      }else{
        const t=along(side,b,width,type);
        if(i%2===0 && t.h<2.1)sign(side,b,Math.min(width-.192,.746),t.h+.089);
      }
    },{span:1.558,min:.98,limit:6,sill:(b,width,i)=>{
      if(i%2===0)along(side,b,width,'drawerUnit').h=.841;
    }});
  }
  const pattern=f.paint?['sprayStock','winding','blank','drawerUnit','sprayStock']:
    f.garage==='tire'?['tyreDisplay','tyreDisplay','winding','partsRack']:['partsRack','winding','tyreDisplay','drawerUnit','blank'];
  if(lift){
    const start=1.672+(d-8.08)*[.095,.44,.836][since];
    const a=s*(half-offset),b=start+2.677;
    const style=f.paint?'frame':f.garage==='tire'?'tracks':since===1?'tracks':'posts';
    const level=style==='frame'?.194:style==='tracks'?.457:since===0?.795:.967;
    const car=displayUnit(r,'serviceBay',a,b,[0,nose?-1:1],2.286,5.354,level+1.691,f.second,
      {more:{style,level,model:(seed>>>7)%5,wall:s}});
    if(offset>2.4)workWall(s,.29,d-.962,pattern);
    else{
      for(let k=0;k<4;k++)sign(s,start+.53+1.347*k,.872,1.541);
      workWall(s,.27,start-.19,['drawerUnit']);
    }
    f.bay=car;
    if(style==='posts')for(const k of [-1,1]){
      displayUnit(r,'servicePost',a+k*1.306,b,[0,-1],.315,.432,2.746,f.second);
    }
    if(!far)workWall(-s,till+1.461,d-.846,[...pattern].reverse());
  }else{
    workWall(s,.355,d-.85,pattern);
    if(w>=6.12 && d>6.68){
      const unit=(seed>>>9)%2?'drawerUnit':'tyreDisplay';
      displayUnit(r,unit,s*1.17,3.13,[0,-1],1.77,.697,unit==='tyreDisplay'?1.47:1.262,f.second);
    }
  }
  const limit=till-(far?.533:.512);
  const n=Math.min(3,Math.max(0,Math.floor((limit-.364)/.796)));
  for(let i=0;i<n;i++){
    const b=.72+i*.796;
    r.seat(-s*(half-.42),b,s,0,0,f.feature,.57,.591,.451);
    sign(-s,b,.658,1.238);
  }
  if(far)workWall(-s,.424+n*.796,limit,[...pattern].reverse());
  if(f.bay)staffWheel(r,f.bay);
}
