--!strict
--[[
	The phone. In the Steam game it is where work is found (Work), money is kept (Bank) and the map
	lives (Maps); those three are here. Open it with P or M, D-pad up, or the PHONE button. (The Steam
	game uses the up arrow, which on Roblox walks you forward.)
]]

local ContextActionService = game:GetService("ContextActionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Clock = require(ReplicatedStorage.Shared.Clock)
local Config = require(ReplicatedStorage.Shared.Config)
local MapData = require(ReplicatedStorage.Shared.MapData)
local Money = require(ReplicatedStorage.Shared.Money)
local Net = require(ReplicatedStorage.Shared.Net)
local Hud = require(script.Parent.Hud)
local Minimap = require(script.Parent.Minimap)
local PhoneAutos = require(script.Parent.PhoneAutos)
local Sounds = require(script.Parent.Sounds)
local Ui = require(script.Parent.Ui)

local Phone = {}

local player = Players.LocalPlayer :: Player?
local S = Config.StudsPerMeter

local handset: Frame
local pages: { [string]: Frame } = {}
local clockLabel: TextLabel
local cashLine: TextLabel
local deliveriesLine: TextLabel
local workStatus: TextLabel
local workRows: { { button: TextButton, color: Color3 } } = {}
local mapPin: Frame
local mapChart: Minimap.Chart
local open = false

local function show(page: string)
	if open then
		Sounds.play("Click", 0.4)
	end
	for name, frame in pages do
		frame.Visible = name == page
	end
end

function Phone.toggle(force: boolean?)
	local was = open
	open = if force ~= nil then force else not open
	if open ~= was then
		Sounds.play("Click", 0.5)
	end
	handset.Visible = open
	if open then
		show("Home")
	end
end

local function button(text: string, color: Color3, textColor: Color3): TextButton
	return Ui.make("TextButton", {
		Size = UDim2.new(1, 0, 0, 46),
		BackgroundColor3 = color,
		BorderSizePixel = 0,
		AutoButtonColor = true,
		Text = text,
		TextColor3 = textColor,
		FontFace = Ui.BodyBold,
		TextSize = 16,
	}, { Ui.corner(8) })
end

local function page(name: string, title: string): Frame
	local frame: Frame = Ui.make("Frame", {
		Name = name,
		Position = UDim2.fromOffset(0, 34),
		Size = UDim2.new(1, 0, 1, -34),
		BackgroundTransparency = 1,
		Visible = false,
		Parent = handset,
	}, {
		Ui.make("UIPadding", {
			PaddingLeft = UDim.new(0, 16),
			PaddingRight = UDim.new(0, 16),
			PaddingTop = UDim.new(0, 8),
			PaddingBottom = UDim.new(0, 16),
		}),
		Ui.make("UIListLayout", { SortOrder = Enum.SortOrder.LayoutOrder, Padding = UDim.new(0, 10) }),
	})
	if name ~= "Home" then
		local back: TextButton = Ui.make("TextButton", {
			LayoutOrder = 0,
			Size = UDim2.new(1, 0, 0, 30),
			BackgroundTransparency = 1,
			Text = "\u{2039}  " .. title,
			TextColor3 = Ui.Colors.Cream,
			FontFace = Ui.Heading,
			TextSize = 24,
			TextXAlignment = Enum.TextXAlignment.Left,
			Parent = frame,
		})
		back.Activated:Connect(function()
			show("Home")
		end)
	end
	pages[name] = frame
	return frame
end

local function build()
	local gui = Ui.screen("ConcreteJunglePhone", 8)

	handset = Ui.make("Frame", {
		Name = "Phone",
		AnchorPoint = if Ui.Touch then Vector2.new(0.5, 0.5) else Vector2.new(1, 1),
		Position = if Ui.Touch then UDim2.fromScale(0.5, 0.5) else UDim2.new(1, -24, 1, -84),
		Size = UDim2.fromOffset(320, 560),
		BackgroundColor3 = Color3.fromHex("#14171a"),
		BorderSizePixel = 0,
		Visible = false,
		Parent = gui,
	}, { Ui.corner(34), Ui.stroke(Color3.fromHex("#050506"), 6) })

	-- Status bar: the game clock, as on the Steam game's handset.
	clockLabel = Ui.label({
		Name = "Clock",
		Position = UDim2.fromOffset(24, 10),
		Size = UDim2.new(1, -48, 0, 20),
		Text = "",
		FontFace = Ui.BodyBold,
		TextSize = 13,
		Parent = handset,
	})
	Ui.label({
		Name = "Carrier",
		Position = UDim2.fromOffset(24, 10),
		Size = UDim2.new(1, -48, 0, 20),
		Text = Config.Neighbourhood,
		FontFace = Ui.BodyBold,
		TextSize = 13,
		TextXAlignment = Enum.TextXAlignment.Right,
		TextColor3 = Ui.Colors.Muted,
		Parent = handset,
	})

	-- Home: the apps.
	local home = page("Home", "")
	Ui.label({
		LayoutOrder = 1,
		Size = UDim2.new(1, 0, 0, 44),
		Text = Config.Title,
		FontFace = Ui.Display,
		TextSize = 26,
		Parent = home,
	})
	local apps: { { name: string, about: string, color: Color3 } } = {
		{ name = "Work", about = "Find a job", color = Color3.fromHex("#203f74") },
		{ name = "Maps", about = "The neighbourhood", color = Color3.fromHex("#2f6b4f") },
		{
			name = "Autos",
			about = "Buy a car, or have yours brought round",
			color = Color3.fromHex("#274d5d"),
		},
		{ name = "Bank", about = "Cash and earnings", color = Color3.fromHex("#104535") },
	}
	for index, app in apps do
		local row: TextButton = Ui.make("TextButton", {
			LayoutOrder = 1 + index,
			Size = UDim2.new(1, 0, 0, 62),
			BackgroundColor3 = app.color,
			BorderSizePixel = 0,
			Text = "",
			AutoButtonColor = true,
			Parent = home,
		}, { Ui.corner(12) })
		Ui.label({
			Position = UDim2.fromOffset(16, 8),
			Size = UDim2.new(1, -32, 0, 26),
			Text = app.name,
			FontFace = Ui.Heading,
			TextSize = 24,
			Parent = row,
		})
		Ui.label({
			Position = UDim2.fromOffset(16, 34),
			Size = UDim2.new(1, -32, 0, 18),
			Text = app.about,
			TextSize = 13,
			TextColor3 = Color3.fromHex("#d9e2de"),
			Parent = row,
		})
		row.Activated:Connect(function()
			show(app.name)
		end)
	end
	local close = button("Put the phone away", Color3.fromHex("#2a2f33"), Ui.Colors.Cream)
	close.LayoutOrder = 9
	close.Parent = home
	close.Activated:Connect(function()
		Phone.toggle(false)
	end)

	-- Work: the three jobs, each a row to tap.
	local work = page("Work", "Work")
	workStatus =
		Ui.label({ LayoutOrder = 1, Size = UDim2.new(1, 0, 0, 34), Text = "", TextSize = 14, Parent = work })
	local offers: { { kind: string, name: string, about: string, color: Color3 } } = {
		{
			kind = "delivery",
			name = "Special delivery",
			about = "A package to a door nearby. On foot or by car.",
			color = Color3.fromHex("#7a2f2c"),
		},
		{
			kind = "ride",
			name = "D Ride",
			about = "Drive a fare. You need to be at the wheel.",
			color = Color3.fromHex("#8a6410"),
		},
		{
			kind = "courier",
			name = "Food courier",
			about = "Carry an order door to door, on foot.",
			color = Color3.fromHex("#2f6b4f"),
		},
	}
	for index, offer in offers do
		local row: TextButton = Ui.make("TextButton", {
			Name = offer.kind,
			LayoutOrder = 1 + index,
			Size = UDim2.new(1, 0, 0, 66),
			BackgroundColor3 = offer.color,
			BorderSizePixel = 0,
			Text = "",
			AutoButtonColor = true,
			Parent = work,
		}, { Ui.corner(12) })
		Ui.label({
			Position = UDim2.fromOffset(16, 8),
			Size = UDim2.new(1, -32, 0, 26),
			Text = offer.name,
			FontFace = Ui.Heading,
			TextSize = 24,
			Parent = row,
		})
		Ui.label({
			Position = UDim2.fromOffset(16, 36),
			Size = UDim2.new(1, -32, 0, 20),
			Text = offer.about,
			TextSize = 13,
			TextColor3 = Color3.fromHex("#e4e9e6"),
			Parent = row,
		})
		row.Activated:Connect(function()
			if not Hud.job() then
				Net.event("StartJob"):FireServer(offer.kind)
				Phone.toggle(false)
			end
		end)
		table.insert(workRows, { button = row, color = offer.color })
	end
	Ui.label({
		LayoutOrder = 9,
		Size = UDim2.new(1, 0, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		Text = "One job at a time. Pay lands in your pocket the moment the job is done.",
		TextSize = 13,
		TextColor3 = Color3.fromHex("#a9afab"),
		Parent = work,
	})

	-- Autos
	PhoneAutos.build(page("Autos", "Autos"), function()
		Phone.toggle(false)
	end)

	-- Bank
	local bank = page("Bank", "Bank")
	Ui.label({
		LayoutOrder = 1,
		Size = UDim2.new(1, 0, 0, 18),
		Text = "CASH ON HAND",
		FontFace = Ui.BodyBold,
		TextSize = 12,
		TextColor3 = Ui.Colors.Muted,
		Parent = bank,
	})
	cashLine = Ui.label({
		LayoutOrder = 2,
		Size = UDim2.new(1, 0, 0, 46),
		Text = "$0",
		FontFace = Ui.Heading,
		TextSize = 44,
		TextColor3 = Ui.Colors.Cash,
		Parent = bank,
	})
	Ui.label({
		LayoutOrder = 3,
		Size = UDim2.new(1, 0, 0, 18),
		Text = "DELIVERIES MADE",
		FontFace = Ui.BodyBold,
		TextSize = 12,
		TextColor3 = Ui.Colors.Muted,
		Parent = bank,
	})
	deliveriesLine = Ui.label({
		LayoutOrder = 4,
		Size = UDim2.new(1, 0, 0, 40),
		Text = "0",
		FontFace = Ui.Heading,
		TextSize = 36,
		Parent = bank,
	})
	Ui.label({
		LayoutOrder = 5,
		Size = UDim2.new(1, 0, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		Text = "Your cash and your delivery count are kept between visits.",
		TextSize = 13,
		TextColor3 = Color3.fromHex("#a9afab"),
		Parent = bank,
	})

	-- Maps: the streets for half a kilometre round you, north up.
	local maps = page("Maps", "Maps")
	local side = 288
	local window: CanvasGroup = Ui.make("CanvasGroup", {
		LayoutOrder = 1,
		Size = UDim2.fromOffset(side, side),
		BackgroundColor3 = Color3.fromHex("#192c35"),
		BorderSizePixel = 0,
		Parent = maps,
	}, { Ui.corner(8) })
	mapChart = Minimap.chart(window, side, 1000 * S)
	mapPin = Ui.make("Frame", {
		AnchorPoint = Vector2.new(0.5, 0.5),
		Size = UDim2.fromOffset(14, 14),
		BackgroundColor3 = Color3.fromHex("#ff9369"),
		BorderSizePixel = 0,
		Visible = false,
		ZIndex = 5,
		Parent = window,
	}, { Ui.corner(7), Ui.stroke(Color3.fromHex("#1b2529"), 2) })
	Ui.make("Frame", {
		Name = "You",
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromOffset(side / 2, side / 2),
		Size = UDim2.fromOffset(12, 12),
		BackgroundColor3 = Ui.Colors.Cream,
		BorderSizePixel = 0,
		ZIndex = 6,
		Parent = window,
	}, { Ui.corner(6), Ui.stroke(Color3.fromHex("#151817"), 2) })
	Ui.label({
		LayoutOrder = 2,
		Size = UDim2.new(1, 0, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		Text = "You are the cream dot in the middle. An orange dot marks your job.",
		TextSize = 13,
		TextColor3 = Color3.fromHex("#a9afab"),
		Parent = maps,
	})

	-- The button that opens it, for touch screens and anyone who has not found the key.
	local opener: TextButton = Ui.make("TextButton", {
		Name = "PhoneButton",
		AnchorPoint = if Ui.Touch then Vector2.new(0, 0) else Vector2.new(1, 1),
		Position = if Ui.Touch then UDim2.fromOffset(12, 252) else UDim2.new(1, -24, 1, -24),
		Size = UDim2.fromOffset(104, 44),
		BackgroundColor3 = Ui.Colors.Ink,
		BackgroundTransparency = 0.1,
		BorderSizePixel = 0,
		Text = "PHONE",
		TextColor3 = Ui.Colors.Cream,
		FontFace = Ui.Heading,
		TextSize = 22,
		Parent = gui,
	}, { Ui.corner(8), Ui.stroke(Ui.Colors.Red, 1.5) })
	opener.Activated:Connect(function()
		Phone.toggle()
	end)
	if not Ui.Touch then
		-- While driving the speed readout has this corner, so the button moves up out of its way.
		RunService.Heartbeat:Connect(function()
			local driving = (require)(script.Parent.Drive).active()
			opener.Position = if driving then UDim2.new(1, -24, 1, -78) else UDim2.new(1, -24, 1, -24)
		end)
	end
end

--- Brings what the phone shows up to date.
function Phone.refresh()
	PhoneAutos.refresh()
	local hour = Clock.hour()
	clockLabel.Text = Clock.format(hour)
	local cash = if player then player:GetAttribute("Cash") else nil
	cashLine.Text = Money.format(if typeof(cash) == "number" then cash else 0)
	local deliveries = if player then player:GetAttribute("Deliveries") else nil
	deliveriesLine.Text = tostring(if typeof(deliveries) == "number" then deliveries else 0)
	local job = Hud.job()
	if job then
		workStatus.Text = string.format("On a job: %s, for %s.", job.name, Money.format(job.reward))
	else
		workStatus.Text = "No job in hand. Pick one."
	end
	for _, row in workRows do
		row.button.BackgroundColor3 = if job then Color3.fromHex("#3a3f44") else row.color
		row.button.AutoButtonColor = job == nil
	end
	local character = if player then player.Character else nil
	local root = character and character:FindFirstChild("HumanoidRootPart")
	-- The map follows you, and is only redrawn while its page is the one showing.
	local mapsPage = pages.Maps
	if mapsPage and mapsPage.Visible then
		Minimap.follow(
			mapChart,
			if root and root:IsA("BasePart") then root.Position else MapData.get().spawn.position
		)
		if job then
			local at = Minimap.locate(mapChart, job.position, 9)
			mapPin.Position = UDim2.fromOffset(at.X, at.Y)
			mapPin.Visible = true
		else
			mapPin.Visible = false
		end
	end
end

Phone.build = build
Phone.show = show

function Phone.start()
	build()
	ContextActionService:BindAction("ConcreteJunglePhone", function(_, state: Enum.UserInputState)
		if state == Enum.UserInputState.Begin then
			Phone.toggle()
		end
		return Enum.ContextActionResult.Pass
	end, false, Enum.KeyCode.P, Enum.KeyCode.M, Enum.KeyCode.DPadUp)

	local elapsed = 1
	RunService.Heartbeat:Connect(function(dt: number)
		if not open then
			return
		end
		elapsed += dt
		if elapsed >= 0.25 then
			elapsed = 0
			Phone.refresh()
		end
	end)
end

return Phone
