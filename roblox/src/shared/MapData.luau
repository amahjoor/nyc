--!strict
--[[
	The baked street network and places, decoded once and converted to studs.

	The bake (tools/bake) writes this data in metres with zero-based indices. Everything that comes out
	of this module is in studs, as Vector3s on the ground plane, with one-based indices.
]]

local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Config = require(script.Parent.Config)

export type Edge = {
	index: number,
	a: number,
	b: number,
	points: { Vector3 },
	length: number,
	name: string,
	kind: string,
	sett: boolean,
	oneway: boolean,
	halfLeft: number,
	halfRight: number,
	forward: { number },
	backward: { number },
	laneWidth: number,
	parkLeft: boolean,
	parkRight: boolean,
}
export type Arm = {
	edge: number,
	leaving: boolean,
	group: number,
	arrives: boolean,
	stop: number,
	cross: number,
	dir: Vector3,
}
export type Junction = {
	index: number,
	node: number,
	cycle: number,
	lead: number,
	green0: number,
	green1: number,
	offset: number,
	arms: { Arm },
}
export type Node = { position: Vector3, edges: { number }, junction: number? }
export type Crossing = {
	junction: number,
	group: number,
	a: { loop: number, vertex: number },
	b: { loop: number, vertex: number },
}
export type Place = { name: string, kind: string, group: string, position: Vector3, normal: Vector3 }
export type ParkingSlot = { position: Vector3, facing: Vector3, kerb: Vector3 }
export type MissionPoint = { name: string, position: Vector3 }
export type Map = {
	nodes: { Node },
	edges: { Edge },
	junctions: { Junction },
	loops: { { Vector3 } },
	crossings: { Crossing },
	parking: { ParkingSlot },
	places: { Place },
	missionPoints: { MissionPoint },
	spawn: { position: Vector3, facing: Vector3, street: string },
	boundsMin: Vector3,
	boundsMax: Vector3,
	-- True in the whole-island place: the streets then run far beyond SoHo's bounds.
	island: boolean,
	-- How many of the edges and junctions are SoHo's own, the ones with kerbs, lamps and paint.
	sohoEdges: number,
	sohoJunctions: number,
}

local S = Config.StudsPerMeter

local function ground(pair: { number }): Vector3
	return Vector3.new(pair[1] * S, 0, pair[2] * S)
end

