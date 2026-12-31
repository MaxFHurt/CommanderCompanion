// Phase 14 batch 91 (agent B: last cards of the fifth pass). All code here; other files only have hook lines.
//  - Phantasmal Sphere (upkeep counter, then sacrifice unless {1} per counter)
//  - Zealous Inquisitor (next 1 damage to it goes to target creature), Oracle's Attendants (a chosen source's damage to target creature goes to this creature)
//  - Veiled Apparition (becomes a creature with flying and an upkeep cost when an opponent casts a spell)
//  - Zero, Incorporeal Sensate / Elite Spellbinder (exile a nonland card from an opponent's hand; its owner may play it for {2} more)
//  - Rebellion of the Flamekin (the clash winner's token gains haste)
//  - Dread Wight (paralyzation counters), Infinite Authority, Goblin Flotilla, Kjeldoran Guard, Vodalian War Machine, Minamo's Meddling
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { effectiveToughness } from './combat.js';
import { counterCount } from './replacements.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").trim();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h && h.zone === 'battlefield' && !h.card.phasedOut ? h : null; };
const nm = (game, c) => definitionFor(game, c)?.name || 'The card';
const creature = (game, c) => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0]);
const APPARITION_TEXT = 'At the beginning of your upkeep, sacrifice this creature unless you pay {1}{U}.';
const PARALYSIS_TEXT = '{4}: Remove a paralyzation counter from this creature.';
const targetCreature = bind => ({ kind: 'target', bind, scope: 'target creature', label: 'target creature' });

/** Whole-text reader: returns a compiled result or null. Every wording belongs to the named card(s) only. */
export function wholeB201B(text, compileFn, sourceName = 'This card') {
  const l = norm(text).replace(/\.$/, '').toLowerCase();
  if (!compileFn || !l) return null;
  const is = (...names) => names.includes(String(sourceName || ''));
  const c = t => compileFn(t, { sourceName });

  if (is('Phantasmal Sphere') && l === 'put a +1/+1 counter on this creature, then sacrifice this creature unless you pay {1} for each +1/+1 counter on it')
    return done([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }, { kind: 'b201B-sphere' }]);

  if (is('Zealous Inquisitor') && l === 'the next 1 damage that would be dealt to this creature this turn is dealt to target creature instead')
    return done([{ kind: 'b201B-redirect', from: 'sourceId', to: 'targetB201B', amount: 1 }], [targetCreature('targetB201B')]);

  if (is("Oracle's Attendants") && l === 'all damage that would be dealt to target creature this turn by a source of your choice is dealt to this creature instead')
    return done([{ kind: 'b201B-redirect', from: 'targetB201B', to: 'sourceId', srcBind: 'chosenSource0', amount: 99999 }],
      [targetCreature('targetB201B'), { kind: 'b110-pick-source', bind: 'chosenSource0', colors: [], label: 'a source of damage' }]);

  if (is('Veiled Apparition') && l === `if this permanent is an enchantment, it becomes a 3/3 illusion creature with flying and "${APPARITION_TEXT.toLowerCase().replace(/\.$/, '')}."`)
    return done([{ kind: 'b201B-apparition' }]);

  if (is('Zero, Incorporeal Sensate', 'Elite Spellbinder') && l === "look at target opponent's hand. you may exile a nonland card from it. for as long as that card remains exiled, its owner may play it. a spell cast this way costs {2} more to cast")
    return done([{ kind: 'b201B-spellbind', playerBind: 'player0', pickBind: 'pickB201B' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }]);

  if (is('Rebellion of the Flamekin') && l === 'you may pay {1}. if you do, create a 3/1 red elemental shaman creature token. if you won, that token gains haste until end of turn') {
    const r = c('You may pay {1}. If you do, create a 3/1 red Elemental Shaman creature token.');
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'may-pay' || r.effects[1].kind !== 'create-token' || r.requirements.length) return null;
    return done([...r.effects, { kind: 'b201B-won-haste' }]);
  }

  if (is('Dread Wight') && /^put a paralyzation counter on each creature blocking or blocked by this creature and tap those creatures\. each of those creatures doesn't untap during its controller's untap step for as long as it has a paralyzation counter on it\. each of those creatures gains "\{4\}: remove a paralyzation counter from this creature\."$/.test(l))
    return done([{ kind: 'b201B-paralyze' }]);

  if (is('Infinite Authority') && l === 'destroy the other creature at end of combat. at the beginning of the next end step, if that creature was destroyed this way, put a +1/+1 counter on the first creature')
    return done([{ kind: 'b201B-authority' }]);

  if (is('Goblin Flotilla') && l === 'unless you pay {r}, whenever this creature blocks or becomes blocked by a creature this combat, that creature gains first strike until end of turn')
    return done([{ kind: 'b201B-flotilla' }]);

  if (is('Kjeldoran Guard') && l === 'target creature gets +1/+1 until end of turn. when that creature leaves the battlefield this turn, sacrifice this creature. activate only during combat and only if defending player controls no snow lands') {
    const r = c('Target creature gets +1/+1 until end of turn.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || r.requirements.length !== 1) return null;
    return done([r.effects[0], { kind: 'b201B-watch-leave', bind: r.effects[0].bind }], r.requirements);
  }

  if (is('Vodalian War Machine') && l === 'destroy all merfolk tapped this turn to pay for its abilities')
    return done([{ kind: 'b201B-war-machine' }]);

  if (is("Minamo's Meddling") && l === "counter target spell. that spell's controller reveals their hand, then discards each card with the same name as a card spliced onto that spell") {
    const r = c('Counter target spell.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter-spell' || r.requirements.length !== 1) return null;
    const bind = r.effects[0].bind;
    return done([{ kind: 'b201B-meddle-note', bind }, r.effects[0], { kind: 'b201B-meddle-discard' }], r.requirements);
  }
  return null;
}

