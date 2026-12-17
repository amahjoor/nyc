# The wanted system: GTA 6 studied, and what this game does

Written 17 December 2026. The aim is a star system that works the way GTA 6's does: nothing is known to the police unless it is reported, a crime brings a level of its own, the look of the stars says where a pursuit stands, and getting away means changing what the police know and not waiting out a timer.

The rules are in [`dist/wanted.js`](../dist/wanted.js). The police that act on them are in `dist/police.js`.

## Progress

### Done

- [x] Six stars, with GTA-style levels in place of heat that added up
- [x] The look of the stars: reported, suspect unknown, searching, in pursuit, sight lost, heat
- [x] What the police know the player by, shown under the stars: vehicle, outfit, look, weapon
- [x] Heat: once a search is given up the area stays hot; a patrol there that sees the player as described starts the pursuit again, and so does any new crime there
- [x] Six stars cannot be shaken off
- [x] Four stars that go on with officers down become five
- [x] An officer can be talked down at one star with the gun put away ([Turning to somebody](social-focus.md))

### Left

- [ ] Give up: a surrender the player can choose
- [ ] Tasers and a restraint at two stars, in place of gunfire
- [ ] The hot area drawn on the map, and the investigation area in blue
- [ ] Cameras in shops as a way of being known, and footage that can be destroyed
- [ ] A stolen car's tracker reporting itself
- [ ] A mask
- [ ] Units of their own at five and six stars. Today a tactical unit joins at four, and five and six only add patrol cars (eight, then ten)
- [ ] A criminal profile that lasts the whole game and changes how the police treat the player
- [ ] Other players as accomplices online

### Checked

- `tests/police.test.js`: 54 tests, among them the ladder star by star, the star states in order, heat ending, heat brought back by a patrol that knows the clothes and by a new crime, six stars not ending, and four becoming five.
- Not checked: a real pursuit played start to finish in a browser under the new rules.

## Why four stars came so quickly

Before this change each crime added to a running total and any part of a star counted as a whole one. One shot heard (1.0) and one death (1.5) made 2.5, shown as **three stars**. One officer down added two more: **four stars** from a single shooting. In GTA V the same thing is one star when a witness calls it in, two if the police see it, and three once an officer is hurt.

## How GTA 6 does it

### Reporting

Nothing is reported unless a person or a device reports it. Police respond when an officer sees a crime, a witness calls it in, or an alarm, a camera or a stolen car's tracker goes off. Leave before the police arrive and they investigate the scene without looking for you.

### Six stars, and what their look means

The stars change look to say where things stand. The names are the game's own Help menu, as recorded by guides.

| Look | Name | Meaning |
| --- | --- | --- |
| Outlined | Suspect Unknown | A crime was reported and the police are coming, but they do not know who did it |
| Grey | (searching) | They have a description and are looking for you |
| Solid white | In Pursuit | They can see you and know who you are |
| Flashing white | Visual Lost | They lost sight of you and are searching where you were last seen |
| Red | Heat | The chase is over, but the area is hot: be seen there as described, or commit a crime there, and the wanted level comes straight back |

On the map an investigation is a blue area and a pursuit a red one. Hot areas are tinted red and clear with time.

### What the police know

Red icons under the stars are a checklist of what the police know. Each is cleared separately.

| Icon | Cleared by |
| --- | --- |
| Face | Accessories, a mask, a haircut |
| Outfit | Changing clothes, for instance from the car's trunk |
| Vehicle | A respray or another car; it goes as soon as you step out |
| Weapon | Holstering; a long gun must be dropped or stowed |
| Partner | Splitting up |
| Camera footage | Destroying the recording on site; cloud footage cannot be destroyed |

### Star by star

Sources agree on the shape and differ on details. Rockstar has not published a table.

| Stars | What brings it | Response |
| --- | --- | --- |
| 1 | A basic crime that is reported | One patrol car with two officers. With the gun away you can talk the officer down |
| 2 | Violence, resisting | More cars. Tasers, and officers who try to restrain you, not kill you |
| 3 | Reported for a stolen police car in one job | A helicopter |
| 4 | A bank vault robbery, at once | Spike strips and dogs are reported at "higher stars" |
| 5 | A military base; stealing an armoured vehicle | Heavier units; a tank |
| 6 | Mass destruction and loss of life | The hot area covers the whole map. It cannot be lost and ends busted or wasted |

