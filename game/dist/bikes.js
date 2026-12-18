// Citi Bike: the docking stations, where the system's own feed puts them.
//
// The feed gives each station's position and how many docks it has
// (scripts/build-bikes.mjs). A station is drawn as a row of docks along the
// nearest kerb with a pay kiosk at one end and bikes in about six docks of
// ten. Real stations mostly stand in the parking lane; here they are on the
// sidewalk side of the kerb, because the game parks cars in that lane, and a
// long station is cut to the docks that fit.
import { layoutInstances, streetFrustum } from './street-instances.js';
import { streetShadows } from './street-shadows.js';
import { blocksApproach } from './door-access.js';
import { bikeGeometry, rotatingParts, bicyclePaint, dockingHardware } from './bicycle-model.js';
export { bikeGeometry };
import { pedalPoint } from './cycling.js';
import * as THREE from './vendor/three.module.min.js';

const CELL = 256;
/** How far apart docks stand, how far in from the kerb the row is, and the most docks drawn at one station. */
export const DOCKS = { pitch: .78, setback: 1.15, most: 15 };

/** The stations, from bikes.json. */
export function createBikeShare(data = null) {
  const grid = new Map(), stations = (data?.stations || []).map(([x, z, docks, name]) => ({ x, z, docks, name }));
  for (const station of stations) { const key = `${Math.floor(station.x / CELL)},${Math.floor(station.z / CELL)}`; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(station); }
  return {
    count: stations.length,
    /** Stations within `radius` of (x, z), nearest first. */
    near(x, z, radius = 200) {
      const found = [];
      for (let gx = Math.floor((x - radius) / CELL); gx <= Math.floor((x + radius) / CELL); gx++) for (let gz = Math.floor((z - radius) / CELL); gz <= Math.floor((z + radius) / CELL); gz++) {
        for (const station of grid.get(`${gx},${gz}`) || []) if (Math.hypot(station.x - x, station.z - z) <= radius) found.push(station);
      }
      return found.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    },
  };
}

// Keep the station within its uninterrupted stretch of kerb. Try nearby
// shifts first, leaving gaps in the base plates only when a tree or lamp
// still needs the space. Never renumber a slot when leaving a gap.
function clearStation(row,edge,obstacles,fronts){
  const pitch=DOCKS.pitch, w=row.docks*pitch*.5;
  const before=edge.before??Infinity,after=edge.after??Infinity;
  const gaps=[];
  for(const prop of obstacles){
    const dx=prop.x-row.x,dz=prop.z-row.z;
    const a=dx*row.tx+dz*row.tz,b=dx*row.nx+dz*row.nz;
    if(Math.abs(a)>w+8 || Math.abs(b)>1.48)continue;
    const tree=prop.kind==='tree'||prop.kind==='sapling';
    gaps.push({a,half:tree?1.46:.42+(prop.radius??.13)});
  }
  const doors=fronts.filter(f=>Math.abs(f.x-row.x)<w+11 && Math.abs(f.z-row.z)<w+11);
  function obstructed(a) {
    if(gaps.some(g=>Math.abs(a-g.a)<g.half))return true;
    return doors.length && blocksApproach(doors,row.x+a*row.tx,row.z+a*row.tz,.33,.83,row.nx,row.nz);
  }
  if(!gaps.length && !doors.length && before>w+1.55 && after>w+.85)return true;
  let best=Infinity;
  const end=w+.32;
  for(let j=0;j<=24;j++){
    const offset=(j%2?1:-1)*Math.ceil(j/2)*pitch*.5;
    for(const terminal of [-end,end]){
      const kiosk=terminal+offset;
      if(kiosk<.76-before || kiosk>after-.76 || obstructed(kiosk))continue;
      let blocked=0,count=0,full=0;
      for(let i=0;i<row.docks;i++){
        const at=offset+(i-(row.docks-1)/2)*pitch;
        if(at<.87-before || at>after-.87 || obstructed(at)){
          blocked|=1<<i;count++;
        } else if(row.bikes[i])full++;
      }
      if(count>row.docks-2 || (!full && row.bikes.some(Boolean)))continue;
      const score=Math.abs(offset)+count*2.46+(terminal>0?.25:0);
      if(score>=best)continue;
      best=score;
      row.blocked=blocked;
      row.offset=offset;
      row.terminal=terminal;
    }
  }
  if(!Number.isFinite(best))return false;
  row.x+=row.tx*row.offset;row.z+=row.tz*row.offset;
  return true;
}

