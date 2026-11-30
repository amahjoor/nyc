import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../dist/vendor/three.module.min.js';
import { prepareTerrain, sampleTerrain } from '../dist/landscape.js';
import { createStreetscape, ROAD_LIFT, SIDEWALK_LIFT } from '../dist/streetscape.js';

const corners = [
  { key: '36,10', x: 18001.978, z: 5395.471, nx: .691302, nz: -.722566, width: 1.438, lip: .01524, grade: .064, cross: -.012 },
  { key: '35,10', x: 17986.847, z: 5392.417, nx: -.778050, nz: -.628203, width: 1.405, lip: .01778, grade: .053, cross: -.045 },
];
const point = (c, side, depth) => [c.x + depth*c.nx - side*c.nz, c.z + depth*c.nz + side*c.nx];
const close = (a, b, tolerance) => assert.ok(Math.abs(a-b) < tolerance, `${a} vs ${b}`);

function topAt(mesh, x, z) {
  const p = mesh.geometry.attributes.position, material = mesh.geometry.attributes.aPaving;
  let highest = -Infinity;
  for (let i = 0; i < p.count; i += 3) {
    if (material.getZ(i) !== 0) continue;
    const ax = p.getX(i), az = p.getZ(i), ay = p.getY(i);
    const ux = p.getX(i+1)-ax, uz = p.getZ(i+1)-az, vx = p.getX(i+2)-ax, vz = p.getZ(i+2)-az;
    const det = ux*vz - uz*vx;
    if (Math.abs(det) < 1e-10) continue;
    const u = ((x-ax)*vz - (z-az)*vx)/det, v = (ux*(z-az) - uz*(x-ax))/det;
    if (u >= 0 && v >= 0 && u+v <= 1)
      highest = Math.max(highest, ay + u*(p.getY(i+1)-ay) + v*(p.getY(i+2)-ay));
  }
  return highest;
}

test('both 153 Street ramps render and ground feet and wheels at the surveyed grade on the one-metre DEM', async t => {
  const read = path => readFileSync(new URL('../dist/' + path, import.meta.url));
  const region = JSON.parse(read('landscape-index.json')).regions.find(r => r.id === 'baisley-pond-bend');
  const data = JSON.parse(read(region.terrainUrl)), raw = read('landscape/' + data.heightsUrl);
  data.heights = Array.from({ length: data.width * data.height }, (_, i) => data.heightEncoding.offset + raw.readUInt16LE(2*i) * data.heightEncoding.scale);
  const dem = prepareTerrain(data);
  close(dem.dx, 1, 1e-8); close(dem.dz, 1, 1e-8);
  const heightAt = (x, z) => sampleTerrain(dem, x, z)?.elevation ?? 0;
  // Each simplified test curb has only two end vertices. A ramp must also cut
  // through the interiors of long sidewalk triangles, even at the cell seam.
  const surfaces = corners.flatMap(c => [
    { kind: 'sidewalk', subtype: 'right-of-way sidewalk', polygon: [[-7,0],[7,0],[7,8],[-7,8]].map(p => point(c,...p)) },
    { kind: 'roadbed', subtype: 'roadbed', polygon: [[-7,0],[7,0],[7,-5],[-7,-5]].map(p => point(c,...p)) },
  ]);
  const cells = Object.fromEntries(corners.map(c => [c.key, { url: '/survey' }]));
  const scene = new THREE.Scene();
  const streets = createStreetscape({ scene, heightAt, index: { cells }, live: false, radius: 20,
    fetcher: async () => ({ ok: true, json: async () => ({ surfaces, trees: [] }) }) });
  t.after(() => streets.dispose());
  assert.ok(await streets.prepareAt({ x: 17995.91, z: 5399.8 }, 5000));
  for (const c of corners) {
    // Ownership follows the sidewalk polygon's centroid.
    const mesh = scene.getObjectByName('Street walk ' + c.key);
    assert.ok(mesh);
    const foot = heightAt(c.x, c.z) + ROAD_LIFT + c.lip;
    for (const side of [-c.width*.49, 0, c.width*.49]) for (const depth of [.1,.5,1,1.6]) {
      const [x,z] = point(c, side, depth), surface = streets.surfaceOnGround(x,z,sampleTerrain(dem,x,z));
      close(surface.elevation, foot + c.cross*side + c.grade*depth, .0001);
      close(topAt(mesh,x,z), surface.elevation, .001);
      close(heightAt(x,z) + streets.offsetAt(x,z), surface.elevation, .0001);
      close(-(surface.normal.x*c.nx + surface.normal.z*c.nz)/surface.normal.y, c.grade, .0001);
    }
    for (const [side,depth] of [[2,1],[0,6]]) close(streets.offsetAt(...point(c,side,depth)), SIDEWALK_LIFT, 1e-9);
    close(streets.offsetAt(...point(c,0,-1)), ROAD_LIFT, 1e-9);
  }
});

test('the shipped street outlines support both ramp lips without a live NYC request', async t => {
  const scene = new THREE.Scene(), requests = new Set();
  const streets = createStreetscape({ scene, heightAt: () => 5, live: false, radius: 20, fetcher: async url => {
    assert.match(url, /^\.\/baisley-pond\/3[56]_10\.json$/);
    requests.add(url);
    return { ok: true, json: async () => JSON.parse(readFileSync(new URL('../dist/' + url, import.meta.url))) };
  } });
  t.after(() => streets.dispose());
  assert.ok(await streets.prepareAt({ x: 17995.91, z: 5399.8 }, 10000));
  assert.equal(requests.size, 2);
  for (const c of corners) {
    const [x,z] = point(c, 0, .5);
    close(streets.offsetAt(x,z), ROAD_LIFT + c.lip + .5*c.grade, .0001);
    close(topAt(scene.getObjectByName('Street walk ' + c.key),x,z), 5 + streets.offsetAt(x,z), .001);
  }
});
