// Phase 14 batch 95, agent B (card rules long tail). Whole-text readers and small hooks for single popular cards:
//  New Way Forward, Tamiyo (Upriser Crowned), Stunning Reversal, Polukranos (World Eater), Wildgrowth Archaic,
//  Council's Deliberation, Ixidor (Reality Sculptor), Kitt Kanto, Gate to the Aether, Hymn of the Faller,
//  True-Name Nemesis, Lutri (the Companion line).
// A wording that is not read exactly returns null and stays by hand.
import { definitionFor, locateCardInGame, moveCard, applyEffects } from './effects.js';
import { effectivePower } from './combat.js';
import { auraHosts } from './effects-b196B.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]*\n[ \t]*/g, ' ').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.$/, '');
const ok = r => !!r && r.supported && !(r.unsupported || []).length && (r.effects || []).length > 0;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const living = game => (game.players || []).filter(p => !p.eliminated);
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const head = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[0];
const subs = d => String(d?.typeLine || '').split('//')[0].split('\u2014')[1] || '';
const controlled = (game, id) => living(game).flatMap(p => (p.deck?.battlefield || []).filter(c => (c.controllerId || p.playerId) === id && !c.phasedOut));
const isMonarch = p => (p?.statuses || []).some(x => String(x).toLowerCase() === 'monarch');
const onField = (game, id) => { const h = locateCardInGame(game, id); return h && h.zone === 'battlefield' ? h : null; };

const TAMIYO = /^Whenever one or more creatures deal combat damage to you while you're the monarch$/i;

