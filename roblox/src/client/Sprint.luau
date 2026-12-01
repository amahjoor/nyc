--!strict
--[[
	On foot: hold Shift (or the left stick, or the RUN button on a phone) to sprint.
	The Steam game jogs at 3.95 m/s and sprints at 8.6; there is no stamina.
]]

local ContextActionService = game:GetService("ContextActionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local Workspace = game:GetService("Workspace")

local Config = require(ReplicatedStorage.Shared.Config)

local Sprint = {}

local player = Players.LocalPlayer
local sprinting = false

local function apply()
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if humanoid then
		-- Food gives "pep": 15% more speed on foot until it wears off (menu.js).
		local pepUntil = player:GetAttribute("PepUntil")
		local pep = if typeof(pepUntil) == "number" and pepUntil > Workspace:GetServerTimeNow()
			then 1.15
			else 1
		humanoid.WalkSpeed = (if sprinting then Config.SprintSpeed else Config.WalkSpeed) * pep
	end
end

function Sprint.start()
	ContextActionService:BindAction(
		"ConcreteJungleSprint",
		function(_, state: Enum.UserInputState, input: InputObject)
			if input.UserInputType == Enum.UserInputType.Touch then
				-- A tap toggles on a touch screen, where holding a button and steering takes two thumbs already.
				if state == Enum.UserInputState.Begin then
					sprinting = not sprinting
				end
			else
				sprinting = state == Enum.UserInputState.Begin
			end
			apply()
			return Enum.ContextActionResult.Pass
		end,
		UserInputService.TouchEnabled,
		Enum.KeyCode.LeftShift,
		Enum.KeyCode.ButtonL3
	)
	ContextActionService:SetTitle("ConcreteJungleSprint", "RUN")
	player.CharacterAdded:Connect(function(character)
		sprinting = false
		local humanoid = character:WaitForChild("Humanoid", 10)
		if humanoid then
			apply()
		end
	end)
	apply()
	player:GetAttributeChangedSignal("PepUntil"):Connect(apply)
	-- Pep wears off without anything changing, so look again now and then.
	task.spawn(function()
		while true do
			task.wait(5)
			apply()
		end
	end)
end

return Sprint
