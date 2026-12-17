# Furnishing your home: research, plan and progress

What was asked for on 2026-12-16: a thorough update for the houses and apartments a player owns. Things bought around the city, a mug, a book, a sofa, are bought for the home; the player arranges them; the home starts bare and becomes theirs; and the whole thing works as a room design tool for players who want to go that far.

How homes are listed, toured, bought and rented is in [Homes, garages and dealerships](homes-and-autos.md).

## What other games do

Read on 2026-12-16 from guides, wikis and developer write-ups for The Sims 4, Animal Crossing: New Horizons, GTA Online, Cyberpunk 2077, Saints Row, Persona 5, Assassin's Creed Shadows, Hogwarts Legacy, Skyrim Hearthfire, Fallout 4 and 76, Starfield, Stardew Valley, House Flipper, Unpacking, World of Warcraft housing, Valheim, The Elder Scrolls Online and Final Fantasy XIV. Several wikis refused automated reading, so a few of their numbers come from search excerpts only.

What carries over:

1. **From bought to home.** Animal Crossing puts every item in pockets or home storage and the decorating screen reads from both. Starfield makes the player drop an item on the floor and pick it up again in another mode, and players dislike it. Purchases here go to storage; storage is what the designer offers.
2. **Two ways to place, one key apart.** World of Warcraft ships a basic mode (snaps to a grid, collides, lines things up by sort) and an advanced one (free position, no collision). The Sims hides the second behind a modifier and a cheat that everyone uses.
3. **The sort of thing decides where it goes.** Floor, wall, tabletop, rug. A held piece jumps to the right surface by itself.
4. **Small things on furniture move with it.** World of Warcraft parents books to the shelf. The Sims hand-authors a few slots per shelf and players never have enough of them, so tops here are computed rectangles.
5. **Nothing placed is simulated.** Every complaint about Bethesda homes, things toppling, sinking through floors or being swallowed by display cases, comes from physics on decor.
6. **Lenient rules with a stated reason.** Unpacking's first, strict placement tested as "very frustrating" and was loosened. A refusal says why.
7. **A camera for decorating.** Animal Crossing, The Sims and Palia leave the body for an overhead view with a cursor.
8. **One key to storage, and nothing lost by storing.** Hogwarts Legacy refunds the cost of a conjured item when it is removed.
9. **A number, not a bar.** Fallout 76's unquantified budget bar is resented. Final Fantasy XIV's 200, 300 and 400 items by house size is a sane scale.
10. **Start bare, and let function arrive with what is bought.** GTA Online's homes are fixed presets whose value is what they do: a wardrobe, a radio, a place to sleep. Its players ask for control over the furniture.
11. **Mementos from play.** Cyberpunk's first apartment fills with objects as quests resolve. Persona's bedroom collects gifts.
12. **A comfort score that only rewards.** Valheim counts the best item in each category and gives a rested bonus. The Sims' negative moodlet for a poorly decorated room and Animal Crossing's hidden colour rules are both disliked. Unpacking has no score at all because one made players feel watched.
13. **Shops are the catalogue.** GTA's casino store rotates its stock weekly; Shadows unlocks pieces from merchants, quests and things done in the world.
14. **Visitors look, the owner arranges.** The Elder Scrolls Online has visitor and decorator roles.

## What the game already had

- 1,519 homes in 20 designs, each staged with furniture from a set of 49 models, built from the listing by `home-plans.js` and drawn as one mesh by `home-interiors.js`.
- Keys and leases saved with the game (`ownership.js`), entered from the street door or the phone (`property-life.js`).
- Shops that sell keepsakes, records, books, instruments and clothes, counted in the save as purchases; one keepsake could be shown on the coffee table.
- 'Furniture', 'housewares', 'electronics' and 'florist' places in the city, with interiors and nothing for the home for sale.

## How it works now

A furnished floor is a list of pieces (`home-decor.js`). A piece is a catalogue model with a place in the home's own frame, the room it takes up, its quarter turns, the height it rests at and the piece it rests on, or that it hangs on a wall. The catalogue (`home-catalog.js`) gives each of the 49 models a name, a size, a price and a sort: 29 stand on the floor, 7 sit on a surface, 13 are part of the home (plumbing, the kitchen run, the laundry) and stay where they are. Fourteen of the models offer a top to set things on; a tall bookcase offers four shelves.

