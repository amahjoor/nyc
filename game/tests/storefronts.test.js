import test from 'node:test';
import { behindPartition,cornerFront,roomPoint } from '../dist/room.js';
import { DISPLAYS } from '../dist/window-display.js';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import { shared, NYC_COMMON_GLSL } from '../dist/gfx-common.js';
import { FACADE_FRAGMENT_PARS, FACADE_FRAGMENT, ATLAS_CELL_HEIGHT } from '../dist/facade.js';
import { shopWorkshop,prepareFurnishings } from '../dist/shop-prep.js';
import { planRoom } from '../dist/interiors.js';
import { chainSign } from '../dist/chain-signs.js';
import { brandNames, indexFootprints, solveFrontages, KIND, signFor, unpackPlace } from '../dist/places.js';
import { drawLogo, LOGO_TRIM, createStorefronts, rasterFronts, drawSign, MAP_SPAN, TABLE_ROWS, ATLAS, signTexture } from '../dist/storefronts.js';

test('a new shop uploads only its changed scanlines and keeps the surrounding lettering',()=>{
  const canvas={width:8,height:6},ctx={canvas,
    getImageData:(x,y,w,h)=>({data:Uint8Array.from({length:w*h*4},(_,i)=>10*y+x+i)})};
  const {texture,paint}=signTexture(canvas,ctx);
  paint(0,0,2,1);
  assert.deepEqual(texture.updateRanges,[]);
  texture.onUpdate();
  paint(2,1,3,2);
  assert.deepEqual(texture.updateRanges,[{start:136,count:12},{start:104,count:12}]);
  assert.equal(texture.image.data[136],12);
  assert.equal(texture.image.data[115],35);
  assert.equal(texture.image.data[116],0);
  assert.equal(texture.image.data[161],1);
  assert.equal(texture.flipY,false);assert.ok(texture.generateMipmaps);
  texture.dispose();
});

// A canvas that records the lettering drawn on it.
function canvas() {
  const drawn = [], cleared = [];
  const context = new Proxy({ measureText: text => ({ width: text.length * 30 }), fillText: (text, x, y) => drawn.push({ text, x, y, font: context.font }), clearRect: (...rect) => cleared.push(rect) },
    { get: (target, key) => key in target ? target[key] : () => {}, set: (target, key, value) => { target[key] = value; return true; } });
  return { width: 0, height: 0, getContext: () => context, drawn, cleared };
}
const place = (id, kind, extra = {}) => ({ id, kind, group: KIND[kind].group, name: id.toUpperCase(), x: 0, z: 0, bin: 0, area: 0, grade: '', ...extra });
// A front on a wall along z = 0 that faces +z, its middle at x.
const front = (id, kind, x, extra = {}) => ({ place: place(id, kind, extra), x, z: 0, tx: 1, tz: 0, nx: 0, nz: 1, width: 7, ...extra.front });
const rowAt = (data, originX, originZ, x, z) => { const o = (Math.floor(z - originZ) * MAP_SPAN + Math.floor(x - originX)) * 2; return data[o] + 256 * data[o + 1]; };

test('fitted Mercer signs survive closing, shutters obstruct only closed shops and the atlas takes over at a distance',()=>{
  for(const tx of [-1,1]){
    const scene=new THREE.Scene();
    const f=front('east','coffee',0,{fictional:true,storeSign:{background:'#182527',lettering:'#f8edcc',tagline:'ESPRESSO'},front:{tx,skew:.42}});
    const store=createStorefronts({scene,createCanvas:canvas,roomFor:front=>planRoom(front),floorFor:()=>.1,groundAt:()=>.05});
    const fronts=[f], tick=(time,x=0)=>store.update(fronts,{x,z:0},time,true);
    const fascia=()=>scene.getObjectByName('Shopfront · EAST');
    const hits=(x,y)=>{
      scene.updateMatrixWorld(true);
      return new THREE.Raycaster(new THREE.Vector3(x,y+.1,2),new THREE.Vector3(0,0,-1)).intersectObject(fascia()).length;
    };
    tick(12);
    assert.equal(store.textures.table.image.data[27],-1);
    assert.equal(hits(0,1.6),0);
    assert.equal(hits(-2.6,1.6),0);
    assert.ok(hits(-1.99,1.6)>0,'the mullion matches the glass divider');
    assert.ok(hits(0,3.62)>0);
    const shape=fascia().geometry;
    assert.ok(shape.index.count<18000);
    let releases=0;
    shape.addEventListener('dispose',()=>releases++);
    tick(23);
    assert.equal(releases,1);
    assert.equal([...store.rooms].length,0);
    assert.ok(hits(0,1.6)>0);
    assert.equal(store.textures.table.image.data[27],-1);
    tick(13);
    assert.equal(hits(0,1.6),0);
    tick(13,82);
    assert.equal(fascia(),undefined);
    assert.equal(store.textures.table.image.data[27],0);
    store.dispose();
    assert.equal(scene.children.length,0);
  }
});

