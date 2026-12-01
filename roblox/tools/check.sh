#!/usr/bin/env bash
# Everything that can be checked without Roblox: formatting, lint, types, unit tests and the build.
#   tools/check.sh            check
#   tools/check.sh --cloud    also publish to the place in .env and run the tests on Roblox's servers
set -euo pipefail
cd "$(dirname "$0")/.."
B=.tools/bin
echo "== format";  $B/stylua --check src tests/lune tools/bake/pack.luau
echo "== lint";    $B/selene src
echo "== types";   $B/rojo sourcemap default.project.json -o sourcemap.json >/dev/null
out=$($B/luau-lsp analyze --sourcemap sourcemap.json --definitions "@roblox=.tools/types/globalTypes.d.luau" --base-luaurc .luaurc src 2>&1 | grep -v -E '^\[(INFO|WARN)\]' || true)
if [ -n "$out" ]; then echo "$out"; exit 1; fi
echo "== bake tests";    node --test tests/*.test.mjs 2>&1 | tail -8
echo "== handling test"; node tests/vehicle-reference.mjs && $B/lune run tests/lune/vehicle.luau
echo "== build";   $B/rojo build default.project.json -o build/ConcreteJungle.rbxl
if [ "${1:-}" = "--cloud" ]; then
  echo "== publish"; node tools/cloud.mjs publish build/ConcreteJungle.rbxl | cut -c1-90
  for t in server client traffic; do echo "== cloud: $t"; node tools/cloud.mjs run tests/cloud/$t.luau; done
fi
echo "all checks passed"
