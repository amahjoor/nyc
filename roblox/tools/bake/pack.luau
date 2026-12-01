--[[
	Turns the bake's JSON into real Roblox instances.

		lune run tools/bake/pack.luau

	Reads   build/map.json   (parts, in metres) and build/data.json (roads, places, spawn points)
	        build/island/map.json, if the island bake has been run
	Writes  assets/map.rbxm  (one Model named Map, which Rojo puts in Workspace)
	        assets/bounds.rbxm (the walls round SoHo) and assets/island.rbxm (the rest of Manhattan)
	        src/shared/Generated/MapData*.luau  (the same data.json, for the game's scripts)
]]

local fs = require("@lune/fs")
local serde = require("@lune/serde")
local roblox = require("@lune/roblox")

local Instance = roblox.Instance
local Vector3 = roblox.Vector3
local CFrame = roblox.CFrame
local Color3 = roblox.Color3
local UDim2 = roblox.UDim2
local Enum = roblox.Enum

local scale = 3.5

local function hex(text: string)
	return Color3.fromRGB(
		tonumber(text:sub(2, 3), 16),
		tonumber(text:sub(4, 5), 16),
		tonumber(text:sub(6, 7), 16)
	)
end

--- Turns one baked JSON file into a Model. `keep` chooses which parts go in, by their look.
local function pack(mapPath: string, rootName: string, keep: (look: any) -> boolean)
	local map = serde.decode("json", fs.readFile(mapPath))
	scale = map.studsPerMeter
	local root = Instance.new("Model")
	root.Name = rootName

	-- Containers. Each building is its own Model so it can be found and edited in Studio.
	local containers: { [string]: any } = {}
	local function container(path: string)
		local found = containers[path]
		if found then
			return found
		end
		local parent = root
		local built = ""
		for name in path:gmatch("[^/]+") do
			built = if built == "" then name else built .. "/" .. name
			local existing = containers[built]
			if not existing then
				existing = Instance.new(if built == path and path:find("/") then "Model" else "Folder")
				existing.Name = name
				existing.Parent = parent
				containers[built] = existing
			end
			parent = existing
		end
		return parent
	end

	local classOf = { [0] = "Part", [1] = "WedgePart", [2] = "Part", [3] = "Part" }
	local total = 0
	local signs = 0

	for _, group in map.groups do
		local parent = nil
		for _, row in group.parts do
			local shape = row[1]
			local look = map.looks[row[14] + 1]
			if not keep(look) then
				continue
			end
			local part = Instance.new(classOf[shape])
			part.Name = look.name or "Part"
			part.Anchored = true
			part.Size = Vector3.new(row[11] * scale, row[12] * scale, row[13] * scale)
			part.CFrame = CFrame.fromMatrix(
				Vector3.new(row[2] * scale, row[3] * scale, row[4] * scale),
				Vector3.new(row[5], row[6], row[7]),
				Vector3.new(row[8], row[9], row[10])
			)
			part.Color = hex(look.color or "#888888")
			part.Material = (Enum.Material :: any)[look.material or "SmoothPlastic"]
			if shape == 2 then
				part.Shape = Enum.PartType.Cylinder
			elseif shape == 3 then
				part.Shape = Enum.PartType.Ball
			end
			if shape ~= 1 then
				part.TopSurface = Enum.SurfaceType.Smooth
				part.BottomSurface = Enum.SurfaceType.Smooth
			else
				part.BottomSurface = Enum.SurfaceType.Smooth
			end
			part.CanTouch = false
			if look.collide == false then
				-- Decoration: nothing bumps into it and no ray stops at it.
				part.CanCollide = false
				part.CanQuery = false
			end
			if look.shadow == false then
				part.CastShadow = false
			end
			if look.transparency then
				part.Transparency = look.transparency
			end
			if look.reflectance then
				part.Reflectance = look.reflectance
			end
			if look.tags then
				for _, tag in look.tags do
					part:AddTag(tag)
				end
			end
			local extra = row[15]
			if extra then
				if extra.sign then
					for _, face in extra.sign.faces or { extra.sign.face } do
						local gui = Instance.new("SurfaceGui")
						gui.Name = "Sign"
						gui.Face = (Enum.NormalId :: any)[face]
						gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
						gui.PixelsPerStud = extra.sign.pixelsPerStud or 28
						gui.LightInfluence = 1
						gui.MaxDistance = 320
						gui.Parent = part
						local label = Instance.new("TextLabel")
						label.Name = "Label"
						label.Size = UDim2.new(0.94, 0, 0.78, 0)
						label.Position = UDim2.new(0.03, 0, 0.11, 0)
						label.BackgroundTransparency = 1
						label.BorderSizePixel = 0
						label.Text = extra.sign.text
						label.TextColor3 = hex(extra.sign.color)
						label.FontFace =
							roblox.Font.fromEnum((Enum.Font :: any)[extra.sign.font or "GothamBold"])
						label.TextScaled = true
						label.Parent = gui
						signs += 1
					end
				end
				if extra.light then
					local light = Instance.new(extra.light.kind or "PointLight")
					light.Name = "Light"
					light.Range = extra.light.range
					light.Brightness = extra.light.brightness
					light.Color = hex(extra.light.color)
					light.Shadows = false
					light.Enabled = false
					if extra.light.angle then
						light.Angle = extra.light.angle
						light.Face = (Enum.NormalId :: any)[extra.light.face or "Bottom"]
					end
					light.Parent = part
				end
				if extra.attributes then
					for name, value in extra.attributes do
						part:SetAttribute(name, value)
					end
				end
			end
			if not parent then
				parent = container(group.path)
			end
			part.Parent = parent
			total += 1
		end
	end
	return root, total, signs
end

local root, total, signs = pack("build/map.json", "Map", function(look)
	return look.name ~= "Boundary"
end)

-- Where players arrive: on the sidewalk beside the Steam game's own spawn point, facing the street.
do
	local data = serde.decode("json", fs.readFile("build/data.json"))
	local spawn = data.streets.spawn
	local at = Vector3.new(spawn.x * scale, 0.15 * scale + 0.25, spawn.z * scale)
	local location = Instance.new("SpawnLocation")
	location.Name = "Arrival"
	location.Anchored = true
	location.Size = Vector3.new(10, 0.5, 10)
	location.CFrame = CFrame.lookAt(at, at + Vector3.new(spawn.dx, 0, spawn.dz))
	location.Transparency = 1
	location.CanCollide = false
	location.CanTouch = false
	location.CanQuery = false
	location.Neutral = true
	location.Duration = 0
	location.TopSurface = Enum.SurfaceType.Smooth
	location.Parent = root
end

fs.writeDir("assets")
local bytes = roblox.serializeModel({ root })
fs.writeFile("assets/map.rbxm", bytes)
print(string.format("assets/map.rbxm: %d parts, %d signs, %.2f MB", total, signs, #bytes / 1e6))

-- The invisible walls round the neighbourhood are their own model: the SoHo-only place uses them,
-- the whole-island place has the shoreline instead.
do
	local bounds, count = pack("build/map.json", "Bounds", function(look)
		return look.name == "Boundary"
	end)
	local boundsBytes = roblox.serializeModel({ bounds })
	fs.writeFile("assets/bounds.rbxm", boundsBytes)
	print(string.format("assets/bounds.rbxm: %d walls", count))
end

-- The rest of Manhattan, if tools/bake/island.mjs has been run.
if fs.isFile("build/island/map.json") then
	local island, count = pack("build/island/map.json", "Island", function()
		return true
	end)
	local islandBytes = roblox.serializeModel({ island })
	fs.writeFile("assets/island.rbxm", islandBytes)
	print(string.format("assets/island.rbxm: %d parts, %.2f MB", count, #islandBytes / 1e6))
end

-- The data the scripts need, as JSON inside ModuleScripts. Long strings are split so no script is huge.
local function writeData(source: string, folder: string, prefix: string)
	local data = fs.readFile(source)
	local CHUNK = 150000
	local chunks = math.max(1, math.ceil(#data / CHUNK))
	if not fs.isDir(folder) then
		fs.writeDir(folder)
	end
	for _, entry in fs.readDir(folder) do
		if entry:match("^" .. prefix) then
			fs.removeFile(folder .. "/" .. entry)
		end
	end
	local level = 0
	while data:find("]" .. string.rep("=", level) .. "]", 1, true) do
		level += 1
	end
	local open, close = "[" .. string.rep("=", level) .. "[", "]" .. string.rep("=", level) .. "]"
	for i = 1, chunks do
		local piece = data:sub((i - 1) * CHUNK + 1, i * CHUNK)
		fs.writeFile(
			string.format("%s/%s%d.luau", folder, prefix, i),
			"--!nocheck\n--!nolint\n-- Generated by tools/bake. Do not edit.\nreturn "
				.. open
				.. piece
				.. close
				.. "\n"
		)
	end
	fs.writeFile(
		string.format("%s/%sChunks.luau", folder, prefix),
		"--!strict\n-- Generated by tools/bake. Do not edit.\nreturn " .. chunks .. "\n"
	)
	print(string.format("%s: %d bytes in %d module(s)", prefix, #data, chunks))
end

writeData("build/data.json", "src/shared/Generated", "MapData")
-- The island's streets live outside src so that only the whole-island place carries them.
if fs.isFile("build/island/data.json") then
	writeData("build/island/data.json", "build/island/Generated", "IslandData")
end
