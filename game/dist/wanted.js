// The wanted ladder: what each thing the player does is worth in stars, what repeated violence adds, and how long
// the police keep looking. No DOM, no three.js and no simulation here: police.js keeps the counts and asks.
//
// The shape is Grand Theft Auto's (docs/wanted-system.md). A crime brings a level of its own and does not add to
// what is already there: one shooting is one star however it is reported, two when the police see or hear it, and
// it takes hurting many people or hurting the police to go higher. Six stars, as in GTA 6.
export const MAX_STARS = 6;

// What the player can be wanted for. `stars` is what one of them brings when somebody calls it in, `seen` when the
// police see or hear it themselves, and `armed` when a gun was used. A `minor` thing earns a warning first: its
// `weight` adds up, and a whole one inside the warning window is a star. `victim` counts somebody hurt or killed.
// Nothing is known to the police unless one of them sees it or somebody who did calls it in: `reach` is how far off
// a bystander notices, in metres, and `call` how likely each one who does is to pick up a phone. `certain` is done
// to the police themselves.
export const OFFENCES = {
  redLight: { minor: true, weight: .5 },
  fare: { minor: true, weight: .3, reach: 12, call: .15 },
  reckless: { minor: true, weight: .4, reach: 24, call: .15 },
  collision: { minor: true, weight: .5, reach: 30, call: .25 },
  brandish: { minor: true, weight: .55, reach: 20, call: .35 },
  glass: { stars: 1, reach: 24, call: .3 },
  harassment: { stars: 1, reach: 8, call: .25 },
  theft: { stars: 1, reach: 16, call: .45 },
  pickpocket: { stars: 1, reach: 7, call: .22, watch: 12 },
  assault: { stars: 1, victim: true, reach: 26, call: .35 },
  robbery: { stars: 1, armed: 2, reach: 30, call: .6 },
  carjack: { stars: 1, reach: 35, call: .45 },
  runDown: { stars: 1, victim: true, reach: 40, call: .45 },
  gunfire: { stars: 1, seen: 2, reach: 90, call: .5 },
  killing: { stars: 1, seen: 2, victim: true, reach: 45, call: .6 },
  ramPatrol: { stars: 1, certain: true },
  hitOfficer: { stars: 2, armed: 3, certain: true },
  officerDown: { stars: 3, certain: true },
};

// People hurt or killed that the police know of, and the stars that many bring: [how many, stars].
export const VICTIMS = [[5, 2], [20, 3], [40, 4]];
// Officers down.
export const OFFICERS_DOWN = [[1, 3], [4, 4], [10, 5], [20, 6]];
// A patrol car rammed this many times is two stars.
export const RAMS = 4;
// A four-star pursuit that goes on this long with officers down becomes five.
export const SUSTAINED = { stars: 4, seconds: 240 };

/**
 * The stars one charged offence brings. `direct` is whether the police saw or heard it, `armed` whether a gun was
 * used, and the counts are what the police know of so far, this one included.
 */
export function starsFor(kind, { direct = false, armed = false, victims = 0, fallen = 0, rams = 0 } = {}) {
  const spec = OFFENCES[kind];
  if (!spec) throw new Error(`no such offence: ${kind}`);
  let stars = spec.stars || 0;
  if (direct && spec.seen) stars = Math.max(stars, spec.seen);
  if (armed && spec.armed) stars = Math.max(stars, spec.armed);
  if (kind === 'ramPatrol' && rams >= RAMS) stars = Math.max(stars, 2);
  if (spec.victim) for (const [count, level] of VICTIMS) if (victims >= count) stars = Math.max(stars, level);
  if (kind === 'officerDown') for (const [count, level] of OFFICERS_DOWN) if (fallen >= count) stars = Math.max(stars, level);
  return Math.min(MAX_STARS, stars);
}

/** Seconds out of sight before the police give up the search. At six stars they never do. */
export const evadeTime = stars => stars >= MAX_STARS ? Infinity : 18 + 8 * stars;
/** After the search is given up the area stays hot: how far round where the player was last seen, and for how long. */
export const heatRadius = stars => 160 + 50 * stars;
export const heatTime = stars => 75 + 45 * stars;

// Where a pursuit stands, as GTA 6 shows it in the look of the stars.
export const STATUS = {
  clear: { label: '' },
  // Somebody is on the phone or an alarm has gone: nothing is charged yet.
  reported: { label: 'CRIME REPORTED' },
  // The police are on their way and do not know who did it.
  unknown: { label: 'SUSPECT UNKNOWN' },
  // They have a description and have not seen the player yet.
  wanted: { label: 'POLICE SEARCHING' },
  pursuit: { label: 'IN PURSUIT' },
  lost: { label: 'VISUAL LOST' },
  // The chase is over. Where it ended they still know what to look for.
  heat: { label: 'HEAT' },
};
// What the police can know somebody by, and what it is called under the stars.
export const CLUES = { vehicle: 'VEHICLE', outfit: 'OUTFIT', face: 'LOOK', weapon: 'WEAPON' };
