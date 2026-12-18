import { BOROUGH_NAMES } from './local-search.js';
import { aliasForPlace, KIND } from './places.js';
import { punMode } from './business-puns.js';
import { PAINTS, convertibleOption } from './fleet.js';

// Dimensions in metres. The plan builder fits the frontage to the measured wall.
export const DESIGNS = {
  studio:    ['Alcove studio',         5.8, 7.0, 0, 'alcove'],
  micro:     ['Walk-up studio',        4.5, 6.8, 0, 'open'],
  railroad:  ['Railroad flat',         5.1, 13.4, 1, 'railroad'],
  walkup:    ['Walk-up apartment',     6.6, 10.1, 1, 'hall'],
  garden:    ['Garden apartment',      7.0, 10.8, 1, 'garden'],
  parlor:    ['Parlor-floor flat',     6.4, 13.1, 1, 'parlor'],
  prewar:    ['Prewar apartment',      9.6, 11.0, 2, 'gallery'],
  courtyard: ['Courtyard apartment',   8.7, 10.2, 2, 'hall'],
  classic:   ['Classic six',          12.0, 13.0, 3, 'gallery'],
  loft:      ['Cast-iron loft',       10.6, 11.2, 1, 'loft'],
  atelier:   ['Artist’s loft',         8.9, 12.6, 0, 'loft'],
  condo:     ['Window-wall condo',     8.7, 10.1, 1, 'open'],
  corner:    ['Corner apartment',     10.8, 11.4, 2, 'corner'],
  tower:     ['High-rise apartment',   9.2, 10.8, 2, 'gallery'],
  penthouse: ['Penthouse',            13.6, 13.4, 3, 'corner'],
  rowhouse:  ['Brick row house',       6.2, 11.4, 2, 'parlor'],
  brownstone:['Brownstone townhouse',  6.8, 13.6, 3, 'parlor'],
  detached:  ['Detached house',        9.0, 10.2, 3, 'garden'],
  townhouse: ['Townhouse',             9.0, 10.2, 3, 'garden'],
  semidetached:['Semi-detached house', 6.2, 11.4, 2, 'parlor'],
  frame:     ['Frame two-family',      7.7, 10.4, 2, 'hall'],
  converted: ['Converted two-family',  7.7, 10.4, 2, 'hall'],
  victorian: ['Victorian house',       9.0, 10.2, 3, 'garden'],
  bungalow:  ['Bungalow',              8.1, 9.2,  2, 'garden'],
  duplex:    ['Two-family duplex',     7.7, 10.4, 2, 'hall'],
};
export function stableNumber(text) {
  let hash = 2166136261;
  for (const ch of String(text)) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return hash >>> 0;
}
const pick = (list, seed) => list[seed % list.length];
function floorPlans(house, floor, seed) {
  const {family, klass, year, floors, area} = house;
  if ('AB'.includes(family)) {
    if (floors === 1) return ['bungalow'];
    // Keep the dimensions, furniture coordinates and title of existing
    // homes while distinguishing NYC's one- and two-family lot classes.
    if(klass==='B2')return ['frame'];
    if(klass==='B3')return ['converted'];
    if(klass==='A7')return ['townhouse'];
    if(klass==='A5' && house.clearance>=2.2 && year>=1920)return ['semidetached'];
    if((klass==='A1'||klass==='A3') && year>0 && year<=1915)return ['victorian'];
    if (family === 'B') return klass==='B1'?['duplex','rowhouse']:['duplex'];
    if (['A1','A3','A7'].includes(klass)) return ['detached'];
    return year < 1920 ? ['brownstone','rowhouse'] : ['rowhouse'];
  }
  if (floor >= 15 && floor === floors && seed % 3 !== 0) return ['penthouse'];
  if (floors >= 12) return floor > 4 ? ['corner','condo','tower'] : ['condo','studio','courtyard'];
  if (family === 'L' || year < 1930 && ['SoHo','Tribeca','DUMBO'].includes(area)) return ['atelier','loft','loft'];
  if (floor === 1 && floors < 8) return ['garden','studio','walkup'];
  if (year < 1920 && floors <= 6) return ['railroad','parlor','walkup','micro'];
  if (year < 1945) return ['prewar','classic','courtyard','walkup'];
  return ['courtyard','condo','studio','prewar'];
}

