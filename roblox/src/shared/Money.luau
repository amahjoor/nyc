--!strict
local Money = {}

--- "$5", "$4.50", "$1,250": dollars with thousands separators, cents only when there are some (money.js).
function Money.format(amount: number): string
	local negative = amount < 0
	local cents = math.round(math.abs(amount) * 100)
	local whole = math.floor(cents / 100)
	local rest = cents % 100
	local digits = tostring(whole)
	local grouped = digits:reverse():gsub("(%d%d%d)", "%1,"):reverse()
	if grouped:sub(1, 1) == "," then
		grouped = grouped:sub(2)
	end
	local text = "$" .. grouped
	if rest > 0 then
		text ..= string.format(".%02d", rest)
	end
	return if negative then "-" .. text else text
end

return Money
