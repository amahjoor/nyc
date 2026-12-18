import * as THREE from './vendor/three.module.min.js';
import { doorPull, mirrorHousing, frontWipers, highStop, hoodSeams, roofLip, cockpitTrim } from './vehicle-trim.js';
import { cabTop, cabDoor } from './cab-markings.js';

// Car exteriors, generated from a design.
//
// A design is a car's published size (length, width, height, wheelbase) and
// a few dozen styling numbers: where the windscreen stands, how the roof
// falls, what the grille and lamps look like. The body is lofted from rings
// along the car: each ring runs keel, wheel well, sill, door, belt line,
// glass, roof. Lamps, grille and plates are then wrapped onto the nose and
// tail, so their outlines are their own and not the body's facets.
//
// Everything is in metres, faces +Z, sits on y = 0 and is centred on its
// length. The result has the form of an imported exterior (vehicle-assets.js).

const FINISH = { canvas: [.86, .02, 0], paint: [.34, .22, 1], glass: [.06, .9, 1], gloss: [.1, .35, 1], trim: [.64, .09, 0], chrome: [.22, 1, 0], dark: [.9, 0, 0], plate: [.5, .1, 0],
  lens: [.07, .85, 1], reflector: [.2, .95, 1], redlens: [.1, .3, 1], silver: [.4, .7, 0], amberlens: [.1, .3, 1],
  check: [.3, .1, 1], stripe: [.3, .2, 1], blue: [.15, .2, 1], red: [.15, .2, 1] };
const TONE = { canvas: [.026, .027, .032], paint: [1, 1, 1], glass: [.1, .135, .155], gloss: [.02, .022, .025], trim: [.04, .042, .046], chrome: [.66, .68, .7], dark: [.012, .012, .014], plate: [.8, .78, .6],
  silver: [.42, .44, .46], lens: [.05, .056, .064], reflector: [.5, .52, .55], redlens: [.17, .008, .007], reverse: [.39, .44, .48], stop: [.42, .009, .007], amberlens: [.62, .19, .012],
  head: [1, .76, .37], day: [.9, .93, 1], tail: [.7, .032, .016], amber: [1, .35, .03],
  cab: [1, .78, .42], check: [.02, .02, .022], stripe: [.018, .06, .165], blue: [.03, .14, .85], red: [.75, .04, .03] };

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const RAD = Math.PI / 180;

/** A polyline of [d, y, cut] with each corner cut back by `cut` metres and rounded. */
function rounded(points) {
  const out = [];
  points.forEach(([d, y, cut = 0], k) => {
    const a = points[k - 1], b = points[k + 1];
    if (!cut || !a || !b) { out.push([d, y]); return; }
    const la = Math.hypot(d - a[0], y - a[1]), lb = Math.hypot(b[0] - d, b[1] - y);
    const ca = Math.min(cut, la * .46) / la, cb = Math.min(cut, lb * .46) / lb;
    const p = [lerp(d, a[0], ca), lerp(y, a[1], ca)], q = [lerp(d, b[0], cb), lerp(y, b[1], cb)];
    for (let s = 0; s <= 4; s++) { const t = s / 4, u = 1 - t; out.push([u * u * p[0] + 2 * u * t * d + t * t * q[0], u * u * p[1] + 2 * u * t * y + t * t * q[1]]); }
  });
  return out;
}
function sample(path, d) {
  if (d <= path[0][0]) return path[0][1];
  for (let i = 1; i < path.length; i++) if (d <= path[i][0]) {
    const [d0, y0] = path[i - 1], [d1, y1] = path[i];
    return d1 === d0 ? y1 : lerp(y0, y1, (d - d0) / (d1 - d0));
  }
  return path.at(-1)[1];
}

// What each body style is, before a design says otherwise. Lengths along the
// car are metres back from the nose or forward from the tail; a K is a share
// of the car's height.
const COMMON = { nose: .54, noseLow: .3, faceRun: .08, cowlAft: .5, cowlK: .675, screen: .78, peak: .5, rearDrop: .06, tailRun: .06, rearBumper: .58, rearLow: .33, beltRise: .06,
  tumble: .74, noseW: .76, noseR: .46, tailW: .84, tailR: .3, bow: .07, sternBow: .04, doors: 4, flare: .014, tuck: .06, crown: .035,
  // How far the glass bows across the car: the windscreen forward at its foot, a saloon's rear window back.
  screenBow: .07, rearBow: .05 };
const STYLE = {
  sedan: { clear: .16, hoodK: .525, cowlK: .69, rearHeader: 1.02, deck: .46, deckK: .735 },
  coupe: { clear: .15, hoodK: .53, cowlK: .69, cowlAft: .6, rearHeader: 1.12, rearDrop: .1, deck: .4, deckK: .73, doors: 2, tumble: .7 },
  hatch: { clear: .16, hoodK: .52, cowlK: .68, cowlAft: .42, rearHeader: .44, rearDrop: .08, glassRun: .3 },
  wagon: { clear: .16, hoodK: .52, cowlK: .68, rearHeader: .34, rearDrop: .05, glassRun: .24, rails: true },
  suv: { clear: .21, nose: .64, noseLow: .36, hoodK: .6, cowlK: .7, cowlAft: .46, screen: .64, rearHeader: .3, rearDrop: .05, glassRun: .17, rearBumper: .68, rearLow: .4, tumble: .78, cladding: true, rails: true, flare: .022 },
  minivan: { clear: .18, nose: .56, noseLow: .3, hoodK: .5, cowlAft: .26, cowlK: .63, screen: .95, rearHeader: .26, rearDrop: .04, glassRun: .13, rearBumper: .62, rearLow: .36, tumble: .82 },
  pickup: { screenBow: .04, clear: .25, nose: .7, noseLow: .42, hoodK: .6, faceRun: .05, cowlAft: .5, cowlK: .68, screen: .5, bed: 1.75, rearBumper: .7, rearLow: .46, tumble: .8, noseW: .86, noseR: .3, tailW: .95, tailR: .12, bow: .04, sternBow: .01, flare: .03 },
  van: { clear: .2, nose: .62, noseLow: .34, hoodK: .5, faceRun: .06, cowlAft: .12, cowlK: .57, screen: .62, rearHeader: .07, rearDrop: .02, glassRun: .03, rearBumper: .6, rearLow: .4, tumble: .9, noseW: .84, noseR: .34, tailW: .95, tailR: .1, sternBow: .01, screenBow: .04 },
};
const TWO_BOX = new Set(['hatch', 'wagon', 'suv', 'minivan', 'van']);
export const GENERATED_SHAPES = Object.keys(STYLE);

/** Tyre radius for a car of this kind and size, when the design gives none. */
function tyre(shape, L, H) {
  if (shape === 'pickup') return clamp(.36 + (L - 5.3) * .04, .35, .42);
  if (shape === 'van') return clamp(.33 + (H - 1.9) * .03, .32, .37);
  if (shape === 'suv') return clamp(.345 + (L - 4.6) * .045 + (H - 1.68) * .05, .32, .41);
  if (shape === 'minivan') return .345;
  return clamp(.315 + (L - 4.6) * .03, .28, .345);
}

/** Where a design's wheels are: known from its size alone, before any geometry exists. */
export function designWheels(design) {
  const { L, W, WB, shape } = design, H = design.H;
  const radius = design.wheel ?? tyre(shape, L, H), FO = design.FO ?? frontOverhang(shape, L, WB);
  const front = L / 2 - FO;
  return { x: +(W / 2 - .13 * radius / .35 - .012).toFixed(4), front: +front.toFixed(4), rear: +(front - WB).toFixed(4), radius: +radius.toFixed(4) };
}
// The nose takes a little under half of what the wheelbase leaves, more on a front-driven car.
function frontOverhang(shape, L, WB) {
  const share = shape === 'pickup' ? .4 : shape === 'van' ? .42 : shape === 'coupe' ? .44 : .46;
  return (L - WB) * share;
}

/** Fill in every number the loft needs. */
export function resolveDesign(design) {
  const shape = STYLE[design.shape] ? design.shape : 'sedan';
  const d = { ...COMMON, ...STYLE[shape], ...design, shape };
  const { L, W, H } = d;
  d.FO ??= frontOverhang(shape, L, d.WB);
  d.wheel ??= tyre(shape, L, H);
  d.arch ??= d.wheel + (shape === 'suv' || shape === 'pickup' ? .075 : .055);
  d.hoodF ??= d.hoodK * H;
  d.cowl ??= d.FO + d.cowlAft;
  d.cowlY ??= d.cowlK * H;
  d.header ??= d.cowl + d.screen;
  d.beltF ??= d.cowlY - .035;
  d.beltR ??= d.beltF + d.beltRise;
  d.twoBox = TWO_BOX.has(shape);
  if (shape === 'pickup') {
    d.cabEnd ??= L - d.bed - .06;
    d.rearHeader ??= L - d.cabEnd + .1; d.rearDrop ??= .03;
    d.bedY ??= d.beltR + .06;
  } else if (d.twoBox) {
    d.tailY ??= d.beltR + .03;
  } else d.deckY ??= d.deckK * H;
  d.rearD = L - d.rearHeader;
  // Leave distinct roof and sill stations even on a nearly vertical tailgate.
  if (d.twoBox) d.rearD = Math.min(d.rearD, L - d.tailRun - .1);
  if(d.openTop){
    // Keep the head behind the windshield rail. The deck starts at the
    // back of the last row of upholstery, including the shorter roadster.
    d.seatD=Math.max(d.cowl+.92,d.header+.35);
    d.rearD=d.seatD+(d.openTop==='roadster'?.39:1.06);
    d.deck=L-d.rearD;
    d.deckY=Math.max(d.deckY,d.beltR+.062);
  }
  d.peakD = clamp(d.peak * L, d.header + .2, d.rearD - .15);
  return d;
}

