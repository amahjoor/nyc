--!strict
--[[
	Paid work, with the Steam game's rules and wording.

	SPECIAL DELIVERY (simulation.js). A destination more than 45 m away and not the last one; a timer of
	clamp(55 + d/7, 65, 180) seconds; pay of (120 + 0.45 d) rounded to $5, plus up to $50 for time left;
	delivered by coming to a stop within 10 m, on foot or in a car.

	FOOD COURIER (driver-work.js). On foot. Collect an order at the door of one of the eight nearest
	places that serve food, and carry it to a named door 55 m or more away. Pay is 8 + ceil(0.018 m)
	dollars plus a tip of up to $6 for time left, within 100 + ceil((m + metres to the pickup) / 3.2)
	seconds.

	D RIDE (driver-work.js). You must be at the wheel. A rider waits at one of the ten nearest kerb
	points more than 20 m off; stop beside them, wait two seconds for the door, then take them to a
	named door. The fare is 7 + ceil(0.022 m) dollars for the metres from pickup to drop-off, and the
	trip must be done within 100 + ceil((m + metres to the pickup) / 3.2) seconds.

	One job at a time, and it is not kept if you leave.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Clock = require(ReplicatedStorage.Shared.Clock)
local Config = require(ReplicatedStorage.Shared.Config)
local MapData = require(ReplicatedStorage.Shared.MapData)
local Money = require(ReplicatedStorage.Shared.Money)
local Net = require(ReplicatedStorage.Shared.Net)
local Roads = require(ReplicatedStorage.Shared.Roads)
local Diagnostics = require(script.Parent.Diagnostics)
local Figures = require(script.Parent.Figures)
local PlayerData = require(script.Parent.PlayerData)
local VehicleService = require(script.Parent.VehicleService)

local JobService = {}

export type Job = {
	kind: "delivery" | "ride" | "courier",
	stage: "pickup" | "dropoff",
	name: string,
	position: Vector3,
	radius: number, -- metres
	started: number,
	deadline: number,
	total: number,
	reward: number,
	-- rides only
	destinationName: string?,
	destination: Vector3?,
	rider: Figures.Figure?,
	boarding: number?, -- when the rider began getting in
}

local jobs: { [Player]: Job } = {}
local lastTarget: { [Player]: string } = {}
local random = Random.new()
local S = Config.StudsPerMeter

local RIDE_RADIUS = 9
-- Shops, kerb points and delivery doors are surveyed only in SoHo. Near it they are where work is;
-- anywhere else on the island a delivery or a fare is to a street: a place to pull over halfway
-- along a block, named for the street and the one that crosses it (Roads.kerbPoints).
local WORK_REACH = 1600 -- metres: how far off a SoHo door or kerb point can be and still be offered
local SOHO_NEAR = 700 -- metres: nearer SoHo's doors than this, they are used and not the street
local FAR_FROM_WORK = "Work is in SoHo for now. Head downtown and try again."
local KITCHENS_IN_SOHO = "Food orders are in SoHo for now. Deliveries and fares are offered anywhere."
local RIDE_STOPPED = 0.5 -- m/s

local function rootOf(player: Player): BasePart?
	local character = player.Character
	local root = character and character:FindFirstChild("HumanoidRootPart")
	return if root and root:IsA("BasePart") then root else nil
end

local function flat(position: Vector3): Vector3
	return Vector3.new(position.X, 0, position.Z)
end

local function metresBetween(a: Vector3, b: Vector3): number
	return (flat(a) - flat(b)).Magnitude / S
end

--- Timer in seconds and pay in dollars for a delivery over a straight-line distance in metres.
function JobService.terms(metres: number): (number, number)
	local timer = math.round(math.clamp(55 + metres / 7, Config.Delivery.TimerMin, Config.Delivery.TimerMax))
	local reward = math.round((120 + 0.45 * metres) / 5) * 5
	return timer, reward
end

--- The bonus for time left when a delivery is made.
function JobService.bonus(timeLeft: number, total: number): number
	return math.round(math.clamp(timeLeft / total, 0, 1) * 50 / 5) * 5
end

--- Fare in dollars and time allowed in seconds for a ride of `metres`, starting `toPickup` metres from the rider.
function JobService.fare(metres: number, toPickup: number): (number, number)
	return 7 + math.ceil(0.022 * metres), 100 + math.ceil((metres + toPickup) / 3.2)
end

local function toast(player: Player, text: string, seconds: number?)
	Net.event("Toast"):FireClient(player, text, seconds)
end

local function publish(player: Player, job: Job)
	local profile = PlayerData.get(player)
	Net.event("Job"):FireClient(player, "active", {
		kind = job.kind,
		stage = job.stage,
		name = job.name,
		position = job.position,
		radius = job.radius,
		deadline = job.deadline,
		total = job.total,
		reward = job.reward,
		number = (if profile then profile.deliveries else 0) + 1,
	})
end

function JobService.active(player: Player): Job?
	return jobs[player]
end

local function clear(player: Player)
	local job = jobs[player]
	if job and job.rider then
		job.rider.model:Destroy()
	end
	jobs[player] = nil
end

local function fail(player: Player, message: string?)
	if not jobs[player] then
		return
	end
	Diagnostics.note("job", "a job ended without pay: " .. (message or "the player died"))
	clear(player)
	Net.event("Job"):FireClient(player, "failed", nil)
	if message then
		toast(player, message, 6)
	end
end

export type Spot = { name: string, position: Vector3 }

--- Where a delivery from a point could go: named doors in and near SoHo, the kerbs of nearby streets elsewhere.
function JobService.deliveryTargets(position: Vector3, avoid: string?): { Spot }
	local map = MapData.get()
	local nearest = math.huge
	local candidates: { Spot } = {}
	for _, minimum in { Config.Delivery.MinDistance, 20 } do
		local function consider(name: string, at: Vector3)
			local metres = metresBetween(at, position)
			nearest = math.min(nearest, metres)
			-- A destination has to be reachable in the time: nothing more than a mile off.
			if metres > minimum and metres <= WORK_REACH and name ~= avoid then
				table.insert(candidates, { name = name, position = at })
			end
		end
		for _, point in map.missionPoints do
			consider(point.name, point.position)
		end
		-- The doorsteps of named shop fronts are destinations too, 3.2 m out from the wall.
		for _, place in map.places do
			consider(place.name, place.position + place.normal * (1.4 * S))
		end
		if #candidates > 0 then
			break
		end
	end
	if map.island and nearest > SOHO_NEAR then
		candidates = {}
		local kerbs = Roads.kerbPoints(map, position, Config.Delivery.MinDistance * S, 500 * S, true)
		for _, kerb in kerbs do
			if kerb.name ~= avoid then
				table.insert(candidates, { name = kerb.name, position = kerb.position })
			end
		end
	end
	return candidates
end

function JobService.beginDelivery(player: Player): Job?
	if jobs[player] then
		toast(player, "Finish your current delivery first.")
		return nil
	end
	local root = rootOf(player)
	if not root then
		return nil
	end
	local candidates = JobService.deliveryTargets(root.Position, lastTarget[player])
	if #candidates == 0 then
		toast(player, FAR_FROM_WORK, 6)
		return nil
	end
	local target = candidates[random:NextInteger(1, #candidates)]
	local metres = metresBetween(target.position, root.Position)
	local timer, reward = JobService.terms(metres)
	local now = Clock.now()
	local job: Job = {
		kind = "delivery",
		stage = "dropoff",
		name = target.name,
		position = flat(target.position),
		radius = Config.Delivery.Radius,
		started = now,
		deadline = now + timer,
		total = timer,
		reward = reward,
	}
	jobs[player] = job
	lastTarget[player] = target.name
	publish(player, job)
	Diagnostics.note("job", "a delivery was started")
	toast(
		player,
		string.format("Delivery accepted: %s. Follow the orange marker and stop inside it.", job.name),
		7
	)
	return job
end

--- Pay in dollars and time allowed in seconds for a food order carried `metres`, collected `toPickup` metres away.
function JobService.courier(metres: number, toPickup: number): (number, number)
	return 8 + math.ceil(0.018 * metres), 100 + math.ceil((metres + toPickup) / 3.2)
end

local EATING = { food = true, cafe = true, dining = true }

function JobService.beginCourier(player: Player): Job?
	if jobs[player] then
		toast(player, "Finish your current job first.")
		return nil
	end
	local root = rootOf(player)
	if not root then
		return nil
	end
	local map = MapData.get()
	local kitchens: { { place: MapData.Place, metres: number } } = {}
	for _, place in map.places do
		if EATING[place.group] then
			table.insert(kitchens, { place = place, metres = metresBetween(place.position, root.Position) })
		end
	end
	table.sort(kitchens, function(a, b)
		return a.metres < b.metres
	end)
	if #kitchens > 0 and kitchens[1].metres > WORK_REACH then
		toast(player, if map.island then KITCHENS_IN_SOHO else FAR_FROM_WORK, 6)
		return nil
	end
	if #kitchens == 0 then
		toast(player, "No kitchen nearby has an order waiting.")
		return nil
	end
	local chosen = kitchens[random:NextInteger(1, math.min(8, #kitchens))]
	local doors: { { name: string, position: Vector3, metres: number } } = {}
	for _, place in map.places do
		local metres = metresBetween(place.position, chosen.place.position)
		if place ~= chosen.place and metres >= 55 and metres <= 1400 then
			table.insert(doors, { name = place.name, position = flat(place.position), metres = metres })
		end
	end
	if #doors == 0 then
		toast(player, "No kitchen nearby has an order waiting.")
		return nil
	end
	local door = doors[random:NextInteger(1, #doors)]
	local pay, allowed = JobService.courier(door.metres, chosen.metres)
	local now = Clock.now()
	local job: Job = {
		kind = "courier",
		stage = "pickup",
		name = chosen.place.name,
		position = flat(chosen.place.position),
		radius = 3.4,
		started = now,
		deadline = now + allowed,
		total = allowed,
		reward = pay,
		destinationName = door.name,
		destination = door.position,
	}
	jobs[player] = job
	publish(player, job)
	Diagnostics.note("job", "a food order was started")
	toast(player, string.format("Order ready at %s for %s. Collect it on foot.", job.name, door.name), 7)
	return job
end

export type RideOffer = {
	pickup: Vector3,
	kerb: Vector3, -- towards the sidewalk the rider waits on
	street: string,
	toPickup: number, -- metres
	destination: Vector3,
	destinationName: string,
	metres: number,
}

--- A rider for a driver at a point: where they wait and where they want to go. Nil with the reason if nobody is about.
function JobService.rideOffer(position: Vector3): (RideOffer?, string?)
	local map = MapData.get()

	-- The rider waits at one of the ten nearest kerb points more than 20 m away.
	local near: { { position: Vector3, kerb: Vector3, metres: number, street: string? } } = {}
	for _, slot in map.parking do
		local metres = metresBetween(slot.position, position)
		if metres > 20 then
			table.insert(near, { position = slot.position, kerb = slot.kerb, metres = metres })
		end
	end
	table.sort(near, function(a, b)
		return a.metres < b.metres
	end)
	local onTheStreet = map.island and (#near == 0 or near[1].metres > SOHO_NEAR)
	if onTheStreet then
		near = {}
		for _, kerb in Roads.kerbPoints(map, position, 30 * S, 400 * S, true) do
			table.insert(
				near,
				{ position = kerb.position, kerb = kerb.kerb, metres = kerb.away / S, street = kerb.street }
			)
		end
	end
	if #near > 0 and near[1].metres > WORK_REACH then
		return nil, FAR_FROM_WORK
	end
	if #near == 0 then
		return nil, "Nobody nearby needs a ride just now."
	end
	local chosen = near[random:NextInteger(1, math.min(10, #near))]
	local pickup = flat(chosen.position)

	-- They want to go to a named door some way off or, out of SoHo and now and then from it, to a street.
	local doors: { { name: string, position: Vector3, metres: number } } = {}
	if map.island and (onTheStreet or random:NextNumber() < 0.3) then
		for _, kerb in Roads.kerbPoints(map, pickup, 350 * S, 1800 * S, true) do
			table.insert(doors, { name = kerb.name, position = kerb.position, metres = kerb.away / S })
		end
	end
	if #doors == 0 then
		for _, place in map.places do
			local door = place.position + place.normal * (1.4 * S)
			local metres = metresBetween(door, pickup)
			if metres >= 120 and metres <= 1400 then
				table.insert(doors, { name = place.name, position = flat(door), metres = metres })
			end
		end
	end
	if #doors == 0 then
		return nil, "Nobody nearby needs a ride just now."
	end
	local door = doors[random:NextInteger(1, #doors)]
	local street: string = chosen.street or ""
	if street == "" then
		local edge = Roads.nearestEdge(map, pickup, 40 * S)
		street = if edge then edge.name else "the kerb"
	end
	return {
		pickup = pickup,
		kerb = chosen.kerb,
		street = street,
		toPickup = chosen.metres,
		destination = door.position,
		destinationName = door.name,
		metres = door.metres,
	},
		nil
end

function JobService.beginRide(player: Player): Job?
	if jobs[player] then
		toast(player, "Finish your current job first.")
		return nil
	end
	local root = rootOf(player)
	local car = VehicleService.drivenBy(player)
	if not root or not car then
		toast(player, "Get behind the wheel to take fares. Your yellow cab is at the kerb.", 5)
		return nil
	end
	local offer, reason = JobService.rideOffer(root.Position)
	if not offer then
		toast(player, reason or "Nobody nearby needs a ride just now.", 6)
		return nil
	end
	local pickup = offer.pickup
	local fare, allowed = JobService.fare(offer.metres, offer.toPickup)
	local now = Clock.now()

	-- The rider stands on the sidewalk beside the kerb point, facing the street.
	local rider = Figures.make(random, "Rider")
	if rider then
		local kerb = offer.kerb
		local standing = pickup + kerb * (2.4 * S)
		local height = Config.SidewalkHeight + Figures.standingHeight(rider)
		local at = Vector3.new(standing.X, height, standing.Z)
		rider.root.Anchored = true
		rider.model:PivotTo(CFrame.lookAt(at, at - kerb))
		rider.model.Parent = Workspace
		Figures.play(rider, Figures.IDLE, 1)
	end

	local job: Job = {
		kind = "ride",
		stage = "pickup",
		name = offer.street,
		position = pickup,
		radius = RIDE_RADIUS,
		started = now,
		deadline = now + allowed,
		total = allowed,
		reward = fare,
		destinationName = offer.destinationName,
		destination = offer.destination,
		rider = rider,
	}
	jobs[player] = job
	publish(player, job)
	Diagnostics.note("job", "a ride was started; rider figure made: " .. tostring(rider ~= nil))
	toast(
		player,
		string.format(
			"Rider waiting on %s, going to %s. %s fare. Stop beside them.",
			job.name,
			offer.destinationName,
			Money.format(fare)
		),
		7
	)
	return job
end

local function check(player: Player, job: Job)
	local now = Clock.now()
	if now >= job.deadline then
		fail(
			player,
			if job.kind == "ride"
				then "The rider canceled the late trip."
				elseif job.kind == "courier" then "The order went cold. Open Work for another."
				else "Delivery timed out. Open Work for another offer."
		)
		return
	end
	local root = rootOf(player)
	if not root then
		return
	end
	local metres = metresBetween(root.Position, job.position)
	local speed = root.AssemblyLinearVelocity.Magnitude / S

	if job.kind == "delivery" then
		if metres <= job.radius and speed < Config.Delivery.MaxSpeed then
			clear(player)
			local payout = job.reward + JobService.bonus(job.deadline - now, job.total)
			PlayerData.addCash(player, payout)
			PlayerData.addDelivery(player)
			Net.event("Job"):FireClient(player, "complete", { kind = "delivery", payout = payout })
			Diagnostics.note("job", "a delivery was completed")
			toast(player, string.format("Delivery complete. +%s.", Money.format(payout)), 7)
		end
		return
	end

	if job.kind == "courier" then
		local character = player.Character
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		if metres > job.radius or not humanoid or humanoid.SeatPart ~= nil then
			return
		end
		if job.stage == "pickup" and job.destination and job.destinationName then
			job.stage = "dropoff"
			job.name = job.destinationName
			job.position = job.destination
			publish(player, job)
			toast(player, string.format("Order collected. Hand the bag to %s.", job.name), 6)
		elseif job.stage == "dropoff" then
			clear(player)
			local tip = math.round(6 * math.clamp((job.deadline - now) / job.total, 0, 1))
			local payout = job.reward + tip
			PlayerData.addCash(player, payout)
			Net.event("Job"):FireClient(player, "complete", { kind = "courier", payout = payout })
			Diagnostics.note("job", "a food order was completed")
			toast(
				player,
				string.format(
					"%s received the order. +%s including %s tip.",
					job.name,
					Money.format(payout),
					Money.format(tip)
				),
				7
			)
		end
		return
	end

	-- A ride needs its driver at the wheel throughout.
	if not VehicleService.drivenBy(player) then
		fail(player, "Ride canceled. You left the driving seat or lost the car.")
		return
	end
	local stopped = metres <= job.radius and speed < RIDE_STOPPED
	if job.stage == "pickup" then
		if not stopped then
			job.boarding = nil
		elseif not job.boarding then
			job.boarding = now
		elseif now - job.boarding >= 2 and job.destination and job.destinationName then
			-- The door closes; on to the destination.
			if job.rider then
				job.rider.model:Destroy()
				job.rider = nil
			end
			job.stage = "dropoff"
			job.name = job.destinationName
			job.position = job.destination
			job.boarding = nil
			publish(player, job)
			toast(player, string.format("Rider aboard. Take them to %s.", job.name), 6)
		end
	elseif stopped then
		clear(player)
		PlayerData.addCash(player, job.reward)
		Net.event("Job"):FireClient(player, "complete", { kind = "ride", payout = job.reward })
		Diagnostics.note("job", "a ride was completed")
		toast(player, string.format("Ride complete. +%s fare.", Money.format(job.reward)), 7)
	end
end

function JobService.start()
	Net.event("StartJob").OnServerEvent:Connect(function(player: Player, kind: unknown)
		if kind == "ride" then
			JobService.beginRide(player)
		elseif kind == "courier" then
			JobService.beginCourier(player)
		else
			JobService.beginDelivery(player)
		end
	end)
	Players.PlayerRemoving:Connect(function(player)
		clear(player)
		lastTarget[player] = nil
	end)
	local function watch(player: Player)
		player.CharacterAdded:Connect(function(character)
			local humanoid = character:WaitForChild("Humanoid", 10)
			if humanoid and humanoid:IsA("Humanoid") then
				humanoid.Died:Connect(function()
					fail(player, nil)
				end)
			end
		end)
	end
	Players.PlayerAdded:Connect(watch)
	for _, player in Players:GetPlayers() do
		watch(player)
	end
	task.spawn(function()
		while true do
			task.wait(0.2)
			for player, job in jobs do
				check(player, job)
			end
		end
	end)
end

return JobService
