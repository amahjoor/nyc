// A tab is a record of what reached the guest, including packed or
// finished courses. The pass and the kitchen still belong to the house.
const served=d=>d.state!=='ordered' && d.state!=='cooking' && d.state!=='pass';
const cents=n=>Math.round(n*100);
export const checkPrice=n=>'$'+n.toFixed(2);
export const gratuity=(due,rate)=>Math.round(cents(due)*rate)/100;

export function amountDue(items){
  let total=0;
  for(const dish of items)if(served(dish))total+=cents(dish.price);
  return total/100;
}

export function guestCheck({room,table,items},server){
  const places=table.bar || table.shelf?room.seats.filter(s=>s.counterPlace && !!s.counterPlace.shelf===!!table.shelf).map(s=>s.counterPlace):
    room.things.filter(t=>t.shape==='table');
  const number=places.indexOf(table)+1;
  const seat=(table.bar?'Bar':table.shelf?'Counter':'Table')+(number?' '+String(number).padStart(2,'0'):'');
  const lines=[];
  for(const dish of items){
    if(!served(dish))continue;
    const name=dish.item.name,unit=cents(dish.price);
    const found=lines.find(line=>line.name===name && line.unit===unit);
    if(found)found.count++;
    else lines.push({name,unit,count:1});
  }
  return {place:room.place.name,seat,server,total:amountDue(items),
    lines:lines.map(({name,unit,count})=>({name,count,amount:count*unit/100}))};
}

// Use text nodes for names sourced from the city map. The small copy
// printed on the table and this accessible copy come from the same ticket.
export function displayCheck(element,check){
  function row(left,right,kind){
    const line=document.createElement('span'),label=document.createElement('span'),value=document.createElement('b');
    line.className=kind;
    label.textContent=left;value.textContent=right;
    line.append(label,value);
    return line;
  }
  const items=check.lines.map(({count,name,amount})=>row(count+' × '+name,checkPrice(amount),'check-item'));
  element.replaceChildren(row(check.seat,check.server,'check-staff'),...items,
    row('Total',checkPrice(check.total),'check-total'));
  element.scrollTop=0;
}

const NAMES=['Marisol','Dante','Priya','Jo','Andre','Mei','Tasha','Luis','Nina','Sam','Farah','Kevin','Rosa','Malik','Ines','Theo'];
/** The name on a member of staff's apron: the same person keeps it. */
export function staffName(view,actor) {
  if(actor.name)return actor.name;
  const place=view.plan.place, index=view.actors.indexOf(actor);
  let h=2166136261;for(const c of String(place.id??place.name??''))h=Math.imul(h^c.charCodeAt(0),16777619);
  return actor.name=NAMES[((h>>>0)+index*5)%NAMES.length];
}
