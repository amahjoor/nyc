import {chooseVariant,clothesFor,KINDS} from './human-cast.js';
import {mulberry} from './human-looks.js';

// Matched cotton, knit and denim dyes. The shader preserves prints, piping
// and fixed-colour pieces. No duplicate material or texture per pedestrian.
const daily=[
  [0x29323a,0xb9a98f],[0xddd4be,0x405163],[0x7a3d37,0x302d30],[0x446456,0x958471],
  [0xa09a8c,0x2b363e],[0x3c485c,0x5f6a78],[0x985d40,0x343b3f],[0x9cabb6,0x292f35],
  [0xb7b5a3,0x414939],[0x574853,0x948774],[0x303233,0x41444d],[0x506370,0x252b32]
];
const active=[
  [0x304f51,0x20252d],[0x8c3935,0x36363e],[0xb59a57,0x36495b],[0x304566,0x767980],
  [0xd2d5ca,0x364c48],[0x657147,0x2c3033],[0xa86e5b,0x323e50],[0x544466,0x292836]
];

function dye(look,clothes){
  const outfit=look.outfit;
  if(!['casual','visitor','athletic','summer'].includes(outfit))return;
  if(clothes?.topColour){
    look.top=parseInt(clothes.topColour.slice(1),16);
    if(clothes.bottomColour)look.bottom=parseInt(clothes.bottomColour.slice(1),16);
  }
  if(!clothes?.topColour && outfit!=='athletic')return;
  const sport=outfit==='athletic' || look.member%KINDS===9;
  const hash=Math.imul(Math.round(look.height*1e9)^look.member,0x6a09e667)>>>0;
  if(hash%100>=(sport?87:54))return;
  const pairs=sport?active:daily;
  [look.top,look.bottom]=pairs[(hash>>>8)%pairs.length];
}

// Use the original draw for the first choice. Neighbour checks never
// consume the simulation's random stream or change a person already in view.
export function streetOutfit(look,random,style){
  look.variant=chooseVariant(look.member,random,style);
  dye(look,clothesFor(look.member,look.variant));
  return look;
}

export function separateOutfits(look,nearby,style){
  const id=look.member;
  if(!nearby.length || id%KINDS===0)return;
  function repeats(variant){
    const outfit=clothesFor(id,variant);
    for(const person of nearby){
      const other=person.look;
      if(other?.member==null)continue;
      if(other.member===id && (other.variant===variant || other.variant<2 && variant<2))return true;
      if(!outfit)continue;
      const match=clothesFor(other.member,other.variant);
      if(outfit.top===match?.top && outfit.bottom===match.bottom)return true;
    }
    return false;
  }
  if(!repeats(look.variant))return;
  const random=mulberry(Math.imul(id+23,0xd1b54a35)^Math.round(look.height*1e9));
  // Keep the same small daily wardrobe per cast member. A second colourway
  // remains preferable to streaming dozens more people on a dense block.
  for(let i=0;i<6;i++){
    const candidate=chooseVariant(id,random,style);
    if(!repeats(candidate)){
      look.variant=candidate;
      dye(look,clothesFor(id,candidate));
      return;
    }
  }
}
