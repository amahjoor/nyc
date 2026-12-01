--!strict
--[[
	The game clock. One real second is 1/75 of a game hour (gfx.js), so a day lasts half an hour.
	The server publishes the real time at which its clock read `StartHour`; everyone derives the hour
	from the shared server clock, so all players see the same time of day.

	The sun follows New York on 12 July (atmosphere.js): up at 5:39, highest at 13:00, down at 20:21.
	Roblox's own sun rises at 6 and sets at 18, so the game hour is mapped onto that.
]]

local Workspace = game:GetService("Workspace")

local Config = require(script.Parent.Config)

local Clock = {}

Clock.SUNRISE = 5.65
Clock.NOON = 13
Clock.SUNSET = 20.35

function Clock.now(): number
	return Workspace:GetServerTimeNow()
end

--- The hour of the game day, 0 up to 24.
function Clock.hour(): number
	local epoch = Workspace:GetAttribute("ClockEpoch")
	if typeof(epoch) ~= "number" then
		return Config.StartHour
	end
	return (Config.StartHour + (Clock.now() - epoch) / Config.SecondsPerGameHour) % 24
end

--- Game hour to Lighting.ClockTime, so that Roblox's sun rises, peaks and sets when New York's does.
function Clock.lightingTime(hour: number): number
	if hour < Clock.SUNRISE then
		-- Night after midnight: sunset-to-sunrise spans 18 -> 30 on Roblox's clock.
		return (18 + (hour + 24 - Clock.SUNSET) / (24 - Clock.SUNSET + Clock.SUNRISE) * 12) % 24
	elseif hour < Clock.NOON then
		return 6 + (hour - Clock.SUNRISE) / (Clock.NOON - Clock.SUNRISE) * 6
	elseif hour < Clock.SUNSET then
		return 12 + (hour - Clock.NOON) / (Clock.SUNSET - Clock.NOON) * 6
	end
	return (18 + (hour - Clock.SUNSET) / (24 - Clock.SUNSET + Clock.SUNRISE) * 12) % 24
end

local function ramp(value: number, from: number, to: number): number
	local t = math.clamp((value - from) / (to - from), 0, 1)
	return t * t * (3 - 2 * t)
end

--- How far the street lamps and lit windows are on, 0 to 1. On from 7:57 PM to full at 8:52 PM; off again 5:08 to 6:03 AM.
function Clock.lightsOn(hour: number): number
	if hour >= 12 then
		return ramp(hour, 19.95, 20.87)
	end
	return 1 - ramp(hour, 5.13, 6.05)
end

--- The name the Steam game gives this part of the day.
function Clock.period(hour: number): string
	if hour >= 5.65 and hour < 11 then
		return "MORNING"
	elseif hour >= 11 and hour < 17.5 then
		return "MIDDAY"
	elseif hour >= 17.5 and hour < 20.35 then
		return "GOLDEN HOUR"
	elseif hour >= 20.35 and hour < 21.5 then
		return "DUSK"
	end
	return "NIGHT"
end

--- "7:33 PM"
function Clock.format(hour: number): string
	local h = math.floor(hour) % 24
	local m = math.floor((hour % 1) * 60)
	local suffix = if h >= 12 then "PM" else "AM"
	local twelve = h % 12
	if twelve == 0 then
		twelve = 12
	end
	return string.format("%d:%02d %s", twelve, m, suffix)
end

return Clock
