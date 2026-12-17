import * as THREE from './vendor/three.module.min.js';
import {createBasketballLife,warmupAssets} from './basketball-life.js';
import {basketballPaint} from './court-paint.js';
import {createCourtHardware,fitPlayground} from './court-hardware.js';
import { courtTargets, toCourt } from './pickup-match.js';
import { createSoccerFieldLife, soccerBench, soccerPracticeAssets } from './soccer-field-life.js';

const LABELS = { basketball: 'Basketball Court', soccer: 'Soccer Field' };

export function addCourtPlaces(data, courts) {
  for (const [sport, label] of Object.entries(LABELS)) {
    const kind = data.kinds.push(label) - 1;
    for (const court of courts) {
      if (court.sport !== sport) continue;
      const name = court.park ? court.park + ' · ' + label : label;
      data.places.push([name, court.x, court.z, kind, court.borough]);
    }
  }
}

function soccerMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const length = 105, width = 68;
  ctx.scale(canvas.width / length, canvas.height / width);
  ctx.translate(length / 2, width / 2);
  ctx.fillStyle = '#538050';
  ctx.fillRect(-length / 2, -width / 2, length, width);
  ctx.fillStyle = '#598656';
  for (let x = -length / 2; x < length / 2; x += length / 5)
    ctx.fillRect(x, -width / 2, length / 10, width);
  const end = length * .47, side = width * .46;
  ctx.strokeStyle = '#f3eee1'; ctx.lineWidth = .18;
  ctx.strokeRect(-end, -side, 2 * end, 2 * side);
  ctx.beginPath(); ctx.moveTo(0, -side); ctx.lineTo(0, side); ctx.stroke();
  const arc = (x, y, r, start, stop) => {
    ctx.beginPath(); ctx.arc(x, y, r, start, stop); ctx.stroke();
  };
  arc(0, 0, 9.15, 0, Math.PI * 2);
  for (let i = 0; i < 2; i++) {
    ctx.save(); ctx.scale(i ? -1 : 1, 1);
    ctx.strokeRect(-end, -20, 16.5, 40); ctx.strokeRect(-end, -9, 5.5, 18);
    arc(-end + 11, 0, 9.15, -.92, .92);
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

function buildCourt(court, heightAt, assets, detail, reusePaint) {
  const { x, z, angle, length, width } = court;
  const targets=courtTargets(court);
  const group = new THREE.Group();
  group.position.set(x, 0, z); group.rotation.y = -angle;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const world = (u, v) => [x + u * cos - v * sin, z + u * sin + v * cos];
  const ground = (u, v) => heightAt(...world(u, v)) + .06;
  const columns = Math.ceil(length / 2), rows = Math.ceil(width / 2);
  const floor = new THREE.PlaneGeometry(length, width, columns, rows).rotateX(-Math.PI / 2);
  const vertices = floor.attributes.position;
  for (let i = 0; i < vertices.count; i++)
    vertices.setY(i, ground(vertices.getX(i), vertices.getZ(i)));
  function turfAt(x, z) {
    const {u,v} = toCourt(court, x, z);
    if (Math.abs(u) > length / 2 || Math.abs(v) > width / 2) return null;
    const column = (u / length + .5) * columns, row = (v / width + .5) * rows;
    const i = Math.min(columns - 1, Math.floor(column)), j = Math.min(rows - 1, Math.floor(row));
    const s = column - i, t = row - j, a = j * (columns + 1) + i, b = a + columns + 1;
    // Match the two triangles in PlaneGeometry instead of resampling terrain between its vertices.
    return s + t <= 1 ? vertices.getY(a) * (1 - s - t) + vertices.getY(a + 1) * s + vertices.getY(b) * t
      : vertices.getY(b + 1) * (s + t - 1) + vertices.getY(a + 1) * (1 - t) + vertices.getY(b) * (1 - s);
  }
  function floorAt(x, z) {
    const y = turfAt(x, z);
    return y === null ? null : Math.max(y, heightAt(x, z));
  }
  floor.computeVertexNormals();
  const basketball=court.sport==='basketball';
  const surface = new THREE.Mesh(floor, basketball?(reusePaint || basketballPaint(court,detail)):assets.soccer);
  surface.name=basketball?'Playground paint':'Soccer field';
  surface.receiveShadow = true; group.add(surface);

  const boxes = [], bodies = [];
  let playground;
  const deck = (u, v) => floorAt(...world(u, v)) ?? ground(u, v);
  const bar = (u, y, v, a, b, c, color) => boxes.push({ u, y, v, a, b, c, color });
  const upright = (u, v, h, thickness, color) => {
    const base = deck(u, v), [px, pz] = world(u, v);
    bar(u, base + h / 2, v, thickness, h, thickness, color);
    bodies.push({ id: 'court-post:' + px + ',' + pz, x: px, z: pz, y: base, radius: thickness * .65, height: h, fixed: true });
  };
  if (basketball) {
    playground=fitPlayground(court,targets,group,deck,world,bodies,bar,assets.hardware??=createCourtHardware());
  } else {
    for (const sign of [-1, 1]) {
      const end = sign * targets.end, white = '#ecebe0';
      const half = targets.goalWidth, top = deck(end, 0) + targets.goalHeight;
      const back = sign * Math.min(length * .495, Math.abs(end) + 1.6);
      const spot=end-sign*targets.penaltySpot;
      bar(spot,deck(spot,0)+.018,0,.15,.014,.15,white);
      for (const side of [-half, half]) {
        upright(end, side, top - deck(end, side), .10, white);
        bar((end + back) / 2, top, side, Math.abs(back - end), .055, .055, white);
      }
      bar(end, top, 0, .10, .10, half * 2, white);
      const base = deck(back, 0), h = top - base;
      for (let i = 0; i <= 16; i++)
        bar(back, base + h / 2, half * (i / 8 - 1), .018, h, .018, white);
      for (let i = 0; i <= 6; i++) bar(back, base + i * h / 6, 0, .018, .018, half * 2, white);
    }
    const bench = soccerBench(court), y = deck(bench.u, bench.v);
    for (const offset of [-.16, -.05, .06, .17])
      bar(bench.u, y + bench.height - .021, bench.v + offset, 2.1, .042, .096, '#626960');
    for (const offset of [.61, .75, .89])
      bar(bench.u, y + offset, bench.v + .203, 2.1, .095, .045, '#626960');
    for (const offset of [-.82, .82]) {
      bar(bench.u + offset, y + .215, bench.v, .047, .43, .36, '#394340');
      bar(bench.u + offset, y + .69, bench.v + .221, .046, .47, .043, '#394340');
    }
    for (const offset of [-.82, -.41, 0, .41, .82]) {
      const [px, pz] = world(bench.u + offset, bench.v);
      bodies.push({ id: 'court-bench:' + px + ',' + pz, x: px, z: pz, y, radius: .23, height: .94, fixed: true });
    }
  }
  const transform = new THREE.Object3D(), tone = new THREE.Color();
  if(boxes.length) {
    const mesh = new THREE.InstancedMesh(assets.box, assets.metal, boxes.length);
    boxes.forEach(({ u, y, v, a, b, c, color }, i) => {
      transform.position.set(u, y, v); transform.scale.set(a, b, c); transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix); mesh.setColorAt(i, tone.set(color));
    });
    group.add(mesh);
  }
  function freePaint(){
    if(!basketball)return;
    surface.material.map.dispose();surface.material.dispose();
  }
  return { group, bodies, floorAt, turfAt, scoringNet:playground?.scoringNet, netTime:0,
    setDetail(distance){
      if(!basketball || (detail?distance<125:distance>92))return;
      detail=!detail;freePaint();
      surface.material=basketballPaint(court,detail);
    },
    dispose(changingTerrain=false) {
      if(!changingTerrain)freePaint();
      playground?.dispose();
      floor.dispose();
      for (const child of group.children) if (child.isInstancedMesh) child.dispose();
      group.removeFromParent();
      if(basketball && changingTerrain)return {detail,material:surface.material};
    }
  };
}

