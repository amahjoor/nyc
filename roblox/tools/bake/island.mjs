// Bakes the rest of Manhattan round the detailed SoHo: every building as a plain volume at its real
// footprint and roof height, every block of sidewalk, the shoreline and the water.
//
//   node tools/bake/fetch-island.mjs    once: downloads footprints and sidewalks from NYC Open Data
//   node tools/bake/bake.mjs            SoHo, as before (also writes build/soho-extent.json)
//   node tools/bake/island.mjs          writes build/island/map.json and build/island/data.json
//   lune run tools/bake/pack.luau       packs everything, including assets/island.rbxm
//
// Sources: NYC Open Data building footprints (5zhs-2jue) and 2022 planimetric sidewalks (52n9-sdep);
// the borough outline and the lot and landmark records bundled with the Steam game.
//
// What this is not: buildings here are one height each (no setbacks: a tower is a straight shaft),
// the ground is flat, and there are no bridges, tunnels or elevated roads.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as g from "./geom.mjs";
import { Emitter, shade, fract } from "./emit.mjs";
import { render } from "./preview.mjs";
import { chooseStyle, featureRandom, STYLES, FLAG, setLots, setLandmarks } from "../../../game/dist/facade.js";
import { createLots } from "../../../game/dist/lots.js";
import { createLandmarkBuildings } from "../../../game/dist/landmarks.js";
import { layLanes, planJunctions, packEdge, packJunction, polylineLength, pointAlong } from "./roads.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "../..");
const DIST = path.resolve(ROOT, "../game/dist");
const OUT = path.join(ROOT, "build", "island");
const readBuffer = (name) => {
	const b = fs.readFileSync(path.join(DIST, name));
	return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
const t0 = Date.now();
const log = (...args) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...args);

const STUDS = 3.5;
const TILE = 560; // metres: the largest slab that stays under Roblox's 2048-stud part
// Ground is laid in smaller pieces than that: Roblox sends a player the parts near them, and the
// middle of a slab you stand on must never be far away.
const GROUND_TILE = 280;
const MATERIALS = ["Brick", "Limestone", "Concrete", "Glass", "Plaster", "Sandstone", "WoodPlanks"];

// The same projection the Steam game uses: metres east and south of its origin in SoHo.
const boroughs = JSON.parse(fs.readFileSync(path.join(DIST, "boroughs.json"), "utf8"));
const ORIGIN = boroughs.origin;
const R = 6371008.8;
const RAD = Math.PI / 180;
const project = ([lon, lat]) => [R * (lon - ORIGIN.lon) * RAD * Math.cos(ORIGIN.lat * RAD), -R * (lat - ORIGIN.lat) * RAD];

// ---- the island ------------------------------------------------------------------------------------
const manhattan = boroughs.boroughs.find((b) => b.name === "Manhattan");
const shore = manhattan.polygons.map((p) => p.outer).sort((a, b) => Math.abs(g.signedArea(b)) - Math.abs(g.signedArea(a)))[0];
const shoreBox = g.bbox(shore);
const onIsland = (p) => p[0] >= shoreBox.minX && p[0] <= shoreBox.maxX && p[1] >= shoreBox.minZ && p[1] <= shoreBox.maxZ && g.pointInRing(p, shore);
log(`island outline ${shore.length} points, ${(Math.abs(g.signedArea(shore)) / 1e6).toFixed(1)} km2`);

const soho = JSON.parse(fs.readFileSync(path.join(ROOT, "build", "soho-extent.json"), "utf8"));
const emit = new Emitter();
const cell = (p) => `c${Math.floor(p[0] / 500)}_${Math.floor(p[1] / 500)}`;

