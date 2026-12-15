import {displayUnit} from './retail-plan.js';
import {shopFloor} from './stockroom.js';

const cedar=[
  ['#443029','#c79952','#d9c5ad','#9d6945','#743f29','#783a2a'],
  ['#24323d','#bf995f','#dfd3bb','#936b4a','#503b2f','#6e3924'],
  ['#732e25','#daa54a','#e3ceae','#b49673','#593423','#78382b']
];
const gallery=[
  ['#215442','#b29145','#e8e8da','#bbac92','#aa7951','#748956'],
  ['#363940','#aa8558','#efe6dc','#abab9d','#675246','#718586'],
  ['#315660','#b17644','#e4dbc7','#b29674','#805633','#639583']
];

export function cabinetShop(r){
  const {place,seed,width}=r;
  const modern=place.kind==='dispensary',index=(seed>>>2)%3;
  const layout=['back','offset','along'][(seed>>>10)%3];
  const shop=shopFloor(r,{palette:(modern?gallery:cedar)[index],layout,
    line:modern?'DISPENSARY    /    21+':'TOBACCONIST     •     ACCESSORIES',
    zones:[],span:modern?2.333:1.896,floor:modern?'stone':'wood',slats:modern?index===2:true,
    ceiling:modern?'#f1eee7':'#3d322b',power:modern?74:61,track:true});
  const finish=Object.assign(r.finish,{cabinet:modern?'gallery':'cedar',metal:shop.accent,sheet:21,prints:[]});
  shop.back.shape='specimenWall';
  const style=modern?index===1?'steel':'stone':'fluted';
  const cased={items:'sealed',style};
  let plant=false;
  shop.walls(({s,b,main,sill,w,fixture,i})=>{
    if(sill || main && (modern||i%2===0)){
      fixture('showcase',.615,sill?.924:1.067,shop.wood,cased);
      if(!sill){
        const n=w>=2.039?2:1;
        const h=Math.min(.931,w/n-.165);
        for(let j=0;j<n;j++)finish.prints.push({side:s,a:s*r.half,b:b+(j+.5-n*.5)*(h+.105),
          h,up:1.488,tile:8+(index+i*2+j+(modern?3:0))%8});
      }
    }else if(modern && !plant && w>1.346){
      displayUnit(r,'palm',s*(r.half-.528),b,[-s,0],.877,.878,2.009,shop.wood);
      plant=true;
    }else fixture('specimenWall',.428,modern?1.89:2.238);
  });
  const end=shop.desk.centreEnd;
  const length=end-2.616,max=width-3.941;
  if(max<.913 || length<1.205)return;
  const stand=modern && (seed&4)===0;
  if(stand){
    const count=Math.max(1,Math.min(3,Math.floor(length/2.006)));
    for(let i=0;i<count;i++){
      const a=(i%2?1:-1)*Math.min((max-.908)*.5,.659);
      displayUnit(r,'samplePlinth',a,2.616+length*(i+.5)/count,[0,-1],.906,.906,1.338,shop.wood,{more:{slot:i}});
    }
    return;
  }
  const across=(seed&1)===0;
  const n=across && length>3.551?2:1;
  for(let j=0;j<n;j++){
    const x=across?Math.min(.258,(max-.856)*.5)*(j===0?1:-1):0;
    displayUnit(r,'showcase',x,2.616+length*(j+.5)/n,across?[0,-1]:[1,0],
      Math.min(2.594,across?max-2*Math.abs(x):length),.811,.989,shop.wood,{more:{...cased,slot:j}});
  }
}
