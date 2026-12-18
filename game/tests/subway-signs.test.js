import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../dist/vendor/three.module.min.js';
import { createSubway, createSubwayEntrances } from '../dist/subway.js';
import {createGraphics} from '../dist/gfx.js';
import {SUBWAY_LAYER} from '../dist/subway-light.js';
import {FARE,GATE_Z,GATE_CONTACT} from '../dist/subway-service.js';
import { platformAt, localFloor, STAIR_END, STAIR_DEPTH, STAIR_COUNT, STAIR_START } from '../dist/subway-space.js';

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
  const cabs=view.train.getObjectByName('Train cab frames'),lamps=view.train.getObjectByName('Directional train lamps');
  assert.equal(cabs.count,2);
  assert.equal(lamps.count,4);
  const faces=view.train.children.filter(m=>m.position.y===2.302 && m.material?.map?.image.words);
  assert.equal(faces.length,2);
  assert.equal(faces[0].material.map,faces[1].material.map);
  assert.deepEqual(faces[0].material.map.image.words,['L']);
  assert.ok(faces[0].position.z>41.9 && faces[1].position.z<-17.9);
  for(const direction of [0,1]){
    const service2={...service,pattern:{...service.pattern,direction}};
    view.update({...journey,remaining:3,service:service2},frame,frame);
    for(let i=0;i<4;i++){
      const tone=new THREE.Color();
      lamps.getColorAt(i,tone);
      assert.equal(tone.g>.5,(i<2)===(direction===1),'only the leading car has white lamps');
    }
  }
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

test('the line display advances with the stop, without repainting the printed car cards',t=>{
  const original=globalThis.document;
  globalThis.document={createElement:recordingCanvas};
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document;});
  const subway=createSubway(data),view=subway.preview(new THREE.Scene());
  t.after(()=>view.dispose());
  const stop='R22',station=subway.table.stationAt(stop);
  const service=subway.table.departures(station,2*86400+43200).find(s=>s.pattern.route==='R' && s.pattern.direction===1);
  assert.ok(service);
  const {pattern,index}=service,p=pattern.stops;
  const platform=i=>subway.table.platforms[p[i]];
  const frame=i=>platformAt(platform(i),{...station,station,stop,kind:0,open:false,angle:0,y:0},0);
  const schedule=view.train.getObjectByName('Scheduled subway stops').material.map;
  const posters=view.train.getObjectByName('Car cards and numbers').material.map;
  assert.ok(['East Coffee','Hudson Park','LIMONE','Chapter Books'].every(name=>posters.image.words.includes(name)));
  const saved=posters.version;
  const visit=(i,phase='dwell',time=4)=>{
    const j={station,platform:platform(i),nextPlatform:platform(i+1),stop:p[i],index:i,service,phase,remaining:time,duration:10};
    view.update(j,frame(i),frame(i));
    return schedule.image.words.splice(0).filter(Boolean);
  };
  const here=visit(index);
  assert.ok(here.includes('HERE')&&here.includes('Prince St'));
  const underway=visit(index,'running',8);
  assert.ok(underway.includes('NEXT')&&underway.includes('Canal St')&&!underway.includes('Prince St'));
  assert.deepEqual(visit(index,'running',3),[]);
  const arrived=visit(index+1);
  assert.ok(arrived.includes('HERE')&&arrived.includes('Canal St'));
  const terminal=visit(p.length-1);
  assert.ok(terminal.includes('HERE')&&!terminal.includes('NEXT'));
  assert.equal(posters.version,saved);
  // A rail crossing the printed names can still make a correct strip
  // map useless. Sample the face from both sides of the standing aisle.
  view.train.updateMatrixWorld(true);
  for(const side of [-1,1])for(const dz of [-.88,-.5,0,.5,.88]){
    const eye=view.train.localToWorld(new THREE.Vector3(-5.05-side*.43,1.54,12));
    const target=view.train.localToWorld(new THREE.Vector3(-5.05+side*1.2,2.21,12+dz));
    const ray=new THREE.Raycaster(eye,target.sub(eye).normalize());
    ray.layers.set(SUBWAY_LAYER);
    const hit=ray.intersectObject(view.train)[0];
    assert.equal(hit?.object.name,'Scheduled subway stops');
  }
});

