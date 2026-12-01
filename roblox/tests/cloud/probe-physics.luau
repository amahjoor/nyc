-- Does the test environment step physics and fire the frame events?
local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")
print("IsRunning", RunService:IsRunning(), "IsServer", RunService:IsServer(), "IsStudio", RunService:IsStudio(), "IsRunMode", RunService:IsRunMode())
local part = Instance.new("Part")
part.Size = Vector3.new(2, 2, 2)
part.Position = Vector3.new(0, 300, 5000)
part.Parent = Workspace
local beats, pre, post = 0, 0, 0
local c1 = RunService.Heartbeat:Connect(function()
	beats += 1
end)
local c2 = RunService.PreSimulation:Connect(function()
	pre += 1
end)
local c3 = RunService.PostSimulation:Connect(function()
	post += 1
end)
local t0 = os.clock()
local waited = task.wait(1)
print(string.format("task.wait(1) took %.2f s (reported %.2f); heartbeats %d, PreSimulation %d, PostSimulation %d", os.clock() - t0, waited, beats, pre, post))
print("dropped part: y", part.Position.Y, "velocity", part.AssemblyLinearVelocity)
part.AssemblyLinearVelocity = Vector3.new(30, 0, 0)
task.wait(0.5)
print("after a push: position", part.Position, "velocity", part.AssemblyLinearVelocity)
c1:Disconnect()
c2:Disconnect()
c3:Disconnect()
local ok, err = pcall(function()
	RunService:Run()
end)
print("RunService:Run()", ok, err)
return beats
