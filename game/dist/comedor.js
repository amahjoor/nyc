import {counterSeats} from './counter-seats.js';

// Small lunch counters, taquerías and neighbourhood dining rooms.
// Each house has a service format and furniture, chosen once per address.
const rooms={
  // primary, trim, walls, wainscot, seat, top, ceiling, light, shades,
  // seating, pictures, pattern
  habana:['#195953','#df9750','#f5e0b6','#aaccb3','#923e27','#ecd5ae','#fbeecb',0xffeac6,'school',
    'diner',[9,4,8,1],14],
  fritura:['#9e3027','#e2ac33','#f8f0db','#dfd3ae','#942820','#e7dec6','#f8ecd6',0xffefd7,'bell',
    'rail',[5,6,4,8],13],
  fonda:['#416957','#ac743d','#ebc088','#704130','#78342b','#9c5f36','#704737',0xffdfb1,'drum',
    'booth',[7,6,8,4],15],
  patio:['#8a3b26','#b38d56','#f2ddba','#bc6741','#315345','#d9ad6f','#f2e5cb',0xffdea6,'pleat',
    'pairs',[6,7,10,5],13],
  roti:['#0f5857','#dea03d','#ffd382','#3da193','#235e52','#edd2a0','#f0e7c8',0xffedd0,'school',
    'rail',[11,5,10,4],14],
  grill:['#274a32','#c79343','#d3bd83','#584333','#9e482c','#995735','#45392a',0xffd293,'bell',
    'pairs',[10,11,8,6],15],
  veranda:['#165256','#be8a4c','#f8eccd','#70967b','#397054','#995635','#5c4b3b',0xffdeb4,'drum',
    'booth',[11,10,8,9],14],
  pastor:['#9e2920','#ebaa39','#f8e1aa','#377356','#b13420','#d2ba98','#f5ebd2',0xffefd6,'bell',
    'rail',[2,1,0,3],13],
  milpa:['#173c65','#c38142','#f3ddb1','#29559b','#aa4930','#a25c38','#674b3c',0xffdeb4,'globe',
    'booth',[0,3,1,2],12],
  maguey:['#855434','#b08558','#ead5b2','#c37a57','#577553','#885032','#d9b887',0xffdbac,'drum',
    'pairs',[3,0,1,10],13]
};

export function comedorStyle(place,seed){
  const {kind}=place,name=place.registeredName||place.name||'';
  if(!['latin','mexican','caribbean'].includes(kind))return;
  if(/habana|havana|cubana?|caf[eé] con leche/i.test(name))return 'habana';
  if(/frit(o|ura)|cuchifrit|jagua|lechon|pernil|sazon|sazón/i.test(name))return 'fritura';
  if(kind==='mexican'){
    if(/taquer[ií]a|tac[oa]|burrito|chipotle|birria|pastor/i.test(name))return 'pastor';
    if(/mezcal|maguey|agave|crudo|playa/i.test(name))return 'maguey';
    if(/puebla|oaxa[ck]|milpa|fonda|poblana|lup[eí]/i.test(name))return 'milpa';
    return ['milpa','pastor','maguey'][(seed>>>9)%3];
  }
  if(kind==='caribbean'){
    if(/roti|bake|trini|patty|patties|golden krust/i.test(name))return 'roti';
    if(/jerk|grill|peppa|bbq|barbe[cq]/i.test(name))return 'grill';
    return ['veranda','roti','grill'][(seed>>>13)%3];
  }
  if(/\btacos?\b|taquer[ií]a/i.test(name))return 'pastor';
  if(/brasa|fonda|pollo|colombi|paisa|gaucho/i.test(name))return 'fonda';
  if(/tapas|vino|iberi|boquer[ií]a|brasil|brazil|argenti|estancia|tia pol/i.test(name))return 'patio';
  return ['patio','fritura','fonda'][(seed>>>7)%3];
}

export function comedor(r,steam){
  const type=comedorStyle(r.place,r.seed);
  if(!type)return;
  const [feature,accent,wall,lower,seat,wood,ceiling,color,lamp,setting,tiles,pattern]=rooms[type];
  const fast=setting==='rail',older=setting==='diner';
  const variant=(r.seed>>>15)%3;
  const compact=r.depth<5.7;
  const aisle=!compact && r.width>=5.09 && (steam || fast && variant===0 && r.depth>=7.6);
  const deskWidth=older?3.772:fast?3.10+variant*.377:3.361+variant*.29;
  r.floor=fast?'#d1b894':type==='grill'?'#905d40':'#b27951';
  r.wall=wall;
  r.light={color,power:fast?70:older?67:60,height:fast?2.598:2.455,recessed:true,ceiling};
  Object.assign(r.finish,{comedor:type,variant,feature,accent,seat,wood,lower,setting,lamp,ink:wall,tiles,
    sheet:9,pattern,prints:[],floor:'tile',fast,entryDepth:compact?0:.91,entry:'stone'});
  return {aisle,run:1.864,deskB:2.546,bags:.756,trim:feature,brass:accent,seat,deskWidth,serve:comedorSeats,
    inset:compact?1.56:2.63+(fast?.056:variant*.134),pitch:fast?1.893:2.08};
}

function comedorSeats(r,plan,deskB,sideLine,prop){
  const {setting,fast}=r.finish;
  // Reserve both jars in the plan before the checkout hardware is fitted.
  if(sideLine && (fast||setting==='diner')){
    for(const j of [0,1])prop('aguaFresca',-r.half+1.36,deskB-.761+j*.304,.287,.284,.47,j?'#efba60':'#812425',
      {solid:false,y:1.01,face:[1,0],milk:!!j});
  }
  counterSeats(r,plan,deskB,sideLine,prop);
}
