#!/bin/sh
# EDHREC pages the scorebias probes need and the snapshot lacks (7 of the 8 Phase 03 benchmark commanders): the commander
# page into proto/data3/edhrec (read with EDHX=data3/edhrec) and its first three theme pages into proto/data2/themes.
# Run from proto/tests: sh scorebias/fetch.sh
set -e
mkdir -p ../data3/edhrec ../data2/themes
f() { s=$1; shift; curl -sSf -m 30 -o ../data3/edhrec/$s.json https://json.edhrec.com/pages/commanders/$s.json
  for t in "$@"; do curl -sSf -m 30 -o ../data2/themes/${s}__$t.json https://json.edhrec.com/pages/commanders/$s/$t.json; done; echo "$s"; }
f peter-parker legends historic web-slinging
f korvold-fae-cursed-king aristocrats sacrifice tokens
f oloro-ageless-ascetic lifegain control combo
f tatyova-benthic-druid lands-matter landfall ramp
f anje-falkenrath madness discard combo
f kozilek-the-great-distortion eldrazi artifacts ramp
f jodah-the-unifier legends historic cascade
