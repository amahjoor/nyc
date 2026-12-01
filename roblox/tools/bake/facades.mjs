// Buildings: what each one is, what colour it is, and the relief that makes a plain prism read as
// a New York facade. The style, palette and flags come from the Steam game's own code
// (game/dist/facade.js), fed with the same lot and landmark records, so SoHo's cast-iron lofts,
// tenements and row houses stand where they do in the original.
//
// The Steam game paints windows in a shader. Roblox has no such thing for parts, so here a facade
// is built up: bands of glass a little proud of the wall, piers and belt courses standing proud of
// the glass, a cornice on top and a shop front at the foot. All of that is decoration only: it does
// not collide and does not cast shadows.

import * as g from "./geom.mjs";
import { shade, mix, hash01, fract, linearToHex } from "./emit.mjs";
import { chooseStyle, featureRandom, STYLES, FLAG, setLots, setLandmarks } from "../../../game/dist/facade.js";
import { createLots } from "../../../game/dist/lots.js";
import { createLandmarkBuildings } from "../../../game/dist/landmarks.js";
import { unpackPlace, placeName } from "../../../game/dist/places.js";

const MATERIALS = ["Brick", "Limestone", "Concrete", "Glass", "Plaster", "Sandstone", "WoodPlanks"];
const GLASS_STYLE = 3;

const SIGN_SCHEMES = {
	food: [["#7a1f1f", "#f6e7c8"], ["#1f2a44", "#f2d489"], ["#2f5d3a", "#f4f1e4"], ["#c8421f", "#fff4dc"]],
	cafe: [["#2b1d16", "#f1e3c8"], ["#3b4a3f", "#f3ead7"], ["#e9dfcd", "#2b1d16"]],
	dining: [["#191919", "#e8d9b0"], ["#40211f", "#f0e2c9"], ["#1d2b26", "#e3d6b5"]],
	bar: [["#14161c", "#e6b34a"], ["#2a1a2e", "#f0d9e6"], ["#1b2a1f", "#d8c27a"]],
	bodega: [["#f2c230", "#b1181e"], ["#d7262d", "#fff3c4"], ["#1c6b3a", "#ffe98a"]],
	market: [["#1c6b3a", "#ffffff"], ["#b1181e", "#ffffff"]],
	liquor: [["#3a0f1c", "#f1d9a0"], ["#1c1c22", "#d9b45a"]],
	shop: [["#1a3fa0", "#ffffff"], ["#111111", "#ffffff"], ["#f4f1ea", "#161616"], ["#2d2d2d", "#e7c66b"], ["#f4f1ea", "#7a1f1f"]],
	beauty: [["#b3266f", "#ffffff"], ["#f3dfe6", "#5a1d3b"]],
	barber: [["#1d2f6b", "#ffffff"], ["#a3161a", "#ffffff"]],
	auto: [["#f2b91c", "#161616"]],
	hotel: [["#16202c", "#d9c08a"]],
	public: [["#2f3a45", "#ffffff"]],
};
const SIGN_FONTS = ["GothamBold", "Oswald", "Merriweather", "Bodoni", "SourceSansBold", "GothamBlack"];
const BLANK_SIGNS = ["#1b1c1f", "#d8d4c8", "#2f3a45", "#5a2d26", "#22392c", "#3a3f58", "#c9c2ae"];
const NO_FRONT = new Set(["gas", "parking", "storage", "ferry", "tow", "newsstand", "fruitstand"]);

