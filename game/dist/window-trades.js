import {serviceWindows} from './window-services.js';
import {restaurantWindows} from './window-restaurants.js';

// Rows 0-7 also serve the fictional signs. Rows 8-15 include the
// lobbies and upper-storey rooms chosen directly by the facade shader.
export const baseWalls=[
  0xcbbaa7,0xf3dcc1,0x646452,0xb87c5b,0xc4c5ae,0xe9e6df,0xdfd6bc,0x593629,
  0xe3d6bd,0xd0c391,0xc9c7c0,0xb59e89,0xb8c6b8,0xd9b6a0,0xe3e5e3,0xeacbaa
];

export const tradeModels=[...restaurantWindows,...serviceWindows];
const styles=new Map(Object.entries({
  clothes:0,bakery:1,books:2,music:2,coffee:3,
  florist:4,shoes:5,bodega:6,market:6,fishmarket:6,butcher:6,
  liquor:7,club:7,bar:7,barber:9,hotel:11,waiting:15
}));
const trades=new Map();
tradeModels.forEach(({kinds,rooms},i)=>{
  const id=baseWalls.length+i;
  for(const kind of kinds||[])trades.set(kind,id);
  for(const style of rooms||[])styles.set(style,id);
});

// Look up a specific trade first, then the layout used by planRoom.
// The tenant still has its own name, operating hours and door.
export function tradeWindow(place,style){
  return trades.get(place.kind) ?? styles.get(style) ?? (place.grade ? 3 : 10);
}
