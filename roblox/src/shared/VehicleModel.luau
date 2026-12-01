--!strict
--[[
	How a car goes. A line-for-line port of the Steam game's road handling
	(game/dist/vehicle-dynamics.js and vehicle-performance.js), in metres and seconds.

	Heading zero faces +Z; forward is (sin angle, cos angle) and the car's own +X is
	(cos angle, -sin angle). So steering right gives a negative wheel angle and a negative yaw rate.
	World velocity is kept apart from heading, which is what lets the car slide and be caught.
	It is meant to be stepped at a fixed 120 Hz; see VehicleModel.advance.
]]

local VehicleModel = {}

export type Handling = { power: number, top: number, brakes: number, grip: number }
export type Input = { forward: number, turn: number, brake: boolean, handbrake: boolean }
export type Car = {
	angle: number,
	velocityX: number,
	velocityZ: number,
	speed: number,
	yawRate: number,
	lateralAcceleration: number,
	longitudinalAcceleration: number,
	slipAngle: number,
	tireScrub: number,
	steering: number,
	shiftHold: number,
	handbrakeBlend: number,
	pitch: number,
	handling: Handling,
	wheelbase: number,
	drive: string,
	accumulator: number,
}

VehicleModel.STEP = 1 / 120
VehicleModel.MPS_PER_MPH = 0.44704
VehicleModel.GRAVITY = 9.80665
VehicleModel.SIXTY_MPS = 60 * 0.44704
-- The family sedan every car is read against: seconds to 60 mph, mph, g cornering and g braking.
VehicleModel.REFERENCE = { zeroToSixty = 8, topSpeed = 130, grip = 0.86, braking = 0.93 }
VehicleModel.DEFAULT_WHEELBASE = 2.65

-- A car of each kind when nothing more is known of it (garage.js BODY_HANDLING).
VehicleModel.BODY_HANDLING = {
	sedan = { power = 1, top = 1, brakes = 1, grip = 1 },
	coupe = { power = 1.18, top = 1.12, brakes = 1.08, grip = 1.10 },
	hatch = { power = 0.95, top = 0.95, brakes = 1.02, grip = 1.04 },
	wagon = { power = 0.95, top = 0.97, brakes = 0.98, grip = 0.98 },
	suv = { power = 0.92, top = 0.93, brakes = 0.94, grip = 0.92 },
	minivan = { power = 0.85, top = 0.90, brakes = 0.92, grip = 0.90 },
	pickup = { power = 0.90, top = 0.92, brakes = 0.90, grip = 0.88 },
	van = { power = 0.78, top = 0.85, brakes = 0.86, grip = 0.84 },
} :: { [string]: Handling }

local TAU = math.pi * 2

local function towardZero(value: number, amount: number): number
	return math.sign(value) * math.max(0, math.abs(value) - amount)
end

local function blend(rate: number, dt: number): number
	return 1 - math.exp(-rate * dt)
end

local function smoothstep(value: number): number
	local t = math.clamp(value, 0, 1)
	return t * t * (3 - 2 * t)
end

local function commit(car: Car)
	local sin, cos = math.sin(car.angle), math.cos(car.angle)
	car.speed = car.velocityX * sin + car.velocityZ * cos
	if math.abs(car.speed) < 1e-7 then
		car.velocityX -= sin * car.speed
		car.velocityZ -= cos * car.speed
		car.speed = 0
	end
	local lateral = car.velocityX * cos - car.velocityZ * sin
	car.slipAngle = math.atan2(lateral, math.max(0.1, math.abs(car.speed)))
end

function VehicleModel.new(angle: number, handling: Handling?, wheelbase: number?, drive: string?): Car
	local car: Car = {
		angle = angle,
		velocityX = 0,
		velocityZ = 0,
		speed = 0,
		yawRate = 0,
		lateralAcceleration = 0,
		longitudinalAcceleration = 0,
		slipAngle = 0,
		tireScrub = 0,
		steering = 0,
		shiftHold = 0,
		handbrakeBlend = 0,
		pitch = 0,
		handling = handling or VehicleModel.BODY_HANDLING.sedan,
		wheelbase = wheelbase or VehicleModel.DEFAULT_WHEELBASE,
		drive = drive or "",
		accumulator = 0,
	}
	return car
end

