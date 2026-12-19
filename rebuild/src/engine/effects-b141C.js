// Phase 14 batch 31 (agent C): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "If a Saproling was sacrificed this way / as a cost, …" (Thallid Omnivore): read as "the sacrificed creature was a Saproling"
//  - Vigor Mortis / Necromantic Summons: a conditional extra +1/+1 counters on the creature that came back
//  - Shields Up! (artifact or creature you control, a counter only if it is a creature)
//  - Light Up the Night (X plus 1 damage instead if the target is a creature or planeswalker)
//  - Spoils of Evil (one target opponent: mana and life for each artifact or creature card in their graveyard)
//  - Fate Transfer (move all counters from one creature onto another)
//  - Portal of Sanctuary (return a creature and each Aura attached to it)
//  - Mine Worker / Throne of Empires ("… instead if you control creatures/artifacts named A and B")
//  - Cruel Grimnarch ("each opponent discards a card. For each opponent who can't, you gain 4 life")
//  - Wreck Hunter (a tapped Powerstone for each nonland card put into the chosen player's graveyard from the battlefield this turn)
import { definitionFor, locateCardInGame, moveCard, resolveAmount } from './effects.js';
import { effectiveToughness, effectivePower } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelfName = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^this (?:creature|permanent|artifact|enchantment|spell)$/i.test(name) || name === full || name === short); };
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = w => (/^\d+$/.test(w) ? Number(w) : NUM[String(w).toLowerCase()] ?? null);