const WHOLE = [
  ['New Way Forward', /^The next time a source of your choice would deal damage to you this turn, prevent that damage\. When damage is prevented this way, (?:New Way Forward|SELF) deals that much damage to that source's controller and you draw that many cards$/i,
    () => done([{ kind: 'b192A-palm', pickBind: 'source205B', name: 'New Way Forward', drawB205B: true }])],
  ['Stunning Reversal', /^The next time you would lose the game this turn, instead draw seven cards and your life total becomes 1\. Exile (?:Stunning Reversal|SELF)$/i,
    () => done([{ kind: 'b205B-reversal' }, { kind: 'exile-self' }])],
  ["Polukranos, World Eater", /^it deals X damage divided as you choose among any number of target creatures your opponents control\. Each of those creatures deals damage equal to its power to (?:Polukranos|SELF)$/i,
    (compile, sn) => {
      const r = compile('It deals X damage divided as you choose among any number of target creatures your opponents control.', { sourceName: sn });
      const multi = r?.requirements?.find(q => q.kind === 'multi-target');
      return ok(r) && multi ? done([{ kind: 'b205B-bite-note', bind: multi.bind }, ...r.effects, { kind: 'b205B-bite-back' }], r.requirements) : null;
    }],
  ['Wildgrowth Archaic', /^that creature enters with X additional \+1\/\+1 counters on it, where X is the number of colors of mana spent to cast it$/i,
    () => done([{ kind: 'b205B-archaic' }])],
  ["Council's Deliberation", /^If you control an Island, you may exile this card from your graveyard\. If you do, draw a card$/i,
    () => done([{ kind: 'b205B-deliberate', askBind: 'yes205B' }], [{ kind: 'yes-no', bind: 'yes205B', label: 'Exile this card from your graveyard to draw a card?' }])],
  // the spell's own text: the second line is the graveyard trigger (triggers.js), not part of the spell
  ["Council's Deliberation", /^Draw a card\. Whenever you scry, if you control an Island, you may exile this card from your graveyard\. If you do, draw a card$/i,
    () => done([{ kind: 'draw', scope: 'you', amount: 1 }])],
  ['Zareth San, the Trickster', /^you may put target permanent card from that player's graveyard onto the battlefield under your control$/i,
    () => done([{ kind: 'b205B-take', bind: 'target0', askBind: 'yes205B', hostBind: 'takeHost205B' }],
      [{ kind: 'graveyard-target', bind: 'target0', scope: "target permanent card from defending player's graveyard", label: "target permanent card from that player's graveyard" }, { kind: 'yes-no', bind: 'yes205B', label: 'Put it onto the battlefield under your control?' }])],
  ['Ixidor, Reality Sculptor', /^Turn target face-down creature face up$/i,
    () => done([{ kind: 'b205B-face-up', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target face-down creature', label: 'target face-down creature' }])],
  ['Kitt Kanto, Mayhem Diva', /^you may tap two untapped creatures you control\. When you do, target creature that player controls gets \+2\/\+2 and gains trample until end of turn\. Goad that creature$/i,
    (compile, sn) => {
      const r = compile('Target creature that player controls gets +2/+2 and gains trample until end of turn. Goad that creature.', { sourceName: sn });
      return ok(r) && r.requirements.length === 1 && r.requirements[0].kind === 'target' && r.effects.some(e => e.kind === 'goad')
        ? done([{ kind: 'b205B-kitt', then: r.effects, tapBind: 'tap205B' }], r.requirements) : null;
    }],
  ['Gate to the Aether', /^that player reveals the top card of their library\. If it's an artifact, creature, enchantment, or land card, the player may put it onto the battlefield$/i,
    () => done([{ kind: 'b205B-gate', askBind: 'gate205B', hostBind: 'gateHost205B' }])],
  ['Hymn of the Faller', /^Surveil 1, then you draw a card and lose 1 life\.? (?:Void \u2014 )?If a nonland permanent left the battlefield this turn or a spell was warped this turn, draw another card$/i,
    (compile, sn) => {
      const r = compile('Surveil 1. You draw a card and you lose 1 life. If a nonland permanent left the battlefield this turn or a spell was warped this turn, draw a card.', { sourceName: sn });
      return ok(r) ? r : null;
    }]
];

/** Whole-text reader: a compiled result or null. */
export function wholeB205B(text, compileFn, sourceName = '') {
  if (!sourceName || !compileFn) return null;
  const s = norm(text);
  for (const [name, re, build] of WHOLE) if (name === sourceName && re.test(s)) return build(compileFn, sourceName);
  return null;
}

/** abilities.js: static lines that the game itself applies. */
export function staticB205B(line) {
  const l = String(line || '').replace(/\s*\([^()]*\)/g, '').trim();
  return isZarethLineB205B(l)
    || /^Companion \u2014 [^"]+$/.test(l)   // legal.js / ops.js: "pay {3}: put your companion into your hand" (the rest of the line is deck building)
    || /^This creature has protection from the chosen player\.$/i.test(l)   // combat.js, entry.js, rules.js
    || /^Face-down creatures get \+1\/\+1\.$/i.test(l);   // combat.js
}

// --- Triggers -------------------------------------------------------------------------------------------------------------------
export const triggerKnownB205B = trigger => TAMIYO.test(String(trigger || '').replace(/\u2019/g, "'"));
export function triggerMatchB205B(game, row, t, event) {
  if (!TAMIYO.test(String(t).replace(/\u2019/g, "'"))) return undefined;
  return event.type === 'combat-damage-player' && event.playerId === row.player.playerId && Number(event.amount || 0) > 0 && isMonarch(row.player);
}
/** triggers.js: the creatures that hit in one damage step make one trigger. */
export function batchB205B(game, row, ability, event) {
  if (event.type !== 'combat-damage-player' || !TAMIYO.test(String(ability.trigger || '').replace(/\u2019/g, "'"))) return false;
  const w = (game.pendingTriggers || []).find(r => r.sourceId === row.card.instanceId && r.abilityId === ability.id && r.event?.type === event.type && !r.onStack);
  if (!w) return false;
  w.event.cardIds = [...(w.event.cardIds || [w.event.sourceId]), event.sourceId];
  return true;
}
/** effects.js: "tap those creatures and put a stun counter on each of them". */
export function wholeThoseB205B(text, sourceName) {
  if (sourceName !== 'Tamiyo, Upriser Crowned' || !/^tap those creatures and put a stun counter on each of them$/i.test(norm(text))) return null;
  return done([{ kind: 'b205B-stun-those' }]);
}

// --- Protection from the chosen player ------------------------------------------------------------------------------------------
/** combat.js, entry.js, rules.js: is this permanent protected from what `pid` controls? */
export function fromChosenPlayerB205B(game, card, pid) {
  if (!pid || !card?.chosenPlayerId || card.chosenPlayerId !== pid) return false;
  return /(?:^|\n)This creature has protection from the chosen player\./i.test(String(definitionFor(game, card)?.oracleText || ''));
}
/** entry.js damageStopped: who controls the source of the damage. */
export function controllerOfSourceB205B(game, id) {
  const s = (game.stack || []).find(x => x?.card?.instanceId === id || x?.id === id);
  if (s) return s.controllerId || null;
  const h = locateCardInGame(game, id);
  return h ? (h.zone === 'battlefield' ? h.card.controllerId || h.player?.playerId : h.card.ownerId || h.player?.playerId) : null;
}

// --- Face-down creatures --------------------------------------------------------------------------------------------------------
/** combat.js: Ixidor, "Face-down creatures get +1/+1." (every face-down creature, whoever controls it). */
export function faceDownBonusB205B(game, card) {
  if (!card?.realDefinitionId) return 0;
  return living(game).flatMap(p => p.deck?.battlefield || []).filter(c => !c.phasedOut && !c.realDefinitionId && /(?:^|\n)Face-down creatures get \+1\/\+1\./.test(String(definitionFor(game, c)?.oracleText || ''))).length;
}

// --- "You would lose the game" --------------------------------------------------------------------------------------------------
/** rules.js evaluateLosses: Stunning Reversal replaces this loss. */
export function reverseLossB205B(game, p) {
  if (p.counters?.reversalB205B !== Number(game.turnNumber || 0)) return false;
  delete p.counters.reversalB205B;
  delete p.counters.lostGame;
  if (p.counters.failedDraws) p.counters.failedDraws = 0;
  let drawn = 0;
  for (let i = 0; i < 7; i++) {
    const top = p.deck?.remainingLibrary?.[0];
    if (!top) { p.counters.failedDraws = Number(p.counters.failedDraws || 0) + 1; break; }
    moveCard(game, top.instanceId, 'hand'); drawn++;
  }
  p.life = 1;
  game.log?.unshift?.({ text: `Stunning Reversal: instead of losing, ${p.displayName} draws ${drawn} cards and their life total becomes 1.`, turn: game.turnNumber, at: new Date().toISOString() });
  return true;
}

/** effects-b192A.js preventedB192A: New Way Forward also draws as many cards as the damage it prevented. */
export function drawnB205B(game, playerId, amount) {
  if (playerOf(game, playerId) && amount > 0) applyEffects(game, playerId, [{ kind: 'draw', scope: 'you', amount }], { sourceId: null });
}

/** transactions.js: the creature spell enters with the counters Wildgrowth Archaic gave it. */
export function entersB205B(card) {
  const n = Number(card?.extraEtbB205B || 0);
  if (!n) return;
  card.counters = card.counters || {};
  card.counters['+1/+1'] = Number(card.counters['+1/+1'] || 0) + n;
  delete card.extraEtbB205B;
}

// --- Questions asked as the effect resolves -------------------------------------------------------------------------------------
const PERMANENT_CARD = /\b(?:Artifact|Creature|Enchantment|Land)\b/;
export function gatherB205B(game, top, you, bindings, ask) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b205B-'))) {
    const source = top.name || top.sourceName || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    if (e.kind === 'b205B-kitt') {
      const rows = controlled(game, you.playerId).filter(c => !c.tapped && /\bCreature\b/.test(head(definitionFor(game, c))));
      if (rows.length < 2) { bindings[e.tapBind] = []; continue; }
      const yes = ask('b205B:kitt', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: 'Tap two untapped creatures you control?', options: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }] }));
      bindings[e.tapBind] = yes === 'yes' ? [].concat(ask('b205B:kitt-tap', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-many', source, title: source, prompt: 'Choose two untapped creatures to tap.', options: rows.map(opt), min: 2, max: 2 }))).slice(0, 2) : [];
    }
    if (e.kind === 'b205B-take') {
      const hit = locateCardInGame(game, bindings[e.bind]);
      if (!hit || !/\bAura\b/.test(subs(definitionFor(game, hit.card)))) continue;
      const hosts = auraHosts(game, hit.card, you.playerId);
      if (hosts.length) bindings[e.hostBind] = hosts.length === 1 ? hosts[0].id : ask('b205B:take-host', () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: 'What does the Aura enchant?', options: hosts }));
    }
    if (e.kind === 'b205B-gate') {
      const who = playerOf(game, bindings.eventPlayer), card = who?.deck?.remainingLibrary?.[0];
      const d = card && definitionFor(game, card);
      if (!card || !PERMANENT_CARD.test(head(d))) continue;
      const aura = /\bAura\b/.test(subs(d)), hosts = aura ? auraHosts(game, card, who.playerId) : [];
      if (aura && !hosts.length) continue;
      const yes = ask('b205B:gate', () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: `${who.displayName} reveals ${d.name}. Put it onto the battlefield?`, options: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }] }));
      bindings[e.askBind] = yes === 'yes' ? card.instanceId : null;
      if (yes === 'yes' && aura) bindings[e.hostBind] = hosts.length === 1 ? hosts[0].id : ask('b205B:gate-host', () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: `What does ${d.name} enchant?`, options: hosts }));
    }
  }
}