/** The side view: roof line, underside, belt line. */
function profiles(d) {
  const { L, H } = d;
  const up = [[0, d.nose], [d.faceRun, d.hoodF, .06], [lerp(d.faceRun, d.cowl, .42), lerp(d.hoodF, d.cowlY, .64), .3], [d.cowl, d.cowlY, .05],
    [d.header, H - .04, .16], [d.peakD, H, .5], [d.rearD, H - d.rearDrop, d.shape === 'pickup' ? .06 : .14]];
  if(d.openTop){
    up.splice(4,3,[d.header,H,.04],[d.header+.028,H],[d.rearD,d.deckY],
      [L-d.tailRun,d.deckY-.035,.05],[L,d.rearBumper]);
  }
  else if (d.shape === 'pickup') up.push([d.cabEnd, d.bedY, .02], [L - .05, d.bedY - .01, .03], [L, d.rearBumper + .22]);
  else if (d.twoBox) up.push([Math.min(d.rearD + d.glassRun, L - d.tailRun - .02), d.tailY, .06], [L - d.tailRun, lerp(d.rearBumper, d.tailY, .3), .05], [L, d.rearBumper]);
  else up.push([L - d.deck, d.deckY, .1], [L - d.tailRun, d.deckY - .035, .05], [L, d.rearBumper]);
  const low = [[0, d.noseLow], [.1, d.clear + .04, .05], [.26, d.clear, .08], [L - .3, d.clear, .08], [L - .08, d.rearLow - .06, .04], [L, d.rearLow]];
  return { up: rounded(up), low: rounded(low) };
}

// Walking uses the longitudinal surface that was used to loft this body.
const supportProfiles=new WeakMap();
export function vehicleTop(design,along,across,margin=0){
  let profile=supportProfiles.get(design);
  if(!profile){
    const d=resolveDesign(design);
    profile={d,up:profiles(d).up}; supportProfiles.set(design,profile);
  }
  const {d,up}=profile, end=d.L/2;
  if(Math.abs(along)>end+margin) return null;
  const station=clamp(end-along,0,d.L);
  const roof=sample(up,station), belt=lerp(d.beltF,d.beltR,clamp((station-d.cowl)/(d.rearD-d.cowl)));
  if(d.openTop && station>d.header+.028 && station<d.rearD){
    if(Math.abs(across)>d.W*.48+margin)return null;
    // Nothing to stand on at roof height between the screen and the boot.
    return Math.abs(across)>d.W*.4 ? belt : d.H*(station>d.rearD-.24?.70:.52);
  }
  const glass=clamp((roof-belt)/Math.max(.1,d.H-belt));
  const width=d.W*.5*lerp(.96,d.tumble,glass);
  if(Math.abs(across)>width+margin) return null;
  const transverse=Math.min(1,Math.abs(across)/width);
  return roof-d.crown*transverse*transverse;
}

/**
 * The loft: a grid of points, `rings[i][j]`, and the stations they stand at.
 * A half ring has 17 points; the full ring mirrors it. Points 0 to 3 are the underside, 4 to 9 the flank up
 * to the belt line, 10 the head of the side glass, 11 the roof's edge, 12 the edge of a windscreen or rear
 * window, 13 the inside of the black band it is bonded with, and 14 to 16 run to the middle of the car.
 */
const HALF = 17;
/** How far the roof has fallen from its middle, as shares of its half width and of its crown. */
const CROWN = [[0, 0], [.3, .03], [.45, .065], [.6, .12], [.8, .23], [.87, .3], [.985, 1]];
/** Metres of black band round bonded glass. */
const FRIT = .042;
function loft(d) {
  const { L, W, H } = d, { up, low } = profiles(d);
  const hw = W / 2, axles = [d.FO, d.FO + d.WB], yc = d.wheel, Ra = d.arch;
  const top = x => sample(up, x), floor = x => sample(low, x);
  const beltLine = x => lerp(d.beltF, d.beltR, clamp((x - d.cowl) / (d.rearD - d.cowl)));
  const bedZone = x => d.shape === 'pickup' && x > d.cabEnd + .02;
  const belt = x => bedZone(x) ? Math.min(top(x) - .012, d.bedY) : Math.min(top(x) - d.crown * smooth(0, .12, Math.min(x, L - x)), beltLine(x));
  const width = x => {
    const front = x < d.noseR ? lerp(d.noseW, 1, Math.sqrt(1 - (1 - x / d.noseR) ** 2)) : 1, back = L - x < d.tailR ? lerp(d.tailW, 1, Math.sqrt(1 - (1 - (L - x) / d.tailR) ** 2)) : 1;
    return hw * front * back * (1 - .018 * ((x - L * .48) / (L / 2)) ** 2);
  };
  const roofWidth = x => hw * d.tumble * (1 - .05 * smooth(d.peakD, L, x) - .03 * smooth(d.peakD, d.cowl, x));
  const archAt = x => { let y = 0; for (const a of axles) { const dz = Math.abs(x - a); if (dz <= Ra + 1e-6) y = Math.max(y, yc + Math.sqrt(Math.max(0, Ra * Ra - dz * dz))); } return y; };
  const flareAt = (x, y) => { let f = 0; for (const a of axles) { const gap = Math.hypot(x - a, y - yc) - Ra; f = Math.max(f, Math.exp(-((gap / .07) ** 2))); } return d.flare * f; };

  // Stations: every corner of the profile, each wheel arch, each door, and no long gap between.
  const hard = [], soft = [];
  for (const a of axles) {
    hard.push(a - Ra - .008, a + Ra + .008);
    for (const deg of [0, 22, 44, 63, 78, 90, 102, 117, 136, 158, 180]) hard.push(a - Ra * Math.cos(deg * RAD) * .9999);
  }
  const doorA = Math.min(d.FO + Ra + .12, d.cowl + .1), doorC = d.FO + d.WB - Ra - .03;
  const doorB = d.doors === 2 ? null : lerp(doorA, doorC, .53) + .02;
  const cuts = d.doors === 2 ? [doorA, Math.min(doorA + 1.25, doorC)] : [doorA, doorB, doorC];
  if(d.openTop)cuts[1]=Math.min(doorC,Math.max(cuts[1],d.seatD+.29));
  if (d.shape === 'pickup' && d.doors === 4) cuts[2] = Math.min(doorC, d.cabEnd - .1), cuts[1] = lerp(cuts[0], cuts[2], .53);
  for (const c of cuts) hard.push(c - .006, c + .006);
  const pillarB = d.doors === 2 ? [cuts[1] - .02, cuts[1] + .06] : [cuts[1] - .05, cuts[1] + .05];
  // A two-box body keeps a pillar's width of metal between its last side window and its tailgate.
  const glass = { screen: [d.cowl + .03, d.header - .03], dlo: [d.cowl + .02, d.cargo ? cuts.at(-1) - .04 : d.twoBox ? d.rearD - (d.rearPillar ?? (d.shape === 'van' ? .07 : .13)) : d.shape === 'pickup' ? d.cabEnd - .2 : d.rearD + (L - d.deck - d.rearD) * .42] };
  // Where the rear window meets the body, and how high that is.
  const foot = d.shape === 'pickup' ? d.cabEnd : d.twoBox ? Math.min(d.rearD + d.glassRun, L - d.tailRun - .02) : L - d.deck, footY = d.shape === 'pickup' ? d.bedY : d.twoBox ? d.tailY : d.deckY;
  glass.rear = d.shape === 'pickup' ? [d.rearD + .02, d.cabEnd - .01] : d.twoBox ? [d.rearD + .04, foot - .02] : [d.rearD + .05, foot - .04];
  if (d.twoBox && foot - d.rearD < .17) {
    const run = foot - d.rearD;
    glass.rear = [d.rearD + .12 * run, foot - (d.cargo ? .32 : .12) * run];
    hard.push(d.rearD, foot);
  }
  if(d.openTop){
    glass.rear=[d.rearD,d.rearD];
    glass.dlo=[glass.screen[0],d.rearD];
    hard.push(d.header+.028);
  }
  const pillars = [pillarB];
  if (d.doors === 4 && d.twoBox && !d.cargo) pillars.push([cuts[2] - .01, cuts[2] + .08]);
  if (d.doors === 4 && !d.twoBox && d.shape !== 'pickup') pillars.push([cuts[2] - .1, cuts[2] - .04]);
  // The band at the head and the foot of each pane is as wide on the glass as it is at the sides, however steep the pane.
  glass.band = pane => { const slope = (top(pane[1]) - top(pane[0])) / Math.max(.01, pane[1] - pane[0]); return Math.min(FRIT / Math.hypot(1, slope), (pane[1] - pane[0]) * .22); };
  for (const pane of [glass.screen, glass.rear]) hard.push(pane[0] + glass.band(pane), pane[1] - glass.band(pane));
  hard.push(...glass.screen, ...glass.dlo, ...glass.rear.filter(x => x < L), ...pillars.flat(), d.cowl - .03, foot - .03, foot + .03);
  if (d.shape === 'pickup') hard.push(d.cabEnd + .02, d.cabEnd + .1, L - .09, L - .05);
  if (d.sunroof) hard.push(d.header + .12, d.header + .12 + d.sunroof);
  // Round each corner of the body in steps of equal turn, so that it is a curve and not three facets.
  for (const turn of [.034, .134, .293, .5, .741]) hard.push(d.noseR * turn, L - d.tailR * turn);
  for (const [x] of up) soft.push(x);
  for (const [x] of low) soft.push(x);
  for (let x = 0; x <= L; x += .15) soft.push(x);
  soft.push(0, L, .03, .16, .3, L - .03, L - .14);
  const stations = hard.filter(x => x > .001 && x < L - .001).sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1] > .0015);
  for (const x of soft.sort((a, b) => a - b)) if (x >= 0 && x <= L && stations.every(s => Math.abs(s - x) > .045)) stations.push(x);
  stations.sort((a, b) => a - b);

  // How far out the flank stands at each height, `x` metres from the nose: widest at the shoulder, tucked under at the sill.
  const flank = x => {
    const w = width(x), y0 = floor(x), yBelt = Math.max(belt(x), y0 + .06), line = Math.max(beltLine(x), yBelt), shoulder = y0 + .6 * (line - y0);
    const flared = Math.min(Math.max(y0, archAt(x)), yBelt - .07) > y0 + .01 || archAt(x + .08) || archAt(x - .08) ? 1 : .6;
    return y => (y < shoulder ? w * (1 - d.tuck * ((shoulder - y) / (shoulder - y0)) ** 2) : w * (1 - .035 * ((y - shoulder) / Math.max(.05, line - shoulder)) ** 2)) + flareAt(x, y) * flared;
  };
  const rings = stations.map(x => {
    const w = width(x), y0 = floor(x), yTop = top(x), yBelt = Math.max(belt(x), y0 + .06);
    const yLow = Math.min(Math.max(y0, archAt(x)), yBelt - .07), span = yBelt - yLow, cabin = yTop - yBelt, side = flank(x);
    const ys = [yLow, yLow + Math.min(.05, span * .1), yLow + Math.min(.15, span * .25), yLow + span * .46, yLow + span * .72, yBelt - Math.min(.035, span * .08), yBelt];
    const half = [[0, y0], [w * .52, y0], [w * .52, yLow], [side(ys[0]) - .012, ys[0]]];
    // A pressed shoulder catches a narrow run of sky over the side
    // windows. The lower edge breaks back in above the rocker panel.
    const crease=d.shape==='coupe'?[0,.004,-.023,-.014,.013,-.006,0]:
      d.twoBox?[0,.006,-.016,-.011,.014,-.004,0]:[0,.004,-.015,-.011,.011,-.005,0];
    const press=smooth(.22,.8,x)*(1-smooth(L-.77,L-.23,x))*smooth(.08,.43,span);
    for(let k=1;k<7;k++)half.push([side(ys[k])+crease[k]*press,ys[k]]);
    const xb = half.at(-1)[0];
    if (bedZone(x)) {
      // An open bed: the rail, then down the inside to the floor. The tailgate closes it.
      const closed = x > L - .07, floorY = closed ? yBelt : Math.min(yBelt - .02, d.bedFloor ?? d.clear + .62);
      half.push([xb - .02, yBelt + .012], [xb - .075, yBelt + .012], [xb - .088, Math.max(floorY, yBelt - .012)], [xb - .09, floorY], [xb * .6, floorY], [xb * .3, floorY], [0, floorY]);
    } else {
      // The cabin stands on the body from the windscreen's foot to the rear window's. Its pillars lean
      // in from the belt to the roof, so each window is widest at its foot.
      const g = d.openTop && x>d.header+.03 ? 0 : smooth(d.cowl - .03, d.cowl + .03, x) * (1 - smooth(foot - .03, foot + .03, x));
      const rise = clamp(x < d.peakD ? (yTop - d.cowlY) / Math.max(.1, H - .04 - d.cowlY) : (yTop - footY) / Math.max(.1, H - d.rearDrop - footY));
      // The A-pillar has to read both face-on and at a shallow angle
      // from the driver's eye. Bring the two panes around the corner
      // instead of adding the full roof rail to the windshield surround.
      const ahead = 1 - smooth(d.header, d.header + .27, x);
      const n = lerp(xb * .98, roofWidth(x), rise ** .7), fit = Math.min(1, cabin / .22);
      const rail = Math.min(.105 - .035 * ahead, cabin * .3);
      // Fold the hood sheet between the fender and centre. The two
      // ribs diverge from the lamp corners towards the windscreen.
      const outer=smooth(d.faceRun,d.cowl,x),rear=smooth(foot,L-d.tailRun,x);
      const fold=smooth(d.faceRun,.37,x)*(1-smooth(d.cowl-.37,d.cowl,x));
      const lift=(d.shape==='coupe' ? .035 : d.twoBox ? .024 : .02)*fold;
      const deck=rear*(1-smooth(L-.19,L-.04,x))*.012;
      const hood=[[.9,.5,0],[.76,.84,lift*.34],[.59+outer*.074,.915,lift*.64+deck],
        [.43+outer*.095,.95,-lift*.43],[.32+outer*.045,.985,-lift*.26],[.18,1,0],[0,1,0]]
        .map(([k,share,dy])=>[w*k,yBelt+cabin*share+dy]);
      // Across the roof: its edge, the edge of the glass, the inside of the band round it, and on to the middle.
      // A panel van's rear doors meet at a seam, so its last point stands just off the middle.
      const border = .87 + .052 * ahead, seal = FRIT - .016 * ahead;
      const across = [.985, border, Math.max(.6, border - seal / Math.max(.2, n)), .6, d.cargo && x >= d.rearD ? .035 / Math.max(.2, n) : .3, 0];
      if (across[3] > across[2] - .04) across[3] = across[2] - .12;
      const roof = [[lerp(xb, n, .86), yTop - rail], ...across.map(k => [n * k, yTop - .046 * fit * sample(CROWN, k)])];
      for (let k = 0; k < 7; k++) half.push([lerp(hood[k][0], roof[k][0], g), lerp(hood[k][1], roof[k][1], g)]);
    }
    const bow = d.bow * (1 - smooth(0, .5, x)) - d.sternBow * (1 - smooth(0, .4, L - x));
    // Glass is curved across the car. Everything above the belt bows with it, the hood ahead of the
    // windscreen and the deck behind the rear window included, so the panels stay in one sheet.
    const sweep = bedZone(x) ? 0 : d.screenBow * smooth(d.cowl - .5, d.cowl, x) * (1 - smooth(d.cowl, d.header + .15, x))
      - (d.openTop || d.twoBox || d.shape === 'pickup' ? 0 : d.rearBow * smooth(d.rearD - .15, foot, x) * (1 - smooth(foot, foot + .3, x)));
    const edge = half[11][0] || 1;
    const z = L / 2 - x, point = ([px, py], s, j) => [s * px, py, z - bow * (px / hw) ** 2 + (j > 10 ? sweep * Math.max(0, 1 - (px / edge) ** 2) : 0)];
    return [...half.map((p, j) => point(p, 1, j)), ...half.slice(1, -1).map((p, j) => point(p, -1, j + 1)).reverse()];
  });
  return { stations, rings, glass, pillars, cuts, top, belt, beltLine, width, roofWidth, floor, axles, sideAt: (x, y) => flank(x)(y) };
}

