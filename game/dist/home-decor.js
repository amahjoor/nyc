// How a home is furnished by the player who lives in it.
//
// A furnished floor is a list of pieces. A piece is one thing from the catalogue with where it
// stands in the home's own frame: `a` across the frontage and `b` from the street windows to the
// rear hall, in metres, with the room it takes up along those two axes (`w`, `d`), its height,
// its quarter turns, the height it rests at (`y`, zero on the floor) and the piece it rests on
// (`on`, an index into the same list, or -1). What rests on a piece goes where the piece goes.
//
// Nothing here draws or reads input. The designer, the save file and the lobby all use it.
import { kindOf, movable, footprint, furnitureSku } from './home-catalog.js';

export const MAX_PIECES = 160;
// To the centimetre, and never a negative zero, which a save file would not give back.
const cm = value => Math.round(value * 100) / 100 || 0;
const sortOf = piece => kindOf(piece.model).sort;
const nameOf = model => kindOf(model).name.toLowerCase();
// Two rectangles sharing more than a sliver of floor.
const overlaps = (p, q, slack = .012) => Math.abs(p.a - q.a) < (p.w + q.w) / 2 - slack && Math.abs(p.b - q.b) < (p.d + q.d) / 2 - slack;
const within = (p, q, margin = 0) => Math.abs(p.a - q.a) <= q.w / 2 - margin - p.w / 2 + .006 && Math.abs(p.b - q.b) <= q.d / 2 - margin - p.d / 2 + .006;

/** A new piece of this model at a place, at its catalogue size. */
export function newPiece(model, a = 0, b = 0, turn = 0) {
  const { w, d } = footprint(model, turn);
  return { model, a: cm(a), b: cm(b), w, d, h: kindOf(model).h, turn, y: 0, on: -1 };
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
  return pieces.map((piece, index) => ({ kind: 'model', model: piece.model, a: piece.a, b: piece.b, w: piece.w, d: piece.d, h: piece.h,
    turn: piece.turn, y: piece.y, solid: sortOf(piece) === 'floor' && !(piece.y > 0), piece: index,
    // Something bought elsewhere is drawn from the shop's own model of it, not from the furniture set.
    ...(kindOf(piece.model).good ? { good: furnitureSku(piece.model) } : {}),
    ...(piece.on >= 0 ? { support: pieces[piece.on].model } : {}) }));
}

