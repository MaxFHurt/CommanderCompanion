// Phase 15 batch 42 (agent A, second pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Brought Back / Continue? / Samwise the Stouthearted: "Choose up to N target [type] cards in your graveyard that were put there from the
//    battlefield this turn. Return them to the battlefield [tapped] / to your hand." (b101-gy-cards requirement with b152A filters, asked as it is cast)
//  - Marshal's Anthem: "return up to X target creature cards from your graveyard to the battlefield, where X is the number of times this was kicked."
//  - Mandate of Abaddon: "Choose target creature you control. Destroy all creatures with power less than that creature's power."
//  - Contest of Claws: "… If excess damage was dealt this way, discover X, where X is that excess damage."
//  - Aerith, Last Ancient: "Return target creature card … to your hand. If you gained 7 or more life this turn, return that card to the battlefield instead."
//  - Betor, Ancestor's Voice: counters equal to the life you gained this turn, and a return limited by the life you lost this turn.
//  - Bringer of the Last Gift: "each player sacrifices all other creatures they control. Then each player returns all creature cards from their
//    graveyard that weren't put there this way to the battlefield."
//  - March of Progress: "Choose target artifact creature you control. For each creature chosen this way, create a token that's a copy of it." (and its overload)
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const cap = t => `${t[0].toUpperCase()}${t.slice(1)}`;
const TYPES = 'permanent|creature|artifact|enchantment|land|planeswalker';

