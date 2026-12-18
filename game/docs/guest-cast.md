# Guests: four musicians at the Palladium

Four real musicians are in the city as themselves: **xaviersobased**, **Nettspend**, **Che** and **DJ Rennessy**. They play one room, the Palladium in Times Square. DJ Rennessy is at the decks and the other three are on the floor in front of him. Walking in shows "Tonight at the Palladium: xaviersobased, Nettspend, Che and DJ Rennessy."

To see them: pick **Midtown / Times Square** in the city picker and walk into PALLADIUM TIMES SQUARE, about a block from where you arrive.

## How they are made

Each design in [guest-cast.js](../dist/guest-cast.js) combines face and body controls with a wardrobe and an individual hairstyle. Each artist has a cast number after the uniforms in [human-cast.js](../dist/human-cast.js).

| Guest | Hair and face | Outfit and details |
|---|---|---|
| xaviersobased | Deep green curls with an uneven fringe and a light brown moustache | Brown crewneck, tan cargos and white sneakers |
| Nettspend | Chin-length blond shag with a loose part and blue eyes | Black high-collar leather jacket, light distressed denim, studs and neck ink |
| Che | Dark twists with one falling across the face | Bare chest, long pendant, tattoos, white waistband and black waxed jeans |
| DJ Rennessy | Long waves with blond ends and a full beard | Sideways black cap, white tee, forearm ink and dark cargos |

The extra strands, cap and jewelry share a fitted mesh in [guest-details.js](../dist/guest-details.js). The worker packs its eight colours into the spare strip of the crowd atlas. [guest-ink.js](../dist/guest-ink.js) draws simplified designs on individual copies of the skin texture. No reference photos ship with the game.

Additional portrait references include [Xavier in The FADER](https://www.thefader.com/2026/02/03/xaviersobased-fader-cover-story-intervew-album-dj-rennessy) and [Nettspend in GQ](https://www.gq.com/story/nettspend-profile).

## What the game will not do to them

They are real people, so:

- a shot or a punch passes them by (`weapon-aim.js`, `main.js`);
- nobody dates them or is given their number (`npc-character.js`); inside a room nobody can be talked to in any case;
- they say nothing. No words are put in their mouths.

`GUESTS_ON` in `guest-cast.js` turns all four off. With it off the Palladium is an ordinary club. Nobody has asked them, so turn it off for a build that is sold or published widely until they agree; see [the release notes](brand-parody-and-steam-release.md).

## Looking at them outside the game

Run `npm run dev` from `game/` and open [the people lab](http://localhost:5173/human-lab.html?guest=nettspend&view=bust&clip=modelled&dist=1.45&yaw=.12). Set `guest` to `xaviersobased`, `nettspend`, `che` or `dj-rennessy`. Change `yaw` to inspect the silhouette from the side.

## Done

- [x] Four designs: face, hair, clothes
- [x] The loose-curls cut, close up and at street distance
- [x] A cast number each, and the plain far figure in their colours
- [x] The Palladium is a dance floor with decks, whatever its lot would have drawn; the bill is shown at the door
- [x] Shots, blows, dating and phone numbers leave them alone
- [x] Checked in a browser: all four in the room, dancing and mixing, with no errors

## Left

- [ ] xaviersobased's other look: natural dark curls, a green and white headband and a lime basketball vest over a white tee. The wardrobe has no vest and no headband.
- [ ] Che's red leather set. The wardrobe's leather is black.
- [ ] They dance. Holding a microphone and performing to the room is not built.
- [ ] The room plays the game's own records. None of their music is in the game.
- [ ] They are there at every hour. There is no night of the week or time of day for the show.
