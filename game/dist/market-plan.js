// Counters, shelves, graphic standards and light temperature belong to
// the same tenant, chosen from the place identity before any name pun.
const grocers={
  luncheon:['#f0e2c9','#afac9e','#992725','#14604e','#e1ae5a','#7b4935','HOT  DELI','COLD  DRINKS'],
  avenue:['#ebdbb8','#afa393','#09503e','#c3482f','#f5ae31','#5b3929','DELI  &  GRILL','REFRESHMENTS'],
  overnight:['#e1e2db','#b3b4a7','#223750','#d34722','#f2bb35','#57403b','24  HOUR  DELI','ICE  COLD'],
  provisions:['#ebe4cf','#a08f76','#273832','#9e5733','#d1ad65','#805331','SANDWICHES','REFRIGERATED'],
  farm:['#e9dec5','#ae9e87','#3e6545','#996038','#e3bb62','#915f35','FRESH  PRODUCE','JUICE  &  DAIRY'],
  fruit:['#ece4ce','#b4b49b','#0a574e','#af462b','#ecac3d','#a37343','GREENGROCER','FRESH  EVERY  DAY'],
  natural:['#e9e7d7','#c5bba5','#6d483b','#536843','#d0ad70','#bb9569','PROVISIONS','DAIRY  &  JUICE'],
  value:['#e9e6d5','#c8bba9','#a32b2d','#265448','#f8bf43','#986c43','WEEKLY  SPECIALS','DAIRY  DEPT.'],
  city:['#dfded2','#bbbdb7','#203754','#167572','#d6a151','#875538','GROCERIES','COLD  DRINKS'],
  village:['#eee5cf','#beb4a6','#502a26','#29554a','#dba972','#62412c','MARKET','DRINKS  &  DAIRY'],
};

export function marketIdentity(r){
  const kind=r.place.kind,name=r.place.registeredName||r.place.name||'',n=r.seed>>>5;
  const farm=kind==='produce'||(kind==='bodega' && /\b(MARKET|GROCERY|PRODUCE|FRUIT)\b/i.test(name) && !/\b(DELI|SANDWICH|GRILL)\b/i.test(name));
  let key=farm?['farm','natural','fruit'][n%3]:
    kind==='bodega'?['luncheon','avenue','overnight','provisions'][n%4]:
    kind==='supermarket'?['value','city','village'][n%3]:['city','village','natural','farm'][n%4];
  if(!farm && kind==='bodega'){
    if(/\b24\s*(?:HRS?|HOURS?)\b/i.test(name))key='overnight';
    if(/\b(?:BAGELS?|LUNCH|GRILL)\b/i.test(name))key=n%2?'avenue':'luncheon';
  }
  const [wall,floor,feature,second,accent,wood,counter,chilled]=grocers[key];
  const natural=['natural','farm','village','provisions'].includes(key);
  r.wall=wall;r.floor=floor;
  r.light={color:natural?0xffe7c6:key==='overnight'?0xedf5ff:0xfff3dd,power:natural?66:75,recessed:true,height:natural?2.697:2.96};
  r.finish={grocer:key,farm,natural,floor:'tile',feature,second,accent,wood,ink:'#fff4db',title:r.place.name,
    line:'',zones:[counter,chilled],aisle:(r.seed>>>9)%4};
}