/** ops.js, as the spell or ability resolves: payments and picks made during resolution. */
export function gatherB201B(game, top, you, bindings, ask, mana) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b201B-'))) {
    const source = top.name || top.sourceName || 'Card';
    const payOrNot = (key, cost, title, prompt) => {
      const plan = mana.planMana(you, cost);
      const answer = ask(`b201B:${key}`, () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', source, title, prompt,
        options: [{ id: 'pay', label: `Pay ${cost}`, disabled: !plan.ok, sub: plan.ok ? '' : 'You cannot pay this now.' }, { id: 'no', label: 'Don\u2019t pay' }] }));
      if (answer !== 'pay' || !plan.ok) return false;
      mana.pay(you, plan, `${you.displayName} pays ${cost}.`);
      return true;
    };
    if (e.kind === 'b201B-sphere') {
      const h = onField(game, bindings.sourceId);
      if (!h) continue;
      // the counter this ability is about to add counts too (Hardened Scales, Doubling Season change how many it is)
      const n = Number(h.card.counters?.['+1/+1'] || 0) + counterCount(game, h.card.controllerId || h.player?.playerId, '+1/+1', 1, { creature: true });
      bindings.paidB201B = payOrNot('sphere', `{${n}}`, `${source} \u2014 pay {${n}}?`, `Pay {1} for each +1/+1 counter (${n}), or sacrifice ${source}.`);
    } else if (e.kind === 'b201B-flotilla') {
      if (!onField(game, bindings.sourceId)) continue;
      bindings.paidB201B = payOrNot('flotilla', '{R}', `${source} \u2014 pay {R}?`, 'If you don\u2019t pay, creatures that block it or that it blocks this combat gain first strike.');
    } else if (e.kind === 'b201B-spellbind') {
      const them = (game.players || []).find(p => p.playerId === bindings[e.playerBind]);
      if (!them) continue;
      const hand = them.deck?.hand || [];
      const rows = hand.filter(c => !/\bLand\b/.test(String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0]));
      bindings[e.pickBind] = ask('b201B:spellbind', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source,
        prompt: `${them.displayName}'s hand: ${hand.map(c => nm(game, c)).join(', ') || 'no cards'}. You may exile a nonland card from it.`, allowNone: true, noneLabel: 'None',
        options: rows.map(c => ({ id: c.instanceId, label: nm(game, c), sub: definitionFor(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId })) }));
    }
  }
}

