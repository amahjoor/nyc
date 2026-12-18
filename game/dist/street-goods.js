// Stable product IDs also describe the leftovers after a save.
export const rice=[
  ['chicken','Chicken over rice'],['lamb','Lamb over rice'],['mix','Chicken & lamb combo'],['falafel','Falafel over rice'],
];
export const sauces=[
  ['both','White & hot','Some of each, boss.'],['white','White only','Hold the hot.'],
  ['hot','Extra hot','Make it hot.'],['green','Green & white','A little of that green too.'],
  ['plain','No sauce','Keep it dry for me.'],
];

export const riceSpecials=rice.flatMap(([meat,label])=>sauces.map(([key,sauce])=>({
  meat,key,name:label+' · '+sauce.toLowerCase(),model:key==='both'&&['chicken','lamb'].includes(meat)?meat+'-rice':'rice-'+meat+'-'+key
})));
const menu=[
  ...rice.map(([id,name],i)=>({id,name,price:[9,10,11,8][i],rice:true,photo:[0,1,2,7][i]})),
  {id:'gyro',name:'Lamb gyro',price:8,photo:3},
  {id:'pita',name:'Falafel sandwich',price:7,photo:4},
  {id:'shawarma',name:'Chicken shawarma',price:8,photo:5},
];
const additional=[
  {id:'rye',name:'Loaf of rye',price:20},
  {id:'water',name:'Bottle of water',price:1,effect:'pep'},
  {id:'soda',name:'Soda',price:2,effect:'pep'},
];
const menuById=new Map([...menu,...additional].map(item=>[item.id,item]));
export function cartMenu(place){
  const style=place.style||0;
  const premium=[2,1,0,0][style]??0;
  const order=[[2,0,1,4,5,3],[2,0,1,3,6,4],[0,1,2,5,4,3],[3,6,2,1,0,5]][style];
  return [...order.map(i=>({...menu[i],price:menu[i].price+premium})),...additional.slice(1)];
}

export function streetFood(id){
  const match=/^(togo-)?meal-cart-([a-z]+)(?:-([a-z]+))?$/.exec(id);
  if(!match)return;
  const row=menuById.get(match[2]);
  if(!row)return;
  const variation=row.rice && riceSpecials.find(s=>s.meat===row.id && s.key===match[3]);
  if(row.rice?!variation:match[3])return;
  const name=variation?variation.name:row.name;
  return {id,name,preparation:name,effect:row.effect||'meal',price:row.price,toGo:!!match[1]};
}

// The three pins share one accessory slot. Like the other accessories,
// their colour and model survive a change of outfit.
export const pugPins=[
  ['toast','Toast','#f1b737'],['paws','Paw print','#50aa9f'],['heart','Pug love','#d24c55'],
].map(([id,name,color])=>({sku:'pug-pin-'+id,name:name+' button',slot:'bag',price:20,
  design:{bag:'pug-'+id,trimColour:color}}));
export const pugTee={sku:'pug-rye-tee',name:'Pumpernickel & Pug tee',slot:'top',price:20,
  design:{top:'gallery-box-tee',topColour:'#e6cc96'}};
export const canalStock=[
  ['Canal monogram tote','tote','#825031',38],
  ['Crosstown quilted mini','crossbody','#ba282c',32],
  ['Night market backpack','nylon backpack','#272633',42],
  ['Downtown saddle bag','crossbody','#b48c66',37],
  ['Broadway weekender','tote','#262329',45],
  ['Market aviators','aviators','#c9a23c',16],
  ['Night bus shades','shades','#222128',14],
  ['Lemon drop mini','crossbody','#eab63b',29],
  ['Canal canvas tote','tote','#e7ddbe',31],
].map(([name,shape,color,price],i)=>({name,price,sku:'canal-'+i,slot:'bag',color,shape,pattern:i,
  design:i===5||i===6?{glasses:shape}:{bag:'canal-'+i,trimColour:color}}));
export const vendorWear=[...pugPins,pugTee,...canalStock];
export function blanketStock(style){
  return [[0,1,2,5],[3,7,8,6],[6,5,8,2],[4,0,3,1]][style].map(index=>canalStock[index]);
}
