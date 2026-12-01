-- Starts the real server code on Roblox's servers and reports what it did.
local ServerScriptService = game:GetService("ServerScriptService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")
local Lighting = game:GetService("Lighting")

local Server = ServerScriptService.Server
local started, failed = require(Server.Game).start()
print("started:", table.concat(started, ", "))
for name, problem in failed do
	print("FAILED " .. name .. ": " .. problem)
end

local MapData = require(ReplicatedStorage.Shared.MapData)
local map = MapData.get()
print(string.format("map data: %d nodes, %d edges, %d junctions, %d loops, %d crossings, %d parking, %d places", #map.nodes, #map.edges, #map.junctions, #map.loops, #map.crossings, #map.parking, #map.places))
print("spawn", map.spawn.position, map.spawn.street)

local Clock = require(ReplicatedStorage.Shared.Clock)
local ClockService = require(Server.ClockService)
print(string.format("clock: hour %.2f (%s, %s) lighting clock %.2f brightness %.2f", Clock.hour(), Clock.format(Clock.hour()), Clock.period(Clock.hour()), Lighting.ClockTime, Lighting.Brightness))
local lit, on = ClockService.counts()
print("lamps and windows:", lit, "on now:", on)
-- Jump the clock to night and back to check the lamps come on.
local epoch = Workspace:GetAttribute("ClockEpoch")
Workspace:SetAttribute("ClockEpoch", epoch - (22.5 - Clock.hour()) % 24 * 75)
ClockService.tick()
local _, onNight = ClockService.counts()
print(string.format("at %s: %d lit, lighting clock %.2f, ambient %s", Clock.format(Clock.hour()), onNight, Lighting.ClockTime, tostring(Lighting.OutdoorAmbient)))
Workspace:SetAttribute("ClockEpoch", epoch)
ClockService.tick()

local SignalService = require(Server.SignalService)
print("signal lamps:", SignalService.lampCount())
local Roads = require(ReplicatedStorage.Shared.Roads)
local seen = {}
for t = 0, 89 do
	local a, b = Roads.lights(map.junctions[1], t)
	seen[a .. "/" .. b] = (seen[a .. "/" .. b] or 0) + 1
end
local parts = {}
for k, v in seen do
	table.insert(parts, k .. "=" .. v .. "s")
end
table.sort(parts)
print("junction 1 over one cycle:", table.concat(parts, " "))

local VehicleService = require(Server.VehicleService)
print("cars:", VehicleService.count())
local vehicles = Workspace:FindFirstChild("Vehicles")
local sample
for _, model in vehicles:GetChildren() do
	if model.Name == "Yellow Cab" then
		sample = model
		break
	end
end
if sample then
	local root = sample.PrimaryPart
	print(string.format("cab at (%.1f, %.2f, %.1f), %.1f studs from spawn, ride height %.2f, parts %d, anchored %s", root.Position.X, root.Position.Y, root.Position.Z, (root.Position - map.spawn.position).Magnitude, sample:GetAttribute("RideHeight"), #sample:GetDescendants(), tostring(root.Anchored)))
	print("ground under cab:", VehicleService.groundBelow(root.Position))
	local low = math.huge
	for _, d in sample:GetDescendants() do
		if d:IsA("BasePart") then
			low = math.min(low, d.Position.Y - d.Size.Y / 2)
		end
	end
	print(string.format("lowest point of cab %.2f (wheels should touch 0)", low))
end

local ShopService = require(Server.ShopService)
print("shop doors selling food:", ShopService.count())
local lampsLit, lampsAll = 0, 0
Workspace:SetAttribute("ClockEpoch", epoch - (22.5 - Clock.hour()) % 24 * 75)
ClockService.tick()
for _, part in game:GetService("CollectionService"):GetTagged("Headlight") do
	lampsAll += 1
	local beam = part:FindFirstChildWhichIsA("Light")
	if beam and beam.Enabled then
		lampsLit += 1
	end
end
Workspace:SetAttribute("ClockEpoch", epoch)
ClockService.tick()
print(string.format("headlights at night: %d of %d on (traffic only; parked cars stay dark)", lampsLit, lampsAll))

do
	local AutoMarket = require(ReplicatedStorage.Shared.AutoMarket)
	local lot = AutoMarket.listings(Workspace:GetAttribute("MarketDay"))
	print(string.format("car lot: %d cars from %s at $%d to %s at $%d", #lot, lot[1].label, lot[1].price, lot[#lot].label, lot[#lot].price))
	local slot = VehicleService.freeSlotNear(map.spawn.position, 10)
	print("nearest free kerb slot to the arrival point:", slot and string.format("%.0f studs away", (slot.position - map.spawn.position).Magnitude) or "none")
	local car = slot and VehicleService.spawn("coupe", Color3.fromHex("#8a1f1f"), slot.position, slot.facing, false, "2021 Coupe", nil)
	assert(car, "could not stand a bought car at the kerb")
	local before = VehicleService.count()
	VehicleService.remove(car)
	assert(VehicleService.count() == before - 1 and car.model.Parent == nil, "a car was not taken off the street")
end

local JobService = require(Server.JobService)
do
	local t1, r1 = JobService.terms(100)
	local t2, r2 = JobService.terms(600)
	local fare, allowed = JobService.fare(400, 60)
	local pay, time = JobService.courier(300, 40)
	assert(pay == 14 and time == 207, "courier formula drifted from the Steam game's")
	print(string.format("delivery: 100 m -> %d s, $%d; 600 m -> %d s, $%d; bonus at half time $%d. ride: 400 m, 60 m to pickup -> $%d in %d s", t1, r1, t2, r2, JobService.bonus(30, 60), fare, allowed))
	assert(t1 == 69 and r1 == 165 and t2 == 141 and r2 == 390 and fare == 16 and allowed == 244, "job formulas drifted from the Steam game's")
	local Figures = require(Server.Figures)
	local figure = Figures.make(Random.new(1), "Rider")
	print("a rider figure:", figure and figure.model.Name, figure and Figures.standingHeight(figure))
	if figure then
		figure.model:Destroy()
	end
	local slot = map.parking[1]
	print("parking slot kerb direction:", slot.kerb, "facing", slot.facing)
end

local arrival = Workspace.Map:FindFirstChild("Arrival")
print("arrival:", arrival and arrival.ClassName, arrival and arrival.Position, "ground below:", arrival and VehicleService.groundBelow(arrival.Position))
if next(failed) ~= nil then
	error("a server service failed to start")
end
return #started
