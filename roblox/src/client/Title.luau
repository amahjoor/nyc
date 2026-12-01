--!strict
--[[
	The opening screen: the wordmark on black, as in the Steam game, and one button into the city.
	It goes away on the button, on Enter, Space or the A button, and by itself after a while, so it can
	never be the thing that keeps anyone out.
]]

local ContextActionService = game:GetService("ContextActionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local Config = require(ReplicatedStorage.Shared.Config)
local Sounds = require(script.Parent.Sounds)
local Ui = require(script.Parent.Ui)

local Title = {}

local ACTION = "ConcreteJungleEnter"
local gui: ScreenGui? = nil

function Title.dismiss()
	local screen = gui
	if not screen then
		return
	end
	gui = nil
	Sounds.play("BrightClick", 0.5)
	ContextActionService:UnbindAction(ACTION)
	local cover = screen:FindFirstChild("Cover")
	if cover and cover:IsA("CanvasGroup") then
		local fade = TweenService:Create(cover, TweenInfo.new(0.6), { GroupTransparency = 1 })
		fade.Completed:Connect(function()
			screen:Destroy()
		end)
		fade:Play()
		-- If the tween never reports back, take the screen down anyway.
		task.delay(1.5, function()
			if screen.Parent then
				screen:Destroy()
			end
		end)
	else
		screen:Destroy()
	end
end

function Title.build(): ScreenGui
	local screen = Ui.screen("ConcreteJungleTitle", 50)
	screen.IgnoreGuiInset = true
	local scale = screen:FindFirstChildOfClass("UIScale")
	if scale then
		-- The cover fills the screen whatever its size; only what is on it is scaled.
		scale:Destroy()
	end
	local cover = Ui.make("CanvasGroup", {
		Name = "Cover",
		Size = UDim2.fromScale(1, 1),
		BackgroundColor3 = Color3.fromHex("#0c0a0b"),
		BorderSizePixel = 0,
		Parent = screen,
	})
	local column = Ui.make("Frame", {
		Name = "Column",
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromScale(0.5, 0.48),
		Size = UDim2.fromScale(0.8, 0.7),
		BackgroundTransparency = 1,
		Parent = cover,
	}, {
		Ui.make("UIListLayout", {
			SortOrder = Enum.SortOrder.LayoutOrder,
			HorizontalAlignment = Enum.HorizontalAlignment.Center,
			VerticalAlignment = Enum.VerticalAlignment.Center,
			Padding = UDim.new(0, 6),
		}),
		Ui.make("UISizeConstraint", { MaxSize = Vector2.new(620, 520) }),
	})
	local heavy = Font.new("rbxasset://fonts/families/Merriweather.json", Enum.FontWeight.Heavy)
	for index, word in { "Concrete", "Jungle" } do
		Ui.label({
			Name = word,
			LayoutOrder = index,
			Size = UDim2.new(1, 0, 0.26, 0),
			Text = word,
			FontFace = heavy,
			TextScaled = true,
			TextWrapped = false,
			TextXAlignment = Enum.TextXAlignment.Left,
			Parent = column,
		})
	end
	Ui.make("Frame", {
		Name = "Rule",
		LayoutOrder = 3,
		Size = UDim2.new(1, 0, 0, 4),
		BackgroundColor3 = Ui.Colors.Red,
		BorderSizePixel = 0,
		Parent = column,
	})
	Ui.label({
		Name = "Where",
		LayoutOrder = 4,
		Size = UDim2.new(1, 0, 0.12, 0),
		Text = Config.Neighbourhood .. ", New York City. Real streets, real buildings.",
		TextColor3 = Ui.Colors.Muted,
		TextSize = 18,
		Parent = column,
	})
	local enter: TextButton = Ui.make("TextButton", {
		Name = "Explore",
		LayoutOrder = 5,
		Size = UDim2.new(0, 260, 0, 58),
		BackgroundColor3 = Ui.Colors.Cream,
		BorderSizePixel = 0,
		Text = "Explore New York  \u{2197}",
		TextColor3 = Ui.Colors.Ink,
		FontFace = Ui.BodyBold,
		TextSize = 18,
		Parent = column,
	}, { Ui.corner(4) })
	enter.Activated:Connect(Title.dismiss)
	gui = screen
	return screen
end

function Title.start()
	Title.build()
	ContextActionService:BindAction(ACTION, function(_, state: Enum.UserInputState)
		if state == Enum.UserInputState.Begin then
			Title.dismiss()
		end
		return Enum.ContextActionResult.Pass
	end, false, Enum.KeyCode.Return, Enum.KeyCode.Space, Enum.KeyCode.ButtonA, Enum.KeyCode.KeypadEnter)
	task.delay(25, Title.dismiss)
end

return Title
