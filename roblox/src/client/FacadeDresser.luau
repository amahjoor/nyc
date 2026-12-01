--!strict
--[[
	Gives the plain buildings of the wider island their faces as you come near.

	SoHo's facades are baked into the place, some fifty parts a building. The other 43,000 buildings
	on the island could not be: that would be over two million parts. So out there each building is a
	plain box, and this, on each player's own device, dresses the ones within about a hundred metres
	with bands of glass, piers and a cornice, and undresses them again as the player moves on. Only
	that player sees them, and only a few thousand parts exist at any time.

	What kind of building a box is, is read from its wall material, which the bake chose with the
	Steam game's own rules: brick for tenements and apartment houses, plaster for lofts, sandstone for
	row houses, limestone for civic and deco buildings, glass for towers. Storey heights and bay widths
	are the Steam game's for those types (facade.js).

	Boxes only: a building whose outline needed wedges keeps its plain walls for now.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Config = require(ReplicatedStorage.Shared.Config)

local FacadeDresser = {}

local S = Config.StudsPerMeter

type Style = {
	floor: number,
	bay: number,
	glassWide: number,
	glassHigh: number,
	sill: number,
	ground: number,
	cornice: number,
	glassy: boolean,
}

-- Metres. glassWide and glassHigh are shares of a bay and of a storey; sill is the share of a storey below the glass.
local STYLES: { [Enum.Material]: Style } = {
	[Enum.Material.Brick] = {
		floor = 3.05,
		bay = 2.5,
		glassWide = 0.42,
		glassHigh = 0.58,
		sill = 0.24,
		ground = 3.9,
		cornice = 0.9,
		glassy = false,
	},
	[Enum.Material.Plaster] = {
		floor = 4.15,
		bay = 2.9,
		glassWide = 0.7,
		glassHigh = 0.72,
		sill = 0.13,
		ground = 4.9,
		cornice = 1.35,
		glassy = false,
	},
	[Enum.Material.Sandstone] = {
		floor = 3.35,
		bay = 2.15,
		glassWide = 0.42,
		glassHigh = 0.62,
		sill = 0.2,
		ground = 0,
		cornice = 0.75,
		glassy = false,
	},
	[Enum.Material.Limestone] = {
		floor = 3.6,
		bay = 2.4,
		glassWide = 0.5,
		glassHigh = 0.6,
		sill = 0.26,
		ground = 5.4,
		cornice = 1.0,
		glassy = false,
	},
	[Enum.Material.Concrete] = {
		floor = 2.85,
		bay = 3.3,
		glassWide = 0.56,
		glassHigh = 0.5,
		sill = 0.3,
		ground = 3.6,
		cornice = 0.32,
		glassy = false,
	},
	[Enum.Material.WoodPlanks] = {
		floor = 2.9,
		bay = 3.3,
		glassWide = 0.34,
		glassHigh = 0.5,
		sill = 0.28,
		ground = 0,
		cornice = 0.22,
		glassy = false,
	},
	[Enum.Material.SmoothPlastic] = {
		floor = 3.9,
		bay = 1.5,
		glassWide = 0.94,
		glassHigh = 0.72,
		sill = 0.28,
		ground = 6,
		cornice = 0.5,
		glassy = true,
	},
}

local REACH = 105 * S -- dress buildings whose middle is within this of the player
local LET_GO = 150 * S -- and undress them beyond this
local PER_STEP = 5 -- buildings dressed in one step, so no single frame carries the lot
local BUDGET = 9000 -- decoration parts in existence at once
local MOST_FLOORS = 16 -- storeys dressed from the ground up; above that a tower keeps its plain shaft
local MOST_PIERS = 10

local GLASS = Color3.fromHex("#27333b")
local SHOP_GLASS = Color3.fromHex("#6d8b95")
local DOOR = Color3.fromHex("#3f3a35")

type Dressed = { folder: Folder, count: number }

local dressed: { [BasePart]: Dressed } = {}
local total = 0
local holder: Folder? = nil
local buildings: Instance? = nil
local overlap = OverlapParams.new()
local wallParams = RaycastParams.new()

local function getHolder(): Folder
	local current = holder
	if current and current.Parent then
		return current
	end
	local made = Instance.new("Folder")
	made.Name = "FacadeDetail"
	made.Parent = Workspace
	holder = made
	return made
end

--- Adds the facade of one box building. Returns how many parts it took.
function FacadeDresser.dress(building: BasePart): number
	if dressed[building] then
		return 0
	end
	local style = STYLES[building.Material]
	if not style then
		return 0
	end
	local folder = Instance.new("Folder")
	folder.Name = "Facade"
	local count = 0

	local cframe = building.CFrame
	local size = building.Size
	local height = size.Y
	local base = building.Position.Y - height / 2
	local up = Vector3.yAxis
	local wall = building.Color
	local trim = wall:Lerp(Color3.new(1, 1, 1), 0.35)
	local floorHeight = style.floor * S
	local ground = style.ground * S
	if ground > 0 and height < ground * 1.7 then
		ground = 0
	end
	local cornice = math.min(style.cornice * S, height * 0.2)

	local function slab(
		centre: Vector3,
		tangent: Vector3,
		_normal: Vector3,
		wide: number,
		tall: number,
		deep: number,
		color: Color3,
		reflect: number?
	)
		if wide < 0.2 or tall < 0.2 then
			return
		end
		local part = Instance.new("Part")
		part.Anchored = true
		part.CanCollide = false
		part.CanQuery = false
		part.CanTouch = false
		part.CastShadow = false
		part.Material = Enum.Material.SmoothPlastic
		part.Color = color
		if reflect then
			part.Reflectance = reflect
		end
		part.Size = Vector3.new(wide, tall, deep)
		part.CFrame = CFrame.fromMatrix(centre, tangent, up, tangent:Cross(up))
		part.TopSurface = Enum.SurfaceType.Smooth
		part.BottomSurface = Enum.SurfaceType.Smooth
		part.Parent = folder
		count += 1
	end

	local faces = {
		{ normal = cframe.RightVector, tangent = cframe.LookVector, half = size.X / 2, wide = size.Z },
		{ normal = -cframe.RightVector, tangent = -cframe.LookVector, half = size.X / 2, wide = size.Z },
		{ normal = cframe.LookVector, tangent = -cframe.RightVector, half = size.Z / 2, wide = size.X },
		{ normal = -cframe.LookVector, tangent = cframe.RightVector, half = size.Z / 2, wide = size.X },
	}
	for _, face in faces do
		local wide = face.wide
		if wide < 3 * S then
			continue
		end
		-- A wall against the next building is not a facade.
		local middle = Vector3.new(
			building.Position.X,
			base + math.min(height * 0.5, 6 * S),
			building.Position.Z
		) + face.normal * (face.half + 0.3)
		if Workspace:Raycast(middle, face.normal * (1.6 * S), wallParams) then
			continue
		end
		local origin = Vector3.new(building.Position.X, base, building.Position.Z) + face.normal * face.half
		-- A point on this face: `along` studs from its middle, `above` studs up, `out` studs proud of the wall.
		local function at(along: number, above: number, out: number): Vector3
			return origin + face.tangent * along + up * above + face.normal * out
		end

		local bays = math.max(1, math.round(wide / (style.bay * S)))
		local bayWide = wide / bays
		local margin = (1 - style.glassWide) * bayWide / 2
		local glassWide = wide - margin * 2
		local top = height - cornice

		-- Storeys of glass, from the ground storey up.
		local floors = 0
		local y = ground
		while y + floorHeight * 0.78 <= top and floors < MOST_FLOORS do
			local low = y + style.sill * floorHeight
			local tall = style.glassHigh * floorHeight
			slab(at(0, low + tall / 2, 0.1), face.tangent, face.normal, glassWide, tall, 0.2, GLASS, 0.2)
			floors += 1
			y += floorHeight
		end
		local dressedTop = math.min(top, y)

		-- Piers between the bays, proud of the glass. Towers of glass have thin mullions instead.
		if floors > 0 and bays > 1 and margin * 2 > 0.25 then
			local every = math.max(1, math.ceil((bays - 1) / MOST_PIERS))
			for bay = every, bays - 1, every do
				local along = -wide / 2 + bay * bayWide
				local pierWide = if style.glassy then 0.35 else margin * 2
				slab(
					at(along, (ground + dressedTop) / 2, 0.3),
					face.tangent,
					face.normal,
					pierWide,
					dressedTop - ground,
					0.6,
					if style.glassy then trim else wall
				)
			end
		end

		-- Cornice.
		if cornice > 0.4 then
			slab(at(0, height - cornice / 2, 0.45), face.tangent, face.normal, wide + 0.5, cornice, 0.9, trim)
		end

		-- Street storey: plate glass and a door.
		if ground > 0 then
			slab(
				at(0, ground * 0.435, 0.12),
				face.tangent,
				face.normal,
				wide - 2.4,
				ground * 0.61,
				0.24,
				SHOP_GLASS,
				0.22
			)
			slab(at(0, ground * 0.975, 0.4), face.tangent, face.normal, wide, ground * 0.05, 0.8, trim)
			local doorTall = math.min(2.3 * S, ground * 0.72)
			slab(at(wide * 0.22, doorTall / 2, 0.2), face.tangent, face.normal, 1.24 * S, doorTall, 0.4, DOOR)
		end
	end

	if count == 0 then
		folder:Destroy()
		-- Remember it all the same, so a building with nothing to add is not tried again every step.
		dressed[building] = { folder = Instance.new("Folder"), count = 0 }
		return 0
	end
	folder.Parent = getHolder()
	dressed[building] = { folder = folder, count = count }
	total += count
	return count
end

local function undress(building: BasePart)
	local entry = dressed[building]
	if entry then
		entry.folder:Destroy()
		total -= entry.count
		dressed[building] = nil
	end
end

--- One round: dress a few of the nearest plain buildings, and undress those left behind.
function FacadeDresser.step(position: Vector3): number
	local source = buildings
	if not source then
		return 0
	end
	local flat = Vector3.new(position.X, 0, position.Z)
	for building in dressed do
		local away = (Vector3.new(building.Position.X, 0, building.Position.Z) - flat).Magnitude
		if building.Parent == nil or away > LET_GO then
			undress(building)
		end
	end
	if total >= BUDGET then
		return 0
	end
	local near: { { part: BasePart, away: number } } = {}
	for _, part in Workspace:GetPartBoundsInRadius(position, REACH, overlap) do
		if
			part:IsA("Part")
			and part.Shape == Enum.PartType.Block
			and part.Name == "Building"
			and not dressed[part]
		then
			table.insert(
				near,
				{ part = part, away = (Vector3.new(part.Position.X, 0, part.Position.Z) - flat).Magnitude }
			)
		end
	end
	table.sort(near, function(a, b)
		return a.away < b.away
	end)
	local done = 0
	for index = 1, math.min(PER_STEP, #near) do
		FacadeDresser.dress(near[index].part)
		done += 1
		if total >= BUDGET then
			break
		end
	end
	return done
end

--- How many buildings are dressed and how many parts that takes. For tests and tuning.
function FacadeDresser.counts(): (number, number)
	local n = 0
	for _, entry in dressed do
		if entry.count > 0 then
			n += 1
		end
	end
	return n, total
end

--- Finds the island's buildings. Returns false in the SoHo-only place, where there are none to dress.
function FacadeDresser.configure(): boolean
	local island = Workspace:FindFirstChild("Island")
	local found = island and island:WaitForChild("Buildings", 20)
	if not found then
		return false
	end
	buildings = found
	overlap.FilterType = Enum.RaycastFilterType.Include
	overlap.FilterDescendantsInstances = { found }
	overlap.MaxParts = 600
	local walls: { Instance } = { found }
	local map = Workspace:FindFirstChild("Map")
	if map then
		table.insert(walls, map)
	end
	wallParams.FilterType = Enum.RaycastFilterType.Include
	wallParams.FilterDescendantsInstances = walls
	return true
end

function FacadeDresser.start()
	task.spawn(function()
		if not FacadeDresser.configure() then
			return
		end
		local player = Players.LocalPlayer
		while true do
			task.wait(0.2)
			local character = player.Character
			local root = character and character:FindFirstChild("HumanoidRootPart")
			if root and root:IsA("BasePart") then
				FacadeDresser.step(root.Position)
			end
		end
	end)
end

return FacadeDresser