// ---- land, water and the shoreline -------------------------------------------------------------------
{
	// The land is laid as square slabs just under SoHo's own ground, so the two never flicker: big
	// ones inland, cut finer and finer towards the shore. A slab is laid wherever any of it is on the
	// island, so the land runs a little past the shoreline (beyond the unseen wall) rather than short.
	const outline = g.simplifyRing(shore, 9);
	const land = { color: "#454648", material: "Asphalt", name: "Land" };
	let slabs = 0;
	const SMALLEST = 35;
	const lay = (x, z, size) => {
		const probes = [];
		const steps = size > 140 ? 4 : 2;
		for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps; j++) probes.push([x + (size * i) / steps, z + (size * j) / steps]);
		const inside = probes.filter(onIsland).length;
		if (inside === 0) {
			// No sample on land, but a thin pier could still cross a big tile: look closer before giving up.
			if (size > SMALLEST * 4) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) lay(x + (dx * size) / 2, z + (dz * size) / 2, size / 2);
			return;
		}
		if (inside === probes.length || size <= SMALLEST) {
			emit.add(`Land/${cell([x + size / 2, z + size / 2])}`, g.boxPart([x + size / 2, z + size / 2], [1, 0], size, size, -2, -0.03), land);
			slabs++;
			return;
		}
		for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) lay(x + (dx * size) / 2, z + (dz * size) / 2, size / 2);
	};
	for (let x = Math.floor(shoreBox.minX / GROUND_TILE) * GROUND_TILE; x < shoreBox.maxX; x += GROUND_TILE) {
		for (let z = Math.floor(shoreBox.minZ / GROUND_TILE) * GROUND_TILE; z < shoreBox.maxZ; z += GROUND_TILE) lay(x, z, GROUND_TILE);
	}
	log(`land: ${slabs} slabs for ${(Math.abs(g.signedArea(outline)) / 1e6).toFixed(1)} km2`);

	// Water all round, lower than the land.
	const water = { color: "#2e4756", material: "SmoothPlastic", reflectance: 0.28, name: "Water" };
	let tiles = 0;
	const margin = 900;
	for (let x = shoreBox.minX - margin; x < shoreBox.maxX + margin; x += TILE) {
		for (let z = shoreBox.minZ - margin; z < shoreBox.maxZ + margin; z += TILE) {
			const corners = [[x, z], [x + TILE, z], [x, z + TILE], [x + TILE, z + TILE], [x + TILE / 2, z + TILE / 2]];
			if (corners.every(onIsland)) continue; // wholly inland: never seen
			emit.add("Water", g.boxPart([x + TILE / 2, z + TILE / 2], [1, 0], TILE, TILE, -3, -1.2), water);
			tiles++;
		}
	}

	// An unseen wall along the shore keeps people and cars out of the river.
	const wall = { color: "#000000", material: "SmoothPlastic", name: "Shore", transparency: 1, shadow: false };
	let walls = 0;
	for (let i = 0; i < outline.length; i++) {
		const a = outline[i];
		const b = outline[(i + 1) % outline.length];
		const length = g.dist(a, b);
		const n = g.outwardNormal(outline, i);
		const pieces = Math.ceil(length / TILE);
		for (let k = 0; k < pieces; k++) {
			const from = g.lerp(a, b, k / pieces);
			const to = g.lerp(a, b, (k + 1) / pieces);
			const mid = g.add(g.lerp(from, to, 0.5), g.mul(n, 1));
			emit.add("Shore", g.boxPart(mid, g.norm(g.sub(b, a)), g.dist(from, to) + 2, 2, -3, 60), wall);
			walls++;
		}
	}
	log(`water ${tiles} tiles, shore ${walls} walls`);
}

// ---- blocks ------------------------------------------------------------------------------------------
{
	const taken = new Map();
	for (const c of soho.blocks) {
		const k = `${Math.round(c[0] / 20)},${Math.round(c[1] / 20)}`;
		if (!taken.has(k)) taken.set(k, []);
		taken.get(k).push(c);
	}
	const inSoho = (c) => {
		for (let dx = -1; dx <= 1; dx++) {
			for (let dz = -1; dz <= 1; dz++) {
				for (const other of taken.get(`${Math.round(c[0] / 20) + dx},${Math.round(c[1] / 20) + dz}`) || []) {
					if (g.dist(c, other) < 4) return true;
				}
			}
		}
		return false;
	};
	const sidewalk = { color: "#989691", material: "Pavement", name: "Sidewalk" };
	const rows = JSON.parse(fs.readFileSync(path.join(OUT, "sidewalks.json"), "utf8"));
	let blocks = 0;
	let parts = 0;
	for (const row of rows) {
		if (row.sub_code !== "380000" && row.sub_code !== 380000) continue;
		for (const polygon of row.the_geom?.coordinates || []) {
			const raw = polygon[0].map(project);
			if (raw.length > 1 && g.dist(raw[0], raw[raw.length - 1]) < 0.01) raw.pop();
			if (raw.length < 3) continue;
			const centre = g.centroid(raw);
			if (!onIsland(centre) || inSoho(centre)) continue;
			const ring = g.simplifyRing(raw, 1.4);
			if (ring.length < 3 || Math.abs(g.signedArea(ring)) < 40) continue;
			const made = g.prismParts(ring, -0.4, 0.15 + (blocks % 3) * 0.002, TILE);
			emit.addAll(`Blocks/${cell(centre)}`, made, sidewalk);
			blocks++;
			parts += made.length;
		}
	}
	log(`blocks ${blocks} -> ${parts} parts`);
}

