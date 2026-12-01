--!strict
--[[
	Traffic. Cars follow the street network on the right-hand side of each street, keep a time gap to
	whatever is ahead, stop at red lights and for people in the road, and choose a street at each
	junction. The rules and numbers are the Steam game's (simulation.js):

	  every driver has a fixed cruising pace between 6 and 9 m/s, whatever the street;
	  headway 1.5 s and a standing gap of 2.5 m;
	  acceleration capped at 1.6 to 2.6 m/s^2, braking a first-order lag with no cap;
	  at a junction: no U-turn, straight on is three times as likely, wider streets attract.

	All distances inside this module are metres; they become studs only when a car is placed.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")

local Clock = require(ReplicatedStorage.Shared.Clock)
local Config = require(ReplicatedStorage.Shared.Config)
local MapData = require(ReplicatedStorage.Shared.MapData)
local Roads = require(ReplicatedStorage.Shared.Roads)
local CarBuilder = require(script.Parent.CarBuilder)
local VehicleService = require(script.Parent.VehicleService)

local TrafficService = {}

local S = Config.StudsPerMeter

type Curve = {
	p0: Vector3,
	p1: Vector3,
	p2: Vector3,
	length: number,
	travelled: number,
	resume: number,
	node: number,
	from: number, -- the edge the car came in on
}
type Car = {
	root: BasePart,
	published: Vector3, -- the velocity last sent to players' devices
	rideHeight: number,
	halfLength: number, -- metres
	edge: MapData.Edge,
	forward: boolean,
	s: number, -- metres from the end it set out from
	offset: number, -- studs right of the centreline
	speed: number, -- m/s
	cruise: number,
	pace: number, -- 0 to 1: how brisk this driver is
	nextEdge: MapData.Edge?,
	nextForward: boolean,
	turn: number, -- radians of the coming turn
	curve: Curve?,
	wait: number,
	amber: boolean?, -- the decision made when this light went yellow
	position: Vector3,
	direction: Vector3,
}

local cars: { Car } = {}
local sinceRecall = 0
local map: MapData.Map
local random = Random.new(404)
local folder: Folder

local function endNode(edge: MapData.Edge, forward: boolean): number
	return if forward then edge.b else edge.a
end

local function laneOffset(edge: MapData.Edge, forward: boolean, pick: number): number
	local lanes = if forward then edge.forward else edge.backward
	if #lanes == 0 then
		return 0
	end
	return lanes[1 + (pick % #lanes)]
end

--- The direction of travel at the start (`atStart`) or end of an edge when driven `forward` or not.
local function heading(edge: MapData.Edge, forward: boolean, atStart: boolean): Vector3
	local length = edge.length
	local distance = if atStart then math.min(6, length * 0.3) else math.max(length - 6, length * 0.7)
	local _, dir = Roads.onEdge(edge, forward, distance, 0)
	return dir
end

local function armAt(edge: MapData.Edge, node: number): MapData.Arm?
	local junctionIndex = map.nodes[node].junction
	if not junctionIndex then
		return nil
	end
	for _, arm in map.junctions[junctionIndex].arms do
		if arm.edge == edge.index then
			return arm
		end
	end
	return nil
end

type Option = { edge: MapData.Edge, forward: boolean, weight: number, turn: number }

--- Chooses the street to take from the end of the one a car is on.
local function chooseNext(car: Car)
	local node = endNode(car.edge, car.forward)
	local arriving = heading(car.edge, car.forward, false)
	local total = 0
	local options: { Option } = {}
	for _, index in map.nodes[node].edges do
		local edge = map.edges[index]
		if edge ~= car.edge then
			local forward: boolean = edge.a == node
			-- A one-way street can only be entered at its start.
			if forward or not edge.oneway then
				local leaving = heading(edge, forward, true)
				local turn =
					math.atan2(arriving.X * leaving.Z - arriving.Z * leaving.X, arriving:Dot(leaving))
				-- No U-turns.
				if math.abs(turn) < 2.6 then
					local thisWidth = car.edge.halfLeft + car.edge.halfRight
					local nextWidth = edge.halfLeft + edge.halfRight
					local weight = (if math.abs(turn) < 0.25 then 3 else 1)
						* math.clamp(nextWidth / thisWidth, 0.5, 2.5)
					total += weight
					local option: Option =
						{ edge = edge, forward = forward :: boolean, weight = weight, turn = turn }
					table.insert(options, option)
				end
			end
		end
	end
	car.nextEdge = nil
	car.turn = 0
	if total <= 0 then
		return
	end
	local cursor = random:NextNumber() * total
	for _, option in options do
		cursor -= option.weight
		if cursor <= 0 then
			car.nextEdge = option.edge
			car.nextForward = option.forward
			car.turn = option.turn
			return
		end
	end
end

local function place(car: Car, edge: MapData.Edge, forward: boolean, s: number)
	car.edge = edge
	car.forward = forward
	car.s = s
	car.offset = laneOffset(edge, forward, random:NextInteger(0, 3))
	car.curve = nil
	car.amber = nil
	chooseNext(car)
	local position, direction = Roads.onEdge(edge, forward, s * S, car.offset)
	car.position = position
	car.direction = direction
end

--- Where traffic gathers: around each player, or round the arrival point while nobody is here.
local function focusPoints(): { Vector3 }
	local points: { Vector3 } = {}
	for _, player in Players:GetPlayers() do
		local character = player.Character
		local root = character and character:FindFirstChild("HumanoidRootPart")
		if root and root:IsA("BasePart") then
			table.insert(points, Vector3.new(root.Position.X, 0, root.Position.Z))
		end
	end
	if #points == 0 then
		table.insert(points, Vector3.new(map.spawn.position.X, 0, map.spawn.position.Z))
	end
	return points
end

local NEAR = 420 -- metres: traffic is kept within this of somebody
local FAR = 520 -- metres: a car further than this from everybody is brought back

local function distanceToFocus(position: Vector3, points: { Vector3 }): number
	local best = math.huge
	for _, point in points do
		best = math.min(best, (position - point).Magnitude)
	end
	return best / S
end

--[[
	Puts a car on a street near somebody. `inView` allows it to appear close by (used once, when the
	server starts and nobody is looking); otherwise it joins at least 150 m off, so cars are not seen
	popping into the road.
]]
local function enterMap(car: Car, inView: boolean)
	local points = focusPoints()
	local nearest = if inView then 30 else 150
	for attempt = 1, 24 do
		local focus = points[random:NextInteger(1, #points)]
		local candidates = Roads.edgesNear(map, focus, NEAR * S)
		if #candidates == 0 then
			continue
		end
		local edge = candidates[random:NextInteger(1, #candidates)]
		local length = edge.length / S
		if length < 20 then
			continue
		end
		local forward = edge.oneway or random:NextNumber() < 0.5
		local s = length * random:NextNumber(0.15, 0.85)
		local position = Roads.onEdge(edge, forward, s * S, laneOffset(edge, forward, 0))
		local away = distanceToFocus(position, points)
		-- Later attempts settle for a spot that is merely not on top of anyone.
		if away > NEAR or away < (if attempt > 16 then 40 else nearest) then
			continue
		end
		local clear = true
		for _, other in cars do
			if other ~= car and (other.position - position).Magnitude < 9 * S then
				clear = false
				break
			end
		end
		if clear then
			place(car, edge, forward, s)
			car.speed = car.cruise * 0.6
			return
		end
	end
	-- Nowhere suitable was found (an empty corner of the map): leave the car where it is, stopped.
	car.speed = 0
end

-- Whatever is in a car's path: other traffic, cars people drive or have left in the road, and people.
type Obstacle = { position: Vector3, halfLength: number, person: boolean }
local obstacles: { Obstacle } = {}

local function gatherObstacles()
	table.clear(obstacles)
	for _, car in cars do
		table.insert(obstacles, { position = car.position, halfLength = car.halfLength, person = false })
	end
	for model, car in VehicleService.all() do
		if model.Parent then
			local halfLength = ((model:GetAttribute("HalfLength") :: number?) or 8) / S
			table.insert(obstacles, { position = car.root.Position, halfLength = halfLength, person = false })
		end
	end
	for _, player in Players:GetPlayers() do
		local character = player.Character
		local root = character and character:FindFirstChild("HumanoidRootPart")
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		if root and root:IsA("BasePart") and humanoid and humanoid.SeatPart == nil then
			table.insert(obstacles, { position = root.Position, halfLength = 0.4, person = true })
		end
	end
end

--- The fastest this car may go given what is ahead of it, in m/s.
local function leaderLimit(car: Car, desired: number): number
	local limit = desired
	local reach = car.halfLength + 7.5 + 1.5 * math.max(car.speed, desired)
	local right = Roads.rightOf(car.direction)
	for _, obstacle in obstacles do
		local offset = obstacle.position - car.position
		local along = (offset.X * car.direction.X + offset.Z * car.direction.Z) / S
		if along > 0.5 and along < reach + obstacle.halfLength then
			local across = math.abs(offset.X * right.X + offset.Z * right.Z) / S
			if obstacle.person then
				if along < 11 and across < 2.4 then
					limit = math.min(limit, math.max(0, (along - car.halfLength - 2.2) * 1.2))
				end
			elseif across < 1.95 then
				local gap = along - car.halfLength - obstacle.halfLength
				limit =
					math.min(limit, math.max(0, (gap - Config.Traffic.StandingGap) / Config.Traffic.Headway))
			end
		end
	end
	return limit
end

local function bezier(curve: Curve, t: number): (Vector3, Vector3)
	local u = 1 - t
	local position = curve.p0 * (u * u) + curve.p1 * (2 * u * t) + curve.p2 * (t * t)
	local tangent = (curve.p1 - curve.p0) * (2 * u) + (curve.p2 - curve.p1) * (2 * t)
	return position, if tangent.Magnitude > 1e-4 then tangent.Unit else Vector3.zAxis
end

local function step(car: Car, dt: number, now: number)
	local edge = car.edge
	local length = edge.length / S
	local toEnd = length - car.s
	local desired = car.cruise

	-- Lights and corners at the end of this street.
	local node = endNode(edge, car.forward)
	local arm = armAt(edge, node)
	local box = 3 -- metres from the node at which the turn through the junction begins
	if arm and not car.curve then
		box = arm.cross / S + 1.5
		local junctionIndex = map.nodes[node].junction
		if junctionIndex then
			local light0: Roads.Light, light1: Roads.Light = Roads.lights(map.junctions[junctionIndex], now)
			local light: Roads.Light = if arm.group == 0 then light0 else light1
			local room = toEnd - arm.stop / S - car.halfLength
			local braking = 1.8 + 0.6 * car.pace
			local stop = false
			if room > -1 then
				if light == "red" then
					stop = true
				elseif light == "yellow" then
					if car.amber == nil then
						car.amber = room >= 0.45 * car.speed + car.speed * car.speed / (2 * braking)
					end
					stop = car.amber == true
				else
					car.amber = nil
				end
			end
			if stop and room < 45 then
				local r = math.max(0, room)
				desired = math.min(desired, math.sqrt(2 * braking * r + 1) - 1, 1.1 * r)
			end
		end
	end
	if math.abs(car.turn) >= 0.6 then
		desired = math.min(desired, math.sqrt((3.5 + car.pace) ^ 2 + 3.6 * math.max(0, toEnd - 4)))
	end
	if car.nextEdge == nil and toEnd < 30 then
		-- A street that leaves the map: run off the end of it.
		desired = math.max(desired, car.cruise)
	end

	desired = leaderLimit(car, desired)

	-- After a stop a driver takes a moment to move off.
	if car.speed < 0.05 and desired > 0.3 then
		car.wait += dt
		if car.wait < 0.35 + 0.45 * (1 - car.pace) then
			desired = 0
		end
	else
		car.wait = 0
	end

	local change = (desired - car.speed) * (1 - math.exp(-2.8 * dt))
	car.speed = math.max(0, car.speed + math.min(change, (1.6 + car.pace) * dt))
	local moved = car.speed * dt

	local curve = car.curve
	if curve then
		curve.travelled += moved
		if curve.travelled >= curve.length then
			car.curve = nil
			car.s = curve.resume + (curve.travelled - curve.length)
			car.position, car.direction = Roads.onEdge(car.edge, car.forward, car.s * S, car.offset)
		else
			car.position, car.direction = bezier(curve, curve.travelled / curve.length)
		end
	else
		car.s += moved
		if car.s >= length - box then
			local nextEdge = car.nextEdge
			if not nextEdge then
				if car.s >= length then
					enterMap(car, false)
				else
					car.position, car.direction = Roads.onEdge(edge, car.forward, car.s * S, car.offset)
				end
			else
				-- Sweep through the junction on a curve from this lane to the lane of the street chosen.
				local nextForward = car.nextForward
				local nextArm = armAt(nextEdge, node)
				local nextBox =
					math.min(if nextArm then nextArm.cross / S + 1.5 else 3, nextEdge.length / S * 0.4)
				local nextOffset = laneOffset(nextEdge, nextForward, random:NextInteger(0, 3))
				local p0, d0 = Roads.onEdge(edge, car.forward, (length - box) * S, car.offset)
				local p2, d2 = Roads.onEdge(nextEdge, nextForward, nextBox * S, nextOffset)
				-- The corner of the two lane lines; for a straight run, half way.
				local denominator = d0.X * d2.Z - d0.Z * d2.X
				local p1 = (p0 + p2) / 2
				if math.abs(denominator) > 0.15 then
					local k = ((p2.X - p0.X) * d2.Z - (p2.Z - p0.Z) * d2.X) / denominator
					if k > 0 and k < 60 * S then
						p1 = p0 + d0 * k
					end
				end
				local curveLength = ((p1 - p0).Magnitude + (p2 - p1).Magnitude) / S
				-- One stream through a junction at a time: keep out while a car that came in from another
				-- street is still crossing it. A car from the same street may follow once the one ahead
				-- is a good car's length into its turn.
				local blocked = false
				for _, other in cars do
					local theirs = other.curve
					if
						other ~= car
						and theirs
						and theirs.node == node
						and theirs.travelled < theirs.length * 0.85
					then
						if theirs.from ~= edge.index or theirs.travelled < 8 then
							blocked = true
							break
						end
					end
				end
				if blocked then
					car.s = length - box - 0.01
					car.speed = 0
					car.position, car.direction = Roads.onEdge(edge, car.forward, car.s * S, car.offset)
					local held = Vector3.new(car.position.X, car.rideHeight, car.position.Z)
					car.root.CFrame = CFrame.lookAt(held, held + car.direction)
					return
				end
				local overshoot = car.s - (length - box)
				car.edge = nextEdge
				car.forward = nextForward
				car.offset = nextOffset
				car.amber = nil
				car.curve = {
					p0 = p0,
					p1 = p1,
					p2 = p2,
					length = math.max(0.5, curveLength),
					travelled = overshoot,
					resume = nextBox,
					node = node,
					from = edge.index,
				}
				car.s = nextBox
				chooseNext(car)
				car.position, car.direction =
					bezier(car.curve :: Curve, math.clamp(overshoot / math.max(0.5, curveLength), 0, 1))
			end
		else
			car.position, car.direction = Roads.onEdge(edge, car.forward, car.s * S, car.offset)
		end
	end

	local at = Vector3.new(car.position.X, car.rideHeight, car.position.Z)
	car.root.CFrame = CFrame.lookAt(at, at + car.direction)

	-- Players' devices glide each car along this velocity between the positions the server sends
	-- (Client/TrafficSmoothing). It is only re-sent when it has changed enough to matter.
	local velocity = car.direction * (car.speed * S)
	if (velocity - car.published).Magnitude > 1.5 then
		car.published = velocity
		car.root:SetAttribute("Velocity", velocity)
	end
end

--- Advances every car by `dt` seconds. `at` is the time the lights are read at (the shared clock by default).
function TrafficService.step(dt: number, at: number?)
	gatherObstacles()
	local now = at or Clock.now()
	for _, car in cars do
		step(car, dt, now)
	end
	-- Now and then, bring back any car that has driven off beyond everybody.
	sinceRecall += dt
	if sinceRecall > 2 then
		sinceRecall = 0
		local points = focusPoints()
		for _, car in cars do
			if distanceToFocus(car.position, points) > FAR then
				enterMap(car, false)
			end
		end
	end
end

function TrafficService.count(): number
	return #cars
end

--- For tests: where each car is, how fast it is going (m/s) and whether it is turning through a junction.
function TrafficService.snapshot(): { { position: Vector3, speed: number, street: string, turning: boolean } }
	local out = {}
	for _, car in cars do
		table.insert(
			out,
			{ position = car.position, speed = car.speed, street = car.edge.name, turning = car.curve ~= nil }
		)
	end
	return out
end

function TrafficService.spawnAll()
	map = MapData.get()
	local made = Instance.new("Folder")
	made.Name = "Traffic"
	made.Parent = Workspace
	folder = made
	for index = 1, Config.Traffic.Cars do
		-- Cabs are about three in ten of what moves in SoHo by day.
		local taxi = index % 10 < 3
		local kind = if taxi then "sedan" else CarBuilder.randomKind(random, false)
		local model = CarBuilder.build({
			kind = kind,
			paint = if taxi then CarBuilder.TAXI_YELLOW else CarBuilder.randomPaint(random),
			taxi = taxi,
			drivable = false,
			label = if taxi then "Cab" else nil,
		})
		local root = model.PrimaryPart :: BasePart
		local pace = random:NextNumber()
		local car: Car = {
			root = root,
			published = Vector3.zero,
			rideHeight = (model:GetAttribute("RideHeight") :: number?) or 2,
			halfLength = ((model:GetAttribute("HalfLength") :: number?) or 8) / S,
			edge = map.edges[1],
			forward = true,
			s = 0,
			offset = 0,
			speed = 0,
			cruise = Config.Traffic.CruiseMin + (Config.Traffic.CruiseMax - Config.Traffic.CruiseMin) * pace,
			pace = pace,
			nextEdge = nil,
			nextForward = true,
			turn = 0,
			curve = nil,
			wait = 0,
			amber = nil,
			position = Vector3.zero,
			direction = Vector3.zAxis,
		}
		table.insert(cars, car)
		enterMap(car, true)
		local at = Vector3.new(car.position.X, car.rideHeight, car.position.Z)
		root.CFrame = CFrame.lookAt(at, at + car.direction)
		model.Parent = folder
	end
end

function TrafficService.start()
	TrafficService.spawnAll()
	RunService.Heartbeat:Connect(function(dt: number)
		TrafficService.step(math.min(dt, 0.1))
	end)
end

return TrafficService
