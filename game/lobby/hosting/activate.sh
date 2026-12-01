#!/bin/bash
# Publish a verified lobby and optionally its staged web client under the same deploy lock.
set -euo pipefail
if [[ $# -lt 3 || $# -gt 4 || $EUID != 0 ]]; then
    echo 'Usage as root: activate.sh lobby.hostname lobby-linux.tar.gz SHA256 [STAGED_WEB_SHA256]' >&2
    exit 2
fi
host=$1
archive=$(realpath "$2")
digest=$3
web_digest=${4:-}
if [[ ! $host =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$ || ! $digest =~ ^[a-f0-9]{64}$ ]]; then
    echo 'Supply a public DNS name and the release archive SHA-256.' >&2
    exit 2
fi
printf '%s  %s\n' "$digest" "$archive" | sha256sum --check
root=/opt/concrete-jungle
install -d "$root/releases" /etc/concrete-jungle
exec 9>"$root/deploy.lock"
flock 9
if [[ -e "$root/game" && ! -L "$root/game" ]]; then
    echo "$root/game already contains an unmanaged deployment." >&2
    exit 1
fi
stage=$(mktemp -d "$root/releases/.stage.XXXXXXXX")
web_stage=''
previous=''
if [[ -L "$root/game" ]]; then previous=$(realpath -e "$root/game"); fi
switched=0
cleanup() {
    local result=$?
    set +e
    if (( result != 0 && switched )); then
        if [[ -n "$previous" ]]; then
            ln -s "$previous" "$stage/rollback"
            mv -Tf "$stage/rollback" "$root/game"
            install -m 644 "$previous/lobby/concrete-jungle-lobby.service" /etc/systemd/system/
            systemctl daemon-reload
            systemctl restart concrete-jungle-lobby
        else
            systemctl stop concrete-jungle-lobby
            unlink "$root/game"
        fi
    fi
    if [[ -n "$web_stage" ]]; then rm -rf "$web_stage"; fi
    rm -rf "$stage"
    return "$result"
}
trap cleanup EXIT
if [[ -n "$web_digest" ]]; then
    web_root=/srv/concrete-jungle
    if [[ ! $web_digest =~ ^[a-f0-9]{64}$ || ! -f "$web_root/releases/$web_digest/index.html" ]]; then
        echo 'Stage the matching verified web archive before activation.' >&2
        exit 1
    fi
    web_stage=$(mktemp -d "$web_root/releases/.activate.XXXXXXXX")
    ln -s "$web_root/releases/$web_digest" "$web_stage/web"
fi
release="$root/releases/$digest"
if [[ ! -d "$release" ]]; then
    tar --no-same-owner -xzf "$archive" -C "$stage"
    npm ci --omit=dev --prefix "$stage/game/lobby"
    mkdir "$stage/release"
    mv "$stage/game" "$stage/release/game"
    mv "$stage/release" "$release"
fi
if [[ ! -e /etc/concrete-jungle/lobby.env ]]; then
    (umask 077; printf 'LOBBY_CAPACITY=16\n' >/etc/concrete-jungle/lobby.env)
fi
chmod 600 /etc/concrete-jungle/lobby.env
sed -i '/^PUBLIC_ORIGIN=/d' /etc/concrete-jungle/lobby.env
printf 'PUBLIC_ORIGIN=https://%s\n' "$host" >> /etc/concrete-jungle/lobby.env
cat > "$stage/Caddyfile" <<CADDY
$host {
    encode zstd gzip
    header X-Robots-Tag "noindex, nofollow"
    @lobby path /lobby /health /account/*
    handle @lobby {
        reverse_proxy 127.0.0.1:8787
    }
    handle {
        root * /srv/concrete-jungle/web
        file_server
    }
}
CADDY
caddy validate --config "$stage/Caddyfile" --adapter caddyfile
ln -s "$release/game" "$stage/current"
mv -Tf "$stage/current" "$root/game"
switched=1
install -m 644 "$release/game/lobby/concrete-jungle-lobby.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable concrete-jungle-lobby
systemctl restart concrete-jungle-lobby
curl -fsS --retry 8 --retry-connrefused --max-time 5 http://127.0.0.1:8787/health
probe="$release/game/lobby/hosting/probe.mjs"
if [[ -n "$web_digest" || -f "$probe" ]]; then
    node "$probe" ws://127.0.0.1:8787/lobby
fi
if [[ ! -e /etc/caddy/Caddyfile.before-concrete-jungle ]]; then
    cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.before-concrete-jungle
fi
install -m 644 "$stage/Caddyfile" /etc/caddy/Caddyfile
systemctl enable --now caddy
systemctl reload caddy
install -m 700 "$root/game/lobby/hosting/backup-accounts" /etc/cron.daily/concrete-jungle-accounts
if [[ -n "$web_stage" ]]; then mv -Tf "$web_stage/web" "$web_root/web"; fi
switched=0
printf '\nLobby ready on host. Verify https://%s/health and wss://%s/lobby from another network.\n' "$host" "$host"
