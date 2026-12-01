local Stats = game:GetService("Stats")
workspace:ClearAllChildren()
task.wait(1)
print(string.format("after clearing the workspace: memory %.0f MB, instances %d", Stats:GetTotalMemoryUsageMb(), Stats.InstanceCount))
return 0
