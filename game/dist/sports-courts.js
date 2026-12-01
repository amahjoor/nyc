import * as THREE from './vendor/three.module.min.js';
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

// Paint in reference metres. The same markings stretch to each measured footprint.
function surfaceMaterial(basketball) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const length = basketball ? 30 : 105, width = basketball ? 16 : 68;
  ctx.scale(canvas.width / length, canvas.height / width);
  ctx.translate(length / 2, width / 2);
  ctx.fillStyle = basketball ? '#52726f' : '#538050';
  ctx.fillRect(-length / 2, -width / 2, length, width);
  if (!basketball) {
    ctx.fillStyle = '#598656';
    for (let x = -length / 2; x < length / 2; x += length / 5)
      ctx.fillRect(x, -width / 2, length / 10, width);
  }
  const end = length * .47, side = width * .46;
  ctx.strokeStyle = '#f3eee1'; ctx.lineWidth = basketball ? .10 : .18;
  ctx.strokeRect(-end, -side, 2 * end, 2 * side);
  ctx.beginPath(); ctx.moveTo(0, -side); ctx.lineTo(0, side); ctx.stroke();
  const arc = (x, y, r, start, stop) => {
    ctx.beginPath(); ctx.arc(x, y, r, start, stop); ctx.stroke();
  };
  arc(0, 0, basketball ? 1.8 : 9.15, 0, Math.PI * 2);
  for (let i = 0; i < 2; i++) {
    ctx.save(); ctx.scale(i ? -1 : 1, 1);
    if (basketball) {
      ctx.fillStyle = '#a46850';
      ctx.fillRect(-end, -2.35, 5.8, 4.7);
      ctx.strokeRect(-end, -2.35, 5.8, 4.7);
      arc(-end + 5.8, 0, 1.8, -Math.PI / 2, Math.PI / 2);
      arc(-end + 1.1, 0, 6.25, -Math.PI / 2, Math.PI / 2);
      for (const sign of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(-end, sign * 6.25); ctx.lineTo(-end + 1.1, sign * 6.25); ctx.stroke();
      }
    } else {
      ctx.strokeRect(-end, -20, 16.5, 40); ctx.strokeRect(-end, -9, 5.5, 18);
      arc(-end + 11, 0, 9.15, -.92, .92);
    }
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

function basketballNet(){
  const points=[];
  const knot=(row,n)=>{
    const angle=(n+(row%2)*.5)*Math.PI/6,radius=.218-row*.022;
    return [Math.cos(angle)*radius,-row*.104,Math.sin(angle)*radius];
  };
  for(let row=0;row<4;row++)for(let n=0;n<12;n++){
    const top=knot(row,n);
    points.push(...top,...knot(row+1,n),...top,...knot(row+1,n+(row%2?1:-1)));
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  return geometry;
}
function buildCourt(court, heightAt, assets) {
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
  const surface = new THREE.Mesh(floor, assets[court.sport]);
  surface.receiveShadow = true; group.add(surface);

  const boxes = [], hoops = [], bodies = [];
  let scoringNet=null;
  const deck = (u, v) => floorAt(...world(u, v)) ?? ground(u, v);
  const bar = (u, y, v, a, b, c, color) => boxes.push({ u, y, v, a, b, c, color });
  const upright = (u, v, h, thickness, color) => {
    const base = deck(u, v), [px, pz] = world(u, v);
    bar(u, base + h / 2, v, thickness, h, thickness, color);
    bodies.push({ id: 'court-post:' + px + ',' + pz, x: px, z: pz, y: base, radius: thickness * .65, height: h, fixed: true });
  };
  for (const sign of [-1, 1]) {
    const end = sign * targets.end, white = '#ecebe0';
    if (court.sport === 'basketball') {
      const post = sign * length * .49, board = end - sign * .45, rim = sign * targets.hoop, y = deck(rim, 0);
      upright(post, 0, 3.5, .13, '#64706e');
      bar((board + post) / 2, y + 3.38, 0, Math.abs(board - post), .1, .13, '#65706d');
      bar(board, y + 3.48, 0, .08, 1.02, 1.77, white);
      const face = board - sign * .05;
      for (const side of [-1, 1]) {
        bar(face, y + 3.27, side * .29, .015, .43, .035, '#ac5034');
        bar(face, y + 3.27 + side * .20, 0, .015, .035, .61, '#ac5034');
      }
      hoops.push({ u: rim, y: y + 3.05, v: 0, a: 1, b: 1, c: 1, color: '#ce552e' });
      const net=new THREE.LineSegments(assets.net,assets.cord);
      net.name='Basketball net';net.position.set(rim,y+3.05,0);group.add(net);
      if(sign===1)scoringNet=net;
    } else {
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
  }
  if (court.sport === 'soccer') {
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
  for (const [items, geometry] of [[boxes, assets.box], [hoops, assets.rim]]) {
    if (!items.length) continue;
    const mesh = new THREE.InstancedMesh(geometry, assets.metal, items.length);
    items.forEach(({ u, y, v, a, b, c, color }, i) => {
      transform.position.set(u, y, v); transform.scale.set(a, b, c); transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix); mesh.setColorAt(i, tone.set(color));
    });
    group.add(mesh);
  }
  return { group, bodies, floorAt, turfAt, scoringNet, netTime:0, dispose() {
    floor.dispose();
    for (const child of group.children) if (child.isInstancedMesh) child.dispose();
    group.removeFromParent();
  } };
}

export function createSportsCourts(courts, { scene, heightAt, physics, sound = () => {} }) {
  const active = new Map(), courtIds = new Map(courts.map((court, id) => [court, id])), actors = [];
  let assets, practiceAssets, lastX = Infinity, lastZ = Infinity, revision;
  function remove(court, view) {
    view.life?.ball.removeFromParent();
    view.dispose(); physics.replace('court:' + court.x + ',' + court.z, []); active.delete(court);
  }
  function mount(court, view) {
    scene.add(view.group);
    physics.replace('court:' + court.x + ',' + court.z, view.bodies);
  }
  return {
    actors,
    swish(id){const view=active.get(courts[id]);if(view?.scoringNet)view.netTime=.48;},
    floorAt(id, x, z) { return active.get(courts[id])?.floorAt(x, z) ?? heightAt(x, z) + .06; },
    turfAt(id, x, z) { return active.get(courts[id])?.turfAt(x, z) ?? null; },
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
        if (!visible || Math.hypot(court.x - focus.x, court.z - focus.z) > 320) remove(court, view);
        else if (revision !== terrainRevision) {
          view.dispose();
          Object.assign(view, buildCourt(court, heightAt, assets));
          mount(court, view);
          view.life?.refreshTerrain();
        }
      }
      revision = terrainRevision; lastX = visible ? focus.x : Infinity; lastZ = focus.z;
      if (!visible) return;
      for (const court of courts) {
        if (active.has(court) || Math.hypot(court.x - focus.x, court.z - focus.z) > 290) continue;
        assets ||= { soccer: surfaceMaterial(false), basketball: surfaceMaterial(true),
          box: new THREE.BoxGeometry(), rim: new THREE.TorusGeometry(.225, .021, 6, 24).rotateX(Math.PI / 2),
          net:basketballNet(),cord:new THREE.LineBasicMaterial({color:0xf3eee1}),metal: new THREE.MeshLambertMaterial() };
        const view = buildCourt(court, heightAt, assets);
        active.set(court, view);mount(court, view);
      }
    },
    updateLife(focus, dt, visible, matchCourt = null, previous = null, injured = () => false) {
      actors.length = 0;
      const nearby = [];
      for (const [court, view] of active) {
        if(view.netTime>0){
          view.netTime=Math.max(0,view.netTime-dt);
          const elapsed=.48-view.netTime;
          view.scoringNet.scale.y=1+.52*Math.sin(elapsed*26)*Math.exp(-elapsed*6)*(view.netTime/.48);
        }
        if (court.sport !== 'soccer') continue;
        const distance = Math.hypot(focus.x - court.x, focus.z - court.z) - Math.hypot(court.length, court.width) / 2;
        if (distance > 115 && view.life) { view.life.ball.removeFromParent(); view.life = null; }
        if (view.life) view.life.ball.visible = false;
        if (visible && distance < (view.life ? 105 : 82))
          nearby.push({court, view, distance});
      }
      nearby.sort((a, b) => a.distance - b.distance);
      for (const {court, view} of nearby.slice(0, 2)) {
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
      if (practiceAssets) {
        practiceAssets.geometry.dispose(); practiceAssets.material.map.dispose(); practiceAssets.material.dispose();
      }
      actors.length = 0;
    },
  };
}
