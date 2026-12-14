import {placeName,placeSeed} from './places.js';

// The raw produce in the refrigerated case is set dressing. The player
// buys prepared food using the same meal and drink effects as a deli.
const prices={
  'Italian hero':12,'Chicken cutlet hero':11,'Turkey hero':10,'Rotisserie chicken':15,
  'Pastrami on rye':16,'Corned beef Reuben':15,'Hot dog':5,'Chopped cheese':8,
  'Salmon roll':8,'Shrimp tempura':10,'Fish sandwich':12,'Clam chowder':8,
  'Fish and chips':14,'Lobster roll':25,'Grilled salmon with potatoes':19,
  'Shrimp cocktail':12,'Oysters on the half shell':17,
};
const selection={
  butcher:{
    village:['Pastrami on rye','Turkey hero','Hot dog'],
    prime:['Corned beef Reuben','Chopped cheese','Pastrami on rye'],
    salumeria:['Italian hero','Chicken cutlet hero','Turkey hero'],
    farm:['Rotisserie chicken','Chicken cutlet hero','Chopped cheese']
  },
  fishmarket:{
    shore:['Clam chowder','Shrimp cocktail','Fish sandwich'],
    dock:['Lobster roll','Clam chowder','Oysters on the half shell'],
    ice:['Salmon roll','Shrimp tempura','Grilled salmon with potatoes'],
    fry:['Fish and chips','Fish sandwich','Shrimp cocktail']
  }
};

export function provisionStyle(place){
  const title=placeName(place).toUpperCase();
  if(place.kind==='butcher'){
    if(/HALAL|KOSHER|FARM|CHICKEN|POULTRY/.test(title))return 'farm';
    if(/FLORENCE|VILLAGE|TRADITION/.test(title))return 'village';
    if(/PINO|PAISANO|SALUM|ITALIAN|SAUSAGE/.test(title))return 'salumeria';
    if(/PRIME|STEAK|QUALITY/.test(title))return 'prime';
  }else{
    if(/WHOLESALE|FULTON|PIER|LOBSTER/.test(title))return 'dock';
    if(/XIN |\bLEE\b|ASIA|HONG|\bLUCKY\b/.test(title))return 'ice';
    if(/OCEAN|COAST|SEA LAND|HARBOR/.test(title))return 'shore';
    if(/CARLOS|FRY|FRIED|KITCHEN/.test(title))return 'fry';
  }
  return Object.keys(selection[place.kind])[placeSeed(place)>>>8&3];
}

export function lunchBoards(place){
  const styles=selection[place.kind];
  const all=place.id==null && !place.name && !place.registeredName;
  return (all?Object.values(styles):[styles[provisionStyle(place)]]).map(list=>[
    ...list.map(name=>[name,prices[name],'meal']),['Bottle of water',2,'pep']
  ]);
}
