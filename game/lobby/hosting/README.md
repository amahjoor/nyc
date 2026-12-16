# NYC friends lobby

The pilot uses one DigitalOcean Basic Droplet in NYC1, Ubuntu 24.04 x64, a single Node process and Caddy for HTTPS and WebSockets. The selected $6/month plan includes one shared vCPU, 1 GiB RAM, 25 GiB SSD and 1,000 GiB outbound transfer. Additional transfer is currently $0.01/GiB. Start with 16 players until tests on this host justify raising the limit. The Node process keeps the active lobby in memory and stores online accounts and cash in SQLite. A restart disconnects players and clears race records. [Droplet prices](https://www.digitalocean.com/pricing/droplets) · [Transfer billing](https://docs.digitalocean.com/products/droplets/details/pricing/)

The friends playtest runs at [Concrete Jungle NYC](https://concrete-jungle.159-65-216-109.sslip.io/). Share that link and choose **Play Online** to meet at Broadway & Broome. On November 24, 2026, two separate desktop browser profiles joined over the public TLS endpoint, saw a nearby peer and started a Broadway sprint. On the shared-world build, two public browser sessions rendered different customized characters and compared a snapshot with 137 cars, including three patrol cars, and 130 street figures. The host caps the playtest at 16 concurrent players.

## Existing friends site

1. Open [the game](https://concrete-jungle.159-65-216-109.sslip.io/) on each computer and select **Play Online**. Use your existing username and password or choose **Create account**. Pick a separate username for each player and a password of at least 12 characters. Save your recovery key privately. This site has no email recovery.
2. For a new character, choose your appearance and select **Save & play online**.
3. Open **Pause → Map → Online lobby**. Use **Copy game link** to invite a friend. If the browser blocks clipboard access, the game selects the link for you. Press **Ctrl+C** or **⌘C** to copy it. Anyone with the link can join this public lobby.
4. Each player can select **Meet at Broadway & Broome** to regroup. Look for your friend's street nickname, color and distance under **Nearby players**. Choose **Waving hello** and press **Send**. Your friend should see the wave next to your name. For a race, both players can start the Broadway sprint from the same corner.

These views show [one player on the street](../../docs/city-view/friends-street.jpg) and [the other player's lobby](../../docs/city-view/friends-lobby.jpg) from a two-browser test. The test used the playtest client with a local server and temporary accounts.

To reproduce the friends build, run `python3 game/lobby/hosting/friends.py` at the repository root with Python 3.12+, Node 24 and Git history including `cdbf0846`. Use a clean checkout for release builds. The script stages `web/` and `lobby.tar.gz` together in `output/steam/friends/<12-character commit>/`. It leaves the running site alone. The pair preserves the original site's account forms, routes and database layout while using the current game and character catalog.

Keep this pair together until the host has a working mail sender and a plan for existing accounts. The default build, `activate.sh` and `probe.mjs` below expect verified email.

## Create and deploy with verified email

1. Use doctl with an authenticated context named `concrete-jungle`. The account needs billing enabled and permission to manage SSH keys and create Droplets. Recent doctl versions support `doctl auth login --context concrete-jungle` in the browser. The local `DOCTL` environment variable may point to an alternate binary. The provisioner prints the plan by default. With `--create`, it reuses the named Droplet if present. It creates a dedicated local SSH identity and registers its public key for a new host.

   ```sh
   python3 game/lobby/hosting/provision.py
   python3 game/lobby/hosting/provision.py --create
   ```

2. Set `CJ_IP` to the reported public IPv4. Point the chosen hostname's A record to that address and export `CJ_HOST` with that hostname. A temporary `<dashed-public-IP>.sslip.io` hostname can serve a friends playtest if its DNS and certificate issuance work. Use publisher-controlled DNS for release. The free hostname depends on a third party. [sslip.io](https://sslip.io/)

3. Set `RESEND_API_KEY` and `ACCOUNT_EMAIL_FROM` in the host's root-readable `/etc/concrete-jungle/lobby.env` for email-code sign-in. Use a sender on your verified Resend domain. Build the **web** and lobby archives from the same revision with the actual address. The first SSH connection asks you to trust the host key. The bootstrap script installs the pinned Node runtime, Caddy and the host firewall. Activation configures Caddy, checks that the lobby accepts the desktop origin and has email configured, then switches the web client. Test delivery to a mailbox you control after activation.

   ```sh
   set -eu
   : "${CJ_IP:?set the Droplet IPv4}" "${CJ_HOST:?set the public hostname}"
   ssh_key="$HOME/.ssh/id_ed25519_concrete_jungle"
   remote="root@$CJ_IP"
   python3 game/steam/build.py --platform linux --lobby-url "wss://$CJ_HOST/lobby"
   mkdir -p output/steam/handoff
   game/lobby/hosting/package.sh
   tar -czf output/steam/handoff/web.tar.gz -C output/steam web
   digest=$(sha256sum output/steam/handoff/lobby-linux.tar.gz | cut -d' ' -f1)
   web_digest=$(sha256sum output/steam/handoff/web.tar.gz | cut -d' ' -f1)
   ssh -i "$ssh_key" "$remote" 'cloud-init status --wait'
   scp -i "$ssh_key" game/lobby/hosting/activate.sh output/steam/handoff/{lobby-linux,web}.tar.gz "$remote:/tmp/"
   ssh -i "$ssh_key" "$remote" bash -s -- "$web_digest" <<'REMOTE'
   set -eu
   printf '%s  %s\n' "$1" /tmp/web.tar.gz | sha256sum --check
   base=/srv/concrete-jungle
   install -d "$base/releases"
   exec 9>"$base/releases/.stage.lock"
   flock 9
   if ! test -d "$base/releases/$1"; then
       stage=$(mktemp -d "$base/releases/.web.XXXXXXXX")
       tar -xzf /tmp/web.tar.gz -C "$stage"
       mv "$stage/web" "$base/releases/$1"
       rmdir "$stage"
   fi
   REMOTE
   ssh -i "$ssh_key" "$remote" bash /tmp/activate.sh "$CJ_HOST" /tmp/lobby-linux.tar.gz "$digest" "$web_digest"
   npm ci --prefix game/lobby
   curl -fsS --retry 12 --retry-all-errors "https://$CJ_HOST/health"
   node game/lobby/hosting/probe.mjs "wss://$CJ_HOST/lobby"
   ```

4. Give desktop playtesters the build from the same handoff. Visit the HTTPS root, select **Play Online → Create account**, enter the emailed code and save a character. From a second network, join with a different verified account in the packaged game. Meet at Broadway & Broome, exchange a signal and start a sprint. Sign out and sign back in with a fresh email code. Relaunch and confirm the same character rejoins. Record both platforms, mail delivery and the two-player result.

## Two-player street check

Choose different outfits and hairstyles before joining. Meet at Broadway & Broome and confirm each player sees the other's choices while walking and turning. Pick one moving car and follow its color, direction and position at the next intersection. During a pursuit, compare the patrol vehicles and helicopter on both screens. Have the first player leave, watch traffic continue, then have them rejoin and describe the same block.

A loopback test of the NYC pilot configuration connected 16 simulated clients. With 137 cars and 160 street figures in a recorded neighborhood, each of the 15 observers received all 16 published frames. This checks relay delivery. GPU frame rate and Internet performance depend on the playing devices and their networks.

## Account backups

The daily cron job writes a consistent, integrity-checked SQLite snapshot under `/var/backups/concrete-jungle/`. It retains the seven most recent daily copies on the Droplet. To restore, stop the lobby, preserve the current database and its WAL files, then use SQLite’s backup API to restore the selected snapshot into the live database before starting the service. Recovery from loss of the entire Droplet requires a copy stored off the host.

## Operate and scale

- Use the DigitalOcean CPU, memory and bandwidth graphs, the public health URL and a periodic WebSocket probe. Register a billing alert in the DigitalOcean control panel. Compare snapshot delivery, CPU, memory and outbound traffic at 8 and 16 players before adjusting `LOBBY_CAPACITY` in `/etc/concrete-jungle/lobby.env` and restarting the service. [Lobby benchmark](../README.md#capacity-and-testing)
- For a busy single room, first test a CPU/RAM resize. DigitalOcean's $12 option has 2 GiB RAM and one shared core. The $24 option has two shared cores, 4 GiB RAM and 4,000 GiB outbound transfer. A dedicated CPU may help if measured tick times vary with host load. The runtime is single-process, so extra cores are especially useful for additional independent rooms.
- For many simultaneous rooms, run independent lobby processes and add a small room directory that assigns groups to a room with available capacity. Keep each room on one process and let friends rejoin by room ID. Active world sessions and sprint leaderboards are in memory. Put purchases and account entitlements in a separate persistent service before enabling sales.
- The crowded 512-client loopback benchmark produced 52.65 Mbit/s of outgoing application data. Sustained for 30 days, that is about 15.5 TiB before transport overhead. Use real aggregate transfer when budgeting. Hosting capacity and egress are separate costs. [DigitalOcean bandwidth pricing](https://docs.digitalocean.com/products/droplets/details/pricing/)

AWS Lightsail is a reasonable comparison for a growing single room. Its $12 US Linux IPv4 bundle includes two burstable vCPUs, 2 GB RAM and 3 TB transfer. For this friends test the existing DigitalOcean account and $6 baseline keep the setup small. [AWS bundle comparison](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-bundles.html) · [Lightsail CPU baselines](https://docs.aws.amazon.com/lightsail/latest/userguide/baseline-cpu-performance.html)
