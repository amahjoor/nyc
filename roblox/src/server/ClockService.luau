--!strict
--[[
	Runs the day: moves the sun, and as it goes down brings up the street lamps, the lit windows and
	the shop signs one by one, as the Steam game does (a ramp from 7:57 PM to 8:52 PM, not a switch).
]]

local CollectionService = game:GetService("CollectionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Clock = require(ReplicatedStorage.Shared.Clock)
local World = require(script.Parent.World)

local ClockService = {}

type Lit = {
	part: BasePart,
	threshold: number,
	on: boolean,
	kind: "lamp" | "warm" | "cool",
	offColor: Color3,
	light: Light?,
}

local lit: { Lit } = {}
local signs: { SurfaceGui } = {}
local signsOn = false
local lastLevel = -1

local WARM = {
	Color3.fromHex("#ffd9a0"),
	Color3.fromHex("#ffcf8a"),
	Color3.fromHex("#ffe2b8"),
	Color3.fromHex("#f7c98a"),
}
local COOL = { Color3.fromHex("#dfeaff"), Color3.fromHex("#cfe0ff"), Color3.fromHex("#f2f4ff") }

-- A steady number from 0 to 1 for a place, so each lamp and window keeps its own moment.
local function spread(position: Vector3): number
	local v = math.sin(position.X * 12.9898 + position.Y * 4.1414 + position.Z * 78.233) * 43758.5453
	return v - math.floor(v)
end

local function collect()
	table.clear(lit)
	for _, instance in CollectionService:GetTagged("StreetLamp") do
		if instance:IsA("BasePart") then
			table.insert(lit, {
				part = instance,
				threshold = 0.05 + 0.35 * spread(instance.Position),
				on = false,
				kind = "lamp" :: "lamp",
				offColor = instance.Color,
				light = instance:FindFirstChildWhichIsA("Light"),
			})
		end
	end
	for _, tag in { "LitWindowWarm", "LitWindowCool" } do
		for _, instance in CollectionService:GetTagged(tag) do
			if instance:IsA("BasePart") then
				table.insert(lit, {
					part = instance,
					threshold = 0.2 + 0.75 * spread(instance.Position),
					on = false,
					kind = (if tag == "LitWindowWarm" then "warm" else "cool") :: "warm" | "cool",
					offColor = instance.Color,
					light = nil,
				})
			end
		end
	end
	table.clear(signs)
	for _, instance in CollectionService:GetTagged("ShopSign") do
		for _, child in instance:GetChildren() do
			if child:IsA("SurfaceGui") then
				table.insert(signs, child)
			end
		end
	end
end

local function apply(level: number)
	for _, entry in lit do
		local want = level > entry.threshold
		if want ~= entry.on then
			entry.on = want
			local part = entry.part
			if want then
				part.Material = Enum.Material.Neon
				if entry.kind == "lamp" then
					part.Color = Color3.fromHex("#ffefce")
				else
					local palette = if entry.kind == "warm" then WARM else COOL
					part.Color = palette[1 + math.floor(spread(part.Position * 1.7) * #palette)]
				end
			else
				part.Material = Enum.Material.SmoothPlastic
				part.Color = entry.offColor
			end
			if entry.light then
				entry.light.Enabled = want
			end
		end
	end
	local wantSigns = level > 0.3
	if wantSigns ~= signsOn then
		signsOn = wantSigns
		for _, gui in signs do
			gui.LightInfluence = if wantSigns then 0.15 else 1
			gui.Brightness = if wantSigns then 1.6 else 1
		end
	end
end

-- Car lamps. Cars come and go and are driven or not, so these are looked at every time.
local carLamps: { [BasePart]: boolean } = {}

local function watchCarLamps()
	for _, tag in { "Headlight", "Taillight" } do
		local function add(instance: Instance)
			if instance:IsA("BasePart") then
				carLamps[instance] = false
			end
		end
		for _, instance in CollectionService:GetTagged(tag) do
			add(instance)
		end
		CollectionService:GetInstanceAddedSignal(tag):Connect(add)
		CollectionService:GetInstanceRemovedSignal(tag):Connect(function(instance: Instance)
			if instance:IsA("BasePart") then
				carLamps[instance] = nil
			end
		end)
	end
end

local function applyCarLamps(level: number)
	local dark = level > 0.5
	for part, on in carLamps do
		local model = part:FindFirstAncestorWhichIsA("Model")
		local lit = model ~= nil
			and (model:GetAttribute("LightsWhenParked") == true or model:GetAttribute("DriverId") ~= nil)
		local want = dark and lit
		if want ~= on then
			carLamps[part] = want
			part.Material = if want then Enum.Material.Neon else Enum.Material.SmoothPlastic
			if not part:HasTag("Headlight") then
				part.Color = if want then Color3.fromHex("#ff2b1f") else Color3.fromHex("#8f1d17")
			end
			local beam = part:FindFirstChildWhichIsA("Light")
			if beam then
				beam.Enabled = want
			end
		end
	end
end

--- Sets the light and the lamps for the present moment. Returns the game hour.
function ClockService.tick(): number
	local hour = Clock.hour()
	World.light(hour, Clock.lightingTime(hour))
	local level = Clock.lightsOn(hour)
	if level ~= lastLevel then
		lastLevel = level
		apply(level)
	end
	applyCarLamps(level)
	return hour
end

function ClockService.counts(): (number, number)
	local on = 0
	for _, entry in lit do
		if entry.on then
			on += 1
		end
	end
	return #lit, on
end

function ClockService.start()
	if Workspace:GetAttribute("ClockEpoch") == nil then
		Workspace:SetAttribute("ClockEpoch", Workspace:GetServerTimeNow())
	end
	collect()
	watchCarLamps()
	ClockService.tick()
	task.spawn(function()
		while true do
			task.wait(0.5)
			ClockService.tick()
		end
	end)
end

return ClockService
