import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHousing } from '../dist/property-market.js';
import { homePlan } from '../dist/home-plans.js';
import { PIECES, movable, furnitureForSale, furnitureModel, furnitureSku, footprint } from '../dist/home-catalog.js';
import { stagedPieces, starterPieces, thingsFor, placeProblem, movePiece, takePiece, addPiece, pieceAt, carried, countPieces,
  packPieces, readPieces, newPiece } from '../dist/home-decor.js';

import { Ownership } from '../dist/ownership.js';
import { Simulation } from '../dist/simulation.js';
import { PhoneBank } from '../dist/phone-services.js';

const read = path => JSON.parse(readFileSync(new URL('../dist/' + path, import.meta.url)));
function player() {
  const bank = new PhoneBank(), sim = new Simulation({ buildings: [], bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 }, spawn: { x: 0, z: 0, angle: 0 }, missionPoints: [],
    roads: [{ id: 'test-road', name: 'Broadway', kind: 'residential', points: [[-100, 0], [100, 0]] }] }, { bank, bankClock: () => '10:30' });
  sim.cars = []; sim.cash = 0; bank.restore({ checking: 1000000000 }, 0);
  return { sim, keys: new Ownership(sim, { day: () => 0 }) };
}
const housing = createHousing(read('residential-lots.json'));
const levels = home => Array.from({ length: home.stories }, (_, level) => level);
const key = t => [t.model, t.a.toFixed(2), t.b.toFixed(2), t.w.toFixed(2), t.d.toFixed(2), t.h.toFixed(2), t.turn || 0, (t.y || 0).toFixed(2)].join(' ');

test('the catalogue names and prices every model the game ships, and sells what can be moved', () => {
  const models = read('assets/homes/furniture.json').models;
  assert.deepEqual(Object.keys(PIECES).sort(), Object.keys(models).sort());
  for (const [model, piece] of Object.entries(PIECES)) {
    assert.ok(piece.name && piece.w > 0 && piece.d > 0 && piece.h > 0, model);
    assert.equal(movable(model), piece.sort !== 'fixed');
    if (movable(model)) assert.ok(piece.price > 0, model + ' has a price');
    if (piece.top) assert.ok(piece.top.every(height => height > 0 && height <= piece.h + .001), model + ' offers its top within its height');
  }
  const stock = furnitureForSale();
  assert.equal(stock.length, 35);
  for (const item of stock) { assert.equal(furnitureModel(item.sku), item.piece); assert.equal(item.sku, furnitureSku(item.piece)); }
  assert.deepEqual(footprint('loungeSofa', 1), { w: .86, d: 2.08 });
});

test('the furniture of every open house becomes pieces that build the same home, each standing where it may', () => {
  const problems = new Map();
  let homes = 0, count = 0;
  for (const home of housing.homes) for (const level of levels(home)) {
    const staged = homePlan(home, level), pieces = stagedPieces(staged), own = homePlan(home, level, pieces);
    homes++; count += pieces.length;
    // Pieces are kept to the centimetre.
    const furniture = plan => plan.things.filter(t => t.kind === 'model' && movable(t.model));
    const mine = furniture(own), theirs = furniture(staged);
    assert.equal(mine.length, theirs.length);
    mine.forEach((t, i) => {
      const s = theirs[i];
      assert.ok(t.model === s.model && (t.turn || 0) === (s.turn || 0) && ['a', 'b', 'w', 'd', 'h', 'y'].every(k => Math.abs((t[k] || 0) - (s[k] || 0)) < .0051),
        home.name + ' level ' + level + ': ' + key(t) + ' for ' + key(s));
    });
    const fittings = plan => plan.things.filter(t => !(t.kind === 'model' && movable(t.model))).length;
    assert.equal(fittings(own), fittings(staged));
    assert.equal(own.seats.length, staged.seats.length, home.name + ' has the same places to sit');
    assert.deepEqual(readPieces(JSON.parse(JSON.stringify(packPieces(pieces)))), pieces);
    pieces.forEach((piece, index) => {
      const problem = placeProblem(own, pieces, piece, index);
      if (problem) problems.set(problem + ' · ' + piece.model, (problems.get(problem + ' · ' + piece.model) || 0) + 1);
    });
    // Everything set on a table or a shelf goes with it.
    for (const piece of pieces) if (piece.y > 0 && PIECES[piece.model].sort === 'top' && piece.on < 0) {
      const counter = own.things.some(t => t.kind === 'model' && !movable(t.model) && Math.abs(piece.a - t.a) <= t.w / 2 && Math.abs(piece.b - t.b) <= t.d / 2);
      assert.ok(counter, piece.model + ' in ' + home.name + ' rests on something');
    }
  }
  assert.ok(homes > 1500 && count > 20000);
  // One railroad flat is staged with its media cabinet a hand's width inside a doorway's clear step.
  assert.deepEqual([...problems], [['Blocks a doorway · cabinetTelevision', 1]], 'staged furniture that the rules would refuse');
});

const loft = housing.homes.find(home => home.layout === 'loft' && home.stories === 1 && home.width > 7);
const plain = pieces => homePlan(loft, 0, pieces);

test('a piece moves with what is on it, turns it round with it, and is refused where it cannot stand', () => {
  let pieces = stagedPieces(homePlan(loft)), plan = plain(pieces);
  const table = pieces.findIndex(piece => piece.model.startsWith('tableCoffee')), books = pieces.findIndex(piece => piece.on === table);
  assert.ok(table >= 0 && books >= 0 && pieces[books].model === 'books');
  assert.deepEqual([...carried(pieces, table)], [books]);
  assert.equal(pieceAt(pieces, pieces[table].a, pieces[table].b), books, 'the books are picked before the table under them');
  assert.equal(pieceAt(pieces, pieces[table].a + pieces[table].w / 2 - .02, pieces[table].b + pieces[table].d / 2 - .02), table);

  // Moved a metre toward the windows and given a quarter turn, the books keep their place on it.
  const from = pieces[table], offset = { a: pieces[books].a - from.a, b: pieces[books].b - from.b };
  const sofa = pieces.find(piece => piece.model.startsWith('loungeSofa') || piece.model === 'loungeDesignSofa');
  let free = null;
  for (let a = -plan.width / 2 + 1; a < plan.width / 2 - 1 && !free; a += .25) for (let b = .8; b < 4 && !free; b += .25) {
    const moved = movePiece(plan, pieces, table, a, b, from.turn + 1);
    if (typeof moved !== 'string' && Math.hypot(a - from.a, b - from.b) > 1) free = { a, b, moved };
  }
  assert.ok(free, 'somewhere else in the room takes the table');
  const turned = free.moved[table], carriedBooks = free.moved[books];
  assert.deepEqual([turned.w, turned.d, turned.turn], [from.d, from.w, (from.turn + 1) % 4]);
  assert.ok(Math.abs(carriedBooks.a - (turned.a + offset.b)) < .011 && Math.abs(carriedBooks.b - (turned.b - offset.a)) < .011);
  assert.equal(carriedBooks.y, pieces[books].y); assert.equal(carriedBooks.on, table);
  assert.deepEqual(pieces[table], from, 'the list it came from is untouched');

  // Refusals say why.
  assert.equal(movePiece(plan, pieces, table, sofa.a, sofa.b), 'Overlaps the ' + PIECES[sofa.model].name.toLowerCase());
  assert.equal(movePiece(plan, pieces, table, plan.width, 2), 'Outside the walls');
  assert.equal(movePiece(plan, pieces, table, plan.entry.a, plan.entry.b), 'Keep the way in clear');
  const wall = plan.walls[0];
  if (wall) assert.match(String(movePiece(plan, pieces, table, wall.a, wall.b)), /In a wall|In the way|Blocks a doorway|Overlaps/);
  const fridge = plan.things.find(t => t.model === 'kitchenFridge');
  assert.match(String(movePiece(plan, pieces, table, fridge.a, fridge.b)), /^In the way of the refrigerator$|In a wall|Blocks a doorway/);
  assert.equal(placeProblem(plan, pieces, { ...newPiece('kitchenFridge', 0, 2) }), 'This cannot be moved');
});

