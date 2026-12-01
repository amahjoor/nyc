--!strict
--[[
	Makes a person: a standard Roblox character coloured as the Steam game dresses its street crowd
	(crowd.js): eight skin tones, and tees, brights, jeans, shorts and darks from its palettes, in the
	shares it uses for SoHo. Without clothing assets, dress is the colour of the torso, arms and legs.
]]

local Players = game:GetService("Players")

local Figures = {}

local SKIN = { "#f1d3bd", "#e6bf9f", "#d9a981", "#c68e63", "#a9744d", "#8a5a3a", "#6b432b", "#4a2e1f" }
local TEE = {
	"#e6e6e2",
	"#1b1c1f",
	"#7d8a92",
	"#9b3b34",
	"#2f5d8a",
	"#4d7a56",
	"#c9a23f",
	"#7a4f86",
	"#d0d4d6",
	"#5b6f7e",
	"#b86a4a",
	"#2d6a6a",
}
local BRIGHT =
	{ "#e24a3b", "#2f8fd0", "#f2c230", "#34a36a", "#f07a2c", "#e0559a", "#24b3b0", "#f4f4f0", "#8a55c8" }
local JEANS = { "#1c2a44", "#243656", "#30486e", "#47607f", "#15171b", "#3a3f36" }
local SHORTS = { "#8a7d62", "#30486e", "#16181d", "#5e6b52", "#b9ac8e", "#2b2f38" }
local DARK = { "#101114", "#17181c", "#1f1c22", "#2a1418", "#14202a", "#1c241c", "#3a0f1c" }

Figures.WALK = "rbxassetid://913402848"
Figures.IDLE = "rbxassetid://507766388"

local function pick(random: Random, list: { string }): Color3
	return Color3.fromHex(list[random:NextInteger(1, #list)])
end

function Figures.describe(random: Random): HumanoidDescription
	local description = Instance.new("HumanoidDescription")
	local skin = pick(random, SKIN)
	local roll = random:NextNumber()
	-- Shares of dress in SoHo: summer 0.20, athletic about 0.08, evening a little, casual the rest.
	local top: Color3, bottom: Color3, sleeves: Color3
	if roll < 0.2 then
		top = if random:NextNumber() < 0.5 then pick(random, TEE) else pick(random, BRIGHT)
		bottom = pick(random, SHORTS)
		sleeves = skin
	elseif roll < 0.28 then
		top, bottom = pick(random, BRIGHT), pick(random, DARK)
		sleeves = skin
	elseif roll < 0.36 then
		top = pick(random, DARK)
		bottom = if random:NextNumber() < 0.5 then pick(random, DARK) else pick(random, JEANS)
		sleeves = top
	else
		top, bottom = pick(random, TEE), pick(random, JEANS)
		sleeves = if random:NextNumber() < 0.7 then skin else top
	end
	description.HeadColor = skin
	description.TorsoColor = top
	description.LeftArmColor = sleeves
	description.RightArmColor = sleeves
	description.LeftLegColor = bottom
	description.RightLegColor = bottom
	description.HeightScale = random:NextNumber(0.94, 1.04)
	description.WidthScale = random:NextNumber(0.9, 1.05)
	return description
end

export type Figure = { model: Model, humanoid: Humanoid, root: BasePart }

--- Builds a person. Nil if the engine cannot make one just now.
function Figures.make(random: Random, name: string): Figure?
	local ok, result = pcall(function()
		return Players:CreateHumanoidModelFromDescription(Figures.describe(random), Enum.HumanoidRigType.R15)
	end)
	if not ok or typeof(result) ~= "Instance" or not result:IsA("Model") then
		return nil
	end
	local model = result
	local humanoid = model:FindFirstChildOfClass("Humanoid")
	local root = model:FindFirstChild("HumanoidRootPart")
	if not humanoid or not root or not root:IsA("BasePart") then
		model:Destroy()
		return nil
	end
	model.Name = name
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
	-- The player-only animation script that comes with the rig does nothing for these people.
	local animate = model:FindFirstChild("Animate")
	if animate then
		animate:Destroy()
	end
	return { model = model, humanoid = humanoid, root = root }
end

--- Plays a looping animation on a figure. Returns nothing; a missing animation simply does not play.
function Figures.play(figure: Figure, animationId: string, speed: number)
	local animator = figure.humanoid:FindFirstChildOfClass("Animator")
	if not animator then
		return
	end
	pcall(function()
		local animation = Instance.new("Animation")
		animation.AnimationId = animationId
		local track = animator:LoadAnimation(animation)
		track.Looped = true
		track:Play(0.2, 1, speed)
	end)
end

--- How far a figure's root sits above the ground it stands on.
function Figures.standingHeight(figure: Figure): number
	return figure.humanoid.HipHeight + figure.root.Size.Y / 2
end

return Figures