/** Which surface the panel between ring points `j` and `j + 1` is, at `x` metres from the nose. */
function panel(d, shell, x, j) {
  const { glass, pillars, cuts } = shell, within = ([a, b]) => x > a && x < b;
  const arch = shell.axles.some(a => Math.abs(x - a) < d.arch), cut = cuts.some(c => Math.abs(x - c) < .006);
  const bed = d.shape === 'pickup' && x > d.cabEnd + .02;
  if (j === 0) return 'trim';
  if (j === 1 || j === 2) return arch ? 'dark' : 'trim';
  if (j === 3) return d.cladding ? 'trim' : 'paint';
  if (j === 4) return d.cladding || (arch && d.archTrim) ? 'trim' : cut ? 'dark' : 'paint';
  if (j < 9) return cut && (j < 8 || !bed) ? 'dark' : j === 8 && within(glass.dlo) && !bed ? 'gloss' : 'paint';
  // The bed is lined; the tailgate that closes it is painted, its top edge included.
  if (bed) return x > d.L - .07 ? 'paint' : j >= 11 ? 'trim' : j === 9 ? 'gloss' : 'paint';
  if (j === 9) return within(glass.dlo) ? pillars.some(within) ? 'gloss' : 'glass' : 'paint';
  if (j === 10) return d.blackRoof && x > d.cowl ? 'gloss' : 'paint';
  if (j === 11) return d.blackRoof && x > d.header ? 'gloss' : 'paint';
  if (d.cargo && j === 15 && within(glass.rear)) return 'paint';
  // Bonded glass has a black band all round it.
  for (const pane of [glass.screen, glass.rear]) if (within(pane)) return j === 12 || x < pane[0] + glass.band(pane) || x > pane[1] - glass.band(pane) ? 'gloss' : 'glass';
  if (d.sunroof && x > d.header + .12 && x < d.header + .12 + d.sunroof) return j === 12 ? 'gloss' : 'glass';
  return d.blackRoof && x > d.header ? 'gloss' : 'paint';
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** A list of triangles that welds itself into an indexed geometry. */
function mesh(fields) {
  const data = Object.fromEntries(fields.map(f => [f, []])), index = [], seen = new Map(), looks = new Map();
  const sizes = { position: 3, normal: 3, color: 3, aFinish: 3, aPaintWeight: 1, aLampRole: 1 };
  let count = 0;
  return {
    data, index,
    vertex(p, n, tone, surface, weight) {
      // Two corners are one vertex when they agree to half a millimetre, in direction and in finish.
      const where = ((Math.round((p[0] + 8) * 2000) * 32768) + Math.round((p[1] + 8) * 2000)) * 32768 + Math.round((p[2] + 8) * 2000);
      let look = looks.get(tone); if (look === undefined) looks.set(tone, look = looks.size);
      const facing = ((Math.round((n[0] + 1) * 255) * 512 + Math.round((n[1] + 1) * 255)) * 512 + Math.round((n[2] + 1) * 255)) * 64 + look;
      let here = seen.get(where);
      if (!here) seen.set(where, here = []);
      for (let i = 0; i < here.length; i += 2) if (here[i] === facing) { index.push(here[i + 1]); return; }
      here.push(facing, count); index.push(count++);
      data.position.push(p[0], p[1], p[2]); data.normal.push(n[0], n[1], n[2]); data.color.push(tone[0], tone[1], tone[2]);
      // A separate circuit for the high stop and clear reverse lenses.
      if (data.aLampRole) data.aLampRole.push(tone===TONE.stop ? 1 : tone===TONE.reverse ? 2 : 0);
      if (data.aFinish) { data.aFinish.push(surface[0], surface[1], surface[2]); data.aPaintWeight.push(weight); }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      for (const f of fields) g.setAttribute(f, new THREE.Float32BufferAttribute(data[f], sizes[f]));
      g.setIndex(index); g.computeBoundingSphere();
      return g;
    },
  };
}

// One byte per generated triangle preserves the door seams and hood perimeter
// through welding. Imported bodies use their surface metadata and geometry.
export const EXTERIOR_PARTS = ['body','hood','left','right','leftGlass','rightGlass','windshield','rearGlass','leftQuarterGlass','rightQuarterGlass','roofGlass','wipers',
  'leftRear','rightRear','leftFixedGlass','rightFixedGlass'];

/** Skin the loft: smooth where panels meet gently, creased where they do not. */
function skin(d, shell, body) {
  const { rings, stations } = shell, count = rings[0].length, last = rings.length - 1;
  const at = (i, j) => rings[i][(j + count) % count];
  const faces = rings.slice(0, -1).map((_, i) => rings[0].map((__, j) => {
    if(d.openTop){
      const section=Math.min(j,count-1-j),x=(stations[i]+stations[i+1])*.5;
      if(x<d.rearD && (section===9 && x>shell.glass.screen[0] || section>9 && x>d.header+.028))return {n:null};
    }
    const n = cross(sub(at(i + 1, j + 1), at(i, j)), sub(at(i, j + 1), at(i + 1, j)));
    const area = Math.hypot(...n);
    return { n: area > 1e-9 ? n.map(v => v / area) : null, area };
  }));
  const triangles = [];
  for (let i = 0; i < last; i++) {
    const x = (stations[i] + stations[i + 1]) / 2;
    for (let j = 0; j < count; j++) {
      const face = faces[i][j];
      if (!face.n) continue;
      const section = j < HALF - 1 ? j : count - 1 - j;
      const kind = panel(d, shell, x, section), tone = TONE[kind], surface = FINISH[kind], weight = kind === 'paint' ? 1 : 0;
      const corner = (ci, cj) => {
        // Average the faces around this corner that lie within a crease angle of this one.
        const sum = [0, 0, 0];
        for (const fi of [ci - 1, ci]) for (const fj of [cj - 1, cj]) {
          if (fi < 0 || fi >= last) continue;
          const other = faces[fi][(fj + count) % count];
          if (other.n && dot(other.n, face.n) > .72) for (let c = 0; c < 3; c++) sum[c] += other.n[c] * other.area;
        }
        return unit(sum);
      };
      const quad = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => ({ p: at(a, b), n: corner(a, b) }));
      const side = quad[0].p[0] > 0 ? 'left' : 'right';
      const door = x >= shell.cuts[0] && x <= shell.cuts[1] && section >= 5 && section <= (d.openTop?8:10);
      let part = 'body';
      if (kind === 'glass') {
        // The whole pane ahead of the B-pillar moves with the front door.
        if (section === 9) part = side + (x < shell.pillars[0][0] ? 'Glass' : x>shell.cuts[2] ? 'FixedGlass' : 'QuarterGlass');
        else part = x <= d.header ? 'windshield' : x >= d.rearD ? 'rearGlass' : 'roofGlass';
      } else if (door) part = side;
      else if (x > shell.cuts[1] && x <= shell.cuts[2] && section >= 5 && section <= 10) part = side+'Rear';
      else if (x > d.faceRun && x < d.cowl-.03 && section >= 10) part = 'hood';
      body.panels.push(EXTERIOR_PARTS.indexOf(part), EXTERIOR_PARTS.indexOf(part));
      for (const k of [0, 1, 2, 0, 2, 3]) body.vertex(quad[k].p, quad[k].n, tone, surface, weight);
      triangles.push([quad[0].p, quad[1].p, quad[2].p, face.n], [quad[0].p, quad[2].p, quad[3].p, face.n]);
    }
  }
  // Close the nose and the tail.
  for (const [i, facing] of [[0, 1], [last, -1]]) {
    const ring = rings[i], centre = [0, (ring[0][1] + ring[HALF - 1][1]) / 2, ring[0][2] + facing * .012];
    for (let j = 0; j < count; j++) {
      const a = at(i, j), b = at(i, j + 1), tri = facing > 0 ? [centre, a, b] : [centre, b, a];
      const n = unit(cross(sub(tri[1], tri[0]), sub(tri[2], tri[0])));
      if (!Number.isFinite(n[0]) || Math.hypot(...sub(a, b)) < 1e-6) continue;
      // Use a single continuous bumper normal field over the triangle fan.
      for(const p of tri)body.vertex(p,unit([p[0]*.205,(p[1]-centre[1])*.48,facing]),TONE.paint,FINISH.paint,1);
      triangles.push([...tri, n]);
    }
  }
  return triangles;
}

