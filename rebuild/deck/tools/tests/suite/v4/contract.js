// V4 Phase 02 checks: profile versions (migrateProfile) and the build contract reader (contractOf), engine/contract.js.
// Usage (from proto/tests): node v4/contract.js ../candidate      Prints one line per check and "N passed, M failed".
// Profiles are shaped like the ones older builds saved (no `v`, no `drafts`; the build 168 layout with dc-era fields), built
// here from the retail fixtures so the decks are real; they stand in for saved profiles, which the repository does not hold.
const path = require('path'), fs = require('fs');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run;
const res = [];
const T = (id, what, ok, info) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + id.padEnd(10) + ' ' + what + (ok ? '' : ' — ' + String(info || '').slice(0, 400))); };
const slugs = ['wakanda-forever', 'turtle-power', 'doom-prevails', 'avengers-assemble', 'tramplesaurus-rex'];
const decks = slugs.map((s, i) => {
  const d = H.retail(s, {id: 'd' + i, name: s, tier: ['budget', 'mid', 'apex', 'budget', 'mid'][i]});
  return JSON.parse(JSON.stringify(d));
});
// extra fields older builds saved, which must come through untouched
Object.assign(decks[0], {sets: ['msh', 'msc'], setsMust: true, dismissed: ['Sol Ring'], want: [{n: 'Mana Crypt', q: 1, at: 1}], hist: [{at: 1, cards: []}], folder: 'Marvel', dtags: ['fun']});
Object.assign(decks[1], {types: ['Ninja'], typesMust: true, keys: ['flying'], budget: {total: 120, cmdOwned: true}, themeFirst: true, aimLocked: true, player: 'Sam'});
decks[2].cards[3].l = true;
const old168 = {name: 'Aaron', decks, library: {'Sol Ring': 2, 'Arcane Signet': 1}, updatedAt: 1, saveRev: 1730000000000, example: false};
const before = JSON.stringify(old168.decks);
X.__p = JSON.parse(JSON.stringify(old168));
const n1 = run('migrateProfile(__p)');
T('MIG-01', 'an old profile (no version) is brought to version ' + run('PROFILE_V') + ' in one step', n1 === 1 && X.__p.v === run('PROFILE_V'), n1);
T('MIG-02', 'its decks are unchanged, field for field', JSON.stringify(X.__p.decks) === before);
T('MIG-03', 'its library, name and save number are unchanged', JSON.stringify(X.__p.library) === JSON.stringify(old168.library) && X.__p.name === 'Aaron' && X.__p.saveRev === old168.saveRev);
T('MIG-04', 'it gains an empty drafts list', Array.isArray(X.__p.drafts) && X.__p.drafts.length === 0);
const once = JSON.stringify(X.__p);
T('MIG-05', 'migrating again changes nothing', run('migrateProfile(__p)') === 0 && JSON.stringify(X.__p) === once);
X.__q = {v: 99, decks: [], drafts: [{id: 'x', cards: []}], future: 1};
T('MIG-06', 'a profile from a newer app is left as it is', run('migrateProfile(__q)') === 0 && X.__q.v === 99 && X.__q.future === 1 && X.__q.drafts.length === 1);
X.__r = {decks: [], drafts: [{id: 'k', cards: [{n: 'Sol Ring', q: 1}]}]};
run('migrateProfile(__r)');
T('MIG-07', 'drafts already present are kept', X.__r.drafts.length === 1 && X.__r.drafts[0].id === 'k');
T('MIG-08', 'not a profile: nothing happens', run('migrateProfile(null)') === 0 && run('migrateProfile({})') === 0);
// the game side reads the same fields after migration (src/data/deck-builder.js toGameDeck)
const gameView = p => JSON.stringify(p.decks.map(d => [d.id, d.name, d.commander, d.partner || '', d.companion || '', (d.cards || []).map(e => [e.n, e.q])]));
T('MIG-09', 'what the game side reads from the decks is identical', gameView(X.__p) === gameView(old168));
// contract reader
let ok = true, why = '';
decks.forEach((d, i) => {
  X.__d = d;
  const k = run('contractOf(__d)'), dAfter = JSON.stringify(d);
  const exp = {
    level: d.tier, aims: JSON.stringify(d.aims || []), sets: JSON.stringify(d.sets || []), setMode: !(d.sets || []).length ? 'any' : d.setsMust ? 'only' : 'prefer',
    req: JSON.stringify(d.cards.filter(e => e.l).map(e => e.n)), exc: JSON.stringify(d.dismissed || [])
  };
  const got = {level: k.budget.level, aims: JSON.stringify(k.strategy.aims), sets: JSON.stringify(k.sets.codes), setMode: k.sets.mode, req: JSON.stringify(k.required), exc: JSON.stringify(k.excluded)};
  if (JSON.stringify(exp) !== JSON.stringify(got)) { ok = false; why += d.name + ' ' + JSON.stringify({exp, got}) + ' '; }
  if (dAfter !== JSON.stringify(d)) { ok = false; why += d.name + ' changed by reading; '; }
  if (k.commander !== d.commander || k.v !== 1) { ok = false; why += d.name + ' commander/v; '; }
});
T('CON-01', 'every fixture deck: the contract mirrors its price level, aims, sets, locked and ruled-out cards, and reading it changes nothing', ok, why);
X.__d = decks[1];
const k1 = run('contractOf(__d)');
T('CON-02', 'creature types, keywords, theme first, chosen aims, player and total budget come through', k1.creatureTypes.mode === 'only' && k1.creatureTypes.types[0] === 'Ninja' && k1.keywords.mode === 'prefer' && k1.strategy.themeFirst && k1.strategy.chosen && k1.player === 'Sam' && k1.budget.total === 120 && k1.budget.commanderOwned && !k1.budget.unlimited && k1.budget.perCard === 12, JSON.stringify(k1));
X.__d = decks[2];
const k2 = run('contractOf(__d)');
T('CON-03', 'Apex with no total: unlimited, no per-card cap', k2.budget.unlimited && k2.budget.perCard === null && k2.budget.total === null, JSON.stringify(k2.budget));
X.__e = Object.assign({}, decks[3], {contract: {budget: {total: 100, strict: true}, combos: 'forbid'}});
const k3 = run('contractOf(__e)');
T('CON-04', 'a deck\'s own contract overrides the old fields, part by part', k3.budget.total === 100 && k3.budget.strict === true && k3.budget.level === 'budget' && k3.combos === 'forbid' && JSON.stringify(k3.strategy.aims) === JSON.stringify(decks[3].aims), JSON.stringify(k3));
T('CON-05', 'no deck: null', run('contractOf(null)') === null);
console.log(res.filter(Boolean).length + ' passed, ' + res.filter(x => !x).length + ' failed');
process.exitCode = res.every(Boolean) ? 0 : 1;