test('small things go on tables, shelves and counters, and into storage with the piece they are on', () => {
  let pieces = stagedPieces(homePlan(loft)), plan = plain(pieces);
  const shelf = pieces.findIndex(piece => piece.model === 'bookcaseOpen'), table = pieces.findIndex(piece => piece.model.startsWith('tableCoffee'));
  assert.ok(shelf >= 0, 'a loft has a tall bookcase');
  // On the floor there is nowhere for a radio. On the bookcase it takes the highest free shelf.
  assert.equal(addPiece(plan, pieces, 'radio', 0, 1.2), 'Set it on a table, a shelf or a counter');
  const withRadio = addPiece(plan, pieces, 'radio', pieces[shelf].a, pieces[shelf].b, pieces[shelf].turn);
  assert.equal(typeof withRadio, 'object');
  const radio = withRadio.at(-1);
  assert.equal(radio.on, shelf); assert.ok(radio.y > 1.3 && radio.y < pieces[shelf].h);
  // The staged books fill the middle of the lower shelves, so there it went to the top. Beside them
  // a named shelf is taken, and the nearest free one when that shelf is full.
  const long = pieces[shelf].d > pieces[shelf].w, beside = long ? [pieces[shelf].a, pieces[shelf].b - .40] : [pieces[shelf].a - .40, pieces[shelf].b];
  const lower = addPiece(plan, pieces, 'radio', ...beside, pieces[shelf].turn, 1);
  assert.equal(typeof lower, 'object');
  assert.ok(Math.abs(lower.at(-1).y - .54) < .011, 'the second shelf: ' + lower.at(-1).y);
  const twice = addPiece(plan, lower, 'radio', ...beside, pieces[shelf].turn, 1);
  assert.ok(twice.at(-1).y !== lower.at(-1).y && twice.at(-1).on === shelf, 'the next radio takes another shelf');
  // The kitchen counter is part of the home and still takes a coffee machine.
  const counter = plan.things.find(t => ['kitchenCabinetDrawer', 'kitchenSink'].includes(t.model) &&
    !pieces.some(piece => piece.y > 0 && Math.abs(piece.a - t.a) < t.w / 2 && Math.abs(piece.b - t.b) < t.d / 2));
  const machine = addPiece(plan, pieces, 'kitchenCoffeeMachine', counter.a, counter.b);
  assert.equal(typeof machine, 'object'); assert.equal(machine.at(-1).on, -1); assert.ok(Math.abs(machine.at(-1).y - .92) < .011);
  // A television is too tall for a lower shelf and too wide for a bedside table.
  assert.equal(typeof addPiece(plan, pieces, 'televisionModern', pieces[shelf].a, pieces[shelf].b, pieces[shelf].turn, 0), 'object');
  assert.ok(addPiece(plan, pieces, 'televisionModern', pieces[shelf].a, pieces[shelf].b, pieces[shelf].turn, 0).at(-1).y > 1.3);

  // Taking the bookcase takes what stands on it, and what is left still points at the right pieces.
  const before = withRadio.length, riders = [...carried(withRadio, shelf)];
  const { pieces: left, taken } = takePiece(withRadio, shelf);
  assert.equal(taken.length, riders.length + 1); assert.equal(taken[0] === 'bookcaseOpen' || taken.includes('bookcaseOpen'), true);
  assert.ok(taken.includes('radio')); assert.equal(left.length, before - taken.length);
  const newTable = left.findIndex(piece => piece.model.startsWith('tableCoffee'));
  assert.ok(left.some(piece => piece.on === newTable && piece.model === 'books'));
  assert.ok(left.every(piece => piece.on < left.length));
  const counts = countPieces(withRadio);
  assert.equal(counts.get('home-radio'), 1); assert.ok(counts.get('home-books') >= 2);
  assert.equal(table >= 0, true);
});

test('a home is handed over with a bed, a lamp and two moving boxes, and a saved floor is read back or refused whole', () => {
  let beds = 0, lamps = 0, boxes = 0, homes = 0;
  for (const home of housing.homes.filter((_, i) => i % 7 === 0)) {
    let slept = false;
    for (const level of levels(home)) {
      const staged = homePlan(home, level), kit = starterPieces(staged, !slept), plan = homePlan(home, level, kit);
      if (kit.some(piece => PIECES[piece.model].bed)) { slept = true; beds++; }
      lamps += kit.filter(piece => piece.model === 'lampRoundFloor').length;
      boxes += kit.filter(piece => piece.model === 'cardboardBoxClosed').length;
      kit.forEach((piece, index) => assert.equal(placeProblem(plan, kit, piece, index), '', home.name + ' ' + piece.model));
      assert.ok(kit.length <= 4);
    }
    homes++;
    assert.ok(slept, home.name + ' has somewhere to sleep');
  }
  assert.equal(beds, homes); assert.ok(lamps > homes * .9 && boxes > homes * 1.5, lamps + ' lamps and ' + boxes + ' boxes in ' + homes + ' homes');

  const good = [['loungeSofa', 1, 2, 2.08, .86, .86, 0, 0, -1], ['books', 1, 2, .32, .26, .08, 0, .86, 0]];
  assert.equal(readPieces(good).length, 2); assert.equal(readPieces(good)[1].on, 0);
  for (const bad of [null, 'x', [[...good[0].slice(0, 8)]], [['kitchenFridge', 0, 1, .7, .6, 1.8, 0, 0, -1]], [['loungeSofa', 0, 1, 2, .8, .8, 5, 0, -1]],
    [['loungeSofa', NaN, 1, 2, .8, .8, 0, 0, -1]], [['madeUp', 0, 1, 2, .8, .8, 0, 0, -1]]]) assert.equal(readPieces(bad), null);
  // A piece cannot rest on itself, on something missing, or on something that itself rests on another.
  assert.equal(readPieces([[...good[1].slice(0, 8), 0]])[0].on, -1);
  assert.equal(readPieces([good[0], [...good[1].slice(0, 8), 7]])[1].on, -1);
  assert.equal(thingsFor(readPieces(good))[1].support, 'loungeSofa');
});

test('a home changes hands bare, keeps what the player does to it, and gives its furniture back when they leave', () => {
  const { sim, keys } = player();
  const duplex = housing.homes.find(home => home.offer === 'buy' && home.stories > 1), flat = housing.homes.find(home => home.offer === 'rent' && home.stories === 1 && home.beds > 0);
  assert.equal(keys.layout(duplex), null, 'an open house is as the seller staged it');
  assert.equal(keys.acquire(duplex, 'buy'), '');
  const floors = levels(duplex).map(level => keys.layout(duplex, level));
  assert.equal(floors.flat().filter(piece => PIECES[piece.model].bed).length, 1, 'one bed in the whole home');
  assert.ok(floors[0].some(piece => piece.model === 'lampRoundFloor'));
  assert.ok(floors.flat().length <= 5);
  // What it came with is the player's. Nothing is waiting in storage yet.
  assert.deepEqual(Object.fromEntries(countPieces(floors.flat())), sim.purchases);
  assert.equal(keys.stored().size, 0);
  const bare = homePlan(duplex, 0, floors[0]), staged = homePlan(duplex, 0);
  assert.ok(bare.things.some(t => t.model === 'kitchenFridge') && bare.things.some(t => t.model === 'toilet' || t.kind === 'landing'));
  assert.ok(bare.things.length < staged.things.length - 3);
  assert.equal(bare.seats.length, 0, 'nowhere to sit until the player brings a chair');

  // The lamp goes into storage. The save file brings back the same floors and the same storage.
  const lamp = floors[0].findIndex(piece => piece.model === 'lampRoundFloor');
  assert.ok(keys.setLayout(duplex, 0, takePiece(floors[0], lamp).pieces));
  assert.deepEqual([...keys.stored()], [['home-lamproundfloor', 1]]);
  const saved = JSON.parse(JSON.stringify(keys.record())), again = player();
  again.sim.purchases = { ...sim.purchases }; again.keys.restore(saved);
  assert.deepEqual(levels(duplex).map(level => again.keys.layout(duplex, level)), levels(duplex).map(level => keys.layout(duplex, level)));
  assert.deepEqual([...again.keys.stored()], [['home-lamproundfloor', 1]]);
  assert.equal(again.keys.homes.get(duplex.id).decor.bare, true);

  // A lease ended: the bed and the boxes wait in storage for the next home.
  assert.equal(keys.acquire(flat, 'rent'), '');
  const before = keys.stored().get('home-cardboardboxclosed') || 0, kit = keys.layout(flat, 0);
  assert.equal(keys.endLease(flat.id), '');
  assert.equal(keys.layout(flat), null);
  assert.equal(keys.stored().get('home-cardboardboxclosed') || 0, before + kit.filter(piece => piece.model === 'cardboardBoxClosed').length);
});