/**
 * Wraps shapes onto one end of the car. A shape is drawn on a cylinder that
 * stands inside the body: an angle round it (0 is dead ahead, 90 is the
 * flank) and a height. Each point is thrown outward onto the skin.
 */
function wrapper(d, triangles, end, body, lamps) {
  const L = d.L, sign = end === 'front' ? 1 : -1, zAxis = sign * (L / 2 - d.W / 2);
  // The skin near this end, sorted into wedges round the axis so a throw tests only what it could hit.
  const WEDGE = 5, wedges = Array.from({ length: Math.ceil(240 / WEDGE) }, () => []), flat = [];
  for (const [a, b, c, n] of triangles) {
    const bearing = v => Math.atan2(v[0], sign * (v[2] - zAxis)) / RAD, turns = [bearing(a), bearing(b), bearing(c)];
    const from = Math.min(...turns), to = Math.max(...turns);
    if (to - from > 180 || to < -118 || from > 118) continue;
    const id = flat.length / 14;
    flat.push(a[0], a[1], a[2], b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2], n[0], n[1], n[2], Math.min(a[1], b[1], c[1]) - 1e-4, Math.max(a[1], b[1], c[1]) + 1e-4);
    for (let w = Math.max(0, Math.floor((from + 119) / WEDGE)); w <= Math.min(wedges.length - 1, Math.floor((to + 121) / WEDGE)); w++) wedges[w].push(id);
  }
  const T = new Float64Array(flat);
  /** Where a level throw from the axis at height `y` last leaves the shell: the outer skin. */
  const cast = (deg, y) => {
    const a = deg * RAD, dx = Math.sin(a), dz = sign * Math.cos(a), list = wedges[Math.floor((deg + 120) / WEDGE)];
    if (!list) return null;
    let best = 0, hit = -1;
    for (const id of list) {
      const o = id * 14;
      if (y < T[o + 12] || y > T[o + 13]) continue;
      const e1x = T[o + 3], e1y = T[o + 4], e1z = T[o + 5], e2x = T[o + 6], e2y = T[o + 7], e2z = T[o + 8];
      // Möller–Trumbore with a level ray: its direction has no y.
      const hx = -dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y, det = e1x * hx + e1y * hy + e1z * hz;
      if (det > -1e-10 && det < 1e-10) continue;
      const sx = -T[o], sy = y - T[o + 1], sz = zAxis - T[o + 2], u = (sx * hx + sy * hy + sz * hz) / det;
      if (u < -1e-4 || u > 1.0001) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dz * qz) / det;
      if (v < -1e-4 || u + v > 1.0001) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) / det;
      if (t > best) { best = t; hit = o; }
    }
    return hit < 0 ? null : { t: best, p: [dx * best, y, zAxis + dz * best], n: [T[hit + 9], T[hit + 10], T[hit + 11]] };
  };
  const reach = new Map();
  // How far out the skin is at bumper height: a point that lands well short of it has flown over the hood.
  const limit = deg => { const k = Math.round(Math.abs(deg) / 3); if (!reach.has(k)) reach.set(k, cast(k * 3, (end === 'front' ? d.nose : d.rearBumper) - .04)?.t ?? 1); return reach.get(k) - (d.wrapDepth ?? .42); };
  /**
   * @param {object} s  a0..a1 degrees and y0..y1 metres at the inner end. `rise` lifts the outer end,
   *   `grow` scales its height, `round` rounds the ends (0..1), `wide` is the width at the bottom
   *   and at the top as shares of the whole, `lean` shifts the top edge outward in degrees. `skirt`
   *   closes its edges back to the skin, so that a shape standing well off it is a solid thing.
   */
  /** How far out the skin is from the axis at this bearing and height: 0 where there is none. */
  wrap.reach = (deg, y) => cast(deg, y)?.t ?? 0;
  /** Where a number plate hangs: the point on the skin dead ahead (or astern) at height `y`, and which way the skin faces there. */
  wrap.plate = (y, off) => { const hit = cast(0, y); return hit && { p: [0, y, hit.p[2] + sign * off], n: unit([0, hit.n[1], hit.n[2]]) }; };
  return wrap;
  function wrap(s) {
    const { a0, a1, y0, y1, kind = 'trim', off = .006, rise = 0, grow = 1, round = 0, lean = 0, both = true, wide = null, skirt = off >= .02 } = s;
    // Never fewer than four columns: a small part laid over a larger one has to turn the same corner it does.
    const cols = Math.max(4, Math.ceil(Math.abs(a1 - a0) / (s.step ?? 3.2)));
    // Rows close enough together to follow the skin over a crease: a few tall facets would bridge it and stand proud.
    const rows = s.rows ?? Math.max(wide || lean ? 2 : 1, Math.min(12, Math.ceil(Math.abs(y1 - y0) * Math.max(1, grow) / .045)));
    const target = FINISH[kind] ? body : lamps, color = TONE[kind], surface = FINISH[kind], centre = (a0 + a1) / 2;
    const emit = (p, n) => target === body ? body.vertex(p, n, color, surface, kind === 'paint' ? 1 : 0) : lamps.vertex(p, n, color);
    for (const mirror of both && (a0 !== -a1) ? [1, -1] : [1]) {
      const us = Array.from({ length: cols + 1 }, (_, c) => c / cols);
      // A rounded end needs columns of its own, however narrow the shape.
      if (round) for (const k of [.12, .4, 1]) { const e = round / 2 * k; if (us.every(u => Math.abs(u - e) > .03)) us.push(e, 1 - e); }
      us.sort((a, b) => a - b);
      /** The shape's points at `u` of the way along it, or null where any of them misses the skin. */
      const column = u => {
        const mid = (y0 + y1) / 2 + rise * u;
        // Rounded ends: the outline closes in like the end of a pill.
        const e = round ? Math.min(u, 1 - u) * 2 / round : 1, r = e < 1 ? Math.sqrt(1 - (1 - e) ** 2) : 1;
        const halfHeight = (y1 - y0) / 2 * lerp(1, grow, u) * Math.max(r, .04), points = [];
        for (let r2 = 0; r2 <= rows; r2++) {
          const v = r2 / rows, y = mid + halfHeight * (v * 2 - 1);
          const deg = (centre + (lerp(a0, a1, u) - centre) * (wide ? lerp(wide[0], wide[1], v) : 1) + lean * (v - .5)) * mirror;
          const hit = cast(deg, y), a = deg * RAD;
          if (!hit || hit.t <= limit(deg)) return null;
          const dir = [Math.sin(a), 0, sign * Math.cos(a)];
          // Stand off along the throw, so a shape that crosses a crease stays in one sheet, and by more where
          // the skin lies aslant to it, so the shape clears the skin by its full margin.
          const k = off / Math.max(.45, dot(hit.n, dir));
          points.push({ p: [hit.p[0] + dir[0] * k, y, hit.p[2] + dir[2] * k], n: hit.n, dir, depth: k + .008 });
        }
        return points;
      };
      // Whole columns only: a shape that runs off the body ends at a clean edge, found to within a hair.
      let grid = us.map(column);
      for (const [from, step] of [[0, 1], [grid.length - 1, -1]]) {
        let c = from; while (grid[c] === null && grid[c + step] === null && c + step >= 0 && c + step < grid.length) c += step;
        if (grid[c] !== null || !grid[c + step]) continue;
        let out = us[c], inside = us[c + step], found = null;
        for (let k = 0; k < 5; k++) { const mid = (out + inside) / 2, trial = column(mid); if (trial) { found = trial; inside = mid; } else out = mid; }
        grid[c] = found;
      }
      // Its own smooth surface, not the facets it was thrown onto.
      const at = (c, r2) => grid[Math.min(grid.length - 1, Math.max(0, c))]?.[Math.min(rows, Math.max(0, r2))];
      grid.forEach((col, c) => col?.forEach((point, r2) => {
        const a = at(c - 1, r2) || point, b = at(c + 1, r2) || point, lo = at(c, r2 - 1), hi = at(c, r2 + 1);
        const n = cross(sub(b.p, a.p), sub(hi.p, lo.p)), length = Math.hypot(...n);
        if (length < 1e-9) return;
        const facing = dot(n, point.dir) < 0 ? -1 / length : 1 / length;
        point.smooth = [n[0] * facing, n[1] * facing, n[2] * facing];
      }));
      const forward = mirror * sign > 0;
      const quad = (q, want = null) => {
        let order = forward ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], n = null;
        if (want) {
          // An edge face: wound so that it looks the way it should, and lit as the flat it is.
          n = unit(cross(sub(q[1].p, q[0].p), sub(q[2].p, q[0].p)));
          if (dot(n, want) < 0) { n = n.map(v => -v); order = [0, 2, 1, 0, 3, 2]; } else order = [0, 1, 2, 0, 2, 3];
        }
        for (const k of order) emit(q[k].p, n || q[k].smooth || q[k].n);
      };
      const back = point => ({ p: [point.p[0] - point.dir[0] * point.depth, point.p[1], point.p[2] - point.dir[2] * point.depth] });
      for (let c = 0; c < grid.length - 1; c++) {
        const here = grid[c], next = grid[c + 1];
        if (!here || !next) continue;
        for (let r2 = 0; r2 < rows; r2++) quad([here[r2], next[r2], next[r2 + 1], here[r2 + 1]]);
        if (!skirt) continue;
        quad([here[rows], next[rows], back(next[rows]), back(here[rows])], [0, 1, 0]);
        quad([here[0], next[0], back(next[0]), back(here[0])], [0, -1, 0]);
        for (const [col, other, open] of [[here, next, !grid[c - 1]], [next, here, !grid[c + 2]]]) if (open) {
          const out = sub(col[0].p, other[0].p);
          for (let r2 = 0; r2 < rows; r2++) quad([col[r2], col[r2 + 1], back(col[r2 + 1]), back(col[r2])], out);
        }
      }
    }
  }
}

