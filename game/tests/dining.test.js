import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../dist/vendor/three.module.min.js';
import { StreetObjects } from '../dist/street-objects.js';
import { drivingCity } from './fixtures/parked-cab.js';
import { coffeeVessel } from '../dist/drink-motion.js';
import { servingFor } from '../dist/food-catalog.js';
import { menuFor } from '../dist/menu.js';
import { indexFootprints, KIND } from '../dist/places.js';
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

test('a single planter batch keeps its flower colours and shadow movement across reloads',()=>{
  const cafes=createDiningMesh();
  const rows=Array.from({length:7},(_,i)=>({x:5.73*i,z:4.9*i,tx:1,tz:0,nx:0,nz:1,tables:3}));
  cafes.update(rows);
  const boxes=cafes.mesh.getObjectByName('Sidewalk planters'),g=boxes.geometry;
  assert.equal(cafes.mesh.children.length,3);
  assert.equal(boxes.count,14);
  assert.ok(g.index.count/3<=3244 && g.attributes.position.count<4944);
  for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite));
  const {position,normal,uv,accent}=g.attributes;
  assert.equal(uv.count,position.count);
  for(let i=0;i<normal.count;i++)assert.ok(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<.001);
  const palette=()=>Array.from({length:boxes.count},(_,i)=>[accent.getX(i),accent.getY(i),accent.getZ(i)].join());
  const tints=palette();
  assert.ok(new Set(tints).size>=4);
  cafes.update([]);cafes.update(rows);
  assert.deepEqual(palette(),tints);
  const compile=mat=>{
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
    mat.onBeforeCompile(shader);
    return shader.uniforms.uPlanterClock;
  };
  const depth=boxes.customDepthMaterial;
  assert.ok(compile(depth));
  assert.equal(compile(depth),compile(boxes.material));
  let released=0;
  depth.addEventListener('dispose',()=>released++);
  cafes.dispose();
  assert.equal(released,1);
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

const smallRow={x:6,z:0,tx:1,tz:0,nx:0,nz:1,tables:1};

test('chair, woven legs, contact shadows and seating coordinates move together after a nudge and a reload',()=>{
  const physics=new StreetObjects(),cafes=createDiningMesh({physics,heightAt:()=>2});
  cafes.update([smallRow]);
  const chairs=cafes.mesh.getObjectByName('Woven café chairs');
  const initial=cafes.seats[0],body=physics.byId.get(initial.propId);
  assert.equal(physics.byId.size,5);
  assert.equal(body.kind,'chair');
  assert.equal(initial.table,cafes.seats[1].table);
  physics.strike({body,nx:0,nz:-1},{mode:'walk'},.47,1.63,false,0);
  for(let i=0;i<240;i++)physics.step(1/120,()=>null,()=>2);
  for(let refresh=0;refresh<2;refresh++){
    const seat=cafes.seats[0],matrix=new THREE.Matrix4();
    chairs.getMatrixAt(0,matrix);
    const centre=cafes.contacts[5];
    assert.ok(!seat.moving && !seat.tipped && seat.z-seat.baseZ>.3);
    assert.equal(seat.propId,initial.propId);
    assert.ok(Math.abs(centre.z-seat.z)<.0001 && Math.abs(matrix.elements[14]-seat.z)<.0001);
    assert.ok(Math.abs(matrix.elements[8]-Math.sin(seat.heading))<.0001);
    assert.equal(centre.angle,seat.heading);
    assert.equal(cafes.seats[1].z,CAFE.out);
    cafes.update([smallRow]);
  }
  cafes.dispose();
  assert.equal(physics.byId.size,0);
});

test('a guest stays for passing traffic, rises and leaves once for a car crossing the curb',()=>{
  const cafes=createDiningMesh({physics:new StreetObjects()});
  cafes.update([smallRow]);
  const seat=cafes.seats[0],guest={...seat,seat,sitting:true};
  const car={x:seat.x-4,z:5,y:0,speed:8,angle:Math.PI/2},fled=[];
  const tick=i=>cafes.atTable(guest,i/60,1/60,[car],g=>fled.push(g));
  assert.ok(tick(0));
  assert.equal(seat.weight,1);
  Object.assign(car,{x:seat.x,z:9,angle:Math.PI});
  for(let i=1;i<15;i++)assert.ok(tick(i));
  assert.ok(seat.weight>0 && seat.weight<1 && guest.z>seat.z);
  for(let i=15;i<120;i++)tick(i);
  assert.ok(guest.z-seat.z>.65 && !tick(120));
  assert.deepEqual(fled,[guest]);
  cafes.dispose();
});

