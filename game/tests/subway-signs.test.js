import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../dist/vendor/three.module.min.js';
import { createSubway, createSubwayEntrances } from '../dist/subway.js';
import { platformAt } from '../dist/subway-space.js';

const data = JSON.parse(readFileSync(new URL('../dist/transit.json', import.meta.url), 'utf8'));

function recordingCanvas() {
  const canvas = { words: [], circles: [] };
  const context = new Proxy({
    fillText(word) { canvas.words.push(word); },
    arc() { canvas.circles.push(this.fillStyle); },
  }, { get(target, key) { return target[key] ?? (() => {}); } });
  canvas.getContext = () => context;
  return canvas;
}

test('street lettering identifies the complex and lines, and marks exit-only portals', () => {
  const subway = createSubway(data), signs = createSubwayEntrances({ createCanvas: recordingCanvas });
  const [portal] = subway.portalsNear(300,-85,60);
  signs.update({ routesByName: subway.routesByName, portalsNear: () => [portal, { ...portal, entry: false }] }, portal);
  const groups = signs.group.children.filter(mesh => mesh.name === 'Prince St entrance signs');
  assert.equal(groups.length, 2);
  const [entry, exit] = groups.map(mesh => mesh.material.map.image);
  assert.deepEqual(entry.words, ['R','W','Prince St','Subway']);
  assert.deepEqual(exit.words, ['R','W','Prince St','Exit only']);
  assert.deepEqual(entry.circles, ['#F6BC26','#F6BC26']);
  signs.update(null, { x: 2000, z: 2000 });
  assert.ok(groups.every(mesh => !mesh.parent));
  signs.dispose();
});

test('the Union Square L platform uses its own route bullet and changes its departure board as a train arrives', t => {
  const original = globalThis.document;
  globalThis.document = { createElement: recordingCanvas };
  t.after(() => { if (original) globalThis.document = original; else delete globalThis.document; });
  const subway = createSubway(data), scene = new THREE.Scene(), view = subway.preview(scene);
  const stop = 'L03', platform = subway.table.platforms[stop], station = subway.table.stationAt(stop);
  const portal = { ...station, station, stop, kind: 0, open: false, y: 0, angle: 0 };
  const frame = platformAt(platform, portal, 0);
  const service = subway.table.departures(station, 43200).find(s => s.pattern.route === 'L');
  const journey = { station, platform, stop, service, phase: 'waiting', remaining: 14, index: service.index };
  view.update(journey, frame, frame);
  const signs = [];
  view.station.traverse(mesh => { if (mesh.material?.map?.image.words?.length) signs.push(mesh); });
  const arrow = signs.find(mesh => mesh.material.map.image.words.includes('↑ Platform'));
  assert.deepEqual(arrow.material.map.image.words.slice(-2), ['L','↑ Platform']);
  assert.equal(arrow.material.map.image.circles.at(-1), '#7C858C');
  const boards = signs.filter(mesh => mesh.material.map.image.words.includes(service.pattern.headsign));
  assert.equal(boards.length, 2);
  assert.ok(Math.abs(boards[0].rotation.y - boards[1].rotation.y) === Math.PI);
  assert.match(boards[0].material.map.image.words.at(-1), /3 min/);
  view.update({ ...journey, remaining: 3 }, frame, frame);
  assert.match(boards[0].material.map.image.words.at(-1), /Arriving/);
  const newer = subway.table.platforms.Q04;
  const newPortal = { ...portal, stop: 'Q04', station: subway.table.stationAt('Q04') };
  view.preview(newPortal, newer, () => 0);
  assert.ok(view.station.getObjectByName('Second Avenue station vault').visible);
  assert.equal(view.station.getObjectByName('Cut-and-cover station').visible, false);
  view.preview(portal, platform, () => 0);
  assert.equal(view.station.getObjectByName('Second Avenue station vault').visible, false);
  view.dispose();
});
