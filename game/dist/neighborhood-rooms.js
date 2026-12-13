import {nightlife} from './nightlife.js';
import {garageRoom} from './garages.js';
import { placeName } from './places.js';

export const NEIGHBORHOOD_FIXTURES = {
  toolChest(t, w, d, h, enamel) {
    t.box(0, 0, w, d, h - .13, .10, enamel);
    t.box(0, 0, w, d, .03, h - .03, '#505859');
    for (let i = 0; i < 5; i++) {
      const up = .17 + i * .14;
      t.plate(0, d / 2 + .002, w - .08, .12, up, '#782f32');
      t.rodU(0, d / 2 + .012, w - .19, .014, up + .1, '#b4bbba');
    }
    for (const side of [-1, 1]) t.drum(side * (w / 2 - .11), 0, d * .6, .08, .08, '#353738');
  },
  tyreDisplay(t, w, d, h) {
    t.box(0, 0, w, d, .12, 0, '#465557');
    for (const side of [-1, 1]) {
      const u = side * w * .24, radius = Math.min(w * .22, (h - .12) / 2);
      t.drum(u, 0, .22, radius, radius + .12, '#272a2b');
      t.drum(u, .12, .03, radius * .62, radius + .12, '#9ca5a4');
      t.drum(u, .14, .025, radius * .26, radius + .12, '#51585b');
      for (let j = 0; j < 5; j++) {
        const angle = j * Math.PI * .4;
        t.drum(u + radius * .44 * Math.cos(angle), .14, .016, radius * .085,
          .12 + radius + radius * .44 * Math.sin(angle), '#42494c');
      }
    }
  },
  copier(t, w, d, h, color) {
    t.box(0, 0, w * .94, d * .94, .10, .04, '#424a4c');
    t.box(0, 0, w, d, h * .51, .14, color);
    for (let i = 0; i < 3; i++) t.plate(0, d / 2 + .003, w * .84, .024, .24 + .15 * i, '#58656a');
    t.box(-w * .33, 0, w * .34, d, h * .24, h * .62, color);
    t.box(0, -d * .31, w, d * .38, h * .24, h * .62, '#444e52');
    t.box(w * .17, d * .08, w * .45, d * .57, .021, h * .62, '#f5f0de');
    t.box(0, 0, w, d, h * .09, h * .84, '#505d63');
    t.box(0, -d * .07, w * .94, d * .79, h * .07, h * .93, color);
    t.plate(w * .27, d / 2 + .005, w * .22, .066, h * .85, '#8ed2ce', true);
  },
  sewingMachine(t, w, d, h, enamel) {
    t.box(0, 0, w, d, .06, 0, enamel);
    t.box(w * .30, 0, w * .27, d * .78, h - .10, .06, enamel);
    t.box(0, 0, w * .82, d * .64, .10, h - .14, enamel);
    t.box(-w * .32, 0, .08, d * .55, .13, h - .20, enamel);
    t.post(-w * .32, 0, .008, h - .25, .06, '#bfc5c4');
    t.disc(w * .20, 0, .031, .06, h - .05, '#98534d');
    t.box(-w * .23, d * .21, .20, .11, .012, .063, '#566b86');
  },
  bottleShelf(t, w, d, h, timber) {
    t.box(0, 0, w, d, .04, 0, timber);
    const glass = ['#476a54', '#ab7547', '#879fa0', '#69463c'];
    const count = Math.floor(w / .19);
    for (let i = 0; i < count; i++) {
      const u = (i + .5) * w / count - w / 2, tall = h - .08 * (i % 2);
      t.post(u, 0, .057, tall * .60, .04, glass[i % 4]);
      t.post(u, 0, .024, tall * .25, .04 + tall * .60, glass[i % 4]);
      t.plate(u, .055, .082, .088, .095, i % 3 ? '#e0d4b1' : '#9e5550');
      t.can(u, 0, .027, .03, .04 + tall * .85, '#cab899');
    }
  },
  draftTaps(t, w, d, h) {
    t.box(0, 0, w, d, .025, 0, '#8c9696');
    t.post(0, -.05, .047, h * .51, .02, '#b9ac89');
    t.rodU(0, -.05, w * .82, .04, h * .49, '#cdbb8f');
    for (const [i, color] of ['#bb663b', '#253e42', '#e2c178'].entries()) {
      const u = (i - 1) * w * .32;
      t.rodV(u, 0, .14, .025, h * .49, '#bbc1be');
      t.post(u, .06, .022, h * .27, h * .34, '#aab1ae');
      t.post(u, .06, .035, h * .37, h * .61, color);
    }
  },
  djDeck(t, w, d, h, color) {
    t.box(0, 0, w, d, h * .54, 0, color);
    for (const side of [-1, 1]) {
      const u = side * w * .30;
      t.disc(u, .016, d * .36, .026, h * .54, '#a7aba7');
      t.disc(u, .016, d * .33, .015, h * .54 + .026, '#25262c');
      t.disc(u, .016, d * .087, .007, h * .54 + .041, '#b78a60');
      for (let j = 0; j < 4; j++)
        t.box(side * (.041 + j * .031), .025, .018, d * .32, .018, h * .54, '#908d93');
    }
  },
  clubSpeaker(t, w, d, h, color) {
    t.box(0, 0, w, d, h, 0, color);
    for (const [up, radius] of [[h * .35, w * .39], [h * .77, w * .23]]) {
      t.drum(0, d / 2, .015, radius, up, '#53545c');
      t.drum(0, d / 2 + .012, .012, radius * .82, up, '#23242b');
      t.drum(0, d / 2 + .022, .014, radius * .30, up, '#555660');
    }
  },
};

