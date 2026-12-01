-- Confirms the stock sounds the game uses exist, are audio, and are Roblox's own.
local MarketplaceService = game:GetService("MarketplaceService")
local ContentProvider = game:GetService("ContentProvider")
local bad = 0
for name, id in { Engine = 80317022777602, Door = 125094987563505, Click = 15675032796, BrightClick = 15675059323, Coin = 127645268874265 } do
	local ok, info = pcall(function()
		return MarketplaceService:GetProductInfo(id)
	end)
	if ok then
		print(string.format("%-12s %d  %s  by %s  type %s  public %s", name, id, info.Name, tostring(info.Creator and info.Creator.Name), tostring(info.AssetTypeId), tostring(info.IsPublicDomain)))
		if info.AssetTypeId ~= 3 then
			bad += 1
		end
	else
		bad += 1
		print(name, id, "lookup failed:", tostring(info))
	end
end
local sound = Instance.new("Sound")
sound.SoundId = "rbxassetid://80317022777602"
sound.Parent = workspace
local ok, problem = pcall(function()
	ContentProvider:PreloadAsync({ sound })
end)
print("preload:", ok, problem, "loaded", sound.IsLoaded, "length", sound.TimeLength)
return bad
