import * as THREE from './vendor/three.module.min.js';
import { groveForm } from './grove-form.js';
import { groveMaterial } from './grove-material.js';

// The trees of a park, one for every crown the lidar found.
//
// What is measured is where each crown's top stands, how tall it is and how
// much ground it covers. A tree is drawn to that height and spread; its
// shape is one of a few drawn forms, turned and tinted by where it stands,
// since nothing here records a species.
//
// Tens of thousands of trees are in view at once from the middle of a park,
// so each is drawn at one of three levels: boughs and limbs for the few
// hundred nearest, a few dozen sprays on a trunk in the middle distance,
// seven fans beyond that. The park is cut into cells; a cell is drawn at the middle
// level or, far off, four cells together at the last, and the nearest trees
// are lifted out of their cells one by one.

/** Metres from the camera within which a tree is drawn in full, a cell of trees at the middle level, and any tree at all. */
export const TREE_RANGE = { near: 48, mid: 170, far: 1500 };
/** Trees further off than this leave their shadows to the darkened ground beneath them. */
const SHADOW_RANGE = 150, NEAR_TREES = 900;
export const TREE_CELL = 140;
/** A tree's crown begins at this share of its height; trunk radius is this share of the crown's. */
const CROWN_BASE = .27, TRUNK = .05;

/** The three ranges share a crown profile, material, cutouts and wind. */
export function buildTreeForms() {
  return {
    near: [0, 1, 2, 3].map(form => groveForm(form)),
    mid: [groveForm(1, 1), groveForm(3, 1)],
    far: [groveForm(1, 2)],
  };
}

/** What a tree is drawn as: which form, how it is turned, stretched and tinted. All from where it stands. */
export function treeLook(x, z, height, radius) {
  const a = ((x * 12.9898 + z * 78.233) % 1 + 1) % 1, b = (a * 57.31 + .13) % 1, c = (b * 31.7 + .29) % 1;
  // A crown is seldom wider than the tree is tall, whatever the segmentation made of it.
  const spread = Math.max(1.3, Math.min(radius * 1.08, height * .62, 11.5));
  const slender = height / spread;
  const form = slender > 9 && c > .5 ? 3 : slender > 3.4 ? (a < .6 ? 1 : a < .8 ? 0 : 2) : (a < .5 ? 0 : a < .8 ? 2 : 1);
  // July greens: most a middle green, some yellower, some blue-dark.
  const warm = b * b, light = .8 + .5 * c;
  return { form, turn: a * Math.PI * 2, spread, sx: spread * (.9 + .22 * b), sz: spread * (.9 + .22 * c),
    tint: form === 3 ? [.05 * light, .11 * light, .05 * light] : [(.082 + .07 * warm) * light, (.168 + .075 * warm) * light, (.048 + .03 * warm - .012 * c) * light] };
}

/**
 * @param {object} options
 * @param {Uint16Array} options.records six numbers a tree (see park.json `trees`)
 * @param {number[]} options.scale and options.offset: how to read them
 * @param {{x:number,z:number,cos:number,sin:number}} options.frame the park's frame
 * @param {string} [options.name] what its trunks are called among the street's objects: one name a park
 */
