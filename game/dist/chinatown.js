// Independent storefront identities. An explicit specialty takes priority.
// Unnamed and general kitchens use a stable choice for this address.
export function chineseKitchen(place,seed){
  if(place.kind!=='chinese')return null;
  const name=place.registeredName||place.name||'';
  if(/noodle|yun\s*nan|lan\s*zhou|ramen|soup|mi ?xian|拉麵|米線/i.test(name))return 'noodle';
  if(/hong ?kong|canton|cha chaan|港式|茶餐廳/i.test(name))return 'teaRoom';
  if(/dumpling|dim ?sum|bao|steam|bakery|cafe|餃|點心/i.test(name))return 'buns';
  return ['wok','noodle','wok','buns','teaRoom','wok','noodle'][seed%7];
}

export const lunchSpecials={
  noodle:['Rice noodle soup','Wonton soup','Pork dumplings'],
  buns:['Roast pork bun','Pork dumplings','Pineapple bun','Hot tea'],
  teaRoom:['Hong Kong milk tea','Pineapple bun','Roast pork bun','Wonton soup'],
  wok:['Chicken lo mein','Can of soda'],
};

// Two versions of each family share service conventions. Change the
// materials, pattern scale, trim, display photographs and table spacing.
const kitchens={
  noodle:{
    headline:'Rice noodles',sign:'米線',tiles:[0,5,7,1],floor:'wood',
    sets:[['#263d43','#d39a5b','#ebe0c9','#96785c','#b2452d','#46362a'],['#623331','#c79454','#f1deac','#967053','#315355','#392120']]
  },
  teaRoom:{
    headline:'Tea room',sign:'茶餐廳',tiles:[8,2,5,3],floor:'tile',
    sets:[['#13695e','#d0a968','#f6ebc7','#d4c6ad','#215e51','#e3ddcc'],['#106666','#dea142','#fdf3d5','#decfb5','#a54d2e','#f6eccf']]
  },
  buns:{
    headline:'Fresh buns',sign:'點心',tiles:[2,3,1,8],floor:'stone',
    sets:[['#8c2921','#d8b576','#f5dba8','#b99c7e','#572c21','#51291e'],['#95372f','#d9b368','#f1e3c4','#a89172','#283e31','#633825']]
  },
  wok:{
    headline:'Wok kitchen',sign:'小炒',tiles:[4,6,7,1],floor:'tile',
    sets:[['#8a2521','#d4a049','#fff3db','#c2b9a6','#9a3931','#eae5cc'],['#205451','#e39956','#e3e7d1','#a59f87','#793530','#eae7de']]
  }
};

export function diningRoom(r){
  const family=chineseKitchen(r.place,r.seed);
  if(!family)return;
  const spec=kitchens[family],variant=(r.seed>>>11)%2;
  const [feature,accent,wall,surface,seat,ceiling]=spec.sets[variant];
  const compact=r.depth<5.7,tea=family==='teaRoom',buns=family==='buns',wok=family==='wok';
  const deep=!compact && r.width>5.6;
  const aisle=deep && (buns || wok && (r.seed>>>19)%3===0) && r.depth>=8.4;
  const lead=wok?spec.tiles[(r.seed>>>15)%3]:spec.tiles[0];
  const line=[lead,...spec.tiles.filter(tile=>tile!==lead)];
  r.floor=surface;r.wall=wall;
  r.light={color:tea?0xfff3df:wok?0xfff2db:0xffe0bb,power:tea?67:wok?68:63,
    recessed:true,ceiling,height:wok?2.96:2.59};
  Object.assign(r.finish,{family,variant,feature,accent,ink:wall,seat,floor:spec.floor,
    headline:spec.headline,sign:spec.sign,cover:line,brick:false,entryDepth:!compact && !tea?1.08:0,entry:'stone'});
  return {aisle,booth:tea||buns&&variant===0,trim:feature,brass:accent,seat,
    deskWidth:tea?3.78:buns?3.32:wok?3.58:4.22,
    inset:compact?1.56:2.52+(tea?.29:wok?.08:.155),
    pitch:tea?2.41:buns?2.33:1.92+((r.seed>>>6)%5)*.066};
}

export function diningSeats(r,plan,deskB,sideLine,prop){
  const f=r.finish,side=sideLine?1:-1;
  const banquette=plan.booth && r.width>=5.1;
  const end=sideLine?r.depth-2.08:deskB-(banquette?1.26:1.08);
  const wall=side*(r.half-(banquette?.827:.788));
  const start=banquette?2.15:1.952+((r.seed>>>3)%5)*.041;
  const count=1+Math.floor((end-start)/plan.pitch);
  for(let i=0;i<count;i++){
    const b=start+i*plan.pitch;
    if(banquette){
      r.booth(wall,b,plan.seat);
    }else{
      r.add(wall,b,.868,.672,.757,f.variant?'#f2d696':'#9d5632',0,true,'table');
      for(const sign of [-1,1])r.seat(wall,b+sign*.642,0,-sign,0,plan.seat,.44,.43,.46);
    }
    // The side tray is away from the centre used by a served plate.
    prop('tableSupplies',wall+side*(banquette?.439:.318),b,.203,.326,.185,f.seat,{y:banquette?.74:.757,solid:false});
  }
  if(sideLine || r.width<5.89 || deskB<3.62)return;
  if(f.family==='teaRoom' && r.width>6.28){
    // Leave a drinks fridge by the till in a full-size dining room.
    const cooler=deskB>6.67 && r.width>6.85;
    for(let i=0;i<count;i++){
      const b=start+i*plan.pitch;
      if(b>deskB-(cooler?3.173:1.59))break;
      r.booth(-wall,b,plan.seat);
      prop('tableSupplies',-wall+.439,b,.203,.326,.185,f.seat,{y:.74,solid:false});
    }
    if(cooler)prop('cooler',r.half-.358,deskB-1.426,.61,1.002,1.88,'#a6aeaa',{face:[-1,0]});
  }else if(f.family!=='wok'){
    const from=1.12,to=deskB-1.54;
    if(to-from<.86)return;
    // A row of individual seats facing the service rail.
    const a=r.half-.304,n=Math.floor((to-from)/.86),pitch=(to-from)/n;
    // One claim per place setting. The server can reach a specific stool,
    // and each plate gets its own spot on the shared counter.
    for(let i=0;i<n;i++){
      const b=from+pitch*(i+.5);
      r.add(a,b,.50,pitch-.002,1.019,f.accent,0,true,'table').more={rail:true};
      r.seat(a-.594,b,1,0,.26,f.seat,.397,.397,.72,'stool');
    }
  }else if(deskB>4.58){
    prop('cooler',r.half-.32,Math.min(2.25,deskB-1.64),.54,1.06,1.85,'#a6aeaa',{face:[-1,0]});
    if(deskB>7.16)r.seat(r.half-.39,4.48,-1,0,0,plan.seat,.52,1.94,.46,'bench');
  }
}
