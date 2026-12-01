-- Builds the player's interface and steps the driving code on Roblox's servers. There is no player
-- here, so this proves the code runs on the real engine, not that it looks right on a screen.
local ServerScriptService = game:GetService("ServerScriptService")
local ServerStorage = game:GetService("ServerStorage")
local StarterPlayer = game:GetService("StarterPlayer")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local started, failed = require(ServerScriptService.Server.Game).start()
print("server:", table.concat(started, ", "))
for name, problem in failed do
	print("FAILED " .. name .. ": " .. problem)
end

local Client = StarterPlayer.StarterPlayerScripts.Client
local holder = Instance.new("Folder")
holder.Name = "TestGui"
holder.Parent = ServerStorage

local Ui = require(Client.Ui)
Ui.TestParent = holder
local MapData = require(ReplicatedStorage.Shared.MapData)
local map = MapData.get()
local results = {}
local function try(name, fn)
	local ok, problem = pcall(fn)
	table.insert(results, (if ok then "ok   " else "FAIL ") .. name .. (if ok then "" else ": " .. tostring(problem)))
	return ok
end

local Title = require(Client.Title)
try("Title.build/dismiss", function()
	Title.build()
	Title.dismiss()
end)

local Hud = require(Client.Hud)
try("Hud.build", Hud.build)
try("Hud.toast", function()
	Hud.toast("Delivery accepted: Greene Street.", 0.2)
end)
try("Hud.hint/speed", function()
	Hud.hint("F  Get out")
	Hud.speed(31.4)
	Hud.speed(nil)
end)
try("Hud.showCash", function()
	Hud.showCash(120)
	Hud.showCash(295)
end)
local target = map.missionPoints[1].position
try("Hud.showJob active", function()
	Hud.showJob("active", { kind = "delivery", stage = "dropoff", radius = 10, name = "West Broadway", position = target, deadline = Workspace:GetServerTimeNow() + 90, total = 90, reward = 185, number = 1 })
end)

local Minimap = require(Client.Minimap)
local update
try("Minimap.build", function()
	update = Minimap.build()
end)
try("Minimap.update draws the streets round you and redraws as you move", function()
	update(map.spawn.position, Vector3.new(0.6, 0, -0.8), 1)
	local function shown()
		local n = 0
		for _, d in holder.ConcreteJungleRadar:GetDescendants() do
			if d.Name == "Road" and d.Visible then
				n += 1
			end
		end
		return n
	end
	local first = shown()
	assert(first >= 8, "the radar shows only " .. first .. " street pieces at the arrival point")
	update(map.spawn.position + Vector3.new(900, 0, 600), Vector3.new(0, 0, -1), 1)
	print(string.format("radar: %d street pieces at the arrival point, %d after moving 300 m", first, shown()))
	assert(holder.ConcreteJungleRadar.Radar.Street.Text ~= "", "the radar has no street name")
end)

local Phone = require(Client.Phone)
try("Phone.build", Phone.build)
try("Phone.toggle/refresh/pages", function()
	Phone.toggle(true)
	Phone.refresh()
	for _, page in { "Work", "Autos", "Bank", "Maps" } do
		Phone.show(page)
		Phone.refresh()
	end
	local pieces = 0
	for _, d in holder.ConcreteJunglePhone:GetDescendants() do
		if d.Name == "Road" and d.Visible then
			pieces += 1
		end
	end
	assert(pieces >= 20, "the phone's map shows only " .. pieces .. " street pieces")
	Phone.show("Home")
	Phone.toggle(false)
end)

