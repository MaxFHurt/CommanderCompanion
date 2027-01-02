// Card rules batch 105 (agent B, seventh pass): by-hand cards from the popularity list. All code here; other files have only hook
// lines. Every reader matches its card's whole wording (and name), so none can take over another card's line. Choices made as the
// spell or ability resolves are asked by gatherB215B (hooked in ops.js).
//  Fatal Fissure, Xander's Pact, Devouring Greed, Requiting Hex, Vanish into Memory, Crush Underfoot, Marath, Nahiri's
//  Warcrafting, Mirror Match, Stangg (Echo Warrior), Vivien's Stampede, Counterlash.
import { definitionFor, locateCardInGame, moveCard, enterAttackingB130C } from './effects.js';
import { attach } from '../game/attachments.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\u2019/g, "'").replace(/\s+/g, ' ').trim().replace(/\.$/, '').toLowerCase();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const headOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const subOf = d => String(d?.typeLine || '').split('//')[0].split('\u2014').slice(1).join(' ');
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const fieldOf = (game, pid) => (game.players || []).flatMap(p => (p.deck?.battlefield || []).map(c => ({ card: c, player: p }))).filter(h => !h.card.phasedOut && ctrlOf(h) === pid).map(h => h.card);
const isSubtype = (game, c, sub) => { const d = definitionFor(game, c); return new RegExp(`\\b${sub}\\b`, 'i').test(subOf(d)) || cardHasKeyword(c, d, 'changeling', game); };
const CARD_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Planeswalker', 'Sorcery', 'Land'];

