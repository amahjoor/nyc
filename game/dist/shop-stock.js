import {vendorWear} from './street-goods.js';
import {apparelLine} from './apparel-identity.js';
import {corePhones} from './core-products.js';
import { giftsForSale } from './city-gifts.js';
// Game stock. Garment and haircut options use IDs from the player character
// catalog, so the fitting mirror and the character on the street wear the same mesh.
import { barberCuts } from './barber-cuts.js';
import { FASHION_LOOKS } from './fashion.js';
import { archiveStock, archivePiece, archiveItem } from './archive-stock.js';
import {footwearLine,everydayPair} from './shoe-lines.js';
import { booksForSale } from './bookseller.js';
import { furnitureForSale, furnitureModel } from './home-catalog.js';
import { sellsWares, waresForSale } from './home-wares.js';
const shirts = [
  { sku:'tee-chalk', name:'Cotton crew · Chalk', price:25, slot:'top', design:{top:'gallery-box-tee',topColour:'#dfd8ca'} },
  { sku:'shirt-indigo', name:'Button-down · Indigo', price:38, slot:'top', design:{top:'male_casualsuit03-top',topColour:'#425571'} },
  { sku:'knit-sage', name:'Knit pullover · Sage', price:48, slot:'top', design:{top:'male_casualsuit06-top',topColour:'#718075'} },
  { sku:'hoodie-clay', name:'Hoodie · Clay', price:55, slot:'top', design:{top:'male_casualsuit05-top',topColour:'#a3634a'} },
  { sku:'mercer-flight', name:'Mercer flight jacket', price:95, slot:'top', design:{top:'mercer-flight',topColour:'#192431'} },
];
const sneakers = [
  { sku:'low-chalk', name:'Low tops · Chalk', price:80, slot:'shoes', design:{shoes:'shoes05',shoeColour:'#e7e1d2'} },
  { sku:'high-oxblood', name:'High tops · Oxblood', price:120, slot:'shoes', design:{shoes:'shoes06',shoeColour:'#823f42'} },
  { sku:'runner-graphite', name:'Runners · Graphite', price:95, slot:'shoes', design:{shoes:'shoes02',shoeColour:'#555c61'} },
];
const dressShoes = [
  ['derby-cognac','Derby · Cognac',175,'shoes01'],
  ['derby-jet','Derby · Jet',175,'shoes04'],
  ['heel-ink','Lace-up heel · Ink',195,'shoes03']
].map(([sku,name,price,shoes])=>({sku,name,price,slot:'shoes',design:{shoes,shoeColour:null}}));
const haircuts = [['Close crop','short01',25],['Side part','short03',30],...barberCuts.map(c=>[c.name,c.id,c.price]),['Short curls','short04',35],['Rounded afro','afro01',35],['Chin-length bob','bob01',40],['Braids','braid01',65],['Quiff','culturalibre_hair_02',35],['Swept back','culturalibre_hair_05',38],['Short and messy','cortu_short_messy_hair',32],
  ['Shag','cortu_shaggy_green_hair',55],['Shoulder length','sonntag78_junglebook_hair',45],['Long and straight','culturalibre_hair_01',50],['Fringe','cortu_straight_bangs',45],
  ['Blunt bob','toigo_blunt_bob',45],['Blunt bob with fringe','toigo_blunt_bob_with_bangs',48],['Curled-under bob','toigo_curled_under_bob',48],['Inverted bob','toigo_inverted_bob',50],
  ['Rounded bob','littleright_bobcut_hair',42],['Bun','rehmanpolanski_hair_bun_brown',40],['French braid','elvs_french_braid_variation',70],['Double braid','elvs_double_mh_braid',75],['Loose braid','elvs_unkempt_french_braid',65]]
  .map(([name,hair,price])=>({sku:'cut-'+hair,name,price,slot:'hair',design:{hair},effect:'groom'}));
// The print index also names the physical sleeve in the record bins.
export const albums=[
  ['Night Train','Jazz',18],['Mambo','Latin',22],['East 9th','Punk',16],['Honey','Soul',21],
  ['Funk','Funk',25],['Quintet','Hard bop',19],['Nightbird','Metal',24],['No Sleep','Hip hop',23],
].map(([name,genre,price],tile)=>({sku:'lp-'+tile,name:name+' · '+genre+' LP',model:'album',tile,price}));

export function recordShop(place){
  return place?.kind==='music' &&
    /\b(?:records?|vinyls?|tapes?|rough trade|turntable|calypso)\b/i.test(place.registeredName||place.name||'');
}

