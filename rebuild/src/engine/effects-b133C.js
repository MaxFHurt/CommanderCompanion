// Phase 14 batch 23 (agent C): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "Create a Food token, then create a 1/1 white Halfling creature token and attach this Equipment to it." (Field-Tested Frying Pan):
//    the Equipment goes on the token just created (the older reading bound it to the event card).
//  - "Draw a card if that creature has a +1/+1 counter on it. If it doesn't, put a +1/+1 counter on it." (Marcus, Mutant Mayor)
//  - "You may pay that much life. If you do, draw that many cards." (Niv-Mizzet, Ghost Counsel): the amount is the life just gained.
//  - "Return all permanents to their owners' hands except for Giants, Wizards, and lands." (Cyclone Summoner)
//  - "Until end of turn, other Elves you control gain vigilance and get +1/+1 for each +1/+1 counter on Haldir." (Haldir)
//  - "Put target creature card from a graveyard onto the battlefield under your control. That creature deals damage equal to its power to each other creature." (Too Greedily, Too Deep)
//  - "Choose another player. That player gains control of target Treasure you control. You draw a card." (Discerning Financier)
//  - "Double its controller's life total." (Celestial Mantle)
//  - "That player flips a coin. If they lose the flip, counter that spell." (Planar Chaos)
//  - "Exile target nonland permanent. Its controller incubates X, where X is its mana value." (Excise the Imperfect)
//  - "Choose land or nonland. Reveal cards from the top of your library until you reveal a card of the chosen kind. …" (Abundant Harvest)
//  - "Roll a d10. Put target … into its owner's library just beneath the top X cards of that library, where X is the result." (Underdark Rift)
//  - "If {G}{G} was spent to cast it, …" (Wistfulness, Vibrance), "If your opponents control no permanents with bounty counters on them, …" (Chevill)
//  - Recommission, Coalstoke Gearhulk, Angelic Renewal, Tanazir Quandrix, Riders of the Mark (see the readers)
import { locateCardInGame, definitionFor, moveCard, applyEffects } from './effects.js';
import { normalizeSelfB113 } from './effects-b113.js';
import { conditionHoldsB119B } from './effects-b119B.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
const TYPES133 = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const singular = w => { const s = String(w).toLowerCase(); return s.endsWith('ves') ? `${s.slice(0, -3)}f` : s.replace(/s$/, ''); };
const CORE_TYPES = new Set(['land', 'artifact', 'creature', 'enchantment', 'planeswalker', 'battle']);

export const QUICK_B133C = /^if (?:\{[WUBRG]\})+ was spent to cast (?:it|this spell|this creature|this permanent)\b|^if your opponents control no permanents with [a-z]+ counters on them, |^have the base power and toughness of other creatures you control become equal to |^(?:then )?create an? .+? creature token and attach this equipment to it$|^return all permanents to their owners' hands except for |^(?:until end of turn, )?other .+? you control gain \w+ and get \+1\/\+1 for each |^double its controller's life total$|^when target creature is put into your graveyard this turn, return that card to the battlefield$|^that player flips a coin$|^if they lose the flip, counter that spell$|^(?:you may )?put target .+ into its owner's library just beneath the top X cards of that library, where X is the result$/i;

