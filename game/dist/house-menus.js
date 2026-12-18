import {lunchBoards} from './market-lunch.js';
import {spiceHouse} from './spice-house.js';
import {pastryBoards} from './pastry-specials.js';
import {bakeryStyle} from './bakehouses.js';
import {placeSeed} from './places.js';

// Keep regional counters independent even within a single permit class.
// Saved orders use the full kind menu, where old rows must keep their index.
const boards={
  poke:[
    ['Salmon poke',14.5,'meal'],['Ahi poke',15,'meal'],['Summer rolls',7.5,'meal'],['Edamame',5,'pep'],
    ['Miso soup',3.5,'pep'],['Mochi',5,'pep'],['Green tea',3,'pep'],['Bubble tea',6,'pep']
  ],
  maki:[
    ['Salmon roll',8,'meal'],['Nigiri set',18,'meal'],['Ramen',17,'meal'],['Miso soup',3.5,'pep'],
    ['Gyoza',7,'meal'],['Edamame',5,'pep'],['Green tea',3,'pep'],['Mochi',5,'pep']
  ],
  injera:[
    ['Injera platter',18,'meal'],['Misir wot',12,'meal'],['Shiro',13,'meal'],['Gomen',7,'meal'],
    ['Lentil sambusa',5,'pep'],['Coffee',4,'pep'],['Tea',3,'pep'],['Soda',2.5,'pep']
  ]
};

const parlours={
  gelato:[['Espresso',3.5,'pep'],['Cappuccino',5,'pep']],
  fountain:[['Shake',7,'pep'],['Egg cream',4.5,'pep']],
  swirl:[['Shake',7,'pep']]
};

function extended(rows,options){
  const all=rows.slice(),names=new Set(rows.map(([name])=>name));
  for(const board of options)for(const row of board)if(!names.has(row[0])){
    all.push(row);names.add(row[0]);
  }
  return all;
}

export function houseMenu(place,original){
  if(place.kind==='bakery'){
    if(place.id==null&&!place.name&&!place.registeredName)return extended(original,Object.values(pastryBoards));
    return pastryBoards[bakeryStyle(place,placeSeed(place))]||original;
  }
  if(place.kind==='icecream'){
    if(place.id==null&&!place.name&&!place.registeredName)return extended(original,Object.values(parlours));
    const drinks=parlours[bakeryStyle(place,placeSeed(place))];
    const fixed=original.staples;
    // Keep the full list in its original order for saved purchases.
    const treats=original.slice(fixed).filter(([name])=>name!=='Shake');
    return Object.assign([...original.slice(0,fixed),...drinks,...treats],{staples:fixed+drinks.length});
  }
  if(place.kind==='fishmarket' || place.kind==='butcher'){
    const lists=lunchBoards(place);
    return lists.length===1?lists[0]:extended(original,lists);
  }
  if(place.kind==='asian'){
    if(place.id==null&&!place.name&&!place.registeredName)return extended(original,[boards.poke,boards.maki]);
    const {key}=spiceHouse(place);
    if(key==='broth')return [boards.maki[2],boards.maki[4],...boards.maki.filter((_,i)=>i!==2&&i!==4)];
    return boards[key]||original;
  }
  if(place.kind!=='african')return original;
  if(place.id==null&&!place.name&&!place.registeredName)return extended(original,[boards.injera]);
  const {key}=spiceHouse(place);
  if(boards[key])return boards[key];
  return original.filter(([name])=>name!=='Injera platter');
}
