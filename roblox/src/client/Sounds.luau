--!strict
--[[
	Sound. These are stock sounds that Roblox publishes for any game to use (found in its Creator Store
	under the "Roblox" and "Roblox Resources" accounts), so nothing had to be uploaded. The Steam game's
	own recordings are not used: they carry mixed licences and each would need uploading and review.
]]

local SoundService = game:GetService("SoundService")

local Sounds = {}

local IDS: { [string]: string } = {
	Engine = "rbxassetid://80317022777602", -- Car-Engine-Loop, Roblox Resources
	Door = "rbxassetid://125094987563505", -- Open-Close-Car-Door, Roblox Resources
	Click = "rbxassetid://15675032796", -- Roblox_UI_Small_Click, Roblox
	BrightClick = "rbxassetid://15675059323", -- Roblox_UI_Bright_Click, Roblox
	Coin = "rbxassetid://127645268874265", -- CoinTransfer_01, Roblox
}

local cache: { [string]: Sound } = {}

--- Plays a short sound for this player only. A sound that cannot be played is skipped silently.
function Sounds.play(name: string, volume: number?)
	pcall(function()
		local sound = cache[name]
		if not sound then
			local id = IDS[name]
			if not id then
				return
			end
			local made = Instance.new("Sound")
			made.Name = "ConcreteJungle" .. name
			made.SoundId = id
			made.Parent = SoundService
			cache[name] = made
			sound = made
		end
		sound.Volume = volume or 0.5
		SoundService:PlayLocalSound(sound)
	end)
end

--- A running engine fixed to a car. Set its PlaybackSpeed and Volume as the car goes; destroy it when done.
function Sounds.engine(parent: Instance): Sound
	local sound = Instance.new("Sound")
	sound.Name = "Engine"
	sound.SoundId = IDS.Engine
	sound.Looped = true
	sound.Volume = 0.3
	sound.PlaybackSpeed = 0.7
	sound.RollOffMinDistance = 12
	sound.RollOffMaxDistance = 140
	sound.Parent = parent
	pcall(function()
		sound:Play()
	end)
	return sound
end

return Sounds
