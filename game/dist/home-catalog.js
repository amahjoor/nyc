// Everything that can stand in a home. Sizes are in metres for a piece that has not been
// turned: `w` across its front, `d` front to back, `h` to its top. The models are the ones in
// assets/homes/furniture.json, which are unit shapes scaled to these sizes.
//
// A piece is one of four sorts:
//   floor  stands on the floor and takes up room
//   top    sits on a piece that offers a `top`
//   wall   hangs on a wall
//   fixed  plumbing, the kitchen run and the laundry: part of the home, not for moving
//
// `top` on a floor piece is the height of the surface things can be set on, and `inset` how far
// in from its edges they must stay. A bookcase offers several, one per shelf.
const piece = (name, w, d, h, price, sort, extra = {}) => ({ name, w, d, h, price, sort, ...extra });
const floor = (name, w, d, h, price, extra) => piece(name, w, d, h, price, 'floor', extra);
const top = (name, w, d, h, price, extra) => piece(name, w, d, h, price, 'top', extra);
const fixed = (name, w, d, h) => piece(name, w, d, h, 0, 'fixed');

export const PIECES = {
  // Seating
  loungeSofa: floor('Two-seat sofa', 2.08, .86, .86, 890, { room: 'living', seat: 'lounge' }),
  loungeSofaLong: floor('Three-seat sofa', 2.46, .86, .86, 1290, { room: 'living', seat: 'lounge' }),
  loungeDesignSofa: floor('Low-back sofa', 2.08, .86, .86, 1150, { room: 'living', seat: 'lounge' }),
  loungeChairRelax: floor('Reading chair', .81, .86, .89, 420, { room: 'living', seat: 'lounge' }),
  loungeDesignChair: floor('Lounge chair', .81, .86, .89, 560, { room: 'living', seat: 'lounge' }),
  chairCushion: floor('Dining chair', .42, .48, .85, 95, { room: 'dining', seat: 'chair' }),
  chairModernCushion: floor('Upholstered dining chair', .42, .48, .85, 125, { room: 'dining', seat: 'chair' }),
  chairDesk: floor('Desk chair', .46, .48, .86, 160, { room: 'study', seat: 'chair' }),
  benchCushionLow: floor('Hall bench', 1.06, .40, .48, 210, { room: 'entry', seat: 'bench' }),
  stoolBar: floor('Counter stool', .38, .38, .78, 70, { room: 'kitchen' }),
  // Tables and storage
  tableCoffee: floor('Coffee table', 1.02, .53, .40, 240, { room: 'living', top: [.40], inset: .05 }),
  tableCoffeeGlassSquare: floor('Glass coffee table', 1.02, .53, .40, 320, { room: 'living', top: [.40], inset: .05 }),
  tableRound: floor('Round dining table', 1.15, 1.15, .75, 520, { room: 'dining', top: [.75], inset: .16 }),
  tableCross: floor('Trestle dining table', 1.15, 1.15, .75, 460, { room: 'dining', top: [.75], inset: .08 }),
  desk: floor('Writing desk', 1.20, .59, .76, 380, { room: 'study', top: [.76], inset: .05 }),
  sideTableDrawers: floor('Bedside table', .43, .43, .51, 130, { room: 'bed', top: [.51], inset: .03 }),
  cabinetBedDrawerTable: floor('Bedside cabinet', .42, .40, .49, 120, { room: 'bed', top: [.49], inset: .03 }),
  cabinetTelevision: floor('Media cabinet', 1.25, .42, .53, 340, { room: 'living', top: [.53], inset: .03 }),
  bookcaseOpen: floor('Tall bookcase', 1.22, .39, 1.74, 290, { room: 'living', top: [.13, .54, .97, 1.38], inset: .04, shelf: .36 }),
  bookcaseOpenLow: floor('Low bookcase', .84, .33, .87, 180, { room: 'bed', top: [.87], inset: .03 }),
  kitchenBar: floor('Kitchen island', 1.20, .62, .98, 640, { room: 'kitchen', top: [.98], inset: .05 }),
  coatRackStanding: floor('Coat stand', .41, .41, 1.65, 85, { room: 'entry' }),
  // Beds
  bedSingle: floor('Single bed', 1.03, 2.02, .58, 520, { room: 'bed', bed: true }),
  bedDouble: floor('Double bed', 1.52, 2.04, .62, 890, { room: 'bed', bed: true }),
  bedBunk: floor('Bunk bed', .97, 2.04, 1.67, 760, { room: 'bed', bed: true }),
  // Light, green and odds
  lampRoundFloor: floor('Floor lamp', .37, .37, 1.48, 140, { room: 'living', light: true }),
  pottedPlant: floor('Potted palm', .43, .43, .94, 65, { room: 'living', plant: true }),
  trashcan: floor('Waste bin', .30, .30, .45, 25, { room: 'kitchen' }),
  cardboardBoxClosed: floor('Moving box', .64, .60, .58, 4, { room: 'entry' }),
  // Things that sit on a surface
  books: top('Stack of books', .32, .26, .08, 18, { room: 'living' }),
  televisionModern: top('Television', .90, .19, .57, 480, { room: 'living' }),
  lampSquareTable: top('Table lamp', .31, .27, .36, 60, { room: 'bed', light: true }),
  plantSmall1: top('Small plant', .23, .23, .26, 22, { room: 'dining', plant: true }),
  computerScreen: top('Computer', .56, .18, .38, 260, { room: 'study' }),
  kitchenCoffeeMachine: top('Coffee machine', .25, .27, .32, 150, { room: 'kitchen' }),
  radio: top('Radio', .34, .15, .20, 75, { room: 'living' }),
  // Part of the home
  bathtub: fixed('Bathtub', 1.42, .79, .57), shower: fixed('Shower', .82, .79, 1.95), toilet: fixed('Toilet', .48, .65, .78),
  bathroomSink: fixed('Basin', .54, .43, .86), bathroomMirror: fixed('Bathroom mirror', .49, .072, .66),
  kitchenFridge: fixed('Refrigerator', .746, .61, 1.82), kitchenSink: fixed('Kitchen sink', .746, .61, .92),
  kitchenStove: fixed('Range', .746, .61, .92), kitchenCabinet: fixed('Base cabinet', .746, .61, .92),
  kitchenCabinetDrawer: fixed('Drawer cabinet', .746, .61, .92), kitchenCabinetUpper: fixed('Wall cabinet', .746, .34, .46),
  hoodModern: fixed('Range hood', .746, .34, .46), washerDryerStacked: fixed('Washer and dryer', .72, .73, 1.82),
};
// The kitchen run and the laundry offer their tops, though they stay where they are.
for (const model of ['kitchenSink', 'kitchenCabinet', 'kitchenCabinetDrawer']) Object.assign(PIECES[model], { top: [.92], inset: .04 });

