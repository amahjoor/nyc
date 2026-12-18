import { inFootprint } from './footprints.js';
import { needsNickname } from './shop-nicknames.js';
import { chainSign } from './chain-signs.js';
import { districtSign } from './district-signs.js';
export { inFootprint, indexFootprints } from './footprints.js';
import {fitAngledLots,shareFloor} from './room-fit.js';

// What is at each address: the restaurants, shops, salons, garages and public
// buildings the city and the state license, inspect or run.
//
// Every place comes from a public register (see scripts/build-places.mjs) and
// carries the kind of place it is, where it is, and the name it trades under.
// A register entry that is a person's name, not a trade name, is given the
// plain name of its kind instead: the game shows shop signs, not who owns what.

/**
 * Kinds of place. `label` is the plain name of the kind, used on a sign when
 * the register gives no trade name. `group` gathers kinds that look alike
 * from the street.
 */
import { pastryTrade } from './bakery-trades.js';
import { businessPun, punMode } from './business-puns.js';

export const KINDS = [
  // Food and drink, from the health department's restaurant inspections.
  ['pizza', 'Pizza', 'food'], ['chinese', 'Chinese Restaurant', 'food'], ['coffee', 'Coffee', 'cafe'], ['bakery', 'Bakery', 'cafe'], ['donuts', 'Donuts', 'cafe'],
  ['juice', 'Juice Bar', 'cafe'], ['mexican', 'Mexican Restaurant', 'food'], ['latin', 'Restaurant', 'food'], ['caribbean', 'Caribbean Restaurant', 'food'], ['bbq', 'Barbecue', 'food'],
  ['japanese', 'Sushi', 'food'], ['italian', 'Italian Restaurant', 'dining'], ['american', 'Restaurant', 'dining'], ['chicken', 'Chicken', 'food'], ['burgers', 'Burgers', 'food'],
  ['sandwiches', 'Sandwiches', 'food'], ['bagels', 'Bagels', 'cafe'], ['kosher', 'Kosher Restaurant', 'food'], ['korean', 'Korean Restaurant', 'food'], ['thai', 'Thai Restaurant', 'food'],
  ['indian', 'Indian Restaurant', 'food'], ['asian', 'Asian Restaurant', 'food'], ['mediterranean', 'Mediterranean Grill', 'food'], ['french', 'Bistro', 'dining'], ['seafood', 'Seafood', 'dining'],
  ['steakhouse', 'Steakhouse', 'dining'], ['pub', 'Pub', 'bar'], ['european', 'Restaurant', 'dining'], ['african', 'African Restaurant', 'food'], ['icecream', 'Ice Cream', 'cafe'], ['bar', 'Bar', 'bar'],
  // Shops, from the state's food store, liquor and the city's business licences.
  ['bodega', 'Deli Grocery', 'bodega'], ['grocery', 'Grocery', 'market'], ['supermarket', 'Supermarket', 'market'], ['pharmacy', 'Pharmacy', 'shop'], ['variety', 'Discount Store', 'shop'],
  ['gas', 'Gas Station', 'auto'], ['butcher', 'Meat Market', 'market'], ['fishmarket', 'Fish Market', 'market'], ['produce', 'Fruit and Vegetables', 'market'], ['liquor', 'Wine and Liquor', 'liquor'],
  ['electronics', 'Electronics', 'shop'], ['pawn', 'Pawnbroker', 'shop'], ['secondhand', 'Buy and Sell', 'shop'], ['newsstand', 'Newsstand', 'stand'], ['fruitstand', 'Fruit Stand', 'stand'], ['storage', 'Self Storage', 'shop'],
  // Hair and nails, from the state's appearance and barber licences.
  ['nails', 'Nail Salon', 'beauty'], ['salon', 'Hair Salon', 'beauty'], ['barber', 'Barber Shop', 'barber'],
  // Cars, from the motor vehicle department and the city's licences.
  ['repair', 'Auto Repair', 'auto'], ['bodyshop', 'Auto Body', 'auto'], ['dealer', 'Auto Sales', 'auto'], ['carwash', 'Car Wash', 'auto'], ['tow', 'Towing', 'auto'], ['parking', 'Parking', 'auto'],
  // Somewhere to stay or go out.
  ['hotel', 'Hotel', 'hotel'], ['club', 'Club', 'bar'], ['theatre', 'Theatre', 'hotel'],
  // Public buildings, from the city's facilities database.
  ['school', 'School', 'public'], ['college', 'College', 'public'], ['library', 'Public Library', 'public'], ['firehouse', 'Firehouse', 'public'], ['police', 'Police Precinct', 'public'],
  ['hospital', 'Hospital', 'public'], ['museum', 'Museum', 'public'], ['courthouse', 'Courthouse', 'public'], ['ferry', 'Ferry Landing', 'public'],
  // Shops no register lists, from OpenStreetMap. New kinds go at the end: the bundled files name kinds by their place in this list.
  ['clothes', 'Clothing', 'shop'], ['shoes', 'Shoes', 'shop'], ['bank', 'Bank', 'shop'], ['laundromat', 'Laundromat', 'shop'], ['cleaners', 'Dry Cleaners', 'shop'], ['books', 'Books', 'shop'],
  ['hardware', 'Hardware', 'shop'], ['florist', 'Florist', 'shop'], ['optician', 'Optical', 'shop'], ['phones', 'Wireless', 'shop'], ['jewelry', 'Jewelry', 'shop'], ['gym', 'Gym', 'shop'],
  ['bikes', 'Bicycles', 'shop'], ['pets', 'Pet Supplies', 'shop'], ['furniture', 'Furniture', 'shop'], ['tattoo', 'Tattoo', 'shop'], ['smoke', 'Smoke Shop', 'shop'], ['dispensary', 'Dispensary', 'shop'],
  ['cosmetics', 'Beauty Supply', 'shop'], ['toys', 'Toys', 'shop'], ['gifts', 'Gifts', 'shop'], ['department', 'Department Store', 'shop'], ['sports', 'Sporting Goods', 'shop'], ['stationery', 'Stationery', 'shop'],
  ['music', 'Music', 'shop'], ['art', 'Art Supplies', 'shop'], ['bags', 'Luggage', 'shop'], ['copyshop', 'Copies and Shipping', 'shop'], ['tailor', 'Tailor', 'shop'], ['travel', 'Travel Agency', 'shop'],
  ['massage', 'Massage', 'shop'], ['housewares', 'Housewares', 'shop'], ['postoffice', 'Post Office', 'public'], ['cinema', 'Cinema', 'hotel'], ['vet', 'Veterinarian', 'shop'], ['dentist', 'Dentist', 'shop'], ['clinic', 'Medical Office', 'shop'],
].map(([id, label, group], index) => ({ id, label, group, index }));

export const KIND = Object.fromEntries(KINDS.map(kind => [kind.id, kind]));