test('a home held from before keeps its staged furniture until it is arranged, and then owns each piece once', () => {
  const { sim, keys } = player(), home = housing.homes.find(h => h.offer === 'buy' && h.stories === 1 && h.beds > 1);
  keys.restore({ homes: { [home.id]: { type: 'owned' } }, cars: [] });
  assert.equal(keys.layout(home), null);
  assert.equal(sim.purchases, undefined);
  const staged = stagedPieces(homePlan(home)), pieces = keys.arrange(home);
  assert.deepEqual(pieces, staged);
  assert.deepEqual(Object.fromEntries(countPieces(staged)), sim.purchases);
  assert.equal(keys.arrange(home), pieces);
  assert.deepEqual(Object.fromEntries(countPieces(staged)), sim.purchases, 'arranging again grants nothing more');
  assert.equal(keys.stored().size, 0);
  assert.equal(keys.arrange(housing.homes.find(h => h !== home)), null, 'only in a home the player holds');
  // A broken save keeps the home and drops only the furniture it cannot read.
  const record = JSON.parse(JSON.stringify(keys.record()));
  record.homes[home.id].decor.levels[0][0][0] = 'grandPiano';
  const again = player(); again.keys.restore(record);
  assert.ok(again.keys.homes.has(home.id)); assert.deepEqual(again.keys.homes.get(home.id).decor.levels, {});
});

import { createDesigner } from '../dist/home-designer.js';

test('arranging a floor: pick up, slide into place, turn, store, bring back, and every change is saved', () => {
  const { sim, keys } = player(), said = [], drawn = [];
  const home = housing.homes.find(h => h.offer === 'buy' && h.layout === 'loft' && h.stories === 1 && h.width > 7);
  keys.restore({ homes: { [home.id]: { type: 'owned' } }, cars: [] });
  const room = createDesigner({ home, keys, say: text => said.push(text), onChange: (pieces, plan) => drawn.push(plan) });
  const start = room.pieces, sofaAt = start.findIndex(piece => PIECES[piece.model].seat === 'lounge' && piece.w + piece.d > 2.5);
  const sofa = start[sofaAt];
  assert.equal(room.count, start.length); assert.deepEqual(room.storage(), []);

  // Pointing at the sofa finds it. In hand it leaves a ghost; against the wall it slides in flush.
  room.point(sofa.a, sofa.b);
  assert.equal(room.hover, sofaAt);
  assert.ok(room.grab()); assert.equal(room.held.from, sofaAt); assert.equal(room.hover, -1);
  let flush = null;
  for (const side of [-1, 1]) for (let b = .6; b < room.plan.depth - 1 && !flush; b += .2) {
    room.point(side * (home.width / 2 - .05), b);
    if (room.ghost.ok) flush = { side, ...room.ghost };
  }
  assert.ok(flush, 'somewhere along a side wall takes the sofa');
  assert.ok(Math.abs(home.width / 2 - (flush.side * flush.a + flush.w / 2)) < .06, 'flush with the side wall: ' + flush.a);
  // Well outside the home there is nowhere to slide to, and it says why. Letting go changes nothing.
  room.point(home.width, 1.6);
  assert.equal(room.ghost.ok, false); assert.equal(room.ghost.problem, 'Outside the walls');
  assert.equal(room.drop(), false); assert.equal(said.at(-1), 'Outside the walls');
  assert.ok(room.cancel()); assert.equal(room.pieces, start); assert.equal(drawn.length, 0);

  // Turned in the hand and set down somewhere free: saved at once, and the room is drawn again.
  room.point(sofa.a, sofa.b); room.grab(); room.turn();
  let set = false;
  for (let a = -home.width / 2 + 1.2; a < home.width / 2 - 1.2 && !set; a += .3) for (let b = 1; b < 3.6 && !set; b += .3) {
    room.point(a, b);
    if (room.ghost.ok && Math.hypot(room.ghost.a - sofa.a, room.ghost.b - sofa.b) > .8) set = room.drop();
  }
  assert.ok(set, 'the sofa is set down somewhere else');
  const moved = room.pieces[sofaAt];
  assert.deepEqual([moved.w, moved.d, moved.turn], [sofa.d, sofa.w, (sofa.turn + 1) % 4]);
  assert.equal(keys.layout(home), room.pieces); assert.equal(drawn.length, 1);
  assert.ok(drawn[0].seats.some(seat => seat.fixture.piece === sofaAt), 'the seat moved with it');
  assert.equal(room.held, null);

  // The coffee table goes to storage with its books, and comes back from the list.
  const table = room.pieces.findIndex(piece => piece.model.startsWith('tableCoffee')), tableModel = room.pieces[table].model, spot = { ...room.pieces[table] };
  const before = room.count;
  room.point(spot.a + spot.w / 2 - .03, spot.b + spot.d / 2 - .03);
  assert.equal(room.hover, table);
  assert.ok(room.store()); assert.match(said.at(-1), /to storage$/);
  assert.equal(room.count, before - 2);
  assert.deepEqual(room.storage().map(row => [row.model, row.count, row.sort]), [[tableModel, 1, 'floor'], ['books', 1, 'top']].sort((p, q) => (p[2] === 'floor' ? 0 : 1) - (q[2] === 'floor' ? 0 : 1)));
  assert.equal(room.take('televisionModern'), false); assert.equal(said.at(-1), 'None of these in storage');
  assert.ok(room.take(tableModel)); assert.equal(room.held.from, -1);
  room.point(spot.a, spot.b);
  assert.ok(room.ghost.ok, room.ghost.problem); assert.ok(room.drop());
  // The books need the table: on the floor beside it they are refused, on it they are taken.
  assert.ok(room.take('books'));
  room.point(home.width / 2 - 1.4, 3.4);
  if (!room.ghost.ok) assert.equal(room.ghost.problem, 'Set it on a table, a shelf or a counter');
  const back = room.pieces.at(-1);
  room.point(back.a, back.b);
  assert.ok(room.ghost.ok, room.ghost.problem); assert.equal(room.ghost.on, room.pieces.length - 1);
  assert.ok(room.drop());
  assert.equal(room.count, before); assert.deepEqual(room.storage(), []);
  // A quarter turn where it stands carries the books round with the table.
  room.point(back.a + back.w / 2 - .02, back.b + back.d / 2 - .02);
  const turnedHere = room.turn();
  if (turnedHere) assert.equal(room.pieces.at(-1).on, room.pieces.length - 2);
  assert.equal(sim.purchases[furnitureSku(tableModel)], 1, 'nothing was bought or lost along the way');
  assert.ok(room.clear()); assert.equal(room.count, 0); assert.equal(room.storage().reduce((sum, row) => sum + row.count, 0), start.length);
});

import { fittingStock, purchaseStock } from '../dist/shop-stock.js';
import { menuFor } from '../dist/menu.js';
import { showroomModel } from '../dist/showroom-models.js';
import { setFurniturePack } from '../dist/home-pack.js';
import { Box3, Vector3 } from '../dist/vendor/three.module.min.js';