// Things bought in other shops, a mug, a book, a record, go in a home too. They are not in the
// furniture set: home-goods.js knows them by the SKU they were sold under and says so here. In a
// list of pieces such a thing is the model `good:` followed by its SKU.
let goods = () => null;
export const setGoods = lookup => { goods = lookup; };
const GOOD = 'good:';

/** What the catalogue knows of a model: its name, size, sort and the rest. Nothing for a model it does not know. */
export const kindOf = model => PIECES[model] || (typeof model === 'string' && model.startsWith(GOOD) ? goods(model.slice(GOOD.length)) : null);

/** Whether the player may pick this model up or put it in storage. */
export const movable = model => { const kind = kindOf(model); return Boolean(kind) && kind.sort !== 'fixed'; };

/** The room a piece takes up along the home's own two axes at its last whole quarter turn. A turn may be part of a quarter. */
export function footprint(model, turn = 0) {
  const { w, d } = kindOf(model);
  return Math.floor(turn) % 2 ? { w: d, d: w } : { w, d };
}

/** The SKU a piece is owned under. Furniture SKUs are the model name behind `home-`; anything else keeps the one it was sold with. */
export const furnitureSku = model => model.startsWith(GOOD) ? model.slice(GOOD.length) : 'home-' + model.toLowerCase();
const bySku = new Map(Object.keys(PIECES).filter(movable).map(model => [furnitureSku(model), model]));
/** The model a SKU stands in a home as, or nothing for something that does not go in one. */
export const furnitureModel = sku => bySku.get(sku) || (goods(sku) ? GOOD + sku : undefined);
export function furnitureItem(model) {
  const p = PIECES[model];
  return { sku: furnitureSku(model), name: p.name, price: p.price, model: 'furniture', piece: model, home: true };
}
export const furnitureForSale = () => Object.keys(PIECES).filter(model => movable(model) && model !== 'cardboardBoxClosed').map(furnitureItem);