/** Cards put into a graveyard from the battlefield this turn, as they last arrived (b114 tally). */
function lastArrivals(game) {
  const T = game.b114Tally?.turn === Number(game.turnNumber || 0) ? game.b114Tally : {};
  const last = new Map();
  for (const r of T.toGraveyard || []) if (r.id) last.set(r.id, r);
  return last;
}
const typeFits = (typeLine, type) => type === 'permanent' || new RegExp(`\\b${type}\\b`, 'i').test(String(typeLine || '').split('—')[0]);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB152A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // --- Brought Back / Continue? / Samwise: cards that were put into your graveyard from the battlefield this turn
  if ((m = s.match(new RegExp(`^choose (up to (one|two|three|four|five|six)) target (${TYPES}) cards? in your graveyard that (?:was|were) put there from the battlefield this turn\\. return (?:it|them) (to the battlefield( tapped)?|to your hand)(?:\\. (then the ring tempts you))?\\.?$`, 'i')))) {
    const upTo = /^up to/i.test(m[1]), max = upTo ? NUM[m[2].toLowerCase()] : 1;
    const toBf = /battlefield/i.test(m[4]);
    const ring = m[6] ? compileFn('The Ring tempts you.', { sourceName }) : null;
    if (m[6] && !ok(ring)) return null;
    const req = { kind: 'b101-gy-cards', b152A: true, bind: 'b152Agy', max, mine: true, fromBfTurn: true, types: m[3].toLowerCase(), label: `${upTo ? 'up to ' : ''}${max} ${m[3].toLowerCase()} card${max === 1 ? '' : 's'} put into your graveyard from the battlefield this turn` };
    return done([{ kind: 'b152A-return-chosen', bind: 'b152Agy', to: toBf ? 'battlefield' : 'hand', tapped: !!m[5] }, ...(ring ? ring.effects : [])], [req, ...(ring ? ring.requirements : [])]);
  }
  // --- Marshal's Anthem (multikicker): up to X target creature cards from your graveyard, X = times kicked
  if ((m = s.match(/^return up to x target (creature|artifact|enchantment|permanent) cards from your graveyard to the battlefield, where x is the number of times (?:this|it)[a-z ]*? was kicked\.?$/i))) {
    const req = { kind: 'b101-gy-cards', b152A: true, bind: 'b152Agy', maxExpr: { kind: 'b101-kicked' }, mine: true, fromBfTurn: false, types: m[1].toLowerCase(), label: `up to X ${m[1].toLowerCase()} cards from your graveyard (X: times kicked)` };
    return done([{ kind: 'b152A-return-chosen', bind: 'b152Agy', to: 'battlefield', tapped: false }], [req]);
  }
  // --- Mandate of Abaddon
  if (/^choose target creature you control\. destroy all creatures with power less than that creature'?s power\.?$/i.test(s)) {
    const r = compileFn('Destroy target creature you control.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'destroy' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || r.requirements[0].bind !== e.bind) return null;
    return done([{ kind: 'b152A-destroy-power-less', bind: e.bind }], r.requirements);
  }
  // --- Contest of Claws
  if (/^target creature you control deals damage equal to its power to another target creature\. if excess damage was dealt this way, discover x, where x is that excess damage\.?$/i.test(s)) {
    const r = compileFn('Target creature you control deals damage equal to its power to another target creature.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'damage-from-selected-creature' || r.requirements.length !== 2) return null;
    return done([e, { kind: 'condition', test: 'b114-way-excess', skip: 1 }, { kind: 'b123B-discover', amount: { kind: 'b114-excess' } }], r.requirements);
  }
  // --- Aerith, Last Ancient: the stronger return when enough life was gained
  if ((m = s.match(/^(?:(if you gained life this turn), )?(return target creature card from your graveyard to your hand)\. if you gained (\d+) or more life this turn, return that card to the battlefield instead\.?$/i))) {
    m = [m[0], m[2], m[3], m[1]];
    const r = compileFn(`${cap(m[1])}.`, { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'return-from-graveyard' || e.to !== 'hand' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-target' || r.requirements[0].bind !== e.bind) return null;
    const T = { kind: 'condition', test: 'gained-life', min: Number(m[2]), skip: 1 };
    const body = [T, { ...e, to: 'battlefield', tapped: false }, { ...T, negate: true }, e];
    return done(m[3] ? [{ kind: 'condition', test: 'gained-life', min: 1, skip: body.length }, ...body] : body, r.requirements);   // Aerith: "Raise — … if you gained life this turn, …" (intervening if)
  }
  // --- Betor, Ancestor's Voice
  if (/^put a number of \+1\/\+1 counters on up to one other target creature you control equal to the amount of life you gained this turn\. return up to one target creature card with mana value less than or equal to the amount of life you lost this turn from your graveyard to the battlefield\.?$/i.test(s)) {
    const c = compileFn('Put a +1/+1 counter on up to one other target creature you control.', { sourceName });
    const ce = c?.effects?.[0];
    if (!ok(c) || c.effects.length !== 1 || ce.kind !== 'counter' || !ce.optional || c.requirements.length !== 1 || c.requirements[0].bind !== ce.bind) return null;
    const g = { kind: 'graveyard-target', bind: 'b152Agy', scope: 'target creature card with mana value x or less in your graveyard', label: 'up to one target creature card with mana value X or less (X: life you lost this turn)', xExpr: { kind: 'b152A-life-lost' }, optional: true };
    return done([{ ...ce, amount: { kind: 'b116A-life-gained' } }, { kind: 'b152A-if-chosen', bind: 'b152Agy', inner: { kind: 'return-from-graveyard', bind: 'b152Agy', to: 'battlefield', tapped: false } }], [...c.requirements, g]);
  }
  // --- Bringer of the Last Gift
  if ((m = s.match(/^(if you cast it, )?each player sacrifices all other creatures they control\. then each player returns all creature cards from their graveyard that weren'?t put there this way to the battlefield\.?$/i))) {
    const body = { kind: 'b152A-sac-others-return' };
    return done(m[1] ? [{ kind: 'condition', test: 'source-cast', skip: 1 }, body] : [body]);
  }
  // --- Omo, Queen of Vesuva: one counter on each of two separate optional targets
  if ((m = s.match(/^put an? ([a-z]+) counter on each of up to one target (land|creature|artifact|enchantment) and up to one target (land|creature|artifact|enchantment)\.?$/i)) && m[2].toLowerCase() !== m[3].toLowerCase()) {
    const r = compileFn(`Put a ${m[1]} counter on up to one target ${m[2]}. Put a ${m[1]} counter on up to one target ${m[3]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.requirements.length !== 2 || r.effects.some(e => e.kind !== 'counter' || !e.optional) || r.effects[0].bind === r.effects[1].bind) return null;
    return done(r.effects, r.requirements);
  }
  // --- Ashling, the Limitless: the token copy gets haste (the token, not the original), and is sacrificed unless its controller pays
  if ((m = s.match(/^create a token that'?s a copy of it\. the token gains haste until end of turn\. at the beginning of your next end step, sacrifice it unless you pay (\{[^.]+\})\.?$/i))) {
    const a = compileFn("Create a token that's a copy of it.", { sourceName });
    const d = compileFn(`At the beginning of your next end step, sacrifice it unless you pay ${m[1]}.`, { sourceName });
    const del = d?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'copy-of' || a.requirements.length || !ok(d) || d.effects.length !== 1 || del.kind !== 'delay' || del.effects.length !== 2 || del.effects[0].kind !== 'may-pay' || del.effects[1].kind !== 'sacrifice') return null;
    return done([a.effects[0], { kind: 'grant-keyword-recent', keyword: 'Haste', expires: 'cleanup' }, { ...del, effects: [del.effects[0], { kind: 'sacrifice-ids', fromBind: '__recent' }] }]);
  }
  // --- March of Progress (target form, and the overloaded "each" form)
  if ((m = s.match(/^choose (target|each) artifact creature you control\. for each creature chosen this way, create a token that'?s a copy of it\.?$/i))) {
    if (/^each$/i.test(m[1])) return done([{ kind: 'b152A-copy-each', filter: 'Artifact' }]);
    const r = compileFn("Create a token that's a copy of target artifact creature you control.", { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'copy-token' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done(r.effects, r.requirements);
  }
  return null;
}

/** Requirement gathering (b101-gy-cards with b152A filters, called from gatherB101). Returns true when handled. */
export function gatherB152A(game, ctx, req, bindings, ask, key, title, base, util, resolveAmount) {
  if (!req.b152A) return false;
  const { player } = ctx;
  const last = req.fromBfTurn ? lastArrivals(game) : null;
  const rows = (player.deck.graveyard || []).filter(c => typeFits(definitionFor(game, c)?.typeLine, req.types || 'permanent') && (!last || (req.anyArrival ? last.has(c.instanceId) : last.get(c.instanceId)?.from === 'battlefield')));   // b158A: Night Nurse "put there from anywhere this turn"
  const max = req.maxExpr ? Math.max(0, Number(resolveAmount(game, player.playerId, req.maxExpr, { ...bindings, sourceId: bindings.sourceId || ctx.source?.instanceId || null })) || 0) : Number(req.max || 0);
  if (!rows.length || max < 1) { bindings[req.bind] = []; return true; }
  bindings[req.bind] = ask(key, () => ({ ...base, kind: 'choose-many', title, prompt: `Choose up to ${max} card${max === 1 ? '' : 's'}.`, min: req.required ? Math.min(1, rows.length) : 0, max: Math.min(max, rows.length), options: rows.map(card => util.cardOption(game, card, player, 'Your graveyard')) }));
  return true;
}

/** Amounts: "the amount of life you lost this turn". */
export function amountB152A(game, controllerId, amount) {
  if (amount.kind === 'b152A-life-lost') {
    const t = game.b114Tally;
    return t && t.turn === Number(game.turnNumber || 0) ? Number(t.lifeLost?.[controllerId] || 0) : 0;
  }
  return 0;
}

/** Effects. Returns true when handled. */
export function applyB152A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b152A-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const nameOf = c => definitionFor(game, c)?.name || 'A card';
  if (k === 'b152A-return-chosen') {
    const ids = [].concat(bindings[effect.bind] || []).filter(Boolean);
    const moved = [];
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'graveyard') continue;   // gone from the graveyard meanwhile: it stays where it is
      moveCard(game, id, effect.to, { controllerId, to: effect.to, tapped: !!effect.tapped, onEvent: emit });
      moved.push(nameOf(hit.card));
    }
    bindings.lastMoved = ids.filter(id => locateCardInGame(game, id)?.zone === (effect.to === 'hand' ? 'hand' : 'battlefield'));
    notes.push(moved.length ? `${moved.join(', ')} return${moved.length === 1 ? 's' : ''} from the graveyard ${effect.to === 'hand' ? 'to your hand' : `to the battlefield${effect.tapped ? ' tapped' : ''}`}.` : 'No card was returned.');
    return true;
  }
  if (k === 'b152A-if-chosen') {
    if (![].concat(bindings[effect.bind] || []).filter(Boolean).length) { notes.push('No card was chosen.'); return true; }
    applyFx([effect.inner]);
    return true;
  }
  if (k === 'b152A-destroy-power-less') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The chosen creature is gone, so nothing is destroyed.'); return true; }
    const limit = Number(effectivePower(hit.card, definitionFor(game, hit.card), game) || 0);
    const set = [];
    for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      const d = definitionFor(game, c);
      if (/\bCreature\b/.test(String(d?.typeLine || '').split('—')[0]) && Number(effectivePower(c, d, game) || 0) < limit) set.push(c.instanceId);   // the set is fixed before anything is destroyed
    }
    for (const id of set) { bindings.__b152A = id; if (locateCardInGame(game, id)?.zone === 'battlefield') applyFx([{ kind: 'destroy', bind: '__b152A' }]); }
    notes.push(`${set.length} creature${set.length === 1 ? ' has' : 's have'} power less than ${limit}.`);
    return true;
  }
  if (k === 'b152A-sac-others-return') {
    const sacrificed = new Set();
    for (const p of game.players || []) {
      if (p.eliminated) continue;
      for (const c of [...(p.deck?.battlefield || [])]) {
        if (c.instanceId === bindings.sourceId || !/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) continue;
        if ((c.controllerId || p.playerId) !== p.playerId) continue;
        sacrificed.add(c.instanceId);
        moveCard(game, c.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: emit });
      }
    }
    let n = 0;
    for (const p of game.players || []) {
      if (p.eliminated) continue;
      for (const c of [...(p.deck?.graveyard || [])]) {
        if (sacrificed.has(c.instanceId) || !/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) continue;
        moveCard(game, c.instanceId, 'battlefield', { controllerId: p.playerId, onEvent: emit });
        n++;
      }
    }
    notes.push(`${sacrificed.size} creature${sacrificed.size === 1 ? ' is' : 's are'} sacrificed; ${n} creature card${n === 1 ? ' returns' : 's return'} from graveyards.`);
    return true;
  }
  if (k === 'b152A-copy-each') {
    const set = (me?.deck?.battlefield || []).filter(c => { const t = String(definitionFor(game, c)?.typeLine || '').split('—')[0]; return /\bCreature\b/.test(t) && new RegExp(`\\b${effect.filter}\\b`).test(t) && (c.controllerId || me.playerId) === me.playerId; }).map(c => c.instanceId);
    for (const id of set) { bindings.__b152A = id; applyFx([{ kind: 'copy-token', bind: '__b152A' }]); }
    notes.push(`${set.length} token cop${set.length === 1 ? 'y is' : 'ies are'} created.`);
    return true;
  }
  return false;
}
