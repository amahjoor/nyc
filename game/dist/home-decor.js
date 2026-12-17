// How a home is furnished by the player who lives in it.
//
// A furnished floor is a list of pieces. A piece is one thing from the catalogue with where it
// stands in the home's own frame: `a` across the frontage and `b` from the street windows to the
// rear hall, in metres, with the room it takes up along those two axes (`w`, `d`), its height,
// its quarter turns, the height it rests at (`y`, zero on the floor) and the piece it rests on
// (`on`, an index into the same list, or -1). What rests on a piece goes where the piece goes.
// A turn need not be a whole quarter. A piece placed freely may stand a sixth of a quarter (15
// degrees) or more off the square: `w` and `d` are then what it takes up at its last whole
// quarter turn, and it is turned on from there about its middle.
// A piece that hangs on a wall has -2 there: `y` is its lower edge, it lies flat against the
// wall face behind it, and it faces the way its turn says. (-1 with a height is something set
// on a counter that is part of the home.)
//
// Nothing here draws or reads input. The designer, the save file and the lobby all use it.
import { kindOf, movable, footprint, furnitureSku } from './home-catalog.js';

export const MAX_PIECES = 160;
// To the centimetre, and never a negative zero, which a save file would not give back.
const cm = value => Math.round(value * 100) / 100 || 0;
const sortOf = piece => kindOf(piece.model).sort;
const nameOf = model => kindOf(model).name.toLowerCase();
// How far past its last whole quarter turn a piece stands, as a part of a quarter.
const offSquare = piece => ((piece.turn || 0) % 1 + 1) % 1;
// Turns in sixths of a quarter, from 0 up to 4.
const turned = turn => Math.round((((turn % 4) + 4) % 4) * 6) / 6 % 4;
// A point given from the middle of a piece, in that piece's own frame once it is turned off the square.
function intoFrame(piece, da, db) {
  const angle = offSquare(piece) * Math.PI / 2, c = Math.cos(angle), s = Math.sin(angle);
  return [da * c - db * s, da * s + db * c];
}
/** The room a piece takes up along the home's two axes. Off the square, that is the square round its turned outline. */
export function extent(piece) {
  const part = offSquare(piece);
  if (!part) return piece;
  const angle = part * Math.PI / 2, c = Math.cos(angle), s = Math.sin(angle);
  return { ...piece, w: piece.w * c + piece.d * s, d: piece.w * s + piece.d * c };
}
// Two rectangles sharing more than a sliver of floor.
const overlaps = (p, q, slack = .012) => { p = extent(p); q = extent(q); return Math.abs(p.a - q.a) < (p.w + q.w) / 2 - slack && Math.abs(p.b - q.b) < (p.d + q.d) / 2 - slack; };
/** What `on` says of a piece that hangs on a wall. */
export const HUNG = -2;
/** Whether a piece hangs on a wall. */
export const isHung = piece => piece.on === HUNG;
// A small thing wholly on a top. A table turned off the square is measured in its own frame.
function within(p, q, margin = 0) {
  const [da, db] = offSquare(q) ? intoFrame(q, p.a - q.a, p.b - q.b) : [p.a - q.a, p.b - q.b];
  return Math.abs(da) <= q.w / 2 - margin - p.w / 2 + .006 && Math.abs(db) <= q.d / 2 - margin - p.d / 2 + .006;
}

/** A new piece of this model at a place, at its catalogue size. */
export function newPiece(model, a = 0, b = 0, turn = 0) {
  const { w, d } = footprint(model, turn);
  return { model, a: cm(a), b: cm(b), w, d, h: kindOf(model).h, turn: turned(turn), y: 0, on: -1 };
}

/** The furniture an open house is staged with, as pieces a player can own. */
export function stagedPieces(plan) {
  const pieces = plan.things.filter(t => t.kind === 'model' && movable(t.model))
    .map(t => ({ model: t.model, a: cm(t.a), b: cm(t.b), w: cm(t.w), d: cm(t.d), h: cm(t.h), turn: t.turn || 0, y: cm(t.y || 0), on: -1 }));
  pieces.forEach((piece, index) => {
    if (!(piece.y > 0)) return;
    // Staging sets things on the middle of a table or along a shelf: the nearest piece under it carries it.
    let nearest = Infinity;
    pieces.forEach((base, at) => {
      if (at === index || base.y > 0 || sortOf(base) !== 'floor' || Math.abs(piece.a - base.a) > base.w / 2 || Math.abs(piece.b - base.b) > base.d / 2) return;
      const gap = Math.hypot(piece.a - base.a, piece.b - base.b);
      if (gap < nearest) { nearest = gap; piece.on = at; }
    });
  });
  return pieces;
}

