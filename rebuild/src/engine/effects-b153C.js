// Phase 15 batch 43 (agent C, second pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Desertion: "Counter target spell. If an artifact or creature spell is countered this way, put that card onto the battlefield under your control
//    instead of into its owner's graveyard."
//  - Paladin Elizabeth Taggerdy: "Draw a card, then you may put a creature card with mana value X or less from your hand onto the battlefield tapped and
//    attacking, where X is <this creature>'s power." (the power is read as the ability resolves; the card drawn first may be picked)
//  - Strefan, Maurer Progenitor: "You may sacrifice two Blood tokens. If you do, you may put a Vampire card from your hand onto the battlefield tapped and
//    attacking. It gains indestructible until end of turn." ("It" is the card that entered, never the attacker that triggered this)
//  - Vraska the Unseen: "Until your next turn, whenever a creature deals combat damage to Vraska the Unseen, destroy that creature." (a delayed watcher, ends when my next turn begins)
//  - Bre of Clan Stoutarm: "Exile cards from the top of your library until you exile a nonland card. You may cast that card without paying its mana cost if the spell's
//    mana value is less than or equal to the amount of life you gained this turn. Otherwise, put it into your hand." (declining to cast it leaves it in exile)
//  - Widespread Brutality: "Amass Zombies 2, then the Army you amassed deals damage equal to its power to each non-Army creature."
//  - Legion's Initiative: "Exile all creatures you control. At the beginning of the next combat, return those cards … and those creatures gain haste until end of turn."
//  - Curse of Unbinding: "That player reveals cards … until they reveal a creature card. Put that card onto the battlefield under your control. That player puts the rest … into their graveyard."
//  - Fear of Burning Alive: "… this creature deals that amount of damage to target creature that player controls" (= "that much damage": the damage the trigger saw)
//  - Icy Blast, Send to Sleep: "Tap X target creatures. Ferocious — If you control a creature with power 4 or greater, those creatures don't untap during
//    their controllers' next untap steps." (the condition is read by the normal condition reader; the tapped creatures are the ones held)
import { uncounterableB186C } from './effects-b186C.js';   // b186C
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const REAL_TYPES = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const TOKEN_SUBS = new Set(['Blood', 'Food', 'Treasure', 'Clue', 'Map', 'Powerstone', 'Gold', 'Junk']);
const KEYWORDS = new Set(['indestructible', 'haste', 'lifelink', 'deathtouch', 'vigilance', 'trample', 'flying', 'menace', 'first strike', 'double strike', 'hexproof']);
const isSelf = (w, sourceName) => /^(?:this creature|this permanent|SELFNAME)$/i.test(w) || (!!sourceName && String(w).toLowerCase() === String(sourceName).toLowerCase());