--- Starts the car rolling straight along its nose at `speed`, with no spin and the wheels straight.
function VehicleModel.reset(car: Car, speed: number?)
	local s = speed or 0
	car.velocityX = math.sin(car.angle) * s
	car.velocityZ = math.cos(car.angle) * s
	car.yawRate = 0
	car.lateralAcceleration = 0
	car.longitudinalAcceleration = 0
	car.slipAngle = 0
	car.tireScrub = 0
	car.steering = 0
	car.shiftHold = 0
	car.handbrakeBlend = 0
	commit(car)
end

--- Takes a velocity from outside (a collision the physics engine resolved) without touching the rest.
function VehicleModel.setVelocity(car: Car, velocityX: number, velocityZ: number)
	if velocityX ~= velocityX or velocityZ ~= velocityZ then
		VehicleModel.reset(car, 0)
		return
	end
	car.velocityX = velocityX
	car.velocityZ = velocityZ
	commit(car)
end

function VehicleModel.topSpeed(car: Car): number
	return VehicleModel.REFERENCE.topSpeed * car.handling.top * VehicleModel.MPS_PER_MPH
end

--- One step of `dt` seconds.
function VehicleModel.step(car: Car, input: Input, dt: number)
	if not (dt > 0) then
		return
	end
	local GRAVITY = VehicleModel.GRAVITY
	local beforeX, beforeZ = car.velocityX, car.velocityZ
	local sin, cos = math.sin(car.angle), math.cos(car.angle)
	local along = car.velocityX * sin + car.velocityZ * cos
	local initialAlong = along
	local across = car.velocityX * cos - car.velocityZ * sin

	local reference = VehicleModel.REFERENCE
	local top = reference.topSpeed * car.handling.top * VehicleModel.MPS_PER_MPH
	local zeroToSixty = reference.zeroToSixty / car.handling.power
	local brakeForce = reference.braking * car.handling.brakes * GRAVITY
	local gripForce = reference.grip * car.handling.grip * GRAVITY

	-- At corner entry, tyres already carrying side load have less braking to give.
	local cornerLoad = math.max(math.abs(car.lateralAcceleration), math.abs(along * car.yawRate))
	local lateralUse = math.clamp(cornerLoad / gripForce, 0, 1)
	local availableBrake = brakeForce * math.sqrt(1 - 0.48 * lateralUse * lateralUse)
	-- Pitch is negative when the nose is uphill.
	local grade = GRAVITY * math.sin(car.pitch)
	car.shiftHold = math.max(0, car.shiftHold - dt)
	if input.brake or input.handbrake then
		-- The handbrake locks the rear axle. Both brakes override the throttle.
		along = towardZero(along + grade * dt, (if input.brake then availableBrake else 6.5) * dt)
		car.shiftHold = 0
	elseif along * input.forward < 0 then
		along = towardZero(along + grade * dt, availableBrake * math.abs(input.forward) * dt)
		if math.abs(along) < 0.015 then
			along = 0
			car.shiftHold = 0.12
		end
	elseif car.shiftHold > 0 then
		along = 0
	else
		-- Pull fades linearly with road speed; the launch figure makes the car's own time to sixty.
		local fade = 0.97 / top
		local launch = -math.log(1 - fade * VehicleModel.SIXTY_MPS) / (fade * zeroToSixty)
		local pull = if input.forward < 0 then 5 else launch * (1 - fade * math.max(0, along))
		local drag = 0.24 + 0.00048 * along * along
		along += (input.forward * pull + grade) * dt
		along = towardZero(along, (1 - math.abs(input.forward)) * drag * dt)
	end
	along = math.clamp(along, -9, top)
	car.velocityX = sin * along + cos * across
	car.velocityZ = cos * along - sin * across

	local speed = math.sqrt(car.velocityX * car.velocityX + car.velocityZ * car.velocityZ)
	local steeringLimit = 0.54 / (1 + (speed / 12) ^ 1.5)
	local targetSteering = -input.turn * steeringLimit
	car.steering += (targetSteering - car.steering) * blend(if input.turn ~= 0 then 10 else 16, dt)
	local handbrakeOnly = input.handbrake and not input.brake
	car.handbrakeBlend += ((if handbrakeOnly then 1 else 0) - car.handbrakeBlend) * blend(
		if input.handbrake then 10 else 8,
		dt
	)
	local slide = car.handbrakeBlend * smoothstep((speed - 2) / 4)
	local wheelbase = car.wheelbase
	local drive = car.drive
	local frontWeight = if drive == "F" then 0.60 elseif drive == "R" then 0.51 else 0.55
	local frontArm, rearArm = wheelbase * (1 - frontWeight), wheelbase * frontWeight
	-- Each axle slips against its own grip and lever arm about the centre of gravity.
	local denominator = math.max(3, math.abs(along))
	local frontSlip = math.atan2(across + frontArm * car.yawRate, denominator)
		- math.sign(along) * car.steering
	local rearSlip = math.atan2(across - rearArm * car.yawRate, denominator)
	local traction = (along - initialAlong) / dt - grade
	local frontLoad = math.clamp(frontWeight - traction * 0.48 / (GRAVITY * wheelbase), 0.28, 0.75)
	local braking = input.brake or input.forward * initialAlong < 0
	local powerFront = if drive == "F" then 1 elseif drive == "R" then 0 else 0.50
	local frontShare = if handbrakeOnly then 0 elseif braking then 0.65 else powerFront
	local function combinedGrip(load: number, share: number): number
		local use =
			math.min(0.96, math.abs(traction) * share / (load * (if braking then brakeForce else gripForce)))
		return gripForce * load * math.sqrt(1 - use * use)
	end
	local frontGrip = combinedGrip(frontLoad, frontShare)
	local rearGrip = combinedGrip(1 - frontLoad, 1 - frontShare) * (1 - 0.72 * slide)
	local frontForce = -frontGrip * math.tanh(12 * frontSlip)
	local rearForce = -rearGrip * math.tanh(15 * rearSlip)
	local roadSpeed = smoothstep((speed - 3) / 4)
	-- Near walking pace and in reverse the car simply follows its front wheels.
	local dynamic = smoothstep((along - 3) / 4)
	local parkingYaw = along * math.tan(car.steering) / wheelbase
	local parkingAccel = (parkingYaw - car.yawRate) * 9
	local yawDamping = (1.2 + 2 * smoothstep((speed - 18) / 14)) * (1 - 0.8 * slide)
	local yawAccel = (frontArm * frontForce - rearArm * rearForce) / (0.27 * wheelbase * wheelbase)
		- car.yawRate * yawDamping
	car.yawRate += math.clamp(parkingAccel + dynamic * (yawAccel - parkingAccel), -5.5, 5.5) * dt
	if speed < 0.05 then
		car.yawRate = 0
	end
	car.angle = math.fmod(car.angle + car.yawRate * dt, TAU)

	local nextSin, nextCos = math.sin(car.angle), math.cos(car.angle)
	local lateral = car.velocityX * nextCos - car.velocityZ * nextSin
	local sideImpulse = (1 - roadSpeed) * -lateral
		+ roadSpeed * (frontForce * math.cos(car.steering) + rearForce) * dt
	-- A steered front tyre pushes square to its own plane; the rearward part scrubs speed in a hard corner.
	local scrubDrag = -math.sin(car.steering) * frontForce * dynamic * dt
	car.velocityX += nextCos * sideImpulse + nextSin * scrubDrag
	car.velocityZ += -nextSin * sideImpulse + nextCos * scrubDrag
	car.tireScrub = dynamic * smoothstep((math.max(math.abs(frontSlip), math.abs(rearSlip)) - 0.065) / 0.21)
	commit(car)
	car.lateralAcceleration = ((car.velocityX - beforeX) * nextCos - (car.velocityZ - beforeZ) * nextSin) / dt
	car.longitudinalAcceleration = ((car.velocityX - beforeX) * nextSin + (car.velocityZ - beforeZ) * nextCos)
		/ dt
end

--- Advances by a frame of any length in fixed 120 Hz steps, so handling does not depend on frame rate.
function VehicleModel.advance(car: Car, input: Input, frameDt: number): number
	car.accumulator += math.clamp(frameDt, 0, 0.25)
	local steps = 0
	while car.accumulator + 1e-10 >= VehicleModel.STEP do
		VehicleModel.step(car, input, VehicleModel.STEP)
		car.accumulator -= VehicleModel.STEP
		steps += 1
	end
	return steps
end

return VehicleModel
