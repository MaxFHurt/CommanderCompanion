// Phase 14 batch 57 (agent C), third pass over by-hand cards (ranks ~5,600 and down). All code here; other files have only small hook lines.
//  - Apothecary White: "you create a Food token for each player being attacked" ("you create …" read as "create …").
//  - Varina, Lich Queen: "draw that many cards, then discard that many cards. You gain that much life." (that many = Zombies attacking).
//  - Honden of Night's Reach: "target opponent discards a card for each Shrine you control." (counted as the trigger is put on the stack)
//  - Show and Tell: "Each player may put an artifact, creature, enchantment, or land card from their hand onto the battlefield." (each player picks privately, then all enter)
//  - Shriekwood Devourer: "untap up to X lands, where X is the greatest power among those creatures." (X fixed as the trigger is put on the stack)
import { definitionFor, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });

/** Whole-text reader: returns a compiled result or null. */
export function wholeB167C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Apothecary White: "you create a Food token for each player being attacked." ----
  if ((m = s.match(/^you create (an? [A-Za-z]+ token for each player being attacked)\.?$/))) {
    const r = c(`Create ${m[1]}.`);
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length || e.kind !== 'create-token' || e.amount?.kind !== 'b101-attacked-now') return null;
    return done(r.effects);
  }

  // ---- Varina: "draw that many cards, then discard that many cards. You gain that much life." (that many = the trigger's amount, held in X) ----
  if ((m = s.match(/^draw that many cards, then discard that many cards\.?( you gain that much life\.?)?$/i))) {
    const effects = [{ kind: 'draw', scope: 'you', amount: { kind: 'binding', bind: 'eventAmount' } }, { kind: 'discard', scope: 'you', amount: 'X', cardsBind: 'discardCards0' }];
    if (m[1]) effects.push({ kind: 'life', scope: 'you', amount: { kind: 'binding', bind: 'eventAmount' }, deltaSign: 1 });
    return done(effects, [{ kind: 'discard-cards', bind: 'discardCards0', scope: 'you', amount: 'X', plusDrawBind: 'eventAmount' }]);
  }

  // ---- Honden of Night's Reach: the target opponent chooses what to discard; the count (Shrines you control) is X ----
  if ((m = s.match(/^target opponent discards a card for each ([A-Z][a-z]+) you control\.?$/))) {
    return done([{ kind: 'discard', scope: 'you', amount: 'X', bind: 'player0', cardsBind: 'discardCards1' }],
      [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }, { kind: 'discard-cards', bind: 'discardCards1', playerBind: 'player0', scope: 'target', amount: 'X' }]);
  }

  // ---- Shriekwood Devourer: X lands (you choose, up to X); X is the greatest power among the attackers ----
  if (/^untap up to X lands, where X is the greatest power among those creatures\.?$/i.test(s)) {
    const r = c('Untap up to two lands.');
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || e.kind !== 'untap-selection' || q.kind !== 'card-selection' || q.filter !== 'land' || !q.upTo || q.scope !== 'you') return null;
    return done(r.effects, [{ ...q, amount: 'X', label: 'lands to untap (up to X)' }]);
  }

  // ---- Show and Tell: every player (you first) privately picks a card of the listed types from their own hand or none; then all of them enter ----
  if ((m = s.match(/^each player may put (an? [a-z, ]+? card) from their hand onto the battlefield\.?$/i))) {
    const words = m[1].toLowerCase().replace(/^an? /, '').replace(/ card$/, '').split(/,? and\/or |,? or |, /).map(w => w.trim().replace(/^an? /, '')).filter(Boolean);
    if (!words.length || words.some(w => !/^(?:artifact|creature|enchantment|land)$/.test(w))) return null;
    return done([{ kind: 'b167C-each-put', bind: 'eachPut0', types: words }], [{ kind: 'b167C-each-put', bind: 'eachPut0', types: words }]);
  }
  return null;
}

