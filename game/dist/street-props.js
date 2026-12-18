import {platform} from './street-platforms.js';
import { streetShadows } from './street-shadows.js';
import { castIron, catchBasinModel, hydrantModel, curbPointsNear } from './curb-models.js';
import { basketGeometry, shelterModel, streetPaint, shelterGlass, BENCH_TOP } from './sidewalk-fixtures.js';
import { screenMaterial } from './campaigns.js';
import { indexKerbs, snapToKerb } from './kerb-index.js';
export { indexKerbs, snapToKerb };
import { treeBed, treeBedMaterial, plantBeds, fitSlab } from './tree-bed.js';
import { DOCKS } from './bikes.js';
// Sidewalk fixtures, where the city's inventories put them.
//
// The lists give a point near the kerb, good to a few metres. Each is moved
// onto the nearest surveyed kerb and set just inside it, facing the roadway;
// one with no kerb within reach is left out rather than stood in the road.
// What they look like is drawn: the green wire basket found on most corners,
// and the glass shelter with a lit advertising panel at one end.
import * as THREE from './vendor/three.module.min.js';
import { propId } from './street-objects.js';
import { propInstance } from './prop-instance.js';

const CELL = 32;
const keyOf = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;

/** Index a flat [x, z, x, z, ...] list for range queries. */
export function indexPoints(flat = []) {
  const grid = new Map();
  for (let i = 0; i + 1 < flat.length; i += 2) {
    const key = keyOf(flat[i], flat[i + 1]);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(flat[i], flat[i + 1]);
  }
  return {
    /** Points within `radius` of (x, z), as [x, z] pairs. */
    near(x, z, radius) {
      const found = [];
      for (let gx = Math.floor((x - radius) / CELL); gx <= Math.floor((x + radius) / CELL); gx++) for (let gz = Math.floor((z - radius) / CELL); gz <= Math.floor((z + radius) / CELL); gz++) {
        const points = grid.get(`${gx},${gz}`);
        if (points) for (let i = 0; i < points.length; i += 2) if (Math.hypot(points[i] - x, points[i + 1] - z) <= radius) found.push([points[i], points[i + 1]]);
      }
      return found;
    },
  };
}

export function grindCurb(index,streets,heightAt,x,y,z,heading){
  const edge=index && snapToKerb(index,x,z,.21);
  if(!edge)return null;
  const {tx,tz,nx,nz}=edge, dot=tx*Math.sin(heading)+tz*Math.cos(heading);
  // The kerb index also contains plaza walkways. Only a sidewalk cap facing
  // a carriageway catches the trucks. Reject projections past either end.
  if(Math.abs(dot)<.90 || Math.abs((x-edge.x)*tx+(z-edge.z)*tz)>.0001 ||
    streets?.surfaceAt(edge.x+nx*.45,edge.z+nz*.45)!=='road' ||
    streets.surfaceAt(edge.x-nx*.1,edge.z-nz*.1)!=='sidewalk')return null;
  const top=heightAt(edge.x-nx*.1,edge.z-nz*.1);
  if(y<top-.05 || y>top+.10)return null;
  return {x:edge.x,z:edge.z,y:top,angle:Math.atan2(tx,tz)+(dot<0?Math.PI:0),label:'Curb grind'};
}

/** How far in from the kerb each stands, in metres. */
export const SETBACK = { basket: .6, shelter: 1.25 };

/**
 * Draw the baskets and shelters around the player. `data` is
 * street-life.json; it may arrive later through setData().
 */
