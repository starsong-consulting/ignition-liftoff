#!/usr/bin/env bash
# Builds the panes web client at the commit pinned in web-ui.ref and prints the path of the build.
# The checkout lives outside the job workspace so that installs and turbo caches carry over between runs.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
ref=$(tr -d '[:space:]' < "$root/web-ui.ref")
src=${WEB_UI_SOURCE:-$HOME/ignition-liftoff/rocket.chat}

if [ ! -d "$src/.git" ]; then
  git clone --filter=blob:none https://github.com/starsong-consulting/ignition-liftoff-web-ui.git "$src" >&2
fi
git -C "$src" fetch --quiet origin "$ref"
git -C "$src" checkout --quiet --detach "$ref"

cd "$src"
corepack yarn install --immutable >&2
corepack yarn turbo run build --filter='@rocket.chat/meteor^...' >&2
(cd apps/meteor && corepack yarn build:vite >&2)

echo "$src/apps/meteor/vite/dist"
