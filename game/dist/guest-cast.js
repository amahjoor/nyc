// People who are themselves.
//
// Everybody else in the city is drawn from a number (human-cast.js). These four are musicians, made by hand from
// pictures of them: a face, a head of hair and the clothes they are known for. They play one room, the Palladium in
// Times Square (nightlife.js makes it a dance floor; shop-life.js puts them in it): one at the decks, three on the floor.
//
// They are guests. Nobody dates them, nobody is given their number, and a shot or a punch passes them by.
// No DOM and no three.js here.

/** `far` is what they wear, as two colours, for the plain figure used a long way off. */
export const GUESTS = [
  { id: 'xaviersobased', name: 'xaviersobased', role: 'floor', far: ['#2b211d', '#a58a5c'],
    design: { v: 2, sex: 0, age: 23, height: 1.74, weight: -.3, muscle: -.15, african: .35, asian: .1, european: .55, tone: '#c79a78', hair: 'loose-curls', hairColour: '#35a03a', browColour: '#1a1310', brows: 'eyebrow009', eyes: 'brown', beard: 'none', glasses: 'none', bag: 'none', top: 'breakwater-crew', topColour: '#2b211d', bottom: 'switchback-cargos', bottomColour: '#a58a5c', shoes: 'shoes05', hat: 'none',
      dials: { 'head-age-decr-incr': -.45, 'head-round': .5, 'head-fat-decr-incr': .15, 'l-cheek-volume-decr-incr': .35, 'r-cheek-volume-decr-incr': .35, 'chin-bones-decr-incr': -.15, 'chin-prominent-decr-incr': -.1, 'mouth-upperlip-volume-decr-incr': .45, 'mouth-lowerlip-volume-decr-incr': .5, 'mouth-scale-horiz-decr-incr': .1, 'nose-scale-horiz-decr-incr': .25, 'nose-nostrils-width-decr-incr': .3, 'nose-point-width-decr-incr': .3, 'nose-hump-decr-incr': -.2, 'l-eye-scale-decr-incr': .3, 'r-eye-scale-decr-incr': .3, 'l-eye-height2-decr-incr': .2, 'r-eye-height2-decr-incr': .2, 'eyebrows-trans-backward-forward': .2, 'chin-jaw-drop-decr-incr': .1, 'head-scale-horiz-decr-incr': .1, 'mouth-cupidsbow-decr-incr': .3, 'nose-point-down-up': .2, 'forehead-scale-vert-decr-incr': -.1 } } },
  { id: 'nettspend', name: 'Nettspend', role: 'floor', far: ['#17161a', '#a9bed0'],
    design: { v: 2, sex: 0, age: 19, height: 1.76, weight: -.55, muscle: -.3, african: 0, asian: 0, european: 1, tone: '#eccbb3', hair: 'cortu_shaggy_green_hair', hairColour: '#efe2bd', browColour: '#8a7355', brows: 'eyebrow004', eyes: 'lightblue', beard: 'none', glasses: 'none', bag: 'none', top: 'balenciaga-arena-leather-jacket', bottom: 'nn-touch-me-distressed-jeans', shoes: 'mmm-replica-gat', hat: 'none',
      dials: { 'head-age-decr-incr': -.5, 'head-oval': .3, 'l-cheek-volume-decr-incr': .1, 'r-cheek-volume-decr-incr': .1, 'nose-scale-horiz-decr-incr': -.15, 'nose-point-down-up': .25, 'chin-bones-decr-incr': -.2, 'mouth-upperlip-volume-decr-incr': .2, 'mouth-lowerlip-volume-decr-incr': .25, 'l-eye-scale-decr-incr': .15, 'r-eye-scale-decr-incr': .15 } } },
  { id: 'che', name: 'Che', role: 'floor', far: ['#1b1a1c', '#17161a'],
    design: { v: 2, sex: 0, age: 20, height: 1.78, weight: -.4, muscle: -.1, african: .7, asian: 0, european: .3, tone: '#b9825e', hair: 'culturalibre_hair_01', hairColour: '#15110f', browColour: '#15110f', brows: 'eyebrow003', eyes: 'brown', beard: 'none', glasses: 'none', earring: 'stud', bag: 'none', top: 'ro-stooges-blistered-leather', bottom: 'ch-cross-patch-leather-pants', shoes: 'ro-kiss-boots', hat: 'none',
      dials: { 'head-age-decr-incr': -.4, 'head-oval': .25, 'l-cheek-bones-decr-incr': .25, 'r-cheek-bones-decr-incr': .25, 'nose-scale-horiz-decr-incr': .2, 'nose-nostrils-width-decr-incr': .2, 'mouth-upperlip-volume-decr-incr': .4, 'mouth-lowerlip-volume-decr-incr': .45, 'chin-height-decr-incr': .1 } } },
  { id: 'dj-rennessy', name: 'DJ Rennessy', role: 'decks', far: ['#f2f0ea', '#22242a'],
    design: { v: 2, sex: 0, age: 27, height: 1.79, weight: .75, muscle: .1, african: .1, asian: .15, european: .75, tone: '#cfa180', hair: 'long01', hairColour: '#2a1c14', browColour: '#1a1310', brows: 'eyebrow009', eyes: 'brown', beard: 'beard', glasses: 'none', bag: 'none', top: 'gallery-box-tee', topColour: '#f2f0ea', bottom: 'switchback-cargos', bottomColour: '#22242a', shoes: 'shoes05', hat: 'none',
      dials: { 'head-fat-decr-incr': .5, 'head-round': .4, 'head-scale-horiz-decr-incr': .2, 'l-cheek-volume-decr-incr': .4, 'r-cheek-volume-decr-incr': .4, 'neck-double-decr-incr': .4, 'nose-scale-horiz-decr-incr': .2, 'eyebrows-trans-down-up': -.15 } } },
];

// These are real people and nobody has asked them. Turn this off for a build that is sold or published widely
// until they have agreed (docs/brand-parody-and-steam-release.md): the Palladium is then an ordinary club.
export const GUESTS_ON = true;
/** The room they play. */
export const guestVenue = name => GUESTS_ON && /^palladium times square$/i.test(String(name || '').trim());
/** What is said when the player walks in. */
export const guestBill = () => {
  const names = GUESTS.map(guest => guest.name);
  return 'Tonight at the Palladium: ' + names.slice(0, -1).join(', ') + ' and ' + names.at(-1) + '.';
};
