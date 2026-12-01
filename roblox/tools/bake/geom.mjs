// 2D polygon helpers and the conversion from flat shapes to Roblox primitives.
// Everything here works in metres with x east, z south, y up - the game's own axes,
// which map straight onto Roblox X, Z and Y with no mirroring.

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const mul = (a, k) => [a[0] * k, a[1] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
export const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
export const len = (a) => Math.hypot(a[0], a[1]);
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const norm = (a) => {
	const l = len(a) || 1;
	return [a[0] / l, a[1] / l];
};
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Signed area in the (x, z) plane. Positive means the ring runs x -> z, i.e. clockwise seen from above. */
export function signedArea(ring) {
	let a = 0;
	for (let i = 0; i < ring.length; i++) {
		const p = ring[i];
		const q = ring[(i + 1) % ring.length];
		a += p[0] * q[1] - q[0] * p[1];
	}
	return a / 2;
}

export function centroid(ring) {
	let a = 0;
	let cx = 0;
	let cz = 0;
	for (let i = 0; i < ring.length; i++) {
		const p = ring[i];
		const q = ring[(i + 1) % ring.length];
		const w = p[0] * q[1] - q[0] * p[1];
		a += w;
		cx += (p[0] + q[0]) * w;
		cz += (p[1] + q[1]) * w;
	}
	if (Math.abs(a) < 1e-9) {
		const n = ring.length;
		return [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n];
	}
	return [cx / (3 * a), cz / (3 * a)];
}

export function bbox(ring) {
	let minX = Infinity;
	let minZ = Infinity;
	let maxX = -Infinity;
	let maxZ = -Infinity;
	for (const [x, z] of ring) {
		if (x < minX) minX = x;
		if (x > maxX) maxX = x;
		if (z < minZ) minZ = z;
		if (z > maxZ) maxZ = z;
	}
	return { minX, minZ, maxX, maxZ };
}

export function pointInRing(p, ring) {
	let inside = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const a = ring[i];
		const b = ring[j];
		if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) {
			inside = !inside;
		}
	}
	return inside;
}

export function distToSegment(p, a, b) {
	const ab = sub(b, a);
	const l2 = dot(ab, ab);
	const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2));
	return dist(p, add(a, mul(ab, t)));
}

export function distToRing(p, ring) {
	let best = Infinity;
	for (let i = 0; i < ring.length; i++) {
		const d = distToSegment(p, ring[i], ring[(i + 1) % ring.length]);
		if (d < best) best = d;
	}
	return best;
}

/** Drops repeated points and points that sit on the line between their neighbours. */
export function cleanRing(ring, eps = 1e-3) {
	let out = [];
	for (const p of ring) {
		if (!out.length || dist(out[out.length - 1], p) > eps) out.push(p);
	}
	if (out.length > 1 && dist(out[0], out[out.length - 1]) <= eps) out.pop();
	let changed = true;
	while (changed && out.length > 3) {
		changed = false;
		for (let i = 0; i < out.length; i++) {
			const a = out[(i + out.length - 1) % out.length];
			const b = out[i];
			const c = out[(i + 1) % out.length];
			if (Math.abs(cross(sub(b, a), sub(c, b))) < eps * (dist(a, b) + dist(b, c))) {
				out.splice(i, 1);
				changed = true;
				break;
			}
		}
	}
	return out;
}

function simplifyOpen(points, tolerance) {
	if (points.length < 3) return points.slice();
	let worst = 0;
	let index = 0;
	const a = points[0];
	const b = points[points.length - 1];
	for (let i = 1; i < points.length - 1; i++) {
		const d = distToSegment(points[i], a, b);
		if (d > worst) {
			worst = d;
			index = i;
		}
	}
	if (worst <= tolerance) return [a, b];
	const left = simplifyOpen(points.slice(0, index + 1), tolerance);
	const right = simplifyOpen(points.slice(index), tolerance);
	return left.slice(0, -1).concat(right);
}

