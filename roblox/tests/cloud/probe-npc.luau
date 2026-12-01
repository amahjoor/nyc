-- Finds out what the engine gives us for a non-player person: the rig, its scripts, and whether the
-- stock walk animation can be loaded.
local Players = game:GetService("Players")
local MarketplaceService = game:GetService("MarketplaceService")

local description = Instance.new("HumanoidDescription")
description.HeadColor = Color3.fromHex("#c68e63")
description.TorsoColor = Color3.fromHex("#2f5d8a")
description.LeftArmColor = Color3.fromHex("#c68e63")
description.RightArmColor = Color3.fromHex("#c68e63")
description.LeftLegColor = Color3.fromHex("#1c2a44")
description.RightLegColor = Color3.fromHex("#1c2a44")
local ok, model = pcall(function()
	return Players:CreateHumanoidModelFromDescription(description, Enum.HumanoidRigType.R15)
end)
print("CreateHumanoidModelFromDescription:", ok, if ok then model.ClassName else tostring(model))
if ok then
	local kinds = {}
	for _, d in model:GetDescendants() do
		kinds[d.ClassName] = (kinds[d.ClassName] or 0) + 1
	end
	local list = {}
	for k, v in kinds do
		table.insert(list, k .. "=" .. v)
	end
	table.sort(list)
	print(table.concat(list, " "))
	local humanoid = model:FindFirstChildOfClass("Humanoid")
	print("humanoid", humanoid and humanoid.RigType, "hip height", humanoid and humanoid.HipHeight, "root", model.PrimaryPart and model.PrimaryPart.Name, "extents", model:GetExtentsSize())
	local animate = model:FindFirstChild("Animate")
	print("Animate:", animate and animate.ClassName, animate and animate:IsA("Script") and tostring(animate.RunContext) or "")
	if animate then
		for _, c in animate:GetChildren() do
			local ids = {}
			for _, a in c:GetChildren() do
				if a:IsA("Animation") then
					table.insert(ids, a.AnimationId)
				end
			end
			print("  ", c.Name, table.concat(ids, " "))
		end
	end
	local head = model:FindFirstChild("Head")
	print("head", head and head.ClassName, head and head.Color, "torso colour", model:FindFirstChild("UpperTorso") and model.UpperTorso.Color)
end
for _, id in { 507777826, 507767714, 507766388, 913402848, 913376220 } do
	local good, info = pcall(function()
		return MarketplaceService:GetProductInfo(id)
	end)
	print(id, good and (info.Name .. " / " .. tostring(info.Creator and info.Creator.Name) .. " / type " .. tostring(info.AssetTypeId)) or ("lookup failed: " .. tostring(info)))
end
return ok
