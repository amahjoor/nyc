// Arranging a floor of a home: what the designer does, without how it is shown.
//
// The player points at the floor. With nothing in hand, the piece under the pointer can be picked
// up, turned where it stands or sent to storage. With a piece in hand, from the room or from
// storage, a ghost of it follows the pointer and shows where it would stand; it is set down
// there, turned, or put away. A piece that does not quite fit slides to the nearest place that
// does, so it sits flush against a wall or beside the sofa without fine aiming. A print, a clock
// or a shelf held near a wall goes on the wall, at the height such things hang, or higher and
// lower as asked. Each change is saved as it is made and reported, so that the room can be drawn again.
//
// Placing freely is the other way of working, for those who want it. Nothing slides: a piece
// goes exactly where it is pointed. It turns a sixth of a quarter at a time, 15 degrees, and it
// may stand over other furniture and the fittings. It still has to be inside the home, on a
// surface if it is small, and out of the way in.
import { kindOf, furnitureSku, furnitureModel, footprint } from './home-catalog.js';
import { placeProblem, movePiece, takePiece, addPiece, pieceAt, carried, hangSpot, hangPiece, isHung, MAX_PIECES } from './home-decor.js';
import { homePlan } from './home-plans.js';

// How far a piece slides to find room, and the steps it tries, nearest first.
const REACH = .42, SLIDE = .03;
const SLIDES = [];
for (let i = -Math.round(REACH / SLIDE); i <= Math.round(REACH / SLIDE); i++) for (let j = -Math.round(REACH / SLIDE); j <= Math.round(REACH / SLIDE); j++) {
  const da = i * SLIDE, db = j * SLIDE, far = Math.hypot(da, db);
  if (far <= REACH + 1e-9) SLIDES.push([da, db, far + (i && j ? .004 : 0)]);
}
SLIDES.sort((p, q) => p[2] - q[2]);
const cm = value => Math.round(value * 100) / 100 || 0;
const sorts = { floor: 0, top: 1, wall: 2 };
// Placed freely a piece turns a sixth of a quarter at a time. Otherwise a turn takes it to the next whole quarter.
const STEP = 1 / 6;
const whole = turn => Math.abs(turn - Math.round(turn)) < 1e-6;
const nextTurn = (turn, step, free) => {
  const to = free ? turn + step * STEP : whole(turn) ? Math.round(turn) + step : step > 0 ? Math.ceil(turn) : Math.floor(turn);
  return Math.round((((to % 4) + 4) % 4) * 6) / 6 % 4;
};

