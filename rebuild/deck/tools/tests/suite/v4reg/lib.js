// V4 regression harness (owner's directive, Part XII section 33). Loads one engine copy in Node against the frozen snapshot
// (../h.js) with the pinned card-strength data (as bench.js does), and gives the scenarios one way to generate, measure and
// check decks. Read-only: it never writes outside proto/out. Gameplay code is not loaded.
const path = require('path'), fs = require('fs'), zlib = require('zlib');
module.exports = function lib(dir){
  const H = require('../h.js')(path.resolve(dir)), X = H.ctx, run = H.run;
  // card strength, exactly as bench.js loads it (NOSTR=1 leaves it out)
  { const SD = process.env.STRHOST || path.join(__dirname, '..', 'strength');
    if (!process.env.NOSTR && run('typeof UP !== "undefined" && !!UP.str') && fs.existsSync(path.join(SD, 'strength.json.gz'))){
      const blob = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SD, 'strength.json.gz')))); blob.cmd = {};
      const CD = path.join(SD, 'strength'); if (fs.existsSync(CD)) for (const f of fs.readdirSync(CD).filter(f => f.endsWith('.json'))) blob.cmd[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(CD, f), 'utf8'));
      X.__blob = blob; run('useStrength(__blob)'); delete X.__blob; } }
  const J = (code, vars) => { Object.assign(X, vars || {}); return JSON.parse(run("JSON.stringify(" + code + ")")); };
  const blank = `{id:'g', name:'g', format:'commander', commander:'', tier:'apex', aims:[], tribe:'', colors:[], aimLocked:false, cards:[], dismissed:[], auto:'commander'}`;
  // Generate a deck the way the app's Generate button does (ui/storage.js genRun1 -> engine genDeck, then strFinish for a
  // price level when the commander has play data and no budget / owned-only limit). opts: tier, aims, edh (false = no
  // EDHREC page), budget (dollars), own (array of owned names), ownOnly (bool), dismissed, sets, setsMust, types, typesMust,
  // seeds (names), finish (false = skip strFinish).
  function gen(name, opts){
    opts = opts || {};
    const edh = opts.edh === false ? (run(`EDH={key:'',map:null,decks:0,state:'fail'}`), 0) : H.edh(name);
    const t0 = Date.now();
    const out = J(`(() => { const o = __o, d = ${blank}; setCommander(d, __n);
      if (o.aims) d.aims = o.aims.slice(); else { const E = EDH, t = (E.tags || []).filter(x => E.tmap && E.tmap[x.slug]).slice(0, 3); if (t.length) d.aims = t.map(x => 'edh:' + x.slug); }
      ['sets','setsMust','types','typesMust','keys','keysMust','dismissed'].forEach(k => { if (o[k] != null) d[k] = JSON.parse(JSON.stringify(o[k])); });
      if (o.budget) d.budget = {total: o.budget};
      if (o.contract) d.contract = JSON.parse(JSON.stringify(o.contract)); // V4 Deck Architect contract (Phase 04)
      const own = new Set((o.own || []).map(n => { const c = find(n); return c ? c._n : norm(n); })), ownK = new Set((o.own || []).map(norm));
      const tier = o.tier || 'apex';
      genDeck(d, o.seeds || [], o.ownOnly ? own : null, ownK, tier);
      let fin = 0; const playData = EDH.state === 'ok' && EDH.map && EDH.map.size && EDH.decks > 0 && !(EDH.fall || []).length;
      if (o.finish !== false && UP.str && STRENGTH.cards && !o.ownOnly && !(d.budget && d.budget.total) && playData && typeof strFinish === 'function'){ const r = strFinish(d, tier, new Set((o.seeds || []).map(keyOf))); fin = typeof r === "number" ? r : (r && r.length) || 0; }
      return {d, fin, edh: playData ? EDH.decks : 0}; })()`, {__n: name, __o: opts});
    out.ms = Date.now() - t0; out.edhRows = edh;
    return out;
  }
  // Facts about each card of a deck (rows) and about the deck (sum): what the scenarios measure.
  const OWN_BOUNCE = String.raw`return (?:target|up to \w+|another|each|all)?[^.]*(?:creature|permanent|nonland permanent|artifact|enchantment)s?[^.]*you (?:control|own)[^.]*to (?:its|their) owner(?:'|’)s? hands?|return [^.]*you control to (?:its|their|your) (?:owner(?:'|’)s? )?hands?|\bninjutsu\b`;
  function facts(d){
    return J(`(() => { const d = __d, own = new RegExp(__ob, 'i');
      const rows = d.cards.map(e => { const c = find(e.n); if (!c) return {n: e.n, q: e.q, missing: true};
        const t = tags(c), ft = frontType(c), o = c.o || '', fo = o.split(' // ')[0];
        return {n: c.n, q: e.q, land: !!t.land, basic: isBasic(c.n), leg: /Legendary/.test(ft), cre: /Creature/.test(ft), mv: c.cmc, p: c.p == null ? null : c.p, sc: c.sc, set: c.set,
          roles: [...(t.roles || [])], own: own.test(o),
          etb: /When(?:ever)? [^.]{0,80}\\benters\\b|When you cast (?:this spell|CARDNAME)/i.test(fo),
          castPay: /whenever you cast/i.test(o), token: /\\bcreate\\b[^.]*\\btoken/i.test(o), gc: !!c.gc, cmdOk: !!c.cmd}; });
      return rows; })()`, {__d: d, __ob: OWN_BOUNCE});
  }
  function cost(d, own){ return J('deckCost(__d, new Set(__ow.map(norm)))', {__d: d, __ow: own || []}); }
  function validate(d){ return J('validateDeck(__d)', {__d: d}); }
  function count(d){ return d.cards.reduce((s, e) => s + e.q, 0) + (d.commander ? 1 : 0) + (d.partner ? 1 : 0); }
  function combos(d){ return J(`(() => { const d = __d, c = find(d.commander), id = c ? c.ci : []; const r = combosOf(d, id);
    return {full: r.full.map(x => ({names: x.names, keys: x.keys, ci: x.ci, win: x.win, what: x.what})), near: r.near.length}; })()`, {__d: d}); }
  function cmdFacts(name){ return J('planFacts(find(__n)).map(f => f.code)', {__n: name}); }
  function card(name){ return J('(() => { const c = find(__n); return c ? {n: c.n, ci: c.ci, cmd: !!c.cmd, t: c.t, sc: c.sc, p: c.p} : null; })()', {__n: name}); }
  // V4 Refill to 100 (engine/review.js refillPlan): the review screen's action; out = cards the player took out (rejected)
  function refill(d, out){ return J('(() => { const d = __d; (__o || []).forEach(n => reviewOut(d, n)); const r = refillPlan(d); return {d, k: r.adds.reduce((s, a) => s + a.q, 0), r}; })()', {__d: JSON.parse(JSON.stringify(d)), __o: out || []}); }
  function recommendFill(d){ return J('(() => { const d = __d; const k = fillDeck(d); return {d, k}; })()', {__d: d}); }
  function upgrades(d){ return J(`(() => { const d = __d, before = JSON.stringify(d.cards); let n = 0, err = '';
    try { const r = upgradePaths(d, {}); n = r && r.paths ? r.paths.length : 0; recommend(d, 3); } catch (e) { err = String(e && e.message || e); }
    return {n, err, same: before === JSON.stringify(d.cards)}; })()`, {__d: d}); }
  return {H, X, run, J, gen, facts, cost, validate, count, combos, cmdFacts, card, recommendFill, refill, upgrades};
};
// The shared result format. status: PASS (meets the spec), FAIL (an existing behaviour broke: a regression), GAP (the
// feature exists or partly exists but misses the V4 spec: expected to fail until its phase lands), PENDING (the feature
// does not exist yet: the spec is written, nothing to measure). STRICT=1 counts GAP as FAIL.
module.exports.result = (id, scen, status, what, info, data) => ({id, scen, status, what, info: info || '', data: data || null});
