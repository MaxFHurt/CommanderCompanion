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
// ARH-09..12: the budget at every price level (chunk 3; S06)
const KB = (total, adherence, measure) => { const k = K('balanced'); Object.assign(k.budget, {limit: 'total', total, adherence, measure: measure || 'outOfPocket'}); return k; };
for (const tier of ['apex', 'mid']){
  const g = L.gen("Atraxa, Praetors' Voice", {tier, contract: KB(100, 'strict')}), B = g.d.archLast.budget, c = L.cost(g.d);
  T('ARH-09', 'strict $100 at ' + tier + ': never over, legal size', B && B.cost <= 100 && c <= 100 && L.count(g.d) === 100, JSON.stringify(B) + ' lib cost $' + c);
}
{
  const g = L.gen('Edgar Markov', {tier: 'apex', contract: KB(300, 'flexible')}), B = g.d.archLast.budget;
  T('ARH-10', 'flexible $300 at Apex: within the 10% tolerance', B && B.cost <= 330 && B.cap === 330 && L.count(g.d) === 100, JSON.stringify(B));
  const m = L.gen('Ghalta, Primal Hunger', {tier: 'apex', contract: KB(400, 'strict')}), B2 = m.d.archLast.budget;
  T('ARH-11', 'the budget is used, not undershot: Ghalta, Apex, strict $400 ends between $360 and $400', B2 && B2.cost >= 360 && B2.cost <= 400, JSON.stringify(B2));
}
{
  const own = []; const pd = L.H.retail('tramplesaurus-rex'); pd.cards.forEach(e => own.push(e.n));
  const a = L.gen('Ghalta, Primal Hunger', {tier: 'mid', own, contract: KB(150, 'strict', 'outOfPocket')}), b = L.gen('Ghalta, Primal Hunger', {tier: 'mid', own, contract: KB(150, 'strict', 'value')});
  const va = a.d.archLast.budget, vb = b.d.archLast.budget;
  X.__d = b.d; const valB = run('deckCost(Object.assign({}, __d, {budget: {cmdOwned: false}}), new Set())');
  T('ARH-12', 'deck value counts owned cards too: the value build stays under $150 at full price', vb && valB <= 150.01 && vb.measure === 'value' && va.measure === 'outOfPocket', 'out of pocket ' + JSON.stringify(va) + ' / value ' + JSON.stringify(vb) + ' full price $' + valB);
}
// ARH-13: a required type rule keeps the deck's usual count of that type (owner, 6 Dec 21:30): Spider-Man sets only
{
  const PETER = 'Peter Parker // Amazing Spider-Man', S = new Set(['spm', 'spe']), CORE = ['Sol Ring', 'Arcane Signet', 'Command Tower'];
  const t0 = Date.now(), g = L.gen(PETER, {tier: 'apex', contract: K('balanced', {sources: [{types: ['creature'], sets: ['spm', 'spe'], universes: [], by: 'set', level: 4}]})}), secs = Math.round((Date.now() - t0) / 1000);
  const cre = g.d.cards.filter(e => /Creature/.test(ft(e.n))), off = cre.filter(e => !S.has(sc(e.n))), F = (g.d.archLast || {}).floor || {};
  const want = (F.want || {}).creature, lost = CORE.filter(n => !g.d.cards.some(e => e.n === n));
  T('ARH-13', 'Spider-Man sets only: creatures reach the unrestricted count, all from spm/spe, staples kept', want > 0 && cre.length >= want - 1 && !off.length && !lost.length && L.count(g.d) === 100, cre.length + ' creatures, usual ' + want + ', ' + (F.swaps || 0) + ' swaps, outside: ' + off.map(e => e.n).join(', ') + '; lost ' + lost.join(', ') + '; ' + L.count(g.d) + ' cards, ' + secs + 's');
}
// ARH-14: with the Phase 08 universe data loaded, a universe rule is met by the card itself, and '@commander' is the
// commander's default theme (owner, 6 Dec: Spider-Man for Peter Parker, one tap widens to Marvel)
{
  const fs = require('fs'), path = require('path'), F = path.join(process.argv[2] || '../candidate', 'data/universes.json');
  if (!fs.existsSync(F) || run('typeof uniIndex') !== 'function') console.log('SKIP ARH-14   universe data rules: data/universes.json and engine/universes.js are not in this build (Phase 08)');
  else {
    X.__u = JSON.parse(fs.readFileSync(F, 'utf8'));
    run('UNI_IX = uniIndex(__u)');
    const PETER = 'Peter Parker // Amazing Spider-Man';
    const g = L.gen(PETER, {tier: 'apex', contract: K('balanced', {sources: [{types: ['creature'], sets: [], universes: ['@commander'], by: 'set', level: 4}]})});
    X.__n = g.d.cards.filter(e => /Creature/.test(ft(e.n))).map(e => e.n);
    const off = run('__n.filter(n => { const c = find(n), u = c && c.oid && UNI_IX.byCard.get(c.oid); return !(u && u.has("spider-man")); })');
    T('ARH-14', 'universe data: Peter with "the commander\'s own" universe gets only Spider-Man creatures, the usual count', X.__n.length >= 12 && !off.length && L.count(g.d) === 100, X.__n.length + ' creatures; outside Spider-Man: ' + off.join(', '));
    run('UNI_IX = null');
  }
}
// ARH-15: required cards go into the build (not only kept from cuts), even ones the build would not pick
{
  const REQ = ['Darksteel Ingot', 'Mind Stone'];
  const g = L.gen('Ghalta, Primal Hunger', {tier: 'apex', contract: K('balanced', {required: REQ})});
  T('ARH-15', 'required cards are in the built deck', REQ.every(n => g.d.cards.some(e => e.n === n)) && L.count(g.d) === 100, REQ.map(n => n + ':' + g.d.cards.some(e => e.n === n)).join(', ') + '; ' + L.count(g.d) + ' cards');
}
console.log(res.filter(Boolean).length + ' passed, ' + res.filter(x => !x).length + ' failed');
process.exitCode = res.every(Boolean) ? 0 : 1;