// The surfaces a thing can be set on: each shelf of each piece or fixture that offers one.
function surfaces(plan, pieces, skip) {
  const found = [];
  const offer = (thing, on) => {
    const kind = kindOf(thing.model);
    if (!kind?.top || thing.y > 0) return;
    const scale = thing.h / kind.h;
    kind.top.forEach((height, shelf) => found.push({ a: thing.a, b: thing.b, w: thing.w, d: thing.d, y: cm(height * scale), on, shelf,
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
 * the piece it would rest on.
 */
export function placeProblem(plan, pieces, piece, index = -1, rest = {}) {
  const kind = kindOf(piece.model);
  if (!kind || kind.sort === 'fixed') return 'This cannot be moved';
  const own = index >= 0 ? carried(pieces, index).add(index) : new Set();
  if (kind.sort === 'top') {
    const spots = surfaces(plan, pieces, own).filter(surface => within(piece, surface, surface.inset) && surface.clearance >= piece.h)
      .sort((p, q) => (rest.shelf === undefined ? 0 : Math.abs(p.shelf - rest.shelf) - Math.abs(q.shelf - rest.shelf)) || q.y - p.y);
    if (!spots.length) {
      // A framed print, a record or a guitar can stand on the floor against the wall or the sofa.
      if (!kind.floor) return 'Set it on a table, a shelf or a counter';
      const problem = floorProblem(plan, pieces, piece, own);
      if (!problem) Object.assign(rest, { y: 0, on: -1, shelf: undefined });
      return problem;
    }
    for (const spot of spots) {
      const taken = pieces.some((other, at) => !own.has(at) && other.y > 0 && Math.abs(other.y - spot.y) < .02 && overlaps(piece, other));
      if (!taken) { Object.assign(rest, { y: spot.y, on: spot.on, shelf: spot.shelf }); return ''; }
    }
    return 'No room on this surface';
  }
  const problem = floorProblem(plan, pieces, piece, own);
  if (!problem) Object.assign(rest, { y: 0, on: -1 });
  return problem;
}

// Why something cannot stand on the floor here, or nothing.
function floorProblem(plan, pieces, piece, own) {
  if (Math.abs(piece.a) + piece.w / 2 > plan.width / 2 - .01 || piece.b - piece.d / 2 < .01 || piece.b + piece.d / 2 > plan.depth - .01) return 'Outside the walls';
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
  return other ? 'Overlaps the ' + nameOf(other.model) : '';
}

/** Put a piece somewhere else, turned or not, with everything on it. Returns the new list, or the reason it cannot go there. */
export function movePiece(plan, pieces, index, a, b, turn = pieces[index].turn, shelf) {
  const from = pieces[index], quarter = ((turn - from.turn) % 4 + 4) % 4, swap = quarter % 2;
  const moved = { ...from, a: cm(a), b: cm(b), turn: ((turn % 4) + 4) % 4, w: swap ? from.d : from.w, d: swap ? from.w : from.d };
  const rest = { shelf };
  const problem = placeProblem(plan, pieces, moved, index, rest);
  if (problem) return problem;
  const lift = rest.y - from.y;
  Object.assign(moved, { y: rest.y, on: rest.on });
  const riders = carried(pieces, index);
  // A quarter turn of the piece carries what is on it round with it.
  const spin = (da, db) => quarter === 1 ? [db, -da] : quarter === 2 ? [-da, -db] : quarter === 3 ? [-db, da] : [da, db];
  return pieces.map((piece, at) => {
    if (at === index) return moved;
    if (!riders.has(at)) return piece;
    const [da, db] = spin(piece.a - from.a, piece.b - from.b);
    return { ...piece, a: cm(moved.a + da), b: cm(moved.b + db), y: cm(piece.y + lift), turn: (piece.turn + quarter) % 4,
      w: swap ? piece.d : piece.w, d: swap ? piece.w : piece.d };
  });
}

/** Take a piece out of the home with everything on it. Returns the list that is left and the models taken. */
export function takePiece(pieces, index) {
  const gone = carried(pieces, index).add(index), renumber = new Map();
  const left = [];
  pieces.forEach((piece, at) => { if (!gone.has(at)) { renumber.set(at, left.length); left.push(piece); } });
  return { pieces: left.map(piece => ({ ...piece, on: piece.on >= 0 ? renumber.get(piece.on) : -1 })), taken: [...gone].sort((p, q) => p - q).map(at => pieces[at].model) };
}

/** Bring a piece into the home at a place. Returns the new list, or the reason it cannot go there. */
export function addPiece(plan, pieces, model, a, b, turn = 0, shelf) {
  if (pieces.length >= MAX_PIECES) return 'This floor is full';
  const piece = newPiece(model, a, b, turn), rest = { shelf };
  const problem = placeProblem(plan, pieces, piece, -1, rest);
  if (problem) return problem;
  return [...pieces, Object.assign(piece, { y: rest.y, on: rest.on })];
}

/** The piece under a point of the floor: what sits on top first, then what stands there. */
export function pieceAt(pieces, a, b) {
  let found = -1;
  pieces.forEach((piece, at) => {
    if (Math.abs(a - piece.a) > piece.w / 2 || Math.abs(b - piece.b) > piece.d / 2) return;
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
      h < .02 || h > 4 || y < 0 || y > 4 || ![0, 1, 2, 3].includes(turn) || !Number.isInteger(on) || on < -1) return null;
    pieces.push({ model, a, b, w, d, h, turn, y, on });
  }
  // A piece rests on something else in the list that stands on the floor.
  for (const [at, piece] of pieces.entries()) if (piece.on >= 0 && (piece.on >= pieces.length || piece.on === at || pieces[piece.on].on >= 0)) piece.on = -1;
  return pieces;
}
