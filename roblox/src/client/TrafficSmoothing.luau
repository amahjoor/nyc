--!strict
--[[
	Makes traffic move smoothly. The server moves each traffic car and sends where it is some tens of
	times a second, which on its own looks stepped. Between those positions this glides each car along
	the velocity the server last gave for it, so it moves every frame. When the next position arrives
	it is taken as it is. Nothing here changes where a car really is: this is only what is drawn.
]]

local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")

local TrafficSmoothing = {}

type Tracked = { root: BasePart, written: CFrame?, coasted: number }

local tracked: { [Model]: Tracked } = {}
local MAX_COAST = 0.2 -- seconds to glide without news from the server

local function track(model: Instance)
	if not model:IsA("Model") then
		return
	end
	task.spawn(function()
		local root = model:WaitForChild("Root", 10)
		if root and root:IsA("BasePart") and model.Parent then
			tracked[model] = { root = root, written = nil, coasted = 0 }
		end
	end)
end

--- One frame: glide every car that has had no new position since the last frame.
function TrafficSmoothing.step(dt: number)
	for model, entry in tracked do
		local root = entry.root
		if not model.Parent or not root.Parent then
			tracked[model] = nil
			continue
		end
		local now = root.CFrame
		if entry.written and now == entry.written and entry.coasted < MAX_COAST then
			local velocity = root:GetAttribute("Velocity")
			if typeof(velocity) == "Vector3" and velocity.Magnitude > 0.5 then
				local glided = now + velocity * dt
				root.CFrame = glided
				entry.written = glided
				entry.coasted += dt
			end
		else
			-- The server has moved it (or it has stopped): start again from where it now is.
			entry.written = now
			entry.coasted = 0
		end
	end
end

TrafficSmoothing.track = track

function TrafficSmoothing.count(): number
	local n = 0
	for _ in tracked do
		n += 1
	end
	return n
end

function TrafficSmoothing.start()
	task.spawn(function()
		local folder = Workspace:WaitForChild("Traffic", 60)
		if not folder then
			return
		end
		for _, child in folder:GetChildren() do
			track(child)
		end
		folder.ChildAdded:Connect(track)
		folder.ChildRemoved:Connect(function(child: Instance)
			if child:IsA("Model") then
				tracked[child] = nil
			end
		end)
		RunService.RenderStepped:Connect(TrafficSmoothing.step)
	end)
end

return TrafficSmoothing