// ---- parks --------------------------------------------------------------------------------------------
{
	const file = path.join(OUT, "parks.json");
	if (fs.existsSync(file)) {
		const grass = { color: "#5f7d4c", material: "Grass", name: "Park" };
		const trunk = { color: "#3a312a", material: "Wood", name: "Trunk" };
		let parks = 0;
		let parts = 0;
		let trees = 0;
		for (const row of JSON.parse(fs.readFileSync(file, "utf8"))) {
			for (const polygon of row.the_geom?.coordinates || []) {
				const raw = polygon[0].map(project);
				if (raw.length > 1 && g.dist(raw[0], raw[raw.length - 1]) < 0.01) raw.pop();
				if (raw.length < 3 || !onIsland(g.centroid(raw))) continue;
				const ring = g.simplifyRing(raw, 3);
				const area = Math.abs(g.signedArea(ring));
				if (ring.length < 3 || area < 300) continue;
				// Lawn: a thin slab over the land. Ponds and the reservoir are left as lawn for now.
				const made = g.prismParts(ring, -0.5, 0.05, GROUND_TILE);
				for (const part of made) emit.add(`Parks/${cell([part.pos[0], part.pos[2]])}`, part, grass);
				parks++;
				parts += made.length;
				// Trees: about one to every 2,600 square metres, placed by a fixed scatter so they never move.
				const box = g.bbox(ring);
				const wanted = Math.min(1800, Math.floor(area / 2600));
				let placed = 0;
				for (let n = 0; placed < wanted && n < wanted * 6; n++) {
					const u = fract(Math.sin((parks * 131 + n) * 12.9898) * 43758.5453);
					const v = fract(Math.sin((parks * 71 + n) * 78.233) * 12543.123);
					const p = [box.minX + u * (box.maxX - box.minX), box.minZ + v * (box.maxZ - box.minZ)];
					if (!g.pointInRing(p, ring)) continue;
					const size = 0.45 + 0.55 * fract(u * 7.13 + v * 3.71);
					const height = 5 + 9 * size;
					const crown = 2 + 3.2 * size;
					const leaf = ["#587a44", "#6a8a52", "#4f6f40", "#74955a"][Math.floor(fract(u * 91.7) * 4)];
					emit.add(`Parks/${cell(p)}`, { shape: "Cylinder", pos: [p[0], height * 0.3, p[1]], right: [0, 1, 0], up: [1, 0, 0], size: [height * 0.6, 0.3 + size * 0.4, 0.3 + size * 0.4] }, trunk);
					emit.add(`Parks/${cell(p)}`, { shape: "Ball", pos: [p[0], height * 0.74, p[1]], right: [1, 0, 0], up: [0, 1, 0], size: [crown * 2, crown * 1.7, crown * 2] }, { color: leaf, material: "Grass", name: "Crown", collide: false });
					placed++;
					trees++;
				}
			}
		}
		log(`parks ${parks} -> ${parts} lawn parts and ${trees} trees`);
	} else {
		log("no parks.json: run tools/bake/fetch-island.mjs to make the parks green");
	}
}

