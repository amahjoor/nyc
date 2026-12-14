import {spiceHouse} from './spice-house.js';

// Keep regional counters independent even within a single permit class.
// Saved orders use the full kind menu, where old rows must keep their index.
const boards={
  injera:[
    ['Injera platter',18,'meal'],['Misir wot',12,'meal'],['Shiro',13,'meal'],['Gomen',7,'meal'],
    ['Lentil sambusa',5,'pep'],['Coffee',4,'pep'],['Tea',3,'pep'],['Soda',2.5,'pep']
  ]
};

function extended(rows,options){
  const all=rows.slice(),names=new Set(rows.map(([name])=>name));
  for(const board of options)for(const row of board)if(!names.has(row[0])){
    all.push(row);names.add(row[0]);
  }
  return all;
}

export function houseMenu(place,original){
  if(place.kind!=='african')return original;
  if(place.id==null&&!place.name&&!place.registeredName)return extended(original,[boards.injera]);
  const {key}=spiceHouse(place);
  if(boards[key])return boards[key];
  return original.filter(([name])=>name!=='Injera platter');
}
