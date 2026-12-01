--!strict
--[[
	Sends faults on this device, and a few landmarks of the visit, to the server's diagnostics log
	(Server/Diagnostics). No names or ids are sent.
]]

local LogService = game:GetService("LogService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Workspace = game:GetService("Workspace")

local Config = require(ReplicatedStorage.Shared.Config)
local Net = require(ReplicatedStorage.Shared.Net)

local Report = {}

local sent = 0
local once: { [string]: boolean } = {}

--- Records a line. `kind` is a short word such as "error" or "drive".
function Report.note(kind: string, text: string)
	if not Config.Diagnostics or sent >= 40 then
		return
	end
	sent += 1
	pcall(function()
		Net.event("Report"):FireServer(kind, text)
	end)
end

--- Records a landmark the first time it happens in this visit.
function Report.once(kind: string, text: string)
	if not once[kind] then
		once[kind] = true
		Report.note(kind, text)
	end
end

function Report.start()
	if not Config.Diagnostics then
		return
	end
	LogService.MessageOut:Connect(function(message: string, messageType: Enum.MessageType)
		if messageType == Enum.MessageType.MessageError then
			Report.note("error", message)
		elseif
			messageType == Enum.MessageType.MessageWarning and message:find("Concrete Jungle", 1, true)
		then
			Report.note("warning", message)
		end
	end)

	-- A summary half a minute in: what kind of device, how smoothly it runs, how much of the map arrived.
	task.delay(30, function()
		local frames, elapsed = 0, 0
		local connection = RunService.RenderStepped:Connect(function(dt: number)
			frames += 1
			elapsed += dt
		end)
		task.wait(5)
		connection:Disconnect()
		local camera = Workspace.CurrentCamera
		local map = Workspace:FindFirstChild("Map")
		local player = Players.LocalPlayer
		local character = player.Character
		local root = character and character:FindFirstChild("HumanoidRootPart")
		local gui = player:FindFirstChildOfClass("PlayerGui")
		local screens = {}
		if gui then
			for _, child in gui:GetChildren() do
				if child.Name:find("ConcreteJungle", 1, true) then
					table.insert(screens, (child.Name:gsub("ConcreteJungle", "")))
				end
			end
		end
		Report.note(
			"hello",
			string.format(
				"touch=%s keyboard=%s gamepad=%s view=%dx%d fps=%.0f ping=%.0fms map-parts=%d at=%s screens=%s",
				tostring(UserInputService.TouchEnabled),
				tostring(UserInputService.KeyboardEnabled),
				tostring(UserInputService.GamepadEnabled),
				if camera then camera.ViewportSize.X else 0,
				if camera then camera.ViewportSize.Y else 0,
				if elapsed > 0 then frames / elapsed else 0,
				player:GetNetworkPing() * 1000,
				if map then #map:GetDescendants() else -1,
				if root and root:IsA("BasePart")
					then string.format(
						"(%.0f, %.1f, %.0f)",
						root.Position.X,
						root.Position.Y,
						root.Position.Z
					)
					else "no character",
				table.concat(screens, ",")
			)
		)
	end)
end

return Report