test('the tiled platform meets the feet, turns with the station and changes glaze without recompiling', t => {
  const old = globalThis.document;
  globalThis.document = { createElement: recordingCanvas };
  t.after(() => { if (old) globalThis.document = old; else delete globalThis.document; });
  const subway = createSubway(data), view = subway.preview(new THREE.Scene());
  function arrive(stop) {
    const platform = subway.table.platforms[stop], station = subway.table.stationAt(stop);
    view.preview({ ...station, station, stop, kind: 0, open: false, y: 0, angle: .77 }, platform, () => 10);
  }
  arrive('R22');
  const floor = view.station.getObjectByName('Inlaid platform pavers');
  const wall = view.station.getObjectByName('Glazed running bond');
  assert.equal(wall.material, floor.material);
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
  floor.material.onBeforeCompile(shader);
  const { stationPaint, stationShelter } = shader.uniforms;
  assert.equal(stationShelter.value, 1);
  const tint = stationPaint.value.clone(), version = floor.material.version;
  const positions = floor.geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) assert.ok(Math.abs(positions.getY(i)) < .0001);
  arrive('R23');
  assert.ok(!tint.equals(stationPaint.value));
  arrive('Q04');
  assert.equal(wall.parent.visible, false);
  arrive('R22');
  assert.ok(tint.equals(stationPaint.value));
  assert.equal(floor.material.version, version);
  let disposed = 0;
  floor.material.addEventListener('dispose', () => disposed++);
  wall.geometry.addEventListener('dispose', () => disposed++);
  view.dispose();
  assert.equal(disposed, 2);
});

test('repeating station bays share fittings, leave clearance for the car and keep their signs outside the iron', t => {
  const old = globalThis.document;
  globalThis.document = { createElement: recordingCanvas };
  t.after(() => { if (old) globalThis.document = old; else delete globalThis.document; });
  const subway = createSubway(data), view = subway.preview(new THREE.Scene());
  const stop='R22', station=subway.table.stationAt(stop);
  view.preview({ ...station,station,stop,kind:0,open:false,y:0,angle:0 },subway.table.platforms[stop],()=>0);
  const columns = view.station.getObjectByName('Bolted platform columns');
  const cables = view.station.getObjectByName('Trackside cable trays');
  const bore = view.root.getObjectByName('Continuous tunnel cable banks');
  const lamps = view.station.getObjectByName('Parallel fluorescent runs');
  assert.equal(columns.count, 7);
  assert.equal(lamps.count, 13);
  assert.equal(cables.geometry, bore.geometry);
  assert.equal(lamps.material, columns.material);
  assert.equal(columns.material, cables.material);
  const matrix = new THREE.Matrix4();
  bore.geometry.computeBoundingBox();
  for (let i=0;i<bore.count;i++) {
    bore.getMatrixAt(i,matrix);
    const bounds = bore.geometry.boundingBox.clone().applyMatrix4(matrix);
    assert.ok(bounds.min.x > -5.05+1.58 || bounds.max.x < -5.05-1.58);
  }
  const labels = view.station.children.filter(m=>m.material?.map?.image.words?.includes('Prince St') && m.position.y===1.66);
  assert.equal(labels.length, 21);
  columns.geometry.computeBoundingBox();
  for (const m of labels) {
    const toZ = Math.abs(m.position.z-4-6*Math.round((m.position.z-4)/6));
    assert.ok(toZ>.225 || 2.75-m.position.x>.255);
  }
  let disposed=0;
  bore.geometry.addEventListener('dispose',()=>disposed++);
  view.dispose();
  assert.equal(disposed,1);
});

test('the reader reuses one display and each third of a turn brings the next bar to waist height',t=>{
  const old=globalThis.document;
  globalThis.document={createElement:recordingCanvas};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
  const subway=createSubway(data),view=subway.preview(new THREE.Scene());
  const stop='R22',station=subway.table.stationAt(stop),platform=subway.table.platforms[stop];
  const portal={...station,station,stop,kind:0,open:false,y:0,angle:0};
  const frame=platformAt(platform,portal,0);
  const j={station,platform,stop,phase:'station',entryPaid:false};
  const rotor=view.station.getObjectByName('Tripod arms');
  const screen=view.station.getObjectByName('Fare reader displays');
  const map=screen.material.map,version=map.version,vertices=rotor.geometry.attributes.position;
  const at=position=>{j.z=GATE_Z+position*GATE_CONTACT;view.update(j,frame,frame);};
  at(-1);
  assert.ok(map.image.words.includes('Tap here') && map.image.words.includes('$'+FARE.toFixed(2)));
  const resting=map.offset.y;
  assert.ok(rotor.quaternion.angleTo(new THREE.Quaternion())<1e-6);
  j.entryPaid=true;
  j.tap={dir:1,read:false};
  at(-1);assert.equal(map.offset.y,resting);
  j.tap.read=true;
  const v=new THREE.Vector3();
  for(let i=-24;i<=24;i++){
    at(i/24);
    assert.notEqual(map.offset.y,resting);
    for(let k=0;k<vertices.count;k++){
      v.fromBufferAttribute(vertices,k).applyQuaternion(rotor.quaternion).add(rotor.position);
      assert.ok(v.y>.018 && v.x<.512 && Math.abs(v.z)<.66);
    }
  }
  at(0);
  assert.ok(Math.abs(rotor.quaternion.angleTo(new THREE.Quaternion())-Math.PI/3)<1e-6);
  j.hopping=true;at(0);
  assert.ok(rotor.quaternion.angleTo(new THREE.Quaternion())<1e-6);
  const entry=map.offset.y;
  j.entryPaid=false;j.exitFare=true;at(1);
  assert.ok(map.offset.y!==entry && map.offset.y!==resting);
  assert.equal(map.version,version);
  let disposed=0;
  for(const target of [map,screen.geometry,screen.material,rotor.geometry]){
    target.addEventListener('dispose',()=>disposed++);
  }
  view.dispose();
  assert.equal(disposed,4);
});