test('a person at the far end of a glazed return sees the detailed room even on a busy block',()=>{
  for(const side of [-1,1]){
    const scene=new THREE.Scene();
    const f=front('gelato','icecream',0,{front:{skew:.32*side,returns:[{side,length:12}]}});
    const p={x:side*8.3,z:-11.9};
    const line=Array.from({length:15},(_,i)=>front('next'+i,'coffee',p.x+side*(4+i/2),{front:{z:p.z}}));
    const fronts=[...line,f];
    const store=createStorefronts({scene,createCanvas:canvas,roomFor:f=>planRoom(f),floorFor:()=>0});
    store.update(fronts,p,15,true);
    const view=store.get('gelato');
    assert.ok(view?.detail,'visible stock has priority over closer doors');
    assert.equal(store.fronts[0],f);
    store.update(fronts,{...p,z:-18},15,true);
    assert.equal(view.detail,true);
    store.update(fronts,{...p,z:-27},15,true);
    assert.equal(view.detail,false,'the wall ends at the back of the shop');
    store.dispose();
  }
});

test('the map gives each front its stretch of wall, and the nearer front wins where two meet', () => {
  const data = new Uint8Array(MAP_SPAN * MAP_SPAN * 2), nearest = new Float32Array(MAP_SPAN * MAP_SPAN), origin = -256;
  const fronts = [front('a', 'bodega', 0), front('b', 'pizza', 5), front('c', 'supermarket', 60, { front: { width: 20 } }), { ...front('d', 'coffee', -40), tx: 0, tz: 1, nx: 1, nz: 0, x: -40, z: 30 }];
  rasterFronts(fronts, origin, origin, data, nearest);
  const at = (x, z) => rowAt(data, origin, origin, x, z);
  // On the wall line and a step either side of it; not out in the street or deep in the building.
  assert.deepEqual([at(-2, 0.4), at(-2, -1.2), at(-2, 1.2), at(-2, 2.6), at(-2, -2.6)], [1, 1, 1, 0, 0]);
  // Each front runs half its width either way: 7 m for a shop, 20 m for the supermarket.
  assert.deepEqual([at(-3.2, 0), at(-4.8, 0), at(51.2, 0), at(69.4, 0), at(71.6, 0)], [1, 0, 3, 3, 0]);
  // Two fronts five metres apart split the wall between them.
  assert.deepEqual([at(1.9, 0), at(3.1, 0), at(8.2, 0)], [1, 2, 2]);
  // A front on a wall that runs the other way.
  assert.deepEqual([at(-40, 28), at(-40, 33.2), at(-40, 34.8), at(-37, 30)], [4, 4, 0, 0]);
  // Rows beyond the table are not written; fronts off the map are ignored.
  rasterFronts([front('far', 'bodega', 5000)], origin, origin, data, nearest);
  assert.ok(data.every(value => value === 0));
  const many = Array.from({ length: TABLE_ROWS + 5 }, (_, i) => front(`m${i}`, 'bodega', -250 + (i % 60) * 8, { front: { z: -250 + Math.floor(i / 60) * 8 } }));
  rasterFronts(many, origin, origin, data, nearest);
  let top = 0; for (let i = 0; i < data.length; i += 2) top = Math.max(top, data[i] + 256 * data[i + 1]);
  assert.equal(top, TABLE_ROWS - 1);
});