- **An open house** is staged as before.
- **A home that changes hands** is bare apart from what is part of it. It comes with one bed, a floor lamp and two moving boxes, placed where the staging had the bed, the lamp and the coffee table.
- **A home held from before this update** keeps its staged furniture. The first time a floor is arranged, each staged piece becomes the player's.
- **Storage** is everything the player owns for a home that is not standing in one. Furniture from a lease that ends goes back to storage.
- **Rules.** A floor piece stays inside the walls, out of the walls, off the stairs, clear of the plumbing and the kitchen, off other pieces, and leaves the way in and a step either side of each doorway open. A small thing needs a table, shelf or counter with room for it; it takes the highest shelf that is free unless one is named. Each refusal is a short sentence. Of the 24,702 staged pieces in the 1,880 staged floors, the rules accept all but one media cabinet.

## Plan and progress

- [x] The catalogue and the layout model, with their rules.
- [x] Furniture saved with each home; homes handed over bare; storage.
- [x] The designer. At home press **G** and choose **Arrange this floor**. A plan of the floor shows every piece; the room itself is shown beside it from a high corner. Click a piece to pick it up and click again to set it down; **R** or the wheel turns it; **X** puts it in storage with whatever is on it; **Esc** lets go. A piece that does not quite fit slides to the nearest place that does, and when there is none the reason is given. Arrow keys and a gamepad move the same pointer. Each change is saved as it is made.
- [x] Furniture shops sell all 35 movable pieces, each shown at its real size before it is bought and delivered to storage.
- [x] **Furnish as the open house** in the designer stands a floor as it was staged, in one purchase, using whatever the player already owns.
- [x] Things bought elsewhere go in the home too: keepsakes (mugs, the model taxi, ferry, train and towers, notebooks, pencil tins, postcards, prints), books, records and guitars. They wait in storage with the furniture and are drawn from the shop's own model at its real size. A mug stands, a book lies flat, a print or a record stands on edge. Small things need a table, a shelf or a counter and go where it goes; a framed print, a record and a guitar may also stand on the floor.
- [x] Florists, housewares shops and electronics shops sell for the home (`home-wares.js`). A florist has eight plants, from a cactus for a shelf to a fiddle-leaf fig that stands on the floor like furniture; a housewares shop a kettle, a French press, a toaster, a cast-iron pot, plates, a knife block, a fruit bowl, a vase and candles; an electronics shop a turntable, a speaker, a laptop, a game console, headphones, a smart speaker and a desk fan. Each also sells the pieces of the furniture set that belong to its trade: the potted palm, the coffee machine and the lamps, the television. Everything is modelled at its real size, turned over in the shop before it is bought, and delivered to storage. A plant needs only the room of its pot. A plant counts as something green, a kettle or a French press as a way to make coffee, and a laptop, a turntable, a console or a smart speaker as something to watch or listen to; none of them is "something of your own from the city", which stays a keepsake, a book, a record or a guitar.
- [x] Hanging things on walls. A framed or matted print, a postcard, a record and a guitar hang as well as lean; a wall clock, a round mirror, a wall-mounted television, a trailing pothos and a wall shelf (from the housewares, electronics and florist lines) only hang. Held near a wall in the designer, a thing goes flat against it at the height such things hang, and **[** and **]** or the wheel move it down and up; **H** stands a print on the floor or a table there instead. It hangs on the side walls, the rear wall either side of the door and both faces of every partition; never on the street windows, the glazed return of a corner home or a fireplace wall. Two things do not hang over each other, nothing hangs behind the refrigerator or a bookcase, and a bookcase is refused in front of a print ("Covers the framed print") while a sofa goes under it. Where there is not quite room it goes along the wall to the nearest place that has it. A wall shelf takes mugs, books and plants like a table, carries them when it is moved and goes to storage with them. The prints an open house is staged with are the seller's: a floor the player furnishes has bare walls.
- [x] Comfort. Nine kinds of thing make a home: a bed, somewhere to sit, a table, a lamp, shelves or a cabinet, something green, a television, radio or computer, a coffee machine, and something of your own from the city. One of each counts, over all the floors; a second sofa adds nothing and nothing is taken away for what is missing or how it is arranged. Three makes a home liveable, six comfortable, nine home, and reaching each is said once. The designer shows the score and what is still to come. At home the player recovers health, from a quarter of a point a second in a bare flat to two a second in a finished one.
- [x] Friends who visit see the home as its holder arranged it. Online, the holder's game says how the floor is furnished whenever that changes; the lobby passes it to the players standing in that home, and to anyone who walks in later. A change made in the designer shows for the visitors as it is made. Only the holder can arrange.
- [x] Pointing at the room itself. The room view beside the plan takes the same pointer: point at a piece to pick it up, at the floor to set one down, at a table top, a counter or a shelf of a bookcase to set a small thing there, and at a wall to hang something at that height. A partition hides what is behind it. While the pointer is in the room the view stays where it is; pointing at the plan moves it to that room.
- [ ] Finer turns and free placement.

