--!strict
--[[
	Small helpers for building the interface in code, in the Steam game's look: cream on ink with a red
	accent (fonts.css). Roblox has no Barlow Condensed or Bitter, so Oswald stands in for the condensed
	headings and Merriweather for the display serif.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Config = require(ReplicatedStorage.Shared.Config)

local Ui = {}

--[[
	On a phone or tablet Roblox puts its thumbstick in the bottom-left corner and its jump button in the
	bottom-right, which is where the Steam game keeps its radar and phone. On those devices the radar
	and the phone button move to the top of the screen instead.
]]
Ui.Touch = game:GetService("UserInputService").TouchEnabled
	and not game:GetService("UserInputService").KeyboardEnabled

-- Tests build the interface somewhere other than a player's screen by setting this first.
Ui.TestParent = nil :: Instance?

Ui.Heading = Font.fromEnum(Enum.Font.Oswald)
Ui.Display = Font.fromEnum(Enum.Font.Merriweather)
Ui.Body = Font.fromEnum(Enum.Font.GothamMedium)
Ui.BodyBold = Font.fromEnum(Enum.Font.GothamBold)
Ui.Colors = Config.Colors

--- Creates an instance, sets its properties and parents the children given after them.
function Ui.make(className: string, properties: { [string]: any }, children: { Instance }?): any
	local instance = Instance.new(className) :: any
	for name, value in properties do
		if name ~= "Parent" then
			instance[name] = value
		end
	end
	if children then
		for _, child in children do
			child.Parent = instance
		end
	end
	if properties.Parent then
		instance.Parent = properties.Parent
	end
	return instance
end

function Ui.corner(radius: number): Instance
	return Ui.make("UICorner", { CornerRadius = UDim.new(0, radius) })
end

function Ui.padding(all: number): Instance
	local pad = UDim.new(0, all)
	return Ui.make(
		"UIPadding",
		{ PaddingLeft = pad, PaddingRight = pad, PaddingTop = pad, PaddingBottom = pad }
	)
end

function Ui.stroke(color: Color3, thickness: number, transparency: number?): Instance
	return Ui.make("UIStroke", { Color = color, Thickness = thickness, Transparency = transparency or 0 })
end

function Ui.label(properties: { [string]: any }): TextLabel
	local defaults: { [string]: any } = {
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		TextColor3 = Ui.Colors.Cream,
		FontFace = Ui.Body,
		TextSize = 14,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Center,
		TextWrapped = true,
	}
	for name, value in properties do
		defaults[name] = value
	end
	return Ui.make("TextLabel", defaults)
end

--- The screen everything hangs from, scaled so the layout is the same size on a phone as on a desk.
function Ui.screen(name: string, order: number): (ScreenGui, UIScale)
	local player = Players.LocalPlayer :: Player
	local gui: ScreenGui = Ui.make("ScreenGui", {
		Name = name,
		ResetOnSpawn = false,
		IgnoreGuiInset = false,
		DisplayOrder = order,
		ZIndexBehavior = Enum.ZIndexBehavior.Sibling,
	})
	local scale: UIScale = Ui.make("UIScale", { Parent = gui })
	local function fit()
		local camera = Workspace.CurrentCamera
		local height = if camera then camera.ViewportSize.Y else 900
		scale.Scale = math.clamp(height / 860, 0.62, 1.25)
	end
	fit()
	local camera = Workspace.CurrentCamera
	if camera then
		camera:GetPropertyChangedSignal("ViewportSize"):Connect(fit)
	end
	gui.Parent = Ui.TestParent or player:WaitForChild("PlayerGui")
	return gui, scale
end

return Ui