local JobMarker = require(Client.JobMarker)
try("JobMarker.show/clear", function()
	JobMarker.show(target)
	local marker = Workspace:FindFirstChild("DeliveryMarker")
	assert(marker and #marker:GetChildren() == 3, "marker should have three pieces")
	JobMarker.clear()
end)

try("Hud.showJob ride stages", function()
	local base = { kind = "ride", radius = 9, name = "Spring Street", position = target, deadline = Workspace:GetServerTimeNow() + 200, total = 200, reward = 14, number = 1 }
	base.stage = "pickup"
	Hud.showJob("active", base)
	JobMarker.show(target, 9)
	base.stage = "dropoff"
	Hud.showJob("active", base)
	Hud.showJob("complete", { kind = "ride", payout = 14 })
	JobMarker.clear()
end)

try("Hud.showJob courier stages", function()
	local base = { kind = "courier", radius = 3.4, name = "Slice of the Action", position = target, deadline = Workspace:GetServerTimeNow() + 200, total = 200, reward = 12, number = 3 }
	base.stage = "pickup"
	Hud.showJob("active", base)
	base.stage = "dropoff"
	Hud.showJob("active", base)
	Phone.toggle(true)
	Phone.show("Work")
	Phone.refresh()
	Phone.toggle(false)
	Hud.showJob("complete", { kind = "courier", payout = 15 })
end)

try("Hud.showJob complete/failed", function()
	Hud.showJob("complete", { payout = 210 })
	Hud.showJob("failed", nil)
	Hud.showJob("idle", nil)
end)

-- Drive the yellow cab with the real driving step.
local Drive = require(Client.Drive)
Drive.configure()
local cab
for _, model in Workspace.Vehicles:GetChildren() do
	if model.Name == "Yellow Cab" then
		cab = model
		break
	end
end
try("Drive: accelerate, steer, brake", function()
	assert(cab, "no cab")
	local dummy = Instance.new("Model")
	local humanoid = Instance.new("Humanoid")
	humanoid.Parent = dummy
	local seat = cab:FindFirstChild("DriverSeat")
	local root = cab.PrimaryPart
	root.Anchored = false
	local session = Drive.newSession(humanoid, seat)
	assert(session, "no session")
	local start = root.CFrame.LookVector
	seat.ThrottleFloat = 1
	local dt = 1 / 60
	for i = 1, 180 do
		if i == 120 then
			seat.SteerFloat = 1
		end
		Drive.step(session, dt)
	end
	local v = root.AssemblyLinearVelocity
	local forwardSpeed = v:Dot(start) / 3.5
	print(string.format("after 3 s of throttle: %.2f m/s along the start heading (model speed %.2f), yaw rate %.3f, vertical %.2f", forwardSpeed, session.car.speed, session.car.yawRate, v.Y))
	assert(session.car.speed > 9 and session.car.speed < 14, "expected about 11.6 m/s after 3 s, got " .. session.car.speed)
	assert(session.car.yawRate < -0.05, "steering right should turn the car right (negative yaw)")
	assert(math.abs(v.Y) < 2, "the car should hold its ride height, not climb: vertical " .. v.Y)
	print("upright goal look:", root.Upright.CFrame.LookVector, "car look at start:", start)
	seat.ThrottleFloat = -1
	seat.SteerFloat = 0
	for _ = 1, 150 do
		Drive.step(session, dt)
	end
	print(string.format("after 2.5 s of S: model speed %.2f m/s", session.car.speed))
	root.Anchored = true
end)

try("TrafficSmoothing glides a car between server positions", function()
	local TrafficSmoothing = require(Client.TrafficSmoothing)
	local moving
	for _ = 1, 40 do
		for _, model in Workspace.Traffic:GetChildren() do
			local velocity = model.Root:GetAttribute("Velocity")
			if typeof(velocity) == "Vector3" and velocity.Magnitude > 5 then
				moving = model
				break
			end
		end
		if moving then
			break
		end
		task.wait(0.1)
	end
	assert(moving, "no traffic car has published a velocity")
	TrafficSmoothing.track(moving)
	task.wait(0.05)
	assert(TrafficSmoothing.count() == 1, "the car was not tracked")
	-- No waiting between these calls, so the server cannot move the car in between.
	TrafficSmoothing.step(1 / 60)
	local before = moving.Root.Position
	local velocity = moving.Root:GetAttribute("Velocity")
	TrafficSmoothing.step(1 / 60)
	local glided = (moving.Root.Position - before).Magnitude
	print(string.format("traffic car glided %.3f studs in one frame at %.1f studs/s (expected %.3f)", glided, velocity.Magnitude, velocity.Magnitude / 60))
	assert(math.abs(glided - velocity.Magnitude / 60) < 0.01, "glide distance is wrong")
end)

local guis, labels = 0, 0
for _, d in holder:GetDescendants() do
	guis += 1
	if d:IsA("TextLabel") or d:IsA("TextButton") then
		labels += 1
	end
end
for _, line in results do
	print(line)
end
print(string.format("interface: %d objects, %d with text, in %d screens", guis, labels, #holder:GetChildren()))
local fails = 0
for _, line in results do
	if line:sub(1, 4) == "FAIL" then
		fails += 1
	end
end
if fails > 0 then
	error(fails .. " client check(s) failed")
end
return fails
