--!strict
--[[
	Something to spend cash on: a coffee, a slice or a sandwich at the door of the places that sell them.
	Prices and effects are the Steam game's (menu.js): food puts a spring in your step ("pep", 15% more
	speed on foot) for 90 seconds after a snack and 240 after a meal. Here it also mends some health,
	which the Steam game leaves to a hotel bed.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Config = require(ReplicatedStorage.Shared.Config)
local MapData = require(ReplicatedStorage.Shared.MapData)
local Money = require(ReplicatedStorage.Shared.Money)
local Net = require(ReplicatedStorage.Shared.Net)
local PlayerData = require(script.Parent.PlayerData)

local ShopService = {}

export type Item = { name: string, price: number, pep: number, health: number }

local COFFEE: Item = { name = "Coffee", price = 1.5, pep = 90, health = 10 }
local SLICE: Item = { name = "Pizza slice", price = 3.5, pep = 90, health = 20 }
local SANDWICH: Item = { name = "Bacon, egg and cheese", price = 5.5, pep = 240, health = 35 }
local LUNCH: Item = { name = "Lunch special", price = 12, pep = 240, health = 60 }
local PASTRY: Item = { name = "Pastry", price = 4, pep = 90, health = 15 }

local BY_KIND: { [string]: Item } = {
	coffee = COFFEE,
	donuts = COFFEE,
	juice = COFFEE,
	bagels = PASTRY,
	bakery = PASTRY,
	icecream = PASTRY,
	pizza = SLICE,
	bodega = SANDWICH,
	sandwiches = SANDWICH,
	grocery = SANDWICH,
}
local BY_GROUP: { [string]: Item } = { food = LUNCH, cafe = COFFEE, bodega = SANDWICH }

--- What a place sells at its door, if anything.
function ShopService.itemFor(place: MapData.Place): Item?
	return BY_KIND[place.kind] or BY_GROUP[place.group]
end

local counters = 0

local function buy(player: Player, place: MapData.Place, item: Item)
	local profile = PlayerData.get(player)
	if not profile then
		return
	end
	if profile.cash < item.price then
		Net.event("Toast"):FireClient(
			player,
			string.format(
				"%s is %s. You have %s.",
				item.name,
				Money.format(item.price),
				Money.format(profile.cash)
			),
			4
		)
		return
	end
	PlayerData.addCash(player, -item.price)
	local now = Workspace:GetServerTimeNow()
	local current = player:GetAttribute("PepUntil")
	local until_ = math.max(if typeof(current) == "number" then current else 0, now) + item.pep
	player:SetAttribute("PepUntil", math.min(until_, now + 480))
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if humanoid and humanoid.Health > 0 then
		humanoid.Health = math.min(humanoid.MaxHealth, humanoid.Health + item.health)
	end
	Net.event("Toast")
		:FireClient(
			player,
			string.format("%s from %s. -%s.", item.name, place.name, Money.format(item.price)),
			4
		)
end

function ShopService.count(): number
	return counters
end

function ShopService.start()
	local map = MapData.get()
	local folder = Instance.new("Folder")
	folder.Name = "ShopDoors"
	folder.Parent = Workspace
	for _, place in map.places do
		local item = ShopService.itemFor(place)
		if item then
			local door = Instance.new("Part")
			door.Name = place.name
			door.Size = Vector3.new(1, 1, 1)
			door.Transparency = 1
			door.Anchored = true
			door.CanCollide = false
			door.CanTouch = false
			door.CanQuery = false
			-- place.position is 1.8 m out from the shop front; the prompt hangs at the door itself.
			door.Position = place.position
				- place.normal * (1.2 * Config.StudsPerMeter)
				+ Vector3.new(0, 4.5, 0)
			local prompt = Instance.new("ProximityPrompt")
			prompt.ActionText = string.format("%s  %s", item.name, Money.format(item.price))
			prompt.ObjectText = place.name
			prompt.KeyboardKeyCode = Enum.KeyCode.E
			prompt.GamepadKeyCode = Enum.KeyCode.ButtonX
			prompt.HoldDuration = 0.2
			prompt.MaxActivationDistance = 9
			prompt.RequiresLineOfSight = false
			prompt.Parent = door
			prompt.Triggered:Connect(function(player: Player)
				buy(player, place, item)
			end)
			door.Parent = folder
			counters += 1
		end
	end
	Players.PlayerAdded:Connect(function(player)
		player:SetAttribute("PepUntil", 0)
	end)
end

return ShopService
