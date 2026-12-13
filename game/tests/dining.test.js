import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../dist/vendor/three.module.min.js';
import { indexFootprints } from '../dist/places.js';
import { createDining, planDining, createDiningMesh, seatsOf, CAFE } from '../dist/dining.js';

const data = JSON.parse(readFileSync(new URL('../dist/dining.json', import.meta.url), 'utf8'));

test('the bundled licences are where outdoor dining is allowed, and nothing about who holds them', () => {
  assert.ok(data.dining.length > 1000 && data.dining.length < 20000, `${data.dining.length} licences`);
  for (const row of data.dining) assert.ok(row.length === 3 && Math.abs(row[0]) < 40000 && Math.abs(row[1]) < 40000 && (row[2] === 0 || row[2] === 1));
  assert.deepEqual([data.kinds, data.row], [['sidewalk', 'roadway'], ['x', 'z', 'kind']]);
  assert.match(data.source.url, /^https:\/\/data\.cityofnewyork\.us\/d\//);
  const dining = createDining(data), soho = dining.near(126, -80, 300);
  assert.ok(soho.length > 5 && soho.some(cafe => !cafe.roadway) && soho.every(cafe => Math.hypot(cafe.x - 126, cafe.z + 80) <= 300));
  assert.deepEqual(createDining(null).near(0, 0, 500), []);
});

test('a row of tables is set against the street wall nearest the licensed address', () => {
  // A building on the north side of a street that is everything south of z = 0, and one behind it on no street.
  const front = { polygon: [[0, -20], [14, -20], [14, 0], [0, 0]] }, back = { polygon: [[0, -40], [14, -40], [14, -20], [0, -20]] };
  const footprints = indexFootprints([front, back]), isStreet = (x, z) => z > 0;
  const [row, ...rest] = planDining([{ x: 6, z: -3, roadway: false }], footprints, isStreet);
  assert.deepEqual(rest, []);
  assert.deepEqual([row.x, row.z, Math.abs(row.tx), row.tz, row.nx, row.nz, row.tables], [6, 0, 1, 0, 0, 1, CAFE.most]);
  // Near the corner the row slides along to stay on its wall; a short wall takes fewer tables.
  const corner = planDining([{ x: 13.5, z: 2, roadway: false }], footprints, isStreet)[0];
  assert.ok(corner.x + corner.tables * CAFE.pitch / 2 <= 14 && corner.x > 6);
  const narrow = planDining([{ x: 3, z: 1, roadway: false }], indexFootprints([{ polygon: [[0, -10], [6, -10], [6, 0], [0, 0]] }]), isStreet)[0];
  assert.equal(narrow.tables, 2);
  // Roadway seating is not drawn, two licences on one wall share a row, and a licence far from any street wall has none.
  assert.deepEqual(planDining([{ x: 6, z: -3, roadway: true }], footprints, isStreet), []);
  assert.equal(planDining([{ x: 4, z: 1, roadway: false }, { x: 9, z: 1, roadway: false }], footprints, isStreet).length, 1);
  assert.deepEqual(planDining([{ x: 6, z: 60, roadway: false }], footprints, isStreet), []);
  assert.deepEqual(planDining([{ x: 6, z: -3, roadway: false }], footprints, () => false), []);
});

test('each table has a top, a leg and two chairs, all over the sidewalk, with a planter at each end', () => {
  const scene = new THREE.Scene(), cafes = createDiningMesh({ scene, heightAt: () => 5 });
  const row = { x: 6, z: 0, tx: 1, tz: 0, nx: 0, nz: 1, tables: 3 };
  assert.equal(cafes.update([row]), 1);
  const mesh=scene.getObjectByName('Sidewalk cafes'),matrix=new THREE.Matrix4();
  const tables=mesh.getObjectByName('Café tables'),chairs=mesh.getObjectByName('Woven café chairs');
  assert.equal(cafes.parts,3*10+4);
  assert.equal(tables.count,3);assert.equal(chairs.count,6);
  assert.equal(mesh.getObjectByName('Sidewalk planters').count,2);
  const span=new THREE.Box3(),seats=seatsOf(row);
  for(const batch of mesh.children){
    const shape=batch.geometry;
    shape.computeBoundingBox();
    assert.ok(shape.attributes.position.array.every(Number.isFinite));
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,matrix);
      const box=shape.boundingBox.clone().applyMatrix4(matrix);
      assert.ok(box.min.z>.2 && box.max.z<2 && box.min.y>=4.999 && box.max.y<6.1,
        'the whole model stands on the sidewalk');
      span.union(box);
      const center=new THREE.Vector3().setFromMatrixPosition(matrix);
      if(batch===tables)assert.ok(Math.abs(center.x-6-(i-1)*CAFE.pitch)<1e-5);
      if(batch===chairs){
        const seat=seats[i],forward=new THREE.Vector3(0,0,1).transformDirection(matrix);
        assert.ok(Math.hypot(seat.x-center.x,seat.z-center.z)<1.e-5);
        assert.ok(Math.abs(forward.x-Math.sin(seat.heading))<1.e-5);
        const pos=shape.attributes.position;
        let max=-Infinity;
        for(let k=0;k<pos.count;k++)if(Math.hypot(pos.getX(k),pos.getZ(k))<.14)max=Math.max(max,pos.getY(k));
        assert.ok(Math.abs(max-CAFE.seatHeight)<.0001,'the seated pose meets the woven seat');
      }
    }
  }
  assert.ok(span.max.x-span.min.x<3*CAFE.pitch+1);
  const small = createDiningMesh({ capacity: 40 });
  assert.equal(small.update([row, row]), 1);
  assert.equal(cafes.update([]), 0); assert.ok(mesh.children.every(batch=>batch.count===0));
  cafes.dispose(); small.dispose(); assert.equal(scene.children.length, 0);
});

test('every part of a patio row stays clear of the shop entrance', () => {
  const building = {polygon:[[0,-10],[14,-10],[14,0],[0,0]]};
  const fronts = [{building,x:7,z:0,nx:0,nz:1}];
  const [row] = planDining([{x:7,z:1,roadway:false}],indexFootprints([building]),(_x,z)=>z>0,{fronts});
  assert.equal(row.tables,2);
  assert.ok(Math.abs(row.x-7)-row.tables*CAFE.pitch/2-.5>=1.1-1e-8);
});

test('two chairs to a table, each facing it across the table from the other', () => {
  const seats = seatsOf({ x: 6, z: 0, tx: 1, tz: 0, nx: 0, nz: 1, tables: 2 });
  assert.equal(seats.length, 4);
  for (const seat of seats) assert.ok(Math.abs(seat.z - CAFE.out) < 1e-9, 'in line with the tables');
  const tables = [6 - CAFE.pitch / 2, 6 + CAFE.pitch / 2];
  seats.forEach((seat, i) => {
    assert.equal(seat.seatKind, 'chair'); assert.ok(Math.abs(seat.seatHeight - (.45 + .04 / 2)) < 1e-6);
    const table = tables[Math.floor(i / 2)], toward = Math.sign(table - seat.x);
    assert.ok(Math.abs(Math.abs(seat.x - table) - .58) < 1e-9);
    // Heading 0 faces +z; a quarter turn faces +x.
    assert.ok(Math.abs(Math.sin(seat.heading) - toward) < 1e-9 && Math.abs(Math.cos(seat.heading)) < 1e-9, 'facing the table');
  });
});
