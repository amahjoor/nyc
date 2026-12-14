// Small counter-service houses share the same ordered menu. Use the
// sign and address to decide which preparation leads the pass.
const houses={
  // Seating, placement, floor, shade, case, trim, panelling, chair,
  // counter, walls, ceiling and menu print.
  falafel: ['rail',2,'slate','bell','#215840','#bb8050','#86512e','#835132','#804b2a','#af714b','#42322c',8],
  riceBox: ['diner',1,'stone','drum','#99261b','#eeb93c','#d99b46','#b53121','#c1b597','#eee6cc','#f3e7cc',9],
  doner:   ['booth',2,'stone','globe','#84291e','#c29148','#885c36','#9e4032','#9a653d','#e5cfab','#693f2c',10],
  aegean:  ['pairs',0,'chips','school','#175183','#c1974e','#7aadbc','#47738b','#c8a378','#fff8e9','#f2ebdf',13],
  mezze:   ['booth',0,'oak','pleat','#095349','#deaa57','#235a4f','#2c625a','#995e33','#f6dcb3','#f1e3c9',12],
  cedar:   ['pairs',1,'stone','drum','#563c2f','#bf8942','#c3b386','#906e49','#c09362','#faf0da','#f4e5c9',8]
};
const spreads={
  falafel:['FALAFEL',[8,3,12,5],['falafel','bread','hummus','salad']],
  riceBox:['RICE PLATES',[9,6,8,10],['rice','falafel','salad','bread']],
  doner:['KEBAB',[10,12,9,14],['kebab','rice','bread','salad']],
  aegean:['TAVERNA',[11,13,14,1],['salad','kebab','bread','hummus']],
  mezze:['MEZZE',[12,14,11,5],['hummus','bread','salad','falafel']],
  cedar:['PITA',[1,8,14,4],['bread','falafel','hummus','salad']]
};

export function pitaHouse(place,seed){
  const sign=place.registeredName||place.name||'';
  let key;
  if(/mamoun|falafel|taim\b/i.test(sign))key='falafel';
  else if(/taverna|kyclades|greek|souvlak|paros|greca|santorini|grece/i.test(sign))key='aegean';
  else if(/halal|over rice|rice bowl|grill express/i.test(sign))key='riceBox';
  else if(/shaw[ae]rma|shish|k[eao]b[oa]b|doner|gyro|turk|yeero|istanbul/i.test(sign))key='doner';
  else if(/pita|cedar|leban|bakery|manou|naya|cava|za.atar/i.test(sign))key='cedar';
  else if(/mezz?[ea]|hummus|shuka|dill|ayah?t|mogador|miznon/i.test(sign))key='mezze';
  else key=Object.keys(houses)[(seed>>>7)%6];
  const [signboard,tiles,dishes]=spreads[key];
  return {key,palette:houses[key],signboard,tiles,dishes};
}