test('a furniture shop sells every piece into storage, and shows it at its real size', () => {
  const { sim, keys } = player(), shop = { id: 'f1', kind: 'furniture', name: 'Sofa So Good' };
  const stock = fittingStock(shop);
  assert.equal(stock.length, 35);
  assert.ok(stock.every(item => item.home && item.model === 'furniture' && item.price === PIECES[item.piece].price));
  assert.deepEqual(menuFor(shop).filter(item => item.sku).map(item => item.sku), stock.map(item => item.sku));
  // Bought at the shop, a sofa is in storage, and a second one counts beside it.
  sim.room = { place: shop };
  const sofa = stock.find(item => item.piece === 'loungeSofa'), funds = sim.bank.checking;
  assert.deepEqual(purchaseStock(sim, shop, sofa), { paid: sofa.price });
  assert.match(sim.notice, /delivered to storage/);
  assert.equal(sim.bank.checking, funds - sofa.price * 100);
  purchaseStock(sim, shop, sofa);
  assert.deepEqual([...keys.stored()], [['home-loungesofa', 2]]);
  assert.equal(purchaseStock(sim, { id: 'elsewhere', kind: 'furniture' }, sofa), null, 'only in the shop the player stands in');
  // The sample on the turntable is the piece at the size it will have at home.
  assert.throws(() => showroomModel(sofa), /still loading/);
  setFurniturePack(read('assets/homes/furniture.json'));
  for (const item of stock) {
    const size = new Box3().setFromObject(showroomModel(item)).getSize(new Vector3()), kind = PIECES[item.piece];
    assert.ok(Math.abs(size.x - kind.w) < .02 && Math.abs(size.y - kind.h) < .02 && Math.abs(size.z - kind.d) < .02, item.name);
  }
  setFurniturePack(null);
});

test('one purchase furnishes a bare floor as the open house showed it, using what is already owned', () => {
  const { sim, keys } = player(), home = housing.homes.find(h => h.offer === 'buy' && h.stories === 1 && h.beds === 1);
  assert.equal(keys.acquire(home, 'buy'), '');
  const staged = stagedPieces(homePlan(home)), kit = keys.layout(home);
  const room = createDesigner({ home, keys });
  // The bed and the lamp it came with are part of the staging already. The boxes are not.
  const owned = kit.filter(piece => piece.model !== 'cardboardBoxClosed').length, offer = room.staging();
  assert.equal(offer.pieces, staged.length); assert.equal(offer.buying, staged.length - owned);
  const price = staged.reduce((sum, piece) => sum + PIECES[piece.model].price, 0) - kit.filter(piece => piece.model !== 'cardboardBoxClosed').reduce((sum, piece) => sum + PIECES[piece.model].price, 0);
  assert.equal(offer.cost, price);
  const funds = sim.bank.checking;
  assert.ok(room.furnish());
  assert.equal(sim.bank.checking, funds - price * 100);
  assert.deepEqual(room.pieces, staged); assert.deepEqual(keys.layout(home), staged);
  assert.deepEqual([...keys.stored()], [['home-cardboardboxclosed', kit.filter(piece => piece.model === 'cardboardBoxClosed').length]]);
  // Asked for again, it costs nothing and changes nothing.
  assert.equal(room.staging().cost, 0); assert.ok(room.furnish()); assert.equal(sim.bank.checking, funds - price * 100);
  // Without the money nothing is bought and the floor stays as it is.
  const poor = player(), flat = housing.homes.find(h => h.offer === 'rent' && h.stories === 1);
  assert.equal(poor.keys.acquire(flat, 'rent'), '');
  poor.sim.bank.checking = 0; poor.sim.cash = 0;
  const before = poor.keys.layout(flat), said = [], bare = createDesigner({ home: flat, keys: poor.keys, say: text => said.push(text) });
  assert.equal(bare.furnish(), false); assert.match(said.at(-1), /Insufficient/);
  assert.equal(poor.keys.layout(flat), before);
});

import { goodKind, goodFor, goodObject } from '../dist/home-goods.js';
import { kindOf } from '../dist/home-catalog.js';

test('a mug, a book, a record and a framed print bought in the city go in the home at their real size', () => {
  const mug = goodKind('nyc-mug-0'), book = goodKind('folio-0'), record = goodKind('lp-0'), print = goodKind('nyc-frame-0'), guitar = goodKind('guitar-honey'), pad = goodKind('nyc-journal-0');
  assert.equal(mug.name, 'Porcelain mug · Hailing on Broadway');
  assert.deepEqual([mug.w, mug.d, mug.h, mug.sort, mug.floor], [.12, .08, .1, 'top', false]);
  // A book and a notebook lie flat, cover up. A record and a print stand on edge, tipped back.
  assert.ok(book.h < .05 && book.w > .15 && book.d > .24, JSON.stringify(book));
  assert.ok(pad.h < .04 && pad.d > .2);
  assert.ok(record.h > .29 && record.d < .12 && record.floor, JSON.stringify(record));
  assert.ok(print.h > .45 && print.d < .16 && print.floor);
  assert.ok(guitar.h > .9 && guitar.floor);
  assert.equal(goodKind('tee-chalk'), null, 'clothes do not go on a shelf');
  assert.equal(goodFor('nyc-mug-0').price, 15);
  assert.equal(kindOf('good:nyc-mug-0'), mug); assert.equal(furnitureSku('good:lp-0'), 'lp-0'); assert.equal(furnitureModel('lp-0'), 'good:lp-0');
  assert.equal(furnitureModel('tee-chalk'), undefined);

  // Bought earlier, they wait in storage beside the furniture.
  const { sim, keys } = player(), home = housing.homes.find(h => h.offer === 'buy' && h.layout === 'loft' && h.stories === 1 && h.width > 7);
  keys.restore({ homes: { [home.id]: { type: 'owned' } }, cars: [] });
  sim.purchases = { 'nyc-mug-0': 2, 'folio-0': 1, 'nyc-frame-0': 1, 'tee-chalk': 1 };
  const said = [], room = createDesigner({ home, keys, say: text => said.push(text) });
  assert.deepEqual(room.storage().map(row => [row.model, row.count]), [['good:nyc-frame-0', 1], ['good:nyc-mug-0', 2], ['good:folio-0', 1]].sort((p, q) => kindOf(p[0]).name.localeCompare(kindOf(q[0]).name)));
  // The mug needs a surface. On the coffee table it sits at table height and goes where the table goes.
  const table = room.pieces.findIndex(piece => piece.model.startsWith('tableCoffee')), at = room.pieces[table];
  assert.ok(room.take('good:nyc-mug-0'));
  room.point(home.width / 2 - 1.2, 3.6);
  if (!room.ghost.ok) assert.equal(room.ghost.problem, 'Set it on a table, a shelf or a counter');
  room.point(at.a + at.w / 2 - .15, at.b + at.d / 2 - .12);
  assert.ok(room.ghost.ok, room.ghost.problem); assert.equal(room.ghost.on, table); assert.ok(Math.abs(room.ghost.y - at.h) < .011);
  assert.ok(room.drop());
  const mugAt = room.pieces.length - 1;
  assert.equal(room.pieces[mugAt].model, 'good:nyc-mug-0');
  assert.equal(room.plan.things.find(t => t.piece === mugAt).good, 'nyc-mug-0');
  assert.equal(room.plan.things.find(t => t.piece === mugAt).solid, false);
  assert.deepEqual(room.storage().find(row => row.model === 'good:nyc-mug-0').count, 1);
  // The framed print may stand on the floor against the wall.
  assert.ok(room.take('good:nyc-frame-0')); assert.ok(room.stand());
  let leaning = false;
  for (let b = .8; b < room.plan.depth - 1.5 && !leaning; b += .25) { room.point(-home.width / 2 + .1, b); if (room.ghost.ok && room.ghost.y === 0) leaning = room.drop(); }
  assert.ok(leaning, 'the print leans on the floor by the wall');
  // In the room it is the shop's own model, where the piece says.
  const thing = room.plan.things.find(t => t.good === 'nyc-frame-0'), object = goodObject(thing);
  const box = new Box3().setFromObject(object), size = box.getSize(new Vector3());
  assert.ok(Math.abs(box.min.y) < .002 && Math.abs((box.min.x + box.max.x) / 2 - thing.a) < .02 && Math.abs((box.min.z + box.max.z) / 2 - thing.b) < .02);
  assert.ok(Math.abs(size.x - thing.w) < .03 && Math.abs(size.z - thing.d) < .03, [size.x, size.z, thing.w, thing.d].join(' '));
  // Saved and read back with the furniture. The mug goes to storage with the table it stands on.
  const again = player(); again.sim.purchases = { ...sim.purchases }; again.keys.restore(JSON.parse(JSON.stringify(keys.record())));
  assert.deepEqual(again.keys.layout(home), keys.layout(home));
  room.point(at.a - at.w / 2 + .02, at.b - at.d / 2 + .02);
  assert.equal(room.hover, table); assert.ok(room.store());
  assert.equal(room.storage().find(row => row.model === 'good:nyc-mug-0').count, 2);
});

