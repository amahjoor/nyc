--!strict
--[[
	People on the sidewalks. Each walks the line round a block, a little in from the kerb, and at a
	corner may cross to the next block when the signal lets them. Pace, build and dress follow the
	Steam game's street crowd (crowd.js): 1.25 to 1.65 m/s, eight skin tones, and its clothing palettes.

	They are ordinary Roblox characters run by the server, so cars and players bump into them.
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Clock = require(ReplicatedStorage.Shared.Clock)
local Config = require(ReplicatedStorage.Shared.Config)
local MapData = require(ReplicatedStorage.Shared.MapData)
local Net = require(ReplicatedStorage.Shared.Net)
local Roads = require(ReplicatedStorage.Shared.Roads)
local Figures = require(script.Parent.Figures)

local PedestrianService = {}

local S = Config.StudsPerMeter

type Walker = {
	model: Model,
	humanoid: Humanoid,
	root: BasePart,
	loop: number,
	vertex: number,
	step: number, -- +1 or -1 round the loop
	waitingToCross: MapData.Crossing?,
	waited: number,
	stuck: number,
	lastPosition: Vector3,
	greeting: boolean,
	lastGreeted: number,
}

-- Say hello (G, as in the Steam game) and a passer-by stops to answer.
local GREETINGS = {
	"Hey, how you doin'?",
	"Nice day for a walk.",
	"You lost? Broadway's that way.",
	"That your cab? Looks good.",
	"Mind the cobbles. They'll get you.",
	"Best slice is on Spring Street. Don't tell anyone.",
	"Can't talk. Late for the train.",
	"SoHo's changed. Still the best light in the city.",
	"Coffee first. Then I'm a person.",
	"Watch the bike lane.",
	"You deliver? My cousin does that too.",
	"Look up sometime. The cast iron's the whole point.",
}
local MORNING = { "Morning.", "Morning! Early one, huh." }
local EVENING = { "Evening.", "Long day. You too?" }

local walkers: { Walker } = {}
local map: MapData.Map
local random = Random.new(1977)
local crossingsAt: { [string]: { MapData.Crossing } } = {}

local function target(walker: Walker): Vector3
	local point = map.loops[walker.loop][walker.vertex]
	return Vector3.new(point.X, Config.SidewalkHeight, point.Z)
end

local function advance(walker: Walker)
	local loop = map.loops[walker.loop]
	walker.vertex = ((walker.vertex - 1 + walker.step) % #loop) + 1
	walker.humanoid:MoveTo(target(walker))
end

local function mayCross(crossing: MapData.Crossing): boolean
	local junction = map.junctions[crossing.junction]
	local _, _, walk0, walk1 = Roads.lights(junction, Clock.now())
	-- `group` is the group of the street being crossed; walkers go when that street's traffic is held.
	return if crossing.group == 0 then walk0 else walk1
end

local function arrived(walker: Walker)
	local key = walker.loop .. ":" .. walker.vertex
	local here = crossingsAt[key]
	if here and random:NextNumber() < 0.4 then
		walker.waitingToCross = here[random:NextInteger(1, #here)]
		walker.waited = 0
		return
	end
	advance(walker)
end

local function cross(walker: Walker, crossing: MapData.Crossing)
	local from = if crossing.a.loop == walker.loop and crossing.a.vertex == walker.vertex
		then crossing.a
		else crossing.b
	local to = if from == crossing.a then crossing.b else crossing.a
	walker.loop = to.loop
	walker.vertex = to.vertex
	walker.step = if random:NextNumber() < 0.5 then 1 else -1
	walker.waitingToCross = nil
	walker.humanoid:MoveTo(target(walker))
end

local function spawnWalker(index: number): Walker?
	local figure = Figures.make(random, "Pedestrian")
	if not figure then
		return nil
	end
	local model, humanoid, root = figure.model, figure.humanoid, figure.root
	local pace = random:NextNumber(Config.Pedestrians.PaceMin, Config.Pedestrians.PaceMax)
	humanoid.WalkSpeed = pace * S

	local loopIndex = 1 + ((index * 7) % #map.loops)
	local loop = map.loops[loopIndex]
	local vertex = random:NextInteger(1, #loop)
	local point = loop[vertex]
	model:PivotTo(CFrame.new(point.X, Config.SidewalkHeight + Figures.standingHeight(figure) + 0.2, point.Z))
	model.Parent = Workspace:FindFirstChild("Pedestrians")

	pcall(function()
		root:SetNetworkOwner(nil)
	end)
	Figures.play(figure, Figures.WALK, humanoid.WalkSpeed / 9)

	local walker: Walker = {
		model = model,
		humanoid = humanoid,
		root = root,
		loop = loopIndex,
		vertex = vertex,
		step = if random:NextNumber() < 0.5 then 1 else -1,
		waitingToCross = nil,
		waited = 0,
		stuck = 0,
		lastPosition = root.Position,
		greeting = false,
		lastGreeted = 0,
	}

	local prompt = Instance.new("ProximityPrompt")
	prompt.Name = "Hello"
	prompt.ActionText = "Say hello"
	prompt.KeyboardKeyCode = Enum.KeyCode.G
	prompt.GamepadKeyCode = Enum.KeyCode.ButtonB
	prompt.HoldDuration = 0
	prompt.MaxActivationDistance = 9
	prompt.RequiresLineOfSight = false
	prompt.Parent = root
	prompt.Triggered:Connect(function(player: Player)
		local now = os.clock()
		if walker.greeting or now - walker.lastGreeted < 5 or walker.waitingToCross then
			return
		end
		local character = player.Character
		local other = character and character:FindFirstChild("HumanoidRootPart")
		if not other or not other:IsA("BasePart") then
			return
		end
		walker.greeting = true
		walker.lastGreeted = now
		-- Stop, turn to whoever spoke, answer, and walk on.
		humanoid:MoveTo(root.Position)
		local toward = Vector3.new(other.Position.X, root.Position.Y, other.Position.Z)
		if (toward - root.Position).Magnitude > 0.5 then
			model:PivotTo(CFrame.lookAt(root.Position, toward))
		end
		local hour = Clock.hour()
		local lines = if hour >= 5.5
				and hour < 10.5
				and random:NextNumber() < 0.4
			then MORNING
			elseif hour >= 18.5 and random:NextNumber() < 0.4 then EVENING
			else GREETINGS
		local head = model:FindFirstChild("Head") or root
		Net.event("Say"):FireAllClients(head, lines[random:NextInteger(1, #lines)])
		task.delay(3, function()
			walker.greeting = false
			if model.Parent then
				humanoid:MoveTo(target(walker))
			end
		end)
	end)

	humanoid.MoveToFinished:Connect(function(reached: boolean)
		if walker.waitingToCross or walker.greeting then
			return
		end
		if reached then
			arrived(walker)
		else
			-- MoveTo gives up after eight seconds; ask again.
			walker.humanoid:MoveTo(target(walker))
		end
	end)
	advance(walker)
	return walker
end

--- One round of decisions: people waiting at a kerb, and people who have got stuck or fallen.
function PedestrianService.tick(dt: number)
	for _, walker in walkers do
		local crossing = walker.waitingToCross
		if crossing then
			walker.waited += dt
			if mayCross(crossing) then
				cross(walker, crossing)
			elseif walker.waited > 12 then
				walker.waitingToCross = nil
				advance(walker)
			end
		elseif not walker.greeting then
			local moved = (walker.root.Position - walker.lastPosition).Magnitude
			walker.stuck = if moved < 0.5 then walker.stuck + dt else 0
			if walker.stuck > 6 or walker.root.Position.Y < -30 or walker.humanoid.Health <= 0 then
				-- Knocked over, wedged or run down: stand them back on their block.
				walker.stuck = 0
				walker.humanoid.Health = walker.humanoid.MaxHealth
				local at = target(walker)
				walker.model:PivotTo(CFrame.new(at + Vector3.new(0, 3.2, 0)))
				walker.root.AssemblyLinearVelocity = Vector3.zero
				advance(walker)
			end
		end
		walker.lastPosition = walker.root.Position
	end
end

function PedestrianService.count(): number
	return #walkers
end

function PedestrianService.spawnAll(count: number): number
	map = MapData.get()
	if #map.loops == 0 then
		return 0
	end
	if not Workspace:FindFirstChild("Pedestrians") then
		local folder = Instance.new("Folder")
		folder.Name = "Pedestrians"
		folder.Parent = Workspace
	end
	table.clear(crossingsAt)
	for _, crossing in map.crossings do
		for _, corner in { crossing.a, crossing.b } do
			local key = corner.loop .. ":" .. corner.vertex
			crossingsAt[key] = crossingsAt[key] or {}
			table.insert(crossingsAt[key], crossing)
		end
	end
	for index = 1, count do
		local walker = spawnWalker(index)
		if walker then
			table.insert(walkers, walker)
		end
	end
	return #walkers
end

function PedestrianService.start()
	task.spawn(function()
		PedestrianService.spawnAll(Config.Pedestrians.Count)
		while true do
			PedestrianService.tick(task.wait(0.5))
		end
	end)
end

return PedestrianService
