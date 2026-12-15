import {stationCat} from './pet-fittings.js';
import {shopFloor,floorRacks} from './stockroom.js';

const rooms=[
  ['#164960','#e5b849','#dee9e0','#aba89b','#685848','#669bad'],
  ['#8f3c2f','#ebb05b','#faf0dc','#b18c61','#a9754a','#3f817d'],
  ['#245847','#d98642','#e5e2cb','#a79978','#876749','#c58042']
];

export function petShop(r){
  const {seed,place}=r;
  const marine=/fish|aqua|reef|marine/i.test(place.registeredName||place.name);
  const i=marine?0:1+(seed>>>3)%2;
  const layout=['along','back','offset'][(seed>>>7)%3];
  const shop=shopFloor(r,{palette:rooms[i],layout,span:2.048,track:i===1,
    zones:seed&1?['AQUATICS','DOG & CAT']:['DOG & CAT','AQUATICS'],
    line:marine?'AQUATICS   •   PLANTS   •   SUPPLIES':'PET FOOD    •    TOYS    •    BEDS',
    ceiling:marine?'#365765':'#f2eddb',floor:i?'wood':'tile'});
  let station=false,tanks=0;
  shop.back.shape='petStock';
  shop.walls(({fixture,main,sill,w})=>{
    if(main && tanks<(marine?4:i===1?2:3)){
      fixture('tank',.599,sill?.91:1.786,shop.feature);
      tanks++;
    }else if(!main && !station && !sill && w>1.565){
      const cat=fixture('petStation',.724,1.185,shop.wood);
      r.finish.cat=stationCat(cat,seed);
      station=true;
    }else fixture('petStock',.43,sill?.885:2.139);
  });
  floorRacks(r,shop.desk,'petRack',{across:marine||seed%7<2,tall:1.33,rows:1});
}
