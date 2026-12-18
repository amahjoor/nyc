// Keep the tray, the server's order and the first bite the same colour.
export const minis=[
  {name:'Red velvet mini',id:'mini-velvet',cake:0x90242a,icing:0xffefdd,top:0xab2538},
  {name:'Cocoa mini',id:'mini-cocoa',cake:0x5d3227,icing:0x9b5739,top:0x37201d},
  {name:'Berry mini',id:'mini-berry',cake:0xe5a85e,icing:0xfa9aad,top:0xba2953},
  {name:'Lemon mini',id:'mini-lemon',cake:0xe8ad4c,icing:0xffef9a,top:0xfffbef},
];
export const miniByName=new Map(minis.map(t=>[t.name,t]));

const milk=['Hot chocolate',4,'pep'],tea=['Tea',3.5,'pep'],coffee=['Coffee',2.5,'pep'];
const cookie=['Chocolate chip cookie',4,'pep'],half=['Black and white cookie',4,'pep'];
const cake=['Cupcake',4.5,'pep'],muffin=['Blueberry muffin',4,'pep'];
const crescent=['Croissant',4,'pep'],cheese=['Cheesecake',7,'pep'];
export const pastryBoards={
  cupcakes:[...minis.map(({name})=>[name,1.75,'pep']),cake,coffee,milk],
  cookies:[cookie,half,muffin,cake,coffee,milk,['Iced coffee',4,'pep']],
  buns:[['Pineapple bun',2.5,'pep'],['Egg tart',2.25,'pep'],['Roast pork bun',3,'meal'],
    ['Hong Kong milk tea',4,'pep'],['Hot tea',2.5,'pep'],['Bubble tea',5.5,'pep']],
  dulce:[['Concha',2.5,'pep'],['Chocolate concha',2.75,'pep'],['Horchata',4,'pep'],
    milk,coffee,crescent,['Roll with butter',1.75,'pep']],
  pasticceria:[['Cannoli',5,'pep'],cheese,['Espresso',3,'pep'],['Cappuccino',4.5,'pep'],
    ['Tiramisu',7,'pep'],crescent,cookie,coffee],
  viennoiserie:[['Roll with butter',1.75,'pep'],half,muffin,crescent,coffee,
    ['Cappuccino',4.5,'pep'],['Espresso',3,'pep'],cheese,cake,tea],
  bread:[['Loaf of rye',6.5,'gift'],['Challah',9,'gift'],['Chocolate babka',14,'gift'],
    ['Rugelach',4,'pep'],['Roll with butter',1.75,'pep'],crescent,coffee,tea],
};
