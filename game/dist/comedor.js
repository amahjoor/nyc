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
  return {aisle,run:1.864,deskB:2.546,bags:.546,trim:feature,brass:accent,seat,deskWidth,serve:comedorSeats,
    inset:compact?1.56:2.63+(fast?.056:variant*.134),pitch:fast?1.893:2.08};
}

function comedorSeats(r,plan,deskB,sideLine,prop){
  const f=r.finish,{setting,variant,fast}=f;
  const side=sideLine?1:-1;
  // Reserve both jars in the plan before the checkout hardware is fitted.
  if(sideLine && (fast||setting==='diner')){
    for(const j of [0,1])prop('aguaFresca',-r.half+1.36,deskB-.761+j*.304,.287,.284,.47,j?'#efba60':'#812425',
      {solid:false,y:1.01,face:[1,0],milk:!!j});
  }
  const last=sideLine?r.depth-1.022:deskB-.629;
  // The opening behind the last table belongs to the staff.
  const from=1.286+variant*.109;
  function pictures(s,first,back){
    const skip=r.returns.find(t=>t.side===s)?.length||0;
    const head=Math.max(skip+.217,first);
    const height=fast?.714:setting==='diner'?.687:.818;
    const n=Math.min(fast?4:3,Math.floor((back-head+.35)/(height+.616)));
    const shift=(n===1?0:(r.seed>>>4)%n)+(s===side?0:2);
    for(let i=0;i<n;i++){
      const b=head+(back-head)/n*(i+.5);
      f.prints.push({side:s,a:s*r.half,b,h:height,up:fast?1.407:1.299,tile:f.tiles[(shift+i)%4],offset:.033});
    }
  }
  function stools(s,lo,hi){
    const n=Math.floor((hi-lo)/.914);
    if(n<1)return;
    const seat=s*(r.half-.92),pitch=(hi-lo)/n;
    for(let i=0;i<n;i++){
      const b=lo+(i+.5)*pitch;
      const t=r.add(s*(r.half-.318),b,.521,pitch-.006,1.026,f.wood,0,true,'table');
      t.more={rail:true,side:s};
      r.seat(seat,b,s,0,.255,f.seat,.396,.396,.721,'stool');
    }
  }
  function run(s,lo,hi,kind){
    const pairs=kind==='pairs' && r.width>=5.6;
    const booth=(kind==='booth'||kind==='diner') && r.width>=5.17;
    const pitch=pairs?1.674:booth?2.318:plan.pitch;
    const count=Math.floor((hi-lo)/pitch);
    if(!count)return;
    const span=Math.min((hi-lo)/count,pitch+.215);
    const a=s*(r.half-(pairs?1.006:booth?.788:.621));
    const start=lo+(hi-lo-span*count)*.5;
    for(let j=0;j<count;j++){
      const b=start+(j+.5)*span,slot=r.things.length;
      if(booth)r.booth(a,b,f.seat);
      else if(pairs)r.table(a,b,f.wood,f.seat);
      else {
        r.add(a,b,.804,.691,.751,f.wood,0,true,'table');
        for(const k of [-1,1])r.seat(a,b+k*.643,0,-k,0,f.seat,.439,.432,.459);
      }
      const table=r.things[slot];
      table.more={side:s,across:pairs};
      prop('tableSupplies',pairs?a:a+s*(booth?.429:.284),pairs?b+.273:b,.198,.147,.185,f.seat,
        {solid:false,y:table.h,face:pairs?[0,-1]:[-s,0]});
    }
  }
  let cutoff=last;
  const fridge=r.width>5.57 && last>4.53 && (fast || setting==='diner' || variant===1);
  const coldSide=sideLine?1:-side;
  const coldAt=sideLine?last-.643:Math.min(2.03,last-.71);
  if(fridge){
    prop('cooler',coldSide*(r.half-.365),coldAt,.611,1.118,1.956,'#d4d6c9',{face:[-coldSide,0]});
    if(sideLine)cutoff=coldAt-.705;
  }
  // For the long servery, mix a stand-up ledge with two-tops on the
  // public side. Shorter leases use a single choice of seating.
  const ledge=fast && sideLine && cutoff-from>4.78;
  if(ledge){
    const take=variant===2?2.977:2.063;
    stools(side,from,from+take);
    run(side,from+take+.146,cutoff,'chairs');
  }else if(fast && sideLine)stools(side,from,cutoff);
  else run(side,from,cutoff,setting);
  // In a broad room a communal top is split into serviceable places.
  // A guest can sit at any pair without another diner's plate moving.
  if(sideLine && r.width>=6.66 && r.depth>=8.3 && (f.fast || variant!==1)){
    const n=Math.min(4,Math.floor((cutoff-2.88)/1.057));
    const a=setting==='pairs'?-.049:.177,span=1.061;
    for(let j=0;j<n;j++){
      const b=2.903+span*(j+.5);
      const t=r.add(a,b,.772,span-.002,.749,f.wood,0,true,'table');
      t.more={across:true,shared:true};
      for(const s of [-1,1])r.seat(a+s*.642,b,-s,0,0,f.seat,.447,.434,.457);
      prop('tableSupplies',a,b+.344,.214,.153,.189,f.seat,{solid:false,y:t.h,face:[0,-1]});
    }
  }
  if(!r.seats.length){
    // Turn a window ledge into a one-seat counter when a pair would
    // obstruct the kitchen. Use the wider jamb on a skewed lot.
    const s=sideLine?side:r.skew<-.21?-1:1;
    stools(s,.314,Math.min(sideLine?cutoff:deskB-.484,2.538));
  }
  pictures(side,.51,Math.max(1,cutoff));
  // An oblique window can run the whole length of a small dining room.
  // A visible stretch behind the host is enough for a single framed sign.
  if(!f.prints.length && !sideLine)pictures(side,.189,deskB+.477);
  if(!sideLine && r.width>5.77 && deskB>4.12){
    const lo=fridge?coldAt+.814:1.511;
    if(fast || setting==='diner' || variant===1)stools(-side,lo,last-.24);
    else if(r.width>6.29)run(-side,lo,last-.08,setting==='booth'?'chairs':'booth');
    pictures(-side,fridge?lo:.73,deskB-.593);
  }
}
