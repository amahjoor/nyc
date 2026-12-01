// Collects the parts the bake produces and writes them as one compact JSON file for pack.luau.
// Geometry stays in metres here; pack.luau multiplies by the stud scale in one place.

const round = (n) => Math.round(n * 10000) / 10000;

export class Emitter {
	constructor() {
		this.groups = new Map();
		this.looks = [];
		this.lookIndex = new Map();
		this.count = 0;
	}

	/**
	 * A look is everything about a part except where it is: colour, material and flags.
	 * { color:'#rrggbb', material:'Brick', collide?:bool, shadow?:bool, transparency?, reflectance?,
	 *   tags?:[string], name?:string }
	 */
	look(look) {
		const key = JSON.stringify(look);
		let index = this.lookIndex.get(key);
		if (index === undefined) {
			index = this.looks.length;
			this.looks.push(look);
			this.lookIndex.set(key, index);
		}
		return index;
	}

	/** Adds a part (from geom.mjs) to a group path such as "Buildings/b0123". `extra` carries children. */
	add(path, part, look, extra = null) {
		let group = this.groups.get(path);
		if (!group) {
			group = [];
			this.groups.set(path, group);
		}
		const shape = { Box: 0, Wedge: 1, Cylinder: 2, Ball: 3 }[part.shape];
		if (shape === undefined) throw new Error(`unknown shape ${part.shape}`);
		for (const s of part.size) {
			if (!(s > 0) || !Number.isFinite(s)) throw new Error(`bad size ${part.size} in ${path}`);
			if (s * 3.5 > 2040) throw new Error(`part in ${path} is ${s} m on a side, more than Roblox allows`);
		}
		const row = [shape, ...part.pos.map(round), ...part.right.map(round), ...part.up.map(round), ...part.size.map(round), this.look(look)];
		if (extra) row.push(extra);
		group.push(row);
		this.count++;
		return row;
	}

	addAll(path, parts, look) {
		for (const part of parts) this.add(path, part, look);
	}

	toJSON(meta) {
		return {
			...meta,
			looks: this.looks,
			groups: [...this.groups.entries()].map(([path, parts]) => ({ path, parts })),
		};
	}

	summary() {
		const byTop = new Map();
		for (const [path, parts] of this.groups) {
			const top = path.split("/")[0];
			byTop.set(top, (byTop.get(top) || 0) + parts.length);
		}
		return [...byTop.entries()].map(([k, v]) => `${k} ${v}`).join(", ");
	}
}

// ---------------------------------------------------------------------------------------------
// Colour helpers. The game's shader colours are linear; Roblox Color3 is sRGB.

export const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const rgbToHex = (rgb) =>
	"#" + rgb.map((c) => Math.max(0, Math.min(255, Math.round(c * 255))).toString(16).padStart(2, "0")).join("");
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** Scales a colour's brightness in linear light, the way the game's shaders multiply. */
export function shade(hex, factor) {
	return rgbToHex(hexToRgb(hex).map((c) => toSrgb(Math.min(1, toLinear(c) * factor))));
}

export function mix(hexA, hexB, t) {
	const a = hexToRgb(hexA).map(toLinear);
	const b = hexToRgb(hexB).map(toLinear);
	return rgbToHex(a.map((c, i) => toSrgb(c + (b[i] - c) * t)));
}

export const linearToHex = (rgb) => rgbToHex(rgb.map((c) => toSrgb(Math.max(0, Math.min(1, c)))));

/** A stable 0..1 number from any string. */
export function hash01(text) {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	h ^= h >>> 13;
	h = Math.imul(h, 0x5bd1e995);
	h ^= h >>> 15;
	return (h >>> 0) / 4294967296;
}

export const fract = (n) => n - Math.floor(n);
