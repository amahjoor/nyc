-- Checks the Luau car handling against the Steam game's own code, step for step.
--   node tests/vehicle-reference.mjs && lune run tests/lune/vehicle.luau
local fs = require("@lune/fs")
local serde = require("@lune/serde")
local process = require("@lune/process")

local VehicleModel = require("../../src/shared/VehicleModel")

local runs = serde.decode("json", fs.readFile("tests/vehicle-reference.json"))
local worst = 0
local checked = 0
for _, run in runs do
	local car = VehicleModel.new(0.3, run.handling, run.wheelbase, run.drive)
	local x, z = 0, 0
	local step = 0
	local sample = 1
	for _, segment in run.inputs do
		local seconds, given = segment[1], segment[2]
		local input = {
			forward = given.forward or 0,
			turn = given.turn or 0,
			brake = given.brake == true,
			handbrake = given.handbrake == true,
		}
		for _ = 1, math.round(seconds * 120) do
			VehicleModel.step(car, input, 1 / 120)
			x += car.velocityX / 120
			z += car.velocityZ / 120
			step += 1
			if step % 30 == 0 then
				local expected = run.samples[sample]
				sample += 1
				local got = { x, z, car.angle, car.velocityX, car.velocityZ, car.yawRate, car.speed }
				for i = 1, 7 do
					local a, b = got[i], expected[i]
					if i == 3 then
						-- Headings agree up to whole turns.
						a = math.atan2(math.sin(a), math.cos(a))
						b = math.atan2(math.sin(b), math.cos(b))
					end
					local diff = math.abs(a - b)
					worst = math.max(worst, diff)
					checked += 1
					if diff > 1e-6 then
						print(
							string.format(
								"MISMATCH %s/%s step %d field %d: got %.9f expected %.9f",
								run.car,
								run.script,
								step,
								i,
								a,
								b
							)
						)
						process.exit(1)
					end
				end
			end
		end
	end
end
print(string.format("vehicle model: %d values match the original, worst difference %.2e", checked, worst))

-- Frame-rate independence: the same drive at 30, 60 and 144 frames a second ends in the same place.
local ends = {}
for _, fps in { 30, 60, 144 } do
	local car = VehicleModel.new(0)
	local x, z = 0, 0
	local t = 0
	while t < 6 - 1e-9 do
		local dt = 1 / fps
		local input = { forward = 1, turn = if t > 3 then 0.5 else 0, brake = false, handbrake = false }
		local steps = VehicleModel.advance(car, input, dt)
		x += car.velocityX * steps * VehicleModel.STEP
		z += car.velocityZ * steps * VehicleModel.STEP
		t += dt
	end
	table.insert(ends, { x, z })
end
for i = 2, #ends do
	local d = math.sqrt((ends[i][1] - ends[1][1]) ^ 2 + (ends[i][2] - ends[1][2]) ^ 2)
	assert(d < 1.5, "frame rate changed where the car ended up by " .. d .. " m")
end
print("vehicle model: same path at 30, 60 and 144 fps")

-- The used-car price formula against listings the Steam game itself produces.
local AutoMarket = require("../../src/shared/AutoMarket")
local function within(kind, year, expected)
	local low, high = AutoMarket.price(kind, year, 0), AutoMarket.price(kind, year, 1)
	assert(
		expected >= low and expected <= high,
		string.format("%d %s: $%d is outside $%d to $%d", year, kind, expected, low, high)
	)
end
within("sedan", 2000, 2900) -- 2000 Toyota Camry
within("sedan", 2017, 8550) -- 2017 Honda Civic
within("suv", 2025, 33850) -- 2025 Toyota Highlander
within("pickup", 2025, 38350) -- 2025 Jeep Gladiator
within("pickup", 2020, 19900) -- 2020 Honda Ridgeline
assert(AutoMarket.price("hatch", 1980, 0) == 1750, "no car is listed under $1,750")
print("car prices: the Steam game's own listings fall inside the formula's range")
