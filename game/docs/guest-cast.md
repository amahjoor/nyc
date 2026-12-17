# Guests: four musicians at the Palladium

Four real musicians are in the city as themselves: **xaviersobased**, **Nettspend**, **Che** and **DJ Rennessy**. They play one room, the Palladium in Times Square. DJ Rennessy is at the decks and the other three are on the floor in front of him. Walking in shows "Tonight at the Palladium: xaviersobased, Nettspend, Che and DJ Rennessy."

To see them: pick **Midtown / Times Square** in the city picker and walk into PALLADIUM TIMES SQUARE, about a block from where you arrive.

## How they are made

Everybody else on the street is drawn from a number. A guest is a design made by hand, in [`dist/guest-cast.js`](../dist/guest-cast.js): a face (the same dials the character designer uses), a skin tone, hair and clothes from the game's own wardrobe. Each has a cast number of their own after the uniforms (`GUEST_MEMBERS` in `human-cast.js`), so the game draws them at every distance the way it draws anybody.

| Guest | Hair | Wears | Made from |
|---|---|---|---|
| xaviersobased | Loose curls, dyed green | Dark brown long-sleeve, tan cargos, white sneakers | Two pictures supplied for this |
| Nettspend | Shaggy pale blond, over the face | Black leather jacket, patched light-wash jeans, white sneakers | His public artist pictures |
| Che | Long black locs | Black leather jacket, leather trousers with red crosses, tall boots, an ear stud | His public artist pictures |
| DJ Rennessy | Long dark hair, full beard | White tee, dark trousers | One public picture |

**Loose curls** is new: a fifth barber's cut (`barber-cuts.js`), a full head of curls with a fringe to the brows, over the ears and down to the collar. Barbers and salons sell it to the player for $58.

## What the game will not do to them

They are real people, so:

- a shot or a punch passes them by (`weapon-aim.js`, `main.js`);
- nobody dates them or is given their number (`npc-character.js`); inside a room nobody can be talked to in any case;
- they say nothing. No words are put in their mouths.

`GUESTS_ON` in `guest-cast.js` turns all four off. With it off the Palladium is an ordinary club. Nobody has asked them, so turn it off for a build that is sold or published widely until they agree; see [the release notes](brand-parody-and-steam-release.md).

## Looking at them outside the game

The people lab shows any design: start the dev server and open `human-lab.html?d=<design as JSON>&view=body|bust|face&yaw=<radians>`. The lab now waits for clothes from later chapters of the archive collection before drawing.

## Done

- [x] Four designs: face, hair, clothes
- [x] The loose-curls cut, close up and at street distance
- [x] A cast number each, and the plain far figure in their colours
- [x] The Palladium is a dance floor with decks, whatever its lot would have drawn; the bill is shown at the door
- [x] Shots, blows, dating and phone numbers leave them alone
- [x] Checked in a browser: all four in the room, dancing and mixing, with no errors

## Left

- [ ] A second pass on each face with more pictures. DJ Rennessy was made from one picture, and nobody has confirmed it is him.
- [ ] xaviersobased's other look: natural dark curls, a green and white headband and a lime basketball vest over a white tee. The wardrobe has no vest and no headband.
- [ ] A backwards cap for DJ Rennessy (the only hats are fedoras), and hair in two colours for him and for Nettspend.
- [ ] Che's red leather set. The wardrobe's leather is black.
- [ ] They dance. Holding a microphone and performing to the room is not built.
- [ ] The room plays the game's own records. None of their music is in the game.
- [ ] They are there at every hour. There is no night of the week or time of day for the show.
