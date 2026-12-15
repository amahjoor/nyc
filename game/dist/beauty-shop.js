import {placeName} from './places.js';
import {displayUnit,tradeDesk,wallBays} from './retail-plan.js';

const finishes=[
  ['colour','#dec7b9','#b9a994','#532e3c','#e5ae94','#f7eae0','#422d33','LIPS   •   FACE   •   EYES','COMPLEXION','COLOUR'],
  ['essence','#eae5d8','#ccc1ae','#173d38','#c59762','#ffe9ce','#875638','EAU DE PARFUM    /    NEW YORK','SCENT LIBRARY','FRAGRANCE'],
  ['skin','#e3d6c5','#b59e89','#8c684e','#d7b990','#fff2d6','#b48659','BOTANICALS   •   BATH   •   BODY','SKINCARE','BATH & BODY']
];

// Set the department independently of the light and shelf finishes.
function department(name,seed){
  if(/\b(MAC COSMETICS|M\.A\.C|MAKE[ -]?UP|LIPSTICK|LIP LAB)\b/.test(name))return 0;
  if(/\b(SEPHORA|ULTA)\b/.test(name))return (seed>>>5)%3===1?1:0;
  if(/(PERFUM|PARFUM|FRAGRANCE|SCENT|LE LABO)/.test(name))return 1;
  if(/(SKIN|BATH|BODY|KIEHL|AESOP|GLOSSIER|THE ORDINARY|SOAP|LOTION)/.test(name))return 2;
  return (seed>>>5)%finishes.length;
}

const alternate=[
  ['#d4d0cc','#8b8882','#242328','#bcab99','#f5eee6','#353337'],
  ['#e5d6c4','#a47453','#342936','#d6ae73','#fae7ce','#715349'],
  ['#f6e5de','#ddcbc2','#a86560','#ba7461','#fff8ed','#dfb6ac']
];

export function beautyShop(r){
  const {seed,width,half,depth}=r;
  const name=(r.place.registeredName||r.place.name||'').toUpperCase();
  const range=department(name,seed),base=finishes[range];
  const beauty=base[0],[line,left,right]=base.slice(-3);
  const second=/MAC COSMETICS|GLOSSIER/.test(name) || (seed>>>13)%3===1;
  const [wall,floor,feature,accent,ink,wood]=second?alternate[range]:base.slice(1);
  const skin=beauty==='skin',colour=beauty==='colour';
  r.wall=wall;r.floor=floor;
  r.finish={beauty,feature,accent,ink,wood,line,zones:[left,right],title:placeName(r.place),
    floor:skin&&!second?'wood':'stone',slats:skin&&!second};
  r.light={color:skin?0xffebcf:0xfff6ec,power:colour?83:76,track:true,height:2.81,ceiling:colour?feature:'#efe8db'};
  const side=seed&1?1:-1;
  const layouts=skin?['offset','along']:colour?['back','offset']:['along','back'];
  const desk=tradeDesk(r,{side,layout:layouts[(seed>>>4)&1],length:skin?2.754:2.392,
    body:wood,trim:accent,top:ink});
  let cases=0;
  for(const s of [-1,1]){
    const face=[-s,0],end=desk.wallEnd(s);
    // Leave the reveal of a wraparound window open. The case is low
    // enough to see over. A vanity, unlike a case, needs a wall.
    const low=(b,w)=>{
      cases++;
      displayUnit(r,'showcase',s*(half-.323),b,face,w,.552,1.036,wood,
        {more:{items:'essence',style:skin?'fluted':'stone',felt:ink}});
    };
    const start=1.563;
    if(end-start<.784)continue;
    wallBays(r,s,start,end,(b,w,i,n)=>{
      if(s===-1 && n>1 && i===(colour?0:1) && !skin){
        displayUnit(r,'stylingStation',-half+.251,b,[1,0],Math.min(w,1.638),.434,2.546,wood,
          {more:{opening:colour?'oval':'stepped',index:i,panel:feature,beauty}});
      }else if(s===1 && !cases && i===0)low(b,w);
      else displayUnit(r,'beautyShelf',s*(half-.232),b,face,w,.393,2.122,wood,{more:{bay:i+(s>0?2:0)}});
    },{sill:low,span:second?1.426:1.788,min:.752,limit:4});
  }
  if(!cases){
    displayUnit(r,'showcase',side*(half-.33),1.98,[-side,0],.805,.56,1.036,wood,
      {more:{items:'essence',style:'fluted',felt:ink}});
  }
  // Independent discovery tables at staggered heights. Shallow shops
  // keep the stock against the wall and the middle free.
  const run=desk.centreEnd-2.461;
  if(width>=4.857 && run>=.822){
    const n=Math.min(3,1+Math.floor((run-.822)/2.39));
    for(let i=0;i<n;i++){
      const long=skin || (!colour && i%2===1) || (colour && second && i===1);
      const x=side*(i%2?1:-1)*Math.min(.423,(width-4.857)*.16);
      const b=2.43+(i+.5)*run/n;
      const w=Math.min(long?1.584:colour?1.974:1.467,width-3.314-Math.abs(x)*2);
      displayUnit(r,'testerBar',x,b,long?[side,0]:[0,-1],long?Math.min(w,run/n):w,.749,(i+Number(second))%2?.936:skin?.817:.865,wood,
        {more:{line:colour?i%2?'skin':'colour':skin?'skin':'essence'}});
    }
  }
  // A narrow illuminated ledge behind the cashier also keeps the small
  // corner locations stocked when their walls are almost all glass.
  displayUnit(r,'scentRail',0,depth-.12,[0,-1],Math.min(3.299,width-.71),.201,.633,wood,
    {solid:false,y:1.223});
}
