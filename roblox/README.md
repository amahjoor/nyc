# Concrete Jungle for Roblox

A Roblox version of [Concrete Jungle](../game/README.md), built from the Steam game's own data and rules. It lives in this folder only; nothing in `game/` or the Steam build is changed.

It is a rewrite in Luau, not a conversion of the browser code. There are two builds of it:

| Build | File | What it holds |
|---|---|---|
| **Manhattan** (the live one) | `build/Manhattan.rbxl` | The whole island as plain buildings, blocks, parks and streets, with detailed SoHo in the middle. About 224,000 parts. |
| **SoHo only** | `build/ConcreteJungle.rbxl` | Just the detailed neighbourhood, walled in. About 42,000 parts. |

In both, the game itself is the same: walk, drive, deliver packages or drive cab fares, earn and keep cash, buy a car and spend the rest at the corner, in a city with a day and night, traffic, signals and people on the sidewalks.

## Play it

The current build is published to the private experience named in `.env`. Open it from the Roblox app on any device where Roblox runs (phone, Windows, Mac): **Creations**, or `https://www.roblox.com/games/<place id>`. Only you can join while it is private.

| | Keyboard | Controller | Touch |
|---|---|---|---|
| Walk | WASD | Left stick | Thumbstick |
| Sprint | Hold Shift | L3 | RUN |
| Get in a car | F near it (hold briefly) | Y | Tap **Drive** |
| Drive / steer | W S / A D | Triggers / stick | Thumbstick |
| Handbrake | Space | X | BRAKE |
| Get out | F | Y | EXIT |
| Ride as a passenger | E at the right-hand door | X | Tap **Ride** |
| Phone | P or M | D-pad up | PHONE |
| Say hello to a passer-by | G near them | B | Tap **Say hello** |
| Buy food at a shop door | E | X | Tap the prompt |

Open the phone and choose **Work**:

- **Special delivery.** Follow the orange beam and the pin on the radar, and come to a stop inside the ring. On foot or by car. This is the one that pays. Offered anywhere on the island.
- **D Ride.** From behind the wheel. Stop beside the rider waiting at the kerb, then take them where they are going. Offered anywhere on the island.
- **Food courier.** On foot. Collect an order at a restaurant door and carry it to another door. SoHo only.

Your yellow cab is parked at the kerb where you arrive.

## What is in it

| | In this version | Source in the Steam game |
|---|---|---|
| **Map** | SoHo, about 590 x 556 m playable, with a ring of plainer skyline to 560 m | `survey.json`, `street-detail/`, `city.json` |
| **Buildings** | 1,596 surveyed buildings at their real footprints and roof heights; the 587 playable ones get facades | NYC OTI 2014 survey; `facade.js` |
| **Facades** | The Steam game's own style for every building (410 lofts, 80 tenements, 34 row houses...), its palettes, bay and storey sizes, cornices, shop fronts, fire escapes, water tanks | `facade.js`, `lots.js`, `landmarks.js` |
| **Shops** | 322 named shop fronts with signs, using the Steam game's fictional names | `places/`, `shops/`, `business-puns.js` |
| **Streets** | Surveyed kerb lines, crossings, stop lines, lane paint, 32 signalled junctions, lamps, trees, litter baskets, cobbles on the sett streets | `streetscape.js`, `signal-plan.js`, `streetlife.js` |
| **Driving** | The Steam game's handling model, ported line for line and run at 120 Hz | `vehicle-dynamics.js` |
| **Cars** | Eight body kinds at the Steam game's sizes, paint shares and handling ratios; 47 parked and drivable, including your yellow cab, each with a passenger seat | `vehicle-performance.js`, `fleet.json`, `garage.js` |
| **Traffic** | 16 cars following lanes, headway, signals and junction choice by the Steam game's rules | `simulation.js` |
| **People** | 22 pedestrians walking the blocks and crossing with the lights, dressed from the Steam game's palettes | `crowd.js` |
| **Day and night** | 75 seconds to the game hour; a July sun; lamps, windows and signs come on at dusk | `gfx.js`, `atmosphere.js` |
| **Delivery job** | Same destinations, timer, pay and bonus formulas, and the same wording | `simulation.js`, `hud.js` |
| **Cab fares** | The D Ride driver job: a rider at one of the ten nearest kerb points, the same fare and time-limit formulas | `driver-work.js` |
| **Autos** | Twelve used cars for sale each day at the Steam game's prices; bought cars are saved, only their owner can drive them, and the phone brings one to the nearest kerb | `property-market.js`, `ownership.js` |
| **Food courier** | An order from one of the eight nearest kitchens to a named door, on foot, with the same pay, tip and time limit | `driver-work.js` |
| **Food** | Coffee, a slice, a sandwich or lunch at 49 shop doors, at the Steam game's prices, with its "pep" speed boost | `menu.js` |
| **Passers-by** | Say hello and they stop, turn and answer | (new lines; the Steam game uses recorded voices and an AI model) |
| **Sidewalk sheds** | Scaffolding on the buildings the city lists a shed permit for | `sheds.json`, `sheds.js` |
| **Sound** | Engine, car door, payout and interface clicks, from Roblox's own free library | (the Steam game's recordings are not used) |
| **Saving** | Cash and deliveries, in a Roblox data store | `main.js` save |
| **Interface** | Cash, delivery card, messages, radar with street name, phone (Work, Maps, Bank) in the Steam game's colours | `hud.js`, `style.css` |

