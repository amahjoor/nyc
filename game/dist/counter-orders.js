import {beverage} from './shopping.js';
import {servingFor} from './food-catalog.js';

// Customers stay or take their order away on a separate schedule. If a
// trip down the menu lands on the same seating preference, start the
// next trip one row later. Each regular order eventually gets both turns.
function rotate(rows,number,period){
  const n=rows.length;
  if(!n)return;
  const shift=n%period===0?Math.floor(number/n):0;
  return rows[(number+shift)%n];
}

export function counterChoice(menu,finish,mode,number){
  if(finish?.bakery){
    const drink=number%2===0;
    const rows=menu.filter(item=>beverage(item)===drink && servingFor(item));
    // Each side of the pastry case sends one in three orders to go.
    return rotate(rows,Math.floor(number/2),3);
  }
  const drinks=menu.filter(beverage);
  if(mode==='bar')return rotate(drinks,number,3);
  if(['pearl','matcha','press'].includes(finish?.cafe)){
    const signature=drinks.find(item=>item.name===finish.signature);
    if(signature){
      if(number%3!==2 || drinks.length===1)return signature;
      // Two guests order the house drink. The next explores the rest
      // of the board, even when it has a multiple of three options.
      return rotate(drinks.filter(item=>item!==signature),Math.floor(number/3),2);
    }
  }
  return rotate(drinks,number,2);
}
