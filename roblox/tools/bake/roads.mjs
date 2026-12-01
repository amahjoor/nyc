// The street network the game drives and walks on, derived from city.json's centrelines and the
// surveyed kerb lines:
//
//   nodes      junctions and street ends
//   edges      a stretch of one street between two nodes, with its measured roadbed and lane layout
//   junctions  the signal plan at each crossing (fixed-time, with the Steam game's green-wave offset)
//   loops      a walking line round each block, a little in from the kerb
//   crossings  where a walker can step from one block's loop to the next, and which signal group they cross
//   parking    kerbside slots for parked cars
//
// Offsets are always metres to the RIGHT of the direction of travel, measured from the edge's polyline.

import * as g from "./geom.mjs";
import { hash01 } from "./emit.mjs";

const round = (n, places = 2) => Math.round(n * 10 ** places) / 10 ** places;

function segmentHit(p, q, a, b) {
	const r = g.sub(q, p);
	const s = g.sub(b, a);
	const denom = g.cross(r, s);
	if (Math.abs(denom) < 1e-9) return null;
	const t = g.cross(g.sub(a, p), s) / denom;
	const u = g.cross(g.sub(a, p), r) / denom;
	if (t < 0 || t > 1 || u < 0 || u > 1) return null;
	return { t, u, point: g.add(p, g.mul(r, t)) };
}

export function polylineLength(points) {
	let total = 0;
	for (let i = 1; i < points.length; i++) total += g.dist(points[i - 1], points[i]);
	return total;
}

export function pointAlong(points, distance) {
	let left = Math.max(0, distance);
	for (let i = 1; i < points.length; i++) {
		const d = g.dist(points[i - 1], points[i]);
		if (left <= d || i === points.length - 1) {
			const dir = g.norm(g.sub(points[i], points[i - 1]));
			return { point: g.add(points[i - 1], g.mul(dir, Math.min(left, d))), dir };
		}
		left -= d;
	}
	return { point: points[0], dir: [0, 1] };
}

/** Right of a direction of travel, in (x, z) with z pointing south: heading +z has -x on its right. */
export const rightOf = (dir) => [-dir[1], dir[0]];

const MOST_LANES = { residential: 2, service: 1, secondary: 3, primary: 4, trunk: 4 };

/** Lays out an edge's lanes and kerbside parking from the distance to the kerb on each side (edge.hl, edge.hr). */
export function layLanes(edge) {
	edge.width = edge.hl + edge.hr;
	const most = MOST_LANES[edge.kind] ?? 2;
	const centre = (edge.hr - edge.hl) / 2;
	if (edge.oneway) {
		const park = edge.width >= 8.4 ? 2 : edge.width >= 6.4 ? 1 : 0;
		const travel = Math.max(2.8, edge.width - park * 2.3 - 0.4);
		const lanes = Math.max(1, Math.min(most, Math.round(travel / 3.4)));
		// Lanes no wider than a lane: what is left over lies beside them, not under them.
		const laneWidth = Math.min(3.6, travel / lanes);
		const zone = centre - (park === 1 ? 1.15 : 0);
		edge.fwd = Array.from({ length: lanes }, (_, k) => zone + (k - (lanes - 1) / 2) * laneWidth);
		edge.bwd = [];
		edge.parkRight = park >= 1;
		edge.parkLeft = park >= 2;
		edge.laneWidth = laneWidth;
	} else {
		const park = edge.width >= 10 ? 2 : 0;
		const travel = Math.max(5.6, edge.width - park * 2.3 - 0.4);
		const lanes = Math.max(1, Math.min(Math.min(3, most), Math.round(travel / 2 / 3.4)));
		const laneWidth = Math.min(3.6, travel / 2 / lanes);
		edge.fwd = Array.from({ length: lanes }, (_, k) => centre + (k + 0.5) * laneWidth);
		edge.bwd = Array.from({ length: lanes }, (_, k) => (k + 0.5) * laneWidth - centre);
		edge.parkRight = park > 0;
		edge.parkLeft = park > 0;
		edge.laneWidth = laneWidth;
	}
}

/**
 * The fixed-time signal plan for every junction (the Steam game's signal-plan.js). `nodes` are
 * { p:[x,z], edges:[edge index...] }; `edges` have a, b, points, width and oneway. A node gets a plan
 * if streets on two axes meet there and its wider street is at least `minWidth` across. Each node
 * that gets one has `junction` set to its place in the list returned.
 */