// Registered names arrive in capitals; the game's own fictional names are already written properly.
const titleCase = (text) =>
	text !== text.toUpperCase()
		? text
		: text
		.toLowerCase()
		.replace(/(^|[\s\-/&(.])([a-z])/g, (_, lead, ch) => lead + ch.toUpperCase())
		.replace(/\b(Nyc|Ny|Bbq|Usa|Ii|Iii|Dj|Tv)\b/g, (w) => w.toUpperCase())
		.replace(/'S\b/g, "'s");

export function buildFacades({ emit, buildings, blocks, DIST, readJson, readBuffer, CONFIG, log, inCore }) {
	setLots(createLots(readBuffer("lots.bin")));
	setLandmarks(createLandmarkBuildings(readBuffer("landmark-buildings.bin")));

	// --- spatial indexes -----------------------------------------------------------------------
	const CELL = 30;
	const grid = new Map();
	buildings.forEach((b, index) => {
		for (let gx = Math.floor(b.box.minX / CELL); gx <= Math.floor(b.box.maxX / CELL); gx++) {
			for (let gz = Math.floor(b.box.minZ / CELL); gz <= Math.floor(b.box.maxZ / CELL); gz++) {
				const k = `${gx},${gz}`;
				if (!grid.has(k)) grid.set(k, []);
				grid.get(k).push(index);
			}
		}
	});
	const buildingAt = (p, skip = -1) => {
		for (const index of grid.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`) || []) {
			if (index === skip) continue;
			const b = buildings[index];
			if (p[0] < b.box.minX || p[0] > b.box.maxX || p[1] < b.box.minZ || p[1] > b.box.maxZ) continue;
			if (b.outline.some((ring) => g.pointInRing(p, ring))) return index;
		}
		return -1;
	};
	const inBlockInterior = (p) => {
		for (const block of blocks) {
			if (p[0] < block.box.minX || p[0] > block.box.maxX || p[1] < block.box.minZ || p[1] > block.box.maxZ) continue;
			if (block.holes.some((hole) => g.pointInRing(p, hole))) return true;
		}
		return false;
	};

	// --- style -----------------------------------------------------------------------------------
	const tally = {};
	for (const b of buildings) {
		const [random, random2] = featureRandom(b.id);
		const chosen = chooseStyle({ height: b.height, area: b.area, x: b.centre[0], z: b.centre[1], random, random2 });
		b.style = STYLES[chosen.style];
		b.flags = chosen.flags;
		b.seed = Math.floor(random2 * 256) / 255;
		const [wall, trim, glass] = b.style.palettes[chosen.flags & FLAG.PALETTE];
		const glassy = b.style.material === GLASS_STYLE;
		b.colors = {
			wall: glassy ? shade(glass, 0.6) : shade(wall, 0.88 + 0.24 * fract(b.seed * 7.31)),
			trim,
			glass: shade(glass, 0.8),
			roof: "#5d605f",
		};
		b.material = glassy ? "Glass" : MATERIALS[b.style.material];
		if (b.core) tally[b.style.id] = (tally[b.style.id] || 0) + 1;
	}
	log("styles", JSON.stringify(tally));

	// --- massing -----------------------------------------------------------------------------------
	let index = 0;
	for (const b of buildings) {
		b.index = index++;
		b.path = b.core ? `Buildings/b${String(b.index).padStart(4, "0")}` : "Context";
		const glassy = b.style.material === GLASS_STYLE;
		const look = {
			color: b.colors.wall,
			material: glassy ? "SmoothPlastic" : b.material,
			name: b.core ? "Wall" : "Building",
			...(glassy ? { reflectance: 0.22 } : {}),
		};
		for (const region of b.regions) emit.addAll(b.path, g.prismParts(region.ring, 0, region.height), look);
	}

	// --- street walls ------------------------------------------------------------------------------
	const walls = [];
	buildings.forEach((b, bi) => {
		if (!b.core) return;
		b.walls = [];
		for (const region of b.regions) {
			const ring = region.ring;
			for (let i = 0; i < ring.length; i++) {
				const a = ring[i];
				const c = ring[(i + 1) % ring.length];
				const length = g.dist(a, c);
				if (length < 2.4) continue;
				const n = g.outwardNormal(ring, i);
				const mid = g.lerp(a, c, 0.5);
				const probe = g.add(mid, g.mul(n, 0.5));
				// A wall between two parts of one building, or against the neighbour, is not a facade.
				if (b.regions.some((other) => other !== region && g.pointInRing(probe, other.ring))) continue;
				if (buildingAt(g.add(mid, g.mul(n, 0.7)), bi) >= 0) continue;
				let street = false;
				for (const d of [2.5, 5, 8, 12]) {
					const p = g.add(mid, g.mul(n, d));
					if (buildingAt(p) >= 0) break;
					if (!inBlockInterior(p)) {
						street = true;
						break;
					}
				}
				if (!street) continue;
				const wall = { a, b: c, length, n, t: g.norm(g.sub(c, a)), height: region.height, building: b, tenants: [] };
				b.walls.push(wall);
				walls.push(wall);
			}
		}
	});
	log(`street walls ${walls.length}`);

	// --- tenants -----------------------------------------------------------------------------------
	const kinds = readJson("places-index.json").kinds;
	const records = [];
	for (const [folder, prefix] of [["places", ""], ["shops", "o"]]) {
		for (const cell of CONFIG.cells) {
			let rows;
			try {
				rows = readJson(`${folder}/${cell}.json`).places;
			} catch {
				continue;
			}
			rows.forEach((row, i) => {
				if (!inCore(row[0], row[1], 6)) return;
				const place = unpackPlace(row, `${prefix}${cell.replace("_", ",")}:${i}`, true);
				if (!place || NO_FRONT.has(place.kind)) return;
				records.push(place);
			});
		}
	}
	if (kinds.length < 100) log("warning: places-index kinds look short", kinds.length);
	const placed = [];
	const seenPlace = [];
	for (const place of records) {
		const name = placeName(place);
		if (seenPlace.some((o) => o.name === name && o.kind === place.kind && Math.hypot(o.x - place.x, o.z - place.z) < 15)) continue;
		seenPlace.push({ name, kind: place.kind, x: place.x, z: place.z });
		const p = [place.x, place.z];
		let bi = buildingAt(p);
		if (bi < 0 || !buildings[bi].core) {
			let best = 28;
			bi = -1;
			buildings.forEach((b, i) => {
				if (!b.core || !b.walls?.length) return;
				if (p[0] < b.box.minX - 28 || p[0] > b.box.maxX + 28 || p[1] < b.box.minZ - 28 || p[1] > b.box.maxZ + 28) return;
				const d = Math.min(...b.outline.map((ring) => g.distToRing(p, ring)));
				if (d < best) {
					best = d;
					bi = i;
				}
			});
		}
		if (bi < 0) continue;
		const b = buildings[bi];
		let bestWall = null;
		let bestD = Infinity;
		for (const wall of b.walls || []) {
			const d = g.distToSegment(p, wall.a, wall.b) - Math.min(0.4, wall.length * 0.01);
			if (d < bestD) {
				bestD = d;
				bestWall = wall;
			}
		}
		if (!bestWall) continue;
		bestWall.tenants.push({ place, name: titleCase(name), u: g.dot(g.sub(p, bestWall.a), bestWall.t), d: bestD });
	}
	for (const wall of walls) {
		const capacity = Math.max(1, Math.floor(wall.length / 5.5));
		wall.tenants.sort((x, y) => x.d - y.d);
		wall.tenants.length = Math.min(wall.tenants.length, capacity);
		wall.tenants.sort((x, y) => x.u - y.u);
	}

	// --- relief ------------------------------------------------------------------------------------
	const NOCOLLIDE = { collide: false, shadow: false };
	for (const wall of walls) {
		const b = wall.building;
		const S = b.style;
		const [ww, wh, sill, recessRaw] = S.window;
		const r = Math.max(0.1, recessRaw);
		const H = wall.height;
		const L = wall.length;
		const path = b.path;
		const key = `${b.id}/${Math.round(wall.a[0] * 10)}/${Math.round(wall.a[1] * 10)}`;

		/** A slab on the wall: u along it from `a`, y up, d outward from the wall plane. */
		const slab = (u0, u1, y0, y1, d0, d1, look, extra) => {
			u0 = Math.max(-0.2, u0);
			u1 = Math.min(L + 0.2, u1);
			if (u1 - u0 < 0.05 || y1 - y0 < 0.04 || d1 - d0 < 0.02) return null;
			const centre = g.add(g.add(wall.a, g.mul(wall.t, (u0 + u1) / 2)), g.mul(wall.n, (d0 + d1) / 2));
			return emit.add(path, g.boxPart(centre, wall.t, u1 - u0, d1 - d0, y0, y1), look, extra);
		};
		// Which local face of a slab looks out at the street: local Z is right x up = (-tz, 0, tx).
		const outFace = -wall.t[1] * wall.n[0] + wall.t[0] * wall.n[1] > 0 ? "Back" : "Front";

		const glassy = S.material === GLASS_STYLE;
		const wallLook = { color: b.colors.wall, material: glassy ? "SmoothPlastic" : b.material, name: "Pier", ...NOCOLLIDE };
		const trimLook = { color: b.colors.trim, material: glassy ? "Metal" : "Concrete", name: "Trim", ...NOCOLLIDE };
		const glassLook = { color: b.colors.glass, material: "SmoothPlastic", reflectance: 0.18, name: "Glazing", ...NOCOLLIDE };

		let ground = S.ground;
		if (ground > 0 && Math.round(H / 2.2) * 2.2 < 1.7 * ground) ground = 0;
		const wantsShop = (b.flags & FLAG.SHOP) !== 0 || wall.tenants.length > 0;
		if (ground === 0 && wantsShop && H >= 3.3) ground = Math.min(3.9, H - S.cornice - 0.1, Math.max(3.1, H * 0.42));
		const floors = [];
		for (let k = 0; k < 80; k++) {
			const y = ground + k * S.floor;
			if (H - y >= 0.78 * S.floor + S.cornice) floors.push(y);
			else break;
		}
		const bays = Math.max(1, Math.round(L / S.bay));
		const bw = L / bays;
		const m = ((1 - ww) * bw) / 2;
		const corniceBottom = Math.max(ground, H - S.cornice);

		if (glassy) {
			// Curtain wall: the prism is the glass. Spandrels mark the floors, mullions the bays.
			const spandrel = { color: mix(shade(b.colors.glass, 0.62), b.style.palettes[b.flags & FLAG.PALETTE][0], 0.35), material: "SmoothPlastic", name: "Spandrel", ...NOCOLLIDE };
			for (const y of floors) slab(0, L, y, y + (1 - wh) * S.floor, -0.04, 0.06, spandrel);
			const step = Math.max(1, Math.ceil(bays / 14));
			for (let i = step; i < bays; i += step) slab(i * bw - 0.06, i * bw + 0.06, ground, corniceBottom, -0.04, 0.14, trimLook);
			slab(0, L, corniceBottom, H, -0.04, 0.1, { ...trimLook, color: shade(b.colors.trim, 0.75) });
			if (ground > 0) slab(0, L, ground - 0.9, ground, -0.04, 0.16, trimLook);
			continue;
		}

		// Upper floors
		let lit = 0;
		floors.forEach((y, k) => {
			const y0 = y + sill * S.floor;
			const y1 = y + (sill + wh) * S.floor;
			slab(m, L - m, y0, y1, -0.04, 0.03, glassLook);
			if (S.belt > 0) slab(0, L, y + S.floor - S.belt, y + S.floor, -0.04, r + 0.07, trimLook);
			else slab(m - 0.08, L - m + 0.08, y0 - 0.11, y0, -0.04, r + 0.12, { ...trimLook, color: shade(b.colors.trim, 0.9) });
			// A few windows carry a drawn blind; after dark those are the lit rooms.
			for (let i = 0; i < bays && lit < 4; i++) {
				if (hash01(`${key}/${k}/${i}`) >= S.lit * 0.55) continue;
				lit++;
				const drop = 0.25 + 0.5 * hash01(`${key}/${k}/${i}/drop`);
				slab(i * bw + m + 0.05, (i + 1) * bw - m - 0.05, y1 - (y1 - y0) * drop, y1 - 0.03, -0.04, 0.055, {
					color: "#d9d3c4",
					material: "SmoothPlastic",
					name: "Blind",
					tags: [S.warm > 0.5 ? "LitWindowWarm" : "LitWindowCool"],
					...NOCOLLIDE,
				});
			}
		});
		if (floors.length && m >= 0.07) {
			const bottom = ground > 0 && wantsShop ? floors[0] : 0;
			for (let i = 1; i < bays; i++) slab(i * bw - m, i * bw + m, bottom, corniceBottom, -0.04, r, wallLook);
		}

		// Cornice, with a shadow line under it
		const reach = Math.max(0.22, 0.32 * S.cornice) + r;
		slab(-0.12, L + 0.12, corniceBottom, H, -0.04, reach, { ...trimLook, name: "Cornice" });
		if (S.cornice >= 0.5) slab(-0.06, L + 0.06, corniceBottom - 0.14, corniceBottom, -0.04, reach * 0.6, { ...trimLook, color: shade(b.colors.trim, 0.55), name: "Cornice" });

		// Street storey
		if (ground > 0 && wantsShop) {
			const procedural = (b.flags & FLAG.SHOP) !== 0 ? Math.max(1, Math.round(L / 7.5)) : 0;
			const shops = Math.max(1, Math.min(Math.max(wall.tenants.length, procedural), Math.max(1, Math.floor(L / 3.2))));
			const sw = L / shops;
			const surround = mix(shade(b.colors.wall, 0.55), "#454648", 0.6);
			slab(0, L, 0.955 * ground, ground, -0.04, r + 0.16, { ...trimLook, name: "ShopCornice" });
			for (let j = 0; j <= shops; j++) slab(j * sw - 0.3, j * sw + 0.3, 0, 0.955 * ground, -0.04, r + 0.06, { color: surround, material: "Concrete", name: "Pilaster", ...NOCOLLIDE });
			// Tenants take the slots nearest where they stand along the wall.
			const slots = new Array(shops).fill(null);
			for (const tenant of wall.tenants) {
				let slot = Math.max(0, Math.min(shops - 1, Math.floor(tenant.u / sw)));
				for (let step = 0; step < shops && slots[slot]; step++) slot = (slot + 1) % shops;
				if (!slots[slot]) slots[slot] = tenant;
			}
			for (let j = 0; j < shops; j++) {
				const u0 = j * sw + 0.3;
				const u1 = (j + 1) * sw - 0.3;
				if (u1 - u0 < 0.8) continue;
				const tenant = slots[j];
				const h = hash01(`${key}/shop/${j}`);
				slab(u0, u1, 0.13 * ground, 0.74 * ground, -0.04, 0.035, { color: "#6d8b95", material: "SmoothPlastic", reflectance: 0.22, name: "ShopGlass", ...NOCOLLIDE });
				const doorAt = u0 + (u1 - u0) * (sw > 5 ? 0.5 : h < 0.5 ? 0.24 : 0.76);
				const doorHalf = Math.min(0.62, (u1 - u0) * 0.3);
				slab(doorAt - doorHalf, doorAt + doorHalf, 0, Math.min(2.3, 0.72 * ground), -0.04, 0.075, { color: "#3f3a35", material: "Metal", name: "Door", ...NOCOLLIDE });
				let background = BLANK_SIGNS[Math.floor(h * BLANK_SIGNS.length)];
				let extra = null;
				if (tenant) {
					const schemes = SIGN_SCHEMES[tenant.place.group] || SIGN_SCHEMES.shop;
					const scheme = schemes[Math.floor(hash01(tenant.name) * schemes.length)];
					background = scheme[0];
					extra = { sign: { text: tenant.name, color: scheme[1], font: SIGN_FONTS[Math.floor(hash01(tenant.name + "f") * SIGN_FONTS.length)], face: outFace } };
					const door = g.add(wall.a, g.mul(wall.t, doorAt));
					tenant.door = door;
					tenant.wall = wall;
				}
				slab(u0, u1, 0.77 * ground, 0.95 * ground, -0.04, 0.14, { color: background, material: "SmoothPlastic", name: "Sign", tags: tenant ? ["ShopSign"] : undefined, ...NOCOLLIDE }, extra);
			}
		} else if (ground > 0) {
			slab(m, L - m, 0.34 * ground, 0.8 * ground, -0.04, 0.03, glassLook);
			if (S.cornice >= 0.5) slab(0, L, ground - 0.2, ground, -0.04, r + 0.05, trimLook);
			const bay = Math.floor(bays / 2);
			slab((bay + 0.22) * bw, (bay + 0.78) * bw, 0, 0.72 * ground, -0.04, r + 0.02, { color: "#3f3a35", material: "Metal", name: "Door", ...NOCOLLIDE });
		}

		// Fire escape: a landing at every floor, a rail in front of it and the stair between.
		if ((b.flags & FLAG.ESCAPE) !== 0 && L > 4.5 && H > 9 && floors.length >= 2) {
			const iron = { color: "#434343", material: "Metal", name: "FireEscape", ...NOCOLLIDE };
			const span = Math.min(2, bays) * bw * 0.94;
			const starts = L > 26 ? [L * 0.25 - span / 2, L * 0.75 - span / 2] : [(L - span) / 2];
			for (const u0 of starts) {
				const landings = floors.map((y) => y + (sill - 0.09) * S.floor).filter((y) => y < H - S.cornice - 0.5 && y > 2.8);
				landings.forEach((y, k) => {
					// One see-through cage stands for the landing and its railings.
					slab(u0, u0 + span, y - 0.06, y + 0.95, 0.02, 1.05, { ...iron, transparency: 0.55, name: "Landing" });
					const next = landings[k + 1];
					if (next === undefined) return;
					const from = k % 2 === 0 ? u0 + span * 0.14 : u0 + span * 0.86;
					const to = k % 2 === 0 ? u0 + span * 0.86 : u0 + span * 0.14;
					const du = to - from;
					const dy = next - y;
					const run = Math.hypot(du, dy);
					const along = [wall.t[0] * (du / run), dy / run, wall.t[1] * (du / run)];
					const across = [-wall.t[0] * (dy / run), du / run, -wall.t[1] * (dy / run)];
					const mid = g.add(g.add(wall.a, g.mul(wall.t, (from + to) / 2)), g.mul(wall.n, 0.55));
					emit.add(path, { shape: "Box", pos: [mid[0], (y + next) / 2, mid[1]], right: along, up: across, size: [run, 0.07, 0.6] }, iron);
				});
			}
		}
	}

	// --- water tanks ---------------------------------------------------------------------------------
	let tanks = 0;
	{
		const view = new DataView(readBuffer("roof-tanks.bin"));
		for (let offset = 0; offset + 14 <= view.byteLength; offset += 14) {
			const x = view.getInt32(offset, true) / 100;
			const z = view.getInt32(offset + 4, true) / 100;
			if (!inCore(x, z)) continue;
			const radius = view.getUint16(offset + 8, true) / 100;
			const base = view.getInt16(offset + 10, true) / 10;
			const height = view.getUint16(offset + 12, true) / 100;
			const bi = buildingAt([x, z]);
			if (bi < 0 || !buildings[bi].core) continue;
			const b = buildings[bi];
			const region = b.regions.filter((rg) => g.pointInRing([x, z], rg.ring)).sort((p, q) => q.height - p.height)[0];
			if (!region || region.height < 6) continue;
			let gap = base - (b.baseElevation + region.height);
			if (gap < -3 || gap > 9) gap = 2.2;
			gap = Math.max(0.6, gap);
			const y0 = region.height + gap;
			const upright = (cy, h, rad) => ({ shape: "Cylinder", pos: [x, cy, z], right: [0, 1, 0], up: [1, 0, 0], size: [h, rad * 2, rad * 2] });
			emit.add(b.path, upright(y0 + height / 2, height, radius), { color: "#88705a", material: "WoodPlanks", name: "WaterTank", collide: false });
			emit.add(b.path, upright(y0 + height + 0.14, 0.28, radius * 1.085), { color: "#666963", material: "Metal", name: "WaterTank", collide: false });
			const yaw = 0.31 * x + 0.17 * z;
			const axis = [Math.cos(yaw), Math.sin(yaw)];
			const side = [-axis[1], axis[0]];
			for (const [sa, sb] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
				const foot = g.add([x, z], g.add(g.mul(axis, sa * radius * 0.62), g.mul(side, sb * radius * 0.62)));
				emit.add(b.path, g.boxPart(foot, axis, 0.14, 0.14, region.height, y0), { color: "#474446", material: "Metal", name: "WaterTank", collide: false, shadow: false });
			}
			tanks++;
		}
	}
	log(`water tanks ${tanks}`);

	// --- sidewalk sheds --------------------------------------------------------------------------------
	// Construction sheds stand where the city has issued a permit for one (sheds.json): a deck over the
	// sidewalk on posts, with a green parapet, along every street wall of that building (sheds.js).
	let sheds = 0;
	try {
		const list = readJson("sheds.json").sheds || [];
		const done = new Set();
		for (const [x, z] of list) {
			if (!inCore(x, z)) continue;
			let bi = buildingAt([x, z]);
			if (bi < 0) {
				let best = 15;
				buildings.forEach((b, i) => {
					if (!b.core || !b.walls?.length) return;
					if (x < b.box.minX - 15 || x > b.box.maxX + 15 || z < b.box.minZ - 15 || z > b.box.maxZ + 15) return;
					const d = Math.min(...b.outline.map((ring) => g.distToRing([x, z], ring)));
					if (d < best) {
						best = d;
						bi = i;
					}
				});
			}
			if (bi < 0 || done.has(bi) || !buildings[bi].core) continue;
			done.add(bi);
			const b = buildings[bi];
			for (const wall of b.walls || []) {
				if (wall.length < 3 || wall.height < 6) continue;
				const base = CONFIG.sidewalkHeight;
				const at = (u, d) => g.add(g.add(wall.a, g.mul(wall.t, u)), g.mul(wall.n, d));
				const shed = (name, color, material) => ({ color, material, name, collide: false, shadow: name === "ShedDeck" });
				emit.add(b.path, g.boxPart(at(wall.length / 2, 1.15), wall.t, wall.length, 2.3, base + 2.6, base + 2.72), shed("ShedDeck", "#8a7a5c", "WoodPlanks"));
				emit.add(b.path, g.boxPart(at(wall.length / 2, 2.27), wall.t, wall.length, 0.06, base + 2.72, base + 3.87), shed("ShedParapet", "#1d4a34", "SmoothPlastic"));
				const bays = Math.max(1, Math.round(wall.length / 2.4));
				for (let i = 0; i <= bays; i++) {
					const u = Math.min(wall.length - 0.05, Math.max(0.05, (i * wall.length) / bays));
					emit.add(b.path, g.boxPart(at(u, 2.2), wall.t, 0.07, 0.07, base, base + 2.6), shed("ShedPost", "#8b9094", "Metal"));
				}
				sheds++;
			}
		}
	} catch {
		sheds = 0;
	}
	log(`sidewalk sheds on ${sheds} walls`);

	// --- places for the game ---------------------------------------------------------------------------
	const places = [];
	for (const wall of walls) {
		for (const tenant of wall.tenants) {
			if (!tenant.door) continue;
			const out = g.add(tenant.door, g.mul(wall.n, 1.8));
			places.push({
				name: tenant.name,
				kind: tenant.place.kind,
				group: tenant.place.group,
				x: Math.round(out[0] * 100) / 100,
				z: Math.round(out[1] * 100) / 100,
				nx: Math.round(wall.n[0] * 1000) / 1000,
				nz: Math.round(wall.n[1] * 1000) / 1000,
			});
		}
	}
	log(`places with a shop front ${places.length} of ${records.length} records`);
	return { places, walls };
}
