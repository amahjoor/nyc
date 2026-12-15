// Retain only the first round from a paid check at each recent venue.
// Never save menu text, prices, tips or references to live room objects.
const limit=24;
const validItem=id=>typeof id==='string' && id.length<=128 && /^meal-[a-z]+-[a-z0-9-]+$/.test(id);
const validPlace=id=>typeof id==='string' && id.length>0 && id.length<=160;

export function readRegulars(saved){
  const recent=[];
  if(!Array.isArray(saved))return recent;
  for(const row of saved.slice(0,limit)){
    if(!row || !validPlace(row.place) || recent.some(r=>r.place===row.place) ||
      !Number.isInteger(row.staff) || row.staff<0 || row.staff>127 ||
      !Array.isArray(row.items) || row.items.length<1 || row.items.length>2 ||
      !row.items.every(validItem) || new Set(row.items).size!==row.items.length)continue;
    recent.push({place:row.place,staff:row.staff,items:row.items.slice(),
      repeats:Number.isInteger(row.repeats)?Math.max(1,Math.min(99,row.repeats)):1});
  }
  return recent;
}

export function rememberRound(bag,ticket){
  const first=ticket.firstRound,place=String(ticket.shop??'');
  if(!ticket.paid || !ticket.tender || !first || !validPlace(place) || first.staff<0 ||
     !first.items.length || first.items.length>2 ||
     !first.items.every(d=>['table','eaten','packed'].includes(d.state) && validItem(d.food.id)))return;
  const items=first.items.map(d=>d.food.id);
  const recent=bag.regulars||[];
  const previous=recent.find(r=>r.place===place);
  const same=previous && previous.staff===first.staff && previous.items.length===items.length &&
    previous.items.every((id,i)=>id===items[i]);
  const row={place,staff:first.staff,items,repeats:same?Math.min(99,previous.repeats+1):1};
  bag.regulars=[row,...recent.filter(r=>r.place!==place).slice(0,limit-1)];
}

// Resolve the whole order against today's menu. Never substitute an item
// or fill both the plate and the glass slots with drinks from a bad save.
export function returningOrder(bag,room,server,menu){
  const previous=bag.regulars?.find(r=>r.place===String(room.place.id));
  if(!previous)return;
  const items=previous.items.map(id=>menu.find(d=>d.food.id===id));
  if(items.some(d=>!d) || items.length===2 && items[0].drink===items[1].drink)return;
  return {items,known:room.staff.indexOf(server.spot)===previous.staff,usual:previous.repeats>=2};
}