export function wholeB141C(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  // Thallid Omnivore: "If a Saproling was sacrificed this way / as a cost, …" is "If the sacrificed creature was a Saproling, …".
  if (compileFn && (m = s.match(/\b([Ii])f an? ([A-Z][a-z-]+) was sacrificed (?:this way|as a cost),/)) && CREATURE_TYPES.includes(m[2])) {
    const r = compileFn(s.replace(m[0], `${m[1]}f the sacrificed creature was ${/^[AEIOU]/.test(m[2]) ? 'an' : 'a'} ${m[2]},`), { sourceName });
    return ok(r) && r.effects.some(e => e.test === 'b114-sacrificed-is') ? r : null;
  }
  // Vigor Mortis: the returned creature gets one more counter when green mana paid for the spell.
  if (compileFn && /^return target creature card from your graveyard to the battlefield\. if \{g\} was spent to cast this spell, that creature enters with an additional \+1\/\+1 counter on it\.?$/i.test(s)) {
    const r = compileFn('Return target creature card from your graveyard to the battlefield.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'condition', test: 'b49-color-spent', color: 'G', skip: 1 }, { kind: 'counter', bind: r.effects[0].bind, counter: '+1/+1', amount: 1 }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Necromantic Summons: spell mastery = two or more instant and/or sorcery cards in your graveyard (the spell itself is still on the stack).
  if (compileFn && /^put target creature card from a graveyard onto the battlefield under your control\. spell mastery — if there are two or more instant and\/or sorcery cards in your graveyard, that creature enters with two additional \+1\/\+1 counters on it\.?$/i.test(s)) {
    const r = compileFn('Put target creature card from a graveyard onto the battlefield under your control.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'condition', test: 'grave-instants', min: 2, skip: 1 }, { kind: 'counter', bind: r.effects[0].bind, counter: '+1/+1', amount: 2 }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Shields Up!: the +1/+1 counter only goes on a creature (an artifact target just gets the keywords).
  if (compileFn && /^target artifact or creature you control gains hexproof and indestructible until end of turn\. if it'?s a creature, put a \+1\/\+1 counter on it\.?$/i.test(s)) {
    const g = compileFn('Target creature you control gains hexproof and indestructible until end of turn.', { sourceName });
    const c = compileFn("If it's a creature, put a +1/+1 counter on it.", { sourceName });
    if (!ok(g) || g.effects.length !== 2 || g.requirements.length !== 1 || g.requirements[0].kind !== 'target' || g.effects.some(e => e.kind !== 'grant-keyword' || e.bind !== 'target0')) return null;
    if (!ok(c) || c.effects.length !== 2 || c.effects[0].test !== 'b113-ref-is' || c.effects[1].kind !== 'counter') return null;
    return { effects: [...g.effects, { ...c.effects[0], bind: 'target0' }, { ...c.effects[1], bind: 'target0' }],
      requirements: [{ kind: 'target', bind: 'target0', scope: 'target artifact or creature you control', label: 'target artifact or creature you control' }], unsupported: [], supported: true };
  }
  // Light Up the Night: damage X, or X plus 1 when the chosen target is a creature or planeswalker (a player takes X).
  if (compileFn && (m = s.match(/^([A-Z][\w'’ ,-]*?) deals X damage to any target\. it deals X plus 1 damage instead if that target is a creature or planeswalker\.?$/i)) && isSelfName(m[1], sourceName)) {
    const d = compileFn(`${m[1]} deals X damage to any target.`, { sourceName });
    const c = compileFn("If it's a creature or planeswalker, draw a card.", { sourceName });
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'damage' || d.effects[0].amount !== 'X' || d.requirements.length !== 2) return null;
    if (!ok(c) || c.effects[0].test !== 'b113-ref-is' || c.effects[0].alts?.length !== 2) return null;
    const gate = { ...c.effects[0], bind: 'target0', skip: 1 };
    return { effects: [{ ...gate, not: true }, d.effects[0], { ...gate, not: false }, { ...d.effects[0], amount: { kind: 'b101-math', op: 'plus', a: 'X', b: 1 } }], requirements: d.requirements, unsupported: [], supported: true };
  }
  // Spoils of Evil: one chosen opponent; the same number of {C} and of life.
  if (compileFn && /^for each artifact or creature card in target opponent'?s graveyard, add \{c\} and you gain 1 life\.?$/i.test(s)) {
    const r = compileFn("You gain 1 life for each artifact or creature card in target opponent's graveyard.", { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'life' || r.requirements.length !== 1 || r.requirements[0].kind !== 'player') return null;
    return { effects: [r.effects[0], { kind: 'add-mana', amount: 'X', color: 'C', colorBind: null }, r.effects[1]], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Fate Transfer: every counter of every kind moves; the second target is a different creature.
  if (/^move all counters from target creature onto another target creature\.?$/i.test(s))
    return { effects: [{ kind: 'b141C-move-all-counters', from: 'target0', to: 'target1' }],
      requirements: [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature (counters move from it)' }, { kind: 'target', bind: 'target1', scope: 'target creature', label: 'another target creature (counters move onto it)' }], unsupported: [], supported: true };
  // Portal of Sanctuary: "Activate only during your turn" is the ability's own restriction (legal.js).
  if (/^return target creature you control and each aura attached to it to their owners'? hands\.?(?: activate only during your turn\.?)?$/i.test(s))
    return { effects: [{ kind: 'b141C-bounce-with-auras', bind: 'target0' }], requirements: [{ kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control' }], unsupported: [], supported: true };
  // Mine Worker: "You gain 1 life. If you control creatures named A and B, you gain 3 life instead."
  if (compileFn && (m = s.match(/^you gain (\w+) life\. if you control (creatures|artifacts) named ([A-Z][\w'’ -]*?) and ([A-Z][\w'’ -]*?), you gain (\w+) life instead\.?$/i)) && num(m[1]) != null && num(m[5]) != null) {
    const gate = { kind: 'condition', test: 'b141C-control-named', type: /creatures/i.test(m[2]) ? 'Creature' : 'Artifact', names: [m[3], m[4]], skip: 1 };
    return { effects: [{ ...gate, negate: true }, { kind: 'life', scope: 'you', amount: num(m[1]), deltaSign: 1 }, { ...gate }, { kind: 'life', scope: 'you', amount: num(m[5]), deltaSign: 1 }], requirements: [], unsupported: [], supported: true };
  }
  // Throne of Empires: "Create a 1/1 … token. Create five of those tokens instead if you control artifacts named A and B."
  if (compileFn && (m = s.match(/^(create an? [^.]*? token)\. create (\w+) of those tokens instead if you control (creatures|artifacts) named ([A-Z][\w'’ -]*?) and ([A-Z][\w'’ -]*?)\.?$/i)) && num(m[2]) != null) {
    const r = compileFn(`${cap(m[1])}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount !== 1 || r.requirements.length) return null;
    const gate = { kind: 'condition', test: 'b141C-control-named', type: /creatures/i.test(m[3]) ? 'Creature' : 'Artifact', names: [m[4], m[5]], skip: 1 };
    return { effects: [{ ...gate, negate: true }, r.effects[0], { ...gate }, { ...r.effects[0], amount: num(m[2]) }], requirements: [], unsupported: [], supported: true };
  }
  // Cruel Grimnarch: opponents with no card in hand are counted before anyone discards (they could not discard either way).
  if (compileFn && (m = s.match(/^each opponent discards a card\. for each opponent who can'?t, you gain (\w+) life\.?$/i)) && num(m[1]) != null) {
    const r = compileFn('Each opponent discards a card.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'discard' || r.effects[0].scope !== 'each-opponent') return null;
    return { effects: [{ kind: 'b141C-life-per-empty-hand', amount: num(m[1]) }, r.effects[0]], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Wreck Hunter: nontoken nonland cards that went from the battlefield to that player's graveyard this turn (tally kept by effects-b139A.js).
  if (compileFn && /^choose target player\. you create a tapped powerstone token for each nonland card in that player'?s graveyard that was put there from the battlefield this turn\.?$/i.test(s)) {
    const t = compileFn('Choose target player.', { sourceName }), k = compileFn('Create a tapped Powerstone token.', { sourceName });
    if (!t || t.requirements?.length !== 1 || t.requirements[0].kind !== 'target' || !ok(k) || k.effects[0].kind !== 'create-token') return null;
    return { effects: [{ kind: 'b141C-tokens-from-bf-gy', bind: t.requirements[0].bind, token: k.effects[0] }], requirements: t.requirements, unsupported: [], supported: true };
  }
  // Tokka & Rahzar: a plural name takes "deal"; the ordinary reader knows "deals".
  { const short = String(sourceName || '').split(',')[0].trim();
    if (compileFn && short && / (?:&|and) /.test(short) && s.includes(`, ${short} deal `)) {
      const r = compileFn(s.replace(`, ${short} deal `, `, ${short} deals `), { sourceName });
      return ok(r) ? r : null;
    } }
  // Temporary Lockdown: every nonland permanent (of any player) with low mana value; they come back when this leaves (untilLeavesExile, triggers.js).
  if ((m = s.match(/^exile (?:each|all) nonland permanents? with mana value (\w+) or less until this (?:enchantment|artifact|creature|permanent) leaves the battlefield\.?$/i)) && num(m[1]) != null)
    return { effects: [{ kind: 'b141C-exile-all-mv-until', max: num(m[1]) }], requirements: [], unsupported: [], supported: true };
  // Seven of Nine (first ability only; the second needs legal.js): "Draw a card. Then discard a card unless you control five or more differently named lands."
  if (compileFn && (m = s.match(/^draw a card\. then discard a card unless you control (\w+) or more differently named lands\.?$/i)) && num(m[1]) != null) {
    const r = compileFn('Draw a card. Then discard a card.', { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'draw' || r.effects[1].kind !== 'discard' || r.requirements.length !== 1 || r.requirements[0].kind !== 'discard-cards') return null;
    const gate = { test: 'b141C-differently-named-lands', min: num(m[1]) };
    return { effects: [r.effects[0], { kind: 'condition', ...gate, negate: true, skip: 1 }, r.effects[1]], requirements: [{ ...r.requirements[0], onlyIf: { ...gate, negate: true } }], unsupported: [], supported: true };
  }
  // Wall of Mourning: the cards go face down into the same linked exile the Coven line reads ("exiled with this creature").
  if (/^exile a card from the top of your library face down for each opponent you have\.?$/i.test(s))
    return { effects: [{ kind: 'impulse', amount: { kind: 'opponents' }, until: 'none', noPermission: true, libPlayer: null }], requirements: [], unsupported: [], supported: true };
  // Loxodon Lifechanter: the optional "you may" is the ability's own (or a yes/no question when the words still lead the text).
  if ((m = s.match(/^(you may )?have your life total become the total toughness of creatures you control\.?$/i))) {
    const fx = { kind: 'b141C-life-total-toughness' };
    return m[1] ? { effects: [{ kind: 'condition', test: 'chosen', bind: 'mayDo0', skip: 1 }, fx], requirements: [{ kind: 'yes-no', bind: 'mayDo0', label: 'Have your life total become the total toughness of creatures you control?' }], unsupported: [], supported: true }
      : { effects: [fx], requirements: [], unsupported: [], supported: true };
  }
  // Invasion of Ulgrotha: "it" is the Siege itself (the first face of the card).
  if (compileFn && /^Invasion of /.test(String(sourceName || '')) && (m = s.match(/^it deals (\w+) damage to any other target and you gain (\w+) life\.?$/i)) && num(m[1]) != null && num(m[2]) != null) {
    const first = String(sourceName).split(' // ')[0];
    const r = compileFn(`${first} deals ${m[1]} damage to any other target and you gain ${m[2]} life.`, { sourceName: first });
    return ok(r) && r.effects[0].kind === 'b115B-damage-other' && r.requirements.length === 1 ? r : null;
  }
  // Essence Backlash: the spell's power is read while it is still a spell on the stack (before it is countered).
  if (compileFn && (m = s.match(/^counter target creature spell\. ([A-Z][\w'’ ,-]*?) deals damage equal to that spell'?s power to its controller\.?$/i)) && isSelfName(m[1], sourceName)) {
    const r = compileFn('Counter target creature spell.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter-spell' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b141C-counter-then-damage', bind: r.effects[0].bind, counter: r.effects[0], sourceName: m[1] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Gomazoa: this creature and the attackers it blocks go on top of their owners' libraries, then each of those owners shuffles.
  if (/^put this creature and each creature it'?s blocking on top of their owners'? libraries,? then those players shuffle\.?$/i.test(s))
    return { effects: [{ kind: 'b141C-top-self-and-blocked' }], requirements: [], unsupported: [], supported: true };
  // Magnetic Snuffler: the Equipment comes back and is attached to this creature (unattached if this creature has left).
  if (compileFn && (m = s.match(/^return target equipment card from your graveyard to the battlefield attached to (this creature|[A-Z][\w'’ ,-]*?)\.?$/i)) && isSelfName(m[1], sourceName)) {
    const r = compileFn('Return target Equipment card from your graveyard to the battlefield.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b141C-return-attached', ret: r.effects[0] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Magmablood Archaic: the colours of mana spent on the spell that was cast (the trigger's own spell, still on the stack).
  if ((m = s.match(/^creatures you control get ([+-]\d+)\/([+-]\d+) until end of turn for each color of mana spent to cast that spell\.?$/i)))
    return { effects: [{ kind: 'b141C-pump-event-colors', power: Number(m[1]), toughness: Number(m[2]) }], requirements: [], unsupported: [], supported: true };
  // Zar Ojanen: all the creatures are picked before any counter lands (a counter would raise a toughness).
  if (/^put a \+1\/\+1 counter on each creature you control with toughness less than the number of basic land types among lands you control\.?$/i.test(s))
    return { effects: [{ kind: 'b141C-counters-low-toughness', amount: { kind: 'b101-domain' } }], requirements: [], unsupported: [], supported: true };
  return null;
}

export function conditionHoldsB141C(game, controllerId, effect, bindings) {
  if (effect.test === 'b141C-control-named') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const mine = (me?.deck?.battlefield || []).filter(c => (c.controllerId || controllerId) === controllerId);
    return effect.names.every(n => mine.some(c => { const d = definitionFor(game, c); return d?.name === n && new RegExp(`\\b${effect.type}\\b`).test(String(d.typeLine || '').split('—')[0]); }));
  }
  if (effect.test === 'b141C-differently-named-lands') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const names = new Set((me?.deck?.battlefield || []).filter(c => (c.controllerId || controllerId) === controllerId && /\bLand\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])).map(c => definitionFor(game, c)?.name));
    return names.size >= effect.min;
  }
  return undefined;
}

export function applyB141C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const nm = c => definitionFor(game, c)?.name || 'It';
  switch (effect.kind) {
    case 'b141C-move-all-counters': {
      const a = locateCardInGame(game, bindings[effect.from]), b = locateCardInGame(game, bindings[effect.to]);
      if (!a || a.zone !== 'battlefield' || !b || b.zone !== 'battlefield') { notes.push('The counters have nowhere to move.'); return true; }
      if (a.card.instanceId === b.card.instanceId) { notes.push('Both targets are the same creature, so nothing moves.'); return true; }
      const have = Object.entries(a.card.counters || {}).filter(([, n]) => Number(n) > 0);
      if (!have.length) { notes.push(`${nm(a.card)} has no counters to move.`); return true; }
      a.card.counters = {};
      for (const [kind, n] of have) {
        const oldValue = Number(b.card.counters?.[kind] || 0);
        b.card.counters = { ...(b.card.counters || {}), [kind]: oldValue + Number(n) };
        emit({ type: 'counter-added', targetId: b.card.instanceId, controllerId: b.card.controllerId, sourceId: bindings.sourceId || null, counter: kind, amount: Number(n), oldValue, newValue: oldValue + Number(n) });
      }
      notes.push(`All counters move from ${nm(a.card)} onto ${nm(b.card)}.`);
      return true;
    }
    case 'b141C-bounce-with-auras': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      if (hit.card.controllerId && hit.card.controllerId !== controllerId) { notes.push('You no longer control that creature.'); return true; }
      // The Auras are found before the creature leaves (they would fall off when it does).
      const isAura = c => /\bAura\b/.test(String(definitionFor(game, c)?.typeLine || ''));
      const auras = (game.players || []).flatMap(p => p.deck?.battlefield || []).filter(c => c.attachedTo === hit.card.instanceId && isAura(c)).map(c => c.instanceId);
      for (const id of [hit.card.instanceId, ...auras]) moveCard(game, id, 'hand', { onEvent: emit });
      notes.push(`${nm(hit.card)}${auras.length ? ` and ${auras.length} Aura${auras.length === 1 ? '' : 's'} attached to it` : ''} return to their owners' hands.`);
      return true;
    }
    case 'b141C-life-per-empty-hand': {
      const n = (game.players || []).filter(p => p.playerId !== controllerId && !p.eliminated && !(p.deck?.hand || []).length).length;
      if (n) applyFx([{ kind: 'life', scope: 'you', amount: n * effect.amount, deltaSign: 1 }]);
      else notes.push('Every opponent has a card to discard.');
      return true;
    }
    case 'b141C-tokens-from-bf-gy': {
      const pid = bindings[effect.bind];
      const p = (game.players || []).find(q => q.playerId === pid);
      const t = game.b139AGyTally, ids = t && t.turn === Number(game.turnNumber || 0) ? t.ids : [];
      const n = (p?.deck?.graveyard || []).filter(c => ids.includes(c.instanceId) && !/\bLand\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])).length;
      if (n) applyFx([{ ...effect.token, amount: n }]);
      else notes.push('No nonland card was put into that graveyard from the battlefield this turn.');
      return true;
    }
    case 'b141C-exile-all-mv-until': {
      const src = locateCardInGame(game, bindings.sourceId);
      const ids = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => { const d = definitionFor(game, c); return !/\bLand\b/.test(String(d?.typeLine || '').split('—')[0]) && Number(d?.manaValue ?? d?.cmc ?? 0) <= effect.max; }).map(c => c.instanceId));
      for (const id of ids) {
        moveCard(game, id, 'exile', { onEvent: emit });
        if (src && src.zone === 'battlefield') src.card.untilLeavesExile = [...(src.card.untilLeavesExile || []), id];
      }
      notes.push(`${ids.length} permanent${ids.length === 1 ? ' is' : 's are'} exiled until this leaves the battlefield.`);
      return true;
    }
    case 'b141C-life-total-toughness': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const n = (me?.deck?.battlefield || []).filter(c => (c.controllerId || controllerId) === controllerId && /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])).reduce((a, c) => a + effectiveToughness(c, definitionFor(game, c), game), 0);
      applyFx([{ kind: 'set-life', scope: 'you', amount: n }]);
      return true;
    }
    case 'b141C-counter-then-damage': {
      const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
      if (!obj) { notes.push('That spell is no longer on the stack.'); return true; }
      const card = obj.card, d = card && definitionFor(game, card), who = obj.controllerId;
      const power = d ? effectivePower(card, d, game) : 0;
      applyFx([effect.counter]);
      bindings.__b141Cwho = who;
      if (who) applyFx([{ kind: 'damage', amount: power, bind: '__b141Cwho', sourceName: effect.sourceName }]);
      return true;
    }
    case 'b141C-top-self-and-blocked': {
      const me = locateCardInGame(game, bindings.sourceId);
      if (!me || me.zone !== 'battlefield') { notes.push('This creature is no longer on the battlefield.'); return true; }
      const blocked = Object.values(game.combatState?.blocks || {}).flatMap(b => b?.assignments || []).filter(a => a.blockerId === me.card.instanceId).map(a => a.attackerId);
      const ids = [me.card.instanceId, ...new Set(blocked)].filter(id => locateCardInGame(game, id)?.zone === 'battlefield');
      const owners = new Set();
      for (const id of ids) { const c = locateCardInGame(game, id)?.card; if (c?.ownerId) owners.add(c.ownerId); moveCard(game, id, 'library', { position: 'top', onEvent: emit }); }
      for (const p of game.players || []) {
        if (!owners.has(p.playerId)) continue;
        const lib = p.deck.remainingLibrary;
        for (let i = lib.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [lib[i], lib[j]] = [lib[j], lib[i]]; }
        emit({ type: 'library-shuffled', playerId: p.playerId, controllerId: p.playerId });
      }
      notes.push(`${ids.length} creature${ids.length === 1 ? ' goes' : 's go'} on top of their owners' libraries, then those libraries are shuffled.`);
      return true;
    }
    case 'b141C-return-attached': {
      applyFx([effect.ret]);
      const eqId = bindings[effect.ret.bind], eq = eqId && locateCardInGame(game, eqId), me = locateCardInGame(game, bindings.sourceId);
      if (!eq || eq.zone !== 'battlefield') { notes.push('The Equipment did not return.'); return true; }
      if (!me || me.zone !== 'battlefield') { notes.push('This creature is gone, so the Equipment stays unattached.'); return true; }
      bindings.__b141Ceq = eqId;
      applyFx([{ kind: 'attach', equipmentBind: '__b141Ceq', creatureBind: 'sourceId' }]);
      return true;
    }
    case 'b141C-pump-event-colors': {
      const obj = (game.stack || []).find(x => x.id === bindings.eventStackId || (bindings.eventCard && x.card?.instanceId === bindings.eventCard));
      const n = (obj?.colorsSpent || []).length;
      if (!obj) { notes.push('That spell is no longer on the stack to read.'); return true; }
      if (!n) { notes.push('No colored mana was spent to cast that spell.'); return true; }
      applyFx([{ kind: 'pump-each', scope: 'you', filter: 'creature', expires: 'cleanup', power: effect.power * n, toughness: effect.toughness * n }]);
      return true;
    }
    case 'b141C-counters-low-toughness': {
      const n = Number(resolveAmount(game, controllerId, effect.amount, bindings)) || 0;
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const ids = (me?.deck?.battlefield || []).filter(c => (c.controllerId || controllerId) === controllerId && /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]) && effectiveToughness(c, definitionFor(game, c), game) < n).map(c => c.instanceId);
      for (const id of ids) { bindings.__b141Cone = id; applyFx([{ kind: 'counter', bind: '__b141Cone', counter: '+1/+1', amount: 1 }]); }
      notes.push(ids.length ? `${ids.length} creature${ids.length === 1 ? '' : 's'} get a +1/+1 counter.` : 'No creature has toughness less than that number.');
      return true;
    }
    default: return false;
  }
}
