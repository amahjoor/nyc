// Checks the baked map (build/map.json and build/data.json) against the limits Roblox sets and the
// shape the game expects. Skipped until the bake has been run.   node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const mapPath = new URL("../build/map.json", import.meta.url);
const dataPath = new URL("../build/data.json", import.meta.url);
const baked = fs.existsSync(mapPath) && fs.existsSync(dataPath);

test("the baked map fits within what Roblox allows", { skip: !baked }, () => {
	const map = JSON.parse(fs.readFileSync(mapPath, "utf8"));
	const scale = map.studsPerMeter;
	let parts = 0;
	for (const group of map.groups) {
		for (const row of group.parts) {
			parts++;
			for (let i = 1; i <= 12; i++) assert.ok(Number.isFinite(row[i]), `a part in ${group.path} has a number that is not finite`);
			for (let i = 10; i <= 12; i++) {
				assert.ok(row[i] * scale >= 0.001, `a part in ${group.path} is thinner than Roblox's smallest part`);
				assert.ok(row[i] * scale <= 2048, `a part in ${group.path} is larger than Roblox's largest part`);
			}
			// The two axes given must be unit length and square to each other, or the part is skewed.
			const right = row.slice(4, 7);
			const up = row.slice(7, 10);
			assert.ok(Math.abs(Math.hypot(...right) - 1) < 1e-3 && Math.abs(Math.hypot(...up) - 1) < 1e-3);
			assert.ok(Math.abs(right[0] * up[0] + right[1] * up[1] + right[2] * up[2]) < 1e-3);
			assert.ok(map.looks[row[13]], "a part points at a look that does not exist");
		}
	}
	assert.ok(parts > 20000 && parts < 60000, `${parts} parts: expected a few tens of thousands`);
});

test("the street network is whole", { skip: !baked }, () => {
	const { roads, places, streets } = JSON.parse(fs.readFileSync(dataPath, "utf8"));
	assert.ok(roads.edges.length > 50 && roads.junctions.length === 32, "SoHo has 32 signalled junctions");
	for (const edge of roads.edges) {
		assert.ok(roads.nodes[edge.a] && roads.nodes[edge.b], "an edge ends at a node that does not exist");
		assert.ok(edge.fwd.length >= 1, `${edge.name} has no lane`);
		assert.equal(edge.bwd.length > 0, !edge.oneway, `${edge.name}: only two-way streets have lanes back`);
		for (const lane of edge.fwd) {
			assert.ok(lane < edge.hr && lane > -edge.hl, `${edge.name} has a lane outside its kerbs`);
		}
	}
	for (const junction of roads.junctions) {
		const sum = 2 * junction.lead + junction.green0 + junction.green1 + 10;
		assert.equal(sum, junction.cycle, "a signal plan's phases do not add up to its cycle");
		assert.ok(junction.arms.some((arm) => arm.group === 0) && junction.arms.some((arm) => arm.group === 1));
	}
	for (const crossing of roads.crossings) {
		for (const end of [crossing.a, crossing.b]) {
			assert.ok(roads.loops[end[0]]?.[end[1]], "a crossing ends off its walking loop");
		}
	}
	assert.ok(places.length > 250, "most SoHo shop fronts should have been placed");
	assert.ok(places.every((place) => typeof place.name === "string" && place.name.length > 0), "every shop front has a name");
	assert.ok(Number.isFinite(streets.spawn.x) && Number.isFinite(streets.spawn.z));
});

const islandPath = new URL("../build/island/data.json", import.meta.url);
test("the island's street network is whole", { skip: !fs.existsSync(islandPath) }, () => {
	const { roads } = JSON.parse(fs.readFileSync(islandPath, "utf8"));
	assert.ok(roads.edges.length > 8000, "Manhattan has thousands of at-grade street segments");
	let joined = 0;
	for (const node of roads.nodes) if (node.soho !== undefined) joined++;
	assert.ok(joined >= 25, `only ${joined} of SoHo's street ends were joined to the island`);
	for (const edge of roads.edges) {
		assert.ok(roads.nodes[edge.a] && roads.nodes[edge.b], "an edge ends at a node that does not exist");
		assert.ok(edge.len > 0 && edge.fwd.length >= 1);
		assert.equal(edge.bwd.length > 0, !edge.oneway);
		assert.ok(!/\s\s/.test(edge.name), `street name has doubled spaces: ${edge.name}`);
		for (const lane of edge.fwd) assert.ok(lane < edge.hr && lane > -edge.hl, `${edge.name} has a lane outside its kerbs`);
	}
	for (const junction of roads.junctions) {
		assert.equal(2 * junction.lead + junction.green0 + junction.green1 + 10, junction.cycle);
	}
});