/** Whole-text reader: returns a compiled result or null. */
export function wholeB153C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!s) return null;
  // Desertion
  if (/^counter target spell\. if an artifact or creature spell is countered this way, put that card onto the battlefield under your control instead of into its owner's graveyard\.?$/i.test(s))
    return done([{ kind: 'b153C-counter-steal', bind: 'stack0' }], [{ kind: 'stack-target', bind: 'stack0', scope: 'spell', label: 'target spell', spellFilter: null }]);
  // Paladin Elizabeth Taggerdy (the card drawn first may be picked: plusDraw 1)
  if ((m = s.match(/^draw a card, then you may put a creature card with mana value X or less from your hand onto the battlefield tapped and attacking, where X is (.+?)'s power\.?$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'draw', scope: 'you', amount: 1 }, { kind: 'b153C-hand-attack-x', bind: 'handCard0' }],
      [{ kind: 'hand-card', bind: 'handCard0', filter: '', fitsWords: 'creature', plusDraw: 1, label: 'creature card with mana value X or less (X = this creature\'s power) to put onto the battlefield tapped and attacking' }]);
  // Strefan, Maurer Progenitor
  if ((m = s.match(/^you may sacrifice (two|three|four) ([A-Z][a-z]+) tokens\. if you do, you may put an? ([A-Z][a-z]+) (?:creature )?card from your hand onto the battlefield tapped and attacking\. it gains ([a-z ]+?) until end of turn\.?$/i))
    && TOKEN_SUBS.has(m[2]) && REAL_TYPES.has(m[3].toLowerCase()) && KEYWORDS.has(m[4].toLowerCase())) {
    const n = NUM[m[1].toLowerCase()], filter = `permanent|token|subtype:${m[2]}`;
    return done([
      { kind: 'condition', test: 'chosen', bind: 'mayDo0', skip: 3 },
      { kind: 'sacrifice-many', scope: 'you', amount: n, filter, bind: 'cards0', requireDone: true },
      { kind: 'condition', test: 'done', skip: 1 },
      { kind: 'b153C-hand-attack-gain', bind: 'handCard0', keyword: m[4].toLowerCase() },
    ], [
      { kind: 'yes-no', bind: 'mayDo0', label: `sacrifice ${m[1].toLowerCase()} ${m[2]} tokens?` },
      { kind: 'card-selection', bind: 'cards0', scope: 'you', filter, amount: n, label: `Choose ${m[1].toLowerCase()} ${m[2]} tokens to sacrifice` },
      { kind: 'hand-card', bind: 'handCard0', filter: '', fitsWords: `${m[3]} creature`, label: `${m[3]} card to put onto the battlefield tapped and attacking` },
    ]);
  }
  // Icy Blast, Send to Sleep: tap, then (if the condition holds) those creatures stay tapped through their controllers' next untap steps.
  if (compileFn && (m = s.match(/^tap (X|up to (?:one|two|three|four)|one|two|three|four|\d+) target creatures?\. (?:[A-Z][a-z]+(?: [a-z]+)? — )?if (.+?), those creatures don't untap during their controllers' next untap steps\.?$/i))) {
    const tap = compileFn(`Tap ${m[1]} target creatures.`, { sourceName });
    const cond = compileFn(`If ${m[2]}, draw a card.`, { sourceName });
    if (!ok(tap) || tap.effects.length !== 1 || tap.effects[0].kind !== 'tap-many') return null;
    if (!ok(cond) || cond.requirements.length || cond.effects.length !== 2 || cond.effects[0].kind !== 'condition' || cond.effects[1].kind !== 'draw') return null;
    return done([tap.effects[0], { ...cond.effects[0], skip: 1 }, { kind: 'b121A-skip-untap', bind: tap.effects[0].bind }], tap.requirements);
  }
  // Vraska the Unseen: "Until your next turn, whenever a creature deals combat damage to Vraska the Unseen, destroy that creature."
  if ((m = s.match(/^until your next turn, whenever a creature deals combat damage to (this planeswalker|.+?), destroy that creature\.?$/i)) && (/^this planeswalker$/i.test(m[1]) || isSelf(m[1], sourceName)))
    return done([{ kind: 'b153C-pw-guard' }]);
  // Bre of Clan Stoutarm: exile until a nonland card; cast it free if its mana value <= the life gained this turn; otherwise (too big) it goes to hand.
  if (compileFn && (m = s.match(/^(?:if you gained life this turn, )?exile cards from the top of your library until you exile a nonland card\. you may cast that card without paying its mana cost if the spell's mana value is less than or equal to the amount of life you gained this turn\. otherwise, put it into your hand\.?$/i))) {
    const cond = /^if you gained/i.test(s) ? compileFn('If you gained life this turn, draw a card.', { sourceName }) : null;
    const c0 = cond && ok(cond) ? cond.effects[0] : null;
    if (/^if you gained/i.test(s) && (!c0 || c0.kind !== 'condition')) return null;
    const { skip, ...test } = c0 || {};
    return done([...(c0 ? [{ ...c0, skip: 1 }] : []), { kind: 'exile-until-cast', bind: 'exileUntil0', toHand: false, toHandIfTooBig: true }],
      [{ kind: 'exile-until-cast', bind: 'exileUntil0', maxMv: null, maxMvLife: true, ...(c0 ? { onlyIf: test } : {}) }]);
  }
  // Widespread Brutality: amass, then the Army that was amassed deals damage equal to its power to each non-Army creature.
  if (compileFn && (m = s.match(/^amass ([A-Z][a-z]+ )?(\d+), then the army you amassed deals damage equal to its power to each non-army creature\.?$/i))) {
    const a = compileFn(`Amass ${m[1] || ''}${m[2]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'amass' || a.requirements.length) return null;
    return done([a.effects[0], { kind: 'b153C-army-damage', sourceName }]);
  }
  // Legion's Initiative: "Exile all creatures you control. At the beginning of the next combat, return those cards to the battlefield under their owner's control and those creatures gain haste until end of turn."
  if (compileFn && /^exile all creatures you control\. at the beginning of the next combat, return those cards to the battlefield under their owner's control and those creatures gain haste until end of turn\.?$/i.test(s)) {
    const a = compileFn('Exile all creatures you control.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'zone-each' || a.effects[0].to !== 'exile' || a.requirements.length) return null;
    return done([a.effects[0], { kind: 'delay', when: { event: 'begin-combat', whose: 'any', sameTurn: true }, effects: [{ kind: 'b153C-return-haste', fromBind: '__recent' }], requirements: [] }]);
  }
  // Curse of Unbinding: that player (enchanted player at their upkeep) reveals until a creature card; I put it onto the battlefield under MY control; the rest go to their graveyard.
  if (/^that player reveals cards from the top of their library until they reveal a creature card\. put that card onto the battlefield under your control\. that player puts the rest of the revealed cards into their graveyard\.?$/i.test(s))
    return done([{ kind: 'b128B-reveal-until', who: 'bind:eventPlayer', words: 'creature', count: 1, hit: 'battlefield', hitControl: 'you', rest: 'graveyard', rider: null }]);
  // Fear of Burning Alive: "this creature deals that amount of damage to target creature that player controls" = "that much damage" (the damage the trigger saw)
  if (compileFn && /\bdeals that amount of damage to\b/i.test(s) && !/\bthat much\b/i.test(s)) {
    const r = compileFn(s.replace(/\bdeals that amount of damage to\b/i, 'deals that much damage to'), { sourceName });
    if (ok(r) && r.effects.some(e => e.kind === 'damage' && e.amount?.bind === 'eventAmount')) return r;
  }
  return null;
}

/** triggers.js dueDelayedTriggers: null when `d` is not one of these; otherwise whether it is due now and whether it stays. */
export function dueB153C(game, d, event) {
  const w = d?.when?.b153C;
  if (!w) return null;
  // "Until your next turn": it ends as soon as the controller's next turn has begun (any event during it is later than its start).
  if (Number(game.turnNumber || 0) > Number(w.startTurn || 0) && game.activePlayerId === d.controllerId) return { due: false, keep: false };
  const hit = event?.type === 'combat-damage-creature' && !!w.selfId && event.targetId === w.selfId && Number(event.amount || 0) > 0;
  return { due: hit, keep: true };
}

/** Apply. Returns true when it handled the effect. */
export function applyB153C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b153C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (k === 'b153C-counter-steal') {
    const i = (game.stack || []).findIndex(x => x.id === bindings[effect.bind]);
    if (i < 0) throw new Error('The targeted spell is no longer on the stack.');
    const obj = game.stack[i];
    const d = definitionFor(game, obj.card);
    const fits = obj.kind === 'spell' && !obj.isCopy && !obj.card?.castCopy && /\b(?:Artifact|Creature)\b/.test(String(d?.typeLine || '').split('—')[0]);
    const uncounterable = obj.cantBeCountered || /This spell can'?t be countered/i.test(String(d?.oracleText || '').replace(/Hellbent \u2014 [^\n]*/g, '').replace(/[^\n.]*\bIf [^\n]*?, this spell can'?t be countered[^\n]*/gi, '') /* batch 76 review: Banefire, Exquisite Firecraft, Dragonlord's Prerogative are conditional */ /* b186C: Demonfire's is conditional */) || uncounterableB186C(game, obj);
    if (!fits || uncounterable) { applyFx([{ kind: 'counter-spell', bind: effect.bind }]); return true; }   // any other spell is simply countered
    game.stack.splice(i, 1);
    const holder = (game.players || []).find(p => p.playerId === obj.controllerId) || me;
    holder.deck.exile = holder.deck.exile || [];
    obj.card.zone = 'exile';
    holder.deck.exile.push(obj.card);   // a stop on the way: moveCard needs the card in a zone
    bindings.counteredManaValue = Number(d?.manaValue ?? d?.cmc ?? 0);
    moveCard(game, obj.card.instanceId, 'battlefield', { controllerId, onEvent: emit });
    bindings.lastMoved = [obj.card.instanceId];
    notes.push(`${obj.label || d?.name || 'The spell'} is countered and enters the battlefield under ${me?.displayName || 'your'} control.`);
    emit({ type: 'spell-countered', sourceId: obj.card.instanceId, definitionId: obj.card.definitionId, controllerId: obj.controllerId, byControllerId: controllerId });
    return true;
  }
  if (k === 'b153C-pw-guard') {
    // A watcher that lasts until the controller's next turn; each creature that deals combat damage to this planeswalker is destroyed.
    const src = locateCardInGame(game, bindings.sourceId)?.card || null;
    game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when: { event: 'combat-damage-creature', afterTurn: Number(game.turnNumber || 0) - 1, b153C: { selfId: bindings.sourceId, startTurn: Number(game.turnNumber || 0) } }, effects: [{ kind: 'destroy', bind: 'eventCard' }], requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: src?.definitionId || null, sourceName: (src && definitionFor(game, src)?.name) || 'Delayed effect' }];
    notes.push('Until your next turn, any creature that deals combat damage to it is destroyed.');
    return true;
  }
  if (k === 'b153C-army-damage') {
    const hit = locateCardInGame(game, bindings.amassedArmy);
    if (!hit || hit.zone !== 'battlefield') { notes.push('There is no Army to deal damage.'); return true; }
    const power = Math.max(0, Number(effectivePower(hit.card, definitionFor(game, hit.card), game) || 0));
    notes.push(`The Army has power ${power}.`);
    if (power > 0) applyFx([{ kind: 'damage-each', amount: power, filter: 'creature|nonsub:army', creatures: 'all', players: null, sourceName: definitionFor(game, hit.card)?.name || effect.sourceName }]);
    return true;
  }
  if (k === 'b153C-return-haste') {
    // The cards this delayed trigger was made for come back under their OWNERS' control (still in exile; tokens are gone) and gain haste until end of turn.
    const back = [];
    for (const id of effect.ids || []) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'exile') continue;
      moveCard(game, id, 'battlefield', { controllerId: hit.card.ownerId || hit.player?.playerId || controllerId, onEvent: emit });
      if (locateCardInGame(game, id)?.zone === 'battlefield') back.push(id);
    }
    for (const id of back) { bindings.__b153C = id; applyFx([{ kind: 'grant-keyword', bind: '__b153C', keyword: 'Haste', enabled: true, expires: 'cleanup' }]); }
    notes.push(back.length ? `${back.length} card${back.length === 1 ? '' : 's'} return${back.length === 1 ? 's' : ''} to the battlefield with haste.` : 'No card returns.');
    return true;
  }
  if (k === 'b153C-hand-attack-x' || k === 'b153C-hand-attack-gain') {
    const id = [].concat(bindings[effect.bind] || [])[0];
    const card = id && me?.deck?.hand?.find(c => c.instanceId === id);
    if (!card) { notes.push('Nothing was put onto the battlefield.'); bindings.__notDone = true; return true; }
    const d = definitionFor(game, card);
    if (k === 'b153C-hand-attack-x') {
      const src = locateCardInGame(game, bindings.sourceId);
      if (!src || src.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield: nothing is put onto the battlefield.'); bindings.__notDone = true; return true; }
      const x = Math.max(0, Number(effectivePower(src.card, definitionFor(game, src.card), game) || 0));
      if (!/\bCreature\b/.test(String(d?.typeLine || '')) || Number(d?.manaValue ?? d?.cmc ?? 0) > x) { notes.push(`${d?.name || 'That card'} has a mana value above ${x}: it stays in hand.`); bindings.__notDone = true; return true; }
    } else if (!/\bCreature\b/.test(String(d?.typeLine || ''))) { notes.push(`${d?.name || 'That card'} is not a creature card: it stays in hand.`); bindings.__notDone = true; return true; }
    applyFx([{ kind: 'b130C-hand-attack', bind: effect.bind }]);
    if (k === 'b153C-hand-attack-gain' && locateCardInGame(game, id)?.zone === 'battlefield') {
      bindings.__b153C = id;
      applyFx([{ kind: 'grant-keyword', bind: '__b153C', keyword: effect.keyword, enabled: true, expires: 'cleanup' }]);
    }
    return true;
  }
  return false;
}