/** Douglas-Peucker on a closed ring, anchored at the two points farthest apart so no corner is favoured. */
export function simplifyRing(ring, tolerance) {
	const r = cleanRing(ring);
	if (r.length <= 4 || tolerance <= 0) return r;
	let i0 = 0;
	let i1 = 0;
	let far = -1;
	for (let i = 0; i < r.length; i++) {
		const d = dist(r[0], r[i]);
		if (d > far) {
			far = d;
			i1 = i;
		}
	}
	far = -1;
	for (let i = 0; i < r.length; i++) {
		const d = dist(r[i1], r[i]);
		if (d > far) {
			far = d;
			i0 = i;
		}
	}
	if (i0 > i1) [i0, i1] = [i1, i0];
	const first = simplifyOpen(r.slice(i0, i1 + 1), tolerance);
	const second = simplifyOpen(r.slice(i1).concat(r.slice(0, i0 + 1)), tolerance);
	const out = cleanRing(first.slice(0, -1).concat(second.slice(0, -1)));
	return out.length >= 3 ? out : r;
}

function inTriangle(p, a, b, c) {
	const d1 = cross(sub(b, a), sub(p, a));
	const d2 = cross(sub(c, b), sub(p, b));
	const d3 = cross(sub(a, c), sub(p, c));
	const neg = d1 < -1e-12 || d2 < -1e-12 || d3 < -1e-12;
	const pos = d1 > 1e-12 || d2 > 1e-12 || d3 > 1e-12;
	return !(neg && pos);
}

/** Ear clipping for a simple ring with no holes. Returns triangles as arrays of three points. */
export function triangulate(ringIn) {
	let ring = cleanRing(ringIn);
	if (ring.length < 3) return [];
	if (signedArea(ring) < 0) ring = ring.slice().reverse();
	const idx = ring.map((_, i) => i);
	const tris = [];
	let guard = ring.length * ring.length + 16;
	while (idx.length > 3 && guard-- > 0) {
		let clipped = false;
		let fallback = -1;
		let fallbackArea = Infinity;
		for (let k = 0; k < idx.length; k++) {
			const ia = idx[(k + idx.length - 1) % idx.length];
			const ib = idx[k];
			const ic = idx[(k + 1) % idx.length];
			const a = ring[ia];
			const b = ring[ib];
			const c = ring[ic];
			const turn = cross(sub(b, a), sub(c, b));
			if (turn <= 1e-10) {
				// Reflex or flat corner. A flat one can be dropped without losing area.
				if (Math.abs(turn) <= 1e-10 && fallback < 0) fallback = k;
				continue;
			}
			let empty = true;
			for (const io of idx) {
				if (io === ia || io === ib || io === ic) continue;
				if (inTriangle(ring[io], a, b, c)) {
					empty = false;
					break;
				}
			}
			if (!empty) {
				if (turn < fallbackArea) {
					fallbackArea = turn;
					fallback = k;
				}
				continue;
			}
			tris.push([a, b, c]);
			idx.splice(k, 1);
			clipped = true;
			break;
		}
		if (!clipped) {
			// Numerically stuck (touching edges in the survey). Clip the least harmful corner and go on.
			const k = fallback >= 0 ? fallback : 0;
			const a = ring[idx[(k + idx.length - 1) % idx.length]];
			const b = ring[idx[k]];
			const c = ring[idx[(k + 1) % idx.length]];
			if (Math.abs(cross(sub(b, a), sub(c, b))) > 1e-9) tris.push([a, b, c]);
			idx.splice(k, 1);
		}
	}
	if (idx.length === 3) {
		const [a, b, c] = idx.map((i) => ring[i]);
		if (Math.abs(cross(sub(b, a), sub(c, b))) > 1e-9) tris.push([a, b, c]);
	}
	return tris;
}

/**
 * If the ring is a rectangle to within `tolerance` metres, returns its centre, half sizes and the
 * unit vector along its first side. Most Manhattan lots are, and one box is far cheaper than wedges.
 */
export function asRectangle(ring, tolerance = 0.25) {
	if (ring.length !== 4) return null;
	const [a, b, c, d] = ring;
	const u = sub(b, a);
	const v = sub(d, a);
	const lu = len(u);
	const lv = len(v);
	if (lu < 0.5 || lv < 0.5) return null;
	if (Math.abs(dot(u, v)) / (lu * lv) > 0.035) return null; // more than about 2 degrees off square
	const expected = add(add(a, u), v);
	if (dist(expected, c) > tolerance) return null;
	const centre = mul(add(add(a, b), add(c, d)), 0.25);
	return { centre, halfU: lu / 2, halfV: lv / 2, axis: norm(u) };
}

/**
 * The smallest box, aligned to one of the ring's own sides, that holds the ring. Returned only if the
 * ring fills at least `minFill` of it and none of the box's corners is further than `maxGap` from the
 * ring: then the box can stand in for the ring. Returns the box as a four-point ring too.
 */
