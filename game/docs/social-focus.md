# Turning to somebody: Greet, Taunt, Defuse, Provoke

Written 17 December 2026. This is how the player speaks to people on the street, after GTA 6.

## How GTA 6 does it

With the weapon holstered, the player walks up to somebody, faces them and holds the left trigger. A short list of prompts appears in the bottom-right corner. Normally there are two, Greet and Taunt. If the person squares up, Greet becomes Defuse and Taunt becomes Provoke. With a gun out the same trigger aims and nothing is offered. The buttons differ from place to place, so players read the label. The idea comes from Red Dead Redemption 2. A one-star wanted level can reportedly be cleared by defusing with the officer.

## How it works here

Hold the right mouse button (the focus button) with nothing in hand, facing somebody within about six metres. The player turns to them, the view goes over the shoulder so that the player's own body is not in the way, and the prompts appear in the bottom-right corner.

| Who | Prompts |
| --- | --- |
| A passer-by | **E** Greet · **T** Taunt · **G** More (the longer menu: talk for a while, ask for change, and the rest) |
| Somebody who has squared up or is fighting | **E** Defuse · **T** Provoke |
| An officer, not wanted | **E** Greet · **T** Taunt |
| An officer, at one star | **E** Defuse · **T** Provoke |
| An officer, from two stars | Nothing: they are past talking |
| Anybody, with a gun out | Nothing: the button aims |

The fists no longer come up as soon as somebody is focused. They come up when blows have been thrown in the last four seconds, when the other person has squared up, against another player, and against the police from two stars.

### What people do about it

It follows each person's temperament, as their reaction to a gun does (`street-threat.js`).

| Said | Timid | Most people | The few with the nerve |
| --- | --- | --- | --- |
| Greet | Stop for a moment, turn and say hello | The same | The same |
| Taunt | Walk off | Say something the first time and walk off the second | Square up for fourteen seconds |
| Defuse (squared up) | | | Nine times in ten they let it go. Each further taunt makes it less likely, and once blows have landed less still |
| Provoke (squared up) | | | They fight |

### Officers

- Greeted, an officer answers.
- Taunted, an officer gives a warning. A second taunt inside half a minute is a stop: one star.
- At one star an officer can be talked into letting it go, once in five minutes, and only if nobody was hurt, no officer was struck and no patrol car rammed. The stars go and the police stand down.
- Provoking an officer at one star is resisting: two stars.

## Where the code is

- `dist/social-focus.js`: which prompts are offered, and the officers' lines.
- `dist/crowd.js`, `social()` and `hostile()`: what a pedestrian does.
- `dist/police.js`, `social()`: what an officer does.
- `dist/main.js`, `updateSocial()` and `socialAct()`: the focus, the keys and the camera. `dist/hud.js`, `social()`: the prompts on screen.

## Done

- [x] Focus with the right mouse button; prompts in the bottom-right corner
- [x] Greet, Taunt, Defuse and Provoke for pedestrians, by temperament
- [x] Officers can be focused, greeted and taunted, and talked round at one star
- [x] The over-the-shoulder view while focused
- [x] The longer menu stays reachable with G; E away from focus still opens it

## Left

- [ ] Nothing here has been looked at in a real browser: the graphics card was in use while it was built. The camera change most needs a look.
- [ ] A gamepad: the left trigger focuses, but the prompts have no buttons yet
- [ ] Touch
- [ ] The player says nothing aloud and makes no gesture
- [ ] People inside shops
- [ ] From a vehicle (GTA 6 locks on to pedestrians from the driver's seat)
- [ ] A taunt has no line of its own for the person taunted: they use the lines they already have for being pestered

## Sources

- [How to talk to NPCs in GTA 6 (Leonida Hub)](https://leonidahub.org/en/news/how-to-talk-to-people-in-gta-6-greet-taunt-provoke-defuse-flip-someone-off-and-argue-from-your-car)
- [How to Interact With People in GTA 6 (GTA Playbook)](https://gtaplaybook.com/gta6/guides/dialogue-and-interactions/)
- [GTA 6 How to Talk to NPCs: PS5 and Xbox Controls (The Click)](https://www.theclick.gg/gta-6-how-to-talk-to-npcs/)
- [Trash Talk NPCs in GTA 6 (Retrobroker)](https://retrobroker.com/en-US/us/blog/trash-talk-npcs-gta-6-controls)
- [32 Spoiler-Free Tips As You Hop Into Grand Theft Auto 6 (Kotaku)](https://kotaku.com/32-spoiler-free-tips-as-you-hop-into-grand-theft-auto-6-2000758016)