import { comfort } from '../dist/home-decor.js';

test('comfort counts one of each kind, names what is missing and never takes anything away', () => {
  const { sim, keys } = player(), home = housing.homes.find(h => h.offer === 'buy' && h.stories === 1 && h.beds === 1 && h.layout !== 'railroad');
  assert.equal(keys.comfort(home), null, 'only for a home the player holds');
  assert.equal(keys.acquire(home, 'buy'), '');
  // Handed over bare: a bed and a lamp.
  const bare = keys.comfort(home);
  assert.deepEqual([bare.score, bare.of, bare.level], [2, 9, 'Bare']);
  assert.deepEqual(bare.missing.slice(0, 2), ['somewhere to sit', 'a table']);
  const said = [], room = createDesigner({ home, keys, say: text => said.push(text) });
  assert.equal(room.comfort().score, 2);
  // Furnished as the open house it has everything but something of the player's own.
  assert.ok(room.furnish());
  const staged = room.comfort();
  assert.equal(staged.level, 'Comfortable'); assert.deepEqual(staged.missing, ['something of your own from the city']);
  assert.equal(said.at(-1), 'Your home is comfortable now.');
  // A mug from a gift shop on the coffee table makes it home. A second mug adds nothing.
  sim.purchases['nyc-mug-0'] = 2;
  const table = room.pieces.find(piece => piece.model.startsWith('tableCoffee'));
  for (const [da, db] of [[.15, .1], [-.15, -.1]]) {
    assert.ok(room.take('good:nyc-mug-0')); room.point(table.a + da * (table.w > table.d ? 1 : .5), table.b + db * (table.d > table.w ? 3 : 1));
    assert.ok(room.ghost.ok, room.ghost.problem); assert.ok(room.drop());
  }
  assert.deepEqual([room.comfort().score, room.comfort().level, room.comfort().missing], [9, 'Home', []]);
  assert.ok(said.includes('This place is home now.'));
  assert.equal(said.filter(text => text === 'This place is home now.').length, 1);
  // Putting things away lowers the score and says nothing about it.
  const before = said.length;
  assert.ok(room.clear());
  assert.equal(room.comfort().level, 'Bare'); assert.equal(said.slice(before).some(text => /home|comfortable|liveable/i.test(text) && !/storage/.test(text)), false);
  // A home held from before, not yet arranged, counts as it was staged.
  const old = player(), flat = housing.homes.find(h => h.offer === 'buy' && h.stories > 1);
  old.keys.restore({ homes: { [flat.id]: { type: 'owned' } }, cars: [] });
  assert.ok(old.keys.comfort(flat).score >= 6); assert.equal(old.sim.purchases, undefined, 'and nothing is granted for looking');
  assert.equal(comfort([[]]).score, 0);
});

import { waresForSale, wareFor } from '../dist/home-wares.js';

test('florists, housewares shops and electronics shops sell things for the home, and they count toward comfort', () => {
  const { sim, keys } = player(), home = housing.homes.find(h => h.offer === 'buy' && h.stories === 1 && h.beds === 1 && h.layout !== 'railroad');
  // Each trade sells its own line and the pieces of the furniture set that belong to it.
  for (const [kind, piece, ware, count] of [['florist', 'home-pottedplant', 'ware-fig', 11], ['housewares', 'home-kitchencoffeemachine', 'ware-kettle', 16], ['electronics', 'home-televisionmodern', 'ware-turntable', 11]]) {
    const shop = { id: kind + '-1', kind, name: 'Shop' }, stock = fittingStock(shop);
    assert.equal(stock.length, count, kind);
    assert.ok(stock.some(item => item.sku === piece) && stock.some(item => item.sku === ware), kind);
    assert.ok(stock.every(item => item.home && item.price > 0 && furnitureModel(item.sku)), kind);
    assert.ok(stock.every(item => menuFor(shop).some(row => row.sku === item.sku)), kind + ' menu');
    assert.deepEqual(waresForSale(kind), stock);
  }
  assert.deepEqual(waresForSale('books'), []); assert.equal(wareFor('ware-nothing'), null);
  // Each is shown, and stands at home, at one size. A plant needs only the room of its pot.
  for (const item of ['florist', 'housewares', 'electronics'].flatMap(waresForSale).filter(item => item.model === 'ware')) {
    const size = new Box3().setFromObject(showroomModel(item)).getSize(new Vector3()), kind = goodKind(item.sku);
    assert.ok(Math.abs(size.y - kind.h) < .011 && (item.foot ? kind.w === item.foot && size.x > kind.w : Math.abs(size.x - kind.w) < .011), item.name);
    assert.ok(size.x > .08 && size.x < 1.2 && size.y > .08 && size.y < 1.8, item.name + ' is the size of the real thing');
  }
  // Bought at the florist, a tree and a snake plant wait in storage.
  const florist = { id: 'florist-1', kind: 'florist', name: 'Petal & Stem' };
  sim.room = { place: florist };
  for (const sku of ['ware-fig', 'ware-snake']) assert.ok(purchaseStock(sim, florist, fittingStock(florist).find(item => item.sku === sku)));
  assert.match(sim.notice, /delivered to storage/);
  assert.equal(keys.acquire(home, 'buy'), '');
  const room = createDesigner({ home, keys, say: () => {} });
  assert.deepEqual(room.storage().filter(row => row.model.startsWith('good:')).map(row => [row.model, row.sort]), [['good:ware-fig', 'floor'], ['good:ware-snake', 'top']]);
  // The tree stands on the floor like furniture and is in the way of whoever walks there.
  const living = room.plan.rooms[0], spot = { a: (living.left + living.right) / 2, b: (living.front + living.back) / 2 };
  assert.ok(room.take('good:ware-fig')); room.point(spot.a, spot.b); assert.ok(room.ghost.ok, room.ghost.problem); assert.ok(room.drop());
  const tree = room.plan.things.find(t => t.good === 'ware-fig');
  assert.ok(tree.solid && tree.y === 0 && tree.h > 1.5);
  assert.ok(goodObject(tree));
  // With a plant the bare flat has something green; a kettle is a way to make coffee; a laptop is a computer.
  const before = room.comfort();
  assert.ok(!before.missing.includes('something green'));
  assert.ok(before.missing.includes('something of your own from the city'), 'a plant from the florist is furnishing, not a keepsake');
  const kinds = sku => comfort([[{ model: 'good:' + sku }]]).missing;
  assert.ok(!kinds('ware-kettle').includes('a coffee machine') && !kinds('ware-laptop').includes('a television, a radio or a computer') && kinds('ware-speaker').includes('a television, a radio or a computer'));
  assert.ok(!kinds('nyc-mug-0').includes('something of your own from the city'));
  // A postcard is three centimetres deep. A floor it stands on is still read back from the save.
  const thin = [['loungeSofa', 1, 2, 2.08, .86, .86, 0, 0, -1], ['good:nyc-card-0', 1, 2, .13, .03, .14, 0, .86, 0]];
  assert.equal(readPieces(thin).length, 2);
});

import { wallFaces, hangSpot, hangPiece, isHung } from '../dist/home-decor.js';

