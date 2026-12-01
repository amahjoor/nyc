--!strict
--[[
	Traffic lights. Every junction runs the Steam game's fixed-time plan (Roads.lights); this module
	only paints the lamps to match, when a junction's lights change.
]]

local CollectionService = game:GetService("CollectionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Clock = require(ReplicatedStorage.Shared.Clock)
local MapData = require(ReplicatedStorage.Shared.MapData)
local Roads = require(ReplicatedStorage.Shared.Roads)

local SignalService = {}

local LIT = { R = Color3.fromHex("#ff3e2a"), Y = Color3.fromHex("#ffcb2a"), G = Color3.fromHex("#29ff9b") }
local DARK = { R = Color3.fromHex("#3a1410"), Y = Color3.fromHex("#3a3010"), G = Color3.fromHex("#0f3320") }
local LETTER: { [Roads.Light]: string } = { green = "G", yellow = "Y", red = "R" }

-- lamps[junction][group][letter] = parts
local lamps: { [number]: { [number]: { [string]: { BasePart } } } } = {}
local showing: { [number]: string } = {}

local function paint(junction: number, group: number, light: Roads.Light)
	local groups = lamps[junction]
	local set = groups and groups[group]
	if not set then
		return
	end
	local on = LETTER[light]
	for letter, parts in set do
		for _, part in parts do
			if letter == on then
				part.Material = Enum.Material.Neon
				part.Color = (LIT :: any)[letter]
			else
				part.Material = Enum.Material.SmoothPlastic
				part.Color = (DARK :: any)[letter]
			end
		end
	end
end

--- Repaints any junction whose lights have changed. Returns how many did.
function SignalService.tick(): number
	local map = MapData.get()
	local now = Clock.now()
	local changed = 0
	-- Only junctions with signal heads standing at them need painting; the plan itself is worked out
	-- from the clock wherever it is asked for.
	for index in lamps do
		local junction = map.junctions[index]
		if not junction then
			continue
		end
		local light0: Roads.Light, light1: Roads.Light = Roads.lights(junction, now)
		local state = string.format("%s/%s", light0, light1)
		if showing[index] ~= state then
			showing[index] = state
			paint(index, 0, light0)
			paint(index, 1, light1)
			changed += 1
		end
	end
	return changed
end

function SignalService.lampCount(): number
	local n = 0
	for _, groups in lamps do
		for _, set in groups do
			for _, parts in set do
				n += #parts
			end
		end
	end
	return n
end

function SignalService.start()
	for _, instance in CollectionService:GetTagged("SignalLamp") do
		if instance:IsA("BasePart") then
			local junction = instance:GetAttribute("Junction")
			local group = instance:GetAttribute("Group")
			local letter = instance:GetAttribute("Lamp")
			if typeof(junction) == "number" and typeof(group) == "number" and typeof(letter) == "string" then
				local j = junction + 1 -- the bake counts from zero
				lamps[j] = lamps[j] or {}
				lamps[j][group] = lamps[j][group] or {}
				lamps[j][group][letter] = lamps[j][group][letter] or {}
				table.insert(lamps[j][group][letter], instance)
			end
		end
	end
	SignalService.tick()
	task.spawn(function()
		while true do
			task.wait(0.25)
			SignalService.tick()
		end
	end)
end

return SignalService
