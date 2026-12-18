// The people the sidewalks are peopled from.
//
// Nobody on the street is designed by hand. There is a cast of a hundred or
// so, each a number, and a number is a person: human-looks.js makes the same
// one from it every time. They are sorted by the census's five groups, by sex
// and by ten kinds (a child, two of them old, four as they come, two dressed
// for an office, one for a run), so that a block can be given the people its
// census tract says live there (demographics.js) without anybody having to be
// made before they are needed.
import { somebody, mulberry } from './human-looks.js';
import { UNIT, UNIFORMS, unitHash } from './police-units.js';
import { FASHION_LOOKS } from './fashion.js';
import { ARCHIVE_LOOKS } from './archive-looks.js';
import { GUESTS } from './guest-cast.js';

export const GROUPS = ['white', 'black', 'asian', 'hispanic', 'other'];
export const KINDS = 10;
/** Visible kit bits on the lightweight crowd mesh. */
export const KIT = { backpack: 1, bag: 2, cap: 4, longHair: 8, shortSleeves: 16, shorts: 32, woman: 64, patrol: 128 };
const CHILD = 0, OLD = 1, OLDER = 2, OFFICE = [7, 8], RUNNER = 9;
// The same roster supplies the patrol-car occupants and the crew on foot.
const patrol = [
  ['white',1.79,0xd2a78a,'short02'], ['black',1.66,0x875c46,'ponytail01'],
  ['hispanic',1.74,0xb98565,'short04'], ['asian',1.63,0xc59778,'short02'],
  ['black',1.83,0x694731,'short01'], ['white',1.70,0xd9b393,'ponytail01'],
];
export const OFFICERS = patrol.map((_,i) => GROUPS.length * 2 * KINDS + i);
const wardrobes = Object.keys(UNIFORMS).filter(id=>!UNIFORMS[id].civilian);
// Specialist units share two fitted people per wardrobe, keeping the number
// of GPU pose sheets independent of the number of units on the roster.
const uniformCast = patrol.map((_,slot)=>({wardrobe:'patrol',slot}));
for (let i=1;i<wardrobes.length;i++) for (let j=0;j<2;j++)
  uniformCast.push({wardrobe:wardrobes[i],slot:(i*2+j)%patrol.length});
// After the uniforms come the guests: people who are themselves (guest-cast.js), each with a number of their own.
export const GUEST_MEMBERS = GUESTS.map((_, i) => OFFICERS[0] + uniformCast.length + i);
// Existing member numbers are saved on the phone and sent over the wire.
const guestEnd=OFFICERS[0]+uniformCast.length+GUESTS.length;
const guestOf=id=>id>=GUEST_MEMBERS[0] && id<guestEnd ? GUESTS[id-GUEST_MEMBERS[0]] : null;
const serviceCast=[
  ['medical',2],['medical',5],['examiner',3],['examiner',0],['recovery',4],['recovery',1],
].map(([wardrobe,slot])=>({wardrobe,slot}));
const uniformOf=id=>id>=guestEnd?serviceCast[id-guestEnd]:uniformCast[id-OFFICERS[0]];
export const MEMBERS=guestEnd+serviceCast.length;
export function responseAppearance(carId,seat,role) {
  const index=serviceCast.findIndex(s=>s.wardrobe===role);
  if(index<0)return patrolAppearance(carId,seat,role);
  const member=guestEnd+index+(unitHash(carId)+seat)%2;
  return {...patrolLookForMember(member),unit:role,outfit:'service'};
}
/** The guest a look or a member's number stands for, or null for everybody else. */
export const guestFor = who => guestOf(Number.isInteger(who) ? who % 1000 : who?.member ?? -1);
/** A guest as the crowd knows people: their number, their height and the colours of what they wear. */
export function guestLook(id) {
  const index = GUESTS.findIndex(guest => guest.id === id), guest = GUESTS[index];
  if (!guest) return null;
  const tone = hex => parseInt(hex.slice(1), 16), { design, far } = guest;
  return { outfit: 'evening', guest: guest.id, name: guest.name, member: GUEST_MEMBERS[index], variant: 0, skin: tone(design.tone), hair: tone(design.hairColour),
    kit: (/long|shaggy|curls/.test(design.hair) || design.guestStyle==='twists' ? KIT.longHair : 0)
      | (design.guestStyle==='side-cap' ? KIT.cap : 0) | (design.top==='none' || design.top==='gallery-box-tee' ? KIT.shortSleeves : 0),
    top: tone(far[0]), bottom: tone(far[1]), height: design.height, build: 1 + .14*design.weight, pace: 1.3, voiceKey: 'guest/' + guest.id };
}

