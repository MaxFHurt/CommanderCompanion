#!/bin/sh
# sr.sh <deck-dir> <out-dir> : the 32 benchmark decks (8 commanders x apex/budget x with/without play data), 4 jobs side by side
# Setup: sh tools/tests/suite/setup.sh <work>; curl the 8 benchmark EDHREC pages into <work>/proto/data2/edhrec (see scorereview.js);
# strength files from the card-data branch of MaxFHurt/Deck-Companion (strength.json.gz, strength/) into STRDIR. Baseline runs: /mnt/project-files/scorereview/on_*.jsonl.gz
D=$1; O=$2; mkdir -p $O; rm -f $O/*.jsonl; cd ${TESTS:-/home/user/dc-test/proto/tests}
export STRDIR=${STRDIR:-/home/user/dc-test/str}
NOEDH=1 node v4/scorereview.js $D $O/on_no.jsonl > $O/no.log 2>&1 &
ONLY=peter node v4/scorereview.js $D $O/e1.jsonl > $O/e1.log 2>&1 && ONLY=korvold node v4/scorereview.js $D $O/e1.jsonl >> $O/e1.log 2>&1 && ONLY=oloro node v4/scorereview.js $D $O/e1.jsonl >> $O/e1.log 2>&1 &
ONLY=tatyova node v4/scorereview.js $D $O/e2.jsonl > $O/e2.log 2>&1 && ONLY=anje node v4/scorereview.js $D $O/e2.jsonl >> $O/e2.log 2>&1 && ONLY=atraxa node v4/scorereview.js $D $O/e2.jsonl >> $O/e2.log 2>&1 &
ONLY=kozilek node v4/scorereview.js $D $O/e3.jsonl > $O/e3.log 2>&1 && ONLY=jodah node v4/scorereview.js $D $O/e3.jsonl >> $O/e3.log 2>&1 &
wait
cat $O/e1.jsonl $O/e2.jsonl $O/e3.jsonl > $O/on_edh.jsonl
echo done
