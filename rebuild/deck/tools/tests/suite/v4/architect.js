// V4 Phase 04 chunk 2: the Deck Architect's hard rules while building (contract.js archOk / archEnforce, library.js mustOk).
// Usage (from proto/tests, after setup.sh): node v4/architect.js ../candidate      One line per check; "N passed, M failed".
// Generates real decks through the same path as v4reg (lib.js gen) with an Architect contract on the deck.
const L = require('../v4reg/lib.js')(process.argv[2] || '../candidate'), run = L.run, X = L.X;
const res = [];
const T = (id, what, ok, info) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + id.padEnd(8) + ' ' + what + (info ? ' — ' + String(info).slice(0, 300) : '')); };
const K = (preset, extra) => Object.assign(run('archNew(' + JSON.stringify(preset || 'balanced') + ')'), extra || {});
const list = d => d.cards.map(e => e.n + 'x' + e.q).sort().join('|');
const nonbasic = d => d.cards.filter(e => !run('isBasic(' + JSON.stringify(e.n) + ')'));
const ft = n => run('(c => c ? frontType(c) : "")(find(' + JSON.stringify(n) + '))');
const sc = n => run('(c => c ? c.sc : "")(find(' + JSON.stringify(n) + '))');

// ARH-01: identity: a contract with no hard rule builds the same deck as no contract (Atraxa, Ghalta; Apex and Budget)
for (const [n, tier] of [["Atraxa, Praetors' Voice", 'apex'], ['Ghalta, Primal Hunger', 'budget']]){
  const a = L.gen(n, {tier}), b = L.gen(n, {tier, contract: K('balanced')});
  T('ARH-01', n + ' (' + tier + '): a contract without hard rules changes nothing', list(a.d) === list(b.d) && L.count(b.d) === 100, list(a.d) === list(b.d) ? '' : 'decks differ');
}
// ARH-02: strict owned only (S08): Captain America from five precons' cards
{
  const own = [];
  for (const f of ['avengers-assemble', 'doom-prevails', 'tramplesaurus-rex', 'turtle-power', 'wakanda-forever']) { const pd = L.H.retail(f); pd.cards.forEach(e => own.push(e.n)); [pd.commander, pd.partner].filter(Boolean).forEach(n => own.push(n)); }
  const ownSet = new Set(own.map(x => x.toLowerCase()));
  const g = L.gen('Captain America, Team Leader', {tier: 'apex', own, contract: K('collection')});
  const bad = nonbasic(g.d).filter(e => !ownSet.has(e.n.toLowerCase()));
  T('ARH-02', 'owned only: every nonbasic card is from the collection', !bad.length, bad.length + ' unowned: ' + bad.map(e => e.n).join(', ') + '; ' + L.count(g.d) + ' cards, short ' + (g.d.archLast || {}).short);
  T('ARH-03', 'owned only: a shortfall is reported, never filled with unowned cards', g.d.archLast && L.count(g.d) + 0 === 100 - g.d.archLast.short, JSON.stringify(g.d.archLast));
}
// ARH-04/05: creatures from the Marvel universe only, everything else from any set (S04, S05)
{
  const PETER = 'Peter Parker // Amazing Spider-Man';
  const g = L.gen(PETER, {tier: 'apex', contract: K('balanced', {sources: [{types: ['creature'], sets: [], universes: ['marvel'], by: 'set', level: 4}]})});
  const M = new Set(['msh', 'msc', 'spm', 'spe']);
  const cre = g.d.cards.filter(e => /Creature/.test(ft(e.n))), off = cre.filter(e => !M.has(sc(e.n)));
  const sup = g.d.cards.filter(e => !/Creature|Land/.test(ft(e.n))), free = sup.filter(e => !M.has(sc(e.n)));
  T('ARH-04', 'creatures-only Marvel rule: every creature is Marvel', cre.length > 0 && !off.length, cre.length + ' creatures; outside: ' + off.map(e => e.n).join(', '));
  T('ARH-05', 'the same rule leaves support cards free to come from any set', free.length > 0, free.length + ' of ' + sup.length + ' noncreature spells from outside; ' + L.count(g.d) + ' cards, short ' + (g.d.archLast || {}).short);
}
// ARH-06: combos Off (S09): no complete combo in Apex decks that have them otherwise
{
  let before = 0, after = 0, seen = [];
  for (const n of ["Atraxa, Praetors' Voice", 'Urza, Chief Artificer', 'Kardur, Doomscourge', 'Wilhelt, the Rotcleaver']){
    const a = L.gen(n, {tier: 'apex'}), b = L.gen(n, {tier: 'apex', contract: K('balanced', {combos: {mode: 'off', level: 0}})});
    const ca = L.combos(a.d).full.length, cb = L.combos(b.d).full.length;
    before += ca; after += cb; seen.push(n.split(',')[0] + ' ' + ca + '->' + cb + ' (' + L.count(b.d) + ' cards)');
  }
  T('ARH-06', 'combos Off: no complete combo in 4 Apex decks', after === 0, seen.join('; '));
  T('ARH-07', 'combos Off was tested against decks that do have combos', before > 0, before + ' complete combos without the rule');
}
// ARH-08: excluded cards never appear
{
  const g = L.gen("Atraxa, Praetors' Voice", {tier: 'apex', contract: K('balanced', {excluded: ['Sol Ring', 'Arcane Signet', 'Command Tower']})});
  const hit = g.d.cards.filter(e => ['Sol Ring', 'Arcane Signet', 'Command Tower'].includes(e.n));
  T('ARH-08', 'excluded cards stay out', !hit.length && L.count(g.d) === 100, hit.map(e => e.n).join(', ') + ' ' + L.count(g.d) + ' cards');
}
console.log(res.filter(Boolean).length + ' passed, ' + res.filter(x => !x).length + ' failed');
process.exitCode = res.every(Boolean) ? 0 : 1;
