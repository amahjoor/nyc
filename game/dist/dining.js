// Sidewalk cafes: tables and chairs outside the restaurants licensed for them.
//
// Which addresses have a sidewalk cafe is the city's Dining Out NYC licences
// (scripts/build-dining.mjs). A licence does not say how many tables there
// are or where along the building they stand, so a short row is set against
// the street wall nearest the licensed address, with a planter at each end.
// Licences for seating in the roadway are bundled but not drawn: a cabin in
// the parking lane would stand where the game parks cars.
import * as THREE from './vendor/three.module.min.js';
import { wallFinder } from './places.js';
import { cafeChair,cafeTable,cafeBox,cafeSurface } from './cafe-furniture.js';
import { DOOR } from './room.js';

const CELL = 256;
/** How far apart tables stand along the wall, how far out from it, and the most in one row. */
export const CAFE = { pitch: 1.9, out: 1.05, most: 5, seatHeight: .47 };

/** The licensed addresses, from dining.json. */
export function createDining(data = null) {
  const grid = new Map();
  for (const [x, z, kind] of data?.dining || []) { const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; if (!grid.has(key)) grid.set(key, []); grid.get(key).push({ x, z, roadway: kind === 1 }); }
  return {
    count: data?.dining?.length || 0,
    /** Those within `radius` of (x, z), as { x, z, roadway }. */
    near(x, z, radius = 200) {
      const found = [];
      for (let gx = Math.floor((x - radius) / CELL); gx <= Math.floor((x + radius) / CELL); gx++) for (let gz = Math.floor((z - radius) / CELL); gz <= Math.floor((z + radius) / CELL); gz++) {
        for (const cafe of grid.get(`${gx},${gz}`) || []) if (Math.hypot(cafe.x - x, cafe.z - z) <= radius) found.push(cafe);
      }
      return found;
    },
  };
}

/**
 * Where each sidewalk cafe's row of tables stands: { x, z, tx, tz, nx, nz, tables },
 * centred at (x, z) on the wall, running along (tx, tz), with (nx, nz) out over
 * the sidewalk. `footprints` is places.js indexFootprints().
 */
export function planDining(points, footprints, isStreet, { fronts = [] } = {}) {
  const walls = wallFinder(footprints, isStreet), rows = [], taken = new Set();
  const entrances = new Map();
  for (const front of fronts) {
    if (!entrances.has(front.building)) entrances.set(front.building, []);
    entrances.get(front.building).push(front);
  }
  for (const point of points) {
    if (point.roadway) continue;
    let best = null;
    const candidates = new Set(footprints.near(point.x, point.z, 22)), inside = footprints.at(point.x, point.z);
    if (inside) candidates.add(inside);
    for (const building of candidates) for (const wall of walls(building)) {
      const t = Math.max(0, Math.min(1, ((point.x - wall.a[0]) * wall.tx + (point.z - wall.a[1]) * wall.tz) / wall.length)), x = wall.a[0] + wall.tx * wall.length * t, z = wall.a[1] + wall.tz * wall.length * t, distance = Math.hypot(x - point.x, z - point.z);
      if (distance < 22 && (!best || distance < best.distance)) best = { building, wall, t, distance };
    }
    if (!best || best.wall.length < CAFE.pitch * 2 || taken.has(best.wall)) continue;
    const { wall } = best, center = best.t * wall.length, clearance = DOOR/2+.55;
    const doors = (entrances.get(best.building) || []).flatMap(front => {
      const dx = front.x-wall.a[0], dz = front.z-wall.a[1], along = dx*wall.tx+dz*wall.tz;
      return front.nx*wall.nx+front.nz*wall.nz > .99 && Math.abs(dx*wall.nx+dz*wall.nz)<.1 &&
        along >= 0 && along <= wall.length ? [along] : [];
    }).sort((a,b)=>a-b);
    let low = 0, space = null;
    for (const door of [...doors, wall.length+clearance]) {
      const high = door-clearance;
      const tables = Math.min(CAFE.most, Math.floor((high-low-1) / CAFE.pitch));
      const half = tables*CAFE.pitch/2+.5;
      if (tables > 0) {
        const along = Math.max(low+half,Math.min(high-half,center));
        if (!space || tables > space.tables || tables === space.tables && Math.abs(along-center)<Math.abs(space.along-center))
          space = {along,tables};
      }
      low = Math.max(low,door+clearance);
    }
    if (!space) continue;
    taken.add(wall);
    const {along,tables} = space;
    rows.push({ x: wall.a[0] + wall.tx * along, z: wall.a[1] + wall.tz * along, tx: wall.tx, tz: wall.tz, nx: wall.nx, nz: wall.nz, tables });
  }
  return rows;
}

