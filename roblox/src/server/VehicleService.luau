--!strict
--[[
	The cars a player can drive. They stand parked at the kerb, anchored. Getting in (F, as in the
	Steam game) seats the player, frees the car and hands its physics to that player's client, which
	runs the handling model. Getting out parks it where it stops.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Config = require(ReplicatedStorage.Shared.Config)
local MapData = require(ReplicatedStorage.Shared.MapData)
local Net = require(ReplicatedStorage.Shared.Net)
local CarBuilder = require(script.Parent.CarBuilder)
local Diagnostics = require(script.Parent.Diagnostics)

local VehicleService = {}

export type Car = {
	model: Model,
	root: BasePart,
	seat: VehicleSeat,
	prompt: ProximityPrompt,
	upright: AlignOrientation,
	driver: Player?,
	owner: Player?, -- nil for a car anyone may take
	home: CFrame,
	rideHeight: number,
	settling: number,
}

local cars: { [Model]: Car } = {}
local folder: Folder? = nil
local groundParams = RaycastParams.new()

--- The height of the street or sidewalk under a point, or nil off the map.
function VehicleService.groundBelow(position: Vector3): number?
	local hit = Workspace:Raycast(position + Vector3.new(0, 12, 0), Vector3.new(0, -80, 0), groundParams)
	return if hit then hit.Position.Y else nil
end

local function level(cframe: CFrame): CFrame
	local look = cframe.LookVector
	local flat = Vector3.new(look.X, 0, look.Z)
	if flat.Magnitude < 1e-3 then
		flat = Vector3.new(0, 0, -1)
	end
	return CFrame.lookAt(cframe.Position, cframe.Position + flat.Unit)
end

--- Stands a car on the ground where it is, level, and anchors it.
local function park(car: Car)
	local root = car.root
	pcall(function()
		root:SetNetworkOwner(nil)
	end)
	root.AssemblyLinearVelocity = Vector3.zero
	root.AssemblyAngularVelocity = Vector3.zero
	local flat = level(root.CFrame)
	local ground = VehicleService.groundBelow(flat.Position)
	if ground == nil or flat.Position.Y < -40 then
		flat = car.home
	else
		flat = flat - flat.Position + Vector3.new(flat.Position.X, ground + car.rideHeight, flat.Position.Z)
	end
	root.Anchored = true
	car.model:PivotTo(flat)
	car.upright.Enabled = false
	car.prompt.Enabled = true
	car.model:SetAttribute("DriverId", nil)
	Diagnostics.note(
		"car-park",
		if ground == nil then "parked back at its kerb: no ground found" else "parked where it stopped"
	)
end

local function onOccupant(car: Car)
	local humanoid = car.seat.Occupant
	local player = if humanoid and humanoid.Parent
		then Players:GetPlayerFromCharacter(humanoid.Parent)
		else nil
	if player then
		car.driver = player
		car.settling += 1
		car.prompt.Enabled = false
		car.upright.CFrame = level(car.root.CFrame).Rotation
		car.upright.Enabled = true
		car.root.Anchored = false
		car.model:SetAttribute("DriverId", player.UserId)
		local owned, problem = pcall(function()
			car.root:SetNetworkOwner(player)
		end)
		Diagnostics.note(
			"car-enter",
			string.format(
				"%s: handed to driver %s %s",
				car.model.Name,
				tostring(owned),
				tostring(problem or "")
			)
		)
		-- Eight seconds on: is it moving, and is it riding at the right height?
		local ticket = car.settling
		task.delay(8, function()
			if car.settling == ticket and car.driver == player then
				local speed = car.root.AssemblyLinearVelocity.Magnitude
				local band = if speed < 2
					then "standing"
					elseif speed < 30 then "under 20 mph"
					else "over 20 mph"
				local ground = VehicleService.groundBelow(car.root.Position)
				local height = if ground then car.root.Position.Y - ground - car.rideHeight else -999
				Diagnostics.note(
					"car-driving",
					string.format(
						"%s after 8 s, %.1f studs off its ride height",
						band,
						math.round(height * 2) / 2
					)
				)
			end
		end)
		return
	end
	local previous = car.driver
	car.driver = nil
	if previous then
		-- Put the driver on their feet beside their door.
		local character = previous.Character
		local halfWidth = (car.model:GetAttribute("HalfWidth") :: number?) or 3
		if character and character.Parent then
			local beside = car.root.CFrame * CFrame.new(-(halfWidth + 2.6), 2.5, 0)
			task.defer(function()
				if character.Parent then
					character:PivotTo(CFrame.new(beside.Position) * car.root.CFrame.Rotation)
				end
			end)
		end
	end
	-- Let a moving car roll out for a moment, then park it.
	car.settling += 1
	local ticket = car.settling
	task.spawn(function()
		local waited = 0
		while waited < 3 and car.root.AssemblyLinearVelocity.Magnitude > 4 do
			waited += task.wait(0.1)
			if car.settling ~= ticket then
				return
			end
		end
		if car.settling == ticket and car.driver == nil and car.model.Parent then
			park(car)
		end
	end)
end

local function register(model: Model, home: CFrame): Car?
	local root = model.PrimaryPart
	local seat = model:FindFirstChild("DriverSeat")
	local prompt = root and root:FindFirstChild("Enter")
	local upright = root and root:FindFirstChild("Upright")
	if
		not (
			root
			and seat
			and seat:IsA("VehicleSeat")
			and prompt
			and prompt:IsA("ProximityPrompt")
			and upright
			and upright:IsA("AlignOrientation")
		)
	then
		return nil
	end
	local car: Car = {
		model = model,
		root = root,
		seat = seat,
		prompt = prompt,
		upright = upright,
		driver = nil,
		owner = nil,
		home = home,
		rideHeight = (model:GetAttribute("RideHeight") :: number?) or 2,
		settling = 0,
	}
	cars[model] = car
	prompt.Triggered:Connect(function(player: Player)
		local character = player.Character
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		if not humanoid or humanoid.Health <= 0 or car.seat.Occupant ~= nil or humanoid.SeatPart ~= nil then
			return
		end
		if car.owner and car.owner ~= player then
			Net.event("Toast")
				:FireClient(player, "That one is somebody else\u{2019}s. You can ride along.", 4)
			return
		end
		car.seat:Sit(humanoid)
	end)

	-- The passenger seat: anyone may ride, and steps out on the right when they leave.
	local passengerSeat = model:FindFirstChild("PassengerSeat")
	local door = root:FindFirstChild("PassengerDoor")
	local ride = door and door:FindFirstChild("Ride")
	if passengerSeat and passengerSeat:IsA("Seat") and ride and ride:IsA("ProximityPrompt") then
		local riding: Model? = nil
		ride.Triggered:Connect(function(player: Player)
			local character = player.Character
			local humanoid = character and character:FindFirstChildOfClass("Humanoid")
			if
				humanoid
				and humanoid.Health > 0
				and passengerSeat.Occupant == nil
				and humanoid.SeatPart == nil
			then
				passengerSeat:Sit(humanoid)
			end
		end)
		passengerSeat:GetPropertyChangedSignal("Occupant"):Connect(function()
			local occupant = passengerSeat.Occupant
			if occupant and occupant.Parent and occupant.Parent:IsA("Model") then
				riding = occupant.Parent
				ride.Enabled = false
				return
			end
			ride.Enabled = true
			local left = riding
			riding = nil
			if left and left.Parent then
				local halfWidth = (model:GetAttribute("HalfWidth") :: number?) or 3
				local beside = root.CFrame * CFrame.new(halfWidth + 2.6, 2.5, 0)
				task.defer(function()
					if left.Parent then
						left:PivotTo(CFrame.new(beside.Position) * root.CFrame.Rotation)
					end
				end)
			end
		end)
	end
	seat:GetPropertyChangedSignal("Occupant"):Connect(function()
		onOccupant(car)
	end)
	return car
end

--- Builds a car and parks it at `position` (on the ground) facing `facing`.
function VehicleService.spawn(
	kind: string,
	paint: Color3,
	position: Vector3,
	facing: Vector3,
	taxi: boolean?,
	label: string?,
	owner: Player?
): Car?
	local model =
		CarBuilder.build({ kind = kind, paint = paint, taxi = taxi, drivable = true, label = label })
	local rideHeight = (model:GetAttribute("RideHeight") :: number?) or 2
	local ground = VehicleService.groundBelow(position) or 0
	local at = Vector3.new(position.X, ground + rideHeight, position.Z)
	local home = CFrame.lookAt(at, at + facing)
	model:PivotTo(home)
	model.Parent = folder
	local car = register(model, home)
	if car and owner then
		car.owner = owner
		model:SetAttribute("OwnerId", owner.UserId)
	end
	return car
end

--- Takes a car off the street for good.
function VehicleService.remove(car: Car)
	cars[car.model] = nil
	car.settling += 1
	local humanoid = car.seat.Occupant
	if humanoid then
		humanoid.Sit = false
	end
	car.model:Destroy()
end

--- The cars a player owns that are out on the street.
function VehicleService.ownedBy(player: Player): { Car }
	local out = {}
	for _, car in cars do
		if car.owner == player then
			table.insert(out, car)
		end
	end
	return out
end

--- Whether no car stands within a car's length of a point on the ground.
function VehicleService.clearAt(position: Vector3): boolean
	for _, car in cars do
		local at = car.root.Position
		if
			(Vector3.new(at.X, 0, at.Z) - Vector3.new(position.X, 0, position.Z)).Magnitude
			< 6.5 * Config.StudsPerMeter
		then
			return false
		end
	end
	return true
end

--- The nearest kerb slot to a point with no car in it, at least `clearOf` studs from the point itself.
function VehicleService.freeSlotNear(position: Vector3, clearOf: number): MapData.ParkingSlot?
	local map = MapData.get()
	local best: MapData.ParkingSlot? = nil
	local bestDistance = math.huge
	for _, slot in map.parking do
		local distance = (slot.position - Vector3.new(position.X, 0, position.Z)).Magnitude
		if distance >= clearOf and distance < bestDistance then
			local free = true
			for _, car in cars do
				local at = car.root.Position
				if (Vector3.new(at.X, 0, at.Z) - slot.position).Magnitude < 6.5 * Config.StudsPerMeter then
					free = false
					break
				end
			end
			if free then
				best = slot
				bestDistance = distance
			end
		end
	end
	return best
end

function VehicleService.count(): number
	local n = 0
	for _ in cars do
		n += 1
	end
	return n
end

--- The car a player is driving, if any.
function VehicleService.drivenBy(player: Player): Car?
	for _, car in cars do
		if car.driver == player then
			return car
		end
	end
	return nil
end

function VehicleService.all(): { [Model]: Car }
	return cars
end

function VehicleService.start()
	local map = MapData.get()
	-- The ground is the baked map: SoHo, and the rest of the island where the place has it.
	local ground: { Instance } = {}
	for _, name in { "Map", "Island" } do
		local model = Workspace:FindFirstChild(name)
		if model then
			table.insert(ground, model)
		end
	end
	groundParams.FilterType = Enum.RaycastFilterType.Include
	groundParams.FilterDescendantsInstances = ground

	local made = Instance.new("Folder")
	made.Name = "Vehicles"
	made.Parent = Workspace
	folder = made

	-- Parked cars: spread along the kerbs, the same every time the server starts.
	local random = Random.new(20261201)
	local order = table.create(#map.parking)
	for i = 1, #map.parking do
		order[i] = i
	end
	for i = #order, 2, -1 do
		local j = random:NextInteger(1, i)
		order[i], order[j] = order[j], order[i]
	end
	local taken: { Vector3 } = {}
	local spacing = 7 * Config.StudsPerMeter
	local function free(position: Vector3): boolean
		for _, other in taken do
			if (other - position).Magnitude < spacing then
				return false
			end
		end
		return true
	end

	-- The player's own yellow cab waits at the kerb nearest where they arrive (simulation.js player-taxi).
	local cabSlot: MapData.ParkingSlot? = nil
	local cabDistance = math.huge
	for _, slot in map.parking do
		local d = (slot.position - map.spawn.position).Magnitude
		if d < cabDistance then
			cabDistance = d
			cabSlot = slot
		end
	end
	if cabSlot then
		VehicleService.spawn(
			"sedan",
			CarBuilder.TAXI_YELLOW,
			cabSlot.position,
			cabSlot.facing,
			true,
			"Yellow Cab"
		)
		table.insert(taken, cabSlot.position)
	end

	local wanted = Config.Traffic.ParkedCars
	local placed = 0
	for _, index in order do
		if placed >= wanted then
			break
		end
		local slot = map.parking[index]
		if free(slot.position) then
			local taxi = random:NextNumber() < 0.08
			local kind = if taxi then "sedan" else CarBuilder.randomKind(random, true)
			local paint = if taxi then CarBuilder.TAXI_YELLOW else CarBuilder.randomPaint(random)
			VehicleService.spawn(
				kind,
				paint,
				slot.position,
				slot.facing,
				taxi,
				if taxi then "Yellow Cab" else nil
			)
			table.insert(taken, slot.position)
			placed += 1
		end
	end

	Net.event("ExitVehicle").OnServerEvent:Connect(function(player: Player)
		local character = player.Character
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		if humanoid and humanoid.SeatPart then
			humanoid.Sit = false
		end
	end)

	-- A car that has fallen out of the world, or been left on its roof, goes back to its kerb.
	task.spawn(function()
		while true do
			task.wait(5)
			for _, car in cars do
				if
					car.driver == nil
					and car.model.Parent
					and (car.root.Position.Y < -60 or car.root.CFrame.UpVector.Y < 0.3)
				then
					car.root.Anchored = true
					car.model:PivotTo(car.home)
				end
			end
		end
	end)
end

return VehicleService
