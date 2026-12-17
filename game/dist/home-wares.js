// What florists, housewares shops and electronics shops sell for the home: plants, a kettle, a
// turntable. Each is modelled here at its real size, standing on its base with its front toward
// +Z, as one mesh in vertex colours. The shop's inspection view and the home draw the same model.
//
// A shop also sells the pieces of the furniture set that belong to its trade: a florist the
// potted palm, an electronics shop the television.
import * as THREE from './vendor/three.module.min.js';
import { furnitureItem } from './home-catalog.js';

const POT = '#b5694a', SOIL = '#3b2e25', CHINA = '#e9e4d8', STEEL = '#b9bdc0', BLACK = '#1e2023', SLATE = '#2b2e33', WALNUT = '#6b4a35', OAK = '#b08a5e', GLASS = '#a9c9c9';
const LEAF = ['#3f7a4a', '#4f8f55', '#2f6a44', '#5a9a5c'];

// Shapes are added one at a time, each in one colour, and come out as a single geometry.
function mould() {
  const positions = [], normals = [], colors = [], tone = new THREE.Color();
  const matrix = new THREE.Matrix4(), normal = new THREE.Matrix3(), quat = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const p = new THREE.Vector3(), n = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), o = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function place(geometry, color) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    normal.getNormalMatrix(matrix); tone.set(color);
    const pos = flat.attributes.position, nor = flat.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(matrix); positions.push(p.x, p.y, p.z);
      n.fromBufferAttribute(nor, i).applyMatrix3(normal).normalize(); normals.push(n.x, n.y, n.z);
      colors.push(tone.r, tone.g, tone.b);
    }
    if (flat !== geometry) flat.dispose();
    geometry.dispose();
  }
  // `at` is where the shape's own origin goes; `turn` is [lean, heading, roll]: rolled about Z, leaned toward +Z, then turned about the upright.
  function add(geometry, color, at = [0, 0, 0], turn = [0, 0, 0], size = 1) {
    matrix.compose(o.set(...at), quat.setFromEuler(euler.set(turn[0], turn[1], turn[2])), typeof size === 'number' ? s.set(size, size, size) : s.set(...size));
    place(geometry, color);
  }
  const m = {
    add,
    /** A box standing on `at`. */
    box: (color, w, h, d, at, turn) => add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, at, turn),
    /** A cylinder or cone standing on `at`: radius at the top, then at the bottom. */
    cyl: (color, top, bottom, h, at, turn, sides = 18) => add(new THREE.CylinderGeometry(top, bottom, h, sides).translate(0, h / 2, 0), color, at, turn),
    ball: (color, r, at, size = 1, turn) => add(new THREE.SphereGeometry(r, 14, 10), color, at, turn, size),
    /** Turned on a lathe: [radius, height] from the bottom up. */
    turned: (color, profile, at, sides = 20) => add(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), color, at),
    /** A ring facing the front, or `arc` of one starting at its right. */
    ring: (color, r, tube, at, turn, arc = Math.PI * 2) => add(new THREE.TorusGeometry(r, tube, 8, 20, arc), color, at, turn),
    /** A rod from one point to another. */
    rod(color, from, to, r) {
      const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), run = b.clone().sub(a);
      matrix.compose(a.lerp(b, .5), quat.setFromUnitVectors(up, run.clone().normalize()), s.set(1, 1, 1));
      place(new THREE.CylinderGeometry(r, r, run.length(), 8), color);
    },
    /**
     * A leaf, a frond or a stalk: a strip that grows up from `at`, leans by `turn`, and curls over by `bend` radians along
     * its length. `shape` gives its width along the way, from 0 at the foot to 1 at the tip.
     */
    blade(color, length, width, bend, shape, at, turn, steps = 7) {
      const points = [], index = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, angle = bend * t, half = width / 2 * shape(t);
        const y = bend ? length * Math.sin(angle) / bend : length * t, z = bend ? length * (1 - Math.cos(angle)) / bend : 0;
        // A shallow fold down the middle catches the light.
        points.push(-half, y, z + half * .22, 0, y, z, half, y, z + half * .22);
        if (i) { const r = i * 3; index.push(r - 3, r - 2, r, r - 2, r + 1, r, r - 2, r - 1, r + 1, r - 1, r + 2, r + 1); }
      }
      const strip = new THREE.BufferGeometry();
      strip.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); strip.setIndex(index); strip.computeVertexNormals();
      add(strip, color, at, turn);
    },
    build() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      return geometry;
    },
  };
  return m;
}
// Where a strip that leans and curls ends, and how far over it is leaning by then.
function tip(at, lean, heading, length, bend) {
  const y = bend ? length * Math.sin(bend) / bend : length, z = bend ? length * (1 - Math.cos(bend)) / bend : 0;
  const up = y * Math.cos(lean) - z * Math.sin(lean), out = y * Math.sin(lean) + z * Math.cos(lean);
  return { at: [at[0] + out * Math.sin(heading), at[1] + up, at[2] + out * Math.cos(heading)], lean: lean + bend };
}
const strap = t => t < .7 ? 1 : (1 - t) / .3, oval = t => Math.sin(Math.PI * Math.min(1, .05 + t * .95)) ** .6, stalk = () => 1, feather = t => 1 - .85 * t;
// A stalk with a leaf at the end of it.
function sprig(m, at, heading, lean, length, bend, leaf, color, stem = '#5d7d47') {
  m.blade(stem, length, .011, bend, stalk, at, [lean, heading, 0], 4);
  const end = tip(at, lean, heading, length, bend);
  m.blade(color, leaf.length, leaf.width, leaf.bend ?? .5, leaf.shape || oval, end.at, [end.lean + (leaf.droop ?? .25), heading, 0]);
}
const pot = (m, color, r, h, soil = SOIL) => { m.turned(color, [[r * .72, 0], [r * .8, h * .08], [r, h * .94], [r * 1.04, h], [r * .9, h]]); m.cyl(soil, r * .9, r * .9, .008, [0, h * .9, 0]); };

