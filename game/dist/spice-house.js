import {placeSeed} from './places.js';

// House specialties, in serving order. Keys are plated servings, shared by
// the case, ordering screen, handoff and the meal that reaches a table.
const houses={
  poke:     ['POKE',      'shoyu',  [8,11,9,10],['salmon-poke','ahi-poke','summer-rolls','edamame']],
  maki:     ['SUSHI',     'shoyu',  [5,7,4,6],['sushi','nigiri','ramen']],
  broth:    ['RAMEN',     'broth',  [6,7,4,5],['ramen','nigiri','sushi']],
  pho:      ['PHO',       'phin',   [0,3,1,2],['pho','summer-rolls','banh-mi','stir-fry']],
  baguette: ['BANH MI',   'phin',   [1,3,0,3],['banh-mi','summer-rolls','pho']],
  wok:      ['WOK',       'steam',  [2,1,0,3],['stir-fry','dumplings','scallion-pancake']],
  baskets:  ['DUMPLINGS', 'steam',  [0,3,1,2],['dumplings','scallion-pancake','stir-fry']],
  dosa:     ['DOSA',      'tiffin', [5,7,6,7],['dosa','samosa','saag-paneer','naan']],
  biryani:  ['BIRYANI',   'chai',   [4,7,6,5],['biryani','naan','tikka','samosa']],
  tandoor:  ['TANDOOR',   'tiffin', [6,4,7,5],['tikka','naan','biryani','saag-paneer']],
  chaat:    ['CHAAT',     'chai',   [7,5,7,6],['samosa','dosa','saag-paneer','naan']],
  somTam:   ['SOM TAM',   'mortar', [8,11,9,10],['papaya-salad','satay','tom-yum','mango-sticky-rice']],
  noodles:  ['PAD THAI',  'mortar', [9,8,11,10],['pad-thai','tom-yum','papaya-salad','satay']],
  curry:    ['CURRY',     'rice',   [10,11,9,8],['green-curry','pad-thai','mango-sticky-rice','tom-yum']],
  market:   ['SATAY',     'rice',   [11,9,8,10],['satay','green-curry','pad-thai','mango-sticky-rice']],
  jollof:   ['JOLLOF',    'bissap', [12,15,13,15],['jollof','plantains','puff-puff','suya']],
  suya:     ['SUYA',      'bissap', [13,15,12,15],['suya','jollof','plantains','egusi']],
  injera:   ['INJERA',    'coffee', [12,15,13,14],['injera','misir','sambusa','shiro','gomen']],
  egusi:    ['EGUSI',     'pots',   [15,12,13,15],['egusi','suya','plantains','puff-puff']]
};

// Use the trade name when it identifies a preparation. Reserve the
// narrower regional cues for matching signs in the broad city categories.
const signs={
  asian:[
    [/pok[eéèē](?:$|[^a-z]|works|bar|bowl|spot|rice|town|house|fit|lab)/i,'poke'],
    [/ramen|tonkotsu/i,'broth'],
    [/sushi|maki\b|nigiri|sashimi|omakase/i,'maki'],
    [/banh|bahn mi|baguette|b[áa]nh m/i,'baguette'],
    [/\bph[oở]|viet|saigon|sai gon|hanoi|nha |nam \b|cyclo|lucy's|anh em/i,'pho'],
    [/dumpling|momo|bao\b|dim sum/i,'baskets'],
    [/wok|grill|fry|stir|teriyaki/i,'wok']
  ],
  indian:[
    [/dosa|udupi|madras|saravana|south indian|temple canteen|chennai|vegetarian|vegan/i,'dosa'],
    [/bir[yi]an|biriyani|hyderabad|awadh|kacchi|bangla|dera\b/i,'biryani'],
    [/chai|chaat|samosa|sweets|bakery|lassi|snack/i,'chaat'],
    [/tando|punjab|grill|kebab|kab[aou]b|mughlai|curry|angel/i,'tandoor']
  ],
  thai:[
    [/som ?t[au]m|isan|isaan|zaab|zaap|larb|zabb|papaya/i,'somTam'],
    [/noodle|pad thai|boat |wok/i,'noodles'],
    [/curry|kaeng|southern|basil|kati\b/i,'curry'],
    [/satay|market|bbq|gai\b|skewer|grill/i,'market']
  ],
  african:[
    [/ethiop|eritr|bunna|awash|ababa|injera|ab[iy]ssin|g[uo]rsha|bersi|haile|lalibela|queen of sheba|ras plant/i,'injera'],
    [/suya|bbq|grill|brochette|danbako/i,'suya'],
    [/egusi|lagos|nigeria|buka|naija|\beko\b|fufu|afrikana/i,'egusi'],
    [/senegal|teranga|keur |accra|ghana|dakar|jol+o[fv]|soul|rue dix|couscous|yassa/i,'jollof']
  ]
};
const fallback={
  asian:['wok','baskets'],
  indian:['tandoor','biryani','dosa','chaat'],
  thai:['curry','noodles','market','somTam'],
  african:['jollof','suya','egusi']
};
export function spiceHouse(place,seed){
  const rules=signs[place.kind];
  if(!Array.isArray(rules))return;
  const sign=place.registeredName||place.name||'',pool=fallback[place.kind];
  const key=rules.find(([re])=>re.test(sign))?.[1]||pool[((seed??placeSeed(place))>>>7)%pool.length];
  const [signboard,spice,tiles,plates]=houses[key];
  return {key,signboard,spice,tiles,plates,sheet:['steam','coffee','shoyu','broth'].includes(spice)?19:18};
}
