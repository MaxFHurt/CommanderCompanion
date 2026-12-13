#!/bin/sh
# The shown version is the same everywhere (idea versionlabel, owner approved 13 Dec): src/version.js SHOWN_VERSION (home and game
# Settings), deck/index.html window.VERSION (the Deck Builder label, ui/boot.js) and deck/version.json. release.sh writes all three;
# tools/build.sh runs this and stops on a difference. Exit 1 when they differ.
R=$(cd "$(dirname "$0")/../.." && pwd)
A=$(sed -n "s/.*SHOWN_VERSION = '\([0-9.]*\)'.*/\1/p" "$R/src/version.js")
B=$(sed -n "s/.*window.VERSION = '\([0-9.]*\)'.*/\1/p" "$R/deck/index.html")
C=$(sed -n 's/.*"version": *"\([0-9.]*\)".*/\1/p' "$R/deck/version.json")
if [ -n "$A" ] && [ "$A" = "$B" ] && [ "$A" = "$C" ]; then echo "versioncheck: $A everywhere"; exit 0; fi
echo "versioncheck: shown versions differ: src/version.js '$A', deck/index.html '$B', deck/version.json '$C'"; exit 1