const phones = [
  { sku:'phone-slate', name:'Handset · Slate', price:199, model:'phone', color:'#6e7d86' },
  { sku:'phone-rose', name:'Handset · Rose', price:249, model:'phone', color:'#aa8277' },
];
const jewels = [
  { sku:'ring-gold', name:'Gold solitaire', price:185, model:'ringSample',color:'#d8b875' },
  { sku:'ring-silver', name:'Silver solitaire', price:85, model:'ringSample',color:'#c6cdce' },
];
const instruments = [
  { sku:'guitar-honey', name:'Acoustic guitar · Honey', price:195, model:'guitar',color:'#c49357' },
  { sku:'guitar-mahogany', name:'Acoustic guitar · Mahogany', price:240, model:'guitar',color:'#924f36' },
];
const archivePrices={
  top:{'gallery-box-tee':28,'auditorium-tee':42,'river-survey-tee':38,'offset-long-tee':48,'tucked-ringer':25,
    'service-polo':40,'relay-polo':44,'breakwater-crew':68,'nightshift-knit':72,'bias-halter':36,'bound-camisole':29,
    'chalkline-jacket':155,'long-vent-jacket':175},
  bottom:{'switchback-cargos':78,'waxed-cargos':92,'balloon-trousers':85,'broadcloth-trousers':65,
    'knife-stripe-trousers':88,'repair-cutoffs':45,'bias-full-skirt':76,'basement-tier-skirt':58,'wrap-mini':48},
  shoes:{'foldover-boots':145,'welt-ankle-boots':125,'piped-flats':64}
};
const archive=Object.entries(archivePrices).flatMap(([slot,prices])=>Object.entries(prices).map(([id,price])=>{
  const dye=slot==='shoes'?'shoeColour':slot+'Colour';
  const firstLook=FASHION_LOOKS.find(look=>look.clothes[slot]===id);
  const name=id[0].toUpperCase()+id.slice(1).replaceAll('-',' ');
  const color=firstLook.clothes[dye] ?? (slot==='shoes' ? '#464246' : null);
  return {sku:id,name,price,slot,color,design:{[slot]:id,[dye]:firstLook.clothes[dye]}};
}));
const stock={clothes:[...shirts,...archive,...sneakers],sports:[...sneakers,...shirts,...archive.filter(t=>t.slot!=='shoes')],department:[...shirts,...sneakers,...archive],shoes:[...sneakers,...dressShoes,...archive.filter(t=>t.slot==='shoes')],barber:haircuts,salon:haircuts,phones,jewelry:jewels,music:instruments};
const dyed=(base,sku,name,price,topColour)=>({...base,sku,name,price,design:{...base.design,topColour}});
const oldNavy=[
  dyed(shirts[0],'crew-navy','Everyday crew · Navy',18,'#324766'),
  dyed(shirts[1],'shirt-chambray','Chambray shirt · Washed blue',32,'#7290a5'),
  dyed(shirts[3],'hoodie-heather','Hoodie · Heather gray',35,'#938f88'),shirts[0],
];
const tjMaxx=[
  dyed(shirts[2],'knit-wine','Knit pullover · Wine',26,'#803f50'),
  dyed(shirts[1],'shirt-olive','Button-down · Olive',24,'#69735a'),
  dyed(shirts[0],'crew-sand','Cotton crew · Sand',14,'#c3ac8c'),...sneakers,
];
// Folded stock belongs to the fitting menu too. Order these by hue so
// a shirt taken from a wall bay keeps its colour in the fitting mirror.
const cotton=[
  ['ivory','#f1e5cf'],['apricot','#eb9e71'],['tomato','#bd372b'],['oxblood','#782734'],
  ['oat','#c8b59e'],['ochre','#d39936'],['leaf','#798658'],['pine','#1d5244'],
  ['sky','#a2c6d2'],['lake','#527ea4'],['midnight','#263351'],['ash','#656667'],
].map(([label,dye])=>dyed(shirts[0],'cotton-'+label,'Cotton crew · '+label[0].toUpperCase()+label.slice(1),22,dye));
const denim=[
  ['rinse','#2c3a50'],['washed','#718ca4'],['coal','#45454a'],['natural','#c6b297'],
].map(([label,dye])=>({sku:'straight-'+label,name:'Straight jeans · '+label,price:74,slot:'bottom',
  color:dye,design:{bottom:'male_casualsuit04-bottom',bottomColour:dye}}));

// Everything the shops' own lines have to wear, by its number: a changing room has to know a piece its shop does not sell.
const wearables=new Map();
for(const item of [...vendorWear,...shirts,...sneakers,...dressShoes,...archive,...oldNavy,...tjMaxx,...cotton,...denim])if(item.design && item.slot!=='hair')wearables.set(item.sku,item);
/** A piece that can be worn, by its number, wherever it is sold; null for anything else. */
export function wearable(sku){
  if(wearables.has(sku))return wearables.get(sku);
  const piece=archivePiece(sku);
  return piece && !piece.part ? archiveItem(piece) : null;
}
/** The pieces somebody has bought and can change into, as the shops sold them. */
export const ownedWearables=sim=>Object.keys(sim.purchases||{}).filter(sku=>sim.purchases[sku]>0).map(wearable)
  .filter(item=>item && item.design && ['top','bottom','shoes','bag'].includes(item.slot));