/** What a home is handed over with: somewhere to sleep, a lamp, and the boxes you moved in with. */
export function starterPieces(plan, withBed = true) {
  const staged = stagedPieces(plan), kit = [];
  const bed = withBed && staged.find(piece => kindOf(piece.model).bed);
  if (bed) kit.push({ ...bed, on: -1 });
  if (plan.level) return kit;
  const lamp = staged.find(piece => piece.model === 'lampRoundFloor');
  if (lamp) kit.push({ ...lamp, on: -1 });
  // The boxes stand where the coffee table will go one day.
  const table = staged.find(piece => piece.model.startsWith('tableCoffee'));
  if (table) {
    const along = table.w >= table.d;
    for (const side of [-1, 1]) {
      const box = newPiece('cardboardBoxClosed', table.a + (along ? side * .34 : 0), table.b + (along ? 0 : side * .34), along ? 0 : 1);
      if (!placeProblem(plan, kit, box)) kit.push(box);
    }
  }
  return kit;
}

/** Pieces as the things a home plan is built, walked and drawn from. */
export function thingsFor(pieces) {
  return pieces.map((piece, index) => ({ kind: 'model', model: piece.model, a: piece.a, b: piece.b, w: extent(piece).w, d: extent(piece).d, h: piece.h,
    turn: Math.floor(piece.turn), y: piece.y, solid: sortOf(piece) === 'floor' && !(piece.y > 0), piece: index,
    // Off the square: walked round as the square about it, drawn at its own size and turned on by `spin`.
    ...(offSquare(piece) ? { spin: offSquare(piece) * Math.PI / 2, size: [piece.w, piece.d] } : {}),
    // Something bought elsewhere is drawn from the shop's own model of it, not from the furniture set.
    ...(kindOf(piece.model).good ? { good: furnitureSku(piece.model) } : {}),
    ...(isHung(piece) ? { hung: true } : {}),
    ...(piece.on >= 0 ? { support: pieces[piece.on].model } : {}) }));
}

// The surfaces a thing can be set on: each shelf of each piece or fixture that offers one.
function surfaces(plan, pieces, skip) {
  const found = [];
  const offer = (thing, on) => {
    const kind = kindOf(thing.model);
    // A table offers its top where it stands, a wall shelf where it hangs. Nothing is set on what is itself set on something.
    if (!kind?.top || thing.y > 0 && !(kind.hang && on >= 0 && isHung(thing))) return;
    const scale = thing.h / kind.h;
    kind.top.forEach((height, shelf) => found.push({ a: thing.a, b: thing.b, w: thing.w, d: thing.d, turn: on >= 0 ? thing.turn : 0, y: cm((thing.y || 0) + height * scale), on, shelf,
      inset: kind.inset || 0, clearance: kind.top[shelf + 1] !== undefined ? (kind.top[shelf + 1] - height) * scale - .03 : Infinity, model: thing.model }));
  };
  pieces.forEach((piece, index) => { if (!skip.has(index)) offer(piece, index); });
  for (const thing of plan.things) if (thing.kind === 'model' && !movable(thing.model) && thing.solid) offer(thing, -1);
  return found;
}

/** The indexes of everything resting on this piece, directly or on something that does. */
export function carried(pieces, index) {
  const group = new Set([index]);
  for (let grew = true; grew;) {
    grew = false;
    pieces.forEach((piece, at) => { if (!group.has(at) && group.has(piece.on)) { group.add(at); grew = true; } });
  }
  group.delete(index);
  return group;
}

/**
 * Where a piece may go. `piece` has the place being tried; `index` is its place in the list when
 * it is already in the home, so that it is not in its own way. Returns a short reason it cannot
 * go there, or nothing. For something that sits on a surface, `rest` receives the height and
 * the piece it would rest on. With `rest.free` the piece is being placed freely: it may stand
 * over other furniture, the fittings and the partitions, and has only to be inside the home, on
 * something if it is small, and out of the way in.
 */
