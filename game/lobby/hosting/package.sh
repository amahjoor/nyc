#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
archive=${1:-output/steam/handoff/lobby-linux.tar.gz}
mkdir -p "$(dirname "$archive")"
# Collect the same ES modules Node loads when it builds a real shop floor for the lobby.
modules=$(node --input-type=module <<'JS'
import {registerHooks} from 'node:module';
import {relative} from 'node:path';
import {fileURLToPath} from 'node:url';
const paths=new Set();
registerHooks({resolve(spec,ctx,next){
  const result=next(spec,ctx);
  if(result.url.startsWith('file:')){
    const file=relative(process.cwd(),fileURLToPath(result.url));
    if(file.startsWith('game/dist/'))paths.add(file);
  }
  return result;
}});
await import('./game/lobby/server.mjs');
process.stdout.write([...paths].join('\n'));
JS
)
tar -czf "$archive" game/package.json \
  game/lobby/{package.json,package-lock.json,accounts.mjs,account-mail.mjs,server.mjs,pickup-sessions.mjs,slice-sessions.mjs,pizza-places.mjs,README.md,concrete-jungle-lobby.service} \
  game/dist/{places,shops,courts.json} game/dist/human/human.json game/lobby/hosting/{backup-accounts,probe.mjs} \
  -T - <<<"$modules"
