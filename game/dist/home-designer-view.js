// The designer on screen: a plan of the floor to point at, the list of what is in storage, and the
// room itself shown from a high corner with a ghost of the piece in hand.
//
// The plan is drawn with the street windows at the top and the door at the bottom. Mouse, keys
// and a gamepad all move one pointer over it. The room view takes the same pointer: point at a
// piece there to pick it up, at the floor, a table top or a shelf to set one down, at a wall to
// hang one at that height. home-designer.js decides what each action does.
import * as THREE from './vendor/three.module.min.js';
import { kindOf } from './home-catalog.js';
import { createDesigner } from './home-designer.js';
import { wallFaces, extent } from './home-decor.js';
import { roomPoint, roomLocal } from './room.js';

const TINT = { seat: '#b98a63', table: '#8f6a4a', bed: '#6f8fae', store: '#7c6a58', light: '#d9b65c', plant: '#6f9a6a', other: '#8b8f8c', top: '#e6dcc4', wall: '#e9b44c' };
const hung = piece => piece.on === -2;
// How far a piece stands off the square, in radians, and the way it faces after each whole quarter turn.
const offSquare = piece => (((piece.turn || 0) % 1 + 1) % 1) * Math.PI / 2;
const FACING = [[0, -1], [-1, 0], [0, 1], [1, 0]];
function tintOf(model) {
  const kind = kindOf(model);
  if (kind.sort === 'top') return kind.plant ? TINT.plant : kind.light ? TINT.light : TINT.top;
  return kind.seat ? TINT.seat : kind.bed ? TINT.bed : kind.light ? TINT.light : kind.plant ? TINT.plant : kind.top ? TINT.table : /bookcase|cabinet|coat/i.test(model) ? TINT.store : TINT.other;
}

