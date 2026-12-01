--!strict
--[[
	Shows what a passer-by says as a bubble over their head. The words come from the server.
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TextChatService = game:GetService("TextChatService")

local Net = require(ReplicatedStorage.Shared.Net)

local Speech = {}

function Speech.start()
	Net.event("Say").OnClientEvent:Connect(function(speaker: unknown, text: unknown)
		if
			typeof(speaker) == "Instance"
			and typeof(text) == "string"
			and speaker:IsDescendantOf(workspace)
		then
			pcall(function()
				TextChatService:DisplayBubble(speaker, text)
			end)
		end
	end)
end

return Speech
