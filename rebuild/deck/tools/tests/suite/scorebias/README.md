# Score bias probes (ideas/scorebias, 6 Dec 2026)

Measures whether the deck score is fair to decks built around their commander, and the `UP.qCmd` candidate
(`engine/score.js` qcVal). Run from `proto/tests` after `setup.sh`, one at a time, with `EDHX=data3/edhrec`:

    sh scorebias/fetch.sh                       # play data for the 7 benchmark commanders the snapshot lacks
    cd scorebias
    node gen.js ../../candidate decks.json      # app builds of the 8 benchmark commanders, with and without play data (UP='{"qCmd":0.4}' to set)
    node mk.js                                  # decks4.json: adds "cons" (the spells most of the commander's players run) and "good" (the most played spells overall)
    node genold.js                              # decks5.json: adds "noold" (no-data build with the Phase 03 strategy group off)
    CTX=data OUT=base4.json node score.js ../../candidate decks4.json   # shown score, plain score, swap-scale score, agreement
    node feat.js bench data,nodata ; node feat.js corpus                # per-spell features: benchmark decks, 2,600 real decks
    node ana3.js data v3.js [variant,...]       # formula variants offline: anchors, rho with bracket / price / agreement, benchmark table
    node proxy.js ; node fit.js                 # can play rate be told without play data? (49 commanders)

Results of 6 Dec are in `rebuild/V4/scorebias.md`.
