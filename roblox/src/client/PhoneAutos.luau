--!strict
--[[
	The phone's Autos app: today's lot, and the cars you own. Buying and having a car brought round
	are asked of the server (Server/AutoService); this only shows and asks.
]]

local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local AutoMarket = require(ReplicatedStorage.Shared.AutoMarket)
local Money = require(ReplicatedStorage.Shared.Money)
local Net = require(ReplicatedStorage.Shared.Net)
local VehicleModel = require(ReplicatedStorage.Shared.VehicleModel)
local Ui = require(script.Parent.Ui)

local PhoneAutos = {}

local player = Players.LocalPlayer :: Player?
local list: ScrollingFrame
local shownDay: number? = nil
local shownCars: string? = nil
local buyButtons: { { button: TextButton, price: number } } = {}
local onChosen: (() -> ())? = nil

--- "0-60 in 6.8 s, 146 mph", from the body kind's handling ratios.
local function figures(kind: string): string
	local handling = VehicleModel.BODY_HANDLING[kind] or VehicleModel.BODY_HANDLING.sedan
	local reference = VehicleModel.REFERENCE
	return string.format(
		"0\u{2013}60 in %.1f s  \u{00B7}  %d mph",
		reference.zeroToSixty / handling.power,
		math.round(reference.topSpeed * handling.top)
	)
end

local function heading(text: string, order: number)
	Ui.label({
		LayoutOrder = order,
		Size = UDim2.new(1, 0, 0, 22),
		Text = text,
		FontFace = Ui.BodyBold,
		TextSize = 12,
		TextColor3 = Ui.Colors.Blush,
		Parent = list,
	})
end

local function row(
	order: number,
	paint: string,
	title: string,
	detail: string,
	action: string,
	accent: Color3
): TextButton
	local frame = Ui.make("Frame", {
		LayoutOrder = order,
		Size = UDim2.new(1, 0, 0, 62),
		BackgroundColor3 = Color3.fromHex("#20262a"),
		BorderSizePixel = 0,
		Parent = list,
	}, { Ui.corner(10) })
	Ui.make("Frame", {
		Name = "Paint",
		Position = UDim2.fromOffset(10, 12),
		Size = UDim2.fromOffset(14, 38),
		BackgroundColor3 = Color3.fromHex(paint),
		BorderSizePixel = 0,
		Parent = frame,
	}, { Ui.corner(4), Ui.stroke(Color3.fromHex("#0c0e10"), 1) })
	Ui.label({
		Position = UDim2.fromOffset(34, 7),
		Size = UDim2.new(1, -150, 0, 24),
		Text = title,
		FontFace = Ui.Heading,
		TextSize = 21,
		TextWrapped = false,
		TextTruncate = Enum.TextTruncate.AtEnd,
		Parent = frame,
	})
	Ui.label({
		Position = UDim2.fromOffset(34, 32),
		Size = UDim2.new(1, -150, 0, 24),
		Text = detail,
		TextSize = 11,
		TextColor3 = Color3.fromHex("#b6bdb9"),
		TextWrapped = true,
		Parent = frame,
	})
	local button: TextButton = Ui.make("TextButton", {
		AnchorPoint = Vector2.new(1, 0.5),
		Position = UDim2.new(1, -8, 0.5, 0),
		Size = UDim2.fromOffset(104, 40),
		BackgroundColor3 = accent,
		BorderSizePixel = 0,
		Text = action,
		TextColor3 = Ui.Colors.Ink,
		FontFace = Ui.BodyBold,
		TextSize = 14,
		Parent = frame,
	}, { Ui.corner(8) })
	return button
end

local function rebuild(day: number, carsJson: string)
	for _, child in list:GetChildren() do
		if not child:IsA("UIListLayout") then
			child:Destroy()
		end
	end
	table.clear(buyButtons)

	local owned: { AutoMarket.Owned } = {}
	pcall(function()
		local decoded = HttpService:JSONDecode(carsJson)
		if typeof(decoded) == "table" then
			owned = decoded
		end
	end)
	local order = 0
	if #owned > 0 then
		order += 1
		heading("MY CARS", order)
		for index, car in owned do
			order += 1
			local button = row(
				order,
				car.paint,
				AutoMarket.label(car.kind, car.year),
				figures(car.kind),
				"Bring round",
				Color3.fromHex("#9fc8d5")
			)
			button.Activated:Connect(function()
				Net.event("SummonCar"):FireServer(index)
				if onChosen then
					onChosen()
				end
			end)
		end
	end
	order += 1
	heading("FOR SALE TODAY", order)
	for _, listing in AutoMarket.listings(day) do
		order += 1
		local button = row(
			order,
			listing.paint,
			listing.label,
			string.format(
				"%s  \u{00B7}  %s mi\n%s",
				listing.colour,
				Money.format(listing.miles):sub(2),
				figures(listing.kind)
			),
			Money.format(listing.price),
			Ui.Colors.Cream
		)
		button.Activated:Connect(function()
			Net.event("BuyCar"):FireServer(listing.id)
			if onChosen then
				onChosen()
			end
		end)
		table.insert(buyButtons, { button = button, price = listing.price })
	end
end

--- Builds the app into a page of the phone. `chosen` is called after a tap that asks the server for something.
function PhoneAutos.build(page: Frame, chosen: () -> ())
	onChosen = chosen
	list = Ui.make("ScrollingFrame", {
		Name = "Cars",
		LayoutOrder = 1,
		Size = UDim2.new(1, 0, 1, -44),
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		ScrollBarThickness = 4,
		ScrollBarImageColor3 = Ui.Colors.Muted,
		CanvasSize = UDim2.new(0, 0, 0, 0),
		AutomaticCanvasSize = Enum.AutomaticSize.Y,
		ScrollingDirection = Enum.ScrollingDirection.Y,
		Parent = page,
	}, {
		Ui.make("UIListLayout", { SortOrder = Enum.SortOrder.LayoutOrder, Padding = UDim.new(0, 8) }),
	})
	PhoneAutos.refresh()
end

--- Redraws the lists when the lot or the garage has changed, and greys out what cannot be afforded.
function PhoneAutos.refresh()
	local day = Workspace:GetAttribute("MarketDay")
	local today = if typeof(day) == "number" then day else AutoMarket.today()
	local cars = if player then player:GetAttribute("Cars") else nil
	local carsJson = if typeof(cars) == "string" then cars else "[]"
	if today ~= shownDay or carsJson ~= shownCars then
		shownDay = today
		shownCars = carsJson
		rebuild(today, carsJson)
	end
	local cash = if player then player:GetAttribute("Cash") else nil
	local have = if typeof(cash) == "number" then cash else 0
	for _, entry in buyButtons do
		local affordable = have >= entry.price
		entry.button.BackgroundColor3 = if affordable then Ui.Colors.Cream else Color3.fromHex("#3a3f44")
		entry.button.TextColor3 = if affordable then Ui.Colors.Ink else Ui.Colors.Muted
	end
end

return PhoneAutos
