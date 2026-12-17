// Mapped station entrances and the timetable used inside their platforms.
import * as THREE from './vendor/three.module.min.js';
import {withPath} from './path-network.js';
import {createOculusSite} from './oculus-site.js';
import {hallPlan,oculusSide,streetDoor,HALL_GATES} from './oculus-plan.js';
import {indexKerbs} from './kerb-index.js';
import {elevatedLinks,elevatedIndex} from './subway-lines.js';
import {viaductView} from './subway-viaduct.js';
import {elevatedEntrance,UP_STEPS,UP_RUN,RISE,STREET_SIGN,treadHeight,WELL_DEPTH} from './subway-entrance.js';
import { propId } from './street-objects.js';
import { propInstance } from './prop-instance.js';
import { createStairwellOpenings, HALF_WIDTH, HALF_LENGTH } from './stairwell-openings.js';

import { createTimetable, FARE } from './subway-service.js';
import { createPlatformView } from './subway-platform.js';
import { paintSubwaySign } from './subway-signs.js';
export { SUBWAY_LAYER } from './subway-platform.js';
import { createSubwayVisit } from './subway-visit.js';
import { raisedStation,worldPoint,platformAt,HALL } from './subway-space.js';
export { FARE };
const CELL = 256;

/** The stations and their entrances, from transit.json. */
export function createSubway(network = null) {
  const data=withPath(network);
  const stations = (data?.stations || []).map((station, index) => ({ ...station, index, lines: station.routes.split(' ') }));
  const table=createTimetable(data,stations);
  const routesByName=new Map(Object.values(data?.routes || {}).map(route=>[route.name,route]));
  const routesAtStop=new Map();
  for(const pattern of data?.patterns || []){
    const route=data.routes[pattern.route];
    for(const stop of pattern.stops){
      if(!routesAtStop.has(stop))routesAtStop.set(stop,new Set());
      routesAtStop.get(stop).add(route.name);
    }
  }
  const platformLines=new Map();
  for(const [stop,served] of routesAtStop){
    const platform=table.platforms[stop],station=table.stationAt(stop);
    // The station directory lists daytime lines; special overnight patterns
    // can also call here and are identified on the live departure board.
    platformLines.set(platform,station.lines.filter(name=>served.has(name)).map(name=>routesByName.get(name)).filter(Boolean));
  }
  const elevated=elevatedIndex(elevatedLinks(data),table.platforms);
  const grid = new Map();
  for (const station of stations) {
    const entries=new Set(station.entrances.map(e=>e.slice(0,3).join(',')));
    const exitOnly=(station.exits||[]).filter(e=>!entries.has(e.slice(0,3).join(',')));
    for(const [x,z,kind,stop] of [...station.entrances,...exitOnly]) {
      const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push({ x, z, kind, stop, station, entry:entries.has([x,z,kind].join(',')) });
    }
  }
  const system={
    stations, table, routesByName, elevated,
    preview:scene=>createPlatformView(scene,platformLines,table.platforms,elevated),
    visit(entrance,now,options){return createSubwayVisit(table,entrance,now,options,elevated);},
    /** Entrances within `radius` of (x, z), nearest first: { x, z, kind, station }. */
    entrancesNear(x,z,radius=200){return system.portalsNear(x,z,radius).filter(e=>e.entry);},
    portalsNear(x, z, radius = 200) {
      const found = [];
      for (let gx = Math.floor((x - radius) / CELL); gx <= Math.floor((x + radius) / CELL); gx++) for (let gz = Math.floor((z - radius) / CELL); gz <= Math.floor((z + radius) / CELL); gz++) {
        for (const entrance of grid.get(`${gx},${gz}`) || []) if (Math.hypot(entrance.x - x, entrance.z - z) <= radius) found.push(entrance);
      }
      return found.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    },
    /**
     * Destinations directly reachable on a listed daytime line. Real trips
     * keep branch terminals from appearing as through destinations.
     */
    ridesFrom(station) {
      const downstream=new Map();
      if(data?.patterns){
        for(const pattern of data.patterns){
          const line=data.routes[pattern.route].name;
          if(!station.lines.includes(line))continue;
          const index=pattern.stops.findIndex(stop=>table.stationAt(stop)===station);
          if(index<0)continue;
          for(const stop of pattern.stops.slice(index+1)){
            const destination=table.stationAt(stop);
            if(!downstream.has(destination))downstream.set(destination,new Set());
            downstream.get(destination).add(line);
          }
        }
      }
      const rides=[];
      for(const other of stations){
        if(other===station)continue;
        const lines=data?.patterns ? [...(downstream.get(other)||[])] : other.lines.filter(line=>station.lines.includes(line));
        if(lines.length)rides.push({station:other,lines,distance:Math.hypot(other.x-station.x,other.z-station.z)});
      }
      return rides.sort((a,b)=>a.distance-b.distance);
    },
    /** Where the player comes up at a station: beside its first stair, or failing that any entrance. */
    exitOf(station, near=station) {
      if(station.transferOnly)return null;
      if(station.mapPin)return {x:station.mapPin[0],z:station.mapPin[1],station,kind:2,stop:station.stops[0]};
      const exits=station.exits || station.entrances;
      const [x,z,kind,stop]=exits.reduce((a,b)=>Math.hypot(b[0]-near.x,b[1]-near.z)<Math.hypot(a[0]-near.x,a[1]-near.z)?b:a);
      return {x,z,kind,stop,station};
    },
  };
  return system;
}

