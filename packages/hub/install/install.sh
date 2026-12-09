#!/bin/sh
# Installs the in-browser hub for this user (Linux, macOS):
#   curl -fsSL __ORIGIN__/hub/install.sh | sh
# Puts the starter into ~/.local/share/in-browser-hub and a link to the command in-browser-hub into ~/.local/bin.
# The starter writes the command (it looks for the newest Node.js at every start), loads the sync process from the
# site itself (signed) and keeps both up to date. "in-browser-hub remove" takes it all off again.
set -eu

ORIGIN="${IN_BROWSER_ORIGIN:-__ORIGIN__}"
DATA="${IN_BROWSER_HUB_HOME:-${XDG_DATA_HOME:-$HOME/.local/share}/in-browser-hub}"
BIN="${IN_BROWSER_HUB_BIN:-$HOME/.local/bin}"

if ! command -v node >/dev/null 2>&1; then
	echo "Node.js 26 or newer is needed (https://nodejs.org)." >&2
	exit 1
fi
if [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 26 ]; then
	echo "Node.js 26 or newer is needed (this is $(node --version))." >&2
	exit 1
fi

mkdir -p "$DATA" "$BIN"
chmod 700 "$DATA"
curl -fsSL "$ORIGIN/hub/starter.js" -o "$DATA/starter.js.tmp"
mv "$DATA/starter.js.tmp" "$DATA/starter.js"
json() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }
printf '{"origin":"%s","bin":"%s"}\n' "$(json "$ORIGIN")" "$(json "$BIN")" > "$DATA/config.json"
# The starter writes the command into the data folder; the PATH gets a link to it
IN_BROWSER_HUB_HOME="$DATA" node "$DATA/starter.js" update
ln -sf "$DATA/in-browser-hub" "$BIN/in-browser-hub"

echo
echo "Installed. Next: in Files open the sync dialog, choose \"Add device\" and copy the link, then:"
echo "  in-browser-hub pair home \"<link>\""
echo "  in-browser-hub install home"
case ":$PATH:" in *":$BIN:"*) ;; *) echo "(Add $BIN to your PATH, or call $BIN/in-browser-hub.)" ;; esac
