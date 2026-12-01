// Run with: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import * as g from "../tools/bake/geom.mjs";

function rng(seed) {
	let s = seed >>> 0;
	return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const near = (p, q, eps = 1e-6) => Math.hypot(p[0] - q[0], p[1] - q[1]) < eps;

test("a triangle becomes two wedges whose corners are the triangle and the foot of its altitude", () => {
	const r = rng(7);
	for (let n = 0; n < 500; n++) {
		const tri = [0, 1, 2].map(() => [r() * 200 - 100, r() * 200 - 100]);
		if (Math.abs(g.signedArea(tri)) < 1) continue;
		const parts = g.prismWedges(tri[0], tri[1], tri[2], 2, 9);
		assert.equal(parts.length, 2);
		let area = 0;
		const seen = [];
		for (const part of parts) {
			// Axes must be orthonormal, and X must be vertical so the prism stands upright.
			assert.ok(Math.abs(Math.hypot(...part.right) - 1) < 1e-9);
			assert.ok(Math.abs(g.v3.dot(part.right, part.up)) < 1e-9);
			assert.ok(Math.abs(Math.abs(part.right[1]) - 1) < 1e-9);
			assert.ok(Math.abs(part.size[0] - 7) < 1e-9);
			assert.ok(Math.abs(part.pos[1] - 5.5) < 1e-9);
			area += (part.size[1] * part.size[2]) / 2;
			const corners = g.partCorners(part);
			const ys = corners.map((c) => c[1]);
			assert.ok(Math.abs(Math.min(...ys) - 2) < 1e-6 && Math.abs(Math.max(...ys) - 9) < 1e-6);
			for (const c of corners) seen.push([c[0], c[2]]);
		}
		assert.ok(Math.abs(area - Math.abs(g.signedArea(tri))) < 1e-6, "wedge areas add up to the triangle");
		for (const p of tri) assert.ok(seen.some((q) => near(p, q, 1e-5)), "every triangle corner is a wedge corner");
		// Every wedge corner lies on the triangle (inside or on its boundary).
		for (const q of seen) assert.ok(g.pointInRing(q, tri) || g.distToRing(q, tri) < 1e-5);
	}
});

test("triangulation covers the polygon exactly", () => {
	const r = rng(11);
	for (let n = 0; n < 200; n++) {
		// A star-shaped ring is simple by construction but has reflex corners.
		const count = 5 + Math.floor(r() * 14);
		const ring = [];
		for (let i = 0; i < count; i++) {
			const a = (i / count) * Math.PI * 2;
			const rad = 10 + r() * 30;
			ring.push([Math.cos(a) * rad, Math.sin(a) * rad]);
		}
		const tris = g.triangulate(ring);
		const total = tris.reduce((s, t) => s + Math.abs(g.signedArea(t)), 0);
		assert.ok(Math.abs(total - Math.abs(g.signedArea(ring))) < 1e-6, `area mismatch at case ${n}`);
	}
});

test("a rectangular lot is one box", () => {
	const ring = [[0, 0], [10, 2], [9, 7], [-1, 5]];
	const parts = g.prismParts(ring, 0, 20);
	assert.equal(parts.length, 1);
	assert.equal(parts[0].shape, "Box");
	const corners = g.partCorners(parts[0]).map((c) => [c[0], c[2]]);
	for (const p of ring) assert.ok(corners.some((q) => near(p, q, 1e-6)));
});

test("offsetting inward shrinks a ring whichever way it winds", () => {
	const sq = [[0, 0], [10, 0], [10, 10], [0, 10]];
	for (const ring of [sq, sq.slice().reverse()]) {
		const inner = g.offsetRing(ring, 1);
		assert.ok(Math.abs(Math.abs(g.signedArea(inner)) - 64) < 1e-6);
		for (let i = 0; i < ring.length; i++) {
			const mid = g.lerp(ring[i], ring[(i + 1) % ring.length], 0.5);
			const out = g.add(mid, g.mul(g.outwardNormal(ring, i), 0.5));
			assert.equal(g.pointInRing(out, ring), false);
		}
	}
});

test("simplifying keeps corners and drops points along straight runs", () => {
	const ring = [];
	for (let i = 0; i <= 20; i++) ring.push([i, 0.01 * Math.sin(i)]);
	for (let i = 0; i <= 10; i++) ring.push([20, i]);
	ring.push([0, 10]);
	const s = g.simplifyRing(ring, 0.1);
	assert.equal(s.length, 4);
});
