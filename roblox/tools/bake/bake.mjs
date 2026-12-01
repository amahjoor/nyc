// Bakes SoHo out of the Steam game's bundled survey data into parts for Roblox.
//
//   node tools/bake/bake.mjs            writes build/map.json, build/data.json and build/preview/*.png
//   lune run tools/bake/pack.luau       turns those into assets/map.rbxm and src/shared/Generated/*.luau
//
// Source data, all read-only, all from game/dist:
//   survey.json            NYC OTI 2014 building survey for SoHo (footprints, roofs, heights)
//   street-detail/*.json   NYC surveyed roadbed and sidewalk outlines
//   city.json              OpenStreetMap street centrelines, the spawn point and delivery points
//   places/, shops/        licensed businesses and shops, renamed by the game's own fictional-name rule
//   lots.bin, landmark-buildings.bin, roof-tanks.bin, street-life.json, transit.json ...

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as g from "./geom.mjs";
import { Emitter, shade, hash01 } from "./emit.mjs";
import { roofRegions } from "./massing.mjs";
import { render } from "./preview.mjs";
import { buildFacades } from "./facades.mjs";
import { buildStreets } from "./streets.mjs";
import { buildRoadData } from "./roads.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "../..");
const DIST = path.resolve(ROOT, "../game/dist");
const OUT = path.join(ROOT, "build");
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(DIST, name), "utf8"));
const readBuffer = (name) => {
	const b = fs.readFileSync(path.join(DIST, name));
	return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};

export const CONFIG = {
	studsPerMeter: 3.5,
	// The playable neighbourhood is city.json's bounds. Around it the survey gives a ring of
	// context buildings, which are baked plainer so the skyline is complete without the cost.
	contextReach: 560,
	sidewalkHeight: 0.15,
	cells: ["-1_-1", "0_-1", "-1_0", "0_0"],
};

const t0 = Date.now();
const log = (...args) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...args);

// ---------------------------------------------------------------------------------------------
// Load

const survey = readJson("survey.json");
const city = readJson("city.json");
const bounds = city.bounds;
const inCore = (x, z, margin = 0) =>
	x >= bounds.minX - margin && x <= bounds.maxX + margin && z >= bounds.minZ - margin && z <= bounds.maxZ + margin;

const surfaces = new Map();
for (const cell of CONFIG.cells) {
	for (const surface of readJson(`street-detail/${cell}.json`).surfaces) {
		if (!surfaces.has(surface.id)) surfaces.set(surface.id, surface);
	}
}
log(`survey ${survey.buildings.length} buildings, ${surfaces.size} street surfaces, ${city.roads.length} streets`);

const emit = new Emitter();

// ---------------------------------------------------------------------------------------------
// Ground. The asphalt is one slab at y = 0; streets are simply where no block stands on it.

const ASPHALT = { color: "#454648", material: "Asphalt", name: "Asphalt" };
{
	// Roblox parts stop at 2048 studs a side, so the ground is a grid of slabs well under that.
	const reach = CONFIG.contextReach + 40;
	const tiles = 4;
	const size = (reach * 2) / tiles;
	if (size * CONFIG.studsPerMeter > 2000) throw new Error("ground slab is larger than a Roblox part can be");
	for (let ix = 0; ix < tiles; ix++) {
		for (let iz = 0; iz < tiles; iz++) {
			emit.add("Ground", g.boxPart([-reach + (ix + 0.5) * size, -reach + (iz + 0.5) * size], [1, 0], size, size, -2, 0), ASPHALT);
		}
	}
}

// ---------------------------------------------------------------------------------------------
// Blocks. Each surveyed right-of-way sidewalk is the outline of a city block (its hole is the
// building line). The block is raised a kerb's height as one slab, building line and all.

const SIDEWALK = { color: "#989691", material: "Pavement", name: "Sidewalk" };
const blocks = [];
for (const surface of surfaces.values()) {
	if (surface.kind !== "sidewalk" || surface.subtype !== "right-of-way sidewalk") continue;
	const centre = g.centroid(surface.polygon);
	if (Math.abs(centre[0]) > CONFIG.contextReach || Math.abs(centre[1]) > CONFIG.contextReach) continue;
	const core = inCore(centre[0], centre[1], 60);
	const ring = g.simplifyRing(surface.polygon, core ? 0.28 : 0.8);
	if (ring.length < 3 || Math.abs(g.signedArea(ring)) < 4) continue;
	const holes = (surface.holes || []).map((h) => g.simplifyRing(h, 0.3)).filter((h) => h.length >= 3);
	blocks.push({ id: surface.id, ring, holes, raw: surface.polygon, core, box: g.bbox(ring) });
}
blocks.forEach((block, index) => {
	// A hair of height difference between neighbours keeps touching blocks from flickering.
	const top = CONFIG.sidewalkHeight + (index % 3) * 0.002;
	emit.addAll(`Blocks/block${String(index).padStart(3, "0")}`, g.prismParts(block.ring, -0.4, top), SIDEWALK);
});
log(`blocks ${blocks.length} -> ${emit.summary()}`);

// ---------------------------------------------------------------------------------------------
// Buildings

