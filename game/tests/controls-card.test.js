import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { controlContext, controlRows, controlTitle, createControlsCard, readControlRows } from '../dist/controls-card.js';

// The pause menu's reference, read out of the real page into just enough of a document.
const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
function page() {
  const elements = new Map();
  const make = (tag, text = '') => ({ tagName: tag.toUpperCase(), textContent: text, hidden: false, children: [], replaceChildren(...next) { this.children = next; } });
  for (const [, name, body] of html.matchAll(/<div id="controls-(\w+)" class="pause-keys"[^>]*>(.*?)<\/div>/g)) {
    const section = make('div');
    section.children = [...body.matchAll(/<(span|kbd)[^>]*>([^<]*)</g)].map(([, tag, text]) => make(tag, text.replace(/&amp;/g, '&')));
    elements.set('controls-' + name, section);
  }
  for (const id of ['controls-card', 'controls-card-title', 'controls-card-rows', 'controls-card-foot']) {
    assert.ok(html.includes(`id="${id}"`), `${id} is in the page`);
    elements.set(id, Object.assign(make('div'), { hidden: id === 'controls-card' }));
  }
  return { getElementById: id => elements.get(id) || null, createElement: tag => make(tag), elements };
}
const walker = (player = {}, rest = {}) => ({ player: { mode: 'walk', ...player }, ...rest });

test('the reference in the pause menu reads as rows of an action, its keys and its controller buttons', () => {
  const table = readControlRows(page());
  assert.deepEqual(Object.keys(table), ['foot', 'vehicles', 'skate', 'combat', 'city', 'camera']);
  for (const rows of Object.values(table)) assert.ok(rows.length >= 6);
  assert.deepEqual(table.skate[2], { label: 'Ollie', keys: 'HOLD, RELEASE SPACE', pad: 'RS ↓ ↑' });
  assert.deepEqual(table.foot.find(row => row.keys === 'Z'), { label: 'Controls for now, cash and health', keys: 'Z', pad: 'D-PAD ↓' });
});

