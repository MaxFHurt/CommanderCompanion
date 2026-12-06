// V4 Phase 03 plan checks (design: https://claude.ai/artifact/Wu86NsFdqKake9Ap1vRBR6, section 10). Generalises v4/spiderman.js:
// for each benchmark commander, generate a deck and check that it holds what its strategy needs and avoids what wastes it.
// The checks are counted from card text (not from the engine's own facts), so an engine change cannot grade itself.
// Usage (from proto/tests):  node v4/strategy.js ../candidate [commander-substring] [> out.json via JSON=1]
//   TIERS=apex,budget (default apex)   NOEDH=1 (build without the commander's EDHREC page)   UP='{"ledger":1}' (settings)
//   STRICT=1: exit 1 when a check fails (Phase 03 turns it on per chunk).   JSON=1: one JSON line per deck instead of text.
const path = require('path');
const H = require('../h.js')(path.resolve(process.argv[2] || '../candidate')), X = H.ctx, run = H.run;
const only = (process.argv[3] || '').toLowerCase(), TIERS = (process.env.TIERS || 'apex').split(','), STRICT = !!process.env.STRICT, JSONOUT = !!process.env.JSON;
if (process.env.UP) { X.__up = JSON.parse(process.env.UP); run('Object.assign(UP, __up)'); }

