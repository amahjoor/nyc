// What lies on the street and stands on the sidewalk: cobbles, paint, crossings, traffic signals,
// street-name blades, lamps, trees and litter baskets. Positions follow the Steam game's rules
// (streetscape.js, street-signs.js, streetlife.js) where it has them; the cobbles on SoHo's sett
// streets are this version's own, since the data records them and the Steam game does not draw them.

import * as g from "./geom.mjs";
import { hash01 } from "./emit.mjs";
import { pointAlong, rightOf } from "./roads.mjs";

const PAINT_WHITE = "#e5e5df";
const PAINT_YELLOW = "#ddbf4b";

export function buildStreets({ emit, city, blocks, roadData, readJson, CONFIG, log, inCore }) {
	const flat = { collide: false, shadow: false };
	const paint = (color, name) => ({ color, material: "SmoothPlastic", name, ...flat });

	/** A flat rectangle on the road: centred at `centre`, `along` metres long on `dir`, `across` metres wide. */
	const decal = (path, centre, dir, along, across, top, look) => {
		if (along < 0.05 || across < 0.05) return;
		emit.add(path, g.boxPart(centre, dir, along, across, top - 0.06, top), look);
	};

	const nearestKerb = (p, reach) => {
		let best = null;
		for (const block of blocks) {
			const box = block.box;
			if (p[0] < box.minX - reach || p[0] > box.maxX + reach || p[1] < box.minZ - reach || p[1] > box.maxZ + reach) continue;
			for (let i = 0; i < block.ring.length; i++) {
				const a = block.ring[i];
				const b = block.ring[(i + 1) % block.ring.length];
				const ab = g.sub(b, a);
				const t = Math.max(0, Math.min(1, g.dot(g.sub(p, a), ab) / (g.dot(ab, ab) || 1)));
				const q = g.add(a, g.mul(ab, t));
				const d = g.dist(p, q);
				if (d < reach && (!best || d < best.d)) best = { d, point: q, out: g.outwardNormal(block.ring, i), block };
			}
		}
		return best;
	};
	const onBlock = (p) => blocks.some((b) => p[0] >= b.box.minX && p[0] <= b.box.maxX && p[1] >= b.box.minZ && p[1] <= b.box.maxZ && g.pointInRing(p, b.ring));

	const { nodes, edges, junctions } = roadData;
	const KERB = CONFIG.sidewalkHeight;

	// The roadbed either side of an arm, as seen looking away from the junction along it.
	const armSides = (arm) => {
		const edge = edges[arm.edge];
		return arm.leaving ? { right: edge.hr, left: edge.hl } : { right: edge.hl, left: edge.hr };
	};

	// ---- cobbles and lane paint ---------------------------------------------------------------------
	let cobbles = 0;
	let dashes = 0;
	edges.forEach((edge, ei) => {
		const startTrim = nodes[edge.a].j >= 0 ? junctions[nodes[edge.a].j].arms.find((arm) => arm.edge === ei && arm.leaving)?.cross ?? 4 : 0;
		const endTrim = nodes[edge.b].j >= 0 ? junctions[nodes[edge.b].j].arms.find((arm) => arm.edge === ei && !arm.leaving)?.cross ?? 4 : 0;
		const width = edge.hl + edge.hr;
		const centre = (edge.hr - edge.hl) / 2;
		if (edge.sett) {
			let travelled = 0;
			for (let i = 1; i < edge.p.length; i++) {
				const a = edge.p[i - 1];
				const b = edge.p[i];
				const length = g.dist(a, b);
				const from = Math.max(travelled, startTrim + 0.4) - travelled;
				const to = Math.min(travelled + length, edge.len - endTrim - 0.4) - travelled;
				travelled += length;
				if (to - from < 1) continue;
				const dir = g.norm(g.sub(b, a));
				const mid = g.add(g.add(a, g.mul(dir, (from + to) / 2)), g.mul(rightOf(dir), centre));
				// Overlap the next stretch a touch so bends leave no wedge of asphalt showing.
				decal("Streets/Cobbles", mid, dir, to - from + 0.6, width - 0.5, 0.03 + (ei % 2) * 0.004, { color: "#77726b", material: "Cobblestone", name: "Cobbles", ...flat });
				cobbles++;
			}
		}
		// Lane paint does not hold on cobbles; the sett streets are left unmarked, as they are in life.
		if (width < 7.5 || edge.sett) return;
		const usable = edge.len - startTrim - endTrim - 12;
		if (usable < 6) return;
		const lines = [];
		for (let k = 1; k < edge.fwd.length; k++) lines.push({ at: (edge.fwd[k - 1] + edge.fwd[k]) / 2, dashed: true, color: PAINT_WHITE });
		if (!edge.oneway) {
			lines.push({ at: centre - 0.11, dashed: false, color: PAINT_YELLOW }, { at: centre + 0.11, dashed: false, color: PAINT_YELLOW });
			for (let k = 1; k < edge.bwd.length; k++) lines.push({ at: -(edge.bwd[k - 1] + edge.bwd[k]) / 2, dashed: true, color: PAINT_WHITE });
		}
		for (const line of lines) {
			if (line.dashed) {
				for (let s = startTrim + 6; s + 3 <= edge.len - endTrim - 6; s += 12.2) {
					const { point, dir } = pointAlong(edge.p, s + 1.5);
					decal("Streets/Paint", g.add(point, g.mul(rightOf(dir), line.at)), dir, 3.05, 0.11, 0.045, paint(line.color, "LaneLine"));
					dashes++;
				}
			} else {
				let travelled = 0;
				for (let i = 1; i < edge.p.length; i++) {
					const a = edge.p[i - 1];
					const b = edge.p[i];
					const length = g.dist(a, b);
					const from = Math.max(travelled, startTrim + 6) - travelled;
					const to = Math.min(travelled + length, edge.len - endTrim - 6) - travelled;
					travelled += length;
					if (to - from < 0.5) continue;
					const dir = g.norm(g.sub(b, a));
					decal("Streets/Paint", g.add(g.add(a, g.mul(dir, (from + to) / 2)), g.mul(rightOf(dir), line.at)), dir, to - from, 0.11, 0.045, paint(line.color, "CentreLine"));
					dashes++;
				}
			}
		}
	});

	// ---- crossings, stop lines, signals and street names -----------------------------------------------
	const steel = { color: "#8b9193", material: "Metal", name: "SignalPole" };
	const signalHeads = [];
	let bars = 0;
	junctions.forEach((junction, ji) => {
		const node = nodes[junction.node].p;
		let namePole = null;
		for (const arm of junction.arms) {
			const edge = edges[arm.edge];
			const d = arm.dir;
			const side = rightOf(d);
			const { right, left } = armSides(arm);
			if (edge.len > arm.cross + 9) {
				// Ladder crossing: bars along the direction of travel, from 0.7 to 3.7 m outside the junction.
				const centre = g.add(node, g.mul(d, arm.cross + 2.2));
				for (let x = -left + 0.55; x <= right - 0.55; x += 1.5) {
					decal("Streets/Paint", g.add(centre, g.mul(side, x)), d, 3, 0.6, 0.045, paint(PAINT_WHITE, "Crosswalk"));
					bars++;
				}
			}
			if (!arm.arrives) continue;
			// Stop line across the lanes that arrive: the whole roadbed on a one-way street, the driver's half otherwise.
			const middle = arm.leaving ? (edge.hr - edge.hl) / 2 : -(edge.hr - edge.hl) / 2;
			const from = -left + 0.3;
			const to = edge.oneway ? right - 0.3 : middle - 0.15;
			if (edge.len > arm.cross + 9 && to - from > 1) {
				decal("Streets/Paint", g.add(g.add(node, g.mul(d, arm.cross + 5.2)), g.mul(side, (from + to) / 2)), side, to - from, 0.4, 0.045, paint(PAINT_WHITE, "StopLine"));
			}
			// The signal stands on the far side of the junction, to the driver's right, and faces them.
			const travel = g.mul(d, -1);
			const driverRight = rightOf(travel);
			const others = junction.arms.filter((o) => o.group !== arm.group);
			const farHalf = Math.max(...others.map((o) => edges[o.edge].hl + edges[o.edge].hr)) / 2;
			let pole = g.add(g.add(node, g.mul(travel, farHalf + 1.4)), g.mul(driverRight, left + 1.1));
			const push = g.norm(g.add(travel, driverRight));
			for (let step = 0; step < 8 && !onBlock(pole); step++) pole = g.add(pole, g.mul(push, 0.6));
			const reach = Math.min(4.2, Math.max(1.4, left * 0.75));
			const path = `Streets/Signals/j${String(ji).padStart(2, "0")}`;
			const base = onBlock(pole) ? KERB : 0;
			emit.add(path, { shape: "Cylinder", pos: [pole[0], base + 2.75, pole[1]], right: [0, 1, 0], up: [1, 0, 0], size: [5.5, 0.2, 0.2] }, steel);
			const armMid = g.add(pole, g.mul(driverRight, -reach / 2));
			emit.add(path, g.boxPart(armMid, driverRight, reach, 0.12, base + 5.25, base + 5.37), { ...steel, collide: false });
			const head = g.add(pole, g.mul(driverRight, -reach));
			emit.add(path, g.boxPart(head, driverRight, 0.38, 0.26, base + 4.15, base + 5.25), { color: "#c99a06", material: "Metal", name: "SignalHead", collide: false });
			const face = g.add(head, g.mul(travel, -0.15));
			[["R", 0.36, "#3a1410"], ["Y", 0, "#3a3010"], ["G", -0.36, "#0f3320"]].forEach(([lamp, dy, dark]) => {
				emit.add(
					path,
					g.boxPart(face, driverRight, 0.27, 0.06, base + 4.7 + dy - 0.135, base + 4.7 + dy + 0.135),
					{ color: dark, material: "SmoothPlastic", name: "Lamp" + lamp, tags: ["SignalLamp"], ...flat },
					{ attributes: { Junction: ji, Group: arm.group, Lamp: lamp } },
				);
			});
			signalHeads.push({ junction: ji, group: arm.group });
			if (!namePole) namePole = { pole, base };
		}
		// Street-name blades on one pole per junction, each parallel to its own street.
		if (namePole) {
			const seen = new Set();
			let level = 0;
			for (const arm of junction.arms) {
				const name = edges[arm.edge].name;
				if (!name || seen.has(name)) continue;
				seen.add(name);
				const text = name.replace(/\bStreet\b/, "St").replace(/\bAvenue\b/, "Av").replace(/\bWest\b/, "W").replace(/\bEast\b/, "E");
				const length = Math.max(0.9, Math.min(3.2, 0.3 + 0.13 * text.length));
				const y = namePole.base + 3.2 + level * 0.3;
				emit.add(
					`Streets/Signals/j${String(ji).padStart(2, "0")}`,
					g.boxPart(g.add(namePole.pole, g.mul(arm.dir, length / 2 + 0.12)), arm.dir, length, 0.035, y, y + 0.26),
					{ color: "#00694b", material: "SmoothPlastic", name: "StreetName", ...flat },
					{ sign: { text, color: "#f6f6f1", font: "Highway", faces: ["Front", "Back"], pixelsPerStud: 60 } },
				);
				level++;
				if (level >= 2) break;
			}
		}
	});

	// ---- lamps and trees along the kerbs of the playable blocks -----------------------------------------
	const lampSpots = [];
	let lamps = 0;
	let trees = 0;
	blocks.forEach((block, bi) => {
		if (!block.core) return;
		const ring = block.ring;
		let travelled = 0;
		let nextLamp = 14 + hash01(`lamp/${bi}`) * 22;
		let nextTree = 5 + hash01(`tree/${bi}`) * 9;
		for (let i = 0; i < ring.length; i++) {
			const a = ring[i];
			const b = ring[(i + 1) % ring.length];
			const length = g.dist(a, b);
			const dir = g.norm(g.sub(b, a));
			const out = g.outwardNormal(ring, i);
			while (nextLamp <= travelled + length) {
				const kerb = g.add(a, g.mul(dir, nextLamp - travelled));
				nextLamp += 40;
				if (length < 6 || !inCore(kerb[0], kerb[1], 30)) continue;
				const foot = g.add(kerb, g.mul(out, -0.6));
				const path = "Streets/Lamps";
				emit.add(path, { shape: "Cylinder", pos: [foot[0], KERB + 4.1, foot[1]], right: [0, 1, 0], up: [1, 0, 0], size: [8.2, 0.22, 0.22] }, { color: "#4a4d4b", material: "Metal", name: "LampPole" });
				emit.add(path, g.boxPart(g.add(foot, g.mul(out, 1.3)), out, 2.7, 0.1, KERB + 8.1, KERB + 8.22), { color: "#4a4d4b", material: "Metal", name: "LampArm", ...flat });
				const sodium = hash01(`sodium/${bi}/${Math.round(nextLamp)}`) < 0.14;
				emit.add(
					path,
					g.boxPart(g.add(foot, g.mul(out, 2.75)), out, 0.7, 0.3, KERB + 7.98, KERB + 8.1),
					{ color: "#d8d4c8", material: "SmoothPlastic", name: "LampLens", tags: ["StreetLamp"], ...flat },
					{ light: { kind: "SpotLight", range: 60, brightness: 2.2, angle: 150, face: "Bottom", color: sodium ? "#ffcb89" : "#ffeac8" } },
				);
				lampSpots.push(foot);
				lamps++;
			}
			while (nextTree <= travelled + length) {
				const kerb = g.add(a, g.mul(dir, nextTree - travelled));
				const key = `${Math.round(kerb[0])}/${Math.round(kerb[1])}`;
				nextTree += 9;
				if (length < 8 || !inCore(kerb[0], kerb[1], 30) || hash01(`tree/${key}`) > 0.2) continue;
				const foot = g.add(kerb, g.mul(out, -1.05));
				if (lampSpots.some((spot) => g.dist(spot, foot) < 4)) continue;
				const girth = 0.14 + 0.5 * hash01(`girth/${key}`);
				const height = Math.max(4, Math.min(11, 3.6 + 12 * girth));
				const crown = Math.max(1.4, Math.min(3.4, 1.1 + 3.6 * girth));
				const leaf = ["#6f8f55", "#7c9a5c", "#64854f", "#86a669"][Math.floor(hash01(`leaf/${key}`) * 4)];
				emit.add("Streets/Trees", { shape: "Cylinder", pos: [foot[0], KERB + height * 0.3, foot[1]], right: [0, 1, 0], up: [1, 0, 0], size: [height * 0.6, girth * 0.9 + 0.12, girth * 0.9 + 0.12] }, { color: "#3a312a", material: "Wood", name: "Trunk" });
				emit.add("Streets/Trees", { shape: "Ball", pos: [foot[0], KERB + height * 0.72, foot[1]], right: [1, 0, 0], up: [0, 1, 0], size: [crown * 2, crown * 2, crown * 2] }, { color: leaf, material: "Grass", name: "Crown", collide: false });
				emit.add("Streets/Trees", { shape: "Ball", pos: [foot[0] + crown * 0.45, KERB + height * 0.88, foot[1] - crown * 0.3], right: [1, 0, 0], up: [0, 1, 0], size: [crown * 1.4, crown * 1.4, crown * 1.4] }, { color: leaf, material: "Grass", name: "Crown", collide: false, shadow: false });
				trees++;
			}
			travelled += length;
		}
	});

	// ---- litter baskets, where the city's own list puts them ---------------------------------------------
	let baskets = 0;
	try {
		const list = readJson("street-life.json").baskets || [];
		for (let i = 0; i + 1 < list.length; i += 2) {
			const p = [list[i], list[i + 1]];
			if (!inCore(p[0], p[1])) continue;
			const kerb = nearestKerb(p, 9);
			if (!kerb) continue;
			const foot = g.add(kerb.point, g.mul(kerb.out, -0.6));
			emit.add("Streets/Furniture", { shape: "Cylinder", pos: [foot[0], KERB + 0.44, foot[1]], right: [0, 1, 0], up: [1, 0, 0], size: [0.88, 0.58, 0.58] }, { color: "#4b7c65", material: "Metal", name: "LitterBasket" });
			baskets++;
		}
	} catch {
		baskets = 0;
	}

	// ---- edge of the world ---------------------------------------------------------------------------
	{
		const reach = CONFIG.contextReach + 40;
		const wall = { color: "#000000", material: "SmoothPlastic", name: "Boundary", transparency: 1, shadow: false };
		for (const [axis, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
			// Four lengths a side keeps each wall under Roblox's largest part.
			for (const step of [-0.75, -0.25, 0.25, 0.75]) {
				const centre = axis === 0 ? [sign * reach, step * reach] : [step * reach, sign * reach];
				emit.add("Ground", g.boxPart(centre, axis === 0 ? [0, 1] : [1, 0], reach / 2, 2, -2, 80), wall);
			}
		}
	}

	// ---- where a player arrives: on the sidewalk beside the Steam game's own spawn on Greene Street ----------
	const origin = [city.spawn.x, city.spawn.z];
	const kerb = nearestKerb(origin, 30);
	const spawn = kerb ? g.add(kerb.point, g.mul(kerb.out, -1.8)) : origin;
	const facing = kerb ? kerb.out : [0, 1];

	log(`streets: ${cobbles} cobble strips, ${dashes} lane marks, ${bars} crossing bars, ${signalHeads.length} signal heads, ${lamps} lamps, ${trees} trees, ${baskets} baskets`);
	return {
		spawn: { x: Math.round(spawn[0] * 100) / 100, z: Math.round(spawn[1] * 100) / 100, dx: facing[0], dz: facing[1], street: city.spawn.name },
		lamps,
		signalHeads: signalHeads.length,
	};
}
