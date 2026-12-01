-- How much memory the place takes just by being loaded, and how many instances it holds.
local Stats = game:GetService("Stats")
print(string.format("memory %.0f MB, instances %d, workspace parts %d", Stats:GetTotalMemoryUsageMb(), Stats.InstanceCount, #workspace:GetDescendants()))
return Stats:GetTotalMemoryUsageMb()