/** A part of the shape `s`: the shares [u0, u1] along it and [v0, v1] up it, keeping to its rise and its taper. */
function inset(s, [u0, u1, v0, v1]) {
  const h = s.y1 - s.y0, scale = u => lerp(1, s.grow ?? 1, u), middle = u => (s.y0 + s.y1) / 2 + (s.rise ?? 0) * u + h * scale(u) * ((v0 + v1) / 2 - .5);
  const shift=(s.lean??0)*((v0+v1)*.5-.5);
  return { a0: lerp(s.a0, s.a1, u0)+shift, a1: lerp(s.a0, s.a1, u1)+shift, y0: middle(u0) - h * scale(u0) * (v1 - v0) / 2, y1: middle(u0) + h * scale(u0) * (v1 - v0) / 2,
    rise: middle(u1) - middle(u0), grow: scale(u1) / scale(u0), lean: (s.lean??0)*(v1-v0) };
}

/** A box, or a low ball, of one finish: mirrors, handles, rails, a roof light. */
function solid(target, geometry, kind, matrix) {
  const g = geometry.toNonIndexed().applyMatrix4(matrix), p = g.attributes.position.array, n = g.attributes.normal.array;
  // A finish makes it part of the body; without one it is lit, and goes with the lamps.
  for (let i = 0; i < p.length; i += 3) target.vertex([p[i], p[i + 1], p[i + 2]], [n[i], n[i + 1], n[i + 2]], TONE[kind], FINISH[kind], kind === 'paint' ? 1 : 0);
  g.dispose(); geometry.dispose();
}
const place = (x, y, z, sx, sy, sz, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));

