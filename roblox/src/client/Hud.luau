--!strict
--[[
	What is on screen during play: cash, the delivery card, messages, and (while driving) speed.
	Text and layout follow the Steam game's HUD (hud.js, style.css).
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local StarterGui = game:GetService("StarterGui")
local TweenService = game:GetService("TweenService")

local Clock = require(ReplicatedStorage.Shared.Clock)
local Config = require(ReplicatedStorage.Shared.Config)
local Money = require(ReplicatedStorage.Shared.Money)
local Net = require(ReplicatedStorage.Shared.Net)
local Report = require(script.Parent.Report)
local Sounds = require(script.Parent.Sounds)
local Ui = require(script.Parent.Ui)

local Hud = {}

local player = Players.LocalPlayer
local S = Config.StudsPerMeter

local cashLabel: TextLabel
local gainLabel: TextLabel
local toastFrame: CanvasGroup
local toastLabel: TextLabel
local card: Frame
local cardKicker: TextLabel
local cardTitle: TextLabel
local cardBody: TextLabel
local cardMeta: TextLabel
local cardTimer: TextLabel
local speedLabel: TextLabel
local hintLabel: TextLabel

export type JobView = {
	kind: string, -- "delivery" or "ride"
	stage: string, -- "pickup" or "dropoff"
	name: string,
	position: Vector3,
	radius: number,
	deadline: number,
	total: number,
	reward: number,
	number: number,
}

local job: JobView? = nil
local lastCash: number? = nil
local toastTicket = 0
local gainTicket = 0
local cardTicket = 0

--- Shows a message at the bottom of the screen for a few seconds.
function Hud.toast(text: string, seconds: number?)
	toastTicket += 1
	local ticket = toastTicket
	toastLabel.Text = text
	toastFrame.Visible = true
	toastFrame.GroupTransparency = 1
	TweenService:Create(toastFrame, TweenInfo.new(0.18), { GroupTransparency = 0 }):Play()
	task.delay(seconds or 4, function()
		if toastTicket == ticket then
			local fade = TweenService:Create(toastFrame, TweenInfo.new(0.3), { GroupTransparency = 1 })
			fade:Play()
			fade.Completed:Wait()
			if toastTicket == ticket then
				toastFrame.Visible = false
			end
		end
	end)
end

--- A line under the controls, such as "F · Exit". Empty hides it.
function Hud.hint(text: string)
	hintLabel.Text = text
	hintLabel.Visible = text ~= ""
end

--- Speed in mph while driving; nil hides it.
function Hud.speed(mph: number?)
	if mph == nil then
		speedLabel.Visible = false
		return
	end
	speedLabel.Visible = true
	speedLabel.Text = string.format("%d MPH", math.floor(mph + 0.5))
end

function Hud.job(): JobView?
	return job
end

local function showCash(amount: number)
	cashLabel.Text = Money.format(amount)
	if lastCash ~= nil and amount > lastCash then
		gainTicket += 1
		local ticket = gainTicket
		gainLabel.Text = "+" .. Money.format(amount - lastCash)
		Sounds.play("Coin", 0.6)
		gainLabel.Visible = true
		task.delay(3, function()
			if gainTicket == ticket then
				gainLabel.Visible = false
			end
		end)
	end
	lastCash = amount
end

local function showCard(kicker: string, title: string, body: string, meta: string, timer: string)
	cardKicker.Text = kicker
	cardTitle.Text = title
	cardBody.Text = body
	cardMeta.Text = meta
	cardTimer.Text = timer
	card.Visible = true
end

local function onJob(state: string, detail: any)
	local kind: string = if typeof(detail) == "table" and typeof(detail.kind) == "string"
		then detail.kind
		else "delivery"
	Report.once("job-" .. state .. "-" .. kind, kind .. " " .. state)
	cardTicket += 1
	local ticket = cardTicket
	if state == "active" and typeof(detail) == "table" then
		job = detail :: JobView
		local pickup = detail.stage == "pickup"
		if kind == "ride" then
			if pickup then
				showCard(
					"D RIDE  \u{00B7}  PICKUP",
					detail.name,
					"A rider is waiting at the kerb. Stop beside them.",
					"",
					""
				)
			else
				showCard(
					"D RIDE  \u{00B7}  DROP-OFF",
					detail.name,
					"Take your rider to the door. Stop at the kerb outside.",
					"",
					""
				)
			end
		elseif kind == "courier" then
			if pickup then
				showCard(
					string.format("COLLECT ORDER #%d", 100 + (detail.number or 1)),
					detail.name,
					"On foot. Walk up to the door to collect the bag.",
					"",
					""
				)
			else
				showCard(
					"HAND BAG TO",
					detail.name,
					"On foot. Walk up to the door while it is still warm.",
					"",
					""
				)
			end
		else
			showCard(
				"SPECIAL DELIVERY",
				detail.name,
				"Follow the orange marker. Slow to a stop inside the ring to make the drop.",
				"",
				""
			)
		end
	elseif state == "complete" then
		job = nil
		if kind == "ride" then
			showCard(
				"RIDE COMPLETE",
				"Meter\u{2019}s off.",
				"Your fare is in. Pick up another, or go your own way.",
				"FREE ROAM",
				"NO RUSH"
			)
		elseif kind == "courier" then
			showCard(
				"ORDER DELIVERED",
				"Still warm.",
				"Pay and tip are in. There is always another order.",
				"FREE ROAM",
				"NO RUSH"
			)
		else
			showCard(
				"DELIVERY COMPLETE",
				"Another block. Another dollar.",
				"Your payment is in. Keep exploring or pick up another delivery.",
				"FREE ROAM",
				"NO RUSH"
			)
		end
		task.delay(7, function()
			if cardTicket == ticket then
				card.Visible = false
			end
		end)
	elseif state == "failed" then
		job = nil
		showCard(
			"THE NIGHT SHIFT",
			"Next one\u{2019}s yours.",
			"Open your phone for more work. The city is yours to explore.",
			"",
			""
		)
		task.delay(6, function()
			if cardTicket == ticket then
				card.Visible = false
			end
		end)
	else
		job = nil
		card.Visible = false
	end
end

local function build()
	local gui = Ui.screen("ConcreteJungleHud", 5)

	-- Cash, top right.
	local cash = Ui.make("Frame", {
		Name = "Cash",
		AnchorPoint = Vector2.new(1, 0),
		Position = UDim2.new(1, -22, 0, 12),
		Size = UDim2.fromOffset(240, 64),
		BackgroundTransparency = 1,
		Parent = gui,
	})
	cashLabel = Ui.label({
		Name = "Amount",
		Size = UDim2.new(1, 0, 0, 38),
		Text = "$0",
		TextColor3 = Ui.Colors.Cash,
		FontFace = Ui.Heading,
		TextSize = 34,
		TextXAlignment = Enum.TextXAlignment.Right,
		Parent = cash,
	})
	Ui.stroke(Color3.fromHex("#151817"), 2).Parent = cashLabel
	gainLabel = Ui.label({
		Name = "Gain",
		Position = UDim2.fromOffset(0, 38),
		Size = UDim2.new(1, 0, 0, 24),
		Text = "",
		TextColor3 = Ui.Colors.Gain,
		FontFace = Ui.Heading,
		TextSize = 24,
		TextXAlignment = Enum.TextXAlignment.Right,
		Visible = false,
		Parent = cash,
	})
	Ui.stroke(Color3.fromHex("#151817"), 2).Parent = gainLabel

	-- Delivery card, under the cash.
	card = Ui.make("Frame", {
		Name = "JobCard",
		AnchorPoint = Vector2.new(1, 0),
		Position = UDim2.new(1, -22, 0, 84),
		Size = UDim2.fromOffset(284, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		BackgroundColor3 = Ui.Colors.Panel,
		BackgroundTransparency = 0.12,
		BorderSizePixel = 0,
		Visible = false,
		Parent = gui,
	}, {
		Ui.make("Frame", {
			Name = "Rule",
			Size = UDim2.new(1, 0, 0, 2),
			BackgroundColor3 = Ui.Colors.Red,
			BorderSizePixel = 0,
		}),
		Ui.make("UIPadding", {
			PaddingLeft = UDim.new(0, 14),
			PaddingRight = UDim.new(0, 14),
			PaddingTop = UDim.new(0, 12),
			PaddingBottom = UDim.new(0, 12),
		}),
		Ui.make("UIListLayout", { SortOrder = Enum.SortOrder.LayoutOrder, Padding = UDim.new(0, 5) }),
	})
	cardKicker = Ui.label({
		Name = "Kicker",
		LayoutOrder = 1,
		Size = UDim2.new(1, 0, 0, 12),
		TextSize = 11,
		FontFace = Ui.BodyBold,
		TextColor3 = Ui.Colors.Blush,
		Parent = card,
	})
	cardTitle = Ui.label({
		Name = "Title",
		LayoutOrder = 2,
		Size = UDim2.new(1, 0, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		TextSize = 24,
		FontFace = Ui.Display,
		Parent = card,
	})
	cardBody = Ui.label({
		Name = "Body",
		LayoutOrder = 3,
		Size = UDim2.new(1, 0, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		TextSize = 13,
		TextColor3 = Color3.fromHex("#a9afab"),
		Parent = card,
	})
	local row = Ui.make("Frame", {
		Name = "Row",
		LayoutOrder = 4,
		Size = UDim2.new(1, 0, 0, 22),
		BackgroundTransparency = 1,
		Parent = card,
	})
	cardMeta = Ui.label({
		Name = "Meta",
		Size = UDim2.fromScale(0.6, 1),
		TextSize = 13,
		FontFace = Ui.BodyBold,
		TextColor3 = Ui.Colors.Blush,
		Parent = row,
	})
	cardTimer = Ui.label({
		Name = "Timer",
		Position = UDim2.fromScale(0.6, 0),
		Size = UDim2.fromScale(0.4, 1),
		TextSize = 20,
		FontFace = Ui.Heading,
		TextXAlignment = Enum.TextXAlignment.Right,
		Parent = row,
	})

	-- Messages, bottom centre.
	toastFrame = Ui.make("CanvasGroup", {
		Name = "Toast",
		AnchorPoint = Vector2.new(0.5, 1),
		Position = UDim2.new(0.5, 0, 1, -118),
		Size = UDim2.fromOffset(420, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		BackgroundColor3 = Color3.fromHex("#1b2227"),
		BackgroundTransparency = 0.08,
		BorderSizePixel = 0,
		Visible = false,
		Parent = gui,
	}, {
		Ui.make("Frame", {
			Name = "Rule",
			Size = UDim2.new(0, 2, 1, 0),
			BackgroundColor3 = Ui.Colors.Red,
			BorderSizePixel = 0,
		}),
	})
	toastLabel = Ui.label({
		Name = "Text",
		Position = UDim2.fromOffset(14, 0),
		Size = UDim2.new(1, -26, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		TextSize = 15,
		Parent = toastFrame,
	})
	Ui.make(
		"UIPadding",
		{ PaddingTop = UDim.new(0, 10), PaddingBottom = UDim.new(0, 10), Parent = toastLabel }
	)

	hintLabel = Ui.label({
		Name = "Hint",
		AnchorPoint = Vector2.new(0.5, 1),
		Position = UDim2.new(0.5, 0, 1, -84),
		Size = UDim2.fromOffset(520, 22),
		TextSize = 13,
		FontFace = Ui.BodyBold,
		TextXAlignment = Enum.TextXAlignment.Center,
		Visible = false,
		Parent = gui,
	})
	Ui.stroke(Color3.fromHex("#151817"), 2, 0.2).Parent = hintLabel

	speedLabel = Ui.label({
		Name = "Speed",
		AnchorPoint = if Ui.Touch then Vector2.new(0.5, 1) else Vector2.new(1, 1),
		Position = if Ui.Touch then UDim2.new(0.5, 0, 1, -16) else UDim2.new(1, -24, 1, -24),
		Size = UDim2.fromOffset(200, 44),
		Text = "0 MPH",
		FontFace = Ui.Heading,
		TextSize = 38,
		TextXAlignment = if Ui.Touch then Enum.TextXAlignment.Center else Enum.TextXAlignment.Right,
		Visible = false,
		Parent = gui,
	})
	Ui.stroke(Color3.fromHex("#151817"), 2).Parent = speedLabel
end

Hud.build = build
Hud.showJob = onJob
Hud.showCash = showCash

function Hud.start()
	build()

	-- The cash figure stands in for Roblox's player list in this corner.
	task.spawn(function()
		for _ = 1, 20 do
			local ok = pcall(function()
				StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.PlayerList, false)
			end)
			if ok then
				break
			end
			task.wait(0.5)
		end
	end)

	local function refresh()
		local cash = player:GetAttribute("Cash")
		if typeof(cash) == "number" then
			showCash(cash)
		end
	end
	player:GetAttributeChangedSignal("Cash"):Connect(refresh)
	refresh()

	Net.event("Toast").OnClientEvent:Connect(function(text: unknown, seconds: unknown)
		if typeof(text) == "string" then
			Hud.toast(text, if typeof(seconds) == "number" then seconds else nil)
		end
	end)
	Net.event("Job").OnClientEvent:Connect(function(state: unknown, detail: unknown)
		if typeof(state) == "string" then
			onJob(state, detail)
		end
	end)

	-- Distance and time left on the delivery card.
	RunService.Heartbeat:Connect(function()
		local current = job
		if not current then
			return
		end
		local character = player.Character
		local root = character and character:FindFirstChild("HumanoidRootPart")
		if root and root:IsA("BasePart") then
			local metres = (Vector3.new(root.Position.X, 0, root.Position.Z) - current.position).Magnitude / S
			local what = if current.stage == "pickup" then "PICKUP" else "DROP"
			cardMeta.Text = string.format("%d M TO %s", math.floor(metres + 0.5), what)
		end
		local left = math.max(0, current.deadline - Clock.now())
		cardTimer.Text = string.format("%d:%02d", math.floor(left / 60), math.floor(left % 60))
		cardTimer.TextColor3 = if left < 15 then Ui.Colors.Red else Ui.Colors.Cream
	end)
end

return Hud