test('a print, a clock and a shelf hang on the walls, where there is wall to hang them on', () => {
  const { sim, keys } = player(), home = housing.homes.find(h => h.offer === 'buy' && h.stories === 1 && h.beds === 1 && h.layout !== 'railroad');
  const half = home.width / 2, bare = homePlan(home, 0, []);
  // The side walls, the rear wall either side of the door, and both faces of every partition. Never the street windows.
  const faces = wallFaces(bare);
  assert.ok(faces.some(f => f.run === 'b' && f.at === -half && f.out === 1 && f.from === 0 && f.to === home.depth));
  assert.ok(faces.filter(f => f.run === 'a' && f.at === home.depth).every(f => f.to <= bare.entry.a - .6 || f.from >= bare.entry.a + .6), 'the door is not wall');
  assert.ok(!faces.some(f => f.run === 'a' && f.at < .5), 'the street side is windows');
  assert.equal(faces.length, 4 + bare.walls.length * 2);
  const corner = housing.homes.find(h => h.corner && h.stories === 1), turned = homePlan(corner, 0, []);
  assert.ok(wallFaces(turned).find(f => f.run === 'b' && f.at === corner.corner * corner.width / 2).from >= turned.returns[0].length, 'nor is the glazed return of a corner home');
  // A framed print let go near the side wall hangs flat against it at eye height, facing the room.
  const print = 'good:nyc-frame-0', hung = goodKind('nyc-frame-0').hung, spot = hangSpot(bare, [], print, -half + .3, 1.5);
  assert.equal(spot.problem, '');
  const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  assert.deepEqual(spot.piece, { model: print, a: r3(-half + hung.d / 2 + .004), b: 1.5, w: hung.d, d: hung.w, h: hung.h, turn: 3, y: r2(1.5 - hung.h / 2), on: -2 });
  assert.ok(isHung(spot.piece) && hung.d < .06 && goodKind('nyc-frame-0').d > hung.d, 'upright on the wall it is thinner than leaning');
  assert.equal(hangSpot(bare, [], print, half - .2, 1.5).piece.turn, 1); assert.equal(hangSpot(bare, [], print, 2.5, home.depth - .2).piece.turn, 0);
  assert.equal(hangSpot(bare, [], print, 0, 1.5), null, 'no wall within reach in the middle of the room');
  assert.equal(hangSpot(bare, [], print, 0, .1), null, 'nor at the windows');
  assert.equal(hangSpot(bare, [], 'good:nyc-mug-0', -half + .3, 1.5), null, 'a mug does not hang');
  // Asked higher it goes higher, and stops under the ceiling.
  assert.equal(hangSpot(bare, [], print, -half + .3, 1.5, -1, 1.9).piece.y, 1.9);
  assert.equal(hangSpot(bare, [], print, -half + .3, 1.5, -1, 9).piece.y, r2(bare.ceiling - .08 - hung.h));
  // Two things do not hang over each other, nothing hangs behind the refrigerator, and a tall bookcase does not go in front of a print.
  const one = hangPiece(bare, [], -1, print, -half + .3, 1.5);
  assert.equal(one.length, 1);
  // Let go over the print at the same height, the clock goes along the wall to the nearest place that has room.
  const beside = hangPiece(bare, one, -1, 'good:ware-clock', -half + .3, 1.6, 1.3)[1], clock = goodKind('ware-clock').hung;
  assert.ok(isHung(beside) && Math.abs(beside.b - 1.5) >= (hung.w + clock.w) / 2 - .012 && Math.abs(beside.b - 1.5) < (hung.w + clock.w) / 2 + .06);
  // Where there is none within reach it says what is in the way.
  const row = [1.5, 2.0, 2.5, 3.0, 1.0, .5].reduce((list, b) => { const next = hangPiece(bare, list, -1, print, -half + .3, b, 1.2); return Array.isArray(next) ? next : list; }, []);
  assert.ok(row.length >= 5);
  assert.match(hangSpot(bare, row, 'good:ware-clock', -half + .3, 1.75, -1, 1.3).problem, /^Overlaps the framed print/);
  assert.equal(hangPiece(bare, one, -1, 'good:ware-clock', -half + .3, 1.5).length, 2, 'a clock hangs higher than a print and clears it');
  const fridge = bare.things.find(t => t.model === 'kitchenFridge'), at = Math.abs(fridge.a) > half - 1 ? [Math.sign(fridge.a) * (half - .2), fridge.b] : [fridge.a, fridge.b - Math.sign(fridge.b - 5) * .1];
  assert.match(hangSpot(bare, [], print, ...at)?.problem || 'no wall', /^In the way of the refrigerator|no wall/);
  assert.equal(placeProblem(bare, one, newPiece('bookcaseOpen', -half + .3, 1.5, 3)), 'Covers the framed print · hailing on broadway');
  assert.equal(placeProblem(bare, one, newPiece('benchCushionLow', -half + .3, 1.5, 3)), '', 'a bench goes under it');
  assert.match(hangPiece(bare, [newPiece('bookcaseOpen', -half + .25, 1.5, 3)], -1, print, -half + .3, 1.5), /^Behind the tall bookcase/);
  assert.equal(placeProblem(bare, [], newPiece('good:ware-clock', 0, 2)), 'Hang it on a wall');

  // In the designer: held near a wall it hangs, [ and ] move it, and it is drawn upright with its back to the wall.
  assert.equal(keys.acquire(home, 'buy'), '');
  Object.assign(sim.purchases, { 'nyc-frame-0': 1, 'ware-clock': 1, 'ware-shelf': 1, 'nyc-mug-0': 1, 'guitar-honey': 1 });
  const room = createDesigner({ home, keys, say: () => {} });
  assert.ok(room.furnish());
  assert.deepEqual(room.storage().filter(row => row.model.startsWith('good:')).map(row => row.sort), ['top', 'top', 'top', 'wall', 'wall']);
  const free = b => !room.pieces.some(p => !(p.y > 0) && p.a - p.w / 2 < -half + .5 && Math.abs(p.b - b) < p.d / 2 + .5 && p.h > 1);
  const wallB = [1.2, 1.6, 2, 2.4, 2.8, 3.2, .8].find(free);
  assert.ok(room.take(print)); room.point(-half + .25, wallB);
  assert.ok(room.ghost.hung && room.ghost.ok, room.ghost.problem);
  assert.ok(room.shelf(1)); assert.equal(room.ghost.y, r2(r2(1.5 - hung.h / 2) + .1));
  assert.ok(room.drop());
  const up = room.pieces.findIndex(p => p.model === print), thing = room.plan.things.find(t => t.good === 'nyc-frame-0');
  assert.ok(isHung(room.pieces[up]) && thing.hung && !thing.solid);
  const box = new Box3().setFromObject(goodObject(thing));
  assert.ok(Math.abs(box.min.x - (-half + .004)) < .006 && box.max.x - box.min.x < .06 && Math.abs(box.min.y - thing.y) < .002 && Math.abs(box.max.z - box.min.z - hung.w) < .02, 'flat against the wall');
  // It does not turn where it hangs. Pointed at from within a hand of the wall, it is picked up again.
  room.point(-half + .1, wallB); assert.equal(room.hover, up); assert.equal(room.turn(1), false);
  // Taken down and held by the coffee table it leans there, at the size it has leaning.
  const table = room.pieces.find(p => p.model.startsWith('tableCoffee'));
  assert.ok(room.grab()); room.point(table.a, table.b);
  if (!room.ghost.ok) room.point(table.a + (table.w > table.d ? .3 : 0), table.b + (table.d > table.w ? .3 : 0));
  if (room.ghost.ok && !room.ghost.hung) {
    assert.ok(room.drop());
    const down = room.pieces.find(p => p.model === print);
    assert.ok(!isHung(down) && down.h === goodKind('nyc-frame-0').h && Math.min(down.w, down.d) === goodKind('nyc-frame-0').d, 'leaning again, on the table or the floor beside it');
    room.point(down.a, down.b); assert.ok(room.grab()); room.point(-half + .25, wallB); assert.ok(room.drop(), 'and back up on the wall');
  } else assert.ok(room.cancel());
  // Asked to stand, the guitar leans on the floor by the wall instead of hanging there.
  assert.ok(room.take('good:guitar-honey')); room.point(-half + .25, wallB + .7);
  assert.ok(room.ghost.hung); assert.ok(room.stand());
  assert.ok(!room.ghost.hung); assert.ok(room.stand()); assert.ok(room.ghost.hung); assert.ok(room.cancel());
  // A clock only hangs.
  assert.ok(room.take('good:ware-clock')); room.point(0, 1.8);
  assert.deepEqual([room.ghost.ok, room.ghost.problem], [false, 'Hang it on a wall']); assert.equal(room.stand(), false);
  room.point(half - .2, 1.5);
  if (room.ghost.ok) assert.ok(room.drop()); else assert.ok(room.cancel());
  // A wall shelf takes a mug, carries it along the wall, and goes to storage with it.
  const rear = wallFaces(room.plan).filter(f => f.run === 'a' && f.at === home.depth).sort((p, q) => (q.to - q.from) - (p.to - p.from))[0], mid = (rear.from + rear.to) / 2;
  assert.ok(room.take('good:ware-shelf')); room.point(mid, home.depth - .2);
  assert.ok(room.ghost.hung && room.ghost.ok, room.ghost.problem); assert.ok(room.drop());
  const shelf = room.pieces.findIndex(p => p.model === 'good:ware-shelf'), board = room.pieces[shelf];
  assert.ok(room.take('good:nyc-mug-0')); room.point(board.a + .2, board.b);
  assert.ok(room.ghost.ok, room.ghost.problem); assert.ok(room.drop());
  let mug = room.pieces.find(p => p.model === 'good:nyc-mug-0');
  assert.equal(mug.on, shelf); assert.equal(mug.y, r2(board.y + board.h));
  room.point(board.a - .3, board.b); assert.equal(room.hover, shelf); assert.ok(room.grab());
  room.point(board.a + .3, home.depth - .2); assert.ok(room.ghost.ok, room.ghost.problem); assert.ok(room.drop());
  const moved = room.pieces[room.pieces.findIndex(p => p.model === 'good:ware-shelf')];
  mug = room.pieces.find(p => p.model === 'good:nyc-mug-0');
  assert.ok(Math.abs(moved.a - board.a - .3) < .011 && Math.abs(mug.a - moved.a - .2) < .011 && mug.on === room.pieces.indexOf(moved));
  // Saved and read back, hung things and all.
  const again = player(); again.sim.purchases = { ...sim.purchases }; again.keys.restore(JSON.parse(JSON.stringify(keys.record())));
  assert.deepEqual(again.keys.layout(home), keys.layout(home));
  room.point(moved.a - .3, moved.b); assert.ok(room.store());
  assert.deepEqual(room.storage().filter(row => /mug|shelf/i.test(row.name)).map(row => row.count), [1, 1]);
  // The seller's prints come down with the staging: a floor the player furnishes has walls of its own.
  assert.equal(homePlan(home, 0).own, false); assert.equal(room.plan.own, true);
});