// ---- buildings ---------------------------------------------------------------------------------------
{
	setLots(createLots(readBuffer("lots.bin")));
	setLandmarks(createLandmarkBuildings(readBuffer("landmark-buildings.bin")));
	const known = new Set(soho.buildings.map((b) => b.id));
	const grid = new Map();
	for (const b of soho.buildings) {
		for (let gx = Math.floor(b.box[0] / 60); gx <= Math.floor(b.box[2] / 60); gx++) {
			for (let gz = Math.floor(b.box[1] / 60); gz <= Math.floor(b.box[3] / 60); gz++) {
				const k = `${gx},${gz}`;
				if (!grid.has(k)) grid.set(k, []);
				grid.get(k).push(b.box);
			}
		}
	}
	const inSoho = (p) => (grid.get(`${Math.floor(p[0] / 60)},${Math.floor(p[1] / 60)}`) || []).some((box) => p[0] >= box[0] && p[0] <= box[2] && p[1] >= box[1] && p[1] <= box[3]);

	const rows = JSON.parse(fs.readFileSync(path.join(OUT, "buildings.json"), "utf8"));
	let buildings = 0;
	let parts = 0;
	let boxes = 0;
	const tally = {};
	let tallest = { height: 0 };
	for (const row of rows) {
		if (known.has(String(row.doitt_id))) continue;
		const feet = parseFloat(row.height_roof);
		const height = feet > 0 ? Math.max(3, feet * 0.3048) : 9;
		for (const polygon of row.the_geom?.coordinates || []) {
			const raw = polygon[0].map(project);
			if (raw.length > 1 && g.dist(raw[0], raw[raw.length - 1]) < 0.01) raw.pop();
			if (raw.length < 3) continue;
			const box = g.bbox(raw);
			const centre = [(box.minX + box.maxX) / 2, (box.minZ + box.maxZ) / 2];
			if (!onIsland(centre) || inSoho(centre)) continue;
			// Detail in proportion to size: a big footprint keeps its shape with a coarser outline, and no
			// outline keeps more than ten corners. Tall buildings are seen from far off, so they keep more.
			const rawArea = Math.abs(g.signedArea(raw));
			let tolerance = Math.max(1.3, Math.min(4, 0.035 * Math.sqrt(rawArea))) * (height > 60 ? 0.7 : 1);
			let ring = g.simplifyRing(raw, tolerance);
			for (let pass = 0; pass < 6 && ring.length > 10; pass++) {
				tolerance *= 1.5;
				ring = g.simplifyRing(raw, tolerance);
			}
			const area = Math.abs(g.signedArea(ring));
			if (ring.length < 3 || area < 14) continue;
			const fitted = g.fitBox(ring, height > 60 ? 0.9 : 0.8);
			if (fitted) ring = fitted.ring;
			const [random, random2] = featureRandom(row.doitt_id || row.bin);
			const chosen = chooseStyle({ height, area, x: centre[0], z: centre[1], random, random2 });
			const style = STYLES[chosen.style];
			const [wall, , glass] = style.palettes[chosen.flags & FLAG.PALETTE];
			const glassy = style.material === 3;
			const seed = Math.floor(random2 * 256) / 255;
			const look = {
				// Sixteen shades of each wall colour keep the list of looks short across 45,000 buildings.
				color: glassy ? shade(glass, 0.6) : shade(wall, 0.88 + 0.24 * (Math.floor(fract(seed * 7.31) * 16) / 16)),
				material: glassy ? "SmoothPlastic" : MATERIALS[style.material],
				name: "Building",
				...(glassy ? { reflectance: 0.22 } : {}),
			};
			const made = g.prismParts(ring, 0, height, TILE);
			emit.addAll(`Buildings/${cell(centre)}`, made, look);
			buildings++;
			parts += made.length;
			if (made.length === 1) boxes++;
			tally[style.id] = (tally[style.id] || 0) + 1;
			if (height > tallest.height) tallest = { height, at: centre.map(Math.round), bin: row.bin };
		}
	}
	log(`buildings ${buildings} -> ${parts} parts (${boxes} are a single box); tallest ${tallest.height.toFixed(0)} m at ${tallest.at}`);
	log("styles", JSON.stringify(tally));
}