/** One sentence. */
export function compileB133C(c, compileFn, sourceName = 'This card') {
  const t = clean(c);
  let m;
  // Field-Tested Frying Pan: the Equipment is attached to the token that was just created.
  if (compileFn && (m = t.match(/^(?:then )?create (an? .+? creature token) and attach this equipment to it$/i))) {
    const r = compileFn(`Create ${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    return { effects: [r.effects[0], { kind: 'b133C-attach-new' }], requirements: [] };
  }
  // Cyclone Summoner
  if ((m = t.match(/^return all permanents to their owners' hands except for (.+)$/i))) {
    const words = m[1].split(/\s*,\s*(?:and\s+)?|\s+and\s+/i).map(w => singular(w.trim())).filter(Boolean);
    if (!words.length || !words.every(w => TYPES133.has(w) || CORE_TYPES.has(w))) return null;
    return { effects: [{ kind: 'zone-each', scope: 'all', filter: 'permanent', to: 'hand', destroy: false, exceptWords: words }], requirements: [] };
  }
  // Haldir: the keyword and the count-based pump are the ordinary readings, applied to the same set of creatures.
  if (compileFn && (m = normalizeSelfB113(t).replace(/\bSELFNAME\b/g, 'this permanent').match(/^(?:until end of turn, )?other (.+?) you control gain (\w+) and get \+1\/\+1 for each (\+1\/\+1 counter) on (?:this (?:creature|permanent)|SELF|it)$/i))) {
    const a = compileFn(`Other ${m[1]} you control gain ${m[2]} until end of turn.`, { sourceName });
    const b = compileFn(`Other ${m[1]} you control get +1/+1 until end of turn for each ${m[3]} on this creature.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'grant-keyword-each' || !a.effects[0].exceptSource || a.requirements.length || b.requirements.length) return null;
    if (b.effects.length !== 2 || b.effects[0].kind !== 'set-x' || b.effects[1].kind !== 'pump-each' || !b.effects[1].exceptSource || a.effects[0].filter !== b.effects[1].filter) return null;
    return { effects: [...a.effects, ...b.effects], requirements: [] };
  }
  // Saffi Eriksdotter: a one-shot watcher on the chosen creature; it returns (under its owner's control, which is mine) if it goes to my graveyard this turn.
  if (compileFn && /^when target creature is put into your graveyard this turn, return that card to the battlefield$/i.test(t)) {
    const r = compileFn('Destroy target creature.', { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b133C-watch-gy', bind: r.effects[0].bind }], requirements: r.requirements };
  }
  // Wistfulness, Vibrance: "If {G}{G} was spent to cast it, …": each symbol is one mana of that colour (checked as the trigger would go on the stack).
  if (compileFn && (m = t.match(/^if ((?:\{[WUBRG]\})+) was spent to cast (?:it|this spell|this creature|this permanent), (.+)$/i))) {
    const need = {};
    for (const [, l] of m[1].matchAll(/\{([WUBRG])\}/gi)) need[l.toUpperCase()] = (need[l.toUpperCase()] || 0) + 1;
    const r = compileFn(`${m[2][0].toUpperCase()}${m[2].slice(1)}.`, { sourceName });
    if (!ok(r) || r.effects.some(e => e.kind === 'condition' || e.kind === 'b133C-spent')) return null;
    return { effects: [{ kind: 'condition', test: 'b133C-spent', need, iv: true, skip: r.effects.length }, ...r.effects], requirements: r.requirements };
  }
  // Chevill, Bane of Monsters: nothing to do if an opponent already controls a permanent with such a counter.
  if (compileFn && (m = t.match(/^if your opponents control no permanents with ([a-z]+) counters on them, (.+)$/i))) {
    const r = compileFn(`${m[2][0].toUpperCase()}${m[2].slice(1)}.`, { sourceName });
    if (!ok(r) || r.effects.some(e => e.kind === 'condition')) return null;
    return { effects: [{ kind: 'condition', test: 'b133C-opp-counters', counter: m[1].toLowerCase(), negate: true, iv: true, skip: r.effects.length }, ...r.effects], requirements: r.requirements };
  }
  // Tanazir Quandrix ("you may" is asked by the trigger itself): the source's power and toughness now become the others' base power and toughness.
  if (/^have the base power and toughness of other creatures you control become equal to (?:this (?:creature|permanent)|SELF)'s power and toughness until end of turn$/i.test(normalizeSelfB113(t).replace(/\bSELFNAME\b/g, 'this permanent')))
    return { effects: [{ kind: 'b133C-base-pt-each' }], requirements: [] };
  // Celestial Mantle: the controller of the creature that dealt the damage.
  if (/^double its controller's life total$/i.test(t)) return { effects: [{ kind: 'b133C-double-life' }], requirements: [] };
  // Planar Chaos: the player who cast the spell flips; losing the flip counters their spell.
  if (/^that player flips a coin$/i.test(t)) return { effects: [{ kind: 'b133C-flip-event' }], requirements: [] };
  if (/^if they lose the flip, counter that spell$/i.test(t)) return { effects: [{ kind: 'condition', test: 'coin', won: false, skip: 1 }, { kind: 'counter-event-spell' }], requirements: [] };
  // Underdark Rift: the die result (rolled just before) is X; the card goes in with X cards above it.
  if (compileFn && (m = t.match(/^(?:you may )?put (target .+?) into its owner's library just beneath the top X cards of that library, where X is the result$/i))) {
    const r = compileFn(`Destroy ${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b133C-library-under', bind: r.effects[0].bind }], requirements: r.requirements };
  }
  return null;
}

/** Whole text. */
export function wholeB133C(text, compileFn) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '');
  let m;
  // Goblin Morningstar, Ancestral Blade, Hero's Blade …: "Create a … creature token, then attach this Equipment to it." (the older reading attached to the event card)
  if (compileFn && (m = s.match(/^(create an? .+? creature token(?: with [a-z, ]+)?)(?:,? then|\.) attach this equipment to it\.?$/i))) {
    const r = compileFn(`${m[1]}.`, {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    return { effects: [r.effects[0], { kind: 'b133C-attach-new' }], requirements: [], unsupported: [], supported: true };
  }
  // Marcus, Mutant Mayor: "that creature" is the one that dealt the damage (the event card).
  if (/^draw a card if that creature has a \+1\/\+1 counter on it\. if it doesn'?t, put a \+1\/\+1 counter on it\.?$/i.test(s))
    return { effects: [{ kind: 'b133C-counter-or-draw' }], requirements: [], unsupported: [], supported: true };
  // Niv-Mizzet, Ghost Counsel: "that much" is the life just gained; the payment is optional and needs the life.
  if (/^(?:you may )?pay that much life\. if you do, draw that many cards\.?$/i.test(s))
    return { effects: [{ kind: 'condition', test: 'chosen', bind: 'payB133C', skip: 1 }, { kind: 'b133C-pay-draw' }], requirements: [{ kind: 'yes-no', bind: 'payB133C', label: 'Pay that much life to draw that many cards?' }], unsupported: [], supported: true };
  // Too Greedily, Too Deep: the creature that came back deals the damage.
  if (compileFn && /^put target creature card from a graveyard onto the battlefield under your control\. that creature deals damage equal to its power to each other creature\.?$/i.test(s)) {
    const r = compileFn('Put target creature card from a graveyard onto the battlefield under your control.', {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.effects[0].to !== 'battlefield' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'b133C-power-each', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Discerning Financier: the other player is chosen (not targeted) and takes the Treasure for good.
  if (compileFn && (m = s.match(/^choose another player\. that player gains control of (target [A-Za-z]+ you control)\.((?: you draw a card\.?)?)$/i))) {
    const r = compileFn(`Target opponent gains control of ${m[1]}.${m[2] || ''}`, {});
    if (!ok(r) || r.effects[0]?.kind !== 'gain-control' || r.effects[0].untilEndOfTurn || r.requirements[0]?.kind !== 'player' || r.requirements.length !== 2) return null;
    return { effects: r.effects, requirements: [{ ...r.requirements[0], label: 'another player', notTargeted: true }, ...r.requirements.slice(1)], unsupported: [], supported: true };
  }
  // Excise the Imperfect: the exiled card's controller (as it was) incubates for its mana value.
  if (compileFn && /^exile target nonland permanent\. its controller incubates X, where X is its mana value\.?$/i.test(s)) {
    const r = compileFn('Exile target nonland permanent.', {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'exile' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b133C-remember', bind: r.effects[0].bind }, r.effects[0], { kind: 'b133C-incubate-remembered' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Dokuchi Silencer: discard a creature card (the player's choice, or none), and only then the destroy happens.
  if (compileFn && (m = s.match(/^(?:you may )?discard an? creature card\. when you do, (destroy target creature or planeswalker that player controls)\.?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b133C-discard-destroy', handBind: 'discardB133C', bind: r.effects[0].bind }], requirements: [{ kind: 'hand-card', bind: 'discardB133C', filter: 'creature', label: 'a creature card to discard' }, { ...r.requirements[0], optional: true }], unsupported: [], supported: true };
  }
  // Recommission: the card comes back; a creature gets its extra counter.
  if (compileFn && (m = s.match(/^(return target artifact or creature card with mana value \d+ or less from your graveyard to the battlefield)\. if a creature enters this way, it enters with an additional \+1\/\+1 counter on it\.?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'b133C-counter-if-creature', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Coalstoke Gearhulk: the creature keeps menace, deathtouch and haste until it is exiled at your next end step.
  if (compileFn && (m = s.match(/^put target creature card with mana value (\d+) or less from a graveyard onto the battlefield under your control with a finality counter on it\. that creature gains menace, deathtouch, and haste\. at the beginning of your next end step, exile that creature\.?$/i))) {
    const r = compileFn('Put target creature card from a graveyard onto the battlefield under your control.', {});
    const d = compileFn('At the beginning of your next end step, exile that creature.', {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.requirements.length !== 1 || r.requirements[0].kind !== 'graveyard-target' || !ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'delay') return null;
    const bind = r.effects[0].bind;
    return { effects: [r.effects[0], { kind: 'counter', bind, counter: 'finality', amount: 1 }, ...['menace', 'deathtouch', 'haste'].map(k => ({ kind: 'grant-keyword', bind, keyword: k, enabled: true, expires: 'permanent' })), { ...d.effects[0], effects: [{ kind: 'exile', bind }] }],
      requirements: [{ ...r.requirements[0], scope: `target creature card with mana value ${m[1]} or less`, label: `target creature card with mana value ${m[1]} or less in a graveyard` }], unsupported: [], supported: true };
  }
  // Angelic Renewal: the creature that was put into your graveyard comes back if the Enchantment is sacrificed.
  if (compileFn && (m = s.match(/^you may sacrifice (this (?:enchantment|artifact|permanent|creature))\. if you do, return that card to the battlefield\.?$/i))) {
    const r = compileFn(`You may sacrifice ${m[1]}. If you do, draw a card.`, {});
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'condition' || r.effects[1].kind !== 'sacrifice' || r.effects[2].kind !== 'draw' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], r.effects[1], { kind: 'b133C-return-event-card' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Riders of the Mark: the tokens are counted from its toughness as it left the battlefield.
  if (compileFn && (m = s.match(/^(if this creature attacked this turn, )?return it to its owner's hand\. if you do, create a number of (1\/1 .+? creature tokens?) equal to its toughness\.?$/i))) {
    const tok = compileFn(`Create a ${m[2].replace(/tokens$/i, 'token')}.`, {}), b = compileFn('Return this creature to its owner\'s hand.', {});
    if (!ok(tok) || tok.effects.length !== 1 || tok.effects[0].kind !== 'create-token' || tok.requirements.length || !ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'bounce' || b.effects[0].bind !== 'sourceId') return null;
    let pre = [];
    if (m[1]) { const c = compileFn('If this creature attacked this turn, draw a card.', {}); if (!ok(c) || c.effects.length !== 2 || c.effects[0].kind !== 'condition' || c.effects[1].kind !== 'draw') return null; pre = [{ ...c.effects[0], skip: 3 }]; }
    return { effects: [...pre, { kind: 'b133C-remember-toughness' }, b.effects[0], { ...tok.effects[0], amount: { kind: 'binding', bind: 'toughB133C' } }], requirements: [], unsupported: [], supported: true };
  }
  // Abundant Harvest
  if (/^choose land or nonland\. reveal cards from the top of your library until you reveal a card of the chosen kind\. put that card into your hand and the rest on the bottom of your library in a random order\.?$/i.test(s))
    return { effects: [{ kind: 'b133C-harvest', bind: 'kindB133C' }], requirements: [{ kind: 'choose-text', bind: 'kindB133C', options: ['Land', 'Nonland'], label: 'Choose land or nonland' }], unsupported: [], supported: true };
  return null;
}

/** Is `card` one of the "except for" kinds? (a Changeling is every creature type) */
export function exceptHitB133C(d, words) {
  const tl = String(d?.typeLine || '');
  const changeling = /\bCreature\b/.test(tl) && (/\bChangeling\b/i.test(d?.oracleText || '') || (d?.keywords || []).some(k => /changeling/i.test(k)));
  return (words || []).some(w => new RegExp(`\\b${w}\\b`, 'i').test(tl) || (changeling && TYPES133.has(w)));
}

const isCreature = d => /\bCreature\b/.test(String(d?.typeLine || '').split('—')[0]);

/** Apply. Returns true when it handled the effect. applyFx(effects) runs ordinary effects with the same bindings. */
export function applyB133C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b133C-attach-new': {
      const id = [...(bindings.lastCreated || [])].pop();
      const eq = locateCardInGame(game, bindings.sourceId);
      if (!id || !locateCardInGame(game, id) || locateCardInGame(game, id).zone !== 'battlefield') { notes.push('No token was created, so nothing is attached.'); return true; }
      if (!eq || eq.zone !== 'battlefield') { notes.push('The Equipment is not on the battlefield, so it is not attached.'); return true; }
      bindings.__b133Cnew = id;
      notes.push(...applyFx([{ kind: 'attach', equipmentBind: 'sourceId', creatureBind: '__b133Cnew' }]));
      return true;
    }
    case 'b133C-counter-or-draw': {
      const hit = locateCardInGame(game, bindings.eventCard);
      const had = hit && hit.zone === 'battlefield' ? Number(hit.card.counters?.['+1/+1'] || 0) > 0 : Number(bindings.eventCounters?.['+1/+1'] || 0) > 0;
      if (had) notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: 1 }]));
      else if (hit && hit.zone === 'battlefield') notes.push(...applyFx([{ kind: 'counter', bind: 'eventCard', counter: '+1/+1', amount: 1 }]));
      else notes.push('That creature is no longer on the battlefield.');
      return true;
    }
    case 'b133C-pay-draw': {
      const n = Math.max(0, Number(bindings.eventAmount || 0));
      if (!n) { notes.push('No life was gained.'); bindings.__notDone = true; return true; }
      if (!me || Number(me.life) < n) { notes.push(`${me?.displayName || 'The player'} cannot pay ${n} life.`); bindings.__notDone = true; return true; }
      bindings.__notDone = false;
      notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }, { kind: 'draw', scope: 'you', amount: n }]));
      return true;
    }
    case 'b133C-power-each': {
      const ids = [].concat(bindings[effect.bind] || []);
      const hit = ids.length ? locateCardInGame(game, ids[0]) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The creature did not come back, so it deals no damage.'); return true; }
      bindings.__b133Cpe = hit.card.instanceId;
      notes.push(...applyFx([{ kind: 'b115A-power-each', bind: '__b133Cpe', sourceName: definitionFor(game, hit.card)?.name }]));
      return true;
    }
    case 'b133C-double-life': {
      const hit = locateCardInGame(game, bindings.eventCard);
      const pid = hit?.card?.controllerId || hit?.player?.playerId || bindings.eventLast?.controllerId || null;
      const p = (game.players || []).find(q => q.playerId === pid);
      if (!p) { notes.push('No controller to double the life total of.'); return true; }
      const life = Number(p.life || 0);
      if (life > 0) notes.push(...applyEffects(game, p.playerId, [{ kind: 'life', scope: 'you', amount: life }], { sourceId: bindings.sourceId }));
      return true;
    }
    case 'b133C-flip-event': {
      const p = (game.players || []).find(q => q.playerId === bindings.eventPlayer);
      if (!p) { notes.push('No player flips a coin.'); bindings.coinWon = true; return true; }
      bindings.coinWon = Math.random() < 0.5;
      notes.push(`${p.displayName} flips a coin and ${bindings.coinWon ? 'wins' : 'loses'} the flip.`);
      emit({ type: 'coin-flipped', playerId: p.playerId, controllerId: p.playerId, won: bindings.coinWon });
      return true;
    }
    case 'b133C-watch-gy': {
      const id = [].concat(bindings[effect.bind] || [])[0];
      if (!id) { notes.push('No creature to watch.'); return true; }
      const src = locateCardInGame(game, bindings.sourceId)?.card || null;
      const name = (src && game.cardDefinitions?.[src.definitionId]?.name) || bindings.sourceName || 'Delayed effect';
      const turn = Number(game.turnNumber || 0);
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when: { event: 'put-into-graveyard', afterTurn: turn - 1, b133C: { cardId: id, ownerId: controllerId, untilTurn: turn } }, effects: [{ kind: 'b133C-return-event-card' }], requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: src?.definitionId || null, sourceName: name }];
      notes.push(`${name} will return that creature if it is put into ${me?.displayName || 'your'} graveyard this turn.`);
      return true;
    }
    case 'b133C-return-event-card': {
      const hit = bindings.eventCard ? locateCardInGame(game, bindings.eventCard) : null;
      if (!hit || hit.zone !== 'graveyard') { notes.push('That card is not in a graveyard.'); return true; }
      moveCard(game, hit.card.instanceId, 'battlefield', { controllerId: hit.card.ownerId || controllerId, onEvent: emit });
      notes.push(`${definitionFor(game, hit.card)?.name || 'The card'} returns to the battlefield.`);
      return true;
    }
    case 'b133C-base-pt-each': {
      const src = locateCardInGame(game, bindings.sourceId);
      if (!src || src.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield, so nothing changes.'); return true; }
      const d = definitionFor(game, src.card), p = String(Math.max(0, Number(effectivePower(src.card, d, game) || 0))), tg = String(Math.max(0, Number(effectiveToughness(src.card, d, game) || 0)));
      let n = 0;
      for (const card of me?.deck?.battlefield || []) {
        if (card.instanceId === src.card.instanceId || !isCreature(definitionFor(game, card))) continue;
        card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power: p, toughness: tg, expires: 'cleanup' }];
        n++;
      }
      notes.push(`${n} other creature${n === 1 ? '' : 's'} become${n === 1 ? 's' : ''} ${p}/${tg} until end of turn.`);
      return true;
    }
    case 'b133C-counter-if-creature': {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The card did not return.'); return true; }
      if (isCreature(definitionFor(game, hit.card))) { bindings.__b133Cc = id; notes.push(...applyFx([{ kind: 'counter', bind: '__b133Cc', counter: '+1/+1', amount: 1 }])); }
      return true;
    }
    case 'b133C-remember-toughness': {
      const hit = locateCardInGame(game, bindings.sourceId);
      bindings.toughB133C = hit && hit.zone === 'battlefield' ? Math.max(0, Number(effectiveToughness(hit.card, definitionFor(game, hit.card), game) || 0)) : 0;
      return true;
    }
    case 'b133C-library-under': {
      const x = Math.max(0, Number(bindings.dieResult || 0));
      bindings.__b133Cx = bindings[effect.bind];
      notes.push(...applyFx([{ kind: 'to-library', bind: '__b133Cx', position: 'nth', nth: x + 1 }]));
      return true;
    }
    case 'b133C-remember': {
      const hit = locateCardInGame(game, [].concat(bindings[effect.bind] || [])[0]);
      if (!hit) { bindings.__b133Crem = null; return true; }
      const d = definitionFor(game, hit.card);
      bindings.__b133Crem = { pid: hit.card.controllerId || hit.player?.playerId, mv: Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)) };
      return true;
    }
    case 'b133C-incubate-remembered': {
      const r = bindings.__b133Crem;
      if (!r || !r.pid) { notes.push('The permanent was not exiled, so nobody incubates.'); return true; }
      notes.push(...applyEffects(game, r.pid, [{ kind: 'incubate', amount: r.mv }], { sourceId: bindings.sourceId }));
      return true;
    }
    case 'b133C-harvest': {
      const nonland = String(bindings[effect.bind] || '').toLowerCase() === 'nonland';
      notes.push(...applyFx([{ kind: 'reveal-until', filter: nonland ? 'nonland' : 'land', dest: { to: 'hand' }, rest: 'bottom' }]));
      return true;
    }
    case 'b133C-discard-destroy': {
      const id = bindings[effect.handBind];
      const card = id && me ? (me.deck.hand || []).find(c => c.instanceId === id) : null;
      if (!card || !isCreature(definitionFor(game, card))) { notes.push('No creature card was discarded, so nothing is destroyed.'); bindings.__notDone = true; return true; }
      me.deck.hand.splice(me.deck.hand.indexOf(card), 1); card.zone = 'graveyard'; me.deck.graveyard.push(card);
      bindings.discardedCards = [...(bindings.discardedCards || []), id];
      emit({ type: 'discard', playerId: controllerId, sourceId: id, definitionId: card.definitionId, typeLine: definitionFor(game, card)?.typeLine || '' });
      notes.push(`${me.displayName} discards ${definitionFor(game, card)?.name || 'a creature card'}.`);
      bindings.__notDone = false;
      const tgt = bindings[effect.bind], hit = tgt ? locateCardInGame(game, tgt) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('There is no target left to destroy.'); return true; }
      notes.push(...applyFx([{ kind: 'destroy', bind: effect.bind }]));
      return true;
    }
    default: return false;
  }
}

/** triggers.js dueDelayedTriggers: null when `d` is not one of these watchers; otherwise whether it is due now and whether it stays. */
export function dueB133C(game, d, event) {
  const w = d?.when?.b133C;
  if (!w) return null;
  if (Number(game.turnNumber || 0) > Number(w.untilTurn || 0)) return { due: false, keep: false };   // "this turn" is over
  const hit = event?.type === 'put-into-graveyard' && event.sourceId === w.cardId && (event.ownerId || event.playerId) === w.ownerId;
  return { due: !!hit, keep: !hit };
}

/** Truth of a b133C condition, or undefined when the test is not ours (effects.js conditionHolds). */
export function conditionHoldsB133C(game, controllerId, effect, bindings) {
  if (effect.test === 'b133C-spent') return Object.entries(effect.need || {}).every(([color, min]) => conditionHoldsB119B(game, controllerId, { test: 'b119B-adamant', color, min }, bindings));
  if (effect.test === 'b133C-opp-counters')
    return (game.players || []).some(p => p.playerId !== controllerId && !p.eliminated && (p.deck?.battlefield || []).some(c => Number(c.counters?.[effect.counter] || 0) > 0));
  return undefined;
}
