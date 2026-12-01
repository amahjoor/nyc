--!strict
--[[
	What a player keeps between visits: cash, the count of deliveries made and the cars they own, as in
	the Steam game's save (main.js: `cash`, `deliveries`, `ownership.cars`). Stored in a Roblox data store; if the store cannot be reached
	the game still plays, and simply does not remember.
]]

local DataStoreService = game:GetService("DataStoreService")
local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local AutoMarket = require(ReplicatedStorage.Shared.AutoMarket)
local Config = require(ReplicatedStorage.Shared.Config)
local Diagnostics = require(script.Parent.Diagnostics)

local PlayerData = {}

export type Profile = {
	cash: number,
	deliveries: number,
	cars: { AutoMarket.Owned },
	loaded: boolean,
	dirty: boolean,
}

local STORE_NAME = "ConcreteJungle_v1"
local profiles: { [Player]: Profile } = {}
local store: DataStore? = nil

local function getStore(): DataStore?
	if store then
		return store
	end
	local ok, result = pcall(function()
		return DataStoreService:GetDataStore(STORE_NAME)
	end)
	if ok then
		store = result
		return result
	end
	return nil
end

local function publish(player: Player, profile: Profile)
	player:SetAttribute("Cash", profile.cash)
	player:SetAttribute("Deliveries", profile.deliveries)
	player:SetAttribute("Cars", HttpService:JSONEncode(profile.cars))
	local stats = player:FindFirstChild("leaderstats")
	if stats then
		local cash = stats:FindFirstChild("Cash")
		if cash and cash:IsA("IntValue") then
			cash.Value = math.floor(profile.cash)
		end
		local deliveries = stats:FindFirstChild("Deliveries")
		if deliveries and deliveries:IsA("IntValue") then
			deliveries.Value = profile.deliveries
		end
	end
end

function PlayerData.get(player: Player): Profile?
	return profiles[player]
end

--- Adds (or, with a negative amount, takes) cash. Returns the new balance.
function PlayerData.addCash(player: Player, amount: number): number
	local profile = profiles[player]
	if not profile then
		return 0
	end
	profile.cash = math.max(0, math.round((profile.cash + amount) * 100) / 100)
	profile.dirty = true
	publish(player, profile)
	return profile.cash
end

--- Adds a car to those the player owns. Returns how many they now have.
function PlayerData.addCar(player: Player, car: AutoMarket.Owned): number
	local profile = profiles[player]
	if not profile then
		return 0
	end
	table.insert(profile.cars, car)
	profile.dirty = true
	publish(player, profile)
	return #profile.cars
end

function PlayerData.addDelivery(player: Player): number
	local profile = profiles[player]
	if not profile then
		return 0
	end
	profile.deliveries += 1
	profile.dirty = true
	publish(player, profile)
	return profile.deliveries
end

local function load(player: Player)
	local profile: Profile =
		{ cash = Config.StartingCash, deliveries = 0, cars = {}, loaded = false, dirty = false }
	profiles[player] = profile

	local stats = Instance.new("Folder")
	stats.Name = "leaderstats"
	local cash = Instance.new("IntValue")
	cash.Name = "Cash"
	cash.Parent = stats
	local deliveries = Instance.new("IntValue")
	deliveries.Name = "Deliveries"
	deliveries.Parent = stats
	stats.Parent = player

	local dataStore = getStore()
	if dataStore then
		for attempt = 1, 3 do
			local ok, saved = pcall(function()
				return dataStore:GetAsync("player_" .. player.UserId)
			end)
			if ok then
				if typeof(saved) == "table" then
					if typeof(saved.cash) == "number" then
						profile.cash = saved.cash
					end
					if typeof(saved.deliveries) == "number" then
						profile.deliveries = saved.deliveries
					end
					if typeof(saved.cars) == "table" then
						for _, car in saved.cars do
							if
								typeof(car) == "table"
								and typeof(car.kind) == "string"
								and typeof(car.paint) == "string"
								and typeof(car.year) == "number"
								and #profile.cars < AutoMarket.MOST_OWNED
							then
								table.insert(
									profile.cars,
									{ kind = car.kind, paint = car.paint, year = car.year }
								)
							end
						end
					end
				end
				profile.loaded = true
				break
			end
			task.wait(attempt)
		end
	end
	-- If the store never answered, `loaded` stays false and nothing is written back over the real save.
	if profiles[player] == profile then
		publish(player, profile)
		player:SetAttribute("DataReady", true)
		Diagnostics.note(
			"save",
			if profile.loaded then "save loaded" else "save could not be read; playing without it"
		)
	end
end

local function save(player: Player)
	local profile = profiles[player]
	local dataStore = getStore()
	if not profile or not profile.loaded or not profile.dirty or not dataStore then
		return
	end
	local ok = pcall(function()
		dataStore:SetAsync(
			"player_" .. player.UserId,
			{ version = 1, cash = profile.cash, deliveries = profile.deliveries, cars = profile.cars }
		)
	end)
	if ok then
		profile.dirty = false
	end
end

function PlayerData.start()
	Players.PlayerAdded:Connect(load)
	for _, player in Players:GetPlayers() do
		task.spawn(load, player)
	end
	Players.PlayerRemoving:Connect(function(player)
		save(player)
		profiles[player] = nil
	end)
	task.spawn(function()
		while true do
			task.wait(90)
			for player in profiles do
				task.spawn(save, player)
			end
		end
	end)
	game:BindToClose(function()
		for player in profiles do
			save(player)
		end
	end)
end

return PlayerData