import { roomTarget, roomPick } from '../dist/home-designer-view.js';

test('pointing at the room itself picks the piece, the table top, the shelf or the height on the wall', () => {
  const { sim, keys } = player(), home = housing.homes.find(h => h.offer === 'buy' && h.stories === 1 && h.beds === 1 && h.layout !== 'railroad');
  assert.equal(keys.acquire(home, 'buy'), '');
  Object.assign(sim.purchases, { 'nyc-mug-0': 2, 'nyc-frame-0': 1, 'home-bookcaseopen': 1 });
  const room = createDesigner({ home, keys, say: () => {} }), half = home.width / 2;
  assert.ok(room.furnish());
  const down = [0, -1, 0], sofa = room.pieces.findIndex(p => /Sofa/.test(p.model)), table = room.pieces.findIndex(p => p.model.startsWith('tableCoffee')), books = room.pieces.findIndex(p => p.on === table);
  const over = (piece, da = 0, db = 0) => [piece.a + da, 2.6, piece.b + db];
  // Straight down: the sofa under the pointer, and the books before the table they lie on.
  assert.equal(roomPick(room.plan, room.pieces, over(room.pieces[sofa]), down), sofa);
  assert.equal(roomPick(room.plan, room.pieces, over(room.pieces[books]), down), books);
  assert.equal(roomPick(room.plan, room.pieces, [0, 2.6, 1.2], down), -1, 'bare floor');
  assert.ok(room.pick(sofa)); assert.equal(room.hover, sofa); assert.equal(room.pick(-1), false); assert.equal(room.hover, -1);
  // From across the room, the piece the eye meets first; and nothing through a partition.
  const eye = [0, 1.6, 1], toward = (from, to) => { const run = to.map((v, i) => v - from[i]), length = Math.hypot(...run); return run.map(v => v / length); };
  const seat = room.pieces[sofa];
  assert.equal(roomPick(room.plan, room.pieces, eye, toward(eye, [seat.a, .5, seat.b])), sofa);
  const hidden = room.pieces.findIndex(p => p.b > room.plan.rooms[0].back + .4 && Math.abs(p.a) > 1.2 && !(p.y > 0)), behind = room.pieces[hidden];
  const wall = room.plan.walls.find(w => w.w > w.d && Math.abs(w.b - room.plan.rooms[0].back) < .2 && Math.abs(w.a - behind.a) < w.w / 2);
  if (wall) assert.notEqual(roomPick(room.plan, room.pieces, [behind.a, 1.6, 1], toward([behind.a, 1.6, 1], [behind.a, behind.h / 2, behind.b])), hidden, 'a piece behind a wall');
  // A mug in hand: the coffee table's top where the ray comes down on it, the floor beside it otherwise.
  const top = room.pieces[table], onTable = roomTarget(room.plan, room.pieces, 'good:nyc-mug-0', over(top, top.w / 2 - .1, top.d / 2 - .1), down);
  assert.deepEqual([Math.round(onTable.t * 100) / 100, onTable.shelf], [Math.round((2.6 - top.h) * 100) / 100, 0]);
  assert.equal(roomTarget(room.plan, room.pieces, 'good:nyc-mug-0', [0, 2.6, 1.2], down).shelf, undefined);
  assert.ok(room.take('good:nyc-mug-0')); room.point(onTable.a, onTable.b, onTable);
  assert.ok(room.ghost.ok && room.ghost.on === table, room.ghost.problem); assert.ok(room.drop());
  // Into a tall bookcase from the front: the shelf the eye lands on.
  assert.ok(room.take('bookcaseOpen'));
  const spot = [[0, 1.5], [.8, 1.5], [-.8, 1.5], [0, 2.2], [1.5, 1.2], [-1.5, 1.2]].find(([a, b]) => { room.point(a, b); return room.ghost.ok; });
  assert.ok(spot); assert.ok(room.drop());
  const caseAt = room.pieces.findIndex(p => p.model === 'bookcaseOpen'), shelves = room.pieces[caseAt], heights = [.13, .54, .97, 1.38];
  const front = [shelves.a, 0, shelves.b - shelves.d / 2 - 1.2];
  for (const [shelf, height] of heights.entries()) {
    const from = [front[0], height + .5, front[2]], target = roomTarget(room.plan, room.pieces, 'good:nyc-mug-0', from, toward(from, [shelves.a, height, shelves.b]));
    assert.equal(target.shelf, shelf, 'shelf ' + shelf);
    if (shelf === 2) { assert.ok(room.take('good:nyc-mug-0')); room.point(target.a, target.b, target); assert.ok(room.ghost.ok, room.ghost.problem); assert.equal(room.ghost.y, height); assert.ok(room.cancel()); }
  }
  // A print in hand, pointed at the side wall at two metres, hangs with its middle there. Pointed at the floor it does not go up the wall.
  const print = 'good:nyc-frame-0', hung = goodKind('nyc-frame-0').hung, free = [1.2, 1.6, 2, 2.4, 2.8, 3.2, .8].find(b => !room.pieces.some(p => !(p.y > 0) && p.a - p.w / 2 < -half + .6 && Math.abs(p.b - b) < p.d / 2 + .5 && p.h > 1));
  const look = [0, 1.6, free], onWall = roomTarget(room.plan, room.pieces, print, look, toward(look, [-half, 2, free]));
  assert.ok(Math.abs(onWall.a - (-half + .05)) < .001 && Math.abs(onWall.b - free) < .001 && Math.abs(onWall.bottom - (2 - hung.h / 2)) <= .026);
  assert.ok(room.take(print)); room.point(onWall.a, onWall.b, onWall);
  assert.ok(room.ghost.hung && room.ghost.ok, room.ghost.problem); assert.ok(Math.abs(room.ghost.y + hung.h / 2 - 2) <= .03);
  const onFloor = roomTarget(room.plan, room.pieces, print, look, toward(look, [-1, 0, free]));
  assert.equal(onFloor.bottom, undefined); assert.ok(Math.abs(onFloor.a + 1) < .001);
  assert.ok(room.cancel());
  // A sofa pointed past the wall stands inside it.
  const past = roomTarget(room.plan, room.pieces, 'loungeSofa', look, toward(look, [-half - 3, 0, free]));
  assert.ok(past.a >= -half && past.a < -half + .2);
});

