#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
mkdir -p output/steam/handoff
tar -czf output/steam/handoff/lobby-linux.tar.gz game/package.json \
  game/lobby/{package.json,package-lock.json,accounts.mjs,server.mjs,README.md,concrete-jungle-lobby.service} \
  game/dist/{lobby-protocol,shared-scene,human-designs,body-designs,body,human-looks,archive-collection}.js \
  game/dist/human/human.json game/lobby/hosting/backup-accounts
