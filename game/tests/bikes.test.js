import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../dist/vendor/three.module.min.js';
import { bikeGeometry, rotatingParts, dockingHardware } from '../dist/bicycle-model.js';
import { cycleBalance, pedalPoint } from '../dist/cycling.js';
import { createBikeShare, planBikeDocks, createBikeDocks, DOCKS } from '../dist/bikes.js';

const data = JSON.parse(readFileSync(new URL('../dist/bikes.json', import.meta.url), 'utf8'));
// A kerb along x at z = 0 with the roadway to the south, in reach of anything within 14 m of it.
const kerb = (x, z) => Math.abs(z) <= 14 ? { x, z: 0, nx: 0, nz: 1, tx: 1, tz: 0 } : null;

test('a station can leave a passage for the shop behind it',()=>{
  const station={x:12,z:-2,docks:14,name:'A'};
  const front={x:12,z:-3.8,tx:1,tz:0,nx:0,nz:1};
  const [row]=planBikeDocks([station],kerb,[],[front]);
  assert.ok(row && row.bikes.length===station.docks);
  for(let i=0;i<row.docks;i++){
    if(row.blocked&(1<<i))continue;
    assert.ok(Math.abs(row.x+(i-(row.docks-1)/2)*DOCKS.pitch-front.x)>.94);
  }
  assert.ok(Math.abs(row.x+row.terminal-front.x)>.94);
});

test('the bundled stations are the city side of the system, each with its docks and its name', () => {
  assert.ok(data.stations.length > 1500 && data.stations.length < 4000, `${data.stations.length} stations`);
  for (const [x, z, docks, name] of data.stations) assert.ok(Math.abs(x) < 40000 && Math.abs(z) < 40000 && docks >= 2 && docks < 200 && name, name);
  assert.deepEqual(data.row, ['x', 'z', 'docks', 'name']);
  const share = createBikeShare(data), soho = share.near(126, -80, 300);
  assert.equal(share.count, data.stations.length);
  assert.ok(soho.length >= 3 && soho.every(station => Math.hypot(station.x - 126, station.z + 80) <= 300));
  for (let i = 1; i < soho.length; i++) assert.ok(Math.hypot(soho[i].x - 126, soho[i].z + 80) >= Math.hypot(soho[i - 1].x - 126, soho[i - 1].z + 80), 'nearest first');
  assert.deepEqual(createBikeShare(null).near(0, 0, 500), []);
});

test('a station is a row of docks along the nearest kerb, the same docks full every time', () => {
  const stations = [{ x: 10, z: -4, docks: 8, name: 'A' }, { x: 60, z: -2, docks: 67, name: 'B' }, { x: 90, z: -40, docks: 20, name: 'C' }];
  const rows = planBikeDocks(stations, kerb);
  assert.deepEqual(rows.map(row => [row.station.name, row.x, row.z, row.docks]), [['A', 10, -DOCKS.setback, 8], ['B', 60, -DOCKS.setback, DOCKS.most]], 'a long station is cut to what fits, and one with no kerb in reach is left out');
  assert.ok(rows.every(row => row.bikes.length === row.docks && row.bikes.some(Boolean) && row.tx === 1 && row.nz === 1));
  assert.deepEqual(planBikeDocks(stations, kerb).map(row => row.bikes), rows.map(row => row.bikes));
  // Across the whole system about six docks in ten hold a bike.
  const all = planBikeDocks(createBikeShare(data).near(0, 0, 40000), () => ({ x: 0, z: 0, nx: 0, nz: 1, tx: 1, tz: 0 })), docks = all.reduce((sum, row) => sum + row.docks, 0), bikes = all.reduce((sum, row) => sum + row.bikes.filter(Boolean).length, 0);
  assert.ok(Math.abs(bikes / docks - .6) < .03, `${(100 * bikes / docks).toFixed(0)}% of docks hold a bike`);
});

test('bikes stand in their docks on the sidewalk side of the kerb, nose to the roadway', () => {
  const scene = new THREE.Scene(), docks = createBikeDocks({ scene, heightAt: () => 3 });
  const [row] = planBikeDocks([{ x: 10, z: -4, docks: 8, name: 'A' }], kerb);
  assert.equal(docks.update([row]), 1);
  const bikes = scene.getObjectByName('Citi Bikes'), posts = scene.getObjectByName('Citi Bike docks'), matrix = new THREE.Matrix4(), at = new THREE.Vector3(), nose = new THREE.Vector3();
  assert.deepEqual(docks.counts, { bikes: row.bikes.filter(Boolean).length, parts: 8 * 2 + 3 });
  for (let i = 0; i < bikes.count; i++) {
    bikes.getMatrixAt(i, matrix); at.setFromMatrixPosition(matrix); nose.set(0, 0, 1).transformDirection(matrix);
    assert.ok(at.y === 3 && Math.abs(at.z + DOCKS.setback) < 1e-6 && Math.abs(at.x - 10) <= 4 * DOCKS.pitch && nose.z > .999);
  }
  // The whole bike, wheels and all, is over the sidewalk.
  bikes.geometry.computeBoundingBox();
  assert.ok(bikes.geometry.boundingBox.max.z < DOCKS.setback && bikes.geometry.boundingBox.min.y > -.01 && bikes.geometry.boundingBox.max.y < 1.3 && bikes.geometry.boundingBox.max.x < .3);
  for (let i = 0; i < posts.count; i++) { posts.getMatrixAt(i, matrix); at.setFromMatrixPosition(matrix); assert.ok(at.z < 0 && at.z > -DOCKS.setback); }
  const small = createBikeDocks({ capacity: 10 });
  assert.equal(small.update([row, row]), 1);
  const [borrowed] = docks.available, original = docks.counts;
  docks.update([row], borrowed.id);
  assert.equal(docks.available.some(bike => bike.id === borrowed.id), false);
  assert.deepEqual(docks.counts, { ...original, bikes: original.bikes - 1 });
  docks.update([row]);
  assert.deepEqual(docks.counts, original);
  assert.equal(docks.update([]), 0); assert.deepEqual(docks.counts, { bikes: 0, parts: 0 });
  docks.dispose(); small.dispose(); assert.equal(scene.children.length, 0);
});