/** Draw a floor on a 2D canvas. Returns how a point of the canvas maps to the floor. */
export function drawPlan(context, width, height, room, { pieces, hover = -1, held = null, ghost = null, player = null } = {}) {
  const plan = room, margin = 14;
  const scale = Math.min((width - margin * 2) / plan.width, (height - margin * 2) / plan.depth);
  const left = (width - plan.width * scale) / 2 + plan.width * scale / 2, top = (height - plan.depth * scale) / 2;
  const x = a => left + a * scale, y = b => top + b * scale;
  const rect = (t, grow = 0) => [x(t.a - t.w / 2) - grow, y(t.b - t.d / 2) - grow, t.w * scale + grow * 2, t.d * scale + grow * 2];
  context.clearRect(0, 0, width, height);
  // The floor, the rooms by name, and the walls round it.
  context.fillStyle = '#3a312a'; context.fillRect(x(-plan.width / 2), y(0), plan.width * scale, plan.depth * scale);
  context.font = '600 ' + Math.max(9, Math.min(12, scale * .28)) + 'px sans-serif'; context.textAlign = 'center'; context.textBaseline = 'middle';
  context.fillStyle = '#ffffff26';
  for (const zone of plan.rooms) context.fillText(zone.label.toUpperCase(), x((zone.left + zone.right) / 2), y((zone.front + zone.back) / 2));
  context.strokeStyle = '#d8cfbd'; context.lineWidth = 3; context.strokeRect(x(-plan.width / 2), y(0), plan.width * scale, plan.depth * scale);
  // Street windows along the top, the door at the bottom.
  context.strokeStyle = '#8ec3d6'; context.lineWidth = 4; context.beginPath(); context.moveTo(x(-plan.width / 2 + .3), y(0)); context.lineTo(x(plan.width / 2 - .3), y(0)); context.stroke();
  context.strokeStyle = '#3a312a'; context.lineWidth = 5; context.beginPath(); context.moveTo(x(plan.entry.a - .5), y(plan.depth)); context.lineTo(x(plan.entry.a + .5), y(plan.depth)); context.stroke();
  for (const thing of plan.things) {
    if (thing.piece !== undefined) continue;
    if (thing.kind === 'wall') { context.fillStyle = '#d8cfbd'; context.fillRect(...rect(thing)); }
    else if (thing.kind === 'landing') { context.fillStyle = '#5b5148'; context.fillRect(...rect(thing)); }
    else if (thing.kind === 'model' && thing.solid) { context.fillStyle = '#566068'; context.fillRect(...rect(thing)); context.strokeStyle = '#2a3136'; context.lineWidth = 1; context.strokeRect(...rect(thing)); }
  }
  // What stands on the floor first, then what sits on it. Each is drawn in its own frame, so that one placed off the
  // square shows turned.
  const outline = (t, draw) => {
    context.save(); context.translate(x(t.a), y(t.b)); context.rotate(-offSquare(t));
    // What hangs on a wall is drawn as a bar along it, thick enough to see and to point at.
    const bar = t.hung || hung(t) ? Math.max(0, 2.5 - Math.min(t.w, t.d) * scale / 2) : 0;
    draw(t.w * scale, t.d * scale, bar);
    context.restore();
  };
  const order = pieces.map((piece, index) => index).sort((p, q) => pieces[p].y - pieces[q].y);
  for (const index of order) {
    const piece = pieces[index], lifted = held?.from === index, kind = kindOf(piece.model);
    context.globalAlpha = lifted ? .28 : 1;
    outline(piece, (w, d, bar) => {
      context.fillStyle = hung(piece) ? TINT.wall : tintOf(piece.model); context.fillRect(-w / 2 - bar, -d / 2 - bar, w + bar * 2, d + bar * 2);
      const edge = bar + (index === hover ? 1 : 0);
      context.strokeStyle = index === hover ? '#ffffff' : '#1b1f22'; context.lineWidth = index === hover ? 2.5 : 1; context.strokeRect(-w / 2 - edge, -d / 2 - edge, w + edge * 2, d + edge * 2);
      // Which way it faces: a line along its back.
      if (kind.seat || kind.bed) {
        const [da, db] = FACING[Math.floor(piece.turn)];
        context.strokeStyle = '#00000059'; context.lineWidth = 3; context.beginPath();
        context.moveTo(-da * w / 2 - db * w / 2, -db * d / 2 - da * d / 2); context.lineTo(-da * w / 2 + db * w / 2, -db * d / 2 + da * d / 2); context.stroke();
      }
    });
    context.globalAlpha = 1;
  }
  if (ghost) outline(ghost, (w, d, bar) => {
    context.globalAlpha = .62; context.fillStyle = ghost.ok ? '#6fd08c' : '#e0584a'; context.fillRect(-w / 2 - bar, -d / 2 - bar, w + bar * 2, d + bar * 2);
    context.globalAlpha = 1; context.strokeStyle = ghost.ok ? '#eafff0' : '#ffd9d3'; context.lineWidth = 2; context.strokeRect(-w / 2 - bar, -d / 2 - bar, w + bar * 2, d + bar * 2);
  });
  if (player) { context.fillStyle = '#ffffff'; context.beginPath(); context.arc(x(player.a), y(player.b), 3.5, 0, Math.PI * 2); context.fill(); }
  return { toFloor: (px, py) => ({ a: (px - left) / scale, b: (py - top) / scale }), scale };
}

