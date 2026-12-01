// Turns one surveyed building into flat-topped volumes.
//
// The survey gives every roof surface as triangles at its true height. Here the roof is cut into
// regions of one level each (the main roof, a stair bulkhead, a lower wing, a setback tower) and
// each region is returned as a ring with a height, ready to be stood on the ground as a prism.

import { signedArea, simplifyRing, cleanRing, pointInRing } from "./geom.mjs";

const key = (x, z) => `${Math.round(x * 100)},${Math.round(z * 100)}`;

class Union {
	constructor(n) {
		this.parent = Array.from({ length: n }, (_, i) => i);
	}
	find(i) {
		while (this.parent[i] !== i) {
			this.parent[i] = this.parent[this.parent[i]];
			i = this.parent[i];
		}
		return i;
	}
	join(a, b) {
		a = this.find(a);
		b = this.find(b);
		if (a !== b) this.parent[b] = a;
		return a;
	}
}

/**
 * @param building a record of survey.json
 * @param options { levelGap, minRegion, tolerance } in metres / square metres
 * @returns [{ ring:[[x,z]...], height }] with heights measured from the building's own base
 */
export function roofRegions(building, { levelGap = 2.5, minRegion = 15, tolerance = 0.3 } = {}) {
	const v = building.vertices;
	const base = building.baseElevation;
	const tris = [];
	const seen = new Set();
	const roof = building.surfaces.roof || [];
	for (let i = 0; i + 2 < roof.length; i += 3) {
		const ids = [roof[i], roof[i + 1], roof[i + 2]];
		const id = ids.slice().sort((a, b) => a - b).join("/");
		if (seen.has(id)) continue;
		seen.add(id);
		const p = ids.map((n) => [v[n * 3], v[n * 3 + 2]]);
		const area = Math.abs(signedArea(p));
		if (area < 1e-4) continue;
		const h = (v[ids[0] * 3 + 1] + v[ids[1] * 3 + 1] + v[ids[2] * 3 + 1]) / 3 - base;
		tris.push({ p, k: p.map(([x, z]) => key(x, z)), area, h, level: 0 });
	}
	if (!tris.length) {
		return building.footprints.map((f) => ({ ring: simplifyRing(f.outer, tolerance), height: building.height }));
	}

	// One level per cluster of heights: a new level starts where the next roof is `levelGap` above the cluster's lowest.
	const order = tris.map((_, i) => i).sort((a, b) => tris[a].h - tris[b].h);
	let level = 0;
	let floor = tris[order[0]].h;
	for (const i of order) {
		if (tris[i].h > floor + levelGap) {
			level++;
			floor = tris[i].h;
		}
		tris[i].level = level;
	}

	// Triangles that meet along an edge in plan. Roofs at different heights still meet in plan, at the wall between them.
	const edges = new Map();
	tris.forEach((t, i) => {
		for (let e = 0; e < 3; e++) {
			const a = t.k[e];
			const b = t.k[(e + 1) % 3];
			if (a === b) continue;
			const id = a < b ? `${a}|${b}` : `${b}|${a}`;
			if (!edges.has(id)) edges.set(id, []);
			edges.get(id).push(i);
		}
	});

	const union = new Union(tris.length);
	for (const list of edges.values()) {
		for (let i = 1; i < list.length; i++) {
			if (tris[list[0]].level === tris[list[i]].level) union.join(list[0], list[i]);
		}
	}

	// Fold slivers and small roof furniture into the largest region beside them, so a parapet step or
	// a skylight does not cost a part of its own.
	for (let pass = 0; pass < 8; pass++) {
		const stats = new Map();
		tris.forEach((t, i) => {
			const r = union.find(i);
			const s = stats.get(r) || { area: 0, weighted: 0 };
			s.area += t.area;
			s.weighted += t.area * t.h;
			stats.set(r, s);
		});
		const neighbours = new Map();
		for (const list of edges.values()) {
			for (let i = 0; i < list.length; i++) {
				for (let j = i + 1; j < list.length; j++) {
					const a = union.find(list[i]);
					const b = union.find(list[j]);
					if (a === b) continue;
					if (!neighbours.has(a)) neighbours.set(a, new Set());
					if (!neighbours.has(b)) neighbours.set(b, new Set());
					neighbours.get(a).add(b);
					neighbours.get(b).add(a);
				}
			}
		}
		const small = [...stats.entries()].filter(([, s]) => s.area < minRegion).sort((a, b) => a[1].area - b[1].area);
		let merged = false;
		for (const [region] of small) {
			if (union.find(region) !== region) continue;
			let best = -1;
			let bestArea = 0;
			for (const other of neighbours.get(region) || []) {
				const root = union.find(other);
				if (root === region) continue;
				const area = stats.get(other)?.area ?? 0;
				if (area > bestArea) {
					bestArea = area;
					best = root;
				}
			}
			if (best >= 0) {
				// Keep the larger region as the root so its height wins.
				union.parent[region] = best;
				merged = true;
			}
		}
		if (!merged) break;
	}

	const regions = new Map();
	tris.forEach((t, i) => {
		const r = union.find(i);
		if (!regions.has(r)) regions.set(r, { tris: [], area: 0, weighted: 0, big: 0, bigWeighted: 0 });
		const g = regions.get(r);
		g.tris.push(t);
		g.area += t.area;
		g.weighted += t.area * t.h;
	});

	const out = [];
	for (const [root, region] of regions) {
		// The region's height is that of the roofs that were its own level, not of what was folded in.
		const own = region.tris.filter((t) => t.level === tris[root].level);
		const ownArea = own.reduce((s, t) => s + t.area, 0);
		const height = ownArea > 0 ? own.reduce((s, t) => s + t.area * t.h, 0) / ownArea : region.weighted / region.area;
		if (!(height > 0.5)) continue;

		const count = new Map();
		const ends = new Map();
		for (const t of region.tris) {
			for (let e = 0; e < 3; e++) {
				const a = t.k[e];
				const b = t.k[(e + 1) % 3];
				if (a === b) continue;
				const id = a < b ? `${a}|${b}` : `${b}|${a}`;
				count.set(id, (count.get(id) || 0) + 1);
				ends.set(id, [a, b, t.p[e], t.p[(e + 1) % 3]]);
			}
		}
		const link = new Map();
		const point = new Map();
		const open = new Set();
		for (const [id, n] of count) {
			if (n !== 1) continue;
			const [a, b, pa, pb] = ends.get(id);
			open.add(id);
			point.set(a, pa);
			point.set(b, pb);
			if (!link.has(a)) link.set(a, []);
			if (!link.has(b)) link.set(b, []);
			link.get(a).push([b, id]);
			link.get(b).push([a, id]);
		}
		const loops = [];
		while (open.size) {
			const firstId = open.values().next().value;
			const [start, second] = ends.get(firstId);
			open.delete(firstId);
			const chain = [start, second];
			let cursor = second;
			let closed = false;
			for (let guard = 0; guard < 100000; guard++) {
				if (cursor === start) {
					closed = true;
					break;
				}
				const next = (link.get(cursor) || []).find(([, id]) => open.has(id));
				if (!next) break;
				open.delete(next[1]);
				cursor = next[0];
				chain.push(cursor);
			}
			if (closed) {
				chain.pop();
				const ring = cleanRing(chain.map((k) => point.get(k)));
				if (ring.length >= 3) loops.push(ring);
			}
		}
		loops.sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)));
		const outers = [];
		for (const loop of loops) {
			// A loop inside a larger one is a hole (a light well, or a taller part that stands in the middle).
			// It is filled: whatever stands there has its own region and rises through this one.
			if (outers.some((outer) => pointInRing(loop[0], outer) && pointInRing(loop[Math.floor(loop.length / 2)], outer))) continue;
			outers.push(loop);
		}
		for (const outer of outers) {
			const ring = simplifyRing(outer, tolerance);
			if (ring.length < 3 || Math.abs(signedArea(ring)) < Math.min(6, minRegion)) continue;
			out.push({ ring, height });
		}
	}
	if (!out.length) {
		return building.footprints.map((f) => ({ ring: simplifyRing(f.outer, tolerance), height: building.height }));
	}
	return out;
}
