-- Checks the baked map as Roblox itself sees it.
local workspace = game:GetService("Workspace")
local map = workspace:FindFirstChild("Map")
assert(map, "Workspace.Map is missing")
local counts = {}
local min, max = Vector3.new(math.huge, math.huge, math.huge), Vector3.new(-math.huge, -math.huge, -math.huge)
local collidable = 0
for _, d in map:GetDescendants() do
	counts[d.ClassName] = (counts[d.ClassName] or 0) + 1
	if d:IsA("BasePart") then
		min = min:Min(d.Position - d.Size / 2)
		max = max:Max(d.Position + d.Size / 2)
		if d.CanCollide then
			collidable += 1
		end
	end
end
local list = {}
for k, v in counts do
	table.insert(list, k .. "=" .. v)
end
table.sort(list)
print("map:", table.concat(list, " "), "collidable=" .. collidable)
print("extent min", min, "max", max)
local function down(x, z)
	local hit = workspace:Raycast(Vector3.new(x, 2500, z), Vector3.new(0, -3000, 0))
	return hit and string.format("y=%.2f %s/%s", hit.Position.Y, hit.Instance.Name, hit.Instance.Parent.Name) or "nothing"
end
-- Greene Street spawn (metres 66.5, -5.4 -> studs x3.5), a sidewalk beside it, and a roof.
print("street at spawn:", down(66.5 * 3.5, -5.4 * 3.5))
for _, offset in { 4, 6, 8, 10, 14, 20 } do
	print("  " .. offset .. " m east:", down((66.5 + offset * 0.84) * 3.5, (-5.4 + offset * 0.54) * 3.5))
end
local signs = 0
local sample
for _, d in map:GetDescendants() do
	if d:IsA("TextLabel") then
		signs += 1
		if signs % 60 == 1 then
			sample = (sample and sample .. " | " or "") .. d.Text
		end
	end
end
print("signs", signs, "e.g.", sample)
return collidable
