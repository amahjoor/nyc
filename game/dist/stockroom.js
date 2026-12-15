import {shelfSheet} from './service-art.js';
import {placeName} from './places.js';
import {displayUnit,tradeDesk,wallBays} from './retail-plan.js';

// Shared clearances for small retailers. The trade chooses actual
// fixtures, not just the colour of the same racks.
export function shopFloor(r,spec){
  const {seed,half,width,depth}=r;
  const {palette,zones,line,layout,span=1.711,side=seed&1?1:-1,track=false}=spec;
  const [feature,accent,wall,floor,wood,second]=palette;
  r.wall=wall;r.floor=floor;
  r.finish={department:r.place.kind,sheet:shelfSheet,feature,accent,wood,second,zones,title:placeName(r.place),line,
    floor:spec.floor||'stone',brick:!!spec.brick,ink:spec.ink||'#fff6df',slats:!!spec.slats};
  r.light={power:spec.power??77,color:track?0xffe6cd:0xfff9f1,strip:track?null:'#fffded',
    height:track?2.81:2.968,track,ceiling:spec.ceiling||'#e9e5dc'};
  const desk=tradeDesk(r,{side,layout,length:spec.run||2.53,body:feature,trim:accent,top:spec.top||'#d8c8a6'});
  // Two runs of stock with shorter furniture in front of return glass.
  // On a tight frontage reserve one end of the till for staff.
  function walls(fill){
    for(const s of [-side,side]){
      const start=1.571,face=[-s,0];
      const gap=half-s*desk.t.a-desk.t.w*.5;
      const end=gap>=1.93?depth-.762:desk.wallEnd(s);
      const wall=(b,w,i,n,sill=false)=>{
        const fixture=(shape,d,h,color=wood,more={})=>displayUnit(r,shape,s*(half-d*.5-.056),b,face,w,d,h,color,
          {more:{slot:i+(s===side?3:0),...more}});
        fill({s,b,w,i,n,sill,main:s!==side,fixture});
      };
      if(end-start<.849){
        if(s===-side)wall(2.018,.827,0,1,!!r.returns.find(t=>t.side===s && t.length>start));
        continue;
      }
      const glass=r.returns.find(t=>t.side===s)?.length||0;
      if(glass>start && end-start<1.69)wall((end+start)*.5,end-start-.03,0,1,true);
      else wallBays(r,s,start,end,wall,{span,min:.793,limit:4,sill:(...v)=>wall(...v,true)});
    }
  }
  // A single short bay of boxes behind the register leaves room to pass.
  const back=displayUnit(r,'counterStock',0,depth-.159,[0,-1],Math.min(3.446,width-.606),.268,1.947,wood);
  return {side,desk,walls,back,wood,feature,accent,second};
}

// Cap each face and width to bound the number of individual products
// without reducing the width of the passages on either side.
export function floorRacks(r,desk,shape,{across=false,rows=1,tall=1.218,deep=.717}={}){
  const start=2.375,range=desk.centreEnd-start;
  const available=r.width-3.62;
  if(range<1.091 || available<.8)return;
  const add=(a,b,w,face,i)=>displayUnit(r,shape,a,b,face,w,deep,tall,r.finish.wood,{more:{slot:i}});
  if(across && available>1.074){
    const n=Math.min(3,Math.max(1,Math.floor((range+1.313)/(deep+1.313))));
    for(let i=0;i<n;i++){
      const w=Math.min(available,2.412),offset=Math.min(.434,(available-w)*.5);
      add(offset*(i%2?1:-1),start+range*(i+.5)/n,w,[0,-1],i);
    }
  }else{
    const n=available>=deep*2+1.383 && rows>=2?2:1;
    const spread=Math.min(1.34,(available-deep)*.5);
    for(let i=0;i<n;i++){
      const a=n===1?0:i?spread:-spread;
      add(a,start+range*.5,Math.min(range,3.592),[a<0?-1:1,0],i);
    }
  }
}

const general={
  toys:[
    ['#365662','#dc9d3c','#e9dfc6','#af8d68','#b78147','#9f3e3b'],
    ['#874637','#f4c373','#f6edd0','#b8a57e','#975431','#297381'],
    ['#344c82','#e4b441','#e7ecdd','#bbbbb0','#519099','#a63d39']
  ],
  housewares:[
    ['#354638','#b89159','#e7d8bf','#af855c','#856243','#cd7555'],
    ['#773e34','#e5bc79','#f6ebd4','#b4a792','#a87747','#203e4e'],
    ['#314f5e','#aba997','#dfdfd6','#b7a790','#aa805d','#e59d74']
  ],
  variety:[
    ['#256550','#efc041','#ebebdc','#bcb7a6','#bdbfb4','#c76933'],
    ['#ab4939','#e0a437','#edebd6','#bbb8b1','#c8c5bb','#47878b'],
    ['#314963','#db783a','#f1e9d5','#b3b0a4','#a7b3b4','#dcb348']
  ]
};

export function smallRetailer(r){
  const {seed,width,place}=r,kind=place.kind,toys=kind==='toys',home=kind==='housewares';
  const name=place.registeredName||place.name;
  const index=/dollar tree/i.test(name)?0:/family dollar/i.test(name)?1:(seed>>>4)%3;
  const layout=['along','back','offset'][(seed>>>7)%3];
  const shop=shopFloor(r,{palette:general[kind][index],layout,track:home||toys&&index!==2,
    floor:home||toys?'wood':'tile',slats:home&&index===0,span:home?1.975:toys?1.864:2.044,
    line:home?'KITCHEN    •    TABLE    •    HOME':toys?'GAMES     /     TRAINS     /     TOYS':'HOME   •   SCHOOL   •   EVERYDAY',
    zones:home?['TABLEWARE','COOKWARE']:toys?['BUILD & PLAY','TOYS & GAMES']:['HOUSEHOLD','ESSENTIALS']});
  shop.walls(({fixture,sill})=>fixture('stockBay',.437,sill?.881:2.146));
  if(toys || home){
    const range=shop.desk.centreEnd-2.025,available=width-3.633;
    if(range<1.211 || available<1.169)return;
    const n=range>4.203?2:1,along=(seed&128)!==0;
    for(let i=0;i<n;i++){
      const w=Math.min(2.143,along?Math.min(range/n,2.06):available);
      const d=Math.min(1.147,along?available:range/n);
      const shape=home?'tableSetting':i?'buildingBlocks':'trainSet';
      displayUnit(r,shape,0,2.025+(i+.5)*range/n,along?[1,0]:[0,-1],w,d,.838,shop.wood,{more:{slot:i}});
    }
  }else floorRacks(r,shop.desk,'discountRack',{across:seed%4===1,rows:2,tall:1.434});
}
