# Power reading probe: which signals track declared bracket, and how well a reading predicts it (leave-one-commander-out).
# python3 powerread/ana.py [feat.json]   (run from proto/tests; needs numpy, scipy, scikit-learn)
import json, sys, math, collections, warnings
warnings.filterwarnings('ignore')
import numpy as np
from scipy.stats import spearmanr
F = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'powerread/feat.json'))
def agg(d):
    sp = d['sp']; n = max(1, len(sp)); m = lambda k: sum(s[k] for s in sp) / n
    g0 = sorted((s['g0'] for s in sp), reverse=True)
    return dict(gc=d['gc'], mld=d['mld'], turns=d['turns'], combos=min(d['combos'], 5), fast=d['fast'], fastx=d['fastx'], tutor=sum(s['tutor'] for s in sp),
        lprice=math.log1p(d['price']), avg=d['avg'], lands=d['lands'], cheapRamp=d['cheapRamp'], q=m('q'), top100=sum(s['r'] and s['r'] <= 100 for s in sp) / n,
        top500=sum(s['r'] and s['r'] <= 500 for s in sp) / n, g0=m('g0'), g1=m('g1'), g0top20=sum(g0[:20]) / 20, g0hi=sum(x >= 25 for x in g0) / n,
        loc=m('loc'), keep=m('keep'), inc=m('inc'), syn=m('syn'), ctr=sum(s['ctr'] for s in sp), rem=sum(s['rem'] for s in sp), draw=sum(s['draw'] for s in sp), stax=sum(s['stax'] for s in sp), app=d['bracketApp'])
X = [agg(d) for d in F]; y = np.array([d['bracket'] for d in F]); cmd = np.array([d['cmd'] for d in F]); keys = list(X[0])
M = np.array([[x[k] for k in keys] for x in X], float)
cmds = sorted(set(cmd))
def within(v, yy=y, mask=None):
    r = []
    for c in cmds:
        i = (cmd == c) if mask is None else (cmd == c) & mask
        if i.sum() >= 12 and len(set(yy[i])) > 1: r.append(spearmanr(v[i], yy[i])[0])
    return np.nanmean(r), sum(x < 0 for x in r), len(r)
print('decks', len(F), dict(collections.Counter(y.tolist())), 'commanders', len(cmds))
print('\n1. Each signal against declared bracket: rho all decks | mean rho within commander | within commander, same app bracket (2 and 3)')
app = M[:, keys.index('app')]
for j, k in enumerate(keys):
    a = spearmanr(M[:, j], y)[0]; w = within(M[:, j]); s2 = within(M[:, j], mask=app == 2); s3 = within(M[:, j], mask=app == 3)
    print(f'  {k:10s} {a:6.3f} | {w[0]:6.3f} ({w[1]}/{w[2]} neg) | app2 {s2[0]:6.3f}  app3 {s3[0]:6.3f}')
# --- models, leave one commander out
from sklearn.linear_model import LogisticRegression, LinearRegression
from sklearn.preprocessing import StandardScaler
yc = np.clip(y, 2, 4)  # 1 and 5 are 11 decks of 1,869: folded into 2 and 4 for fitting, scored against the declared value
def cv(cols, kind='ord'):
    J = [keys.index(k) for k in cols]; P = np.zeros(len(y)); S = np.zeros(len(y))
    for c in cmds:
        te = cmd == c; tr = ~te; sc = StandardScaler().fit(M[tr][:, J])
        if kind == 'lin':
            m = LinearRegression().fit(sc.transform(M[tr][:, J]), yc[tr]); s = m.predict(sc.transform(M[te][:, J]))
            # cut points chosen on the training decks to match their bracket shares
            st = m.predict(sc.transform(M[tr][:, J])); q2 = np.quantile(st, np.mean(yc[tr] <= 2)); q3 = np.quantile(st, np.mean(yc[tr] <= 3))
            P[te] = np.where(s <= q2, 2, np.where(s <= q3, 3, 4)); S[te] = s
        else:
            m = LogisticRegression(max_iter=2000, C=1.0).fit(sc.transform(M[tr][:, J]), yc[tr]); pr = m.predict_proba(sc.transform(M[te][:, J]))
            S[te] = pr @ m.classes_; P[te] = m.classes_[pr.argmax(1)]
    return P, S
