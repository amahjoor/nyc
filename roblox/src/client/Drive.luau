--!strict
--[[
	Driving. When the player sits in a car's driver's seat, this client owns the car's physics and
	steers it with the Steam game's handling model (Shared/VehicleModel, 120 Hz): the model decides the
	car's speed, slide and heading; Roblox's physics decides what it runs into.

	The car rides at a fixed height over whatever is under it, so it climbs a kerb without a ramp, and
	its collisions (walls, other cars, people) are Roblox's own. After every physics step the model
	takes back the velocity Roblox left it with, so a wall that stops the car stops the model too.

	Controls follow the Steam game: W/S and A/D (or stick and triggers), Space for the handbrake,
	F to get out. S slows to a stop, holds for an instant, then reverses.
]]

local ContextActionService = game:GetService("ContextActionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Workspace = game:GetService("Workspace")

local Config = require(ReplicatedStorage.Shared.Config)
local Net = require(ReplicatedStorage.Shared.Net)
local VehicleModel = require(ReplicatedStorage.Shared.VehicleModel)
local Hud = require(script.Parent.Hud)
local Report = require(script.Parent.Report)
local Sounds = require(script.Parent.Sounds)

local Drive = {}

local player = Players.LocalPlayer
local S = Config.StudsPerMeter

type Session = {
	model: Model,
	root: BasePart,
	seat: VehicleSeat,
	upright: AlignOrientation?,
	car: VehicleModel.Car,
	rideHeight: number,
	ready: boolean,
	seatedFor: number,
	groundY: number?,
	engine: Sound?,
	connection: RBXScriptConnection?,
	humanoid: Humanoid,
}

local session: Session? = nil
local handbrake = false
local groundParams = RaycastParams.new()

local EXIT = "ConcreteJungleExit"
local HANDBRAKE = "ConcreteJungleHandbrake"

--- Whether the player is at the wheel.
function Drive.active(): boolean
	return session ~= nil
end

--- Signed road speed in metres per second, or nil when not driving.
function Drive.speed(): number?
	local current = session
	return if current then current.car.speed else nil
end

local function number(model: Model, name: string, fallback: number): number
	local value = model:GetAttribute(name)
	return if typeof(value) == "number" then value else fallback
end

local function step(current: Session, dt: number)
	local root = current.root
	if not root.Parent then
		return
	end
	-- The server hands the car over a moment after the player sits; until then it is not ours to move.
	-- ReceiveAge is zero for a part this device simulates. In case that reading is ever unreliable, a
	-- car the server has marked as ours is taken as handed over after a second regardless.
	if root.Anchored then
		return
	end
	current.seatedFor += dt
	local me = Players.LocalPlayer :: Player?
	local marked = me ~= nil and current.model:GetAttribute("DriverId") == me.UserId
	if root.ReceiveAge ~= 0 and not (marked and current.seatedFor > 1) then
		return
	end
	local car = current.car
	if not current.ready then
		current.ready = true
		Report.once("drive", "took the wheel of a " .. current.model.Name)
		current.engine = Sounds.engine(root)
		local look = root.CFrame.LookVector
		car.angle = math.atan2(look.X, look.Z)
		VehicleModel.reset(car, 0)
	end

	-- Take the velocity physics left us with: this is how a wall, a kerb stone or another car is felt.
	local velocity = root.AssemblyLinearVelocity
	VehicleModel.setVelocity(car, velocity.X / S, velocity.Z / S)

	-- Roblox's own controls write the pedals and wheel to the seat (keys, stick, triggers, thumbstick).
	-- The keyboard is read as well, in case those controls have been replaced.
	local seat = current.seat
	local forward = if seat.ThrottleFloat ~= 0 then seat.ThrottleFloat else seat.Throttle
	local turn = if seat.SteerFloat ~= 0 then seat.SteerFloat else seat.Steer
	if forward == 0 and turn == 0 and not UserInputService:GetFocusedTextBox() then
		local function held(a: Enum.KeyCode, b: Enum.KeyCode): number
			return if UserInputService:IsKeyDown(a) or UserInputService:IsKeyDown(b) then 1 else 0
		end
		forward = held(Enum.KeyCode.W, Enum.KeyCode.Up) - held(Enum.KeyCode.S, Enum.KeyCode.Down)
		turn = held(Enum.KeyCode.D, Enum.KeyCode.Right) - held(Enum.KeyCode.A, Enum.KeyCode.Left)
	end
	local input: VehicleModel.Input = {
		forward = math.clamp(forward, -1, 1),
		turn = math.clamp(turn, -1, 1),
		brake = false,
		handbrake = handbrake,
	}
	VehicleModel.advance(car, input, dt)
	if math.abs(car.speed) > 8 then
		Report.once("drive-moving", string.format("driving at %.0f m/s", car.speed))
	end

	-- Ride height: hold the body a fixed distance over the road, the kerb, or whatever is below.
	local origin = root.Position + Vector3.new(0, 6, 0)
	local hit = Workspace:Raycast(origin, Vector3.new(0, -60, 0), groundParams)
	local vertical: number
	if hit then
		current.groundY = hit.Position.Y
	end
	-- If the ground under the car has not arrived yet (driving fast into a part of the map still
	-- loading), hold the height of the last ground seen instead of dropping through.
	local groundY = current.groundY
	if groundY then
		local target = groundY + current.rideHeight
		-- Gravity acts for the whole step before the next correction; half a step's worth is added back.
		vertical = math.clamp((target - root.Position.Y) * 14, -45, 45) + Workspace.Gravity * dt * 0.5
	else
		vertical = velocity.Y
	end

	root.AssemblyLinearVelocity = Vector3.new(car.velocityX * S, vertical, car.velocityZ * S)
	root.AssemblyAngularVelocity = Vector3.new(0, car.yawRate, 0)
	local upright = current.upright
	if upright then
		-- Forward is (sin angle, cos angle); Roblox's forward is -Z, hence the half turn.
		upright.CFrame = CFrame.Angles(0, car.angle + math.pi, 0)
	end

	local camera = Workspace.CurrentCamera
	if camera then
		local wanted = 70 + math.min(9, 0.24 * math.abs(car.speed))
		camera.FieldOfView += (wanted - camera.FieldOfView) * math.min(1, dt * 4)
	end
	Hud.speed(math.abs(car.speed) / VehicleModel.MPS_PER_MPH)
	local engine = current.engine
	if engine then
		-- Revs follow road speed, with a lift under throttle.
		local share = math.clamp(math.abs(car.speed) / VehicleModel.topSpeed(car), 0, 1)
		engine.PlaybackSpeed = 0.7 + 1.5 * math.sqrt(share) + 0.12 * math.abs(input.forward)
		engine.Volume = 0.28 + 0.22 * math.abs(input.forward)
	end
end

local function finish()
	local current = session
	if not current then
		return
	end
	session = nil
	handbrake = false
	if current.connection then
		current.connection:Disconnect()
	end
	if current.engine then
		current.engine:Destroy()
	end
	Sounds.play("Door", 0.6)
	ContextActionService:UnbindAction(EXIT)
	ContextActionService:UnbindAction(HANDBRAKE)
	current.humanoid:SetStateEnabled(Enum.HumanoidStateType.Jumping, true)
	Hud.speed(nil)
	Hud.hint("")
	local camera = Workspace.CurrentCamera
	if camera then
		camera.FieldOfView = 70
	end
end

--- Reads a car's figures and makes the handling model for it. Nil if the seat is not a car's.
local function newSession(humanoid: Humanoid, seat: VehicleSeat): Session?
	local model = seat:FindFirstAncestorWhichIsA("Model")
	if not model or not model:HasTag("Car") then
		return nil
	end
	local root = model.PrimaryPart
	if not root then
		return nil
	end
	local upright = root:FindFirstChild("Upright")
	local handling: VehicleModel.Handling = {
		power = number(model, "Power", 1),
		top = number(model, "Top", 1),
		brakes = number(model, "Brakes", 1),
		grip = number(model, "Grip", 1),
	}
	local look = root.CFrame.LookVector
	return {
		model = model,
		root = root,
		seat = seat,
		upright = if upright and upright:IsA("AlignOrientation") then upright else nil,
		car = VehicleModel.new(
			math.atan2(look.X, look.Z),
			handling,
			number(model, "Wheelbase", VehicleModel.DEFAULT_WHEELBASE)
		),
		rideHeight = number(model, "RideHeight", 2),
		ready = false,
		seatedFor = 0,
		groundY = nil,
		engine = nil,
		connection = nil,
		humanoid = humanoid,
	}
end

local function begin(humanoid: Humanoid, seat: VehicleSeat)
	finish()
	local current = newSession(humanoid, seat)
	if not current then
		return
	end
	session = current
	Drive.configure()
	Sounds.play("Door", 0.6)

	-- Space is the handbrake here, not a way out of the seat.
	humanoid:SetStateEnabled(Enum.HumanoidStateType.Jumping, false)
	ContextActionService:BindActionAtPriority(HANDBRAKE, function(_, state: Enum.UserInputState)
		handbrake = state == Enum.UserInputState.Begin
		return Enum.ContextActionResult.Sink
	end, true, Enum.ContextActionPriority.High.Value, Enum.KeyCode.Space, Enum.KeyCode.ButtonX)
	ContextActionService:SetTitle(HANDBRAKE, "BRAKE")
	ContextActionService:BindActionAtPriority(EXIT, function(_, state: Enum.UserInputState)
		if state == Enum.UserInputState.Begin then
			Net.event("ExitVehicle"):FireServer()
		end
		return Enum.ContextActionResult.Sink
	end, true, Enum.ContextActionPriority.High.Value, Enum.KeyCode.F, Enum.KeyCode.ButtonY)
	ContextActionService:SetTitle(EXIT, "EXIT")

	Hud.hint(
		if UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled
			then ""
			else "W S  Drive   \u{00B7}   A D  Steer   \u{00B7}   SPACE  Handbrake   \u{00B7}   F  Get out"
	)
	current.connection = RunService.PreSimulation:Connect(function(dt: number)
		if session == current then
			step(current, dt)
		end
	end)
end

Drive.newSession = newSession
Drive.step = step

local function watch(character: Model)
	local humanoid = character:WaitForChild("Humanoid", 15)
	if not humanoid or not humanoid:IsA("Humanoid") then
		return
	end
	humanoid.Seated:Connect(function(active: boolean, seat: Seat | VehicleSeat | nil)
		if active and seat and seat:IsA("VehicleSeat") then
			begin(humanoid, seat)
		else
			finish()
		end
	end)
	humanoid.Died:Connect(finish)
end

--- The ride-height ray looks only at the map: never at the car itself, other cars or people.
function Drive.configure()
	local ground: { Instance } = { Workspace:WaitForChild("Map") }
	local island = Workspace:FindFirstChild("Island")
	if island then
		table.insert(ground, island)
	end
	groundParams.FilterType = Enum.RaycastFilterType.Include
	groundParams.FilterDescendantsInstances = ground
end

function Drive.start()
	Drive.configure()
	if player.Character then
		task.spawn(watch, player.Character)
	end
	player.CharacterAdded:Connect(watch)
	player.CharacterRemoving:Connect(finish)
end

return Drive