test('the cycle frame, fittings and station hardware have complete surfaces and stable contacts',()=>{
  const models=Object.values({...rotatingParts(),...dockingHardware()});
  for(const personal of [true,false])for(const moving of [true,false]){
    const frame=bikeGeometry(personal,moving);
    frame.computeBoundingBox();
    assert.ok(Math.abs(frame.boundingBox.min.y)<1e-6);
    assert.equal(frame.attributes.finish.array.includes(4),!personal);
    models.push(frame);
  }
  for(const model of models){
    const count=model.attributes.position.count;
    for(const attribute of Object.values(model.attributes)){
      assert.equal(attribute.count,count);
      assert.ok(attribute.array.every(Number.isFinite));
    }
    assert.ok(model.index.array.every(index=>index<count));
    model.dispose();
  }
});

test('changing views keeps all station rentals and pairs the right lights with occupied docks',()=>{
  const docks=createBikeDocks({capacity:6});
  const rows=[20,-20].map(z=>({
    x:0,z,tx:1,tz:0,nx:0,nz:1,docks:3,station:{x:0,z},
    bikes:z>0?[true,false,true]:[false,true,false]
  }));
  const camera=new THREE.PerspectiveCamera(55,1,.1,100);
  const indicators=docks.group.getObjectByName('Dock indicators');
  const color=new THREE.Color(),matrix=new THREE.Matrix4();
  const check=(sign,occupied)=>{
    camera.rotation.y=sign>0 ? Math.PI : 0;
    camera.updateMatrixWorld();
    docks.submit(camera,[0,1,0]);
    assert.deepEqual(docks.counts,{bikes:occupied.filter(Boolean).length,parts:9});
    for(let i=0;i<indicators.count;i++){
      indicators.getColorAt(i,color);
      indicators.getMatrixAt(i,matrix);
      const [x,,z]=matrix.elements.slice(12);
      assert.equal(Math.sign(z),sign);
      assert.equal(color.getHex(),occupied[Math.round(x/DOCKS.pitch)+1]?0x29f99c:0x7b92bd);
    }
  };
  assert.equal(docks.update(rows),2);
  const rentals=structuredClone(docks.available);
  check(-1,rows[1].bikes);
  check(1,rows[0].bikes);
  assert.deepEqual(docks.available,rentals);
  docks.update(rows,rentals[0].id);
  check(1,[false,false,true]);
  docks.submit(camera,[0,1,0],()=>true);
  assert.ok(docks.group.children.every(mesh=>!mesh.visible));
  assert.deepEqual(docks.available,rentals.slice(1));
  docks.submit(null);
  assert.deepEqual(docks.counts,{bikes:2,parts:18});
  docks.update([]);
  docks.submit(null);
  assert.deepEqual(docks.counts,{bikes:0,parts:0});
  docks.dispose();
});

test('the rotating rims and cranks leave the feet level and track the same bank',()=>{
  const bike=createBikeDocks({capacity:1});
  const [spokes,arms,pedals]=bike.rental.children[0].children;
  const matrix=new THREE.Matrix4(),p=new THREE.Vector3();
  for(const phase of [0,.54,2.63,5.17]){
    bike.pedal(phase*2,phase);
    for(let i=0;i<2;i++){
      const side=i?1:-1;
      spokes.getMatrixAt(i,matrix);
      assert.ok(p.setFromMatrixPosition(matrix).distanceTo(new THREE.Vector3(0,.345,.52*side))<1e-6);
      assert.ok(Math.abs(matrix.elements[6]-Math.sin(phase*2))<1e-6);
      pedals.getMatrixAt(i,matrix);
      const foot=new THREE.Vector3(...pedalPoint(side,phase));
      assert.ok(p.setFromMatrixPosition(matrix).distanceTo(foot)<1e-6);
      assert.equal(matrix.elements[5],1);
      arms.getMatrixAt(i,matrix);
      p.set(0,side*.075,0).applyMatrix4(matrix);
      assert.ok(Math.abs(p.y-foot.y)+Math.abs(p.z-foot.z)<1e-5);
    }
  }
  bike.dispose();
});

test('balancing through a turn is continuous at north and independent of frame rate',()=>{
  const move=fps=>{
    const state={footDown:1,balanceHeading:Math.PI-.1};
    for(let i=1;i<=fps;i++)cycleBalance(state,Math.PI-.1+.3*i/fps-(i>fps/3?Math.PI*2:0),6,1/fps);
    assert.equal(state.footDown,0);
    assert.ok(state.bank<-.16 && state.bank>-.19);
    cycleBalance(state,state.balanceHeading,0,.1);
    assert.ok(state.footDown>0&&state.footDown<1);
    const bank=state.bank;
    cycleBalance(state,state.balanceHeading,0,.3);
    assert.equal(state.footDown,1);
    assert.ok(Math.abs(state.bank)<.012);
    return bank;
  };
  assert.ok(Math.abs(move(24)-move(90))<1e-5);
});