export function patrolLookForMember(member) {
  const {slot,wardrobe}=uniformOf(member), [,height,skin] = patrol[slot];
  const style=UNIFORMS[wardrobe];
  return {member,outfit:'patrol',wardrobe,top:parseInt(style.coat.slice(1),16),bottom:0x202939,hair:0x211d1b,
    skin,height,build:1,pace:1.4,kit:(style.cap==='none'?0:KIT.patrol|KIT.cap) | (slot % 2 ? KIT.woman : 0)};
}

export function patrolAppearance(carId, seat = 0, unitId = 'patrol') {
  const unit=UNIT[unitId] || UNIT.patrol, family=wardrobes.indexOf(unit.uniform), hash=unitHash(carId)+seat;
  const member=family===0 ? OFFICERS[hash%patrol.length] : OFFICERS.at(-1)+1+(family-1)*2+hash%2;
  return {...patrolLookForMember(member),unit:unit.id};
}

/** What a number says about who it is, without making them. */
export function memberInfo(id) {
  if (guestOf(id)) return { officer: false, guest: id - GUEST_MEMBERS[0], woman: false, child: false, old: false, group: 'other', kind: 3, line: null, outfit: 'casual' };
  if (id >= OFFICERS[0]) {
    const {slot,wardrobe}=uniformOf(id);
    return {officer:!UNIFORMS[wardrobe].civilian,woman:Boolean(slot%2),child:false,old:false,group:patrol[slot][0],kind:3,slot,wardrobe};
  }
  const kind = id % KINDS, woman = Math.floor(id / KINDS) % 2 === 1, group = GROUPS[Math.floor(id / (KINDS * 2))];
  // The census's "Asian" is South Asia and East Asia both, and its "white" takes in the Middle East: a third of each cast is of the one, the rest of the other.
  const line = group === 'asian' ? (kind % 3 === 2 ? 'southAsian' : 'eastAsian') : group === 'white' && kind === 5 ? 'arab' : null;
  return { officer: false, woman, child: kind === CHILD, old: kind === OLD || kind === OLDER, group, kind, line, outfit: OFFICE.includes(kind) ? 'business' : kind === RUNNER ? 'athletic' : 'casual' };
}

const walkStyles = Array.from({length:MEMBERS}, (_,id)=>{
  const roll=mulberry(Math.imul(id+1,0x9e3779b1))();
  return roll<.35?'relaxed':roll>.68?'purposeful':'natural';
});
export const castWalkStyle = id => walkStyles[id] ?? 'natural';

// Traits are per person. A jacket change, a new job or a different detail
// level should leave a person's stride, handedness and posture intact.
const gaits=walkStyles.map((style,id)=>{
  const r=mulberry(Math.imul(id+5,0x9e377981));
  const balance=r()>.5?1:-1, rest=r();
  return {
    style, balance, side:r()>.5?1:-1,
    rest:rest<.2?'wrist':rest<.48?'hip':'loose',
    bias:.018+r()*.042, width:.003+r()*.052, stagger:.014+r()*.092,
    phase:r()*Math.PI*2, gaze:r()*2-1, tilt:r()*2-1, lean:r()*2-1,
    swing:r()*2-1, lag:r()*2-1, elbow:r(), loose:r(),
    step:.895+.097*r(), run:.92+.118*r(), lift:r()*2-1,
    track:r()*2-1, roll:r()*2-1, turnout:r()*.165,
  };
});
export const castGait = id => gaits[id];


