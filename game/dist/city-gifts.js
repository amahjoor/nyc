import { placeSeed } from './places.js';
import { geographicToWorld } from './city-ground.js';

// Print order on nyc-prints.webp. Approximate anchors choose a local
// edition, independent of the name over the door or a visit's random seed.
export const cityPrints=[
  ['Hailing on Broadway',-74,40.723],
  ['East River Cables',-73.9969,40.7061],
  ['Empire at Midnight',-73.9856,40.7484],
  ['Under the 7',-73.9188,40.7527],
  ['West Side Tanks',-73.996,40.746],
  ['Harbor Crossing',-74.013,40.701],
  ['The Lake in April',-73.966,40.777],
  ['Stoop Season',-73.9857,40.6898],
  ['Coney Island',-73.979,40.5745],
  ['Bodega Cat',-73.944,40.8],
  ['Fire Escape Garden',-73.988,40.72],
  ['Regular, Toasted',-73.968,40.76],
  ['At the Flatiron',-73.9896,40.7411],
  ['Through the Arch',-73.997,40.731],
  ['Midtown from Queens',-73.957,40.745],
  ['Uptown Resident',-73.963,40.809],
].map(([title,lon,lat],tile)=>({title,tile,...geographicToWorld(lon,lat)}));
const anchors=[...cityPrints,{tile:5,...geographicToWorld(-74.073,40.64)}];

function localEdition(place){
  let nearest=Infinity,tile=0;
  for(const print of anchors){
    const gap=(place.x-print.x)**2+(place.z-print.z)**2;
    if(gap<nearest){nearest=gap;tile=print.tile;}
  }
  return tile;
}

export function giftHouse(place){
  const label=(place.registeredName||place.name||'').toUpperCase();
  const seed=placeSeed(place);
  if(place.kind==='art'){
    if(/GALLERY|POSTER|PICTURE|FRAME|FINE ART|MUSEUM/.test(label))return 'gallery';
    if(/COPY|GRAPHIC|PRINT|SIGN|PRESS/.test(label))return 'press';
    return /SUPPL|COLOR|CRAFT/.test(label) || seed%3?'studio':'gallery';
  }
  if(place.kind==='stationery'){
    if(/PRINT|PRESS|TYPO|INK/.test(label))return 'press';
    return /STAPLES|PAPER|PEN|STATIONER/.test(label) || seed%4?'paper':'press';
  }
  if(/MUSEUM|DESIGN|HISTORY|SCIENCE|ARCHITECT/.test(label))return 'museum';
  if(/PRINT|GRAPHIC|LETTERPRESS/.test(label))return 'press';
  if(/PAPER|CARD|HALLMARK|STATIONER/.test(label))return 'paper';
  if(/GALLERY|ARTIST/.test(label))return 'gallery';
  if(/SOUVEN|\bNYC?\b|NEW YORK|TIMES SQUARE|BROADWAY/.test(label))return 'souvenir';
  return ['museum','paper','souvenir','gallery','souvenir','press'][seed%6];
}

const miniatures={
  taxi:['Yellow cab',19],
  train:['Stainless subway car',23],
  tower:['Cedar water tower',32],
  spire:['Pewter skyscraper',26],
  ferry:['Harbor ferry',24],
  stoop:['Brownstone',34],
  pencils:['Artist’s pencil tin',14],
};
const editions={
  card:['Postcard',2], journal:['Cloth notebook',16], frame:['Framed print',48],
  mug:['Porcelain mug',15], folio:['Matted print',19],
};
const lines={
  souvenir:['card','taxi','train','mug','spire','ferry','card','folio','journal'],
  museum:['tower','folio','stoop','train','spire','frame','mug','taxi','ferry'],
  paper:['journal','card','pencils','card','journal','mug','folio','journal'],
  press:['folio','card','journal','frame','card','folio','pencils','card'],
  studio:['pencils','journal','folio','journal','mug','card','frame','journal'],
  gallery:['frame','folio','frame','frame','folio','frame','card','frame'],
};

export function keepsake(form,tile=0){
  const series=editions[form], [label,price]=series||miniatures[form];
  const name=series?label+' · '+cityPrints[tile].title:label;
  return {sku:'nyc-'+form+(series?'-'+tile:''),name,price,model:'keepsake',form,tile:series?tile:0};
}

// The same order drives the window, the shelf selected by the player
// and the catalogue. An odd interval walks all sixteen illustrations.
export function giftsForSale(place){
  const seed=placeSeed(place),house=giftHouse(place);
  let tile=localEdition(place);
  const step=3+((seed>>>9)%6)*2;
  return lines[house].map(form=>{
    const item=keepsake(form,tile);
    if(editions[form])tile=(tile+step)%cityPrints.length;
    return item;
  });
}

// Resolve only one of the finite set of real stock keys. Stored
// collections and crowd props must agree on the edition and the price.
let collection;
export function keptEdition(sku){
  if(!collection){
    collection=new Map();
    for(const forms of [miniatures,editions]){
      for(const form of Object.keys(forms)){
        const count=forms===editions?cityPrints.length:1;
        for(let i=0;i<count;i++){
          const item=keepsake(form,i);
          collection.set(item.sku,item);
        }
      }
    }
  }
  return collection.get(sku);
}

export function favoriteGift(sim,sku=sim.favoriteGift){
  return sim.purchases?.[sku]>0 ? keptEdition(sku) : undefined;
}

export function collectedGifts(sim){
  return Object.keys(sim.purchases||{}).reverse().map(sku=>favoriteGift(sim,sku)).filter(Boolean);
}