// The nose. Shapes stack outward from the skin: a frame, what fills it, and
// what stands on that. Heights `at(v)` run from the chin (0) to just under the
// hood's leading edge (1); angles are degrees round the nose.
function frontFace(d, wrap) {
  const f = { lamp: 'slim', grille: 'trap', ...d.face }, chin = Math.max(d.noseLow-.019,d.clear+.03), crest = d.hoodF - .065, at = v => lerp(chin, crest, v);
  const tall = crest - chin, big = clamp(tall / .62, .85, 1.6);
  const inner = f.lampIn ?? 24, outer = f.lampOut ?? 63, top = crest - (f.lampDrop ?? .0);
  const layer = (s, kind, off, pad = 0, more = {}) => wrap({ ...s, ...more, y0: s.y0 - pad, y1: s.y1 + pad, a0: s.a0 - pad * 60, a1: s.a1 + pad * 60, kind, off });
  // A lamp unit: a lens, and inside it the lit parts as shares of the lens [u0, u1, v0, v1].
  const unit = (s, lens, parts) => {
    layer(s, f.chrome === false ? 'gloss' : 'chrome', .0035, .007);
    layer(s, lens, .006);
    for (const [kind, ...share] of parts) wrap({ ...inset(s, share), round: kind === 'head' ? .5 : .2, kind, off: .011, rows: 1 });
  };
  const h = (f.lampH ?? { slim: .085, wedge: .15, block: .17, split: .04, stack: .3 }[f.lamp] ?? .1) * big;
  switch (f.lamp) {
    case 'projector': {
      // Projector cans behind a smoked lens and a light guide along the
      // upper edge. The eye follows the crease into the front fender.
      const s={a0:inner,a1:outer,y0:top-h,y1:top,rise:f.lampRise??.038,grow:f.lampGrow??.78,round:.16};
      unit(s,'lens',[['day',.04,.92,.76,.93],['head',.095,.24,.19,.64],['head',.30,.45,.19,.64]]);
      wrap({...inset(s,[.55,.93,.12,.23]),kind:'silver',off:.01,rows:1});
      break;
    }
    case 'blade': {
      const s={a0:inner,a1:outer,y0:top-h,y1:top,rise:f.lampRise??.073,grow:f.lampGrow??.55,round:.37};
      unit(s,'lens',[['head',.15,.46,.36,.78],['day',.08,.93,.07,.235]]);
      wrap({...inset(s,[.045,.095,.21,.83]),kind:'day',off:.011,rows:1});
      break;
    }
    case 'triple': {
      const s={a0:inner,a1:outer,y0:top-h,y1:top,rise:.061,grow:.59,round:.23};
      unit(s,'lens',[['head',.1,.31,.31,.84]]);
      for(const u of [.41,.52,.63])wrap({...inset(s,[u,u+.049,.16,.89]),lean:2.6,kind:'day',off:.012,rows:1});
      break;
    }
    case 'round': {
      const r = (f.lampR ?? .085) * big, a = f.lampAt ?? 34, y = at(f.lampY ?? .8), turn = r / (d.W / 2) / RAD;
      for (const [kind, k, off] of [[f.chrome === false ? 'gloss' : 'chrome', 1.2, .005], ['reflector', 1, .009], ['head', .62, .013]]) wrap({ a0: a - turn * k, a1: a + turn * k, y0: y - r * k, y1: y + r * k, round: 1, kind, off, step: 2.2, rows: 4 });
      if (f.lampTurn !== false) wrap({ a0: a + turn * 1.5, a1: a + turn * 2.2, y0: y - r * .5, y1: y - r * .1, round: 1, kind: 'amber', off: .009, step: 2, rows: 2 });
      break;
    }
    case 'split':
      // A thin running light under the hood, and the main lamp set lower in the bumper.
      unit({ a0: inner, a1: outer, y0: top - h, y1: top, rise: .03, round: .3 }, 'lens', [['day', .04, .9, .25, .75]]);
      unit({ a0: inner + 12, a1: inner + 27, y0: at(.5), y1: at(.5) + .14 * big, round: .35 }, 'lens', [['head', .2, .8, .2, .8]]);
      break;
    case 'stack':
      unit({ a0: outer - 17, a1: outer - 7, y0: top - h, y1: top, round: .2, rows: 4 }, 'lens', [['day', .25, .75, .55, .95], ['head', .2, .8, .1, .5]]);
      break;
    case 'block':
      unit({ a0: inner, a1: outer, y0: top - h, y1: top, round: f.lampRound ?? .1, rise: f.lampRise ?? 0 }, 'reflector', [['head', .08, .6, .14, .86], ['amber', .68, .95, .14, .86]]);
      break;
    case 'wedge':
      // Swept back: low by the grille, tall at the corner.
      unit({ a0: inner, a1: outer, y0: top - h * .55, y1: top, grow: 1.8, rise: f.lampRise ?? .04, round: .3 }, 'reflector', [['head', .12, .55, .15, .85], ['amber', .66, .9, .2, .7]]);
      break;
    default:
      unit({ a0: inner, a1: outer, y0: top - h, y1: top, rise: f.lampRise ?? .028, grow: f.lampGrow ?? .85, round: .3 }, 'lens', [['head', .1, .5, .12, .62], ['day', .06, .94, .72, .92]]);
  }
  // The grille.
  const low = f.grilleLow ?? .6, high = f.grilleTop ?? .98, g0 = at(low), g1 = at(high), half = f.grilleHalf ?? inner - 3.5;
  const frame = f.chrome === false ? 'gloss' : 'chrome', border = f.frame ?? .014;
  const opening = s => { if (border) layer(s, frame, .004, border); wrap({ ...s, kind: f.grilleKind ?? 'gloss', off: .008 }); };
  const bars = (n, y0, y1, a, wide) => { for (let k = 1; k <= n; k++) { const t = k / (n + 1), y = lerp(y0, y1, t), w = wide ? lerp(wide[0], wide[1], t) : 1; wrap({ a0: -a * w + .6, a1: a * w - .6, y0: y - .006, y1: y + .006, kind: f.barKind ?? (f.chrome === false ? 'trim' : 'chrome'), off: .012, rows: 1 }); } };
  switch (f.grille) {
    case 'none': break;
    case 'bar':
      // A band between the lamps, the same height as they are.
      opening({ a0: -half - 3, a1: half + 3, y0: top - h * 1.05, y1: top, wide: [.92, 1] });
      if (f.wing !== false) wrap({ a0: -half - 2, a1: half + 2, y0: top - h * .36, y1: top - h * .08, kind: frame, off: .012, rows: 1 });
      break;
    case 'hex': {
      // A single frame from the hood to the bumper, widest part way down.
      const mid = lerp(g0, g1, f.hexMid ?? .5), w = f.hexWide ?? [.66, 1, .84];
      opening({ a0: -half, a1: half, y0: g0, y1: mid, wide: [w[0], w[1]], rows: 2 }); opening({ a0: -half, a1: half, y0: mid, y1: g1, wide: [w[1], w[2]], rows: 2 });
      wrap({ a0: -half * w[1], a1: half * w[1], y0: mid - .016, y1: mid + .016, kind: f.grilleKind ?? 'gloss', off: .009, rows: 1 });
      bars(f.bars ?? 4, g0, g1, half * w[0]);
      break;
    }
    case 'spindle': {
      // An hourglass: pinched under the hood, flared to the bumper.
      const pinch = lerp(g0, g1, .64);
      opening({ a0: -half, a1: half, y0: g0, y1: pinch, wide: [1.3, .5], rows: 3 }); opening({ a0: -half, a1: half, y0: pinch, y1: g1, wide: [.5, .9], rows: 2 });
      wrap({ a0: -half * .5, a1: half * .5, y0: pinch - .016, y1: pinch + .016, kind: 'gloss', off: .009, rows: 1 });
      break;
    }
    case 'kidney': for (const side of [-1, 1]) {
      const a = [f.kidneyGap ?? 1.2, half].map(v => v * side).sort((p, q) => p - q), s = { a0: a[0], a1: a[1], y0: g0, y1: g1, round: f.kidneyRound ?? .45, both: false, step: 2.2, rows: 3 };
      layer(s, frame, .004, .012); wrap({ ...s, kind: 'gloss', off: .008 });
    } break;
    case 'slots': {
      // Upright slots across the nose.
      const n = f.slots ?? 7, pitch = half * 2 / n;
      for (let k = 0; k < n; k++) { const a = -half + pitch * (k + .5); wrap({ a0: a - pitch * .31, a1: a + pitch * .31, y0: g0, y1: g1, round: .25, kind: 'gloss', off: .008, both: false, step: 1.6, rows: 2 }); }
      break;
    }
    case 'split': {
      // Two openings with a body-coloured bar between them.
      const mid = lerp(g0, g1, f.splitAt ?? .6);
      opening({ a0: -half, a1: half, y0: mid + .028, y1: g1 }); opening({ a0: -half, a1: half, y0: g0, y1: mid - .028, wide: [.86, 1] });
      break;
    }
    case 'mouth':
      // A slot under the hood and a wide opening through the bumper.
      opening({ a0: -half - 3, a1: half + 3, y0: top - h * .8, y1: top - h * .15 });
      opening({ a0: -(f.mouthHalf ?? 36), a1: f.mouthHalf ?? 36, y0: at(f.mouthLow ?? .1), y1: at(f.mouthTop ?? .62), wide: [1, .56], rows: 3 });
      bars(f.bars ?? 4, at(f.mouthLow ?? .1), at(f.mouthTop ?? .62), f.mouthHalf ?? 36, [1, .56]);
      break;
    default:
      opening({ a0: -half, a1: half, y0: g0, y1: g1, wide: f.grilleWide ?? [.72, 1], rows: 3 });
      bars(f.bars ?? 3, g0, g1, half, f.grilleWide ?? [.72, 1]);
  }
  const ey = f.emblemY != null ? at(f.emblemY) : f.grille === 'none' ? crest - .02 : f.grille === 'bar' || f.grille === 'mouth' ? top - h * .45 : f.grille === 'kidney' ? g1 + .05 : lerp(g0, g1, .66), er = (f.emblemR ?? .036) * big;
  if (f.emblem !== false) wrap({ a0: -er * 66, a1: er * 66, y0: ey - er, y1: ey + er, round: 1, kind: 'chrome', off: .016, step: 1.2, rows: 3 });
  // The lower intake, fog lamps and the plate.
  const i0 = at(f.intakeLow ?? .08), i1 = at(f.intakeTop ?? .3), iw = f.intakeHalf ?? 30;
  if (f.intake !== false && f.grille !== 'mouth') wrap({ a0: -iw, a1: iw, y0: i0, y1: i1, wide: f.intakeWide ?? [1, .8], kind: 'gloss', off: .006 });
  if(!f.skid && !d.cargo) {
    // Splitter and a lip along the lower opening, shaped with the bumper.
    wrap({a0:-41,a1:41,y0:at(.014),y1:at(.063),round:.07,kind:'trim',off:.011,rows:1,step:5});
    if(f.grille!=='none' && !f.fog && iw<38 && !['split','stack'].includes(f.lamp)){
      const duct={a0:38,a1:53,y0:at(.135),y1:at(.395),round:.37,lean:3,rise:.026};
      layer(duct,'trim',.006);
      layer(duct,'dark',.012,-.013);
      wrap({...duct,a0:40,a1:51,y0:at(.261),y1:at(.283),kind:'silver',off:.014,rows:1});
    }
  }
  if (f.fog) for (const kind of ['gloss', 'day']) wrap({ a0: 41 - (kind === 'gloss' ? 1.5 : 0), a1: 49 + (kind === 'gloss' ? 1.5 : 0), y0: at(.2) - (kind === 'gloss' ? .015 : 0), y1: at(.2) + .05 + (kind === 'gloss' ? .015 : 0), round: .8, kind, off: kind === 'gloss' ? .005 : .009, step: 2 });
  if (f.skid) wrap({ a0: -34, a1: 34, y0: chin - .01, y1: chin + .07, wide: [.8, 1], kind: 'silver', off: .008 });
  const py = at(f.plateY ?? (f.grille === 'mouth' || f.grille === 'hex' || f.grille === 'spindle' ? .36 : .42));
  // The bracket the plate is screwed to; the plate itself is drawn on it with its own number (vehicle-plates.js).
  wrap({ a0: -10, a1: 10, y0: py - .084, y1: py + .084, kind: 'trim', off: .008, rows: 2, step: 5 });
  return wrap.plate(py, .016);
}

