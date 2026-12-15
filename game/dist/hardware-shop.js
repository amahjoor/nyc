import {shopFloor,floorRacks} from './stockroom.js';

const hardware=[
  ['#98312a','#efc955','#e4dec7','#898680','#bfb6a4','#2c5c70'],
  ['#18504a','#daa751','#e2d8bf','#af8b63','#916d4d','#b44932'],
  ['#234b71','#e68132','#dbdbd2','#9c9c96','#b7b7ad','#ac492c']
];

export function hardwareShop(r){
  const {seed,place}=r,name=place.registeredName||place.name;
  const paint=/paint|farbe|color/i.test(name);
  const i=/ace hardware/i.test(name)?0:paint?2:(seed>>>2)%3;
  const layout=['back','along','offset'][(seed>>>9)%3];
  const shop=shopFloor(r,{palette:hardware[i],layout,span:1.884,brick:i===1,
    line:'HARDWARE    •    PAINT    •    SUPPLIES',floor:i===1?'wood':'stone',
    zones:seed&1?['PAINT & STAIN','FASTENERS']:['FASTENERS','PAINT & STAIN']});
  shop.back.shape='pegboard';
  shop.walls(({fixture,main,sill,i})=>{
    const wall=main?i===0?'paintChips':'paintBay':i%2?'pegboard':'partsDrawers';
    fixture(sill?'paintBay':wall,.432,sill?.853:2.132);
  });
  floorRacks(r,shop.desk,paint?'paintRack':'hardwareRack',
    {across:seed%5<2,rows:2,tall:1.443});
}
