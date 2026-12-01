// Drives the Steam game's own handling code through scripted inputs and writes what it did, so the
// Luau port can be checked against it step for step.   node tests/vehicle-reference.mjs
import fs from "node:fs";
import { stepVehicleDynamics, resetVehicleDynamics } from "../../game/dist/vehicle-dynamics.js";

const scripts = {
	launch: [[8, { forward: 1, turn: 0 }], [3, { forward: -1, turn: 0 }], [3, { forward: -1, turn: 0.4 }]],
	corner: [[4, { forward: 1, turn: 0 }], [3, { forward: 1, turn: 1 }], [2, { forward: 0.4, turn: -1 }], [2, { forward: 0, turn: 0 }]],
	handbrake: [[5, { forward: 1, turn: 0 }], [1.2, { forward: 0, turn: 1, handbrake: true }], [2, { forward: 1, turn: -0.6 }], [3, { forward: 0, turn: 0, handbrake: true }]],
	reverse: [[2.5, { forward: -1, turn: 0.7 }], [2, { forward: 1, turn: -0.3 }], [1, { forward: 0, turn: 0, brake: true }]],
};
const cars = {
	sedan: { handling: undefined, identity: undefined },
	coupe: { handling: { power: 1.18, top: 1.12, brakes: 1.08, grip: 1.1 }, identity: { performance: { drive: "R" }, asset: { wheels: { front: 1.36, rear: -1.36 } } } },
	van: { handling: { power: 0.78, top: 0.85, brakes: 0.86, grip: 0.84 }, identity: { performance: { drive: "F" }, asset: { wheels: { front: 1.6, rear: -1.6 } } } },
};
const out = [];
for (const [carName, spec] of Object.entries(cars)) {
	for (const [scriptName, script] of Object.entries(scripts)) {
		const car = { angle: 0.3, speed: 0, x: 0, z: 0, handling: spec.handling, identity: spec.identity, pitch: 0 };
		resetVehicleDynamics(car, 0);
		const samples = [];
		let step = 0;
		for (const [seconds, input] of script) {
			const full = { forward: 0, turn: 0, brake: false, handbrake: false, ...input };
			for (let i = 0; i < Math.round(seconds * 120); i++) {
				stepVehicleDynamics(car, full, 1 / 120);
				car.x += car.velocityX / 120;
				car.z += car.velocityZ / 120;
				if (++step % 30 === 0) samples.push([car.x, car.z, car.angle, car.velocityX, car.velocityZ, car.yawRate, car.speed]);
			}
		}
		out.push({ car: carName, script: scriptName, handling: spec.handling ?? null, drive: spec.identity?.performance?.drive ?? "", wheelbase: spec.identity ? spec.identity.asset.wheels.front - spec.identity.asset.wheels.rear : 2.65, inputs: script, samples });
	}
}
fs.writeFileSync(new URL("./vehicle-reference.json", import.meta.url), JSON.stringify(out));
console.log(`wrote ${out.length} runs, ${out.reduce((s, r) => s + r.samples.length, 0)} samples`);
