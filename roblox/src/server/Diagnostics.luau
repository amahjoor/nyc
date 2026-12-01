--!strict
--[[
	A running log of what goes wrong, and of how far each visit gets, kept in a data store so it can be
	read afterwards with `node tools/cloud.mjs run tests/cloud/diagnostics.luau`.

	This exists because the game was written without a screen to watch it on. It records errors from
	the server and from players' devices, and a few landmarks per visit (arrived, got in a car, finished
	a delivery) with the kind of device. It records no names and no user ids. Turn it off with
	Config.Diagnostics before a public release if you do not want it.
]]

local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ScriptContext = game:GetService("ScriptContext")

local Config = require(ReplicatedStorage.Shared.Config)
local Net = require(ReplicatedStorage.Shared.Net)

local Diagnostics = {}

Diagnostics.STORE = "ConcreteJungle_Diagnostics"
Diagnostics.KEY = "log"
local KEEP = 160
local PER_PLAYER = 40

type Entry = { t: number, kind: string, text: string }

local pending: { Entry } = {}
local counts: { [Player]: number } = {}
local seen: { [string]: boolean } = {}

local function clean(text: string): string
	-- A script's path includes the player's name; it is not needed to find a fault.
	local out = text:gsub("Players%.[^%.%s:]+", "Players.<player>")
	return out:sub(1, 500)
end

--- Adds a line to the log. Repeats of the same line are dropped.
function Diagnostics.note(kind: string, text: string)
	if not Config.Diagnostics then
		return
	end
	local line = clean(text)
	local key = kind .. "|" .. line
	if seen[key] then
		return
	end
	seen[key] = true
	table.insert(pending, { t = os.time(), kind = kind, text = line })
end

function Diagnostics.flush()
	if #pending == 0 then
		return
	end
	local batch = pending
	pending = {}
	local ok = pcall(function()
		local store = DataStoreService:GetDataStore(Diagnostics.STORE)
		store:UpdateAsync(Diagnostics.KEY, function(old: any)
			local log: { Entry } = if typeof(old) == "table" then old else {}
			for _, entry in batch do
				table.insert(log, entry)
			end
			while #log > KEEP do
				table.remove(log, 1)
			end
			return log
		end)
	end)
	if not ok then
		-- Keep them for the next try, oldest first.
		for index, entry in batch do
			table.insert(pending, index, entry)
		end
	end
end

function Diagnostics.start()
	if not Config.Diagnostics then
		return
	end
	ScriptContext.Error:Connect(function(message: string, trace: string)
		Diagnostics.note("server-error", message .. " | " .. trace)
	end)
	Net.event("Report").OnServerEvent:Connect(function(player: Player, kind: unknown, text: unknown)
		if typeof(kind) ~= "string" or typeof(text) ~= "string" then
			return
		end
		counts[player] = (counts[player] or 0) + 1
		if counts[player] <= PER_PLAYER then
			Diagnostics.note("client-" .. kind:sub(1, 24), text)
		end
	end)
	Players.PlayerRemoving:Connect(function(player)
		counts[player] = nil
		task.spawn(Diagnostics.flush)
	end)
	task.spawn(function()
		while true do
			task.wait(15)
			Diagnostics.flush()
		end
	end)
	game:BindToClose(Diagnostics.flush)
end

return Diagnostics