export function placeProblem(plan, pieces, piece, index = -1, rest = {}) {
  const kind = kindOf(piece.model);
  if (!kind || kind.sort === 'fixed') return 'This cannot be moved';
  if (kind.sort === 'wall') return 'Hang it on a wall';
  const own = index >= 0 ? carried(pieces, index).add(index) : new Set();
  if (kind.sort === 'top') {
    const spots = surfaces(plan, pieces, own).filter(surface => within(piece, surface, surface.inset) && surface.clearance >= piece.h)
      .sort((p, q) => (rest.shelf === undefined ? 0 : Math.abs(p.shelf - rest.shelf) - Math.abs(q.shelf - rest.shelf)) || q.y - p.y);
    if (!spots.length) {
      // A framed print, a record or a guitar can stand on the floor against the wall or the sofa.
      if (!kind.floor) return 'Set it on a table, a shelf or a counter';
      const problem = floorProblem(plan, pieces, piece, own, rest.free);
      if (!problem) Object.assign(rest, { y: 0, on: -1, shelf: undefined });
      return problem;
    }
    for (const spot of spots) {
      const taken = !rest.free && pieces.some((other, at) => !own.has(at) && other.y > 0 && !isHung(other) && Math.abs(other.y - spot.y) < .02 && overlaps(piece, other));
      if (!taken) { Object.assign(rest, { y: spot.y, on: spot.on, shelf: spot.shelf }); return ''; }
    }
    return 'No room on this surface';
  }
  const problem = floorProblem(plan, pieces, piece, own, rest.free);
  if (!problem) Object.assign(rest, { y: 0, on: -1 });
  return problem;
}

// Why something cannot stand on the floor here, or nothing.
function floorProblem(plan, pieces, piece, own, free = false) {
  const room = extent(piece);
  if (Math.abs(room.a) + room.w / 2 > plan.width / 2 - .01 || room.b - room.d / 2 < .01 || room.b + room.d / 2 > plan.depth - .01) return 'Outside the walls';
  if(plan.frontDoor && overlaps(piece,{a:plan.frontDoor.a,b:.7,w:.86,d:1.38}))return 'Keep the front door clear';
  if(plan.stairs){
    const {portal,gap}=plan.stairs;
    const span=Math.abs(portal-plan.entry.a);
    if(overlaps(piece,{a:(portal+plan.entry.a)*.5,b:plan.depth-.72,w:span+.66,d:.73}) ||
      overlaps(piece,{a:portal,b:plan.depth-.29,w:gap,d:.58}))return 'Keep the way to the stairs clear';
  }
  // Free placement still leaves the front door open.
  if (free) return overlaps(piece, { a: plan.entry.a, b: plan.entry.b, w: .9, d: .9 }) || overlaps(piece, { a: plan.entry.a, b: plan.depth - .5, w: 1, d: 1 }) ? 'Keep the way in clear' : '';
  for (const thing of plan.things) {
    // Furniture is judged from the list of pieces, whether or not this plan was built from it.
    if (thing.piece !== undefined || thing.kind === 'model' && movable(thing.model) || !thing.solid || !overlaps(piece, thing)) continue;
    return thing.kind === 'wall' ? 'In a wall' : thing.kind === 'landing' ? 'On the stairs' : 'In the way of the ' + (kindOf(thing.model) ? nameOf(thing.model) : 'fittings');
  }
  // The way in, and a step either side of every doorway, stay open.
  if (overlaps(piece, { a: plan.entry.a, b: plan.entry.b, w: .9, d: .9 }) || overlaps(piece, { a: plan.entry.a, b: plan.depth - .5, w: 1, d: 1 })) return 'Keep the way in clear';
  for (const door of plan.openings || []) {
    const gap = door.axis === 'b' ? { a: door.a, b: door.b, w: door.width - .3, d: .9 } : { a: door.a, b: door.b, w: .9, d: door.width - .3 };
    if (overlaps(piece, gap)) return 'Blocks a doorway';
  }
  const other = pieces.find((other, at) => !own.has(at) && !(other.y > 0) && overlaps(piece, other));
  if (other) return 'Overlaps the ' + nameOf(other.model);
  // A sofa goes under a picture. A bookcase tall enough to hide it does not.
  const hidden = pieces.find((other, at) => !own.has(at) && isHung(other) && other.y < piece.h - .01 && overlaps(piece, before(other), .004));
  return hidden ? 'Covers the ' + nameOf(hidden.model) : '';
}
// The room in front of something on a wall, a step deep: what stands there, if it is tall enough, hides it.
const before = hung => hung.turn % 2 ? { ...hung, w: hung.w + .5 } : { ...hung, d: hung.d + .5 };

