#!/usr/bin/env python3
# Idea synquality: reads v4/synq.js (bench) or v4/synq-corpus.js (corpus) output and prints, per setting, how well the score
# ranks decks against yardsticks that do not come from the score. Usage: synq-report.py bench|corpus file.jsonl [...]
import json, sys
from collections import defaultdict
def rank(v):
    o = sorted(range(len(v)), key=lambda i: v[i]); R = [0] * len(v); i = 0
    while i < len(o):
        j = i
        while j + 1 < len(o) and v[o[j + 1]] == v[o[i]]: j += 1
        for k in range(i, j + 1): R[o[k]] = (i + j) / 2
        i = j + 1
    return R
def spear(a, b):
    x, y = rank(a), rank(b); n = len(a); mx = (n - 1) / 2
    sxy = sum((p - mx) * (q - mx) for p, q in zip(x, y)); sx = sum((p - mx) ** 2 for p in x); sy = sum((q - mx) ** 2 for q in y)
    return sxy / (sx * sy) ** 0.5 if sx and sy else None
mean = lambda a: sum(a) / max(1, len(a))
mode = sys.argv[1]; R = [json.loads(l) for f in sys.argv[2:] for l in open(f)]
if mode == 'bench':
    V = list(R[0]['sc'].keys())
    for ne in (True, False):
        G = defaultdict(list)
        for r in R:
            if r['noedh'] == ne: G[r['cmd']].append(r)
        print('\n== built %s play data: %d decks. Mean over commanders of rank correlation (6 builds each: off/on/final x apex/budget) ==' % ('WITHOUT' if ne else 'WITH', sum(map(len, G.values()))))
        print('setting   | shown score vs: players-run  strength  staples  rank-quality | plain vs: players-run strength staples | mean shown  mean plain')
        for v in V:
            out = []
            for key in ('seen', 'plain'):
                for yk in ('inc', 'sv', 'staples', 'rankq'):
                    rs = [spear([r['sc'][v][key] for r in g], [r['y'][yk] for r in g]) for g in G.values()]
                    rs = [x for x in rs if x is not None]; out.append(mean(rs))
            A = [r for g in G.values() for r in g]
            print(v.ljust(9), '|', ' '.join('%6.2f' % x for x in out[:4]), '|', ' '.join('%6.2f' % x for x in out[4:7]), '| %5.1f %5.1f' % (mean([r['sc'][v]['seen'] for r in A]), mean([r['sc'][v]['plain'] for r in A])))
        # same commander and price level, two builds: does the score move the way the yardstick moves? (pairs where both differ)
        print('pairs of builds of one commander and price level: share where the score moves the same way as the yardstick (shown | plain)')
        for v in V:
            out = []
            for key in ('seen', 'plain'):
                for yk in ('inc', 'sv', 'staples', 'rankq'):
                    ok = n = 0
                    for g in G.values():
                        for i in range(len(g)):
                            for j in range(i):
                                a, b = g[i], g[j]
                                if a['tier'] != b['tier']: continue
                                ds = a['sc'][v][key] - b['sc'][v][key]; dy = a['y'][yk] - b['y'][yk]
                                if abs(ds) < 0.3 or dy == 0: continue
                                n += 1; ok += (ds > 0) == (dy > 0)
                    out.append('%2d/%2d' % (ok, n))
            print(v.ljust(9), '|', ' '.join(out[:4]), '|', ' '.join(out[4:]))
else:
    V = list(R[0]['sc'].keys())
    INC = {(r['cmd'], r['id']): r['inc'] for r in R if r['ctx'] == 'data'}   # players-run is measured with the play data in both contexts
    for r in R: r['inc'] = INC.get((r['cmd'], r['id']))
    for ctx in ('data', 'nodata'):
        G = defaultdict(list)
        for r in R:
            if r['ctx'] == ctx: G[r['cmd']].append(r)
        print('\n== real decks scored %s play data: %d decks, %d commanders. Mean per-commander rank correlation ==' % ('WITH' if ctx == 'data' else 'WITHOUT', sum(map(len, G.values())), len(G)))
        print('setting | shown vs: bracket  price  players-run staples | plain vs: bracket price players-run staples | synergy part (shown) vs bracket price players-run | median shown / plain | p10-p90 shown')
        for v in V:
            out = []
            for idx in (2, 0, 3):
                for yk in ('bracket', 'price', 'inc', 'staples'):
                    if idx == 3 and yk == 'staples': continue
                    rs = []
                    for g in G.values():
                        gg = [r for r in g if (r['bracket'] if yk == 'bracket' else True) and r.get(yk) is not None]
                        if len(gg) < 15: continue
                        x = spear([r['sc'][v][idx] for r in gg], [r[yk] for r in gg])
                        if x is not None: rs.append(x)
                    out.append(mean(rs))
            A = sorted(r['sc'][v][2] for g in G.values() for r in g); P = sorted(r['sc'][v][0] for g in G.values() for r in g)
            print(v.ljust(7), '|', ' '.join('%6.3f' % x for x in out[:4]), '|', ' '.join('%6.3f' % x for x in out[4:8]), '|', ' '.join('%6.3f' % x for x in out[8:]), '| %5.1f %5.1f | %5.1f-%5.1f' % (A[len(A) // 2], P[len(P) // 2], A[len(A) // 10], A[9 * len(A) // 10]))