// Where a ray meets the box of a thing, as the distance along it, or nothing. The ray and the box are in the home's
// own frame: [a, up, b].
function boxHit(from, dir, thing, grow = 0) {
  let near = 0, far = Infinity;
  const spans = [[thing.a - thing.w / 2 - grow, thing.a + thing.w / 2 + grow], [(thing.y || 0) - grow, (thing.y || 0) + thing.h + grow], [thing.b - thing.d / 2 - grow, thing.b + thing.d / 2 + grow]];
  for (let axis = 0; axis < 3; axis++) {
    const [low, high] = spans[axis];
    if (Math.abs(dir[axis]) < 1e-9) { if (from[axis] < low || from[axis] > high) return null; continue; }
    const t0 = (low - from[axis]) / dir[axis], t1 = (high - from[axis]) / dir[axis];
    near = Math.max(near, Math.min(t0, t1)); far = Math.min(far, Math.max(t0, t1));
    if (near > far) return null;
  }
  return near;
}
/**
 * What a ray into the room is pointing at, for a piece in hand of this model: a place on the floor plan, and with it
 * the shelf, or the height on a wall. `from` and `dir` are in the home's own frame: [a, up, b].
 */
export function roomTarget(plan, pieces, model, from, dir, skip = -1) {
  const kind = kindOf(model), at = t => [from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t];
  let best = null;
  // Nothing is pointed at through a partition.
  const stop = Math.min(Infinity, ...plan.walls.map(wall => boxHit(from, dir, wall) ?? Infinity));
  const offer = (t, target) => { if (t > .05 && t <= stop + .02 && (!best || t < best.t)) best = { t, ...target }; };
  // Something that hangs: the wall face the ray reaches first, at the height it reaches it.
  if (kind.hang) for (const face of wallFaces(plan)) {
    const across = face.run === 'a' ? 2 : 0, along = 2 - across;
    if (dir[across] * face.out >= 0) continue;
    const t = (face.at - from[across]) / dir[across], hit = at(t);
    if (hit[along] < face.from || hit[along] > face.to || hit[1] < 0 || hit[1] > plan.ceiling) continue;
    const size = kind.hung;
    offer(t, { a: face.run === 'a' ? hit[0] : face.at + face.out * .05, b: face.run === 'a' ? face.at + face.out * .05 : hit[2], bottom: Math.round((hit[1] - size.h / 2) * 20) / 20 });
  }
  // Something small: the table top, counter or shelf the ray reaches first.
  if (kind.sort === 'top' && dir[1] < 0) {
    const tops = (thing, on) => {
      const offered = kindOf(thing.model);
      if (!offered?.top || on === skip || thing.y > 0 && !(on >= 0 && hung(thing))) return;
      offered.top.forEach((height, shelf) => {
        const y = (thing.y || 0) + height * thing.h / offered.h, t = (y - from[1]) / dir[1], hit = at(t);
        // In the table's own frame, for one placed off the square.
        const angle = on >= 0 ? offSquare(thing) : 0, da = hit[0] - thing.a, db = hit[2] - thing.b, c = Math.cos(angle), sn = Math.sin(angle);
        if (Math.abs(da * c - db * sn) <= thing.w / 2 && Math.abs(da * sn + db * c) <= thing.d / 2) offer(t, { a: hit[0], b: hit[2], shelf });
      });
    };
    pieces.forEach(tops);
    for (const thing of plan.things) if (thing.piece === undefined && thing.kind === 'model' && thing.solid) tops(thing, -2);
  }
  // Otherwise the floor where the ray comes down, or the foot of the wall it meets first, kept inside the home so that
  // a piece pointed past a wall stands against it.
  if (dir[1] < 0) {
    const t = Math.min(-from[1] / dir[1], stop), hit = at(t), half = plan.width / 2;
    if (!best || t < best.t) best = { t, a: Math.max(-half + .05, Math.min(half - .05, hit[0])), b: Math.max(.05, Math.min(plan.depth - .05, hit[2])) };
  }
  return best;
}
/** The piece a ray into the room meets first, or -1. A partition hides what is behind it. */
export function roomPick(plan, pieces, from, dir) {
  let found = -1, nearest = Math.min(Infinity, ...plan.walls.map(wall => boxHit(from, dir, wall) ?? Infinity));
  pieces.forEach((piece, index) => {
    const t = boxHit(from, dir, extent(piece), hung(piece) ? .03 : .01);
    if (t !== null && t < nearest) { nearest = t; found = index; }
  });
  return found;
}