function homePrices(pricing,zip,house,{areaFt,beds,spaces,design,floor}) {
  const borough=house.id[0], whole='AB'.includes(house.family);
  const size=[420,650,900,1200,1550][Math.min(beds,4)];
  const bedroomRate=pricing?.rents[zip]?.[Math.min(beds,4)];
  const group=whole?0:house.family==='R'?2:1;
  const sale=pricing?.sales[zip]?.[group] || pricing?.sales[borough]?.[group];
  const boroughFactor=[0,1.78,.89,1.17,1,.85][borough];
  const locationFactor=['Tribeca','SoHo','West Village','Battery Park City','Brooklyn Heights','DUMBO'].includes(house.area)?1.30:1;
  const sizeFactor=Math.min(1.38,Math.max(.78,Math.sqrt(areaFt/size)));
  const finishFactor=design==='penthouse'?1.30:design==='loft'||design==='corner'?1.08:1;
  const premium=1+Math.min(45,floor-1)*.006;
  const monthly=bedroomRate
    ? bedroomRate*sizeFactor*finishFactor*premium*(1+.12*Math.max(0,beds-4))+spaces*135
    : (670+areaFt*2.05+floor*16+spaces*160)*boroughFactor*locationFactor;
  const comparable=whole?sale*areaFt:sale*(areaFt/850)**.78;
  const asking=sale ? comparable*finishFactor*premium+spaces*17500
    : (areaFt*(whole?505:620)+spaces*23500+floor*3200)*boroughFactor*locationFactor;
  return {rent:25*Math.round(monthly/25),price:5000*Math.round(asking/5000)};
}

export function createHousing(data) {
  const homes = [], buildings = [], byId = new Map();
  for (const [bbl,area,address,klass,year,recordedFloors,units,garage,x,z,rawX,rawZ,wall,roof,clearance=0,zip=''] of data.lots) {
    const seed = stableNumber(bbl), family = klass[0], length = Math.hypot(rawX,rawZ);
    const nx = rawX/length, nz = rawZ/length;
    const floors = Math.max(1,recordedFloors);
    const house = {id:bbl,area,address,name:address,borough:BOROUGH_NAMES[+bbl[0]],family,klass,year,wall,floors,clearance,roof,x,z,nx,nz,tx:-nz,tz:nx,homes:[]};
    const whole = 'AB'.includes(family);
    const levels = whole ? [1] : [...new Set([1+seed%Math.min(floors,4), ...(units>2 && floors>=4?[floors]:[]), ...(units>8 && floors>=9?[Math.ceil(floors*.55)]:[])])];
    for (const [index,floor] of levels.entries()) {
      const id = bbl + '-' + floor, variant = stableNumber(id);
      const design = pick(floorPlans(house,floor,variant),variant);
      const [label,w,d,baseBeds,layout] = DESIGNS[design];
      const stories=whole?floors:1, beds=baseBeds+Math.max(0,stories-3);
      const width = Math.min(w,wall-.18);
      const narrow = width<5.5 || width<6.3 && beds>0 || ['parlor','railroad'].includes(layout);
      const bays = stories>1 ? Math.max(3,beds) : beds+2+Number(!beds && layout==='loft');
      const depth = Math.max(d,narrow?4.65+bays*2.08:d);
      const corner = layout==='corner' && wall>width+.5 ? (variant%2?1:-1) : 0;
      const areaFt = Math.round(width*depth*stories*10.764/5)*5;
      const unit = whole ? '' : floor+String.fromCharCode(65+seed%Math.max(1,Math.min(5,Math.ceil(units/floors))));
      const spaces = whole ? (garage>0 || clearance>=2.7 ? 1+Number(clearance>=5.5 && wall>=8 && variant%3===0) : 0)
        : (garage>0 ? 1+Number(design==='penthouse' && garage>1000) : 0);
      const {rent,price}=homePrices(data.pricing,zip,house,{areaFt,beds,spaces,design,floor});
      const offer = whole ? (seed%5===0?'rent':'buy') : ((family==='R' || variant%4===0) && index!==2?'buy':'rent');
      const measuredRise=roof/floors;
      const rise=measuredRise>=2.4 && measuredRise<=5.5?measuredRise:(year<1930?3.45:3.03);
      const home = {id,building:bbl,area,address,borough:house.borough,x,z,nx,nz,tx:-nz,tz:nx,design,label,layout,stories,klass,whole,
        width,depth,corner,frontOffset:corner*(wall-width)/2,beds,areaFt,unit,floor,floors,rise,year,zip,spaces,rent,price,offer,variant,name:unit?address+' · '+unit:address};
      house.homes.push(home);homes.push(home);byId.set(id,home);
    }
    buildings.push(house);
  }
  return { homes, buildings, byId };
}