test('a sign is lettered with the name, and what else it says underneath', () => {
  const surface = canvas(), context = surface.getContext();
  drawSign(context, { name: 'RAYS SUPER DELI', tagline: 'GROCERY  ATM  LOTTO' }, 640, 80, 640, 80);
  assert.deepEqual(surface.cleared, [[640, 80, 640, 80]]);
  assert.deepEqual(surface.drawn.map(item => item.text), ['RAYS SUPER DELI', 'GROCERY  ATM  LOTTO']);
  assert.ok(surface.drawn.every(item => item.x === 960 && item.y > 80 && item.y < 160), 'centred in its cell');
  assert.ok(surface.drawn[0].y < surface.drawn[1].y && parseInt(surface.drawn[0].font.match(/(\d+)px/)[1]) > parseInt(surface.drawn[1].font.match(/(\d+)px/)[1]));
  // A long name is set smaller until it fits the cell.
  const long = canvas();
  drawSign(long.getContext(), { name: 'THE EXTRAORDINARILY LONG NAME OF A SHOP', tagline: '' }, 0, 0, 640, 80);
  const size = parseInt(long.drawn[0].font.match(/(\d+)px/)[1]);
  assert.ok(size < 68 * .9 && size * 39 * 30 / 68 <= 640, `${size}px`);
});

test('the three textures follow the fronts, the player and the hour', () => {
  const surface = canvas(), store = createStorefronts({ createCanvas: () => surface });
  assert.equal(shared.uNycPlaceMap.value, store.textures.map); assert.equal(shared.uNycPlaceTable.value, store.textures.table); assert.equal(shared.uNycPlaceAtlas.value, store.textures.atlas);
  assert.equal(shared.uNycPlaceRect.value.w, 0, 'nothing is looked up until there is something to find');
  assert.deepEqual(surface.drawn.slice(0, 4).map(item => item.text), ['A', 'B', 'C', 'OPEN'], 'the first cell holds the grade letters and OPEN');
  assert.deepEqual(surface.drawn.slice(4).map(item => item.text), DISPLAYS.map(mark => mark[0]), 'draw the permanent display marks once');
  assert.equal(ATLAS.width - ATLAS.columns * ATLAS.cellWidth, 2 * 64);
  assert.equal(ATLAS.height / 512 * 2, DISPLAYS.length);
  assert.deepEqual([surface.width, surface.height, ATLAS.cellHeight, ATLAS.cellWidth], [2048, 4096, ATLAS_CELL_HEIGHT, 8 * ATLAS_CELL_HEIGHT]);
  const fronts = [front('nails', 'nails', 40), front('cafe', 'american', 3, { grade: 'B' }), front('barber', 'barber', -20), front('pub', 'pub', 120), front('beyond', 'bodega', 400)];
  store.update(fronts, { x: 0.4, z: 0 }, 13);
  assert.deepEqual(store.counts, { fronts: 4, lettered: 4 }, 'a front beyond the map is left out');
  assert.deepEqual(store.fronts.map(item => item.place.id), ['cafe', 'barber', 'nails', 'pub'], 'nearest first');
  const rect = shared.uNycPlaceRect.value, table = store.textures.table.image.data, map = store.textures.map.image.data;
  assert.deepEqual([rect.x, rect.y, rect.z, rect.w], [-256, -256, 1 / MAP_SPAN, 1]);
  assert.equal(rowAt(map, rect.x, rect.y, 3, 0.5), 1); assert.equal(rowAt(map, rect.x, rect.y, -20, 0.5), 2); assert.equal(rowAt(map, rect.x, rect.y, 200, 0.5), 0);
  const stride = 4 * store.textures.table.image.width;
  const row = n => Array.from(table.slice(n * stride, (n + 1) * stride));
  // Row 1, the cafe: sign colours, open at lunch, grade B, lettering in a cell of its own, where its middle is and its trim.
  const cafe = row(1);
  assert.ok(cafe.slice(0, 3).every(c => c >= 0 && c <= 1) && cafe.slice(4, 7).every(c => c >= 0 && c <= 1) && cafe.slice(0, 3).join() !== cafe.slice(4, 7).join());
  assert.deepEqual([cafe[3], cafe[7], cafe[12], cafe[13], cafe[14], cafe[15]], [1, 2, 3, 0, 3.5, 0]);
  assert.ok(cafe[10] > 0 && Math.abs(cafe[10] - ATLAS.cellWidth / ATLAS.width) < 1e-6 && Math.abs(cafe[11] - ATLAS.cellHeight / ATLAS.height) < 1e-6);
  assert.deepEqual([row(2)[15], row(4)[15], row(3)[15]], [1, 2, 0], 'a pole for the barber, neon for the pub');
  assert.deepEqual(row(0), new Array(stride).fill(0), 'row 0 is nobody');
  const cells = [1, 2, 3, 4].map(n => row(n).slice(8, 10).join());
  assert.equal(new Set(cells).size, 4, 'every sign has its own lettering');
  assert.ok(surface.drawn.some(item => item.text === 'CAFE') && surface.drawn.some(item => item.text === 'HAIRCUTS  SHAVES  FADES'));
  // Nothing is redone while the player stands still; who is open follows the clock.
  const letters = surface.drawn.length, version = store.textures.map.version;
  store.update(fronts, { x: 3, z: 2 }, 13.1);
  assert.equal(surface.drawn.length, letters); assert.equal(store.textures.map.version, version);
  store.update(fronts, { x: 3, z: 2 }, 22);
  assert.deepEqual([row(1)[3], row(2)[3], row(3)[3], row(4)[3]], [1, 0, 0, 1], 'at ten at night the cafe and the pub are open, the barber and the nail salon shut');
  // Walking on redraws the map about the player; a sign already lettered keeps its cell and is not drawn again.
  store.update(fronts, { x: 30, z: 0 }, 22);
  assert.ok(store.textures.map.version > version); assert.equal(shared.uNycPlaceRect.value.x, -226);
  assert.equal(surface.drawn.length, letters, 'the same four signs');
  assert.deepEqual(store.fronts.map(item => item.place.id), ['nails', 'cafe', 'barber', 'pub']);
  assert.equal([1, 2, 3, 4].map(n => row(n).slice(8, 10).join()).sort().join('|'), [...cells].sort().join('|'));
  // A new list of fronts: new signs are lettered into free cells.
  store.update([...fronts.slice(0, 2), front('deli', 'bodega', 35)], { x: 30, z: 0 }, 22);
  assert.ok(surface.drawn.length > letters && surface.drawn.some(item => item.text === 'DELI'));
  assert.deepEqual(store.counts, { fronts: 3, lettered: 3 });
  store.update([], { x: 30, z: 0 }, 22);
  assert.equal(shared.uNycPlaceRect.value.w, 0);
  store.dispose();
  assert.equal(shared.uNycPlaceMap.value, null);
});

