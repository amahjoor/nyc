-- Empties the diagnostics log.   node tools/cloud.mjs run tests/cloud/diagnostics-clear.luau
local store = game:GetService("DataStoreService"):GetDataStore("ConcreteJungle_Diagnostics")
store:SetAsync("log", {})
print("diagnostics log cleared")
return true