test('the last elevated step clears the deck and both stair meshes land on the walking surface',t=>{
  const old=globalThis.document;
  globalThis.document={createElement:recordingCanvas};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
  const view=createSubway(data).preview(new THREE.Scene());
  const at=name=>view.station.getObjectByName(name);
  const m=new THREE.Matrix4();
  for(const open of [false,true]){
    const steps=at(open?'Elevated treads':'Subway treads');
    assert.equal(steps.count,STAIR_COUNT);
    for(let i=0;i<STAIR_COUNT;i++){
      steps.getMatrixAt(i,m);
      const y=m.elements[13],z=m.elements[14];
      assert.ok(Math.abs(z-(STAIR_START+STAIR_DEPTH*(i+.5)))<1e-5);
      assert.ok(Math.abs(y-localFloor(z,open))<1e-5);
      assert.equal(Math.sign(m.elements[10]),open?-1:1);
    }
  }
  assert.equal(at('Elevated treads').geometry,at('Subway treads').geometry);
  const tile=at('Stairwell tile'),deck=at('Inlaid platform pavers');
  assert.equal(tile.material,deck.material);
  deck.geometry.computeBoundingBox();
  assert.ok(Math.abs(deck.geometry.boundingBox.min.z-STAIR_END)<1e-5);
  assert.ok(tile.geometry.attributes.plinth.array.some(y=>y>2));
  view.dispose();
});

test('elevated stations reuse one canopy with clearances for the rail car and change infill at Astoria',t=>{
  const old=globalThis.document;
  globalThis.document={createElement:recordingCanvas};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
  const net=createSubway(data),view=net.preview(new THREE.Scene());
  const arrive=stop=>view.preview({station:net.table.stationAt(stop),stop,x:0,y:8,z:0,
    angle:.49,kind:0,open:true},net.table.platforms[stop],()=>8);
  arrive('R04');
  const get=name=>view.station.getObjectByName(name);
  const wood=get('Astoria timber ceiling'),steel=get('Ribbed steel ceiling');
  const frames=get('Back screen frames'),glass=get('Platform wind screens');
  const supports=get('Canopy cantilevers'),infill=get('Painted screen infill');
  const base=get('Platform bearing steel');
  assert.ok(base.visible && base.castShadow && base.receiveShadow);
  base.geometry.computeBoundingBox();
  const bounds=base.geometry.boundingBox;
  assert.ok(bounds.max.y<-.37 && bounds.min.y< -2.33 && bounds.min.y> -2.4);
  assert.ok(bounds.min.z>STAIR_END-.012 && bounds.max.z<40.84);
  assert.ok(wood.visible && !steel.visible && !infill.visible);
  assert.equal(glass.count,frames.count);
  assert.equal(supports.count,get('Bolted platform columns').count);
  assert.ok(glass.material.transparent && !glass.material.depthWrite);
  const matrix=new THREE.Matrix4();
  for(const mesh of [base,wood,steel,frames,glass,supports,infill,get('Platform eaves and strip lights'),get('Platform end rails')]){
    mesh.geometry.computeBoundingBox();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      const box=mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
      assert.ok(box.min.x>-3.42,mesh.name);
    }
  }
  arrive('R09');
  assert.ok(!wood.visible && steel.visible && infill.visible);
  arrive('R22');
  assert.ok(!wood.parent.visible);
  arrive('R08');
  assert.ok(wood.parent.visible && wood.visible && !steel.visible);
  assert.equal(get('Astoria timber ceiling'),wood);
  view.dispose();
});