export function createDesignerView({ $, sim, keys, life, setView, notice, stage = null, onOpenChange = () => {} }) {
  const panel = $('home-designer'), canvas = $('designer-plan'), list = $('designer-storage'), status = $('designer-status');
  const context = canvas.getContext('2d');
  let room = null, map = null, dirty = true, eye = null, goal = null, shownStorage = '', steady = false, lastInRoom = null;
  const pointer = { a: 0, b: 1 };
  // The status names keys. With a gamepad in use it names the pad's buttons instead.
  const PAD_WORDS = [['click to', 'A to'], ['R turn', 'X turn'], ['X store', 'Y store'], ['[ ] lower or higher', 'LB RB lower or higher'], ['H stand it instead', 'LT stand it instead'], ['H hang it instead', 'LT hang it instead']];
  // Under a finger there are buttons for the rest, and nothing to click.
  const TOUCH_WORDS = [['click to', 'tap to'], [' · R turn 15°', ''], [' · R turn', ''], [' · X store', ''], [' · [ ] lower or higher', ''], [' · H stand it instead', ''], [' · H hang it instead', '']];
  const finger = () => Boolean(globalThis.matchMedia?.('(pointer:coarse)').matches);
  const say = text => {
    const words = panel.dataset.pad === 'true' ? PAD_WORDS : finger() ? TOUCH_WORDS : [];
    status.textContent = words.reduce((line, [key, other]) => line.replace(key, other), text);
  };
  const close = () => {
    if (!room) return;
    room = null; panel.hidden = true; setView(null); life.showPiece(null);
    // Furniture may now stand where the player was. Step them back to the way in.
    const here = sim.room;
    if (here?.things.some(t => t.solid && Math.abs(here.a - t.a) < t.w / 2 + .2 && Math.abs(here.b - t.b) < t.d / 2 + .2)) {
      const [px, pz] = roomPoint(here, here.entry.a, here.entry.b);
      Object.assign(here, { a: here.entry.a, b: here.entry.b }); Object.assign(sim.player, { x: px, z: pz, speed: 0, velocityX: 0, velocityZ: 0 });
    }
    onOpenChange(false);
  };
  function storage() {
    const rows = room.storage(), key = rows.map(row => row.sku + row.count).join('|') + (room.held?.from === -1 ? room.held.model : '') + '#' + room.count;
    if (key === shownStorage) return;
    shownStorage = key;
    list.replaceChildren(...rows.map(row => {
      const item = document.createElement('li'), button = document.createElement('button');
      button.type = 'button'; button.dataset.model = row.model;
      button.setAttribute('aria-pressed', String(room.held?.from === -1 && room.held.model === row.model));
      const name = document.createElement('span'), count = document.createElement('b');
      name.textContent = row.name; count.textContent = '× ' + row.count;
      button.append(name, count); item.append(button);
      return item;
    }));
    $('designer-empty').hidden = rows.length > 0;
    // One purchase stands the floor as the open house showed it, using what is already owned.
    const offer = room.staging(), stage = $('designer-stage');
    stage.textContent = offer.cost ? 'Furnish as the open house · $' + offer.cost.toLocaleString('en-US') : 'Arrange as the open house';
    stage.title = offer.buying ? 'Buys ' + offer.buying + ' of its ' + offer.pieces + ' pieces; the rest come from storage' : 'Everything it needs is already yours';
  }
  function describe() {
    const held = room.held, ghost = room.ghost;
    $('designer-count').textContent = room.count + ' / ' + room.limit;
    const ease = room.comfort();
    $('designer-comfort').textContent = ease.level + ' · comfort ' + ease.score + ' of ' + ease.of + (ease.missing.length ? ' · still to come: ' + ease.missing.slice(0, 3).join(', ') : ' · everything a home needs');
    $('designer-free').setAttribute('aria-pressed', String(room.free));
    // The buttons do what the keys do, for a finger. Each is live only when it would do something.
    const kind = held ? kindOf(held.model) : null, can = { turn: Boolean(held ? !ghost?.hung : room.hover >= 0 && !hung(room.pieces[room.hover])),
      lower: Boolean(held && (ghost?.hung || kind.sort === 'top')), raise: Boolean(held && (ghost?.hung || kind.sort === 'top')),
      stand: Boolean(held && kind.hang && kind.sort !== 'wall'), store: Boolean(held || room.hover >= 0), cancel: Boolean(held) };
    for (const button of $('designer-actions').querySelectorAll('button')) {
      button.disabled = !can[button.dataset.act];
      if (button.dataset.act === 'stand') button.textContent = held?.stood ? 'Hang it' : 'Stand it';
    }
    if (held) say(kindOf(held.model).name + (room.free ? ' · placed freely' : '') + (ghost?.ok ? (ghost.hung ? ' · click to hang · [ ] lower or higher' + (kindOf(held.model).sort === 'wall' ? '' : ' · H stand it instead') : ' · click to set down' + (held.stood ? ' · H hang it instead' : '')) : ' · ' + (ghost?.problem || 'point at the floor')));
    else if (room.hover >= 0) say(kindOf(room.pieces[room.hover].model).name + (hung(room.pieces[room.hover]) ? ' · click to take down · X store' : ' · click to pick up · R turn' + (room.free ? ' 15°' : '') + ' · X store'));
    else if (!status.textContent || /(click|tap|A) to|point at/.test(status.textContent)) say('Point at a piece, or choose one from storage.');
  }
  const act = { drop: () => room.drop(), grab: () => room.grab(), turn: step => room.turn(step), store: () => room.store(), cancel: () => room.cancel() };
  function press() { if (room.held) act.drop(); else act.grab(); dirty = true; }
  function point(a, b) { pointer.a = a; pointer.b = b; room.point(a, b); dirty = true; steady = false; }
  // The room view. A ray from the eye through the pointer, in the home's own frame, picks a piece or a place.
  const near = new THREE.Vector3(), far = new THREE.Vector3();
  function aimInto(event) {
    const view = life.active, box = stage.canvas.getBoundingClientRect();
    if (!view?.plan || !box.width) return false;
    const nx = (event.clientX - box.left) / box.width * 2 - 1, ny = 1 - (event.clientY - box.top) / box.height * 2;
    stage.camera().updateMatrixWorld();
    near.set(nx, ny, -1).unproject(stage.camera()); far.set(nx, ny, 1).unproject(stage.camera());
    const local = p => { const { a, b } = roomLocal(view.plan, p.x, p.z); return [a, p.y - view.floor, b]; };
    const from = local(near), to = local(far), run = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], length = Math.hypot(...run);
    const dir = run.map(value => value / length);
    // While the pointer is in the room the camera stays where it is headed, or the room would slide out from under it.
    steady = true; dirty = true; lastInRoom = { clientX: event.clientX, clientY: event.clientY };
    if (room.held) {
      const target = roomTarget(room.plan, room.pieces, room.held.model, from, dir, room.held.from);
      if (!target) return false;
      pointer.a = target.a; pointer.b = target.b; room.point(target.a, target.b, target);
      return true;
    }
    const index = roomPick(room.plan, room.pieces, from, dir);
    room.pick(index);
    if (index >= 0) { pointer.a = room.pieces[index].a; pointer.b = room.pieces[index].b; }
    return index >= 0;
  }
  if (stage?.canvas) {
    // Ahead of the game's own handlers, which would take a click here for a punch or for mouse look.
    const inRoom = handler => event => { if (!room) return; event.stopImmediatePropagation(); handler(event); };
    stage.canvas.addEventListener('pointermove', inRoom(event => { aimInto(event); }), true);
    stage.canvas.addEventListener('pointerdown', inRoom(event => {
      event.preventDefault();
      aimInto(event);
      if (event.button === 2) act.turn(1); else press();
      aimInto(event);
    }), true);
    stage.canvas.addEventListener('pointerup', inRoom(() => {}), true);
    stage.canvas.addEventListener('contextmenu', event => { if (room) event.preventDefault(); }, true);
    stage.canvas.addEventListener('wheel', inRoom(event => { event.preventDefault(); if (room.ghost?.hung) room.shelf(event.deltaY > 0 ? -1 : 1); else act.turn(event.deltaY > 0 ? 1 : -1); dirty = true; }), { capture: true, passive: false });
  }
  canvas.addEventListener('pointermove', event => {
    if (!room || !map) return;
    const box = canvas.getBoundingClientRect(), at = map.toFloor(event.clientX - box.left, event.clientY - box.top);
    point(at.a, at.b);
  });
  canvas.addEventListener('pointerdown', event => {
    if (!room || !map) return;
    event.preventDefault(); canvas.focus();
    const box = canvas.getBoundingClientRect(), at = map.toFloor(event.clientX - box.left, event.clientY - box.top);
    point(at.a, at.b);
    if (event.button === 2) act.turn(1); else press();
  });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  // The wheel turns a piece. For one held against a wall it moves it up and down the wall.
  canvas.addEventListener('wheel', event => { if (room) { event.preventDefault(); if (room.ghost?.hung) room.shelf(event.deltaY > 0 ? -1 : 1); else act.turn(event.deltaY > 0 ? 1 : -1); dirty = true; } }, { passive: false });
  list.addEventListener('click', event => {
    const button = event.target.closest?.('button');
    if (room && button?.dataset.model) { room.take(button.dataset.model); room.point(pointer.a, pointer.b); dirty = true; canvas.focus(); }
  });
  $('designer-done').addEventListener('click', close);
  $('designer-clear').addEventListener('click', () => { if (room) { room.clear(); dirty = true; } });
  $('designer-stage').addEventListener('click', () => { if (room) { room.furnish(); dirty = true; } });
  $('designer-free').addEventListener('click', () => { if (room) { room.setFree(); dirty = true; canvas.focus(); } });
  $('designer-actions').addEventListener('click', event => {
    const what = event.target.closest?.('button')?.dataset.act;
    if (!room || !what) return;
    ({ turn: () => act.turn(1), lower: () => room.shelf(-1), raise: () => room.shelf(1), stand: () => room.stand(), store: () => act.store(), cancel: () => act.cancel() })[what]();
    dirty = true;
  });
  // Which hints to show: the keyboard's, or the gamepad's once one is used.
  const usingPad = on => { if (panel.dataset.pad !== String(on)) panel.dataset.pad = String(on); };
  // The next thing in storage comes to hand, for a gamepad, which has no pointer for the list.
  function nextStored() {
    const rows = room.storage();
    if (!rows.length) { say('Nothing in storage'); return; }
    const now = room.held?.from === -1 ? rows.findIndex(row => row.model === room.held.model) : -1;
    if (room.held) room.cancel();
    room.take(rows[(now + 1) % rows.length].model); room.point(pointer.a, pointer.b);
  }
  // A gamepad's left stick glides the pointer over the plan.
  function stick(dt) {
    const pad = [...(globalThis.navigator?.getGamepads?.() || [])].find(found => found?.connected);
    const [ax = 0, ay = 0] = pad?.axes || [], push = Math.hypot(ax, ay);
    if (push < .25) return;
    const pace = 3.2 * Math.min(1, (push - .25) / .6) * dt / push, half = room.plan.width / 2;
    usingPad(true);
    point(Math.max(-half, Math.min(half, pointer.a + ax * pace)), Math.max(0, Math.min(room.plan.depth, pointer.b + ay * pace)));
  }

  return {
    get open() { return Boolean(room); },
    /** Start arranging the floor of the home the player stands in. */
    start(view) {
      if (room || !view?.home || view.garage || !keys.homes.has(view.home.id)) return false;
      room = createDesigner({ home: view.home, level: view.level, keys, say, onChange: pieces => { life.refit(pieces); dirty = true; } });
      // The floor is built from the player's own pieces from here on.
      life.refit(room.pieces);
      $('designer-title').textContent = view.home.name + (view.home.stories > 1 ? ' · Floor ' + (view.home.floor + view.level) : '');
      panel.hidden = false; shownStorage = ''; status.textContent = ''; eye = null; goal = null; steady = false; lastInRoom = null;
      // The plan keeps the proportions of the floor: most homes are long and narrow.
      canvas.style.setProperty('--plan-ratio', String(Math.max(.34, Math.min(1.5, room.plan.width / room.plan.depth))));
      point(sim.room?.a ?? 0, sim.room?.b ?? 1);
      canvas.focus(); onOpenChange(true);
      return true;
    },
    close,
    /** What the pointer is on: the place on the plan, the piece under it, the piece in hand and where it would go. */
    get pointing() { return room ? { ...pointer, hover: room.hover, held: room.held && { ...room.held }, ghost: room.ghost && { ...room.ghost } } : null; },
    /** Where a point of the home is on the screen, in CSS pixels, or nothing while it is behind the eye. */
    screenOf(a, up, b) {
      const view = life.active;
      if (!room || !view?.plan || !stage?.canvas) return null;
      const [x, z] = roomPoint(view.plan, a, b), box = stage.canvas.getBoundingClientRect();
      stage.camera().updateMatrixWorld();
      near.set(x, view.floor + up, z).project(stage.camera());
      return near.z > 1 ? null : { x: box.left + (near.x + 1) / 2 * box.width, y: box.top + (1 - near.y) / 2 * box.height };
    },
    /** A key while the designer is open. Returns whether it was used. */
    key(event) {
      if (!room || event.type !== 'keydown') return Boolean(room);
      usingPad(false);
      const step = event.shiftKey ? .5 : .1, move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
      if (move) point(pointer.a + move[0], pointer.b + move[1]);
      else if (event.code === 'KeyR') act.turn(event.shiftKey ? -1 : 1);
      else if (event.code === 'KeyX' || event.key === 'Delete' || event.key === 'Backspace') act.store();
      else if (event.key === 'Enter' || event.code === 'Space') press();
      else if (event.key === 'Escape' || event.code === 'KeyG') { if (!act.cancel()) close(); }
      else if (event.code === 'BracketLeft' || event.code === 'BracketRight') room.shelf(event.code === 'BracketRight' ? 1 : -1);
      else if (event.code === 'KeyH') room.stand();
      else if (event.code === 'KeyF') { room.setFree(); say(room.free ? 'Placing freely: a piece goes exactly where you point, turns 15° at a time, and may stand over other things.' : 'Pieces slide into place and turn a quarter at a time.'); }
      else return true;
      event.preventDefault?.(); dirty = true;
      return true;
    },
    /**
     * A gamepad button: the d-pad moves the pointer, A acts, X turns, Y stores, B lets go or leaves; the shoulders
     * lower and raise, the left trigger stands or hangs, the right trigger places freely, Back takes the next thing
     * from storage. The left stick glides the pointer (`frame`).
     */
    pad(index) {
      if (!room) return false;
      usingPad(true);
      const move = { 12: [0, -.25], 13: [0, .25], 14: [-.25, 0], 15: [.25, 0] }[index], half = room.plan.width / 2;
      if (move) point(Math.max(-half, Math.min(half, pointer.a + move[0])), Math.max(0, Math.min(room.plan.depth, pointer.b + move[1])));
      else if (index === 0) press();
      else if (index === 2) act.turn(1);
      else if (index === 3) act.store();
      else if (index === 4 || index === 5) room.shelf(index === 5 ? 1 : -1);
      else if (index === 6) room.stand();
      else if (index === 7) { room.setFree(); say(room.free ? 'Placing freely' : 'Pieces slide into place'); }
      else if (index === 8) nextStored();
      else if (index === 1 || index === 9) { if (!act.cancel()) close(); }
      dirty = true;
      return true;
    },
    /** Once a frame: draw the plan when something changed, and keep the room in view from a high corner. */
    frame(dt) {
      if (!room) return;
      const view = life.active;
      if (!view?.home || !sim.room) { close(); return; }
      stick(dt);
      if (dirty) {
        const box = canvas.getBoundingClientRect(), ratio = Math.min(2, globalThis.devicePixelRatio || 1);
        const w = Math.max(120, Math.round(box.width)), h = Math.max(120, Math.round(box.height));
        if (canvas.width !== w * ratio || canvas.height !== h * ratio) { canvas.width = w * ratio; canvas.height = h * ratio; }
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        map = drawPlan(context, w, h, room.plan, { pieces: room.pieces, hover: room.hover, held: room.held, ghost: room.ghost, player: { a: sim.room.a, b: sim.room.b } });
        storage(); describe(); dirty = false;
      }
      const ghost = room.ghost, under = room.hover >= 0 ? room.pieces[room.hover] : null;
      life.showPiece(ghost || under, ghost ? ghost.ok : true, Boolean(ghost));
      // Look across the room from the corner furthest from what is being pointed at.
      const plan = room.plan, focus = ghost || under || pointer;
      const zone = plan.rooms.find(r => focus.a >= r.left && focus.a <= r.right && focus.b >= r.front && focus.b <= r.back) || { left: -plan.width / 2, right: plan.width / 2, front: 0, back: plan.depth };
      // While the pointer is in the room view the eye keeps the place it was last sent to, and goes on settling there.
      if (!goal || !steady) {
        let corner = null, most = -1;
        for (const a of [zone.left + .25, zone.right - .25]) for (const b of [zone.front + .25, zone.back - .25]) {
          const gap = Math.hypot(a - focus.a, b - focus.b) + (eye && Math.hypot(a - eye.ca, b - eye.cb) < .01 ? .9 : 0);
          if (gap > most) { most = gap; corner = { a, b }; }
        }
        goal = { a: corner.a, b: corner.b, ta: (focus.a + (zone.left + zone.right) / 2) / 2, tb: (focus.b + (zone.front + zone.back) / 2) / 2 };
      }
      const ease = eye ? 1 - Math.exp(-dt * 4) : 1;
      eye ??= { ...goal };
      let settling = 0;
      for (const k of ['a', 'b', 'ta', 'tb']) { settling = Math.max(settling, Math.abs(goal[k] - eye[k])); eye[k] += (goal[k] - eye[k]) * ease; }
      eye.ca = goal.a; eye.cb = goal.b;
      // The room is still moving under a pointer that is not: what it points at changes with it.
      if (steady && lastInRoom && settling > .004) aimInto(lastInRoom);
      // The designer's plan has the rooms. The built floor knows where the home stands in the city.
      const [px, pz] = roomPoint(view.plan, eye.a, eye.b), [tx, tz] = roomPoint(view.plan, eye.ta, eye.tb);
      // The panel covers the right of the screen, or on an upright phone the bottom of it. Frame the room in what is left.
      const over = panel.getBoundingClientRect(), wide = globalThis.innerWidth || 1, tall = globalThis.innerHeight || 1;
      const shift = over.left > wide * .2 ? Math.min(.42, (wide - over.left) / 2 / wide) : 0;
      const rise = !shift && over.top > tall * .2 ? Math.min(.42, (tall - over.top) / 2 / tall) : 0;
      setView({ position: [px, view.floor + plan.ceiling - .22, pz], target: [tx, view.floor + .55, tz], fov: 74, shift, rise });
    },
  };
}
