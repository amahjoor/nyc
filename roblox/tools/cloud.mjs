// Talks to Roblox Open Cloud with the key in roblox/.env.
//
//   node tools/cloud.mjs check                     read the experience and place (changes nothing)
//   node tools/cloud.mjs publish build/X.rbxl      publish a place file as the live version
//   node tools/cloud.mjs save build/X.rbxl         save it as a new version without publishing
//   node tools/cloud.mjs run tests/cloud/x.luau    run a Luau script on Roblox's servers against the place
//   node tools/cloud.mjs image art.png "Name"      upload an image; prints its asset id
//   node tools/cloud.mjs icon <assetId>            make an uploaded image the experience's icon
//   node tools/cloud.mjs thumbnails <assetId>...   make uploaded images its page thumbnails, in order
//   node tools/cloud.mjs describe "Name" text.txt  set the name and description on the experience page
//   node tools/cloud.mjs run x.luau --version 23   the same, against a saved version that is not live
//
// The key is never printed.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = {};
for (const line of fs.readFileSync(path.join(ROOT, ".env"), "utf8").split("\n")) {
	const match = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(line);
	if (match) env[match[1]] = match[2].replace(/^["']|["']$/g, "");
}
const KEY = env.ROBLOX_API_KEY;
const PLACE = env.ROBLOX_PLACE_ID;
if (!KEY || !PLACE) {
	console.error("roblox/.env needs ROBLOX_API_KEY and ROBLOX_PLACE_ID");
	process.exit(2);
}
const API = "https://apis.roblox.com";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function call(method, url, { body, form, raw } = {}) {
	const headers = { "x-api-key": KEY };
	let payload;
	if (form) payload = form;
	else if (body !== undefined) {
		headers["content-type"] = "application/json";
		payload = JSON.stringify(body);
	}
	for (let attempt = 0; ; attempt++) {
		const response = await fetch(url.startsWith("http") ? url : API + url, { method, headers, body: payload });
		if ((response.status === 429 || response.status >= 500) && attempt < 5) {
			await sleep(1500 * (attempt + 1));
			continue;
		}
		const text = await response.text();
		if (raw) return { status: response.status, text };
		let json;
		try {
			json = text ? JSON.parse(text) : {};
		} catch {
			json = { raw: text };
		}
		if (!response.ok) {
			const error = new Error(`${method} ${url.replace(API, "")} -> ${response.status}: ${text.slice(0, 600)}`);
			error.status = response.status;
			error.body = json;
			throw error;
		}
		return json;
	}
}

let universeCache = env.ROBLOX_UNIVERSE_ID || null;
export async function universe() {
	if (!universeCache) {
		const response = await fetch(`${API}/universes/v1/places/${PLACE}/universe`);
		universeCache = String((await response.json()).universeId);
	}
	return universeCache;
}

export async function check() {
	const u = await universe();
	const info = await call("GET", `/cloud/v2/universes/${u}`);
	const place = await call("GET", `/cloud/v2/universes/${u}/places/${PLACE}`);
	return { universe: u, place: PLACE, name: info.displayName, visibility: info.visibility, placeName: place.displayName };
}

export async function publish(file, published = true) {
	const bytes = fs.readFileSync(file);
	const xml = file.endsWith(".rbxlx");
	const form = new FormData();
	form.append("request", JSON.stringify({ assetId: Number(PLACE), assetType: "Place", published }));
	form.append("fileContent", new Blob([bytes], { type: xml ? "application/xml" : "application/octet-stream" }), path.basename(file));
	const started = await call("PATCH", `/assets/v1/assets/${PLACE}`, { form });
	const operation = started.path || (started.operationId ? `operations/${started.operationId}` : null);
	if (!operation) return started;
	for (let i = 0; i < 90; i++) {
		const state = await call("GET", `/assets/v1/${operation}`);
		if (state.done) {
			if (state.error) throw new Error(`publish failed: ${JSON.stringify(state.error)}`);
			return state.response || state;
		}
		await sleep(2000);
	}
	throw new Error("publish did not finish within three minutes");
}

/** Runs a script on Roblox's servers in a copy of the place. Returns { state, results, error, logs }. */
export async function run(script, { timeoutSeconds = 240, version = null } = {}) {
	const u = await universe();
	const base = version ? `/cloud/v2/universes/${u}/places/${PLACE}/versions/${version}` : `/cloud/v2/universes/${u}/places/${PLACE}`;
	const task = await call("POST", `${base}/luau-execution-session-tasks`, { body: { script, timeout: `${timeoutSeconds}s` } });
	let state = task;
	const deadline = Date.now() + (timeoutSeconds + 60) * 1000;
	while (state.state !== "COMPLETE" && state.state !== "FAILED" && state.state !== "CANCELLED") {
		if (Date.now() > deadline) throw new Error("task did not finish in time");
		await sleep(2500);
		state = await call("GET", `/cloud/v2/${task.path}`);
	}
	const logs = [];
	let token = "";
	for (let page = 0; page < 40; page++) {
		const batch = await call("GET", `/cloud/v2/${task.path}/logs?maxPageSize=1000${token ? `&pageToken=${encodeURIComponent(token)}` : ""}`);
		for (const entry of batch.luauExecutionSessionTaskLogs || []) logs.push(...(entry.messages || []));
		token = batch.nextPageToken || "";
		if (!token) break;
	}
	return { path: task.path, state: state.state, results: state.output?.results, error: state.error, logs };
}

/** Uploads a PNG or JPEG as an image asset owned by the experience's owner. Returns its asset id. */
export async function uploadImage(file, displayName) {
	const u = await universe();
	const owner = (await call("GET", `/cloud/v2/universes/${u}`)).user;
	if (!owner) throw new Error("this experience is owned by a group; image upload here expects a user");
	const form = new FormData();
	form.append(
		"request",
		JSON.stringify({
			assetType: "Image",
			displayName,
			description: "Artwork for the experience page",
			creationContext: { creator: { userId: owner.replace("users/", "") }, assetPrivacy: "OpenUse" },
		}),
	);
	const type = file.endsWith(".png") ? "image/png" : "image/jpeg";
	form.append("fileContent", new Blob([fs.readFileSync(file)], { type }), path.basename(file));
	const started = await call("POST", "/assets/v1/assets", { form });
	const operation = started.path || `operations/${started.operationId}`;
	for (let i = 0; i < 60; i++) {
		const state = await call("GET", `/assets/v1/${operation}`);
		if (state.done) {
			if (state.error) throw new Error(`upload failed: ${JSON.stringify(state.error)}`);
			return { assetId: state.response.assetId, moderation: state.response.moderationResult?.moderationState };
		}
		await sleep(2000);
	}
	throw new Error("the upload did not finish within two minutes");
}

/** Sets the place's icon, or its detail-page thumbnails, to image assets already uploaded. */
export async function setArtwork(field, assetIds) {
	const form = new FormData();
	const request = { assetId: String(PLACE) };
	if (field === "icon") request.icon = `assets/${assetIds[0]}`;
	else request.previews = assetIds.map((id) => ({ asset: `assets/${id}`, altText: "Concrete Jungle" }));
	form.append("request", JSON.stringify(request));
	return call("PATCH", `/assets/v1/assets/${PLACE}?updateMask=${field}`, { form });
}

/** Sets the place's name and description, which are what the experience page shows. */
export async function describe(displayName, description) {
	const u = await universe();
	return call("PATCH", `/cloud/v2/universes/${u}/places/${PLACE}?updateMask=displayName,description`, {
		body: { displayName, description },
	});
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const [command, target] = process.argv.slice(2);
	try {
		if (command === "check") {
			console.log(await check());
		} else if (command === "publish" || command === "save") {
			const result = await publish(target, command === "publish");
			console.log(command === "publish" ? "published" : "saved", JSON.stringify(result));
		} else if (command === "image") {
			console.log(JSON.stringify(await uploadImage(target, process.argv[4] || path.basename(target))));
		} else if (command === "icon" || command === "thumbnails") {
			const result = await setArtwork(command === "icon" ? "icon" : "previews", process.argv.slice(3));
			console.log(`${command} set`, JSON.stringify(result).slice(0, 200));
		} else if (command === "describe") {
			const text = fs.readFileSync(process.argv[4], "utf8").trim();
			const result = await describe(target, text);
			console.log("named", result.displayName);
		} else if (command === "run") {
			// --version N runs against a saved version instead of the published one.
			const at = process.argv.indexOf("--version");
			const version = at > 0 ? process.argv[at + 1] : null;
			const result = await run(fs.readFileSync(target, "utf8"), { version });
			for (const line of result.logs) console.log(line);
			console.log(`-- ${result.state}`, result.results !== undefined ? JSON.stringify(result.results) : "", result.error ? JSON.stringify(result.error) : "");
			if (result.state !== "COMPLETE") process.exit(1);
		} else {
			console.error("usage: cloud.mjs check | publish <file> | save <file> | run <script.luau>");
			process.exit(2);
		}
	} catch (error) {
		console.error(String(error.message || error));
		process.exit(1);
	}
}