## What has been checked

- `tests/home-decor.test.js`: the catalogue against the shipped models; every staged floor of every listed home turned into pieces and back; moving, turning, stacking, storing; the starter kit in one home in seven; the save file; a home changing hands, a lease ending, and a home held from before; a whole session in the designer; buying at a furniture shop; furnishing a floor as staged, with and without the money.
- In the game, playing alone (2026-12-16), with screenshots: an open house staged as before; the designer on a home held from before, moving and turning the sofa, storing the coffee table with its books and bringing it back; a newly bought flat arriving with a bed, a lamp and two boxes and nowhere to sit; **Furnish as the open house** for $4,150 filling it; and a sofa bought at a furniture shop in SoHo landing in storage.
- In the game (2026-12-16): a two-floor townhouse arranged on each floor through the G menu; a mug, a book, a model taxi and tower, a framed print, a record and a guitar brought out of storage and seen up close on the coffee table, the media cabinet and the floor.
- Two browsers signed in to a local copy of the lobby (2026-12-16): one player bought a flat and stood in it; the other toured the same unit and saw the bed, the lamp and the boxes in place of the staging, then all 17 pieces appear when the holder furnished it as the open house.
- In the game: a flat furnished as the open house said it was comfortable; with comfort 8 of 9 health went from 40 to 48.5 in five seconds at home and stayed at 40 in the street.
- `tests/home-decor.test.js` also covers what the three trades sell, the size each thing is shown and stood at, a tree bought at a florist standing on the floor, and what counts toward comfort.
- In the game (2026-12-16): at a florist on Mulberry Street the list showed the plants, the fiddle-leaf fig turned on the inspection stand, and buying it for $140 put it in storage. At home the fig stood on the floor by the window, a monstera and a snake plant beside the media cabinet, a laptop on the coffee table and a kettle on the kitchen counter, and comfort read 8 of 9 with only a keepsake missing. All 24 models were also looked at side by side outside the game.
- `tests/home-decor.test.js`: which faces of which walls take a hanging; a print, a clock and a shelf hung, raised, refused and slid along the wall; a print taken down to lean again; a mug carried on a wall shelf; hung things saved and read back. `lobby/lobby.test.mjs` passes a hung print to a visitor.
- In the game (2026-12-16): three framed prints in a row above the sofa with a clock and a guitar beside them; on the facing wall a mirror, a wall-mounted television and a trailing pothos; a wall shelf refused where a partition met the wall, and a print refused behind the floor lamp. The seller's photograph was gone from the wall once the floor was the player's.
- `tests/home-decor.test.js`: rays into the room pick the sofa, the books before the table under them and nothing through a partition; a mug in hand goes to the coffee table's top and to the shelf of a bookcase the eye lands on; a print goes on the wall at the height pointed at.
- In the game (2026-12-16), with the mouse in the room view only: the sofa was named when pointed at, picked up with a click and set down a metre and a half along; a mug from storage was set on the coffee table by pointing at its top; a print was hung with its middle at two metres by pointing at the wall there, and named again when pointed at. A click in the room no longer captured the mouse for looking round.
- Not checked: the designer with a gamepad or on a phone-sized screen.
