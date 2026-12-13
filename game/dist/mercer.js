import { KIND, wallFinder } from './places.js';
import { hasRoom } from './interiors.js';

// A short run of original game tenants on unclaimed Mercer Street frontages.
// Building IDs and projected wall centres come from the same OTI footprints
// used to place real shops. Keep these separate from the public business data.
export const MERCER_STREET={
  name:'Mercer Street', borough:'Manhattan', x:191.7, z:-45.54,
  keywords:'SoHo shops East Coffee Chapter Books Feather Rye Marlow',
};
const sites=[
  // feature, centre x/z, split, trade, sign, background, lettering, subtitle
  [480216,185.553,-47.455,-1,'coffee','EAST COFFEE','#182527','#f8edcc','ROASTERS    •    ESPRESSO'],
  [480216,185.553,-47.455, 1,'books','CHAPTER BOOKS','#15362c','#f3db9f','NEW    •    USED    •    RARE'],
  [488562,179.338,-37.731,0,'bakery','FEATHER & RYE','#e2cba6','#512714','BAKED ON MERCER'],
  [490079,191.824,-57.267,0,'florist','PETAL & STEM','#3c4634','#f4ead6','FLOWERS    •    PLANTS'],
  [479450,175.342,-31.478,0,'clothes','MARLOW','#121416','#e6d5b3','NEW YORK'],
  [490152,171.345,-25.224,0,'italian','THE LARK','#202823','#eac89a','CUCINA    •    VINO'],
  [488446,196.032,-36.462,0,'shoes','STRIDE','#a1371f','#fffbee','MERCER STREET'],
  [479602,190.796,-28.464,0,'bar','CLOVER','#301d1b','#e8c88c','BAR    •    LOUNGE'],
];

export function mercerShops(mapped,footprints,isStreet,focus) {
  if(Math.abs(focus.x-MERCER_STREET.x)>220 || Math.abs(focus.z-MERCER_STREET.z)>220)return [];
  const walls=wallFinder(footprints,isStreet), shops=[];
  for(const [id,x,z,split,kind,name,background,lettering,tagline] of sites) {
    const building=[...footprints.near(x,z,1)].find(b=>b.id==='nyc:'+id+':0');
    if(!building)continue;
    const wall=walls(building).find(e=>Math.hypot((e.a[0]+e.b[0])*.5-x,(e.a[1]+e.b[1])*.5-z)<.35);
    if(!wall || wall.length<(split?12:5.5))continue;
    // The side of the street defines "north", independent of ring winding.
    const {tx,tz,nx,nz}=wall, along=split*wall.length*.25*Math.sign(tz);
    const width=Math.min(8.8,wall.length/(split?2:1)-.24);
    const mx=x+tx*along, mz=z+tz*along;
    if(mapped.some(f=>Math.hypot(f.x-mx,f.z-mz)<(f.width+width)*.5+.18 ||
        f.building?.id===building.id && Math.hypot(f.x-mx,f.z-mz)<18))continue;
    const place={id:'mercer-'+kind,kind,group:KIND[kind].group,name,x:mx,z:mz,
      area:0,bin:0,grade:'',fictional:true,storeSign:{background,lettering,tagline}};
    const front={place,building,x:mx,z:mz,tx,tz,nx,nz,width};
    if(hasRoom(front,(x,z)=>footprints.at(x,z)===building))shops.push(front);
  }
  return shops;
}