/** Mana cost with {2} added ("A spell cast this way costs {2} more to cast."). */
const plusTwo = cost => (/\{\d+\}/.test(cost) ? String(cost).replace(/\{(\d+)\}/, (m, n) => `{${Number(n) + 2}}`) : `{2}${cost}`);

/** A delayed trigger of this ability (its note reads better than the generic "delay" one). */
function watch(game, controllerId, bindings, when, effects) {
  const src = locateCardInGame(game, bindings.sourceId)?.card;
  game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:b201B:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when: { ...when, afterTurn: game.turnNumber - 1 }, effects, requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: src?.definitionId || null, sourceName: (src && nm(game, src)) || 'Delayed effect' }];
}

export function applyB201B(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (k === 'b201B-sphere') {
    const h = onField(game, bindings.sourceId);
    if (!h) { notes.push('It is no longer on the battlefield.'); return true; }
    if (bindings.paidB201B) return true;
    run([{ kind: 'sacrifice', bind: 'sourceId' }]);
    return true;
  }
  if (k === 'b201B-redirect') {
    const from = bindings[effect.from], to = bindings[effect.to];
    if (!onField(game, from) || !to) { notes.push('The damage is not redirected.'); return true; }
    if (from === to) { notes.push('The damage would go to the same creature, so nothing changes.'); return true; }
    if (effect.srcBind && !bindings[effect.srcBind]) { notes.push('No source was chosen.'); return true; }
    run([{ kind: 'b179B-redirect', bind: effect.from, amount: effect.amount, to: { bind: effect.to }, ...(effect.srcBind ? { srcBind: effect.srcBind } : {}) }]);
    return true;
  }
  if (k === 'b201B-apparition') {
    const h = onField(game, bindings.sourceId);
    if (!h || creature(game, h.card) || !/\bEnchantment\b/.test(definitionFor(game, h.card)?.typeLine || '')) return true;
    run([{ kind: 'animate', power: '3', toughness: '3', addTypes: ['Creature'], subtypes: ['Illusion'], keywords: ['Flying'], colors: null, expires: null, bind: 'sourceId' }]);
    grant(h.card, APPARITION_TEXT);
    return true;
  }
  if (k === 'b201B-spellbind') {
    const h = bindings[effect.pickBind] && locateCardInGame(game, [].concat(bindings[effect.pickBind])[0]);
    if (!h || h.zone !== 'hand' || h.player?.playerId !== bindings[effect.playerBind]) { notes.push('No card is exiled.'); return true; }
    const card = h.card, def = definitionFor(game, card);
    moveCard(game, card.instanceId, 'exile', { onEvent: emit });
    if (card.zone !== 'exile') return true;
    card.playPermission = { playerId: card.ownerId, until: 'exiled', castOnly: false, free: false, altCost: plusTwo(def?.manaCost || ''), grantedTurn: game.turnNumber };
    notes.push(`${def?.name || 'A card'} is exiled. Its owner may play it, but it costs {2} more to cast.`);
    return true;
  }
  if (k === 'b201B-won-haste') {
    if (bindings.mayPaid && bindings.eventWon && bindings.lastCreated?.length) for (const id of bindings.lastCreated) { bindings.tokenB201B = id; run([{ kind: 'grant-keyword', bind: 'tokenB201B', keyword: 'haste', expires: 'cleanup' }]); }
    return true;
  }
  if (k === 'b201B-paralyze') {
    const me = bindings.sourceId, ids = new Set();
    for (const row of Object.values(game.combatState?.blocks || {})) for (const x of row?.assignments || []) {
      if (x.attackerId === me) ids.add(x.blockerId);
      if (x.blockerId === me) ids.add(x.attackerId);
    }
    for (const id of ids) {
      const h = onField(game, id);
      if (!h || !creature(game, h.card)) continue;
      bindings.hitB201B = id;
      run([{ kind: 'counter', bind: 'hitB201B', counter: 'paralyzation', amount: 1 }, { kind: 'tap', bind: 'hitB201B' }]);
      h.card.paralyzedB201B = true;
      grant(h.card, PARALYSIS_TEXT);
    }
    return true;
  }
  if (k === 'b201B-authority') {
    const other = onField(game, bindings.thatCard), aura = locateCardInGame(game, bindings.sourceId)?.card;
    if (other && aura?.attachedTo) watch(game, controllerId, bindings, { event: 'end-combat', sameTurn: true }, [{ kind: 'b201B-authority-destroy', targetId: other.card.instanceId, hostId: aura.attachedTo }]);
    return true;
  }
  if (k === 'b201B-authority-destroy') {
    if (!onField(game, effect.targetId)) return true;
    bindings.doomedB201B = effect.targetId;
    run([{ kind: 'destroy', bind: 'doomedB201B' }]);
    if (!onField(game, effect.targetId)) watch(game, controllerId, bindings, { event: 'end-step', whose: 'any', sameTurn: true }, [{ kind: 'b201B-authority-counter', hostId: effect.hostId }]);
    return true;
  }
  if (k === 'b201B-authority-counter') {
    if (!onField(game, effect.hostId)) return true;
    bindings.firstB201B = effect.hostId;
    run([{ kind: 'counter', bind: 'firstB201B', counter: '+1/+1', amount: 1 }]);
    return true;
  }
  if (k === 'b201B-flotilla') {
    if (!bindings.paidB201B && onField(game, bindings.sourceId)) watch(game, controllerId, bindings, { event: 'blocks', b201B: 'flotilla', watch: bindings.sourceId }, [{ kind: 'b201B-first-strike' }]);
    return true;
  }
  if (k === 'b201B-first-strike') {
    if (onField(game, bindings.thatCard) && bindings.thatCard !== bindings.sourceId) run([{ kind: 'grant-keyword', bind: 'thatCard', keyword: 'first strike', expires: 'cleanup' }]);
    return true;
  }
  if (k === 'b201B-watch-leave') {
    const id = bindings[effect.bind];
    if (!onField(game, id)) return true;
    watch(game, controllerId, bindings, { event: 'leaves-battlefield', b201B: 'leave', watch: id }, [{ kind: 'b201B-sacrifice-self' }]);
    return true;
  }
  if (k === 'b201B-sacrifice-self') {
    const h = onField(game, bindings.sourceId);
    if (h && (h.card.controllerId || h.player?.playerId) === controllerId) run([{ kind: 'sacrifice', bind: 'sourceId' }]);
    return true;
  }
  if (k === 'b201B-war-machine') {
    const me = locateCardInGame(game, bindings.sourceId)?.card;
    const rec = me?.tappedB201B;
    const ids = rec?.turn === game.turnNumber ? rec.ids : [];
    let i = 0;
    for (const id of ids) if (onField(game, id)) { const bind = `merfolkB201B${i++}`; bindings[bind] = id; run([{ kind: 'destroy', bind }]); }
    if (me) delete me.tappedB201B;
    return true;
  }
  if (k === 'b201B-meddle-note') {
    const spell = (game.stack || []).find(x => x.id === bindings[effect.bind]);
    bindings.meddledB201B = spell ? { playerId: spell.controllerId, names: [...(spell.effectBindings?.splicedB201B || [])] } : null;
    return true;
  }
  if (k === 'b201B-meddle-discard') {
    const m = bindings.meddledB201B, p = m && (game.players || []).find(x => x.playerId === m.playerId);
    if (!p) return true;
    notes.push(`${p.displayName} reveals their hand: ${(p.deck?.hand || []).map(c => nm(game, c)).join(', ') || 'no cards'}.`);
    for (const card of [...(p.deck?.hand || [])]) if (m.names.includes(definitionFor(game, card)?.name)) {
      notes.push(`${p.displayName} discards ${nm(game, card)}.`);
      moveCard(game, card.instanceId, 'graveyard', { discard: true, onEvent: emit });
    }
    return true;
  }
  return false;
}

