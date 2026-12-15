import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareDecks } from '../dist/deck-prep.js';
import { TransportSurfaces } from '../dist/transport-surfaces.js';

function span() {
  const x = Array.from({ length: 42 }, (_, i) => i * 8);
  const polygon = [...x.map(s => [s, 0]), ...x.reverse().map(s => [s, 26])];
  return { kind: 'transport', subtype: 'bridge', id: 'span', sourceId: 'survey',
    elevationUnits: 'meters', elevationStatus: 'surveyed', verticalDatum: 'NAVD88',
    polygon, holes: [], elevations: { holes: [], polygon: polygon.map(([s, z]) => 9 + Math.sin(.024 * s) - z * .02) } };
}

test('overlapping tiles share one solve, keep only live results and agree with the road at every vertex', async t => {
  const reference = new TransportSurfaces(), streamed = new TransportSurfaces();
  const previous = globalThis.self, queued = [];
  const worker = { postMessage: data => queued.push(structuredClone(data)), terminate() {} };
  const thread = globalThis.self = { postMessage(data, transfer) {
    assert.equal(transfer.length, 4);
    worker.onmessage({ data: structuredClone(data, { transfer }) });
  } };
  const loader = prepareDecks(streamed.surveys, { start: () => worker });
  t.after(() => {
    loader.dispose(); reference.dispose(); streamed.dispose();
    if (previous === undefined) delete globalThis.self;
    else globalThis.self = previous;
  });
  await import('../dist/deck-worker.js');
  const first = span(), next = span(), old = new AbortController(), live = new AbortController();
  const waiting = [loader.prime([first], old.signal), loader.prime([next], live.signal)];
  old.abort();
  assert.equal(queued.length, 1);
  thread.onmessage({ data: queued.shift() });
  await Promise.all(waiting);
  assert.equal(streamed.surveys.has(first), false);
  assert.ok(streamed.surveys.get(next).triangles.length > 100);
  reference.setFeatures([first]); streamed.setFeatures([next]);
  for (const part of ['mesh', 'structure']) {
    const a = reference[part].geometry, b = streamed[part].geometry;
    assert.deepEqual(a.index?.array, b.index?.array);
    assert.deepEqual(a.attributes.position.array, b.attributes.position.array);
    assert.deepEqual(a.attributes.normal.array, b.attributes.normal.array);
  }
  for (let x = 1; x < 328; x += 6)
    assert.deepEqual(reference.surfacesAt(x, 14), streamed.surfacesAt(x, 14));
});

test('unavailable, failed and timed out workers leave the local solver in control', async () => {
  for (const mode of ['blocked', 'error', 'timeout', 'dispose']) {
    const deck = span(), controller = new AbortController(), cache = new WeakMap();
    const worker = { postMessage() {}, terminate() {} };
    const loader = prepareDecks(cache, { timeout: 20, start() {
      if (mode === 'blocked') throw new Error('unavailable');
      return worker;
    } });
    const waiting = loader.prime([deck], controller.signal);
    if (mode === 'error') worker.onerror({});
    if (mode === 'dispose') loader.dispose();
    await waiting;
    worker.onmessage?.({ data: { ticket: 1, survey: null } });
    assert.equal(cache.has(deck), false);
    loader.dispose();
  }
});
