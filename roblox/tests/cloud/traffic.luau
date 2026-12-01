-- Runs three simulated minutes of traffic on Roblox's servers and checks the cars behave.
local ServerScriptService = game:GetService("ServerScriptService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")
local Server = ServerScriptService.Server

local Net = require(ReplicatedStorage.Shared.Net)
Net.setup()
local MapData = require(ReplicatedStorage.Shared.MapData)
local Roads = require(ReplicatedStorage.Shared.Roads)
local map = MapData.get()
local VehicleService = require(Server.VehicleService)
VehicleService.start()
local TrafficService = require(Server.TrafficService)
TrafficService.spawnAll()
print("traffic cars:", TrafficService.count(), "parked:", VehicleService.count())

local S = 3.5
local dt = 1 / 30
local now = Workspace:GetServerTimeNow()
local offRoad, tooClose, stoppedSamples, movingSamples, maxSpeed = 0, 0, 0, 0, 0
local worstOff, closest = 0, math.huge
local travelled = {}
local streets = {}
local last = {}
for i, car in TrafficService.snapshot() do
	travelled[i] = 0
	last[i] = car.position
end
local frames = 180 / dt
local jumps = 0
for frame = 1, frames do
	now += dt
	TrafficService.step(dt, now)
	if frame % 6 == 0 then
		local snap = TrafficService.snapshot()
		for i, car in snap do
			local moved = (car.position - last[i]).Magnitude / S
			-- A car re-entering the map at its edge jumps; anything else that far in 0.2 s is a fault.
			if moved > 12 then
				jumps += 1
			else
				travelled[i] += moved
			end
			last[i] = car.position
			streets[car.street] = true
			maxSpeed = math.max(maxSpeed, car.speed)
			if car.speed < 0.2 then
				stoppedSamples += 1
			else
				movingSamples += 1
			end
			local edge, distance = Roads.nearestEdge(map, car.position)
			if edge then
				local allowed = math.max(edge.halfLeft, edge.halfRight) + 1.5 * S
				if distance > allowed then
					offRoad += 1
					if offRoad <= 4 then
						print(string.format("  off road at t=%.0fs: %.1f m past the kerb on %s%s", frame * dt, (distance - allowed) / S, car.street, if car.turning then ", turning" else ""))
					end
					worstOff = math.max(worstOff, (distance - allowed) / S)
				end
			end
			for j = i + 1, #snap do
				local gap = (snap[j].position - car.position).Magnitude / S
				closest = math.min(closest, gap)
				if gap < 2.2 then
					tooClose += 1
					if tooClose <= 6 then
						print(string.format("  close at t=%.0fs: %.1f m apart; %s (%.1f m/s%s) and %s (%.1f m/s%s)", frame * dt, gap, car.street, car.speed, if car.turning then ", turning" else "", snap[j].street, snap[j].speed, if snap[j].turning then ", turning" else ""))
					end
				end
			end
		end
	end
end
local total, least, most = 0, math.huge, 0
for _, d in travelled do
	total += d
	least = math.min(least, d)
	most = math.max(most, d)
end
local names = {}
for name in streets do
	table.insert(names, name)
end
table.sort(names)
print(string.format("3 minutes: mean distance %.0f m (least %.0f, most %.0f), top speed %.1f m/s, stopped %.0f%% of the time", total / #travelled, least, most, maxSpeed, 100 * stoppedSamples / (stoppedSamples + movingSamples)))
print(string.format("off the roadbed %d samples (worst %.1f m), closer than 2.2 m %d samples (closest %.1f m), map re-entries %d", offRoad, worstOff, tooClose, closest, jumps))
print("streets driven:", table.concat(names, ", "))
local sample = Workspace.Traffic:GetChildren()[1]
print("a traffic car:", sample.Name, "parts", #sample:GetDescendants(), "root anchored", sample.PrimaryPart.Anchored, "y", sample.PrimaryPart.Position.Y)

local PedestrianService = require(Server.PedestrianService)
local made = PedestrianService.spawnAll(4)
PedestrianService.tick(0.5)
print("pedestrians made:", made)
for _, model in Workspace.Pedestrians:GetChildren() do
	local root = model.PrimaryPart
	local hit = Workspace:Raycast(root.Position, Vector3.new(0, -20, 0))
	print(string.format("  at (%.0f, %.2f, %.0f) walk speed %.1f, standing over %s, torso %s", root.Position.X, root.Position.Y, root.Position.Z, model.Humanoid.WalkSpeed, hit and hit.Instance.Name or "nothing", tostring(model.UpperTorso.Color)))
end
if tooClose > 0 or worstOff > 2 then
	error(string.format("traffic misbehaved: %d close passes, worst %.1f m off the roadbed", tooClose, worstOff))
end
return offRoad + tooClose