export function createSportsCourts(courts, { scene, heightAt, physics, sound = () => {} }) {
  const active = new Map(), courtIds = new Map(courts.map((court, id) => [court, id])), actors = [];
  let assets, practiceAssets, hoopAssets, lastX = Infinity, lastZ = Infinity, revision;
  function remove(court, view) {
    view.life?.ball.removeFromParent();
    view.dispose(); physics.replace('court:' + court.x + ',' + court.z, []); active.delete(court);
  }
  function mount(court, view) {
    scene.add(view.group);
    physics.replace('court:' + court.x + ',' + court.z, view.bodies);
  }
  return {
    actors,courts,
    swish(id){const view=active.get(courts[id]);if(view?.scoringNet)view.netTime=.48;},
    floorAt(id, x, z) { return active.get(courts[id])?.floorAt(x, z) ?? heightAt(x, z) + .06; },
    turfAt(id, x, z) { return active.get(courts[id])?.turfAt(x, z) ?? null; },
    surfaceAt(x,z){
      for(const [court,view] of active){
        if(Math.abs(court.x-x)+Math.abs(court.z-z)>court.length+court.width)continue;
        const elevation=view.floorAt(x,z);
        if(elevation!==null)return {elevation,kind:court.sport==='basketball'?'basketball-court':'soccer-field',normal:{x:0,y:1,z:0}};
      }
      return null;
    },
    soccerSurfaceAt(x, z) {
      for (const [court, view] of active) {
        if (court.sport !== 'soccer' || Math.hypot(x - court.x, z - court.z) > Math.hypot(court.length, court.width) / 2) continue;
        const elevation = view.floorAt(x, z);
        if (elevation !== null) return {elevation, kind:'soccer-field', normal:{x:0,y:1,z:0}};
      }
      return null;
    },
    update(focus, visible, terrainRevision) {
      if (!visible && !active.size) { lastX = Infinity; return; }
      if (visible && terrainRevision === revision && Math.hypot(focus.x - lastX, focus.z - lastZ) < 24) return;
      for (const [court, view] of active) {
        const distance=Math.hypot(court.x-focus.x,court.z-focus.z);
        if (!visible || distance > 320) remove(court, view);
        else if (revision !== terrainRevision) {
          // Street elevation can change repeatedly as a block streams in.
          // The court artwork and texel density survive those revisions.
          view.setDetail(distance);
          const paint=view.dispose(true);
          Object.assign(view,buildCourt(court,heightAt,assets,paint?.detail,paint?.material));
          mount(court, view);
          view.life?.refreshTerrain?.();
        }else view.setDetail(distance);
      }
      revision = terrainRevision; lastX = visible ? focus.x : Infinity; lastZ = focus.z;
      if (!visible) return;
      for (const court of courts) {
        if (active.has(court) || Math.hypot(court.x - focus.x, court.z - focus.z) > 290) continue;
        assets ||= {soccer:soccerMaterial(),box:new THREE.BoxGeometry(),metal:new THREE.MeshLambertMaterial()};
        const view = buildCourt(court, heightAt, assets, Math.hypot(court.x-focus.x,court.z-focus.z)<105);
        active.set(court, view);mount(court, view);
      }
    },
    updateLife(focus, dt, visible, matchCourt = null, previous = null, injured = () => false, matchState = null, watching = null) {
      actors.length = 0;
      const nearby = [];
      for (const [court, view] of active) {
        if(view.netTime>0){
          view.netTime=Math.max(0,view.netTime-dt);
          const elapsed=.48-view.netTime;
          view.scoringNet.scale.y=1+.52*Math.sin(elapsed*26)*Math.exp(-elapsed*6)*(view.netTime/.48);
        }
        const basketball=court.sport==='basketball';
        const distance = basketball
          ? Math.hypot(focus.x-court.x,focus.z-court.z)-court.width*.5
          : Math.hypot(focus.x - court.x, focus.z - court.z) - Math.hypot(court.length, court.width) / 2;
        if (distance > 115 && view.life) { view.life.ball.removeFromParent(); view.life = null; }
        if (view.life) view.life.ball.visible = false;
        if (visible && distance < (view.life ? 105 : 82))
          nearby.push({court,view,distance:courtIds.get(court)===(matchCourt??watching?.id)?-Infinity:distance});
      }
      nearby.sort((a, b) => a.distance - b.distance);
      for (const {court, view} of nearby.slice(0, 2)) {
        if(court.sport==='basketball'){
          if(!view.life){
            hoopAssets??=warmupAssets();
            const floor=(x,z)=>view.floorAt(x,z)??heightAt(x,z);
            view.life=createBasketballLife(court,hoopAssets,floor,sound,()=>{view.netTime=.48;});
            scene.add(view.life.ball);
          }
          const id=courtIds.get(court);
          view.life.update(dt,id===matchCourt?matchState:null,injured,id===watching?.id?watching:null);
          actors.push(...view.life.actors);
          continue;
        }
        if (!view.life) {
          practiceAssets ||= soccerPracticeAssets();
          const fieldHeight = (x, z) => view.floorAt(x, z) ?? heightAt(x, z) + .06;
          view.life = createSoccerFieldLife(court, focus, practiceAssets, fieldHeight, sound);
          scene.add(view.life.ball);
        }
        if (courtIds.get(court) === matchCourt) {
          actors.push(...view.life.sitters);
          continue;
        }
        view.life.ball.visible = true;
        if(view.life.actors.some(injured)){
          for(const athlete of view.life.actors)if(!athlete.sitting){
            athlete.clip='idle';athlete.from=null;athlete.fade=0;athlete.soccerGrip=null;
            athlete.time=(athlete.time || 0)+dt;
          }
        }else view.life.update(dt, focus, previous);
        actors.push(...view.life.actors);
      }
    },
    dispose() {
      for (const [court, view] of active) remove(court, view);
      if (assets) for (const asset of Object.values(assets)) { asset.map?.dispose(); asset.dispose(); }
      for(const kit of [practiceAssets,hoopAssets])if(kit){
        kit.geometry.dispose();kit.material.map.dispose();kit.material.dispose();
      }
      actors.length = 0;
    },
  };
}
