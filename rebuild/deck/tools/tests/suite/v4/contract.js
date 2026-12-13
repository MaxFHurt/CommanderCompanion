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
T('MIG-01', 'an old profile (no version) is brought to version ' + run('PROFILE_V') + ' (one step per version)', n1 === run('PROFILE_V') && X.__p.v === run('PROFILE_V'), n1);
T('MIG-10', 'it gains an empty list of the player\'s own Architect presets (version 2)', Array.isArray(X.__p.presets) && X.__p.presets.length === 0);
T('MIG-02', 'its decks are unchanged, field for field', JSON.stringify(X.__p.decks) === before);
T('MIG-03', 'its library, name and save number are unchanged', JSON.stringify(X.__p.library) === JSON.stringify(old168.library) && X.__p.name === 'Aaron' && X.__p.saveRev === old168.saveRev);
T('MIG-04', 'it gains an empty drafts list', Array.isArray(X.__p.drafts) && X.__p.drafts.length === 0);
const once = JSON.stringify(X.__p);
T('MIG-05', 'migrating again changes nothing', run('migrateProfile(__p)') === 0 && JSON.stringify(X.__p) === once);
X.__q = {v: 99, decks: [], drafts: [{id: 'x', cards: []}], future: 1};
T('MIG-06', 'a profile from a newer app is left as it is', run('migrateProfile(__q)') === 0 && X.__q.v === 99 && X.__q.future === 1 && X.__q.drafts.length === 1);
X.__v1 = {v: 1, decks: [{id: 'a', cards: [{n: 'Sol Ring', q: 1}]}], drafts: [{id: 'k', cards: []}]};
const v1d = JSON.stringify(X.__v1.decks), n2 = run('migrateProfile(__v1)');
T('MIG-11', 'a version 1 profile takes one step to version 2: presets added, decks and drafts untouched', n2 === 1 && X.__v1.v === 2 && Array.isArray(X.__v1.presets) && JSON.stringify(X.__v1.decks) === v1d && X.__v1.drafts.length === 1);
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
// ---------- V4 Phase 04: Deck Architect fields (contract.js archFrom / archNew / contractCheck) ----------
{
  // ARC-01: old decks get the Architect parts read from their old fields, and the old parts are unchanged
  let ok = true, why = '';
  decks.forEach(d => {
    X.__d = d;
    const k = run('contractOf(__d)');
    const P = Object.values(k.priorities);
    if (P.length !== 12 || P.some(v => v !== 2)) { ok = false; why += d.name + ' priorities; '; }
    if (k.collection.level !== 0 || k.combos.mode !== 'allowed' || k.emphasis !== null || k.bracket !== null || k.v !== 1) { ok = false; why += d.name + ' defaults; '; }
    if (k.budget.limit !== (k.budget.total != null ? 'total' : 'unlimited') || k.budget.measure !== 'outOfPocket' || k.budget.adherence !== 'flexible' || k.budget.tolerance !== null) { ok = false; why += d.name + ' budget ' + JSON.stringify(k.budget) + '; '; }
    const rows = (d.sets || []).length ? 1 : 0;
    if (k.sources.length !== rows || (rows && (k.sources[0].level !== (d.setsMust ? 4 : 2) || k.sources[0].types.includes('basic')))) { ok = false; why += d.name + ' sources; '; }
  });
  T('ARC-01', 'old decks: Architect parts read from the old fields (priorities 2, combos allowed, sets Only = level 4 row without basics)', ok, why);
  const n = run('archNew("balanced")'), b = run('archNew("budget")'), c = run('archNew("collection")'), a = run('archNew("apex")');
  T('ARC-02', 'a fresh contract: v2, unlimited, flexible 10%, collection 2, all priorities 2', n.v === 2 && n.budget.limit === 'unlimited' && n.budget.tolerance === 0.1 && n.collection.level === 2 && Object.values(n.priorities).every(v => v === 2) && n.preset === 'balanced', JSON.stringify(n));
  T('ARC-03', 'presets: Budget optimized is $100 strict out of pocket; Collection focused is owned only', b.budget.total === 100 && b.budget.adherence === 'strict' && b.budget.limit === 'total' && b.priorities.quality === 3 && c.collection.level === 4, JSON.stringify([b.budget, c.collection]));
  T('ARC-04', 'Maximize All: every priority 4, hard rules, budget and combos (Wanted by default) untouched', a.maximize && Object.values(a.priorities).every(v => v === 4) && a.budget.limit === 'unlimited' && a.collection.level === 2 && a.combos.mode === 'wanted', JSON.stringify(a));
  // Combos Wanted by default at bracket 3+ (owner, 13 Dec): a new contract wants a combo; bracket 1-2 turns the default to Allowed
  // and 3 back to Wanted; a player's own choice (no auto) is left alone
  { const z = run('archNew("balanced")'), lo = run('(() => { const k = archNew("balanced"); k.bracket = 2; return archComboAuto(k); })()'),
      hi = run('(() => { const k = archNew("balanced"); k.bracket = 2; archComboAuto(k); k.bracket = 3; return archComboAuto(k); })()'),
      mine = run('(() => { const k = archNew("balanced"); k.combos = {mode: "allowed", level: 0}; k.bracket = 4; return archComboAuto(k); })()');
    T('ARC-15', 'combos Wanted by default; bracket 1-2 makes the default Allowed, 3+ Wanted again; a chosen setting stays', z.combos.mode === 'wanted' && z.combos.auto && lo.combos.mode === 'allowed' && hi.combos.mode === 'wanted' && mine.combos.mode === 'allowed', JSON.stringify([z.combos, lo.combos, hi.combos, mine.combos])); }
  X.__e = Object.assign({}, decks[0], {contract: Object.assign(run('archNew("budget")'), {commander: decks[0].commander})});
  const ke = run('contractOf(__e)');
  T('ARC-05', 'a deck carrying an Architect contract reads as v2 with its budget', ke.v === 2 && ke.budget.adherence === 'strict' && ke.budget.total === 100 && ke.budget.level === decks[0].tier, JSON.stringify(ke.budget));
  const ty = nm => run('archTypesOf(find(' + JSON.stringify(nm) + '))');
  T('ARC-06', 'card types: artifact creature is both; basic land is basic; nonbasic land is land', JSON.stringify(ty('Solemn Simulacrum')) === '["creature","artifact"]' && JSON.stringify(ty('Forest')) === '["basic"]' && JSON.stringify(ty('Command Tower')) === '["land"]', JSON.stringify([ty('Solemn Simulacrum'), ty('Forest'), ty('Command Tower')]));
  const cmdM = decks[0].commander;
  X.__k = Object.assign(run('archNew("balanced")'), {commander: cmdM, sources: [{types: ['creature'], sets: [], universes: ['marvel'], by: 'set', level: 4}]});
  const marvelCr = run('LIB.find(c => ["msh","spm"].includes(c.sc) && /Creature/.test(frontType(c)) && !/Basic/.test(c.t)) || null');
  const hard = nm => run('archHardOk(find(' + JSON.stringify(nm) + '), __k)');
  T('ARC-07', 'a required Marvel-creatures rule: ' + (marvelCr ? marvelCr.n : '(no Marvel creature in data)') + ' passes, Llanowar Elves fails, Sol Ring and Forest pass', !!marvelCr && hard(marvelCr.n) && !hard('Llanowar Elves') && hard('Sol Ring') && hard('Forest'));
  X.__k0 = Object.assign(run('archNew("balanced")'), {commander: cmdM});
  T('ARC-08', 'a clean contract has no conflicts', run('contractCheck(__k0).conflicts.length') === 0, JSON.stringify(run('contractCheck(__k0)')));
  X.__k1 = Object.assign(run('archNew("balanced")'), {commander: cmdM, required: ['Sol Ring'], excluded: ['Sol Ring']});
  const c1 = run('contractCheck(__k1).conflicts');
  T('ARC-09', 'required and excluded at once: one conflict with two ways out', c1.length === 1 && c1[0].id.startsWith('req-exc') && c1[0].choices.length === 2, JSON.stringify(c1));
  X.__k2 = Object.assign(run('archNew("balanced")'), {commander: cmdM});
  Object.assign(X.__k2.budget, {limit: 'total', total: 0.01, adherence: 'strict'});
  const c2 = run('contractCheck(__k2).conflicts');
  X.__k2.budget.adherence = 'flexible';
  X.__k2.budget.total = run('find(' + JSON.stringify(cmdM) + ').p') / 1.05; // within the 10% leeway
  const c2f = run('contractCheck(__k2).conflicts');
  const bc = c2.find(x => x.id.startsWith('budget-cmd'));
  T('ARC-10', 'a budget below the commander\'s price is a conflict with the realistic minimum and the cheapest-deck and cheaper-commander choices (not within a flexible budget\'s leeway)', bc && /at least about \$\d+/.test(bc.text) && ['cheapest', 'cmd-cheaper', 'budget-up'].every(id => bc.choices.some(x => x.id === id)) && c2f.every(x => !x.id.startsWith('budget-cmd')), JSON.stringify(c2));
  X.__k3 = Object.assign(run('archNew("collection")'), {commander: cmdM});
  X.__own = {'Sol Ring': 1, 'Arcane Signet': 1};
  const c3 = run('contractCheck(__k3, {owned: __own}).conflicts');
  T('ARC-11', 'owned only with a 2-card library: conflict offering basics, named unowned cards, or a short draft', c3.length === 1 && c3[0].id === 'owned' && c3[0].choices.map(x => x.id).join() === 'basics,allow,short', JSON.stringify(c3));
  X.__k4 = Object.assign(run('archNew("balanced")'), {commander: cmdM, sources: [{types: ['creature'], sets: ['bot'], universes: [], by: 'set', level: 4}], combos: {mode: 'wanted', level: 4}, bracket: 2});
  const c4 = run('contractCheck(__k4).conflicts').map(x => x.id);
  T('ARC-12', 'too few creatures for a required rule, and combos wanted at bracket 2: both reported', c4.includes('src:0') && c4.includes('combo-bracket'), JSON.stringify(c4));
}
console.log(res.filter(Boolean).length + ' passed, ' + res.filter(x => !x).length + ' failed');
process.exitCode = res.every(Boolean) ? 0 : 1;