/**
 * Where each station's row of docks stands: { x, z, tx, tz, nx, nz, docks, bikes, station },
 * centred at (x, z), running along the kerb (tx, tz), with (nx, nz) toward the
 * roadway; `bikes` says which docks hold one. `kerb(x, z)` is as
 * street-props' snapToKerb() gives it, or null.
 */
export function planBikeDocks(stations,kerb,obstacles=[],fronts=[]) {
  const rows = [];
  for (const station of stations) {
    const edge = kerb(station.x, station.z);
    if (!edge) continue;
    const docks = Math.min(DOCKS.most, station.docks);
    // The same docks are full every time: which, comes from where the station is.
    let state = (Math.imul(station.x | 0, 73856093) ^ Math.imul(station.z | 0, 19349663)) >>> 0 || 1;
    const bikes = Array.from({ length: docks }, () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296 < .6; });
    const row={ x: edge.x - edge.nx * DOCKS.setback, z: edge.z - edge.nz * DOCKS.setback, tx: edge.tx, tz: edge.tz, nx: edge.nx, nz: edge.nz, docks, bikes, station };
    if(clearStation(row,edge,obstacles,fronts))rows.push(row);
  }
  return rows;
}

// Spokes, crank arms and flat pedal platforms share three draws for all riders.
export function createBikeParts(parent,capacity){
  const group=new THREE.Group();parent?.add(group);
  const steel=new THREE.MeshStandardMaterial({color:0x9dabad,roughness:.49,metalness:.5});
  function batch(geometry,paint,multiplier){
    const mesh=new THREE.InstancedMesh(geometry,paint,capacity*multiplier);
    mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.count=0;group.add(mesh);return mesh;
  }
  const {wheel:lace,platform}=rotatingParts(),partsPaint=bicyclePaint();
  const spokes=batch(lace,partsPaint,2),arms=batch(new THREE.BoxGeometry(.023,.15,.022),steel,2);
  const pedals=batch(platform,partsPaint,2);
  const local=new THREE.Object3D(),base=new THREE.Object3D(),matrix=new THREE.Matrix4();
  function place(mesh,x,y,z,roll=0){
    local.position.set(x,y,z);local.rotation.x=roll;local.updateMatrix();
    matrix.multiplyMatrices(base.matrix,local.matrix);mesh.setMatrixAt(mesh.count++,matrix);
  }
  return {
    dispose(){
      for(const mesh of group.children){mesh.dispose();mesh.geometry.dispose();}
      steel.dispose();partsPaint.dispose();group.removeFromParent();
    },
    reset(){for(const mesh of group.children)mesh.count=0;},
    draw(x,y,z,heading,wheel,phase,scale=1,lean=0,front=wheel){
      base.position.set(x,y,z);base.scale.setScalar(scale);base.rotation.set(0,heading,lean,'YXZ');base.updateMatrix();
      place(spokes,0,.345,-.52,wheel);place(spokes,0,.345,.52,front);
      for(const side of [-1,1]){
        const [px,py,pz]=pedalPoint(side,phase);
        place(pedals,px,py,pz);place(arms,px*.62,(py+.395)/2,(pz-.03)/2,phase);
      }
      for(const mesh of group.children)mesh.instanceMatrix.needsUpdate=true;
    }
  };
}