export function fitBox(ring, minFill, maxGap = Infinity) {
	if (ring.length < 3) return null;
	const area = Math.abs(signedArea(ring));
	let best = null;
	for (let i = 0; i < ring.length; i++) {
		const edge = sub(ring[(i + 1) % ring.length], ring[i]);
		if (len(edge) < 0.5) continue;
		const u = norm(edge);
		const v = [-u[1], u[0]];
		let minU = Infinity;
		let maxU = -Infinity;
		let minV = Infinity;
		let maxV = -Infinity;
		for (const p of ring) {
			const pu = dot(p, u);
			const pv = dot(p, v);
			if (pu < minU) minU = pu;
			if (pu > maxU) maxU = pu;
			if (pv < minV) minV = pv;
			if (pv > maxV) maxV = pv;
		}
		const boxArea = (maxU - minU) * (maxV - minV);
		if (!best || boxArea < best.boxArea) best = { boxArea, u, v, minU, maxU, minV, maxV };
	}
	if (!best || best.boxArea <= 0 || area / best.boxArea < minFill) return null;
	const at = (pu, pv) => add(mul(best.u, pu), mul(best.v, pv));
	const corners = [at(best.minU, best.minV), at(best.maxU, best.minV), at(best.maxU, best.maxV), at(best.minU, best.maxV)];
	if (maxGap < Infinity && corners.some((c) => distToRing(c, ring) > maxGap)) return null;
	return {
		centre: at((best.minU + best.maxU) / 2, (best.minV + best.maxV) / 2),
		halfU: (best.maxU - best.minU) / 2,
		halfV: (best.maxV - best.minV) / 2,
		axis: best.u,
		ring: corners,
	};
}

/** Inward (or outward, for negative distances) parallel offset of a ring by mitred corners. */
export function offsetRing(ringIn, distance) {
	const ring = cleanRing(ringIn);
	const n = ring.length;
	if (n < 3) return ring;
	const sign = signedArea(ring) > 0 ? 1 : -1;
	const out = [];
	for (let i = 0; i < n; i++) {
		const prev = ring[(i + n - 1) % n];
		const cur = ring[i];
		const next = ring[(i + 1) % n];
		const d1 = norm(sub(cur, prev));
		const d2 = norm(sub(next, cur));
		// For a clockwise-from-above ring (positive area) the interior lies to the left of travel in (x, z).
		const n1 = [-d1[1] * sign, d1[0] * sign];
		const n2 = [-d2[1] * sign, d2[0] * sign];
		const bis = norm(add(n1, n2));
		const cosHalf = Math.max(0.35, dot(bis, n1));
		out.push(add(cur, mul(bis, distance / cosHalf)));
	}
	return out;
}

/** The unit normal of edge i that points away from the ring's interior. */
export function outwardNormal(ring, i) {
	const a = ring[i];
	const b = ring[(i + 1) % ring.length];
	const t = norm(sub(b, a));
	const sign = signedArea(ring) > 0 ? 1 : -1;
	return [t[1] * sign, -t[0] * sign];
}

// ---------------------------------------------------------------------------------------------
// Roblox primitives. A part is { shape, pos:[x,y,z], right:[x,y,z], up:[x,y,z], size:[x,y,z] }.
// `right` and `up` are the part's local X and Y axes in world space; local Z is right x up.

const v3 = {
	sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
	add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
	mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
	dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
	cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
	unit: (a) => {
		const l = Math.hypot(a[0], a[1], a[2]) || 1;
		return [a[0] / l, a[1] / l, a[2] / l];
	},
};
export { v3 };

/**
 * A box standing on the ground plane: `axis` is the unit direction of its local X in (x, z),
 * `sizeX` runs along it, `sizeZ` across it, `y0..y1` is its vertical extent.
 */
export function boxPart(centreXZ, axis, sizeX, sizeZ, y0, y1) {
	return {
		shape: "Box",
		pos: [centreXZ[0], (y0 + y1) / 2, centreXZ[1]],
		right: [axis[0], 0, axis[1]],
		up: [0, 1, 0],
		size: [sizeX, y1 - y0, sizeZ],
	};
}

