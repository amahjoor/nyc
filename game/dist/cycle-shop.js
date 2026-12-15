import {placeName} from './places.js';
import {displayUnit,tradeDesk} from './retail-plan.js';

// Each type stocks a different mix of wheels, frames and workshop space.
const shops=[
  ['city','#e4e2d9','#7d7f7a','#1f4351','#d76634','#f3e7cc','REPAIRS   /   SALES   /   SERVICE'],
  ['club','#eae7de','#bdb9ac','#203830','#b09b64','#f6ecd2','HAND BUILT   •   ROAD   •   TRACK'],
  ['workshop','#c3bbb0','#726d6a','#803a32','#e1b44e','#fff1d3','WHEELS     •     REPAIRS     •     PARTS'],
];
const enamel=['#963e2a','#e9b54e','#488791','#ebdec6','#3e4949','#94b2a4','#794463','#d36e41'];

export function cycleShop(r){
  const {seed,half,width,depth}=r;
  const [cycle,wall,floor,feature,accent,ink,line]=shops[(seed>>>2)%shops.length];
  const side=seed&1?1:-1;
  const club=cycle==='club',repair=cycle==='workshop';
  r.wall=wall;r.floor=floor;
  r.finish={cycle,feature,accent,ink,title:placeName(r.place),line,
    zones:club?['TRACK','ROAD']:['COMMUTER','PARTS & SERVICE'],floor:club?'wood':'stone',brick:repair};
  r.light={color:club?0xffe8c6:0xfff6eb,power:club?68:81,track:club,strip:club?null:'#fff9e7',height:club?2.81:2.97,ceiling:club?'#47413b':'#e0ded5'};
  const desk=tradeDesk(r,{side,layout:club?'along':repair?'offset':'back',
    body:club?'#876445':feature,trim:accent,top:repair?'#b49263':'#dbd3c0',length:club?3.01:2.59});
  const bicycle=(a,b,face,mount,j)=>{
    const paint=enamel[(seed+j*3)%enamel.length];
    const kind=club?(j%2?'track':'road'):j%3===1?'road':j%3===2?'track':'city';
    displayUnit(r,'bike',a,b,face,1.839,.68,mount==='wall'?1.89:mount==='stand'?1.576:1.24,
      paint,{more:{kind,mount,accent}});
  };

  // Taller racks need a backing wall. A low stock plinth can run along
  // the glass of a corner shop without anchoring anything in mid-air.
  let number=0;
  for(const s of [side,-side]){
    const start=1.572,end=desk.wallEnd(s);
    const glass=r.returns.find(edge=>edge.side===s)?.length||0;
    const n=Math.min(3,Math.floor((end-start)/1.95));
    for(let i=0;i<n;i++){
      const b=start+(i+.5)*(end-start)/n;
      const solid=b-.94>glass;
      if(solid && s===-side && (i===n-1 || repair && i===0)){
        displayUnit(r,'wheelRack',s*(half-.221),b,[-s,0],1.795,.38,2.136,feature,{more:{accent}});
      }else{
        const hung=solid && (club || (i+(s===side?0:1))%2===0);
        bicycle(s*(half-(hung?.413:.54)),b,[-s,0],hung?'wall':'plinth',number++);
      }
    }
  }
  if(width>=5.32 && desk.centreEnd>4.17){
    const across=width>=6.16 && (repair || !club && width>=6.96);
    const b=across?3.647:3.146;
    bicycle(-side*Math.min(.34,(width-5.32)/3),b,across?[0,-1]:[side,0],repair?'stand':'plinth',number++);
  }
  if(desk.along && width>=6.28){
    bicycle(-side*1.031,depth-.461,[0,-1],'wall',number++);
  }
  if(!number){
    // Leave an escape route around the other end of a narrow counter.
    const wall=r.returns.find(edge=>edge.side===-side);
    bicycle(-side*(half-.413),depth-1.31,[side,0],wall?.length>depth-2.23?'plinth':'wall',0);
    r.panel(0,0,Math.min(3,width-.52),.1,1.927,accent);
  }else{
    displayUnit(r,'pegboard',desk.along?side*1.28:0,depth-.223,[0,-1],Math.min(2.531,width-.424),.408,2.09,feature);
  }
}
