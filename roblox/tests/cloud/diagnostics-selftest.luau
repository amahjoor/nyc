-- Writes two lines to the diagnostics log through the real server module and reads them back.
local ServerScriptService = game:GetService("ServerScriptService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
require(ReplicatedStorage.Shared.Net).setup()
local Diagnostics = require(ServerScriptService.Server.Diagnostics)
Diagnostics.note("selftest", "written by tests/cloud/diagnostics-selftest.luau at " .. os.time())
Diagnostics.note("selftest", "path with a name: Players.SomeName.PlayerScripts.Client.Hud:12")
Diagnostics.flush()
local log = game:GetService("DataStoreService"):GetDataStore(Diagnostics.STORE):GetAsync(Diagnostics.KEY)
print("entries in the log:", typeof(log) == "table" and #log or "none")
if typeof(log) == "table" then
	for i = math.max(1, #log - 2), #log do
		print("  ", log[i].kind, log[i].text)
	end
end
return typeof(log) == "table" and #log or 0