/**
 * Two WedgeParts that together fill the vertical prism over triangle (a, b, c) between y0 and y1.
 *
 * A WedgePart is a right triangle in its local YZ plane, extruded along X: full height on its +Z
 * face, tapering to nothing at -Z. Splitting a triangle at the foot of the altitude onto its
 * longest side gives two right triangles, each of which is exactly one wedge.
 */
export function prismWedges(a2, b2, c2, y0, y1, minSize = 0.02) {
	const y = (y0 + y1) / 2;
	let a = [a2[0], y, a2[1]];
	let b = [b2[0], y, b2[1]];
	let c = [c2[0], y, c2[1]];
	let ab = v3.sub(b, a);
	let ac = v3.sub(c, a);
	let bc = v3.sub(c, b);
	const abd = v3.dot(ab, ab);
	const acd = v3.dot(ac, ac);
	const bcd = v3.dot(bc, bc);
	// Put the longest side opposite `a`.
	if (abd > acd && abd > bcd) {
		[c, a] = [a, c];
	} else if (acd > bcd && acd > abd) {
		[a, b] = [b, a];
	}
	ab = v3.sub(b, a);
	ac = v3.sub(c, a);
	bc = v3.sub(c, b);
	const normal = v3.cross(ac, ab);
	if (Math.hypot(...normal) < 1e-9) return [];
	const right = v3.unit(normal);
	const up = v3.unit(v3.cross(bc, right));
	const back = v3.unit(bc);
	const height = Math.abs(v3.dot(ab, up));
	const thickness = y1 - y0;
	const out = [];
	const d1 = Math.abs(v3.dot(ab, back));
	if (height > minSize && d1 > minSize) {
		out.push({
			shape: "Wedge",
			pos: v3.mul(v3.add(a, b), 0.5),
			right,
			up,
			size: [thickness, height, d1],
		});
	}
	const d2 = Math.abs(v3.dot(ac, back));
	if (height > minSize && d2 > minSize) {
		out.push({
			shape: "Wedge",
			pos: v3.mul(v3.add(a, c), 0.5),
			right: v3.mul(right, -1),
			up,
			size: [thickness, height, d2],
		});
	}
	return out;
}

/**
 * Fills the prism over a ring with as few parts as it can: one box for a rectangle, wedges otherwise.
 * No part comes out longer than `maxSide` metres: Roblox will not take a part over 2048 studs, so a
 * triangle that is too long is halved until its pieces fit.
 */
export function prismParts(ring, y0, y1, maxSide = Infinity) {
	const clean = cleanRing(ring);
	const rect = asRectangle(clean);
	if (rect && rect.halfU * 2 <= maxSide && rect.halfV * 2 <= maxSide) {
		return [boxPart(rect.centre, rect.axis, rect.halfU * 2, rect.halfV * 2, y0, y1)];
	}
	const parts = [];
	const queue = triangulate(clean);
	while (queue.length) {
		const tri = queue.pop();
		const sides = [dist(tri[0], tri[1]), dist(tri[1], tri[2]), dist(tri[2], tri[0])];
		const longest = sides.indexOf(Math.max(...sides));
		if (sides[longest] > maxSide) {
			const p = tri[longest];
			const q = tri[(longest + 1) % 3];
			const r = tri[(longest + 2) % 3];
			const mid = lerp(p, q, 0.5);
			queue.push([p, mid, r], [mid, q, r]);
			continue;
		}
		parts.push(...prismWedges(tri[0], tri[1], tri[2], y0, y1));
	}
	return parts;
}

/** The eight (box) or six (wedge) corners of a part in world space. Used by tests and the preview. */
export function partCorners(part) {
	const back = v3.cross(part.right, part.up);
	const [sx, sy, sz] = part.size.map((s) => s / 2);
	const at = (x, y, z) =>
		v3.add(part.pos, v3.add(v3.mul(part.right, x), v3.add(v3.mul(part.up, y), v3.mul(back, z))));
	if (part.shape === "Wedge") {
		return [at(-sx, -sy, -sz), at(-sx, -sy, sz), at(-sx, sy, sz), at(sx, -sy, -sz), at(sx, -sy, sz), at(sx, sy, sz)];
	}
	return [
		at(-sx, -sy, -sz),
		at(sx, -sy, -sz),
		at(sx, -sy, sz),
		at(-sx, -sy, sz),
		at(-sx, sy, -sz),
		at(sx, sy, -sz),
		at(sx, sy, sz),
		at(-sx, sy, sz),
	];
}
