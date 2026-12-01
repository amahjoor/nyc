--!strict
--[[
	The delivery marker in the street: an orange ring to stop in and a tall beam to steer by
	(main.js: ring 7.2 to 7.7 m, pole 19 m, colour #ff794f). Only this player sees it.
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")

local Config = require(ReplicatedStorage.Shared.Config)
local Hud = require(script.Parent.Hud)

local JobMarker = {}

local S = Config.StudsPerMeter
local marker: Model? = nil
local shownFor: Vector3? = nil

local function clear()
	if marker then
		marker:Destroy()
		marker = nil
	end
	shownFor = nil
end

local function piece(
	name: string,
	size: Vector3,
	cframe: CFrame,
	transparency: number,
	parent: Instance
): Part
	local part = Instance.new("Part")
	part.Name = name
	part.Shape = Enum.PartType.Cylinder
	part.Size = size
	part.CFrame = cframe
	part.Anchored = true
	part.CanCollide = false
	part.CanTouch = false
	part.CanQuery = false
	part.CastShadow = false
	part.Material = Enum.Material.Neon
	part.Color = Config.Colors.Marker
	part.Transparency = transparency
	part.Parent = parent
	return part
end

local function show(position: Vector3, reach: number?)
	clear()
	local model = Instance.new("Model")
	model.Name = "DeliveryMarker"
	-- A Roblox cylinder lies along its X axis; turned a quarter it stands up.
	local upright = CFrame.Angles(0, 0, math.rad(90))
	local base = Vector3.new(position.X, 0, position.Z)
	-- The ring is drawn a little inside the distance that counts (7.7 m for a 10 m delivery).
	local radius = (reach or 10) * 0.77 * S
	piece(
		"Ring",
		Vector3.new(0.5, radius * 2, radius * 2),
		CFrame.new(base + Vector3.new(0, 0.9, 0)) * upright,
		0.72,
		model
	)
	piece(
		"Beam",
		Vector3.new(19 * S, 0.5, 0.5),
		CFrame.new(base + Vector3.new(0, 9.5 * S, 0)) * upright,
		0.35,
		model
	)
	local gem = piece("Gem", Vector3.new(3, 3, 3), CFrame.new(base + Vector3.new(0, 5 * S, 0)), 0.1, model)
	gem.Shape = Enum.PartType.Ball
	model.Parent = Workspace
	marker = model
	shownFor = position
end

JobMarker.show = show
JobMarker.clear = clear

function JobMarker.start()
	RunService.Heartbeat:Connect(function()
		local job = Hud.job()
		if job then
			if shownFor ~= job.position then
				show(job.position, job.radius)
			end
			local current = marker
			local gem = current and current:FindFirstChild("Gem")
			if gem and gem:IsA("BasePart") then
				local t = os.clock()
				gem.CFrame = CFrame.new(job.position.X, 5 * S + math.sin(t * 2) * 0.3 * S, job.position.Z)
					* CFrame.Angles(0, t * 0.7, 0)
			end
		elseif marker then
			clear()
		end
	end)
end

return JobMarker
