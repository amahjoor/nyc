--!strict
--[[
	Geometry on the street network: where a distance along an edge is, which street a point is on,
	and what the lights at a junction are showing.
]]

local Config = require(script.Parent.Config)
local MapData = require(script.Parent.MapData)

local Roads = {}

--- Right of a direction of travel on the ground plane (z runs south, so facing +z has -x on the right).
function Roads.rightOf(dir: Vector3): Vector3
	return Vector3.new(-dir.Z, 0, dir.X)
end

--- The point `distance` studs along a polyline, and the direction of travel there.
function Roads.along(points: { Vector3 }, distance: number): (Vector3, Vector3)
	local left = math.max(0, distance)
	local count = #points
	for i = 2, count do
		local a, b = points[i - 1], points[i]
		local d = (b - a).Magnitude
		if left <= d or i == count then
			local dir = if d > 1e-6 then (b - a) / d else Vector3.zAxis
			return a + dir * math.min(left, d), dir
		end
		left -= d
	end
	return points[1], Vector3.zAxis
end

--- A point on an edge for traffic: `distance` from the end it set out from, `offset` to its right.
function Roads.onEdge(
	edge: MapData.Edge,
	forward: boolean,
	distance: number,
	offset: number
): (Vector3, Vector3)
	if forward then
		local point, dir = Roads.along(edge.points, distance)
		return point + Roads.rightOf(dir) * offset, dir
	end
	local point, dir = Roads.along(edge.points, edge.length - distance)
	local travel = -dir
	return point + Roads.rightOf(travel) * offset, travel
end

local function distanceToSegment(p: Vector3, a: Vector3, b: Vector3): (number, number)
	local ab = b - a
	local l2 = ab.X * ab.X + ab.Z * ab.Z
	local t = if l2 > 0 then math.clamp(((p.X - a.X) * ab.X + (p.Z - a.Z) * ab.Z) / l2, 0, 1) else 0
	local q = a + ab * t
	return math.sqrt((p.X - q.X) ^ 2 + (p.Z - q.Z) ^ 2), t
end

-- The island has nine thousand streets; nobody should look through all of them to find the one
-- underfoot. Edges are filed by the squares of ground they pass over.
local CELL = 420 -- studs, about 120 m
local grids: { [MapData.Map]: { [number]: { MapData.Edge } } } = setmetatable({} :: any, { __mode = "k" })

local function cellKey(cx: number, cz: number): number
	return (cx + 4096) * 8192 + (cz + 4096)
end

local function gridOf(map: MapData.Map): { [number]: { MapData.Edge } }
	local grid = grids[map]
	if grid then
		return grid
	end
	local made: { [number]: { MapData.Edge } } = {}
	for _, edge in map.edges do
		local minX, maxX, minZ, maxZ = math.huge, -math.huge, math.huge, -math.huge
		for _, point in edge.points do
			minX, maxX = math.min(minX, point.X), math.max(maxX, point.X)
			minZ, maxZ = math.min(minZ, point.Z), math.max(maxZ, point.Z)
		end
		for cx = math.floor(minX / CELL), math.floor(maxX / CELL) do
			for cz = math.floor(minZ / CELL), math.floor(maxZ / CELL) do
				local key = cellKey(cx, cz)
				local list = made[key]
				if not list then
					list = {}
					made[key] = list
				end
				table.insert(list, edge)
			end
		end
	end
	grids[map] = made
	return made
end

--- Every edge that passes within about `radius` studs of a point (a few more may be returned).
function Roads.edgesNear(map: MapData.Map, position: Vector3, radius: number): { MapData.Edge }
	local grid = gridOf(map)
	local found: { MapData.Edge } = {}
	local seen: { [MapData.Edge]: boolean } = {}
	for cx = math.floor((position.X - radius) / CELL), math.floor((position.X + radius) / CELL) do
		for cz = math.floor((position.Z - radius) / CELL), math.floor((position.Z + radius) / CELL) do
			local list = grid[cellKey(cx, cz)]
			if list then
				for _, edge in list do
					if not seen[edge] then
						seen[edge] = true
						table.insert(found, edge)
					end
				end
			end
		end
	end
	return found
end

--- The edge nearest a point within `reach` studs (700 if not given), how far away it is, and how far along the edge the nearest point lies.
function Roads.nearestEdge(
	map: MapData.Map,
	position: Vector3,
	reach: number?
): (MapData.Edge?, number, number)
	local limit = reach or 700
	local best: MapData.Edge? = nil
	local bestDistance = limit
	local bestAlong = 0
	for _, edge in Roads.edgesNear(map, position, limit) do
		local travelled = 0
		for i = 2, #edge.points do
			local a, b = edge.points[i - 1], edge.points[i]
			local d, t = distanceToSegment(position, a, b)
			local length = (b - a).Magnitude
			if d < bestDistance then
				bestDistance = d
				best = edge
				bestAlong = travelled + t * length
			end
			travelled += length
		end
	end
	return best, bestDistance, bestAlong
