// Read the registered name when storefront puns are enabled. A changed
// sign should never move the fitting seat or change which shoes are sold.
const lines=[
  ['court',/foot\s?locker|snipes|basketball|hoops|slam dunk|flight 23|jimmy jazz|foot action/i],
  ['vault',/stadium goods|sneak|kick[zs]|flight club|cncpts|undefeated|kith|laced up|extra butter|originsnyc|retro'd|premium laces/i],
  ['skate',/\bvans\b|journeys|converse|skate|dc shoes|supra/i],
  ['track',/new balance|asics|skechers|fleet feet|athletic|allbirds|onitsuka|run|adidas|nike|hoka|\bon\b|saucony|brooks|veja|reebok/i],
  ['bench',/boot|martens|allen edmonds|wing|alden|crockett|cole haan|johnston|blundstone|timberland|clarks|repair|shine|meermin|feit|cobbler/i],
  ['garden',/bared|rothy|birkenstock|camper|miz mooz|sabah|fluevog|brother vellies|randall|\bugg\b|mooshoes|bentley/i],
  ['salon',/aldo|fashion|steve madden|ladies|stuart|parker|dance|ferragamo|mallas|chic|zapater|andrea|spring|bally|heel|boutique/i],
];
export function footwearLine(name){
  return lines.find(([,test])=>test.test(name))?.[0]||'stock';
}

const sport=/sneakers|dunks|geobasket|ramones|-gat|dunk-low|bapesta|foamposite|trainers|y-three/;
const collection={
  court:/geobasket|dunks|ramones|bapesta|dunk-low|foamposite|bape-sta|y-three|nike-sneakers/,
  skate:/dunk|ramones|-gat|bapesta|bape-sta|abstract-low|fbt/,
  track:/sneakers|trainers|y-three/,
  bench:/boot|fbt/,
  salon:/heel|pumps|armadillo|tabi|kiss-boots|wyatt|platforms|ballet|santiag|rocking-horse/,
  garden:/ballet|sandals|tabi|santiag|wyatt|square-toe|fbt|pirate-boots/,
  vault:sport
};
export function suitsShop(line,piece){
  return piece.slot==='shoes' && (!collection[line]||collection[line].test(piece.id));
}
export function everydayPair(line,id){
  if(['vault','track','court','skate'].includes(line))return /^shoes0[256]$/.test(id);
  if(line==='bench')return /boot|shoes0[14]/.test(id);
  if(line==='salon'||line==='garden')return !/^shoes0[26]$/.test(id);
  return true;
}
