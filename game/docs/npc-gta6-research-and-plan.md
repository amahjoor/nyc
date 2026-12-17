# How NPCs work in GTA 6, and what this game takes from it

Researched 14 December 2026. Progress last updated 15 December 2026.

This file is the local copy of the [Claude doc of the same name](https://claude.ai/artifact/RDTo7C4nPVxeYitqoFF6dQ). Keep the two in step when either changes. The [six research files](../../research_notes/What%20makes%20GTA%206%20NPCs%20lifelike/) include the sources and a confidence label for each claim.

## Progress

### Done

Everything here is on `main`. The item numbers are those of the work plan further down.

| Plan item | What changed in the game | Commit |
| --- | --- | --- |
| 1 | A pistol that is out and pointed at nothing gets looks and room. People walk off, carry on with an eye on it, watch from a distance or, rarely, say to put it away. Nobody runs until it is raised | `b00ac15` |
| 2 | An aimed gun gets different answers from different people: hands up, down on their knees, rooted to the spot, crouching, running, and a rare grab that knocks the pistol down | `e9373bd` |
| 3 | The witness who phones the police is a person on the street. They get clear, stop and talk with a phone at their ear. The report lands when they finish, and a blow or an aimed gun stops it | `fc74a7d` |
| 4 | Under fire, people near a standing car get down behind the far side of it | `bcabb88` |
| 5 | A round that passes close to somebody puts them on the ground where they are | `5ec36ca` |
| 6 | The reticle goes yellow for a hit that puts somebody down without killing them | `5ec36ca` |
| 7 | The people who live on a block remember being crowded, threatened, struck or shot. At a later meeting they know the player on sight: a look, a word, and they go the other way, or come over to settle it | `03755db5` |
| 8 | Somebody stood in their face, stared at or followed gives a look, then asks what is wanted, then leaves or tells the player to back up | `3c6d78ea` |
| 9, in part | In a shop, the timid get down and stay down while the gun is between them and the door, and the rest go round it and out | `9f404b6a` |
| 10 | A driver with a gun pointed at them drives for it with their head down, sits with both hands up, or gets out and runs | `074f94a` |
| 10 | A driver the player runs into sounds the horn. One in four pulls up and gets out to have it out, then walks back to the car and drives on. Thrown out of their own car, the same drivers get up and come after the player | `57cc01f4` |
| not on the plan | Two people walking together take fright together, do the same thing about it and run on one line. If one is shot, the other gets down beside them and stays | `3c6d78ea` |

Reported while playing on 15 December, and fixed the same day:

| What was wrong | What happens now | Commit |
| --- | --- | --- |
| A driver who was shot appeared dead on the street beside the car | They stay in the seat: slumped over the wheel with the horn going, or back against the door, and the car rolls on. Hurt and alive they crawl out after some seconds. Hit in an arm they drive for it. Pulling the door of such a car drags the body out | `be73d0c` |
| Somebody shot while crouched, kneeling or sitting stood up first and then fell | They go over from where they are. A wound that would leave them standing tips them over, and they get up and run | `be73d0c` |
| A driver ducking behind the wheel under fire threw an error every frame in the real renderer (a missing axis constant from the day before) | Fixed. It was found by looking at the game in a real browser, which the tests cannot do | `be73d0c` |
| People appeared out of thin air, most of all after turning round | People within 45 m have their figure built and kept even when out of the picture. In a busy street, people within 25 m who were not drawn yet fell from about 1 in 20 to under 1 in 100 | `7a0bf82` |
| Everybody a car bore down on did the same startled gesture | It depends on the person and the moment: a step aside with eyes on the car, a start only when taken by surprise, backing off palms-out from a creeping car, a dive from a fast one, and a few who freeze. Some shout after it | `37e52a7` |

Added 17 December: the player turns to somebody with the focus button and is offered Greet and Taunt, or Defuse and Provoke, in the corner of the screen, as in GTA 6. It works on officers too. See [Turning to somebody](social-focus.md).

The day before the research, 14 December, the same part of the game got its foundations:

| What changed in the game | Commit |
| --- | --- |
| People take fright one at a time and never run towards a gun | `37523b2` |
| A wound depends on the part of the body the round met | `6c8c70b` |
| Passers-by stop for the wounded, some help and some film; fighters give up | `fb47146` |
| Drivers stop short of gunfire, get down behind the wheel, or get clear | `75d63c8` |
| People keep their heads down running from shots | `3ee275e` |
| A scuffle nearby does not turn a runner back towards the gun | `3d63a77` |
| Nobody inside a shop runs at a gun in the doorway | `1a51880` |

### To do

- [ ] Shelter inside a shop under fire. Left over from item 4: shop interiors admit one scripted visitor at a time, so the shops need work first.
- [ ] 9. The rest of the hold-ups: clerks who differ (hide, refuse, reach for something). Customers who get down are done.
- [ ] 10, left over: a driver who pulls the player back out of a car they have just taken, and passengers.
- [ ] What residents hold against the player is kept for the session only. It should be saved with the game.
- [ ] Somebody killed in a seat should slump in it. For now they tip out of it, which is better than standing up but not right for a bench or a restaurant chair.
- [ ] People whose figure is not built yet are still invisible for a moment after fast travel. A stand-in figure would hide that but make them change appearance, so it was left.
- [ ] 11. An ambulance for the wounded.
- [ ] 12. A bed of screams and shouts under fire. Blocked: the game has spoken voices and no scream recordings, and synthetic screams would sound worse than none.
- [ ] Armed civilians who draw or stand off. GTA 6 has them, and they are not on the plan yet.

### Checked, and not yet checked

- Tests: `street-threat` (24 tests), `motorists` (13), `register` (19), `street-aftermath`, `street-wounds`, `police`, `people`, `crowd`, `pedestrian-glance` and `npc-voices` pass.
- Integration: all 97 tests passed on 15 December, across three runs. The file stops early when run whole, on untouched `main` too, so the last 22 are run by name.
- Headless street scenes: in the gun, aim and gunfire scenes nobody closes on the gunman at a run.
- Real browser, 15 December (headless Chromium with the GPU, Times Square at 13:00): hands up, kneeling, rooted to the spot, objecting, crouching, filming with the phone upright, the phone at the ear, and the wounded lying and dragging all looked right on the real figures.
- Real browser, later on 15 December: drivers slumped over the wheel and back in the seat, a driver with both hands up, and a crouched person shot in the head and in the arm, frame by frame. The same pedestrian was photographed from 46 m down to 4 m and looked the same at every distance.
- Real browser, end of 15 December: a twenty-second run of the newer behaviours (personal space, memory, companions, road rage, drivers at gunpoint) with gunfire in a busy street threw no errors.
- Not yet seen in a real browser: how a whole street moves round a lowered gun over time, cover behind cars, a dive out of a car's way, the hand held on a wounded arm while running, and the personal-space and road-rage behaviours as a player would meet them.

### Where the code is

| Part | File |
| --- | --- |
| What a person notices, how fast, and what they decide | `dist/street-threat.js` |
| Carrying a decision out: flight, cover, calls, pinning | the Fright section of `dist/crowd.js` |
| What a round does by body part | `dist/street-wounds.js`, `dist/wound-pose.js` |
| Police calls | `dist/police.js` (`offence`, `_answer`) |
| Phone poses | `dist/street-phone.js` |
| Head turns towards a gun | `dist/pedestrian-glance.js` |
| Spoken lines | `dist/street-reactions.js` |
| Tests | `tests/street-threat.test.js`, `tests/street-aftermath.test.js`, `tests/street-wounds.test.js`, `tests/police.test.js` |

## Summary

GTA 6's people feel human because every reaction is graded, individual and followed through. No AI breakthrough is involved.

1. **Threat is a ladder.** A hidden gun draws nothing, a gun in hand draws unease, an aimed gun draws fear, and a shot draws panic.
2. **One cause, many answers.** The same aimed gun makes one person run, another get on the ground, another phone the police and another grab for it. Temperament, place, role and history decide.
3. **Small comes before big.** A look, a step back and walking off are the reactions reviewers praise most.
4. **Nothing is magic.** A crime counts only if somebody sees it and calls it in, and police act on the facts they hold.
5. **Hits have outcomes.** A limb hit takes a person out of the fight without killing them, and the game shows which outcome happened.
6. **Things follow through.** An ambulance comes, the robbed shop stays shut, and the man you beat remembers.

Rockstar builds this from authored content at huge scale and conventional systems. Its own phrase is "design before intelligence".

The structure transfers to our game and the volume does not. The work plan lists what our game takes from it, item by item, with what is built so far.

## A weapon in view

People react as soon as a weapon is visible in your hand. In GTA V they reacted only once you aimed at them ([Dexerto, 7 Sep 2026](https://www.dexerto.com/gta/rockstar-boss-explains-gta-6-gun-change-that-will-get-you-in-more-trouble-than-before-3406367/)).

The response is graded by how threatening you look. It is not one armed-or-unarmed switch.

| What the player shows | Bystanders | Police |
| --- | --- | --- |
| Two handguns, concealed | No reaction | No reaction |
| Long gun slung on the back | Noticed and sometimes remarked on, no panic | Tolerated |
| Gun in hand, lowered | Look, step back, walk off; a few challenge you or phone it in | May warn you with no wanted level |
| Long gun held ready in both hands | Crowds edge away or scatter | Escalates |
| Aimed at a person | Depends on the person (list below) | At one star, officers close in with weapons aimed and do not yet arrest |

Sources for the ladder: Rockstar North's Rob Nelson on the carrying rules ([GamingBolt, 7 Sep 2026](https://gamingbolt.com/gta-6-lets-you-carry-2-concealed-handguns-and-2-long-guns-with-npcs-reacting-accordingly)), press summaries ([GAMES.GG, 7 Sep 2026](https://games.gg/news/gta-6-npc-gun-reactions-explained/), [Player.One, 8 Sep 2026](https://www.player.one/gta-6s-new-realism-sparks-debate-over-whether-rockstar-has-gone-too-far-164076)) and a post-launch guide ([AllThings.How, 12 Dec 2026](https://www.allthings.how/gta-6-how-to-lose-the-cops-wanted-level/)).

### The default is quiet unease

The moment people single out as lifelike is a small one. In Rockstar's own gameplay film, two bystanders watch an armed character walk up to a shop. They do not scream, run or phone anyone: they look, then leave ([Aftermath, 28 Aug 2026](https://aftermath.site/podcasts/aftermath-hours-podcast-gta-6-realistic-violence.md)).

Hands-on previews say the same of a lowered gun. Walking past a group with one still makes them move away ([GTA6 VCity](https://gta6vcity.com/en/articles/gta6-npc/)).

### The same aimed gun gets different answers

What a person does when aimed at cannot be predicted, which gives intimidation real risk. Documented responses:

- Run. Most civilians are unarmed and most flee ([Beebom, 28 Oct 2026](https://beebom.com/npcs-carry-weapons-in-gta-6/)).
- Get on the ground or raise their hands. Most store clerks comply when threatened ([Complex, 25 Nov 2026](https://www.complex.com/pop-culture/a/kevin-wong/gta-vi-details)), and a review screenshot shows bank staff and a customer with hands up ([The Loadout, 23 Nov 2026](https://theloadout.com/gta-6-review)).
- Phone the police, sometimes before any crime, if you walk into a shop with a gun showing ([Kotaku, 28 Aug 2026](https://kotaku.com/gta-6-will-give-you-a-new-way-to-avoid-killing-cops-and-civilians-2000729112)).
- Grab for the weapon or try to disarm you ([Insider Gaming, 8 Sep 2026](https://insider-gaming.com/new-gta-6-npc-details-revealed/)).
- Square up, draw their own gun or hold a standoff ([Complex](https://www.complex.com/pop-culture/a/kevin-wong/gta-vi-details), [GamesBeat, 3 Dec 2026](https://gamesbeat.com/rockstars-rob-nelson-explains-how-gta-vi-became-a-living-world/)).
- Give up. A bank guard aimed back, then handed over his weapon instead of starting a firefight ([GamesBeat](https://gamesbeat.com/rockstars-rob-nelson-explains-how-gta-vi-became-a-living-world/)).

Five things decide between these, according to Edge's interview: temperament, aggression, location, what the person has witnessed, and how the player has treated them ([Insider Gaming, 29 Oct 2026](https://insider-gaming.com/gta-6-npcs-have-different-personality-traits-reactions/)). Role counts too: the Threaten prompt appears on a clerk and not on a customer ([GTA6Land](https://gta6land.com/en/features/non-lethal-options)). Digital Foundry reports that people in the countryside are more aggressive and better armed when a weapon comes out ([Game Overdrive summary, 18 Nov 2026](https://gameoverdrive.com.br/digital-foundry-destaca-policia-npcs-carros-realistas-gta-6-veja-analise-completa/)).

### What the player can do back

- Greet or antagonise anyone with the left trigger.
- Defuse a situation on foot with one button. It is not offered from a vehicle ([Dexerto, 9 Dec 2026](https://www.dexerto.com/gta/rockstar-explains-why-gta-6-npcs-call-police-so-quickly-to-report-your-crimes-3435172/)).
- At close range, disarm someone holding a gun, or swat the phone away from someone calling the police ([Complex](https://www.complex.com/pop-culture/a/kevin-wong/gta-vi-details)).

### Not documented

No source gives reaction delays, distances, sight rules or time-of-day effects. Pleading lines and bystanders filming an armed player are also unrecorded.

## Gunfire

Shots in a crowd cause a loud stampede toward streets and buildings. People who cannot get away crouch behind the nearest solid thing.

- **On the beach.** One reviewer fired two shots into the air. The music cut to an uneasy motif, people screamed and cursed, and dozens ran off the beach toward streets and buildings ([Spider's Web, 18 Nov 2026](https://spidersweb.pl/2026/11/gta-6-oceny-opinia-plaza-wolnosc.html)).
- **Into shops.** Pedestrians hide in shops during shootouts, according to Digital Foundry ([Shazoo summary, 18 Nov 2026](https://shazoo.ru/2026/11/18/194300/digital-foundry-razobrala-gta-6-1440p-30-fps-i-vozmozno-lucsaia-trassirovka-lucei-v-igrax)).
- **Behind cover.** Civilians who cannot escape safely crouch behind police cars, walls or benches ([IBTimes UK, 9 Sep 2026](https://www.ibtimes.co.uk/gta-6-revolutionary-police-system-crime-evasion-1818769)).
- **Holding on.** In Rockstar's gameplay film, people being fired on grab hold of each other ([Aftermath](https://aftermath.site/podcasts/aftermath-hours-podcast-gta-6-realistic-violence.md)).
- **Near misses.** Firing close to someone, not at them, startles them and pins them in cover. Rockstar built this so players can escape without killing ([GAMES.GG, 2 Dec 2026](https://games.gg/news/gta-6-nonlethal-combat/), [Kotaku, 28 Aug 2026](https://kotaku.com/gta-6-will-give-you-a-new-way-to-avoid-killing-cops-and-civilians-2000729112)).
- **Police.** They arrive quickly after public gunfire, helped by cameras and by people reporting where you are ([Kotaku review, 18 Nov 2026](https://kotaku.com/grand-theft-auto-6-the-kotaku-review-2000757842)).

Two design points follow. Flight has destinations (streets, buildings, shop interiors) and a fallback (crouch where you are when escape is unsafe). Sound carries much of the fear: the one first-hand account names the change of music before anything it saw.

### Not documented

How panic reaches people who never saw the shooter, what drivers do under fire, whether people flinch at single shots, and how long a crowd takes to settle or come back.

## Getting hurt

Where a round lands decides what happens to the person. A hit to a limb or joint usually takes them out of the fight without killing them.

| Where the round lands | What is reported |
| --- | --- |
| Arm | Falls back for a moment, which buys the player time ([Kotaku review](https://kotaku.com/grand-theft-auto-6-the-kotaku-review-2000757842)) |
| Hand or weapon | A well-timed shot knocks the weapon out of the hand ([GTA6Land](https://gta6land.com/en/features/non-lethal-options)) |
| Leg | Falls and stops fighting ([Tpose Gaming](https://tposegaming.com/gta-6-injuries/)) |
| Kneecap or elbow | Removed from the fight; can work as a quiet takedown ([TechRadar review](https://www.techradar.com/gaming/gta-6-review)) |
| Chest, some hits | Falls and stops fighting without dying ([Tpose Gaming](https://tposegaming.com/gta-6-injuries/)) |
| Anywhere | Clutches the place that was hit; may limp or drop the weapon instead of playing a standard death ([Digital Foundry via Shazoo](https://shazoo.ru/2026/11/18/194300/digital-foundry-razobrala-gta-6-1440p-30-fps-i-vozmozno-lucsaia-trassirovka-lucei-v-igrax)) |

The game tells the player which outcome they got. Hit markers are white (can keep fighting), yellow (incapacitated) or red (killed) ([GAMES.GG, 2 Dec 2026](https://games.gg/news/gta-6-nonlethal-combat/)). The slow-time aiming mode paints the body yellow where a hit is non-lethal and red where it is lethal ([GTA6Land](https://gta6land.com/en/features/non-lethal-options)).

Incapacitated is a state of its own, with consequences:

- The wounded fall and no longer engage. The player can still kill them ([VGC review](https://www.videogameschronicle.com/review/grand-theft-auto-6/)).
- Shooting an incapacitated person counts as an unnecessary kill against the player's Criminal Profile ([GamesFuze](https://gamesfuze.com/guides/gta-6-combat-fighting-guide/)).
- Someone knocked out in water can drown ([GAMES.GG](https://games.gg/news/gta-6-nonlethal-combat/)).
- Others who find a downed body become suspicious and search the area ([GamesFuze](https://gamesfuze.com/guides/gta-6-combat-fighting-guide/)).
- One reviewer aiming for knees and elbows logged 461 incapacitations against 321 kills ([GameMapa](https://gamemapa.com/en/gta-6/guides/gta-6-non-lethal-combat-guide/)).

### Weak spots and gaps

- Viral clips show people who take chest and head shots and keep charging. Players call them Terminators ([ShiftDelete, 22 Nov 2026](https://shiftdelete.net/en/gta-6-npcs-fight-back-viral-clips)). The wounded state is not applied consistently.
- Nothing readable documents crawling, dragging, bleeding out, falling toward the wounded side, or wounded people crying out or pleading.
- Limping and wound-clutching rest on one summary of Digital Foundry plus one small outlet.
- No reviewer discusses ragdoll physics, and Rockstar has not said whether Euphoria-style physics is still used.
- It is not stated whether civilians get the same reactions as enemies and police, or how long a wounded person stays down.

## Witnesses, police and aftermath

Nothing is reported unless a person or a device reports it. Rockstar North's Rob Nelson puts it as: somebody has to see it, and somebody has to call it in ([GamesBeat, 3 Dec 2026](https://gamesbeat.com/rockstars-rob-nelson-explains-how-gta-vi-became-a-living-world/)). The team did not want a "magic wanted level" and carried the witness system over from Red Dead Redemption 2.

How a crime becomes a police response:

1. The crime is seen by a witness, or caught by a shop or bank alarm, a CCTV camera or a stolen car's tracker ([KeenGamer, 5 Dec 2026](https://www.keengamer.com/articles/guides/gta-6-police-guide-agencies-capri-cops-and-robbery-escapes/)).
2. The witness phones it in and describes how the player looks ([autoevolution, 20 Nov 2026](https://www.autoevolution.com/news/gta-6-review-the-beautiful-depraved-life-278708.html)). On foot the player can stop the call by aiming, defusing or swatting the phone away.
3. Police learn separate facts, each with its own icon: CCTV footage, outfit, physical description, vehicle, and being seen as a couple ([IBTimes UK, 9 Sep 2026](https://www.ibtimes.co.uk/gta-6-revolutionary-police-system-crime-evasion-1818769)).
4. Officers set out from real stations and patrols, so arrival times differ ([Digital Foundry via Game Overdrive](https://gameoverdrive.com.br/digital-foundry-destaca-policia-npcs-carros-realistas-gta-6-veja-analise-completa/)).
5. The first cars look the scene over. They need line of sight to identify the player before a pursuit starts ([GTA 6 Everything](https://www.gta6everything.com/npc-ai)).
6. At one or two stars they try non-lethal takedowns unless the player fights back ([KeenGamer](https://www.keengamer.com/articles/guides/gta-6-police-guide-agencies-capri-cops-and-robbery-escapes/)).
7. If there is a body, officers check it and call an ambulance, sometimes before searching for the player ([Game Overdrive](https://gameoverdrive.com.br/digital-foundry-destaca-policia-npcs-carros-realistas-gta-6-veja-analise-completa/)).
8. They keep searching after the chase looks finished, and remember face, outfit, car and partner. A patrol that spots a match restarts the pursuit ([KeenGamer](https://www.keengamer.com/articles/guides/gta-6-police-guide-agencies-capri-cops-and-robbery-escapes/)).

Escaping therefore means changing facts (clothes, car, company), not waiting out a timer.

Consequences last at three scales:

| Scale | What persists |
| --- | --- |
| Minutes | Heat around the last known position, officers lingering, a perimeter round a robbed shop ([AllThings.How](https://www.allthings.how/gta-6-how-to-lose-the-cops-wanted-level/)) |
| Days | A robbed shop stays closed for a while ([MeowDB](https://meowdb.com/gta6/stick-ups)). A bar patron the writer had beaten up picked a fight with him later at a different bar ([Complex](https://www.complex.com/pop-culture/a/kevin-wong/gta-vi-details)) |
| The whole playthrough | The Criminal Profile runs Professional, Hardened, Violent, then Psychotic or Irredeemable, where police stop offering surrender ([GamesBeat](https://gamesbeat.com/rockstars-rob-nelson-explains-how-gta-vi-became-a-living-world/)). A violent history brings a heavier response to a minor crime ([autoevolution](https://www.autoevolution.com/news/gta-6-review-the-beautiful-depraved-life-278708.html)) |

### Not documented

- Bystanders gathering round a casualty, helping or filming: no evidence either way.
- Paramedics, beyond "an ambulance treats the victim" and one player's sighting of a stretcher being loaded.
- Durations: how long heat lasts, how long a shop stays shut, how long a street takes to look normal again.
- How long an ordinary pedestrian remembers the player.

## Robberies and hold-ups

A hold-up is a sustained act of control. The clerk behaves while the gun stays on him, so the player has to split attention between the till, the room and the door.

- You aim at staff and press Threaten. The in-game help says to keep the gun on them so they do not "pull anything" ([MeowDB](https://meowdb.com/gta6/stick-ups)).
- You hold the clerk at gunpoint until the register is empty and wait for the money to reach the counter. Your partner watches the room ([Nerds Chalk, 24 Nov 2026](https://nerdschalk.com/rob-thrift-store-gta-6/)).
- Alarms and cameras are physical objects. An alarm panel in a back room can be disabled, and locally stored CCTV can be destroyed ([GamesFuze, 20 Nov 2026](https://gamesfuze.com/guides/gta-6-best-and-safest-way-to-rob-stores/)).
- A witness outside can report you, so it pays to look before going in.

Clerks differ, and that is what reviewers remember:

| What the clerk does | Source |
| --- | --- |
| Gets on the ground and hands over the cash (most of them) | [Complex](https://www.complex.com/pop-culture/a/kevin-wong/gta-vi-details) |
| Hides at the back of the shop and has to be found and walked to the till | [Nerds Chalk](https://nerdschalk.com/force-clerk-to-cash-register-gta-6/) |
| Reaches for a weapon, or pulls a shotgun from under the counter | [Nerds Chalk](https://nerdschalk.com/how-to-rob-convenience-store-gta-6/), [GTA 6 Everything](https://www.gta6everything.com/npc-ai) |
| Grabs for the player's gun when the player gets close | [GamesFuze](https://gamesfuze.com/guides/gta-6-best-and-safest-way-to-rob-stores/) |
| Asks to hold the player's gun | [Complex](https://www.complex.com/pop-culture/a/kevin-wong/gta-vi-details) |
| Reveals a safe in the back room under threat | [Insider Gaming, 8 Sep 2026](https://insider-gaming.com/new-gta-6-npc-details-revealed/) |

Customers are witnesses who may leave, phone or step in. In Rockstar's gameplay film, civilians lie face down between the display cases and one grabs for the gun ([AllThings.How, 30 Aug 2026](https://allthings.how/gta-6-robberies-how-store-diner-and-jewelry-heists-work/)).

Other criminals share the space. An armed robber already in a shop told one reviewer to mind his own business and leave ([Kotaku review](https://kotaku.com/grand-theft-auto-6-the-kotaku-review-2000757842)). In a preview session a woman pushed past and robbed the shop first, and the cashier met the second hold-up with "Another one?" ([GTA BOOM, 2 Sep 2026](https://www.gtaboom.com/creators-detail-next-level-random-gta-6-events-that-surprsied-even-the-developers-e8e9)). People also mug the player at cash machines at night ([Complex](https://www.complex.com/pop-culture/a/kevin-wong/gta-vi-details)).

A former bank robber's criticism is worth keeping: victims in the game talk back too much. Most real people are too scared to say anything ([Dexerto, 2 Dec 2026](https://www.dexerto.com/gta/ex-bank-robber-who-spent-20-years-in-prison-points-out-what-gta-6-gets-wrong-about-heists-3433351/)).

## Short of violence

People notice the player long before any crime. Staring, lingering, following or standing too close earns a look, a challenge, avoidance or a fight, depending on the person.

| What the player does | What people do | Source |
| --- | --- | --- |
| Stands close to a group talking | One of them notices and asks "Can I help you?"; the group moves out of earshot or turns hostile | [GamesBeat](https://gamesbeat.com/rockstars-rob-nelson-explains-how-gta-vi-became-a-living-world/) |
| Stares | Some demand a fight; a dog walker squares up and unclips his dog | [Creative Bloq review](https://www.creativebloq.com/reviews/gta-6-review-holy-sh-t-its-good), [PC Gamer on Edge](https://pcgamer.com/games/grand-theft-auto/gta-6s-npcs-have-about-600-000-animations-as-well-as-personality-traits-that-take-demographic-and-professional-variables-into-account) |
| Follows someone | They notice and confront; one pushed the follower, then changed his route | [TechSpot](https://www.techspot.com/news/113647-gta-6-80-hour-story-3x-bigger-map.html), [GTAlytics](https://gtalytics.gg/posts/gta-6-npc-routines-vice-city-lives-gossip-reactions) |
| Walks past a driveway or through a yard | Questioned, then punched; residents object | [Shacknews review](https://www.shacknews.com/article/151380/gta-6-review-score), [Kotaku review](https://kotaku.com/grand-theft-auto-6-the-kotaku-review-2000757842) |
| Scrapes or bumps a car | The driver shouts, chases, rams back, gets out to fight or phones the police | [TechRadar review](https://www.techradar.com/gaming/gta-6-review), [The Tab](https://thetab.com/2026/12/07/rockstar-reveals-why-the-npcs-are-so-angry-and-aggressive-in-gta-6-as-players-complain) |
| Taunts someone from a car | Some try to pull the player out; others calm down and leave | [Shacknews guide](https://www.shacknews.com/article/151644/how-yell-at-npcs-gta6) |

The steps run in order: ignore, glance, verbal challenge, move away, confront, escalate. Which step a person starts on, and how far they go, differs by personality. That stops a crowd from reacting in unison.

Distance also gates content. A conversation can only be heard from a distance at which the player is tolerated, so overhearing a whole exchange takes restraint.

### The player's verbs

The left trigger offers greet, taunt, defuse and provoke, plus prompts that fit the moment ([WCCFTech review](https://wccftech.com/review/grand-theft-auto-vi-review/)). Defusing can fail if the person is riled enough. The idea came from Red Dead Redemption 2, where the aim button could greet or antagonise instead of aiming.

### People act first

Every one of the game's people can approach the player unprompted, according to Rockstar ([Insider Gaming, 3 Dec 2026](https://insider-gaming.com/gta-6-npc-depth-rockstar-confirms/)). Reported examples: a drunk woman who follows the player round a bar, a stranger who climbs into the back seat, and a hooded man at a cash machine who waves the player over and tries a robbery.

### Fist fights

- Opponents differ: some attack at once, others flee or surrender ([GamesFuze](https://gamesfuze.com/guides/gta-6-combat-fighting-guide/)). A provoked person may square up or pull a gun.
- People start fights with the player, and with each other after a crash.
- A brawl can pull in other people, and a dog defends its owner ([Complex](https://www.complex.com/pop-culture/a/kevin-wong/gta-vi-details)).
- Hats and glasses get knocked off and stay on the ground. A crowd gasped and commented when one man's glasses were slapped off ([VICE review](https://www.vice.com/en/article/gta-6-review/)).
- A grudge can last: one beaten bar patron started a rematch later at a different bar.

### After the moment

People keep talking after an interaction ends. Rockstar added post-interaction dialogue so that nobody seems to switch off ([VICE review](https://www.vice.com/en/article/gta-6-review/)).

### Tempers are tuned hot on purpose

Rockstar wanted a comic version of a world where everyone is quick to anger ([GamesBeat](https://gamesbeat.com/rockstars-rob-nelson-explains-how-gta-vi-became-a-living-world/)). Players complain that it goes too far: trivial contact brings rage or a police call ([The Tab](https://thetab.com/2026/12/07/rockstar-reveals-why-the-npcs-are-so-angry-and-aggressive-in-gta-6-as-players-complain)).

### Not documented

Crowds gathering to watch, cheer, film or break up a fight; begging or giving up mid-fight; how a knocked-down person gets up; reactions to odd clothing; and lasting memory in ordinary pedestrians.

## Street life

The streets feel alive through casting and authored events, not full simulation. Ambient people are spawned around the player, dressed and voiced for the district, and surrounded by scenes already in progress.

### Who is on the street

- **Density.** One reviewer counted over 100 distinct, moving people at a tram station ([Kotaku review](https://kotaku.com/grand-theft-auto-6-the-kotaku-review-2000757842)). Reviewers report no visible clones.
- **Clothing does much of the work.** Rockstar reportedly says every person is unique "not necessarily by look but by the way it's dressed" ([autoevolution](https://www.autoevolution.com/news/gta-6-review-the-beautiful-depraved-life-278708.html)).
- **District.** Suits in the corporate zone, work clothes in the industrial area, sportswear near gyms. Accents and manner change with the region.
- **Hour.** Clubs are quiet by day and fill at dusk. Shops are empty except for staff at 3 am.
- **Groups.** Joggers, dog walkers and couples hand in hand move and react as units ([VICE review](https://www.vice.com/en/article/gta-6-review/)).

### Routines are lighter than they look

Buses and trains run to timetables with passengers. Ordinary pedestrians do not hold full daily schedules, and nobody has shown them persisting once the player leaves ([GamesFuze](https://gamesfuze.com/guides/do-gta-6-npcs-live-their-own-lives/)). The 30 November patch fixed "ambient NPCs spawning in front of the player", which confirms they are spawned nearby ([Shacknews patch notes](https://shacknews.com/article/151506/gta-6-title-update-patch-notes-11-30-26)).

### Things are already happening

Reviewers keep describing scenes they arrived at part-way through:

- arguments and gossip on doorsteps and in bars
- police pulling drivers over, and crashes with officers taking statements while paramedics load a patient ([Gfinity](https://www.gfinityesports.com/article/gta-6-review-worth-every-second-of-the-13-year-wait))
- road rage between two drivers
- a shop or bank already being held up by someone else
- teenagers dropping rocks from a bridge, streamers filming stunts, protesters blocking traffic

Most of these are authored. Rockstar layers "hundreds of bespoke one-off events" over the ambient base ([Creative Bloq, 21 Nov 2026](https://creativebloq.com/news/gta-6s-npcs-are-built-to-the-same-visual-standard-as-jason-and-lucia)), and different reviewers met the same scenes. They read as unscripted for three reasons: nothing is marked on the map, the scene runs whether or not the player stops, and each has several ways out (help, rob, ignore, be robbed).

### Follow-through

The sense of ongoing lives comes from what happens after the player's part is over:

- An ambulance arrives for a crash victim, who tells the paramedics all about it ([WCCFTech review](https://wccftech.com/review/grand-theft-auto-vi-review/)).
- Events turn up later in the in-game news, social feed and radio.
- Something heard on the radio pays off as a chance encounter 40 hours later ([GamesRadar review](https://www.gamesradar.com/games/grand-theft-auto/gta-6-review/)).

### Small human details

- People stumble, make mistakes and react a beat late.
- An unfit officer gives up a foot chase, bent over and out of breath ([Insider Gaming, 8 Sep 2026](https://insider-gaming.com/new-gta-6-npc-details-revealed/)).
- Props are everywhere: phones, cigarettes, drinks, leashes.
- A look comes before a reaction: bystanders give a suspicious glance, a man squares up before he acts.

### How Rockstar describes the method

Nelson calls it "design before intelligence": an illusion of intelligence built by designers, writers and animators together, not by AI programmers alone ([GamesBeat](https://gamesbeat.com/rockstars-rob-nelson-explains-how-gta-vi-became-a-living-world/)). The team watched how real groups react when a stranger approaches.

### Not documented

Who looks at the player, for how long and from how far; idle fidgets; reactions to rain or heat in the shipped game; children; and anything a pedestrian remembers after the player leaves.

## Drivers and traffic

Traffic is heavier and roads are narrower than in GTA V, and drivers are fallible. They obey signals, but they also run lights, stall, break down and lose their temper.

- **Ordinary driving.** Drivers obey signals, brake hard for someone on a crossing, sometimes stop in the road, and clog up like real traffic ([GamesBeat](https://gamesbeat.com/rockstars-rob-nelson-explains-how-gta-vi-became-a-living-world/)).
- **Road rage.** Drivers curse when passed dangerously and chase after a hit-and-run. Truck drivers get out to fight ([autoevolution](https://www.autoevolution.com/news/gta-6-review-the-beautiful-depraved-life-278708.html)). One driver chased a reviewer and opened fire after a small collision ([GamesRadar review](https://www.gamesradar.com/games/grand-theft-auto/gta-6-review/)).
- **Being carjacked.** Usually the driver runs. Some stay and fight, and an angry driver can pull the player back out ([Nerds Chalk](https://nerdschalk.com/how-to-carjack-vehicle-gta-6/)). A shout is sometimes enough to empty a car; another driver refuses, and another opens fire ([GTA6 VCity](https://gta6vcity.com/en/articles/gta6-npc/)).
- **Among themselves.** Police pull drivers over, drivers crash and argue, and emergency services turn up afterwards ([Gfinity](https://www.gfinityesports.com/article/gta-6-review-worth-every-second-of-the-13-year-wait)).

The slower pace is deliberate. Narrow, busy roads force the player to slow down, and one reviewer credits that for noticing the street life at all ([Kotaku review](https://kotaku.com/grand-theft-auto-6-the-kotaku-review-2000757842)).

### Where drivers are still bots

- A player parked a truck across a four-lane highway for 64 minutes. Drivers honked briefly, then queued without moving, turning round or getting out ([Notebookcheck, 5 Dec 2026](https://www.notebookcheck.net/GTA-6-s-NPC-drivers-stay-suspiciously-chill-as-parked-truck-blocks-a-highway-for-over-an-hour.1468876.0.html)).
- Anger is tied to contact and near misses, not to delay.
- Boat passengers did not react when their boat was rammed, which was logged as a bug.

### Not documented

What drivers do under gunfire, and everyday habits such as indicating, changing lanes, parking and carrying passengers.

## Voices and sound

Ambient speech is treated as a headline system. Rockstar has a dedicated team of pedestrian-dialogue writers, three to four times the lines per person, and a new system for how voices carry through space.

- **Two listening distances.** Speech has to work as snatches of a hundred conversations at a sprint, and hold up when the player stops to listen to one ([GamesRadar, 11 Oct 2026](https://www.gamesradar.com/games/grand-theft-auto/rockstar-has-a-whole-team-of-gta-6-writers-dedicated-to-pedestrian-dialogue-there-are-no-shortcuts-when-it-comes-to-building-a-world-like-this/)).
- **Written after the systems.** The team builds the behaviour first, lists everything a person could need to say, then has writers fill it in by district and type ([GamesBeat](https://gamesbeat.com/rockstars-rob-nelson-explains-how-gta-vi-became-a-living-world/)).
- **More lines per person.** Roughly tripled or quadrupled, which is what makes responses fit the situation ([VICE review](https://www.vice.com/en/article/gta-6-review/)).
- **Shared context.** Passers-by mention what the radio just reported, and bar talk gives away secrets about the world ([Creative Bloq review](https://www.creativebloq.com/reviews/gta-6-review-holy-sh-t-its-good)).
- **Low repetition.** Reviewers report hearing no repeats over 50 to 100 hours ([TechRadar review](https://www.techradar.com/gaming/gta-6-review)).
- **Carrying through space.** Voices are placed in the soundscape by distance, wind, reverb and obstruction. Sound gets louder when a car door opens ([TechRadar, 26 Nov 2026](https://www.techradar.com/gaming/we-built-an-entirely-new-system-for-this-game-to-capture-dialogue-dynamic-range-and-model-how-it-propagates-through-space-gta-6-dev-explains-the-intricacies-of-leonidas-sound-design-that-creates-a-sense-of-deep-immersion)).
- **Crowds speak as a group.** Onlookers gasped and commented together when a man's glasses were slapped off.
- **Fear has a sound.** When shots are fired the music changes and a bed of screams and curses comes in (see Gunfire).

### A criticism to keep in mind

Some timing is too regular. Everyone answers the phone after three rings, and reviewers noticed ([TechRadar review](https://www.techradar.com/gaming/gta-6-review)).

### Not documented

Pain and pleading lines, non-English ambient speech, total line counts, and how many conversations play at once.

## How it is built

The lifelike effect is authored at scale with conventional systems, not generated by AI. Rockstar has published its goals and team structure but no engineering detail, so the hard evidence is patents, the credits and statements to the press.

| Part | What is established | Source |
| --- | --- | --- |
| Animation library | "Well over 600,000" animations, against 300,000 in Red Dead Redemption 2 and 55,000 in GTA V; about 1,000 animation sets for ambient activities | [TechRadar, 28 Aug 2026](https://www.techradar.com/gaming/rockstar-reveals-it-built-a-gta-6-team-that-focused-solely-on-creating-more-realistic-npcs-with-over-600-000-animations-twice-as-many-as-red-dead-redemption-2-had), [Creative Bloq](https://creativebloq.com/news/gta-6s-npcs-are-built-to-the-same-visual-standard-as-jason-and-lucia) |
| Sharing animation across bodies | Animations are refitted to each body as the game runs, so very different sizes share them and still line up in fights and car seats. This is the only patent confirmed as shipped | [US 2025/0095261 A1](https://patents.google.com/patent/US20250095261A1/en), [Rockstar credits](https://www.rockstargames.com/VI/credits) |
| Movement styles | A patent builds movement from small blocks with inheritable styles. Game systems post facts such as weather, mood and place to a per-character board, and data rules pick the motion. Not confirmed as shipped | [US 11,620,781 B1](https://patents.google.com/patent/US11620781B1/en) |
| Traffic routes | A patent on coarse-then-fine route finding over the road graph for NPC vehicles | [US 11,071,916 B2](https://patents.google.com/patent/US11071916B2/en) |
| People | 1,137 credited pedestrian performers, 580 animation staff, 86 AI and gameplay programmers, and a dedicated team of pedestrian-dialogue writers | [Rockstar credits](https://www.rockstargames.com/VI/credits) |
| Generative AI | None. Take-Two's chief executive said in February 2026 that it has "zero part" in what Rockstar builds. Machine learning is confirmed only in motion-capture tooling | [ESPN, 5 Feb 2026](https://www.espn.com/gaming/story/_/id/47836600/gta-vi-grand-theft-auto-generative-ai) |
| Cost | A 30 frames per second cap on every console, attributed to the processor load of simulating the city | [TechEBlog on Digital Foundry](https://www.techeblog.com/digital-foundry-grand-theft-auto-6-graphics-comparison-review/) |

### Not established

- How a person picks a response. No patent, talk or statement describes the decision logic.
- The memory model, and how many people are simulated at once.
- Whether Euphoria-style physics-driven reactions are still used. The credits list no such supplier.
- The engine version. "RAGE 9" has no reliable source.

### What this means for a small team

The volume cannot be copied, but the structure can: a threat ladder, a disposition per person, report-then-respond policing, wounds by zone, and before-and-after beats round every interaction. None of these depends on motion capture.

## Cars, near misses and people in seats

GTA 6's public record is nearly silent here, so these behaviours in our game are our own judgement, not copies. A second round of research on 15 December found no source that describes how a GTA 6 pedestrian gets out of the way of a car, what a driver does with a gun on them, what happens to a driver killed at the wheel, or how somebody shot in a seat or a crouch goes down.

What it did find for GTA 6:

- Rob Nelson describes running over a cyclist who "went flying", and says the team tries not to be too punitive about accidents ([GamesBeat, 3 Dec 2026](https://gamesbeat.com/rockstars-rob-nelson-explains-how-gta-vi-became-a-living-world/)).
- After a near miss a cyclist berates the player's driving, and drivers flash their lights when cut off. Chases and fights follow contact, not misses.
- Riders can be knocked off by a car door, a kick or a bullet, and also crash unaided.
- A carjacked driver can win a struggle and leave the player knocked down, according to a fan wiki.
- Players complain of over-reaction and of cars driving into them. Nobody was found complaining that reactions are too uniform.

The full notes, including what is documented for the earlier games, are in `gta6_vehicles_and_near_misses.md` in the research notes folder.

## Where GTA 6 falls short

The faults people report are mostly failures of consistency and of variety in timing. They are the things not to copy.

| Fault | What happens | Lesson for us |
| --- | --- | --- |
| Bullet sponges | Some people take chest and head shots and keep charging ([ShiftDelete](https://shiftdelete.net/en/gta-6-npcs-fight-back-viral-clips)) | Every hit must change what the person does |
| People who do not react | Boat passengers ignore a ramming ([Beebom bug tracker](https://beebom.com/gta-6-bugs-tracker/)); a blocked highway queues in silence for an hour | Nobody close to a violent or strange event carries on as normal |
| Identical timing | Everyone answers the phone after three rings ([TechRadar review](https://www.techradar.com/gaming/gta-6-review)) | Vary every delay per person |
| Tempers too hot | Trivial contact brings rage or a police call ([The Tab](https://thetab.com/2026/12/07/rockstar-reveals-why-the-npcs-are-so-angry-and-aggressive-in-gta-6-as-players-complain)) | Most people want no trouble; the angry ones are the exception |
| Reports that cannot be stopped | From a vehicle the player can neither defuse nor stop a call ([Dexerto, 9 Dec 2026](https://www.dexerto.com/gta/rockstar-explains-why-gta-6-npcs-call-police-so-quickly-to-report-your-crimes-3435172/)) | A witness system needs a fair way to answer it |
| Victims who talk back | A former bank robber says most real victims are too scared to speak ([Dexerto, 2 Dec 2026](https://www.dexerto.com/gta/ex-bank-robber-who-spent-20-years-in-prison-points-out-what-gta-6-gets-wrong-about-heists-3433351/)) | Fear should silence most people |
| Accidental violence | A shared button turns a tap into an assault and a wanted level ([SVG, 10 Dec 2026](https://www.svg.com/2339347/gta-6-biggest-problems-ranked/)) | Hostile acts stay deliberate |
| Shops open all night | It stands out because the rest is so lifelike ([Kotaku review](https://kotaku.com/grand-theft-auto-6-the-kotaku-review-2000757842)) | A regular pattern shows up most against realism |
| Launch bugs | People stuck on walls, frozen, or spawning in view, fixed on 30 November ([Shacknews patch notes](https://shacknews.com/article/151506/gta-6-title-update-patch-notes-11-30-26)) | Ambient behaviour needs the most testing |

## Our game against GTA 6

Our game has GTA 6's skeleton: people notice one at a time, a lowered gun gets looks and room, a witness phones crimes in, and wounds depend on the body part. The largest gaps left are memory, personal space and what happens after a shooting.

| Behaviour | GTA 6 | Our game today | Gap |
| --- | --- | --- | --- |
| Gun in hand, lowered | Look, step back, walk off; a few challenge or phone | Made out from 15 m. Most walk off, some carry on with an eye on it, the curious watch from a distance, and a rare one objects | Closed |
| Gun aimed at a person | Run, hands up, get on the ground, phone, grab the gun, draw, stand off, give up | Hands up, kneeling, frozen, crouching or running, and a rare grab that knocks the pistol down | No armed civilians |
| Noticing | One by one, with a look first | One by one: glances by distance and facing, a delay per person, word spreading from runners | In place |
| Reporting a crime | A witness phones it in; the player can stop the call | One witness gets clear, stops and phones. The report lands when they finish, and a blow or an aimed gun stops it | Closed |
| What police know | Face, outfit, vehicle, partner, CCTV | The vehicle or travel mode the player was seen in | Thin |
| Where people go under fire | Streets, buildings, shops; crouch behind cars, walls, benches | Away from the gun, toward open ground or round a corner. Shoppers stay inside. Those near a standing car get down behind it | No sheltering inside shops |
| Near miss | Pins or startles the target | Puts the person on the ground where they are | Closed |
| Wounds by body part | Arm, hand, leg, knee and chest outcomes; clutching, limping | Arm, hand, foot, shin, thigh, knee, belly and chest outcomes; clutching, limping, dragging, sinking, cries | Ahead of what is documented |
| Hit feedback | White, yellow and red markers | The reticle turns white on a hit, yellow when the person goes down, red on a kill | Closed |
| After a shooting | Police check the body and call an ambulance | Passers-by stop, one or two crouch by the casualty, some film. Police attend the scene. No ambulance | No ambulance |
| Memory | Police keep a description; a beaten man came back for a rematch | People avoid the spot for a minute or two. Someone bumped or pickpocketed remembers it when spoken to again. Residents who were threatened, struck or shot know the player at the next meeting | Kept for the session only |
| Fist fights | Opponents attack, flee or surrender | Someone who hits back gives up after one to three blows. Others back off, leave or watch | Close |
| Staring, crowding, following | Glance, "Can I help you?", move away, confront | A look, then a question, then they leave or tell the player to back up, each in their own time | Closed |
| Hold-ups | Keep the gun on the clerk; clerks differ; customers lie down or step in | The clerk raises hands, hands over the till while watched, then cowers. Customers run out, or stay down while the gun is in the doorway. The timid stay down with the gun anywhere between them and the door | One kind of clerk |
| Drivers | Road rage; pulled back out of a stolen car; some fight | Stop short of gunfire or speed away, and duck. With a gun on them they drive for it, put their hands up or get out and run. Shot at the wheel they slump in the seat. One in four has it out over a bump, and comes after whoever throws them out of their car | Nobody pulls the player back out |
| Sound of fear | Music change, screams and curses | Spoken cries by situation and by wound. No scream sound | Thin |

## Work plan

The work runs in this order, starting with what the player sees most often. Each item follows a behaviour documented in GTA 6.

| # | What we build | GTA 6 behaviour it follows | Status |
| --- | --- | --- | --- |
| 1 | A lowered gun unsettles people without emptying the street. They look, give it room, walk off or cross over; a few stop and watch; the bold say something. Running starts when it is raised or fired | Gun in hand brings unease, not panic | Done |
| 2 | More answers to an aimed gun: hands up, down on the ground, frozen, running, and rare defiance | One aimed gun, many answers | Done |
| 3 | A caller the player can see and stop. One witness backs off and phones; the report lands only if the call finishes | Somebody has to call it in | Done |
| 4 | Cover under fire: get down behind a standing car when one is within a few strides | Hide in shops; crouch behind cars, walls and benches | Done |
| 5 | A near miss pins a person in place, and each shot makes people nearby flinch | Firing near someone pins them | Done |
| 6 | A hit marker that shows hit, out of the fight, or killed | White, yellow and red markers | Done |
| 7 | Residents who remember: someone the player threatened or hurt is wary at the next meeting, or confronts them | The beaten man who came back for a rematch | Done |
| 8 | Personal space: staring, crowding or following draws a look, a challenge, moving away or a confrontation | "Can I help you?" | Done |
| 9 | Hold-ups with clerks who differ and customers who get down | Clerks who comply, hide, resist or bargain | In progress |
| 10 | Drivers who answer a gun pointed at them, have it out over a bump, and come after whoever took their car | Some drivers stay and fight | Done |
| 11 | An ambulance for the wounded | Police call an ambulance | Not started |
| 12 | A bed of screams and shouts under fire | Fear has a sound | Not started |

Still open from item 4: sheltering inside a shop. Shop interiors admit one scripted visitor at a time, so the shops need work first.

Rules that hold for every item:

- Every delay varies from person to person.
- Most people want no trouble. Boldness is rare.
- Nobody close to a violent event carries on as normal.
- Each change is checked in headless street scenes and tests before it lands.

## Confidence and sources

GTA 6 came out on 19 November 2026, so most findings come from reviews of the shipped game. Several rest on a single source, and some major outlets could not be read.

| Confidence | What it covers |
| --- | --- |
| Strong | Rockstar on the record, the 30 November patch notes, the patents and the credits |
| Good | Behaviour described by two or more reviews: density, district casting, scenes already in progress, witness-based policing, wounds that take people out of the fight |
| Thin | Limping and wound-clutching (one summary of Digital Foundry and one small outlet), crouching behind cover (previews), the five inputs to a person's response (Edge, relayed) |
| Second-hand | IGN, Digital Foundry, Edge, Bloomberg, the New York Times and the Washington Post were blocked and are cited through other outlets |
| Not read | Reddit and GTAForums threads, and any video |

Three cautions:

- Quotes came through an automated page reader and were not checked word for word against the originals.
- Rockstar's gameplay film of 27 August 2026 and the preview sessions were curated and may have been scripted.
- The game had been out for under four weeks. The detail-by-detail record that built up for earlier games over years does not exist yet.

The full research notes, with every source link and a label on each claim, are in the project's `research_notes` folder.

### Main sources

- [GamesBeat interview with Rob Nelson, 3 Dec 2026](https://gamesbeat.com/rockstars-rob-nelson-explains-how-gta-vi-became-a-living-world/)
- [Kotaku review, 18 Nov 2026](https://kotaku.com/grand-theft-auto-6-the-kotaku-review-2000757842)
- [VGC review, 18 Nov 2026](https://www.videogameschronicle.com/review/grand-theft-auto-6/)
- [WCCFTech review, 18 Nov 2026](https://wccftech.com/review/grand-theft-auto-vi-review/)
- [Complex, 30 hours of details, 25 Nov 2026](https://www.complex.com/pop-culture/a/kevin-wong/gta-vi-details)
- Digital Foundry's technical review, read through [Shazoo](https://shazoo.ru/2026/11/18/194300/digital-foundry-razobrala-gta-6-1440p-30-fps-i-vozmozno-lucsaia-trassirovka-lucei-v-igrax) and [Game Overdrive](https://gameoverdrive.com.br/digital-foundry-destaca-policia-npcs-carros-realistas-gta-6-veja-analise-completa/)
- [KeenGamer police guide, 5 Dec 2026](https://www.keengamer.com/articles/guides/gta-6-police-guide-agencies-capri-cops-and-robbery-escapes/)
- [Creative Bloq on the animation team, 21 Nov 2026](https://creativebloq.com/news/gta-6s-npcs-are-built-to-the-same-visual-standard-as-jason-and-lucia)
- [Shacknews patch notes, 30 Nov 2026](https://shacknews.com/article/151506/gta-6-title-update-patch-notes-11-30-26)
- [Rockstar's GTA VI credits](https://www.rockstargames.com/VI/credits)
