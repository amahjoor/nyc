import {gym} from './fitness-floor.js';
import {mailShop} from './mail-shops.js';
import {waiting} from './reception.js';
import { supperClub } from './supper-clubs.js';
import { luncheonette } from './luncheonettes.js';
import {coffee} from './cafe-plans.js';
import {apparel} from './apparel-plans.js';
import { brandKey, placeName, signFor } from './places.js';
import {shoes} from './footwear-room.js';

import { bankIdentity, furnishBank } from './bank.js';

function bank(r, prop) {
  const identity = bankIdentity(r.place);
  if (identity) return furnishBank(r, prop, identity);
  const name = placeName(r.place), sign = signFor(r.place);
  const classic = !brandKey(name), walnut = classic ? '#896747' : '#907359';
  const feature = classic ? '#294b46' : sign.background === '#ffffff' ? sign.lettering : sign.background;
  const metal = classic ? '#b89b64' : '#a0a8a6';
  r.wall = '#e5dece'; r.floor = '#c2b8a5';
  r.finish = { floor: 'stone', feature, accent: metal, ink: '#fff4dc', title: name, line: 'Teller services', zones: [] };
  r.light = { color: 0xffeed3, power: 68, ceiling: '#e3dcca', strip: '#fff4d9' };

  // One open end connects the customer floor to every teller station.
  const deskB = r.depth - 1.55, left = -r.half + .13, right = r.half - (r.depth < 5 ? 1.84 : 1.40);
  const span = right - left, bays = Math.min(3, Math.max(1, Math.floor(span / 1.54))), pitch = span / bays;
  const deskHeight = 1.03, screenB = deskB - .18;
  for (let i = 0; i < bays; i++) {
    const a = left + pitch * (i + .5), paneW = Math.min(.79, pitch * .41), paneA = left + i * pitch + .07 + paneW / 2;
    prop('serviceDesk', a, deskB, pitch - .012, .76, deskHeight, walnut, { trim: metal, top: '#e1daca' });
    r.staff(a + .14, deskB + .83, 0, -1);
    r.add(paneA, screenB, paneW, .02, .89, '#a9cbd8', deskHeight + .04, false, 'tellerPane', [0, -1]);
    for (const edge of [-1, 1]) r.add(paneA + edge * paneW / 2, screenB, .024, .035, .96, metal, deskHeight, false);
    r.add(paneA, screenB, paneW + .04, .036, .027, metal, deskHeight + .93, false);
    for (const up of [.30, .335]) r.add(paneA, screenB - .012, paneW - .05, .004, .012, '#c9d5cc', deskHeight + up, false);
    r.add(a + .19, deskB - .18, .40, .26, .008, '#485655', deskHeight, false);
    if (i === bays - 1)
      prop('register', a + .18, deskB + .16, .40, .32, .39, '#384649', { y: deskHeight, solid: false, face: [0, 1] });
    else
      prop('deskMonitor', a - .26, deskB + .19, .46, .21, .39, '#394449', { y: deskHeight, solid: false, face: [0, 1] });
  }
  for (const side of [-1, 1]) prop('wallSconce', side * (r.half - .43), r.depth - .10, .18, .15, .73, metal, { y: 1.76, solid: false });

  const atmB = Math.max(.62, Math.min(3.55, deskB - 2.25));
  prop('cashMachine', r.half - .37, atmB, .68, .87, 1.85, '#3e4d50', { accent: '#a4d4b3', face: [-1, 0] });
  if (atmB > 2.85) prop('cashMachine', r.half - .37, atmB - 1.02, .68, .87, 1.85, '#3e4d50', { accent: '#a4d4b3', face: [-1, 0] });
  const seatB = Math.min(2.36, deskB - 1.15);
  const seats = deskB > 3.2 ? 2 : 1;
  for (let i = 0; i < seats; i++)
    r.seat(-r.half + .47, seatB + (i - (seats - 1) / 2) * .82, 1, 0, 0, classic ? '#44645d' : '#566d7b', .69, .80);
  if (deskB > 4.8) prop('writingDesk', -r.half + .40, seatB + 1.80, .65, 1.31, .95, walnut, { face: [1, 0] });
  if (deskB > 4.7 && r.width >= 5.8)
    prop('queueRail', .63, deskB - 1.93, .29, Math.min(2.45, deskB - 3), .91, feature);
  if (r.depth > 6) prop('planter', -r.half + .44, .66, .55, .55, 1.36, '#b3a28c');
}

export const BUSINESS_ROOMS={bank,waiting,gym,postoffice:mailShop,coffee,shoes,clothes:apparel,
  diner:luncheonette,fine:supperClub};
