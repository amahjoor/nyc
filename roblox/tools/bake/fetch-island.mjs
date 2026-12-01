// Downloads what the island bake needs that the repository does not bundle, from NYC Open Data:
//   building footprints with roof heights (dataset 5zhs-2jue) for Manhattan (BINs beginning with 1)
//   right-of-way sidewalk outlines (dataset 52n9-sdep, the 2022 planimetrics the Steam game also reads)
//   park outlines (dataset enfh-gkve)
// Both are public, need no key, and are cached in build/island so they are fetched once.
//   node tools/bake/fetch-island.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../build/island");
fs.mkdirSync(OUT, { recursive: true });
const BASE = "https://data.cityofnewyork.us/resource";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function page(dataset, params) {
	const url = `${BASE}/${dataset}.json?${new URLSearchParams(params)}`;
	for (let attempt = 0; ; attempt++) {
		try {
			const response = await fetch(url, { signal: AbortSignal.timeout(180000) });
			if (response.ok) return await response.json();
			if (attempt >= 4) throw new Error(`${dataset}: HTTP ${response.status}`);
		} catch (error) {
			if (attempt >= 4) throw error;
		}
		await sleep(4000 * (attempt + 1));
	}
}

async function all(name, dataset, params, size) {
	const file = path.join(OUT, `${name}.json`);
	if (fs.existsSync(file)) {
		console.log(`${name}: already have ${JSON.parse(fs.readFileSync(file, "utf8")).length} rows`);
		return;
	}
	const rows = [];
	for (let offset = 0; ; offset += size) {
		const batch = await page(dataset, { ...params, $limit: String(size), $offset: String(offset) });
		rows.push(...batch);
		console.log(`${name}: ${rows.length} rows`);
		if (batch.length < size) break;
		await sleep(500);
	}
	fs.writeFileSync(file, JSON.stringify(rows));
}

await all(
	"buildings",
	"5zhs-2jue",
	{
		$select: "the_geom,bin,doitt_id,height_roof,ground_elevation,construction_year",
		$where: "bin >= '1000000' and bin < '2000000'",
		$order: "bin",
	},
	5000,
);
// Manhattan's bounding box; the bake keeps what lies on the island.
const box = "POLYGON((-74.03 40.69,-73.90 40.69,-73.90 40.89,-74.03 40.89,-74.03 40.69))";
await all(
	"sidewalks",
	"52n9-sdep",
	{ $select: ":id AS row_id,the_geom,sub_code,status", $where: `intersects(the_geom,'${box}')`, $order: ":id" },
	2000,
);
// Parks, so Central Park and the rest are green and not bare ground (Parks Properties, enfh-gkve).
await all("parks", "enfh-gkve", { $select: "multipolygon AS the_geom,name311,typecategory,acres", $where: "borough='M'", $order: ":id" }, 200);