// The tail. A lamp is a housing let into the body, a red lens standing on it, and under the lens what
// lights: a strip that glows whenever the car is lit, the brighter block beside it, a clear reversing
// lamp and, on the makes that fit one, an amber indicator. Angles are degrees round the tail, 0 dead astern.
function rearFace(d, wrap) {
  const r = { lamp: d.twoBox ? 'tall' : 'wrap', ...d.rear };
  const pickup = d.shape === 'pickup', deck = pickup ? d.bedY : d.twoBox ? d.tailY : d.deckY - .035, low = d.rearLow + .04;
  // Where the tail turns into the flank, and whether it turns sharply: a square tail keeps its lamps on its face.
  const corner = Math.atan(d.tailW) / RAD, square = d.tailR < .2;
  const lamp = (s, parts) => {
    wrap({ ...s, a0: s.a0 - .7, a1: s.a1 + .7, y0: s.y0 - .01, y1: s.y1 + .01, kind: r.bezel ?? 'gloss', off: .004 });
    wrap({ ...s, kind: 'redlens', off: .009, skirt: true });
    for (const [kind, ...share] of parts) if (kind) wrap({ ...inset(s, share), kind, off: .016, round: kind === 'reverse' ? .25 : .18, rows: share[3] - share[2] > .5 ? undefined : 1 });
  };
  const turn = r.amber ? 'amberlens' : null;
  const y1 = deck - (r.lampDrop ?? (d.twoBox ? .07 : .05)), h = r.lampH ?? .14;
  const inner = r.lampIn ?? 30, outer = r.lampOut ?? (square ? corner - 1 : Math.min(74, corner + 32));
  switch (r.lamp) {
    case 'fin': {
      const s={a0:inner,a1:outer,y0:y1-h,y1,rise:r.rise??.035,grow:r.grow??1.65,round:.12};
      wrap({...inset(s,[.41,1.01,-.37,.03]),kind:'gloss',off:.017,rows:1});
      lamp(s,[['tail',.04,.94,.72,.92],['tail',.08,.8,.45,.58],['reverse',.11,.32,.11,.33]]);
      break;
    }
    case 'hook':
      // A folded running light around a clear inset, with the outer
      // return rising up the rear shoulder.
      lamp({a0:inner,a1:outer,y0:y1-h,y1,round:.19,rise:r.rise??.023,grow:r.grow??1.28},[
        ['tail',.042,.94,.79,.95],['tail',.55,.73,.19,.81],
        ['tail',.19,.73,.08,.22],['reverse',.1,.38,.38,.61]]);
      break;
    case 'blade':
      lamp({a0:inner,a1:outer,y0:y1-h,y1,round:.17,rise:r.rise??.038,grow:r.grow??1.46},[
        ['tail',.05,.97,.74,.93],['tail',.43,.9,.19,.45],
        ['reverse',.16,.39,.15,.55],[turn,.44,.87,.5,.63]]);
      break;
    case 'triple': {
      // Three projecting, raked red lenses on a gloss black surround.
      wrap({a0:-outer,a1:outer,y0:y1-h-.023,y1:y1+.017,wide:[.94,1],rows:3,kind:'gloss',off:.006});
      const pitch=(outer-inner)/3;
      for(let i=0;i<3;i++){
        const a0=inner+pitch*(i+.085);
        const s={a0,a1:a0+.59*pitch,y0:y1-h+i*.014,y1:y1-i*.005,lean:1.95,round:.17};
        wrap({...s,kind:'redlens',off:.017,skirt:true,rows:2});
        wrap({...inset(s,[.17,.82,.093,.92]),kind:'tail',off:.024,skirt:false,rows:2});
      }
      wrap({a0:8.1,a1:12.1,y0:y1-h+.015,y1:y1-h+.052,kind:'reverse',off:.012,rows:1});
      break;
    }
    case 'pair': {
      // Two separate housings either side of the deck lid.
      const pitch=(outer-inner)/2;
      for(let i=0;i<2;i++){
        const a0=inner+i*pitch;
        lamp({a0,a1:a0+pitch*.85,y0:y1-h+i*.024,y1:y1+i*.008,
          rise:.021,lean:2,round:.28},[
          ['tail',.055,.92,.66,.87],['tail',.4,.91,.14,.33],
          [i?'tail':'reverse',.09,.34,.14,.54]]);
      }
      break;
    }
    case 'bar':
      // A strip of light from side to side, and a lamp at each end of it.
      wrap({ a0: -outer, a1: outer, y0: y1 - h * .46, y1: y1 - h * .04, kind: 'redlens', off: .007 });
      wrap({ a0: -outer + 3, a1: outer - 3, y0: y1 - h * .32, y1: y1 - h * .18, kind: 'tail', off: .011, rows: 1 });
      lamp({ a0: inner + 8, a1: outer, y0: y1 - h, y1, round: .25, rise: r.rise ?? .01 }, [['tail', .06, .96, .66, .9], ['tail', .5, .96, .14, .5], ['reverse', .08, .4, .14, .5]]);
      break;
    case 'tall': case 'block': if (r.lamp === 'tall' || square || d.twoBox) {
      const a0 = square ? corner - 13 : corner + 2, a1 = square ? corner - 1 : corner + 15, mid = (a0 + a1) / 2;
      // As far up the corner as the body stands upright: on a fastback that is no way at all, and it has the lamp of a saloon.
      const face = wrap.reach(mid, y1 - .06);
      let up = 0; while (up < (r.lampUp ?? .34) && wrap.reach(mid, y1 + up + .03) > face - .1 - up * .28) up += .03;
      if (r.lamp === 'tall' && up >= .15) {
        // Up the corner of the body beside the tailgate glass, with a short lamp on the tailgate at its foot.
        lamp({ a0, a1, y0: y1 - (r.lampH ?? .16), y1: y1 + up, round: .12 }, [['tail', .3, .7, .44, .95], ['tail', .16, .84, .08, .3], [turn, .2, .8, .33, .41]]);
        if (square) lamp({a0:a0-8,a1:a0-1,y0:y1-.1,y1:y1-.026,round:.23},[['reverse',.1,.9,.19,.81]]);
        else lamp({ a0: a0 - 15, a1: a0 - 1.5, y0: y1 - .13, y1: y1 - .01, round: .2 }, [['reverse', .1, .52, .2, .8], ['tail', .6, .94, .2, .8]]);
        break;
      }
      if (r.lamp === 'block') {
        // An upright lamp at the corner: tail lamp, indicator and reversing lamp one above the other.
        const tall = Math.min(r.lampH ?? .4, y1 - d.rearBumper - .04);
        lamp({ a0, a1, y0: y1 - tall, y1, round: .08 }, [['tail', .16, .84, .62, .93], [turn || 'tail', .16, .84, .36, .56], ['reverse', .16, .84, .08, .29]]);
        break;
      }
    }
    // Falls through: a tail with no upright corner wears its lamp round it.
    default:
      // Round the corner, taller at the flank: a strip along its head, the block under it, and the small lamps inboard.
      lamp({ a0: inner, a1: outer, y0: y1 - h, y1, round: .28, grow: r.grow ?? 1.3, rise: r.rise ?? .02 }, [['tail', .05, .96, .7, .9], ['tail', .52, .96, .13, .52], ['reverse', .07, .26, .15, .5], [turn, .3, .47, .15, .5]]);
      break;
  }
  if (r.strip) wrap({ a0: -inner + 1, a1: inner - 1, y0: y1 - h * .62, y1: y1 - h * .38, kind: r.strip === 'chrome' ? 'chrome' : 'gloss', off: .009, rows: 1 });
  const py = r.plateY ?? (pickup ? d.rearBumper + .04 : lerp(d.rearBumper, deck, d.twoBox ? .5 : .42));
  if (!pickup) {
    // The plate sits in a recess under a lip that carries its lamps.
    wrap({ a0: -9.5, a1: 9.5, y0: py - .1, y1: py + .1, kind: 'gloss', off: .005, rows: 2, round: .08 });
    wrap({ a0: -8.6, a1: 8.6, y0: py + .092, y1: py + .112, kind: r.strip === 'chrome' ? 'chrome' : 'trim', off: .016, rows: 1, skirt: true });
  }
  const plate = wrap.plate(py, pickup ? .04 : .013);
  if (r.emblem !== false && !pickup) wrap({ a0: -2.4, a1: 2.4, y0: py + .16, y1: py + .232, round: 1, kind: 'chrome', off: .012, step: 1.2, rows: 3 });
  if (pickup) {
    // A step bumper standing off the tailgate, the handle in the gate, and a reflector at each end of the bumper.
    wrap({ a0: -corner - 6, a1: corner + 6, y0: d.rearBumper - .1, y1: d.rearBumper + .09, kind: r.bumper ?? 'chrome', off: .03, skirt: true });
    wrap({ a0: -13, a1: 13, y0: d.rearBumper - .05, y1: d.rearBumper + .1, kind: 'trim', off: .033, rows: 1 });
    wrap({ a0: -5.5, a1: 5.5, y0: d.bedY - .13, y1: d.bedY - .07, kind: 'gloss', off: .006, rows: 1, round: .3 });
    return plate;
  }
  // The lower valance, dark, with a reflector at each corner and the exhaust through it.
  const valance=r.valanceH??(d.lip ? .139 : .11);
  // Trace the edge of the trunk below the plate. Break the long flat
  // bumper into a painted return, lower apron and recessed reflectors.
  const seam=Math.min(py-.109,low+valance+.117);
  const cut=Math.min(corner-7,d.twoBox ? 32 : 27);
  if(seam>low+valance+.025 && y1-h>seam+.055){
    wrap({a0:-cut,a1:cut,y0:seam,y1:seam+.007,kind:'dark',rows:1,step:5,off:.003});
    wrap({a0:cut+1.28,a1:cut+1.69,lean:3,y0:seam,y1:y1-h-.006,kind:'dark',rows:3,off:.003});
  }
  // It stops short of the corner, where the body turns under faster than a flat band can follow.
  if (r.valance !== false) wrap({ a0: -corner + 5, a1: corner - 5, y0: low, y1: low + valance, wide: [1, .92], round: .12, kind: 'trim', off: .007 });
  const accentY=low+valance;
  wrap({a0:corner-5,a1:corner+16,y0:accentY-.014,y1:accentY+.047,kind:'gloss',off:.006,rise:.026,round:.52,rows:1});
  wrap({a0:corner-3,a1:corner+13,y0:accentY+.008,y1:accentY+.036,kind:'redlens',off:.011,rise:.021,round:.3,rows:1});
  if(d.lip)wrap({a0:-18,a1:18,y0:low+.015,y1:low+.068,kind:'silver',off:.012,wide:[.83,1],rows:1});
  const pipes = r.exhaust ?? 1;
  if (pipes && r.valance !== false) for (const side of pipes > 1 ? [-1, 1] : [1]) {
    const a = [18, 26].map(v => v * side).sort((p, q) => p - q);
    wrap({ a0: a[0], a1: a[1], y0: low + .012, y1: low + .068, round: .9, kind: 'chrome', off: .012, both: false, step: 1.6, rows: 3 });
    wrap({ a0: a[0] + 1.2, a1: a[1] - 1.2, y0: low + .022, y1: low + .058, round: .9, kind: 'dark', off: .014, both: false, step: 1.6, rows: 2 });
  }
  return plate;
}