/** Draw the rows of planBikeDocks(). */
export function createBikeDocks({ scene = null, heightAt = () => 0, capacity = 240 } = {}) {
  const group = new THREE.Group(); group.name = 'Citi Bike stations'; scene?.add(group);
  const bike = bikeGeometry(), paint = bicyclePaint(); paint.name = 'Citi Bike';
  const rental = new THREE.Mesh(bikeGeometry(false,true), paint); rental.name = 'Borrowed Citi Bike';
  rental.visible = false; rental.receiveShadow = true; rental.castShadow = true; scene?.add(rental);
  const sharedFrame=rental.geometry;
  let personalFrame;
  const parts=createBikeParts(rental,1);
  const available = [], sight=streetFrustum();
  const bikes = new THREE.InstancedMesh(bike, paint, capacity); bikes.name = 'Citi Bikes'; bikes.count = 0; streetShadows(bikes,.025); bikes.castShadow = bikes.receiveShadow = true;
  const steel=new THREE.MeshStandardMaterial({color:0x484f57,roughness:.55,metalness:.56});
  function batch(name,geometry,material,count){
    const mesh=new THREE.InstancedMesh(geometry,material,count);
    mesh.name=name;mesh.count=0;mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
    return mesh;
  }
  const fittings=dockingHardware();
  const posts=batch('Citi Bike docks',fittings.dock,paint,capacity);
  const signals=batch('Dock indicators',fittings.reader,paint,capacity);
  const stands=batch('Citi Bike terminals',fittings.kiosk,paint,capacity);
  const plinth=batch('Citi Bike plates',new THREE.BoxGeometry(1,1,1),steel,capacity*2);
  group.add(bikes);
  const matrix=new THREE.Matrix4(),place=new THREE.Vector3(),turn=new THREE.Quaternion(),size=new THREE.Vector3();
  const up=new THREE.Vector3(0,1,0),ready=new THREE.Color(0x29f99c),empty=new THREE.Color(0x7b92bd);
  return {
    group, rental, available,
    setPersonal(personal){rental.geometry=personal ? (personalFrame??=bikeGeometry(true,true)) : sharedFrame;},
    pedal(wheel,phase,front=wheel){parts.reset();parts.draw(0,0,0,0,wheel,phase,1,0,front);},
    get counts() { return { bikes: bikes.count, parts: posts.count+signals.count+stands.count+plinth.count }; },
    // Only compact the GPU batches. Rental, collision and dock lookup
    // always use the entire row, even when the camera is turned away.
    submit(camera,light,hidden){
      sight.look(camera,light);
      for(const mesh of group.children)sight.submit(mesh,mesh===stands?2.5:1.5,hidden);
    },
    /** Returns how many stations were drawn whole. */
    update(rows, borrowedId = null) {
      for(const mesh of group.children)mesh.count=0;
      available.length = 0;
      for (const row of rows) {
        if (posts.count + row.docks > capacity) break;
        // A bike's front wheel, and its dock, are toward the roadway.
        const facing = Math.atan2(row.nx, row.nz);
        turn.setFromAxisAngle(up,facing);
        function part(mesh,along,out,y=0,w=1,h=1,d=1){
          const x=row.x+row.tx*along+row.nx*out,z=row.z+row.tz*along+row.nz*out;
          place.set(x,heightAt(x,z)+y,z);
          matrix.compose(place,turn,size.set(w,h,d));
          mesh.setMatrixAt(mesh.count++,matrix);
        }
        let start=0;
        const base=to=>{
          if(start<to){
            const mid=(start+to-row.docks)*.5*DOCKS.pitch;
            part(plinth,mid,.889,.014,(to-start)*DOCKS.pitch+.15,.028,.433);
          }
          start=to+1;
        };
        for(let i=0;i<row.docks;i++){
          if(row.blocked & (1<<i)){base(i);continue;}
          const along=(i-(row.docks-1)/2)*DOCKS.pitch;
          const id=`${row.station.x},${row.station.z}/${i}`;
          const parked=row.bikes[i]&&id!==borrowedId;
          part(posts,along,.983);
          signals.setColorAt(signals.count,parked?ready:empty);
          signals.setMatrixAt(signals.count++,matrix);
          if(!parked)continue;
          part(bikes,along,0);
          available.push({id,x:place.x,y:place.y,z:place.z,angle:facing});
        }
        base(row.docks);
        const end=row.terminal ?? (-(row.docks/2)*DOCKS.pitch-.32);
        part(plinth,end,.739,.023,.509,.046,.623);
        part(stands,end,.739);
      }
      for(const mesh of group.children)layoutInstances(mesh,mesh.count);
      return stands.count;
    },
    dispose(){
      parts.dispose();sharedFrame.dispose();personalFrame?.dispose();
      for(const mesh of group.children){mesh.dispose();mesh.geometry.dispose();}
      steel.dispose();paint.dispose();group.removeFromParent();rental.removeFromParent();
    },
  };
}
