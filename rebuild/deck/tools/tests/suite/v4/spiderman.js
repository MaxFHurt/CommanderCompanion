// V4 mandatory regression benchmark: Peter Parker // Amazing Spider-Man (owner's directive, section 6; scenarios 1-3).
// The back face gives each legendary spell you cast (one or more colours) web-slinging {G}{W}{U}: cast it by also returning a
// tapped creature you control to hand. A deck for it wants legendary spells, cheap creatures worth recasting, and enter or cast
// payoffs; returning your own permanents is a cost, and a returned token is gone.
// Phase 02: recorded as a KNOWN GAP (the Phase 01 audit, section 4, found the engine misses all three); exits 0 and prints
// the numbers. STRICT=1 makes the gaps fail (Phase 03 turns it on). Thresholds are the audit's proposals (owner decision 7).
// Usage (from proto/tests): node v4/spiderman.js ../candidate        Runs without EDHREC data (the frozen snapshot has no page
// for this commander), Apex, once with the engine's own aims and once aimed at the re-cast plan.
const path = require('path');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run;
const NAME = 'Peter Parker // Amazing Spider-Man', STRICT = !!process.env.STRICT;
H.edh(NAME);
X.__n = NAME;
const gen = aims => {
  X.__aims = aims || null;
  return JSON.parse(run(`(() => { const d = {id:'g', name:'g', format:'commander', commander:'', tier:'apex', aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[], auto:'commander'}; setCommander(d, __n);
    if (__aims) d.aims = __aims.slice();
    const plan = buildPlan(d, [], null, new Set()); d.cards = []; plan.forEach(s => addCard(d, s.a, s.q));
    const own = /return (?:target|up to \\w+|another|each|all)?[^.]*(?:creature|permanent|nonland permanent)s?[^.]*you (?:control|own)[^.]*to (?:its|their) owner(?:'|’)s? hands?|return [^.]*you control to (?:its|their|your) (?:owner(?:'|’)s? )?hands?|\\bweb-slinging\\b|\\bninjutsu\\b/i;
    const rows = d.cards.map(e => { const c = find(e.n), t = tags(c), ft = frontType(c), o = c.o || '';
      return {n: e.n, q: e.q, land: !!t.land, leg: /Legendary/.test(ft), cre: /Creature/.test(ft), mv: c.cmc, own: own.test(o),
        etb: /When(?:ever)? [^.]{0,80}\\benters\\b|When you cast (?:this spell|CARDNAME)|whenever you cast/i.test(o)}; });
    return JSON.stringify({aims: d.aims, rows, facts: planFacts(find(__n)).map(f => f.code)}); })()`));
};
const res = [];
const T = (id, what, ok, info) => { res.push(ok); console.log((ok ? 'PASS ' : STRICT ? 'FAIL ' : 'GAP  ') + id.padEnd(8) + ' ' + what + ' — ' + info); };
const a = gen(null), b = gen(['plan:recast']);
const spells = r => r.rows.filter(x => !x.land);
// 1. the commander's real mechanic is read: some fact of the commander says legendary spells gain web-slinging (or a re-cast
//    give from its own text); every face is read, but the static grant "has web-slinging" is not recognised yet
const webFact = a.facts.some(f => /^gth/.test(f));
T('SPM-01', 'commander read as granting web-slinging (a return-to-hand give in its facts)', webFact, 'facts ' + a.facts.join(' '));
// 2. legendary spells: the cards web-slinging works on
const leg = spells(a).filter(x => x.leg).length;
T('SPM-02', 'at least 15 legendary nonland cards (own aims)', leg >= 15, leg + ' legendary of ' + spells(a).length + ' nonland; aims ' + a.aims.join(','));
// 3. cheap creatures worth recasting: enter or cast value at mana value 3 or less
const cheap = r => spells(r).filter(x => x.cre && x.mv <= 3 && x.etb).length;
T('SPM-03', 'at least 12 cheap creatures with enter or cast value (own aims)', cheap(a) >= 12, cheap(a) + ' found');
// 4. no unproductive bounce, even when aimed at the re-cast plan
const ownB = spells(b).filter(x => x.own).length;
T('SPM-04', 'at most 3 cards that return your own permanents when aimed at re-casting', ownB <= 3, ownB + ' found: ' + spells(b).filter(x => x.own).map(x => x.n).join(', '));
const gaps = res.filter(x => !x).length;
console.log(res.filter(Boolean).length + ' passed, ' + (STRICT ? gaps + ' failed' : '0 failed, ' + gaps + ' known gaps'));
process.exitCode = STRICT && gaps ? 1 : 0;
