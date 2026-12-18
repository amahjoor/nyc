// Service identity follows the trade on the awning, including when the
// player uses the optional nicknames. Unknown cafés still vary by block.
export function cafeHouse(place,seed){
  if(place.kind==='juice')return 'press';
  if(place.kind!=='coffee')return null;
  if(place.id==='mercer-coffee')return 'roast';
  const name=place.registeredName||place.name||'';
  if(/bubble|boba|pearls?|milk ?tea|gong ?cha|tiger sugar|milky|teado|machi machi|hey ?tea|kung ?fu tea|tea ?pulse|chahalo|yaya tea|moge tee|mixue|prince tea house|happy lemon|nai ?snow|coco fresh tea|tbaar|wanpo|tapioca|fruit tea|tea shoppe|珍珠|奶茶/i.test(name))return 'pearl';
  if(/matcha|green tea|yuzu|抹茶|\btea\b(?!.*coffee)/i.test(name) && !/coffee/i.test(name))return 'matcha';
  if(/juice|smoothie|fruits?|a[cç]a[ií]/i.test(name))return 'press';
  if(/toast|breakfast|brunch|bagel|donut|doughnut|dunkin|waffle/i.test(name))return 'morning';
  if(/roast|bean|grounds?|brew|coffee lab/i.test(name))return 'roast';
  if(/espresso|macchiato|cappuccin|italia|caff[eè]/i.test(name))return 'espresso';
  return ['espresso','roast','morning','roast','espresso','morning'][(seed>>>11)%6];
}

export const counterOrder={
  roast:'Latte',espresso:'Espresso',pearl:'Bubble tea',matcha:'Matcha latte',
  morning:'Coffee',press:'Smoothie'
};

export const cafeSpecials={
  roast:['Latte','Espresso','Cappuccino'],
  espresso:['Espresso','Cappuccino','Latte','Chocolate chip cookie'],
  pearl:['Bubble tea','Thai iced tea','Matcha latte','Tea'],
  matcha:['Matcha latte','Green tea','Iced tea','Tea'],
  morning:['Bagel with lox','Blueberry muffin','Orange juice','Avocado toast'],
  press:['Green juice','Orange juice','Smoothie','Fruit cup','Avocado toast'],
};
