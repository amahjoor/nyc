// A small software renderer, so the baked map can be looked at without Roblox Studio.
// It draws the same boxes, wedges and cylinders that pack.luau turns into parts, from the same
// numbers, with a z-buffer and flat shading, and writes a PNG.

import zlib from "node:zlib";
import fs from "node:fs";
import { v3 } from "./geom.mjs";
import { hexToRgb } from "./emit.mjs";

function crc32(buf) {
	let c;
	let crc = 0xffffffff;
	for (let n = 0; n < buf.length; n++) {
		c = (crc ^ buf[n]) & 0xff;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		crc = (crc >>> 8) ^ c;
	}
	return (crc ^ 0xffffffff) >>> 0;
}

export function writePng(path, width, height, rgb) {
	const raw = Buffer.alloc((width * 3 + 1) * height);
	for (let y = 0; y < height; y++) {
		raw[y * (width * 3 + 1)] = 0;
		rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
	}
	const chunk = (type, data) => {
		const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
		const out = Buffer.alloc(body.length + 8);
		out.writeUInt32BE(data.length, 0);
		body.copy(out, 4);
		out.writeUInt32BE(crc32(body), body.length + 4);
		return out;
	};
	const head = Buffer.alloc(13);
	head.writeUInt32BE(width, 0);
	head.writeUInt32BE(height, 4);
	head[8] = 8;
	head[9] = 2;
	fs.writeFileSync(
		path,
		Buffer.concat([
			Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
			chunk("IHDR", head),
			chunk("IDAT", zlib.deflateSync(raw, { level: 6 })),
			chunk("IEND", Buffer.alloc(0)),
		]),
	);
}

/** Triangles of a baked part row [shape, pos3, right3, up3, size3, look]. */
function partTriangles(row) {
	const shape = row[0];
	const pos = row.slice(1, 4);
	const right = row.slice(4, 7);
	const up = row.slice(7, 10);
	const back = v3.cross(right, up);
	const [sx, sy, sz] = [row[10] / 2, row[11] / 2, row[12] / 2];
	const at = (x, y, z) => v3.add(pos, v3.add(v3.mul(right, x), v3.add(v3.mul(up, y), v3.mul(back, z))));
	const quad = (a, b, c, d) => [
		[a, b, c],
		[a, c, d],
	];
	if (shape === 1) {
		const f0 = at(-sx, -sy, -sz);
		const b0 = at(-sx, -sy, sz);
		const t0 = at(-sx, sy, sz);
		const f1 = at(sx, -sy, -sz);
		const b1 = at(sx, -sy, sz);
		const t1 = at(sx, sy, sz);
		return [[f0, b0, t0], [f1, t1, b1], ...quad(f0, f1, b1, b0), ...quad(b0, b1, t1, t0), ...quad(f0, t0, t1, f1)];
	}
	if (shape === 2) {
		// A Roblox cylinder lies along its local X.
		const tris = [];
		const n = 10;
		for (let i = 0; i < n; i++) {
			const a0 = (i / n) * Math.PI * 2;
			const a1 = ((i + 1) / n) * Math.PI * 2;
			const p = (x, a) => at(x, Math.cos(a) * sy, Math.sin(a) * sz);
			tris.push(...quad(p(-sx, a0), p(sx, a0), p(sx, a1), p(-sx, a1)));
			tris.push([at(sx, 0, 0), p(sx, a0), p(sx, a1)]);
			tris.push([at(-sx, 0, 0), p(-sx, a1), p(-sx, a0)]);
		}
		return tris;
	}
	const c = [
		at(-sx, -sy, -sz),
		at(sx, -sy, -sz),
		at(sx, -sy, sz),
		at(-sx, -sy, sz),
		at(-sx, sy, -sz),
		at(sx, sy, -sz),
		at(sx, sy, sz),
		at(-sx, sy, sz),
	];
	return [
		...quad(c[0], c[1], c[2], c[3]),
		...quad(c[4], c[7], c[6], c[5]),
		...quad(c[0], c[4], c[5], c[1]),
		...quad(c[1], c[5], c[6], c[2]),
		...quad(c[2], c[6], c[7], c[3]),
		...quad(c[3], c[7], c[4], c[0]),
	];
}

/**
 * @param baked the object written by Emitter.toJSON
 * @param view { eye:[x,y,z], target:[x,y,z], fov (degrees) | ortho (metres across), width, height, sky, filter?(path) }
 */