/**
 * The chairs of a row: where someone sitting on each is, and the way they face,
 * as { x, z, heading }. Two to a table, facing each other across it.
 */
export function seatsOf(row) {
  const seats = [];
  for (let i = 0; i < row.tables; i++) for (const side of [-1, 1]) {
    const along = (i - (row.tables - 1) / 2) * CAFE.pitch + side * .58;
    seats.push({ x: row.x + row.tx * along + row.nx * CAFE.out, z: row.z + row.tz * along + row.nz * CAFE.out, heading: Math.atan2(-row.tx * side, -row.tz * side), seatKind: 'chair', seatHeight: CAFE.seatHeight });
  }
  return seats;
}

/** Keep each row together under the existing ten-parts-per-table budget.
 * The three repeated models each use one instanced draw for the street. */
export function createDiningMesh({scene=null,heightAt=()=>0,capacity=4000}={}) {
  const mesh=new THREE.Group(),material=cafeSurface();
  mesh.name='Sidewalk cafes';scene?.add(mesh);
  const tables=Math.floor(capacity/10);
  function batch(name,model,count){
    const attr=new THREE.InstancedBufferAttribute(new Float32Array(count*3),3);
    model.setAttribute('accent',attr);
    const batch=new THREE.InstancedMesh(model,material,count);
    batch.name=name;batch.count=0;batch.castShadow=batch.receiveShadow=true;
    mesh.add(batch);
    return batch;
  }
  const contacts=[];
  const tops=batch('Café tables',cafeTable(),tables);
  const chairs=batch('Woven café chairs',cafeChair(CAFE.seatHeight),tables*2);
  const boxes=batch('Sidewalk planters',cafeBox(),tables*2);
  const matrix=new THREE.Matrix4(),colour=new THREE.Color();
  const accents=[0x203433,0x8b332a,0x194d3d,0x273b60];
  function put(item,x,z,angle){
    matrix.makeRotationY(angle).setPosition(x,heightAt(x,z),z);
    item.setMatrixAt(item.count,matrix);
    const y=matrix.elements[13],planter=item===boxes;
    contacts.push({x,y,z,angle,w:planter?1.09:.562,d:planter?.416:.56,strength:planter?.8:.41,planter});
    if(!planter)for(const u of [-.163,.163])for(const v of [-.163,.163]){
      contacts.push({x:x+u*Math.cos(angle)+v*Math.sin(angle),y,z:z-u*Math.sin(angle)+v*Math.cos(angle),
        angle,w:.184,d:.184,strength:.83});
    }
    item.geometry.attributes.accent.setXYZ(item.count++,colour.r,colour.g,colour.b);
  }
  let drawn=0;
  return {
    mesh,contacts,
    get parts(){return drawn;},
    update(rows){
      let whole=0;
      drawn=0;contacts.length=0;
      for(const batch of mesh.children)batch.count=0;
      for(const row of rows){
        const cost=row.tables*10+4;
        if(row.tables<1 || drawn+cost>capacity)break;
        const {x,z,tx,tz,nx,nz}=row,angle=Math.atan2(nx,nz);
        colour.setHex(accents[Math.abs(Math.round(x*3+z*7))%accents.length]);
        const place=(item,along)=>put(item,x+tx*along+nx*CAFE.out,z+tz*along+nz*CAFE.out,angle);
        for(let i=0;i<row.tables;i++)place(tops,(i-(row.tables-1)*.5)*CAFE.pitch);
        for(const seat of seatsOf(row))put(chairs,seat.x,seat.z,seat.heading);
        // Planters span the sidewalk, perpendicular to the row.
        const end=row.tables*CAFE.pitch*.5+.25;
        for(const side of [-1,1])put(boxes,x+tx*side*end+nx*CAFE.out,z+tz*side*end+nz*CAFE.out,
          angle+side*Math.PI*.5);
        whole++;
        drawn+=cost;
      }
      for(const batch of mesh.children){
        batch.instanceMatrix.needsUpdate=true;
        batch.geometry.attributes.accent.needsUpdate=true;
        if(batch.count)batch.computeBoundingSphere();
      }
      return whole;
    },
    dispose(){
      for(const batch of mesh.children){batch.geometry.dispose();batch.dispose();}
      material.dispose();mesh.removeFromParent();
    },
  };
}