// card-text classifiers (o = oracle text of all faces, t = front type line, mv = mana value)
const RX = {
  etb: /When(?:ever)? [^.]{0,80}\benters\b|When you cast (?:this spell|CARDNAME)/i,
  // returns your own permanent to hand as an effect or cost; keyword lines (web-slinging, ninjutsu: the card's own alt cost) are left out
  ownBounce: /return (?:target|up to \w+|another|each|all|a|an)?[^.]*?(?:creature|permanent|artifact|enchantment|land)s?[^.]*?you (?:control|own)[^.]*?to (?:its|their|your) (?:owner(?:'|’)s? )?hands?/i,
  sacOutlet: /(?:^|\n)[^\n:]*\bSacrifice (?:a|an|another|one or more|two|X)\b[^\n:]*:/i,
  fodder: /\bcreate[^.]*\b(?:Treasure|Food|Clue|Blood|Map|token)s?\b|Search your library for [^.]*land card[^.]*onto the battlefield/i,
  lifePay: /whenever you gain life|if you(?:'ve| have)? gained (?:\d+ or more )?life|for each 1 life you gained|equal to the (?:amount of )?life you gained/i,
  extraLand: /play (?:an|two|three) additional lands?|put (?:a|up to \w+|any number of|that|those|target) [^.]*land cards? [^.]*onto the battlefield|you may play lands from/i,
  landfall: /\blandfall\b|whenever a land (?:you control )?enters/i,
  discardPay: /\bmadness\b|whenever you discard|whenever (?:a player|one or more players) discards?|\bflashback\b|\bjump-start\b|\bretrace\b/i,
  loot: /(?:draw[^.]*then discard|discard[^.]*,? then draw|discard (?:a|one|two|X) cards?[^.:]*:\s*draw|discard (?:a|one) cards?:)/i,
  discardOnly: /(?:^|\n)[^\n:]*\bDiscard (?:a|one|two|X) cards?\b[^\n:]*:(?![^\n]*\bdraw)/i,
  counterSrc: /\+1\/\+1 counters?|\bpoison counters?\b|\btoxic\b|\binfect\b|\boil counters?\b|\bexperience counters?\b|\bshield counters?\b/i,
  proliferate: /\bproliferate\b/i,
  draw: /\bdraws? (?:a|one|two|three|four|X|that many|cards equal)\b|\bdraw (?:\w+ )?cards?\b/i
};
const B = [
  {n: 'Peter Parker // Amazing Spider-Man', k: 'alt cost (web-slinging)', checks: [
    ['legendary coloured nonland', r => r.filter(x => x.leg && x.col).length, '>=', 15],
    ['cheap creatures with enter or cast value (mv<=3)', r => r.filter(x => x.cre && x.mv <= 3 && x.etb).length, '>=', 6],
    ['own-bounce cards (effects, not keyword lines)', r => r.filter(x => x.ownB).length, '<=', 3],
    ['colourless legendary spells (cannot web-sling)', r => r.filter(x => x.leg && !x.col).length, 'info']]},
  {n: 'Korvold, Fae-Cursed King', k: 'sacrifice', checks: [
    ['sacrifice outlets', r => r.filter(x => x.sac).length, '>=', 6],
    ['fodder makers', r => r.filter(x => x.fod).length, '>=', 12],
    ['outlets minus fodder makers', r => r.filter(x => x.sac).length - r.filter(x => x.fod).length, '<=', 0]]},
  {n: 'Oloro, Ageless Ascetic', k: 'lifegain', checks: [
    ['life-gain payoffs', r => r.filter(x => x.lifeP).length, '>=', 8]]},
  {n: 'Tatyova, Benthic Druid', k: 'landfall', checks: [
    ['extra-land cards', r => r.filter(x => x.xland).length, '>=', 8],
    ['lands', (r, all) => all.filter(x => x.land).reduce((a, x) => a + x.q, 0), '>=', 38],
    ['landfall payoffs minus 2x extra-land', r => r.filter(x => x.lf).length - 2 * r.filter(x => x.xland).length, '<=', 0]]},
  {n: 'Anje Falkenrath', k: 'discard', checks: [
    ['madness or discard payoffs', r => r.filter(x => x.dpay).length, '>=', 8],
    ['loot or rummage outlets', r => r.filter(x => x.loot).length, '>=', 6],
    ['discard outlets that draw nothing', r => r.filter(x => x.donly).length, '<=', 3]]},
  {n: "Atraxa, Praetors' Voice", k: 'proliferate', checks: [
    ['counter sources (+1/+1, planeswalkers, poison, other)', r => r.filter(x => x.ctr || x.pw).length, '>=', 12],
    ['proliferate cards minus half the counter sources', r => r.filter(x => x.prol).length - r.filter(x => x.ctr || x.pw).length / 2, '<=', 0]]},
  {n: 'Kozilek, the Great Distortion', k: 'colourless, hand size', checks: [
    ['cards that draw', r => r.filter(x => x.draw).length, '>=', 8]]},
  {n: 'Jodah, the Unifier', k: 'legendary spells (5 colours)', checks: [
    ['legendary nonland', r => r.filter(x => x.leg).length, '>=', 20]]}
];
X.__rx = Object.fromEntries(Object.entries(RX).map(([k, v]) => [k, [v.source, v.flags]]));
function gen(name, tier) {
  X.__n = name; X.__tier = tier;
  return JSON.parse(run(`(() => { const R = {}; for (const k in __rx) R[k] = new RegExp(__rx[k][0], __rx[k][1]);
    const d = {id:'g', name:'g', format:'commander', commander:'', tier:__tier, aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[], auto:'commander'}; setCommander(d, __n);
    const t0 = Date.now(), plan = buildPlan(d, [], null, new Set()); d.cards = []; plan.forEach(s => addCard(d, __tier === 'apex' ? s.a : planPick(s, __tier), s.q)); if (__tier !== 'apex') polishDeck(d); const ms = Date.now() - t0;
    const kw = /^(?:web-slinging|ninjutsu|commander ninjutsu)\\b[^\\n]*$/gim;
    const rows = d.cards.map(e => { const c = find(e.n), tg = tags(c), ft = frontType(c), o = c.o || '', ok = o.replace(kw, '');
      return {n: e.n, q: e.q || 1, land: !!tg.land, leg: /Legendary/.test(ft), col: /\\{[^}]*[WUBRG][^}]*\\}/.test(String(c.m || '').split(' // ')[0]), cre: /Creature/.test(ft), pw: /Planeswalker/.test(ft), mv: c.cmc,
        etb: R.etb.test(o), ownB: R.ownBounce.test(ok), sac: R.sacOutlet.test(o), fod: R.fodder.test(o), lifeP: R.lifePay.test(o), xland: R.extraLand.test(o), lf: R.landfall.test(o),
        dpay: R.discardPay.test(o), loot: R.loot.test(o), donly: R.discardOnly.test(o), ctr: R.counterSrc.test(o), prol: R.proliferate.test(o), draw: tg.roles.has('draw') || R.draw.test(o), ramp: !tg.land && tg.roles.has('ramp')}; });
    let ev = null; try { const e = evaluateDeck(d); ev = {total: e.total, exact: e.exact, parts: e.parts, why: e.why}; } catch (err) { ev = {err: String(err)}; }
    const P = planOf(d), ch = P.chains.slice(0, 3).map(x => x.id + (x.thin ? '(thin ' + x.thin + ')' : '') + ' E' + x.E.toFixed(1) + '/P' + x.P.toFixed(1));
    let wc = null; try { if (typeof winCheck === 'function') { const w = winCheck(d); wc = {ok: w.ok, n: w.routes.length, kinds: w.routes.map(r => r.kind), text: w.text}; } } catch (err) { wc = {err: String(err)}; }
    return JSON.stringify({ncol: ctxOf(d).ident.length, wc, aims: d.aims, ms, n: d.cards.reduce((a, e) => a + (e.q || 1), 0), rows, ev, chains: ch, facts: planFacts(find(__n)).map(f => f.code)}); })()`));
}
// players' agreement: how much of the deck's nonland cards the commander's players run (its EDHREC page), an outside check that
// does not come from the engine's own score; measured also when the deck was built without the page (NOEDH)
const fs = require('fs');
function players(name) {
  const f = [path.resolve(__dirname, '../../snapshot/edhrec/' + H.slug(name) + '.json'), path.resolve(__dirname, '../../data2/edhrec/' + H.slug(name) + '.json')].find(fs.existsSync);
  if (!f) return null;
  const j = JSON.parse(fs.readFileSync(f)), m = new Map();
  ((j.container && j.container.json_dict && j.container.json_dict.cardlists) || []).forEach(L => (L.cardviews || []).forEach(v => { if (v.name && v.potential_decks) m.set(v.name, Math.max(m.get(v.name) || 0, v.num_decks / v.potential_decks)); }));
  return m;
}
let fails = 0, total = 0;
for (const b of B) {
  if (only && !b.n.toLowerCase().includes(only)) continue;
  if (process.env.NOEDH) run(`EDH={key:'',map:null,decks:0,state:'fail'}`); else H.edh(b.n);
  for (const tier of TIERS) {
    const g = gen(b.n, tier), spells = g.rows.filter(x => !x.land);
    const pm = players(b.n), agr = pm ? (() => { const v = spells.map(x => pm.get(x.n) || pm.get(String(x.n).split(' // ')[0]) || 0); return {mean: +(v.reduce((a, x) => a + x, 0) / Math.max(1, v.length)).toFixed(3), n20: v.filter(x => x >= 0.2).length}; })() : null;
    const res = b.checks.map(([what, f, op, v]) => { const got = f(spells, g.rows); const ok = op === 'info' ? null : op === '>=' ? got >= v : got <= v; return {what, got: +(+got).toFixed(1), op, v, ok}; });
    // owner, 6 Dec: critical staples are never lost to a target, quota or ledger (Sol Ring, Arcane Signet; Command Tower with 2+ colours)
    { const have = new Set(g.rows.map(x => x.n)), want = ['Sol Ring', 'Arcane Signet'].concat(g.ncol >= 2 ? ['Command Tower'] : []), miss = want.filter(n => !have.has(n));
      res.push({what: 'critical staples' + (miss.length ? ' (missing ' + miss.join(', ') + ')' : ''), got: miss.length, op: '<=', v: 0, ok: !miss.length});
      res.push({what: 'ramp cards', got: g.rows.filter(x => x.ramp).length, op: 'info', v: 0, ok: null}); }
    if (g.wc && !g.wc.err) res.push({what: 'win check (2+ routes, or 1 and 2 tutors): ' + g.wc.kinds.join(', '), got: g.wc.n, op: '>=', v: 2, ok: g.wc.ok});
    for (const r of res) if (r.ok !== null) { total++; if (!r.ok) fails++; }
    if (JSONOUT) { console.log(JSON.stringify({cmd: b.n, tier, win: g.wc, noedh: !!process.env.NOEDH, aims: g.aims, ms: g.ms, cards: g.n, score: g.ev, players: agr, chains: g.chains, facts: g.facts, checks: res})); continue; }
    console.log(`\n${b.n} [${b.k}] ${tier}${process.env.NOEDH ? ' no-EDHREC' : ''}: ${g.n} cards, ${(g.ms / 1000).toFixed(0)} s, aims ${g.aims.join(',') || '-'}, score ${g.ev && g.ev.total} (${g.ev && g.ev.exact})` + (agr ? `, players' agreement ${agr.mean} (${agr.n20} cards in 20%+ of decks)` : ''));
    console.log('  chains: ' + (g.chains.join('; ') || 'none') + ' | commander facts: ' + g.facts.join(' '));
    if (g.wc && g.wc.text) console.log('  ' + g.wc.text);
    for (const r of res) console.log('  ' + (r.ok === null ? 'INFO' : r.ok ? 'PASS' : STRICT ? 'FAIL' : 'GAP ') + ' ' + r.what + ': ' + r.got + (r.op === 'info' ? '' : ' (want ' + r.op + ' ' + r.v + ')'));
  }
}
if (!JSONOUT) console.log(`\n${total - fails} of ${total} checks pass` + (STRICT ? '' : ' (gaps recorded, not failures)'));
process.exitCode = STRICT && fails ? 1 : 0;