export function createDesigner({ home, level = 0, keys, onChange = () => {}, say = () => {} }) {
  let pieces = keys.arrange(home, level), plan = homePlan(home, level, pieces);
  let held = null, hover = -1, ghost = null, ease = keys.comfort(home), free = false;
  const pointer = { a: 0, b: plan.depth / 2 };

  function commit(next, message) {
    const before = ease;
    pieces = next; plan = homePlan(home, level, pieces);
    keys.setLayout(home, level, pieces);
    held = null; ghost = null; hover = pieceAt(pieces, pointer.a, pointer.b);
    onChange(pieces, plan);
    // Reaching the next level of comfort is worth saying. Falling back is not.
    const after = ease = keys.comfort(home);
    if (after.score > before.score && after.level !== before.level) say(after.level === 'Home' ? 'This place is home now.' : 'Your home is ' + after.level.toLowerCase() + ' now.');
    else if (message) say(message);
    return true;
  }
  // Where the piece in hand would stand if it were set down now.
  function aim() {
    if (!held) { ghost = null; return; }
    const kind = kindOf(held.model);
    // A piece keeps the size it has in this home. One coming off a wall rests at the size the catalogue gives it.
    const from = held.from >= 0 && !isHung(pieces[held.from]) ? pieces[held.from] : null;
    const swap = from ? ((Math.floor(held.turn) - Math.floor(from.turn)) % 2 + 2) % 2 : 0;
    const size = from ? { w: swap ? from.d : from.w, d: swap ? from.w : from.d, h: from.h } : { ...footprint(held.model, held.turn), h: kind.h };
    const base = { model: held.model, turn: held.turn, ...size, y: 0, on: -1 };
    if (kind.hang && !held.stood) {
      // Over a table or a shelf that will take it, it is set down there. Otherwise, near a wall, it hangs.
      const rest = { shelf: held.shelf }, here = { ...base, a: cm(pointer.a), b: cm(pointer.b) };
      if (kind.sort === 'wall' || placeProblem(plan, pieces, here, held.from, rest) || !(rest.y > 0)) {
        const spot = hangSpot(plan, pieces, held.model, pointer.a, pointer.b, held.from, held.bottom);
        if (spot) { ghost = { ...spot.piece, hung: true, ok: !spot.problem, problem: spot.problem }; return; }
        if (kind.sort === 'wall') { ghost = { ...here, y: kind.hangAt - kind.h / 2, hung: true, ok: false, problem: 'Hang it on a wall' }; return; }
      }
    }
    let found = null, reason = '';
    // Placed freely it goes where it is pointed, or nowhere.
    for (const [da, db] of free ? SLIDES.slice(0, 1) : SLIDES) {
      const trial = { ...base, a: cm(pointer.a + da), b: cm(pointer.b + db) }, rest = { shelf: held.shelf, free };
      const problem = placeProblem(plan, pieces, trial, held.from, rest);
      if (!problem) { found = { ...trial, y: rest.y, on: rest.on, shelf: rest.shelf }; break; }
      reason ||= problem;
    }
    ghost = found ? { ...found, ok: true, problem: '' } : { ...base, a: cm(pointer.a), b: cm(pointer.b), ok: false, problem: reason };
  }

  return {
    home, level,
    get pieces() { return pieces; }, get plan() { return plan; },
    /** The piece in hand: its model, turn, and the piece it was picked up from (-1 from storage). */
    get held() { return held; },
    /** Where the piece in hand would stand, with `ok` and, when it cannot, the reason. */
    get ghost() { return ghost; },
    /** The piece under the pointer while nothing is in hand, or -1. */
    get hover() { return hover; },
    get count() { return pieces.length; }, limit: MAX_PIECES,
    /** How comfortable the whole home is: a score out of nine, its name, and what is missing. */
    comfort: () => keys.comfort(home),
    /** What is waiting in storage that can stand in a home, floor pieces first. */
    storage() {
      return [...keys.stored()].map(([sku, count]) => ({ sku, model: furnitureModel(sku), count })).filter(row => row.model)
        .map(row => ({ ...row, name: kindOf(row.model).name, sort: kindOf(row.model).sort }))
        .sort((p, q) => sorts[p.sort] - sorts[q.sort] || p.name.localeCompare(q.name));
    },
    /**
     * The pointer is over this place on the floor. Pointing at the room itself says more: `shelf` is the shelf being
     * pointed at and `bottom` the height on a wall, for the piece in hand.
     */
    point(a, b, { shelf, bottom } = {}) {
      pointer.a = a; pointer.b = b;
      if (held && shelf !== undefined) held.shelf = shelf;
      if (held && bottom !== undefined) held.bottom = bottom;
      if (held) aim(); else hover = pieceAt(pieces, a, b);
    },
    /** The pointer is on this piece of the room, whatever stands over or under it on the plan. -1 for none. */
    pick(index) {
      if (held) return false;
      hover = index >= 0 && index < pieces.length ? index : -1;
      if (hover >= 0) { pointer.a = pieces[hover].a; pointer.b = pieces[hover].b; }
      return hover >= 0;
    },
    /** Pick up the piece under the pointer. It stays where it is until it is set down somewhere else. */
    grab() {
      if (held || hover < 0) return false;
      // Something taken off a wall goes back up at the height it hung.
      held = { model: pieces[hover].model, turn: pieces[hover].turn, from: hover, shelf: undefined, bottom: isHung(pieces[hover]) ? pieces[hover].y : undefined };
      hover = -1; aim();
      return true;
    },
    /** Take one of these out of storage into the hand. */
    take(model) {
      if (!(keys.stored().get(furnitureSku(model)) > 0)) { say('None of these in storage'); return false; }
      if (pieces.length >= MAX_PIECES) { say('This floor is full'); return false; }
      held = { model, turn: 0, from: -1, shelf: undefined };
      hover = -1; aim();
      return true;
    },
    /** Whether pieces are being placed freely: exactly where pointed, turned 15 degrees at a time, over other things if need be. */
    get free() { return free; },
    setFree(on = !free) { free = Boolean(on); aim(); return free; },
    /** A turn of the piece in hand, or of the piece under the pointer where it stands: a quarter, or 15 degrees when placing freely. */
    turn(step = 1) {
      if (held) { held.turn = nextTurn(held.turn, step, free); aim(); return true; }
      if (hover < 0) return false;
      if (isHung(pieces[hover])) { say('It hangs flat against the wall'); return false; }
      const piece = pieces[hover], turned = movePiece(plan, pieces, hover, piece.a, piece.b, nextTurn(piece.turn, step, free), undefined, free);
      if (typeof turned === 'string') { say(turned); return false; }
      return commit(turned);
    },
    /** Try the next shelf up or down for a small thing in hand, or hang what is against a wall a hand higher or lower. */
    shelf(step = 1) {
      if (!held) return false;
      if (ghost?.hung) { held.bottom = cm((held.bottom ?? ghost.y) + step * .1); aim(); if (ghost?.hung) held.bottom = ghost.y; return true; }
      if (kindOf(held.model).sort !== 'top') return false;
      held.shelf = Math.max(0, (held.shelf ?? ghost?.shelf ?? 0) + step); aim();
      return true;
    },
    /** A print in hand near a wall hangs on it. Asked to stand instead, it leans on the floor or a table there; asked again, it hangs. */
    stand(stood = !held?.stood) {
      if (!held || !kindOf(held.model).hang || kindOf(held.model).sort === 'wall') return false;
      held.stood = stood; aim();
      return true;
    },
    /** Set the piece in hand down where its ghost shows. */
    drop() {
      if (!held) return false;
      if (!ghost?.ok) { say(ghost?.problem || 'It cannot go there'); return false; }
      let next;
      if (ghost.hung) next = hangPiece(plan, pieces, held.from, held.model, pointer.a, pointer.b, held.bottom);
      else if (held.from >= 0 && isHung(pieces[held.from])) {
        // Off the wall and onto a table or the floor: it comes down as a thing newly set there.
        next = addPiece(plan, takePiece(pieces, held.from).pieces, held.model, ghost.a, ghost.b, held.turn, ghost.shelf, free);
      } else next = held.from >= 0 ? movePiece(plan, pieces, held.from, ghost.a, ghost.b, held.turn, ghost.shelf, free)
        : addPiece(plan, pieces, held.model, ghost.a, ghost.b, held.turn, ghost.shelf, free);
      if (typeof next === 'string') { say(next); return false; }
      return commit(next);
    },
    /** Put the piece in hand, or the one under the pointer, into storage with everything on it. */
    store() {
      if (held && held.from < 0) { held = null; ghost = null; return true; }
      const index = held ? held.from : hover;
      if (index < 0) return false;
      const riders = carried(pieces, index).size, { pieces: left } = takePiece(pieces, index), name = kindOf(pieces[index].model).name;
      return commit(left, name + (riders ? ' and ' + riders + ' on it' : '') + ' to storage');
    },
    /** Let go without changing anything. */
    cancel() {
      if (!held) return false;
      held = null; ghost = null; hover = pieceAt(pieces, pointer.a, pointer.b);
      return true;
    },
    /** What it costs to furnish this floor as the open house showed it, and how many pieces that buys. */
    staging() {
      const offer = keys.stagingOffer(home, level);
      return { cost: offer.cost, buying: offer.buy.length, pieces: offer.staged.length };
    },
    /** Pay for what is missing and stand the floor as the open house showed it. */
    furnish() {
      const problem = keys.furnishAsStaged(home, level);
      if (problem) { say(problem); return false; }
      return commit(keys.layout(home, level), 'Furnished as the open house showed it');
    },
    /** Everything movable on this floor goes to storage. */
    clear() {
      if (!pieces.length) return false;
      return commit([], 'Everything on this floor is in storage');
    },
  };
}