function serviceShop(r, prop) {
  const desk = r.half - .94, counter = r.depth - 1.40;
  r.floor = '#b6b4a8'; r.wall = '#e1dfd5';
  r.finish = { floor: 'tile', feature: '#245967', accent: '#c79351',
    ink: '#fff2da', title: placeName(r.place), line: 'PRINT & SHIP', zones: [] };
  prop('serviceDesk', desk, counter, 1.54, .69, .97, '#697673', { trim: '#98a5a1', top: '#c5c7bc' });
  prop('register', desk, counter, .40, .34, .38, '#465052', { y: .97, solid: false, face: [0, 1] });
  r.staff(desk, counter + .76, 0, -1);
  for (let b = 1.04; b < r.depth - .62; b += 1.7)
    prop('copier', -r.half + .55, b, .82, .86, 1.17, '#d7d9d4', { face: [1, 0] });
  if (counter > 4) prop('writingDesk', r.half - .45, 1.9, .67, 1.40, .86, '#927b63', { face: [-1, 0] });
  prop('mailSupplies', -r.half + .94, r.depth - .32, 1.57, .53, 1.66, '#71818a');
}

function tailor(r, prop) {
  r.floor = '#aa8b71'; r.wall = '#ede3ce';
  r.finish = { floor: 'wood', feature: '#485e58', accent: '#bc9362', ink: '#f7efda',
    title: placeName(r.place), line: 'ALTERATIONS & FITTINGS', zones: [] };
  const desk = r.half - 1.08, back = r.depth - 1.38;
  r.add(desk, back, 1.82, .74, .87, '#946f52', 0, true, 'table');
  prop('sewingMachine', desk + .37, back, .56, .26, .37, '#c3c5b8', { y: .87, solid: false, face: [0, 1] });
  r.staff(desk, back + .73, 0, -1);
  const rail = -r.half + .54;
  prop('garmentRail', rail, 1.16, .64, 1.64, 1.52, '#797574', { face: [1, 0] });
  for (const [i, tint] of ['#3d4957', '#aa835f', '#566659'].entries())
    prop('shirt', rail, .75 + i * .41, .31, .61, .71, tint, { y: .81, solid: false, face: [1, 0] });
  prop('fittingRoom', -r.half + .69, r.depth - .68, 1.23, 1.21, 2.18, '#756553');
  if (back > 3.3) r.seat(r.half - .47, 1.16, -1, 0, 0, '#67776c', .60, .59);
}

export const NEIGHBORHOOD_ROOMS = { workshop: garageRoom, copyshop: serviceShop, tailor, bar: nightlife, club: nightlife };
