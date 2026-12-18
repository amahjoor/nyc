import {windUp,advanceSwing} from './npc-strike.js';
import { handGroup, handStrikes, meleeMoves, nextStrike } from './melee-moves.js';
import { walkingPace } from './body-motion.js';
import { JOG_PACE, SPRINT_PACE } from './running-motion.js';
import {streetKey} from './npc-character.js';
import {createWalkingPairs,walkingCompany} from './walking-pairs.js';
import {stepCompanion} from './companion-walk.js';
import { passPlayer } from './passing-space.js';
import {loseBalance, stagger, unsteadyFall, varyFall, catchNeighbour, hurtLeg, favouredLeg, recoveryPace, shortStride} from './pedestrian-balance.js';
import {addMark} from './wound-mark.js';
import { woundFrom, partOf, partForZone, isLeg, worse } from './street-wounds.js';
import { hurry } from './pedestrian-run.js';
import { passingCue } from './street-balance.js';
import { followFloor, receiveImpulse, stepImpulse } from './character-physics.js';
import { DANGERS, BACK_PACE, temperament, safeDistance, glimpses, reactionTimes, choosePlan, flightCourse, catchesFright, resolve, dangerLevel } from './street-threat.js';
// People on the sidewalks.
//
// How many there are follows the place and the hour (citylife.js): forty to a
// hundred metres of Times Square sidewalk at half past five, two or three on a
// residential block. What they wear follows the same model: jackets and
// shirts round the offices at lunch, shorts and bright colours where the
// visitors are, dark clothes on a street of bars at night. Skin and hair are
// drawn from the same wide range everywhere, because that is what a New York
// sidewalk looks like in any neighbourhood.
//
// They walk the kerb-side of the surveyed sidewalks, turn corners, wait for
// the walk signal the simulation's traffic is also obeying, and, being New
// Yorkers, cross against it when nothing is coming. They are drawn as one
// instanced mesh whose walk cycle runs in the vertex shader.
import * as THREE from './vendor/three.module.min.js';
import { uploadInstances } from './street-instances.js';
import { seatClip, seatHeight } from './seating.js';
import { crossingAspect } from './signal-plan.js';
import {meetsVehicle,vehicleMotion,vehicleSweepsPath} from './vehicle-path.js';
import { trafficAtHeight } from './road-level.js';
import { releasePatio, stepPatio } from './patio-stops.js';
import { PedestrianGrid, clearTravel, hasStandingRoom, limitPedestrianStep, localWalkRoute, pedestrianRadius, recoverStandingRoom, routeSpace, smoothWalkRoute, walkTowards } from './pedestrian-motion.js';
import { allocateWalkers } from './walk-demand.js';
import { createStreetPopulation } from './street-population.js';
import {crossThreshold,waitOutside} from './venue-sidewalk.js';
import {stepRoomInjury} from './room-injury.js';
import { behindPartition,roomLocal } from './room.js';
import { countedSidewalkDensity, plazaVisitorsPerMetre } from './times-square-crowd.js';
import { OUTFITS, WALKING_PACE } from './citylife.js';
import { drawTone } from './demographics.js';
import {streetOutfit,separateOutfits} from './street-wardrobe.js';
import { castGait, memberFor, memberInfo, roughHeight, MEMBERS, KINDS, KIT, VARIANT_STEP } from './human-cast.js';
export { KIT };

const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const CROSSING_RECHECK = .3;
const CURB_OFFSETS = [0,-.7,.7,-1.4,1.4,-2.1,2.1];
const ROAD_DETOUR_WIDTH = 1.4;
const assumedRoad = () => true;

function crossingObstructed(person, x, z, cars) {
  const duration=Math.hypot(x-person.x,z-person.z)/Math.max(.8,(person.look.pace || 1.4)*1.15);
  for (const car of cars) {
    if (!trafficAtHeight(car,person.y)) continue;
    const motion=vehicleMotion(car);
    const width=(car.identity?.asset?.design?.W??1.9)/2+.55;
    const length=(car.identity?.asset?.design?.L??4.6)/2+.65+Math.min(3,motion.speed*.35);
    if (vehicleSweepsPath(motion,person.x,person.z,x-person.x,z-person.z,duration,0,width,length)) return true;
  }
  return false;
}

/** A small deterministic generator, so a crowd can be replayed in tests. */
export function seeded(seed = 1) {
  let state = seed >>> 0;
  return () => { state = (state + 0x6D2B79F5) >>> 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// --- What people look like -----------------------------------------------------------
// Skin and hair cover the range seen on any New York sidewalk; the weights are
// even on purpose and do not vary by neighbourhood.
const SKIN = [0x3b2417, 0x4f311f, 0x6b4630, 0x8d5b3f, 0xa8734f, 0xb98563, 0xc79a7b, 0xd9ae8c, 0xe0b99a, 0xecc9ad];
const HAIR = [0x0e0c0b, 0x14110f, 0x1c1512, 0x2a211c, 0x3b2a1e, 0x5a3b25, 0x7a5533, 0x8a6a45, 0xb89b6a, 0x9a9a98, 0xd8d6d0, 0x6e2a1c];
const CLOTH = {
  suitTop: [0x161a26, 0x1b1d22, 0x23262b, 0x2c3140, 0x3a3d45, 0x4a4f58],
  shirt: [0xe9ebee, 0xdfe7f2, 0xc9d8ea, 0xf0e4e4, 0xdce8dc, 0xe8e2d2, 0x9fb7d2],
  trousers: [0x16181d, 0x1e2230, 0x2b2f38, 0x3d4047, 0x6e6552, 0x8a7d62],
  jeans: [0x1c2a44, 0x243656, 0x30486e, 0x47607f, 0x15171b, 0x3a3f36],
  tee: [0xe6e6e2, 0x1b1c1f, 0x7d8a92, 0x9b3b34, 0x2f5d8a, 0x4d7a56, 0xc9a23f, 0x7a4f86, 0xd0d4d6, 0x5b6f7e, 0xb86a4a, 0x2d6a6a],
  bright: [0xe24a3b, 0x2f8fd0, 0xf2c230, 0x34a36a, 0xf07a2c, 0xe0559a, 0x24b3b0, 0xf4f4f0, 0x8a55c8],
  shorts: [0x8a7d62, 0x30486e, 0x16181d, 0x5e6b52, 0xb9ac8e, 0x2b2f38],
  dark: [0x101114, 0x17181c, 0x1f1c22, 0x2a1418, 0x14202a, 0x1c241c, 0x3a0f1c],
  vest: [0xe6e21f, 0xf28a1c, 0xe6e21f], scrubs: [0x2e8c8c, 0x2f6fb0, 0x4a7fa0],
};
const pick = (list, random) => list[Math.floor(random() * list.length) % list.length];

/**
 * One person: colours, kit, height and pace, for an outfit named in
 * citylife.js. `random` is a generator of numbers from 0 to 1.
 */
export function dress(outfit, random = Math.random, tones = null, style = .3, fixedMember = null) {
  const look = { outfit, skin: pick(SKIN, random), hair: pick(HAIR, random), kit: 0, top: 0, bottom: 0,
    height: clamp(1.69 + (random() + random() + random() - 1.5) * .16, 1.5, 1.95), build: .9 + random() * .25, pace: 1.25 + random() * .4 };
  // Where the mix of people round here is known (demographics.js), skin and hair are drawn from it.
  if (tones) { look.skin = drawTone(tones.skins, tones.skin, random()); look.hair = drawTone(tones.hairs, tones.hair, random()); }
  const chance = p => random() < p, wear = (...bits) => { for (const bit of bits) look.kit |= bit; };
  if (chance(.42)) wear(KIT.longHair);
  switch (outfit) {
    case 'suit': look.top = pick(CLOTH.suitTop, random); look.bottom = chance(.75) ? look.top : pick(CLOTH.trousers, random); if (chance(.3)) wear(KIT.bag); break;
    case 'office': look.top = pick(CLOTH.shirt, random); look.bottom = pick(CLOTH.trousers, random); if (chance(.45)) wear(KIT.shortSleeves); if (chance(.35)) wear(KIT.bag); if (chance(.12)) wear(KIT.backpack); break;
    case 'summer': look.top = pick(chance(.5) ? CLOTH.tee : CLOTH.bright, random); look.bottom = pick(CLOTH.shorts, random); wear(KIT.shortSleeves, KIT.shorts); if (chance(.15)) wear(KIT.cap); if (chance(.2)) wear(KIT.bag); break;
    case 'athletic': look.top = pick(CLOTH.bright, random); look.bottom = pick(CLOTH.dark, random); wear(KIT.shortSleeves); if (chance(.7)) wear(KIT.shorts); if (chance(.3)) wear(KIT.cap); look.pace += .9; break;
    case 'evening': look.top = pick(CLOTH.dark, random); look.bottom = pick(chance(.7) ? CLOTH.dark : CLOTH.jeans, random); if (chance(.5)) wear(KIT.shortSleeves); if (chance(.3)) wear(KIT.shorts); if (chance(.25)) wear(KIT.bag); break;
    case 'visitor': { const shorts = chance(.6); look.top = pick(CLOTH.bright, random); look.bottom = pick(shorts ? CLOTH.shorts : CLOTH.jeans, random); wear(KIT.shortSleeves); if (shorts) wear(KIT.shorts); if (chance(.55)) wear(KIT.backpack); if (chance(.35)) wear(KIT.cap); look.pace -= .25; break; }
    case 'worker': if (chance(.6)) { look.top = pick(CLOTH.vest, random); look.bottom = pick(CLOTH.jeans, random); wear(KIT.cap); } else { look.top = pick(CLOTH.scrubs, random); look.bottom = look.top; wear(KIT.shortSleeves); } break;
    default: look.top = pick(CLOTH.tee, random); look.bottom = pick(CLOTH.jeans, random); if (chance(.7)) wear(KIT.shortSleeves); if (chance(.18)) wear(KIT.backpack); if (chance(.15)) wear(KIT.bag); if (chance(.1)) wear(KIT.cap);
  }
  const woman = fixedMember == null ? chance(.5) : memberInfo(fixedMember).woman;
  if (woman) wear(KIT.woman);
  look.member = fixedMember ?? memberFor(random, tones, outfit, woman);
  look.height = roughHeight(look.member, random);
  look.voiceKey = look.member + '/' + Math.round(look.height * 1e9);
  // Which of their outfits they are in today follows the street (human-cast.js).
  return streetOutfit(look,random,style);
}
/** Which of the cast a look is drawn as: its own, or for a look made elsewhere one that suits it, the same each time. */
export function memberOf(look) {
  if (Number.isInteger(look.member) && look.member >= 0 && look.member < MEMBERS) return look.member;
  const random = seeded(look.top ^ (look.bottom * 7) ^ (look.hair * 13));
  const member = memberFor(random,null,look.outfit,Boolean(look.kit & KIT.woman));
  return look.member = member % KINDS < 3 ? member - member % KINDS + 3 : member;
}

/** The figure a look is drawn from: who they are, and which of their outfits they have on. */
export const figureOf = look => memberOf(look) + (look.variant || 0) * VARIANT_STEP;
/** Draw an outfit from shares such as citylife's wardrobe(). */
export function chooseOutfit(shares, random = Math.random) {
  let roll = random();
  for (const outfit of OUTFITS) { roll -= shares[outfit] || 0; if (roll <= 0) return outfit; }
  return 'casual';
}

// --- The figure -----------------------------------------------------------------------
const HIP = .93, SHOULDER = 1.42;
/**
 * One low figure, facing +Z with its feet at the origin, about 1.72 m tall.
 * `aBody` says for each vertex what it is painted as, which limb swings it,
 * which piece of kit it belongs to, and whether it is bare below a short
 * sleeve or the hem of a pair of shorts.
 */
export function personGeometry() {
  const position = [], normal = [], body = [];
  const emit = (p, n, tag) => { position.push(p[0], p[1], p[2]); normal.push(n[0], n[1], n[2]); body.push(tag[0], tag[1], tag[2], tag[3]); };
  // A tube round the Y axis through rings of [radius, y], flattened front to back.
  const tube = (rings, sides, cx, cz, depth, tag, tags = null) => {
    for (let r = 0; r + 1 < rings.length; r++) for (let s = 0; s < sides; s++) {
      const corner = (ring, side) => { const a = side / sides * TAU, [radius, y] = rings[ring]; return { p: [cx + Math.sin(a) * radius, y, cz + Math.cos(a) * radius * depth], n: [Math.sin(a), 0, Math.cos(a)] }; };
      const a = corner(r, s), b = corner(r + 1, s), c = corner(r + 1, s + 1), d = corner(r, s + 1), use = tags ? tags[r] : tag;
      for (const v of [a, d, c, a, c, b]) emit(v.p, v.n, use);
    }
    // Close the top so nothing is seen down a collar or a cuff.
    const [radius, y] = rings.at(-1);
    for (let s = 0; s < sides; s++) {
      const a0 = s / sides * TAU, a1 = (s + 1) / sides * TAU;
      for (const p of [[cx, y, cz], [cx + Math.sin(a0) * radius, y, cz + Math.cos(a0) * radius * depth], [cx + Math.sin(a1) * radius, y, cz + Math.cos(a1) * radius * depth]]) emit(p, [0, 1, 0], tags ? tags.at(-1) : tag);
    }
  };
  const ball = (radius, cx, cy, cz, sx, sy, sz, tag, from = 0, to = 1) => {
    const rows = 5, sides = 8;
    for (let r = 0; r < rows; r++) for (let s = 0; s < sides; s++) {
      const corner = (row, side) => { const v = (from + (to - from) * row / rows) * Math.PI, a = side / sides * TAU, n = [Math.sin(v) * Math.sin(a), Math.cos(v), Math.sin(v) * Math.cos(a)]; return { p: [cx + n[0] * radius * sx, cy + n[1] * radius * sy, cz + n[2] * radius * sz], n }; };
      const a = corner(r, s), b = corner(r + 1, s), c = corner(r + 1, s + 1), d = corner(r, s + 1);
      for (const v of [a, b, c, a, c, d]) emit(v.p, v.n, tag);
    }
  };
  const block = (x, y, z, w, h, d, tag) => {
    const faces = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, -1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
    for (const [n, u, v] of faces) {
      const corner = (a, b) => [x + (n[0] + u[0] * a + v[0] * b) * w / 2, y + (n[1] + u[1] * a + v[1] * b) * h / 2, z + (n[2] + u[2] * a + v[2] * b) * d / 2];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) emit(corner(a, b), n, tag);
    }
  };
  const SKIN_ = 0, TOP = 1, BOTTOM = 2, HAIR_ = 3, SHOE = 4, KITS = 5;
  // Torso, neck, head and hair.
  tube([[.115, HIP - .03], [.15, 1.08], [.172, 1.36], [.13, 1.47]], 8, 0, 0, .62, [TOP, 0, 0, 0]);
  tube([[.05, 1.46], [.046, 1.55]], 6, 0, 0, 1, [SKIN_, 0, 0, 0]);
  ball(.105, 0, 1.635, .005, .92, 1.08, 1, [SKIN_, 0, 0, 0]);
  ball(.112, 0, 1.652, -.012, .95, 1.04, 1.02, [HAIR_, 0, 0, 0], 0, .52);
  // Long hair falls to the shoulders behind.
  tube([[.085, 1.42], [.105, 1.6]], 6, 0, -.05, .55, [HAIR_, 0, 4, 0]);
  // Cap: a brim over the eyes.
  block(0, 1.7, .1, .15, .016, .13, [KITS, 0, 3, 0]);
  // Keep the uniform readable while the dressed figure is being built.
  tube([[.10,1.689],[.119,1.741],[.104,1.764]], 10, 0, 0, 1.04, [TOP,0,8,0]);
  tube([[.145,1.013],[.148,1.052]], 10, 0, 0, .70, [KITS,0,8,0]);
  block(.079,1.366,.091,.036,.044,.012,[6,0,8,0]);
  block(-.143,1.026,.034,.044,.085,.047,[KITS,0,8,0]);
  // Backpack on the back; a bag at the hip on a strap.
  block(0, 1.2, -.14, .25, .34, .11, [KITS, 0, 1, 0]);
  block(.19, .98, .02, .07, .2, .26, [KITS, 0, 2, 0]);
  for (const side of [-1, 1]) {
    const leg = side < 0 ? 1 : 2, arm = side < 0 ? 3 : 4, x = side * .085;
    // Thigh and shin, a shoe, and the hem between them that shorts stop at.
    tube([[.058, .5], [.078, HIP]], 6, x, 0, 1, [BOTTOM, leg, 0, 0]);
    tube([[.043, .09], [.058, .5]], 6, x, 0, 1, [BOTTOM, leg, 0, 2]);
    block(x, .045, .035, .085, .09, .24, [SHOE, leg, 0, 0]);
    // Upper arm, forearm and hand.
    tube([[.043, 1.13], [.055, SHOULDER]], 6, side * .215, 0, 1, [TOP, arm, 0, 0]);
    tube([[.034, .87], [.043, 1.13]], 6, side * .215, 0, 1, [TOP, arm, 0, 1]);
    ball(.04, side * .215, .83, .005, .85, 1.15, 1, [SKIN_, arm, 0, 0]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('aBody', new THREE.Float32BufferAttribute(body, 4));
  geometry.computeBoundingSphere();
  return geometry;
}

/** The material: paint by part from each instance's colours, and a walk cycle run on the GPU. */
export function createPersonMaterial() {
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .86, metalness: 0 });
  material.name = 'People';
  material.onBeforeCompile = shader => {
    shader.vertexShader = `attribute vec4 aBody;\nattribute vec3 aTop;\nattribute vec3 aBottom;\nattribute vec3 aSkin;\nattribute vec3 aHair;\nattribute vec4 aGait;\nvarying vec3 vPerson;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
	{
		// aGait: where in its stride this person is, how much it is striding, how fast, and its kit.
		float nycStride = aGait.x + uNycTime * aGait.z, nycSwing = sin( nycStride ) * aGait.y;
		float nycKit = aGait.w;
		bool nycBareArm = mod( floor( nycKit / 16.0 ), 2.0 ) > 0.5, nycBareLeg = mod( floor( nycKit / 32.0 ), 2.0 ) > 0.5;
		vPerson = aBody.x < 0.5 ? aSkin : aBody.x < 1.5 ? aTop : aBody.x < 2.5 ? aBottom : aBody.x < 3.5 ? aHair : aBody.x < 4.5 ? vec3( 0.03, 0.03, 0.032 ) : vec3( 0.06, 0.062, 0.07 );
		if ( ( aBody.w > 0.5 && aBody.w < 1.5 && nycBareArm ) || ( aBody.w > 1.5 && nycBareLeg ) ) vPerson = aSkin;
		if ( aBody.x > 5.5 ) vPerson = vec3( .61, .63, .60 );
		// Kit this person does not carry is folded away inside the body.
		if ( aBody.z > 0.5 && mod( floor( nycKit / exp2( aBody.z - 1.0 ) ), 2.0 ) < 0.5 ) transformed = vec3( 0.0, 1.2, 0.0 );
		if ( aGait.y < -0.5 && aGait.y > -1.5 ) {
			vec3 standing = transformed;
			float thigh = ${HIP.toFixed(2)} - 0.50;
			if ( aBody.y > 0.5 && aBody.y < 2.5 ) {
				if ( aBody.w > 1.5 || aBody.x > 3.5 ) transformed.z += thigh;
				else transformed.yz = vec2( 0.50 + transformed.z, ${HIP.toFixed(2)} - transformed.y );
			} else transformed.y -= thigh;
			transformed = mix( standing, transformed, aGait.z );
		}
		// Legs swing from the hip and arms from the shoulder, opposite arm to leg.
		else if ( aBody.y > 0.5 ) {
			bool nycArm = aBody.y > 2.5;
			float nycSide = ( aBody.y < 1.5 || ( aBody.y > 3.5 ) ) ? 1.0 : -1.0, nycPivot = nycArm ? ${SHOULDER.toFixed(2)} : ${HIP.toFixed(2)};
			float nycTurn = nycSwing * nycSide * ( nycArm ? 0.5 : 0.62 ), nycCos, nycSin;
			if (nycArm && aGait.y < -2.5) nycTurn = aGait.y < -3.5 ? -1.35 : -2.8;
			nycCos = cos(nycTurn); nycSin = sin(nycTurn);
			vec2 nycArmYZ = vec2( transformed.y - nycPivot, transformed.z );
			transformed.y = nycPivot + nycArmYZ.x * nycCos - nycArmYZ.y * nycSin;
			transformed.z = nycArmYZ.x * nycSin + nycArmYZ.y * nycCos;
		}
		// The body rises a little at each footfall.
		transformed.y += ( 1.0 - cos( 2.0 * nycStride ) ) * 0.011 * max( aGait.y, 0.0 );
	}`);
    shader.fragmentShader = `varying vec3 vPerson;\n${shader.fragmentShader}`.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vPerson;');
  };
  return material;
}

// --- Where they walk ------------------------------------------------------------------
/** The point `s` metres along a run, and the kerb's outward normal there. */
export function along(run, s) {
  const lengths = run.lengths, distance = clamp(s, 0, run.length);
  let i = 0;
  while (i < lengths.length - 2 && lengths[i + 1] < distance) i++;
  const a = run.points[i], b = run.points[i + 1], span = lengths[i + 1] - lengths[i] || 1, t = (distance - lengths[i]) / span;
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, nx: run.normals[i][0], nz: run.normals[i][1], tx: (b[0] - a[0]) / span, tz: (b[1] - a[1]) / span };
}

/**
 * Join stretches of sidewalk into a network. From either end of a run a
 * walker may turn onto a run that starts within a few metres, or cross to one
 * whose end faces it over a roadway, if `isRoad(x, z)` says the middle of the
 * way between is carriageway. Links are found when first asked for.
 */