/** Whether a look has a piece on. */
export const wearing=(look,item)=>Boolean(look && item?.design) && Object.entries(item.design).every(([key,value])=>(look[key]??null)===(value??null));

export function fittingStock(place,room) {
  if(place.core)return corePhones;
  const kind=typeof place==='string'?place:place.kind, name=place.registeredName ?? place.name ?? '';
  if(kind==='gifts' || kind==='stationery' || kind==='art')return giftsForSale(typeof place==='string'?{kind}:place);
  if(kind==='books')return booksForSale(place,room);
  // What a furniture shop sells is delivered to the storage of the player's homes.
  if(kind==='furniture')return furnitureForSale();
  // A florist's plants, a housewares shop's kettle and an electronics shop's turntable go the same way.
  if(sellsWares(kind))return waresForSale(kind);
  const chain=(kind==='clothes' || kind==='department') && (/\bold navy\b/i.test(name)?oldNavy:/\bt\.?\s*j\.?\s*maxx\b/i.test(name)?tjMaxx:null);
  const own=recordShop(place)?albums:chain || stock[kind] || [];
  // Designer boutiques and specialist resale shops can be archive-only.
  const found=archiveStock(place);
  if(kind==='shoes' && name){
    const line=footwearLine(name);
    const shoes=found?.items.filter(item=>item.slot==='shoes')||[];
    // A house may have just one archival pair, alongside everyday styles.
    // Reserve the fitting bench for footwear even when the maker sells clothing.
    return [...own.filter(t=>everydayPair(line,t.design.shoes)),...shoes];
  }
  const shop=typeof place!=='string' && ['clothes','department','sports'].includes(kind);
  if(shop){
    const line=apparelLine(place);
    // A single vintage collaboration should not fill every rail at a
    // denim label or an outfitter. Their everyday lines go beside it.
    if(line==='workroom')return [...denim,...own,...(found?.items||[])];
    if(line==='basics')return [...own,...cotton,...(found?.items||[])];
    if((line==='trail'||line==='track')&&found?.only&&found.items.length<=4){
      return [...found.items,...own.filter(item=>!item.archive)];
    }
  }
  return found?found.only?found.items:[...own,...found.items]:own;
}

export function fittedLook(person,item) {
  return item.design ? {...person,...item.design} : null;
}

export function ownsWearable(sim,item) {
  return ['top','bottom','shoes','bag'].includes(item.slot) && sim.purchases?.[item.sku] > 0;
}

export function portableStock(item) {
  return !item.design && !item.home && ['album','book','keepsake','phone','ringSample'].includes(item.model);
}

// The save already contains counts by SKU. Rebuild the original edition,
// including the exact cover or pressing, without needing to revisit the shop.
let goods;
export function ownedStock(sim) {
  goods??=new Map([...albums,...booksForSale('books'),...phones,...corePhones,...jewels].map(item=>[item.sku,item]));
  return Object.keys(sim.purchases||{}).reverse().filter(sku=>sim.purchases[sku]>0)
    .map(sku=>goods.get(sku)).filter(Boolean);
}

export function purchaseStock(sim, shop, item, {unpaid=portableStock(item),sale}={}) {
  if (sim.room?.place !== shop || !fittingStock(shop,sim.room).some(row=>row.sku===item.sku)) return null;
  if (ownsWearable(sim,item)) return {paid:0};
  const portable=portableStock(item);
  if(unpaid && !sim.shopping)return null;
  if(portable && (!unpaid || sim.shopping.eating || sim.shopping.order || sim.shopping.payment || sim.player?.armed))return null;
  if (unpaid ? !sim.shopping.charge(shop,item.price,sale,portable?item:null) : !sim.buy(item,{sale})) return null;
  if(portable)sim.shopping?.presentStock(item,unpaid);
  if (item.slot !== 'hair' && !(portable && unpaid)) {
    sim.purchases ??= {};
    sim.purchases[item.sku]=(sim.purchases[item.sku] || 0) + 1;
  }
  if (item.home && !unpaid) sim._say?.(item.name+' · $'+item.price+' · delivered to storage. Arrange it at home with G.',7);
  // A mug, a book, a record: anything with a place on a shelf says so once it is bought.
  else if (!unpaid && !item.design && furnitureModel(item.sku)) sim._say?.(item.name+' · $'+item.price+' · yours to place at home.',6);
  return {paid:unpaid?0:item.price};
}