export function render(baked, path, view) {
	const { width = 1600, height = 1000 } = view;
	const color = Buffer.alloc(width * height * 3);
	const depth = new Float32Array(width * height).fill(Infinity);
	const sky = hexToRgb(view.sky || "#9fc4e8");
	for (let i = 0; i < width * height; i++) {
		const t = Math.floor(i / width) / height;
		color[i * 3] = (sky[0] * (1 - t * 0.25) + 0.25 * t) * 255;
		color[i * 3 + 1] = (sky[1] * (1 - t * 0.2) + 0.2 * t) * 255;
		color[i * 3 + 2] = (sky[2] * (1 - t * 0.1) + 0.1 * t) * 255;
	}
	const forward = v3.unit(v3.sub(view.target, view.eye));
	let side = v3.unit(v3.cross(forward, [0, 1, 0]));
	if (!Number.isFinite(side[0]) || Math.hypot(...side) < 0.5) side = [1, 0, 0];
	const upv = v3.cross(side, forward);
	const focal = view.ortho ? 0 : height / 2 / Math.tan(((view.fov || 55) * Math.PI) / 360);
	const scale = view.ortho ? height / view.ortho : 0;
	const light = v3.unit(view.light || [0.45, 0.8, 0.35]);
	const near = 0.5;

	const project = (p) => {
		const d = v3.sub(p, view.eye);
		const x = v3.dot(d, side);
		const y = v3.dot(d, upv);
		const z = v3.dot(d, forward);
		if (view.ortho) return [width / 2 + x * scale, height / 2 - y * scale, z];
		return [width / 2 + (x / z) * focal, height / 2 - (y / z) * focal, z];
	};

	let drawn = 0;
	for (const group of baked.groups) {
		if (view.filter && !view.filter(group.path)) continue;
		for (const row of group.parts) {
			const look = baked.looks[row[13]];
			if (look.transparency >= 0.95) continue;
			const base = hexToRgb(look.color || "#888888");
			const glow = look.material === "Neon" ? 1.6 : 1;
			const queue = partTriangles(row);
			for (let qi = 0; qi < queue.length; qi++) {
				const tri = queue[qi];
				const normal = v3.unit(v3.cross(v3.sub(tri[1], tri[0]), v3.sub(tri[2], tri[0])));
				if (!view.ortho) {
					// Clip against the near plane so the ground under the camera is drawn.
					const zs = tri.map((p) => v3.dot(v3.sub(p, view.eye), forward));
					// The slack stops a triangle that was just clipped to the plane from being clipped again.
					const cut = near - 1e-4;
					if (zs[0] < cut && zs[1] < cut && zs[2] < cut) continue;
					if (zs[0] < cut || zs[1] < cut || zs[2] < cut) {
						const poly = [];
						for (let i = 0; i < 3; i++) {
							const j = (i + 1) % 3;
							if (zs[i] >= near) poly.push(tri[i]);
							if (zs[i] >= near !== zs[j] >= near) {
								const t = (near - zs[i]) / (zs[j] - zs[i]);
								poly.push(v3.add(tri[i], v3.mul(v3.sub(tri[j], tri[i]), t)));
							}
						}
						for (let i = 1; i + 1 < poly.length; i++) queue.push([poly[0], poly[i], poly[i + 1]]);
						continue;
					}
				}
				const lit = Math.min(1.25, (0.42 + 0.68 * Math.abs(v3.dot(normal, light)) * (v3.dot(normal, light) > 0 ? 1 : 0.35)) * glow);
				const [a, b, c] = tri.map(project);
				const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
				const maxX = Math.min(width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
				const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
				const maxY = Math.min(height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
				if (minX > maxX || minY > maxY) continue;
				const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
				if (Math.abs(area) < 1e-9) continue;
				drawn++;
				for (let y = minY; y <= maxY; y++) {
					for (let x = minX; x <= maxX; x++) {
						const px = x + 0.5;
						const py = y + 0.5;
						const w0 = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
						const w1 = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
						const w2 = 1 - w0 - w1;
						if (w0 < 0 || w1 < 0 || w2 < 0) continue;
						const z = view.ortho ? w0 * a[2] + w1 * b[2] + w2 * c[2] : 1 / (w0 / a[2] + w1 / b[2] + w2 / c[2]);
						const i = y * width + x;
						if (z >= depth[i]) continue;
						depth[i] = z;
						const fog = view.ortho ? 0 : Math.min(0.55, z / (view.fogDistance || 1400));
						color[i * 3] = Math.min(255, (base[0] * lit * (1 - fog) + sky[0] * fog) * 255);
						color[i * 3 + 1] = Math.min(255, (base[1] * lit * (1 - fog) + sky[1] * fog) * 255);
						color[i * 3 + 2] = Math.min(255, (base[2] * lit * (1 - fog) + sky[2] * fog) * 255);
					}
				}
			}
		}
	}
	writePng(path, width, height, color);
	return drawn;
}