/**
 * The faces of the walls something can hang on: the side walls, the rear wall either side of the door, and both faces of
 * each partition. `run` is the axis a face runs along, `at` where it stands on the other axis, `out` the way it faces
 * along that axis, and `from` and `to` its ends. The street side is windows, and so is the first stretch of one side
 * wall in a corner home; a wall with a fireplace on it is the fireplace's.
 */
export function wallFaces(plan) {
  const half = plan.width / 2, faces = [], front = plan.rooms?.[0];
  const face = (run, at, out, from, to) => { if (to - from > .2) faces.push({ run, at, out, from, to }); };
  for (const side of [-1, 1]) face('b', side * half, -side, plan.returns?.find(edge => edge.side === side)?.length || 0, plan.depth);
  face('a', plan.depth, -1, -half, plan.entry.a - .62); face('a', plan.depth, -1, plan.entry.a + .62, half);
  for (const wall of plan.walls || []) {
    // The parlour's fireplace stands on the living room side of its rear wall whenever nothing is in front of it (home-light.js).
    const hearth = front?.kind === 'living' && plan.property?.layout === 'parlor' && wall.w > 2.28 && Math.abs(wall.b - front.back) < .001 &&
      !plan.things.some(t => t.solid && t.kind === 'model' && t.b < wall.b && t.b + t.d / 2 > wall.b - .39 && Math.abs(t.a - wall.a) < .91 + t.w / 2);
    for (const out of [-1, 1]) {
      if (wall.w >= wall.d) { if (!(hearth && out < 0)) face('a', wall.b + out * wall.d / 2, out, wall.a - wall.w / 2, wall.a + wall.w / 2); }
      else face('b', wall.a + out * wall.d / 2, out, wall.b - wall.d / 2, wall.b + wall.d / 2);
    }
  }
  return faces;
}

// How far from a wall the pointer may be for a thing in hand to go on it.
const HANG_REACH = .45;
const mm = value => Math.round(value * 1000) / 1000 || 0;
/**
 * Where a thing would hang if it were let go over this point of the floor: flat against the nearest wall face within
 * reach. Returns the piece as it would hang and, when it cannot hang there, the reason; nothing where no wall is near
 * or the thing is not one that hangs. `bottom` is the height of its lower edge; without it the thing hangs at the
 * height such things usually do. `index` is its place in the list when it is already in the home.
 */
export function hangSpot(plan, pieces, model, a, b, index = -1, bottom) {
  const kind = kindOf(model), size = kind?.hung;
  if (!size) return null;
  let best = null;
  for (const face of wallFaces(plan)) {
    const along = face.run === 'a' ? a : b, gap = ((face.run === 'a' ? b : a) - face.at) * face.out;
    if (gap < -.14 || gap > HANG_REACH || face.to - face.from < size.w + .04) continue;
    const centre = Math.min(face.to - size.w / 2 - .02, Math.max(face.from + size.w / 2 + .02, along)), miss = Math.abs(centre - along);
    if (miss > .6) continue;
    const score = Math.abs(gap) + miss;
    if (!best || score < best.score) best = { face, centre, score };
  }
  if (!best) return null;
  const { face, centre } = best, off = mm(face.at + face.out * (size.d / 2 + .004)), across = face.run === 'a';
  const y = cm(Math.min(plan.ceiling - .08 - size.h, Math.max(.2, bottom ?? kind.hangAt - size.h / 2)));
  const piece = { model, a: across ? cm(centre) : off, b: across ? off : cm(centre), w: across ? size.w : size.d, d: across ? size.d : size.w, h: size.h,
    turn: across ? (face.out < 0 ? 0 : 2) : (face.out < 0 ? 1 : 3), y, on: HUNG };
  const problem = hangProblem(plan, pieces, piece, index);
  if (!problem) return { piece, problem };
  // Not quite room here: along the wall to the nearest place that has it, as a sofa slides to fit on the floor.
  for (let step = 1; step <= 12; step++) for (const way of [-1, 1]) {
    const slid = cm(centre + way * step * .05);
    if (slid < face.from + size.w / 2 + .02 || slid > face.to - size.w / 2 - .02) continue;
    const trial = { ...piece, [across ? 'a' : 'b']: slid };
    if (!hangProblem(plan, pieces, trial, index)) return { piece: trial, problem: '' };
  }
  return { piece, problem };
}