/** ops.js triggerBindings: fixes X for the wordings above (needs the event / the board as the trigger goes on the stack). */
export function bindingsB167C(game, ev, text, bindings, trigger) {
  const s = String(text || '').replace(/\s*\([^()]*\)/g, '');
  const mine = trigger?.controllerId;
  let m;
  if (/discard that many cards\b/i.test(s) && /^Whenever you attack with one or more [A-Z][a-z]+s\b/i.test(s)) { bindings.X = Math.max(0, Number(ev?.amount || 0)); return; }
  if ((m = s.match(/target opponent discards a card for each ([A-Z][a-z]+) you control\.?$/))) {
    const p = (game.players || []).find(q => q.playerId === mine);
    bindings.X = (p?.deck?.battlefield || []).filter(c => new RegExp(`\\b${m[1]}\\b`).test(String(definitionFor(game, c)?.typeLine || ''))).length;
    return;
  }
  if (/untap up to X lands, where X is the greatest power among those creatures/i.test(s) && ev?.type === 'attackers-declared') {
    const ids = new Set(ev.attackers || []);
    const cards = (game.players || []).flatMap(p => p.deck?.battlefield || []).filter(c => ids.has(c.instanceId));
    bindings.X = cards.reduce((mx, c) => Math.max(mx, effectivePower(c, definitionFor(game, c), game)), 0);
  }
}

const handFits = (game, c, types, legendary = false) => { const tl = String(definitionFor(game, c)?.typeLine || '').toLowerCase(); return (!legendary || /\blegendary\b/.test(tl)) && types.some(w => new RegExp(`\\b${w}\\b`).test(tl)); };   // b176C: Iwamori (legendary)
/** Applies a b167C effect. Returns true if handled. */
export function applyB167C(game, controllerId, effect, bindings, notes, run, emit) {
  if (effect.kind !== 'b167C-each-put') return false;
  const picks = bindings[effect.bind] || {};
  const order = rotated(game, controllerId);
  for (const q of order) {
    if (effect.others && q.playerId === controllerId) continue;   // b172C: Hunted Wumpus, "each other player"
    const id = picks[q.playerId];
    if (!id) continue;
    const c = (q.deck?.hand || []).find(x => x.instanceId === id);
    if (!c || !handFits(game, c, effect.types, effect.legendary)) { notes.push(`${q.displayName} puts nothing onto the battlefield.`); continue; }
    moveCard(game, id, 'battlefield', { controllerId: q.playerId, onEvent: emit });
    notes.push(`${q.displayName} puts ${definitionFor(game, c)?.name || 'a card'} onto the battlefield.`);
  }
  return true;
}
const rotated = (game, controllerId) => { const all = (game.players || []).filter(x => !x.eliminated); const at = Math.max(0, all.findIndex(x => x.playerId === controllerId)); return [...all.slice(at), ...all.slice(0, at)]; };

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB167C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b167C-each-put') return false;
  const name = ctx?.sourceName || 'the spell', picks = {};
  for (const q of rotated(game, ctx?.player?.playerId)) {
    if (req.others && q.playerId === ctx?.player?.playerId) continue;   // b172C: "each other player"
    const rows = (q.deck?.hand || []).filter(c => c.instanceId !== bindings.sourceId && handFits(game, c, req.types, req.legendary));
    if (!rows.length) continue;
    const pick = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', private: true, title: `${name} — ${q.displayName}`,
      prompt: `${q.displayName}: you may put ${req.types.length === 1 ? 'a ' + (req.legendary ? 'legendary ' : '') + req.types[0] : 'an ' + req.types.slice(0, -1).join(', ') + ', or ' + req.types.slice(-1)[0]} card from your hand onto the battlefield.`,
      options: rows.map(c => util.cardOption(game, c, q, 'In your hand')), allowNone: true, noneLabel: 'None' }));
    if (rows.some(c => c.instanceId === pick)) picks[q.playerId] = pick;
  }
  bindings[req.bind] = picks;
  return true;
}
