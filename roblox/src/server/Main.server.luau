--!strict
local Game = require(script.Parent.Game)

local started, failed = Game.start()
print(string.format("[Concrete Jungle] server up: %s", table.concat(started, ", ")))
for name, problem in failed do
	warn(string.format("[Concrete Jungle] %s failed: %s", name, problem))
end
