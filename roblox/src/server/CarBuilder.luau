--!strict
--[[
	Builds a car out of parts. Sizes are the Steam game's typical body sizes (vehicle-performance.js
	SIZE, in metres), paint is its registration palette (fleet.json shares), and each body kind carries
	the handling ratios the Steam game falls back on (garage.js BODY_HANDLING).

	The car faces -Z, Roblox's forward. `Root` is the lower body and the part everything is welded to.
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local VehicleModel = require(ReplicatedStorage.Shared.VehicleModel)

local CarBuilder = {}

local S = Config.StudsPerMeter

export type Body = {
	label: string,
	length: number,
	width: number,
	height: number,
	cabin: number, -- share of the length under glass
	cabinAt: number, -- where the cabin's middle sits, as a share of length behind centre
	rearRake: number, -- metres of sloping rear window; 0 for an upright tail
}

local BODIES: { [string]: Body } = {
	sedan = {
		label = "Sedan",
		length = 4.75,
		width = 1.82,
		height = 1.455,
		cabin = 0.46,
		cabinAt = 0.05,
		rearRake = 0.55,
	},
	coupe = {
		label = "Coupe",
		length = 4.6,
		width = 1.85,
		height = 1.38,
		cabin = 0.38,
		cabinAt = 0.06,
		rearRake = 0.75,
	},
	hatch = {
		label = "Hatchback",
		length = 4.25,
		width = 1.77,
		height = 1.48,
		cabin = 0.54,
		cabinAt = 0.12,
		rearRake = 0.3,
	},
	wagon = {
		label = "Wagon",
		length = 4.75,
		width = 1.82,
		height = 1.5,
		cabin = 0.62,
		cabinAt = 0.13,
		rearRake = 0.2,
	},
	suv = {
		label = "SUV",
		length = 4.65,
		width = 1.87,
		height = 1.68,
		cabin = 0.62,
		cabinAt = 0.13,
		rearRake = 0.18,
	},
	minivan = {
		label = "Minivan",
		length = 5.12,
		width = 1.98,
		height = 1.75,
		cabin = 0.68,
		cabinAt = 0.12,
		rearRake = 0.12,
	},
	pickup = {
		label = "Pickup",
		length = 5.65,
		width = 2.0,
		height = 1.9,
		cabin = 0.3,
		cabinAt = -0.04,
		rearRake = 0,
	},
	van = {
		label = "Van",
		length = 5.45,
		width = 2.02,
		height = 2.1,
		cabin = 0.74,
		cabinAt = 0.1,
		rearRake = 0,
	},
}

-- Body kind by share of what is registered in SoHo's ZIP code and seen moving (fleet.json).
type Weighted = { value: string, weight: number }
local function weighted(pairsList: { any }): { Weighted }
	local out: { Weighted } = {}
	for i = 1, #pairsList, 2 do
		table.insert(out, { value = pairsList[i], weight = pairsList[i + 1] })
	end
	return out
end
local TRAFFIC_MIX = weighted({
	"suv",
	34.8,
	"sedan",
	15.2,
	"hatch",
	10.2,
	"minivan",
	9.0,
	"van",
	8.7,
	"pickup",
	8.3,
	"coupe",
	7.7,
	"wagon",
	6.0,
})
local PARKED_MIX = weighted({
	"suv",
	40.5,
	"sedan",
	17.7,
	"hatch",
	11.9,
	"minivan",
	10.5,
	"coupe",
	9.0,
	"wagon",
	7.0,
	"pickup",
	3.1,
	"van",
	0.4,
})
local PAINT = weighted({
	"#15181b",
	22.5,
	"#e8e9e6",
	20.5,
	"#5b6166",
	17,
	"#b4b9bd",
	17,
	"#1f3a6a",
	10.7,
	"#8a1f1f",
	5.9,
	"#27402f",
	2.5,
	"#b8a47e",
	1.3,
	"#4a3524",
	1.0,
	"#b59a4a",
	0.6,
})
CarBuilder.TAXI_YELLOW = Color3.fromHex("#f2b91c")

local function pick(random: Random, list: { Weighted }): string
	local total = 0
	for _, entry in list do
		total += entry.weight
	end
	local cursor = random:NextNumber() * total
	for _, entry in list do
		cursor -= entry.weight
		if cursor <= 0 then
			return entry.value
		end
	end
	return list[#list].value
end

function CarBuilder.randomKind(random: Random, parked: boolean): string
	return pick(random, if parked then PARKED_MIX else TRAFFIC_MIX)
end

function CarBuilder.randomPaint(random: Random): Color3
	return Color3.fromHex(pick(random, PAINT))
end

function CarBuilder.body(kind: string): Body
	return BODIES[kind] or BODIES.sedan
end

local SLIPPERY = PhysicalProperties.new(1, 0.3, 0, 1, 100)

export type Options = { kind: string, paint: Color3, taxi: boolean?, drivable: boolean?, label: string? }

function CarBuilder.build(options: Options): Model
	local body = CarBuilder.body(options.kind)
	local L, W, H = body.length * S, body.width * S, body.height * S
	local clearance = 0.22 * S
	local wheelRadius = 0.34 * S
	local lowerHeight = (H - clearance) * 0.52
	local beltline = clearance + lowerHeight
	local glassHeight = H - beltline - 0.05 * S
	local wheelbase = body.length * 0.58

	local model = Instance.new("Model")
	model.Name = options.label or body.label

	-- All offsets below are relative to the middle of the lower body.
	local root = Instance.new("Part")
	root.Name = "Root"
	root.Size = Vector3.new(W, lowerHeight, L)
	root.Color = options.paint
	root.Material = Enum.Material.SmoothPlastic
	root.Reflectance = 0.12
	root.TopSurface = Enum.SurfaceType.Smooth
	root.BottomSurface = Enum.SurfaceType.Smooth
	root.CustomPhysicalProperties = SLIPPERY
	root.Anchored = true
	root.Parent = model
	model.PrimaryPart = root

	local function attach(part: BasePart, offset: CFrame, collide: boolean)
		part.CFrame = root.CFrame * offset
		part.Anchored = false
		part.Massless = true
		part.CanCollide = collide
		part.CanTouch = false
		if not collide then
			part.CanQuery = false
		end
		part.CustomPhysicalProperties = SLIPPERY
		local weld = Instance.new("WeldConstraint")
		weld.Part0 = root
		weld.Part1 = part
		weld.Parent = part
		part.Parent = model
	end

	local function box(
		name: string,
		size: Vector3,
		offset: CFrame,
		color: Color3,
		material: Enum.Material,
		collide: boolean
	): Part
		local part = Instance.new("Part")
		part.Name = name
		part.Size = size
		part.Color = color
		part.Material = material
		part.TopSurface = Enum.SurfaceType.Smooth
		part.BottomSurface = Enum.SurfaceType.Smooth
		attach(part, offset, collide)
		return part
	end

	local glass = Color3.fromHex("#1d2a33")
	local cabinLength = L * body.cabin
	local cabinZ = L * body.cabinAt
	local cabinWidth = W * 0.9
	local cabinY = lowerHeight / 2 + glassHeight / 2
	local frontRake = math.min(0.75 * S, cabinLength * 0.3)
	local rearRake = math.min(body.rearRake * S, cabinLength * 0.3)
	local straight = cabinLength - frontRake - rearRake
	local straightZ = cabinZ + (frontRake - rearRake) / 2

	local cabin = box(
		"Cabin",
		Vector3.new(cabinWidth, glassHeight, straight),
		CFrame.new(0, cabinY, straightZ),
		glass,
		Enum.Material.SmoothPlastic,
		true
	)
	cabin.Reflectance = 0.25
	box(
		"Roof",
		Vector3.new(cabinWidth * 0.98, 0.07 * S, straight + 0.1 * S),
		CFrame.new(0, cabinY + glassHeight / 2 + 0.03 * S, straightZ),
		options.paint,
		Enum.Material.SmoothPlastic,
		false
	)

	-- A WedgePart is tallest at its +Z face, which is the back of a windscreen on a car facing -Z.
	local windscreen = Instance.new("WedgePart")
	windscreen.Name = "Windscreen"
	windscreen.Size = Vector3.new(cabinWidth, glassHeight, frontRake)
	windscreen.Color = glass
	windscreen.Material = Enum.Material.SmoothPlastic
	windscreen.Reflectance = 0.25
	attach(windscreen, CFrame.new(0, cabinY, straightZ - straight / 2 - frontRake / 2), true)
	if rearRake > 0.05 then
		local rear = Instance.new("WedgePart")
		rear.Name = "RearWindow"
		rear.Size = Vector3.new(cabinWidth, glassHeight, rearRake)
		rear.Color = glass
		rear.Material = Enum.Material.SmoothPlastic
		rear.Reflectance = 0.25
		attach(
			rear,
			CFrame.new(0, cabinY, straightZ + straight / 2 + rearRake / 2) * CFrame.Angles(0, math.pi, 0),
			true
		)
	end

	local axleY = -(lowerHeight / 2 + clearance) + wheelRadius
	for _, corner in { { -1, -1 }, { 1, -1 }, { -1, 1 }, { 1, 1 } } do
		local wheel = Instance.new("Part")
		wheel.Name = "Wheel"
		wheel.Shape = Enum.PartType.Cylinder
		wheel.Size = Vector3.new(0.24 * S, wheelRadius * 2, wheelRadius * 2)
		wheel.Color = Color3.fromHex("#16181a")
		wheel.Material = Enum.Material.SmoothPlastic
		attach(wheel, CFrame.new(corner[1] * (W / 2 - 0.1 * S), axleY, corner[2] * wheelbase * S / 2), false)
	end

	for _, side in { -1, 1 } do
		local head = box(
			"Headlight",
			Vector3.new(0.34 * S, 0.14 * S, 0.06 * S),
			CFrame.new(side * W * 0.33, lowerHeight * 0.18, -L / 2 - 0.02 * S),
			Color3.fromHex("#fff3d6"),
			Enum.Material.SmoothPlastic,
			false
		)
		local beam = Instance.new("SpotLight")
		beam.Name = "Beam"
		beam.Face = Enum.NormalId.Front
		beam.Angle = 70
		beam.Range = 54
		beam.Brightness = 1.6
		beam.Color = Color3.fromHex("#fff1d0")
		beam.Shadows = false
		beam.Enabled = false
		beam.Parent = head
		head:AddTag("Headlight")
		local tail = box(
			"Taillight",
			Vector3.new(0.3 * S, 0.12 * S, 0.06 * S),
			CFrame.new(side * W * 0.34, lowerHeight * 0.2, L / 2 + 0.02 * S),
			Color3.fromHex("#8f1d17"),
			Enum.Material.SmoothPlastic,
			false
		)
		tail:AddTag("Taillight")
	end
	box(
		"Bumper",
		Vector3.new(W * 1.01, 0.16 * S, L * 1.015),
		CFrame.new(0, -lowerHeight / 2 + 0.12 * S, 0),
		Color3.fromHex("#1b1d1f"),
		Enum.Material.SmoothPlastic,
		false
	)

	if options.taxi then
		box(
			"RoofLight",
			Vector3.new(0.5 * S, 0.15 * S, 0.2 * S),
			CFrame.new(0, cabinY + glassHeight / 2 + 0.14 * S, straightZ),
			Color3.fromHex("#fff6d0"),
			Enum.Material.Neon,
			false
		)
	end

	local handling = VehicleModel.BODY_HANDLING[options.kind] or VehicleModel.BODY_HANDLING.sedan
	model:SetAttribute("Kind", options.kind)
	model:SetAttribute("Label", model.Name)
	model:SetAttribute("Wheelbase", wheelbase)
	model:SetAttribute("Power", handling.power)
	model:SetAttribute("Top", handling.top)
	model:SetAttribute("Brakes", handling.brakes)
	model:SetAttribute("Grip", handling.grip)
	model:SetAttribute("RideHeight", clearance + lowerHeight / 2)
	model:SetAttribute("HalfWidth", W / 2)
	model:SetAttribute("HalfLength", L / 2)

	-- Traffic keeps its lights on after dark; a car you can drive lights up when someone is in it.
	model:SetAttribute("LightsWhenParked", not options.drivable)

	if options.drivable then
		local seat = Instance.new("VehicleSeat")
		seat.Name = "DriverSeat"
		seat.Size = Vector3.new(1.6, 0.4, 1.6)
		seat.Transparency = 1
		seat.MaxSpeed = 0
		seat.Torque = 0
		seat.TurnSpeed = 0
		seat.HeadsUpDisplay = false
		-- Sitting happens through the prompt, not by walking into the seat.
		attach(seat, CFrame.new(-W * 0.22, -lowerHeight / 2 + 0.2 * S, straightZ - straight * 0.12), false)
		seat.CanTouch = false

		local attachment = Instance.new("Attachment")
		attachment.Name = "Centre"
		attachment.Parent = root

		-- Holds the car level and pointing where the handling model says; the driver's client steers it.
		local upright = Instance.new("AlignOrientation")
		upright.Name = "Upright"
		upright.Mode = Enum.OrientationAlignmentMode.OneAttachment
		upright.Attachment0 = attachment
		upright.RigidityEnabled = true
		upright.Enabled = false
		upright.Parent = root

		local prompt = Instance.new("ProximityPrompt")
		prompt.Name = "Enter"
		prompt.ActionText = "Drive"
		prompt.ObjectText = model.Name
		prompt.KeyboardKeyCode = Enum.KeyCode.F
		prompt.GamepadKeyCode = Enum.KeyCode.ButtonY
		prompt.HoldDuration = 0.3
		prompt.MaxActivationDistance = 11
		prompt.RequiresLineOfSight = false
		prompt.Parent = root

		-- A second seat, so a friend can ride along. They get in at the right-hand door.
		local passenger = Instance.new("Seat")
		passenger.Name = "PassengerSeat"
		passenger.Size = Vector3.new(1.6, 0.4, 1.6)
		passenger.Transparency = 1
		attach(
			passenger,
			CFrame.new(W * 0.22, -lowerHeight / 2 + 0.2 * S, straightZ - straight * 0.12),
			false
		)
		passenger.CanTouch = false
		local door = Instance.new("Attachment")
		door.Name = "PassengerDoor"
		door.Position = Vector3.new(W / 2, 0, straightZ - straight * 0.12)
		door.Parent = root
		local ride = Instance.new("ProximityPrompt")
		ride.Name = "Ride"
		ride.ActionText = "Ride"
		ride.ObjectText = model.Name
		ride.KeyboardKeyCode = Enum.KeyCode.E
		ride.GamepadKeyCode = Enum.KeyCode.ButtonX
		ride.HoldDuration = 0.3
		ride.MaxActivationDistance = 7
		ride.RequiresLineOfSight = false
		ride.Parent = door

		model:AddTag("Car")
	end
	return model
end

return CarBuilder
