// Phase 14 batch 66 (agent B, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Non-Human Cannonball: "Roll a six-sided die. If the result is N or less, this creature deals that much damage to you."
//  - Sawtooth Loon: "Draw two cards, then put two cards from your hand on the bottom of your library." (the cards about to be drawn are offered; the player picks both)
//  - Ceta Sanctuary: "if you control a red or green permanent, draw, then discard. If you control a red permanent and a green permanent, instead draw two cards, then discard a card."
//  - Clockwork Servant: condition "at least three mana of the same color was spent to cast it" (the per-colour amounts the cast recorded, b119B)
//  - Jagged Poppet: "Whenever this creature is dealt damage, discard that many cards."
//  - Idol of Endurance: "exile all creature cards with mana value N or less from your graveyard until this artifact leaves the battlefield" (they return to the graveyard: triggers.js)
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { cardFitsWords } from './effects-catalog.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

/** Condition text -> condition effect, or null (hooked from effects.js parseCondition). */
export function parseConditionB176B(t) {
  const m = String(t || '').trim().replace(/\.$/, '').match(/^at least (one|two|three|four|five|six|\d+) mana of the same colou?r was spent to cast (?:it|this spell|this creature|this permanent)$/i);
  if (!m) return null;
  const n = NUMW[m[1].toLowerCase()] ?? Number(m[1]);
  return n >= 1 ? { test: 'b176B-same-color', min: n } : null;
}
/** Truth of a b176B condition, or undefined when the test is not ours. */
export function conditionHoldsB176B(game, controllerId, effect, bindings) {
  if (effect.test !== 'b176B-same-color') return undefined;
  const res = game.__resolvingFull, onStack = res && res.card?.instanceId === bindings.sourceId ? res : (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId || x.id === bindings.sourceId);
  const counts = onStack?.colorCounts || locateCardInGame(game, bindings.sourceId)?.card?.colorCounts || {};
  return Object.values(counts).some(v => Number(v) >= effect.min);
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB176B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Non-Human Cannonball ----
  if ((m = s.match(/^(roll an? (?:four|six|eight|ten|twelve|twenty)-sided die)\. if the result is (\d+) or less, (?:this creature|this permanent) deals that much damage to you$/i))) {
    const roll = c(m[1] + '.');
    const dmg = c('This creature deals 1 damage to you.');
    if (!ok(roll) || roll.effects.length !== 1 || roll.effects[0].kind !== 'roll-die' || roll.requirements.length || !ok(dmg) || dmg.effects.length !== 1 || dmg.effects[0].kind !== 'damage' || dmg.requirements.length) return null;
    return done([roll.effects[0], { kind: 'condition', test: 'b143B-die-vs', n: Number(m[2]), low: true, skip: 1 }, { ...dmg.effects[0], amount: { kind: 'binding', bind: 'dieResult' } }]);
  }

  // ---- Sawtooth Loon ----
  if ((m = s.match(/^draw (two|three) cards, then put (two|three) cards from your hand on the bottom of your library$/i))) {
    const d = NUMW[m[1].toLowerCase()], n = NUMW[m[2].toLowerCase()];
    return done([{ kind: 'draw', scope: 'you', amount: d }, { kind: 'b176B-hand-bottom', bind: 'b176Bbot', n }],
      [{ kind: 'hand-card', bind: 'b176Bbot', filter: '', many: true, plusDraw: d, label: `exactly ${n} cards from your hand to put on the bottom of your library (first chosen goes in first)` }]);
  }

  // ---- Ceta Sanctuary ----
  if ((m = s.match(/^if you control an? (red|green|white|blue|black) or (red|green|white|blue|black) permanent, draw a card, then discard a card\. if you control an? \1 permanent and an? \2 permanent, instead draw two cards, then discard a card$/i))) {
    const first = c(`If you control a ${m[1]} or ${m[2]} permanent, draw a card, then discard a card.`);
    const both = c(`If you control a ${m[1]} permanent and a ${m[2]} permanent, draw a card.`);
    if (!ok(first) || first.effects.length !== 3 || first.effects[0].kind !== 'condition' || first.effects[1].kind !== 'draw' || first.effects[2].kind !== 'discard' || first.requirements.length !== 1 || first.requirements[0].kind !== 'discard-cards') return null;
    if (!ok(both) || both.effects.length !== 2 || both.effects[0].kind !== 'condition' || both.effects[1].kind !== 'draw' || both.requirements.length) return null;
    const cond1 = { ...first.effects[0], skip: 4 };
    const cond2 = { ...both.effects[0], skip: 1, iv: false };
    delete cond2.iv;
    return done([cond1, first.effects[1], cond2, both.effects[1], first.effects[2]], [{ ...first.requirements[0], plusDraw: 2 }]);
  }

  // ---- Jagged Poppet: "Discard that many cards." (the damage dealt) ----
  if (/^discard that many cards$/i.test(s)) {
    return done([{ kind: 'set-x', amount: { kind: 'binding', bind: 'eventAmount' } }, { kind: 'discard', scope: 'you', amount: 'X', cardsBind: 'discardCards0' }],
      [{ kind: 'discard-cards', bind: 'discardCards0', scope: 'you', amount: 'X', xExpr: { kind: 'binding', bind: 'eventAmount' } }]);
  }

  // ---- Jagged Poppet (second ability): "if you have no cards in hand, that player discards cards equal to the damage" (the damage is the trigger's amount) ----
  if ((m = s.match(/^if you have no cards in hand, that player discards cards equal to the damage(?: dealt)?$/i))) {
    const r = c('If you have no cards in hand, that player discards that many cards.');
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[1].kind !== 'b174B-discard-many' || r.effects[1].amountBind !== 'eventAmount' || r.effects[1].playerBind !== 'eventPlayer') return null;
    return r;
  }

  // ---- Edifice of Authority: this is detain, worded out ----
  if (/^until your next turn, target creature can't attack or block and its activated abilities can't be activated(?:\. activate only if there are (?:\w+) or more [a-z+\/0-9-]+ counters on this (?:artifact|creature|permanent|enchantment))?$/i.test(s)) {   // the "Activate only if" sentence is read by activation-b64r.js
    const r = c('Detain target creature.');
    return ok(r) && r.effects.length === 2 && r.effects[0].kind === 'combat-restriction' && r.effects[1].kind === 'b110-detain' && r.requirements.length === 1 && r.requirements[0].kind === 'target' ? r : null;
  }

  // ---- Deep Space Scan: the ability word is only a label ----
  if ((m = s.match(/^strange new worlds [\u2014-] (draw x cards, where x is the number of differently named lands you control\. you have no maximum hand size until your next turn)$/i))) {
    const r = c(m[1][0].toUpperCase() + m[1].slice(1) + '.');
    return ok(r) && r.effects.length === 3 && r.effects[1].kind === 'draw' && r.effects[2].kind === 'b117B-no-max-hand' && !r.requirements.length ? r : null;
  }

  // ---- Magus of the Unseen: Ray of Command's wording for an artifact (b174A-tap-on-revert is generic) ----
  if ((m = s.match(/^(untap target artifact an opponent controls and gain control of it until end of turn)\. it gains haste until end of turn\. when you lose control of the artifact, tap it$/i))) {
    const r = c(m[1] + '. It gains haste until end of turn.');
    const g = ok(r) ? r.effects.find(e => e.kind === 'gain-control' && e.untilEndOfTurn) : null;
    if (!g || r.effects.length !== 3 || r.requirements.length !== 1 || r.effects[0].kind !== 'untap' || r.effects[2].kind !== 'grant-keyword') return null;
    return done([...r.effects, { kind: 'b174A-tap-on-revert', bind: g.bind }], r.requirements);
  }

  // ---- Defiant Vanguard: "When this creature blocks, at end of combat, destroy it and all creatures it blocked this turn." ----
  if (/^at end of combat, destroy it and all creatures it blocked this turn$/i.test(s)) return done([{ kind: 'b176B-vanguard' }]);

  // ---- Idol of Endurance ----
  if ((m = s.match(/^exile all creature cards with mana value (\d+) or less from your graveyard until this (artifact|permanent|enchantment) leaves the battlefield$/i))) {
    return done([{ kind: 'b176B-exile-gy-until', words: `creature with mana value ${m[1]} or less` }]);
  }
  return null;
}

