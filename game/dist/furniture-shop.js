import {displayUnit} from './retail-plan.js';
import {shopFloor} from './stockroom.js';

const studios=[
  ['atelier',['#344336','#9c7845','#e8debf','#b58252','#745037','#c07843'],[1,4,12,10,8,14]],
  ['loft',['#25383b','#bf8948','#d2c5b6','#ad7e54','#795039','#288087'],[3,7,11,9,15,13]],
  ['linen',['#874938','#cf9c69','#eee1d0','#c9aa86','#a9754c','#7a9184'],[2,6,14,8,13,10]]
];

// Stage rooms along the outside walls. The two flanks share one open
// walking route from the door to the design desk.
export function furnitureStudio(r){
  const {seed,half,place}=r;
  const beds=/mattress|sleep|beds?\b/i.test(place.registeredName||place.name);
  const [style,palette,[rug,stone,...art]]=studios[beds?2:(seed>>>6)%3];
  const loft=style==='loft',linen=style==='linen';
  const layout=['offset','along','back'][(seed>>>12)%3];
  const shop=shopFloor(r,{palette,layout,floor:'wood',span:loft?3.24:2.837,slats:!loft,brick:loft,
    line:beds?'BEDROOM    •    LINENS    •    DESIGN':loft?'FURNITURE   /   LIGHTING   /   OBJECTS':'HOME    •    TEXTILES    •    DESIGN STUDIO',
    track:true,zones:[],power:loft?69:75,ceiling:loft?'#464645':'#ece3ce'});
  const finish=Object.assign(r.finish,{showroom:style,sheet:21,metal:shop.accent,
    prints:[],rugs:[],rug,stone,art});
  shop.back.shape='finishLibrary';
  const desk=shop.desk.t;
  let bed=false,tree=false;
  shop.walls(({s,main,i,w,b,sill})=>{
    const face=[-s,0],x=away=>s*(half-away);
    const nearDesk=Math.abs(b-desk.b)<(w+desk.d)*.5+1.01;
    const gap=nearDesk?half-s*desk.a-desk.w*.5-1.052:Infinity;
    const reach=Math.min(gap,half-.932);
    const usable=w-.099;
    const unit=(kind,centre,away,wide,deep,tall,color=finish.wood,extra={})=>
      displayUnit(r,kind,x(away),centre,face,wide,deep,tall,color,{more:{slot:i,...extra}});
    const frame=(centre,h,up,j=0)=>{
      if(!sill)finish.prints.push({side:s,a:s*half,b:centre,h,up,tile:art[(i+j+(main?0:2))%4]});
    };
    const carpet=(wide,length)=>finish.rugs.push({a:x(wide/2+.076),b,w:wide,d:length,tile:(rug+i)%4});
    const lamp=centre=>unit('endTable',centre,.486,.481,.481,.582);
    if(usable<.765 || reach<.923){
      unit('materialChest',b,.324,usable,.518,.721);
      frame(b,Math.min(.698,usable-.11),1.253);
      return;
    }
    if(!sill && !bed && (linen||!main&&i===1) && reach>=2.312 && usable>=1.889){
      const span=Math.min(1.84,usable-.188);
      unit('displayBed',b,1.167,span,2.252,1.171);
      if(usable>span+1.075)for(const q of [-1,1])lamp(b+q*(span/2+.311));
      frame(b,.992,1.431);
      carpet(Math.min(reach,2.746)-.077,usable);
      bed=true;
      return;
    }
    const sit=(centre,span,color)=>r.seat(x(.516),centre,-s,0,0,color,.837,span,.467,'lounge');
    const set=(main?0:1)+i;
    if(set===0 || linen && set===1 || set===3){
      const space=usable>2.5?.578:0,size=Math.min(2.29,usable-space);
      const centre=b+space*.458;
      sit(centre,size,set===3?finish.second:finish.feature);
      if(space)lamp(b-usable*.5+.259);
      frame(centre,Math.min(1.11,size-.093),1.371);
      if(reach>2.173 && size>1.71){
        unit('lowTable',centre,1.816,Math.min(size-.236,1.248),.582,.392);
        carpet(Math.min(reach-.09,2.35),usable);
      }else if(size>1.143)carpet(Math.min(reach-.09,1.454),usable);
      return;
    }
    if(!main && i===0 || set>=4){
      const plant=!tree && usable>2.062;
      const size=Math.min(2.08,usable-(plant?.913:0));
      const centre=b+(plant?.451:0);
      if(plant){
        unit('palm',b-usable*.5+.441,.524,.849,.847,1.839);
        tree=true;
      }
      unit('materialChest',centre,.372,size,.583,.754);
      const n=size>1.51?2:1,h=Math.min(size/n-.108,.777);
      for(let k=0;k<n;k++)frame(centre+(k+.5-n*.5)*(h+.101),h,1.491,k);
      return;
    }
    const twin=usable>2.388;
    if(twin){
      for(const q of [-1,1])sit(b+q*.756,.87,q<0?finish.second:finish.feature);
      lamp(b);
    }else sit(b,Math.min(usable,1.227),finish.second);
    frame(b,Math.min(usable-.084,.958),1.369);
    carpet(Math.min(reach-.097,1.488),usable);
  });
}