## The rest of Manhattan

Outside SoHo the island is built from the city's open data, fetched once by `tools/bake/fetch-island.mjs`:

| | Count | Source |
|---|---|---|
| Buildings | 42,926, each a plain volume at its real footprint and roof height | NYC Open Data building footprints |
| Blocks | 3,159 raised sidewalks | NYC 2022 planimetrics, the same file the Steam game reads |
| Parks | 396, as lawn with 2,910 trees | NYC Parks properties |
| Streets | 8,978 segments, 829 km, with names, widths and one-way directions | the centreline file bundled with the Steam game |
| Signal plans | 3,643 junctions | the Steam game's signal rules |

What works there:

- **Driving and walking**, the radar, and street names written out in full ("West 58th Street").
- **Traffic**, which gathers round each player wherever they are.
- **Deliveries and cab fares.** Away from SoHo's surveyed doors, a job is to a street: a place to pull over halfway along a block, named for the street and the one that crosses it ("Lenox Avenue near West 135th Street"). A fare from SoHo sometimes wants to go uptown.
- **Your cars.** The phone brings one to the kerb of the nearest street.
- **Facades near you.** The island's buildings are stored as plain boxes; baking a facade on every one would take over two million parts. Each player's device adds glass, piers, a cornice and a shop front to the buildings within about 100 m and removes them again behind you (`src/client/FacadeDresser.luau`). Building colours and materials come from the Steam game's style rules, as in SoHo.

What does not, yet:

- **Facades are simpler than SoHo's**, with no fire escapes, signs or water tanks, and only box-shaped buildings get one. A tower is a straight shaft with no setbacks.
- **Shops, food orders, pedestrians, parked cars, street lamps, lane paint and signal heads are in SoHo only.** Traffic elsewhere still obeys its signal plans; you just cannot see the lights.
- **The ground is flat.** Uptown's hills and Central Park's terrain are not there, nor are bridges, tunnels, elevated roads, the ponds and the reservoir.
- **The other four boroughs.** The same pipeline would fetch them, but the whole city is 1.08 million buildings: more than one place can hold, so it would mean separate places joined by teleports.

To go back to the SoHo-only build: `node tools/cloud.mjs publish build/ConcreteJungle.rbxl`.

## What is not in it

- **Detail beyond SoHo, and the other four boroughs.** See above. The Steam game streams the city from New York's open-data servers as you move; a Roblox place cannot, so everything is fetched and baked ahead of time.
- **Conversations written by an AI model, and texting.** They need a model running beside the game.
- **Dating and flirting with characters.** Roblox does not allow it for general audiences.
- **Police and wanted levels, combat and weapons, shop shifts and the remaining jobs, homes and car buying, shop interiors, subway and buses, skateboarding, bicycles, stocks, the camera.** Not started.
- **Most sound.** There is no city ambience, horn, siren or voice. The Steam game's clips carry mixed licences and each upload to Roblox is reviewed under your account, so which to use is your call. What plays now comes from Roblox's own library and needed no upload.
- **Textures.** Everything is plain Roblox materials. Nothing has been uploaded under your account.

