import {bays,displayUnit,salesDesk,wallBays} from './retail-plan.js';

// The store keeps its business record and prices. Its stock, fittings and
// décor are illustrative and remain stable when the block streams back in.
const schemes=[
  // name, walls, floor, rack, second timber, hardware, fascia, light
  ['reserve','#e4d8bd','#886344','#482922','#955438','#c9985a','#542633',0xffdfb3],
  ['vine','#e7e1ce','#ddc8a9','#978263','#b49a71','#a56237','#375952',0xffefd9],
  ['cellar','#d1beac','#6c6661','#583e31','#ba915f','#383536','#30372c',0xffe2bc],
  ['pop','#ded7bf','#afa795','#373734','#71695f','#aba69b','#962521',0xfff4df],
  ['cobalt','#d9ccb4','#a38363','#ab784b','#d3a473','#bc935b','#283660',0xfff0d4]
];
const signNames=['RED','WHITE','SPARKLING','ROSÉ','SPIRITS','FORTIFIED'];
export function wineMerchant(r){
  const {name=''}=r.place, {seed,width,half,depth}=r;
  const index=/discount|warehouse|liquor mart|superstore/i.test(name)?3:
    /cave|cellars?|barrel/i.test(name)?2:seed%schemes.length;
  const [merchant,wall,floor,feature,oak,metal,accent,light]=schemes[index];
  const side=seed&64?1:-1;
  const rear=index===1 || index===4 || depth<5.9;
  const high=index===0||index===2;
  r.wall=wall;r.floor=floor;
  r.finish={merchant,feature,oak,metal,accent,ink:'#f0e3c2',floor:high||index===4?'wood':'tile',
    side,brick:index===2,signNames,rear};
  r.light={color:light,power:high?56:68,ceiling:high?'#3a312b':'#f5eddc',
    height:high?2.395:2.62,recessed:true,strip:index===3?'#fff8e2':null};
  const add=(...args)=>displayUnit(r,...args);
  const cabinet=.384;
  let desk;
  if(rear){
    desk=salesDesk(r,0,depth-1.624,[0,-1],Math.min(width-1.916,2.766),.68,feature,{screen:true,clerk:side*.604,height:1.023});
  }else{
    const b=width<5.33?2.524:1.706;
    desk=salesDesk(r,side*(half-1.098),b,[-side,0],1.886,.659,feature,{screen:true,clerk:.217,height:1.023});
  }
  const offset=(seed>>>7)%6;
  const end=depth-(rear?2.416:.516);
  const backWidth=width-.341;
  bays(-backWidth/2,backWidth/2,1.32,.831,(a,w,i)=>{
    add('wineBay',a,depth-.244,[0,-1],w,.44,2.312,feature,{stock:(offset+i+2)%6});
  });
  for(const wall of [-1,1]){
    const start=!rear && wall===side ? desk.b+desk.d/2+.66 : .796;
    const cold=wall===side&&index===3;
    const run=(b,span,i,n,low=false)=>{
      const shape=low?'wineBin':'wineBay';
      const width=low?.497:cabinet;
      const t=add(shape,wall*(half-width/2-.043),b,[-wall,0],span,width,
        low?.706:high?2.312:1.977,feature,{stock:((side===wall?1:3)+i+offset)%6});
      t.cold=cold&&i===n-1&&!low;
      t.low=low;
    };
    wallBays(r,wall,start,end,run,{span:high?1.17:1.54,min:.81,sill:(...args)=>run(...args,true)});
    if(rear && depth<5 && end<1.63 && wall===side)
      add('wineBin',wall*(half-.282),.685,[-wall,0],.816,.436,.62,oak,{stock:2});
  }
  // Keep a full metre by the desk, even between the end of an island and
  // a narrowed entrance. Racks are not mirrored across the path to the till.
  const from=rear?2.084:Math.max(3.08,desk.b+.84);
  const to=depth-(rear?3.124:1.67);
  if(to-from<.92)return;
  const span=Math.min(1.74,width-3.155);
  if(index===2||index===4){
    const count=width>=6.53?2:1;
    for(let i=0;i<count;i++){
      const a=(i-(count-1)/2)*2.36;
      bays(from,to,2.12,.889,(b,d,k)=>{
        const t=add('wineIsland',a,b,[i?1:-1,0],d,.91,index===4?.694:1.018,oak,{stock:(i+k+offset)%6});
        t.trough=true;
      },3);
    }
  }else{
    const count=Math.max(1,Math.min(4,Math.floor((to-from+.94)/2.16)));
    const pitch=(to-from+.76)/count;
    for(let i=0;i<count;i++){
      const a=width<6?0:index===1?((i%2)-.5)*1.412:-side*.386;
      add('wineIsland',a,from+(i+.5)*pitch-.38,[0,-1],span,Math.min(1.039,pitch-.81),
        index===3?.85:.73,oak,{stock:(offset+i)%6});
    }
  }
}
