--!strict
--[[
	Numbers the whole game agrees on. Distances in the Steam game are metres; Roblox works in studs.
]]

local Config = {}

Config.Title = "Concrete Jungle"
Config.Neighbourhood = "SoHo"

Config.StudsPerMeter = 3.5

-- The clock: 75 real seconds to a game hour, as in the Steam game, so a day is half an hour.
Config.SecondsPerGameHour = 75
-- The Steam game opens at 7:33 PM. Here the first visit starts in late afternoon so there is
-- daylight to find your feet in, with the same golden hour and dusk a few minutes on.
Config.StartHour = 17.25

-- Kerb height, to stand things on the sidewalk.
Config.SidewalkHeight = 0.15 * 3.5

-- Walking. The Steam game walks at 1.85 m/s, jogs at 3.95 and sprints at 8.6.
Config.WalkSpeed = 3.95 * 3.5 -- the everyday pace on Roblox is the jog
Config.SprintSpeed = 7.2 * 3.5
Config.JumpHeight = 0.9 * 3.5

-- Delivery job (simulation.js): timer and pay from the straight-line distance in metres.
Config.Delivery = {
	MinDistance = 45,
	Radius = 10, -- stop inside this, in metres
	MaxSpeed = 3, -- m/s; slower than this counts as stopped
	TimerMin = 65,
	TimerMax = 180,
}

Config.StartingCash = 0

-- Keeps a log of errors and of how far each visit gets, with no names or ids (Server/Diagnostics).
-- Read it with `node tools/cloud.mjs run tests/cloud/diagnostics.luau`. Set to false to turn it off.
Config.Diagnostics = true

-- Brand palette (fonts.css).
Config.Colors = {
	Cream = Color3.fromHex("#fff0dc"),
	Red = Color3.fromHex("#ee4b4f"),
	Blush = Color3.fromHex("#ff9fa0"),
	Ink = Color3.fromHex("#20171a"),
	Panel = Color3.fromHex("#151a1d"),
	Muted = Color3.fromHex("#a2a4a0"),
	Cash = Color3.fromHex("#c6e6b1"),
	Gain = Color3.fromHex("#86df81"),
	Marker = Color3.fromHex("#ff794f"),
	Route = Color3.fromHex("#ba8cff"),
	Gold = Color3.fromHex("#f2d48a"),
}

-- Traffic and people. Fewer than the Steam game draws: every one of these is a real object on the server.
Config.Traffic = {
	Cars = 20,
	ParkedCars = 46,
	CruiseMin = 6, -- m/s, a fixed pace per driver between these (simulation.js)
	CruiseMax = 9,
	Headway = 1.5, -- seconds
	StandingGap = 2.5, -- metres
}
Config.Pedestrians = {
	Count = 22,
	PaceMin = 1.25, -- m/s
	PaceMax = 1.65,
}

return Config
