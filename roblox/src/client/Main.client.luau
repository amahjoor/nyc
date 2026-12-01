--!strict
--[[
	Starts the player's side of the game. Each part is started on its own, so a fault in one (the
	radar, say) cannot take the driving or the HUD down with it. Anything that fails to start is said
	on screen, so it can be reported.
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

ReplicatedStorage:WaitForChild("Shared")
ReplicatedStorage:WaitForChild("Remotes")

local PARTS = {
	"Report",
	"Title",
	"Hud",
	"Drive",
	"Sprint",
	"JobMarker",
	"Minimap",
	"Phone",
	"Speech",
	"TrafficSmoothing",
	"FacadeDresser",
}
local problems: { string } = {}

for _, name in PARTS do
	local module = script.Parent:WaitForChild(name)
	local ok, problem = pcall(function()
		local part = (require)(module) :: any
		part.start()
	end)
	if not ok then
		table.insert(problems, string.format("%s did not start: %s", name, tostring(problem)))
		warn("[Concrete Jungle] " .. problems[#problems])
	end
end

local Report = require(script.Parent:WaitForChild("Report"))
Report.note("started", if #problems == 0 then "all parts started" else table.concat(problems, " | "))

local Hud = require(script.Parent:WaitForChild("Hud"))
if #problems > 0 then
	pcall(Hud.toast, table.concat(problems, "\n"), 30)
else
	task.delay(12, function()
		local touch = (require)(script.Parent:WaitForChild("Ui")).Touch
		local tip = if touch
			then "Walk up to a car and tap Drive. PHONE has work for you."
			else "F  Get in a car     P  Phone     SHIFT  Sprint"
		pcall(Hud.toast, tip, 9)
	end)
end
