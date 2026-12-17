# Playing online together: plan and progress

What friends in one lobby can do together, what is still missing, and what has been checked. The server and the message formats are described in [the lobby guide](../lobby/README.md).

## What was asked for

On 2026-12-16, after an evening of playing on the friends site:

1. A feed above the map in the bottom left that says what is happening, as GTA Online does: someone joined, left or died.
2. Do everything together: the same car, planes, yacht and boats with one player driving and the others as passengers, and shopping.
3. D-Ride: when one player had called a ride, the friends could not call one.
4. Player icons on the map, with a way to step through the players as in GTA Online.
5. Anything else that playing together needs, and a list of all of it.

## How sharing works

Each neighbourhood has one player's game running its traffic and pedestrians; the lobby picks it and the others draw what it sends. Anything a player operates is run by that player's own game and reported to the others. This rule is what the fixes below come back to: a thing only one game can run has to belong to whoever is using it.

## Progress

Done, with the commit that did it:

- [x] Ride in a car a friend drives; players on foot are solid to each other; wasted and busted are shown on the name tag (`69a03674`).
- [x] Every online player marked on the street map, the phone map and the radar (`bef14bd3`).
- [x] The helicopter, planes, boats, bus, motorcycle, tram and train are shared across the lobby: one player has the controls, everyone sees the craft where it is, anyone standing at it while it is stopped can ride along, and a passenger takes over when the pilot leaves (`2d776616`, `45daf7c2`).
- [x] Pickup basketball and soccer: the shared game is the first choice at a court, and the lobby is told that one started (`fb6eba24`).
- [x] D-Ride for everyone (`a8def818`). A booked cab used to exist only in the game that ran the street's traffic; in every other player's game it was thrown away a quarter of a second after it was booked and the booking cancelled itself. A cab is now run by the game of the player who booked it, and reported to the others with its driver at the wheel. A cab in passing traffic can be flagged down the same way, and a friend can get into a cab someone else booked.

- [x] The feed above the radar. The lobby tells everyone, as it happens, who joined or left, who was wasted or busted, who took which aircraft or boat, who is riding with whom, that a court game started and that a sprint was finished. A nearby player's signal goes there too. Each line is tinted like its player on the map and fades after nine seconds; five show at most. A connection that drops and comes straight back is not reported as leaving and joining.
- [x] Stepping through the players on the street map: the NEXT PLAYER button, the `[` and `]` keys, or a gamepad's shoulder buttons. The view goes to the player, and the pin with its route and travel button is put on them and follows them as they move.

- [x] One shared day lasts 67 minutes. Sunrise and sunset follow the July sun over New York. Daylight lasts about 45 minutes 53 seconds and the clock runs 37.5% faster on average at night. The lobby's elapsed time determines the weekday and hour, including for late arrivals.
- [x] Buses online. The lobby advances timetables in real seconds so friends see the same departures and have time to board. Waiting for the next bus advances the timetable for people on the street. Players already on a trip keep their current schedule. Train and bus schedules run independently of daylight.
- [x] A booked cab is shown to everyone from the moment it is called, not only once its passenger is aboard. Two cabs called to one corner used to pull up into each other and neither game could move its own (`29e17752`).
- [x] Traffic gives way to another player, and to the people of a street another game runs, only when they stand in the roadway. A friend on the pavement near the kerb used to hold a bus for as long as they stood there (`94dda9de`, `db718f3d`).
- [x] Other players are solid, take seats and can be bumped in every game, not only in the one that runs the street (`db718f3d`).
- [x] Two players in the same shop each see the other inside. Each pays with their own money.

- [x] A friend's home is shown as they furnished it, and changes as they arrange it ([how homes are furnished](home-furnishing.md)).

- [x] Players can hurt each other, as they can anyone in the city (asked for on 2026-12-16). The pistol, a punch or a kick, and a car all land on another player. The game of whoever was hit decides what it cost; the lobby passes on that it landed after checking place, reach and rate. Another player's pistol is seen in their hand and heard when it fires. The feed says who killed whom and the wasted screen names them. Ten seconds of safety after hospital; none of it during a pickup game or a pizzeria shift. The amounts are in [the lobby guide](../lobby/README.md).
- [x] A car that another game moves now runs down a player on foot. It never did: the player's own step moved them clear of the car before the game looked for the contact, so neither another player's car nor the traffic of a street someone else's game runs could touch them.

- [x] A bus chosen at a stop comes straight away online, as it does alone. The timetable online runs in real seconds for everyone, so the wait was real: up to several minutes. Choosing a departure now asks the lobby to bring the timetable forward for the whole lobby, and the bus pulls in for whoever is at the stop, friends included. Someone already aboard a bus or in the subway keeps the timetable they boarded on until they are back in the street.
- [x] Planes take off on Space and descend on Shift, as their controls have always said. Only the number pad was listened to, so on a keyboard without one no plane could leave the ground.

Nothing is left on the list. What has not been watched in a browser is at the end of the next section.

## What has been checked

- Lobby server tests with real connections, and client tests for each module touched.
- Two real browsers signed in to a local copy of the lobby (2026-12-16), with screenshots:
  - one rode the motorcycle and flew the helicopter, the other boarded, was carried along, could not get out in the air and got out after landing;
  - the feed named the second player when they arrived;
  - both stood in the same shop and each saw the other with their name;
  - the map's NEXT PLAYER put the pin and a route on the other player;
  - both booked a D-Ride at the same moment from the same corner: both cabs arrived at separate places at the kerb, the other game showed the booked cab with its driver and saw it drive off, and the cab booked in the game that did not run the street drove 760 metres through four streets and arrived, charging its fare.
- Two browsers again for players hurting each other (2026-12-16): a punch took 12 from the other player and named the attacker; the pistol was seen in the other player's hand, and a round to the body took 25; a car driven at 17 metres a second threw the player on foot and took 26; two more rounds ended it, the wasted screen read "Canal 1 killed you." and the other player's feed "You killed Mulberry 2".
- Not checked for players hurting each other: a shot through a car's glass at its driver, a blow blocked or slipped, the ten seconds of safety (the lobby test covers that one), and what a third player sees and hears.
- Two browsers for each kind of craft (2026-12-16), one player at the controls and the other riding along, comparing where each game had the craft while it moved: the commuter ferry (45 m, 0.8 m apart), the city bus (34 m, 3.3 m apart), the Roosevelt Island tram (87 m along the cable and 18 m up, 3.1 m apart), the commuter train (97 m, 1.9 m apart) and the floatplane (off the water to 90 m, 16 m apart at 70 metres a second, which is the quarter second a report takes).
- Two browsers at one bus stop: one player chose a departure, the timetable came forward 108 seconds for both, and the same bus pulled in at the same place in both games.
- Two browsers, one player at the wheel of a parked car and the other beside it with the pistol: a round through the side window took 60 from the driver.
- Not checked in a browser: the court menu, the feed's other lines, flagging down a cab from passing traffic online, getting out of a shared boat at a landing, and landing a shared plane.

## Decisions that are the owner's to make

- **A passive mode.** Players can now hurt each other everywhere, as the owner asked. GTA Online lets a player opt out; there is no such switch here yet.
- **Typed chat.** Players can send four fixed signals. Free text in a public lobby needs someone to moderate it.
- **One world or many.** The lobby holds 16 players in one city. Private sessions for a group of friends would need a room code and a second lobby process per room.