test('standing up is interrupted if the actual seat support is knocked away',()=>{
  const sim=drivingCity({bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},
    spawn:{x:0,z:0,angle:0},roads:[],buildings:[]});
  const cafes=createDiningMesh({physics:sim.streetObjects});
  cafes.update([smallRow]);
  const seat=cafes.seats[0];
  Object.assign(sim.player,{x:seat.x,z:seat.z+.92,y:0,angle:0});
  assert.ok(sim.sit(seat));
  for(let i=0;i<230;i++)sim.step({},1/120);
  assert.equal(sim.seat.weight,1);
  sim.stand();
  sim.streetObjects.strike({body:sim.streetObjects.byId.get(seat.propId),nx:0,nz:-1},{id:7},0,9,true,2);
  for(let i=0;i<16;i++)sim.step({},1/120);
  assert.equal(sim.seat,null);
  assert.ok(sim.player.reaction && seat.tipped);
  for(let i=0;i<460;i++)sim.step({},1/120);
  assert.equal(sim.sit(seat),false);
  cafes.dispose();
});

test('the cups of two sidewalk guests rest on their own halves of the marble between sips',()=>{
  for(const physics of [null,new StreetObjects()]){
    const cafes=createDiningMesh({physics,heightAt:()=>4.35});
    cafes.update([{...smallRow,tx:.8,tz:.6,nx:-.6,nz:.8}]);
    const guests=cafes.seats.map(seat=>({seat,sitting:true,carry:'cup'}));
    const table=guests[0].seat.table;
    for(const g of guests){
      assert.ok(cafes.atTable(g,12,.02,[],()=>{}));
      const mark=g.tableGlass;
      assert.ok(Math.abs(mark.y-5.113)<1e-6);
      const dx=mark.x-g.x,dz=mark.z-g.z;
      assert.ok(dx*Math.sin(g.heading)+dz*Math.cos(g.heading)<.58);
      assert.ok(dx*Math.cos(g.heading)-dz*Math.sin(g.heading)<-.065);
      assert.ok(Math.hypot(dx,dz)<.59);
      assert.ok(mark.duration>3 && mark.interval-mark.duration>5);
      cafes.atTable(g,13,.02,[],()=>{});
      assert.equal(g.tableGlass,mark);
    }
    const [left,right]=guests.map(g=>g.tableGlass);
    assert.ok(Math.hypot(left.x-right.x,left.z-right.z)>.16);
    table.x+=.08;
    cafes.atTable(guests[0],14,.02,[],()=>{});
    assert.ok(Math.abs(guests[0].tableGlass.x-left.x-.08)<1e-6);
    table.tipped=true;
    cafes.atTable(guests[0],15,.02,[],()=>{});
    assert.ok(!guests[0].tableGlass && guests[0].rising);
    cafes.dispose();
  }
});

test('a patio picks a menu on the same wall as its licence and keeps it after moving clear of the door',()=>{
  const building={polygon:[[0,-18],[27,-18],[27,0],[0,0]]};
  const tenant={kind:'juice',name:'The Squeeze',x:5,z:0};
  const front={building,x:5,z:0,nx:0,nz:1,place:tenant};
  const fronts=[{...front,x:8,place:{kind:'books'}},
    {...front,x:7,nx:0,nz:-1,place:{kind:'coffee'}},
    {...front,x:6,z:-18,place:{kind:'bar'}},front];
  const plan=x=>planDining([{x,z:0}],indexFootprints([building]),(_x,z)=>z>0,{fronts})[0];
  const row=plan(7);
  assert.equal(row.tenant,tenant);
  assert.ok(row.x>10);
  assert.equal(plan(23).tenant,undefined);
});

test('a patio by corner glass uses that menu without reserving a phantom doorway',()=>{
  const building={polygon:[[0,0],[7,0],[7,27],[0,27]]};
  const spot={kind:'icecream',name:'Gelato',x:3.5,z:0};
  const around={building,x:3.5,z:0,nx:0,nz:-1,tx:1,tz:0,width:7,place:spot,returns:[{side:1,length:12}]};
  const next={building,x:7,z:18,nx:1,nz:0,tx:0,tz:1,width:7,place:{kind:'bagels'}};
  const fp=indexFootprints([building]),street=(x,z)=>z<0||x>7;
  const plan=(z,fronts)=>planDining([{x:8,z}],fp,street,{fronts})[0];
  const row=plan(11,[next,around]),plain=plan(11,[next]);
  assert.equal(row.tenant,spot);
  assert.deepEqual({...row,tenant:null},{...plain,tenant:null});
  assert.equal(plan(12.8,[around,next]).tenant,spot);
  assert.equal(plan(14,[around,next]).tenant,next.place);
  assert.equal(plan(15,[around]).tenant,undefined);
});