test('only a loaded, open, enterable room opens panes on its own wall', () => {
  const scene = new THREE.Scene();
  let floor = 2;
  const store = createStorefronts({ scene, createCanvas: canvas, roomFor: front => planRoom(front, () => front.place.id !== 'shallow'), floorFor: () => floor });
  const fronts = [front('deli', 'bodega', 0), front('bank', 'bank', 10), front('shallow', 'coffee', 20), front('garage', 'repair', 30), front('far', 'bodega', 130)];
  const tick = (hours, revision = 0, focus = fronts[0]) => store.update(fronts, focus, hours, true, revision);
  const pane = row => Array.from(store.textures.table.image.data.slice(row * 20 + 16, row * 20 + 20));
  tick(12);
  assert.deepEqual(pane(1), [0, 1, 2, 3.5]); assert.equal(pane(2)[3], 0);
  const deli = scene.children[0];
  tick(12);
  assert.deepEqual(pane(2), [0, 1, 2, 3.5]); assert.equal(scene.children.length, 2);
  assert.ok(scene.children.every(group => group.children[0].isMesh && group.userData.door));
  assert.ok([3, 4, 5].every(row => pane(row)[3] === 0));
  floor = 3; tick(23, 1);
  assert.deepEqual(scene.children, [deli]); assert.equal(deli.position.y, 3);
  assert.equal(pane(1)[2], 3); assert.equal(pane(2)[3], 0, 'the bank closes');
  tick(23, 1, fronts[4]);
  assert.equal(deli.parent, null); assert.equal(scene.children[0].name, 'Through the windows of FAR');
  store.dispose(); assert.equal(scene.children.length, 0);
});

test('more fronts than there is lettering for: the nearest are lettered, the rest keep their colours', () => {
  const surface = canvas(), store = createStorefronts({ createCanvas: () => surface });
  const fronts = Array.from({ length: 200 }, (_, i) => front(`shop ${i}`, 'bodega', i * 2 - 200));
  store.update(fronts, { x: 0, z: 0 }, 12);
  const lettering = ATLAS.columns * ATLAS.rows - 1, table = store.textures.table.image.data;
  assert.deepEqual(store.counts, { fronts: 200, lettered: lettering });
  const stride = 4 * store.textures.table.image.width;
  for (let n = 1; n <= 200; n++) { assert.ok(table[n * stride] + table[n * stride + 1] + table[n * stride + 2] > 0, 'every front has its colours'); assert.equal(table[n * stride + 10] > 0, n <= lettering); }
  store.dispose();
});

