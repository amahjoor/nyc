import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCell, cellBounds, matchPaintedCrossings } from '../dist/streetscape.js';
import { streetArms, stripePaths, stripeSections, stripeEdge, STRIPE_WIDTH } from '../dist/street-stripes.js';

const street = (points, width = 10) => ({ points, width, kind: 'residential', roadwayType: 1, fromLevel: 13, toLevel: 13 });
const asphalt = polygon => ({ kind: 'roadbed', subtype: 'roadbed', polygon });
const inYellow = (mesh, i) => mesh.extra[i] > 3 * mesh.extra[i + 2];

test('untagged junctions trim each approach using the crossing street width and angle', async () => {
  // The narrow branch makes a 45-degree T inside an undivided roadbed polygon.
  const through = street([[-50, 0], [0, 0], [50, 0]], 14);
  const branch = street([[0, 0], [35, 35]], 8);
  const roads = [through, branch], nodes = streetArms(roads);
  const paths = [...stripePaths(through, nodes, () => false)];
  assert.equal(paths.length, 2);
  assert.ok(Math.abs(paths[0].to - (50 - Math.sqrt(2) * 4)) < 1e-6);
  assert.ok(Math.abs(paths[1].from - Math.sqrt(2) * 4) < 1e-6);
  const [side] = stripePaths(branch, nodes, () => false);
  assert.ok(Math.abs(side.from - Math.sqrt(2) * 7) < 1e-6);
  const { marks } = await buildCell([asphalt([[-60,-50],[60,-50],[60,50],[-60,50]])], roads);
  assert.ok(marks.count > 0);
  for (let i = 0; i < marks.position.length; i += 3)
    assert.ok(Math.hypot(marks.position[i], marks.position[i + 2]) >= Math.sqrt(2) * 4 - 1e-6);
  // A narrow, unpainted branch still counts. A grade-separated crossing does not.
  assert.equal([...stripePaths(through, streetArms([through, { ...branch, width: 6 }]), () => false)].length, 2);
  assert.equal([...stripePaths(through, streetArms([through, { ...branch, kind: 'bridge' }]), () => false)].length, 1);
  const ramp = { ...branch, roadwayType: 9, kind: 'ramp', toLevel: 17 };
  assert.equal([...stripePaths(through, streetArms([through, ramp]), () => false)].length, 2);
  assert.equal([...stripePaths(through, streetArms([through, { ...ramp, fromLevel: 17, toLevel: 13 }]), () => false)].length, 1);
});

test('a curved stripe stays within 25 cm of the mapped chords and joins at full width across records', () => {
  const curve = street([[0,0], [12,0], [24,4], [32,12], [32,12]]);
  const next = street([[38,25], [32,12]]); // The next record runs in the opposite direction.
  const nodes = streetArms([curve, next]);
  const [{ frames }] = stripePaths(curve, nodes, () => false);
  for (const [x,z] of curve.points) assert.ok(frames.some(f => Math.hypot(f.x-x, f.z-z) < 1e-8));
  const chordDistance = (p, a, b) => {
    const dx = b[0]-a[0], dz = b[1]-a[1];
    const t = Math.max(0, Math.min(1, ((p.x-a[0])*dx + (p.z-a[1])*dz)/(dx*dx+dz*dz)));
    return Math.hypot(p.x-a[0]-t*dx, p.z-a[1]-t*dz);
  };
  const distances = frames.map(p => Math.min(...[1,2,3].map(i => chordDistance(p, curve.points[i-1], curve.points[i]))));
  assert.ok(Math.max(...distances) > .04 && Math.max(...distances) <= .25);
  const [{ frames: reverse }] = stripePaths(next, nodes, () => false);
  const end = (path, offset) => stripeEdge(path.at(-2), path.at(-1), path.at(-1).s, offset);
  const left = end(frames, STRIPE_WIDTH / 2), right = end(frames, -STRIPE_WIDTH / 2);
  assert.ok(Math.abs(Math.hypot(left[0]-right[0], left[1]-right[1]) - STRIPE_WIDTH) < 1e-8);
  assert.deepEqual(left, end(reverse, -STRIPE_WIDTH / 2));
});

test('a ten-foot dash continues on the far side of a survey vertex', () => {
  const sections = (a,b) => [...stripeSections({s:a}, {s:b}, 0, 20, true)];
  assert.deepEqual(sections(0,1.5), [[0,1.5]]);
  assert.deepEqual(sections(1.5,6), [[1.5,3.048]]);
  assert.deepEqual(sections(6,14), [[12.192,14]]);
});

test('125 Avenue follows its photographed bend and leaves the 153 Street crossing clear across the cell seam', async () => {
  const read = tile => JSON.parse(readFileSync(new URL('../dist/roads/' + tile + '.json', import.meta.url))).roads;
  const roads = [...new Map([...read('17_5'), ...read('18_5')].map(line => [line.id, line])).values()]
    .filter(line => ['cscl:26842','cscl:27927','cscl:27929','cscl:29233'].includes(line.id));
  assert.equal(roads.length, 4);
  // As in the city's roadbed layer, the surface under this T has no intersection subtype.
  const surfaces = [asphalt([[17900,5270],[18100,5270],[18100,5420],[17900,5420]])];
  const cells = await Promise.all(['35,10','36,10'].map(key => buildCell(surfaces, roads, { bounds: cellBounds(key,500) })));
  let whiteQuads = 0, closest = Infinity, onBend = false;
  for (const { marks } of cells) {
    for (let i = 0; i < marks.position.length; i += 18) {
      if (!inYellow(marks, i)) { whiteQuads++; continue; }
      const [x,,z] = marks.position.slice(i,i+3);
      closest = Math.min(closest, Math.hypot(x-17995.91,z-5399.80));
      assert.ok(x > 18000 || z > 5384, 'no invented centre stripe up 153 Street');
      if (Math.hypot(x-18078.75,z-5377.77) < .25) onBend = true;
    }
  }
  assert.equal(whiteQuads, 14, 'thirteen crossing bars and the stop bar, each drawn once');
  assert.ok(closest > 8 && closest < 10);
  assert.ok(onBend);
  const crossings = cells.flatMap(cell => cell.crossings);
  assert.equal(crossings.length, 1);
  const node = { x:17995.91, z:5399.80, plan:{}, arms:[{ angle:Math.atan2(-17.12,-82.49), width:12.19 }] };
  assert.equal(matchPaintedCrossings([node], crossings).get(node.plan)[0], crossings[0]);
});