const MOULDS = {
  // Plants
  snake(m) {
    pot(m, POT, .12, .2);
    for (let i = 0; i < 10; i++) {
      const heading = i * 2.4, r = .015 + .055 * ((i * 7) % 5) / 5;
      m.blade(i % 3 ? '#3d7048' : '#6b8f52', .26 + .22 * ((i * 5) % 7) / 7, .058, .1 + .09 * (i % 3), strap, [r * Math.sin(heading), .18, r * Math.cos(heading)], [.06 + .1 * (i % 4) / 4, heading, 0]);
    }
  },
  monstera(m) {
    pot(m, CHINA, .15, .24);
    for (let i = 0; i < 10; i++) {
      const heading = i * 2.4 + .3, reach = .5 + .5 * ((i * 3) % 5) / 5;
      sprig(m, [.04 * Math.sin(heading), .22, .04 * Math.cos(heading)], heading, .2 + .45 * reach, .16 + .2 * (1 - reach * .4), .3,
        { length: .17 + .05 * (i % 3), width: .17, bend: .45, droop: .45 }, LEAF[i % 3]);
    }
  },
  fig(m) {
    m.turned('#9a7a55', [[.15, 0], [.165, .03], [.19, .28], [.2, .3], [.175, .3]]); m.cyl(SOIL, .17, .17, .008, [0, .27, 0]);
    m.cyl('#6a4f3a', .011, .02, 1.22, [0, .27, 0], [.03, 0, 0], 8);
    for (let i = 0; i < 24; i++) {
      const heading = i * 2.4, y = .74 + .76 * i / 24;
      sprig(m, [0, y, 0], heading, .95 - .6 * i / 24, .05, .1, { length: .3 - .08 * i / 24, width: .2, bend: .5, droop: -.05 }, LEAF[(i * 2) % 3], '#6a4f3a');
    }
  },
  orchid(m) {
    pot(m, '#d9d2c4', .07, .1, '#6b5a45');
    for (let i = 0; i < 4; i++) m.blade('#35643f', .17, .05, 1.0, strap, [0, .09, 0], [.75, i * 1.7 + .4, 0]);
    const heading = .5, lean = .08, length = .4, bend = .8;
    m.blade('#6b8a4a', length, .008, bend, stalk, [0, .09, 0], [lean, heading, 0], 8);
    for (let i = 0; i < 5; i++) {
      const part = .5 + .5 * i / 4, at = tip([0, .09, 0], lean, heading, length * part, bend * part).at, side = i % 2 ? 1 : -1;
      at[0] += side * .02 * Math.cos(heading); at[2] -= side * .02 * Math.sin(heading);
      m.ball('#f3eef2', .03, at, [1, 1, .22], [.2, heading + side * .5, 0]); m.ball('#b8437c', .011, at, [1, 1, .9]);
    }
  },
  cactus(m) {
    pot(m, POT, .06, .08, '#c9b89a');
    m.ball('#4d7f55', .048, [0, .14, 0], [1, 1.5, 1]); m.ball('#5a8a5c', .022, [.05, .14, .01], [1, 1.7, 1]); m.ball('#5a8a5c', .018, [-.045, .16, -.01], [1, 1.5, 1]);
    m.ball('#e07a9a', .013, [0, .215, 0]);
  },
  tulips(m) {
    m.turned(GLASS, [[.045, 0], [.06, .03], [.05, .12], [.066, .2], [.06, .2]]);
    const heads = ['#d8433a', '#efc23f', '#e57a9b', '#d8433a', '#f0e2d0', '#efc23f', '#e57a9b'];
    heads.forEach((color, i) => {
      const heading = i * .9, lean = .12 + .26 * ((i * 3) % 4) / 4, length = .23 + .07 * (i % 3), at = [0, .1, 0];
      m.blade('#5d8a4a', length, .009, .25, stalk, at, [lean, heading, 0], 4);
      m.ball(color, .023, tip(at, lean, heading, length + .02, .25).at, [1, 1.5, 1]);
    });
    for (let i = 0; i < 3; i++) m.blade('#4f8f55', .2, .035, .9, strap, [0, .12, 0], [.35, i * 2.1 + .5, 0]);
  },
  fern(m) {
    pot(m, '#7f8f8a', .12, .16);
    for (let i = 0; i < 20; i++) {
      const heading = i * 2.4;
      m.blade(LEAF[i % 4], .27 + .09 * ((i * 3) % 5) / 5, .075, 1.25 + .5 * (i % 3) / 3, feather, [.03 * Math.sin(heading), .15, .03 * Math.cos(heading)], [.3 + .65 * ((i * 5) % 7) / 7, heading, 0], 9);
    }
  },
  herbs(m) {
    m.box(OAK, .36, .075, .12, [0, 0, 0]); m.box(SOIL, .34, .006, .1, [0, .072, 0]);
    for (let i = 0; i < 7; i++) m.ball(i % 2 ? '#5a9a5c' : '#4f8f55', .03, [-.12 + .026 * Math.sin(i * 2.4), .1 + .012 * (i % 3), .026 * Math.cos(i * 2.4)], [1, .8, 1]);
    for (let i = 0; i < 9; i++) m.blade('#55735a', .11 + .03 * (i % 3), .012, .2, strap, [.012 * Math.sin(i * 2.4), .075, .012 * Math.cos(i * 2.4)], [.1 + .25 * (i % 3) / 3, i * 2.4, 0], 3);
    for (let i = 0; i < 8; i++) m.blade('#3f7a4a', .07 + .02 * (i % 2), .04, .6, oval, [.12 + .015 * Math.sin(i * 2.4), .075, .015 * Math.cos(i * 2.4)], [.3 + .3 * (i % 3) / 3, i * 2.4, 0], 4);
  },
  // Housewares
  kettle(m) {
    m.turned(STEEL, [[.085, 0], [.105, .02], [.11, .08], [.09, .14], [.05, .165], [.028, .17]]); m.ball(BLACK, .014, [0, .182, 0]);
    m.ring(BLACK, .075, .009, [0, .15, 0], [0, 0, 0], Math.PI);
    m.cyl(STEEL, .011, .02, .1, [.09, .075, 0], [0, 0, -.95], 10);
  },
  dutch(m) {
    m.turned('#b63a2b', [[.12, 0], [.14, .02], [.146, .11], [.152, .116], [.152, .126], [.1, .15], [.03, .158]]); m.cyl(STEEL, .018, .014, .022, [0, .156, 0]);
    for (const side of [-1, 1]) m.box('#b63a2b', .04, .016, .07, [side * .163, .095, 0]);
  },
  plates(m) {
    for (let i = 0; i < 5; i++) m.turned(i % 2 ? '#dfe3e2' : CHINA, [[.05, 0], [.12, .011], [.132, .017]], [0, i * .012, 0]);
    m.turned('#8fa3ad', [[.03, 0], [.062, .012], [.078, .05], [.08, .056]], [0, .066, 0]); m.turned(CHINA, [[.03, 0], [.062, .012], [.078, .05], [.08, .056]], [0, .086, 0]);
  },
  vase(m) { m.turned('#5f7f8c', [[.04, 0], [.056, .02], [.076, .12], [.06, .22], [.03, .28], [.038, .33], [.033, .33]]); },
  candles(m) {
    m.box(OAK, .27, .012, .11, [0, 0, 0]);
    [[-.085, .16], [0, .11], [.085, .07]].forEach(([x, h]) => { m.cyl('#ece2c6', .028, .028, h, [x, .012, 0]); m.cyl(BLACK, .002, .002, .012, [x, .012 + h, 0], undefined, 5); m.cyl('#f2a23a', 0, .006, .022, [x, .022 + h, 0], undefined, 8); });
  },
  toaster(m) {
    m.box(BLACK, .26, .015, .15, [0, 0, 0]); m.box('#c9ccce', .27, .15, .16, [0, .015, 0]); m.box('#d9dcde', .25, .012, .14, [0, .165, 0]);
    for (const z of [-.03, .03]) m.box(SLATE, .2, .004, .026, [0, .175, z]);
    m.box(BLACK, .012, .03, .03, [.141, .1, 0]); m.cyl(BLACK, .013, .013, .008, [.07, .05, .081], [Math.PI / 2, 0, 0]);
  },
  fruit(m) {
    m.turned(OAK, [[.05, 0], [.09, .015], [.14, .07], [.15, .086], [.14, .086], [.085, .032], [0, .028]]);
    [['#c23b33', -.05, .02], ['#e88a2a', .04, .045], ['#8fae4a', .0, -.055], ['#e88a2a', -.06, -.04], ['#c23b33', .07, -.02]].forEach(([color, x, z], i) => m.ball(color, .036, [x, .075 + .012 * (i % 2), z]));
    m.ring('#e8c93f', .07, .012, [.01, .112, .05], [1.25, .4, 0], 2.2);
  },
  knives(m) {
    m.box(WALNUT, .09, .2, .13, [0, 0, 0], [-.42, 0, 0]);
    for (let i = 0; i < 3; i++) m.box(BLACK, .016, .075, .024, [-.028 + .028 * i, .2 * Math.cos(.42) - .012 * (i % 2), -.2 * Math.sin(.42) + .025 * (i - 1)], [-.42, 0, 0]);
  },
  press(m) {
    m.cyl(GLASS, .044, .044, .16, [0, .004, 0]); m.cyl('#3a2a22', .042, .042, .07, [0, .002, 0]);
    for (const y of [0, .075, .15]) m.cyl(STEEL, .047, .047, .012, [0, y, 0]);
    m.cyl(STEEL, .03, .048, .02, [0, .162, 0]); m.cyl(STEEL, .004, .004, .03, [0, .18, 0], undefined, 6); m.ball(BLACK, .013, [0, .215, 0]);
    m.box(BLACK, .012, .11, .02, [.058, .03, 0]);
  },
  // Electronics
  turntable(m) {
    m.box(WALNUT, .42, .045, .34, [0, .008, 0]); m.box(BLACK, .40, .004, .32, [0, .053, 0]);
    for (const [x, z] of [[-.18, -.14], [.18, -.14], [-.18, .14], [.18, .14]]) m.cyl(BLACK, .016, .016, .008, [x, 0, z]);
    m.cyl('#3a3d42', .148, .148, .014, [-.045, .057, 0], undefined, 32); m.cyl(BLACK, .143, .143, .004, [-.045, .071, 0], undefined, 32);
    m.cyl('#c44a2f', .046, .046, .005, [-.045, .072, 0], undefined, 24); m.cyl(STEEL, .003, .003, .014, [-.045, .072, 0], undefined, 6);
    m.cyl(STEEL, .015, .015, .04, [.15, .057, -.1]); m.rod(STEEL, [.15, .095, -.1], [.045, .083, .07], .004); m.box(BLACK, .016, .008, .03, [.045, .074, .07], [0, -.55, 0]);
    m.cyl(STEEL, .014, .014, .012, [.165, .057, .12]); m.cyl(STEEL, .009, .009, .012, [.125, .057, .125]);
  },
  speaker(m) {
    m.box(WALNUT, .18, .3, .21, [0, 0, 0]); m.box(BLACK, .164, .284, .008, [0, .008, .105]);
    m.cyl('#3a3d42', .06, .06, .006, [0, .105, .109], [Math.PI / 2, 0, 0], 24); m.ball(SLATE, .028, [0, .105, .112], [1, 1, .35]);
    m.cyl('#3a3d42', .022, .022, .006, [0, .225, .109], [Math.PI / 2, 0, 0], 16); m.ball(STEEL, .011, [0, .225, .113], [1, 1, .5]);
  },
  laptop(m) {
    m.box(STEEL, .32, .014, .22, [0, 0, 0]); m.box(SLATE, .27, .002, .1, [0, .014, -.035]); m.box('#9fa3a6', .09, .002, .055, [0, .014, .065]);
    m.box(STEEL, .32, .21, .008, [0, .014, -.108], [-.26, 0, 0]);
    m.box('#16222c', .3, .185, .002, [0, .026, -.106], [-.26, 0, 0]); m.box('#3d6f8f', .28, .07, .002, [0, .1, -.124], [-.26, 0, 0]);
  },
  console(m) {
    m.box('#e7e7e4', .26, .024, .2, [0, 0, 0]); m.box(BLACK, .255, .008, .195, [0, .024, 0]); m.box('#e7e7e4', .26, .024, .2, [0, .032, 0]);
    m.box(SLATE, .14, .026, .06, [.02, .056, .03], [0, .25, 0]);
    for (const side of [-1, 1]) { m.ball(SLATE, .027, [.02 + side * .062, .068, .045 - side * .016], [1, .8, 1.3]); m.cyl(BLACK, .009, .009, .01, [.02 + side * .035, .082, .03 - side * .009], undefined, 8); }
  },
  fan(m) {
    m.cyl(BLACK, .085, .09, .016, [0, 0, 0]); m.cyl(BLACK, .012, .012, .2, [0, .016, -.02], undefined, 8); m.ball('#3a3d42', .04, [0, .25, -.03], [1, 1, 1.3]);
    for (const [r, z] of [[.12, .03], [.085, .045], [.12, -.01]]) m.ring(STEEL, r, .004, [0, .25, z]);
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; m.rod(STEEL, [.03 * Math.cos(a), .25 + .03 * Math.sin(a), .05], [.12 * Math.cos(a), .25 + .12 * Math.sin(a), .03], .0025); }
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + .4; m.ball('#8fa3ad', .05, [.06 * Math.cos(a), .25 + .06 * Math.sin(a), .012], [1, .5, .1], [0, 0, a]); }
    m.cyl(STEEL, .012, .012, .02, [0, .25, .012], [Math.PI / 2, 0, 0], 8);
  },
  smart(m) { m.cyl('#5d646b', .048, .05, .11, [0, 0, 0]); m.cyl('#4fb3d9', .051, .051, .004, [0, .012, 0]); m.cyl(BLACK, .044, .044, .004, [0, .11, 0]); },
  headphones(m) {
    m.cyl(OAK, .06, .06, .012, [0, 0, 0]); m.box(OAK, .02, .235, .02, [0, .012, 0]); m.box(OAK, .08, .014, .034, [0, .247, 0]);
    m.ring(BLACK, .078, .008, [0, .185, 0], [0, 0, 0], Math.PI);
    for (const side of [-1, 1]) { m.cyl(SLATE, .04, .04, .03, [side * .063, .16, 0], [0, 0, -side * Math.PI / 2], 16); m.cyl(BLACK, .034, .034, .012, [side * .051, .16, 0], [0, 0, -side * Math.PI / 2], 16); }
  },
  // For the wall. Each is modelled with its back on the plane z = 0.
  clock(m) {
    m.cyl(CHINA, .15, .15, .018, [0, .165, 0], [Math.PI / 2, 0, 0], 32); m.ring(BLACK, .152, .012, [0, .165, .012]);
    for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6; m.box(BLACK, i % 3 ? .005 : .009, i % 3 ? .018 : .028, .003, [.108 * Math.sin(t), .165 + .108 * Math.cos(t), .018], [0, 0, -t]); }
    m.box(BLACK, .011, .075, .004, [0, .165, .02], [0, 0, 1.05]); m.box(BLACK, .008, .112, .004, [0, .165, .023], [0, 0, -1.05]); m.ball('#b63a2b', .011, [0, .165, .026], [1, 1, .5]);
  },
  mirror(m) {
    m.cyl('#c3d0d6', .29, .29, .01, [0, .32, 0], [Math.PI / 2, 0, 0], 40); m.ring(OAK, .3, .02, [0, .32, .012]);
    m.box('#e4ecee', .03, .3, .002, [-.06, .2, .011], [0, 0, -.6]); m.box('#e4ecee', .012, .2, .002, [0, .17, .011], [0, 0, -.6]);
  },
  wallTv(m) {
    m.box(SLATE, .3, .2, .03, [0, .21, .015]); m.box(BLACK, 1.1, .63, .03, [0, 0, .045]);
    m.box('#0f1820', 1.07, .6, .003, [0, .015, .0615]); m.box('#1b2733', .5, .6, .001, [-.2, .015, .0635], [0, 0, 0]);
  },
  pothos(m) {
    m.box(SLATE, .03, .17, .012, [0, .6, .006]); m.cyl(CHINA, .09, .07, .13, [0, .61, .1], undefined, 14); m.cyl(SOIL, .082, .082, .006, [0, .733, .1]);
    // Each vine comes over the rim and hangs, with a leaf every hand's breadth down it.
    for (let i = 0; i < 9; i++) {
      const heading = -1.3 + 2.6 * ((i * 4) % 9) / 8, at = [.05 * Math.sin(heading), .735, .1 + .05 * Math.cos(heading)], length = .28 + .34 * ((i * 5) % 7) / 7;
      m.blade('#5d7d47', .13, .012, 2.3, stalk, at, [.6, heading, 0], 5);
      const over = tip(at, .6, heading, .13, 2.3).at, sway = .12 + .1 * (i % 3) / 3;
      m.blade('#5d7d47', length, .01, 0, stalk, over, [Math.PI - sway, heading, 0], 2);
      for (let k = 0; k * .085 < length; k++) {
        const down = k * .085, point = [over[0] + down * Math.sin(sway) * Math.sin(heading), over[1] - down * Math.cos(sway), over[2] + down * Math.sin(sway) * Math.cos(heading)];
        m.blade(LEAF[(i + k) % 4], .075, .06, .5, oval, point, [1.9, heading + (k % 2 ? 1 : -1) * 1.1, 0], 4);
      }
    }
    for (let i = 0; i < 6; i++) m.blade(LEAF[(i + 1) % 4], .1, .07, .6, oval, [0, .735, .1], [.8, -1.3 + i * .52, 0], 4);
  },
  shelf(m) {
    m.box(OAK, .8, .03, .2, [0, .1, .1]);
    for (const side of [-1, 1]) { m.box(SLATE, .02, .1, .012, [side * .3, 0, .006]); m.rod(SLATE, [side * .3, .012, .012], [side * .3, .1, .17], .008); }
  },
};