// ---- streets -----------------------------------------------------------------------------------------
// The island's street network, from the city's centreline file the Steam game bundles for all five
// boroughs (roads/*.json): at-grade streets only, with their surveyed widths and one-way directions.
// SoHo keeps its own, more closely measured network; where its streets run off the edge of the
// neighbourhood they are joined on to these.
const sohoData = JSON.parse(fs.readFileSync(path.join(ROOT, "build", "data.json"), "utf8"));
const roadData = (() => {
	const core = sohoData.bounds;
	const inCore = (p) => p[0] > core.minX && p[0] < core.maxX && p[1] > core.minZ && p[1] < core.maxZ;
	// The centreline file abbreviates ("W 34 ST"); SoHo's own streets are written out ("Greene Street").
	// Names are written out here the same way, so a street keeps one name the whole way along.
	const WORDS = {
		st: "Street", ave: "Avenue", av: "Avenue", pl: "Place", aly: "Alley", blvd: "Boulevard", dr: "Drive", ln: "Lane",
		sq: "Square", ter: "Terrace", pkwy: "Parkway", rd: "Road", plz: "Plaza", ct: "Court", hwy: "Highway", expy: "Expressway",
		w: "West", e: "East", n: "North", s: "South", cir: "Circle", brg: "Bridge", tunl: "Tunnel", wy: "Way", hl: "Hill", pk: "Park",
		fdr: "FDR", gw: "GW", dsny: "DSNY", nb: "Northbound", sb: "Southbound", en: "Entrance", trml: "Terminal", rp: "Ramp",
	};
	const SMALL = new Set(["of", "the", "and", "de", "la"]);
	const ordinal = (n) => {
		const tail = n % 100;
		if (tail >= 11 && tail <= 13) return `${n}th`;
		return `${n}${["th", "st", "nd", "rd", "th", "th", "th", "th", "th", "th"][n % 10]}`;
	};
	const titleCase = (text) => {
		const words = text.replace(/\s+/g, " ").trim().toLowerCase().split(" ");
		return words
			.map((word, index) => {
				// "W 34 ST" is West 34th Street, "PARK AVE S" is Park Avenue South. Avenue A to D keep their letters.
				if (/^\d+$/.test(word)) return ordinal(Number(word));
				if (WORDS[word]) return WORDS[word];
				if (SMALL.has(word) && index > 0) return word;
				return word.replace(/(^|[\-/'])([a-z])/g, (_, lead, ch) => lead + ch.toUpperCase());
			})
			.join(" ");
	};
	const segments = new Map();
	for (const file of fs.readdirSync(path.join(DIST, "roads"))) {
		for (const road of JSON.parse(fs.readFileSync(path.join(DIST, "roads", file), "utf8")).roads) {
			if (road.borough === 1 && !segments.has(road.id)) segments.set(road.id, road);
		}
	}
	const nodes = [];
	const nodeIndex = new Map();
	const nodeFor = (p) => {
		const key = `${Math.round(p[0])},${Math.round(p[1])}`;
		if (!nodeIndex.has(key)) {
			nodeIndex.set(key, nodes.length);
			nodes.push({ p: [p[0], p[1]], edges: [] });
		}
		return nodeIndex.get(key);
	};
	const edges = [];
	const addEdge = (edge) => {
		layLanes(edge);
		nodes[edge.a].edges.push(edges.length);
		nodes[edge.b].edges.push(edges.length);
		edges.push(edge);
	};
	for (const road of segments.values()) {
		if (road.fromLevel !== 13 || road.toLevel !== 13) continue; // bridges, tunnels, viaducts and their ramps
		if (road.kind !== "residential" && road.kind !== "service") continue;
		const points = road.oneway === "-1" ? road.points.slice().reverse() : road.points;
		const length = polylineLength(points);
		if (length < 2) continue;
		const mid = pointAlong(points, length / 2).point;
		if (inCore(mid) || !onIsland(mid)) continue;
		const a = nodeFor(points[0]);
		const b = nodeFor(points[points.length - 1]);
		if (a === b) continue;
		const width = Math.max(5, Math.min(30, road.width || 9));
		addEdge({
			a,
			b,
			points,
			length,
			name: titleCase(road.name || "Street"),
			kind: width >= 17 ? "primary" : width >= 12.5 ? "secondary" : "residential",
			surface: "asphalt",
			oneway: road.oneway === "yes" || road.oneway === "-1",
			hl: width / 2,
			hr: width / 2,
		});
	}
	const own = edges.length;

	// Join SoHo's streets on: each one that ends at the neighbourhood's edge runs on to the island
	// node that lies furthest along its own line within reach.
	let joined = 0;
	sohoData.roads.nodes.forEach((node, sohoIndex) => {
		if (node.e.length !== 1) return;
		const edge = sohoData.roads.edges[node.e[0]];
		const endsHere = edge.b === sohoIndex;
		const pts = endsHere ? edge.p : edge.p.slice().reverse();
		const out = g.norm(g.sub(pts[pts.length - 1], pts[pts.length - 2]));
		const here = node.p;
		let best = null;
		nodes.forEach((candidate, index) => {
			if (candidate.soho !== undefined || candidate.edges.length === 0) return;
			const offset = g.sub(candidate.p, here);
			const along = g.dot(offset, out);
			if (along < -8 || along > 160) return;
			const across = Math.abs(g.cross(out, offset));
			if (across > 14) return;
			const score = across * 3 + Math.max(0, along);
			if (!best || score < best.score) best = { index, score, along };
		});
		if (!best) return;
		const proxy = nodes.length;
		nodes.push({ p: [here[0], here[1]], edges: [], soho: sohoIndex });
		const there = nodes[best.index].p;
		const flowsOut = endsHere; // the SoHo edge runs into this node, so traffic leaves the neighbourhood here
		const a = !edge.oneway || flowsOut ? proxy : best.index;
		const b = a === proxy ? best.index : proxy;
		const sameWay = a === proxy ? endsHere : !endsHere;
		addEdge({
			a,
			b,
			points: a === proxy ? [here, there] : [there, here],
			length: Math.max(1, g.dist(here, there)),
			name: edge.name,
			kind: edge.kind,
			surface: "asphalt",
			oneway: edge.oneway,
			hl: sameWay ? edge.hl : edge.hr,
			hr: sameWay ? edge.hr : edge.hl,
		});
		joined++;
	});
	const junctions = planJunctions(nodes, edges, { minWidth: 9 });
	const km = edges.reduce((sum, edge) => sum + edge.length, 0) / 1000;
	log(`streets: ${nodes.length} nodes, ${own} edges (${km.toFixed(0)} km), ${junctions.length} signalled junctions, ${joined} of SoHo's street ends joined on`);
	const round1 = (v) => Math.round(v * 10) / 10;
	return {
		nodes: nodes.map((node) => ({ p: node.p.map(round1), e: node.edges, j: node.junction ?? -1, ...(node.soho !== undefined ? { soho: node.soho } : {}) })),
		edges: edges.map(packEdge),
		junctions: junctions.map(packJunction),
	};
})();

// ---- write -------------------------------------------------------------------------------------------
const baked = emit.toJSON({ studsPerMeter: STUDS });
fs.writeFileSync(path.join(OUT, "map.json"), JSON.stringify(baked));
fs.writeFileSync(path.join(OUT, "data.json"), JSON.stringify({ bounds: shoreBox, parts: emit.count, roads: roadData }));
log(`street data ${(fs.statSync(path.join(OUT, "data.json")).size / 1e6).toFixed(1)} MB`);
log(`${emit.count} parts: ${emit.summary()}; ${emit.looks.length} looks; map.json ${(fs.statSync(path.join(OUT, "map.json")).size / 1e6).toFixed(1)} MB`);

if (!process.argv.includes("--no-preview")) {
	// --hq draws at twice the size into build/preview/hq, to be scaled down for smooth edges.
	const hq = process.argv.includes("--hq");
	const folder = path.join(ROOT, "build", "preview", hq ? "hq" : "");
	fs.mkdirSync(folder, { recursive: true });
	const views = {
		island: { eye: [3000, 16000, -7000.01], target: [3000, 0, -7000], ortho: 21500, width: 1100, height: 2200, light: [0.3, 1, 0.2] },
		midtown: { eye: [1500, 900, -2500], target: [3200, 60, -5600], fov: 50, fogDistance: 9000 },
		downtown: { eye: [-2600, 520, 4300], target: [-600, 80, 1500], fov: 50, fogDistance: 8000 },
		park: { eye: [2300, 380, -5000], target: [3700, 20, -7600], fov: 55, fogDistance: 9000 },
	};
	for (const [name, view] of Object.entries(views)) {
		if (process.argv.includes("--only") && !process.argv.includes(name)) continue;
		const sized = hq ? { ...view, width: (view.width || 1600) * 2, height: (view.height || 1000) * 2 } : view;
		const n = render(baked, path.join(folder, `${name}.png`), sized);
		log(`preview ${name}: ${n} triangles`);
	}
}