const buildings = [];
for (const record of survey.buildings) {
	const core = record.inPlayableArea;
	const regions = roofRegions(record, core ? { levelGap: 3, minRegion: 22, tolerance: 0.3 } : { levelGap: 8, minRegion: 90, tolerance: 1.2 });
	for (const region of regions) {
		// Most lots are near enough to a rectangle that one box will do. In the playable streets the box
		// must hug the surveyed outline; out in the skyline it only has to look right from a distance.
		const box = core ? g.fitBox(region.ring, 0.965, 0.45) : g.fitBox(region.ring, 0.8);
		if (box) region.ring = box.ring;
	}
	const outline = record.footprints.map((f) => g.simplifyRing(f.outer, 0.3));
	let minX = Infinity;
	let minZ = Infinity;
	let maxX = -Infinity;
	let maxZ = -Infinity;
	for (const ring of outline) {
		const b = g.bbox(ring);
		minX = Math.min(minX, b.minX);
		minZ = Math.min(minZ, b.minZ);
		maxX = Math.max(maxX, b.maxX);
		maxZ = Math.max(maxZ, b.maxZ);
	}
	buildings.push({
		id: record.doittId || record.id,
		bin: record.bin,
		baseElevation: record.baseElevation,
		core,
		height: record.height,
		area: outline.reduce((s, ring) => s + Math.abs(g.signedArea(ring)), 0),
		centre: [(minX + maxX) / 2, (minZ + maxZ) / 2],
		box: { minX, minZ, maxX, maxZ },
		outline,
		regions,
	});
}
log(`massing: ${buildings.reduce((s, b) => s + b.regions.length, 0)} roof regions`);

// ---------------------------------------------------------------------------------------------
// Facades (styles, colours, window relief, shop fronts) and the massing itself

const facadeInfo = buildFacades({ emit, buildings, blocks, DIST, readJson, readBuffer, CONFIG, log, inCore });

// ---------------------------------------------------------------------------------------------
// Streets: markings, crossings, lamps, signals, trees and the rest of the street furniture

const roadData = buildRoadData({ city, blocks, CONFIG, log, readJson });
const streetInfo = buildStreets({ emit, city, surfaces, blocks, buildings, roadData, readJson, CONFIG, log, inCore });

// ---------------------------------------------------------------------------------------------
// Write

fs.mkdirSync(path.join(OUT, "preview"), { recursive: true });
const baked = emit.toJSON({ studsPerMeter: CONFIG.studsPerMeter, bounds });
fs.writeFileSync(path.join(OUT, "map.json"), JSON.stringify(baked));
fs.writeFileSync(
	path.join(OUT, "data.json"),
	JSON.stringify({
		studsPerMeter: CONFIG.studsPerMeter,
		bounds,
		spawn: city.spawn,
		missionPoints: city.missionPoints,
		roads: roadData,
		places: facadeInfo.places,
		streets: streetInfo,
	}),
);
// What SoHo already covers, so the island bake (island.mjs) does not lay the same block or building twice.
fs.writeFileSync(
	path.join(OUT, "soho-extent.json"),
	JSON.stringify({
		blocks: blocks.map((block) => g.centroid(block.raw).map((v) => Math.round(v * 10) / 10)),
		buildings: buildings.map((b) => ({ id: String(b.id), box: [b.box.minX, b.box.minZ, b.box.maxX, b.box.maxZ].map((v) => Math.round(v * 10) / 10) })),
	}),
);
log(`${emit.count} parts: ${emit.summary()}`);
log(`looks ${emit.looks.length}, map.json ${(fs.statSync(path.join(OUT, "map.json")).size / 1e6).toFixed(1)} MB`);

if (!process.argv.includes("--no-preview")) {
	// --hq draws at twice the size for build/preview/hq, to be scaled down for smooth edges.
	const hq = process.argv.includes("--hq");
	const spawn = [city.spawn.x, city.spawn.z];
	const views = {
		overview: { eye: [-520, 620, 760], target: [0, 0, 0], fov: 42, fogDistance: 4000 },
		plan: { eye: [0, 900, 0.01], target: [0, 0, 0], ortho: 640, width: 1500, height: 1500, light: [0.2, 1, 0.3] },
		street: { eye: [spawn[0] - 6, 1.7, spawn[1] + 12], target: [spawn[0] + 30, 9, spawn[1] - 60], fov: 62, fogDistance: 700 },
		corner: { eye: [-40, 14, 30], target: [20, 8, -30], fov: 60, fogDistance: 900 },
		junction: { eye: [spawn[0] + 46, 2.2, spawn[1] - 62], target: [spawn[0] + 20, 5, spawn[1] - 20], fov: 70, fogDistance: 700 },
		rooftops: { eye: [spawn[0] - 150, 70, spawn[1] + 170], target: [spawn[0] + 40, 6, spawn[1] - 60], fov: 50, fogDistance: 2400 },
		night: { eye: [spawn[0] - 6, 1.7, spawn[1] + 12], target: [spawn[0] + 30, 9, spawn[1] - 60], fov: 62, fogDistance: 500, night: true },
		nightJunction: { eye: [spawn[0] + 46, 2.2, spawn[1] - 62], target: [spawn[0] + 20, 5, spawn[1] - 20], fov: 70, fogDistance: 500, night: true },
	};
	const folder = path.join(OUT, "preview", hq ? "hq" : "");
	fs.mkdirSync(folder, { recursive: true });
	for (const [name, view] of Object.entries(views)) {
		if (process.argv.includes("--only") && !process.argv.includes(name)) continue;
		const sized = hq ? { ...view, width: (view.width || 1600) * 2, height: (view.height || 1000) * 2 } : view;
		const n = render(baked, path.join(folder, `${name}.png`), sized);
		log(`preview ${name}: ${n} triangles`);
	}
}