// --- Applying -------------------------------------------------------------------------------------------------------------------
export function applyB205B(game, controllerId, effect, bindings, notes, run, emit) {
  const me = playerOf(game, controllerId), k = effect.kind;
  if (k === 'b205B-reversal') { me.counters = me.counters || {}; me.counters.reversalB205B = Number(game.turnNumber || 0); notes.push(`The next time ${me.displayName} would lose the game this turn, they draw seven cards instead.`); return; }
  if (k === 'b205B-bite-note') {   // powers as they are before the damage (no creature dies until the ability has finished)
    bindings.bitesB205B = [].concat(bindings[effect.bind] || []).filter(id => onField(game, id)).map(id => [id, Math.max(0, powerB205B(game, onField(game, id).card))]);
    return;
  }
  if (k === 'b205B-bite-back') {
    const src = bindings.sourceId;
    for (const [from, amount] of bindings.bitesB205B || []) if (onField(game, src) && amount) run([{ kind: 'damage', bind: 'biteB205B', amount }], { biteB205B: src, sourceId: from });
    return;
  }
  if (k === 'b205B-archaic') {
    const spell = (game.stack || []).find(x => x.card?.instanceId === bindings.eventCard);
    if (!spell) return;
    const n = (spell.colorsSpent || []).length;
    if (n) { spell.card.extraEtbB205B = Number(spell.card.extraEtbB205B || 0) + n; notes.push(`${nameOf(game, spell.card)} enters with ${n} extra +1/+1 counter${n === 1 ? '' : 's'}.`); }
    return;
  }
  if (k === 'b205B-deliberate') {
    const here = (me.deck?.graveyard || []).some(c => c.instanceId === bindings.sourceId);
    const island = controlled(game, controllerId).some(c => /\bIsland\b/.test(subs(definitionFor(game, c))));
    if (!here || !island || bindings[effect.askBind] !== 'yes' && bindings[effect.askBind] !== true) return;
    moveCard(game, bindings.sourceId, 'exile', { onEvent: emit });
    run([{ kind: 'draw', scope: 'you', amount: 1 }]);
    return;
  }
  if (k === 'b205B-face-up') {
    const h = onField(game, bindings[effect.bind]), card = h?.card;
    if (!card?.realDefinitionId) return;
    if (!PERMANENT_CARD.test(head(game.cardDefinitions?.[card.realDefinitionId])) && !/\b(?:Planeswalker|Battle)\b/.test(head(game.cardDefinitions?.[card.realDefinitionId]))) { notes.push('An instant or sorcery card can\u2019t be turned face up.'); return; }
    card.definitionId = card.realDefinitionId;
    delete card.realDefinitionId;
    delete card.faceDownKind;
    card.temporaryEffects = (card.temporaryEffects || []).filter(e => !e?.b203A);
    if (card.castFlags?.megamorph) { card.counters = card.counters || {}; card.counters['+1/+1'] = Number(card.counters['+1/+1'] || 0) + 1; }
    delete card.castFlags;
    emit({ type: 'turned-face-up', sourceId: card.instanceId, definitionId: card.definitionId, controllerId: card.controllerId });
    notes.push(`${nameOf(game, card)} is turned face up.`);
    return;
  }
  if (k === 'b205B-kitt') {
    const ids = [].concat(bindings[effect.tapBind] || []);
    const mine = ids.map(id => onField(game, id)?.card).filter(c => c && !c.tapped);
    if (mine.length !== 2) return;
    for (const c of mine) { c.tapped = true; emit({ type: 'tapped', sourceId: c.instanceId, definitionId: c.definitionId, controllerId }); }
    run(effect.then);
    return;
  }
  if (k === 'b205B-take') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id), yes = bindings[effect.askBind];
    if (!hit || hit.zone !== 'graveyard' || hit.player?.playerId !== bindings.eventPlayer || !(yes === true || yes === 'yes')) return;
    const d = definitionFor(game, hit.card);
    if (!/\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/.test(head(d))) return;
    const aura = /\bAura\b/.test(subs(d)), host = aura ? bindings[effect.hostBind] : null;
    if (aura && !host) return;
    moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
    if (host) { const h = locateCardInGame(game, id); if (h) h.card.attachedTo = host; }
    notes.push(`${d?.name || 'The card'} is put onto the battlefield.`);
    return;
  }
  if (k === 'b205B-gate') {
    const who = playerOf(game, bindings.eventPlayer), card = who?.deck?.remainingLibrary?.[0];
    if (!card) return;
    notes.push(`${who.displayName} reveals ${nameOf(game, card)}.`);
    if (bindings[effect.askBind] !== card.instanceId || !PERMANENT_CARD.test(head(definitionFor(game, card)))) return;
    const aura = /\bAura\b/.test(subs(definitionFor(game, card))), host = aura ? bindings[effect.hostBind] : null;
    if (aura && !host) return;
    moveCard(game, card.instanceId, 'battlefield', { controllerId: who.playerId, onEvent: emit });
    if (host) { const h = locateCardInGame(game, card.instanceId); if (h) h.card.attachedTo = host; }
    return;
  }
  if (k === 'b205B-stun-those') {
    for (const id of new Set([].concat(bindings.eventCardIds || bindings.eventCard || []))) {
      const h = onField(game, id);
      if (!h) continue;
      if (!h.card.tapped) { h.card.tapped = true; emit({ type: 'tapped', sourceId: id, definitionId: h.card.definitionId, controllerId: h.card.controllerId }); }
      h.card.counters = h.card.counters || {};
      h.card.counters.stun = Number(h.card.counters.stun || 0) + 1;
      emit({ type: 'counter-added', targetId: id, controllerId: h.card.controllerId, sourceId: bindings.sourceId || null, counter: 'stun', amount: 1, oldValue: h.card.counters.stun - 1, newValue: h.card.counters.stun });
      notes.push(`${nameOf(game, h.card)} is tapped and gets a stun counter.`);
    }
  }
}
function powerB205B(game, card) { return effectivePower(card, definitionFor(game, card), game); }

// --- Zareth San: a ninjutsu that only returns a Rogue ---------------------------------------------------------------------------
const ZARETH_LINE = /(?:^|\n)((?:\{[^}]+\})+), Return an unblocked attacking Rogue you control to its owner's hand: Put this card from your hand onto the battlefield tapped and attacking\./;
/** rules.js: the line is offered from the hand (legal.js), never from the battlefield. */
export const isZarethLineB205B = line => ZARETH_LINE.test(String(line || '').replace(/\u2019/g, "'"));
/** legal.js: its cost, or null. */
export const rogueNinjutsuB205B = text => String(text || '').replace(/\u2019/g, "'").match(ZARETH_LINE)?.[1] || null;
/** ops.js / legal.js: may this unblocked attacker be returned? */
export function ninjutsuReturnOkB205B(game, def, card) {
  if (!rogueNinjutsuB205B(def?.oracleText)) return true;
  const d = card && definitionFor(game, card);
  return !!d && (/\bRogue\b/.test(subs(d)) || /(?:^|\n)Changeling\b/.test(d.oracleText || ''));
}