test('sidewalk guests get the same drinks as inside, with room for both saucers and the spoons',()=>{
  const cafes=createDiningMesh(),served=new Set();
  for(const [kind,{group}] of Object.entries(KIND)){
    if(!['food','dining','cafe','bar'].includes(group))continue;
    for(let i=0;i<4;i++){
      const tenant={kind,id:kind+i,x:i,z:12,name:'Local '+i};
      const menu=menuFor(tenant).map(item=>servingFor(item,true));
      if(!menu.some(id=>id==='mug'||id?.startsWith('drink-')))menu.push('drink-water');
      const angle=1.7*i,dx=Math.cos(angle),dz=Math.sin(angle);
      const row={x:12.5+i,z:-2.13*i,tx:dx,tz:dz,nx:-dz,nz:dx,tables:5,tenant};
      cafes.update([row]);
      const orders=cafes.seats.map(seat=>seat.drink);
      for(const seat of cafes.seats){
        const carry=seat.drink,cup=coffeeVessel(carry);
        assert.equal(seat.venue,kind);
        assert.ok(menu.includes(carry),kind+' '+carry);
        assert.ok(cup,carry);
        served.add(carry);
        const person={seat,sitting:true,carry};
        cafes.atTable(person,0,.01,[],()=>{});
        const glass=person.tableGlass,table=seat.table;
        assert.equal(person.diningTable,table);
        const x=glass.x-table.x,z=glass.z-table.z;
        const u=x*dx+z*dz,v=z*dx-x*dz;
        assert.ok(Math.hypot(u,v)+(cup.saucer?.075:cup.radius)<.31);
        for(const s of [-1,1]){
          const across=Math.max(0,Math.abs(u-s*.128)-.071);
          const deep=Math.max(0,Math.abs(v-s*.133)-.04);
          assert.ok(Math.hypot(across,deep)>(cup.saucer?.075:cup.radius));
        }
        assert.ok(Math.hypot(glass.street.x-table.x,glass.street.z-table.z)>2.9);
      }
      cafes.update([row]);
      assert.deepEqual(cafes.seats.map(seat=>seat.drink),orders);
    }
  }
  assert.ok(served.size>33);
  cafes.dispose();
});

test('a cup grounds only its own place as rows turn a corner, lift and empty',()=>{
  const cafes=createDiningMesh(),left=.031,right=.065;
  cafes.update([smallRow,{...smallRow,x:3,z:7,tx:0,tz:1,nx:1,nz:0}]);
  const tops=cafes.mesh.getObjectByName('Café tables');
  const shades=tops.geometry.attributes.accent;
  function fill(){
    for(const seat of cafes.seats){
      const guest={seat,sitting:true,carry:'drink-latte'};
      cafes.atTable(guest,0,.02,[],()=>{});
      const {x,z}=guest.tableGlass;
      const table=seat.table;
      const u=(x-table.x)*Math.cos(table.heading)-(z-table.z)*Math.sin(table.heading);
      guest.tableGlass.contact=Math.fround(u<0?left:right);
    }
    cafes.placeShadows();
  }
  fill();
  const version=shades.version;
  fill();
  assert.equal(shades.version,version,'a still table needs no new instance buffer');
  for(let i=0;i<2;i++){
    assert.equal(shades.getX(i),Math.fround(left));
    assert.equal(shades.getY(i),Math.fround(right));
  }
  cafes.seats[0].cup.contact=.0625;
  cafes.placeShadows();
  assert.equal(shades.version,version+1);
  assert.equal(shades.array[cafes.seats[0].shadeIndex],.0625);
  // A passerby places a takeaway on the other side of the centre line.
  cafes.seats[0].cup={takeaway:true,contact:.03125};
  cafes.placeShadows();
  assert.equal(shades.array[cafes.seats[0].shadeIndex],-.03125);
  assert.equal(shades.array[cafes.seats[1].shadeIndex],0);
  assert.equal(shades.getX(1)+shades.getY(1),0);
  cafes.placeShadows();
  assert.equal(shades.getX(0)+shades.getY(0),0);
  cafes.dispose();
});