// Deal outfits across the existing adult cast, independently of their face,
// ancestry and walk cycle. A returning customer keeps the same garments.
// The full skirt was on every third person behind a counter. A skirt is now for women, and the full one for one woman in three.
const wearsSkirt = (id, look) => !/skirt|mini/.test(look.clothes.bottom || '') || (memberInfo(id).woman && (!/bias-full-skirt/.test(look.clothes.bottom) || id % 3 === 0));
const streetLooks=new Map(), deal=mulberry(0x5b0f2179);
for(const occasion of ['casual','business','athletic']){
  const members=Array.from({length:OFFICERS[0]},(_,id)=>id).filter(id=>{
    const info=memberInfo(id);
    return !info.child && info.outfit===occasion;
  });
  for(let i=members.length-1;i>0;i--){
    const j=Math.floor(deal()*(i+1));
    [members[i],members[j]]=[members[j],members[i]];
  }
  const looks=FASHION_LOOKS.filter(look=>look.occasion===occasion);
  const count=Math.max(looks.length,Math.ceil(members.length*.68));
  for(let i=0;i<count;i++){
    const look=looks[i%looks.length];
    const at=members.findIndex(id=>wearsSkirt(id,look));
    if(at>=0)streetLooks.set(members.splice(at,1)[0],look);
  }
}
export const fashionForMember=id=>streetLooks.get(id);

// The adults the presets passed over wear the archive collection: each a look
// of their own (archive-looks.js), the most wanted looks first, and nobody a
// look cut for somebody else. Runners run in what they had.
const archiveLooks=new Map();
{
  const wearers=Array.from({length:OFFICERS[0]},(_,id)=>id).filter(id=>{
    const info=memberInfo(id);
    return !info.child && info.outfit!=='athletic' && !streetLooks.has(id);
  });
  const dealt=mulberry(0x41c7e3a9);
  for(let i=wearers.length-1;i>0;i--){
    const j=Math.floor(dealt()*(i+1));
    [wearers[i],wearers[j]]=[wearers[j],wearers[i]];
  }
  for(const look of ARCHIVE_LOOKS){
    const at=wearers.findIndex(id=>{
      const info=memberInfo(id);
      return info.outfit===look.occasion && (look.woman===null || look.woman===info.woman) && !(look.young && info.old);
    });
    if(at>=0)archiveLooks.set(wearers.splice(at,1)[0],look);
  }
}
/** The archive look a member of the cast wears on the street, if they wear one. */
export const archiveForMember=id=>archiveLooks.get(id);

// Nobody owns one outfit. Each grown member of the cast has a wardrobe: the look they were dealt (0), plain everyday
// clothes (1), and then every look that suits them, followed by outfits put together from those looks: the top of one
// with the trousers and shoes of another. That is dozens apiece. A figure is drawn for a member in one outfit, and is
// known by the member's number plus VARIANT_STEP for each step along their list.
export const VARIANT_STEP = 1000;
const MIXED = 36;
const wardrobesOf = new Map();
for (let id = 0; id < OFFICERS[0]; id++) {
  const info = memberInfo(id);
  if (info.child) continue;
  const first = streetLooks.get(id) || archiveLooks.get(id);
  const suits = [...ARCHIVE_LOOKS, ...FASHION_LOOKS].filter(look => look !== first && look.occasion === info.outfit
    && (look.woman == null || look.woman === info.woman) && !(look.young && info.old) && wearsSkirt(id, look));
  const outfits = suits.map(look => look.clothes), roll = mulberry(Math.imul(id + 7, 0x85ebca6b)), seen = new Set();
  // Mixed outfits: nobody is given the same pairing twice, and a suit is not split from its own trousers by chance alone.
  for (let tries = 0; outfits.length < suits.length + MIXED && tries < MIXED * 6 && suits.length > 1; tries++) {
    const a = suits[Math.floor(roll() * suits.length)].clothes, b = suits[Math.floor(roll() * suits.length)].clothes, c = suits[Math.floor(roll() * suits.length)].clothes;
    // A top stays with the trousers or skirt it was cut to be worn with: a short top over somebody else's low trousers
    // leaves a gap of skin at the waist and the seat. What changes from one mixed outfit to the next is the shoes.
    const key = a.top + '|' + a.bottom + '|' + c.shoes;
    if (a === c || seen.has(key)) continue;
    seen.add(key);
    outfits.push({ ...a, shoes: c.shoes ?? a.shoes, shoeColour: c.shoeColour ?? a.shoeColour });
  }
  wardrobesOf.set(id, outfits);
}
// Work clothes come after the existing wardrobe. The same figure ID is
// used for pose streaming, phone contacts and the person at the counter.
// Keep these out of the daily rotation, including for off-duty staff.
const service={top:'service-polo',bottom:'broadcloth-trousers',bottomColour:'#272932',
  shoes:'shoes01',shoeColour:'#252327',hat:'none'};