def rep(name, P, S):
    acc = np.mean(P == y); w1 = np.mean(abs(P - y) <= 1); mae = np.mean(abs(P - y))
    rec = {b: np.mean(P[y == b] == b) for b in (2, 3, 4)}; r = spearmanr(S, y)[0]; w = within(S)
    r2 = within(S, mask=app == 2)[0]; r3 = within(S, mask=app == 3)[0]
    print(f'  {name:34s} acc {acc:.3f}  mae {mae:.3f}  recall 2/3/4 {rec[2]:.2f}/{rec[3]:.2f}/{rec[4]:.2f}  rho {r:.3f}  within-cmd {w[0]:.3f}  same app 2: {r2:.3f}  app 3: {r3:.3f}')
    return acc
print('\n2. Predicting declared bracket, each commander scored by a model fitted on the other 25')
P0 = app.copy(); rep('app now (Game Changers, MLD)', P0, app + 0.0)
sets = {'price only': ['lprice'], 'staples (q, top500)': ['q', 'top500'], 'strength (g0, g0top20)': ['g0', 'g0top20', 'g0hi'],
  'GC + MLD + turns': ['gc', 'mld', 'turns'],
  'GC + price': ['gc', 'mld', 'lprice'],
  'GC + staples + strength + price': ['gc', 'mld', 'turns', 'q', 'top500', 'g0', 'g0top20', 'lprice'],
  'all global signals': ['gc', 'mld', 'turns', 'combos', 'fast', 'fastx', 'tutor', 'lprice', 'avg', 'lands', 'cheapRamp', 'q', 'top100', 'top500', 'g0', 'g1', 'g0top20', 'g0hi', 'ctr', 'rem', 'draw', 'stax'],
  'all + commander play data': ['gc', 'mld', 'turns', 'combos', 'fast', 'fastx', 'tutor', 'lprice', 'avg', 'lands', 'cheapRamp', 'q', 'top100', 'top500', 'g0', 'g1', 'g0top20', 'g0hi', 'ctr', 'rem', 'draw', 'stax', 'loc', 'keep', 'inc', 'syn']}
for k, cols in sets.items():
    for kind in ('ord', 'lin'):
        P, S = cv(cols, kind); rep(k + (' [lin]' if kind == 'lin' else ''), P, S)
if len(sys.argv) > 2:
    cols = sets[sys.argv[2]]; J = [keys.index(k) for k in cols]; sc = StandardScaler().fit(M[:, J]); m = LinearRegression().fit(sc.transform(M[:, J]), yc)
    print('\nlinear fit on all decks, per SD:', {k: round(c, 3) for k, c in zip(cols, m.coef_)}, 'means', dict(zip(cols, sc.mean_.round(3))), 'sd', dict(zip(cols, sc.scale_.round(3))), 'b', round(m.intercept_, 3))
# 3. Hybrid: keep the Game Changer bracket, and let the other signals move a deck up one step within it
print('\n3. App bracket, moved up one when the other signals say so (fitted per app bracket, leave one commander out)')
G = ['combos', 'fastx', 'tutor', 'lprice', 'avg', 'lands', 'q', 'top500', 'g0', 'g0top20', 'g0hi', 'ctr', 'turns']
J = [keys.index(k) for k in G]
for thr in (0.5, 0.6):
    P = app.copy(); S = np.zeros(len(y))
    for c in cmds:
        te = cmd == c; tr = ~te
        for a in (2, 3):
            ta = tr & (app == a); ea = te & (app == a)
            if not ea.any(): continue
            sc = StandardScaler().fit(M[ta][:, J]); m = LogisticRegression(max_iter=2000).fit(sc.transform(M[ta][:, J]), (y[ta] > a).astype(int))
            p = m.predict_proba(sc.transform(M[ea][:, J]))[:, 1]; S[ea] = p; P[ea] = np.where(p > thr, a + 1, a)
    moved = np.mean(P != app); acc = np.mean(P == y)
    up_ok = np.mean((y[P != app] > app[P != app])) if (P != app).any() else 0
    print(f'  cut {thr}: acc {acc:.3f} (app now {np.mean(app == y):.3f}); decks moved {moved:.3f}, of those declared higher {up_ok:.2f}')
    for a in (2, 3):
        i = app == a; from sklearn.metrics import roc_auc_score
        print(f'    app {a}: AUC telling declared-higher from declared-{a} {roc_auc_score((y[i] > a).astype(int), S[i]):.3f}  (share declared higher {np.mean(y[i] > a):.2f})')
