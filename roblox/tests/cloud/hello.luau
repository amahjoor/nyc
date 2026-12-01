-- Proves the key can run Luau on Roblox's servers. Reads only; changes nothing.
local workspace = game:GetService("Workspace")
print("engine version", version())
print("place", game.PlaceId, "streaming", workspace.StreamingEnabled)
local counts = {}
for _, child in game:GetChildren() do
	local ok, n = pcall(function()
		return #child:GetDescendants()
	end)
	if ok and n > 0 then
		table.insert(counts, child.Name .. "=" .. n)
	end
end
print(table.concat(counts, " "))
local wedge = Instance.new("WedgePart")
wedge.Size = Vector3.new(2, 4, 6)
print("wedge default surfaces", wedge.TopSurface, wedge.BottomSurface)
return #workspace:GetDescendants()
