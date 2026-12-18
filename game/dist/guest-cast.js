// People who are themselves.
//
// Everybody else in the city is drawn from a number (human-cast.js). These four are musicians, made by hand from
// pictures of them: a face, a head of hair and the clothes they are known for. They play one room, the Palladium in
// Times Square (nightlife.js makes it a dance floor; shop-life.js puts them in it): one at the decks, three on the floor.
//
// They are guests. Nobody dates them, nobody is given their number, and a shot or a punch passes them by.
// No DOM and no three.js here.

// Keep paired controls together so a change to a cheek or eyelid applies to both sides.
function paired(values) {
  return Object.fromEntries(Object.entries(values).flatMap(([key, value]) =>
    ['l-', 'r-'].map(side => [side + key, value])));
}

const base = { v: 2, sex: 0, beard: 'none', glasses: 'none', bag: 'none', hat: 'none', eyes: 'brown' };

/** `far` is what they wear, as two colours, for the plain figure used a long way off. */
export const GUESTS = [
  { id: 'xaviersobased', name: 'xaviersobased', role: 'floor', far: ['#332421', '#a58a5c'],
    design: {
      ...base, guestStyle: 'ringlets', age: 23, height: 1.74, weight: -.42, muscle: -.2,
      african: .35, asian: .1, european: .55, tone: '#d5a580',
      hair: 'loose-curls', hairColour: '#204427', browColour: '#291b16', brows: 'eyebrow004',
      beard: 'moustache', beardColour: '#543827', fineBeard: true, top: 'breakwater-crew', topColour: '#332421',
      bottom: 'switchback-cargos', bottomColour: '#a58a5c', shoes: 'shoes05',
      dials: {
        'head-age-decr-incr': -.55, 'head-oval': .42, 'head-scale-horiz-decr-incr': -.18,
        'chin-width-decr-incr': -.32, 'chin-prominent-decr-incr': -.12, 'chin-height-decr-incr': -.2,
        'mouth-upperlip-volume-decr-incr': .22, 'mouth-lowerlip-volume-decr-incr': .38,
        'mouth-scale-horiz-decr-incr': .18, 'mouth-angles-down-up': .23, 'mouth-cupidsbow-decr-incr': .32,
        'nose-scale-horiz-decr-incr': .21, 'nose-nostrils-width-decr-incr': .26,
        'nose-point-width-decr-incr': .42, 'nose-hump-decr-incr': -.32, 'nose-point-down-up': .16,
        'eyebrows-trans-down-up': -.26, 'eyebrows-angle-down-up': .21,
        ...paired({'cheek-volume-decr-incr': .12, 'eye-height2-decr-incr': -.46, 'eye-eyefold-down-up': -.23}),
      },
    } },
  { id: 'nettspend', name: 'Nettspend', role: 'floor', far: ['#18171d', '#a9bed0'],
    design: {
      ...base, guestStyle: 'blond-shag', age: 19, height: 1.76, weight: -.47, muscle: -.28,
      african: 0, asian: 0, european: 1, tone: '#f5c6b8',
      hair: 'cortu_shaggy_green_hair', hairColour: '#f0dcb2', browColour: '#60402c', brows: 'eyebrow009', eyes: 'blue',
      top: 'ro-intarsia-high-collar-leather', bottom: 'nn-touch-me-distressed-jeans', shoes: 'mmm-replica-gat',
      dials: {
        'head-age-decr-incr': -.85, 'head-oval': .35, 'head-scale-vert-decr-incr': -.2,
        'head-fat-decr-incr': -.06, 'forehead-scale-vert-decr-incr': .1, 'chin-bones-decr-incr': -.21,
        'chin-width-decr-incr': -.36, 'chin-height-decr-incr': -.17, 'chin-prominent-decr-incr': .2,
        'nose-scale-horiz-decr-incr': -.22, 'nose-point-down-up': .35, 'nose-curve-concave-convex': -.25,
        'nose-scale-vert-decr-incr': -.13, 'nose-point-width-decr-incr': -.2,
        'mouth-scale-horiz-decr-incr': -.24, 'mouth-upperlip-volume-decr-incr': .21,
        'mouth-lowerlip-volume-decr-incr': .36, 'mouth-angles-down-up': .14,
        'eyebrows-angle-down-up': .08, 'eyebrows-trans-down-up': .26,
        ...paired({'cheek-volume-decr-incr': .05, 'eye-height2-decr-incr': -.4, 'eye-scale-decr-incr': -.08,
          'eye-eyefold-down-up': -.25, 'eye-corner1-down-up': .16, 'ear-wing-decr-incr': .22}),
      },
    } },
  { id: 'che', name: 'Che', role: 'floor', far: ['#d4a584', '#1d1c21'],
    design: {
      ...base, guestStyle: 'twists', age: 20, height: 1.78, weight: -.54, muscle: -.16,
      african: .7, asian: 0, european: .3, tone: '#d4a584',
      hair: 'tight-coils', hairColour: '#1c1719', browColour: '#22191a', brows: 'eyebrow004',
      earring: 'stud', top: 'none', bottom: 'dior-luster-waxed-denim', shoes: 'mmm-replica-gat',
      dials: {
        'head-age-decr-incr': -.62, 'head-oval': .42, 'head-scale-horiz-decr-incr': -.22,
        'chin-width-decr-incr': -.29, 'chin-height-decr-incr': -.1, 'chin-bones-decr-incr': -.25,
        'nose-scale-horiz-decr-incr': -.08, 'nose-nostrils-width-decr-incr': .08, 'nose-scale-depth-decr-incr': -.14,
        'mouth-upperlip-volume-decr-incr': .25, 'mouth-lowerlip-volume-decr-incr': .32,
        'mouth-scale-horiz-decr-incr': -.08, 'eyebrows-trans-down-up': -.2,
        ...paired({'cheek-bones-decr-incr': .4, 'cheek-volume-decr-incr': -.12,
          'eye-height2-decr-incr': -.32, 'eye-eyefold-down-up': -.14}),
      },
    } },
  { id: 'dj-rennessy', name: 'DJ Rennessy', role: 'decks', far: ['#f5f4f1', '#22242a'],
    design: {
      ...base, guestStyle: 'side-cap', age: 27, height: 1.79, weight: .97, muscle: -.15,
      african: .1, asian: .15, european: .75, tone: '#d8a584',
      hair: 'long01', hairColour: '#251818', browColour: '#36231e', brows: 'eyebrow009', beard: 'beard',
      top: 'gallery-box-tee', topColour: '#f5f4f1', bottom: 'switchback-cargos', bottomColour: '#22242a', shoes: 'shoes05',
      dials: {
        'head-fat-decr-incr': .86, 'head-round': .68, 'head-scale-horiz-decr-incr': .38,
        'head-scale-vert-decr-incr': -.18, 'neck-double-decr-incr': .68, 'neck-scale-horiz-decr-incr': .35,
        'chin-width-decr-incr': .46, 'chin-height-decr-incr': -.31, 'chin-bones-decr-incr': .38,
        'nose-scale-horiz-decr-incr': .3, 'nose-point-width-decr-incr': .32, 'nose-point-down-up': -.15,
        'mouth-scale-horiz-decr-incr': .19, 'mouth-angles-down-up': .08, 'eyebrows-trans-down-up': -.19,
        'torso-scale-horiz-decr-incr': .52, 'torso-scale-depth-decr-incr': .53, 'stomach-tone-decr-incr': -.46,
        ...paired({'cheek-volume-decr-incr': .76, 'eye-height2-decr-incr': -.34, 'eye-scale-decr-incr': -.08,
          'upperarm-fat-decr-incr': .5, 'lowerarm-fat-decr-incr': .38}),
      },
    } },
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