export function createWalkNetwork(walks, { isRoad = () => true } = {}) {
  const cell = 16, grid = new Map(), ends = [];
  for (const run of walks) for (const end of [0, 1]) {
    const point = run.points[end ? run.points.length - 1 : 0], entry = { run, end, x: point[0], z: point[1] };
    ends.push(entry);
    const key = `${Math.floor(entry.x / cell)},${Math.floor(entry.z / cell)}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(entry);
  }
  const links = new Map();
  function linksFrom(run, end) {
    if (run.stair && end) return []; // Rail across the top landing.
    const key = `${run.id}|${end}`;
    if (links.has(key)) return links.get(key);
    const here = along(run, end ? run.length : 0), found = new Map();
    // The way a walker is going on arriving at this end.
    const dx = end ? here.tx : -here.tx, dz = end ? here.tz : -here.tz;
    for (let gx = Math.floor((here.x - 32) / cell); gx <= Math.floor((here.x + 32) / cell); gx++) for (let gz = Math.floor((here.z - 32) / cell); gz <= Math.floor((here.z + 32) / cell); gz++) {
      for (const other of grid.get(`${gx},${gz}`) || []) {
        if (other.run === run || (other.run.stair && other.end)) continue;
        const vx = other.x - here.x, vz = other.z - here.z, d = Math.hypot(vx, vz);
        if (d > 32 || ((run.stair || other.run.stair) && (d>5 || !run.plaza || !other.run.plaza))) continue;
        let kind = null;
        if (d < 7.5) kind = 'turn';
        else {
          // Straight on over the cross street, or square across one's own.
          const ahead = (vx * dx + vz * dz) / d, across = (vx * here.nx + vz * here.nz) / d;
          // Not corner to opposite corner: that is only walked where every light is red.
          if ((ahead > .93 || across > .93) && isRoad(here.x + vx * .5, here.z + vz * .5)) kind = 'cross';
        }
        if (!kind) continue;
        const known = found.get(other.run);
        if (!known || d < known.distance) found.set(other.run, { kind, run: other.run, end: other.end, distance: d, from: [here.x, here.z], to: [other.x, other.z] });
      }
    }
    const list = [...found.values()];
    links.set(key, list);
    return list;
  }
  return { walks, ends, linksFrom };
}

// --- The crowd ---------------------------------------------------------------------------
/**
 * People on the sidewalks around `focus`.
 *
 * `life` is citylife's lookup (crowding and wardrobe); `heightAt(x, z)` the
 * surface a person stands on; `isRoad(x, z)` whether a point is carriageway.
 */
export function createCrowd({ scene = null, life, boroughs = [], heightAt = () => 0, isRoad = assumedRoad, blocked = () => false, sees = null, capacity = 240, range = 120, random = seeded(20260712), castOnly = false } = {}) {
  let geometry = personGeometry(), material = createPersonMaterial(), figures = null;
  // Two draws: the modelled figures have a man's body and a woman's, and each person is drawn with their own.
  // Until the figures arrive everyone is in the first.
  const INSTANCED = [['aTop', 3], ['aBottom', 3], ['aSkin', 3], ['aHair', 3], ['aGait', 4]];
  const sink = (shape, name) => {
    const mesh = new THREE.InstancedMesh(shape, material, capacity + 160);
    mesh.name = name; mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    const made = {};
    for (const [attribute, size] of INSTANCED) { const a = new THREE.InstancedBufferAttribute(new Float32Array((capacity + 160) * size), size); a.setUsage(THREE.DynamicDrawUsage); shape.setAttribute(attribute, a); made[attribute] = a; }
    return { mesh, tops: made.aTop, bottoms: made.aBottom, skins: made.aSkin, hairs: made.aHair, gaits: made.aGait, count: 0 };
  };
  let other = geometry.clone();
  const sinks = [sink(geometry, 'People'), sink(other, 'People, the other body')], mesh = sinks[0].mesh;
  mesh.add(sinks[1].mesh);
  scene?.add(mesh);
  const people = [], crossing = [], threats = [], struck = [], bumps = [];
  const neighbours = new PedestrianGrid(),pairs=createWalkingPairs();
  const residents = createStreetPopulation(boroughs,seeded(20260310)), encountered = new Set(), localRuns = new Map(), ridingResidents = new Set();
  let meetingKey=null, meetingPlace=null, departingGuest=null, visitingGuest=null;
  let damage = 0, scares = 0, counterblow = null, disarm = false, playerNow = null;
  // Cars somebody got back into this frame, having got out of them to have it out with the player.
  const boarded = [];
  // Figures that are not of the crowd but are drawn with it: the player, and whoever serves in a shop.
  let extras = [], extraBodies = [];
  let network = null, source = null, balanceTimer = 0, filled = false, lastFocus = null;
  const matrix = new THREE.Matrix4(), place = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), colour = new THREE.Color();
  const fallenPose = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

  const fallAxis=new THREE.Vector3(),fallTurn=new THREE.Quaternion();
  function tiltFallingFigure(r,height){
    if(!r?.fall || r.forward==null){turn.multiply(fallenPose);place.y+=.24;return;}
    const angle=(r.angle+r.rock)*(1-Math.min(1,r.recover/1.5));
    fallAxis.set(r.forward,0,-r.side).normalize();
    turn.multiply(fallTurn.setFromAxisAngle(fallAxis,angle));
    place.y+=height*.13*Math.sin(angle);
  }

  // A stopped driver occupies the same space as a parked car. Walkers
  // check many possible footsteps, so bin the actual body footprints once
  // before placing new people or choosing a way around a blocked sidewalk.
  const stopped=new Map(),moving=new Map(),buckets=[];
  const streetVehicles=[],underWay=[],noTraffic=[];
  const cell=(i,j)=>i*65536+j;
  function bin(grid,key,motion){
    let values=grid.get(key);
    if(!values)grid.set(key,values=buckets.pop()||[]);
    values.push(motion);
  }
  function recycle(grid){
    for(const values of grid.values()){values.length=0;buckets.push(values);}
    grid.clear();
  }
  // Keep the original car order for simultaneous arrivals. Each moving
  // vehicle is in every cell in reach, so one lookup covers a walker
  // even across a corner. Small traffic sets cost less to scan directly.
  const noticeRange=30;
  const wakeRange=({car,speed})=>car.controlled || car._loose>0 ? noticeRange : 4.5+speed*.17;
  function nearbyTraffic(x,z){
    return moving.size ? moving.get(cell(Math.floor(x/noticeRange),Math.floor(z/noticeRange)))||noTraffic : underWay;
  }
  function indexTraffic(cars,player){
    recycle(stopped);recycle(moving);
    streetVehicles.length=underWay.length=0;
    const insert=car=>{
      const motion=vehicleMotion(car);
      if(motion.speed>=1)underWay.push(motion);
      if(car.mode==='skate')return;
      streetVehicles.push(motion);
      if(motion.speed>=1.4)return;
      const design=car.identity?.asset?.design;
      motion.l=(design?.L||4.6)*.5;motion.w=(design?.W||1.9)*.5;
      const reach=Math.hypot(motion.l,motion.w)+.52;
      for(let i=Math.floor((car.x-reach)/8);i<=Math.floor((car.x+reach)/8);i++){
        for(let j=Math.floor((car.z-reach)/8);j<=Math.floor((car.z+reach)/8);j++){
          bin(stopped,cell(i,j),motion);
        }
      }
    };
    for(const car of cars)insert(car);
    if(player?.mode==='skate' || player?.mode==='drive' &&
       !cars.some(car=>car===player || player.vehicleId!=null && car.id===player.vehicleId))insert(player);
    if(underWay.length<10 || underWay.some(m=>wakeRange(m)>noticeRange))return;
    for(const motion of underWay){
      const i=Math.floor(motion.car.x/noticeRange),j=Math.floor(motion.car.z/noticeRange);
      for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++)bin(moving,cell(i+di,j+dj),motion);
    }
  }
  function bodyBlocked(person,x,z){
    const r=pedestrianRadius(person);
    const vehicles=stopped.get(cell(Math.floor(x/8),Math.floor(z/8)));
    if(vehicles)for(const {car,sin,cos,w,l} of vehicles){
      if(!trafficAtHeight(car,person.y))continue;
      const dx=x-car.x,dz=z-car.z;
      const clearance=Math.max(Math.abs(dx*cos-dz*sin)-w,Math.abs(dx*sin+dz*cos)-l);
      if(clearance>=r)continue;
      // If the driver has just rolled into the walker's space, allow
      // steps which reduce the overlap. Never spawn a body in the cabin.
      const px=person.x-car.x,pz=person.z-car.z;
      if(clearance<=Math.max(Math.abs(px*cos-pz*sin)-w,Math.abs(px*sin+pz*cos)-l)+.000001)return true;
    }
    return blocked(x,z,person.y,r,person);
  }
  function pauseOnPlaza(person) {
    person.state='rest';
    person.wait=18+random()*36;
    person.walkSpeed=0;
    const at=along(person.run,person.s);
    // On the red steps, the view is south down Broadway.
    person.heading=person.run.stair ? Math.atan2(-at.tx,-at.tz)+(random()-.5)*.9 : random()*TAU;
  }

  function beside(person,s,lane,way,previous){
    const candidate={run:person.run,s,lane,way,look:person.look};
    locate(candidate);
    const {x,z}=candidate;
    candidate.y=heightAt(x,z);
    if(!hasStandingRoom(candidate,neighbours.around(candidate).filter(p=>p!==previous)) ||
        !onSidewalk(candidate,x,z) || (isRoad!==assumedRoad && isRoad(x,z)))return;
    candidate.tickX=x;candidate.tickZ=z;
    return candidate;
  }

  function spawn(run, hours, start = 0, end = run.length, resident = null, refill = false) {
    const draw = resident ? seeded(resident.id+9001) : random;
    const s = start+draw()*(end-start);
    const at = along(run, s);
    // Returning residents keep their cast member across wardrobe and time-of-day changes.
    const fixedMember = resident
      ? memberFor(seeded(resident.id + 9001), life.tones?.(resident.x, resident.z, 12), 'casual')
      : null;
    const style=life.style?.(at.x,at.z,hours) ?? .3;
    const look = dress(chooseOutfit(life.wardrobe(at.x, at.z, hours), draw), draw,
      life.tones?.(at.x, at.z, hours), style, fixedMember);
    const person = { run, s, way: random() < .5 ? 1 : -1, lane: clamp(.55 + random() * Math.max(.2, run.depth - .9), .5, Math.max(.55, run.depth - .25)), look,
      state: 'walk', hop: null, wait: 0, bold: random() < .6, phase: random() * TAU, clip: null, time: random() * 3, fade: 0, once: false, y: null, sample: random() * .25, age: 0, shove: [0, 0], x: at.x, z: at.z, heading: 0 };
    const prefersBreak=resident && resident.id%3===0 && run.depth>=2.4;
    for (let attempt = 0; attempt < 12; attempt++) {
      const takingBreak=prefersBreak && attempt<4;
      if(takingBreak)person.lane=run.depth-.45;
      locate(person);
      person.y = heightAt(person.x,person.z);
      const nearby=neighbours.around(person);
      const crowded=refill && nearby.filter(other=>other.state==='wait' || other.state==='rest' ||
        (other.walkSpeed ?? other.speed ?? 0)<.18).length>=4;
      if ((!resident || (Math.hypot(resident.x-person.x,resident.z-person.z)<=60 && resident.contains(person.x,person.z))) &&
          !crowded && hasStandingRoom(person,nearby) && !bodyBlocked(person,person.x,person.z)) {
        if(resident)person.resident=resident;
        else separateOutfits(look,neighbours.around(person,18),style);
        if(takingBreak){
          person.state='rest';person.wait=8+draw()*18;person.walkSpeed=0;
          const kerb=along(run,person.s);
          person.heading=Math.atan2(kerb.nx,kerb.nz);
        }
        if(run.plaza && !resident && draw()<.75)pauseOnPlaza(person);
        person.tickX=person.x;person.tickZ=person.z;
        return person;
      }
      person.s = start+draw()*(end-start);
      const inset=Math.min(.5,run.depth/2);
      person.lane=inset+draw()*Math.max(0,run.depth-.35-inset);
    }
    return null;
  }

  function bringInResidents(walks,focus,hours,visible) {
    if(!residents.total)return;
    const nearby=residents.near(focus.x,focus.z,range);
    const here=new Set(nearby.map(p=>p.id));
    for(const id of encountered)if(!here.has(id))encountered.delete(id);
    for(const id of localRuns.keys())if(!here.has(id))localRuns.delete(id);
    for(const person of people)if(person.resident && here.has(person.resident.id))encountered.add(person.resident.id);
    for(const resident of nearby){
      if(people.length>=capacity)break;
      if(encountered.has(resident.id) || ridingResidents.has(resident.id) || meetingKey==='resident/'+resident.id)continue;
      if(!localRuns.has(resident.id)){
        let best=null, distance=60;
        for(const run of walks){
          if(run.length<6)continue;
          const at=projectRun(run,resident.x,resident.z);
          if(at.distance>=distance)continue;
          const point=along(run,at.s);
          if(!resident.contains(point.x-point.nx*.6,point.z-point.nz*.6))continue;
          best={run,s:at.s,point};distance=at.distance;
        }
        localRuns.set(resident.id,best);
      }
      const entry=localRuns.get(resident.id);
      if(!entry || (filled && entry.run.peopled && visible(entry.point)))continue;
      const {run,s}=entry;
      const person=spawn(run,hours,clamp(s-2,1,run.length-1),clamp(s+2,1,run.length-1),resident);
      if(!person || Math.hypot(person.x-focus.x,person.z-focus.z)>range || (filled && run.peopled && visible(person)))continue;
      encountered.add(resident.id);people.push(person);neighbours.put(person);
    }
  }

  /** Signal shown to someone crossing from `from` to `to`, and the junction it belongs to. */
  function signalFor(from, to, junctions, time) {
    const mx = (from[0] + to[0]) / 2, mz = (from[1] + to[1]) / 2, heading = Math.atan2(to[0] - from[0], to[1] - from[1]);
    let nearest = null, best = 30;
    for (const junction of junctions) { const d = Math.hypot(junction.x - mx, junction.z - mz); if (d < best) { best = d; nearest = junction; } }
    if (!nearest || nearest.plan.control !== 'signal') return null;
    // The street being crossed is the one the crossing runs square to.
    let arm = -1, square = 0;
    nearest.arms.forEach((candidate, i) => { const value = Math.abs(Math.sin(candidate.angle - heading)); if (value > square && nearest.plan.groups[i] >= 0) { square = value; arm = i; } });
    return arm < 0 ? null : crossingAspect(nearest.plan, nearest.plan.groups[arm], time).aspect;
  }

  function sidewalkBounds(person,at) {
    const laneAt = (x,z) => (at.x-x)*at.nx + (at.z-z)*at.nz;
    const lane = laneAt(person.x,person.z), run = person.run;
    const min = Math.min(.32,lane), max = Math.max(run.depth-.28,lane);
    const startS = person.s + (person.x-at.x)*at.tx + (person.z-at.z)*at.tz;
    return (x,z) => {
      const depth = laneAt(x,z), s = at.tx*(x-at.x)+at.tz*(z-at.z)+person.s;
      return depth >= min-.001 && depth <= max+.001 && s >= Math.min(0,startS) && s <= Math.max(run.length,startS) && !bodyBlocked(person,x,z);
    };
  }

  const obstacles = [];
  const passages = new WeakMap();
  let walkingTime = 0;
  // Lane depth increases away from the curb. Its sign on the walker's right
  // depends on both the surveyed normal and the direction of travel.
  const rightAcrossSidewalk = (person,at) => Math.sign((at.tz*at.nx-at.tx*at.nz)*person.way);
  function streamLane(person,at) {
    const half = person.run.depth/2;
    const files = Math.max(1,Math.floor(half/.72));
    const index = clamp(Math.floor(person.lane*files/person.run.depth),0,files-1);
    const offset = rightAcrossSidewalk(person,at)>0 ? half : 0;
    return offset+(index+.5)*half/files;
  }
  function passingLane(person,lead,at,others,onWalk) {
    const leadLane=(at.x-lead.x)*at.nx+(at.z-lead.z)*at.nz;
    const width=pedestrianRadius(person)+pedestrianRadius(lead)+.16;
    const right=rightAcrossSidewalk(person,at);
    for(const side of [right,-right]){
      const lane=leadLane+side*width;
      if(lane<.32 || lane>person.run.depth-.28)continue;
      const x=lead.x-at.nx*(lane-leadLane),z=lead.z-at.nz*(lane-leadLane);
      // Leave space alongside the leader and for merging back ahead of them.
      const occupied=others.some(p=>p!==lead &&
        Math.abs((p.x-x)*at.nx+(p.z-z)*at.nz)<pedestrianRadius(person)+pedestrianRadius(p)+.15 &&
        Math.abs((p.x-x)*at.tx+(p.z-z)*at.tz)<2.6);
      if(!occupied && onWalk(x,z))return lane;
    }
    return null;
  }

  // A gap just one body wide needs space for people coming out as well as
  // those going in. Register the obstructed stretch only when two files meet.
  function registerPassage(person, sectionS, wallLane, firstLane, lastLane, others) {
    const run=person.run;
    if(lastLane-firstLane>=2*pedestrianRadius(person)+.12 ||
        !others.some(p=>p.run===run && p.state==='walk' && p.way!==person.way))return;
    let gates=passages.get(run);
    if(!gates)passages.set(run,gates=[]);
    const gate=gates.find(g=>sectionS>=g.start-.5 && sectionS<=g.end+.5);
    if(gate){gate.probed=walkingTime;return;}
    const edge=way=>{
      let s=sectionS;
      for(let n=0;n<20;n++){
        const next=clamp(s+way*.4,0,run.length), p=along(run,next);
        if(next===s || !bodyBlocked(person,p.x-p.nx*wallLane,p.z-p.nz*wallLane))break;
        s=next;
      }
      return s;
    };
    gates.push({start:edge(-1),end:edge(1),lane:(firstLane+lastLane)/2,firstLane,lastLane,
      way:person.way,users:new Set(),probed:walkingTime,waitingSince:null,lastWait:-Infinity});
  }

  function passageFor(person,depth) {
    const gates=passages.get(person.run);
    if(!gates)return null;
    for(let i=gates.length-1;i>=0;i--){
      const gate=gates[i];
      if(walkingTime-gate.probed>6 && !gate.users.size){gates.splice(i,1);continue;}
      const exit=p=>p.way===1 ? gate.end : gate.start;
      if(gate.updatedAt!==walkingTime){
        gate.updatedAt=walkingTime;
        for(const traveller of gate.users){
          const beyond=traveller.way*(traveller.s-exit(traveller));
          // The last traveller must clear the waiting line before it can
          // reverse into the opening. Otherwise both files meet at its outlet.
          const left=traveller.state!=='walk' || traveller.run!==person.run || traveller.way!==gate.way || !people.includes(traveller);
          if(left || beyond>11){gate.users.delete(traveller);continue;}
          if(beyond<=1.5)continue;
          const waitingLine=people.some(other=>{
            const ahead=(other.s-traveller.s)*traveller.way;
            return other.state==='walk' && other.run===traveller.run && other.way!==traveller.way && ahead>-.8 && ahead<4.5;
          });
          if(!waitingLine)gate.users.delete(traveller);
        }
      }
      const throughLane=depth>=gate.firstLane-.01 && depth<=gate.lastLane+.01 ? depth : gate.lane;
      if(gate.users.has(person))return {lane:throughLane};
      const entry=person.way===1 ? gate.start : gate.end;
      if(person.way*(entry-person.s)>7 || person.way*(person.s-exit(person))>0)continue;
      if(!gate.users.size && (gate.waitingSince!==null || walkingTime-gate.lastWait>.6)){
        gate.way=gate.waitingSince!==null ? -gate.way : person.way;
        gate.waitingSince=null;gate.lastWait=walkingTime;
      }
      if(person.way===gate.way && (gate.waitingSince===null || walkingTime-gate.waitingSince<2)){
        gate.users.add(person);return {lane:throughLane};
      }
      if(person.way!==gate.way){gate.waitingSince??=walkingTime;gate.lastWait=walkingTime;}
      // Stand on the obstructed side of the pavement, before its entrance.
      // A person already in the throat backs out before changing lanes.
      const stop=clamp(entry-person.way*1.25,0,person.run.length);
      const waitingS=person.way*(person.s-stop)>0 ? stop : person.s;
      const side=gate.lane>person.run.depth/2 ? -1 : 1;
      const clearLane=clamp(gate.lane+side*1.05,.32,person.run.depth-.28);
      const waitingLane=side<0 ? Math.min(clearLane,depth) : Math.max(clearLane,depth);
      return {lane:person.way*(person.s-entry)>.1 ? gate.lane : waitingLane,waitingS};
    }
    return null;
  }

  // Probe the walking line ahead, then search the sidewalk width at an obstruction.
  // Hold the detour past the obstruction so the rest of the file can follow.
  function routePastObstacle(person,preferred,at,others) {
    const {run,s,way}=person;
    let detour=person.detour;
    if(detour && (detour.run!==run || detour.way!==way))detour=person.detour=null;
    if(detour && way*(detour.end-s)>0)return detour;
    if(person.age<(person.probeAt ?? (person.phase||0)*.45/TAU))return detour;
    person.probeAt=person.age+.45;
    const occupied=(p,lane)=>bodyBlocked(person,p.x-p.nx*lane,p.z-p.nz*lane);
    const depth=(at.x-person.x)*at.nx+(at.z-person.z)*at.nz;
    const slowing=person.forwardPace<person.look.pace*.75;
    for(const advance of detour || slowing ? [0,.35,.7,1.05,1.4] : [1.4]){
      const ahead=clamp(s+way*advance,0,run.length);
      const section=along(run,ahead);
      if(!occupied(section,preferred) && (detour || !occupied(section,depth)))continue;
      const min=Math.min(.32,run.depth/2), max=Math.max(min,run.depth-.28);
      const slots=Math.max(1,Math.ceil((max-min)/.3));
      let best=null, distance=Infinity, firstLane=Infinity,lastLane=-Infinity;
      for(let n=0;n<=slots;n++){
        const lane=min+n*(max-min)/slots;
        if(occupied(section,lane))continue;
        firstLane=Math.min(firstLane,lane);lastLane=lane;
        if(occupied(at,lane))continue;
        const d=Math.abs(depth-lane);
        if(d<distance){best=lane;distance=d;}
      }
      if(best!==null){
        registerPassage(person,ahead,occupied(section,preferred) ? preferred : depth,firstLane,lastLane,others);
        return person.detour={run,way,lane:best,end:ahead+way*.9};
      }
      if(firstLane===Infinity && advance>0){
        if(startRoadDetour(person))return null;
        person.way=-way;person.pass=null;person.detour=null;
        person.steerX=person.steerZ=0;
        return null;
      }
    }
    person.detour=null;
    return null;
  }

  function walkSidewalk(person,at,others,onWalk,dt) {
    const {run,way,look}=person, fx=at.tx*way,fz=at.tz*way, radius=pedestrianRadius(person);
    if(run.depth>=1.5 && others.some(p=>p.run===run && p.state==='walk' && p.way!==way &&
        (p.x-person.x)*fx+(p.z-person.z)*fz>-.8)){
      person.keepRightUntil=person.age+3;
    }
    const keepRight=person.age<person.keepRightUntil;
    const laneDepth=(at.x-person.x)*at.nx+(at.z-person.z)*at.nz;
    const company=walkingCompany(person);
    const preferred=keepRight ? streamLane(person,at) : company?.lane??person.lane;
    let pass=person.pass;
    if(pass && (keepRight || pass.lead.state!=='walk' || pass.lead.run!==run || pass.lead.way!==way || !others.includes(pass.lead) ||
        (pass.lead.x-person.x)*fx+(pass.lead.z-person.z)*fz < -1.1))pass=person.pass=null;
    const comfortable=person.limp?Math.min(look.pace,recoveryPace(person)):person.streetRole?.run||company?.pace||look.pace;
    let pace=comfortable, lead=null, nearest=Infinity;
    obstacles.length=0;
    for(const p of others){
      if(p.run!==run || p.way!==way || (p.state!=='walk' && p.state!=='wait')){
        obstacles.push(p);
        continue;
      }
      const dx=(p.tickX??p.x)-person.x,dz=(p.tickZ??p.z)-person.z, ahead=dx*fx+dz*fz;
      const side=Math.abs(dx*fz-dz*fx), gap=radius+pedestrianRadius(p)+.025;
      // When two files merge, the walker already in the destination file has
      // priority. The other drops in behind instead of pushing sideways.
      const otherLane=laneDepth-dx*at.nx-dz*at.nz;
      // At a bottleneck the walker already in the opening can go first,
      // even if someone waiting beside them is a few centimetres ahead.
      if(person.detour && p.detour && side>gap*.55 &&
          Math.abs(otherLane-person.detour.lane)>Math.abs(laneDepth-person.detour.lane)+.15)continue;
      const merging=keepRight && side<1.8 && streamLane(p,at)===preferred;
      if(ahead>2.5 || (!merging && side>=gap+.06))continue;
      if(Math.abs(ahead)<.1 && merging){
        if(Math.abs(otherLane-preferred)>=Math.abs(laneDepth-preferred))continue;
      }else if(ahead<=0)continue;
      const space=ahead-(merging ? gap : Math.sqrt(Math.max(0,gap*gap-side*side)));
      const speed=p.state==='wait' ? 0 : p.tickPace ?? p.look.pace;
      // Match the moving leader at a short headway. Extra room lets the
      // follower close the gap, including when the front of a queue restarts.
      if(p!==pass?.lead)pace=Math.min(pace,Math.max(0,.7*speed+2.2*(space-.05)));
      if(ahead<nearest){lead=p;nearest=ahead;}
    }
    if(!keepRight && !pass && lead?.state==='walk' && lead!==company?.friend && comfortable>lead.look.pace+.38 && nearest<1.9 &&
        Math.min(person.s,run.length-person.s)>4 && person.age>=(person.checkPassAt||0)){
      const lane=passingLane(person,lead,at,others,onWalk);
      if(lane!==null)pass=person.pass={lead,lane};
      person.checkPassAt=person.age+.5;
    }
    if(pass)obstacles.push(pass.lead);
    const detour=routePastObstacle(person,pass?.lane ?? preferred,at,others);
    if(person.way!==way || person.roadDetour)return false;
    const passage=passageFor(person,laneDepth);
    if(passage){
      const forward=Math.abs(passage.lane-laneDepth)>.12 ? .06 : 1.55;
      const target=along(run,passage.waitingS ?? person.s+way*forward);
      walkTowards(person,target.x-target.nx*passage.lane,target.z-target.nz*passage.lane,comfortable*dt,others,onWalk,others,dt,fx,fz);
      person.forwardPace=clamp(((person.x-person.tickX)*fx+(person.z-person.tickZ)*fz)/dt,0,look.pace);
      return passage.waitingS!==undefined;
    }
    const lane=detour?.lane ?? pass?.lane ?? preferred;
    // Even a stopped file can ease sideways into a gap. Limit longitudinal
    // speed independently so a merge does not require walking into the leader.
    const merging=(keepRight || detour) && Math.abs(lane-laneDepth)>.06;
    const wanted=(merging ? Math.min(comfortable,Math.hypot(pace,lane-laneDepth)) : pace)*dt;
    const sight=detour && merging ? .04 : merging ? Math.max(.015,pace) : 1.55;
    const goal=along(run,person.s+way*Math.max(sight,wanted));
    const hazards=obstacles.length===others.length ? others : obstacles;
    walkTowards(person,goal.x-goal.nx*lane,goal.z-goal.nz*lane,wanted,others,onWalk,hazards,dt,fx,fz);
    person.forwardPace=clamp(((person.x-person.tickX)*fx+(person.z-person.tickZ)*fz)/dt,0,look.pace);
    return Boolean(lead && pace<.12 && !detour);
  }

  function onSidewalk(person,x,z) {
    const run=person.run, {s}=projectRun(run,x,z), at=along(run,s);
    const depth=(at.x-x)*at.nx+(at.z-z)*at.nz;
    const alongRun=(x-at.x)*at.tx+(z-at.z)*at.tz+s;
    return alongRun>=.015 && alongRun<=run.length-.015 && depth>=Math.min(.32,run.depth/2) &&
      depth<=Math.max(run.depth/2,run.depth-.28) && !bodyBlocked(person,x,z);
  }

  function onCurbRoute(person,x,z) {
    const {run}=person, {s}=projectRun(run,x,z), at=along(run,s);
    const depth=(at.x-x)*at.nx+(at.z-z)*at.nz;
    const alongRun=(x-at.x)*at.tx+(z-at.z)*at.tz+s;
    if(alongRun<.015 || alongRun>run.length-.015 || depth>Math.max(run.depth/2,run.depth-.28) ||
        depth < -ROAD_DETOUR_WIDTH || bodyBlocked(person,x,z))return false;
    if(depth>=0)return true;
    return isRoad(x,z) && Math.abs(heightAt(x,z,person.y)-heightAt(at.x,at.z,person.y))<.65;
  }

  function startRoadDetour(person) {
    const {run,s,way}=person;
    const ahead=way>0?run.length-s:s;
    if(isRoad===assumedRoad || run.plaza || ahead<2.5 || person.age<(person.roadRetryAt||0))return false;
    person.roadRetryAt=person.age+2;
    const nearby=neighbours.around(person,12,[]);
    const clear=routeSpace(person,nearby);
    const blocked=(x,z)=>!onCurbRoute(person,x,z) || !clear(x,z);
    for(const reach of [5,8]){
      const at=along(run,s+way*Math.min(reach,ahead-.35)), lane=Math.min(.6,run.depth/2);
      const goal={x:at.x-at.nx*lane,z:at.z-at.nz*lane};
      if(blocked(goal.x,goal.z))continue;
      const path=localWalkRoute(person,goal,blocked,.4,23), last=path.at(-1);
      if(!last || Math.hypot(last.x-goal.x,last.z-goal.z)>.4 || !path.some(p=>isRoad(p.x,p.z)))continue;
      path.push(goal);
      const start={x:person.x,z:person.z};
      const turns=smoothWalkRoute(start,path,blocked,isRoad);
      person.roadDetour={path:turns,start,index:0,until:person.age+8};
      person.detour=person.pass=person.walkCheck=null;
      person.steerX=person.steerZ=0;
      return true;
    }
    return false;
  }

  function roadRouteClear(person,path,pace) {
    let delay=0, x=person.x,z=person.z;
    for(const point of path){
      const dx=point.x-x,dz=point.z-z,duration=Math.hypot(dx,dz)/pace;
      if(isRoad(x,z) || isRoad(point.x,point.z)){
        for(const motion of streetVehicles){
          const {car,speed}=motion;
          if(!trafficAtHeight(car,person.y))continue;
          const reach=speed*(delay+duration)+8;
          if(Math.abs(car.x-x)>reach || Math.abs(car.z-z)>reach)continue;
          const width=(car.identity?.asset?.design?.W??1.9)/2+.47;
          const length=(car.identity?.asset?.design?.L??4.6)/2+.45+Math.min(3,speed*.35);
          if(vehicleSweepsPath(motion,x,z,dx,dz,duration,delay,width,length))return false;
        }
      }
      x=point.x;z=point.z;delay+=duration;
    }
    return true;
  }

  function followRoadDetour(person,others,dt) {
    const route=person.roadDetour;
    if(!route)return false;
    const inRoad=isRoad(person.x,person.z);
    const pace=Math.max(1.2,person.look.pace*1.15);
    let next=route.path[route.index];
    if((inRoad || isRoad(next.x,next.z)) && !roadRouteClear(person,route.path.slice(route.index),pace)){
      // If a new hazard arrives after we step off the curb, retrace the route
      // to the sidewalk when clear. Only wait in the street if boxed in.
      if(inRoad && !route.returning){
        const back=route.path.slice(0,route.index).reverse().concat(route.start);
        if(roadRouteClear(person,back,pace)){
          route.path=back;route.index=0;route.returning=true;next=back[0];
        }
      }
      if(!inRoad || !roadRouteClear(person,[next],pace)){
        person.steerX=person.steerZ=person.forwardPace=0;
        if(!inRoad && person.age>=route.until){person.roadDetour=null;person.way=-person.way;}
        return true;
      }
    }
    const previousS=person.s;
    const before=Math.hypot(next.x-person.x,next.z-person.z);
    walkTowards(person,next.x,next.z,pace*dt,others,(x,z)=>onCurbRoute(person,x,z) &&
      (!isRoad(x,z) || roadRouteClear(person,[{x,z}],pace)),others,dt);
    const remaining=Math.hypot(next.x-person.x,next.z-person.z);
    if(remaining<(route.closest??before)-.035 || route.target!==next){
      route.target=next;route.closest=remaining;route.until=person.age+8;
    }
    person.s=projectRun(person.run,person.x,person.z).s;
    person.forwardPace=Math.max(0,(person.s-previousS)*person.way/dt);
    if(remaining<.08 && ++route.index===route.path.length){
      person.roadDetour=null;
    }else if(!inRoad && person.age>=route.until){
      person.roadDetour=null;person.way=-person.way;
    }
    return true;
  }

  function watchSidewalkProgress(person,others,yielding) {
    const check=person.walkCheck;
    if(person.look.pace<.2 || (yielding && isRoad===assumedRoad)){person.walkCheck=null;return;}
    // Count distance from a fixed point, so quick shuffles do not reset it.
    if(!check || Math.hypot(person.x-check.x,person.z-check.z)>.65){
      person.walkCheck={x:person.x,z:person.z,since:person.age};
      return;
    }
    if(person.age-check.since<(yielding?6:1.7)+(person.phase||0)% .35)return;
    const {run,s,way}=person, lane=clamp(person.lane,.32,Math.max(.32,run.depth-.28));
    const stationary=others.filter(p=>(p.walkSpeed ?? p.speed ?? 0)<.18);
    const clear=routeSpace(person,stationary);
    const blocked=(x,z)=>!onSidewalk(person,x,z) || !clear(x,z);
    const routeTo=offset=>{
      const at=along(run,s+way*offset);
      return localWalkRoute(person,{x:at.x-at.nx*lane,z:at.z-at.nz*lane},blocked,.55,16);
    };
    // When the start is flush against a post the open wedge behind
    // a walker can fall between all four directions of the search grid.
    // Test one stride, from the first few centimetres out to its end.
    function backOut(){
      const here=along(run,s);
      for(let i=0;i<=16;i++){
        const a=(i%2?1:-1)*Math.ceil(i/2)*Math.PI/16;
        const dx=-way*(here.tx*Math.cos(a)-here.tz*Math.sin(a));
        const dz=-way*(here.tz*Math.cos(a)+here.tx*Math.sin(a));
        if([.025,.1,.25,.45,.65,.85,1.05].some(r=>blocked(person.x+dx*r,person.z+dz*r)))continue;
        return [{x:person.x+dx*1.05,z:person.z+dz*1.05}];
      }
      return [];
    }
    const forward=Math.min(6,way>0?run.length-s:s);
    let path=routeTo(forward), last=path.at(-1);
    if(!last || (projectRun(run,last.x,last.z).s-s)*way<Math.min(1.75,forward*.7)){
      if(startRoadDetour(person))return;
      if(yielding){person.walkCheck=null;return;}
      path=routeTo(-3);
      if(!path.length)path=backOut();
      if(path.length)person.way=-way;
    }
    person.detour=null;person.pass=null;person.walkCheck=null;
    person.steerX=person.steerZ=0;
    person.walkRecovery={run,path:smoothWalkRoute(person,path,blocked),until:person.age+(path.length?1.25:.9)};
  }

  function followSidewalkRecovery(person,others,dt) {
    const route=person.walkRecovery;
    if(!route)return false;
    if(route.run!==person.run || person.age>=route.until){person.walkRecovery=null;return false;}
    const next=route.path[0];
    if(!next)return true;
    const before=Math.hypot(next.x-person.x,next.z-person.z);
    walkTowards(person,next.x,next.z,person.look.pace*dt,others,(x,z)=>onSidewalk(person,x,z),others,dt);
    const gap=Math.hypot(next.x-person.x,next.z-person.z);
    if(gap<(route.closest??before)-.035 || route.target!==next){
      route.target=next;route.closest=gap;route.until=person.age+1.25;
    }
    if(gap<.14){
      route.path.shift();
      if(!route.path.length)person.walkRecovery=null;
    }
    const previousS=person.s;
    person.s=projectRun(person.run,person.x,person.z).s;
    person.forwardPace=Math.max(0,(person.s-previousS)*person.way/dt);
    return true;
  }

  function followCorner(person, turn) {
    // Plaza walks start inside the surveyed paving. A short link to one
    // can still be several metres long. Keep the departure run until the
    // walker reaches the new surface, without waiting at a traffic light.
    if(turn.run.plaza && turn.run.plaza!==person.run.plaza){
      const landing=crossingLanding(person,turn);
      const distance=Math.hypot(landing.x-person.x,landing.z-person.z);
      if(distance>.06){
        person.hop={...turn,from:[person.x,person.z],to:[landing.x,landing.z],distance};
        person.landing=landing;person.crossStep=null;person.crossStall=0;
        person.state='cross';person.progress=0;
        return;
      }
    }
    person.run=turn.run;
    person.s=turn.end?turn.run.length:0;
    person.way=turn.end?-1:1;
    person.lane=clamp(person.lane,.5,Math.max(.55,turn.run.depth-.25));
  }

  function crossingLanding(person, hop, offset=0) {
    const inset=Math.min(.8+offset,hop.run.length*.3), s=hop.end?hop.run.length-inset:inset;
    const lane=clamp(person.lane,.5,Math.max(.55,hop.run.depth-.25)), end=along(hop.run,s);
    return {s,lane,x:end.x-end.nx*lane,z:end.z-end.nz*lane};
  }

  function freeCurbSpot(person, stop, others, onWalk) {
    const run=person.run, s=projectRun(run,stop.x,stop.z).s, at=along(run,s);
    const depth=(at.x-stop.x)*at.nx+(at.z-stop.z)*at.nz;
    const goal=crossingLanding(person,person.hop);
    const open=(x,z)=>{
      const gap=Math.max(.001,Math.hypot(goal.x-x,goal.z-z)), dx=(goal.x-x)/gap, dz=(goal.z-z)/gap;
      return onWalk(x,z) && hasStandingRoom({x,y:person.y,z,look:person.look},others) &&
        clearTravel(person,dx,dz,.55,others,x,z)>=.53 && !bodyBlocked(person,x+.55*dx,z+.55*dz);
    };
    for(const shift of [0,.85,-.85,1.7])for(const offset of CURB_OFFSETS){
      const curb=along(run,s+offset), lane=clamp(depth+shift,.32,Math.max(.32,run.depth-.28));
      const x=curb.x-curb.nx*lane, z=curb.z-curb.nz*lane;
      if(open(x,z))return {x,z};
    }
    return null;
  }

  function usableLanding(person, others, cars, avoid=null) {
    for(const offset of [0,.85,1.7,2.55]){
      const landing=crossingLanding(person,person.hop,offset), {x,z}=landing;
      if(avoid && Math.hypot(x-avoid.x,z-avoid.z)<.15)continue;
      const gap=Math.max(.001,Math.hypot(x-person.x,z-person.z));
      const dx=(x-person.x)/gap, dz=(z-person.z)/gap, reach=Math.min(.55,gap);
      if(clearTravel(person,dx,dz,reach,others)<reach-.02 ||
          bodyBlocked(person,person.x+dx*reach,person.z+dz*reach) || bodyBlocked(person,x,z) ||
          !hasStandingRoom({x,y:person.y,z,look:person.look},others) || crossingObstructed(person,x,z,cars))continue;
      return landing;
    }
    return null;
  }

  function crossingSideStep(person, others, cars) {
    const {from,to,distance}=person.hop;
    const dx=(from[1]-to[1])/distance, dz=(to[0]-from[0])/distance;
    for(const side of [1,-1]){
      const x=person.x+dx*side, z=person.z+dz*side;
      if(clearTravel(person,dx*side,dz*side,1,others)<.96 || bodyBlocked(person,x,z) ||
          bodyBlocked(person,(person.x+x)*.5,(person.z+z)*.5) || crossingObstructed(person,x,z,cars))continue;
      return {x,z};
    }
    return null;
  }

  function reconsiderCrossing(person) {
    // Give the crossing several seconds of usable opportunities before leaving.
    person.crossingPatience ??= 8+random()*3;
    person.crossingPatience-=CROSSING_RECHECK;
    if(person.crossingPatience>0)return;
    const run=person.run;
    const turn=network.linksFrom(run,person.way>0?1:0).find(link=>{
      if(link.kind!=='turn')return false;
      const {x,z}=crossingLanding(person,link);
      return Math.hypot(x-person.x,z-person.z)<5 && !bodyBlocked(person,x,z) &&
        !bodyBlocked(person,(x+person.x)*.5,(z+person.z)*.5);
    });
    person.state='walk';person.hop=null;person.queuePoint=null;person.curbSpot=null;person.crossingPatience=null;
    if(turn)followCorner(person,turn);
    else person.way=-person.way;
    person.s=projectRun(person.run,person.x,person.z).s;
  }

  function chooseCornerLink(person, end) {
    const options=network.linksFrom(person.run,end).map(link=>{
      const [x,z]=link.to;
      const nearby=neighbours.around({x,z,y:person.y},4.5,[]);
      let arrivals=0;
      for(const other of people){
        if(other!==person && other.hop?.run===link.run && other.hop.end===link.end &&
            (other.state==='wait' || other.state==='cross'))arrivals++;
      }
      for(const other of nearby){
        if(other===person || other.hop?.run===link.run && other.hop.end===link.end)continue;
        if(other.run===link.run || (other.walkSpeed ?? other.speed ?? 0)<.18)arrivals+=other.state==='walk'?.4:1;
      }
      const load=arrivals/Math.max(2,Math.floor(link.run.depth/.9)+1);
      return {link,load,weight:(link.kind==='turn'?1.3:1)/(1+load*load*2)};
    });
    const open=options.filter(option=>option.load<1.15);
    const together=pairs.turn(person,end,open);
    if(together)return together;
    const available=open.length?open:options;
    const returnWeight=open.length || !options.length ? .12 : 1.25;
    let total=returnWeight;
    for(const option of available)total+=option.weight;
    let roll=random()*total;
    for(const option of available){roll-=option.weight;if(roll<=0)return pairs.remember(person,end,option.link);}
    return null;
  }

  function step(person, dt, context, others) {
    const { junctions = [], cars = [], time } = context;
    if (!dt) return;
    person.age += dt;
    // Somebody who started at a gun or a shot has let go of the crossing they were on (startle, hitByShot).
    // Waiting at the kerb or part of the way over, they go on from where they stand.
    if (!person.hop && (person.state==='wait' || person.state==='cross')) {
      person.landing=null;person.crossStep=null;person.queuePoint=null;person.curbSpot=null;person.crossingPatience=null;
      rejoin(person);
      if (person.gone) return;
    }
    const run = person.run, at = along(run,person.s);
    if(person.state==='walk' && followRoadDetour(person,others,dt))return;
    const onWalk = sidewalkBounds(person,at);
    recoverStandingRoom(person,others,person.state==='cross' ? (x,z)=>!bodyBlocked(person,x,z) : onWalk);
    if(person.state==='rest'){
      // Keep a willing listener for their whole reply, including a slow
      // voice start. A driver, danger or the player leaving takes priority.
      if(inConversation(person,context.player)){
        const target=context.player;
        person.wait=Math.max(.48,person.wait-dt);
        turnTo(person,Math.atan2(target.x-person.x,target.z-person.z),dt,4.5);
        if(person.eyesOn?.follow===target)person.eyesOn.until=Math.max(person.eyesOn.until,walkingTime+.6);
        return;
      }
      person.wait-=dt;
      if(person.wait<=0)person.state='walk';
      return;
    }
    if (person.state === 'walk') {
      if(person.avoid && person.age>=(person.avoidCheck||0)){
        person.avoidCheck=person.age+.7;keepAway(person);
        if(person.state!=='walk')return;
      }
      if(run.plaza && !person.streetRole){
        person.untilPlazaStop=(person.untilPlazaStop ?? (6+random()*12))-dt;
        if(person.untilPlazaStop<=0){person.untilPlazaStop=null;pauseOnPlaza(person);return;}
      }
      const previousS=person.s;
      if(followSidewalkRecovery(person,others,dt))return;
      const yielding=!passPlayer(person,at,context.player,others,onWalk,dt) &&
        walkSidewalk(person,at,others,onWalk,dt);
      person.s = projectRun(run,person.x,person.z).s;
      if(person.roadDetour)return;
      // If the pavement is too narrow for an oncoming pair, one gives way.
      // Use their direction along the same curb so they don't both turn back.
      if(run.depth<1.5 && person.way<0 && (previousS-person.s)<person.look.pace*dt*.15 &&
          others.some(p=>p.run===run && p.state==='walk' && p.way>0 && p.s<person.s &&
            Math.hypot(p.x-person.x,p.z-person.z)<1.15)){
        person.yieldTime=(person.yieldTime||0)+dt;
        if(person.yieldTime>1.4){person.way=1;person.yieldTime=0;return;}
      }else person.yieldTime=0;
      if ((person.way > 0 ? run.length-person.s : person.s) > .035) {
        watchSidewalkProgress(person,others,yielding);
        return;
      }
      person.walkCheck=null;
      // The end of the block: turn the corner, cross, or go back the way they came.
      const end = person.way > 0 ? 1 : 0;
      person.s = clamp(person.s, 0, person.run.length);
      const choice=chooseCornerLink(person,end);
      if (!choice) { person.way = -person.way; return; }
      if (choice.kind === 'turn') { followCorner(person,choice); return; }
      person.state = 'wait'; person.hop = choice; person.wait = random() * .4;
      person.crossingPatience=null;person.curbSpot=null;person.landing=null;
      person.heading = Math.atan2(choice.to[0]-choice.from[0], choice.to[1]-choice.from[1]);
      const across = Math.abs(at.nx*Math.sin(person.heading)+at.nz*Math.cos(person.heading)) > .7;
      const inset = Math.min(run.length*.3,across ? .55 + person.lane*.6 : .35);
      const kerb = along(run,end ? run.length-inset : inset), depth = across ? .35 : person.lane;
      person.queuePoint = {x:kerb.x-kerb.nx*depth,z:kerb.z-kerb.nz*depth};
      return;
    }
    if (person.state === 'wait') {
      const stop = person.queuePoint;
      person.wait -= dt;
      const recheck=person.wait<=0;
      if(recheck)person.wait+=CROSSING_RECHECK;
      let atKerb=true;
      if (stop) {
        const close=Math.hypot(stop.x-person.x,stop.z-person.z)<3;
        if(recheck && close)person.curbSpot=freeCurbSpot(person,stop,others,onWalk);
        const spot=person.curbSpot || stop;
        atKerb=Math.hypot(spot.x-person.x,spot.z-person.z)<.42;
        if(!atKerb && walkTowards(person,spot.x,spot.z,person.look.pace*dt,others,onWalk,others,dt)>0)
          person.s=projectRun(run,person.x,person.z).s;
      }
      if(atKerb)person.steerX=person.steerZ=0;
      if(!recheck)return;
      const hop = person.hop, aspect = signalFor(hop.from, hop.to, junctions, time);
      if (aspect!==null && aspect!=='walk' && !person.bold) return;
      const landing=atKerb && usableLanding(person,others,cars);
      if (!landing) {
        if (aspect===null || aspect==='walk') reconsiderCrossing(person);
        return;
      }
      person.landing=landing;person.crossStall=0;person.crossStep=null;
      person.heading=Math.atan2(landing.x-person.x,landing.z-person.z);
      person.queuePoint=null;person.curbSpot=null;
      person.state = 'cross'; person.progress = 0; person.crossingPatience=null;
      return;
    }
    if (person.state === 'cross') {
      const hop = person.hop;
      // A little quicker than on the sidewalk, as people are with traffic waiting.
      const {s,lane,x,z}=person.landing || crossingLanding(person,hop);
      const goal=person.crossStep || {x,z}, before=Math.hypot(goal.x-person.x,goal.z-person.z);
      walkTowards(person,goal.x,goal.z,person.look.pace*(hop.kind==='turn'?1:1.15)*dt,others,(x,z)=>!bodyBlocked(person,x,z),others,dt);
      const dx = hop.to[0]-hop.from[0], dz = hop.to[1]-hop.from[1];
      person.progress = clamp(((person.x-hop.from[0])*dx+(person.z-hop.from[1])*dz)/(hop.distance*hop.distance),0,1);
      const remaining=Math.hypot(x-person.x,z-person.z);
      // Rejoin as soon as there is pavement underfoot. Opposing walkers can
      // reach the same landing side by side without squeezing onto one point.
      let landedS=remaining<=.06?s:null;
      if(landedS===null && remaining<1.4 && person.progress>=.92){
        const projected=projectRun(hop.run,person.x,person.z), at=along(hop.run,projected.s);
        const depth=(at.x-person.x)*at.nx+(at.z-person.z)*at.nz;
        const inset=hop.end?hop.run.length-projected.s:projected.s;
        if(inset>=.25 && depth>=.32 && depth<=hop.run.depth-.25)landedS=projected.s;
      }
      if (landedS===null) {
        const gap=person.crossStep?Math.hypot(goal.x-person.x,goal.z-person.z):remaining;
        if(person.crossStep && gap<.14)person.crossStep=null;
        person.crossStall=before-gap>.12*dt?0:(person.crossStall||0)+dt;
        if(person.crossStall>.7){
          const alternate=usableLanding(person,others,cars,{x,z});
          if(alternate)person.landing=alternate;
          person.crossStep=alternate?null:crossingSideStep(person,others,cars);
          person.crossStall=0;
        }
        return;
      }
      person.run = hop.run; person.s = landedS; person.way = hop.end ? -1 : 1; person.state = 'walk'; person.hop = null;
      person.lane=lane;person.landing=null;person.crossStep=null;
    }
  }

  function locate(person) {
    const at = along(person.run, person.s);
    person.x = at.x - at.nx * person.lane; person.z = at.z - at.nz * person.lane;
    person.heading = Math.atan2(at.tx * person.way, at.tz * person.way);
  }

  function projectRun(run, x, z) {
    let nearest = Infinity, s = 0;
    for (let i = 0; i + 1 < run.points.length; i++) {
      const a = run.points[i], b = run.points[i+1], dx = b[0]-a[0], dz = b[1]-a[1];
      const t = clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz || 1),0,1);
      const rx=x-a[0]-dx*t,rz=z-a[1]-dz*t,d=rx*rx+rz*rz;
      if (d < nearest) { nearest = d; s = run.lengths[i]+(run.lengths[i+1]-run.lengths[i])*t; }
    }
    return {distance:Math.sqrt(nearest),s};
  }

  // Aim a few metres ahead on the sidewalk, measured from the runner's
  // actual position so a shove never snaps them back onto the kerb.
  function sidewalkHeading(person) {
    const flight = person.robbery;
    if (!person.run) {
      let nearest = 12;
      for (const run of source || []) {
        const {distance,s} = projectRun(run,person.x,person.z);
        if (distance >= nearest) continue;
        const at = along(run,s);
        const way = at.tx*Math.sin(flight.heading)+at.tz*Math.cos(flight.heading) >= 0 ? 1 : -1;
        if ((way > 0 ? run.length-s : s) < .4) continue;
        nearest = distance; person.run = run; person.way = way;
      }
    }
    if (!person.run) return flight.heading;
    const run = person.run, {s} = projectRun(run,person.x,person.z), end = person.way > 0 ? 1 : 0;
    if ((end ? run.length-s : s) < .6) {
      // Take the continuation leading furthest from the original door.
      let onward, best = -Infinity;
      for (const link of network.linksFrom(run,end)) {
        const p = along(link.run,link.end ? link.run.length-4 : 4);
        const score = Math.hypot(p.x-flight.x,p.z-flight.z);
        if (score > best) { best = score; onward = link; }
      }
      person.run = onward?.run || null;
      if (onward) person.way = onward.end ? -1 : 1;
      else return flight.heading;
    }
    const next = person.run === run ? s+person.way*3 : person.way > 0 ? 3 : person.run.length-3;
    const at = along(person.run,next), lane = Math.min(1.2,person.run.depth*.5);
    flight.heading = Math.atan2(at.tx*person.way,at.tz*person.way);
    return Math.atan2(at.x-at.nx*lane-person.x,at.z-at.nz*lane-person.z);
  }

  function runFromShop(person, dt, player, others) {
    if (!dt) return;
    const flight = person.robbery;
    if (!flight.faced) {
      // Out of the door and away from whatever is out there, whichever way the shop front runs.
      flight.faced = true;
      const threat = nearestDanger(person,60) || (player?.armed ? player : null);
      if (threat && (threat.x-person.x)*Math.sin(flight.heading)+(threat.z-person.z)*Math.cos(flight.heading) > 0) flight.heading += Math.PI;
    }
    flight.steerIn = (flight.steerIn || 0)-dt;
    if (flight.steerIn <= 0) {
      flight.course = sidewalkHeading(person);
      flight.steerIn = .35;
    }
    const nearPlayer = player?.mode === 'walk' && trafficAtHeight(player,person.y)
      ? Math.min(.52,Math.hypot(person.x-player.x,person.z-player.z)) : 0;
    const clear=(x,z)=>!bodyBlocked(person,x,z) &&
      !(nearPlayer && Math.hypot(x-player.x,z-player.z)<nearPlayer);
    hurry(person,flight.course,dt,others,clear,person.limp?recoveryPace(person):Infinity);
    flight.blocked=person.haste.braced;
  }

  // --- Fright ---------------------------------------------------------------------------
  // What is frightening the street at the moment: a gun in the open, a shot, a fight. Each person takes it in
  // for themselves (street-threat.js). Some see it, some hear it and some only see the others run; each answers
  // after their own delay and in their own way, and keeps clear of the place for a while afterwards.
  const dangers = [], glanced = [];
  let frightened = 0, takingFright = 0, casualtyScan = 0, news = 0;
  function eyeLine(a, b) {
    if (sees) return sees(a, b);
    const dx = b.x-a.x, dz = b.z-a.z, steps = Math.max(2, Math.ceil(Math.hypot(dx,dz)/1.25));
    for (let i = 1; i < steps; i++) if (blocked(a.x+dx*i/steps, a.z+dz*i/steps, (a.y ?? 0)+1.45, .05)) return false;
    return true;
  }
  function dangerAt(kind, x, z, {y, angle = null, raised = false} = {}) {
    // One gun, wherever it goes. Anything else is the same trouble if it is in the same place.
    let danger = dangers.find(d => d.kind===kind && (kind==='gun' || Math.hypot(d.x-x,d.z-z)<10));
    if (!danger) dangers.push(danger = {kind, since:walkingTime});
    Object.assign(danger, {x, z, y, angle, raised, until:walkingTime+DANGERS[kind].lasts});
    // Whoever fired is where the gun is now.
    if (kind==='gun') for (const shot of dangers) if (shot.kind==='shot' && Math.hypot(shot.x-x,shot.z-z)<60) { shot.x = x; shot.z = z; }
    return danger;
  }
  function nearestDanger(person, reach) {
    let found = null, near = reach;
    for (const danger of dangers) {
      const d = Math.hypot(danger.x-person.x, danger.z-person.z);
      if (d < near && (!Number.isFinite(danger.y) || trafficAtHeight(person,danger.y))) { near = d; found = danger; }
    }
    return found;
  }
  // The muzzle is on them: within a hand's width of the line at any distance, and anywhere in front of it up close.
  const aimedAt = (danger, actor, d) => danger.angle!==null && d>.01 &&
    ((actor.x-danger.x)*Math.sin(danger.angle)+(actor.z-danger.z)*Math.cos(danger.angle))/d > (d<3.5 ? .55 : .86);
  const planRank = {watch:0, help:0, mind:0, leave:1, object:1, backoff:2, bolt:3, duck:3, cover:3, comply:3, kneel:3, freeze:3, grab:3};
  // What two people walking together do as one.
  const together = new Set(['leave','backoff','bolt','comply','duck']);
  /**
   * Somewhere to get down out of the line of fire: beside a car standing within a few strides, on whichever side
   * or end of it is away from the danger. Only one that is further from it than they are now.
   */
  function coverFrom(person, fear, reach = 7.5) {
    const from = Math.hypot(person.x-fear.x, person.z-fear.z);
    let best = null, near = reach;
    for (const motion of streetVehicles) {
      const car = motion.car;
      if (!motion.l || motion.speed >= 1.4 || car.controlled || car.destroyed || !trafficAtHeight(car,person.y)) continue;
      if (Math.abs(car.x-person.x) > near+motion.l || Math.abs(car.z-person.z) > near+motion.l) continue;
      const ax = car.x-fear.x, az = car.z-fear.z, gap = Math.hypot(ax,az);
      // Whoever is shooting is standing at this one.
      if (gap < 3.5) continue;
      // Behind its side with the danger abeam of it, and behind its end with the danger ahead or astern.
      const along = ax*motion.sin+az*motion.cos, across = ax*motion.cos-az*motion.sin;
      const x = Math.abs(across) >= Math.abs(along) ? car.x+motion.cos*Math.sign(across)*(motion.w+.45) : car.x+motion.sin*Math.sign(along)*(motion.l+.5);
      const z = Math.abs(across) >= Math.abs(along) ? car.z-motion.sin*Math.sign(across)*(motion.w+.45) : car.z+motion.cos*Math.sign(along)*(motion.l+.5);
      const d = Math.hypot(x-person.x, z-person.z);
      if (d >= near || Math.hypot(x-fear.x,z-fear.z) < from+.5 || bodyBlocked(person,x,z)) continue;
      near = d; best = {x, z, car, cx:car.x, cz:car.z, w:motion.w, l:motion.l};
    }
    return best;
  }
  // Whether the car is between somebody and the danger: the straight line from one to the other passes through it.
  function shielded(person, fear, spot) {
    const car = spot.car, sin = Math.sin(car.angle||0), cos = Math.cos(car.angle||0);
    const fx = person.x-car.x, fz = person.z-car.z, dx = fear.x-person.x, dz = fear.z-person.z;
    return meetsVehicle(fx*cos-fz*sin, fx*sin+fz*cos, dx*cos-dz*sin, dx*sin+dz*cos, spot.w, spot.l);
  }
  // Whether somebody down behind a car has lost it: it has driven off, or the danger has come round it or up to it.
  const uncovered = (person, fear, spot) => Math.hypot(spot.car.x-spot.cx, spot.car.z-spot.cz) > .6 ||
    !shielded(person,fear,spot) || Math.hypot(fear.x-person.x,fear.z-person.z) < 3.5;
  /**
   * Somebody takes a danger in. They answer it later, after their own delay. `hearsay` is the fright of somebody
   * they saw react, when that is all they have seen. True if this is news to them.
   */
  function frighten(person, danger, d, {hearsay = null, aimed = false} = {}) {
    const level = dangerLevel(danger), now = walkingTime, known = person.fear;
    if (known) {
      // Somebody running from a gun does not turn to mind a scuffle. A gun and its shots are the one thing.
      const armed = kind => kind==='gun' || kind==='shot';
      if (hearsay || level < known.level-.01 && !(armed(danger.kind) && armed(known.kind))) return false;
      Object.assign(known, {x:danger.x, z:danger.z, seen:now, aimed, hearsay:false});
      if (person.eyesOn) { person.eyesOn.x = danger.x; person.eyesOn.z = danger.z; }
      if (danger.kind==='shot') known.jolt = now;
      if (level > known.level) {
        // Worse than they thought: a shot after a gun, a gun that has come up, a gun after a scuffle. Whoever they
        // had stopped for is left.
        known.casualty?.helpers?.delete(person);
        person.eyesOn = null;
        Object.assign(known, {kind:danger.kind, level, gen:0, safe:Math.max(known.safe,safeDistance(person,danger.kind,danger.raised)), casualty:null, arrived:false});
        if (known.stage==='act') {
          const next = choosePlan(person,danger.kind,d,{aimed,raised:danger.raised,chance:random()});
          if (planRank[next] > planRank[known.plan]) setPlan(person,next);
        }
      }
      known.raised = danger.raised;
      if (d < known.safe && (person.state==='flee' || person.state==='cower')) person.mad = Math.max(person.mad||0, 3);
      return false;
    }
    const times = reactionTimes(person,danger.kind,d,{hearsay:Boolean(hearsay),raised:danger.raised,chance:random()});
    // Somebody who has just run from this does not stop to stare the second time.
    const wary = Boolean(person.avoid);
    // Nobody running for their life keeps looking round at it.
    if (level >= .5) person.eyesOn = null;
    person.fear = {kind:danger.kind, x:danger.x, z:danger.z, y:danger.y, level:level*(hearsay ? .8 : 1), gen:hearsay ? hearsay.gen+1 : 0,
      since:now, seen:now, jolt:now, start:now+times.start*(wary ? .5 : 1), act:now+(wary ? times.start*.5 : times.act), stage:'notice', plan:null, pose:null, aimed,
      wary, raised:danger.raised, hearsay:Boolean(hearsay), safe:safeDistance(person,danger.kind,danger.raised), course:null, replan:0,
      casualty:danger.casualty || null};
    news++;
    // Somebody walking with them knows it the moment they do: a word, a hand on the arm. They start together, and
    // whatever they do about it they do together (`with`).
    const mate = !hearsay && !danger.casualty && walkingCompany(person)?.friend;
    if (mate && !mate.fear && !mate.dead && mate.state!=='down' && !mate.reaction && people.includes(mate) &&
        frighten(mate,danger,Math.hypot(danger.x-mate.x,danger.z-mate.z),{aimed:aimedAt(danger,mate,Math.hypot(danger.x-mate.x,danger.z-mate.z))})) {
      const first = person.fear, second = mate.fear, start = Math.min(first.start,second.start), act = Math.min(first.act,second.act);
      Object.assign(first,{with:mate,start,act,lead:true});
      Object.assign(second,{with:person,start,act:act+.12});
    }
    return true;
  }
  // --- People who remember -------------------------------------------------------------
  // The people who live on a block are the same people every time (street-population.js), and what the player did
  // to one of them is not forgotten when the street has calmed down. `grudges` holds the worst of it by resident:
  // crowded, threatened with a gun, struck, or shot. Meeting the player again, on foot and in plain view, they know
  // them: a look, a word, and then they keep well away, or leave, or, struck and not the kind to take it, come over
  // to settle it.
  const grudges = new Map(), GRUDGE = {pest:1, threatened:2, struck:3, shot:4};
  function resent(person, what) {
    const id = person.resident?.id;
    if (id == null) return;
    const known = grudges.get(id);
    if (known && GRUDGE[known.what] > GRUDGE[what]) { known.at = walkingTime; return; }
    grudges.set(id,{what, at:walkingTime, met:known?.met ?? -Infinity});
  }
  function recognise(person, player) {
    const grudge = grudges.get(person.resident.id), now = walkingTime;
    // Not while it is still going on, not twice in one meeting, and not for ever.
    if (now-grudge.at > 1500) { grudges.delete(person.resident.id); return; }
    if (now-grudge.at < 45 || now-grudge.met < 150 || person.fear || person.avoid || person.visit || person.talkingTo || person.reaction || person.calling ||
        !(person.state==='walk' || person.state==='wait' || person.state==='rest') || player.mode!=='walk' || !trafficAtHeight(player,person.y)) return;
    const dx = player.x-person.x, dz = player.z-person.z, d = Math.hypot(dx,dz), heading = person.heading||0;
    if (d > 13 || d < .3 || (dx*Math.sin(heading)+dz*Math.cos(heading))/d < .2 || !eyeLine(person,player)) return;
    const t = temperament(person);
    grudge.met = now;
    person.eyesOn = {x:player.x, z:player.z, y:player.y, until:now+7, follow:player};
    person.recalling = now+1.8;
    if (grudge.what==='struck' && t.nerve > .62 && !player.armed) {
      // Beaten last time, and back for more.
      Object.assign(person,{state:'fight', mad:8, fights:true, stomach:undefined, fightFrom:{x:person.x, z:person.z}, hop:null});
      return;
    }
    if (grudge.what==='pest') { person.avoid = {x:player.x, z:player.z, keep:6, until:now+25, turned:-9}; keepAway(person); return; }
    // Away from them, at a walk, looking back: further for a gun than for a fist.
    person.fear = {kind:'pest', x:player.x, z:player.z, y:player.y, level:DANGERS.pest.level, gen:0, since:now, seen:now, jolt:now, start:now, act:now,
      stage:'act', plan:null, pose:null, aimed:false, raised:false, hearsay:false, safe:grudge.what==='struck' ? 14 : 24, course:null, replan:0, known:true};
    setPlan(person,'leave');
    person.mad = Math.max(person.mad, 6);
  }
  function inConversation(person,player){
    const beat=person.conversationBeat;
    return beat?.listening && beat.target===player && player?.mode==='walk' && !player.armed &&
      !person.fear && !person.calling && !person.reaction && !person.driverCar && !person.visit &&
      Math.hypot(player.x-person.x,player.z-person.z)<4.4 && trafficAtHeight(player,person.y);
  }
  // Somebody on foot standing in their face, staring at them from a few paces, or keeping step right behind them.
  // Nobody ignores that for long, and nobody runs from it either. First a look. Then, each in their own time: the
  // timid take themselves off, most ask what is wanted, and if it goes on the steady ones leave too and somebody
  // with the nerve for it tells them to back up. Given room at any point, that is the end of it.
  function pestered(person, dt, player) {
    const now = walkingTime, mine = person.fear?.kind==='pest' ? person.fear : null;
    const on = player.mode==='walk' && !player.armed && trafficAtHeight(player,person.y);
    const dx = player.x-person.x, dz = player.z-person.z, d = Math.hypot(dx,dz);
    if (mine) {
      // Still at it: they know where it is. standFrightened and fleeFrom do the rest.
      if (on && d < 4.5) Object.assign(mine,{x:player.x, z:player.z, seen:now});
      return;
    }
    const note = person.pest;
    let pressing = false;
    if (on && d < 3.8 && d > .05 && !person.fear && !person.visit && !person.talkingTo && !inConversation(person,player) && !person.reaction && !person.trafficDodge &&
        !person.calling && !person.grappled && (person.state==='walk' || person.state==='wait' || person.state==='rest')) {
      const still = person.state!=='walk', heading = person.heading||0, pace = Math.hypot(player.velocityX||0,player.velocityZ||0);
      // Turned on them, whichever way they are turned themselves.
      const facing = -(dx*Math.sin(player.angle)+dz*Math.cos(player.angle))/d;
      const drift = Math.hypot((player.velocityX||0)-(still ? 0 : Math.sin(heading)*(person.walkSpeed||0)),(player.velocityZ||0)-(still ? 0 : Math.cos(heading)*(person.walkSpeed||0)));
      pressing = facing > .5 && d < 1.3 && drift < 1 || still && facing > .94 && pace < .25;
    }
    if (!pressing) {
      if (note && (note.dwell -= 2*dt) <= 0) person.pest = null;
      return;
    }
    const t = temperament(person), heed = person.pest ??= {dwell:0, stage:0, next:1.2+2.2*t.quick, face:false};
    heed.dwell += dt;
    // Stood where they are, they turn to whoever it is once they have noticed.
    if (heed.face && person.state!=='walk' && d > .05) turnTo(person,Math.atan2(dx,dz),dt,4);
    if (heed.dwell < heed.next) return;
    heed.stage++;
    const goes = plan => {
      person.pest = null;
      resent(person,'pest');
      person.fear = {kind:'pest', x:player.x, z:player.z, y:player.y, level:DANGERS.pest.level, gen:0, since:now, seen:now, jolt:now, start:now, act:now,
        stage:'act', plan:null, pose:null, aimed:false, raised:false, hearsay:false, safe:safeDistance(person,'pest'), course:null, replan:0};
      setPlan(person,plan);
    };
    if (heed.stage===1) {
      // A look, and their eyes stay on them.
      person.eyesOn = {x:player.x, z:player.z, y:player.y, until:now+6, follow:player};
      heed.face = true; heed.next = heed.dwell+1.6+2.4*t.quick;
    } else if (heed.stage===2) {
      if (t.nerve < .22) goes('leave');
      else { person.asking = now+1.6; heed.next = heed.dwell+3.5+3*t.nerve; }
    } else if (t.nerve > .8) goes('object');
    else goes(t.nerve < .5 ? 'leave' : 'backoff');
  }
  // Somebody who saw a crime reports it where they can be seen doing it (police.js). They get clear of it first,
  // stop, turn to where it happened and talk. Hit, knocked down or with a gun turned on them, they never finish.
  function ring(person, dt) {
    const call = person.calling, now = walkingTime;
    if (call.done || call.dropped) { call.active = false; if (now > (call.ended ??= now)+1.2) person.calling = null; return; }
    if (person.dead || person.out || person.state==='down' || person.state==='fight' || person.reaction) { call.dropped = true; return; }
    const fear = person.fear;
    if (fear?.raised && fear.aimed && now-fear.seen<.6 && Math.hypot(fear.x-person.x,fear.z-person.z)<16) { call.dropped = true; return; }
    // Nobody dials at a run, with their hands up or on the ground.
    const standing = person.state==='rest' || person.state==='wait' || person.state==='cower' && fear?.stage==='act' && (fear.plan==='watch' || fear.plan==='object');
    if (!(standing || person.state==='walk' || person.state==='cross') || person.held || person.grappled || person.visit || person.talkingTo) { call.active = false; return; }
    if ((call.wait -= dt) > 0) return;
    if (person.state==='walk') { person.state = 'rest'; person.walkSpeed = 0; }
    if (person.state==='rest') person.wait = Math.max(person.wait||0, .5);
    if (person.state==='cower') person.mad = Math.max(person.mad||0, 1);
    if (person.state!=='cross') turnTo(person,Math.atan2(call.x-person.x,call.z-person.z),dt,3.5);
    call.active = true;
    call.spoken += dt;
    if (call.spoken >= call.talk) call.done = true;
  }
  // Somebody who has been hit or shot knows where it came from, and goes at once.
  function assaulted(person, x, z, kind) {
    const now = walkingTime;
    person.fear = {kind, x, z, y:person.y, level:Math.max(.7,DANGERS[kind].level), gen:0, since:now, seen:now, jolt:now, start:now, act:now,
      stage:'act', plan:'bolt', planned:now, pose:null, aimed:false, raised:false, hearsay:false,
      safe:Math.max(34,safeDistance(person,kind)), course:null, replan:0};
    person.held = false; person.eyesOn = null;
  }
  // The first thing anyone could see of it: a duck at a shot close by, a start at one further off, a stare at a gun.
  function startle(person) {
    const fear = person.fear, d = Math.hypot(fear.x-person.x, fear.z-person.z);
    fear.stage = 'startle';
    person.x += person.shove[0]; person.z += person.shove[1]; person.shove[0] = person.shove[1] = 0;
    person.hop = null; person.held = false; person.calm = false;
    // A shot ducks anybody. Otherwise somebody already on their way out of it just goes faster.
    if (fear.wary && fear.kind!=='shot') return;
    // A gun that is only being carried, seen from a way off: their head turns to it and their feet keep going.
    if (fear.kind==='gun' && fear.level<.5 && d>8 && (person.state==='walk' || person.state==='cross')) { regard(person,fear,fear.act-walkingTime+.6); return; }
    person.state = 'cower';
    person.mad = Math.max(person.mad||0, fear.act-walkingTime+1);
    fear.pose = fear.kind==='shot' && d<24 ? 'cower' : fear.kind==='shot' || fear.kind==='crash' || fear.kind==='casualty' && d<6 ? 'flinch' : 'idle';
    if (fear.pose==='flinch') show(person,'flinch',true);
  }
  function setPlan(person, plan) {
    const fear = person.fear, now = walkingTime, t = temperament(person);
    // Nobody goes for the same gun twice.
    if (plan==='grab' && (person.grabbed || playerNow?.mode!=='walk')) plan = 'bolt';
    // Under fire, or with a gun on them from across the street, with a car standing within a few strides: a good
    // many get down behind it instead of running in the open. Once out from behind it they do not go back.
    if ((plan==='duck' || plan==='bolt') && (fear.kind==='shot' || fear.kind==='gun' && plan==='duck') && !fear.hearsay && !fear.covered) {
      // The nearer the shooting, the fewer trust their legs to get them out of it.
      const off = Math.hypot(fear.x-person.x,fear.z-person.z);
      if (off < 34 && (plan==='duck' || random() < (.25+.4*(1-t.nerve))*Math.min(1,(34-off)/20))) {
        fear.cover = coverFrom(person,fear);
        if (fear.cover) plan = 'cover';
      }
    }
    Object.assign(fear, {plan, planned:now, course:null, replan:0, stuck:0, eased:false, behind:false});
    person.held = plan==='comply' || plan==='kneel';
    if (plan==='comply' || plan==='kneel' || plan==='freeze') resent(person,'threatened');
    if (plan==='mind') { mind(person,fear); return; }
    if (plan==='grab') {
      // In reach of it and with the nerve: they come at whoever holds it, and the first blow that lands is on the gun.
      person.fear = null; person.eyesOn = null; person.grabbed = true; person.grabUntil = now+5;
      person.state = 'fight'; person.mad = 5; person.fights = true; person.fightFrom ??= {x:person.x, z:person.z};
      return;
    }
    // Where it is stays in the corner of their eye, whatever they do about it.
    if (fear.kind==='gun' && fear.level<.5) regard(person,fear,plan==='leave' ? 9 : 30);
    if (plan==='help') {
      // No more than two get down beside the same person. Anybody else looks on.
      const hurt = fear.casualty, room = hurt && (hurt.helpers ??= new Set());
      // Whoever was with them and has gone, or left the street, has left room for somebody else.
      if (room) for (const helper of room) if (helper.fear?.casualty !== hurt || helper.gone || !people.includes(helper)) room.delete(helper);
      if (!hurt || room.size >= 2 && !room.has(person)) { fear.plan = plan = 'watch'; }
      else {
        room.add(person);
        // Round to whichever side of them is nearer.
        const lie = hurt.reaction, heading = hurt.heading||0;
        const ux = lie ? lie.side*Math.cos(heading)+lie.forward*Math.sin(heading) : Math.sin(heading), uz = lie ? lie.forward*Math.cos(heading)-lie.side*Math.sin(heading) : Math.cos(heading);
        const near = (person.x-hurt.x)*uz-(person.z-hurt.z)*ux >= 0 ? 1 : -1, along = room.size>1 ? -.35 : .3;
        fear.beside = {x:ux*along+uz*near*.72, z:uz*along-ux*near*.72};
        person.state = 'flee'; person.hop = null; fear.pose = null; fear.arrived = false;
        fear.patience = 40+50*t.warm;
        person.mad = Math.max(person.mad||0, 12);
        return;
      }
    }
    if (plan==='watch' && fear.casualty && !fear.arrived) {
      // People looking on at somebody lying there come closer than they would to a fight: a few paces off, each on
      // the side they came from.
      const hurt = fear.casualty, dx = person.x-hurt.x, dz = person.z-hurt.z, d = Math.hypot(dx,dz)||1;
      const ring = 3.2+2.6*(1-t.nerve)+.9*t.wind, turn = (t.quick-.5)*.9;
      if (d > ring+1.2) {
        const ux = dx/d, uz = dz/d;
        fear.beside = {x:(ux*Math.cos(turn)-uz*Math.sin(turn))*ring, z:(uz*Math.cos(turn)+ux*Math.sin(turn))*ring};
        person.state = 'flee'; person.hop = null; fear.pose = null;
        person.mad = Math.max(person.mad||0, 12);
        return;
      }
      fear.arrived = true;
    }
    if (plan==='comply' || plan==='duck' || plan==='watch' || plan==='object' || plan==='kneel' || plan==='freeze') {
      person.state = 'cower';
      fear.pose = {comply:'handsUp', duck:'cower', object:'talk', kneel:'kneel', freeze:'frozen'}[plan] || 'idle';
      // How long they can stand it: hands up with a gun on them, down behind nothing, looking on, having their say,
      // or unable to move.
      fear.patience = plan==='watch' ? 5+9*t.curious : plan==='object' ? 3+3*t.nerve : plan==='freeze' ? 1.2+2.2*random() : 2.2+3.2*(1-t.nerve)+1.5*random();
      person.mad = Math.max(person.mad||0, fear.patience+1);
    } else {
      person.state = 'flee'; person.hop = null; fear.pose = null;
      if (plan==='cover') person.mad = Math.max(person.mad||0, 8);
      // A step back is timed from when they can take it: after the blow, if there was one.
      if (plan==='backoff') fear.backUntil = null;
      person.mad = Math.max(person.mad||0, plan==='leave' ? 3 : 4.5);
      // Some of those walking away from a gun in somebody's hand have something to say about it under their breath.
      if (plan==='leave' && fear.kind==='gun' && fear.level<.5) fear.mutter = random()<.4;
    }
  }
  // Keep their eyes on where a danger is for some seconds: the head turns to it, over a shoulder now and then.
  function regard(person, fear, seconds) {
    person.eyesOn = {x:fear.x, z:fear.z, y:fear.y, until:walkingTime+seconds};
  }
  // Carry on, no nearer to a gun in somebody's hand than they have to be, and watching it. The steadiest walk
  // straight past. Anybody else whose way leads up to it turns round first.
  function mind(person, fear) {
    const t = temperament(person), now = walkingTime;
    person.avoid = {x:fear.x, z:fear.z, keep:t.nerve>.84 ? 2 : 6+5*(1-t.nerve), until:now+20, turned:-9, gun:true, faced:fear.aimed};
    regard(person,fear,3+4*t.curious);
    person.fear = null; person.held = false;
    if (person.state==='cower' || person.state==='flee') rejoin(person);
    keepAway(person);
  }
  // Carry somebody's fright through its stages. On the ground, or held, they answer when they can.
  function feel(person) {
    const fear = person.fear, now = walkingTime;
    if (person.dead || person.out) { person.fear = null; return; }
    if (fear.stage==='act' || person.reaction || person.state==='down' || person.grappled || person.airborne) return;
    if (fear.stage==='notice') {
      if (now < fear.start) return;
      startle(person);
    }
    if (now < fear.act) return;
    fear.stage = 'act';
    let plan = fear.pin ? 'duck' : choosePlan(person,fear.kind,Math.hypot(fear.x-person.x,fear.z-person.z),
      {aimed:fear.aimed,raised:fear.raised,hearsay:fear.hearsay,chance:random()});
    // Two people together do the same thing about it: whoever moved first decided, unless this one is the more frightened.
    const theirs = fear.with?.fear;
    if (theirs?.stage==='act' && together.has(theirs.plan) && together.has(plan) && planRank[theirs.plan] >= planRank[plan]) plan = theirs.plan;
    setPlan(person, plan);
    if (fear.pin && fear.plan==='duck') fear.patience = 2+2.5*random();
    fear.pin = false;
  }
  // A round has gone past somebody close enough to hear it go. Nobody runs through that: they get down, where
  // they are or behind whatever is nearest, and stay down for some seconds after the last of it.
  function pin(person) {
    const fear = person.fear, now = walkingTime;
    if (!fear || person.reaction || person.state==='down' || person.grappled) return;
    fear.jolt = now;
    if (fear.stage!=='act') { fear.pin = true; return; }
    if (fear.plan==='duck' || fear.plan==='cover' || fear.plan==='kneel' || person.held) return;
    setPlan(person,'duck');
    if (fear.plan==='duck') fear.patience = 2+2.5*random();
  }
  // A few times a second: the frightened hear that it is not over, and the others see who is running.
  function sense(person) {
    const fear = person.fear;
    if (fear) {
      for (const danger of dangers) {
        if (danger.kind==='gun' || DANGERS[danger.kind].level < fear.level-.01) continue;
        const d = Math.hypot(danger.x-person.x, danger.z-person.z);
        if (d > fear.safe || Number.isFinite(danger.y) && !trafficAtHeight(person,danger.y)) continue;
        fear.x = danger.x; fear.z = danger.z;
        if (person.state==='flee' || person.state==='cower') person.mad = Math.max(person.mad||0, 2.5);
      }
      return;
    }
    // Somebody already walking away from it has had the message.
    if (!frightened || person.avoid || person.visit || person.robbery || person.reaction || person.grappled ||
        !(person.state==='walk' || person.state==='wait' || person.state==='rest' || person.state==='cross')) return;
    const heading = person.heading||0, sx = Math.sin(heading), sz = Math.cos(heading);
    for (const other of neighbours.around(person,13,glanced)) {
      const theirs = other.fear;
      if (!theirs) continue;
      const dx = other.x-person.x, dz = other.z-person.z, d = Math.hypot(dx,dz)||.01;
      if (!catchesFright(other,d,(dx*sx+dz*sz)/d,random())) continue;
      frighten(person, {kind:theirs.kind,x:theirs.x,z:theirs.z,y:theirs.y,raised:theirs.kind==='gun' || theirs.raised},
        Math.hypot(theirs.x-person.x,theirs.z-person.z), {hearsay:theirs});
      return;
    }
  }
  // People come upon somebody lying hurt, and stop for them: when the shooting is over, and each from where they
  // can see it. Whoever ran from it is not coming back to look.
  function comeUpon(focus) {
    if (dangers.some(danger => DANGERS[danger.kind].level >= .6)) return;
    for (const hurt of people) {
      if (hurt.state!=='down' || hurt.gone || !(hurt.dead || hurt.out || hurt.wound) || Math.abs(hurt.x-focus.x)>70 || Math.abs(hurt.z-focus.z)>70) continue;
      const scene = {kind:'casualty', x:hurt.x, z:hurt.z, y:hurt.y, raised:false, casualty:hurt};
      for (const person of people) {
        if (person===hurt || person.fear || person.avoid || person.visit || person.robbery || person.reaction || person.grappled || person.talkingTo ||
            !(person.state==='walk' || person.state==='wait' || person.state==='rest' || person.state==='cross')) continue;
        const dx = hurt.x-person.x, dz = hurt.z-person.z, d = Math.hypot(dx,dz)||.01;
        if (d > DANGERS.casualty.sight || Math.abs((person.y??0)-(hurt.y??0)) > 1.6) continue;
        const heading = person.heading||0;
        if (glimpses(scene,d,(dx*Math.sin(heading)+dz*Math.cos(heading))/d,{chance:random()}) && eyeLine(person,hurt)) frighten(person,scene,d);
      }
    }
  }
  // The fright has run its course: back to the pavement, and not towards where it happened for a while.
  function settle(person) {
    const fear = person.fear;
    person.held = false; person.fireOrigin = null;
    if (person.eyesOn) person.eyesOn.until = Math.min(person.eyesOn.until, walkingTime+4);
    if (fear) {
      const mild = fear.level < .5, timid = 1-temperament(person).nerve;
      // Nobody steps over somebody lying there: they go round by another way, or back.
      const carried = fear.kind==='gun' && mild;
      person.avoid = fear.casualty ? {x:fear.x, z:fear.z, keep:4.5, until:walkingTime+90, turned:-9}
        : {x:fear.x, z:fear.z, keep:mild ? fear.safe : Math.max(34,fear.safe*.8), until:walkingTime+(carried ? 30+25*timid : mild ? 14+5*timid : 70+50*timid), turned:-9,
          gun:carried, faced:carried};
      fear.casualty?.helpers?.delete(person);
      person.fear = null;
    }
    rejoin(person);
    keepAway(person);
  }
  // Somebody walking towards the place they ran from turns round. With nowhere else to go they wait where they are.
  function keepAway(person) {
    const avoid = person.avoid;
    if (!avoid || person.state!=='walk' || !person.run) return;
    if (walkingTime > avoid.until) { person.avoid = null; return; }
    const dx = avoid.x-person.x, dz = avoid.z-person.z;
    if (dx*dx+dz*dz > avoid.keep*avoid.keep) return;
    const at = along(person.run,person.s);
    if ((dx*at.tx+dz*at.tz)*person.way <= 0) return;
    if (walkingTime-avoid.turned < 5) { person.state = 'rest'; person.wait = 6+6*random(); person.walkSpeed = 0; avoid.turned = -9; return; }
    avoid.turned = walkingTime;
    person.way = -person.way; person.pass = null; person.detour = null;
  }
  function turnTo(person, angle, dt, rate) {
    const turn = Math.atan2(Math.sin(angle-person.heading), Math.cos(angle-person.heading));
    person.heading += Math.sign(turn)*Math.min(Math.abs(turn), rate*dt);
  }
  function clearGround(person, heading, reach) {
    const sx = Math.sin(heading), sz = Math.cos(heading);
    for (let t = 1; t <= reach; t += 1) if (bodyBlocked(person,person.x+sx*t,person.z+sz*t)) return t-1;
    return reach;
  }
  // Frozen, hands up, down on the ground or looking on: whatever keeps them where they are.
  function standFrightened(person, dt) {
    const fear = person.fear, now = walkingTime;
    if (fear.casualty) { fear.x = fear.casualty.x; fear.z = fear.casualty.z; }
    const dx = fear.x-person.x, dz = fear.z-person.z, d = Math.hypot(dx,dz);
    person.steerX = person.steerZ = 0;
    if (fear.plan!=='duck' && fear.plan!=='cover' && d>.05) turnTo(person,Math.atan2(dx,dz),dt,fear.stage==='act' ? 5 : 9);
    if (fear.stage!=='act') return;
    person.mad -= dt;
    const waited = now-fear.planned, unseen = now-fear.seen;
    // How long since the muzzle was last on them.
    if (fear.aimed) fear.onMe = now;
    const off = now-(fear.onMe ?? fear.planned);
    if (fear.plan==='cover') {
      // Down behind a car for as long as it is between them and the shooting. Once it has been quiet a while, they go.
      person.mad = Math.max(person.mad, 1);
      if (uncovered(person,fear,fear.cover)) { fear.covered = true; setPlan(person,'bolt'); }
      else if (now-fear.jolt > fear.patience) { fear.covered = true; setPlan(person,unseen>6 ? 'leave' : 'bolt'); }
    } else if (fear.plan==='kneel') {
      // On their knees they stay there while it is anywhere near them. Gone, or turned away for a while, they get up.
      person.mad = Math.max(person.mad, 1);
      if (unseen > 1.5) setPlan(person,'leave');
      else if (off > 2.2) setPlan(person,'bolt');
    } else if (fear.plan==='freeze') {
      // It passes. Then the hands go up, or they run.
      if (unseen > 1.1) setPlan(person,'leave');
      else if (waited > fear.patience) setPlan(person,fear.aimed && d<8 ? 'comply' : 'bolt');
    } else if (fear.plan==='comply') {
      // The gun is gone, or pointing somewhere else: get out while it is. Kept on them, they edge back from it.
      if (unseen > 1.1) setPlan(person,'leave');
      else if (!fear.aimed && waited>.5 || d>11) setPlan(person,'bolt');
      else if (waited > fear.patience) setPlan(person,'backoff');
    } else if (fear.plan==='duck') {
      // Nothing more for a few seconds, or it is coming this way.
      if (now-fear.jolt > fear.patience || d<4 && !fear.aimed && waited>1) setPlan(person,unseen>6 ? 'leave' : 'bolt');
    } else if (fear.plan==='help') {
      // Down beside them for as long as they can do any good, unless they are up again or gone.
      const hurt = fear.casualty;
      person.mad = Math.max(person.mad, 1);
      if (!hurt || hurt.gone || hurt.state!=='down' || !people.includes(hurt) || waited > fear.patience) settle(person);
    } else if (fear.plan==='object' && fear.kind==='pest') {
      // Told to back up. Given room, that is the end of it. Crowded for longer, the hardest of them shove whoever it
      // is off, and anybody else has had enough and goes.
      person.mad = Math.max(person.mad, 1);
      if (d > 3 || unseen > 1.5) settle(person);
      else if (waited > fear.patience) {
        if (temperament(person).nerve > .88 && playerNow?.mode==='walk') {
          person.fear = null; person.eyesOn = null;
          Object.assign(person,{state:'fight', mad:5, fights:true, fightFrom:person.fightFrom ?? {x:person.x, z:person.z}});
        } else setPlan(person,'leave');
      }
    } else if (fear.plan==='object') {
      // They have said it. Put away, that is the end of it; still out, or coming nearer, they go. If it comes up,
      // frighten() changes their mind for them.
      person.mad = Math.max(person.mad, 1);
      if (unseen > 1.5) settle(person);
      else if (d < 2.4) setPlan(person,'backoff');
      else if (waited > fear.patience) setPlan(person,'leave');
    } else if (fear.casualty) {
      // Looking on at somebody lying there: for a while, and then they cannot stay.
      if (person.mad <= 0 || fear.casualty.state!=='down') settle(person);
    } else if (d < fear.safe*.75) setPlan(person,'leave');
    else if (person.mad <= 0) settle(person);
  }
  // Running from it, backing off from it or hurrying away: each along a line that takes them further from it.
  function fleeFrom(person, dt, others) {
    const fear = person.fear, now = walkingTime, t = temperament(person);
    if (fear.stage!=='act') { fear.stage = 'act'; fear.plan = 'bolt'; fear.planned = now; fear.pose = null; }
    const dx = person.x-fear.x, dz = person.z-fear.z, d = Math.hypot(dx,dz), away = d>.05 ? Math.atan2(dx,dz) : person.heading;
    person.mad = (person.mad||0)-dt;
    if (fear.casualty && (fear.plan==='help' || fear.plan==='watch')) {
      const hurt = fear.casualty, helping = fear.plan==='help';
      if (hurt.gone || hurt.state!=='down') { settle(person); return; }
      const gx = hurt.x+fear.beside.x, gz = hurt.z+fear.beside.z, gap = Math.hypot(gx-person.x,gz-person.z);
      person.mad = Math.max(person.mad, 6);
      if (gap > (helping ? .22 : .5) && now-fear.planned < 14) {
        // To help, at a run until they are nearly there. To look, at a walk.
        const before = gap;
        walkTowards(person,gx,gz,Math.min(gap,(!helping ? 1.45 : gap>2.5 ? 3 : 1.5)*dt),others,(x,z) => !bodyBlocked(person,x,z));
        // Somebody is in the way: this is near enough to see from.
        fear.stalled = before-Math.hypot(gx-person.x,gz-person.z) < .2*dt ? (fear.stalled||0)+dt : 0;
        if (helping || fear.stalled < .6) return;
      }
      // Down beside them, or standing a few paces off: turned to them either way.
      fear.arrived = true;
      if (helping) { Object.assign(fear,{planned:now,pose:'crouch'}); person.state = 'cower'; person.steerX = person.steerZ = 0; }
      else setPlan(person,'watch');
      return;
    }
    if (fear.plan==='cover') {
      const spot = fear.cover, gap = Math.hypot(spot.x-person.x, spot.z-person.z);
      person.mad = Math.max(person.mad, 3);
      // It has driven off.
      if (Math.hypot(spot.car.x-spot.cx,spot.car.z-spot.cz) > .6) { fear.covered = true; setPlan(person,'bolt'); return; }
      // Near enough is the first place the car is between them and it: nobody edges back towards a gun to be tidy.
      if (gap > .5 && !(gap < 1.3 && !uncovered(person,fear,spot))) {
        // At a run, slowing into it.
        // Round the end of the car if need be, and never by a step that takes them nearer the gun.
        hurry(person,Math.atan2(spot.x-person.x,spot.z-person.z),dt,others,(x,z) => !bodyBlocked(person,x,z) && Math.hypot(x-fear.x,z-fear.z) >= d-.25,Math.max(1.2,Math.min(4.4,gap*3.2)));
        // No way to it: no good.
        fear.stuck = person.haste?.braced ? (fear.stuck||0)+dt : 0;
        if (fear.stuck > .7 || now-fear.planned > 5) { fear.covered = true; setPlan(person,'bolt'); }
        return;
      }
      // Down behind it, arms over their head, for a few seconds longer than the shooting.
      Object.assign(fear,{behind:true,pose:'cower',patience:4+5*(1-t.nerve)+2*random()});
      person.state = 'cower'; person.steerX = person.steerZ = 0;
      return;
    }
    if (fear.plan==='backoff') {
      const step = BACK_PACE*(person.look.height||1.76)/1.76*dt, sx = Math.sin(away), sz = Math.cos(away);
      fear.backUntil ??= now+.8+.9*(1-t.quick);
      turnTo(person,away+Math.PI,dt,7);
      const open = clearTravel(person,sx,sz,step,others)>=step*.98 && !bodyBlocked(person,person.x+sx*step,person.z+sz*step);
      if (open) { person.x += sx*step; person.z += sz*step; }
      person.steerX = person.steerZ = 0;
      // Far enough, or backed into something: turn and go. From a scuffle that is far enough to stand and look.
      const mild = fear.level < .5;
      if (!open || now>=fear.backUntil || d>(fear.casualty ? 3.4 : mild ? 5.5 : 9)) {
        setPlan(person,!mild ? 'bolt' : fear.casualty ? choosePlan(person,'casualty',Math.max(3,d),{chance:random()}) : t.curious>.45 ? 'watch' : 'leave');
      }
      return;
    }
    const carried = fear.kind==='gun' && fear.level<.5;
    // From far enough off the curious turn round to see what it is about.
    if (carried && fear.plan==='leave' && !fear.looked && d>fear.safe && t.curious>.62) { fear.looked = true; setPlan(person,'watch'); return; }
    // Somebody running with them: the second keeps to the first one's line, and the first does not leave them behind.
    const mate = fear.with, paired = mate?.fear?.with===person && mate.state==='flee' && !mate.reaction ? mate : null;
    const apart = paired ? Math.hypot(paired.x-person.x,paired.z-person.z) : 0;
    if (paired && !fear.lead && paired.fear.course!=null && apart<9) { fear.course = paired.fear.course; fear.replan = now+.3; }
    if (now >= fear.replan) {
      const from = {x:fear.x, z:fear.z, y:fear.y ?? person.y};
      // From across the avenue a wall in between is no longer what matters, and a long sight line is slow to trace.
      const hidden = fear.level>=.6 && now-fear.seen<3 && d<40 ? (x,z) => !eyeLine({x,z,y:person.y},from) : null;
      fear.course = flightCourse(person,fear,(heading,reach) => clearGround(person,heading,reach),{hidden,onRoad:isRoad,roadCost:carried ? .7 : .18}) ?? away;
      fear.replan = now+.55+.45*t.wind;
    }
    // A run eases into a hurried walk once there is distance, and nobody sprints for long.
    fear.eased = fear.plan==='leave' || d>fear.safe;
    // Shots keep heads down for some seconds after the last of them. A gun that has not gone off, a little.
    const low = fear.kind==='shot' ? Math.max(.3,Math.min(1,1.25-(now-fear.jolt)/4)) : fear.kind==='gun' && !fear.eased ? .3 : 0;
    fear.ducking = (fear.ducking||0)+Math.max(-dt/1.2,Math.min(dt/.25,low-(fear.ducking||0)));
    const winded = now-fear.planned > 7+9*t.wind;
    let limit = person.limp ? recoveryPace(person) : person.wound?.keeps==='stagger' ? 1.3+.3*t.quick : fear.eased ? 1.75+.35*t.quick : winded ? 3.3+.6*t.wind : Infinity;
    if (paired && fear.lead && apart>2.4 && apart<12 && (person.x-paired.x)*Math.sin(fear.course??away)+(person.z-paired.z)*Math.cos(fear.course??away)>0) limit = Math.min(limit,3.1);
    // Finding a way round whoever is in front may mean a step sideways. It never means a step back towards it.
    const open = d<45 ? (x,z) => !bodyBlocked(person,x,z) && Math.hypot(x-fear.x,z-fear.z)>=d-.25 : (x,z) => !bodyBlocked(person,x,z);
    hurry(person,fear.course,dt,others,open,limit);
    // Boxed in: get down where they are, and try again in a moment.
    fear.stuck = person.haste?.braced ? (fear.stuck||0)+dt : 0;
    if (fear.stuck > .8 && fear.level >= .6) { setPlan(person,'duck'); fear.patience = 1.5+2*random(); fear.jolt = now; return; }
    if (person.mad <= 0) settle(person);
  }

  function combat(person, dt, player, others, officers) {
    if(person.blow && (person.state!=='fight' || person.reaction || !player)){
      person.blow=null;person.once=false;person.strikeDue=null;
    }
    person.stun = Math.max(0, (person.stun || 0) - dt);
    if (!person.shove) person.shove = [0, 0];
    if (person.state === 'down' && !person.reaction) {
      varyFall(person,receiveImpulse(person,person.vx||0,person.vz||0,{fall:true,lift:person.liftOff||0,
        rest:person.out ? Infinity : Math.max(.1,(person.down||3)-2.2)}));
    }
    if (person.reaction) {
      const r=person.reaction;
      // The blow arrived after the simulation advanced this frame. Show the
      // first recoil at the contact location before carrying momentum forward.
      if (r.justStruck) { dt=0; r.justStruck=false; }
      if (r.fall && r.rest===Infinity && r.grounded && r.angle>=Math.PI/2 && person.wound?.keeps==='drag' && !person.dead && !person.out) dragAlong(person,r,dt);
      if(person.roomImpact && person.visit && !person.wound){
        stepRoomInjury(person.visit.view,person,dt);
        if(!person.reaction){delete person.roomImpact;person.state='shopping';}
        return;
      }
      if(person.backToSeat && person.visit && !person.escape && !person.wound && !person.fear){
        stepRoomInjury(person.visit.view,person,dt);
        person.vx=person.reaction?r.vx:0;person.vz=person.reaction?r.vz:0;
        person.fade=0;person.once=false;
        return;
      }
      stepImpulse(person,dt,(actor,x,z)=>{
        if (!bodyBlocked(actor,x,z)) return catchNeighbour(actor,x,z,others) || {x,z};
        if (!bodyBlocked(actor,actor.x,z)) return {x:actor.x,z,hit:{nx:-Math.sign(r.vx),nz:0}};
        if (!bodyBlocked(actor,x,actor.z)) return {x,z:actor.z,hit:{nx:0,nz:-Math.sign(r.vz)}};
        r.vx=r.vz=0;
        return {x:actor.x,z:actor.z};
      },actor=>actor.visit?.view.floor ?? heightAt(actor.x,actor.z,actor.y));
      person.vx=r.vx; person.vz=r.vz;
      person.clip=r.clip; person.time=r.time; person.fade=0; person.once=false;
      if (!person.reaction) {
        if(r.brace)person.clip='idle';
        if (r.fall) {
          if (person.calm || person.robbery) rejoin(person);
          else if (person.avenges && player && !person.wound) {
            // Thrown out of their own car, and not having it: up, and after whoever took it.
            Object.assign(person,{avenges:false, state:'fight', mad:7, fights:true, fightFrom:{x:person.x, z:person.z}});
          } else {
            // Back on their feet with it still going on: away from that, not just from whoever is nearest.
            const danger = person.fear ? null : nearestDanger(person,60);
            if (danger) assaulted(person,danger.x,danger.z,danger.kind);
            person.state='flee'; person.mad=3;
          }
          person.hp=3; person.calm=false; person.liftOff=0;
        } else if (person.state==='walk' || person.state==='wait') rejoin(person);
      }
      return;
    }
    if (person.state === 'cower' && person.fear) { standFrightened(person,dt); return; }
    if (person.state === 'cower') {
      if (person.held && player && !player.armed) {
        person.state='flee'; person.held=false; person.mad=4; return;
      }
      person.mad = (person.mad || 0) - dt;
      if (player && person.held) person.heading = Math.atan2(player.x-person.x,player.z-person.z);
      if (person.mad <= 0) { person.held=false; rejoin(person); }
      return;
    }
    if (person.state === 'flee' && person.robbery) { runFromShop(person,dt,player,others); return; }
    if (person.state === 'flee' && person.fear) { fleeFrom(person,dt,others); return; }
    const threat = person.fireOrigin || player;
    const away = threat ? { x: person.x - threat.x, z: person.z - threat.z } : { x: Math.sin(person.heading || 0), z: Math.cos(person.heading || 0) };
    if (person.state === 'flee') {
      person.mad = (person.mad || 0) - dt;
      const awayAngle=Math.hypot(away.x,away.z)>.01?Math.atan2(away.x,away.z):person.heading;
      const end=(person.look.pace||1.36)+Math.max(0,person.mad)*8;
      const pace=person.limp?recoveryPace(person):person.wounded?2.1:end;
      hurry(person,awayAngle,dt,others,(x,z)=>!bodyBlocked(person,x,z),pace);
      if (person.mad <= 0) { person.fireOrigin = null; rejoin(person); }
      return;
    }
    person.mad = (person.mad || 0) - dt;
    if (person.boarding) {
      // Back to the door they got out of, and in.
      const car = person.returnsTo, x = car.x+1.55*Math.cos(car.angle), z = car.z-1.55*Math.sin(car.angle), gap = Math.hypot(x-person.x,z-person.z);
      if (car.controlled || car.destroyed || !car.driverEjected || walkingTime > person.boarding) { person.boarding = 0; person.returnsTo = null; rejoin(person); return; }
      if (gap > .45) { walkTowards(person,x,z,Math.min(gap,(person.look.pace||1.4)*1.25*dt),others,(px,pz)=>!bodyBlocked(person,px,pz)); return; }
      boarded.push(car); person.gone = true;
      return;
    }
    if (!player || person.stun > 0) {
      if (person.mad <= 0) rejoin(person);
      return;
    }
    const dx = player.x - person.x, dz = player.z - person.z, gap = Math.hypot(dx, dz) || 1;
    // A committed swing cannot track a sidestep or turn through a wall.
    if(!person.blow)turnTo(person,Math.atan2(dx,dz),dt,9);
    // No follow-up through a fall. A uniform stepping between the two
    // people also ends the retaliation, even during the wind-up.
    if (player.reaction?.fall || player.cuffed || officers?.some(o=>!o.dead && !o.reaction && !o.exiting &&
        Math.abs((o.y||0)-(person.y||0))<1.75 && Math.hypot(o.x-person.x,o.z-person.z)<4.5 && eyeLine(person,o))) {
      person.strikeDue=null;person.blow=null;person.attack=0;person.once=false;
      person.fightFrom=null;person.stomach=undefined;person.mad=0;
      rejoin(person);
      return;
    }
    if(person.blow){
      const swing=person.blow;
      if(person.clip!==swing.clip || !person.once || person.strikeDue==null && swing.time<swing.load){
        person.blow=null;person.strikeDue=null;
      }else{
        const check=swing.time<swing.load && swing.time+dt>=swing.load;
        const hit=advanceSwing(swing,person,player,dt,check && eyeLine(person,player));
        if(hit){
          damage+=12;counterblow=hit;
          if(person.grabUntil>walkingTime && player.armed){disarm=true;person.grabUntil=0;}
        }
        person.strikeDue=swing.time<swing.load?swing.load-swing.time:null;
        if(swing.time>=swing.end){
          person.blow=null;person.once=false;
          show(person,'guard');
        }
      }
    }
    person.attack=Math.max(0,(person.attack||0)-dt);
    if(person.blow){
      person.steerX=person.steerZ=0;
    } else if (gap > 1.05) {
      // They come at somebody who stays to fight. They do not chase one who backs off down the street: they hold
      // their ground with their hands up until it is plain that it is over.
      const from = person.fightFrom, strayed = from ? Math.hypot(person.x-from.x,person.z-from.z) : 0;
      if (gap < 6.5 && strayed < 8) walkTowards(person,player.x,player.z,Math.min(gap - 0.9, 3.5 * dt),others,(x,z)=>!bodyBlocked(person,x,z));
      else person.steerX = person.steerZ = 0;
    } else if (dt>0 && player.mode==='walk' && !player.reaction && !person.attack &&
        dx*Math.sin(person.heading)+dz*Math.cos(person.heading)>.86*gap && eyeLine(person,player)){
      person.strikeCounts ??= {hand:Math.floor(random()*handStrikes.length)};
      const group=gap>.88?'hand':handGroup(person.walkSpeed,gap);
      const clip=nextStrike(person,random()<.25?'kick':group);
      person.blow=windUp(clip);
      person.attack=person.blow.end+.44;
      person.strikeDue=person.blow.load;
      show(person,clip,true);
    }
    if (person.mad <= 0) {
      // Got out of their car to have it out: said, they walk back to it. With it gone, or taken, they are on foot.
      const car = person.returnsTo;
      if (car && !person.wound && !car.controlled && !car.destroyed && car.driverEjected && Math.hypot(car.x-person.x,car.z-person.z) < 30) { person.boarding = walkingTime+14; person.mad = 14; }
      else { person.returnsTo = null; rejoin(person); }
    }
  }

  // --- What they are seen doing ---------------------------------------------------------
  /** Change the movement a person is shown in; `once` plays it through before anything else is shown. */
  function show(person, clip, once = false) {
    if (person.clip === clip && !once) return;
    person.from = person.clip; person.fromTime = person.time; person.fade = person.clip ? 1 : 0;
    person.clip = clip; person.time = 0; person.once = once;
  }
  const lengthOf = clip => figures ? figures.seconds(clip) : 1;
  const striding=clip=>clip==='walk'||clip==='jog'||clip==='sprint';
  function animate(person, dt) {
    if(person.reaction || person.visit?.script && !person.escape && !person.visit.interrupted) return;
    if(person.blow && person.clip===person.blow.clip && person.once)return;
    if(person.visit && person.venueDuel?.phase==='inside' && !person.sitting){
      person.fade=Math.max(0,(person.fade||0)-dt*5.5);
      if(!person.venueDuel.swing)person.time=(person.time||0)+dt;
      return;
    }
    person.fade = Math.max(0, (person.fade || 0) - dt * 5.5);
    const fear=person.fear, sheltering=person.visit?.shelter>walkingTime && !person.sitting && !person.escape;
    if (person.once) { person.time += dt; if (person.time < lengthOf(person.clip) - .02) return; person.once = false; }
    const speed = person.gaitSpeed ?? person.walkSpeed ?? person.look.pace;
    const scale=(person.look.height || 1.76)/1.76;
    const gait=castGait(memberOf(person.look));
    let clip='walk', rate=speed/(walkingPace(gait)*scale);
    if(person.grappled){clip='guard';rate=1;}
    else if (person.airborne) {clip='fall';rate=1;}
    else if (person.state === 'down') { clip = 'lying'; rate = 1; }
    else if (person.robbery?.blocked || (person.escape && !person.escape.composed && !person.escape.path) || sheltering) { clip = 'cower'; rate = 1; }
    else if (person.state === 'fight' && !person.boarding) { clip = 'guard'; rate = 1; }
    else if (person.state === 'cower') { clip = fear?.pose || (person.held ? 'handsUp' : 'cower'); rate = 1; }
    else if (person.state === 'flee' && fear?.plan === 'backoff') { clip = 'backAway'; rate = 1; }
    // A car bearing down on them: rooted to the spot, or backing off from it with their palms out.
    else if (person.trafficDodge?.frozen) { clip = 'frozen'; rate = 1; }
    else if (person.trafficDodge?.ward) { clip = 'backAway'; rate = 1; }
    else if (person.streetRole?.clip && !person.trafficDodge) {clip=person.streetRole.clip;rate=1;}
    else if (speed < (person.clip==='idle' ? .14 : .07) || person.visit?.wait > 0) { clip = 'idle'; rate = 1; }
    else if(person.limp || person.wound?.keeps==='stagger'){rate/=shortStride(person.limp||.6);}
    else if(speed>(person.clip==='sprint'?5.6:6.05)) {clip='sprint';rate=speed/(SPRINT_PACE*scale*(gait?.run??1));}
    else if(speed>(person.clip==='jog'?2:2.2)+(fear?.eased?.3:0) || (speed>.85 && !person.escape?.composed && !fear?.eased && !(fear?.casualty && fear.plan==='watch') && (person.state==='flee'||person.visit?.interrupted||person.escape))) {
      clip='jog';rate=speed/(JOG_PACE*scale*(gait?.run??1));
    }
    if(person.clip!==clip) {
      const prior=person.clip;
      const phase=striding(prior) && striding(clip)?(person.time/lengthOf(prior))%1:0;
      const start=prior?phase*lengthOf(clip):person.time;
      show(person,clip);
      person.time=start;
    }
    const step=dt*Math.min(rate,2);
    person.time=(person.time || 0)+step;
    if(person.fade && person.from) {
      // Keep the same loading foot on both clips throughout a transition.
      if(striding(person.from) && striding(clip))person.fromTime+=step*lengthOf(person.from)/lengthOf(clip);
      else if(person.from==='idle')person.fromTime+=dt;
    }
  }
  // A long detour can leave someone on another block. Measure to the
  // walkable strip, not the start of the curb or the street they left.
  function resumePavement(person){
    const {x,z,y,heading}=person,dx=Math.sin(heading),dz=Math.cos(heading);
    let best=32,route=null;
    for(const run of source || []){
      const first=run.points[0],reach=best+run.depth+run.length;
      if(Math.abs(x-first[0])>reach || Math.abs(z-first[1])>reach)continue;
      const {distance,s}=projectRun(run,x,z);
      if(distance>best+run.depth)continue;
      const at=along(run,s),dot=dx*at.tx+dz*at.tz;
      const inset=Math.min(.38,run.depth*.5);
      const lane=clamp((at.x-x)*at.nx+(at.z-z)*at.nz,inset,run.depth-inset);
      const px=at.x-at.nx*lane,pz=at.z-at.nz*lane;
      const score=Math.hypot(px-x,pz-z)+.6*(1-Math.abs(dot));
      if(score>=best || bodyBlocked(person,px,pz) || Math.abs(heightAt(px,pz,y)-y)>1.25)continue;
      best=score;
      route={run,s,lane,way:dot<0?-1:1};
    }
    if(!route)return false;
    Object.assign(person,route,{state:'walk',haste:null,hop:null,pass:null,detour:null,walkCheck:null,
      roadDetour:null,sidewalkRecovery:null,landing:null,crossStep:null,queuePoint:null,curbSpot:null,
      yieldTime:0,crossingPatience:null});
    return true;
  }

  function rejoin(person) {
    if(person.blow){person.blow=null;person.once=false;person.strikeDue=null;}
    if (person.robbery) {
      person.state = person.visit ? 'shopping' : 'flee';
      if (person.escape) person.escape.path = null;
      person.robbery.steerIn = 0;
      return;
    }
    if(person.haste && resumePavement(person))return;
    const run = person.run || nearestRun(person.x, person.z);
    person.run = run;
    if (!run) { person.gone = true; return; }
    person.s = projectRun(run,person.x,person.z).s; person.state = 'walk'; person.hop = null;
  }

  const nearestRun = (x, z) => { let best = null, near = 60; for (const run of source || []) { const a = run.points[0], d = Math.hypot(a[0] - x, a[1] - z); if (d < near) { near = d; best = run; } } return best; };

  // --- Cars, and people in a hurry ---------------------------------------------------------
  /**
   * What a moving car does to someone: hit at speed they are thrown down, nudged
   * they stagger, and when one bears down on them they start back from it.
   */
  const canDodge = person => !person.reaction && !person.grappled && !person.sitting &&
    ['walk','wait','rest','cross','flee'].includes(person.state);

  function dodgeSpace(person,x,z,urgent=false) {
    if(person.run && !person.run.plaza && person.state!=='cross' &&
        (urgent && isRoad!==assumedRoad || person.roadDetour && isRoad(person.x,person.z)))return onCurbRoute(person,x,z);
    if(person.run && person.state!=='cross')return sidewalkBounds(person,along(person.run,person.s))(x,z);
    return !bodyBlocked(person,x,z);
  }

  // A near miss warrants a single step back. When a car actually sweeps
  // through the walker's lane, compare the two exits, including the time
  // needed to clear the bumper and the space taken up by other traffic.
  function escapeStep(person,motion,others,side,length,width,ahead,urgent){
    const {car,speed}=motion,skate=car.mode==='skate';
    const ux=motion.vx/speed,uz=motion.vz/speed,sign=side>=0?1:-1;
    const seconds=clamp((ahead-length)/speed,.12,1.15);
    const radius=pedestrianRadius(person);
    const pace=urgent?clamp(3.86+((person.look.pace||1.35)-1.35)*.67,3.48,4.46):skate?2.5:2.89;
    const dodge={until:urgent?1.12:.65,age:0,pace,urgent,source:car};
    let best=.08;
    for(const dir of urgent?[sign,-sign]:[sign]){
      const desired=urgent?clamp(width+.41-dir*side,.73,2.51):skate ? .72:1.1;
      for(const slope of urgent?[0,.42,-.42,.76,-.76]:[0,.6,-.6]){
        const across=Math.sqrt(1-slope*slope)*dir;
        const dx=uz*across+ux*slope,dz=-ux*across+uz*slope;
        const reach=clearTravel(person,dx,dz,desired/Math.abs(across),others);
        if(reach<.21)continue;
        let travel=0;
        // Probe at intervals smaller than a leg so a long side step
        // cannot cut through a parked bicycle or the edge of a table.
        const samples=Math.ceil(reach/.255);
        for(let i=1;i<=samples;i++){
          const d=reach*i/samples;
          if(!dodgeSpace(person,person.x+dx*d,person.z+dz*d,urgent))break;
          travel=d;
        }
        if(travel<.21)continue;
        const x=person.x+dx*travel,z=person.z+dz*travel;
        const duration=travel/pace+.075;
        const time=clamp(seconds+travel*slope/speed,.05,duration);
        const clearance=Math.abs(side+across*travel);
        const early=Math.abs(side+across*travel*(time/duration));
        const score=Math.min(width+.34,early)+Math.min(width+.34,clearance)*.58
          -Math.abs(slope)*.17-duration*.36+(dir===sign ? .06:0);
        if(score<=best || clearance<Math.abs(side)+.1)continue;
        let free=true;
        for(const other of streetVehicles){
          if(other.car===car || !trafficAtHeight(other.car,person.y) ||
            Math.abs(other.car.x-x)>5+other.speed || Math.abs(other.car.z-z)>5+other.speed)continue;
          const design=other.car.identity?.asset?.design;
          if(vehicleSweepsPath(other,person.x,person.z,x-person.x,z-person.z,duration,0,
              (design?.W??1.9)*.5+radius,(design?.L??4.6)*.5+radius)){
            free=false;break;
          }
        }
        if(!free)continue;
        best=score;dodge.x=x;dodge.z=z;
        dodge.until=clamp(duration+.28,.52,1.16);
      }
    }
    return dodge;
  }

  function warnOfApproach(person,motion,others) {
    if(person.trafficDodge || !canDodge(person))return;
    const {car,vx,vz,speed}=motion, skate=car.mode==='skate';
    if(speed<(skate ? 1.8 : 2) || !trafficAtHeight(car,person.y) ||
        (skate && car.y>person.y+(person.look.height||1.72)))return;
    const dx=person.x+person.shove[0]-car.x,dz=person.z+person.shove[1]-car.z;
    const ux=vx/speed,uz=vz/speed,ahead=dx*ux+dz*uz,side=dx*uz-dz*ux;
    const length=skate ? .6 : (car.identity?.asset?.design?.L??4.6)/2+.35;
    const width=(skate ? .34 : (car.identity?.asset?.design?.W??1.9)/2)+pedestrianRadius(person);
    const notice=skate ? .65 : 1.25;
    if(ahead<-.35 || ahead>length+speed*notice || Math.abs(side)>length+width+1) return;
    const mx=(person.gaitX||0)*notice,mz=(person.gaitZ||0)*notice;
    const x=person.x+person.shove[0],z=person.z+person.shove[1];
    const urgent=!skate && vehicleSweepsPath(motion,x,z,mx,mz,notice,0,width+.14,length);
    if(!urgent && (person.scare>0 || !vehicleSweepsPath(motion,x,z,mx,mz,notice,0,width+(skate ? .48:.85),length)))return;
    if(urgent && person.scare>1.8)return;
    scares++;
    // What they do about it depends on how long there is, how fast it is coming, whether they saw it and who they
    // are. With it in front of them and time to spare, most people simply get out of its way with their eyes on
    // it. Taken by surprise they start, hands up, before they move. From one creeping up on them they back off with
    // their palms out at it. From one that is fast and almost on them they throw themselves aside. A few cannot move.
    const t=temperament(person), heading=person.heading||0, off=Math.hypot(dx,dz)||1;
    const sees=(-dx*Math.sin(heading)-dz*Math.cos(heading))/off>-.25 && !person.talkingTo;
    const kind=skate ? (sees ? 'step' : 'start') : urgent && t.nerve<.1 ? 'freeze' : urgent && speed>9 && t.quick<.8 ? 'dive' :
      !urgent && speed<3.4 && sees ? 'ward' : sees ? 'step' : 'start';
    // The ones with something to say about it say it. Everybody watches it go.
    person.scare=skate ? 1.5 : 2.3;
    if(!skate && kind!=='freeze' && t.nerve>.42)person.yell=walkingTime+1.3;
    person.eyesOn={x:car.x,z:car.z,y:car.y,until:walkingTime+2.4+2*t.curious,follow:car};
    if(kind==='dive'){
      // Off their feet and out of its line, to whichever side of it they were already on. They are up again in a moment.
      const sign=side>=0?1:-1, lx=uz*sign, lz=-ux*sign;
      person.x+=person.shove[0];person.z+=person.shove[1];person.shove[0]=person.shove[1]=0;
      Object.assign(person,{reaction:null,trafficDodge:null,liftOff:1.1,state:'down',hop:null,out:false,down:2.7+.9*t.quick,calm:true,mad:0,
        vx:lx*4.2+ux*.6,vz:lz*4.2+uz*.6});
      show(person,'knocked',true);
      return;
    }
    if(kind==='freeze'){
      // Rooted where they stand, facing it.
      person.trafficDodge={until:1.1,age:0,pace:0,urgent:true,source:car,frozen:true};
      return;
    }
    person.trafficDodge=escapeStep(person,motion,others,side,length,width,ahead,urgent);
    if(kind==='ward')person.trafficDodge.ward=true;
    else if(kind==='start')show(person,'flinch',true);
  }

  function stepTrafficDodge(person,dt,others) {
    const dodge=person.trafficDodge;
    if(!dodge || !dt)return false;
    if(!canDodge(person)){person.trafficDodge=null;return false;}
    dodge.until-=dt;dodge.age+=dt;
    const heading=person.heading;
    let turn=Math.atan2(dodge.source.x-person.x,dodge.source.z-person.z);
    if(dodge.x!==undefined){
      const moving=Math.hypot(dodge.x-person.x,dodge.z-person.z)>.075;
      const pace=dodge.pace*clamp(.25+dodge.age*6,.25,1);
      walkTowards(person,dodge.x,dodge.z,pace*dt,others,(x,z)=>dodgeSpace(person,x,z,dodge.urgent));
      if(dodge.urgent && moving && dodge.age>.117){
        if(person.clip==='flinch')person.once=false;
        turn=person.heading;
      }
    }
    person.heading=heading+Math.atan2(Math.sin(turn-heading),Math.cos(turn-heading))*(1-Math.exp(-dt*13));
    person.steerX=person.steerZ=person.forwardPace=0;
    if(person.run)person.s=projectRun(person.run,person.x,person.z).s;
    person.age+=dt;
    if(dodge.until<=0)person.trafficDodge=null;
    return true;
  }

  function traffic(person, dt, player, playerContacts, others) {
    person.scare = Math.max(0, (person.scare || 0) - dt);
    if (person.state === 'down') return;
    for (const motion of nearbyTraffic(person.x+person.shove[0],person.z+person.shove[1])) {
      const {car,sin:fx,cos:fz,vx,vz,speed:v}=motion;
      const dx = person.x + person.shove[0] - car.x, dz = person.z + person.shove[1] - car.z;
      if (Math.abs(dx)>noticeRange || Math.abs(dz)>noticeRange) continue;
      if (!trafficAtHeight(car, person.y)) continue;
      const along = dx * fx + dz * fz, across = dx * fz - dz * fx, ux = vx / v, uz = vz / v;
      if (car.mode!=='skate' && Math.abs(along) < 2.55 && Math.abs(across) < 1.2) {
        if ((person.struck || 0) > 0) continue;
        person.struck = 1;
        person.trafficDodge=null;
        // Above about thirty miles an hour nobody gets up; below twenty nearly everybody does.
        const dead = v > 3.5 && random() < clamp((v - 8) / 6, 0, 1);
        struck.push({ car, speed: v, player: Boolean(car.controlled), x: person.x, z: person.z, dead, person });
        if (v > 3.5) {
          // Thrown the way the car was going and a little aside; hard enough, and they do not get up.
          person.x += person.shove[0]; person.z += person.shove[1]; person.shove[0] = person.shove[1] = 0;
          person.reaction=null; person.liftOff=Math.min(4.5,v*.21);
          person.state = 'down'; person.hop = null; person.out = dead; person.dead = dead; person.down = 5 + v * .35; person.calm = false; person.mad = 0;
          person.vx = ux * v * .7 + (across > 0 ? fz : -fz) * 1.2; person.vz = uz * v * .7 - (across > 0 ? fx : -fx) * 1.2;
          show(person, 'knocked', true);
        } else {
          receiveImpulse(person,vx*.7+(across>0 ? fz : -fz),vz*.7-(across>0 ? fx : -fx));
          show(person, 'stumble', true);
        }
        continue;
      }
      if(car.controlled || car===player || car._loose>0 || person.state==='cross' || person.roadDetour && isRoad(person.x,person.z))
        warnOfApproach(person,motion,others);
    }
    person.struck = Math.max(0, (person.struck || 0) - dt);
    // Somebody on foot barging into them.
    if (!playerContacts && player && player.mode === 'walk' && (person.bumped || 0) <= 0 && person.state !== 'fight' && person.state !== 'down') {
      const dx = person.x + person.shove[0] - player.x, dz = person.z + person.shove[1] - player.z, d = Math.hypot(dx, dz), pace = Math.hypot(player.velocityX || 0, player.velocityZ || 0);
      if (trafficAtHeight(player,person.y) && d < .62 && d > .001 && pace > 1.2 && (dx * (player.velocityX || 0) + dz * (player.velocityZ || 0)) / (d * pace) > .3) {
        person.bumped = 1.4;
        bumps.push({person, pace, hard:pace>6.5});
        if (pace > 6.5) {
          person.calm = person.state !== 'flee' && person.state !== 'cower';
          person.x += person.shove[0]; person.z += person.shove[1]; person.shove[0] = person.shove[1] = 0;
          person.reaction=null; person.liftOff=.65; person.state = 'down'; person.hop = null; person.out = false; person.down = 3;
          person.vx = (player.velocityX || 0) * .45; person.vz = (player.velocityZ || 0) * .45;
          show(person, 'knocked', true);
        }
        else { receiveImpulse(person,dx/d*pace*.65,dz/d*pace*.65); if (pace > 3) show(person, 'stumble', true); }
      }
    }
    person.bumped = Math.max(0, (person.bumped || 0) - dt);
  }

  /** The nearest person still on their feet, within arm's reach of a punch. */
  function closest(x, z, reach = 2.2, available = false) {
    let best = null, bestD = reach;
    for (const person of people) {
      if (person.state === 'down' || (available && !['walk','wait','rest'].includes(person.state))) continue;
      const dist = Math.hypot(person.x - x, person.z - z);
      if (dist < bestD) { best = person; bestD = dist; }
    }
    return best;
  }

  /** A close contact can cost a step or put a walker off balance. */
  function strike(x, z, angle, {reach=1.85,power=1,impact=1,momentum=0,y,bystanders=[],time=0,low=false,clip,target:locked}={}) {
    const waiting=bystanders.filter(actor=>!(actor.absentUntil>time || actor.downUntil>time));
    const candidates=waiting.length ? people.concat(waiting) : people;
    let target=locked===undefined ? inFront(x,z,angle,reach,.2,y,candidates,low)
      : candidates.includes(locked) && !locked.gone && !locked.dead && (low || locked.state!=='down') ? locked : null;
    if(low && target?.state!=='down' && !target?.reaction?.fall) return null;
    if(target && waiting.includes(target)){
      target.leaveBike?.();
      target.absentUntil=time+60;
      target=streetWitness(target);
    }
    return land(target,x,z,power,momentum,clip,impact);
  }
  /** Find the nearest eligible person in reach and in front of the attacker. */
  function inFront(x, z, angle, reach, cone, y, candidates=people, includeDown=false) {
    const fx = Math.sin(angle), fz = Math.cos(angle);
    let best = null, bestD = reach;
    for (const person of candidates) {
      if (person.gone || person.dead || (person.state === 'down' && !includeDown) || Math.abs(y-person.y)>1.3) continue;
      const dx = person.x - x, dz = person.z - z, dist = Math.hypot(dx, dz);
      if (dist > bestD || dist < 0.01 || (person.state==='down' && dist>1.25)) continue;
      if ((dist > .75 || person.state==='down' || includeDown) && (dx * fx + dz * fz) / dist < cone) continue;
      best = person; bestD = dist;
    }
    return best;
  }
  // Falling during a scuffle is recoverable. A stumble carries the
  // incoming motion into the first step until a wall or person stops it.
  function land(best, x, z, power, momentum, strikeClip, impact) {
    if (!best) return null;
    resent(best,'struck');
    if (!best.shove) best.shove = [0, 0];
    loseBalance(best,power*impact,walkingTime);
    best.stun = 0.45;
    best.strikeDue=null;best.blow=null;
    best.x+=best.shove[0]; best.z+=best.shove[1]; best.shove=[0,0];
    const dx = best.x - x, dz = best.z - z, dist = Math.hypot(dx, dz) || 1;
    best.sitting=false;
    const force=3.4*power*impact+.65*momentum;
    if (best.state === 'down' || best.reaction?.fall) {
      const lying=!best.reaction || best.reaction.angle>=Math.PI/2;
      const reaction=receiveImpulse(best,dx/dist*2,dz/dist*2,{fall:true,rest:Math.max(1,best.reaction?.rest || 0)});
      if (lying) {reaction.angle=Math.PI/2; reaction.clip='lying';}
      best.calm=false;
    } else if (best.hp <= 0 || momentum>5.5) {
      unsteadyFall(best);
      best.state='down'; best.mad=0; best.hop=null; best.out=false; best.dead=false;
      best.calm=false; best.reaction=null; best.vx=dx/dist*force; best.vz=dz/dist*force;
      show(best,'knocked',true);
    } else {
      // Who stands their ground is settled the first time they are hit: the bold, and not the old or the small.
      if (best.fights === undefined) best.fights = best.bold && (best.look.height || 1.7) > 1.5 && random() < .55;
      if (best.robbery && best.visit) rejoin(best);
      else if (best.fights && !best.robbery && (best.stomach = best.stomach===undefined ? resolve(best) : best.stomach-power) > 0) {
        best.state = 'fight'; best.mad = 8; best.fear = null; best.fightFrom ??= {x:best.x, z:best.z};
      } else {
        // Running from it, or having stood up to it and had enough: a step back with the hands up first, for those.
        best.state = 'flee'; best.mad = 5; best.hop = null;
        if (!best.robbery) { assaulted(best,x,z,'fight'); if (best.fights) setPlan(best,'backoff'); }
        best.fights = false;
      }
      const across=(dx*Math.cos(best.heading||0)-dz*Math.sin(best.heading||0))/dist;
      const directional=strikeClip && Math.abs(across)>.38 ? (across>0?'reelRight':'reelLeft') : null;
      const clip=directional ?? meleeMoves[strikeClip]?.reaction ?? (power>1 ? 'stumble' : best.hp===1 ? 'hitChest' : 'hitHead');
      const sweep=meleeMoves[strikeClip]?.sweep||0;
      const forward=Math.sqrt(1-sweep*sweep);
      stagger(best,(dx*forward+dz*sweep)/dist*force,(dz*forward-dx*sweep)/dist*force,clip);
      show(best,clip,true);
    }
    if (strikeClip && best.reaction && !best.reaction.fall) {
      best.reaction.justStruck=true;
      best.reaction.time=best.reaction.poseLead=.045;
    }
    return best;
  }

  // What a round does depends on where it lands (street-wounds.js): `part` is the knee, the hand or the belly it
  // met, and where only the old `zone` is known a part is drawn for it. An arm is clutched and run with. A leg
  // gives way on its own side, and is limped on or dragged afterwards. A round in the body doubles somebody over,
  // on the spot or a few seconds later. Injury and recovery outlast a change of room, role or pose.
  function hitByShot(person, direction, zone = 'torso', part = null, given = null) {
    if (person.dead) return true;
    if (!person.shove) person.shove = [0, 0];
    person.x += person.shove[0]; person.z += person.shove[1]; person.shove[0] = person.shove[1] = 0;
    person.hop = null; person.calm = false;
    const down = person.state === 'down' || Boolean(person.reaction?.fall);
    // Shot where they sit, or crouched down or on their knees, somebody goes over from there: nobody is stood up
    // to be knocked down. `lean` is how far over they are to begin with.
    const seated = !down && Boolean(person.sitting || person.fromSeat), pose = person.fear?.pose;
    const crouched = !down && !seated && person.state === 'cower' && !person.held && (pose === 'cower' || pose === 'kneel' || !person.fear) ||
      !down && !seated && pose === 'kneel';
    const lean = seated ? .8 : crouched ? (pose === 'kneel' ? .55 : .95) : 0;
    person.fromSeat = false;
    const company = person.fear?.with || walkingCompany(person)?.friend;
    part ??= partForZone(zone,favouredLeg(person),random());
    const {region, side} = partOf(part), leg = isLeg(region), lame = leg && (person.limp || 0)*side < 0;
    // Weight on the other foot lets a leg give way without a fall.
    const caught = leg && !down && hurtLeg(person,side);
    // `given` is a wound already decided: somebody shot at the wheel of a car who has only now got out of it.
    const wound = given ? {...given} : woundFrom(part,{chance:random(),luck:random(),trauma:person.trauma || 0,
      speed:person.gaitSpeed ?? person.walkSpeed ?? 0,down,caught,lame});
    person.wounds = (person.wounds || 0) + 1; person.wounded = true;
    if (!wound.fatal) resent(person,'shot');
    person.trauma = (person.trauma || 0) + wound.weight;
    wound.at = walkingTime;
    if (wound.limp && !lame) person.limp = wound.limp;
    if (wound.sinks) person.sinkAt = Math.min(person.sinkAt ?? Infinity, walkingTime+wound.sinks);
    const marks=addMark(wound,person.wound);
    person.wound = worse(person.wound,wound);
    person.wound.marks=marks;
    person.carry = null;
    if (!wound.falls && !lean) {
      person.hp = Math.min(person.hp ?? 3, 1); person.stun = .7;
      if (person.robbery && person.visit) rejoin(person);
      else {
        person.state = 'flee'; person.mad = 14;
        // The round came from back along its line. The report that follows says exactly where.
        if (!person.robbery && people.includes(person)) assaulted(person,person.x-direction.x*12,person.z-direction.z*12,'shot');
      }
      stagger(person,direction.x*1.1,direction.z*1.1,wound.recoil);
      show(person,wound.recoil,true);
      return false;
    }
    const dead = wound.fatal;
    // They know which way it came from, for when they can move again.
    if (!dead && !person.fear && !person.robbery && people.includes(person)) assaulted(person,person.x-direction.x*12,person.z-direction.z*12,'shot');
    // How long they lie there: for good, or until they can try the leg. A wound that would have left somebody on
    // their feet tips them over from a crouch or a seat all the same, and they are up again in a moment.
    const rest = dead || person.wound.keeps === 'drag' || person.wound.keeps === 'none' ? Infinity : wound.falls ? wound.rises : 1.4+1.4*random();
    person.state = 'down'; person.down = dead ? 12 : rest; person.mad = 0; person.out = dead; person.dead = dead; person.hp = 0;
    person.liftOff = 0; person.sinkAt = null;
    // A round in the head or the body barely moves somebody. A leg that goes takes them down on its own side.
    const push = (region === 'head' ? .35 : .7)*(lean ? .6 : 1), heading = person.heading || 0;
    person.vx = direction.x * push + (leg && !down ? side*Math.cos(heading)*.8 : 0);
    person.vz = direction.z * push - (leg && !down ? side*Math.sin(heading)*.8 : 0);
    if (person.reaction?.fall) {
      person.reaction.rest = rest;
      person.reaction.recover = 0;
    } else {
      person.reaction = null;
      varyFall(person,receiveImpulse(person,person.vx,person.vz,{fall:true,rest:rest===Infinity ? Infinity : Math.max(.6,rest-2.2),lean}));
      show(person, 'knocked', true);
    }
    stayWith(company,person,direction);
    return dead;
  }
  // Somebody has gone down with a round in them, and whoever was walking with them is still on their feet. All but
  // the most frightened do not leave them: they get down beside them, shooting or no shooting, and stay.
  function stayWith(mate, hurt, direction) {
    if (!mate || mate===hurt || mate.dead || mate.state==='down' || mate.reaction || mate.grappled || !people.includes(mate) ||
        Math.hypot(mate.x-hurt.x,mate.z-hurt.z) > 12 || temperament(mate).nerve < .2) return;
    if (!mate.fear) assaulted(mate,hurt.x-direction.x*12,hurt.z-direction.z*12,'shot');
    Object.assign(mate.fear,{casualty:hurt, stage:'act', with:hurt, lead:false});
    setPlan(mate,'help');
    // For longer than a stranger would.
    if (mate.fear.plan==='help') mate.fear.patience = 90+60*temperament(mate).warm;
  }
  // The legs go under somebody who took a round in the body and kept their feet for a while.
  function giveWay(person) {
    const heading = person.heading || 0, pace = Math.min(1.2,.4+(person.gaitSpeed || 0)*.5);
    person.sinkAt = null;
    if (person.wound) person.wound.keeps = 'drag';
    Object.assign(person,{state:'down',down:Infinity,mad:0,hp:0,out:false,liftOff:0,hop:null,reaction:null,
      vx:Math.sin(heading)*pace,vz:Math.cos(heading)*pace});
    varyFall(person,receiveImpulse(person,person.vx,person.vz,{fall:true,rest:Infinity}));
    show(person,'knocked',true);
  }
  // Somebody who cannot stand drags themselves along the ground head first, in pulls, if that takes them away from
  // what put them there. The first seconds go on the wound, and nobody keeps it up for long.
  function dragAlong(person, r, dt) {
    const wound = person.wound, now = walkingTime;
    wound.pull = 0;
    // Somebody is coming to them, or with them: they stay where they are.
    if (person.helpers?.size) return;
    if (!(dt > 0) || now < (wound.dragFrom ??= now+3.5+4*random()) || now > (wound.dragUntil ??= wound.dragFrom+(wound.region==='knee' || wound.region==='thigh' || wound.region==='shin' ? 14 : 8)+8*random())) return;
    const threat = person.fear || nearestDanger(person,70);
    if (!threat) return;
    const heading = person.heading || 0;
    const ux = r.side*Math.cos(heading)+r.forward*Math.sin(heading), uz = r.forward*Math.cos(heading)-r.side*Math.sin(heading);
    const dx = person.x-threat.x, dz = person.z-threat.z, d = Math.hypot(dx,dz);
    if (d > 45 || d > .5 && (dx*ux+dz*uz)/d < .2) return;
    wound.dragClock = (wound.dragClock || 0)+dt;
    wound.pull = Math.max(0,Math.sin(wound.dragClock*Math.PI*2/1.7));
    const pace = (.12+.4*wound.pull)*(wound.region==='gut' || wound.region==='chest' ? .55 : 1);
    r.vx = ux*pace; r.vz = uz*pace;
  }

  const roleInjuries = new WeakMap();
  function hitRole(figure, direction, zone, part) {
    const owner = figure.shotOwner || figure.contactActor || figure;
    let actor = roleInjuries.get(owner);
    if (!actor) {
      actor = {shotOwner:owner,wounds:owner.wounds || 0};
      roleInjuries.set(owner,actor);
    }
    if (!actor.reaction) {
      Object.assign(actor,{x:figure.x,y:figure.y,z:figure.z,heading:figure.heading,look:figure.look,
        floor:figure.y,member:figure.member,subway:figure.subway,clip:figure.clip,time:figure.time,fromSeat:Boolean(figure.sitting)});
      if(figure.onTransport)actor.anchor={x:figure.x,y:figure.y,z:figure.z,heading:figure.heading};
    }
    const dead=hitByShot(actor,direction,zone,part);
    // A bus passenger can later return to the sidewalk as the original person.
    if(owner.look){owner.wounds=actor.wounds;owner.wounded=true;owner.dead=dead;owner.limp=actor.limp;owner.wound=actor.wound;owner.trauma=actor.trauma;}
    return dead;
  }

  function injuredFigure(figure, dt) {
    const actor = roleInjuries.get(figure.shotOwner || figure.contactActor || figure);
    if (!actor?.reaction) return figure;
    const reaction = actor.reaction;
    if(actor.anchor){
      const last=actor.anchor, turn=figure.heading-last.heading;
      const dx=actor.x-last.x, dz=actor.z-last.z;
      actor.x=figure.x+Math.cos(turn)*dx+Math.sin(turn)*dz;
      actor.z=figure.z-Math.sin(turn)*dx+Math.cos(turn)*dz;
      actor.y+=figure.y-last.y;actor.floor+=figure.y-last.y;actor.heading+=turn;
      Object.assign(last,{x:figure.x,y:figure.y,z:figure.z,heading:figure.heading});
    }
    stepImpulse(actor,dt,(_p,x,z)=>({x,z}),()=>actor.floor);
    actor.clip = reaction.clip;
    actor.time = reaction.time;
    return actor.reaction ? actor : figure;
  }

  function walkShoppingDriver(person,dt,time,others) {
    const car=person.driverCar,trip=car.errand;
    if (trip?.person!==person || car.controlled || car.destroyed || !car.parked) {
      person.driverCar=null;rejoin(person);return;
    }
    if (trip.phase==='visiting' || trip.closed || time-trip.leftAt>90) {
      if (trip.phase!=='returning') {
        trip.phase='returning';
        person.driverWaypoint=Math.max(0,person.driverWaypoint-1);
      }
    }
    if (trip.phase==='waiting') return;
    const path=person.driverPath,point=path[person.driverWaypoint];
    walkTowards(person,point.x,point.z,dt*person.look.pace,others,(x,z)=>!blocked(x,z,person.y));
    if (Math.hypot(person.x-point.x,person.z-point.z)>.22) return;
    if (trip.phase==='returning') {
      if (person.driverWaypoint>0) person.driverWaypoint--;
      else {
        trip.phase='boarded';trip.person=null;person.gone=true;
        car.doorOpen=1;car.doorHold=.5;car.doorSide=1;car._wait=1;
      }
    } else if (person.driverWaypoint+1<path.length) person.driverWaypoint++;
    else trip.phase='waiting';
  }

  function streetWitness(actor) {
    const person={x:actor.x,z:actor.z,y:actor.y,heading:actor.heading,look:actor.look,state:'flee',mad:5,
        robbery:actor.robbery,run:actor.robbery ? null : nearestRun(actor.x,actor.z),way:1,lane:.65,s:0,shove:[0,0],age:1,
        phase:actor.phase||0,clip:actor.robbery ? 'jog' : null,time:actor.time||0,sample:0};
    if(actor.wounded){
      person.wounds=actor.wounds;person.wounded=true;person.hp=actor.hp;person.wound=actor.wound;person.trauma=actor.trauma;
      if(actor.limp){person.limp=actor.limp;person.clip='walk';}
      person.shotOwner=actor.shotOwner || actor.contactActor || actor;
    }
    crossThreshold(actor,person);
    people.push(person);return person;
  }

  function busSidewalk(point, angle) {
    const nx=Math.cos(angle),nz=-Math.sin(angle);
    let best=null, distance=2.5;
    for(const run of source || []){
      if(run.plaza || run.stair || run.length<2)continue;
      const {s:projection,distance:gap}=projectRun(run,point.x,point.z);
      if(gap>=distance)continue;
      const s=clamp(projection,.45,run.length-.45),at=along(run,s);
      if(at.nx*nx+at.nz*nz<.75)continue;
      const lane=clamp(.64,.32,run.depth-.28);
      const x=at.x-at.nx*lane,z=at.z-at.nz*lane,y=heightAt(x,z,point.y);
      if(Math.abs(y-point.y)>.8 || blocked(x,z,y,.32))continue;
      distance=gap;best={x,y,z,run,s,lane};
    }
    return best;
  }

  function cornerWalk(point) {
    let best=null, nearest=15;
    for (const run of source || []) {
      if (run.stair || run.plaza || run.length<9) continue;
      const {s,distance}=projectRun(run,point.x,point.z);
      if (distance>run.depth+3) continue;
      const at=along(run,s), lane=clamp((at.x-point.x)*at.nx+(at.z-point.z)*at.nz,.65,Math.max(.65,run.depth-.45));
      const x=at.x-lane*at.nx,z=at.z-lane*at.nz, gap=Math.hypot(x-point.x,z-point.z);
      if (gap>=nearest || isRoad((x+point.x)/2,(z+point.z)/2) || blocked(x,z,point.y,.32)) continue;
      nearest=gap;best={run,s,lane};
    }
    if (!best) return [];
    const {run,s,lane}=best, nearEnd=s<run.length/2?.9:run.length-.9;
    const end=Math.abs(nearEnd-s)>=7?nearEnd:run.length-nearEnd;
    const count=Math.ceil(Math.abs(end-s)/4);
    if (count>95) return [];
    const route=[];
    for (let i=0;i<=count;i++) {
      const at=along(run,s+(end-s)*i/count);
      route.push({x:at.x-at.nx*lane,z:at.z-at.nz*lane});
    }
    return route;
  }

  function companionCrossing(actor, goal, context) {
    let best=null, nearest=5;
    for (const end of network?.ends || []) {
      const gap=Math.hypot(end.x-actor.x,end.z-actor.z);
      if (gap>=nearest) continue;
      for (const link of network.linksFrom(end.run,end.end)) {
        if (link.kind!=='cross') continue;
        const at=along(link.run,link.end?link.run.length-.6:.6);
        const landing={x:at.x-at.nx*.9,z:at.z-at.nz*.9};
        const dx=landing.x-actor.x,dz=landing.z-actor.z,gx=goal.x-actor.x,gz=goal.z-actor.z;
        if (dx*gx+dz*gz<.72*Math.hypot(dx,dz)*Math.hypot(gx,gz)) continue;
        const signal=signalFor(link.from,link.to,context.junctions,context.time);
        if ((signal && signal!=='walk') || crossingObstructed(actor,landing.x,landing.z,context.cars)) continue;
        nearest=gap;best={from:{x:actor.x,z:actor.z},landing};break;
      }
    }
    return best;
  }

  // Only ordinary walking well outside the picture can share several
  // frames of work. Crossings, encounters, visits, approaching vehicles
  // and anyone close enough to interact still run on every frame.
  function quietPavement(p,focus){
    if(p.state!=='walk' || !p.run || p.s<3 || p.s>p.run.length-3 || p.age<1 || p.y==null ||
       p.streetRole || p.driverCar || p.visit || p.reaction || p.talkingTo || p.robbery || p.grappled ||
       p.roadDetour || p.airborne || p.busWait || p.trafficDodge || p.shove?.[0] || p.shove?.[1] ||
       (p.x-focus.x)**2+(p.z-focus.z)**2<40*40 || !figures?.outsideView?.(p))return false;
    for(const motion of nearbyTraffic(p.x,p.z)){
      const {car}=motion,gap=wakeRange(motion);
      if(Math.abs(car.x-p.x)<gap && Math.abs(car.z-p.z)<gap)return false;
    }
    return true;
  }

  function canRideBus(person) {
    return !person.streetRole && !person.patioStop && !person.gone && !person.reaction && !person.airborne && !person.visit && !person.driverCar && !person.talkingTo &&
      !person.grappled && !person.robbery && !person.roadDetour && ['walk','rest'].includes(person.state);
  }

  let hiddenStreetTime = 0;

  function beginCast(dt, player, rain) {
    sinks[0].count = sinks[1].count = 0;
    damage = 0; counterblow = null; disarm = false; scares = 0;
    boarded.length = threats.length = struck.length = bumps.length = 0;
    figures?.begin(dt, player, rain);
  }

  function finishCast(context, focus) {
    // Whoever else is drawn with the crowd: sitting, standing, walking at their own pace, or in a movement they name.
    for (const extra of extras) {
      if(context.enclosedSubway && !extra.subway)continue;
      if (figures) {
        const walk = figures.seconds('walk');
        const seat = extra.sitting && !extra.clip && extra.seat, weight = seat?.weight ?? 1;
        // A bus rider has their own animated seat and glance clock.
        // Keep the underlying sidewalk actor for contact and transfer.
        const performer = extra.busTrip ? extra : extra.contactActor || extra;
        const look = extra.look, clip = extra.clip || (seat ? seatClip(seat) : extra.sitting ? 'sit' : (extra.stride || 0) > .05 ? 'walk' : 'idle');
        // A traveller's breathing mustn't spin through the clip as
        // their train or bus covers hundreds of metres of street.
        const time = extra.clip ? extra.time || 0 : clip === 'walk' ? (extra.phase || 0) / TAU * walk :
          context.time + (extra.idlePhase ?? (extra.sitting ? (extra.x * 7.3 + extra.z * 3.1) % 1.6 : (extra.x + extra.z) % 2));
        const height = seat ? extra.y + seatHeight(seat) * weight : extra.y;
        if (figures.add(extra.member ?? figureOf(look), extra.x, height, extra.z, extra.heading || 0, look.height || 0, look, Math.hypot(extra.x - focus.x, extra.z - focus.z), clip, time, seat && weight < 1 ? 'idle' : extra.from || null, extra.fromTime || 0, seat ? 1 - weight : extra.fade || 0, extra.escape || extra.suspendCarry ? null : extra.carry,extra.reaction,performer)) continue;
      }
      // Car occupants use the seated pose of a textured figure when one is ready.
      if (extra.requiresFigure || castOnly && !extra.player) continue;
      const look = extra.look, scale = (look.height || 1.72) / 1.72, to = sinks[figures && (look.kit & KIT.woman) ? 1 : 0];
      if (to.count >= to.mesh.instanceMatrix.count) continue;
      const at = to.count++;
      place.set(extra.x, extra.y, extra.z);
      if(extra.cycling){place.x-=.24*Math.sin(extra.heading||0);place.z-=.24*Math.cos(extra.heading||0);place.y+=.15;}
      turn.setFromAxisAngle(up, extra.heading || 0); size.set(scale, scale, scale);
      const seat = extra.sitting && extra.seat, weight = seat?.weight ?? 1;
      if (seat) place.y += (seatHeight(seat) - .45 * scale) * weight;
      if (extra.reaction?.fall || extra.downUntil > context.time) tiltFallingFigure(extra.reaction,look.height||1.72);
      matrix.compose(place, turn, size); to.mesh.setMatrixAt(at, matrix);
      colour.setHex(look.top); to.tops.setXYZ(at, colour.r, colour.g, colour.b);
      colour.setHex(look.bottom); to.bottoms.setXYZ(at, colour.r, colour.g, colour.b);
      colour.setHex(look.skin); to.skins.setXYZ(at, colour.r, colour.g, colour.b);
      colour.setHex(look.hair); to.hairs.setXYZ(at, colour.r, colour.g, colour.b);
      to.tops.needsUpdate = to.bottoms.needsUpdate = to.skins.needsUpdate = to.hairs.needsUpdate = true;
      // They keep their own stride: the shader's clock does not move them.
      to.gaits.setXYZW(at, extra.phase || 0, extra.clip === 'handsUp' || extra.clip === 'cower' ? -3 : extra.clip === 'reach' || extra.clip === 'pickUp' ? -4 : extra.cycling ? -2 : extra.sitting ? -1 : extra.stride || 0, extra.sitting ? weight : 0, look.kit || 0);
    }
    figures?.end();
    for(const to of sinks){
      to.mesh.count=to.count;
      uploadInstances(to.mesh.instanceMatrix,to.count);
      uploadInstances(to.gaits,to.count);
    }
  }

  return {
    mesh, people, crossing,
    cornerWalk,
    walkWithPlayer(walk,actor,player,dt,context) {
      const cars=context.cars.filter(car=>Math.abs(car.x-walk.x)<12 && Math.abs(car.z-walk.z)<12);
      return stepCompanion(walk,actor,player,dt,{
        present:context.present, floor:heightAt, road:isRoad,
        clear:(x,z)=>!bodyBlocked(actor,x,z) && Math.abs(heightAt(x,z,actor.y)-actor.y)<.65 && !crossingObstructed(actor,x,z,cars),
        nearby:()=>neighbours.around(actor,4,[]),
        crossing:(p,goal)=>companionCrossing(p,goal,context),
      });
    },
    nearbyPeople: (person,reach=3) => neighbours.around(person,reach,[]),
    get count() { return people.length; },
    /**
     * `context`: walks (the streetscape's list), focus { x, z }, forward [x, z]
     * (the way the camera looks, so that nobody appears in front of it),
     * hours, time (the simulation's clock), junctions, cars, and the player.
     */
    update(dt, context) {
      const { walks = [], focus = { x: 0, z: 0 }, forward = null, hours = 12, player = null } = context;
      playerNow = player;
      const frameTime = dt;
      // The station cast and train must pose on every frame. A ceiling
      // hides the walking network upstairs, so it can take longer steps
      // offline. Keep the last crossing list for drivers between steps.
      if (context.enclosedSubway && context.localStreets && !context.replica && dt > 0) {
        hiddenStreetTime += dt;
        if (hiddenStreetTime < .08) {
          beginCast(frameTime, player, context.rain);
          finishCast(context, focus);
          return;
        }
        dt = Math.min(.12, hiddenStreetTime);
      }
      hiddenStreetTime = 0;
      walkingTime += dt;
      if (walks !== source) {
        source = walks; network = createWalkNetwork(walks, { isRoad });
        localRuns.clear();
        // People on stretches that are no longer loaded go with them.
        const kept = new Set(walks);
        for (let i = people.length - 1; i >= 0; i--) if ((people[i].run && !kept.has(people[i].run)) || (people[i].hop && !kept.has(people[i].hop.run))) {
          if (people[i].visit || people[i].robbery || people[i].patioStop) people[i].run = null;
          else {
            if(people[i].resident)encountered.delete(people[i].resident.id);
            people.splice(i, 1);
          }
        }
      }
      // A jump across the city starts a new crowd rather than marching the old one over.
      if (lastFocus && Math.hypot(focus.x - lastFocus.x, focus.z - lastFocus.z) > 150) { people.length = 0; filled = false; encountered.clear();balanceTimer=0; }
      lastFocus = { x: focus.x, z: focus.z };
      if(context.replica && people.length){people.length=0;encountered.clear();filled=false;}
      neighbours.clear();
      // Read one frame's pace and spacing for the whole file, even if its
      // leader updates last. Each collision sweep still sees the live bodies.
      for (const person of people) if (!person.gone) {
        person.tickX=person.x;person.tickZ=person.z;person.tickPace=person.forwardPace;
        neighbours.put(person);
      }
      for (const body of extraBodies) neighbours.put(body);
      for (const officer of context.officers || []) neighbours.put(officer);
      if (player?.mode === 'walk' || player?.mode === 'skate') neighbours.put(player);
      indexTraffic(context.cars||[],player);
      balanceTimer -= dt;
      if (!context.replica && balanceTimer <= 0 && walks.length) {
        balanceTimer = .35;
        // How many people each stretch should hold, scaled down together if the city asks for more than can be drawn.
        const near=[],sections=new Map(),weekday=context.weekday??0;
        for(const run of walks){
          const centre=along(run,run.length/2);
          if(Math.hypot(centre.x-focus.x,centre.z-focus.z)>range+run.length/2)continue;
          // Keep one walking graph and density sample per kerb. Divide
          // long runs only for assigning arrivals and counting occupants.
          // Keep a whole street below the radius as one catchment. When
          // walkers queue in one half, they still count toward the block.
          const count=run.length>range?Math.ceil(run.length/(range*.32)):1;
          const length=run.length/count;
          const parts=[];
          for(let i=0;i<count;i++){
            const start=i*length,end=start+length;
            const middle=count===1?centre:along(run,start+length/2);
            const d=Math.hypot(middle.x-focus.x,middle.z-focus.z);
            if(d>range)continue;
            if (!(run.crowdedAt >= 0) || Math.abs(context.time-run.crowdedAt)>4 ||
                Math.abs(hours-run.crowdedHour)>.25 || weekday!==run.crowdedDay) {
              run.crowded=run.plaza ? plazaVisitorsPerMetre(run,hours,weekday) :
                countedSidewalkDensity(centre,hours,weekday,WALKING_PACE) ?? life.crowding(centre.x,centre.z,hours);
              run.crowdedAt=context.time || 0;run.crowdedHour=hours;run.crowdedDay=weekday;
            }
            if(run.plaza)run.peakCrowded??=plazaVisitorsPerMetre(run,null,weekday);
            const reserve=run.plaza?(run.peakCrowded-run.crowded)*length:0;
            const part={run,middle,start,end,d,want:run.crowded*length,reserve,have:0};
            near.push(part);parts[i]=part;
          }
          if(parts.length)sections.set(run,{parts,count,length});
        }
        const wanted=allocateWalkers(near,capacity*.96,range);
        // What the camera can see close up; with no camera given, nothing is watching.
        const visible = point => Boolean(forward) && (point.x - focus.x) * forward[0] + (point.z - focus.z) * forward[1] > 0 && Math.hypot(point.x - focus.x, point.z - focus.z) < 70;
        bringInResidents(walks,focus,hours,visible);
        for(const person of people){
          const hop=person.state==='cross'?person.hop:null;
          const slot=sections.get(hop?hop.run:person.run);
          if(!slot)continue;
          const i=hop?(hop.end?slot.count-1:0):clamp(Math.floor(person.s/slot.length),0,slot.count-1);
          const part=slot.parts[i];
          if(part)part.have++;
        }
        for (const { run, want, have, middle, start, end } of near) {
          const lack = want-have;
          if (lack <= 0 || people.length >= capacity) continue;
          // A stretch that has just been loaded is filled at once. After that,
          // people arrive where the camera is not looking.
          const fresh = !filled || !run.peopled;
          if (!fresh && visible(middle) && end-start<90) continue;
          const arrivals = fresh ? Math.floor(lack + random()) : (random() < lack ? 1 : 0);
          let previous=null;
          for (let n = 0; n < arrivals && people.length < capacity; n++) {
            const span=(end-start)/arrivals;
            const person=spawn(run,hours,start+span*n,start+span*(n+1),null,!fresh);
            if (!person || (!fresh && visible(person))) {previous=null;continue;}
            if(!fresh){
              pairs.refill(person,neighbours.around(person,10),start,end,visible,beside);
            }else if(previous && pairs.join(previous,person,start+span*n,span,beside)){
              neighbours.put(previous);
              previous=null;
            }else previous=person;
            people.push(person); neighbours.put(person);
          }
        }
        for (const { run } of near) run.peopled = true;
        // Those who have walked out of range, and those a quieter hour no longer calls for, leave.
        for (let i = people.length - 1; i >= 0; i--) {
          const person = people[i], d = Math.hypot(person.x - focus.x, person.z - focus.z);
          if (person.age > 1 && d > range + 25 && person.state !== 'fight' && ((person.state !== 'down' && person.state !== 'flee') || d > range + 70)) { neighbours.remove(person); people.splice(i, 1); }
        }
        if (people.length > wanted + 6) {
          for (let i = people.length - 1, drop = Math.ceil((people.length - wanted) * .1); i >= 0 && drop > 0; i--) {
            const person = people[i];
            if ((person.state === 'walk' || (person.state==='rest' && person.run?.plaza)) && !person.resident && !person.driverCar && !person.busWait && !person.streetRole && !person.calling && !visible(person)) { neighbours.remove(person); people.splice(i, 1); drop--; }
          }
        }
        filled = true;
      }
      crossing.length = 0;
      for (let i = dangers.length-1; i >= 0; i--) if (walkingTime > dangers[i].until) dangers.splice(i,1);
      frightened = takingFright; takingFright = 0;
      if (dt > 0 && (casualtyScan -= dt) <= 0) { casualtyScan = .5; comeUpon(focus); }
      beginCast(frameTime, player, context.rain);
      const frameStep=dt,frameEase=1-Math.exp(-dt*12);
      for (let i = people.length - 1; i >= 0; i--) if (people[i].gone || (people[i].robbery && Math.hypot(people[i].x-focus.x,people[i].z-focus.z) > range+70)) people.splice(i, 1);
      pairs.update(dt,people);
      for (let i = 0; i < people.length; i++) {
        const person = people[i];
        let dt=frameStep;
        if(dt>0){
          const pending=person.pendingWalk||0;
          if(dt+pending<.14 && quietPavement(person,focus)){
            // Stagger the walkers deterministically, with a maximum
            // accumulated stride shorter than a person's contact radius.
            const slot=walkingTime*8+i*.618;
            if(Math.floor(slot)===Math.floor(slot-dt*8)){
              person.pendingWalk=pending+dt;
              continue;
            }
          }
          if(pending){
            if(person.state==='walk' && !person.visit && !person.reaction)dt+=pending;
            person.pendingWalk=0;
          }
        }
        const gaitEase=dt===frameStep?frameEase:1-Math.exp(-dt*12);
        if (person.y == null) person.y = heightAt(person.x, person.z);
        person.shove ??= [0,0];
        if(person.fear){
          feel(person);
          // Back on the pavement by some other road: whatever it was is behind them.
          const calm=person.fear?.stage==='act' && !person.reaction && (person.state==='walk' || person.state==='wait' || person.state==='rest' || person.state==='cross' || person.state==='shopping');
          if(calm){person.fear.casualty?.helpers?.delete(person);person.fear=null;}
          else if(person.fear?.stage==='act' && person.state!=='down')takingFright++;
        }
        if(dt>0 && (person.fear ? dangers.length : frightened) && (person.senseIn=(person.senseIn??.35*random())-dt)<=0){
          person.senseIn=.3;sense(person);
        }
        person.yelling=person.yell>walkingTime;
        person.asks=person.asking>walkingTime;
        person.recalls=person.recalling>walkingTime;
        if(dt>0 && player && person.resident && grudges.size && grudges.has(person.resident.id) && (person.knowIn=(person.knowIn??.4*random())-dt)<=0){
          person.knowIn=.4;recognise(person,player);
        }
        if(dt>0 && player && (person.pest || person.fear?.kind==='pest' || Math.abs(player.x-person.x)<4 && Math.abs(player.z-person.z)<4))pestered(person,dt,player);
        if(person.eyesOn){
          if(walkingTime>person.eyesOn.until)person.eyesOn=null;
          // Watching something that moves: a car that nearly had them.
          else if(person.eyesOn.follow){person.eyesOn.x=person.eyesOn.follow.x;person.eyesOn.z=person.eyesOn.follow.z;}
        }
        if(person.calling && dt>0)ring(person,dt);
        if(person.wound)person.wound.age=walkingTime-person.wound.at;
        if(person.sinkAt!=null && person.sinkAt<=walkingTime && !person.reaction && person.state!=='down' && !person.dead && !person.visit && !person.grappled)giveWay(person);
        if(person.limp && dt && !person.reaction && !person.visit){
          // A turned ankle is walked off in half a minute. A round in the leg is not.
          const left=Math.max(0,Math.abs(person.limp)-dt/(person.wound?.limp ? 240 : 36));
          person.limp=left>.015?Math.sign(person.limp)*left:0;
        }
        const startX = person.x, startZ = person.z;
        const fromX = startX+person.shove[0], fromZ = startZ+person.shove[1];
        const others = neighbours.around(person,Math.max(person.state==='walk'?4.8:3,dt*(Math.hypot(person.vx||0,person.vz||0)+4)+1));
        if (dt > 0 && !person.visit) traffic(person, dt, player, context.playerContacts, others);
        if (person.visit && !person.robbery && person.state !== 'shopping') { if(person.visit.detach) person.visit.detach();
          else {person.visit.view.occupied?.delete(person.visit.spot);person.visit.view.visitor=null;}
          person.sitting=false; person.seat=null; person.visit=null; }
        if(person.haste && (person.state!=='flee' || person.reaction || person.trafficDodge))person.haste=null;
        const fighting = person.reaction || person.state === 'fight' || person.state === 'down' || person.state === 'flee' || person.state === 'cower';
        if(person.patioStop && (fighting || person.grappled || person.state!=='rest'))releasePatio(person);
        if(person.returnFromTable && !person.reaction && person.state==='wait'){
          delete person.returnFromTable;
          rejoin(person);
        }
        if(person.venueDuel?.phase==='waiting' && person.state==='wait' && !person.reaction){
          waitOutside(person,dt,player,others,(x,z)=>!bodyBlocked(person,x,z) && !isRoad(x,z));
        }else if(person.grappled && !person.reaction && person.state!=='down'){
          person.strikeDue=null;person.blow=null;person.once=false;
        }else if(person.patioStop){
          stepPatio(person,dt,others);
          if(!person.patioStop)rejoin(person);
        }else if (person.visit && !fighting) {
          if (person.driverCar?.errand) person.driverCar.errand.phase='visiting';
          // Shots outside: stay in, and stay down until it has been quiet for a while.
          if (person.visit.shelter>walkingTime && !person.escape && !person.visit.scared && !person.visit.interrupted) person.steerX=person.steerZ=0;
          else person.visit.step(person, dt, context.time, player);
          if (!person.visit && !person.run && !person.robbery && !person.driverCar) { if (nearestRun(person.x, person.z)) rejoin(person); else person.gone = true; }
        }
        else if (fighting) {
          if(person.state!=='flee' || !stepTrafficDodge(person,dt,others))combat(person, dt, player, others, context.officers);
          if (person.state === 'fight' || person.state === 'down') threats.push({ x: person.x, z: person.z, kind: person.state === 'down' ? 'down' : 'fight' });
        } else {
          if (stepTrafficDodge(person,dt,others)) {
            person.walkCheck=null;
          } else if (person.streetRole && !person.streetRole.run) {
            const {walk,face,seated}=person.streetRole;
            person.age+=dt;
            if(walk && dt>0){
              const bearing=person.heading;
              walk(dt);
              person.heading=bearing;
            }
            const dx=person.x-startX,dz=person.z-startZ;
            if(!seated && (face || dx || dz)){
              const angle=!face || Math.hypot(dx,dz)>.4*dt?Math.atan2(dx,dz):Math.atan2(face.x-person.x,face.z-person.z);
              turnTo(person,angle,dt,7);
            }
          } else if (person.talkingTo && ['walk','rest','wait'].includes(person.state)) {
            const target=person.talkingTo;
            const angle=Math.atan2(target.x-person.x,target.z-person.z);
            person.heading+=Math.atan2(Math.sin(angle-person.heading),Math.cos(angle-person.heading))*(1-Math.exp(-dt*8));
            person.age+=dt;
          } else if (person.driverCar) walkShoppingDriver(person,dt,context.time,others);
          else if (person.busWait && canRideBus(person)) {
            const {point,angle,running}=person.busWait;
            person.age+=dt;
            if(Math.hypot(person.x-point.x,person.z-point.z)>.16){
              const pace=running?3.35:person.look.pace;
              walkTowards(person,point.x,point.z,pace*dt,others,(x,z)=>onSidewalk(person,x,z),others,dt);
              person.s=projectRun(person.run,person.x,person.z).s;
            }else{
              person.steerX=person.steerZ=0;
              person.heading+=Math.atan2(Math.sin(angle-person.heading),Math.cos(angle-person.heading))*gaitEase;
            }
          }
          else if (network) step(person, dt, context, others);
          if (person.gone) continue;
        }
        if (person.state === 'cross' || person.roadDetour && isRoad(person.x,person.z)) crossing.push(person);
        if (person.robbery && !person.visit && (person.shove[0] || person.shove[1]) &&
            bodyBlocked(person,person.x+person.shove[0],person.z+person.shove[1])) person.shove = [0,0];
        person.shove[0] *= Math.exp(-dt * 2.2); person.shove[1] *= Math.exp(-dt * 2.2);
        if (dt && !person.visit && (fighting || fromX !== startX || fromZ !== startZ || person.shove[0] || person.shove[1]))
          limitPedestrianStep(person,fromX,fromZ,others);
        // The ground is read a few times a second; a sidewalk does not change underfoot.
        person.sample -= dt;
        if (!person.reaction && !person.patioStop && !person.streetRole?.seated && (!person.visit || !person.escape && !person.visit.mode && person.visit.path[person.visit.at]?.b<0)) {
          if (person.sample<=0 || person.supportY==null) {
            person.supportY=heightAt(person.x,person.z,person.y); person.sample=.22;
          }
          const impact=followFloor(person,person.supportY,dt);
          if(impact>9.5 || person.vy < -7){
            person.state='down';person.down=2.8;person.out=false;person.calm=true;
            receiveImpulse(person,(person.x-startX)/Math.max(dt,.001),(person.z-startZ)/Math.max(dt,.001),{fall:true,rest:.2,impact:impact||-person.vy});
          }
        }
        neighbours.put(person);
        if (dt > 0) {
          const vx=(person.x-startX)/dt, vz=(person.z-startZ)/dt;
          person.walkSpeed=Math.hypot(vx,vz);
          person.gaitX=THREE.MathUtils.lerp(person.gaitX??vx,vx,gaitEase);
          person.gaitZ=THREE.MathUtils.lerp(person.gaitZ??vz,vz,gaitEase);
          person.gaitSpeed=Math.hypot(person.gaitX,person.gaitZ);
          if(Math.abs(person.x-focus.x)<14 && Math.abs(person.z-focus.z)<14)passingCue(person,others,dt);
          else if(person.nearPass)person.nearPass=null;
        }
        if(context.enclosedSubway || behindPartition(person.visit?.view,person)){person.drawn=-1;continue;}
        const look = person.look, grow = Math.min(1, person.age * 3);
        const moving = person.state === 'down' || person.visit?.wait > 0 || person.robbery?.blocked || (person.escape && !person.escape.path)
          ? 0 : Math.min(1,(person.gaitSpeed ?? look.pace)/.6);
        const seat = person.sitting && person.seat, weight = seat?.weight ?? 1;
        // Enter the side-step on the current stride. Keep its weight
        // while decelerating into the short step off the walking line.
        let pace=seat?.stepSpeed || 0;
        if(person.patioStop){
          const t=Math.min(1,seat.progress*seat.duration/.26);
          pace=seat.leaving?Math.min(pace,look.pace*t):Math.max(pace,look.pace*(1-t));
        }
        const approaching = pace > .05;
        // Match stride length to the deceleration into a chair. The gait
        // clock follows distance and the last step blends into the pivot.
        const braking = approaching ? Math.max(0,1-pace/Math.max(.8,look.pace||1.32)) : 0;
        const px = person.x + (seat ? 0 : person.shove[0]), pz = person.z + (seat ? 0 : person.shove[1]);
        if (figures) {
          animate(person, dt);
          const clip = approaching ? 'walk' : seat ? seatClip(seat) : person.clip;
          if (figures.add(figureOf(look), px, person.y + (seat ? seatHeight(seat)*weight : 0), pz, person.heading,
            look.height * grow, look, Math.hypot(px-focus.x,pz-focus.z), clip, approaching ? seat.stepTime : person.time,
            seat ? 'idle' : person.from, seat?.idleTime ?? person.fromTime, approaching ? braking : seat ? 1-weight : person.fade, person.carry,person.reaction,person)) continue;
        }
        if(castOnly)continue;
        const woman = Boolean(look.kit & KIT.woman), to = sinks[figures && woman ? 1 : 0];
        if (to.count >= to.mesh.instanceMatrix.count) continue;
        const at = to.count++, slot = (to === sinks[1] ? capacity : 0) + at;
        place.set(px, person.y + (seat ? (seatHeight(seat)-.45*look.height/1.72)*weight : 0), pz);
        turn.setFromAxisAngle(up, person.heading);
        if (person.state === 'down') {
          tiltFallingFigure(person.reaction,look.height);
        } else if (person.reaction) {
          const {vx,vz,age}=person.reaction;
          fallAxis.set(vz,0,-vx).normalize();
          const lean=Math.min(.30,Math.hypot(vx,vz)*.085)*Math.min(1,age/.055);
          if (lean>0) turn.premultiply(fallTurn.setFromAxisAngle(fallAxis,lean));
        }
        size.set(look.build * look.height / 1.72 * grow, look.height / 1.72 * grow, look.build * look.height / 1.72 * grow);
        matrix.compose(place, turn, size); to.mesh.setMatrixAt(at, matrix);
        if (person.drawn !== slot) {
          // Colours travel with the person when the list is reshuffled.
          person.drawn = slot;
          colour.setHex(look.top); to.tops.setXYZ(at, colour.r, colour.g, colour.b);
          colour.setHex(look.bottom); to.bottoms.setXYZ(at, colour.r, colour.g, colour.b);
          colour.setHex(look.skin); to.skins.setXYZ(at, colour.r, colour.g, colour.b);
          colour.setHex(look.hair); to.hairs.setXYZ(at, colour.r, colour.g, colour.b);
          to.tops.needsUpdate = to.bottoms.needsUpdate = to.skins.needsUpdate = to.hairs.needsUpdate = true;
        }
        // Stride rate follows pace: about two steps a second at a brisk walk.
        if (!person.visit) person.phase += Math.min(4,person.gaitSpeed || 0)*dt*4.6;
        const kit=person.visit?.haircut ? look.kit & ~KIT.cap : look.kit;
        to.gaits.setXYZW(at, person.phase, seat && !approaching ? -1 : moving, seat ? weight : 0, kit | (woman ? KIT.woman : 0));
      }
      finishCast(context,focus);
    },
    /**
     * Draw these with the crowd, after it: each { x, y, z, heading, phase, stride, look }, where `look` is
     * { top, bottom, skin, hair, kit, height }, `phase` is where in its stride the figure is, in radians,
     * and `stride` how much it is striding, from 0 standing to 1; `sitting` seats the figure instead.
     */
    resumePedestrians(actors) {
      for(const actor of actors){
        if(!actor.pedestrian || people.length>=capacity)continue;
        const run=nearestRun(actor.x,actor.z);
        if(!run)continue;
        const person=streetWitness({...actor,streetRole:null,replicaCall:null});
        if(actor.replicaHaircut){person.replicaHaircut=null;person.seat=null;person.sitting=false;}
        Object.assign(person,{run,clip:null,wait:0,bold:false,sample:0,fade:0,
          look:{...actor.look,member:actor.member%VARIANT_STEP,variant:Math.floor(actor.member/VARIANT_STEP),build:1,pace:1.4}});
        rejoin(person);
        if(actor.dead){person.dead=true;person.state='down';person.out=true;person.down=10;}
      }
    },
    setExtras(list, bodies = list) { extras = list || []; extraBodies = bodies || []; },
    // A contact who is still on this sidewalk leaves the ambient crowd for
    // their visit. An open conversation can finish before they change places.
    reserveMeetingGuest(key, place, departingActor) {
      if (key!==meetingKey) {
        const departing=departingActor?.socialContact?.id===meetingKey ? departingActor : null;
        if (visitingGuest || departing) {
          let run=null, near=15;
          for (const candidate of source || []) {
            const {distance}=projectRun(candidate,meetingPlace.x,meetingPlace.z);
            if (distance<near){near=distance;run=candidate;}
          }
          if (visitingGuest?.resident) encountered.delete(visitingGuest.resident.id);
          if (run && people.length<capacity) {
            const guest=visitingGuest ?? streetWitness(departing);
            if (visitingGuest) people.push(guest);
            else {
              Object.assign(guest,{socialContact:departing.socialContact,voiceKey:departing.voiceKey,mad:0,wait:0,fade:0});
              const resident=/^resident\/(\d+)$/.exec(meetingKey);
              if (resident) guest.resident={id:Number(resident[1])};
            }
            Object.assign(guest,{x:meetingPlace.x,z:meetingPlace.z,y:heightAt(meetingPlace.x,meetingPlace.z,meetingPlace.y),run});
            rejoin(guest);neighbours.put(guest);
          }
        }
        meetingKey=key;visitingGuest=null;
        departingGuest=key ? people.find(person=>streetKey(person)===key) : null;
      }
      meetingPlace=place;
      if (!departingGuest) return true;
      const slot=people.indexOf(departingGuest);
      if (slot>=0) {
        if (departingGuest.talkingTo || departingGuest.visit || departingGuest.driverCar || departingGuest.reaction || departingGuest.busWait ||
            !['walk','rest','wait'].includes(departingGuest.state)) return false;
        neighbours.remove(departingGuest);people.splice(slot,1);visitingGuest=departingGuest;
      }
      departingGuest=null;
      return true;
    },
    busSidewalk,
    queueBusRider(point, angle, {hours, running=false}={}) {
      let nearest=null, distance=running?16:14;
      for(const person of people){
        if(person.run!==point.run || person.busWait || person.busAgain>walkingTime ||
           !canRideBus(person) || walkingCompany(person))continue;
        const gap=Math.hypot(person.x-point.x,person.z-point.z);
        if(gap<distance && (!running || gap>=6)){nearest=person;distance=gap;}
      }
      if(!nearest && !running && hours!=null && people.length<capacity){
        // Give a stop its own waiting foot traffic when nobody on this block
        // is already headed there. Use the same cast and placement as the sidewalk.
        const {run,s}=point, way=s>run.length/2?-1:1;
        const near=clamp(s+way*1.5,.4,run.length-.4), far=clamp(s+way*4,.4,run.length-.4);
        nearest=spawn(run,hours,Math.min(near,far),Math.max(near,far));
        if(nearest){people.push(nearest);neighbours.put(nearest);}
      }
      if(nearest)nearest.busWait={point,angle,running};
      return nearest;
    },
    releaseBusWait(person) {
      if(person.busWait?.running)person.busAgain=walkingTime+12;
      person.busWait=null;
    },
    boardBus(person, point) {
      if(!canRideBus(person) || Math.hypot(person.x-point.x,person.z-point.z)>1.2)return false;
      const index=people.indexOf(person);
      if(index<0)return false;
      person.busWait=null;
      if(person.resident)ridingResidents.add(person.resident.id);
      neighbours.remove(person);people.splice(index,1);
      return true;
    },
    releaseBusRider(person) {
      if(person.resident)ridingResidents.delete(person.resident.id);
    },
    resumeWalk:resumePavement,
    joinSidewalk(person) {
      if(!person.look || people.includes(person) || !resumePavement(person))return false;
      // The customer already has a body, a walk cycle and a position on
      // the paving. Don't snap them to the centre of a lane on arrival.
      Object.assign(person,{wait:0,bold:false,once:false,sample:0,age:0,shove:[0,0],
        supportY:person.y,steerX:0,steerZ:0,gaitSpeed:0,drawn:-1});
      people.push(person);neighbours.put(person);
      return true;
    },
    leaveBus(person, point, heading) {
      this.releaseBusRider(person);
      if(!source?.includes(point.run))point=busSidewalk(point,heading);
      if(!point)return;
      const {run,s,lane,x,y,z}=point,at=along(run,s);
      Object.assign(person,{run,s,lane,x,y,z,heading,state:'walk',hop:null,busWait:null,busAgain:walkingTime+45,
        way:at.tx*Math.sin(heading)+at.tz*Math.cos(heading)>=0?1:-1,shove:[0,0],supportY:y,sample:0,drawn:-1,
        steerX:0,steerZ:0,gaitSpeed:0,gaitX:0,gaitZ:0,walkCheck:null,sidewalkRecovery:null});
      if(person.resident)encountered.add(person.resident.id);
      people.push(person);neighbours.put(person);
    },
    palm(actor) { return figures?.palm?.(figureOf(actor.look),actor); },
    updateShoppingDrivers(sim,spaces,stores,appearance) {
      sim.planShopStops(spaces,stores);
      for (const car of sim.cars) {
        const trip=car.errand;
        if (!trip) continue;
        trip.closed=!stores.some(shop=>shop.id===trip.shop.id);
        if (trip.phase==='approach' && trip.closed) { car.errand=null; continue; }
        if (trip.phase==='parked') {
          const cos=Math.cos(car.angle),sin=Math.sin(car.angle);
          const door={x:car.x+1.55*cos,z:car.z-1.55*sin};
          const path=[door];
          // Walk around the rear bumper when the shop is on the passenger side.
          if (trip.side<0) {
            const rear=(car.identity?.asset?.design?.L ?? 4.6)/2+.7;
            path.push({x:door.x-sin*rear,z:door.z-cos*rear},
              {x:car.x-1.6*cos-sin*rear,z:car.z+1.6*sin-cos*rear});
          }
          path.push({x:trip.shop.x+trip.shop.nx*1.4,z:trip.shop.z+trip.shop.nz*1.4});
          const person=streetWitness({...door,y:car.y,heading:car.angle,look:appearance(car)});
          Object.assign(person,{state:'walk',mad:0,driverCar:car,driverPath:path,driverWaypoint:1});
          trip.phase='walking'; trip.person=person; trip.leftAt=sim.elapsed;
          car.doorOpen=1; car.doorHold=.6; car.doorSide=1;
        } else if (trip.person && (trip.person.gone || !people.includes(trip.person))) {
          if (Math.hypot(car.x-sim.player.x,car.z-sim.player.z)>120) trip.phase='boarded';
          else if (trip.phase!=='boarded') { car.errand=null; car._edge=null; }
        }
      }
    },
    fleeOntoStreet:streetWitness,
    strike, closest, hitByShot, hitRole, injuredFigure,
    /**
     * Give somebody a wound that was dealt somewhere else, at the wheel of a car, without another round hitting
     * them: they have it from now on, and if it killed them or took their legs they stay where they are put down.
     */
    bearWound(person, wound, trauma = wound.weight) {
      Object.assign(person,{wounds:(person.wounds||0)+1, wounded:true, trauma, wound:{...wound,at:walkingTime}, carry:null, hp:wound.fatal ? 0 : 1});
      if (wound.limp) person.limp = wound.limp;
      if (wound.fatal) Object.assign(person,{dead:true, out:true, mad:0});
      if (person.state==='down') person.down = wound.fatal ? 12 : wound.keeps==='drag' || wound.keeps==='none' ? Infinity : Math.max(person.down||0, wound.rises===Infinity ? 5 : wound.rises||5);
      return person;
    },
    roleHurt:owner=>Boolean(roleInjuries.get(owner)?.reaction),
    /** Whether somebody has squared up to the player or is fighting them: a word may still calm them. */
    hostile(person) { return Boolean(person && !person.dead && (person.squared > walkingTime || person.state==='fight')); },
    /**
     * The player has turned to somebody and said something (social-focus.js): a greeting, a taunt, a word to calm
     * them or one to rile them. What they do about it follows their temperament, as everything else they do does.
     * Returns 'greets', 'ignores', 'leaves', 'objects', 'squares', 'calms', 'refuses' or 'fights'.
     */
    social(person, kind, player) {
      const now = walkingTime;
      if (!person || person.dead || person.out || person.state==='down' || person.reaction || person.grappled) return 'ignores';
      const t = temperament(person), squared = person.squared > now, fighting = person.state==='fight';
      const face = seconds => { person.eyesOn = {x:player.x, z:player.z, y:player.y, until:now+seconds, follow:player}; };
      // Somebody walking stops for a moment and turns to whoever spoke.
      const stop = seconds => {
        if (person.state==='walk') { person.state = 'rest'; person.walkSpeed = 0; }
        if (person.state==='rest') person.wait = Math.max(person.wait||0, seconds);
        face(seconds+2);
      };
      const goes = plan => {
        person.pest = null; person.squared = 0;
        resent(person,'pest');
        person.fear = {kind:'pest', x:player.x, z:player.z, y:player.y, level:DANGERS.pest.level, gen:0, since:now, seen:now, jolt:now, start:now, act:now,
          stage:'act', plan:null, pose:null, aimed:false, raised:false, hearsay:false, safe:safeDistance(person,'pest'), course:null, replan:0};
        setPlan(person,plan);
      };
      if(kind==='apology'){
        if(squared || fighting)kind='defuse';
        else{
          if(person.calling || person.fear && person.fear.kind!=='pest')return 'refuses';
          // An apology can end a verbal dispute. It can't erase an assault.
          if(person.fear?.kind==='pest'){
            person.fear=null;person.held=false;rejoin(person);
          }
          const id=person.resident?.id;
          if(grudges.get(id)?.what==='pest')grudges.delete(id);
          person.asking=0;person.taunted=0;person.pest=null;
          stop(1.7);return 'calms';
        }
      }
      if (kind==='intimidate'){
        if(person.calling || fighting || person.fear && person.fear.kind!=='pest')return 'refuses';
        person.taunted=(person.taunted||0)+1;
        // Standing your ground is different from throwing the first punch.
        if(t.nerve>.67){
          person.fear=null;resent(person,'threatened');
          person.squared=now+11;stop(11);return 'squares';
        }
        goes(t.nerve<.23?'bolt':t.nerve<.48?'leave':'backoff');
        resent(person,'threatened');
        return 'leaves';
      }
      if (kind==='greet' || kind==='compliment') {
        if (squared || fighting || person.fear || person.calling) return 'ignores';
        // Looking at someone who agreed to chat isn't pestering them.
        person.pest=null;
        stop(3.5);
        return 'greets';
      }
      if (kind==='taunt') {
        if (fighting || person.fear && person.fear.kind!=='pest') return 'ignores';
        person.taunted = (person.taunted||0)+1;
        // The timid leave. Most say something the first time and walk off the second. The few with the nerve square up.
        if (t.nerve < .3) { goes('leave'); return 'leaves'; }
        if (t.nerve < .72) {
          if (person.taunted > 1) { goes(t.nerve < .5 ? 'leave' : 'backoff'); return 'leaves'; }
          person.asking = now+1.6; stop(2.4);
          return 'objects';
        }
        person.fear = null; resent(person,'pest');
        person.squared = now+14; stop(14);
        return 'squares';
      }
      if (kind==='defuse') {
        if (!squared && !fighting) return 'ignores';
        // The more they have been riled the less a word does. Once blows have landed it does less still.
        const chance = Math.max(.15, .9-.25*Math.max(0,(person.taunted||1)-1)-(fighting ? .35 : 0));
        if (random() >= chance) { person.taunted = (person.taunted||0)+1; return 'refuses'; }
        person.squared = 0; person.taunted = 0;
        if (fighting) {
          person.blow = null; person.strikeDue = null; person.attack = 0; person.once = false;
          person.fightFrom = null; person.stomach = undefined; person.mad = 0;
          rejoin(person);
        } else if (person.state==='rest') person.wait = Math.min(person.wait||0, .6);
        return 'calms';
      }
      if (kind==='provoke') {
        if (fighting) return 'fights';
        if (!squared) return 'ignores';
        person.squared = 0; person.fear = null; person.eyesOn = null;
        person.state = 'fight'; person.mad = 6; person.fights = true; person.fightFrom ??= {x:person.x, z:person.z};
        return 'fights';
      }
      return 'ignores';
    },
    meleeTarget(player,bystanders=[],time=0) {
      const waiting=bystanders.filter(actor=>!(actor.absentUntil>time || actor.downUntil>time));
      return inFront(player.x,player.z,player.angle,1.85,.2,player.y,people.concat(waiting),true);
    },
    get damage() { return damage; },
    get counterblow() { return counterblow; },
    /** Whether somebody got a hand to the player's gun this frame and knocked it down. */
    get disarmed() { return disarm; },
    /** What the people who live here hold against the player, by resident: {what, at, met}. `remember` adds to it. */
    get grudges() { return grudges; },
    remember: resent,
    // A passing fan must actually be able to see the player. Leave
    // active conversations, obligations and escape routes undisturbed.
    passingGreeting(player,greet){
      for(const p of people){
        if(p.gone || p.dead || p.eyesOn || p.talkingTo || p.visit || p.sitting || p.reaction || p.fear || p.escape ||
           p.calling || p.wound || p.avoid || p.run || p.socialContact || p.resident && grudges.has(p.resident.id) ||
           (p.state!=='walk' && p.state!=='wait') || !trafficAtHeight(player,p.y))continue;
        const dx=player.x-p.x,dz=player.z-p.z,d=Math.hypot(dx,dz);
        if(d<1.85 || d>6.4 || dx*Math.sin(p.heading)+dz*Math.cos(p.heading)<.34*d || !eyeLine(p,player))continue;
        const turn=greet(p);
        if(!turn)continue;
        p.eyesOn={x:player.x,y:player.y,z:player.z,until:walkingTime+2.1,follow:player};
        return {person:p,turn};
      }
    },
    /** Cars whose drivers got back in this frame after getting out to have it out with the player. */
    get boarded() { return boarded; },
    get threats() { return threats; },
    /** People a car hit in this update ({ speed, player, x, z }), people the player barged into, and how many started back from a car. */
    get struck() { return struck; },
    get bumps() { return bumps; },
    get scares() { return scares; },
    /**
     * Something frightening at a point: a gun in the open (`kind` 'gun', with the `angle` it points and whether it is
     * `raised` to aim), a 'shot', a 'fight', a 'crash' or a 'fire'. Those within `reach` who hear it, or for a gun
     * make it out with a clear `sight`, take fright in their own time (street-threat.js); it returns how many it was
     * news to. A gun is asked about again every moment it stays out, so each call is one more glance at it.
     */
    alarm(x, z, reach = 9, run = .6, { angle = null, y, sight, bystanders = [], time = 0, kind = null, raised = false, line = null } = {}) {
      kind ??= angle!==null ? 'gun' : reach>=40 ? 'shot' : reach>=12 ? 'crash' : 'fight';
      // `line` is the way a round went, from (x, z): {x, z} a unit direction over the ground, `reach` how far it got
      // and `hit` whoever it struck. It passed close to anybody within arm's length of that line.
      const whizzed = actor => {
        if (!line || actor===line.hit) return false;
        const px = actor.x-x, pz = actor.z-z, along = px*line.x+pz*line.z;
        return along > 1.5 && along < line.reach && Math.abs(px*line.z-pz*line.x) < 1.3;
      };
      const danger = dangerAt(kind,x,z,{y,angle,raised}), seen = kind==='gun';
      const onLevel = actor => !Number.isFinite(y) || trafficAtHeight(actor,y);
      const glimpsed = (actor,d,dx,dz,aimed) => {
        const heading = actor.heading||0, facing = d>.01 ? (dx*Math.sin(heading)+dz*Math.cos(heading))/d : 1;
        return glimpses(danger,d,facing,{aimed,distracted:Boolean(actor.talkingTo),chance:random()}) && (!sight || sight(actor));
      };
      let count = 0;
      const before = news;
      for (const person of people) {
        if (person.state === 'down' || person.dead || person.gone || person.robbery || person.grappled || person.grabUntil>walkingTime) continue;
        const dx=x-person.x, dz=z-person.z, d=Math.hypot(dx,dz);
        // Whoever it happened to is at the middle of it, and has been dealt with by whatever happened.
        if (d > reach || !onLevel(person) || !seen && kind!=='shot' && d<.75) continue;
        if (person.visit && person.state === 'shopping' && roomLocal(person.visit.room,person.x,person.z).b>0) {
          // Through a shop window a gun in somebody's hand goes unnoticed. A shot does not: if it came from in
          // here they get out, and if it came from the street they stay in and get down.
          if (seen) continue;
          const from = roomLocal(person.visit.room,x,z);
          if (from.b>0 && Math.abs(from.a)<person.visit.room.width/2) {
            if (!person.visit.scared) count++;
            person.visit.scared = true;
          } else {
            if (!(person.visit.shelter>walkingTime)) count++;
            person.visit.shelter = walkingTime+5+5*random();
          }
          continue;
        }
        const aimed = aimedAt(danger,person,d);
        if (seen) {
          // Whoever already knows keeps their eyes on it, over a shoulder if need be.
          if (person.fear) { if (!sight || sight(person)) frighten(person,danger,d,{aimed}); continue; }
          // Somebody who has taken in a gun that is only being carried, and is keeping their distance, goes on
          // doing that while it stays down. Up close, or with whoever holds it turned on them, they think again.
          const keeping = !raised && person.avoid?.gun ? person.avoid : null;
          if (keeping && d>Math.min(3.2,keeping.keep*.6) && !(aimed && d<11 && !keeping.faced)) {
            if (!sight || sight(person)) {
              Object.assign(keeping,{x,z,until:Math.max(keeping.until,walkingTime+12)});
              if (person.eyesOn) { person.eyesOn.x = x; person.eyesOn.z = z; }
            }
            continue;
          }
          if (!glimpsed(person,d,dx,dz,aimed)) continue;
        }
        frighten(person,danger,d,{aimed});
        if (whizzed(person)) pin(person);
      }
      for (const actor of bystanders) {
        if (actor.absentUntil>time || actor.downUntil>time) continue;
        const dx=x-actor.x, dz=z-actor.z, d=Math.hypot(dx,dz);
        if (d > reach || !onLevel(actor)) continue;
        const aimed = aimedAt(danger,actor,d);
        // Nobody leaves a stall or a post over a gun that is only being carried.
        if (seen && (!raised || !glimpsed(actor,d,dx,dz,aimed))) continue;
        actor.leaveBike?.();
        actor.absentUntil = time+60;
        // They stay where they were until their own start, and then go like anybody else.
        const person = this.fleeOntoStreet(actor);
        Object.assign(person,{state:'cower',mad:3});
        frighten(person,danger,d,{aimed});
        person.fear.pose = 'idle';
      }
      // Everybody it was news to: those who saw or heard it, whoever was walking with them, and the shoppers indoors.
      return count+news-before;
    },
    /**
     * Somebody who saw what happened at (x, z) gets a phone out to report it, the steadier and the further off
     * sooner than the timid and the near: the person, whose `calling` says how the call is going (`active` with the
     * phone at their ear, `done` when it has been made, `dropped` if they were stopped), or null when nobody on the
     * street is placed to.
     */
    callIn(x, z, reach, {y, exclude = null} = {}) {
      let best = null, top = -Infinity;
      for (const person of people) {
        if (person===exclude || person.streetRole || person.calling || person.dead || person.out || person.gone || person.state==='down' || person.state==='fight' || person.reaction ||
            person.visit || person.robbery || person.grappled || person.talkingTo || (person.look.height||1.7)<1.5) continue;
        const dx = x-person.x, dz = z-person.z, d = Math.hypot(dx,dz);
        if (d > reach || d < 2.5 || Number.isFinite(y) && !trafficAtHeight(person,y)) continue;
        // They saw it: it frightened them, or it was in front of them, or right beside them.
        const heading = person.heading||0;
        if (!person.fear && d > 8 && dx*Math.sin(heading)+dz*Math.cos(heading) < 0 || !eyeLine(person,{x,z,y})) continue;
        const t = temperament(person), score = t.nerve+.6*t.warm+Math.min(1,d/18)+.3*random();
        if (score > top) { top = score; best = person; }
      }
      if (!best) return null;
      best.calling = {x, z, talk:4+3*random(), wait:.8+1.4*temperament(best).quick, spoken:0, active:false, done:false, dropped:false};
      return best;
    },
    /** What is frightening the street now: [{ kind, x, z, until }]. */
    get dangers() { return dangers; },
    /** Somebody hauled out of a car and thrown down at (x, z): they lie there a few seconds, get up and run. */
    throwOut(x, z, heading, hours = 12, appearance = null) {
      const look = appearance || dress(chooseOutfit(life.wardrobe(x, z, hours), random), random, life.tones?.(x, z, hours) || null, life.style?.(x, z, hours) ?? .3);
      const person = { run: null, s: 0, way: 1, lane: .6, look, state: 'down', hop: null, wait: 0, bold: true, phase: 0, clip: null, time: 0, fade: 0, once: false, y: null, sample: 0, age: 1, shove: [0, 0], x, z, heading, down: 4.5, out: false, calm: false, hp: 3 };
      people.push(person); show(person, 'thrown', true);
      return person;
    },
    /** Draw the crowd with grown figures (people-figures.js) in place of the blocked-out ones. */
    setFigures(set) { figures = set; if (set && !set.group.parent) mesh.parent?.add(set.group); },
    get figures() { return figures; },
    get modelled() { return Boolean(figures?.anyReady); },
    dispose() { pairs.clear();geometry.dispose(); other.dispose(); material.dispose(); figures?.dispose(); for (const to of sinks) to.mesh.dispose(); mesh.removeFromParent(); people.length = 0; },
  };
}
