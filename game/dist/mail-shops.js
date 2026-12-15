import {placeName} from './places.js';
import {displayUnit,tradeDesk,wallBays} from './retail-plan.js';

const palettes={
  branch:['#ece6d9','#b1aa97','#203b55','#b44039','#637884','RETAIL SERVICES'],
  hall:['#d9cbae','#bdab93','#45332b','#bd9552','#664731','MAIL   /   STAMPS   /   PARCELS'],
  express:['#eae8e0','#ada9a1','#373451','#dc692a','#565967','PRINT   •   PACK   •   SHIP'],
  parcels:['#f0ece1','#ac9680','#423629','#ce9c44','#896740','PACKING   /   SHIPPING'],
  studio:['#dddbce','#9a978b','#1e4a51','#cf8c51','#977251','COPIES   /   POSTERS   /   BINDING']
};

function service(r){
  const name=(r.place.registeredName||r.place.name||'').toUpperCase();
  if(/\bUPS\b/.test(name))return 'parcels';
  if(/\bFED\s?EX\b/.test(name))return 'express';
  if(r.place.kind==='postoffice')return r.seed&8?'branch':'hall';
  if(/(PRINT|GRAPHIC|IMAGES|COPY|PHOTO)/.test(name))return 'studio';
  return ['studio','parcels','express'][(r.seed>>>4)%3];
}

export function mailShop(r){
  const {seed,depth,width,half}=r,postal=r.place.kind==='postoffice';
  const mail=service(r),grand=mail==='hall',studio=mail==='studio';
  const [wall,floor,feature,accent,wood,line]=palettes[mail];
  const side=seed&1?1:-1;
  const zones=postal?['PARCELS','P.O. BOXES']:['SELF SERVICE','SUPPLIES'];
  r.wall=wall;r.floor=floor;
  r.finish={mail,postal,feature,accent,ink:'#fff2d9',line,title:placeName(r.place),
    floor:grand?'stone':studio?'wood':'tile',zones:side===1?zones:zones.reverse(),slats:grand};
  r.light={power:grand?62:78,color:grand?0xffebcb:0xfff9f1,recessed:!studio,track:studio,
    height:grand?2.628:studio?2.81:2.98,ceiling:grand?'#bfac8a':'#e5e4e0'};
  const layouts={hall:'back',express:'along',parcels:'back',studio:seed&4?'offset':'back',branch:seed&4?'offset':'along'};
  const layout=layouts[mail];
  const {t,wallEnd,centreEnd,along}=tradeDesk(r,{side,layout,length:grand?3.5:2.815,body:wood,
    top:grand?'#dfceab':'#d7d5c9',trim:accent,clerk:.088});
  // The balance sits on the free end of the actual checkout counter.
  const [da,db]=t.face,offset=(da?t.d:t.w)*.5-.343;
  displayUnit(r,'parcelScale',t.a-db*offset,t.b+da*offset,t.face,.54,.509,.37,'#5c6365',
    {solid:false,y:t.h});
  const near=1.569;
  for(const s of [-side,side]){
    // A short shop may still have ample room beside the desk. A
    // full-width aisle behind the clerk is more important than extra
    // stock, so only use the far end if the customer can walk past.
    const gap=half-s*t.a-t.w*.5;
    const end=!along && gap>1.91?depth-.77:wallEnd(s);
    const add=(shape,b,w,d,h,color)=>displayUnit(r,shape,s*(half-d*.5-.071),b,[-s,0],w,d,h,color);
    if(s===-side){
      const first=postal?.878:1.05;
      // The first machine always fits opposite the working end of
      // a cross-counter, including four-metre-deep copy shops.
      if(postal)add('parcelDrop',near+first*.5,.857,.696,1.321,feature);
      else add('copier',near+first*.5,.953,.764,1.232,'#d3d5d0');
      const next=near+first+.356;
      wallBays(r,s,next,end,(b,w,i)=>{
        if(postal)add(i%2?'mailSupplies':'labelKiosk',b,Math.min(w,1.422),.541,i%2?1.792:1.592,wood);
        else if(mail==='parcels')add(i%2?'mailSupplies':'labelKiosk',b,Math.min(w,1.338),.543,i%2?1.754:1.609,wood);
        else if(i===0 && w>=1.442)add('plotter',b,Math.min(w,1.858),.722,1.361,feature);
        else if(i===1 && !studio)add('labelKiosk',b,Math.min(w,1.181),.541,1.592,wood);
        else add('copier',b,Math.min(w,.951),.779,1.242,i%2?'#414546':'#dddcd2');
      },{span:postal?1.687:1.868,min:.93,limit:3});
    }else{
      wallBays(r,s,near,end,(b,w,i)=>{
        if(postal)add('poBoxes',b,w,.355,2.123,wood);
        else if(i===0 && w>=1.242)add('mailDesk',b,w,.597,.959,wood);
        else add('mailSupplies',b,w,.478,1.825,wood);
      },{span:postal?1.554:1.747,min:.82,limit:4,
        sill:(b,w)=>add('mailDesk',b,w,.551,.922,wood)});
    }
  }
  if(width>5.088 && centreEnd>4.261){
    const long=studio || width<6.327;
    const b=long?3.146:3.651;
    displayUnit(r,'mailDesk',0,b,long?[side,0]:[0,-1],long?1.797:1.996,.837,.929,wood);
  }
  // Let the clerk turn and pass behind the till in shallow shops.
  const supplies=width>=5.64 && !r.things.some(t=>t.shape==='mailSupplies');
  const far=!supplies && along && width>6?-side*.64:0;
  displayUnit(r,'parcelSort',far,depth-.17,[0,-1],Math.min(width-(supplies?2.952:1.479),3.22),.293,1.954,wood);
  if(supplies){
    displayUnit(r,'mailSupplies',-side*(half-.757),depth-.296,[0,-1],1.294,.498,1.768,wood);
  }
}