import { extent } from '../dist/home-decor.js';
import { validDecor } from '../dist/shared-scene.js';

test('placed freely a piece goes exactly where pointed, turns 15 degrees at a time and may stand over other things', () => {
  const { sim, keys } = player(), home = housing.homes.find(h => h.offer === 'buy' && h.stories === 1 && h.beds === 1 && h.layout !== 'railroad');
  assert.equal(keys.acquire(home, 'buy'), '');
  const room = createDesigner({ home, keys, say: () => {} }), half = home.width / 2, near = (p, q) => Math.abs(p - q) < 1e-9;
  assert.ok(room.furnish());
  sim.purchases['nyc-mug-0'] = 1; sim.purchases['home-loungechairrelax'] = (sim.purchases['home-loungechairrelax'] || 0) + 1;
  const at = model => room.pieces.findIndex(p => p.model === model || p.model.startsWith(model));
  // The armchair this test brings in is the last one on the floor, whatever the staging stood there.
  const chairAt = () => room.pieces.findLastIndex(p => p.model === 'loungeChairRelax');
  const table = room.pieces[at('tableCoffee')], sofa = room.pieces[at('lounge')];
  // As things were: an armchair pointed at the coffee table slides off it, and turns a quarter at a time.
  assert.equal(room.free, false);
  assert.ok(room.take('loungeChairRelax')); room.point(table.a, table.b);
  assert.ok(!room.ghost.ok || Math.hypot(room.ghost.a - table.a, room.ghost.b - table.b) > .3, 'it does not stand on the table');
  assert.ok(room.turn(1)); assert.equal(room.held.turn, 1);
  // Placed freely it stands exactly there, over the table.
  assert.equal(room.setFree(), true); assert.equal(room.free, true);
  assert.deepEqual([room.ghost.ok, room.ghost.a, room.ghost.b], [true, table.a, table.b]);
  // It turns 15 degrees at a time; six turns make the quarter, and its two sides change places.
  const square = { w: room.ghost.w, d: room.ghost.d };
  assert.ok(room.turn(1)); assert.ok(near(room.held.turn, 1 + 1 / 6)); assert.deepEqual([room.ghost.w, room.ghost.d], [square.w, square.d]);
  for (let i = 0; i < 5; i++) room.turn(1);
  assert.ok(near(room.held.turn, 2)); assert.deepEqual([room.ghost.w, room.ghost.d], [square.d, square.w]);
  for (let i = 0; i < 3; i++) room.turn(-1);
  assert.ok(near(room.held.turn, 1.5));
  // Clear of the table, in the open floor, it is set down at 45 degrees.
  const open = [[0, 1.3], [.8, 1.3], [-.8, 1.3], [0, 2], [1.4, 1.6]].find(([a, b]) => { room.point(a, b); return room.ghost.ok; });
  assert.ok(room.drop());
  const chair = room.pieces[chairAt()];
  assert.ok(near(chair.turn, 1.5) && chair.a === open[0] && chair.b === open[1]);
  // It is walked round as the square about its turned outline, drawn at its own size, and its seat faces the way it was turned.
  const drawn = room.plan.things.find(t => t.piece === chairAt()), wide = (chair.w + chair.d) * Math.SQRT1_2;
  assert.ok(Math.abs(extent(chair).w - wide) < 1e-9 && Math.abs(drawn.w - wide) < 1e-9 && Math.abs(drawn.d - wide) < 1e-9);
  assert.deepEqual([drawn.turn, drawn.size, Math.round(drawn.spin * 1e6)], [1, [chair.w, chair.d], Math.round(Math.PI / 4 * 1e6)]);
  const seat = room.plan.seats.find(s => s.fixture === drawn);
  assert.ok(Math.abs(seat.da + Math.SQRT1_2) < 1e-9 && Math.abs(seat.db - Math.SQRT1_2) < 1e-9, 'half way between facing -a and facing +b');
  // Pointed at inside its turned outline it is the piece under the pointer; in the corner of the square about it, it is not.
  room.point(chair.a, chair.b); assert.equal(room.hover, chairAt());
  room.point(chair.a + wide / 2 - .03, chair.b + wide / 2 - .03); assert.notEqual(room.hover, chairAt());
  // Where it stands it turns on by 15 degrees while placing freely, and back to the square when not.
  room.point(chair.a, chair.b); assert.ok(room.turn(1)); assert.ok(near(room.pieces[chairAt()].turn, 1.5 + 1 / 6));
  room.setFree(false); room.point(chair.a, chair.b);
  const squared = room.turn(1);
  if (squared) assert.equal(room.pieces[chairAt()].turn, 2);
  // A table turned 30 degrees carries its books round with it, and takes a mug only on its own top.
  room.setFree(true);
  const booksAt = room.pieces.findIndex(p => p.on === at('tableCoffee')), before = room.pieces[booksAt], offset = [before.a - table.a, before.b - table.b];
  room.point(table.a, table.b); assert.equal(room.hover >= 0, true);
  room.pick(at('tableCoffee')); assert.ok(room.turn(1)); room.pick(at('tableCoffee')); assert.ok(room.turn(1));
  const turnedTable = room.pieces[at('tableCoffee')], books = room.pieces.find(p => p.on === at('tableCoffee') && p.model === before.model), c = Math.cos(Math.PI / 6), s = Math.sin(Math.PI / 6);
  assert.ok(near(turnedTable.turn, table.turn + 2 / 6) && near(books.turn, before.turn + 2 / 6));
  assert.ok(Math.abs(books.a - (table.a + offset[0] * c + offset[1] * s)) < .006 && Math.abs(books.b - (table.b - offset[0] * s + offset[1] * c)) < .006);
  const corner = [turnedTable.a + turnedTable.w / 2 - .09, turnedTable.b + turnedTable.d / 2 - .07];
  assert.ok(room.take('good:nyc-mug-0')); room.point(...corner);
  assert.ok(!(room.ghost.ok && room.ghost.on === at('tableCoffee')), 'the corner of the square it was is no longer table');
  assert.ok(room.cancel());
  // It still has to be inside the home and out of the way in.
  assert.equal(placeProblem(room.plan, room.pieces, { ...newPiece('loungeSofa', half - .3, 1.5, .5) }, -1, { free: true }), 'Outside the walls');
  assert.equal(placeProblem(room.plan, room.pieces, newPiece('loungeChairRelax', room.plan.entry.a, room.plan.entry.b, .5), -1, { free: true }), 'Keep the way in clear');
  assert.equal(placeProblem(room.plan, room.pieces, newPiece('loungeChairRelax', sofa.a, sofa.b, 0), -1, { free: true }), '', 'over the sofa, if that is what is wanted');
  assert.match(placeProblem(room.plan, room.pieces, newPiece('loungeChairRelax', sofa.a, sofa.b, 0)), /^Overlaps/);
  // Saved, read back and sent to a visitor with its turn.
  const again = player(); again.sim.purchases = { ...sim.purchases }; again.keys.restore(JSON.parse(JSON.stringify(keys.record())));
  assert.deepEqual(again.keys.layout(home), keys.layout(home));
  const rows = packPieces(room.pieces);
  assert.ok(validDecor(JSON.parse(JSON.stringify(rows))));
  assert.equal(readPieces([['loungeSofa', 1, 2, 2.08, .86, .86, 4, 0, -1]]), null); assert.equal(readPieces([['loungeSofa', 1, 2, 2.08, .86, .86, -.5, 0, -1]]), null);
  assert.equal(validDecor([['loungeSofa', 1, 2, 2.08, .86, .86, 4, 0, -1]]), false); assert.equal(validDecor([['loungeSofa', 1, 2, 2.08, .86, .86, 1.5, 0, -1]]), true);
});
