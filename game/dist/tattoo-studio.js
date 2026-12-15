import {placeName} from './places.js';
import {displayUnit,tradeDesk,wallBays} from './retail-plan.js';

const studios=[
  ['flash','#d5ba91','#866149','#50342b','#c79c54','#e3c484','#633825','#723528','WALK INS   •   TRADITIONAL'],
  ['line','#f4efe6','#c5c2bb','#605e55','#baa388','#fff9ec','#927257','#73675a','FINE LINE    /    BY APPOINTMENT'],
  ['blackwork','#8a867d','#7a7569','#292d30','#c28161','#ebd7b5','#533f31','#252729','CUSTOM WORK    /    NEW YORK']
];

export function tattooStudio(r){
  const {seed,half,width,depth}=r,side=seed&1?1:-1;
  const [tattoo,wall,floor,feature,accent,ink,wood,leather,line]=studios[(seed>>>4)%3];
  const flash=tattoo==='flash',dark=tattoo==='blackwork';
  r.wall=wall;r.floor=floor;
  r.finish={tattoo,feature,accent,ink,wood,line,floor:dark?'stone':'wood',title:placeName(r.place),slats:flash};
  r.light={color:flash?0xffdfb2:0xfff7ea,power:dark?59:72,track:true,height:2.81,ceiling:dark?'#302e2b':'#e9d9bf'};
  const desk=tradeDesk(r,{side:-side,layout:flash||depth<6.721?'offset':dark?'along':'back',body:wood,
    trim:accent,top:dark?'#262629':'#d0bd9f',length:dark?2.829:2.297});
  const gap=half-side*desk.t.a-desk.t.w*.5;
  const start=1.598,end=depth<6.721 && gap>=2.871?depth-.367:desk.wallEnd(side);
  const n=end-start<2.301?0:Math.max(1,Math.min(3,Math.floor((end-start)/(dark?2.94:2.545))));
  if(n>0){
    const pitch=(end-start)/n;
    for(let i=0;i<n;i++){
      const b=start+(i+.5)*pitch;
      const t=displayUnit(r,'inkStation',side*(half-.908),b,[0,-1],1.653,2.274,2.084,leather);
      t.more.hand=side;
      if(width>=7.1 && dark && i>0 && b+1.274<desk.wallEnd(-side)){
        displayUnit(r,'inkStation',-side*(half-.908),b,[0,-1],1.653,2.274,2.084,leather,{more:{hand:-side}});
      }
    }
  }else{
    // A narrow consultation booth keeps a trolley and a portfolio.
    displayUnit(r,'inkTrolley',side*(half-.385),1.962,[-side,0],.704,.586,.896,wood);
  }
  const limit=desk.wallEnd(-side);
  if(limit-start>=1.329 && width>=4.12){
    const run=Math.min(2.064,limit-start);
    r.seat(-side*(half-.493),start+run*.5,side,0,0,leather,.798,run,.47,'lounge');
    if(!dark && limit-start-run>1.825){
      displayUnit(r,'inkConsult',-side*(half-.414),start+run+1.063,[side,0],
        1.496,.652,.913,wood);
    }
  }
  for(const wallSide of [-1,1]){
    wallBays(r,wallSide,.299,depth-.216,(b,w,i)=>{
      const height=flash?.824:dark?1.131:1.024;
      const frame=displayUnit(r,'flashFrame',wallSide*(half-.038),b,[-wallSide,0],
        Math.min(w-.143,height*.836),.066,height,feature,
        {y:flash?1.513:1.252,solid:false,more:{motif:(i+(wallSide>0?3:0)+seed)%6}});
      if(flash && i%2===1)displayUnit(r,'flashFrame',frame.a,b,frame.face,.39,.066,.298,wood,
        {y:1.138,solid:false,more:{motif:(frame.more.motif+2)%6}});
    },{span:flash?1.016:dark?1.631:1.334,min:.639,limit:10});
  }
  displayUnit(r,'inkRail',0,depth-.151,[0,-1],Math.min(3.441,width-.89),.254,1.951,wood);
}
