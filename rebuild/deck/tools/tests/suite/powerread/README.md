# Power reading probes (ideas/powerread, 7 Dec 2026)

Can a power reading (estimated bracket) built from staple use, strong-deck play and price predict the brackets real players
declare? Run from `proto/tests` after `setup.sh` (copy this folder there):

    node powerread/feat.js                 # powerread/feat.json: per-deck signals, 1,869 corpus decks with a declared bracket (8 s)
    NODATA=1 node powerread/feat.js        # powerread/feat-nodata.json: the same without the commander's EDHREC page
    python3 powerread/ana.py [feat.json]   # signals vs bracket, leave-one-commander-out models (numpy, scipy, scikit-learn)

Results: `rebuild/V4/powerread.md`; raw output of 7 Dec in `results-7dec.txt`.