/** Whole-text readers. Returns a compile result or null. */
export function wholeB215B(text, compileFn, sourceName = '') {
  const s = norm(text);
  if (!s) return null;
  const me = String(sourceName || '');
  const c = t => compileFn(t, { sourceName });

  if (me === 'Fatal Fissure' && s === 'choose target creature. when that creature dies this turn, you earthbend 4')
    return done([{ kind: 'b215B-fissure', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);

  if (me === "Xander's Pact" && s === "each opponent exiles the top card of their library. you may cast spells from among those cards this turn. if you cast a spell this way, pay life equal to that spell's mana value rather than pay its mana cost") {
    const a = c("Each opponent exiles the top card of their library. You may cast spells from among those cards this turn.");
    return ok(a) && a.effects.length === 2 && a.effects[0].kind === 'b118B-exile-top' && a.effects[1].kind === 'b114-permit' ? done([{ kind: 'b215B-xander', then: a.effects }]) : null;
  }

  if (me === 'Devouring Greed' && s === 'target player loses 2 life plus 2 life for each spirit sacrificed this way. you gain that much life')
    return done([{ kind: 'b215B-greed', bind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }]);

  if (me === 'Requiting Hex' && s === "destroy target creature with mana value 2 or less. if this spell's additional cost was paid, you gain 2 life") {
    const a = c('Destroy target creature with mana value 2 or less.');
    return ok(a) ? done([...a.effects, { kind: 'b215B-blight-life', amount: 2 }], a.requirements) : null;
  }

  if (me === 'Vanish into Memory' && s === "exile target creature. you draw cards equal to that creature's power. at the beginning of your next upkeep, return that card to the battlefield under its owner's control. if you do, discard cards equal to that creature's toughness")
    return done([{ kind: 'b215B-vanish', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);

  if (me === 'Crush Underfoot' && s === 'choose a giant creature you control. it deals damage equal to its power to target creature')
    return done([{ kind: 'b215B-crush', bind: 'giantB215B', targetBind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }]);

  if (me === 'Marath, Will of the Wild') {
    const m = /^(put x \+1\/\+1 counters on target creature|marath deals x damage to any target|create an x\/x green elemental creature token)\. x can't be 0$/.exec(s);
    if (m) {
      const a = c(m[1].startsWith('marath') ? 'Marath deals X damage to any target.' : `${m[1][0].toUpperCase()}${m[1].slice(1).replace('x', 'X').replace('x/x', 'X/X').replace('elemental', 'Elemental')}.`);
      if (!ok(a) || !(a.requirements || []).some(r => r.kind === 'number' && r.bind === 'X')) return null;
      return done(a.effects, a.requirements.map(r => (r.kind === 'number' && r.bind === 'X' ? { ...r, min: 1 } : r)));
    }
  }

  if (me === "Nahiri's Warcrafting" && s === "nahiri's warcrafting deals 5 damage to target creature, planeswalker, or battle. look at the top x cards of your library, where x is the excess damage dealt this way. you may exile one of those cards. put the rest on the bottom of your library in a random order. you may play the exiled card this turn")
    return done([{ kind: 'b215B-warcrafting', bind: 'target0', pickBind: 'pickB215B', sourceName: me }], [{ kind: 'target', bind: 'target0', scope: 'target creature, planeswalker, or battle', label: 'target creature, planeswalker, or battle' }]);

  if (me === 'Mirror Match' && (s === "for each creature attacking you or a planeswalker you control, create a token that's a copy of that creature and that's blocking that creature. exile those tokens at end of combat"
    || s === "cast this spell only during the declare blockers step. for each creature attacking you or a planeswalker you control, create a token that's a copy of that creature and that's blocking that creature. exile those tokens at end of combat"))
    return done([{ kind: 'b215B-mirror' }]);

  if (me === 'Stangg, Echo Warrior' && s === "create stangg twin, a legendary 3/4 red and green human warrior creature token. it enters tapped and attacking. for each aura and equipment attached to stangg, create a token that's a copy of it attached to stangg twin. sacrifice all tokens created this way at the beginning of the next end step")
    return done([{ kind: 'b215B-stangg' }]);

  if (me === "Vivien's Stampede" && s === 'each creature you control gains vigilance, trample, and melee until end of turn. at the beginning of the next main phase this turn, draw a card for each player who was dealt combat damage this turn') {
    const a = c('Each creature you control gains vigilance, trample, and melee until end of turn.');
    return ok(a) ? done([...a.effects, { kind: 'b215B-stampede' }]) : null;
  }

  if (me === 'Counterlash' && s === 'counter target spell. you may cast a spell that shares a card type with it from your hand without paying its mana cost') {
    const a = c('Counter target spell.');
    return ok(a) && a.effects.length === 1 && a.requirements.length === 1
      ? done([{ kind: 'b215B-counterlash', bind: a.effects[0].bind || a.requirements[0].bind, castBind: 'castB215B', counter: a.effects[0] }], a.requirements) : null;
  }
  if (me === 'Storm of Forms' && s === "when you cast this spell, copy it for each kind of counter among permanents you control. you may choose new targets for the copies. return target nonland permanent to its owner's hand") {
    const a = c("Return target nonland permanent to its owner's hand.");
    return ok(a) ? done(a.effects, a.requirements) : null;
  }

  if (me === 'Draconic Intervention' && s === 'draconic intervention deals x damage to each non-dragon creature, where x is the exiled card\'s mana value. if a creature dealt damage this way would die this turn, exile it instead. exile draconic intervention') {
    const a = c('Draconic Intervention deals 1 damage to each non-Dragon creature. If a creature dealt damage this way would die this turn, exile it instead.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'damage-each' && a.effects[0].exileIfDies
      ? done([{ ...a.effects[0], amount: 'X', sourceName: me }, { kind: 'exile-self' }]) : null;
  }

  // The trigger line on its own (the copies are made by keyword-triggers.js, castCopyB215B; this is never resolved).
  if (me === 'Storm of Forms' && s === 'copy it for each kind of counter among permanents you control. you may choose new targets for the copies')
    return done([{ kind: 'b215B-storm-marker' }]);

  if (me === 'Nihilith' && /^if this card is suspended, (?:you may )?remove a time counter from this card$/.test(s))
    return done([{ kind: 'b215B-nihilith' }]);
  return null;
}

/** keyword-triggers.js: Storm of Forms copies itself once for each kind of counter among permanents you control. */
export function castCopyB215B(game, player, def, text) {
  if (def?.name !== 'Storm of Forms' || !/When you cast this spell, copy it for each kind of counter among permanents you control\./i.test(text)) return null;
  const kinds = new Set(fieldOf(game, player.playerId).flatMap(c => Object.entries(c.counters || {}).filter(([, n]) => Number(n) > 0).map(([k]) => k.toLowerCase())));
  return { special: 'storm', stormCount: kinds.size, label: 'Copy', text: 'Copy this spell for each kind of counter among permanents you control. You may choose new targets for the copies.' };
}

// --- Choices made as it resolves ----------------------------------------------------------------------------------------
/** Lethal damage still needed by the target (for excess damage); null when it is not a damageable permanent. */
function needsB215B(game, id) {
  const h = onField(game, id);
  if (!h) return null;
  const d = definitionFor(game, h.card), head = headOf(d), rows = [];
  if (/\bCreature\b/.test(head)) rows.push(Math.max(0, effectiveToughness(h.card, d, game) - Number(h.card.damageMarked || 0)));
  if (/\bPlaneswalker\b/.test(head)) rows.push(Number(h.card.counters?.loyalty || 0));
  if (/\bBattle\b/.test(head)) rows.push(Number(h.card.counters?.defense || 0));
  return rows.length ? Math.min(...rows) : null;
}
/** The toughness a card exiled by Vanish into Memory will have once it is back (tried on a copy of the game). */
function toughnessBackB215B(game, id) {
  try {
    const g = structuredClone(game);
    moveCard(g, id, 'battlefield', {});
    const h = locateCardInGame(g, id);
    if (h?.zone === 'battlefield') return Math.max(0, effectiveToughness(h.card, definitionFor(g, h.card), g));
  } catch { /* falls back to the printed number */ }
  const h = locateCardInGame(game, id);
  return Math.max(0, Number(definitionFor(game, h?.card)?.toughness) || 0);
}
const typesOf = d => CARD_TYPES.filter(t => new RegExp(`\\b${t}\\b`).test(headOf(d)));

export function gatherB215B(game, top, you, bindings, ask) {
  for (const e of (top.effects || top.compiled?.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b215B-'))) {
    const source = top.name || top.sourceName || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, prompt, options, extra = {}) => ask(`b215B:${key}`, () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options, ...extra }));
    if (e.kind === 'b215B-earthbend') {
      const rows = fieldOf(game, you.playerId).filter(c => /\bLand\b/.test(headOf(definitionFor(game, c))));
      bindings.target0 = rows.length ? choose('earth', 'Earthbend 4: choose a land you control.', rows.map(opt), { private: false }) : null;
    }
    if (e.kind === 'b215B-crush') {
      const rows = fieldOf(game, you.playerId).filter(c => /\bCreature\b/.test(headOf(definitionFor(game, c))) && isSubtype(game, c, 'Giant'));
      bindings[e.bind] = rows.length ? choose('giant', 'Choose a Giant creature you control.', rows.map(opt), { private: false }) : null;
    }
    if (e.kind === 'b215B-vanish-return') {
      const h = locateCardInGame(game, e.cardId);
      if (h?.zone !== 'exile') continue;
      const hand = you.deck.hand || [], need = Math.min(toughnessBackB215B(game, e.cardId), hand.length);
      bindings.discardB215B = !need ? [] : need === hand.length ? hand.map(c => c.instanceId)
        : [].concat(ask('b215B:vanish', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-many', private: true, source, title: source, prompt: `${nameOf(game, h.card)} returns: discard ${need} card${need === 1 ? '' : 's'}.`, min: need, max: need, options: hand.map(opt) })) || []);
    }
    if (e.kind === 'b215B-nihilith') {
      const h = locateCardInGame(game, top.sourceId);
      if (h?.zone !== 'exile' || !h.card.suspended || !(Number(h.card.counters?.time || 0) > 0)) continue;
      bindings.nihilithB215B = choose('nihilith', 'Remove a time counter from Nihilith?', [{ id: 'yes', label: 'Remove one' }, { id: 'no', label: 'Don\u2019t' }], { private: false });
    }
    if (e.kind === 'b215B-warcrafting') {
      const needs = needsB215B(game, bindings[e.bind]);
      const x = needs == null ? 0 : Math.max(0, 5 - needs);
      const rows = (you.deck.remainingLibrary || []).slice(0, x);
      bindings[e.pickBind] = rows.length ? choose('nahiri', `You may exile one of the top ${rows.length} card${rows.length === 1 ? '' : 's'} (you may play it this turn).`, [...rows.map(opt), { id: 'none', label: 'Exile nothing' }]) : null;
    }
    if (e.kind === 'b215B-counterlash') {
      const target = (game.stack || []).find(x => x.id === bindings[e.bind] || x.card?.instanceId === bindings[e.bind]);
      const types = typesOf(target?.card ? definitionFor(game, target.card) : null);
      const rows = (you.deck.hand || []).filter(c => { const d = definitionFor(game, c); return !/\bLand\b/.test(headOf(d)) && typesOf(d).some(t => types.includes(t)); });
      bindings[e.castBind] = rows.length ? choose('lash', 'You may cast a spell that shares a card type with the countered spell without paying its mana cost.', [...rows.map(opt), { id: 'none', label: 'Cast nothing' }]) : null;
    }
  }
}

// --- Resolution ------------------------------------------------------------------------------------------------------
export function applyB215B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const me = playerOf(game, controllerId), opts = { onEvent: emitFx };
  const k = effect.kind;

  if (k === 'b215B-fissure') {   // a delayed "when that creature dies" trigger (b128C watcher); the land is chosen as it resolves
    if (!onField(game, bindings[effect.bind])) { notes.push('No creature to watch.'); return; }
    run([{ kind: 'b128C-watch', ev: 'dies', bind: effect.bind, effects: [{ kind: 'b215B-earthbend' }] }]);
    return;
  }
  if (k === 'b215B-earthbend') {
    const h = onField(game, bindings.target0);
    if (!h || ctrlOf(h) !== controllerId || !/\bLand\b/.test(headOf(definitionFor(game, h.card)))) { notes.push('No land to earthbend.'); return; }
    run([
      { kind: 'animate', bind: 'target0', power: 0, toughness: 0, addTypes: ['Creature'], subtypes: [], keywords: ['Haste'], colors: null, expires: null },
      { kind: 'counter', bind: 'target0', counter: '+1/+1', amount: 4 }, { kind: 'earthbend-mark', bind: 'target0' }]);
    return;
  }
  if (k === 'b215B-xander') {
    const exiled = () => (game.players || []).flatMap(p => p.deck.exile || []);
    const before = new Set(exiled().map(c => c.instanceId));
    run(effect.then);
    for (const card of exiled()) if (!before.has(card.instanceId) && card.playPermission) card.playPermission.lifeMvB213C = true;   // casting.js: life instead of mana
    return;
  }
  if (k === 'b215B-greed') {
    const who = playerOf(game, bindings[effect.bind]);
    if (!who) { notes.push('No target player.'); return; }
    const before = Number(who.life || 0);
    run([{ kind: 'life', scope: 'you', amount: 2 + 2 * Number(bindings.sacCountB210A || 0), deltaSign: -1, bind: effect.bind }]);
    const lost = Math.max(0, before - Number(who.life || 0));
    if (lost) run([{ kind: 'life', scope: 'you', amount: lost, deltaSign: 1 }]);
    return;
  }
  if (k === 'b215B-blight-life') {
    if (bindings.blightedB207B) run([{ kind: 'life', scope: 'you', amount: effect.amount, deltaSign: 1 }]);
    return;
  }
  if (k === 'b215B-vanish') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) { notes.push('The target is gone.'); return; }
    const id = h.card.instanceId, d = definitionFor(game, h.card), power = Math.max(0, effectivePower(h.card, d, game)), token = !!h.card.token;
    run([{ kind: 'exile', bind: effect.bind }]);
    if (power) run([{ kind: 'draw', scope: 'you', amount: power }]);
    if (!token && locateCardInGame(game, id)?.zone === 'exile')
      run([{ kind: 'delay', when: { event: 'upkeep', whose: 'owner' }, effects: [{ kind: 'b215B-vanish-return', cardId: id }], requirements: [] }]);
    return;
  }
  if (k === 'b215B-vanish-return') {
    if (locateCardInGame(game, effect.cardId)?.zone !== 'exile') { notes.push('The card is no longer in exile.'); return; }
    moveCard(game, effect.cardId, 'battlefield', opts);
    if (!onField(game, effect.cardId)) return;
    for (const id of [].concat(bindings.discardB215B || [])) if ((me?.deck.hand || []).some(c => c.instanceId === id)) moveCard(game, id, 'graveyard', { ...opts, discard: true });
    return;
  }
  if (k === 'b215B-crush') {
    const giant = onField(game, bindings[effect.bind]), target = onField(game, bindings[effect.targetBind]);
    if (!giant || ctrlOf(giant) !== controllerId || !target) { notes.push('No damage is dealt.'); return; }
    run([{ kind: 'damage-from-selected-creature', sourceId: giant.card.instanceId, targetId: target.card.instanceId, amount: { kind: 'source-power' } }]);
    return;
  }
  if (k === 'b215B-warcrafting') {
    const id = bindings[effect.bind], needs = needsB215B(game, id);
    if (needs == null) { notes.push('The target is gone.'); return; }
    const mark = () => { const h = onField(game, id); return h ? [Number(h.card.damageMarked || 0), Number(h.card.counters?.loyalty || 0), Number(h.card.counters?.defense || 0)] : null; };
    const a = mark();
    run([{ kind: 'damage', amount: 5, bind: effect.bind, sourceName: effect.sourceName }]);
    const b = mark();
    const dealt = b ? Math.max(b[0] - a[0], a[1] - b[1], a[2] - b[2]) : 5;
    const x = Math.max(0, dealt - needs), lib = me?.deck.remainingLibrary || [];
    const rows = lib.slice(0, x);
    if (!rows.length) { notes.push('No excess damage.'); return; }
    const pick = rows.find(c => c.instanceId === bindings[effect.pickBind]);
    const rest = rows.filter(c => c !== pick);
    if (pick) {
      moveCard(game, pick.instanceId, 'exile', opts);
      const h = locateCardInGame(game, pick.instanceId);
      if (h?.zone === 'exile') run([{ kind: 'b114-permit', until: 'turn', castOnly: false, free: false, anyMana: false, one: false }], { lastMoved: [pick.instanceId] });
    }
    // The rest to the bottom in a random order.
    const order = rest.map(c => ({ c, r: Math.random() })).sort((p, q) => p.r - q.r).map(p => p.c);
    for (const c of order) { const at = lib.indexOf(c); if (at >= 0) { lib.splice(at, 1); lib.push(c); } }
    notes.push(`Looked at ${rows.length}${pick ? `; exiled ${nameOf(game, pick)}` : ''}.`);
    return;
  }
  if (k === 'b215B-mirror') {
    const cs = game.combatState;
    const mine = (cs?.attackers || []).filter(a => onField(game, a.instanceId) && (a.targetId ? (() => { const t = onField(game, a.targetId); return !!t && ctrlOf(t) === controllerId && /\bPlaneswalker\b/.test(headOf(definitionFor(game, t.card))); })() : a.defenderId === controllerId));
    const made = [];
    for (const a of mine) {
      const before = (bindings.lastCreated || []).length;
      run([{ kind: 'copy-token', targetId: a.instanceId }]);
      for (const id of (bindings.lastCreated || []).slice(before)) {
        made.push(id);
        if (!/\bCreature\b/.test(headOf(definitionFor(game, onField(game, id)?.card)))) continue;
        cs.blocks = cs.blocks || {}; cs.blocks[controllerId] = cs.blocks[controllerId] || { confirmed: true, assignments: [] };
        cs.blocks[controllerId].assignments.push({ attackerId: a.instanceId, blockerId: id });
      }
    }
    if (made.length) run([{ kind: 'delay', when: { event: 'end-combat', sameTurn: true }, effects: made.map(id => ({ kind: 'b215B-exile-token', cardId: id })), requirements: [] }]);
    return;
  }
  if (k === 'b215B-exile-token') {
    if (onField(game, effect.cardId)) moveCard(game, effect.cardId, 'exile', opts);
    return;
  }
  if (k === 'b215B-stangg') {
    const src = bindings.sourceId, made = [];
    const attackedRow = (game.combatState?.attackers || []).find(a => a.instanceId === src);
    const before = (bindings.lastCreated || []).length;
    run([{ kind: 'create-token', amount: 1, power: 3, toughness: 4, name: 'Stangg Twin', typeLine: 'Token Legendary Creature \u2014 Human Warrior', keywords: [], colors: ['R', 'G'] }]);
    const twins = (bindings.lastCreated || []).slice(before);
    made.push(...twins);
    for (const id of twins) {
      const h = onField(game, id); if (!h) continue;
      h.card.tapped = true;
      if (attackedRow) enterAttackingB130C(game, controllerId, h.card, bindings);
    }
    // What is attached to Stangg now (if Stangg has left, nothing is).
    const attached = onField(game, src) ? (game.players || []).flatMap(p => p.deck.battlefield || []).filter(c => c.attachedTo === src && /\b(?:Aura|Equipment)\b/.test(subOf(definitionFor(game, c)))) : [];
    for (const c of attached) for (const twin of twins) {
      const b = (bindings.lastCreated || []).length;
      run([{ kind: 'copy-token', targetId: c.instanceId }]);
      for (const id of (bindings.lastCreated || []).slice(b)) { made.push(id); attach(game, id, twin); }
    }
    if (made.length) run([{ kind: 'delay', when: { event: 'end-step', sameTurn: String(game.phase) !== 'end-step' }, effects: made.map(id => ({ kind: 'b215B-sacrifice-token', cardId: id })), requirements: [] }]);
    return;
  }
  if (k === 'b215B-sacrifice-token') {
    const h = onField(game, effect.cardId);
    if (h && ctrlOf(h) === controllerId) run([{ kind: 'sacrifice', targetId: effect.cardId }], { b215Bsac: effect.cardId });
    return;
  }
  if (k === 'b215B-stampede') {
    const phase = String(game.phase || '');
    const event = ['untap', 'upkeep', 'draw'].includes(phase) ? 'precombat-main-start' : ['precombat-main', 'begin-combat', 'declare-attackers', 'declare-blockers', 'combat-damage', 'end-combat', 'combat'].includes(phase) ? 'postcombat-main-start' : null;
    if (!event) { notes.push('There is no later main phase this turn.'); return; }
    run([{ kind: 'delay', when: { event, sameTurn: true }, effects: [{ kind: 'b215B-stampede-draw' }], requirements: [] }]);
    return;
  }
  if (k === 'b215B-stampede-draw') {
    const t = game.b114Tally?.turn === Number(game.turnNumber || 0) ? game.b114Tally : {};
    const n = Object.entries(t.combatB184C || {}).filter(([, v]) => Number(v) > 0).length;
    if (n) run([{ kind: 'draw', scope: 'you', amount: n }]); else notes.push('No player was dealt combat damage this turn.');
    return;
  }
  if (k === 'b215B-nihilith') {
    if (bindings.nihilithB215B !== 'no') run([{ kind: 'b193C-suspend-tick' }]);
    return;
  }
  if (k === 'b215B-counterlash') {
    run([effect.counter]);
    const id = bindings[effect.castBind];
    if (id && id !== 'none' && (me?.deck.hand || []).some(c => c.instanceId === id) && game.flow) game.flow.freeCastQueue = [...(game.flow.freeCastQueue || []), { playerId: controllerId, instanceId: id }];
  }
}
