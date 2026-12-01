--!strict
--[[
	Cars for sale. Prices follow the Steam game's used-car formula (property-market.js):

	  base for the body kind x 0.87 per year for the first 13 years x 0.965 per year after that
	  x a spread of 0.92 to 1.08, never under $1,750, rounded to $50.

	The Steam game lists real makes and models; here a car is its year and body kind. The stock is
	worked out from a number that changes once a day, so the server and every player see the same lot.
]]

local AutoMarket = {}

export type Listing = {
	id: string,
	kind: string,
	year: number,
	paint: string,
	colour: string,
	price: number,
	miles: number,
	label: string,
}
export type Owned = { kind: string, paint: string, year: number }

AutoMarket.THIS_YEAR = 2026
AutoMarket.MOST_OWNED = 6

AutoMarket.BASE = {
	sedan = 30500,
	hatch = 24500,
	wagon = 35400,
	suv = 39700,
	coupe = 40500,
	minivan = 39100,
	pickup = 46400,
	van = 39500,
} :: { [string]: number }

local NAMES: { [string]: string } = {
	sedan = "Sedan",
	hatch = "Hatchback",
	wagon = "Wagon",
	suv = "SUV",
	coupe = "Coupe",
	minivan = "Minivan",
	pickup = "Pickup",
	van = "Van",
}
local KINDS =
	{ "sedan", "suv", "hatch", "coupe", "suv", "sedan", "pickup", "wagon", "minivan", "coupe", "van", "suv" }
local PAINTS: { { hex: string, name: string } } = {
	{ hex = "#15181b", name = "Black" },
	{ hex = "#e8e9e6", name = "White" },
	{ hex = "#5b6166", name = "Graphite" },
	{ hex = "#b4b9bd", name = "Silver" },
	{ hex = "#1f3a6a", name = "Navy" },
	{ hex = "#8a1f1f", name = "Red" },
	{ hex = "#27402f", name = "Green" },
	{ hex = "#b8a47e", name = "Sand" },
	{ hex = "#c4601a", name = "Orange" },
	{ hex = "#4a2a5a", name = "Plum" },
}

--- The asking price for a body kind and model year. `spread` runs 0 to 1 across the 0.92 to 1.08 range.
function AutoMarket.price(kind: string, year: number, spread: number): number
	local base = AutoMarket.BASE[kind] or AutoMarket.BASE.sedan
	local age = math.max(0, AutoMarket.THIS_YEAR - year)
	local value = base * 0.87 ^ math.min(age, 13) * 0.965 ^ math.max(0, age - 13) * (0.92 + 0.16 * spread)
	return math.max(1750, math.round(value / 50) * 50)
end

function AutoMarket.label(kind: string, year: number): string
	return string.format("%d %s", year, NAMES[kind] or "Car")
end

--- The number today's stock is drawn from: it changes once a day.
function AutoMarket.today(): number
	return math.floor(os.time() / 86400)
end

--- The twelve cars on the lot for a given day, cheapest first.
function AutoMarket.listings(day: number): { Listing }
	local random = Random.new(day)
	local list: { Listing } = {}
	for index, kind in KINDS do
		-- A spread of ages: a few old and cheap, most a few years old, one or two nearly new.
		local roll = random:NextNumber()
		local age = if roll < 0.25
			then random:NextInteger(15, 26)
			elseif roll < 0.8 then random:NextInteger(4, 14)
			else random:NextInteger(0, 3)
		local year = AutoMarket.THIS_YEAR - age
		local paint = PAINTS[random:NextInteger(1, #PAINTS)]
		local price = AutoMarket.price(kind, year, random:NextNumber())
		table.insert(list, {
			id = string.format("%d-%d", day, index),
			kind = kind,
			year = year,
			paint = paint.hex,
			colour = paint.name,
			price = price,
			miles = math.round((age * random:NextInteger(7000, 13000) + random:NextInteger(200, 4000)) / 100)
				* 100,
			label = AutoMarket.label(kind, year),
		})
	end
	table.sort(list, function(a, b)
		return a.price < b.price
	end)
	return list
end

return AutoMarket