## Differences from the Steam game worth knowing

- **Scale:** 1 metre is 3.5 studs, Roblox's usual conversion.
- **Start time:** the first visit begins at 5:15 PM, not 7:33 PM, so there is daylight to learn in. Change `StartHour` in `src/shared/Config.luau`.
- **Walking pace:** the everyday speed is the Steam game's jog (3.95 m/s); its 1.85 m/s walk feels stuck on Roblox.
- **Phone key:** P or M. The Steam game's up arrow walks you forward on Roblox.
- **Windows are built, not painted.** The Steam game draws windows in a shader. Here each street wall carries bands of glass with piers, belt courses and a cornice standing proud of them.
- **Cobbles** are drawn on the streets the data marks as sett (Greene, Wooster, Mercer, Crosby). The Steam game records them but does not draw them.
- **Collisions are Roblox's.** The handling model decides how the car moves; Roblox's physics decides what it hits. The Steam game's own collision response and damage are not ported.
- **Car names** are generic ("Sedan", "Yellow Cab"), not makes and models.

## How it is put together

```
roblox/
  default.project.json    Rojo project: what goes where in the place
  src/shared/             used by server and client: config, map data, roads, clock, handling model
  src/server/             world light, clock, signals, cars, traffic, pedestrians, jobs, saving
  island.project.json     the same, for the whole-island place
  src/client/             HUD, driving, radar, phone, delivery marker, sprint, facades near you
  src/shared/Generated/   street network and places, written by the bake
  assets/map.rbxm         the baked map of SoHo, written by the bake
  assets/island.rbxm      the rest of the island, written by the bake (not committed)
  assets/branding/        icon, key art and description for the experience page
  tools/bake/             the bake: Steam game data -> parts
  tools/cloud.mjs         publish, and run Luau on Roblox's servers
  tools/check.sh          every check
  tests/                  unit tests and the scripts run on Roblox's servers
```

The map is baked offline. `tools/bake/bake.mjs` reads the Steam game's data, calls its own style and naming code, and writes parts in metres. `tools/bake/pack.luau` turns those into a Roblox model file. Rojo assembles the place.

## Build, check, publish

Tools are in `.tools/bin` (not committed; `rokit.toml` lists the versions). Node 20+ is needed for the bake.

```sh
node tools/bake/bake.mjs                   # bake SoHo; also writes build/preview/*.png
node tools/bake/fetch-island.mjs           # once: download Manhattan's buildings, sidewalks and parks
node tools/bake/island.mjs                 # bake the rest of the island
.tools/bin/lune run tools/bake/pack.luau   # write assets/*.rbxm and the map data
tools/check.sh                             # format, lint, types, unit tests, build the SoHo place
tools/check.sh --cloud                     # the same, then publish SoHo and test on Roblox's servers
.tools/bin/rojo build island.project.json -o build/Manhattan.rbxl
node tools/cloud.mjs publish build/Manhattan.rbxl
node tools/cloud.mjs run tests/cloud/island.luau   # measure and test the island place
```

`.env` holds the Open Cloud key and place id (see `.env.example`). It is git-ignored.

The experience page is set from here too:

```sh
node tools/cloud.mjs image assets/branding/icon-512.png "Concrete Jungle icon"   # prints an asset id
node tools/cloud.mjs icon <asset id>
node tools/cloud.mjs thumbnails <asset id> [<asset id> ...]
node tools/cloud.mjs describe "Concrete Jungle" assets/branding/description.txt
```

The icon and key art in `assets/branding/` are made from the Steam game's emblem and artwork, and are already uploaded and attached. `describe` needs one more permission on the key than it has (see below).

To work in Roblox Studio on Windows or Mac: install the Rojo plugin, run `rojo serve` here, and connect. Edits to `src/` then appear in Studio as you save.

## How it is tested

There is no Roblox Studio on Linux, so nothing here has been seen on a screen by the author. What has been checked:

- **Handling:** the Luau model is run against the Steam game's JavaScript through twelve scripted drives and matches to 13 decimal places. It gives the same path at 30, 60 and 144 frames a second.
- **Geometry:** unit tests for triangulation, the wedge construction every building is made of, and offsets.
- **Types and lint:** every script passes `luau-lsp` in strict mode against Roblox's type definitions, and `selene`.
- **On Roblox's servers** (Open Cloud Luau execution, against the published place): the map loads; all ten server services start; the interface is built object by object; the driving step accelerates, steers and reverses a real car; three simulated minutes of traffic stay on the roadbed and off each other.
- **The island place** (`tests/cloud/island.luau`): every part is present, the street data loads in under a tenth of a second, streets are found by name from Inwood to the Battery, a delivery and a fare can be offered at five points along the island, the stops offered are on the roadway, facades are added to real buildings and removed again, and the server holds about 2.3 GB with everything running.
- **Preview renders** of the baked map (`build/preview/`, and smoother ones in `build/preview/hq/` with `--hq`), drawn by a small software renderer from the same numbers the parts are made from. They show the geometry and colours. They are not Roblox screenshots: Roblox's materials, lighting, cars and people are not in them.
- **Bake checks:** every part is within Roblox's size limits and squarely oriented, every lane lies between its kerbs, and every signal plan adds up to its cycle.

What that leaves untested: anything that needs a player. How it looks, how the car feels through Roblox's physics, the camera, touch controls, and saving have not been exercised.

## Before it goes public

The experience is private. These are the steps left, all in the [Creator Dashboard](https://create.roblox.com/dashboard/creations) under the experience, and all yours:

1. **Play it.** Nothing here has been seen by a person yet. Ten minutes on a phone or a PC, then `node tools/cloud.mjs run tests/cloud/diagnostics.luau` shows what the game recorded.
2. **Name and description.** *Configure > Basic Info.* The text is in `assets/branding/description.txt`. Or add the permission `universe.place:write` to the API key and run the `describe` command above.
3. **Questionnaire.** *Audience > Maturity & Compliance.* Roblox will not list an experience without it. The honest answers: no violence, blood, gambling, alcohol or romance; players spend play money on food and cars; there is no chat beyond Roblox's own.
4. **Devices.** *Configure > Access.* Computer, phone and tablet are on, which is what it is built for. VR is on by default too and should be switched off. Console is off; there are controller bindings, but it has not been tried.
5. **Make it public.** *Configure > Access > Public.*
6. **Diagnostics.** The log is useful for the first weeks. It records no names or ids. Set `Diagnostics = false` in `src/shared/Config.luau` and publish again when you no longer want it.

Attribution to the City of New York and OpenStreetMap is in the description text and must stay on the page.

## When something goes wrong

The game keeps a diagnostics log for exactly this (`src/server/Diagnostics.luau`): errors from the server and from players' devices, and a few landmarks per visit, such as the device type, frame rate, whether a car was driven and whether a job finished. It records no names and no user ids.

```sh
node tools/cloud.mjs run tests/cloud/diagnostics.luau         # read it
node tools/cloud.mjs run tests/cloud/diagnostics-clear.luau   # empty it
```

A part of the interface that fails to start also says so on screen. Set `Diagnostics = false` in `src/shared/Config.luau` to turn the log off before a public release.

## Known rough edges

- **Traffic motion is smoothed on each device** between the positions the server sends. If cars still look stepped, that smoothing (`src/client/TrafficSmoothing.luau`) is the place to look.
- **Roofs are the colour of the walls.** Only visible from above.
- **Parked cars are sparse** (47 on 799 kerb slots), to keep the part count down.
- **The island is large for a phone.** The place is 242,000 instances. Roblox sends each device only what is near it, but how an older phone copes is unmeasured. The SoHo-only build is the fallback.
- **Far uptown is 60,000 studs from the middle of the map**, where Roblox's arithmetic is coarser. Cars and people may jitter slightly there.
- **A stop offered outside SoHo is occasionally on a sidewalk or lawn** (about 1 in 25): street widths there come from the centreline file, not a survey.
- **Signals are one lamp-head per approach** on a mast arm; there are no pedestrian signal heads.
- **The widest junction (6th Avenue, Watts Street, West Broadway)** is the least tidy: lane lines and stop lines there follow simplified geometry.

## Credits

Building survey: City of New York, OTI (2014 aerial survey; published 2016). Streets and sidewalks: NYC OTI planimetrics. Street centrelines and names: © OpenStreetMap contributors, ODbL 1.0. Business registers as listed in the Steam game's README. The same attribution duties as the Steam game apply to anything published from here.
