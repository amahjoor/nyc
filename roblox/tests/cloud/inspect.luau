-- Describes what is currently in the place, before anything replaces it. Reads only.
local workspace = game:GetService("Workspace")
local classes = {}
for _, d in workspace:GetDescendants() do
	classes[d.ClassName] = (classes[d.ClassName] or 0) + 1
end
local list = {}
for k, v in classes do
	table.insert(list, k .. "=" .. v)
end
table.sort(list)
print("workspace classes:", table.concat(list, " "))
local top = {}
for _, c in workspace:GetChildren() do
	table.insert(top, c.ClassName .. ":" .. c.Name .. "(" .. #c:GetDescendants() .. ")")
end
print("workspace children:", table.concat(top, ", "))
local scripts = {}
for _, service in { "Workspace", "ServerScriptService", "ReplicatedStorage", "StarterGui", "StarterPlayer", "ServerStorage", "ReplicatedFirst", "Lighting" } do
	local s = game:GetService(service)
	local n = 0
	for _, d in s:GetDescendants() do
		if d:IsA("LuaSourceContainer") then
			n += 1
			if #scripts < 25 then
				table.insert(scripts, d:GetFullName())
			end
		end
	end
	print(service, "descendants", #s:GetDescendants(), "scripts", n)
end
print("scripts:", table.concat(scripts, " | "))
return true