test('each situation gets the controls that apply to it', () => {
  const table = readControlRows(page()), labels = (context, ...rest) => controlRows(context, table, ...rest).map(row => row.label);
  assert.equal(controlContext(walker()), 'walk');
  assert.equal(controlContext(walker({ mode: 'skate' })), 'skate');
  assert.equal(controlContext(walker({ mode: 'bike' })), 'bike');
  assert.equal(controlContext(walker({ mode: 'drive' })), 'drive');
  assert.equal(controlContext(walker({ mode: 'transport' }), true), 'fly');
  assert.equal(controlContext(walker({ mode: 'transport' }), false), 'transport');
  assert.equal(controlContext(walker({ mode: 'passenger' })), 'passenger');
  assert.equal(controlContext(walker({}, { seat: {} })), 'seated');
  assert.equal(controlContext(walker({ armed: true })), 'armed');
  assert.equal(controlContext(walker({ armed: true }, { seat: {} })), 'seated');
  assert.equal(controlContext(walker({ water: true })), 'swim');
  assert.equal(controlContext(walker({}, { busPassenger: {} })), 'transit');

  // On a skateboard: every trick, how to step off, and the phone.
  const skate = labels('skate');
  assert.deepEqual(skate.slice(0, 4), ['Push / brake', 'Carve, spin in the air', 'Ollie', 'Kickflip / heelflip']);
  assert.deepEqual(skate.slice(-2), ['Skateboard', 'Open phone']);
  assert.equal(skate.length, table.skate.length + 2);
  assert.equal(controlTitle('skate'), 'Skateboard');

  // Sitting down with food: eat, throw the empty away, stand up, order more.
  assert.deepEqual(labels('seated'), ['Interact, sit, use transit', 'Use food or drink', 'Throw empty container', 'Open phone', 'Shop, order, talk', 'Inventory']);
  assert.deepEqual(controlRows('seated', table).find(row => row.label === 'Use food or drink'), { label: 'Use food or drink', key: 'TAP X / HOLD TO FINISH' });

  // A car leaves the bicycle and the aircraft out; a bicycle keeps only what a bicycle does.
  assert.ok(labels('drive').includes('Handbrake') && labels('drive').includes('Duck in vehicle'));
  for(const mode of ['drive','passenger']){
    assert.ok(labels(mode).includes('Aim from a seat'));
    assert.ok(labels(mode).includes('Fire / reload while aiming'));
  }
  assert.ok(!labels('transport').includes('Aim from a seat'));
  assert.ok(!labels('drive').some(label => /bike|Aircraft/.test(label)));
  assert.deepEqual(labels('bike'), ['Steer', 'Exit vehicle', 'Hold horn / ring bicycle bell', 'Pedal / brake on bike', 'Brake, then walk bike back', 'Bike wheelie', 'Sprint on bike', 'Open phone']);
  assert.ok(labels('fly').includes('Aircraft climb / descend'));
  assert.ok(!labels('walk').some(label => /^Swim/.test(label)) && labels('swim').includes('Swim up / dive'));

  // Food in hand comes first on foot.
  assert.deepEqual(labels('walk', 'keyboard', true).slice(0, 2), ['Use food or drink', 'Throw empty container']);
  assert.equal(labels('walk', 'keyboard', true).length, labels('walk').length);
  assert.equal(labels('walk')[0], 'Move');

  // The controller column, without the actions it has no button for.
  const pad = controlRows('walk', table, 'pad');
  assert.equal(pad[0].key, 'L-STICK');
  assert.ok(!pad.some(row => row.label === 'Use food or drink' || row.label === 'Throw empty container'));
  for (const context of ['skate', 'bike', 'drive', 'fly', 'passenger', 'transit', 'seated', 'swim', 'armed', 'walk'])
    for (const device of ['keyboard', 'pad']) {
      const rows = controlRows(context, table, device);
      assert.ok(rows.length >= 2 && rows.length <= 18, `${context} on ${device}: ${rows.length} rows`);
      for (const row of rows) assert.match(row.key, /[A-Za-z0-9↑[]/);
    }
});

test('the card opens on a press, follows the player, and closes on a second press or after a while', () => {
  const document = page(), el = id => document.elements.get(id);
  let clock = 0;
  const card = createControlsCard(document, { now: () => clock, life: 14000 });
  const shown = () => ({ hidden: el('controls-card').hidden, title: el('controls-card-title').textContent, rows: el('controls-card-rows').children.length / 2 });
  card.update(walker());
  assert.equal(el('controls-card').hidden, true, 'nothing shows until it is asked for');

  assert.equal(card.toggle('keyboard'), true);
  card.update(walker());
  assert.deepEqual([shown().hidden, shown().title], [false, 'On foot']);
  assert.deepEqual(el('controls-card-rows').children.slice(0, 2).map(node => [node.tagName, node.textContent]), [['SPAN', 'Move'], ['KBD', 'W A S D']]);
  assert.match(el('controls-card-foot').textContent, /^Z to close/);

  // Stepping onto a board changes the card while it is up.
  const drawn = el('controls-card-rows').children;
  card.update(walker());
  assert.equal(el('controls-card-rows').children, drawn, 'an unchanged situation is not drawn again');
  clock = 3000; card.update(walker({ mode: 'skate' }));
  assert.equal(shown().title, 'Skateboard');
  clock = 6000; card.update(walker({}, { seat: {} }));
  assert.deepEqual([shown().title, shown().rows], ['Seated', 6]);

  assert.equal(card.toggle('keyboard'), false, 'a second press puts it away');
  assert.equal(el('controls-card').hidden, true);

  // From a controller it shows buttons, and it goes away on its own, under the phone or at an ending.
  clock = 10000; card.toggle('pad'); card.update(walker({ mode: 'skate' }));
  assert.deepEqual(el('controls-card-rows').children.slice(4, 6).map(node => node.textContent), ['Ollie', 'RS ↓ ↑']);
  assert.match(el('controls-card-foot').textContent, /^D-pad ↓ to close/);
  clock = 23999; card.update(walker({ mode: 'skate' })); assert.equal(card.open, true);
  clock = 24001; card.update(walker({ mode: 'skate' })); assert.deepEqual([card.open, el('controls-card').hidden], [false, true]);
  card.toggle(); card.update(walker(), false, true); assert.equal(card.open, false, 'the open phone covers that corner');
  card.toggle(); card.update(walker({}, { ending: 'wasted' })); assert.equal(card.open, false);

  // A page without the card (the test harness, an old shell) leaves the key harmless.
  const bare = createControlsCard({ getElementById: () => null, createElement: () => ({}) });
  assert.equal(bare.toggle(), false); bare.update(walker());
});