test('the facade shader asks whose shop front it is drawing', () => {
  for (const name of ['uNycPlaceMap', 'uNycPlaceRect', 'uNycPlaceTable', 'uNycPlaceAtlas', 'uNycPlaceGlyphs']) { assert.ok(name in shared, name); assert.match(NYC_COMMON_GLSL, new RegExp(`uniform (?:highp )?(sampler2D|vec4) ${name};`)); }
  assert.match(FACADE_FRAGMENT, /nycFacadeWorld = cameraPosition \+ vNycFogRay;/);
  const start = FACADE_FRAGMENT_PARS.indexOf('// --- Street storey'), end = FACADE_FRAGMENT_PARS.indexOf('// --- Cornice or coping'), storey = FACADE_FRAGMENT_PARS.slice(start, end);
  assert.ok(start > 0 && end > start);
  assert.match(storey, /textureLod\( uNycPlaceMap, placeAt, 0\.0 \)/);
  assert.match(storey, /texelFetch\( uNycPlaceTable, ivec2\( 3, row \), 0 \)/);
  // Inside a branch the GPU has no screen-space derivatives to choose a mip level by: every lookup there names its own.
  assert.ok(!/texture2D\s*\(|texture\s*\(/.test(storey), 'no implicit-level texture lookups in the street storey');
  assert.match(storey, new RegExp(`pixel\\.y \\* ${ATLAS_CELL_HEIGHT}\\.0 / 0\\.36`));
  for (const word of ['flat', 'cast', 'patch', 'sample', 'filter', 'input', 'output', 'common', 'active', 'half', 'smooth', 'layout', 'centroid', 'partition', 'resource', 'precise', 'coherent', 'volatile', 'restrict', 'readonly', 'writeonly', 'shared', 'namespace', 'using', 'external', 'interface', 'long', 'short', 'double', 'fixed', 'unsigned', 'superp', 'template', 'this', 'packed', 'goto', 'union', 'enum', 'typedef', 'class', 'inline', 'noinline', 'public', 'static', 'extern', 'asm', 'sizeof', 'row_major'])
    assert.ok(!new RegExp(`\\b(?:float|vec[234]|int|bool)\\s+(?:[A-Za-z_]+\\s*(?:=[^;,]*)?,\\s*)*${word}\\b`).test(storey), `"${word}" is reserved`);
});

test('a chain whose logo has been fetched is signed with it, in its own colours; without it, by name', () => {
  const surface = canvas(), store = createStorefronts({ createCanvas: () => surface });
  const fronts = [front('STARBUCKS', 'coffee', -10), front('FANELLI CAFE', 'american', 10)];
  store.update(fronts, { x: 0, z: 0 }, 12);
  const table = store.textures.table.image.data, stride = 4 * store.textures.table.image.width;
  const trim = n => table[n * stride + 15], ground = n => [table[n * stride], table[n * stride + 1], table[n * stride + 2]].map(value => Math.round(value * 100) / 100);
  assert.ok(trim(1) < LOGO_TRIM && trim(2) < LOGO_TRIM, 'no logos on this machine: names');
  const greenGround = ground(1);
  // The logo arrives: the sign is drawn again as an image on its own ground, and the table says so.
  const drawn = []; surface.getContext('2d').drawImage = (...args) => drawn.push(args);
  store.setLogos(new Map([['starbucks', { image: { id: 'siren' }, width: 400, height: 400, background: '#ffffff' }]]));
  store.update(fronts, { x: 0, z: 0 }, 12);
  assert.ok(trim(1) >= LOGO_TRIM && trim(2) < LOGO_TRIM); assert.deepEqual(ground(1), [1, 1, 1]); assert.notDeepEqual(greenGround, [1, 1, 1]);
  assert.equal(drawn.length, 1); assert.equal(drawn[0][0].id, 'siren');
  // It keeps its shape, fits its cell and sits in the middle of it.
  const [, x, y, w, h] = drawn[0];
  assert.ok(Math.abs(w - h) < 1e-6 && h <= ATLAS.cellHeight * .84 + 1e-6 && w <= ATLAS.cellWidth * .9 + 1e-6 && x % ATLAS.cellWidth > 100 && Math.abs((x % ATLAS.cellWidth) + w / 2 - ATLAS.cellWidth / 2) < 1e-6);
  store.setLogos(null); store.update(fronts, { x: 0, z: 0 }, 12);
  assert.ok(trim(1) < LOGO_TRIM, 'and without it, the name again');
  store.dispose();
});

test('Bank of America and Chase have full-colour fascia signs before optional logos load', () => {
  const surface=canvas(), store=createStorefronts({createCanvas:()=>surface});
  store.update([front('Bank of America','bank',2),front('Chase Bank','bank',12),front('Neighborhood Bank','bank',22)],{x:0,z:0},12);
  const table=store.textures.table.image.data, stride=4*store.textures.table.image.width;
  assert.deepEqual([1,2,3].map(row=>table[row*stride+15]>=LOGO_TRIM),[true,true,false]);
  assert.ok(surface.drawn.some(item=>item.text==='Bank of America') && surface.drawn.some(item=>item.text==='CHASE'));
  store.dispose();
});

test('corner measurements meet the room on a skewed return at both ends', () => {
  for (const skew of [-.25, 0, .31]) for (const side of [-1, 1]) {
    const front = {x:17, z:-2, tx:.6, tz:.8, nx:.8, nz:-.6, width:14, skew};
    const ret = cornerFront(front, {side, length:6});
    assert.ok(Math.abs(ret.nx * ret.tx + ret.nz * ret.tz) < 1e-7);
    assert.ok(Math.abs(Math.hypot(ret.nx, ret.nz) - 1) < 1e-7);
    for (const end of [-1, 1]) {
      const [x, z] = roomPoint(front, side * 4.5, end === -1 ? 0 : 6);
      assert.ok(Math.hypot(x - ret.x - end * ret.tx * ret.width / 2, z - ret.z - end * ret.tz * ret.width / 2) < 1e-7);
    }
  }
});

test('two very close corner tenants keep both doors, with their fixtures and occupants on the correct side',()=>{
  const scene=new THREE.Scene(),store=createStorefronts({scene,createCanvas:canvas,roomFor:front=>planRoom(front),floorFor:()=>3});
  const front=(x,z,tx,tz,nx,nz,id)=>({x,z,tx,tz,nx,nz,width:7,place:{name:id,id,kind:'clothes',group:'shop',x,z}});
  const a=store.prepare(front(5,0,1,0,0,-1,'Spring'));
  const next=store.prepare(front(12,0,1,0,0,-1,'Next'));
  store.setActive(a);
  const b=store.prepare(front(0,5,0,1,-1,0,'Mercer'));
  const marked={x:2,z:5};
  b.actors.push(marked);
  assert.equal(a.group.visible,true);
  assert.equal(next.group.visible,true);
  assert.equal(b.group.visible,false);
  assert.equal(behindPartition(b,marked),true);
  assert.equal(behindPartition(b,{x:-1,z:5}),false);
  store.setActive(b);
  assert.equal(behindPartition(b,marked),false);
  assert.equal(b.group.visible,true);
  assert.equal(a.group.visible,false);
  store.setActive(null);
  assert.equal(a.group.visible,true);
  assert.equal(b.actors[0],marked);
  assert.equal(store.get('Mercer'),b);
  for(const view of [a,b,next])view.group.userData.dispose();
});

test('an open house without a hotel lobby masks intersecting shops and preserves their occupants on return',()=>{
  const scene=new THREE.Scene();
  const store=createStorefronts({scene,createCanvas:canvas,roomFor:front=>planRoom(front),floorFor:()=>3});
  const front=x=>({x,z:0,tx:1,tz:0,nx:0,nz:-1,width:5,place:{name:'Cafe',id:'Cafe'+x,kind:'coffee',group:'cafe',x,z:0}});
  const plan={...front(0),style:'residence',width:15,depth:12,ceiling:3.2};
  const home={plan,floor:3.1,privateRoom:true};
  const below=store.prepare(front(0)),person={x:0,z:2};
  below.actors.push(person);
  store.setActive(null,home);
  const corner=store.prepare(front(9)),next=store.prepare(front(13));
  assert.ok(behindPartition(below,person));
  assert.equal(behindPartition(below,{x:0,z:-1}),false,'people outside remain visible');
  assert.equal(corner.group.visible,false,'the outer bay lies beyond a standard shop width');
  assert.equal(next.group.visible,true);
  store.setActive(null,{...home,floor:6.3});
  assert.ok(corner.group.visible && below.group.visible,'a second floor leaves the shops below intact');
  store.setActive(null,home);
  store.setActive(null);
  assert.equal(behindPartition(below,person),false);
  assert.equal(store.get('Cafe0').actors[0],person);
  assert.ok(corner.group.visible && below.group.visible);
  for(const view of [below,corner,next])view.group.userData.dispose();
});

test('a corner carries one tenant and one room around both street faces', () => {
  const building = { id:'corner', polygon:[[0,0],[24,0],[24,18],[0,18]] };
  for (const polygon of [building.polygon, [...building.polygon].reverse(), [[0,0],[24,0],[29,18],[5,18]]]) {
    const footprints = indexFootprints([{...building, polygon}]);
    const [front] = solveFrontages([{kind:'coffee',group:'cafe',name:'Corner Coffee',id:'coffee',x:.2,z:.1}], footprints, (x,z)=>x<(polygon[3][0]===5?5*z/18:0) || z<0);
    assert.equal(front.returns.length, 1);
    const scene = new THREE.Scene(), store = createStorefronts({scene,createCanvas:canvas,roomFor:f=>planRoom(f,(x,z)=>footprints.at(x,z)),floorFor:()=>0});
    store.update([front],front,12);
    const view=store.get('coffee'), data=store.textures.table.image.data;
    assert.equal(scene.children.length,1);assert.ok(data[39]>0 && data[59]<0);
    const rect=shared.uNycPlaceRect.value;
    assert.equal(rowAt(store.textures.map.image.data,rect.x,rect.y,data[52],data[53]),2);
    assert.deepEqual([...data.slice(28,32)],[...data.slice(48,52)],'both signs use the same lettering');
    store.setActive(view);store.update([front],front,23);
    assert.strictEqual(store.get('coffee'),view,'closing time keeps an occupied shop in place');
    store.setActive(null);store.update([front],front,23);
    assert.strictEqual(store.closingDoor,view,'a closing door stays until the player clears the jamb');
    store.update([front],{x:front.x+front.nx*2,z:front.z+front.nz*2},23);
    assert.equal(store.get('coffee'),undefined);
    store.dispose();
  }
});

test('distant windows share one room around skew corners in either winding, through loading and closing',()=>{
  assert.match(NYC_COMMON_GLSL,/uniform highp sampler2D uNycPlaceTable/);
  for(const hand of [-1,1]){
    const returns=[{side:-1,length:5.33},{side:1,length:9.87}];
    const face=front('J.Crew','clothes',0,{front:{tx:hand,skew:.23,returns}});
    const store=createStorefronts({scene:new THREE.Scene(),createCanvas:canvas,roomFor:f=>planRoom(f),floorFor:()=>.25});
    try{
      const {data}=store.textures.table.image;
      for(const near of [false,true,false]){
        store.update([face],face,12,near);
        for(const row of [1,2,3]){
          const start=row*20,frame=data[start+15],isSide=row!==1;
          assert.equal(frame>>16,Math.ceil(9.87*16));
          assert.equal((frame>>6)&1023,isSide?1:2);
          assert.equal(!!(frame&32),isSide);
          assert.equal(!!(frame&16),hand<0);
          assert.equal(frame&15,0);
          if(near){
            assert.equal(data[start+18],.25);
            assert.equal(Math.sign(data[start+19]),isSide?-1:1);
          }else{
            assert.equal(data[start+18],44);
            assert.equal(data[start+19],0);
          }
          if(!isSide)continue;
          const [nx,nz]=data.slice(start+16,start+18);
          const skew=nz/(hand*nx);
          const {side,length}=returns[row-2];
          assert.ok(Math.abs(face.skew-skew)<1e-6);
          assert.equal(Math.sign(nx*hand),side);
          const [x,z]=roomPoint(face,side*face.width/2,length/2);
          assert.ok(Math.abs((x*hand+z*skew)/face.width-side*.5)<1e-6);
        }
      }
    }finally{store.dispose();}
  }
});

test('admission wins over a pending window, and travel drops completed fixtures from the previous block',()=>{
  const scene=new THREE.Scene(),sent=[];
  let stopped=0;
  const worker={postMessage:room=>sent.push(structuredClone(room)),terminate:()=>stopped++};
  const finish=i=>{
    const {result,transfer}=prepareFurnishings(sent[i]);
    worker.onmessage({data:structuredClone(result,{transfer})});
  };
  const store=createStorefronts({scene,createCanvas:canvas,roomFor:f=>planRoom(f),floorFor:()=>3,
    workshop:shopWorkshop(()=>worker)});
  const fronts=[front('coffee','coffee',1),front('barber','barber',12),front('book','books',202)];
  const tick=(x=0)=>store.update(fronts,{x,z:2},12);
  tick();
  assert.equal(sent.length,1);
  assert.equal(store.get('coffee'),undefined);
  assert.equal(store.textures.table.image.data[39],0,'keep the wall intact until its furniture exists');
  const direct=store.prepare(fronts[0]);
  assert.ok(direct.group.getObjectByName('Joinery, furniture and merchandise'));
  assert.ok(store.textures.table.image.data[39]>0);
  finish(0);
  tick();
  assert.equal(store.get('coffee'),direct);
  assert.equal(sent.length,2);
  tick(201);
  assert.equal(direct.group.parent,null);
  finish(1);
  tick(201);
  assert.equal(store.get('barber'),undefined);
  assert.equal(sent[2].place.id,'book');
  finish(2);
  tick(201);
  const book=store.get('book');
  assert.equal([...store.rooms].length,1);
  assert.ok(book.group.getObjectByName('Joinery, furniture and merchandise'));
  store.dispose();
  assert.equal(scene.children.length,0);
  assert.equal(stopped,1);
});

test('a mapped shop keeps its trade in the window before and after the full interior',()=>{
  const kinds=['coffee','books','barber','clothes','bakery','florist','shoes','bodega','pub','hotel'];
  const displays=[3,2,9,38,1,4,5,34,7,11];
  const fronts=kinds.map((kind,i)=>front('door'+i,kind,i*9));
  fronts[3].place.name='UNIQLO';
  const store=createStorefronts({scene:new THREE.Scene(),createCanvas:canvas,
    roomFor:f=>planRoom(f),floorFor:()=>-5.375});
  const table=store.textures.table.image.data;
  const sample=()=>kinds.map((_,i)=>table[20*(i+1)+18]);
  const update=show=>store.update(fronts,{x:0,z:2},13,show);
  try{
    update(false);
    assert.deepEqual(sample(),displays);
    const room=store.prepare(fronts[1]);
    assert.ok(room);
    assert.equal(table[58],room.floor);
    assert.ok(table[59]>0);
    update(true);
    update(false);
    assert.ok(!store.get('door1'));
    assert.equal(table[59],0);
    assert.deepEqual(sample(),displays);
  }finally{store.dispose();}
});

test('each chain has legible original paint, kept across branches in the public edition',()=>{
  const luminance=hex=>[.2126,.7152,.0722].reduce((sum,w,i)=>{
    const c=parseInt(hex.slice(1+i*2,3+i*2),16)/255;
    return sum+w*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  },0);
  for(const [key,name] of brandNames()){
    const paint=chainSign('Sample lettering',key,'');
    assert.ok(paint?.wordmark,key);
    const ratio=(luminance(paint.background)+.05)/(luminance(paint.lettering)+.05);
    assert.ok(Math.max(ratio,1/ratio)>=4.5,name);
  }
  const shop=(name,x,usePuns)=>signFor(unpackPlace([x,6200,KIND.donuts.index,name],'c'+x,usePuns));
  const a=shop('Dunkin',5500,true),b=shop('DUNKIN DONUTS',2250,true);
  assert.deepEqual(a,b);
  assert.notEqual(a.background,shop('DUNKIN',5500,false).background);
  const joint=shop("Dunkin' / Baskin Robbins",3330,true);
  assert.equal(a.wordmark,joint.wordmark);
  const surface=canvas();
  drawSign(surface.getContext(),joint,0,0,640,80);
  assert.equal(surface.drawn.length,2);
  assert.equal(surface.drawn.map(d=>d.text).join(' '),joint.name.toUpperCase());
  assert.ok(surface.drawn[0].y<surface.drawn[1].y);
  assert.ok(!shop('My Donuts',7000,true).wordmark);
});