// Why a thing cannot hang where it has been put against a wall, or nothing.
function hangProblem(plan, pieces, piece, index) {
  const top = piece.y + piece.h, own = index >= 0 ? carried(pieces, index).add(index) : new Set();
  const clash = other => overlaps(piece, other, .004) && (other.y || 0) < top - .01 && (other.y || 0) + other.h > piece.y + .01;
  for (const thing of plan.things) {
    if (thing.piece !== undefined || thing.kind === 'model' && movable(thing.model) || !clash(thing)) continue;
    return thing.kind === 'wall' ? 'In a wall' : thing.kind === 'landing' ? 'Over the stairs' : 'In the way of the ' + (kindOf(thing.model) ? nameOf(thing.model) : 'fittings');
  }
  const front = before(piece), behind = other => !(other.y > 0) && overlaps(front, other, .004) && other.h > piece.y + .01;
  const other = pieces.find((other, at) => !own.has(at) && (clash(other) || behind(other)));
  return other ? (isHung(other) ? 'Overlaps the ' : 'Behind the ') + nameOf(other.model) : '';
}

// The list with one piece moved and everything on it carried along: round with it when it turns, up and down with it.
function carry(pieces, index, moved) {
  const from = pieces[index], delta = moved.turn - from.turn, lift = moved.y - from.y, riders = carried(pieces, index);
  const angle = delta * Math.PI / 2, c = Math.cos(angle), s = Math.sin(angle);
  return pieces.map((piece, at) => {
    if (at === index) return moved;
    if (!riders.has(at)) return piece;
    const da = piece.a - from.a, db = piece.b - from.b, turn = turned(piece.turn + delta), swap = ((Math.floor(turn) - Math.floor(piece.turn)) % 2 + 2) % 2;
    return { ...piece, a: cm(moved.a + da * c + db * s), b: cm(moved.b - da * s + db * c), y: cm(piece.y + lift), turn,
      w: swap ? piece.d : piece.w, d: swap ? piece.w : piece.d };
  });
}

/**
 * Hang a thing on the wall nearest a point: one already in the home (`index`), with whatever is on it, or a new one
 * (-1). Returns the new list, or the reason it cannot hang there.
 */
export function hangPiece(plan, pieces, index, model, a, b, bottom) {
  if (index < 0 && pieces.length >= MAX_PIECES) return 'This floor is full';
  const spot = hangSpot(plan, pieces, model, a, b, index, bottom);
  if (!spot) return 'Hang it on a wall';
  if (spot.problem) return spot.problem;
  return index < 0 ? [...pieces, spot.piece] : carry(pieces, index, spot.piece);
}

/** Put a piece somewhere else, turned or not, with everything on it; freely, if asked. Returns the new list, or the reason it cannot go there. */
export function movePiece(plan, pieces, index, a, b, turn = pieces[index].turn, shelf, free = false) {
  const from = pieces[index], to = turned(turn), swap = ((Math.floor(to) - Math.floor(from.turn)) % 2 + 2) % 2;
  const moved = { ...from, a: cm(a), b: cm(b), turn: to, w: swap ? from.d : from.w, d: swap ? from.w : from.d };
  const rest = { shelf, free };
  const problem = placeProblem(plan, pieces, moved, index, rest);
  if (problem) return problem;
  return carry(pieces, index, Object.assign(moved, { y: rest.y, on: rest.on }));
}

/** Take a piece out of the home with everything on it. Returns the list that is left and the models taken. */
export function takePiece(pieces, index) {
  const gone = carried(pieces, index).add(index), renumber = new Map();
  const left = [];
  pieces.forEach((piece, at) => { if (!gone.has(at)) { renumber.set(at, left.length); left.push(piece); } });
  return { pieces: left.map(piece => ({ ...piece, on: piece.on >= 0 ? renumber.get(piece.on) : piece.on })), taken: [...gone].sort((p, q) => p - q).map(at => pieces[at].model) };
}

