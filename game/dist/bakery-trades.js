// A food store licence, a restaurant inspection and the public trade
// can describe three different things. Recognize the whole trade first.
// A deli with a pastry case or a restaurant with a bakery keeps its menu.
const cupcake=/^(?:baked by melissa|little cupcake bakeshop|the little cupcake pastry shop|brooklyn cupcake|magnolia bakery|[\p{L} .&'’-]+ cupcakes?)$/iu;
const cookie=/^(?:chip city(?: cookies)?|insomnia cookies|levain bakery|crumbl(?: cookies)?|schmackary['’]?s|jan[iy]e['’]?s life-changing baked goods|milk bar(?: nolita)?)$/i;
const buns=/^(?:(?:chinatown )?tai ?pan bakery|fay da bakery|double crispy bakery|xin ?fa bakery(?: 8 ave)?|mei lai wah|golden steamer(?: on 8)?|dragon bay bakery|(?:char siu bao|chang jiang|da bao|lucky king|go believe|new emerald fortune|hong kong|jade) bakery)(?: #?\d+| i{1,3})?$/i;
const dulce=/^(?:(?:don paco l[oó]pez|guadalupana|la mixteca) panader[ií]a|panader[ií]a (?:la mixteca poblana|mexicana guadalupana|ixtapan|los tres reyes)|las conchitas bakery|la flor de iz[uú]car caf[eé]|[\p{L} .&'’-]+ mexican bakery)$/iu;
const patisserie=/^(?:paris baguette|tous les jours|lady m confections|angelina bakery|dominique ansel bakery|maison kayser|financier p[aâ]tisserie|breads bakery|cinnabon|hokkaido baked cheese tart)$/i;
const doughnut=/^(?:dunkin['’]?(?: donuts?)?|doughnut plant|krispy kreme(?: doughnuts?)?|dough doughnuts|the donut pub|doughnut project|the doughnut project)(?:\s*#?\d+)?$/i;
const bagel=/^(?:ess[- ]a[- ]bagel|pick[- ]a[- ]bagel|h ?& ?h bagels|best bagel & coffee|bagels? (?:pub|market|hole|town|point|works|boss|express|cafe)|zucker['’]?s bagels & smoked fish|(?:black seed|pop ?up|liberty|broad nosh|apollo|tal|bergen|murray['’]?s) bagels)(?: #?\d+)?$/i;
const broad=new Set(['american','bodega','grocery','coffee','sandwiches','french','european','kosher']);
const mixed=/\b(?:and|restaurant|restaurante|caf[eé]|coffee|espresso|diner|luncheonette|taqueria|pizza|pizzeria|grill|bar|superette|market|grocery|deli|factory outlet|academy|bistro|lounge|catering|tandoori|ice cream|tea|kitchen)\b|\//i;

export function pastrySpecialty(name){
  if(cupcake.test(name))return 'cupcakes';
  if(cookie.test(name))return 'cookies';
  if(buns.test(name))return 'buns';
  if(dulce.test(name))return 'dulce';
  if(patisserie.test(name))return /breads bakery/i.test(name)?'bread':'viennoiserie';
  return null;
}

export function pastryTrade(kind,label){
  const name=label?.trim();
  if(!name)return null;
  if(pastrySpecialty(name))return 'bakery';
  if(doughnut.test(name))return 'donuts';
  if(bagel.test(name))return 'bagels';
  if(!broad.has(kind) || mixed.test(name))return null;
  if(/\b(?:bagels?)(?: #?\d+)?$/i.test(name))return 'bagels';
  if(/\b(?:doughnuts?|donuts?)(?: #?\d+)?$/i.test(name))return 'donuts';
  if(/\b(?:bakery|bake ?shop|bakehouse|boulangerie|p[aâ]tisserie|pasticceria|cupcakes?)(?: #?\d+)?$/i.test(name))return 'bakery';
  return null;
}