export async function createParkTrees({ scene = null, records, scale, offset, frame, physics = null, cell = TREE_CELL, range = TREE_RANGE, pause = null, name = 'park-trees' } = {}) {
  // Fifty thousand trees take a tenth of a second to lay out: given `pause`, that is spread over frames.
  let since = performance.now();
  const breathe = async () => { if (pause && performance.now() - since > 6) { await pause(); since = performance.now(); } };
  const count = Math.floor(records.length / 6), group = new THREE.Group(), cells = new Map(), blocks = new Map();
  group.name = 'Park trees'; group.matrixAutoUpdate = false; scene?.add(group);
  const forms = buildTreeForms(), grove = groveMaterial(), material = grove.material;
  const trees = new Array(count), dummy = new THREE.Object3D(), tint = new THREE.Color(), sphere = new THREE.Sphere(), hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < count; i++) {
    const read = k => records[i * 6 + k] * scale[k] + offset[k];
    const lx = read(0), lz = read(1), x = frame.x + lx * frame.cos - lz * frame.sin, z = frame.z + lx * frame.sin + lz * frame.cos;
    const tree = { x, y: read(2), z, height: read(3), radius: read(4), look: null, matrix: new THREE.Matrix4(), mesh: null, slot: 0, near: false };
    const look = tree.look = treeLook(x, z, tree.height, tree.radius);
    dummy.position.set(x, tree.y, z); dummy.rotation.set(0, look.turn, 0); dummy.scale.set(look.sx, tree.height, look.sz); dummy.updateMatrix();
    tree.matrix.copy(dummy.matrix);
    trees[i] = tree;
    const cx = Math.floor(lx / cell), cz = Math.floor(lz / cell), key = `${cx},${cz}`;
    if (!cells.has(key)) cells.set(key, Object.assign([], { block: `${cx >> 1},${cz >> 1}` }));
    cells.get(key).push(tree);
    if (i % 2000 === 1999) await breathe();
  }
  const instanced = (geometry, list, name, own = false) => {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    mesh.customDepthMaterial = grove.depth;
    mesh.name = name; mesh.renderOrder = own ? 2 : 3; mesh.receiveShadow = true; mesh.visible = false; mesh.matrixAutoUpdate = false;
    list.forEach((tree, i) => {
      mesh.setMatrixAt(i, tree.matrix); mesh.setColorAt(i, tint.setRGB(tree.look.tint[0], tree.look.tint[1], tree.look.tint[2]));
      if (own) { tree.mesh = mesh; tree.slot = i; }
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  };
  const pieces = [];
  for (const list of cells.values()) {
    const mid = [instanced(forms.mid[0], list.filter(tree => tree.look.form !== 3), 'Park trees, middle distance', true),
      instanced(forms.mid[1], list.filter(tree => tree.look.form === 3), 'Park trees, middle distance', true)].filter(Boolean);
    sphere.copy(mid[0].boundingSphere);
    for (const mesh of mid) sphere.union(mesh.boundingSphere);
    const piece = { mid, far: instanced(forms.far[0], list, 'Park trees, far'), x: sphere.center.x, y: sphere.center.y, z: sphere.center.z, radius: sphere.radius, trees: list, shown: false };
    pieces.push(piece);
    await breathe();
    if (!blocks.has(list.block)) blocks.set(list.block, { pieces: [], trees: [], far: null });
    const block = blocks.get(list.block);
    block.pieces.push(piece); for (const tree of list) block.trees.push(tree);
  }
  // The simplest trees are kept twice: by the cell, and for four cells together when all four are far off.
  for (const block of blocks.values()) {
    block.far = instanced(forms.far[0], block.trees, 'Park trees, far');
    sphere.copy(block.far.boundingSphere);
    Object.assign(block, { x: sphere.center.x, y: sphere.center.y, z: sphere.center.z, radius: sphere.radius });
    await breathe();
  }
  // The nearest trees, whichever cells they stand in, are drawn from these.
  const near = forms.near.map(geometry => {
    const mesh = new THREE.InstancedMesh(geometry, grove.material, NEAR_TREES);
    mesh.customDepthMaterial = grove.depth;
    mesh.name = 'Park trees, near'; mesh.renderOrder = 1; mesh.count = 0; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, tint.setRGB(1, 1, 1)); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    return mesh;
  });
  let nearAt = null, nearList = [], stemsAt = null, shown = false;
  const away = (part, eye) => Math.hypot(part.x - eye.x, part.y - (eye.y ?? part.y), part.z - eye.z) - part.radius;
  function liftNearest(eye) {
    nearAt = { x: eye.x, y: eye.y ?? 0, z: eye.z };
    const next = [], touched = new Set();
    for (const piece of pieces) {
      if (!piece.shown || away(piece, eye) > range.near) continue;
      for (const tree of piece.trees) {
        const distance = Math.hypot(tree.x - eye.x, tree.y + tree.height * .5 - (eye.y ?? tree.y), tree.z - eye.z);
        // A tree already lifted stays so a little further out, so that none flickers at the edge.
        if (distance < (tree.near ? range.near + 6 : range.near)) next.push([distance, tree]);
      }
    }
    // Submit nearer crowns first within each form, then the middle and
    // far cells, so hidden layers can fail the depth test early.
    next.sort((a, b) => a[0] - b[0]);
    next.length = Math.min(next.length, NEAR_TREES);
    const chosen = new Set(next.map(entry => entry[1]));
    for (const tree of nearList) if (!chosen.has(tree)) { tree.near = false; tree.mesh.setMatrixAt(tree.slot, tree.matrix); touched.add(tree.mesh); }
    const counts = near.map(() => 0);
    nearList = [];
    for (const tree of chosen) {
      if (!tree.near) { tree.near = true; tree.mesh.setMatrixAt(tree.slot, hidden); touched.add(tree.mesh); }
      const mesh = near[tree.look.form], slot = counts[tree.look.form]++;
      mesh.setMatrixAt(slot, tree.matrix); mesh.setColorAt(slot, tint.setRGB(tree.look.tint[0], tree.look.tint[1], tree.look.tint[2]));
      nearList.push(tree);
    }
    near.forEach((mesh, form) => { mesh.count = counts[form]; mesh.visible = counts[form] > 0; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; });
    for (const mesh of touched) mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    group, material, count, cells: pieces.length, blocks: blocks.size,
    /** How much is drawn at each level: trees in full, cells of trees at the other two. */
    get drawn() {
      let mid = 0, far = 0;
      for (const piece of pieces) if (piece.shown) mid++;
      for (const block of blocks.values()) for (const piece of block.pieces) if (block.far.visible || piece.far.visible) far++;
      return { near: nearList.length, mid, far };
    },
    /**
     * @param {{x:number,y:number,z:number}} eye where the camera is
     * @param {{x:number,z:number}} focus where the player is: trunks near it can be run into
     */
    update(eye, focus = eye, visible = true) {
      group.visible = visible;
      if (!visible) { if (shown && physics) { physics.replace(name, []); stemsAt = null; } shown = false; return; }
      shown = true;
      let changed = false;
      for (const block of blocks.values()) {
        const distance = away(block, eye), level = distance < range.mid ? 'cells' : distance < range.far ? 'far' : null;
        block.far.visible = level === 'far';
        for (const piece of block.pieces) {
          const reach = level === 'cells' ? away(piece, eye) : Infinity, show = reach < range.mid;
          if (show !== piece.shown) { piece.shown = show; changed = true; }
          piece.far.visible = level === 'cells' && !show;
          for (const mesh of piece.mid) { mesh.visible = show; mesh.castShadow = reach < SHADOW_RANGE; }
        }
      }
      if (changed || !nearAt || Math.hypot(eye.x - nearAt.x, (eye.y ?? 0) - nearAt.y, eye.z - nearAt.z) > 5) liftNearest(eye);
      if (physics && (!stemsAt || Math.hypot(focus.x - stemsAt.x, focus.z - stemsAt.z) > 25)) {
        stemsAt = { x: focus.x, z: focus.z };
        const stems = [];
        for (const piece of pieces) {
          if (Math.hypot(piece.x - focus.x, piece.z - focus.z) - piece.radius > 90) continue;
          for (const tree of piece.trees) if (Math.hypot(tree.x - focus.x, tree.z - focus.z) < 90) {
            stems.push({ kind: 'tree', x: tree.x, y: tree.y, z: tree.z, radius: Math.max(.12, tree.look.spread * TRUNK * .9), height: tree.height * CROWN_BASE });
          }
        }
        physics.replace(name, stems);
      }
    },
    /** Trees whose trunks stand within `radius` of a point. */
    near(x, z, radius) { return trees.filter(tree => Math.hypot(tree.x - x, tree.z - z) <= radius); },
    dispose() {
      physics?.replace(name, []);
      for (const piece of pieces) for (const mesh of [...piece.mid, piece.far]) mesh.dispose();
      for (const block of blocks.values()) block.far.dispose();
      for (const mesh of near) mesh.dispose();
      for (const list of Object.values(forms)) for (const geometry of list) geometry.dispose();
      grove.dispose(); group.removeFromParent();
    },
  };
}