local function scaled(list: { number }): { number }
	local out = table.create(#list)
	for i, value in list do
		out[i] = value * S
	end
	return out
end

--- Joins the pieces of a data file that the bake split across several modules.
local function readChunks(folder: Instance, prefix: string): string
	local count = (require)(folder:WaitForChild(prefix .. "Chunks")) :: number
	local pieces = table.create(count)
	for i = 1, count do
		pieces[i] = (require)(folder:WaitForChild(prefix .. i)) :: string
	end
	return table.concat(pieces)
end

--[[
	Adds a baked street network to the lists. The bake numbers its nodes, edges and junctions from
	zero within its own file; here they are renumbered to follow whatever is already in the lists.
	A node marked `soho` is not new: it is the node of that number already there, so its streets
	are joined on to that one.
]]
local function appendRoads(roads: any, nodes: { Node }, edges: { Edge }, junctions: { Junction })
	local edgeBase = #edges
	local junctionBase = #junctions
	local nodeOf: { number } = table.create(#roads.nodes)
	for i, node in roads.nodes do
		local list = table.create(#node.e)
		for k, e in node.e do
			list[k] = e + 1 + edgeBase
		end
		if node.soho ~= nil then
			local existing = nodes[node.soho + 1]
			nodeOf[i] = node.soho + 1
			for _, e in list do
				table.insert(existing.edges, e)
			end
		else
			table.insert(nodes, {
				position = ground(node.p),
				edges = list,
				junction = if node.j >= 0 then node.j + 1 + junctionBase else nil,
			})
			nodeOf[i] = #nodes
		end
	end
	for i, edge in roads.edges do
		local points = table.create(#edge.p)
		for k, p in edge.p do
			points[k] = ground(p)
		end
		edges[edgeBase + i] = {
			index = edgeBase + i,
			a = nodeOf[edge.a + 1],
			b = nodeOf[edge.b + 1],
			points = points,
			length = edge.len * S,
			name = edge.name,
			kind = edge.kind,
			sett = edge.sett,
			oneway = edge.oneway,
			halfLeft = edge.hl * S,
			halfRight = edge.hr * S,
			forward = scaled(edge.fwd),
			backward = scaled(edge.bwd),
			laneWidth = edge.lane * S,
			parkLeft = edge.parkL,
			parkRight = edge.parkR,
		}
	end
	for i, junction in roads.junctions do
		local arms: { Arm } = {}
		for k, arm in junction.arms do
			arms[k] = {
				edge = arm.edge + 1 + edgeBase,
				leaving = arm.leaving,
				group = arm.group,
				arrives = arm.arrives,
				stop = arm.stop * S,
				cross = arm.cross * S,
				dir = Vector3.new(arm.dir[1], 0, arm.dir[2]),
			}
		end
		junctions[junctionBase + i] = {
			index = junctionBase + i,
			node = nodeOf[junction.node + 1],
			cycle = junction.cycle,
			lead = junction.lead,
			green0 = junction.green0,
			green1 = junction.green1,
			offset = junction.offset,
			arms = arms,
		}
	end
end

local cached: Map? = nil

local MapData = {}

function MapData.get(): Map
	if cached then
		return cached
	end
	local raw: any = HttpService:JSONDecode(readChunks(script.Parent:WaitForChild("Generated"), "MapData"))

	local nodes: { Node } = {}
	local edges: { Edge } = {}
	local junctions: { Junction } = {}
	appendRoads(raw.roads, nodes, edges, junctions)

	-- The whole-island place carries the rest of Manhattan's streets beside SoHo's own. They join on
	-- where SoHo's streets run off the edge of the neighbourhood.
	local island = false
	if Workspace:FindFirstChild("Island") then
		local folder = ReplicatedStorage:WaitForChild("IslandData", 30)
		if folder then
			local islandRaw: any = HttpService:JSONDecode(readChunks(folder, "IslandData"))
			appendRoads(islandRaw.roads, nodes, edges, junctions)
			island = true
		end
	end

	local loops: { { Vector3 } } = {}
	for i, loop in raw.roads.loops do
		local points = table.create(#loop)
		for k, p in loop do
			points[k] = ground(p)
		end
		loops[i] = points
	end

	local crossings: { Crossing } = {}
	for _, crossing in raw.roads.crossings do
		if crossing.a[2] ~= nil and crossing.b[2] ~= nil then
			table.insert(crossings, {
				junction = crossing.j + 1,
				group = crossing.g,
				a = { loop = crossing.a[1] + 1, vertex = crossing.a[2] + 1 },
				b = { loop = crossing.b[1] + 1, vertex = crossing.b[2] + 1 },
			})
		end
	end

	local parking: { ParkingSlot } = {}
	for i, slot in raw.roads.parking do
		parking[i] = {
			position = Vector3.new(slot[1] * S, 0, slot[2] * S),
			facing = Vector3.new(slot[3], 0, slot[4]),
			kerb = Vector3.new(slot[5] or 0, 0, slot[6] or 0),
		}
	end

	local places: { Place } = {}
	for i, place in raw.places do
		places[i] = {
			name = place.name,
			kind = place.kind,
			group = place.group,
			position = Vector3.new(place.x * S, 0, place.z * S),
			normal = Vector3.new(place.nx, 0, place.nz),
		}
	end

	local missionPoints: { MissionPoint } = {}
	for i, point in raw.missionPoints do
		missionPoints[i] = { name = point.name, position = Vector3.new(point.x * S, 0, point.z * S) }
	end

	local spawn = raw.streets.spawn
	local map: Map = {
		nodes = nodes,
		edges = edges,
		junctions = junctions,
		loops = loops,
		crossings = crossings,
		parking = parking,
		places = places,
		missionPoints = missionPoints,
		spawn = {
			position = Vector3.new(spawn.x * S, Config.SidewalkHeight, spawn.z * S),
			facing = Vector3.new(spawn.dx, 0, spawn.dz),
			street = spawn.street,
		},
		boundsMin = Vector3.new(raw.bounds.minX * S, 0, raw.bounds.minZ * S),
		boundsMax = Vector3.new(raw.bounds.maxX * S, 0, raw.bounds.maxZ * S),
		island = island,
		sohoEdges = #raw.roads.edges,
		sohoJunctions = #raw.roads.junctions,
	}
	cached = map
	return map
end

return MapData