end

export type KerbPoint = {
	position: Vector3,
	facing: Vector3,
	kerb: Vector3, -- unit vector from the point towards the sidewalk
	name: string,
	street: string,
	away: number, -- studs from the point asked about
	parking: boolean, -- whether the street has a parking lane there, clear of traffic
}

-- Not somewhere to stop: ramps, bridges, tunnels and the park's own roads.
local NO_STOPPING = {
	"Entrance",
	"Exit",
	" Bridge",
	"Tunnel",
	"Transverse",
	" Path",
	"Unnamed",
	" Ramp",
	"FDR Drive",
	" Loop",
}
local SHORTEST_BLOCK = 30 * Config.StudsPerMeter
local FROM_KERB = 1.6 * Config.StudsPerMeter

--- A street and the nearest street that crosses it: "West 58th Street near 7th Avenue".
function Roads.address(map: MapData.Map, edge: MapData.Edge): string
	for _, nodeIndex in { edge.b, edge.a } do
		local node = map.nodes[nodeIndex]
		if node then
			for _, other in node.edges do
				local crossing = map.edges[other]
				if crossing and crossing.name ~= edge.name and crossing.name ~= "" then
					return `{edge.name} near {crossing.name}`
				end
			end
		end
	end
	return edge.name
end

--[[
	Places to pull over between `least` and `most` studs from a point, nearest first: one on each
	block, halfway along it, against the right-hand kerb. Shops and kerb points are surveyed only in
	SoHo; everywhere else on the island these are where riders wait, parcels go and cars are brought.
	`beyondSoho` leaves out SoHo's own streets, which have the surveyed ones.
]]
function Roads.kerbPoints(
	map: MapData.Map,
	around: Vector3,
	least: number,
	most: number,
	beyondSoho: boolean?
): { KerbPoint }
	local found: { KerbPoint } = {}
	for _, edge in Roads.edgesNear(map, around, most) do
		if edge.length < SHORTEST_BLOCK or (beyondSoho and edge.index <= map.sohoEdges) then
			continue
		end
		local stopping = true
		for _, word in NO_STOPPING do
			if string.find(edge.name, word, 1, true) then
				stopping = false
				break
			end
		end
		if not stopping then
			continue
		end
		local inset = math.max(edge.halfRight - FROM_KERB, edge.halfRight * 0.5)
		local point, dir = Roads.onEdge(edge, true, edge.length / 2, inset)
		local away = math.sqrt((point.X - around.X) ^ 2 + (point.Z - around.Z) ^ 2)
		if away >= least and away <= most then
			table.insert(found, {
				position = Vector3.new(point.X, 0, point.Z),
				facing = dir,
				kerb = Roads.rightOf(dir),
				name = Roads.address(map, edge),
				street = edge.name,
				away = away,
				parking = edge.parkRight,
			})
		end
	end
	table.sort(found, function(a, b)
		return a.away < b.away
	end)
	return found
end

export type Light = "green" | "yellow" | "red"

--[[
	What a junction is showing at time `now` (seconds on the shared server clock).
	Fixed-time plan from the Steam game (signal-plan.js): lead0, green0, yellow 3, all-red 2,
	lead1, green1, yellow 3, all-red 2. A lead is a head start for walkers with every light red.
	Returns the light for group 0, the light for group 1, and for each group whether people may
	walk across that group's streets.
]]
function Roads.lights(junction: MapData.Junction, now: number): (Light, Light, boolean, boolean)
	local green: Light, yellow: Light, red: Light = "green", "yellow", "red"
	local t = (now - junction.offset) % junction.cycle
	local lead = junction.lead
	local first = lead + junction.green0
	if t < lead then
		return red, red, true, false
	elseif t < first then
		-- Group 0 is moving, so people cross group 1's streets; they stop stepping off 6 s before it ends.
		return green, red, false, first - t > 6
	elseif t < first + 3 then
		return yellow, red, false, false
	elseif t < first + 5 then
		return red, red, false, false
	end
	local u = t - (first + 5)
	local second = lead + junction.green1
	if u < lead then
		return red, red, false, true
	elseif u < second then
		return red, green, second - u > 6, false
	elseif u < second + 3 then
		return red, yellow, false, false
	end
	return red, red, false, false
end

return Roads
