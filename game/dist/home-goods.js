// Things bought around the city that can go in a home: a mug, a model taxi, a notebook, a
// print, a book, a record, a guitar, a plant, a kettle, a turntable. Each is known by the SKU it
// was sold under and is drawn from the shop's own model of it, at the size it has in the shop.
//
// How a thing rests decides the room it takes up:
//   stand  upright on its base, as modelled (a mug, a model ferry)
//   flat   laid on its back, cover up (a notebook, a book, a tin of pencils)
//   lean   on its edge, tipped back a little (a postcard, a print, a record, a guitar)
// Small things need a table, a shelf or a counter. The larger leaning ones, a framed print, a
// record and a guitar, may also stand on the floor. Whatever leans can hang on a wall instead,
// upright and flat against it; a clock, a mirror and a wall shelf only hang.
import * as THREE from './vendor/three.module.min.js';
import { setGoods } from './home-catalog.js';
import { keptEdition } from './city-gifts.js';
import { booksForSale } from './bookseller.js';
import { albums, fittingStock } from './shop-stock.js';
import { showroomModel, disposeSample } from './showroom-models.js';
import { wareFor } from './home-wares.js';

const POSE = { mug: 'stand', tower: 'stand', taxi: 'stand', ferry: 'stand', train: 'stand', spire: 'stand', stoop: 'stand',
  journal: 'flat', pencils: 'flat', card: 'lean', folio: 'lean', frame: 'lean' };
const LEAN = .19;

let listed = null;
/** The thing a SKU names, as its shop sold it, or nothing. */
export function goodFor(sku) {
  if (typeof sku !== 'string') return null;
  const keepsake = keptEdition(sku) || wareFor(sku);
  if (keepsake) return keepsake;
  if (!listed) {
    listed = new Map();
    for (const item of [...albums, ...booksForSale('books'), ...fittingStock('music').filter(item => item.model === 'guitar')]) listed.set(item.sku, item);
  }
  return listed.get(sku) || null;
}
const poseOf = item => item.model === 'keepsake' ? POSE[item.form] || 'stand' : item.model === 'ware' ? 'stand' : item.model === 'book' ? 'flat' : 'lean';

const built = new Map();
// The shop's model, resting the way this thing rests, with its base on the origin and its front
// toward the street windows, the way furniture faces before it is turned.
function rest(item, hung = false) {
  const model = showroomModel(item), pose = hung ? 'stand' : poseOf(item), holder = new THREE.Group(), group = new THREE.Group();
  if (pose === 'flat') model.rotation.x = -Math.PI / 2; else if (pose === 'lean') model.rotation.x = -LEAN;
  holder.add(model); holder.rotation.y = Math.PI; group.add(holder);
  const box = new THREE.Box3().setFromObject(group), size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
  holder.position.set(-centre.x, -box.min.y, -centre.z);
  return { group, size };
}

/** What the catalogue needs to know of a thing: its name, the room it takes up, and that it sits on a surface. */
export function goodKind(sku) {
  if (built.has(sku)) return built.get(sku);
  const item = goodFor(sku);
  let kind = null;
  if (item) {
    const { group, size } = rest(item);
    disposeSample(group);
    const round = value => Math.max(.02, Math.round(value * 100) / 100);
    // A tree in a basket stands on the floor like furniture. Everything else sits on a surface.
    kind = { name: item.name, w: round(item.foot || size.x), d: round(item.foot || size.z), h: round(size.y), price: item.price, sort: item.stand === 'floor' || item.stand === 'wall' ? item.stand : 'top', good: item,
      // A framed print, a record, a guitar and a tall plant are large enough to stand on the floor.
      floor: size.y > .3, plant: Boolean(item.plant), media: Boolean(item.media), brew: Boolean(item.brew) };
    if (item.stand === 'wall' || poseOf(item) === 'lean') {
      // On a wall it is upright: the room it takes up there is not the room it takes up leaning.
      const up = rest(item, true);
      disposeSample(up.group);
      Object.assign(kind, { hang: true, hangAt: item.hangAt || 1.5, hung: { w: round(up.size.x), d: Math.max(.03, round(up.size.z)), h: round(up.size.y) } });
      // A wall shelf offers its top for things to be set on.
      if (item.shelf) Object.assign(kind, { top: [kind.hung.h], inset: .01 });
    }
  }
  built.set(sku, kind);
  return kind;
}

/** The thing itself for a home: turned in quarter turns, standing at a place in the home's frame. */
export function goodObject(thing) {
  const item = goodFor(thing.good);
  if (!item) return null;
  const { group } = rest(item, Boolean(thing.hung));
  group.rotation.y = (thing.turn || 0) * Math.PI / 2 + (thing.spin || 0);
  group.position.set(thing.a, thing.y || 0, thing.b);
  group.name = item.name;
  return group;
}
export { disposeSample as disposeGood };

setGoods(goodKind);