// `foot` is the room a plant needs to stand in: its pot. Its leaves reach past that. `stand` is 'floor' for what stands
// on the floor like furniture and 'wall' for what only hangs; `hangAt` is the height its middle usually hangs at.
const ware = (form, name, price, extra = {}) => ({ sku: 'ware-' + form, name, price, model: 'ware', form, home: true, ...extra });
const WARES = {
  florist: [
    ware('snake', 'Snake plant', 38, { plant: true }), ware('monstera', 'Monstera', 64, { plant: true, foot: .34 }), ware('fig', 'Fiddle-leaf fig', 140, { plant: true, stand: 'floor', foot: .44 }),
    ware('fern', 'Boston fern', 32, { plant: true, foot: .28 }), ware('orchid', 'Orchid', 45, { plant: true, foot: .16 }), ware('tulips', 'Tulips in a vase', 28, { plant: true, foot: .15 }),
    ware('cactus', 'Cactus', 12, { plant: true }), ware('herbs', 'Kitchen herbs', 24, { plant: true }),
    ware('pothos', 'Trailing pothos for the wall', 48, { plant: true, stand: 'wall', hangAt: 1.75 }),
  ],
  housewares: [
    ware('kettle', 'Kettle', 35, { brew: true }), ware('press', 'French press', 30, { brew: true }), ware('toaster', 'Toaster', 40), ware('dutch', 'Cast-iron pot', 85),
    ware('plates', 'Plates and bowls', 42), ware('knives', 'Knife block', 60), ware('fruit', 'Fruit bowl', 28), ware('vase', 'Stoneware vase', 30), ware('candles', 'Candles on a tray', 18),
    ware('clock', 'Wall clock', 45, { stand: 'wall', hangAt: 2 }), ware('mirror', 'Round mirror', 120, { stand: 'wall' }), ware('shelf', 'Wall shelf', 55, { stand: 'wall', shelf: true, hangAt: 1.35 }),
  ],
  electronics: [
    ware('turntable', 'Turntable', 180, { media: true }), ware('speaker', 'Bookshelf speaker', 120), ware('laptop', 'Laptop computer', 320, { media: true }),
    ware('console', 'Game console', 250, { media: true }), ware('headphones', 'Headphones on a stand', 95), ware('smart', 'Smart speaker', 50, { media: true }), ware('fan', 'Desk fan', 45),
    ware('wallTv', 'Wall-mounted television', 650, { media: true, stand: 'wall', hangAt: 1.3 }),
  ],
};
// The pieces of the furniture set each trade also sells.
const PIECES_SOLD = { florist: ['pottedPlant', 'plantSmall1'], housewares: ['kitchenCoffeeMachine', 'lampSquareTable', 'lampRoundFloor', 'trashcan'], electronics: ['televisionModern', 'computerScreen', 'radio'] };
const bySku = new Map(Object.values(WARES).flat().map(item => [item.sku, item]));

/** Whether shops of this kind sell things for the home. */
export const sellsWares = kind => Object.hasOwn(WARES, kind);
/** What a florist, a housewares shop or an electronics shop sells for the home. */
export const waresForSale = kind => sellsWares(kind) ? [...PIECES_SOLD[kind].map(furnitureItem), ...WARES[kind]] : [];
/** One of these things by the SKU it was sold under, or nothing. */
export const wareFor = sku => bySku.get(sku) || null;

const cast = new Map();
/** The thing itself, at its real size. Every copy shares one geometry, which is never disposed. */
export function wareMesh(item) {
  if (!cast.has(item.form)) {
    const m = mould();
    MOULDS[item.form](m);
    cast.set(item.form, m.build());
  }
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: item.plant ? .82 : .5, metalness: .04 });
  const mesh = new THREE.Mesh(cast.get(item.form).clone(), material);
  mesh.name = item.name;
  return mesh;
}