/** Triangles for a design: the painted shell with its glass and trim, and the lamps. */
export function buildVehicle(design) {
  const d = resolveDesign(design), shell = loft(d);
  const body = mesh(['position', 'normal', 'color', 'aFinish', 'aPaintWeight']), lamps = mesh(['position', 'normal', 'color', 'aLampRole']);
  body.panels = [];
  const triangles = skin(d, shell, body);
  const plates = { front: frontFace(d, wrapper(d, triangles, 'front', body, lamps)), rear: rearFace(d, wrapper(d, triangles, 'rear', body, lamps)) };
  const z = x => d.L / 2 - x, { width, belt, top, roofWidth } = shell;
  const trim = (p,n,kind) => body.vertex(p,n,TONE[kind],FINISH[kind],kind==='paint'?1:0);
  const wiperStart=body.index.length/3;
  frontWipers(trim,shell);
  for(let i=wiperStart;i<body.index.length/3;i++)body.panels[i]=EXTERIOR_PARTS.indexOf('wipers');
  const emitStop=(p,n,kind)=>{
    if(kind==='stop')lamps.vertex(p,n,TONE.stop);
    else trim(p,n,kind);
  };
  if(d.openTop){
    cockpitTrim(emitStop,d,shell,(side,draw)=>{
      const start=body.index.length/3;
      draw();
      const part=EXTERIOR_PARTS.indexOf(side>0?'left':'right');
      for(let i=start;i<body.index.length/3;i++)body.panels[i]=part;
    });
  }
  else if(d.lip && d.twoBox)roofLip(emitStop,d,shell);
  else highStop(emitStop,shell);
  const bonnet=body.index.length/3;
  hoodSeams(trim,d,shell);
  for(let i=bonnet;i<body.index.length/3;i++)body.panels[i]=EXTERIOR_PARTS.indexOf('hood');
  function accent(side,from,to,height,thickness,kind,door) {
    const steps=Math.ceil((to-from)/.21);
    let previous;
    for(let i=0;i<=steps;i++){
      const x=lerp(from,to,i/steps),y=height(x);
      const edge=dy=>[side*(shell.sideAt(x,y+dy)+.012),y+dy,z(x)];
      const next=[edge(0),edge(thickness)];
      if(previous) {
        const [a,b]=previous,[c,e]=next;
        const normal=unit([side,.24,0]);
        for(const p of side===1?[a,c,e,a,e,b]:[a,e,c,a,b,e])body.vertex(p,normal,TONE[kind],FINISH[kind],0);
        if(door) {
          const start=body.index.length/3;
          body.panels[start-2]=door;body.panels[start-1]=door;
        }
      }
      previous=next;
    }
  }
  // Door mirrors, on a short arm from the corner of the glass. Retain
  // the exact mounting point so the seat view can use the same aperture.
  const mx = d.cowl + .2, my = belt(mx) + .09;
  const mirror = { x:width(mx)+.106, y:my, z:z(mx) };
  let pull, rearPull;
  for (const side of [-1, 1]) {
    const mirrorStart = body.index.length/3, door = EXTERIOR_PARTS.indexOf(side > 0 ? 'left' : 'right');
    mirrorHousing(trim,side,mirror.x,mirror.y,mirror.z,d.mirrorKind ?? 'paint');
    solid(body, new THREE.BoxGeometry(.1, .025, .05), 'gloss', place(side * (width(mx) + .0), my - .03, z(mx), 1, 1, 1));
    if(d.openTop)solid(body, new THREE.BoxGeometry(.054,.082,.075), 'gloss', place(side*(width(mx)-.041),my-.058,z(mx),1,1,1));
    for (let i=mirrorStart; i<body.index.length/3; i++) body.panels[i] = door;
    // A handle on each door, just under the belt line.
    const doors = d.doors === 2 ? [shell.cuts[1]] : [shell.cuts[1], shell.cuts[2]];
    for (const [i,c] of doors.entries()) {
      const hx = c - .17, hy = lerp(shell.floor(hx), belt(hx), .76), start = body.index.length/3;
      const grip=shell.sideAt(hx,hy);
      doorPull(trim,side,grip,hy,z(hx),d.handles ?? 'paint');
      const panel=i===0?door:EXTERIOR_PARTS.indexOf(side>0?'leftRear':'rightRear');
      if(side===1){
        const point={x:grip+.041,y:hy,z:z(hx)};
        if(i===0)pull=point;
        else rearPull=point;
      }
      for(let t=start;t<body.index.length/3;t++)body.panels[t]=panel;
      const from=Math.max(shell.cuts[i],shell.glass.dlo[0]),to=Math.min(c,shell.glass.dlo[1]);
      if(to>from)accent(side,from+.007,to-.007,x=>belt(x)-.029,.013,d.blackRoof?'gloss':'silver',panel);
    }
    const rockerA=d.FO+d.arch+.044,rockerB=d.FO+d.WB-d.arch-.044;
    if(rockerB>rockerA)accent(side,rockerA,rockerB,x=>shell.floor(x)+.042,.031,'trim',0);
    if (d.rails && !d.cargo) {
      const from = d.header + .12, to = d.rearD - .12;
      for (let k = 0; k < 3; k++) {
        const a = lerp(from, to, k / 3), b = lerp(from, to, (k + 1) / 3), m = (a + b) / 2;
        solid(body, new THREE.BoxGeometry(.035, .028, b - a + .01), d.railKind ?? 'trim', place(side * roofWidth(m) * .9, top(m) + .012, z(m), 1, 1, 1));
      }
    }
  }
  if (d.twoBox && !d.cargo && d.shape !== 'van') {
    // The wiper parked along the foot of the tailgate glass.
    const pane = shell.glass.rear, at = pane[1] - shell.glass.band(pane) * 1.5, slope = Math.atan2(top(at - .02) - top(at + .02), .04);
    const park = new THREE.Matrix4().compose(new THREE.Vector3(.06, top(at) + .016 * Math.cos(slope), z(at) - .016 * Math.sin(slope) - d.sternBow * .1), new THREE.Quaternion().setFromEuler(new THREE.Euler(-slope, 0, 0)), new THREE.Vector3(1, 1, 1));
    solid(body, new THREE.BoxGeometry(.36, .014, .02), 'dark', park);
    solid(body, new THREE.CylinderGeometry(.022, .026, .02, 10), 'dark', park.clone().multiply(new THREE.Matrix4().makeTranslation(-.18, -.004, .0)));
  }
  // Where a patrol car's light bar sits, and anything else that stands on the roof amidships.
  const barAt = d.L / 2 + .2, roof = d.openTop?d.H:top(barAt);
  if (d.livery === 'taxi') {
    const at=Math.min(d.header+.32,d.rearD-.2);
    const finishes={steel:'silver',rubber:'dark',ink:'dark',trim:'trim',paint:'paint'};
    const emit=(p,n,material)=>{
      const kind=finishes[material];
      if(material==='cab')lamps.vertex(p,n,TONE.cab);
      else body.vertex(p,n,TONE[kind],FINISH[kind],kind==='paint'?1:0);
    };
    plates.cab=cabTop(top(at),z(at),emit);
    const [front,pillar]=shell.cuts, middle=(front+pillar)*.5;
    const badge=lerp(shell.floor(middle),belt(middle),.51);
    const scale=Math.min(1.08,(pillar-front)*1.26,(belt(middle)-shell.floor(middle))*1.62);
    for(const side of [-1,1]){
      const start=body.index.length/3,door=EXTERIOR_PARTS.indexOf(side>0?'left':'right');
      cabDoor((u,v,offset)=>{
        const x=middle+side*u,y=badge+v;
        return [side*(shell.sideAt(x,y)+offset),y,z(x)];
      },emit,side,scale);
      for(let i=start;i<body.index.length/3;i++)body.panels[i]=door;
    }
  }
  if (d.livery === 'police' || d.livery === 'emergency-service') {
    // Two blue stripes from wheel to wheel, and the bar the beacons stand on.
    const from = d.FO + d.arch + .06, to = d.FO + d.WB - d.arch - .06, pieces = Math.ceil((to - from) / .3);
    for (const side of [-1, 1]) for (let k = 0; k < pieces; k++) for (const [drop, tall] of [[.2, .055], [.29, .03]]) {
      const at = lerp(from, to, (k + .5) / pieces), y = belt(at) - drop;
      solid(body, new THREE.BoxGeometry(.01, tall, (to - from) / pieces + .004), 'stripe', place(side * (shell.sideAt(at, y) + .002), y, z(at), 1, 1, 1));
    }
    solid(body, new THREE.BoxGeometry(1.16, .05, .27), 'check', place(0, roof + .035, z(barAt), 1, 1, 1));
    // Unlit lenses: a car near enough to flash carries its own lights over these (world.js).
    for (const [side, kind] of [[-1, 'blue'], [1, 'red']]) solid(body, new THREE.BoxGeometry(.4, .12, .22), kind, place(side * .38, roof + .13, z(barAt), 1, 1, 1));
  }
  return { design: d, shell, body, lamps, roof, plates, mirror, pull, rearPull };
}

/** A design as the game draws it: the same form as a decoded exterior file. */
export function generateVehicle(spec) {
  const built = buildVehicle(spec.design);
  const geometry = built.body.geometry();
  const panels = new Uint8Array(geometry.index.count/3);
  panels.set(built.body.panels);
  geometry.userData.panels = panels;
  const {screen,band}=built.shell.glass;
  const sill=built.shell.top(screen[0]+band(screen));
  return { id: spec.id, body: geometry, lamps: built.lamps.geometry(), wheels: spec.wheels || designWheels(built.design), roof: built.roof, plates: built.plates,
    layout: { sill, width: built.design.W/2, height: built.design.H, mirror: built.mirror, pull: built.pull,
      openTop: built.design.openTop,
      seatZ: built.design.openTop ? built.design.L/2-built.design.seatD : undefined,
      singleCab: built.design.openTop==='roadster' || built.design.shape === 'pickup' && built.design.doors === 2,
      belt: Math.min(built.shell.belt(built.shell.cuts[0]),built.shell.belt(built.shell.cuts[1])),
      hinge: built.design.L/2-built.shell.cuts[0],
      rearPull: built.rearPull, rearLatch: built.rearPull ? built.design.L/2-built.shell.cuts[2] : null,
      latch: built.design.L/2-built.shell.cuts[1], cowl: built.design.L/2-built.design.cowl } };
}