export function planJunctions(nodes, edges, { lpi = [], minWidth = 0 } = {}) {
	const armOf = (node, ei) => {
		const edge = edges[ei];
		const leaving = edge.a === node;
		const pts = leaving ? edge.points : edge.points.slice().reverse();
		let dir = g.norm(g.sub(pts[1], pts[0]));
		for (let i = 1; i < pts.length; i++) {
			if (g.dist(pts[0], pts[i]) >= 3) {
				dir = g.norm(g.sub(pts[i], pts[0]));
				break;
			}
		}
		// Traffic arrives along this arm if the edge runs into the node.
		const arrives = leaving ? !edge.oneway : true;
		const departs = leaving ? true : !edge.oneway;
		return { edge: ei, leaving, dir, width: edge.width, arrives, departs };
	};
	const axisGap = (d1, d2) => Math.acos(Math.min(1, Math.abs(g.dot(d1, d2))));
	const junctions = [];
	nodes.forEach((node, n) => {
		if (node.edges.length < 3) return;
		const arms = node.edges.map((ei) => armOf(n, ei));
		const main = arms.reduce((best, arm) => (arm.width > best.width ? arm : best), arms[0]);
		for (const arm of arms) arm.group = axisGap(arm.dir, main.dir) < 0.61 ? 0 : 1;
		if (!arms.some((arm) => arm.group === 1)) return;
		const w0 = Math.max(...arms.filter((arm) => arm.group === 0).map((arm) => arm.width));
		const w1 = Math.max(...arms.filter((arm) => arm.group === 1).map((arm) => arm.width));
		if (Math.max(w0, w1) < minWidth) return;
		const cycle = Math.max(w0, w1) >= 22 ? 120 : 90;
		const lead = lpi.some((p) => g.dist(p, node.p) < 30) ? 7 : 0;
		const shared = cycle - 10 - lead * 2;
		const green0 = Math.round(shared * Math.max(0.5, Math.min(0.64, 0.5 + (0.2 * (w0 - w1)) / w0)));
		const green1 = shared - green0;
		// Offset along the main street's flow gives a green wave at 25 mph (11.176 m/s).
		const flow = main.arrives && !main.departs ? g.mul(main.dir, -1) : main.dir;
		const offset = ((((node.p[0] * flow[0] + node.p[1] * flow[1]) / 11.176) % cycle) + cycle) % cycle;
		for (const arm of arms) {
			const other = arm.group === 0 ? w1 : w0;
			arm.stop = other / 2 + 3.6;
			arm.cross = other / 2;
		}
		node.junction = junctions.length;
		junctions.push({ node: n, cycle, lead, green0, green1, offset: round(offset, 1), w0, w1, arms });
	});
	return junctions;
}

/** A junction in the shape the game's data uses. */
export function packJunction(j) {
	return {
		node: j.node,
		cycle: j.cycle,
		lead: j.lead,
		green0: j.green0,
		green1: j.green1,
		offset: j.offset,
		arms: j.arms.map((arm) => ({
			edge: arm.edge,
			leaving: arm.leaving,
			group: arm.group,
			arrives: arm.arrives,
			stop: round(arm.stop),
			cross: round(arm.cross),
			dir: arm.dir.map((v) => round(v, 3)),
		})),
	};
}

/** An edge in the shape the game's data uses. */
export function packEdge(edge) {
	return {
		a: edge.a,
		b: edge.b,
		p: edge.points.map((p) => p.map((v) => round(v))),
		len: round(edge.length),
		name: edge.name,
		kind: edge.kind,
		sett: edge.surface === "sett",
		oneway: edge.oneway,
		hl: round(edge.hl),
		hr: round(edge.hr),
		fwd: edge.fwd.map((v) => round(v)),
		bwd: edge.bwd.map((v) => round(v)),
		lane: round(edge.laneWidth),
		parkL: edge.parkLeft,
		parkR: edge.parkRight,
	};
}

