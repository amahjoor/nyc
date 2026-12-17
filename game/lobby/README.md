# Concrete Jungle multiplayer

The [friends site](hosting/README.md#existing-friends-site) uses a username, password and recovery key. Open **Pause → Map → Online lobby** to copy the game link and meet friends.

## Servers with email verification

Select **Play Online** to sign in with your email or username and password, then enter the code sent to your email. To join for the first time, choose **Create account**, verify your email and save a character. Use **Forgot password?** to request a reset code. Players who created an account before email verification can choose **Older account recovery** under **Forgot password?** and use their original recovery key to add an email and keep their character and online cash.

## Playing together

The lobby starts at Broadway & Broome. Your email and username are private. Other players see a stable street nickname and your fitted avatar. Select **Pause → Map → Online lobby** for the player list, signals and three-checkpoint Broadway sprint. Every player in the lobby is marked in their color on the street map, the phone map and the radar, with their street nickname. A friend beyond the radar's range is held at its rim in their direction.

**Pause → Player** opens your online outfit and appearance options. Wardrobe edits are free. Changing body, face or styling costs $100,000 in online cash when confirmed. Finishing the Broadway sprint earns $5,000 online. Online cash and appearance follow the account across devices. Street jobs, shopping cash and bank balances still use the local game save.

Players see each other's fitted character, clothing and animated pose. Within 180 metres of a neighborhood's simulation host, friends in the same street or interior share traffic, parked cars, pedestrians, police vehicles and officers, bicycles, damaged street furniture, and shop doors and windows. A player driving a car supplies its movement to the group. Walk up to a friend's car while it is slow and press the vehicle key to ride along in the nearest free seat; press it again to get out. The city's helicopter, planes, boats, bus, motorcycle, tram and train work the same way for the whole lobby: one player has the controls, everyone sees the craft where that player has it, and anyone standing at it while it is stopped can board and ride along. A passenger gets out when it has landed or stopped, and takes the controls if the pilot leaves. A craft stays where it was left until someone travels to its boarding point, which brings it back. The motorcycle seats one passenger; the scooter and the kayak seat none. Players on foot are solid to each other, and running into someone staggers or floors them on their own screen. When a player is wasted or busted, nearby players are told and the name tag says so. The lobby elects an active participant to run each neighborhood, relays street interactions, and supplies the city clock. A late joiner receives the current scene. When a host leaves, another nearby player takes over.

World state is session-based. A neighborhood can repopulate when everyone leaves. Money, health, wanted level, inventory and ordinary street jobs belong to each player. The lobby favors a player with an active pursuit when assigning neighborhood authority. A server restart clears the session record. The server accepts preset signals and assigns names from a fixed list.

A player whose connection drops rejoins automatically, with growing waits for up to about 75 seconds. The game announces the loss and the return, and the lobby status gives the close code or the server's reason. The server absorbs the backlog a stalled connection delivers at once, and lets a player replace their own silent session immediately.

**Players can hurt each other**, as they can anyone in the city. The pistol hits another player where their body is drawn, on foot, on a bike or through the glass of a car: 60 to the head, 25 to the body, 15 to a leg, out of 100. A punch takes 12 and a kick or a heavy blow 18, and both can be slipped or blocked as a blow from anyone on the street can. A car driven into someone on foot throws them and takes up to 36. The player who is hit works out what it cost in their own game; the lobby only passes on that it landed, after checking that the two are in the same place, within the pistol's reach or at arm's length, and that the shots come no faster than a pistol fires. Everyone in earshot hears another player's shots and sees the flash and the pistol in their hand, and the street takes fright as it does at anyone's gun. The feed says who killed whom, and the wasted screen names them. Someone just back from hospital cannot be hurt for ten seconds, unless they fire or swing first. Nobody is hurt during a pickup game or a Slice Rush shift. Hurting a player is a crime like any other when it is seen.

**Slice Rush** is a job in the city’s walk-in pizzerias. Meet at the same register and clock in on foot. Up to four cooks share the actual shop’s prep surfaces, two oven decks and boxing counter. Carry boxes to the counter customer or to the marked street address. The phone’s **Work → Slice Rush** listing can route players to a shop.

The server checks the registered business, rebuilds its fixtures and checks the cook’s city position for each action. It runs the oven clock and credits the online wallets of the cooks who worked on the order and are still on shift. Each receives $256 for a counter order or $432 for a street delivery, plus crust and sequence tips. Other cooks can pick up a pie or box left by a departing coworker.

**Pickup basketball and soccer** are shared the same way at any of the city's courts and pitches. Walk onto the court, press the play key and choose **Play with friends online**. Everyone who does so at that court is in one game, placed on alternating teams, with the lobby running the ball and filling the other places. The whole lobby is told that a game has started.

**The feed** above the radar says what the other players are doing as it happens: who joined or left, who was wasted or busted, who took which aircraft or boat, who is riding with whom, a court game starting, a sprint finished. On the street map, **NEXT PLAYER** (or `[` and `]`, or a gamepad's shoulder buttons) steps through the players; the pin, its route and the travel button go with the one chosen.

**Homes** are shared with whoever is in them. A friend who walks into a home you hold sees it as you furnished it, and sees you rearrange it. Only the holder can arrange.

**Buses** keep one timetable for the whole lobby, in real seconds. Choosing a departure at a stop brings that timetable forward for everyone, so the bus pulls in at once for whoever is waiting, and friends at the same stop board the same bus.

**D-Ride** works for every player at once. A booked cab is run by the game of the player who booked it, and a friend can get into it with them.

## Run a lobby

From the repository root, use Node 24 or newer.

```sh
npm ci --prefix game/lobby
npm run dev --prefix game/lobby
```

Open the game at `http://localhost:5173` by running `npm run dev --prefix game` in a second terminal. The development lobby prints signup, sign-in and reset codes in its terminal and keeps its accounts in `game/lobby/accounts.sqlite.dev`.

For real email delivery, set `RESEND_API_KEY` and `ACCOUNT_EMAIL_FROM` in the environment or in the ignored `game/lobby/.env` file. Then use the regular lobby start command.

```sh
npm start --prefix game/lobby
```

The local address is `ws://127.0.0.1:8787/lobby`. To host for others, place a TLS reverse proxy in front of the server. Forward WebSocket upgrades at `/lobby` to `127.0.0.1:8787`. Serve the contents of `output/steam/web` as static files on the same HTTPS origin for browser players. In Caddy, the following directives go inside your actual hostname’s site block.

```caddyfile
@multiplayer path /account/* /lobby /health
handle @multiplayer {
    reverse_proxy 127.0.0.1:8787
}
handle {
    root * /srv/concrete-jungle/web
    file_server
}
```

The public browser client proposes `wss://<its-own-host>/lobby`. Supply your public endpoint to the desktop packaging command using `--lobby-url`. Players join the configured service automatically. All clients need WebGL2 and a compatible WebSocket implementation. A public deployment needs a reachable hostname, a trusted certificate, and an operator for the game service.

| Process setting | Meaning |
| --- | --- |
| `HOST` | Listening interface, default `127.0.0.1` |
| `PORT` | Listening port, default `8787` |
| `LOBBY_CAPACITY` | Simultaneous connections, default 512 |
| `LOBBY_ORIGINS` | Optional comma-separated browser origins. Include `concrete://game` for the desktop app and the exact public HTTPS origin for web clients. |
| `PUBLIC_ORIGIN` | Exact HTTPS origin of the web game for account requests. Desktop clients use `concrete://game`. |
| `ACCOUNTS_DB` | SQLite file for accounts, appearance, sessions and online cash. The installed unit uses `/var/lib/concrete-jungle/accounts.sqlite` across deployments. Back it up with SQLite’s online backup facility and restrict access to the backups. |
| `RESEND_API_KEY` | Server-side Resend key with permission to send email. |
| `ACCOUNT_EMAIL_FROM` | Sender address on a domain verified in Resend. Optionally use `Concrete Jungle <play@example.com>`. |
| `GET /health` | Protocol version, active connections and configured capacity |
| `POST /account/v2/status` with `{}` | Identifies the email-code sign-in flow and reports whether a mail sender is configured. |

Set the email variables before starting the lobby to enable signup, sign-in codes and password resets. For the hosted service, set them in `/etc/concrete-jungle/lobby.env` and deploy the web and lobby builds together. [Resend email API](https://resend.com/docs/api-reference/emails/send-email)

## Capacity and testing

Each client sends position, heading, travel mode and interior at up to 10 Hz. Each snapshot contains up to 32 players within 650 metres in the same space. The server shares candidate lists for players on the same block, drops snapshots when a client falls behind and checks connections with WebSocket heartbeats. At larger populations, run additional independent lobby processes and give each its own endpoint.

```sh
npm test --prefix game/lobby
node game/lobby/load.mjs 512
node game/lobby/load.mjs 1024
```

The presence benchmark sends player positions only. It omits character animation and neighborhood snapshots. It starts a private loopback server and crowds all clients into the same area for 100 updates. In the release-preparation run, 512 simulated clients received 9.50 snapshots per second each at 52.65 Mbit/s of outgoing application payload. At 1,024 clients the figures were 9.02 and 100.22 Mbit/s. TLS, Internet latency, packet loss, mobile performance and long-running operations need separate measurement on the deployment host.