export function createDealers(data) {
  const dealers=[], byId=new Map(), kind=data.kinds.indexOf(KIND.dealer.label);
  for(const [raw,x,z,k,borough,address='',licenseType='',facility=''] of data.places) {
    if(k!==kind)continue;
    const base='dealer-'+x+'-'+z;
    let id=base, suffix=1;
    while(byId.has(id))id=base+'-'+(++suffix);
    const name=punMode?aliasForPlace(raw,KIND.dealer,x,z):raw;
    const dealer={id,name,registeredName:raw,x,z,address,licenseType,facility,borough:BOROUGH_NAMES[borough],seed:stableNumber(id)};
    dealers.push(dealer);byId.set(id,dealer);
  }
  return {dealers,byId};
}

// Inventory is stable across reloads and draws from the actual make/model/year registrations in the game.
export function createAutoMarket(dealerData, catalog) {
  const {dealers,byId}=createDealers(dealerData);
  const marketYear = Number.parseInt(dealerData.asOf,10)||2026;
  const models = catalog.variants.filter(([make,model,year])=>make && model && year>=2000 && year<=marketYear+1);
  const words = name => name.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const aliases = {Volkswagen:['vw'],Chevrolet:['chevy'],'Mercedes-Benz':['mercedes'],Alfa:['alfa romeo']};
  const makes = [...new Set(models.map(row=>row[0]))];
  const inventory = new Map(), offers = new Map();
  for (const dealer of dealers) {
    const registered = ' '+words(dealer.registeredName)+' ';
    const brands = new Set(makes.filter(make=>[words(make),...(aliases[make]||[])].some(word=>registered.includes(' '+word+' '))));
    const pool = brands.size ? models.filter(row=>brands.has(row[0])) : models;
    const recent = dealer.licenseType==='DLN' ? pool.filter(row=>row[2]>=marketYear-1) : [];
    const rows = [], selected = new Set();
    for(let i=0;i<12 && selected.size<pool.length;i++) {
      const seed=stableNumber(dealer.id+'/'+i);
      const factoryNew=i<6 && i<recent.length;
      const choices=factoryNew?recent:pool;
      let index=seed%choices.length;
      while(selected.has(choices[index]))index=(index+1)%choices.length;
      const variant=choices[index];selected.add(variant);
      const [make,badge,year,shape]=variant;
      const option=convertibleOption(...variant);
      const roof=option && stableNumber(dealer.id+'/roof/'+i)/0x100000000<option.share;
      const model=roof?option.model:badge, age=Math.max(0,marketYear-year);
      const basePrice={sedan:30500,hatch:24500,wagon:35400,suv:39700,coupe:40500,minivan:39100,pickup:46400,van:39500}[shape]||31000;
      const premium=/^(Porsche|Mercedes-Benz|BMW|Audi|Lexus|Land Rover|Cadillac|Bentley|Maserati|Ferrari|Lamborghini|Rolls-Royce)$/i.test(make);
      const miles=factoryNew?4+seed%42:Math.max(800,Math.round((age*(6400+seed%6100)+seed%5200)/100)*100);
      const price=50*Math.round(Math.max(1750,(basePrice*(premium?1.85:1))*(.87**Math.min(age,13))*(.965**Math.max(0,age-13))*(1.08-(seed%17)/100))/50);
      const id=dealer.id+'-'+stableNumber([make,model,year,shape].join('/')).toString(36);
      const color=PAINTS[(seed>>>8)%PAINTS.length][1];
      const car={id,dealer:dealer.id,make,model,year,shape,miles,color,price,factoryNew,name:year+' '+make+' '+model};
      rows.push(car);offers.set(id,car);
    }
    inventory.set(dealer.id,rows);
  }
  return { dealers,byId,inventory,offers };
}
