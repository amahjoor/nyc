-- Measures the whole-island place as Roblox sees it. Run against the saved version that holds it:
--   node tools/cloud.mjs run tests/cloud/island.luau --version N
local Workspace = game:GetService("Workspace")
local Stats = game:GetService("Stats")
local ServerScriptService = game:GetService("ServerScriptService")

local island = Workspace:FindFirstChild("Island")
assert(island, "this version has no Island: it is the SoHo-only place")
print(string.format("memory before counting: %.0f MB", Stats:GetTotalMemoryUsageMb()))
local kinds = {}
local parts = 0
local min, max = Vector3.new(math.huge, math.huge, math.huge), Vector3.new(-math.huge, -math.huge, -math.huge)
for _, child in island:GetChildren() do
	local n = 0
	for _, d in child:GetDescendants() do
		if d:IsA("BasePart") then
			n += 1
			min = min:Min(d.Position)
			max = max:Max(d.Position)
		end
	end
	kinds[child.Name] = n
	parts += n
end
local list = {}
for name, n in kinds do
	table.insert(list, name .. "=" .. n)
end
table.sort(list)
print("island parts:", parts, table.concat(list, " "))
print("SoHo parts:", #Workspace.Map:GetDescendants(), "Bounds present:", Workspace:FindFirstChild("Bounds") ~= nil)
print(string.format("island spans x %.0f..%.0f, z %.0f..%.0f studs (%.1f x %.1f km)", min.X, max.X, min.Z, max.Z, (max.X - min.X) / 3500, (max.Z - min.Z) / 3500))

local function down(label, x, z)
	local hit = Workspace:Raycast(Vector3.new(x * 3.5, 3000, z * 3.5), Vector3.new(0, -3100, 0))
	print(string.format("  %-34s %s", label, hit and string.format("%s at %.1f m (%s)", hit.Instance.Name, hit.Position.Y / 3.5, hit.Instance.Parent.Parent.Name) or "nothing"))
end
print("looking straight down at:")
down("the tallest building", 1723, -4773)
down("Central Park, the middle", 3600, -7600)
down("Times Square, about", 1560, -3640)
down("the Hudson, west of midtown", -400, -4000)
down("SoHo, Greene Street", 138.6, -100.4)

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local MapData = require(ReplicatedStorage.Shared.MapData)
local Roads = require(ReplicatedStorage.Shared.Roads)
local t0 = os.clock()
local map = MapData.get()
print(string.format("street data read in %.2f s: %d nodes, %d edges (%d of them SoHo's), %d signal plans, island=%s", os.clock() - t0, #map.nodes, #map.edges, map.sohoEdges, #map.junctions, tostring(map.island)))
assert(map.island and #map.edges > 8000, "the island's streets were not joined on")
for _, edge in map.edges do
	assert(map.nodes[edge.a] and map.nodes[edge.b], "an edge ends at a node that does not exist")
end
local joins = 0
for index = 1, 67 do
	local node = map.nodes[index]
	for _, e in node.edges do
		if e > map.sohoEdges then
			joins += 1
		end
	end
end
print("SoHo street ends that run on into the island:", joins)
t0 = os.clock()
local function street(label, x, z)
	local edge, distance = Roads.nearestEdge(map, Vector3.new(x * 3.5, 0, z * 3.5), 400)
	print(string.format("  %-28s %s", label, edge and string.format("%s (%.0f m off)", edge.name, distance / 3.5) or "no street"))
end
print("nearest street to:")
street("Times Square, about", 1560, -3640)
street("the tallest building", 1723, -4773)
street("Harlem, about", 4800, -10200)
street("the Battery, about", -1000, 2300)
street("SoHo, Greene Street", 138.6, -100.4)
print(string.format("five look-ups took %.1f ms", (os.clock() - t0) * 1000))

-- Traffic on the island network: gathered round the arrival point, staying on its streets.
local Server = ServerScriptService.Server
require(ReplicatedStorage.Shared.Net).setup()
require(Server.VehicleService).start()
local TrafficService = require(Server.TrafficService)
TrafficService.spawnAll()
do
	local now = Workspace:GetServerTimeNow()
	local dt = 1 / 30
	local closest, furthest, offRoad = math.huge, 0, 0
	local names = {}
	for frame = 1, 120 / dt do
		now += dt
		TrafficService.step(dt, now)
		if frame % 15 == 0 then
			local snap = TrafficService.snapshot()
			for i, car in snap do
				names[car.street] = true
				furthest = math.max(furthest, (car.position - Vector3.new(map.spawn.position.X, 0, map.spawn.position.Z)).Magnitude / 3.5)
				local edge, distance = Roads.nearestEdge(map, car.position, 300)
				if not edge or distance > math.max(edge.halfLeft, edge.halfRight) + 7 then
					offRoad += 1
				end
				for j = i + 1, #snap do
					closest = math.min(closest, (snap[j].position - car.position).Magnitude / 3.5)
				end
			end
		end
	end
	local list = {}
	for name in names do
		table.insert(list, name)
	end
	table.sort(list)
	print(string.format("traffic, 2 simulated minutes: never further than %.0f m from the arrival point, closest pass %.1f m, off-street samples %d", furthest, closest, offRoad))
	print("streets driven:", table.concat(list, ", "))
	assert(furthest < 560, "traffic wandered off across the island")
	assert(closest > 2.2, "two cars passed through each other")
end

-- The facades a player's device adds to plain buildings nearby, tried here on real ones.
do
	local FacadeDresser = require(game:GetService("StarterPlayer").StarterPlayerScripts.Client.FacadeDresser)
	assert(FacadeDresser.configure(), "the dresser found no island buildings")
	for _, spot in { { "Midtown, West 58th Street", 1723, -4733 }, { "Harlem, West 135th Street", 4800, -10200 }, { "the East Village", 1500, -900 } } do
		local position = Vector3.new(spot[2] * 3.5, 6, spot[3] * 3.5)
		local t = os.clock()
		local rounds = 0
		while rounds < 200 and FacadeDresser.step(position) > 0 do
			rounds += 1
		end
		local n, parts = FacadeDresser.counts()
		print(string.format("  facades near %-28s %d buildings dressed with %d parts in %d rounds (%.0f ms)", spot[1] .. ":", n, parts, rounds, (os.clock() - t) * 1000))
	end
	local n, parts = FacadeDresser.counts()
	assert(n > 20 and parts > 200, "hardly anything was dressed")
	local sample = Workspace.FacadeDetail:FindFirstChildWhichIsA("Folder")
	local kinds = {}
	for _, d in Workspace.FacadeDetail:GetDescendants() do
		if d:IsA("BasePart") then
			assert(d.Anchored and not d.CanCollide, "a facade part could get in the way")
			assert(d.Size.X > 0.05 and d.Size.Y > 0.05, "a facade part has no size")
		end
	end
	print("  one building's facade:", sample and #sample:GetChildren() or 0, "parts")
	-- Walking away takes them down again.
	FacadeDresser.step(Vector3.new(0, 6, 0))
	local after = select(2, FacadeDresser.counts())
	print("  after moving far away:", after, "parts left from those places")
end

-- Work beyond SoHo: deliveries and fares are to the kerbs of ordinary streets.
do
	local Server = ServerScriptService.Server
	local JobService = require(Server.JobService)
	local RoadsModule = require(game:GetService("ReplicatedStorage").Shared.Roads)
	local MapDataModule = require(game:GetService("ReplicatedStorage").Shared.MapData)
	local map = MapDataModule.get()
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Include
	params.FilterDescendantsInstances = { Workspace.Island, Workspace.Map }
	local spots = {
		{ "Times Square", 1650, -4200, true },
		{ "Harlem", 4800, -10200, true },
		{ "the Battery", -700, 2300, true },
		{ "Inwood", 6900, -16300, true },
		{ "Greene Street, SoHo", 0, 0, false },
	}
	print("work offered at:")
	for _, spot in spots do
		local position = Vector3.new(spot[2] * 3.5, 3, spot[3] * 3.5)
		local t = os.clock()
		local targets = JobService.deliveryTargets(position, nil)
		local offer, reason = JobService.rideOffer(position)
		local took = (os.clock() - t) * 1000
		assert(#targets > 0, "no delivery could be offered at " .. spot[1])
		assert(offer, "no fare could be offered at " .. spot[1] .. ": " .. tostring(reason))
		local sample = targets[math.ceil(#targets / 2)]
		print(
			string.format(
				"  %-20s %3d delivery doors, such as %s (%.0f m off); a rider on %s, %.0f m away, going %.0f m to %s. %.1f ms",
				spot[1] .. ":",
				#targets,
				sample.name,
				(Vector3.new(sample.position.X, 0, sample.position.Z) - Vector3.new(position.X, 0, position.Z)).Magnitude / 3.5,
				offer.street,
				offer.toPickup,
				offer.metres,
				offer.destinationName,
				took
			)
		)
		if spot[4] then
			-- Out of SoHo the stops are on the street itself: in the roadway, by the kerb, not inside a building.
			local onRoad, onBlock, inside = 0, 0, 0
			for _, kerb in RoadsModule.kerbPoints(map, position, 0, 500 * 3.5, true) do
				local hit = Workspace:Raycast(kerb.position + Vector3.new(0, 2000, 0), Vector3.new(0, -2100, 0), params)
				local name = hit and hit.Instance.Name or "nothing"
				if hit and hit.Position.Y > 3 then
					inside += 1
				elseif name == "Land" or name == "Asphalt" then
					onRoad += 1
				else
					onBlock += 1
				end
			end
			print(string.format("    kerb points within 500 m: %d on the roadway, %d on a sidewalk or lawn, %d under a roof", onRoad, onBlock, inside))
			assert(onRoad > (onRoad + onBlock + inside) * 0.6, "most kerb points near " .. spot[1] .. " are not on the road")
		end
	end
end

local started, failed = require(ServerScriptService.Server.Game).start()
print("services:", #started, "started")
for name, problem in failed do
	print("FAILED " .. name .. ": " .. problem)
end
task.wait(2)
print(string.format("memory with everything running: %.0f MB; instances in the place: %d", Stats:GetTotalMemoryUsageMb(), Stats.InstanceCount))
if next(failed) ~= nil then
	error("a service failed on the island place")
end
return parts
