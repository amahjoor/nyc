--!strict
--[[
	The remote events between server and client, by name. The server creates them; the client waits.

	Toast        server -> client   (text: string, seconds: number?)
	Job          server -> client   (state: "active" | "complete" | "failed" | "idle", detail: table?)
	StartJob     client -> server   ()
	ExitVehicle  client -> server   ()
	Say          server -> client   (speaker: Instance, text: string)   a line of speech over someone's head
	Report       client -> server   (kind: string, text: string)        a line for the diagnostics log
	BuyCar       client -> server   (listingId: string)                 buy a car from today's lot
	SummonCar    client -> server   (index: number)                     bring an owned car to the nearest kerb
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Net = {}

local NAMES = { "Toast", "Job", "StartJob", "ExitVehicle", "Say", "Report", "BuyCar", "SummonCar" }

local folder: Folder? = nil

local function getFolder(): Folder
	if folder then
		return folder
	end
	if RunService:IsServer() then
		local created = ReplicatedStorage:FindFirstChild("Remotes") :: Folder?
		if not created then
			local made = Instance.new("Folder")
			made.Name = "Remotes"
			for _, name in NAMES do
				local remote = Instance.new("RemoteEvent")
				remote.Name = name
				remote.Parent = made
			end
			made.Parent = ReplicatedStorage
			created = made
		end
		folder = created
		return created :: Folder
	end
	local found = ReplicatedStorage:WaitForChild("Remotes") :: Folder
	folder = found
	return found
end

function Net.event(name: string): RemoteEvent
	return getFolder():WaitForChild(name) :: RemoteEvent
end

--- Server only: makes sure the remotes exist before any client asks for them.
function Net.setup()
	getFolder()
end

return Net