const onDuty=[
  {...service,topColour:'#e4dac5',apron:true},
  {...service,topColour:'#242124',apron:true},
  {...service,top:'nightshift-knit',topColour:'#343337'},
  {...service,top:'chalkline-jacket',topColour:'#343c4c'},
  {...service,topColour:'#627881'},
  {...service,top:'male_worksuit01-top',bottom:'male_worksuit01-bottom',shoes:'shoes05',topColour:'#334854',bottomColour:'#273949'},
  {...service,top:'gallery-box-tee',topColour:'#ddd9cb',bottomColour:'#827968',shoes:'piped-flats'},
  {...service,top:'auditorium-tee',topColour:'#39363c',bottom:'waxed-cargos',bottomColour:'#363a3b',shoes:'foldover-boots'},
  {...service,top:'breakwater-crew',topColour:'#c9d8ea',bottomColour:'#2b2f38',shoes:'shoes04'},
  {...service,topColour:'#435343',bottomColour:'#827968',shoes:'welt-ankle-boots'},
  {...service,top:'nightshift-knit',topColour:'#6f6a5c',bottomColour:'#3d4047',shoes:'piped-flats'},
  {...service,topColour:'#f2f0e9',bottom:'knife-stripe-trousers',bottomColour:'#383944',shoes:'welt-ankle-boots'},
  {...service,topColour:'#a29f84',apron:true,shoes:'shoes04'},
  {...service,topColour:'#243539',apron:true},
];
const dayCount=id=>2+(wardrobesOf.get(id)?.length || 0);
const canStaff=id=>id<OFFICERS[0] && id%KINDS!==CHILD;
const employees=[OLDER,3,4,5,6,7,8,RUNNER];

function staffStyle(look,room,role){
  if(role==='mechanic')return 5;
  if(role==='valet')return room.seed%3?11:9;
  if(role==='grill' && room.kind==='halalcart')return [0,13,12,1][room.style]??0;
  if(room.kind==='pugbooth')return 7;
  const f=room.finish,trade=room.place?.kind;
  const n=(Math.imul(look.member+43,0x69366a9d)^(f?.seed||0))>>>0;
  const choose=(...choices)=>choices[n%choices.length];
  if(room.style==='salon' || ['barber','salon','nails'].includes(trade))return choose(1,1,13);
  if(room.kind==='bar')return choose(1,13);
  if(room.kind==='eat'){
    if(role==='server')return f?.cafe?choose(0,12,13):choose(0,1,12);
    return f?.diner?choose(0,12):0;
  }
  if(!f)return room.style==='clothes'?3:room.style==='books'?2:4;
  if(f.provision)return f.sea?choose(0,13):choose(0,12,0);
  if(f.fine || ['hotel','bank','travel'].includes(trade))return choose(3,11,3,10);
  if(f.sound || trade==='secondhand')return choose(7,2,7,6,8);
  if(f.cool || ['clinic','pharmacy'].includes(trade))return choose(4,11,8);
  if(room.style==='clothes')return choose(3,6,10,3);
  if(room.style==='books' || f.hall)return choose(2,10,9,8);
  return choose(4,8,6,9,2);
}

export function dressStaff(look,room,role) {
  if(!canStaff(look.member))return;
  const style=staffStyle(look,room,role);
  const clothes=onDuty[style];
  look.variant=dayCount(look.member)+style;
  look.top=parseInt(clothes.topColour.slice(1),16);
  look.bottom=parseInt(clothes.bottomColour.slice(1),16);
}

/** The clothes a member wears in one of their outfits, or null for plain everyday clothes. */
export function clothesFor(id, variant = 0) {
  const dealt = streetLooks.get(id) || archiveLooks.get(id), first = dealt && wearsSkirt(id, dealt) ? dealt.clothes : null;
  if (variant === 1) return null;
  if (variant>=dayCount(id) && canStaff(id)) return onDuty[variant-dayCount(id)] || first;
  return variant >= 2 ? wardrobesOf.get(id)?.[variant - 2] || first : first;
}
/** How many outfits a member has, the look they were dealt and their plain clothes included. */
export const outfitCount = id => dayCount(id)+(canStaff(id)?onDuty.length:0);
/**
 * Which of their outfits somebody has on today. `style` (0 to 1) is how dressed the street they are on is: on a shopping
 * street or a street of bars nearly everybody is in a look; on a quiet block more are in plain clothes.
 */
