--!strict
--[[
	The radar in the bottom-left corner: north up, the streets round you, where you are, the job's pin,
	and the name of the street you are on (game-map.js). The phone's Maps app draws a wider view the
	same way.

	Only the streets near you are drawn, and they are redrawn as you move on. That is what lets the
	same radar serve SoHo's eighty streets or the island's nine thousand.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Config = require(ReplicatedStorage.Shared.Config)
local MapData = require(ReplicatedStorage.Shared.MapData)
local Roads = require(ReplicatedStorage.Shared.Roads)
local Hud = require(script.Parent.Hud)
local Ui = require(script.Parent.Ui)

local Minimap = {}

local player = Players.LocalPlayer
local S = Config.StudsPerMeter

local GROUND = Color3.fromHex("#192c35")
local ROAD = Color3.fromHex("#8c9890")
local MAJOR = Color3.fromHex("#adaca0")
local MAJOR_KINDS = { primary = true, secondary = true, trunk = true }

local PANEL = 208 -- pixels square
local SPAN = 300 * S -- studs shown across the radar, 300 m as in the Steam game

export type Chart = {
	canvas: Frame,
	pool: { Frame },
	size: number, -- pixels across the window
	span: number, -- studs across the window
	scale: number, -- pixels per stud
	anchor: Vector3?, -- where the streets now drawn are centred
	shown: Vector3, -- the point now at the middle of the window
}

--- Makes a street chart inside `window`, a square of `size` pixels showing `span` studs across.
function Minimap.chart(window: Instance, size: number, span: number): Chart
	local canvas: Frame = Ui.make("Frame", {
		Name = "Streets",
		Size = UDim2.fromOffset(size, size),
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		Parent = window,
	})
	return {
		canvas = canvas,
		pool = {},
		size = size,
		span = span,
		scale = size / span,
		anchor = nil,
		shown = Vector3.zero,
	}
end

local function redraw(chart: Chart, centre: Vector3)
	local map = MapData.get()
	chart.anchor = centre
	local reach = chart.span * 0.95
	local used = 0
	local half = chart.size / 2
	for _, edge in Roads.edgesNear(map, centre, reach) do
		local major = MAJOR_KINDS[edge.kind] == true
		local width = math.max(3, (edge.halfLeft + edge.halfRight) * chart.scale)
		for i = 2, #edge.points do
			local a, b = edge.points[i - 1], edge.points[i]
			local mid = (a + b) / 2
			if math.abs(mid.X - centre.X) < reach and math.abs(mid.Z - centre.Z) < reach then
				used += 1
				local frame = chart.pool[used]
				if not frame then
					frame = Ui.make("Frame", {
						Name = "Road",
						AnchorPoint = Vector2.new(0.5, 0.5),
						BorderSizePixel = 0,
						Parent = chart.canvas,
					})
					chart.pool[used] = frame
				end
				frame.Position = UDim2.fromOffset(
					half + (mid.X - centre.X) * chart.scale,
					half + (mid.Z - centre.Z) * chart.scale
				)
				frame.Size = UDim2.fromOffset((b - a).Magnitude * chart.scale + width, width)
				frame.Rotation = math.deg(math.atan2(b.Z - a.Z, b.X - a.X))
				frame.BackgroundColor3 = if major then MAJOR else ROAD
				frame.ZIndex = if major then 2 else 1
				frame.Visible = true
			end
		end
	end
	for i = used + 1, #chart.pool do
		chart.pool[i].Visible = false
	end
end

--- Puts `position` at the middle of the chart, drawing the streets round it afresh when it has moved on.
function Minimap.follow(chart: Chart, position: Vector3)
	local previous = chart.anchor
	if not previous or (position - previous).Magnitude > chart.span * 0.2 then
		redraw(chart, position)
	end
	local anchor: Vector3 = chart.anchor or position
	chart.shown = position
	chart.canvas.Position =
		UDim2.fromOffset(-(position.X - anchor.X) * chart.scale, -(position.Z - anchor.Z) * chart.scale)
end

--- Where on the chart's window a place in the world falls, kept `inset` pixels inside its edge.
function Minimap.locate(chart: Chart, place: Vector3, inset: number): Vector2
	local half = chart.size / 2
	local dx = (place.X - chart.shown.X) * chart.scale
	local dz = (place.Z - chart.shown.Z) * chart.scale
	local reach = math.max(math.abs(dx), math.abs(dz))
	local limit = half - inset
	if reach > limit then
		dx, dz = dx / reach * limit, dz / reach * limit
	end
	return Vector2.new(half + dx, half + dz)
end

--- How many street pieces a chart is showing. For tests.
function Minimap.drawn(chart: Chart): number
	local n = 0
	for _, frame in chart.pool do
		if frame.Visible then
			n += 1
		end
	end
	return n
end

--- Builds the radar and returns the function that redraws it for a position and a facing.
function Minimap.build(): (position: Vector3, look: Vector3, dt: number) -> ()
	local map = MapData.get()
	local gui = Ui.screen("ConcreteJungleRadar", 4)

	local panel = Ui.make("Frame", {
		Name = "Radar",
		AnchorPoint = if Ui.Touch then Vector2.new(0, 0) else Vector2.new(0, 1),
		Position = if Ui.Touch then UDim2.fromOffset(12, 6) else UDim2.new(0, 22, 1, -22),
		Size = UDim2.fromOffset(PANEL, PANEL + 30),
		BackgroundColor3 = Color3.fromHex("#171d20"),
		BackgroundTransparency = 0.08,
		BorderSizePixel = 0,
		Parent = gui,
	}, { Ui.corner(6) })

	-- A CanvasGroup clips what is inside it even when the pieces are turned, which a plain frame does not.
	local size = PANEL - 8
	local window = Ui.make("CanvasGroup", {
		Name = "Window",
		Position = UDim2.fromOffset(4, 4),
		Size = UDim2.fromOffset(size, size),
		BackgroundColor3 = GROUND,
		BorderSizePixel = 0,
		Parent = panel,
	}, { Ui.corner(4) })
	local chart = Minimap.chart(window, size, SPAN)

	local pin = Ui.make("Frame", {
		Name = "Destination",
		AnchorPoint = Vector2.new(0.5, 0.5),
		Size = UDim2.fromOffset(14, 14),
		BackgroundColor3 = Color3.fromHex("#ff9369"),
		BorderSizePixel = 0,
		Visible = false,
		ZIndex = 5,
		Parent = window,
	}, { Ui.corner(7), Ui.stroke(Color3.fromHex("#1b2529"), 2) })

	local arrow = Ui.label({
		Name = "You",
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromOffset(size / 2, size / 2),
		Size = UDim2.fromOffset(22, 22),
		Text = "\u{25B2}",
		TextSize = 18,
		TextColor3 = Ui.Colors.Cream,
		TextXAlignment = Enum.TextXAlignment.Center,
		ZIndex = 6,
		Parent = window,
	})
	Ui.stroke(Color3.fromHex("#151817"), 1.5).Parent = arrow

	local street = Ui.label({
		Name = "Street",
		Position = UDim2.fromOffset(8, PANEL - 2),
		Size = UDim2.new(1, -16, 0, 26),
		Text = "",
		FontFace = Ui.Display,
		TextSize = 15,
		TextTruncate = Enum.TextTruncate.AtEnd,
		TextWrapped = false,
		Parent = panel,
	})

	local sinceName = 1
	return function(position: Vector3, look: Vector3, dt: number)
		Minimap.follow(chart, position)
		arrow.Rotation = math.deg(math.atan2(look.X, -look.Z))

		local job = Hud.job()
		if job then
			local at = Minimap.locate(chart, job.position, 9)
			pin.Position = UDim2.fromOffset(at.X, at.Y)
			pin.Visible = true
		else
			pin.Visible = false
		end

		sinceName += dt
		if sinceName > 0.4 then
			sinceName = 0
			local edge = Roads.nearestEdge(map, position, 40 * S)
			-- Off any street: say which part of town this is.
			local elsewhere = if map.island then "Manhattan" else Config.Neighbourhood
			street.Text = if edge then edge.name else elsewhere
		end
	end
end

function Minimap.start()
	local update = Minimap.build()
	RunService.RenderStepped:Connect(function(dt: number)
		local character = player.Character
		local root = character and character:FindFirstChild("HumanoidRootPart")
		if root and root:IsA("BasePart") then
			update(root.Position, root.CFrame.LookVector, dt)
		end
	end)
end

return Minimap
