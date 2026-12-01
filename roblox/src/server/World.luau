--!strict
--[[
	Sky, light and weather. The Steam game lights the city from a scattering model of a July day in
	New York; here the same day is keyed onto Roblox's Lighting at five moments (the game's own
	time-of-day presets) and blended in between.
]]

local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")

local Config = require(game:GetService("ReplicatedStorage").Shared.Config)

local World = {}

type Key = {
	hour: number,
	ambient: Color3,
	outdoor: Color3,
	brightness: number,
	exposure: number,
	haze: Color3,
	density: number,
	shift: Color3,
}

local function key(
	hour: number,
	ambient: string,
	outdoor: string,
	brightness: number,
	exposure: number,
	haze: string,
	density: number,
	shift: string
): Key
	return {
		hour = hour,
		ambient = Color3.fromHex(ambient),
		outdoor = Color3.fromHex(outdoor),
		brightness = brightness,
		exposure = exposure,
		haze = Color3.fromHex(haze),
		density = density,
		shift = Color3.fromHex(shift),
	}
end

-- Hours are game hours. Colours follow the Steam game's sky at its presets (atmosphere.js).
local KEYS: { Key } = {
	key(0, "#2a2a36", "#4b4a58", 0.9, 0.35, "#4c4443", 0.34, "#aab8ff"),
	key(4.8, "#2a2a36", "#4b4a58", 0.9, 0.35, "#4c4443", 0.34, "#aab8ff"),
	key(5.9, "#4a4d62", "#7780a4", 1.4, 0.2, "#9b848a", 0.33, "#ffcdb0"),
	key(8.25, "#56687a", "#7f9ebb", 2.6, 0, "#a6b4b4", 0.3, "#ffeed5"),
	key(13.5, "#5c6f82", "#87a7c4", 3, 0, "#9fb1b6", 0.28, "#fff6e9"),
	key(18.2, "#5c6f82", "#8aa6c0", 2.8, 0, "#aab6b0", 0.29, "#ffe6c4"),
	key(19.55, "#5f6a78", "#94abc0", 2.2, 0.1, "#bec0ad", 0.31, "#ffcc8e"),
	key(20.72, "#4a4d62", "#7780a4", 1.3, 0.25, "#9b848a", 0.33, "#ffb089"),
	key(21.6, "#2a2a36", "#4b4a58", 0.9, 0.35, "#4c4443", 0.34, "#aab8ff"),
	key(24, "#2a2a36", "#4b4a58", 0.9, 0.35, "#4c4443", 0.34, "#aab8ff"),
}

local atmosphere: Atmosphere? = nil

--- Creates the sky effects once.
function World.setup()
	Lighting.GeographicLatitude = 40.7
	Lighting.GlobalShadows = true
	Lighting.EnvironmentDiffuseScale = 1
	Lighting.EnvironmentSpecularScale = 1
	Lighting.ShadowSoftness = 0.25

	local made = Lighting:FindFirstChildOfClass("Atmosphere") or Instance.new("Atmosphere")
	made.Density = 0.3
	made.Offset = 0.2
	made.Glare = 0.15
	made.Haze = 1.6
	made.Parent = Lighting
	atmosphere = made

	if not Lighting:FindFirstChildOfClass("BloomEffect") then
		local bloom = Instance.new("BloomEffect")
		bloom.Intensity = 0.35
		bloom.Size = 24
		bloom.Threshold = 1.1
		bloom.Parent = Lighting
	end
	if not Lighting:FindFirstChildOfClass("SunRaysEffect") then
		local rays = Instance.new("SunRaysEffect")
		rays.Intensity = 0.06
		rays.Spread = 0.6
		rays.Parent = Lighting
	end

	Players.RespawnTime = 3
end

--- Sets the light for a game hour. `clockTime` is where Roblox's own sun should stand.
function World.light(hour: number, clockTime: number)
	local before, after = KEYS[1], KEYS[#KEYS]
	for i = 2, #KEYS do
		if hour <= KEYS[i].hour then
			before, after = KEYS[i - 1], KEYS[i]
			break
		end
	end
	local span = after.hour - before.hour
	local t = if span > 0 then math.clamp((hour - before.hour) / span, 0, 1) else 0
	Lighting.ClockTime = clockTime
	Lighting.Ambient = before.ambient:Lerp(after.ambient, t)
	Lighting.OutdoorAmbient = before.outdoor:Lerp(after.outdoor, t)
	Lighting.Brightness = before.brightness + (after.brightness - before.brightness) * t
	Lighting.ExposureCompensation = before.exposure + (after.exposure - before.exposure) * t
	Lighting.ColorShift_Top = before.shift:Lerp(after.shift, t)
	if atmosphere then
		atmosphere.Color = before.haze:Lerp(after.haze, t)
		atmosphere.Decay = before.haze:Lerp(after.haze, t)
		atmosphere.Density = before.density + (after.density - before.density) * t
	end
end

World.Title = Config.Title

return World
