import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../dist/vendor/three.module.min.js';
import { createSubway, createSubwayEntrances } from '../dist/subway.js';
import {createGraphics} from '../dist/gfx.js';
import {SUBWAY_LAYER} from '../dist/subway-light.js';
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

test('stairs and arriving trains never change the light set used to compile the city',t=>{
  const original=globalThis.document;
  globalThis.document={createElement:recordingCanvas};
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document;});
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
  const g=createGraphics({renderer:{shadowMap:{}},scene,camera});
  const lights=()=>{
    const rows=[];
    scene.traverseVisible(o=>{if(o.isLight && camera.layers.test(o.layers))rows.push(o.uuid);});
    return rows.sort();
  };
  const street=lights(),initial=g.fill.color.clone();
  const subway=createSubway(data),view=subway.preview(scene);
  const stop='R22',platform=subway.table.platforms[stop],station=subway.table.stationAt(stop);
  const portal={...station,station,stop,kind:0,open:false,y:0,angle:0};
  const frame=platformAt(platform,portal,0);
  const service=subway.table.departures(station,43200)[0];
  const journey={station,platform,stop,service,phase:'station',remaining:14,index:service.index};
  view.update(journey,frame,frame);
  camera.layers.enable(SUBWAY_LAYER);
  assert.deepEqual(lights(),street);
  let m;
  view.station.traverse(o=>{if(o.material?.isMeshStandardMaterial)m=o.material;});
  const shader={...THREE.ShaderLib.standard,uniforms:{}};
  m.onBeforeCompile(shader);
  const lamps=shader.uniforms.stationLamp.value;
  assert.deepEqual(lamps.map(p=>p.w),[7,11,11,0]);
  camera.layers.set(SUBWAY_LAYER);g.subwayInterior=true;
  view.update({...journey,phase:'dwell'},frame,frame);
  assert.deepEqual(lights(),street);
  assert.equal(g.sun.intensity,0);
  assert.equal(lamps[3].w,4);
  const at=lamps[3].x;
  view.update({...journey,phase:'dwell'},frame,{...frame,x:frame.x+7});
  assert.ok(Math.abs(lamps[3].x-at-7)<1e-4);
  camera.layers.set(0);g.subwayInterior=false;
  assert.equal(g.sun.intensity,1);assert.ok(g.fill.color.equals(initial));
  view.dispose();
  assert.deepEqual(lights(),street);
});