export function chooseVariant(id, random, style = .3) {
  if (id >= OFFICERS[0] || memberInfo(id).child) return 0;
  const dressed = .45 + .45 * Math.max(0, Math.min(1, style)), roll = random(), more = wardrobesOf.get(id)?.length || 0;
  // Of a wardrobe of dozens, each person is going about in one of a handful at any one time, and the handful moves on
  // every ten minutes: the street stays varied without a new figure having to be made for nearly everybody who appears.
  const IN_USE = 4, turn = Math.floor(Date.now() / 600000);
  const variant=roll < dressed && more ?
    2 + (turn * IN_USE + id * 7 + Math.floor(random() * Math.min(IN_USE, more))) % more :
    roll < dressed + .15 ? 0 : 1;
  // Rigid runway pieces extend past the walker and through chair backs.
  // Keep their variant numbers for saved looks and the archive showroom.
  const clothes=clothesFor(id,variant);
  if(!clothes)return variant;
  if(clothes.bottom==='chalayan-coffee-table-skirt' || clothes.top==='ro-babel-rod-parka' ||
    /mini-crini/.test(clothes.bottom) || /flying-saucer|seven-layer/.test(clothes.top) ||
    /armadillo|rocking-horse/.test(clothes.shoes))return 1;
  // Most people pair one print with a quieter piece. Let occasional
  // bolder looks through on shopping streets without redrawing a name,
  // walk style or face every time the pedestrian crosses the road.
  const loud=/patchwork|costume|leopard|tattoo|mesh-|dress|print|corset|skirt|damask|flame|camo/;
  if(loud.test(clothes.top) || loud.test(clothes.bottom)){
    const hash=Math.imul(variant+61*id,0x9e3779b1)>>>0;
    if(hash/4294967296>.08+.27*style)return 1;
  }
  return variant;
}

const ageRanges = {[CHILD]:[10,7], [OLD]:[68,18], [OLDER]:[52,14], [RUNNER]:[19,22]};
function castMember(id, variant) {
  // Past their own two outfits, each outfit in a member's wardrobe is worn by somebody else of the same kind: another
  // face, age, build, hair and colouring. A hundred members are then several thousand different people.
  const info = memberInfo(id), face=info.wardrobe ? OFFICERS[info.slot] : variant >= 2 ? id + variant * 131 : id;
  const random = mulberry(0x9e3779b1 ^ Math.imul(face + 1, 2654435761));
  const [youngest, span] = info.wardrobe ? [28,18] : ageRanges[info.kind] ?? [18,32];
  if (info.guest != null) return {info, random, age:GUESTS[info.guest].design.age};
  return {info, random, age:youngest + Math.floor(random() * span)};
}

export function castAge(member, variant = 0) {
  return castMember(member, variant).age;
}

// A person's off-duty expression and grooming survive a uniform change.
// Draw from an independent stream to preserve the existing wardrobe and IDs.
function features(id,variant,info,age){
  const face=variant<2?id:id+variant*131;
  const pick=mulberry(Math.imul(face+97,0x3e2fba1d));
  const brow=pick(),tilt=pick(),lid=pick()**2*.29;
  const expression={
    'eyebrows-left-extern-up':.32*tilt,
    'eyebrows-right-extern-up':.3*(1-tilt),
    'eyebrows-left-inner-up':.21*brow,
    'eyebrows-right-inner-up':.19*brow,
    'eye-left-slit':lid,'eye-right-slit':lid*.87,
    'mouth-corner-puller':.08+.264*pick(),
    'mouth-compression':.093*pick()
  };
  const frames=pick()<.19+Math.min(.22,Math.max(0,age-37)*.007);
  const glasses=frames?(pick()<.42?'round':'rectangular'):'none';
  const beard=age>=20 && !info.woman && pick()<.565
    ? ['stubble','stubble','beard','beard','goatee','moustache'][Math.floor(pick()*6)]:'none';
  const earring=age>=17 && pick()<(info.woman?.5:.077)?(pick()<.51?'stud':'hoop'):null;
  return {expression,glasses,beard,earring};
}