/** A granted ability that stays with this object (attachments.js rebuilds grantedText from these; a zone change drops them). */
function grant(card, text) {
  if ((card.temporaryGrants || []).some(g => g.text === text)) return;
  card.temporaryGrants = [...(card.temporaryGrants || []), { text, until: 'permanent' }];
  card.grantedText = [...(card.grantedText || []), text];
}
/** effects.js resetOnZoneChange (before temporaryGrants are dropped): paralysis and these granted abilities belong to the old object. */
export function forgetB201B(card) {
  delete card.paralyzedB201B;
  const mine = (card.temporaryGrants || []).map(g => g.text).filter(t => t === APPARITION_TEXT || t === PARALYSIS_TEXT);
  for (const t of mine) { const i = (card.grantedText || []).indexOf(t); if (i >= 0) card.grantedText.splice(i, 1); }
}
/** flow.js untap step: "doesn't untap ... for as long as it has a paralyzation counter on it". */
export const paralyzedB201B = card => !!card.paralyzedB201B && Number(card.counters?.paralyzation || 0) > 0;

/** ops.js, once an activated ability is paid for: which Merfolk were tapped for the War Machine. */
export function noteTappedB201B(game, card, ids) {
  if (!ids?.length || definitionFor(game, card)?.name !== 'Vodalian War Machine') return;
  const old = card.tappedB201B?.turn === game.turnNumber ? card.tappedB201B.ids : [];
  card.tappedB201B = { turn: game.turnNumber, ids: [...old, ...ids] };
}