/** Bring a piece into the home at a place. Returns the new list, or the reason it cannot go there. */
export function addPiece(plan, pieces, model, a, b, turn = 0, shelf, free = false) {
  if (pieces.length >= MAX_PIECES) return 'This floor is full';
  const piece = newPiece(model, a, b, turn), rest = { shelf, free };
  const problem = placeProblem(plan, pieces, piece, -1, rest);
  if (problem) return problem;
  return [...pieces, Object.assign(piece, { y: rest.y, on: rest.on })];
}

/** The piece under a point of the floor: what sits on top first, then what stands there. */
export function pieceAt(pieces, a, b) {
  let found = -1;
  pieces.forEach((piece, at) => {
    // What hangs on a wall is a few centimetres deep on the plan. Anywhere within a hand of it will do.
    const reach = isHung(piece) ? .13 : 0, [da, db] = intoFrame(piece, a - piece.a, b - piece.b);
    if (Math.abs(da) > piece.w / 2 + reach || Math.abs(db) > piece.d / 2 + reach) return;
    if (found < 0 || piece.y > pieces[found].y || piece.y === pieces[found].y && piece.w * piece.d < pieces[found].w * pieces[found].d) found = at;
  });
  return found;
}

// What makes a place a home, one of each kind. The best a home can do is have them all: a second
// sofa adds nothing, and nothing is ever taken away for what is missing or how it is arranged.
const COMFORTS = [
  ['a bed', kind => kind.bed], ['somewhere to sit', kind => kind.seat], ['a table', kind => kind.sort === 'floor' && kind.top && !/bookcase/i.test(kind.name)],
  ['a lamp', kind => kind.light], ['shelves or a cabinet', kind => /bookcase|cabinet|coat stand/i.test(kind.name)], ['something green', kind => kind.plant],
  ['a television, a radio or a computer', kind => kind.media || /television|radio|computer/i.test(kind.name)], ['a coffee machine', kind => kind.brew || /coffee machine/i.test(kind.name)],
  // A keepsake, a book, a record, a guitar. What a florist or a housewares shop delivers is furnishing, and counts above.
  ['something of your own from the city', kind => Boolean(kind.good) && !kind.good.home],
];
export const COMFORT_LEVELS = [[9, 'Home'], [6, 'Comfortable'], [3, 'Liveable'], [0, 'Bare']];
/** How comfortable a home is, from the pieces on all its floors: a score out of nine, what it is called, and what is still missing. */
export function comfort(floors) {
  const kinds = floors.flat().map(piece => kindOf(piece.model)).filter(Boolean);
  const missing = COMFORTS.filter(([, has]) => !kinds.some(has)).map(([name]) => name);
  const score = COMFORTS.length - missing.length;
  return { score, of: COMFORTS.length, level: COMFORT_LEVELS.find(([least]) => score >= least)[1], missing };
}

/** How many of each catalogue SKU these pieces use. */
export function countPieces(pieces, counts = new Map()) {
  for (const piece of pieces) counts.set(furnitureSku(piece.model), (counts.get(furnitureSku(piece.model)) || 0) + 1);
  return counts;
}

// The save file keeps a piece as nine values.
export const packPieces = pieces => pieces.map(p => [p.model, p.a, p.b, p.w, p.d, p.h, p.turn, p.y, p.on]);
export function readPieces(rows) {
  if (!Array.isArray(rows)) return null;
  const pieces = [];
  for (const row of rows.slice(0, MAX_PIECES)) {
    if (!Array.isArray(row) || row.length !== 9) return null;
    const [model, a, b, w, d, h, turn, y, on] = row;
    if (!movable(model) || ![a, b, w, d, h, y].every(Number.isFinite) || Math.abs(a) > 60 || b < 0 || b > 90 || w < .02 || w > 5 || d < .02 || d > 5 ||
      h < .02 || h > 4 || y < 0 || y > 4 || !(turn >= 0 && turn < 4) || !Number.isInteger(on) || on < HUNG) return null;
    pieces.push({ model, a, b, w, d, h, turn, y, on });
  }
  // A piece rests on something else in the list that stands on the floor or hangs on a wall.
  for (const [at, piece] of pieces.entries()) if (piece.on >= 0 && (piece.on >= pieces.length || piece.on === at || pieces[piece.on].on >= 0)) piece.on = -1;
  // Only what can hang hangs.
  for (const piece of pieces) if (isHung(piece) && !kindOf(piece.model).hang) piece.on = -1;
  return pieces;
}
