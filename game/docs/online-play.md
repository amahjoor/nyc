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

To do:

- [ ] Two players in the same shop: check that each sees the other inside and at the till.
- [ ] Deploy to the friends site.

## What has been checked

- Lobby server tests with real connections, and client tests for each module touched.
- Two real browsers signed in to a local copy of the lobby (2026-12-16): one rode the motorcycle and flew the helicopter, the other boarded, was carried along, could not get out in the air and got out after landing.
- Not yet checked in a browser: planes, boats, the bus, the tram and the train (they use the same code as the helicopter), the court menu, and D-Ride with two players.

## Decisions that are the owner's to make

- **Players hurting each other.** The lobby passes on a shove and nothing more. Shooting or running over another player does nothing to them. GTA Online has this; it changes what a public lobby is like.
- **Typed chat.** Players can send four fixed signals. Free text in a public lobby needs someone to moderate it.
- **One world or many.** The lobby holds 16 players in one city. Private sessions for a group of friends would need a room code and a second lobby process per room.