/** triggers.js: "blocks or becomes blocked by a creature with toughness 3 or less" (Infinite Authority). */
export function triggerMatchB201B(game, row, t, event) {
  if (!/^Whenever enchanted creature blocks or becomes blocked by a creature with toughness 3 or less$/i.test(t)) return undefined;
  if (event.type !== 'blocks' || !row.card.attachedTo) return false;
  const otherId = row.card.attachedTo === event.blockerId ? event.attackerId : row.card.attachedTo === event.attackerId ? event.blockerId : null;
  const h = onField(game, otherId);
  return !!h && effectiveToughness(h.card, definitionFor(game, h.card), game) <= 3;
}

/** triggers.js dueDelayedTriggers: this module's watchers. */
export function dueB201B(game, d, event) {
  const w = d.when || {};
  if (!w.b201B) return undefined;
  const live = Number(game.turnNumber || 0) === Number(w.afterTurn || 0) + 1;
  if (!live) return { due: false, keep: false };
  if (w.b201B === 'leave') {
    const hit = event.type === 'leaves-battlefield' && event.sourceId === w.watch;
    return { due: hit, keep: !hit };
  }
  // Goblin Flotilla: each block with it, until that combat ends
  if (event.type === 'end-combat') return { due: false, keep: false };
  return { due: event.type === 'blocks' && (event.attackerId === w.watch || event.blockerId === w.watch), keep: true };
}

/** activation-b64r.js: "only if defending player controls no snow lands" (Kjeldoran Guard). */
export function activationPartB201B(s, defOf) {
  if (!/^if defending player controls no snow lands$/i.test(s)) return null;
  return (game, player) => {
    const ids = [...new Set((game.combatState?.attackers || []).map(a => a.defenderId))];
    if (!ids.length) return 'Only while a player is being attacked.';
    for (const id of ids) {
      const seat = (game.players || []).find(p => p.playerId === id) || (game.players || []).find(p => (p.deck?.battlefield || []).some(c => c.instanceId === id));
      if ((seat?.deck?.battlefield || []).some(c => { const t = String(defOf(game, c)?.typeLine || ''); return /\bLand\b/.test(t) && /\bSnow\b/.test(t); })) return 'Only if the defending player controls no snow lands.';
    }
    return null;
  };
}
