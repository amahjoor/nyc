-- Prints the diagnostics log that live servers keep (Server/Diagnostics): errors, and how far visits got.
--   node tools/cloud.mjs run tests/cloud/diagnostics.luau
local DataStoreService = game:GetService("DataStoreService")
local store = DataStoreService:GetDataStore("ConcreteJungle_Diagnostics")
local log = store:GetAsync("log")
if typeof(log) ~= "table" or #log == 0 then
	print("the log is empty: nobody has played since it was last cleared, or diagnostics are off")
	return 0
end
for _, entry in log do
	print(string.format("%s  %-18s %s", os.date("!%m-%d %H:%M:%S", entry.t), entry.kind, entry.text))
end
return #log