export function buildRoadData({ city, blocks, CONFIG, log, readJson }) {
	// ---- 1. cut every street at every meeting point -------------------------------------------------
	const pieces = [];
	city.roads.forEach((road, ri) => {
		for (let i = 1; i < road.points.length; i++) {
			if (g.dist(road.points[i - 1], road.points[i]) >= 0.5) pieces.push({ a: road.points[i - 1], b: road.points[i], road: ri, cuts: [0, 1] });
		}
	});
	for (let i = 0; i < pieces.length; i++) {
		for (let j = i + 1; j < pieces.length; j++) {
			if (pieces[i].road === pieces[j].road) continue;
			const hit = segmentHit(pieces[i].a, pieces[i].b, pieces[j].a, pieces[j].b);
			if (!hit) continue;
			pieces[i].cuts.push(hit.t);
			pieces[j].cuts.push(hit.u);
		}
	}
	const nodeKey = (p) => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;
	const nodeIndex = new Map();
	const nodes = [];
	const nodeFor = (p) => {
		const k = nodeKey(p);
		if (!nodeIndex.has(k)) {
			nodeIndex.set(k, nodes.length);
			nodes.push({ p, links: [] });
		}
		return nodeIndex.get(k);
	};
	const raw = [];
	for (const piece of pieces) {
		const cuts = [...new Set(piece.cuts.map((t) => Math.round(t * 1e6) / 1e6))].sort((x, y) => x - y);
		for (let i = 1; i < cuts.length; i++) {
			const p = g.lerp(piece.a, piece.b, cuts[i - 1]);
			const q = g.lerp(piece.a, piece.b, cuts[i]);
			if (g.dist(p, q) < 0.4) continue;
			const a = nodeFor(p);
			const b = nodeFor(q);
			if (a === b) continue;
			const index = raw.length;
			raw.push({ a, b, road: piece.road });
			nodes[a].links.push(index);
			nodes[b].links.push(index);
		}
	}

	// ---- 2. join the short pieces between junctions into one edge -----------------------------------
	const roadOf = (index) => city.roads[raw[index].road];
	const oneWay = (road) => road.oneway === true || road.oneway === "yes" || road.oneway === 1;
	const used = new Array(raw.length).fill(false);
	const isThrough = (n) => {
		if (nodes[n].links.length !== 2) return false;
		const [x, y] = nodes[n].links;
		const rx = roadOf(x);
		const ry = roadOf(y);
		if (rx.name !== ry.name || oneWay(rx) !== oneWay(ry) || rx.width !== ry.width) return false;
		if (!oneWay(rx)) return true;
		// Two one-way pieces continue each other only if one arrives and the other leaves.
		return (raw[x].b === n) !== (raw[y].b === n);
	};
	const edges = [];
	const walk = (start, first) => {
		const chain = [start];
		let node = start;
		let link = first;
		let forward = 0;
		let backward = 0;
		for (let guard = 0; guard < 10000; guard++) {
			used[link] = true;
			const next = raw[link].a === node ? raw[link].b : raw[link].a;
			if (raw[link].a === node) forward++;
			else backward++;
			chain.push(next);
			node = next;
			if (!isThrough(node) || node === start) break;
			link = nodes[node].links.find((l) => !used[l]);
			if (link === undefined) break;
		}
		const road = roadOf(first);
		let list = chain;
		if (oneWay(road) && backward > forward) list = chain.slice().reverse();
		edges.push({
			a: list[0],
			b: list[list.length - 1],
			points: list.map((n) => nodes[n].p),
			name: road.name,
			kind: road.kind,
			surface: road.surface,
			classWidth: road.width,
			oneway: oneWay(road),
		});
	};
	nodes.forEach((node, n) => {
		if (isThrough(n)) return;
		for (const link of node.links) if (!used[link]) walk(n, link);
	});
	raw.forEach((_, link) => {
		if (!used[link]) walk(raw[link].a, link); // closed rings with no junction on them
	});

	// Renumber the nodes that survive as edge ends.
	const keep = new Map();
	const outNodes = [];
	const mapNode = (n) => {
		if (!keep.has(n)) {
			keep.set(n, outNodes.length);
			outNodes.push({ p: nodes[n].p, edges: [] });
		}
		return keep.get(n);
	};
	edges.forEach((edge, ei) => {
		edge.a = mapNode(edge.a);
		edge.b = mapNode(edge.b);
		edge.length = polylineLength(edge.points);
		outNodes[edge.a].edges.push(ei);
		outNodes[edge.b].edges.push(ei);
	});

	// ---- 3. measure the roadbed: how far is the kerb on each side? -----------------------------------
	const kerbDistance = (origin, dir, reach = 24) => {
		const far = g.add(origin, g.mul(dir, reach));
		let best = Infinity;
		for (const block of blocks) {
			const box = block.box;
			if (Math.max(origin[0], far[0]) < box.minX || Math.min(origin[0], far[0]) > box.maxX) continue;
			if (Math.max(origin[1], far[1]) < box.minZ || Math.min(origin[1], far[1]) > box.maxZ) continue;
			if (g.pointInRing(origin, block.ring)) return 0;
			for (let i = 0; i < block.ring.length; i++) {
				const hit = segmentHit(origin, far, block.ring[i], block.ring[(i + 1) % block.ring.length]);
				if (hit && hit.t * reach < best) best = hit.t * reach;
			}
		}
		return best;
	};
	const low = (list) => list.slice().sort((x, y) => x - y)[Math.floor(list.length * 0.3)];
	for (const edge of edges) {
		const lefts = [];
		const rights = [];
		const margin = Math.min(14, edge.length * 0.3);
		const steps = Math.max(1, Math.floor((edge.length - 2 * margin) / 8));
		for (let i = 0; i <= steps; i++) {
			const s = margin + ((edge.length - 2 * margin) * i) / Math.max(1, steps);
			const { point, dir } = pointAlong(edge.points, s);
			const right = rightOf(dir);
			const r = kerbDistance(point, right);
			const l = kerbDistance(point, g.mul(right, -1));
			if (Number.isFinite(r) && r > 0.8) rights.push(r);
			if (Number.isFinite(l) && l > 0.8) lefts.push(l);
		}
		const half = edge.classWidth / 2;
		edge.measured = lefts.length > 0 && rights.length > 0;
		// The narrower readings are the roadbed; the wide ones are the mouths of side streets and plazas.
		edge.hr = rights.length ? low(rights) : lefts.length ? Math.max(2.5, half) : half * 0.8;
		edge.hl = lefts.length ? low(lefts) : rights.length ? Math.max(2.5, half) : half * 0.8;
		// A kerb reading well beyond the street's class is a plaza or a missing block, not a roadbed.
		edge.hr = Math.min(edge.hr, half + 2);
		edge.hl = Math.min(edge.hl, half + 2);
	}
	// A short stretch between two junctions is mostly junction mouth, and measures badly. It takes the
	// width of the longer stretch of the same street it runs on from, turned round if they meet head on.
	for (const edge of edges) {
		if (edge.length >= 30) continue;
		let best = null;
		for (const other of edges) {
			if (other === edge || other.name !== edge.name || other.length < 30 || !other.measured) continue;
			const aligned = edge.b === other.a || edge.a === other.b;
			const opposed = edge.a === other.a || edge.b === other.b;
			if (!aligned && !opposed) continue;
			if (!best || other.length > best.other.length) best = { other, aligned };
		}
		if (best) {
			edge.hl = best.aligned ? best.other.hl : best.other.hr;
			edge.hr = best.aligned ? best.other.hr : best.other.hl;
			edge.measured = true;
		}
	}
	for (const edge of edges) layLanes(edge);

	// ---- 4. signals ---------------------------------------------------------------------------------
	let lpi = [];
	try {
		const life = readJson("street-life.json");
		for (let i = 0; i + 1 < (life.lpi || []).length; i += 2) lpi.push([life.lpi[i], life.lpi[i + 1]]);
	} catch {
		lpi = [];
	}
	const junctions = planJunctions(outNodes, edges, { lpi });

	// ---- 5. walking loops and crossings -------------------------------------------------------------
	const loops = [];
	for (const block of blocks) {
		if (!block.core || Math.abs(g.signedArea(block.ring)) < 160) continue;
		let ring = g.simplifyRing(g.offsetRing(block.ring, 1.8), 0.7);
		if (ring.length < 3 || Math.abs(g.signedArea(ring)) < 60) continue;
		// A mitred inset can poke out at very sharp corners; keep only points still inside the block.
		ring = ring.filter((p) => g.pointInRing(p, block.ring));
		if (ring.length < 3) continue;
		loops.push({ points: ring, corners: [] });
	}
	const crossings = [];
	junctions.forEach((junction, ji) => {
		const centre = outNodes[junction.node].p;
		const reach = Math.max(junction.w0, junction.w1) / 2 + 10;
		const corners = [];
		loops.forEach((loop, li) => {
			let best = null;
			for (let i = 0; i < loop.points.length; i++) {
				const a = loop.points[i];
				const b = loop.points[(i + 1) % loop.points.length];
				const ab = g.sub(b, a);
				const t = Math.max(0, Math.min(1, g.dot(g.sub(centre, a), ab) / (g.dot(ab, ab) || 1)));
				const p = g.add(a, g.mul(ab, t));
				const d = g.dist(p, centre);
				if (d < reach && (!best || d < best.d)) best = { d, loop: li, segment: i, t, point: p };
			}
			if (best) corners.push(best);
		});
		for (let i = 0; i < corners.length; i++) {
			for (let j = i + 1; j < corners.length; j++) {
				const p = corners[i].point;
				const q = corners[j].point;
				if (g.dist(p, q) > Math.max(junction.w0, junction.w1) + 12) continue;
				const crossed = junction.arms.filter((arm) => segmentHit(p, q, centre, g.add(centre, g.mul(arm.dir, reach + 8))));
				if (crossed.length !== 1) continue;
				crossings.push({ junction: ji, group: crossed[0].group, ends: [corners[i], corners[j]] });
			}
		}
	});
	// Make each crossing end a real vertex of its loop, so a walker can turn off there.
	loops.forEach((loop, li) => {
		const inserts = [];
		for (const crossing of crossings) for (const end of crossing.ends) if (end.loop === li) inserts.push(end);
		inserts.sort((x, y) => x.segment - y.segment || x.t - y.t);
		const rebuilt = [];
		let cursor = 0;
		loop.points.forEach((p, i) => {
			rebuilt.push(p);
			while (cursor < inserts.length && inserts[cursor].segment === i) {
				const end = inserts[cursor++];
				const last = rebuilt[rebuilt.length - 1];
				if (g.dist(last, end.point) < 0.3) end.vertex = rebuilt.length - 1;
				else {
					rebuilt.push(end.point);
					end.vertex = rebuilt.length - 1;
				}
			}
		});
		loop.points = rebuilt;
	});

	// ---- 6. kerbside parking ------------------------------------------------------------------------
	const parking = [];
	edges.forEach((edge, ei) => {
		if (!edge.measured) return;
		const startTrim = (outNodes[edge.a].junction !== undefined ? 12 : 4) + 2;
		const endTrim = (outNodes[edge.b].junction !== undefined ? 12 : 4) + 2;
		for (const side of ["right", "left"]) {
			if (side === "right" ? !edge.parkRight : !edge.parkLeft) continue;
			for (let s = startTrim; s <= edge.length - endTrim; s += 5.9) {
				if (hash01(`park/${ei}/${side}/${Math.round(s)}`) > 0.62) continue;
				const { point, dir } = pointAlong(edge.points, s);
				const right = rightOf(dir);
				const lateral = side === "right" ? edge.hr - 1.3 : -(edge.hl - 1.3);
				const at = g.add(point, g.mul(right, lateral));
				const facing = side === "left" && !edge.oneway ? g.mul(dir, -1) : dir;
				// Which way the kerb lies from the slot, for anyone waiting there to be picked up.
				const kerb = side === "right" ? right : g.mul(right, -1);
				parking.push([round(at[0]), round(at[1]), round(facing[0], 3), round(facing[1], 3), round(kerb[0], 3), round(kerb[1], 3)]);
			}
		}
	});

	log(
		`roads: ${outNodes.length} nodes, ${edges.length} edges (${edges.filter((e) => e.oneway).length} one-way, ${edges.filter((e) => e.measured).length} measured), ` +
			`${junctions.length} signals, ${loops.length} walking loops, ${crossings.length} crossings, ${parking.length} parking slots`,
	);

	return {
		nodes: outNodes.map((node) => ({ p: node.p.map((v) => round(v)), e: node.edges, j: node.junction ?? -1 })),
		edges: edges.map(packEdge),
		junctions: junctions.map(packJunction),
		loops: loops.map((loop) => loop.points.map((p) => p.map((v) => round(v)))),
		crossings: crossings.map((c) => ({ j: c.junction, g: c.group, a: [c.ends[0].loop, c.ends[0].vertex], b: [c.ends[1].loop, c.ends[1].vertex] })),
		parking,
	};
}