/** Effects applied by effects.js dispatch. Returns true when handled. */
export function applyB176B(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (k === 'b176B-hand-bottom') {
    const p = (game.players || []).find(q => q.playerId === controllerId);
    if (!p) return true;
    const need = Math.min(effect.n, p.deck.hand.length);
    const ids = [].concat(bindings[effect.bind] || []);
    if (new Set(ids).size !== ids.length || ids.length !== need) throw new Error(`Choose exactly ${need} different card${need === 1 ? '' : 's'} from your hand to put on the bottom of your library.`);
    for (const id of ids) if (!p.deck.hand.some(c => c.instanceId === id)) throw new Error('A chosen card is no longer in your hand.');
    for (const id of ids) moveCard(game, id, 'library', { position: 'bottom', onEvent: emit });
    notes.push(`${p.displayName} puts ${need} card${need === 1 ? '' : 's'} from their hand on the bottom of their library.`);
    return true;
  }
  if (k === 'b176B-vanguard') {
    // read as the trigger resolves: the blocks are all declared by then, and a creature only blocks while blockers are declared
    const me = bindings.sourceId;
    const blocked = [...new Set(Object.values(game.combatState?.blocks || {}).flatMap(b => (b.assignments || []).filter(a => a.blockerId === me).map(a => a.attackerId)))];
    const ids = [me, ...blocked.filter(id => id !== me)].filter(Boolean);
    const fx = ids.map((id, i) => { bindings[`b176Bv${i}`] = id; return { kind: 'destroy', bind: `b176Bv${i}`, soft: true }; });
    run([{ kind: 'delay', when: { event: 'end-combat', whose: 'any' }, effects: fx, requirements: [] }]);
    return true;
  }
  if (k === 'b176B-exile-gy-until') {
    const p = (game.players || []).find(q => q.playerId === controllerId);
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    const cards = (p?.deck?.graveyard || []).filter(c => cardFitsWords(definitionFor(game, c), effect.words));
    if (!src || src.zone !== 'battlefield') { notes.push('The source left the battlefield first, so nothing is exiled.'); return true; }   // 610.3c: it would never come back
    for (const c of cards) {
      moveCard(game, c.instanceId, 'exile', { onEvent: emit });
      src.card.untilLeavesGyB176B = [...(src.card.untilLeavesGyB176B || []), c.instanceId];
    }
    notes.push(`${cards.length} card${cards.length === 1 ? '' : 's'} exiled from the graveyard until the source leaves the battlefield.`);
    return true;
  }
  return false;
}
