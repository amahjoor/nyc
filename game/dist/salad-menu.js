// Some sandwich permits are actually salad bars. Match the trading
// name here so the room, board and working till make the same choice.
export function saladCounter(place){
  if(place.kind!=='sandwiches')return;
  const sign=place.registeredName||place.name||'';
  if(/\bvegan\b|plant[- ]based/i.test(sign))return 'plant';
  if(/\bjust salad\b/i.test(sign))return 'blue';
  if(/\bchopt\b|\bchopped salad/i.test(sign))return 'chopped';
  if(/sweetgreen|salads?\b|overgreens|quality greens|farmers? fridge/i.test(sign))return 'market';
}

const greens=[['Greek salad',12.5,'meal'],['Caesar salad',11.5,'meal'],['Caprese salad',13,'meal']];
const plant=[['Hummus and pita',8,'meal'],['Avocado toast',10,'meal'],['Edamame',6.5,'pep']];
const sides=[['Fruit cup',4,'pep'],['Green juice',6.5,'pep'],['Lemonade',3.75,'pep']];
const saladDishes=[...greens,...plant,...sides];

export function sandwichMenu(place,original){
  const counter=saladCounter(place);
  // Persisted lunch orders are looked up by kind, sometimes by their
  // old index. Append new dishes without moving the existing rows.
  if(!counter)return place.id==null&&!place.name?[...original,...saladDishes]:original;
  if(counter==='plant')return [...plant,...sides];
  const first=counter==='blue'?1:counter==='chopped'?2:0;
  return [greens[first],greens[(first+1)%3],greens[(first+2)%3],
    plant[0],plant[counter==='blue'?2:1],...sides];
}