// Nearby entrances of one complex share a painted sign and a draw call.
// Drop a batch when the last entrance leaves the streamed neighborhood.
function createEntranceSigns(group, capacity, createCanvas) {
  const geometry = new THREE.PlaneGeometry(1.64, .46), batches = new Map();
  const frame = new THREE.Matrix4(), pose = new THREE.Matrix4(), local = new THREE.Matrix4();
  function remove(id, mesh) {
    group.remove(mesh); mesh.dispose(); mesh.material.map.dispose(); mesh.material.dispose(); batches.delete(id);
  }
  return {
    update(entrances, subway) {
      for (const mesh of batches.values()) mesh.count = 0;
      for (const e of entrances) {
        if (!e.station) continue;
        const exitOnly = e.entry === false, isLift = e.kind === 1;
        const id = [e.station.id ?? e.station.name, exitOnly, isLift].join('/');
        let mesh = batches.get(id);
        if (!mesh) {
          const canvas = createCanvas(); canvas.width = 512; canvas.height = 144;
          const routes = (e.station.lines || []).map(name => subway.routesByName?.get(name)).filter(Boolean);
          paintSubwaySign(canvas.getContext('2d'), 512, 144, e.station.name, {
            routes, detail: exitOnly ? 'Exit only' : isLift ? 'Elevator' : 'Subway'
          });
          const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
          mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({map}), capacity * 2);
          mesh.name = e.station.name + ' entrance signs'; mesh.count = 0; mesh.frustumCulled = false;
          batches.set(id, mesh); group.add(mesh);
        }
        frame.makeRotationY(e.angle).setPosition(e.x, e.y, e.z);
        const stair = e.kind === 0;
        local.makeRotationY(Math.PI).setPosition(0, stair && e.open ? STREET_SIGN : 2.31, stair ? -2.20 : -.845);
        mesh.setMatrixAt(mesh.count++, pose.multiplyMatrices(frame, local));
        if (stair && !e.open) {
          local.makeRotationY(Math.PI / 2).setPosition(.83, .60, -.85);
          mesh.setMatrixAt(mesh.count++, pose.multiplyMatrices(frame, local));
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
      for (const [id, mesh] of batches) if (!mesh.count) remove(id, mesh);
    },
    dispose() { for (const [id, mesh] of batches) remove(id, mesh); geometry.dispose(); }
  };
}

/**
 * Draw the stair entrances around the player. `subway` is createSubway();
 * `facing(x, z)` gives the direction [x, z] the stair should run in, along
 * the kerb it stands beside, or null. A surveyed kerb also gives its outward
 * normal so a rounded entrance coordinate can be set back onto the sidewalk.
 */
export function createSubwayEntrances({ scene = null, heightAt = () => 0, facing = () => null, kerbAt = () => null, range = 220, capacity = 96, physics = null, createCanvas = globalThis.document && (() => document.createElement('canvas')) } = {}) {
  const group = new THREE.Group(); group.name = 'Subway entrances'; scene?.add(group);
  const openings = createStairwellOpenings(range, capacity);
  let bridge;
  const oculus=createOculusSite(group,physics,heightAt);
  const signs = createCanvas && createEntranceSigns(group, capacity, createCanvas);
  // The open end is at negative Z. The treads, landing and retaining walls
  // meet under a narrow stone lip that conceals the cut edge of the paving.
  const parts = [], add = (w, h, d, x, y, z, tone) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, z); parts.push([g, tone]); };
  const GREEN = [.03, .2, .11], DARK = [.02, .02, .022];
  const width = HALF_WIDTH * 2, length = HALF_LENGTH * 2, depth = WELL_DEPTH, run = UP_RUN;
  const stone = [.27,.26,.23], wall = [.20,.205,.19];
  for (let i = 0; i < UP_STEPS; i++) {
    const top = treadHeight(i), front = -HALF_LENGTH + i * run, grey = .30 - i * .015;
    add(width, depth + top, run, 0, (top - depth) / 2, front + run / 2, [grey,grey,grey * .95]);
    add(width, .012, .035, 0, top + .004, front + .022, i === 0 ? [.66,.45,.10] : [grey+.065,grey+.065,grey+.055]);
  }
  const landing = length - UP_STEPS * run;
  add(width, .16, landing, 0, -depth + .08, HALF_LENGTH - landing / 2, [.13,.13,.12]);
  for (const side of [-1,1]) {
    add(.11, depth + .06, length + .12, side * (HALF_WIDTH + .035), (.06 - depth) / 2, 0, wall);
    add(.15, .12, length + .16, side * (HALF_WIDTH + .045), .022, 0, stone);
    if(side<0)add(width, depth + .04, .10, 0, (.04 - depth) / 2, -HALF_LENGTH - .035, wall);
  }
  add(width, .10, .12, 0, -.018, -HALF_LENGTH - .04, stone);
  add(width, .12, .13, 0, .022, HALF_LENGTH + .04, stone);
  add(.08, 2.6, .08, -.78, 1.3, -2.15, GREEN); add(.08, 2.6, .08, .78, 1.3, -2.15, GREEN);
  add(1.7, .32, .06, 0, 2.3, -2.15, DARK);
  const position = [], normal = [], color = [];
  for (const [g, tone] of parts) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { position.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(n.getX(i), n.getY(i), n.getZ(i)); color.push(...tone); } g.dispose(); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .3 }); paint.name = 'Subway entrance';
  const stairs = new THREE.InstancedMesh(geometry, paint, capacity); stairs.name = 'Subway stairs'; stairs.count = 0; stairs.frustumCulled = false; stairs.castShadow = true;
  const globe = new THREE.SphereGeometry(.17, 10, 8); globe.translate(0, 2.72, -2.15);
  const glow = new THREE.MeshBasicMaterial({ color: 0x35d06a, toneMapped: false }); glow.name = 'Subway globe';
  const globes = new THREE.InstancedMesh(globe, glow, capacity * 2); globes.name = 'Subway globes'; globes.count = 0; globes.frustumCulled = false;
  // Open ironwork preserves the view down the steps from the sidewalk. Each
  // panel remains a single instance so its visible pose follows its collider.
  const railVertices = [], railNormals = [];
  const railBar = (width, height, length, y, z) => {
    const box = new THREE.BoxGeometry(width,height,length).toNonIndexed().translate(0,y,z);
    railVertices.push(...box.attributes.position.array); railNormals.push(...box.attributes.normal.array); box.dispose();
  };
  railBar(.072,.075,1,.97,0); railBar(.055,.06,1,.15,0);
  for (let i = 0; i <= 12; i++) railBar(.048,1,.011,.5,(i / 12 - .5) * .989);
  const railGeometry = new THREE.BufferGeometry();
  railGeometry.setAttribute('position',new THREE.Float32BufferAttribute(railVertices,3));
  railGeometry.setAttribute('normal',new THREE.Float32BufferAttribute(railNormals,3));
  const railPaint = new THREE.MeshStandardMaterial({ color:new THREE.Color(...GREEN), roughness:.55, metalness:.3 });
  const rails = new THREE.InstancedMesh(railGeometry,railPaint,capacity*3);
  rails.name='Subway railing panels'; rails.count=0; rails.frustumCulled=false; rails.castShadow=true;
  group.add(stairs, globes, rails);
  // Street-level station houses, lifts and stairs up to viaducts do not cut holes in the pavement.
  const overhead = new THREE.Group(), portalParts=[];
  group.add(overhead);
  const part=(kind,w,h,d,x,y,z,color)=>{
    const geo=new THREE.BoxGeometry(w,h,d).translate(x,y,z);
    const mat=new THREE.MeshStandardMaterial({color,roughness:.65});
    const mesh=new THREE.InstancedMesh(geo,mat,capacity);mesh.count=0;mesh.frustumCulled=false;
    overhead.add(mesh);portalParts.push({kind,mesh});
  };
  const raisedStairs=new THREE.InstancedMesh(elevatedEntrance(),
    new THREE.MeshStandardMaterial({vertexColors:true,roughness:.591,metalness:.14}),capacity);
  raisedStairs.name='Elevated entrance stairs';raisedStairs.count=0;raisedStairs.frustumCulled=false;
  raisedStairs.castShadow=raisedStairs.receiveShadow=true;
  overhead.add(raisedStairs);portalParts.push({kind:'up',mesh:raisedStairs});
  for(const side of [-1,1]){
    part('door',.13,2.6,1.25,side*.87,1.3,0,0x505b53);
    part('lift',.12,2.4,1.4,side*.79,1.2,0,0x52716b);
  }
  for(const kind of ['door','lift']){
    part(kind,1.85,.20,1.65,0,2.57,0,0x30483e);
    part(kind,1.2,.19,.09,0,2.34,-.76,0x83b598);
  }
  const matrix = new THREE.Matrix4(), frame = new THREE.Matrix4(), local = new THREE.Matrix4(), offset = new THREE.Vector3();
  let at = null, shown = [], frames = [], portals=[], raised=[];
  function resolve(e,subway){
    const side=oculusSide(e);
    if(side)return {...streetDoor(oculus.plan??hallPlan(heightAt),side,e),site:oculus};
    const edge=kerbAt(e.x,e.z),way=edge?[edge.tx,edge.tz]:facing(e.x,e.z);
    const platform=subway?.table?.platforms[e.stop];
    const open=raisedStation(platform?.structure);
    let {x,z}=e;
    let angle=way?Math.atan2(way[0],way[1]):open?platform.angle:0;
    if(open && e.kind===0){
      const dock=platformAt(platform,e,0),landing=worldPoint(dock,0,0,HALL-9);
      let reverse=(landing.x-x)*Math.sin(angle)+(landing.z-z)*Math.cos(angle)<0;
      if(edge){
        const setback=(edge.x-x)*edge.nx+(edge.z-z)*edge.nz;
        const shift=Math.min(1.38,Math.max(0,2.296-setback));
        x-=edge.nx*shift;z-=edge.nz*shift;
        const room=reverse?edge.before:edge.after,other=reverse?edge.after:edge.before;
        if(room<10 && other>=10)reverse=!reverse;
      }
      if(reverse)angle+=Math.PI;
    }
    if(!open && e.kind===0 && edge){
      const setback=(edge.x-x)*edge.nx+(edge.z-z)*edge.nz;
      const shift=Math.max(0,HALF_WIDTH+.28-setback);
      x-=shift*edge.nx;z-=shift*edge.nz;
      // Near corners the curb at the far end can turn across the opening.
      for(const end of [-HALF_LENGTH,HALF_LENGTH]){
        const ex=x+edge.tx*end,ez=z+edge.tz*end,corner=kerbAt(ex,ez);
        if(!corner || corner.distance>2.5)continue;
        const inward=(corner.x-ex)*corner.nx+(corner.z-ez)*corner.nz;
        const halfAcross=HALF_WIDTH*Math.abs(edge.tz*corner.nx-edge.tx*corner.nz);
        const move=Math.max(0,halfAcross+.28-inward);
        x-=move*corner.nx;z-=move*corner.nz;
      }
    }
    const s=Math.sin(angle),c=Math.cos(angle);
    const grade=!open && e.kind===0?(heightAt(x+s*HALF_LENGTH,z+c*HALF_LENGTH)-heightAt(x-s*HALF_LENGTH,z-c*HALF_LENGTH))/length:0;
    return {...e,x,z,y:heightAt(x,z),angle,open,grade,source:e};
  }
  return {
    group, openings, resolve,oculus,
    /** The entrances drawn, as { x, z, station }. */
    get entrances() { return shown; },
    get portals() { return portals; },
    prepareHub(p,table){
      if(!oculus.plan)return;
      const x=p.x-oculus.plan.x,z=p.z-oculus.plan.z;
      if(x*x+z*z>99*99 || !portals.some(e=>e.oculus && Math.hypot(e.x-p.x,e.z-p.z)<35))return;
      return oculus.prepare(HALL_GATES.filter(g=>table.platforms[g.stop]));
    },
    // A rider near the threshold gets that entrance immediately. At street
    // distances, keep the elevated stop in view even from a moving vehicle.
    // Prefer the same connector when several stairs serve this platform.
    approach(player,onFoot,previous){
      let nearest=null,best=155,held=null;
      for(const portal of portals){
        if(portal.oculus || !portal.open && !onFoot)continue;
        const d=Math.hypot(portal.x-player.x,portal.z-player.z);
        if(onFoot && d<6)return portal;
        if(!portal.open)continue;
        if(portal.source===previous?.source && d<177)held=portal;
        if(d<best){best=d;nearest=portal;}
      }
      return held && (!nearest || held.stop===nearest.stop)?held:nearest;
    },
    /** Walking uses the same grade and treads as the rendered well. */
    surfaceAt(x, z) {
      for(const f of raised){
        const dx=x-f.x,dz=z-f.z,along=dx*f.s+dz*f.c;
        if(Math.abs(dx*f.c-dz*f.s)<HALF_WIDTH && along>=-HALF_LENGTH && along<HALF_LENGTH)
          return {elevation:f.y+RISE*Math.min(UP_STEPS,1+Math.floor((along+HALF_LENGTH)/UP_RUN)),kind:'stairs'};
      }
      for (const f of frames) {
        const dx = x - f.x, dz = z - f.z;
        if (Math.abs(dx) > 2.3 || Math.abs(dz) > 2.3) continue;
        const across = dx*f.c - dz*f.s, along = dx*f.s + dz*f.c;
        if (Math.abs(across) >= HALF_WIDTH || Math.abs(along) >= HALF_LENGTH) continue;
        const step = Math.floor((along + HALF_LENGTH) / UP_RUN);
        return { elevation: f.y + across*f.crossfall + along*f.grade + treadHeight(step), kind: 'stairs' };
      }
      return null;
    },
    update(subway, focus, kerbs = null, terrainRevision = 0) {
      openings.setVisible(group.visible);
      oculus.approach(focus);
      if (at && at.subway === subway && at.kerbs === kerbs && at.terrainRevision === terrainRevision
        && Math.hypot(focus.x - at.x, focus.z - at.z) < 40) return false;
      at = { subway, kerbs, terrainRevision, x: focus.x, z: focus.z };
      if(subway?.table?.platforms?.['138'])oculus.update(focus);
      const all=subway ? (subway.portalsNear || subway.entrancesNear)(focus.x,focus.z,range).slice(0,capacity).map(e=>resolve(e,subway)) : [];
      const spans=subway?.elevated?.nearby(focus.x,focus.z,388);
      if(spans?.length){
        bridge??=viaductView(group,physics,heightAt);
        bridge.update(spans,Array.isArray(kerbs)?indexKerbs(kerbs):null,all);
      }else if(bridge){
        bridge.dispose();bridge=null;
      }
      signs?.update(all.filter(e=>!e.oculus),subway);
      const kindOf=e=>e.kind===1?'lift':e.kind===2?'door':e.open?'up':'down';
      const nearby=all.filter(e=>kindOf(e)==='down');
      portals=[];raised=[];
      for(const {mesh} of portalParts)mesh.count=0;
      for(const e of all){
        const kind=kindOf(e);
        if(kind==='down')continue;
        if(e.oculus){portals.push(e);continue;}
        const {angle,y}=e;
        matrix.makeRotationY(angle).setPosition(e.x,y,e.z);
        for(const part of portalParts)if(part.kind===kind){
          part.mesh.setMatrixAt(part.mesh.count++,matrix);part.mesh.instanceMatrix.needsUpdate=true;
        }
        portals.push({...e,angle});
        if(kind==='up')raised.push({x:e.x,z:e.z,y,s:Math.sin(angle),c:Math.cos(angle)});
      }
      const approaches=new Map();
      for(const {x,y,z,angle,kind,stop,open} of portals)if(open && kind===0){
        if(!approaches.has(stop))approaches.set(stop,[]);
        approaches.get(stop).push({x,y,z,angle,kind,open});
      }
      for(const p of portals)if(p.open)p.approaches=approaches.get(p.stop);
      shown = []; frames = [];
      const bodies = [], liners = [];
      nearby.forEach((entrance, i) => {
        const {x,z,y,angle,grade}=entrance;
        shown.push(entrance);
        const s=Math.sin(angle),c=Math.cos(angle);
        const sample = (across,along) => heightAt(x + c*across + s*along, z - s*across + c*along);
        const crossfall = (sample(HALF_WIDTH,0) - sample(-HALF_WIDTH,0)) / width;
        frame.set(c,0,s,x, crossfall,1,grade,y, -s,0,c,z, 0,0,0,1);
        stairs.setMatrixAt(i,frame); frames.push({x,y,z,angle,s,c,crossfall,grade});
        for (const side of [-1, 1]) {
          matrix.multiplyMatrices(frame,local.makeTranslation(side * .78,0,0));
          globes.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), matrix);
        }
        for (let panel=0; panel<3; panel++) {
          const end = panel===2, length=end?1.6:4.3, heading=angle+(end?Math.PI/2:0);
          local.makeRotationY(end ? Math.PI/2 : 0).scale(offset.set(1,1,length)).setPosition(end?0:panel===0?-.78:.78,0,end?HALF_LENGTH:0);
          matrix.multiplyMatrices(frame,local); offset.setFromMatrixPosition(matrix);
          const slot=i*3+panel; rails.setMatrixAt(slot,matrix);
          if (physics) {
            const body={ id:propId('rail',entrance.x,entrance.z)+'/'+panel, x:offset.x, y:offset.y, z:offset.z,
              tx:Math.sin(heading), tz:Math.cos(heading), half:length/2, radius:.03, height:1 };
            body.draw=propInstance(rails,slot,body,matrix); bodies.push(body);
            if(!end)liners.push({ id:body.id+'/wall', x:body.x, z:body.z, y:body.y-depth-.10, tx:body.tx, tz:body.tz,
              half:body.half, radius:.045, height:depth-.14, belowGrade:true });
          }
        }
      });
      portals.push(...shown);
      stairs.count = shown.length; globes.count = shown.length * 2; stairs.instanceMatrix.needsUpdate = globes.instanceMatrix.needsUpdate = true;
      rails.count=shown.length*3; rails.instanceMatrix.needsUpdate=true; physics?.replace('rail',bodies);
      physics?.replace('stair-wall',liners);
      openings.update(frames); openings.setVisible(group.visible);
      return true;
    },
    dispose() { oculus.dispose();bridge?.dispose();signs?.dispose(); for(const {mesh} of portalParts){mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();} physics?.replace('rail',[]); physics?.replace('stair-wall',[]); openings.dispose(); rails.dispose(); railGeometry.dispose(); railPaint.dispose(); geometry.dispose(); globe.dispose(); paint.dispose(); glow.dispose(); stairs.dispose(); globes.dispose(); group.removeFromParent(); },
  };
}
