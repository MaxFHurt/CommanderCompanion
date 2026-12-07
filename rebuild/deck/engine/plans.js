// ===== Game plan: enabler -> payoff chains (roadmap 6b, batch A; design rebuild/roadmap/6b-design.md) =====
// What a deck's cards set off in a game, from the plan facts (plan-facts.js, made by tools/plan-facts.mjs from the game
// engine's readings first, the Deck Builder's reader second): a card that returns creatures to hand feeds the cards with
// enters triggers, a sacrifice outlet feeds the death triggers, and so on. Batch A uses it for what is shown only (the Game
// plan read-out in Build stats, "Works with" in the card window, the upgrade reasons); batches B-D add Fix picks (UP.planFix),
// suggested plans (UP.planList) and upgrade value (UP.chain, chainBonus); batch E deck score synergy (UP.chainSyn, chainSyn)
// and the generator keeping chains whole (UP.chainGen, chainCutOk, chainThin).
// A fact is 6 characters (tools/plan-facts.mjs): g/w · event · side · what · repeat; its source is e (game engine),
// r (Deck Builder reader), k (keyword) or x (text).
const PF_SRC = {e: 'game engine', r: 'Deck Builder reader', k: 'keyword', x: 'text', y: 'card type'};
// PLAN_FACTS is stored by fact list ({"wens-o": "Mulldrifter|…"}); read into card name -> fact list once
let PF_MAP = null;
function pfMap() {
  if (PF_MAP) return PF_MAP;
  PF_MAP = new Map();
  if (typeof PLAN_FACTS !== 'undefined') for (const k in PLAN_FACTS) for (const n of PLAN_FACTS[k].split('|')) PF_MAP.set(n, k);
  return PF_MAP;
}
function planFacts(c) {
  if (!c) return [];
  if (c._pf && c._pfR === (UP.planRead ? 1 : 0) + (UP.ledWant ? 2 : 0)) return c._pf;
  const M = pfMap(),
    raw = M.get(c.n) || M.get(String(c.n).split(' // ')[0]) || '',
    i = raw.indexOf(':'),
    codes = i < 0 ? raw : raw.slice(0, i),
    src = i < 0 ? '' : raw.slice(i + 1),
    out = [];
  for (let k = 0; k * 6 < codes.length; k++) out.push({code: codes.slice(k * 6, k * 6 + 6), src: src[k] || 'e'});
  // instants and sorceries cast spells (the Spells chain's enablers), read from the type line
  const t = frontType(c);
  if (/\b(?:Instant|Sorcery)\b/.test(t)) out.push({code: 'gcamio', src: 'y'});
  // a creature enters when it is cast (Purphoros, Captain America's Heroes); a noncreature permanent is a noncreature spell
  else if (/\bCreature\b/.test(t)) out.push({code: 'genmco', src: 'y'});
  else if (/\b(?:Artifact|Enchantment|Planeswalker|Battle)\b/.test(t) && !/\bLand\b/.test(t)) out.push({code: 'gcamno', src: 'y'});
  // V4 Phase 03: a legendary spell, on any face (no chain pattern reads gcamg: only the V4 settings do)
  if (String(c.t || t).split(' // ').some(x => /\bLegendary\b/.test(x) && !/\bLand\b/.test(x))) out.push({code: 'gcamgo', src: 'y'});
  // UP.ledWant (idea ledgerwant, owner approved 6 Dec): getting back the cards you discarded (Shadow of the Grave) is a discard
  // payoff; no reader gives it a fact
  if (UP.ledWant && /\bcards?\b[^.]*\byou (?:cycled or )?discarded this turn\b/i.test(String(c.o || '')) && !out.some(f => /^wdc/.test(f.code)))
    out.push({code: 'wdcm-o', src: 'x'});
  c._pfR = (UP.planRead ? 1 : 0) + (UP.ledWant ? 2 : 0);
  return (c._pf = UP.planRead ? planReadFix(c, out, t) : out);
}
// UP.planRead (idea planread, owner approved 6 Dec): text matches that are drawbacks stop counting as plan cards.
// A card that sacrifices itself only as a drawback (Glimmervoid "if you control no artifacts, sacrifice this land", Gemstone
// Mine, depletion lands, "sacrifice it unless you pay") is not a sacrifice outlet; an instant or sorcery that gains life once
// (Samite Ministration) is not a life-gain engine. (Self-returning creatures and one-shot discard: chain sides in PR_X below.)
const PR_SELF = /(?:\bif\b[^.]*|\bunless\b[^.]*|when you play another land[^.]*|at the beginning of[^.]*)\bsacrifice (?:it|this (?:land|artifact|creature|enchantment|permanent))\b|\bsacrifice (?:it|this (?:land|artifact|creature|enchantment|permanent)) unless\b|cumulative upkeep/i;
const PR_OUTLET = /\bsacrifices? (?:a|an|another|one|two|three|x|any number of|up to \w+|target|that|those)\b/i;
function planReadFix(c, out, t) {
  const o = String(c.o || '');
  let drop = null;
  if (out.some(f => /^gsc/.test(f.code)) && PR_SELF.test(o) && !PR_OUTLET.test(o)) drop = /^gsc/;
  if (/\b(?:Instant|Sorcery)\b/.test(t) && !/\bLand\b/.test(String(c.t || '')) && out.some(f => /^glg/.test(f.code)))
    drop = drop ? new RegExp(drop.source + '|^glg') : /^glg/;
  return drop ? out.filter(f => !drop.test(f.code)) : out;
}
// V4 Phase 03: what a card's granted or alternative costs are (PLAN_COST from tools/plan-facts.mjs): [{kw, cost, cls, col, hist}]
// e.g. Peter Parker // Amazing Spider-Man: [{kw: 'web-slinging', cost: 'GWU', cls: 'g', col: true, hist: false}]
function planAltCost(c) {
  if (!c || typeof PLAN_COST === 'undefined') return [];
  const raw = PLAN_COST[c.n] || PLAN_COST[String(c.n).split(' // ')[0]] || '';
  return raw ? raw.split(';').map(x => { const [, kw, cost, f] = x.split(':'), p = f.split('+'); return {kw, cost: cost === '-' ? '' : cost, cls: p[0] === 'any' ? '-' : p[0], col: p.includes('col'), hist: p.includes('hist')}; }) : [];
}
// The chains. E: what feeds it (gives), P: what it pays off (wants). `en`/`pay`: how a card on that side is described.
const CHAINS = [
  {id: 'recast', label: 'Re-cast for enters and cast triggers', E: /^gth[sm][cp-]/, P: /^wens|^wcam[c-]/,
    en: 'returns creatures to hand', pay: 'has an enters or cast trigger'},
  {id: 'blink', label: 'Blink for enters triggers', E: /^gfl/, P: /^wens|^wenm[ct-]/, en: 'blinks your permanents', pay: 'has an enters trigger'},
  {id: 'discard', label: 'Full hand into discard payoffs', E: /^gdrm-1|^gth[sm]|^ghs/, P: /^gdcm-1|^wdc[sm]/,
    en: 'fills your hand', pay: 'discards or rewards discarding'},
  {id: 'handsize', label: 'Full hand into hand-size payoffs', E: /^gdrm-1|^gth[sm]|^ghsm/, P: /^whs/, en: 'fills your hand', pay: 'counts the cards in your hand'},
  {id: 'aristocrats', label: 'Sacrifice into death triggers', E: /^gscm|^gtkmt/, P: /^wdy[ma]|^wsc[ma]/,
    en: 'sacrifices or makes fodder', pay: 'has a death or sacrifice trigger'},
  {id: 'tokens', label: 'Creatures and tokens entering into enters triggers', E: /^gtkmt|^genm[ct]/, P: /^wenm[ct-]|^wtkm/, en: 'is a creature or makes creature tokens', pay: 'triggers when creatures enter or tokens are made'},
  {id: 'spells', label: 'Spells into cast triggers', E: /^gcam[in]/, P: /^wcam[in-]/, en: 'is an instant, sorcery or other noncreature spell', pay: 'triggers on casting spells'},
  {id: 'landfall', label: 'Extra lands into landfall', E: /^glfm/, P: /^wlf[ma]/, en: 'puts extra lands onto the battlefield', pay: 'has landfall'},
  {id: 'counters', label: '+1/+1 counters into counter payoffs', E: /^gctm/, P: /^wct[ms]/, en: 'puts +1/+1 counters', pay: 'pays off +1/+1 counters'},
  {id: 'lifegain', label: 'Life gain into life-gain triggers', E: /^glgm/, P: /^wlg[ma]/, en: 'gains life', pay: 'triggers on gaining life'},
  {id: 'graveyard', label: 'Filling the graveyard for recursion', E: /^ggym|^gdcm|^gscm/, P: /^wgy/, en: 'puts cards in your graveyard', pay: 'uses cards from your graveyard'},
  {id: 'drawpunish', label: 'Opponents draw into draw punishers', E: /^gdra/, P: /^wdrt/, en: 'makes players draw', pay: 'punishes opponents for drawing'}
];
// V4 Phase 03 (UP.ledger): chains read only with the ledger on, so with it off planOf reads exactly the chains above.
// legendary: legendary spells (any face) feed a commander that gives them an alternative cost (web-slinging, …).
const CHAINS_V4 = [
  {id: 'legendary', label: 'Legendary spells for the commander', E: /^gcamg/, P: /^gakmg|^wcamg/,
    en: 'is a legendary spell', pay: 'gives legendary spells a cheaper cost or rewards casting them'}
];
// landfall with the ledger: extra land drops (Exploration, Azusa: plan fact glxm) feed landfall as well as lands put onto the battlefield
const CHAINS_V4X = {landfall: Object.assign({}, CHAINS.find(x => x.id === 'landfall'), {E: /^glfm|^glxm/})};
// UP.planRead: a creature that only returns itself to hand (Glitterfang, Viashino Sandsprinter: plan fact gths) does not fill
// your hand for discard or hand-size payoffs; a one-shot discard (Faithless Looting, Cathartic Reunion: gdcm-o) counts on the
// discard payoff side at half weight, as one-shot cards do everywhere
const PR_X = {
  discard: Object.assign({}, CHAINS.find(x => x.id === 'discard'), {E: /^gdrm-1|^gthm|^ghs/, P: /^gdcm|^wdc[sm]/}),
  handsize: Object.assign({}, CHAINS.find(x => x.id === 'handsize'), {E: /^gdrm-1|^gthm|^ghsm/})
};
const CHON = {};
const chainsOn = () => {
  if (!UP.ledger) return CHAINS;
  const k = UP.planRead ? 1 : 0;
  return CHON[k] || (CHON[k] = CHAINS.map(x => (k && PR_X[x.id]) || CHAINS_V4X[x.id] || x).concat(CHAINS_V4));
};
const chainAny = () => chainsOn().concat(UP.ledger ? [] : CHAINS_V4);   // every chain id resolves (labels, why texts)
// how much a card weighs on a side: 1 when it does it again and again, 0.5 once
// (a card's weights are a pure function of the card and the chain's regex: kept per card, so the per-swap chain reads do not re-test them)
const SIDEW = new WeakMap();
function sideW(c, re, own) {
  let m = SIDEW.get(c);
  if (!m) SIDEW.set(c, (m = new Map()));
  const k = own ? re.own || (re.own = {re}) : re;
  let w = m.get(k);
  if (w !== undefined) return w;
  w = 0;
  for (const f of planFacts(c)) if ((!own || f.src !== 'y') && re.test(f.code)) w = Math.max(w, f.code[5] === '1' ? 1 : 0.5);
  m.set(k, w);
  return w;
}
function chainSide(c, re) {
  return sideW(c, re, false);
}
// the card does it from its own text (not only from its type line)
const chainOwn = (c, re) => sideW(c, re, true) > 0;
// every chain's (enabler weight, payoff weight, own-text enabler) of one card, read once per card
const ROWW = new WeakMap();
function rowW(c) {
  const CH = chainsOn();
  let r = ROWW.get(c);
  if (!r || r.ch !== CH) {
    r = {we: [], wp: [], own: [], ch: CH};
    for (const ch of CH) {
      const we = sideW(c, ch.E, false);
      r.we.push(we);
      r.wp.push(sideW(c, ch.P, false));
      r.own.push(we ? sideW(c, ch.E, true) > 0 : false);
    }
    ROWW.set(c, r);
  }
  return r;
}
const PLANC = new Map();
// The deck's chains: [{id, label, E, P, en: [names], pay: [names], thin, strength}], strongest first. A chain counts when it
// has 3+ enabler weight and 3+ payoff weight, or the commander on one side and 2+ on the other; the commander counts x3.
function planOf(d) {
  if (!d) return {chains: [], cover: {}};
  // the deck's list is compared card by card with the one the chains were read from (no string joins: this runs for every
  // upgrade candidate)
  const cards = d.cards || [], k0 = d.id || d.commander || '', hit = PLANC.get(k0);
  if (hit && hit.led === UP.ledger && hit.cmd === d.commander && hit.partner === (d.partner || '') && hit.cards.length === cards.length && cards.every((e, i) => e.n === hit.cards[i] && (e.q || 1) === hit.qs[i]))
    return hit.v;
  const rows = [];
  for (const n of [d.commander, d.partner].filter(Boolean)) {
    const c = find(n);
    if (c) rows.push({c, q: 1, cmd: true});
  }
  for (const e of d.cards || []) {
    const c = find(e.n);
    if (c && !tags(c).land) rows.push({c, q: e.q || 1, cmd: false});
    else if (c) rows.push({c, q: e.q || 1, cmd: false, land: true});
  }
  const chains = [], CH = chainsOn(), LG = UP.ledger ? ledgerOf(rows) : null;
  for (const r of rows) r.w = rowW(r.c);
  for (let ci = 0; ci < CH.length; ci++) {
    const ch = CH[ci];
    let E = 0, P = 0, cmdSide = '';
    const en = [], pay = [];
    for (const r of rows) {
      if (r.land && ch.id !== 'landfall') continue;   // lands count for landfall only (an enters-tapped land is not an enters trigger)
      let we = r.w.we[ci], wp = r.w.wp[ci];
      const m = r.cmd ? 3 : r.q;
      if (LG) {
        // the ledger (UP.ledger): a return-to-hand or blink enabler counts by what it nets in this deck; the commander's granted
        // web-slinging or ninjutsu supplies the returns itself (again and again); a legendary spell counts for the grant only
        // when the grant takes it (colourless legends cannot web-sling)
        if ((ch.id === 'recast' || ch.id === 'blink') && we && !r.cmd) we *= ledW(LG, r.c, ch.id);
        if (ch.id === 'recast' && r.cmd && LG.grantFuel) we = Math.max(we, 1);
        if (ch.id === 'legendary' && we && !LG.takes(r.c)) we = 0;
        if (ch.id === 'legendary' && r.cmd) we = 0;   // the commander is cast from the command zone: not one of the subjects
      }
      const own = we && (r.w.own[ci] || (LG && r.cmd && ch.id === 'recast' && LG.grantFuel));   // a commander counts as the plan's engine only from its own text, not its type line
      if (we) (E += we * m, en.push({n: r.c.n, w: we + (r.cmd && own ? 2 : 0) + (own ? 1 : 0)}), r.cmd && own && (cmdSide += 'E'));
      if (wp) (P += wp * m, pay.push({n: r.c.n, w: wp + (r.cmd ? 2 : 0)}), r.cmd && (cmdSide += 'P'));
    }
    // shown in order: the commander, then cards that do it from their own text again and again, then the rest
    const order = L => L.sort((a, b) => b.w - a.w).map(x => x.n);
    en.splice(0, en.length, ...order(en));
    pay.splice(0, pay.length, ...order(pay));
    const ok = (E >= 3 && P >= 3) || (cmdSide.includes('E') && P >= 2) || (cmdSide.includes('P') && E >= 2);
    if (!ok) continue;
    // V4: a granted-cost chain is the commander's own engine (its payoff side is the commander): only its subjects can run thin
    const thin = ch.id === 'legendary' ? (E < 9 ? 'enablers' : '') : E < P / 2 ? 'enablers' : P < E / 3 ? 'payoffs' : '';
    chains.push({id: ch.id, label: ch.label, E, P, en, pay, thin, strength: Math.min(E, P), cmd: cmdSide, ch, lg: LG});
  }
  chains.sort((a, b) => b.strength - a.strength);
  // where the readings came from (nonland cards)
  const cover = {cards: 0, e: 0, r: 0, none: 0};
  for (const r of rows)
    if (!r.land && !r.cmd) {
      const f = planFacts(r.c).filter(x => x.src !== 'y');
      cover.cards++;
      if (!f.length) cover.none++;
      else if (f.some(x => x.src === 'r' || x.src === 'x')) cover.r++;
      else cover.e++;
    }
  const v = {chains, cover, lg: LG};
  PLANC.set(k0, {led: UP.ledger, cmd: d.commander, partner: d.partner || '', cards: cards.map(e => e.n), qs: cards.map(e => e.q || 1), v});
  if (PLANC.size > 50) PLANC.delete(PLANC.keys().next().value);
  return v;
}
// ===== Resource ledger (V4 Phase 03 chunk 3, UP.ledger; design https://claude.ai/artifact/Wu86NsFdqKake9Ap1vRBR6 section 5) =====
// Everything in mana: a card in hand UP.ledCard, a token UP.ledTok, 1 life UP.ledLife, a turn a recast creature cannot attack or
// block UP.ledTempo. A card returned to hand must be cast again (its mana value, plus tempo for a creature) and gets back its
// enter or cast value; a blinked card gets its enter value back at once. A one-shot bounce spell also spends itself.
const LED_KEEP = 6;   // the deck's best targets a return or blink is aimed at
// what a card's enter or cast value is worth, from its own gives facts and roles
function enterVal(c) {
  const f = planFacts(c), has = re => f.some(x => x.src !== 'y' && re.test(x.code)), r = tags(c).roles;
  let v = 0;
  if (has(/^gdrm/) || r.has('draw')) v += UP.ledCard;   // the role catches enter triggers the facts leave unread (Mulldrifter)
  if (has(/^gtkm/)) v += UP.ledTok;
  if (has(/^glgm/)) v += 2 * UP.ledLife;
  if (has(/^gctm/)) v += 1;
  if (r.has('removal') || r.has('counter')) v += UP.ledCard;
  if (r.has('ramp')) v += 1;
  if (!v && has(/^wens|^wcam[c-]/)) v = 0.5;   // an enter or cast trigger the reading does not price
  return v;
}
const isCre = c => /\bCreature\b/.test(frontType(c));
// one return of card c: what replaying it gets back minus what it costs again
const recastNet = c => enterVal(c) - (c.cmc || 0) - (isCre(c) ? UP.ledTempo : 0);
// The deck's ledger: its best re-cast and blink targets, and the commander's granted cost. {tRe, tBl, grantFuel, takes(c)}
function ledgerOf(rows) {
  const cmd = rows.filter(r => r.cmd).map(r => r.c), grants = [].concat(...cmd.map(planAltCost));
  const g = grants.find(x => x.cls === 'g'), fuel = grants.some(x => x.kw === 'web-slinging' || x.kw === 'ninjutsu');
  const tg = rows.filter(r => !r.cmd && !r.land && planFacts(r.c).some(x => x.src !== 'y' && /^wens|^wcam[c-]/.test(x.code)));
  const top = (L, f) => { const v = L.map(r => f(r.c)).sort((a, b) => b - a).slice(0, LED_KEEP); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
  const coloured = c => /\{[^}]*[WUBRG][^}]*\}/.test(String(c.m || '').split(' // ')[0]);
  return {
    tRe: top(tg, recastNet), tBl: top(tg, enterVal), grantFuel: fuel, grant: g || null,
    takes: c => planFacts(c).some(x => x.code === 'gcamgo') && (!g || !g.col || coloured(c))
  };
}
// How much an enabler of the re-cast or blink chain counts in this deck, 0-1: its net per use, with a one-shot spell paying for
// itself (a card and its mana) and a repeatable engine paying nothing per use
function ledW(LG, c, id) {
  const f = planFacts(c).filter(x => x.src !== 'y' && (id === 'blink' ? /^gfl/ : /^gth[sm]/).test(x.code));
  if (!f.length) return 1;
  const again = f.some(x => x.code[5] === '1'), spell = /\b(?:Instant|Sorcery)\b/.test(frontType(c));
  const cost = again ? 0 : spell ? UP.ledCard + (c.cmc || 0) : 0.5;
  return Math.max(0, Math.min(1, (id === 'blink' ? LG.tBl : LG.tRe) - cost));
}
// a card's own-text weight on a chain side, with the ledger when on (what the upgrade value, score synergy and cuts read)
function ledSide(LG, x, c, side) {
  const w = sideW(c, side === 'E' ? x.ch.E : x.ch.P, true);
  if (LG && side === 'E' && x.id === 'legendary') return LG.takes(c) ? 1 : 0;   // a type fact: the grant's subjects count in full
  if (!LG || !w) return w;
  if (side === 'E' && (x.id === 'recast' || x.id === 'blink')) return w * ledW(LG, c, x.id);
  return w;
}
// Which of the deck's chains card c joins, and the deck cards it works with there:
// [{id, label, side: 'E'|'P', n, with: [names], thin}] (a card already in the deck leaves itself out)
function chainFit(d, c) {
  if (!d || !c || !(d.cards || []).length) return [];
  const P = planOf(d),
    out = [];
  for (const x of P.chains) {
    const se = chainSide(c, x.ch.E), sp = chainSide(c, x.ch.P);
    if (se) {
      const w = x.pay.filter(n => n !== c.n);
      if (w.length) out.push({id: x.id, label: x.label, side: 'E', n: w.length, with: w, thin: x.thin === 'enablers'});
    }
    if (sp) {
      const w = x.en.filter(n => n !== c.n);
      if (w.length) out.push({id: x.id, label: x.label, side: 'P', n: w.length, with: w, thin: x.thin === 'payoffs'});
    }
  }
  return out.sort((a, b) => b.n - a.n);
}
// ===== Upgrade value (roadmap 6b batch D, UP.chain; design 6b-design.md section 2) =====
// How much card c fills the thin side of one of the deck's chains: 1 when its own text does it again and again, 0.5 once,
// 0 when it only joins a full side or does it from its type line alone (any creature is a creature entering). strValue
// adds UP.chain times this to the card's value. The thin sides are read once per deck reading (planOf's result).
const CH_THIN = new WeakMap();
function chainBonus(d, c) {
  if (!d || !c || !(d.cards || []).length) return 0;
  const P = planOf(d);
  let T = CH_THIN.get(P);
  if (!T) CH_THIN.set(P, (T = {sides: P.chains.filter(x => x.thin).map(x => (x.thin === 'enablers' ? x.ch.E : x.ch.P)), xs: P.chains.filter(x => x.thin), m: new Map()}));
  if (!T.sides.length) return 0;
  let v = T.m.get(c.n);
  if (v !== undefined) return v;
  v = 0;
  if (P.lg) for (const x of T.xs) v = Math.max(v, ledSide(P.lg, x, c, x.thin === 'enablers' ? 'E' : 'P'));   // V4 ledger
  else for (const re of T.sides) v = Math.max(v, sideW(c, re, true));
  T.m.set(c.n, v);
  return v;
}
// ===== Score + generator (roadmap 6b batch E, UP.chainSyn and UP.chainGen; design 6b-design.md section 2) =====
// Deck score synergy (UP.chainSyn): how much card c does one of the deck's chains, connected: its own-text weight on a side
// (1 again and again, 0.5 once; not its type line, so a plain creature is not a token plan) times how full the other side is
// (CH_CONN weight = fully connected). A payoff without enablers, or an enabler without payoffs, gets little: the deck has the
// keyword, not the plan. evaluateDeck takes UP.chainSyn of each spell's synergy from this when it is higher.
const CH_CONN = 6, CH_SYN = new WeakMap();
function chainSyn(d, c, P0) {
  if (!d || !c || !(d.cards || []).length) return 0;
  const P = P0 || planOf(d);
  let m = CH_SYN.get(P);
  if (!m) CH_SYN.set(P, (m = new Map()));
  let v = m.get(c.n);
  if (v !== undefined) return v;
  v = 0;
  const own = re => sideW(c, re, true);
  if (P.lg) for (const x of P.chains) v = Math.max(v, ledSide(P.lg, x, c, 'E') * Math.min(1, x.P / CH_CONN), ledSide(P.lg, x, c, 'P') * Math.min(1, x.E / CH_CONN));   // V4 ledger
  else for (const x of P.chains) v = Math.max(v, own(x.ch.E) * Math.min(1, x.P / CH_CONN), own(x.ch.P) * Math.min(1, x.E / CH_CONN));
  m.set(c.n, v);
  return v;
}
// Synergy cap (UP.synPlan, 22 Nov): how far the deck's game plan really works, 0-1. 'deck' mode (UP.synMode 0): its best
// chain's fullness, each side's weight against UP.synFull (8 = full; the commander counts x3), multiplied, so a chain with
// both sides full is 1 and a thin side pulls it down. 'card' mode (UP.synMode 1): the spells' mean chainSyn against
// UP.synConn (how connected the average spell is). Returns {v, x} (x: the chain read, deck mode).
function chainFull(d, spells) {
  if (!d || !(d.cards || []).length) return {v: 0, x: null};
  if (UP.synMode === 1) {
    const n = Math.max(1, spells.length);
    let s = 0;
    for (const c of spells) s += chainSyn(d, c);
    return {v: Math.min(1, s / n / (UP.synConn || 0.35)), x: null};
  }
  const F = UP.synFull || 8;
  let v = 0, x = null;
  for (const y of planOf(d).chains) {
    const f = Math.min(1, y.E / F) * Math.min(1, y.P / F);
    if (f > v) (v = f), (x = y);
  }
  return {v, x};
}
// Generator (UP.chainGen): the chains it keeps whole: 4+ on the weaker side, or the commander on a side.
const chainKept = x => x.strength >= 4 || !!x.cmd;
// May one copy of `cut` go (for `add`, or for nothing) without breaking one of the deck's kept chains? Broken: the chain is no
// longer detected, a full side turns thin, or a thin side loses weight (its last payoffs or enablers). True when off.
function chainCutOk(d, cut, add) {
  if (!UP.chainGen || !d || !(d.cards || []).length) return true;
  const C = find(cut), A = add ? find(add) : null;
  if (!C) return true;
  const P = planOf(d),
    side = (c, re, id) => (!c || (tags(c).land && id !== 'landfall') ? 0 : chainSide(c, re)),
    // V4 ledger: the weights planOf counted (ledger-weighted enablers, the grant's subjects only)
    sideL = (c, x, k) => (!c || (tags(c).land && x.id !== 'landfall') ? 0 : k === 'E' && (x.id === 'recast' || x.id === 'blink') ? chainSide(c, x.ch.E) * ledW(P.lg, c, x.id) : k === 'E' && x.id === 'legendary' ? (P.lg.takes(c) ? chainSide(c, x.ch.E) : 0) : chainSide(c, k === 'E' ? x.ch.E : x.ch.P));
  for (const x of P.chains) {
    if (!chainKept(x)) continue;
    const dE = P.lg ? sideL(C, x, 'E') - sideL(A, x, 'E') : side(C, x.ch.E, x.id) - side(A, x.ch.E, x.id),
      dP = P.lg ? sideL(C, x, 'P') - sideL(A, x, 'P') : side(C, x.ch.P, x.id) - side(A, x.ch.P, x.id);
    if (dE <= 0 && dP <= 0) continue;
    const E = x.E - dE, Pw = x.P - dP,
      ok = (E >= 3 && Pw >= 3) || (x.cmd.includes('E') && Pw >= 2) || (x.cmd.includes('P') && E >= 2),
      thin = E < Pw / 2 ? 'enablers' : Pw < E / 3 ? 'payoffs' : '';
    if (!ok || (thin && !x.thin) || (x.thin === 'enablers' && dE > 0) || (x.thin === 'payoffs' && dP > 0)) return false;
  }
  return true;
}
// The kept chains' thin sides, weakest first: [{x, re}] (what buildPlan fills, UP.chainGen cards at most)
function chainThin(d) {
  if (!d || !(d.cards || []).length) return [];
  const P = planOf(d), LG = P.lg;
  return P.chains.filter(x => x.thin && chainKept(x)).sort((a, b) => a.strength - b.strength).map(x => {
    const t = {x, re: x.thin === 'enablers' ? x.ch.E : x.ch.P};
    // V4 ledger: only cards worth it fill the side (a return or blink that nets something, a legendary spell the grant takes,
    // a re-cast target that is cheap to replay)
    if (LG) t.fit = x.thin === 'enablers' ? c => ledSide(LG, x, c, 'E') >= 0.5 : x.id === 'recast' ? c => recastNet(c) >= -1 : null;
    return t;
  });
}
// The reason an upgrade shows (text only): "Re-cast for enters and cast triggers: returns creatures to hand for 6 cards in
// the deck". Null when the card joins no chain with 3+ cards on the other side.
function chainWhy(d, c) {
  const f = chainFit(d, c).find(x => x.n >= 3);
  if (!f) return null;
  const ch = chainAny().find(x => x.id === f.id);
  return f.label + ': ' + (f.side === 'E' ? ch.en : ch.pay) + ', works with ' + f.n + ' cards in the deck';
}
// ===== Plan side the commander supplies (UP.planSide; idea planside, owner approved 6 Dec) =====
// A commander that does one job of its plan itself (Anje loots: she discards and draws; Oloro gains life every upkeep) needs
// few other cards doing that same job: without play data its decks ended with 24-28 looting and draw cards (Anje) or nearly
// three times the life gain (Oloro) while finishers and payoffs fell. For each plan aim, the job families the commander does
// from its own text (gives facts: gdcm discards, gdrm draws, glgm gains life …); a card only doing those jobs on that plan
// (every fact it has there is one of those families; cards that reward the job, w… facts, never are) fits the plan aim at
// UP.planSide of its match (baseScoreRaw), so the slots go to the plan's other side, its payoffs and finishers.
const PSF = new Map();
function planSideFam(cmd, key) {
  const k = (cmd && cmd._k) + '|' + key + '|' + (UP.planRead ? 1 : 0) + (UP.ledWant ? 2 : 0);
  if (PSF.has(k)) return PSF.get(k);
  const ch = cmd && chainsOn().find(x => 'plan:' + x.id === key);
  // (sacrifice is left out: a commander that sacrifices on attack, Korvold, still wants every outlet and fodder card it can get,
  // measured 6-7 Dec: capping them cost Korvold 15 points of routes)
  const fam = ch ? new Set(planFacts(cmd).filter(f => f.src !== 'y' && f.code[0] === 'g' && !/^gsc/.test(f.code) && (ch.E.test(f.code) || ch.P.test(f.code))).map(f => f.code.slice(0, 4))) : new Set();
  const x = fam.size ? {key, ch, fam} : null;
  PSF.set(k, x);
  return x;
}
function planSideCapped(c, x) {
  if (!x) return false;
  const f = planFacts(c).filter(y => y.src !== 'y' && (x.ch.E.test(y.code) || x.ch.P.test(y.code)));
  return f.length > 0 && f.every(y => x.fam.has(y.code.slice(0, 4)));
}
// ===== Plans list (roadmap 6b batch C, UP.planList; design 6b-design.md section 2) =====
// A strong chain is offered as a plan ('plan:<id>' in d.aims) next to the commander's EDHREC themes. Only strong chains:
// 4+ weight on its weaker side and no thin side (a few incidental tokens are not a plan), unless the commander itself is on
// both sides (Anje loots and pays off the discard). Suggested in the build only while the commander has little or no play
// data (buildThemes); a well-known commander keeps its EDHREC themes.
const isPlanAim = a => typeof a === 'string' && a.startsWith('plan:');
const PLAN_TWIN = {aristocrats: 'sacrifice', tokens: 'tokens', spells: 'spells', landfall: 'lands', counters: 'counters', lifegain: 'lifegain', graveyard: 'graveyard', blink: 'blink'};
function planList(d) {
  if (!UP.planList || !d || !(d.cards || []).length) return [];
  return planOf(d).chains.filter(x => x.strength >= 4 && (!x.thin || x.cmd.includes('E') && x.cmd.includes('P')));
}
// How well card c fits the plan: 1 when its own text does it again and again, 0.7 once, 0.5 from its type line only (an
// instant for a spells plan: in the plan, not a reason on its own), as the keyword themes weigh their text and type.
function planAim(c, key) {
  const ch = chainAny().find(x => 'plan:' + x.id === key);
  if (!ch || !c) return 0;
  // V4 ledger (UP.ledger): a legendary-spells plan wants coloured legendary spells (its subjects; the type is the reason); a re-cast
  // or blink plan wants targets worth replaying, and a bounce or blink card only when it repeats (a one-shot spell pays a card)
  if (UP.ledger && ch.id === 'legendary') return planFacts(c).some(f => f.code === 'gcamgo') ? (/\{[^}]*[WUBRG][^}]*\}/.test(String(c.m || '').split(' // ')[0]) ? UP.ledLegW : 0.3 * UP.ledLegW) : 0;
  if (UP.ledger && (ch.id === 'recast' || ch.id === 'blink')) {
    const f = planFacts(c).filter(x => x.src !== 'y'), en = f.filter(x => ch.E.test(x.code)), pay = f.some(x => ch.P.test(x.code));
    // a blink returns at once (no mana to cast it again), so even a one-shot blink spell fits a blink plan; a one-shot bounce does not
    const ve = en.some(x => x.code[5] === '1') || (ch.id === 'blink' && en.length) ? 0.7 : 0,
      vp = pay ? (ch.id === 'blink' ? Math.min(1, 0.4 + enterVal(c) / UP.ledCard) : recastNet(c) >= -1 ? 1 : recastNet(c) >= -2.5 ? 0.5 : 0.2) : 0;
    return Math.max(ve, vp);
  }
  let v = 0;
  for (const f of planFacts(c)) if (ch.E.test(f.code) || ch.P.test(f.code)) v = Math.max(v, f.src === 'y' ? 0.5 : f.code[5] === '1' ? 1 : 0.7);
  return v;
}
const planLabel = key => (chainAny().find(x => 'plan:' + x.id === key) || {label: key.slice(5)}).label;
function planDesc(key) {
  const ch = chainAny().find(x => 'plan:' + x.id === key);
  return ch ? 'A game plan read from your deck’s cards: cards that ' + ch.en + ' set off cards that ' + ch.pay + '. Suggestions lean toward cards on either side.' : '';
}
// ===== Strategy options (V4 Phase 03 chunk 5, UP.stratOpt; design https://claude.ai/artifact/Wu86NsFdqKake9Ap1vRBR6 section 8) =====
// What a commander's own text, on every face, sets up: [{key: 'plan:<id>', label, strength, why}], strongest first. A granted
// cost (web-slinging, convoke …) is an engine on its own (strength 4); a chain the commander sits on from its own text counts 2
// when it repeats and 1 once, plus 1 when it sits on both sides. Only options of strength 3 or more lead a new deck's aims
// (setCommander), so a commander with a plain enter trigger keeps the themes read as before. Needs the ledger (UP.ledger).
function strategyOptions(c) {
  if (!c || !UP.ledger) return [];
  const f = planFacts(c).filter(x => x.src !== 'y'), out = [], g = planAltCost(c);
  for (const ch of chainsOn()) {
    const e = f.filter(x => ch.E.test(x.code)), p = f.filter(x => ch.P.test(x.code));
    let st = 0;
    if (e.length) st += e.some(x => x.code[5] === '1') ? 2 : 1;
    if (p.length) st += p.some(x => x.code[5] === '1') ? 2 : 1;
    if (e.length && p.length) st += 1;
    // a commander that pays off its own deck's cards again and again (landfall, enters, deaths of yours) is the plan's engine
    // (UP.stratPayN: without this commander's play data its own engine is the best guide, so it may lead; with data the themes lead)
    if (p.some(x => x.code[0] === 'w' && x.code[3] === 'm' && x.code[5] === '1')) st = Math.max(st, UP.stratPayN && !(EDH.key === c.n && EDH.map && EDH.map.size >= 60) ? UP.stratPayN : UP.stratPay);
    if (ch.id === 'legendary' && g.some(x => x.cls === 'g')) st = 4;
    if (ch.id === 'legendary' && p.some(x => /^wcamg/.test(x.code))) st = Math.max(st, 4);   // pays off legendary spells (Jodah)
    // web-slinging or ninjutsu granted: the commander supplies the returns, so the re-cast plan is its targets
    if (ch.id === 'recast' && g.some(x => x.kw === 'web-slinging' || x.kw === 'ninjutsu')) st = Math.max(st, 3);
    if (st) out.push({key: 'plan:' + ch.id, label: ch.label, strength: st, why: (p.length ? 'it ' + ch.pay : 'it ' + ch.en)});
  }
  // UP.strat2 (idea strategy2): options the commander's trigger does not really set up stop leading (engine/strat2.js)
  if (UP.strat2 && typeof s2Options === 'function') return s2Options(c, out);
  return out.sort((a, b) => b.strength - a.strength);
}
// ===== Win check (V4 Phase 03 chunk 6, UP.winChk read-out; design https://claude.ai/artifact/Wu86NsFdqKake9Ap1vRBR6 section 7) =====
// The deck's distinct ways to end a game, each counted only when its supports are in the deck: {ok, routes: [{kind, label,
// cards, support, missing}], text}. ok: two routes or more, or one route and two tutors. A read-out only: the score is unchanged.
const DRAIN_RE = /each opponent loses (?:\d+|x|that much) life|deals? (?:\d+|x|that much) damage to each opponent|target (?:player|opponent) loses (?:\d+|x) life/i;
function winCheck(d) {
  if (!d) return {ok: false, routes: [], text: ''};
  const cmd = [d.commander, d.partner].filter(Boolean).map(find).filter(Boolean),
    rows = (d.cards || []).map(e => find(e.n)).filter(c => c && !tags(c).land),
    all = cmd.concat(rows), routes = [], P = planOf(d);
  const ident = cmd.length ? [...new Set([].concat(...cmd.map(c => c.ci)))] : [];
  // 1. a complete winning combo
  const cb = typeof COMBOS !== 'undefined' && COMBOS.list && COMBOS.list.length ? combosOf(d, ident) : {full: []};
  const wins = cb.full.filter(x => x.win);
  if (wins.length) routes.push({kind: 'combo', label: 'Combo: ' + wins[0].names.join(' + '), cards: wins[0].names, support: wins.length, missing: ''});
  // 2. finishers by text (mass pump, extra combats, win the game …): one is a route, as the score counts them
  const fin = all.filter(finByText);
  if (fin.length) routes.push({kind: 'finisher', label: 'Finishers: ' + fin.slice(0, 3).map(c => c.n).join(', '), cards: fin.map(c => c.n), support: fin.length, missing: ''});
  // 3. drain fed by a working chain: 3+ drain cards and a detected chain that is not thin on its feeding side
  const drain = all.filter(c => DRAIN_RE.test(c.o || '') && !finByText(c)), fed = P.chains.find(x => x.thin !== 'enablers' && x.strength >= 3);
  if (drain.length >= 3) routes.push({kind: 'drain', label: 'Drain with ' + drain.slice(0, 2).map(c => c.n).join(' and ') + (fed ? ', fed by ' + fed.label.toLowerCase() : ''), cards: drain.map(c => c.n), support: drain.length, missing: fed ? '' : 'a chain that keeps the drain cards triggering'});
  // 4. commander damage: a commander with power 5+ and evasion, and 6+ equipment, auras or pump spells for it
  const vol = rows.filter(c => /\bEquipment\b|\bAura\b/.test(frontType(c)) || /target creature (?:gets|gains) \+\d/i.test(c.o || '')).length;
  for (const c of cmd) if ((parseInt(String(c.pt || '').split('/')[0], 10) || 0) >= 5 && /flying|trample|can't be blocked|menace|shadow/i.test(c.o || '') && vol >= 6)
    routes.push({kind: 'commander', label: 'Commander damage with ' + c.n, cards: [c.n], support: vol, missing: ''});
  // 5. big threats: bodies of power 6+ with evasion or 8+ count half each; two make a route
  const big = rows.filter(c => isFinisher(c) && !finByText(c));
  if (big.length >= 4) routes.push({kind: 'threats', label: 'Big threats: ' + big.slice(0, 3).map(c => c.n).join(', '), cards: big.map(c => c.n), support: big.length / 2, missing: ''});
  const tut = rows.filter(c => tags(c).roles.has('tutor')).length,
    ok = routes.length >= 2 || (routes.length === 1 && tut >= 2);
  const text = routes.length
    ? (ok ? 'How this deck wins: ' : 'Only one way to win: ') + routes.map((r, i) => (routes.length > 1 ? i + 1 + '. ' : '') + r.label + (r.missing ? ' (missing ' + r.missing + ')' : '')).join(' ') + (ok ? '' : routes.length === 1 && tut < 2 ? '. Add a second way to win, or tutors to find this one.' : '')
    : 'No clear way to win yet: add finishers, a combo, or payoffs that drain or overrun.';
  return {ok, routes, tutors: tut, text};
}
