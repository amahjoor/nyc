// Keep the same specialty on the order board, the rack and the server's
// plate. The name supplied by the storefront index survives map packing.
export function houseSlice(place){
  const name=place.registeredName||place.name||'';
  if(/famous ben.?s|palermo/i.test(name))return 'Palermo slice';
  if(/lucia pizza|vodka pizza/i.test(name))return 'Vodka slice';
}
export const sliceNames=['Slice','Pepperoni slice','White slice','Mushroom slice',
  'Margherita slice','Vodka slice','Sicilian slice','Hot honey slice','Palermo slice'];

export function sliceOrder(place,listed,pizza){
  const row=houseSlice(place);
  const rank=pizza==='sicily'?[6,1,0,2,5,7,3,4]:pizza==='pan'?[1,7,5,6,0,3,2,4]:
    pizza==='coal'?[4,0,3,1,2,5,6,7]:[0,1,2,4,3,5,7,6];
  const items=[...new Set([row,...listed.map(item=>item.name)])];
  const flavors=items.map(name=>sliceNames.indexOf(name)).filter(i=>i>=0);
  const first=flavors.filter(i=>!rank.includes(i)||sliceNames[i]===row);
  const rest=rank.filter(i=>flavors.includes(i));
  return [...new Set([...first,...rest,...rank])];
}
