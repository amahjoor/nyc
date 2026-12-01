--!strict
--[[
	Buying and keeping cars (the Steam game's Autos: property-market.js, ownership.js).

	Today's lot is twelve used cars at the Steam game's prices. A car bought is the player's for good:
	it is saved with them, only they may drive it, and from the phone they can have any car they own
	brought to the nearest free kerb. Two of a player's cars can be out on the street at once.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local AutoMarket = require(ReplicatedStorage.Shared.AutoMarket)
local Config = require(ReplicatedStorage.Shared.Config)
local MapData = require(ReplicatedStorage.Shared.MapData)
local Money = require(ReplicatedStorage.Shared.Money)
local Net = require(ReplicatedStorage.Shared.Net)
local Roads = require(ReplicatedStorage.Shared.Roads)
local Diagnostics = require(script.Parent.Diagnostics)
local PlayerData = require(script.Parent.PlayerData)
local VehicleService = require(script.Parent.VehicleService)

local AutoService = {}

local OUT_AT_ONCE = 2
type Out = { index: number, car: VehicleService.Car }
local out: { [Player]: { Out } } = {}
local lastAsk: { [Player]: number } = {}

local function toast(player: Player, text: string, seconds: number?)
	Net.event("Toast"):FireClient(player, text, seconds)
end

-- SoHo's surveyed kerb points serve anywhere within this of one, in studs.
local SOHO_KERBS = 700 * Config.StudsPerMeter

local function rootOf(player: Player): BasePart?
	local character = player.Character
	local root = character and character:FindFirstChild("HumanoidRootPart")
	return if root and root:IsA("BasePart") then root else nil
end

--- Stands one of a player's cars at the nearest free kerb. Returns the street it is on, or nil.
function AutoService.bring(player: Player, index: number): string?
	local profile = PlayerData.get(player)
	local root = rootOf(player)
	local owned = profile and profile.cars[index]
	if not profile or not root or not owned then
		return nil
	end
	local list: { Out } = out[player] or {}
	out[player] = list
	-- If it is already out, move it; if two others are, the one out longest goes back to the garage.
	for position, entry in list do
		if entry.index == index then
			if entry.car.driver ~= nil then
				toast(player, "You are driving it.")
				return nil
			end
			VehicleService.remove(entry.car)
			table.remove(list, position)
			break
		end
	end
	while #list >= OUT_AT_ONCE do
		local oldest = table.remove(list, 1)
		if oldest then
			VehicleService.remove(oldest.car)
		end
	end
	local slot = VehicleService.freeSlotNear(root.Position, 3 * Config.StudsPerMeter)
	local map = MapData.get()
	local here = Vector3.new(root.Position.X, 0, root.Position.Z)
	if map.island and (not slot or (slot.position - here).Magnitude > SOHO_KERBS) then
		-- Beyond SoHo's surveyed kerb points the car is stood against the kerb of the nearest street,
		-- on one with a parking lane if there is one close by.
		slot = nil
		local kerbs = Roads.kerbPoints(map, here, 3 * Config.StudsPerMeter, 260 * Config.StudsPerMeter, true)
		for _, wantParking in { true, false } do
			for _, kerb in kerbs do
				if (kerb.parking or not wantParking) and VehicleService.clearAt(kerb.position) then
					slot = { position = kerb.position, facing = kerb.facing, kerb = kerb.kerb }
					break
				end
			end
			if slot then
				break
			end
		end
	end
	if not slot then
		toast(player, "There is no free kerb nearby to bring it to.")
		return nil
	end
	if (slot.position - here).Magnitude > SOHO_KERBS then
		toast(player, "There is no kerb near enough to bring it to.", 5)
		return nil
	end
	local car = VehicleService.spawn(
		owned.kind,
		Color3.fromHex(owned.paint),
		slot.position,
		slot.facing,
		false,
		AutoMarket.label(owned.kind, owned.year),
		player
	)
	if not car then
		return nil
	end
	table.insert(list, { index = index, car = car })
	local edge = Roads.nearestEdge(map, slot.position, 40 * Config.StudsPerMeter)
	return if edge then edge.name else "the street"
end

local function buy(player: Player, id: unknown)
	if typeof(id) ~= "string" then
		return
	end
	local profile = PlayerData.get(player)
	if not profile then
		return
	end
	local day = Workspace:GetAttribute("MarketDay")
	local listing: AutoMarket.Listing? = nil
	for _, candidate in AutoMarket.listings(if typeof(day) == "number" then day else AutoMarket.today()) do
		if candidate.id == id then
			listing = candidate
			break
		end
	end
	if not listing then
		toast(player, "That car has gone from the lot.")
		return
	end
	if #profile.cars >= AutoMarket.MOST_OWNED then
		toast(player, string.format("Your garage is full at %d cars.", AutoMarket.MOST_OWNED))
		return
	end
	if profile.cash < listing.price then
		toast(
			player,
			string.format(
				"The %s is %s. You have %s.",
				listing.label,
				Money.format(listing.price),
				Money.format(profile.cash)
			),
			5
		)
		return
	end
	PlayerData.addCash(player, -listing.price)
	local count =
		PlayerData.addCar(player, { kind = listing.kind, paint = listing.paint, year = listing.year })
	Diagnostics.note("autos", "a car was bought")
	local street = AutoService.bring(player, count)
	toast(
		player,
		if street
			then string.format("Purchase complete. Your %s is at the kerb on %s.", listing.label, street)
			else "Purchase complete. Your keys are ready.",
		7
	)
end

local function summon(player: Player, index: unknown)
	if typeof(index) ~= "number" then
		return
	end
	local now = os.clock()
	if now - (lastAsk[player] or 0) < 3 then
		return
	end
	lastAsk[player] = now
	local profile = PlayerData.get(player)
	local owned = profile and profile.cars[index]
	if not owned then
		return
	end
	local street = AutoService.bring(player, index)
	if street then
		toast(
			player,
			string.format("Your %s is at the kerb on %s.", AutoMarket.label(owned.kind, owned.year), street),
			6
		)
	end
end

function AutoService.start()
	Workspace:SetAttribute("MarketDay", AutoMarket.today())
	Net.event("BuyCar").OnServerEvent:Connect(buy)
	Net.event("SummonCar").OnServerEvent:Connect(summon)
	Players.PlayerRemoving:Connect(function(player)
		local list: { Out } = out[player] or {}
		for _, entry in list do
			VehicleService.remove(entry.car)
		end
		out[player] = nil
		lastAsk[player] = nil
	end)
end

return AutoService