Surrender is offered until the player's Criminal Profile reaches Psycho. Being busted or wasted costs the cash in your pocket.

## GTA V, the baseline for thresholds

GTA V documents its thresholds fully, so the numbers here start from it.

| Stars | Examples |
| --- | --- |
| 1 | Hitting or killing a pedestrian, a stolen car, shoplifting, robbing a till, crashing into a police car. Officers try to arrest |
| 2 | Resisting or fleeing arrest, firing a gun in earshot of police, hurting someone in sight of police, punching an officer, a hold-up at gunpoint, five pedestrians hurt while at one star. Police shoot to kill and ram |
| 3 | Hurting or killing an officer, fifteen more pedestrians hurt after two stars. Helicopter, roadblocks, spike strips |
| 4 | Restricted areas, sustained killing of police. Tactical teams |
| 5 | A four-star pursuit that goes on; mass destruction |

## What this game does now

### Levels

A crime sets a level. It does not add to what is there.

| What | Called in | Seen or heard by police |
| --- | --- | --- |
| Red light, fare, reckless driving, a collision, a gun in hand | A warning; enough of them within 16 seconds is one star, and never more | The same |
| Broken glass, theft, pickpocketing, a carjacking | 1 | 1 |
| Assault, running someone down | 1 | 1 |
| Robbery | 1, or 2 at gunpoint | The same |
| Gunfire | 1 | 2 |
| A killing | 1 | 2 |
| Ramming a patrol car | | 1, and 2 from the fourth ram |
| Hitting an officer | | 2, or 3 with a gun |
| An officer down | | 3 |

Repeated violence raises it:

| Count the police know of | Stars |
| --- | --- |
| 5 people hurt or killed | 2 |
| 20 | 3 |
| 40 | 4 |
| 4 officers down | 4 |
| 10 officers down | 5 |
| 20 officers down | 6 |

Running from a one-star stop for eight seconds is two stars, as before. Four stars held for four minutes with an officer down become five.

### States, clues and heat

- The star states follow GTA 6's, with the game's gold for a pursuit.
- The police describe the player when they see them, or when a witness who saw them gets a call through. A clue shows under the stars only while it is still true: step out of the car and VEHICLE goes; change clothes and OUTFIT goes; change hair, hat, glasses or beard and LOOK goes; put the gun away and WEAPON goes.
- When a search is given up the stars turn red. The hot area is 160 metres plus 50 for each star round where the player was last seen, and lasts 75 seconds plus 45 for each star. Inside it a patrol that sees the player with any clue still true starts the pursuit again at the stars it had. Any new crime there does the same.
- Six stars: the search never ends.

### Ours, not GTA 6's

These numbers are choices, since GTA 6's are not published: the victim and officer counts, the size and length of heat, the four minutes at four stars, and the warning window.

## Sources

- [GTA 6 Wanted Levels and Heat system explained (GamesRadar)](https://www.gamesradar.com/games/grand-theft-auto/gta-6-wanted-levels-heat/)
- [How to reach 6 stars in GTA 6 (PC Gamer)](https://www.pcgamer.com/games/grand-theft-auto/gta-6-six-stars/)
- [GTA 6 Wanted System Explained (Beebom)](https://beebom.com/gta-6-wanted-system-explained/)
- [GTA 6 Wanted Level & Heat Guide (GTABase)](https://www.gtabase.com/articles/gta-6/gta-6-wanted-level-explained-police-system-guide)
- [How to Lose the Police in GTA 6 (GTA Playbook)](https://gtaplaybook.com/gta6/guides/losing-the-police/)
- [GTA 6 Wanted Level: How to Lose the Cops Fast (Output Lag)](https://outputlag.com/guides/gta-6-lose-the-cops-wanted-level/)
- [How Does the Wanted Level System Work in GTA 6? (Game Rant)](https://gamerant.com/gta-6-wanted-levels-colors/)
- [GTA 6 Wanted Levels: Six-star system and icons explained (Dexerto)](https://www.dexerto.com/wikis/gta-6/wanted-levels-explained/)
- [Wanted Level in Grand Theft Auto V (GTA Wiki)](https://gta.wiki/wiki/Wanted_Level_in_GTA_V)
- Earlier research on witnesses and police in this repository: [How NPCs work in GTA 6](npc-gta6-research-and-plan.md#witnesses-police-and-aftermath)