// A food permit can cover the refreshment counter inside a club. Resolve the
// public-facing trade before assigning a map category, frontage, menu or room.
// Explicit concessions and unrelated retailers keep their recorded trade.
const FOOD_PERMITS = new Set(['american', 'juice', 'coffee', 'bar', 'club', 'bodega', 'grocery', 'supermarket']);
const RESTAURANT_GROUPS = new Set(['food', 'dining', 'cafe', 'bar']);
// Bubble-tea chains hold juice, bakery and general restaurant permits.
// Classify the counter before choosing the room, menu and service crew.
const TEA_COUNTER=/^(?:(?:gong ?cha|kung ?fu tea|hey ?tea|tiger sugar|vivi bubble tea|tea pulse|chahalo|yaya tea|jooy tea shoppe|i['’]?milky|teado|wanpo|machi machi|moge tee|mixue|matchaful|prince tea house|happy lemon|nai ?snow(?: tea & bakery)?|coco fresh tea & juice|tbaar)(?: nyc| usa| new york)?|[\p{L} .'-]+ (?:bubble tea|boba tea|milk tea|boba shop))$/iu;
const PIZZERIA_NAME = /\b(?:pizzas?|pizzeri[ae])\b|^(?:little caesars|domino['’]?s|papa john['’]?s)$/i;
// Some music venues are listed by the food sold under the same permit.
// Match the whole registered trade so a name like "Elsewhere Espresso"
// keeps its kitchen, even when the public sign uses a different spelling.
const DANCE_VENUE=/^(?:public records|good room|jupiter disco|petite disco|elsewhere|house of yes|avant gardner|marquee|le bain \/ boom \/ the rooftop|bar & nightclub usult|tulum night club|tao downtown \/ tao nightclub)$/i;
export function facilityKind(kind, name = '') {
  if(RESTAURANT_GROUPS.has(KIND[kind]?.group) && DANCE_VENUE.test(name?.trim()))return 'club';
  if((kind==='bodega'||RESTAURANT_GROUPS.has(KIND[kind]?.group)) && TEA_COUNTER.test(name?.trim()))return 'coffee';
  if (kind !== 'pizza' && RESTAURANT_GROUPS.has(KIND[kind]?.group) && PIZZERIA_NAME.test(name)) {
    // A shared sign can list a different counter first, e.g. "Fried Chicken & Pizza".
    const primary = name.split(/\s*(?:[&/+]|\band\b)\s*/i, 1)[0];
    if (PIZZERIA_NAME.test(primary) || /\b(?:restaurant|ristorante|trattoria)\b/i.test(primary)) return 'pizza';
  }
  if(kind==='bodega'||kind==='grocery'||RESTAURANT_GROUPS.has(KIND[kind]?.group)){
    const trade=pastryTrade(kind,name);
    if(trade)return trade;
  }
  // The secondhand dealer licence also covers trade-ins. A repair shop,
  // a phone counter and a vintage boutique can all have that licence.
  if(kind==='secondhand'){
    const pawn=/\bpawn(?:shop|broker)?s?\b|pawn ?broking/i.test(name);
    if(pawn)return 'pawn';
    if(/\bcollision\b|\bauto ?body\b|\bbody ?shop\b|\bauto painting\b|\bbody and fender\b/i.test(name))return 'bodyshop';
    // A used-goods licence is shared by tire depots, record sellers and
    // instrument dealers. Prefer unambiguous stock and trade words. Keep
    // ambiguous names and cash buyers in the general resale pool.
    if(/\b(?:bicycles?|bike shop|cyclery)\b/i.test(name))return 'bikes';
    if(/\b(?:tires?|flat fix|wheel alignment|lube|automotive|automechanics|auto (?:clinic|experts?|works|radiator|tech)|auto(?:motive)? (?:services?|center|care|repairs?|lube|parts|glass)|(?:car|truck) repairs?)\b/i.test(name))return 'repair';
    if(/\b(?:records|record (?:shop|store)|musical instruments|music shop)\b|^rudy['’]s music\b|\bwoodwind repair\b/i.test(name) && !/cash for|buyers?/i.test(name))return 'music';
    if(/\b(?:cellphones?|mobile|phone (?:repair|pros?|shop|store|zone|city|fix)|phones?|smartphones?)\b|^spectrum(?: new york metro)?$/i.test(name) && !/games?|auto|truck|cycle/i.test(name))return 'phones';
    if(/\b(?:jewels|diamonds?|joyer[ií]a|timepieces?|watch repair)\b/i.test(name) && !/\b(?:buyers?|cash|loan|exchange|refiners?|antiques?|trading|dinosaurs|recycling)\b/i.test(name))return 'jewelry';
    if(/\b(?:auto|car|automotive|truck) (?:repair|care|service|glass)\b|\btransmissions?\b/i.test(name))return 'repair';
    if(/\b(?:wireless|cellular|cell phones?|mobile phones?)\b|^(?:boost mobile|metro by t-mobile|ecoatm)\b/i.test(name))return 'phones';
    if(/^(?:best buy|gamestop)\b|\b(?:electronics?|computers?|laptops?|audio|video games?|mac repair)\b/i.test(name))return 'electronics';
    if(/^(?:watchfinder|watches? of switzerland)\b|\bwatches\b/i.test(name))return 'jewelry';
    if(/^(?:2nd street usa|l train vintage|buffalo exchange|the realreal|crossroads trading|beacon['’]s closet)\b/i.test(name)||
       /\b(?:vintage|resale|used) (?:clothes|clothing|apparel|fashion)\b/i.test(name))return 'clothes';
    if(/^staples(?: the office superstore)?$/i.test(name))return 'stationery';
  }
  if (kind === 'secondhand' || kind === 'electronics') {
    if (/\bverizon\b|^t-mobile\b|^at&t\b/i.test(name)) return 'phones';
    if (/\bguitars?\b/i.test(name) && !/pawn|cash for/i.test(name)) return 'music';
  }
  if (kind === 'secondhand' && /\bjewel(?:ry|lery|lers?|ers?)\b/i.test(name) &&
      !/\b(?:pawn\w*|loans?|cash|buyers?|barber|shoe)\b/i.test(name)) return 'jewelry';
  if (!FOOD_PERMITS.has(kind)) return kind;
  if(kind==='american'){
    if(/\b(?:college|law school)$/i.test(name) && !/[/&]|\b(?:cafe|coffee|restaurant|food|kitchen|bar|grill|hotel|at)\b/i.test(name))return 'college';
    if(/\bchicken\s*(?:&|and)\s*burgers?$/i.test(name))return 'chicken';
    if(/^(?:mcdonald['’]?s|wendy['’]?s|burger king|shake shack|five guys)\b/i.test(name)
      || /\bburgers?$/i.test(name) && !/[&/]/.test(name))return 'burgers';
    if(/^(?:popeyes|kfc|chick-fil-a)\b|\bfried chicken$/i.test(name))return 'chicken';
    if(/^bluestone lane\b/i.test(name))return 'coffee';
  }
  if(kind==='bodega' && /\bsushi\b/i.test(name) && !/\b(?:deli|grocer(?:y|ies)|market|shop|mart|supermarket)\b/i.test(name))return 'japanese';
  if (['american', 'bodega', 'grocery'].includes(kind) && /\bcoffee(?: roasters| house| shop| bar)?$/i.test(name) &&
      !/\b(?:bagel|bakery|pizza|sandwich)\b/i.test(name)) return 'coffee';
  if (/\b(?:juice|cafe|café|bar|sportsbar|kitchen|grill|deli|grocery|market|restaurant|coffee|hotel|spa|management)\b/i.test(name)) return kind;
  if (/^(?:life\s*time(?: fitness| athletic)?|equinox|soulcycle|cyclebar|fitness factory)$/i.test(name) ||
      /^(?:retro fitness|push fitness club)(?: [–-] | of ).+/i.test(name) ||
      /\b(?:gym|fitness|yoga|pilates)(?: (?:club|studio|center|nyc?|go!))?$/i.test(name) ||
      /\bcrossfit\b/i.test(name)) return 'gym';
  return kind;
}

// The citywide search bundle also contains landmarks and older label lists.
export function facilityIndex(index, name, labels) {
  const recorded = KINDS[index];
  return recorded && labels[index] === recorded.label ? KIND[facilityKind(recorded.id, name)].index : index;
}

// The health department's cuisine descriptions, gathered into kinds.
const CUISINES = [
  [/^pizza/, 'pizza'], [/^chinese/, 'chinese'], [/^coffee/, 'coffee'], [/^bakery/, 'bakery'], [/^donuts/, 'donuts'], [/^(juice|fruits)/, 'juice'],
  [/^(mexican|tex-mex|southwestern)/, 'mexican'], [/^(latin|peruvian|brazilian|chilean|chimichurri|spanish|tapas|portuguese|basque)/, 'latin'], [/^caribbean/, 'caribbean'],
  [/^(barbecue|soul food|creole|cajun)/, 'bbq'], [/^japanese/, 'japanese'], [/^italian/, 'italian'], [/^chicken/, 'chicken'], [/^(hamburgers|hotdogs)/, 'burgers'],
  [/^(sandwiches|salads|soups|vegan|vegetarian)/, 'sandwiches'], [/^bagels/, 'bagels'], [/^jewish/, 'kosher'], [/^korean/, 'korean'], [/^thai/, 'thai'],
  [/^(indian|bangladeshi|pakistani)/, 'indian'], [/^(asian|southeast asian|fusion|filipino|indonesian|hawaiian|polynesian)/, 'asian'],
  [/^(mediterranean|middle eastern|greek|turkish|lebanese|egyptian|moroccan|afghan|iranian|armenian)/, 'mediterranean'], [/^(french|new french|haute)/, 'french'],
  [/^seafood/, 'seafood'], [/^steakhouse/, 'steakhouse'], [/^irish/, 'pub'], [/^(german|eastern european|russian|polish|czech|scandinavian)/, 'european'],
  [/^(african|ethiopian)/, 'african'], [/^(frozen desserts|nuts)/, 'icecream'], [/^bottled beverages/, 'bar'],
];

/** The kind of place a restaurant is, from the cuisine the inspectors recorded. */
export function cuisineKind(description) {
  const text = String(description || '').trim().toLowerCase();
  for (const [pattern, kind] of CUISINES) if (pattern.test(text)) return kind;
  return 'american';
}

// What a retail food store is, as far as its name and floor area say.
const STORE_NAMES = [
  [/\b(CVS|WALGREENS?|DUANE READE|RITE AID|PHARMACY|DRUGS?)\b/, 'pharmacy'], [/\b(DOLLAR|99 ?C(ENTS?)?|FAMILY DOLLAR|DISCOUNT)\b/, 'variety'],
  [/\b(MOBIL|EXXON|SHELL|SUNOCO|GULF|SPEEDWAY|CITGO|GETTY|VALERO|CONOCO|LUKOIL|GAS|FUEL|PETROLEUM|SERVICE STATION)\b|\bBP\b/, 'gas'],
  [/\b(MEATS?|BUTCHER|CARNICERIA|POULTRY|LIVE POULTRY)\b/, 'butcher'], [/\b(FISH|SEAFOOD|PESCADERIA)\b/, 'fishmarket'], [/\b(FRUITS?|PRODUCE|VEGETABLES?|FARM)\b/, 'produce'],
  [/\b(BAKERY|PANADERIA|PASTRY|PATISSERIE)\b/, 'bakery'], [/\b(SUPERMARKET|SUPERMERCADO|FOOD ?TOWN|KEY FOOD|C ?TOWN|ASSOCIATED|PIONEER|STOP ?& ?SHOP|TRADER JOE|WHOLE FOODS|WESTSIDE MARKET|FAIRWAY|GRISTEDES|MORTON WILLIAMS|FOOD BAZAAR|BRAVO|SHOP ?RITE|ALDI|LIDL|COSTCO|TARGET|H ?MART)\b/, 'supermarket'],
];

/** The kind of shop a licensed food store is. `area` is its floor area in square feet, if known. */
export function storeKind(name, area) {
  const text = String(name || '').toUpperCase();
  for (const [pattern, kind] of STORE_NAMES) if (pattern.test(text)) return kind;
  if (area >= 10000) return 'supermarket';
  if (area >= 2500) return 'grocery';
  return 'bodega';
}

// Compare accented and unaccented spellings when screening licensees,
// but keep the trade's actual lettering for the storefront.
const unaccent=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').normalize('NFC');
const COMPANY = /\b(INC|INCORPORATED|CORP|CORPORATION|LLC|L\.L\.C|LTD|LIMITED|CO|COMPANY|LP|LLP|PLLC|PC|ENTERPRISES?|ASSOCIATES?|GROUP|HOLDINGS?)\b\.?/;
const TRADE = /\b(DELI|GROCER(Y|IES)|MARKET|MART|FOODS?|STORE|SHOP|SHOPPE|SALON|NAILS?|SPA|BARBERS?|BARBERSHOP|HAIR|BEAUTY|CUTS?|STUDIO|AUTO|MOTORS?|TIRES?|COLLISION|REPAIRS?|BODY|GARAGE|PARKING|SERVICE|CAFE|COFFEE|PIZZA|PIZZERIA|RESTAURANT|BAR|GRILL|KITCHEN|LOUNGE|TAVERN|PUB|WINES?|LIQUORS?|SPIRITS|HOTEL|INN|SUITES|CLUB|THEAT(ER|RE)|PHARMACY|CLEANERS?|LAUNDRY|LAUNDROMAT|ELECTRONICS|WIRELESS|JEWELRY|PAWN|EXCHANGE|TRADING|WASH|TOWING|NEWS|CANDY|BODEGA|SUPERMARKET|BAKERY|GOURMET|CONVENIENCE|EXPRESS|DISCOUNT|CENTER|CENTRE|PLAZA|WORLD|HOUSE|PALACE|CITY|NEW YORK|NYC|BROTHERS|BROS|SONS|\d+(ST|ND|RD|TH)?)\b|[&#]|'S\b/;

/**
 * The name to put on the sign. `raw` is the register's name for the business;
 * `owner` is the name of whoever holds the licence, where the register gives
 * one. Returns '' when what the register holds is a person's name, or
 * nothing: the sign then carries the plain name of the kind of place.
 */
export function tradeName(raw, { owner = '', trading = false } = {}) {
  let name = String(raw || '').normalize('NFC').toUpperCase().replace(/[’‘]/g,"'").replace(/\s+/g, ' ').trim();
  if (!name) return '';
  // "SOMEONE INC D/B/A THE CORNER DELI": what follows is the trade name.
  const alias = name.match(/\b(?:D\/?B\/?A|DOING BUSINESS AS|T\/A)\b[:.]?\s*(.+)$/);
  if (alias) { name = alias[1].trim(); trading = true; }
  const company = COMPANY.test(name);
  const same = text => unaccent(String(text || '').toUpperCase()).replace(/[^\p{L}]/gu, '');
  // A register of trade names is taken at its word. Elsewhere a name with no
  // company form and no word of trade in it is most likely the licensee.
  if (owner && same(owner) === same(name)) return '';
  if (!trading && !company && !TRADE.test(unaccent(name))) return '';
  name = name.replace(/\s*[,.]?\s*\b(INC|INCORPORATED|CORP|CORPORATION|LLC|L\.L\.C|LTD|LIMITED|LP|LLP|PLLC)\b\.?/g, '').replace(/\s*#\s*[A-Z0-9\-]+/g, '').replace(/\s+[A-Z]?-?\d{3,}[A-Z]?$/, '').replace(/\s+(CO|COMPANY)\.?$/, '');
  name = name.replace(/[^\p{L}\p{M}\p{N} &'\-./!+]/gu, ' ').replace(/\s+/g, ' ').replace(/^[\s,.\-]+|[\s,.\-]+$/g, '');
  if (name.length < 2) return '';
  // A sign has room for a few words.
  if (name.length > 34) {
    const cut = Array.from(name).slice(0,34);
    name = cut.slice(0, cut.lastIndexOf(' ')>=18?cut.lastIndexOf(' '):cut.length).join('');
  }
  return name.replace(/[\s,.\-&/+]+$/, '');
}

/** What a place is called: its trade name, or the plain name of its kind. */
// A register sometimes gives the licence holder's own name where a trade name should be. A sign, a map or a search
// result is no place for it, so when the places are bundled such names are left out and the place is known by its
// kind (scripts/build-places.mjs, scripts/scrub-place-names.mjs). Only the form of a name can be judged: two or
// three plain words, the first a common given name, the last a word hardly any other place has in its name, which
// is what a surname is and what "PIZZA", "PLAZA" or "MEXICANO" is not. Shops from OpenStreetMap are left alone:
// its names are what is over the door, and many a shop a person's name really is over (Louis Vuitton) comes from it.
const GIVEN = new Set(`JAMES JOHN ROBERT MICHAEL WILLIAM DAVID RICHARD JOSEPH THOMAS CHARLES CHRISTOPHER DANIEL MATTHEW ANTHONY MARK DONALD STEVEN PAUL ANDREW JOSHUA KENNETH KEVIN BRIAN GEORGE EDWARD RONALD TIMOTHY JASON JEFFREY RYAN JACOB GARY NICHOLAS ERIC JONATHAN STEPHEN LARRY JUSTIN SCOTT BRANDON BENJAMIN SAMUEL GREGORY FRANK ALEXANDER RAYMOND PATRICK JACK DENNIS JERRY TYLER AARON JOSE ADAM HENRY NATHAN DOUGLAS ZACHARY PETER KYLE WALTER ETHAN JEREMY HAROLD KEITH ROGER GERALD CARL TERRY SEAN ARTHUR LAWRENCE JESSE BRYAN BRUCE ALBERT GABRIEL ALAN JUAN WAYNE ROY RALPH RANDY EUGENE VINCENT RUSSELL LOUIS PHILIP MARY PATRICIA JENNIFER LINDA ELIZABETH BARBARA SUSAN JESSICA SARAH KAREN NANCY LISA BETTY MARGARET SANDRA ASHLEY KIMBERLY EMILY DONNA MICHELLE DOROTHY CAROL AMANDA MELISSA DEBORAH STEPHANIE REBECCA SHARON LAURA CYNTHIA KATHLEEN AMY SHIRLEY ANGELA HELEN ANNA BRENDA PAMELA NICOLE SAMANTHA KATHERINE CHRISTINE DEBRA RACHEL CATHERINE CAROLYN JANET RUTH MARIA HEATHER DIANE JULIE JOYCE KELLY CHRISTINA LAUREN JOAN EVELYN JUDITH MEGAN CHERYL ANDREA MARTHA JACQUELINE FRANCES GLORIA ANN TERESA KATHRYN SARA JANICE ALICE DORIS JULIA JUDY DENISE MARILYN BEVERLY DANIELLE THERESA DIANA NATALIE LUIS CARLOS MIGUEL PEDRO RAFAEL MANUEL FRANCISCO ANTONIO JORGE RICARDO ROBERTO FERNANDO HECTOR RAMON JULIO OSCAR SERGIO EDUARDO ANA ROSA CARMEN JUANA ELENA MOHAMMED MOHAMMAD MUHAMMAD AHMED ALI HASSAN IBRAHIM ABDUL OMAR YUSUF IVAN SERGEY DMITRY VLADIMIR OLGA NATALIA SVETLANA TATIANA STEVE MIKE BILL DAN DAVE CHRIS MATT SIMON GLENN HOWARD STANLEY LEONARD NORMAN MARVIN MELVIN IRVING SIDNEY MURRAY SHELDON BERNARD MORRIS ABRAHAM ISAAC MOSHE YOSEF CHAIM SHLOMO`.split(/\s+/));
/**
 * Which of these places' names read as a person's own: `places` are { name, kind }, and the answer is the set of
 * such names. A name two places share is a business. `rare` is how few names a word may be in to count as a surname.
 */
export function personalNames(places, rare = 2) {
  const fromMap = new Set(Object.values(OSM_KINDS)), inNames = new Map(), times = new Map();
  for (const { name } of places) { if (!name) continue; times.set(name, (times.get(name) || 0) + 1); for (const word of new Set(unaccent(name).split(/[^A-Z]+/).filter(Boolean))) inNames.set(word, (inNames.get(word) || 0) + 1); }
  const found = new Set();
  for (const { name, kind } of places) {
    if (!name || fromMap.has(kind) || times.get(name) > 1) continue;
    const words = unaccent(name).split(' ');
    if (words.length < 2 || words.length > 3 || !words.every(word => /^[A-Z]+\.?$/.test(word)) || !GIVEN.has(words[0])) continue;
    // A middle name or initial, if there is one.
    if (words.length === 3 && words[1].replace('.', '').length > 1 && !GIVEN.has(words[1])) continue;
    const last = words.at(-1).replace('.', '');
    if (last.length > 1 && !GIVEN.has(last) && (inNames.get(last) || 0) <= rare) found.add(name);
  }
  return found;
}
/** What a place is called on a sign, on the map and on the phone: its trade name, or failing that the kind of place it is. */
const defaultLabel = place => KIND[place.kind]?.label.toUpperCase() || 'SHOP';
export const placeName = place => place.name || defaultLabel(place);
// Only for simulation and matching records. A blank register entry remains blank
// even if the art department gives its stall a name in the public edition.
export const tenantName = place => place.registeredName ?? place.name ?? '';

/** Layout, stock and house specials follow the same address across visits. */
export function placeSeed(place) {
  const text=`${tenantName(place) || defaultLabel(place)}|${place.x}|${place.z}`;
  let h=2166136261;
  for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
  return (h^(h>>>15))>>>0;
}

/** Places are bundled by the square kilometre. */
export const PLACE_CELL = 1000;
export const placeCellKey = (x, z) => `${Math.floor(x / PLACE_CELL)},${Math.floor(z / PLACE_CELL)}`;

const WORDS = name => String(name || '').toUpperCase().replace(/'/g, '').split(/[^A-Z0-9]+/).filter(word => word.length > 2 && !/^(THE|AND|INC|CORP|LLC|NYC|NEW|YORK|BAR|GRILL|RESTAURANT|CAFE)$/.test(word));
// Two names share a word if one has a word the other has, or begins with: FANELLI CAFE and FANELLIS.
const shares = (a, b) => { const words = WORDS(a); return WORDS(b).some(word => words.some(other => other === word || (Math.min(other.length, word.length) >= 5 && (other.startsWith(word) || word.startsWith(other))))); };
const EATING = new Set(KINDS.filter(kind => ['food', 'cafe', 'dining', 'bar'].includes(kind.group)).map(kind => kind.id));

/**
 * One list from several registers. The same business is often in two of them:
 * a restaurant with a liquor licence, a hotel with a bar, a chemist that
 * sells beer. Entries are { kind, name, x, z, bin, area, grade, rank }; where
 * two describe one business, the one from the register that knows it best
 * (the lower `rank`) is kept.
 */
export function mergePlaces(entries) {
  const kept = [], grid = new Map(), cell = 40;
  const near = (x, z) => { const found = []; for (let gx = Math.floor(x / cell) - 1; gx <= Math.floor(x / cell) + 1; gx++) for (let gz = Math.floor(z / cell) - 1; gz <= Math.floor(z / cell) + 1; gz++) found.push(...(grid.get(`${gx},${gz}`) || [])); return found; };
  const same = (a, b) => {
    const gap = Math.hypot(a.x - b.x, a.z - b.z), together = (a.bin && a.bin === b.bin) || gap < 25;
    if (!together) return false;
    // The very same entry twice.
    if (a.kind === b.kind && a.name === b.name && gap < 15) return true;
    // A bar licence at a restaurant's address, in a name they share, is the restaurant's.
    if ((a.kind === 'bar' || a.kind === 'club') && EATING.has(b.kind) && b.kind !== 'bar' && shares(a.name, b.name)) return true;
    if (a.kind === b.kind && ['hotel', 'pharmacy', 'liquor', 'parking', 'repair', 'bodyshop', 'dealer', 'theatre', 'club', 'bar'].includes(a.kind) && (shares(a.name, b.name) || !a.name || !b.name)) return true;
    return false;
  };
  for (const raw of [...entries].sort((a, b) => (a.rank || 0) - (b.rank || 0))) {
    const kind=facilityKind(raw.kind,raw.name);
    const entry=kind===raw.kind ? raw : {...raw,kind,grade:kind==='gym'?'':raw.grade};
    if (!Number.isFinite(entry.x) || !Number.isFinite(entry.z) || !KIND[entry.kind]) continue;
    if (near(entry.x, entry.z).some(other => same(entry, other))) continue;
    kept.push(entry);
    const key = `${Math.floor(entry.x / cell)},${Math.floor(entry.z / cell)}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(entry);
  }
  return kept;
}

/** A place as it is stored: [x, z, kind index, name, building number, floor area in square feet, inspection grade]. */
export const packPlace = place => {
  const row = [Math.round(place.x), Math.round(place.z), KIND[place.kind].index, place.registeredName ?? place.name ?? '', place.bin || 0, Math.round(place.area || 0), place.grade || ''];
  if (place.discipline) row.push(place.discipline);
  return row;
};
export function aliasForPlace(name, kind, x, z) {
  if(kind?.id==='phones' && name?.startsWith('Core '))return name;
  return businessPun(name, kind?.id, kind?.group, x, z, brandKey(name));
}

export function unpackPlace(row, id, usePuns = punMode) {
  const recorded = KINDS[row[2]], kind = recorded && KIND[facilityKind(recorded.id, row[3])];
  return kind ? { id, x: row[0], z: row[1], kind: kind.id, group: kind.group, ...(usePuns && kind.group !== 'public'
    ? {name:aliasForPlace(row[3] || '',kind,row[0],row[1]), registeredName:row[3] || ''}
    : {name:row[3] || ''}), bin: row[4] || 0, area: row[5] || 0, grade: kind.id === 'gym' || kind.group === 'public' ? '' : row[6] || '', ...(kind.id === 'gym' && row[7] ? { discipline: row[7] } : {}) } : null;
}

// A storefront can carry more than one permit (general food, a specific
// cuisine, drink service, a secondhand license for trade-ins). Match only
// the same signed trade at the same point. Never collapse the other tenants
// of a hotel, school, multiplex, garage or shopping centre into that room.
function permitGroup(kind){
  if(RESTAURANT_GROUPS.has(KIND[kind]?.group) || ['bodega','grocery','supermarket'].includes(kind))return 'counter';
  if(kind==='salon'||kind==='barber'||kind==='nails')return 'hair';
  if(['electronics','phones','pawn','secondhand','jewelry'].includes(kind))return 'resale';
  return null;
}
function permitRank(row){
  const recorded=KINDS[row[2]].id, name=row[3], kind=facilityKind(recorded,name);
  let rank=10;
  if(kind==='american'||kind==='secondhand'||kind==='bar')rank=0;
  if(kind==='barber')rank=/barber|cuts?\b|fade|clipper|qb house/i.test(name)?15:5;
  if(kind==='nails'&&/nails?|mani[ -]?pedi/i.test(name))rank=16;
  if(kind==='phones'||kind==='jewelry')rank=12;
  if(kind==='pawn'&&/pawn/i.test(name))rank=18;
  // Prefer the record for the actual trade over a reclassified permit.
  return rank+(kind===recorded?1:0)+(row[6] ? .2 : 0);
}

export function storefrontPermits(rows){
  const claims=new Map(),skip=new Set();
  for(let i=0;i<rows.length;i++){
    const [x,z,index,name]=rows[i];
    if(!name||needsNickname(name))continue;
    const group=permitGroup(KINDS[index]?.id);
    if(!group)continue;
    const key=x+'|'+z+'|'+group+'|'+name;
    const previous=claims.get(key);
    if(previous!==undefined){
      if(permitRank(rows[previous])>=permitRank(rows[i])){skip.add(i);continue;}
      skip.add(previous);
    }
    claims.set(key,i);
  }
  // Keep the original row number, used by saved orders and map contacts.
  return rows.map((row,i)=>skip.has(i)?null:row);
}

// ---------------------------------------------------------------------------
// Around the player

/**
 * Loads the places around the player, a square kilometre at a time.
 * `load(url)` resolves to the parsed file; `index` is places-index.json.
 */
export function createPlaceSource({ load, index = null, prefix = '' } = {}) {
  const cells = new Map();
  let version = 0, dealerships = null;
  const want = key => {
    if (!index?.cells?.[key] || cells.has(key)) return;
    const cell = { places: null };
    cells.set(key, cell);
    Promise.resolve(load(index.cells[key].url)).then(data => {
      cell.places = storefrontPermits(data?.places || []).map((row, i) => row && unpackPlace(row, `${prefix}${key}:${i}`)).filter(Boolean);
      version++;
    }).catch(() => { cells.delete(key); });
  };
  return {
    setIndex(next) { index = next; cells.clear(); version++; },
    setDealerships(directory) {
      dealerships = new Map();
      for (const [name,x,z,,,,,facility] of directory.places) {
        const key = placeCellKey(x,z);
        if (!dealerships.has(key)) dealerships.set(key,[]);
        dealerships.get(key).push(unpackPlace([x,z,KIND.dealer.index,name,0,0,''],'dealer/'+facility));
      }
      version++;
    },
    get ready() { return Boolean(index); },
    /** Counts up whenever a cell of places arrives. */
    get version() { return version; },
    /** Ask for whatever lies within `radius` of (x, z). */
    request(x, z, radius = 400) {
      for (let gx = Math.floor((x - radius) / PLACE_CELL); gx <= Math.floor((x + radius) / PLACE_CELL); gx++) for (let gz = Math.floor((z - radius) / PLACE_CELL); gz <= Math.floor((z + radius) / PLACE_CELL); gz++) want(`${gx},${gz}`);
      // Cells well behind the player are let go.
      for (const key of [...cells.keys()]) { const [gx, gz] = key.split(',').map(Number); if (Math.abs((gx + .5) * PLACE_CELL - x) > radius + 2.5 * PLACE_CELL || Math.abs((gz + .5) * PLACE_CELL - z) > radius + 2.5 * PLACE_CELL) cells.delete(key); }
    },
    /** The loaded places within `radius` of (x, z), nearest first. */
    near(x, z, radius = 200) {
      const found = [];
      const add = place => { const distance=Math.hypot(place.x-x,place.z-z); if(distance<=radius) found.push({place,distance}); };
      for (let gx = Math.floor((x - radius) / PLACE_CELL); gx <= Math.floor((x + radius) / PLACE_CELL); gx++) for (let gz = Math.floor((z - radius) / PLACE_CELL); gz <= Math.floor((z + radius) / PLACE_CELL); gz++) {
        const key = `${gx},${gz}`;
        for (const place of cells.get(key)?.places || []) if (!dealerships || place.kind!=='dealer') add(place);
        for (const place of dealerships?.get(key) || []) add(place);
      }
      return found.sort((a, b) => a.distance - b.distance).map(entry => entry.place);
    },
  };
}

/** Several sources read as one: asked together, and their places given together, nearest first. */
export function joinPlaceSources(...sources) {
  return {
    get ready() { return sources.some(source => source.ready); },
    get version() { return sources.reduce((sum, source) => sum + source.version, 0); },
    request(x, z, radius) { for (const source of sources) source.request(x, z, radius); },
    near(x, z, radius) { return sources.flatMap(source => source.near(x, z, radius)).map(place => ({ place, distance: Math.hypot(place.x - x, place.z - z) })).sort((a, b) => a.distance - b.distance).map(entry => entry.place); },
  };
}

/** What OpenStreetMap calls a shop, an amenity or a place of leisure, as a kind of place here; null for those not taken. */
const OSM_KINDS = { clothes: 'clothes', shoes: 'shoes', bank: 'bank', laundry: 'laundromat', dry_cleaning: 'cleaners', books: 'books', hardware: 'hardware', florist: 'florist', optician: 'optician', mobile_phone: 'phones',
  jewelry: 'jewelry', fitness_centre: 'gym', bicycle: 'bikes', pet: 'pets', furniture: 'furniture', tattoo: 'tattoo', tobacco: 'smoke', 'e-cigarette': 'smoke', cannabis: 'dispensary', cosmetics: 'cosmetics', toys: 'toys', gift: 'gifts',
  department_store: 'department', sports: 'sports', stationery: 'stationery', music: 'music', art: 'art', bag: 'bags', copyshop: 'copyshop', tailor: 'tailor', travel_agency: 'travel', massage: 'massage', houseware: 'housewares',
  post_office: 'postoffice', cinema: 'cinema', veterinary: 'vet', dentist: 'dentist', clinic: 'clinic' };
export const osmKind = tags => OSM_KINDS[tags?.shop] || OSM_KINDS[tags?.amenity] || OSM_KINDS[tags?.leisure] || null;

export function fitnessDiscipline(tags) {
  const sports = String(tags?.sport || '').split(';').map(s => s.trim());
  for (const [sport, discipline] of [['yoga', 'yoga'], ['pilates', 'pilates'], ['cycling', 'cycling'], ['weightlifting', 'strength'], ['powerlifting', 'strength'], ['bodybuilding', 'strength']]) {
    if (sports.includes(sport)) return discipline;
  }
}

// ---------------------------------------------------------------------------
// Where on its building a place has its front

const SQUARE_FOOT = .0929;
/** How much street front a place takes, in metres. Never less than a shop front the facade draws, so each has one. */
export function frontWidth(place) {
  if (place.area > 0 && ['bodega', 'grocery', 'supermarket', 'pharmacy', 'variety', 'butcher', 'fishmarket', 'produce', 'bakery'].includes(place.kind)) return Math.max(7, Math.min(26, Math.sqrt(place.area * SQUARE_FOOT) * .7));
  if (place.kind === 'supermarket') return 16;
  if (place.kind === 'club' || place.kind === 'gym') return 9;
  if (['hotel', 'theatre', 'museum', 'hospital', 'courthouse', 'college', 'department', 'cinema'].includes(place.kind)) return 12;
  if (place.group === 'public') return 10;
  return 7;
}

/** Kinds of place with a room to walk into, by group. */
const ROOMS = { bodega: 'shop', market: 'shop', liquor: 'shop', shop: 'shop', food: 'eat', cafe: 'eat', dining: 'eat', bar: 'bar', beauty: 'chairs', barber: 'chairs', hotel: 'lobby', public: 'lobby' };
export const roomKind = place => {
  if (place.kind === 'repair' || place.kind === 'bodyshop') return 'shop';
  if (['gas', 'parking', 'storage', 'ferry'].includes(place.kind)) return null;
  return ROOMS[KIND[place.kind]?.group] || null;
};

/** Places on the sidewalk or the water's edge. */
const NO_FRONT = new Set(['fruitstand', 'newsstand', 'ferry', 'tow']);
// Which places get the street front when a building has more than fit: those that live on passing trade first.
const PRIORITY = { food: 0, cafe: 0, bodega: 0, market: 0, liquor: 1, dining: 1, bar: 1, shop: 2, hotel: 2, public: 2, auto: 2, barber: 3, beauty: 4 };

const toSegment = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], length2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / length2));
  return { t, distance: Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) };
};

// Survey vertices also occur along straight walls, e.g. where an upper
// storey changes. A seam in the mesh is not the end of a shop. Preserve the
// actual endpoints (including their identity for corner returns) and leave
// the polygon used for street collisions and indoor bounds entirely intact.
function shopRing(ring) {
  const n=ring.length;
  if(n<4)return ring;
  const corners=ring.filter(([x,z],i)=>{
    const a=ring[(i+n-1)%n], b=ring[(i+1)%n];
    const {t,distance}=toSegment(x,z,a,b);
    return t<=0 || t>=1 || distance>.025;
  });
  return corners.length>=3 ? corners : ring;
}

/**
 * Finds the walls of a building that face a street, once per building: each
 * { a, b, length, tx, tz, nx, nz } with (nx, nz) pointing out over the sidewalk.
 */
export function wallFinder(footprints, isStreet) {
  const walls = new Map();
  return building => {
    if (walls.has(building)) return walls.get(building);
    const list = [], ring = shopRing(building.polygon);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 2.2) continue;
      const tx = (b[0] - a[0]) / length, tz = (b[1] - a[1]) / length, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      // Out is the side of the wall that is not the building.
      let nx = tz, nz = -tx;
      if (inFootprint(building, mx + nx * .8, mz + nz * .8)) { nx = -nx; nz = -nz; }
      const open = d => { const x = mx + nx * d, z = mz + nz * d; return isStreet(x, z) && !footprints.at(x, z); };
      if (open(2.2) || open(4.5)) list.push({ a, b, length, tx, tz, nx, nz });
    }
    walls.set(building, list);
    return list;
  };
}

/**
 * Give each place its street front: the stretch of its building's wall,
 * facing a street, that lies nearest the point the register puts it at.
 *
 * `footprints` is indexFootprints() of the buildings around; `isStreet(x, z)`
 * says whether a point is roadway or sidewalk. A place whose building is not
 * among them, or has no wall on a street, gets none; so do those beyond what
 * its building's street walls have room for.
 *
 * @returns {{place:object, building:object, x:number, z:number, tx:number, tz:number, nx:number, nz:number, width:number}[]}
 *   (x, z) the middle of the front on the wall line, (tx, tz) along the wall, (nx, nz) out toward the street
 */
export function solveFrontages(places, footprints, isStreet, { reach = 28, homes = null } = {}) {
  const claims = new Map(), primaryWalls = new Map(), streetWalls = wallFinder(footprints, isStreet);
  for (const place of places) {
    if (place.core || NO_FRONT.has(place.kind)) continue;
    let building = footprints.at(place.x, place.z), nearest = reach;
    if (homes?.has(building)) building=null;
    if (!building) for (const candidate of footprints.near(place.x, place.z, reach)) {
      if(homes?.has(candidate))continue;
      const ring = candidate.polygon;
      for (let i = 0; i < ring.length; i++) { const { distance } = toSegment(place.x, place.z, ring[i], ring[(i + 1) % ring.length]); if (distance < nearest) { nearest = distance; building = candidate; } }
    }
    if (!building) continue;
    let best = null;
    for (const wall of streetWalls(building)) {
      const { t, distance } = toSegment(place.x, place.z, wall.a, wall.b);
      if (!best || distance < best.distance - .5 || (distance < best.distance + .5 && wall.length > best.wall.length)) best = { wall, t, distance };
    }
    if (!best) continue;
    const width = frontWidth(place), { wall } = best, half = Math.min(width, wall.length, 9) / 2;
    // Keep the front on its wall where the wall is long enough to hold it.
    const along = Math.max(half, Math.min(wall.length - half, best.t * wall.length));
    const front = { place, building, x: wall.a[0] + wall.tx * along, z: wall.a[1] + wall.tz * along, tx: wall.tx, tz: wall.tz, nx: wall.nx, nz: wall.nz, width };
    primaryWalls.set(front, wall);
    if (!claims.has(building)) claims.set(building, []);
    claims.get(building).push(front);
  }
  const fronts = [];
  for (const [building, list] of claims) {
    // Allocate actual intervals on each street wall. A cluster at a single
    // registry address must never open two rooms through the same glass.
    const kept = [];
    for (const wall of streetWalls(building)) {
      const claims = list.filter(front => primaryWalls.get(front) === wall);
      const along = front => (front.x - wall.a[0]) * wall.tx + (front.z - wall.a[1]) * wall.tz;
      claims.sort((a, b) => (PRIORITY[a.place.group] ?? 3) - (PRIORITY[b.place.group] ?? 3) ||
        // Keep the mapped entrance when two sources describe the same tenant.
        Number(b.place.id.startsWith('o')) - Number(a.place.id.startsWith('o')) || a.place.id.localeCompare(b.place.id));
      const tenants = [];
      for (const front of claims) {
        const trade = tenantName(front.place);
        if (trade && tenants.some(other => tenantName(other.place) === trade &&
            other.place.kind === front.place.kind && Math.abs(along(other) - along(front)) < 15)) continue;
        tenants.push(front);
        if (tenants.length >= Math.max(1, Math.floor(wall.length / 5.5))) break;
      }
      const total = tenants.reduce((sum, front) => sum + front.width, 0);
      // Preserve at least a small shop per tenant before sharing spare wall.
      const minimum = Math.min(5, wall.length), available = wall.length - minimum * tenants.length;
      const scale = total > wall.length ? available / (total - minimum * tenants.length) : 1;
      tenants.sort((a, b) => along(a) - along(b));
      let start = 0, remaining = tenants.reduce((sum, front) => {
        front.width = minimum + (front.width - minimum) * scale;
        return sum + front.width;
      }, 0);
      for (const front of tenants) {
        start = Math.max(start, Math.min(wall.length - remaining, along(front) - front.width / 2));
        const center = start + front.width / 2;
        front.x = wall.a[0] + center * wall.tx; front.z = wall.a[1] + center * wall.tz;
        start += front.width; remaining -= front.width;
        kept.push(front);
      }
    }
    // A street-facing return belongs to the same tenant up to the next shop.
    for (const front of kept) {
      const wall = primaryWalls.get(front), half = Math.min(front.width, 9, wall.length) / 2;
      let along = (front.x - wall.a[0]) * wall.tx + (front.z - wall.a[1]) * wall.tz;
      along = Math.max(half, Math.min(wall.length - half, along));
      front.x = wall.a[0] + wall.tx * along; front.z = wall.a[1] + wall.tz * along;
      for (const side of [-1, 1]) {
        const end = side < 0 ? wall.a : wall.b;
        const gap = side < 0 ? along : wall.length - along;
        if (Math.abs(gap - half) > .04 || wall.length < 5) continue;
        const other = streetWalls(building).find(edge => edge !== wall &&
          (edge.a === end || edge.b === end) && (edge.nx * front.tx + edge.nz * front.tz) * side > .87);
        if (!other) continue;
        const skew = (other.nx * front.nx + other.nz * front.nz) / (other.nx * front.tx + other.nz * front.tz);
        if (front.returns && Math.abs(front.skew - skew) > .04) continue;
        let length = Math.min(12 * Math.hypot(1,skew), other.length);
        for (const neighbor of kept) if (primaryWalls.get(neighbor) === other) {
          length = Math.min(length, Math.hypot(neighbor.x - end[0], neighbor.z - end[1]) - neighbor.width / 2);
        }
        if (length >= 2) {
          if (!front.returns) {
            front.x = end[0] - side * half * front.tx; front.z = end[1] - side * half * front.tz;
            front.skew = skew;
          }
          (front.returns ??= []).push({ side, length: length / Math.hypot(1,skew) });
        }
      }
    }
    fitAngledLots(kept);
    if(kept.length>1)shareFloor(kept.filter(f=>f.width>=4 && roomKind(f.place)),(x,z)=>inFootprint(building,x,z));
    fronts.push(...kept);
  }
  return fronts;
}

// ---------------------------------------------------------------------------
// What a place looks like from the street

// Whether places keep opening hours at all. The game can let everything stay open round the clock (setOpeningHours(false)),
// so that nothing the player wants is shut because of the hour they happened to arrive at.
let keepsHours = true;
/** Say whether places keep their own opening hours (true), or never close (false). */
export function setOpeningHours(actual) { keepsHours = Boolean(actual); }
/** Whether a place of this kind is open at `hours` (0 to 24): always, unless places are keeping their own hours. */
export function isOpen(kind, hours, place) {
  if (!keepsHours || place?.alwaysOpen) return true;
  const group = KIND[kind]?.group, between = (from, to) => from <= to ? hours >= from && hours < to : hours >= from || hours < to;
  if (kind === 'laundromat') return between(6, 23);
  if (kind === 'gym') return between(5, 23);
  if (kind === 'bank' || kind === 'postoffice' || kind === 'dentist' || kind === 'clinic' || kind === 'vet') return between(9, 17);
  if (kind === 'cinema') return between(11, 24);
  if (kind === 'bodega' || kind === 'hotel' || kind === 'police' || kind === 'firehouse' || kind === 'hospital' || kind === 'gas' || kind === 'parking') return true;
  if (kind === 'club') return between(21, 4);
  if (group === 'bar') return between(15, 3.5);
  if (kind === 'coffee' || kind === 'bagels' || kind === 'donuts' || kind === 'bakery') return between(6, 20);
  if (group === 'cafe') return between(8, 22);
  if (kind === 'pizza' || kind === 'chicken' || kind === 'burgers' || kind === 'chinese') return between(10.5, 1);
  if (group === 'food') return between(11, 23);
  if (group === 'dining') return between(11.5, 23.5);
  if (group === 'liquor') return between(10, 22);
  if (group === 'market') return between(7, 22);
  if (group === 'beauty' || group === 'barber') return between(9.5, 19.5);
  if (kind === 'pharmacy') return between(8, 22);
  if (kind === 'theatre') return between(11, 23);
  if (group === 'auto') return between(8, 18);
  if (group === 'public') return between(8, 17);
  return between(9.5, 20);
}

// Sign colours as painted: [background, lettering]. Each kind of place has a few it is usually seen in.
const SCHEMES = {
  bodega: [['#f2c400', '#b01515'], ['#c81e1e', '#ffffff'], ['#0b5d2a', '#ffe36a'], ['#1a3fa0', '#ffffff'], ['#f2c400', '#111111'], ['#c81e1e', '#ffe36a']],
  market: [['#0b6b2f', '#ffffff'], ['#c81e1e', '#fff3c4'], ['#f4f1e6', '#b01515'], ['#f2c400', '#0b5d2a']],
  food: [['#c81e1e', '#ffd84a'], ['#141414', '#ffffff'], ['#f4f1e6', '#b01515'], ['#e07b12', '#ffffff'], ['#0b5d2a', '#ffffff'], ['#5a1a1a', '#f1d9a0']],
  cafe: [['#2b1d16', '#f1e3c8'], ['#f4f1e6', '#2b1d16'], ['#1f3b34', '#ffffff'], ['#d9b38c', '#2b1d16']],
  dining: [['#141414', '#e8d9b0'], ['#1c2a3a', '#ffffff'], ['#3a1414', '#f1d9a0'], ['#f4f1e6', '#141414']],
  bar: [['#141414', '#f2b33d'], ['#0f2a1c', '#f1d9a0'], ['#2a0f14', '#ff6a5a']],
  liquor: [['#7a0c0c', '#ffd84a'], ['#141414', '#ff4b3b'], ['#f4f1e6', '#7a0c0c']],
  beauty: [['#d6337a', '#ffffff'], ['#f7d6e6', '#7a1450'], ['#141414', '#f7b6d2'], ['#7b3fb0', '#ffffff'], ['#f4f1e6', '#d6337a']],
  barber: [['#f4f1e6', '#1a3fa0'], ['#141414', '#ffffff'], ['#1a3fa0', '#ffffff'], ['#b01515', '#ffffff']],
  auto: [['#1a3fa0', '#ffd84a'], ['#f2c400', '#111111'], ['#b01515', '#ffffff'], ['#f4f1e6', '#1a3fa0']],
  shop: [['#1a3fa0', '#ffffff'], ['#f4f1e6', '#141414'], ['#0d7a7a', '#ffffff'], ['#f2c400', '#111111']],
  hotel: [['#141414', '#d9c08a'], ['#1c2a3a', '#e8e0c8']],
  public: [['#2a2f36', '#e8e8e8']],
  stand: [['#0b5d2a', '#ffffff']],
};
const KIND_SCHEMES = { bank: [['#0f2d5c', '#ffffff'], ['#0b5d2a', '#ffffff'], ['#f4f1e6', '#b01515'], ['#141414', '#ffffff']], laundromat: [['#1a6fb0', '#ffffff'], ['#f4f1e6', '#1a3fa0'], ['#f2c400', '#1a3fa0']],
  postoffice: [['#1a3fa0', '#ffffff']], dispensary: [['#0b5d2a', '#ffffff'], ['#141414', '#7be08a']], smoke: [['#141414', '#f2c400'], ['#5a1a8a', '#ffffff'], ['#0b5d2a', '#ffe36a']], gym: [['#141414', '#f2c400'], ['#5a1a8a', '#ffe36a'], ['#c81e1e', '#ffffff']],
  clothes: [['#141414', '#ffffff'], ['#f4f1e6', '#141414'], ['#c81e1e', '#ffffff'], ['#1c2a3a', '#ffffff']], cleaners: [['#f4f1e6', '#1a3fa0'], ['#1a6fb0', '#ffffff'], ['#c81e1e', '#ffffff']], chinese: [['#b01515', '#ffd84a'], ['#c81e1e', '#ffe9a8'], ['#f2c400', '#b01515']], pizza: [['#c81e1e', '#ffffff'], ['#f4f1e6', '#0b6b2f'], ['#0b6b2f', '#ffffff']],
  pharmacy: [['#f4f1e6', '#c81e1e'], ['#0b5d2a', '#ffffff'], ['#1a3fa0', '#ffffff']], supermarket: [['#c81e1e', '#ffffff'], ['#0b6b2f', '#ffffff'], ['#f2c400', '#c81e1e']] };
// What else the sign says, under the name.
const TAGLINES = { bodega: 'DELI  GROCERY  ATM  LOTTO  COLD CUTS', grocery: 'FRESH PRODUCE  MEAT  DAIRY', supermarket: '', pizza: 'PIZZA  PASTA  HEROS', chinese: 'CHINESE RESTAURANT  TAKE OUT',
  nails: 'NAILS  WAXING  SPA', salon: 'HAIR  COLOR  STYLE', barber: 'HAIRCUTS  SHAVES  FADES', liquor: 'WINES & LIQUORS', repair: 'BRAKES  TIRES  OIL CHANGE  INSPECTION', bodyshop: 'COLLISION  PAINT  FRAME',
  bar: 'BEER  COCKTAILS', pub: 'DRAUGHT BEER', club: 'MUSIC  DANCE FLOOR',
  dealer: 'CARS BOUGHT & SOLD', carwash: 'HAND WASH  DETAILING', coffee: 'COFFEE  ESPRESSO', bagels: 'HOT BAGELS', donuts: 'DONUTS  COFFEE', juice: 'JUICES  SMOOTHIES', chicken: 'FRIED CHICKEN',
  burgers: 'BURGERS  FRIES  SHAKES', mexican: 'TACOS  BURRITOS', japanese: 'SUSHI  RAMEN', pharmacy: 'PHARMACY  PRESCRIPTIONS', pawn: 'WE BUY GOLD  LOANS', secondhand: 'BUY  SELL  TRADE', electronics: 'PHONES  REPAIRS  ACCESSORIES',
  parking: 'PARK  24 HOURS', butcher: 'MEAT  POULTRY', fishmarket: 'FRESH FISH', produce: 'FRUITS & VEGETABLES', bakery: 'BREAD  CAKES  PASTRY', icecream: 'ICE CREAM', mediterranean: 'GYRO  FALAFEL  KEBAB', indian: 'CURRY  TANDOORI',
  clothes: '', bank: '', laundromat: 'WASH  DRY  FOLD  DROP OFF SERVICE', cleaners: 'DRY CLEANING  ALTERATIONS  SAME DAY', hardware: 'KEYS  PAINT  TOOLS  PLUMBING', florist: 'FLOWERS  PLANTS  WE DELIVER', optician: 'EYE EXAMS  GLASSES  CONTACTS',
  phones: 'PHONES  PLANS  REPAIRS', jewelry: 'GOLD  DIAMONDS  WATCHES  REPAIRS', gym: 'FITNESS', bikes: 'SALES  SERVICE  RENTALS', pets: 'FOOD  SUPPLIES  GROOMING', tattoo: 'TATTOO  PIERCING', smoke: 'CIGARS  VAPE  HOOKAH  CBD',
  cosmetics: 'WIGS  HAIR  COSMETICS', copyshop: 'COPIES  PRINTING  SHIPPING  NOTARY', tailor: 'ALTERATIONS  HEMMING', travel: 'TICKETS  TOURS  MONEY TRANSFER', massage: 'BODY WORK  FOOT RUB', housewares: 'KITCHEN  BATH  HOME',
  shoes: 'SNEAKERS  BOOTS  REPAIRS', books: 'NEW  USED  RARE', vet: 'ANIMAL HOSPITAL', dentist: 'FAMILY DENTISTRY', clinic: 'WALK-INS WELCOME', furniture: 'SOFAS  BEDS  FINANCING', gifts: 'SOUVENIRS  CARDS  GIFTS',
  thai: 'THAI KITCHEN', korean: 'KOREAN BBQ', caribbean: 'JERK  ROTI  PATTIES', latin: 'COMIDA LATINA', sandwiches: 'SANDWICHES  SALADS  SOUPS', variety: 'EVERYTHING MUST GO', gas: 'GAS  DIESEL  MART' };

// What a kind of place is called in the languages most spoken at home in New York after English: the word a sign
// adds where many of the neighbours speak it. Keyed by the survey's language groups (demographics.js); 'germanic'
// in this city is mostly Yiddish, 'slavic' mostly Russian, 'french' mostly Haitian Creole and French.
const WORDS_OF = { food: 0, dining: 0, cafe: 1, bodega: 2, market: 2, beauty: 3, barber: 4, liquor: 5, shop: 6 };
const LOCAL = {
  spanish: ['RESTAURANTE', 'CAFÉ', 'ABARROTES', 'SALÓN DE BELLEZA', 'BARBERÍA', 'LICORES', 'TIENDA'],
  chinese: ['餐館', '咖啡', '雜貨', '美容', '理髮', '酒', '商店'],
  slavic: ['РЕСТОРАН', 'КАФЕ', 'ПРОДУКТЫ', 'САЛОН КРАСОТЫ', 'ПАРИКМАХЕРСКАЯ', 'ВИНО', 'МАГАЗИН'],
  korean: ['식당', '카페', '식품', '미용실', '이발소', '주류', '상점'],
  arabic: ['مطعم', 'مقهى', 'بقالة', 'صالون', 'حلاق', '', 'متجر'],
  french: ['RESTAURANT', 'CAFÉ', 'ÉPICERIE', 'SALON DE BEAUTÉ', 'COIFFEUR', 'VINS', 'BOUTIQUE'],
  germanic: ['רעסטאראן', 'קאווע', 'גראסערי', 'סאלאן', 'שערער', '', 'געשעפט'],
};
/** The word for a place's kind in a language of the survey's, or '' where there is none. */
export const localWord = (place, language) => LOCAL[language]?.[WORDS_OF[KIND[place.kind]?.group]] || '';

const hashText = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h ^ (h >>> 15)) >>> 0; };

/**
 * What a place's sign looks like: { name, tagline, background, lettering }
 * with colours as '#rrggbb'. The same place always gets the same sign.
 */
// Chains with many branches in the city are signed in their own colours: [name as the sign has it, background, lettering].
// Only the colours and the name are theirs, and the lettering is the game's plain face, unless the chain's logo has
// been fetched to this machine. The fourth entry is the name the chain is known by, used to look its logo up.
const BRANDS = [
  [/^LIFE\s*TIME(?:$|\s+(?:FITNESS|ATHLETIC)\b| - )/, '#292724', '#eee9df', 'Life Time Fitness'],
  [/^DUNKIN/, '#ffffff', '#f5821f', 'Dunkin\''], [/^CHASE( BANK)?$|^JPMORGAN CHASE/, '#ffffff', '#117aca', 'Chase Bank'], [/^MCDONALD'?S(?: RESTAURANT)?$/, '#da291c', '#ffc72c', 'McDonald\'s'], [/^(?:METRO (?:BY )?)?T[ -]?MOBILE\b/, '#e20074', '#ffffff', 'T-Mobile US'], [/^STARBUCKS/, '#00704a', '#ffffff', 'Starbucks'],
  [/^SUBWAY( RESTAURANTS?| SANDWICH(ES)?)?$/, '#008c15', '#ffc600', 'Subway (restaurant)'], [/^CHIPOTLE/, '#441500', '#ffffff', 'Chipotle Mexican Grill'], [/^POPEYE'?S\b/, '#f15c22', '#ffffff', 'Popeyes'], [/^BANK OF AMERICA/, '#ffffff', '#012169', 'Bank of America'], [/^TD BANK/, '#34a853', '#ffffff', 'TD Bank, N.A.'], [/^CITIBANK|^CITI$/, '#ffffff', '#003b70', 'Citibank'],
  [/^CVS/, '#cc0000', '#ffffff', 'CVS Pharmacy'], [/^WALGREENS/, '#ffffff', '#e31837', 'Walgreens'], [/^DUANE READE/, '#ffffff', '#00539b', 'Duane Reade'], [/^DOMINO'?S(?: PIZZA)?$/, '#006491', '#ffffff', 'Domino\'s'], [/^TACO BELL/, '#702082', '#ffffff', 'Taco Bell'], [/KENNEDY FRIED CHICKEN/, '#c8102e', '#ffffff', ''],
  [/^VERIZON|BY VERIZON/, '#000000', '#ffffff', 'Verizon'], [/^DOLLAR TREE/, '#ffffff', '#00843d', 'Dollar Tree'], [/^KEY ?FOODS?\b/, '#e31837', '#ffffff', 'Key Food'], [/^AT ?& ?T(?:$| (?:MOBILITY|AUTHORIZED|WESTCHESTER)\b)/, '#ffffff', '#00a8e0', 'AT&T'], [/^BURGER KING/, '#f5ebdc', '#d62300', 'Burger King'], [/^WENDY'?S(?: RESTAURANT)?$/, '#ffffff', '#e2203d', 'Wendy\'s'],
  [/^CITY ?MD\b/, '#ffffff', '#00467f', 'CityMD'], [/^BOOST MOBILE/, '#f7901e', '#000000', 'Boost Mobile'], [/^CARVEL/, '#ffffff', '#0033a0', 'Carvel'], [/^SANTANDER/, '#ec0000', '#ffffff', 'Santander Bank'], [/^WING ?STOP\b/, '#006a4e', '#ffffff', 'Wingstop'], [/^CAPITAL ONE/, '#ffffff', '#004977', 'Capital One'],
  [/^CITIZENS( BANK)?$/, '#008555', '#ffffff', 'Citizens Financial Group'], [/UPS STORE/, '#351c15', '#ffb500', 'The UPS Store'], [/^7[- ]?ELEVEN/, '#ffffff', '#008061', '7-Eleven'], [/^JUST SALAD/, '#f37021', '#ffffff', 'Just Salad'], [/^PARIS BAGUETTE/, '#003b7d', '#ffffff', 'Paris Baguette'], [/^SWEETGREEN/, '#0e150e', '#e6ff55', 'Sweetgreen'],
  [/^TARGET( STORE)?$/, '#cc0000', '#ffffff', 'Target Corporation'], [/POST OFFICE|^USPS/, '#ffffff', '#004b87', 'United States Postal Service'], [/^PR[EÊ]T[ -][AÀ][ -]MANGER\b/, '#8b1a2b', '#ffffff', 'Pret a Manger'], [/^FAMILY DOLLAR/, '#ffffff', '#e2231a', 'Family Dollar'], [/^PLANET FITNESS/, '#5c2d91', '#fff200', 'Planet Fitness'], [/^C[- ]?TOWN/, '#e31837', '#fff200', 'C-Town Supermarkets'],
  [/^SPECTRUM(?: NEW YORK METRO| MOBILE)?$/, '#ffffff', '#0099d8', 'Charter Spectrum'], [/^VAN LEEUWEN/, '#f6e27a', '#1a1a1a', 'Van Leeuwen Ice Cream'], [/CROWN FRIED CHICKEN/, '#c8102e', '#ffd100', ''], [/^FEDEX/, '#ffffff', '#4d148c', 'FedEx Office'], [/^SHAKE SHACK/, '#1f1f1f', '#6cb33f', 'Shake Shack'], [/^WELLS FARGO/, '#d71e28', '#ffcd41', 'Wells Fargo'],
  [/^GOLDEN KRUST/, '#ffc20e', '#007a33', 'Golden Krust Caribbean Bakery & Grill'], [/^GONG CHA/, '#b5121b', '#ffffff', 'Gong Cha'], [/^KFC\b/, '#ffffff', '#e4002b', 'KFC'], [/^PAPA JOHN/, '#00704a', '#ffffff', 'Papa John\'s'], [/^JOE (&|AND|THE) THE JUICE|^JOE & THE JUICE|^JOE THE JUICE/, '#f8c8d0', '#1a1a1a', 'Joe & The Juice'],
  [/^LITTLE CAESARS/, '#ffffff', '#ff6b00', 'Little Caesars'], [/^APPLE BANK/, '#ffffff', '#c8102e', 'Apple Bank for Savings'], [/^EUROPEAN WAX/, '#ffffff', '#e4002b', 'European Wax Center'], [/^FINE FARE/, '#e31837', '#ffffff', ''], [/^CHICK[ -]?FIL[ -]?A\b/, '#ffffff', '#e51636', 'Chick-fil-A'], [/^FLAGSTAR/, '#ffffff', '#c8102e', 'Flagstar Bank'],
  [/^LE PAIN QUOTIDIEN/, '#f3ead6', '#3a2a1e', 'Le Pain Quotidien'], [/^IHOP\b/, '#ffffff', '#1b5fa7', 'IHOP'], [/^PIZZA HUT/, '#ee3124', '#ffffff', 'Pizza Hut'], [/^BLINK FITNESS/, '#00aeef', '#ffffff', 'Blink Fitness'], [/^CHOP'?T\b/, '#ffffff', '#ee3524', 'Chopt'], [/^PLAYA BOWLS/, '#ffffff', '#ec008c', 'Playa Bowls'],
  [/^KUNG FU TEA/, '#c8102e', '#ffffff', 'Kung Fu Tea'], [/^LUCKIN/, '#1a3a8a', '#ffffff', 'Luckin Coffee'], [/^PANERA/, '#5b6f2a', '#ffffff', 'Panera Bread'], [/^STAPLES\b/, '#cc0000', '#ffffff', 'Staples Inc.'], [/^BLANK STREET/, '#cfe3c8', '#1a1a1a', 'Blank Street Coffee'], [/^DOLLAR GENERAL/, '#fff200', '#000000', 'Dollar General'],
  [/^SEPHORA/, '#000000', '#ffffff', 'Sephora'], [/^XI'?AN FAMOUS/, '#000000', '#ffffff', 'Xi\'an Famous Foods'], [/^BRAVO SUPERMARKET/, '#e31837', '#fff200', ''], [/^CRICKET/, '#6cc04a', '#ffffff', 'Cricket Wireless'], [/^MARSHALLS/, '#ffffff', '#00338d', 'Marshalls'], [/^WHITE CASTLE/, '#ffffff', '#003f87', 'White Castle (restaurant)'],
  [/^INSOMNIA COOKIES/, '#4b2e83', '#ffffff', 'Insomnia Cookies'], [/^ORANGETHEORY/, '#f58220', '#ffffff', 'Orangetheory Fitness'], [/^PANDA EXPRESS/, '#ffffff', '#d02b2e', 'Panda Express'], [/^BLUE BOTTLE/, '#ffffff', '#00a3e0', 'Blue Bottle Coffee'], [/^EQUINOX/, '#000000', '#ffffff', 'Equinox Fitness'], [/^GREGORY'?S COFFEE\b|^GREGORYS$/, '#000000', '#f5821f', 'Gregorys Coffee'],
  [/^JUICE GENERATION/, '#ffffff', '#6cb33f', 'Juice Generation'], [/^PETCO/, '#ffffff', '#00467f', 'Petco'], [/^WHOLE ?FOODS/, '#00674b', '#ffffff', 'Whole Foods Market'], [/^TRADER JOE/, '#ba0c2f', '#ffffff', 'Trader Joe\'s'], [/^NIKE\b/, '#000000', '#ffffff', 'Nike, Inc.'], [/^APPLE (STORE|FIFTH|SOHO|GRAND)|^APPLE$/, '#f5f5f7', '#1d1d1f', 'Apple Store'],
  [/^(?:H ?& ?M|H M)(?: (?:HOME|KIDS))?$/, '#ffffff', '#e50010', 'H&M'], [/^ZARA(?: (?:HOME|MAN|KIDS))?$/, '#ffffff', '#000000', 'Zara (retailer)'], [/^UNIQLO/, '#ff0000', '#ffffff', 'Uniqlo'], [/^BEST BUY(?: STORES?)?$/, '#0046be', '#fff200', 'Best Buy'], [/^HOME DEPOT|^THE HOME DEPOT/, '#f96302', '#ffffff', 'The Home Depot'], [/^RITE AID/, '#ffffff', '#00539b', 'Rite Aid'],
  [/^FIVE GUYS/, '#ffffff', '#d21033', 'Five Guys'], [/^BASKIN/, '#ffffff', '#e6007e', 'Baskin-Robbins'], [/^TIM HORTONS/, '#c8102e', '#ffffff', 'Tim Hortons'], [/^HSBC/, '#ffffff', '#db0011', 'HSBC'], [/^WHITE CASTLE/, '#ffffff', '#003f87', 'White Castle (restaurant)'], [/^FOOT ?LOCKER\b/, '#000000', '#ffffff', 'Foot Locker'], [/^GAP\b/, '#002868', '#ffffff', 'Gap Inc.'],
];
/**
 * The chain a name belongs to, by a short name fit for a file ("starbucks", "chase-bank"), or null: what its logo,
 * if one has been fetched (scripts/build-logos.mjs), is filed under.
 */
const findBrand = name => {
  const sign = String(name || '').toUpperCase().replace(/[‘’]/g,"'").replace(/\s+/g,' ').trim();
  return BRANDS.find(([pattern]) => pattern.test(sign));
};
export const brandKey = name => { const found = findBrand(name); return found && found[3] ? logoKey(found[3]) : null; };
export const logoKey = brand => brand.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** Every chain that could have a logo: [key, the name it is known by]. */
export const brandNames = () => [...new Map(BRANDS.filter(entry => entry[3]).map(entry => [logoKey(entry[3]), entry[3]]))];
/** The chain a name belongs to, as [background, lettering], or null. */
export const brandOf = name => { const found = findBrand(name); return found ? [found[1], found[2]] : null; };

export function signFor(place, language = null) {
  const district=districtSign(place);
  if(district)return {name:placeName(place),...district};
  if(place.fictional && place.storeSign)return {name:placeName(place),...place.storeSign};
  const name=placeName(place);
  if(place.registeredName){
    const chain=chainSign(name,brandKey(place.registeredName),place.kind);
    if(chain)return chain;
  }
  const brand = place.registeredName === undefined && brandOf(name), schemes = KIND_SCHEMES[place.kind] || SCHEMES[KIND[place.kind]?.group] || SCHEMES.shop;
  const [background, lettering] = brand || schemes[hashText(`${name}|${place.x}|${place.z}`) % schemes.length];
  // A chain's sign is its name and nothing more.
  if (brand) return { name, tagline: '', background, lettering };
  // A sign does not say the same thing twice: words already in the name are left out of the line under it.
  const said = new Set(name.toUpperCase().split(/[^A-Z]+/)), tagline = (TAGLINES[place.kind] || '').split(/ {2,}/).filter(item => item && !item.split(' ').some(word => said.has(word) || said.has(`${word}S`) || said.has(word.replace(/S$/, '')))).join('  ');
  // Where many of the neighbours speak another language at home, the sign says what the place is in it too.
  const word = language ? localWord(place, language) : '';
  return { name, tagline: word ? (tagline ? `${word}  ${tagline}` : word) : tagline, background, lettering };
}