export function createStreetProps({ scene = null, heightAt = () => 0, data = null, range = 170, capacity = 220, physics = null, pavement = null, occupied = null } = {}) {
  const group = new THREE.Group(); group.name = 'Litter baskets and bus shelters'; scene?.add(group);
  const paint=streetPaint(),glass=shelterGlass(),advert=screenMaterial(),iron=castIron(),soil=treeBedMaterial();
  advert.name='Backlit bus shelter posters';
  const make = (name, geometry, material, count) => { const mesh = new THREE.InstancedMesh(geometry, material, count); mesh.name = name; mesh.count = 0; group.add(mesh); return mesh; };
  const {shelter,panes,posters}=shelterModel(40);
  const meshes = { baskets: make('Litter baskets', basketGeometry(), paint, capacity), shelters: make('Bus shelters', shelter, paint, 40),
    hydrants: make('Cast iron hydrants', hydrantModel(true), iron, capacity),
    wells:make('Tree wells',treeBed(false),soil,capacity),
    beds:make('Tree beds',treeBed(true),soil,capacity),
    grates: make('NYC catch basins', catchBasinModel(), iron, capacity),
    distant: make('Distant hydrants', hydrantModel(false), iron, capacity),
    glazing: make('Bus shelter glass', panes, glass, 40), adverts: make('Bus shelter advertising', posters, advert, 40) };
  meshes.wells.receiveShadow=meshes.beds.receiveShadow=meshes.grates.receiveShadow=true;
  meshes.baskets.castShadow = meshes.shelters.castShadow = true;
  meshes.baskets.receiveShadow = meshes.shelters.receiveShadow = true;
  for (const mesh of [meshes.hydrants, meshes.distant]) {
    mesh.castShadow = mesh.receiveShadow = true;
    streetShadows(mesh, .04);
  }
  streetShadows(meshes.baskets);
  streetShadows(meshes.shelters,.046);
  meshes.adverts.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(40 * 3), 3);
  let points = { baskets: indexPoints(data?.baskets), shelters: indexPoints(data?.shelters) };
  const seats = [], hydrants = [], bases=[];
  const inventory = { hydrants:null, basins:null };
  let previousRows = null,previousTrees=null,previousLanes=null,previousSites=null;
  let sheltersAt=[];
  let source = null, kerbs = null, at = null, stale = true, standing = null;
  const matrix = new THREE.Matrix4(), place = new THREE.Vector3(), turn = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  return {
    group, meshes, seats, hydrants, bases,
    get shelters(){return sheltersAt;},
    setInventory(name,buffer) {
      if (Object.hasOwn(inventory,name) && buffer?.byteLength && buffer.byteLength%4===0) {
        inventory[name] = new Int16Array(buffer);
        stale = true;
      }
    },
    setData(next) { points = { baskets: indexPoints(next?.baskets), shelters: indexPoints(next?.shelters) }; stale = true; },
    get counts() { return { baskets: meshes.baskets.count, shelters: meshes.shelters.count }; },
    /**
     * `walks` is the streetscape's kerb list; props move onto it. `poles` are
     * the signal and sign poles already standing ({ x, z }): a basket that
     * would share a pole's spot is slid a pace along the kerb.
     */
    update(walks = [], focus = { x: 0, z: 0 }, poles = null, docks = null, lanes = null, sites = null) {
      if(sites?.spaces!==previousSites){previousSites=sites?.spaces;stale=true;}
      if(lanes!==previousLanes){previousLanes=lanes;stale=true;}
      const trees=physics?.groups?.get('tree');
      if(trees!==previousTrees){previousTrees=trees;stale=true;}
      if (docks !== previousRows) { previousRows = docks; stale = true; }
      if (walks !== source) { source = walks; kerbs = indexKerbs(walks); stale = true; }
      if (poles !== standing) { standing = poles; stale = true; }
      if (!stale && at && Math.hypot(focus.x - at.x, focus.z - at.z) < 30) return false;
      stale = false; at = { x: focus.x, z: focus.z };
      let baskets = 0, shelters = 0;
      seats.length = 0;
      const bodies = [], stops = [], roofs=[];
      for (const [x, z] of points.baskets.near(focus.x, focus.z, range)) {
        if (baskets >= capacity) break;
        const kerb = snapToKerb(kerbs, x, z, 9);
        if (!kerb) continue;
        let px = kerb.x - kerb.nx * SETBACK.basket, pz = kerb.z - kerb.nz * SETBACK.basket;
        for (const pole of poles || []) {
          const dx = px - pole.x, dz = pz - pole.z;
          if (Math.hypot(dx, dz) > 1) continue;
          // Away from the pole, along the kerb.
          const way = dx * kerb.tx + dz * kerb.tz >= 0 ? 1 : -1;
          px += kerb.tx * way * 1.3; pz += kerb.tz * way * 1.3;
          break;
        }
        if(lanes?.overlaps(px,pz,.33) || sites?.driveway({x:px,z:pz},.48))continue;
        place.set(px, heightAt(px, pz), pz); turn.setFromAxisAngle(up,Math.atan2(kerb.nx,kerb.nz)); matrix.compose(place, turn, one);
        if (physics) {
          const body = { id:propId('basket',x,z), x:px, y:place.y, z:pz, radius:.30, height:.88 };
          body.draw = propInstance(meshes.baskets,baskets,body,matrix);
          bodies.push(body);
        }
        meshes.baskets.setMatrixAt(baskets++, matrix);
      }
      for (const [x, z] of points.shelters.near(focus.x, focus.z, range)) {
        if (shelters >= 40) break;
        // A shelter needs two metres of straight kerb either side of it.
        const kerb = snapToKerb(kerbs, x, z, 12);
        if (!kerb || kerb.room < 2.2) continue;
        const px = kerb.x - kerb.nx * SETBACK.shelter, pz = kerb.z - kerb.nz * SETBACK.shelter;
        if(sites?.driveway({x:px,z:pz},2.5))continue;
        if(lanes?.overlaps(px,pz,.82,2.2,kerb.tx,kerb.tz))continue;
        place.set(px, heightAt(px, pz), pz); turn.setFromAxisAngle(up, Math.atan2(kerb.nx, kerb.nz)); matrix.compose(place, turn, one);
        if(physics)roofs.push(platform(propId('shelter',x,z),px,place.y+2.5685,pz,kerb.nz,-kerb.nx,4.51,1.64));
        stops.push({ x:px, z:pz, tx:kerb.tx, tz:kerb.tz, nx:kerb.nx, nz:kerb.nz });
        for (const along of [-1.1, -.1]) {
          seats.push({ y:place.y, x:px + kerb.nz*along - kerb.nx*.42, z:pz - kerb.nx*along - kerb.nz*.42, heading:Math.atan2(kerb.nx,kerb.nz), shelter:true, seatKind:'bench', seatHeight:BENCH_TOP, seatDepth:.38 });
        }
        for (const name of ['shelters', 'glazing', 'adverts']) meshes[name].setMatrixAt(shelters, matrix);
        const poster=Math.abs(Math.round(x*7+z*13))%9;
        posters.attributes.aSign.setXYZW(shelters,poster,1,0,0);
        meshes.adverts.instanceColor.setXYZ(shelters++,1,.989,.956);
      }
      meshes.hydrants.count = meshes.distant.count = 0;
      hydrants.length = 0;
      const overlaps = (x,z,rows,half,depth) => rows?.some(row=>{
        const dx=x-row.x, dz=z-row.z;
        return Math.abs(dx*row.tx+dz*row.tz)<(half ?? row.docks*DOCKS.pitch*.5+1) &&
          Math.abs(dx*row.nx+dz*row.nz)<depth;
      });
      for (const [x,z] of curbPointsNear(inventory.hydrants,focus.x,focus.z,range)) {
        if (hydrants.length >= capacity) break;
        const curb = snapToKerb(kerbs,x,z,5);
        if (!curb || curb.room < .8) continue;
        const px=curb.x-curb.nx*.56, pz=curb.z-curb.nz*.56;
        if(sites?.driveway({x:px,z:pz},.43))continue;
        if (pavement && (pavement(px,pz)!=='sidewalk' || pavement(curb.x+curb.nx*.54,curb.z+curb.nz*.54)!=='road')) continue;
        const close = p => Math.hypot(px-p.x,pz-p.z) < (p.radius||.16)+.58;
        if (lanes?.overlaps(px,pz,.26) || occupied?.(px,pz) || poles?.some(close) || bodies.some(close) || hydrants.some(close) ||
            physics?.groups?.get('tree')?.some(close) || physics?.groups?.get('lamp')?.some(close) ||
            overlaps(px,pz,stops,2.65,1.26) || overlaps(px,pz,docks,null,1.36)) continue;
        const y=heightAt(px,pz), angle=Math.atan2(curb.nx,curb.nz);
        const mesh=Math.hypot(px-focus.x,pz-focus.z)<63?meshes.hydrants:meshes.distant;
        matrix.compose(place.set(px,y,pz),turn.setFromAxisAngle(up,angle),one);
        mesh.setMatrixAt(mesh.count++,matrix);
        hydrants.push({id:propId('hydrant',x,z),x:px,y,z:pz,angle,radius:.23,height:.955,fixed:true});
      }
      // StreetObjects retains the array it receives until the next update.
      physics?.replace('hydrant', hydrants.slice());
      const grates=meshes.grates, placed=[];
      grates.count=0;
      for (const [x,z] of curbPointsNear(inventory.basins,focus.x,focus.z,Math.min(127,range))) {
        if(grates.count>=capacity)break;
        const curb=snapToKerb(kerbs,x,z,4.5);
        if(!curb || curb.room<.52)continue;
        const {nx,nz}=curb, px=curb.x+.39*nx,pz=curb.z+.39*nz;
        if(placed.some(other=>Math.hypot(other.x-px,other.z-pz)<1.13))continue;
        // Tilt the grate to the street grade. Omit it if a corner crosses
        // the kerb or if the surveyed road cannot support the rectangle.
        if(!fitSlab(matrix,px,pz,nx,nz,.475,.29,'road',pavement,heightAt))continue;
        grates.setMatrixAt(grates.count++,matrix);
        placed.push({x:px,z:pz});
      }
      plantBeds({trees,kerbs,wells:meshes.wells,beds:meshes.beds,pavement,heightAt,occupied,focus,range,poles,
        lamps:physics?.groups?.get('lamp'),bases:[...bodies,...hydrants],stops,docks});
      meshes.baskets.count = baskets; meshes.shelters.count = meshes.glazing.count = meshes.adverts.count = shelters;
      for (const mesh of Object.values(meshes)) {
        mesh.instanceMatrix.needsUpdate = true;
        if(mesh.count)mesh.computeBoundingSphere();
      }
      posters.attributes.aSign.needsUpdate = true;
      meshes.adverts.instanceColor.needsUpdate = true;
      bases.length=0;
      bases.push(...bodies);
      sheltersAt=stops;
      physics?.replace('basket', bodies);
      physics?.platforms?.replace('shelters',roofs);
      return true;
    },
    dispose() {
      physics?.replace('basket', []);
      physics?.platforms?.replace('shelters',[]);
      physics?.replace('hydrant', []);
      for (const mesh of Object.values(meshes)) { mesh.geometry.dispose(); mesh.dispose(); }
      soil.dispose(); paint.dispose(); iron.dispose(); glass.dispose(); advert.dispose(); group.removeFromParent();
    },
  };
}