// Vary short silhouettes independently of the body generator. A change of
// clothes or a fresh colourway shouldn't give the same resident a haircut.
function streetCut({hair,age},id,variant){
  const face=variant<2?id:id+variant*131;
  const pick=(Math.imul(face+79,0x632be5ab)>>>0)/4294967296;
  if(hair==='short02'){
    if(pick<.22)return hair;
    if(pick<.46)return 'low-taper';
    return age>44 || pick<.73?'parted-wave':'tight-coils';
  }
  if(hair==='short03' && pick>.68)return 'parted-wave';
  if(hair==='short01' && pick<.36)return 'low-taper';
  if(hair==='short04')return pick<.23?'low-taper':pick<.59?'tight-coils':pick<.82?'round-twist':hair;
  if(hair==='afro01' && pick>.42)return 'round-twist';
  return hair;
}

/** The design a number stands for: a member of the cast, in the outfit its thousands say. */
export function designOf(id, human) {
  const variant = Math.floor(id / VARIANT_STEP);
  id %= VARIANT_STEP;
  const {info, random, age} = castMember(id, variant);
  // A guest is as they were made, whatever outfit the number asks for.
  if (info.guest != null) return { ...GUESTS[info.guest].design, dials: { ...GUESTS[info.guest].design.dials }, walkStyle:castWalkStyle(id), gait:castGait(id) };
  if (info.wardrobe) {
    const [,height,skin,hair] = patrol[info.slot];
    const design = somebody(random, human, { sex: Number(info.woman), shares: GROUPS.map(g => Number(g===info.group)), age });
    return { ...design, walkStyle:castWalkStyle(id),gait:castGait(id), uniform:info.wardrobe, height, tone:'#'+skin.toString(16), hair,
      top:'male_casualsuit02-top', topColour:null, bottom:'male_elegantsuit01-bottom', bottomColour:'#202939',
      shoes:'shoes01', shoeColour:'#25292d', hat:'none' };
  }
  const shares = GROUPS.map(group => group === info.group ? 1 : 0);
  const base=somebody(random, human, { shares, sex: info.woman ? 1 : 0, age, kind: info.line || (info.group === 'white' ? 'european' : null), outfit: info.outfit });
  return {...base,hair:streetCut(base,id,variant),
    ...clothesFor(id, variant),...features(id,variant,info,age),walkStyle:castWalkStyle(id),gait:castGait(id)};
}

/**
 * Somebody for a place. `tones` is what demographics.js says of it ({ shares, languages }, or null where
 * nothing is known); `outfit` is how the crowd there is dressed ('suit', 'office', 'athletic', ...).
 */
export function memberFor(random, tones = null, outfit = 'casual', woman = random() < .5) {
  const shares = tones?.shares || [.313, .208, .145, .284, .049];
  let at = random() * shares.reduce((sum, share) => sum + share, 0), group = 0;
  for (; group < shares.length - 1; group++) { at -= shares[group]; if (at <= 0) break; }
  const r = random();
  let kind = outfit === 'staff' ? employees[Math.floor(r*employees.length)] : outfit === 'suit' || outfit === 'office' ? (r < .8 ? OFFICE[r < .4 ? 0 : 1] : r < .9 ? OLDER : 3 + Math.floor(random() * 4))
    : outfit === 'athletic' ? (r < .75 ? RUNNER : 3 + Math.floor(random() * 4))
    : r < .06 ? CHILD : r < .15 ? OLD : r < .28 ? OLDER : r < .34 ? RUNNER : r < .42 ? OFFICE[r < .38 ? 0 : 1] : 3 + Math.floor(random() * 4);
  // Among those the census calls Asian here, how many speak the languages of the subcontinent at home.
  if (GROUPS[group] === 'asian' && tones?.languages) {
    const spoken = Object.fromEntries(tones.languages), east = (spoken.chinese || 0) + (spoken.korean || 0) + (spoken.vietnamese || 0) + (spoken.tagalog || 0) + (spoken.asian || 0) * .5, south = (spoken.indoeuropean || 0) * .8 + (spoken.asian || 0) * .3;
    const wantSouth = random() < Math.max(.05, Math.min(.9, south / (south + east || 1)));
    if ((kind % 3 === 2) !== wantSouth) for (const other of [3, 4, 5, 6]) if ((other % 3 === 2) === wantSouth && kind >= 3 && kind <= 6) { kind = other; break; }
  }
  return (group * 2 + (woman ? 1 : 0)) * KINDS + kind;
}
/** About how tall a number is, before they have been made. */
export function roughHeight(id, random = Math.random) { const info = memberInfo(id); return (info.child ? 1.46 : info.woman ? 1.62 : 1.76) * (.97 + random() * .06); }
