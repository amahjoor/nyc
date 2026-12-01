--!strict
--[[
	Starts the server side of the game, one service after another. Each is started on its own so that a
	fault in one (say, traffic) cannot stop the rest (say, the cars you drive).
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")

local MapData = require(ReplicatedStorage.Shared.MapData)
local Net = require(ReplicatedStorage.Shared.Net)

local Game = {}

local SERVICES = {
	"Diagnostics",
	"PlayerData",
	"ClockService",
	"SignalService",
	"VehicleService",
	"JobService",
	"ShopService",
	"AutoService",
	"TrafficService",
	"PedestrianService",
}

--- Starts everything. Returns which services started and which failed, with the reason.
function Game.start(): ({ string }, { [string]: string })
	local started: { string } = {}
	local failed: { [string]: string } = {}

	Net.setup()
	local World = require(script.Parent.World)
	World.setup()
	MapData.get()

	for _, name in SERVICES do
		local module = script.Parent:FindFirstChild(name)
		if module and module:IsA("ModuleScript") then
			local ok, problem = pcall(function()
				local service = (require)(module) :: any
				service.start()
			end)
			if ok then
				table.insert(started, name)
			else
				failed[name] = tostring(problem)
				warn(string.format("[Concrete Jungle] %s did not start: %s", name, tostring(problem)))
			end
		end
	end

	local Diagnostics = require(script.Parent.Diagnostics)
	local summary = "started: " .. table.concat(started, ",")
	for name, problem in failed do
		summary ..= string.format(" | FAILED %s: %s", name, problem)
	end
	Diagnostics.note("server-start", summary)

	-- The Steam game greets you with this line.
	local function welcome(player: Player)
		task.delay(4, function()
			if player.Parent then
				Net.event("Toast"):FireClient(
					player,
					"Welcome to SoHo. Open your phone to find work, or take the yellow cab at the kerb.",
					8
				)
			end
		end)
	end
	Players.PlayerAdded:Connect(welcome)
	for _, player in Players:GetPlayers() do
		welcome(player)
	end

	return started, failed
end

return Game
