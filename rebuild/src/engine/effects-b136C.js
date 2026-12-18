// Phase 14 batch 26 (agent C): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "Proliferate, then proliferate again." (Roalesk, Apex Hybrid): two proliferate choices, one after the other.
//  - "you may have enchanted creature fight target creature an opponent controls" (Cartouche of Strength): the target is optional (the "may").
//  - "Exile those creatures at the beginning of your next upkeep." (Rally the Ancestors): a delayed exile of what the spell just moved.
//  - Bretagard Stronghold: "Put a +1/+1 counter on each of up to two target creatures you control. They gain vigilance and lifelink …".
//  - Expel from Orazca: "… If you have the city's blessing, you may put that permanent on top of its owner's library instead."
//  - The Fifth Doctor: "put a +1/+1 counter on each creature you control that didn't attack or enter this turn. Untap those creatures."
//  - Safana: "If you have the initiative, create a Treasure token. Create three of those tokens instead if you've completed a dungeon."
//  - Jyoti: "Land creatures you control get +X/+X until end of turn, where X is Jyoti's power."
//  - Kadena's Silencer: "counter all abilities your opponents control".
//  - Foul-Tongue Shriek / Psychic Spiral: "that much" / "that many" after a count made by an earlier sentence.
//  - Arcbound Overseer, Bounding Felidar, Besmirch, Manabond.
//  - Gather the Townsfolk, Anoint with Affliction, Greasefang.
//  - Shaile (entered-this-turn counters), Political Triumph, Wisecrack, Back for More.
//  - Avengers Assemble!: "if you attacked with a Hero this turn or a Hero entered the battlefield under your control this turn" (attackers are tallied per turn from the 'attacks' event).
//  - Tivash: "if you gained life this turn, you may pay X life, where X is the amount of life you gained this turn. If you do, create an X/X … token with flying."
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { lifeGainedB116A } from './effects-b116A.js';
import { parseDescB113, fitsTypeLineB113 } from './effects-b113.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isCreature = d => /\bCreature\b/.test(String(d?.typeLine || '').split('—')[0]);
const shortName = n => String(n || '').split(/[, ]/)[0];
const nameIs = (n, sourceName) => !!n && (n === sourceName || n === shortName(sourceName) || /^(?:this creature|this permanent)$/i.test(n));

export const QUICK_B136C = /^(?:counter all abilities your opponents control$|you may have (?:enchanted|equipped) creature fight |(?:exile|sacrifice) (?:it|them|those creatures|those tokens|that creature|those cards) at the beginning of your next upkeep$|(?:land|[a-z]+) creatures you control get \+X\/\+X until end of turn, where X is .+'s power$)/i;

export function compileB136C(c, compileFn, sourceName = 'This card', reqCount = 0) {
  const t = clean(c);
  let m;
  // Kadena's Silencer: every activated and triggered ability an opponent controls on the stack (not spells)
  if (/^counter all abilities your opponents control$/i.test(t)) return { effects: [{ kind: 'b136C-counter-opp-abilities' }], requirements: [] };
  // Cartouche of Strength: "you may" is the (optional) target: no target chosen, no fight.
  if (compileFn && (m = t.match(/^you may have (enchanted|equipped) creature fight (target creature (?:you don'?t control|an opponent controls))$/i))) {
    const r = compileFn(`Destroy ${m[2]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const q = { ...r.requirements[0], optional: true };
    return { effects: [{ kind: 'b135A-fight-attached', bind: q.bind, optionalTarget: true }], requirements: [q] };
  }
  // Rally the Ancestors
  if ((m = t.match(/^(exile|sacrifice) (it|them|those creatures|those tokens|that creature|those cards) at the beginning of your next upkeep$/i)))
    return { effects: [{ kind: 'delay', when: { event: 'upkeep', whose: 'owner' }, effects: [{ kind: m[1].toLowerCase() === 'exile' ? 'exile-ids' : 'sacrifice-ids', fromBind: '__recent' }], requirements: [] }], requirements: [] };
  // Jyoti, Moag Ancient
  if (compileFn && (m = t.match(/^(land|[a-z]+) creatures you control get \+X\/\+X until end of turn, where X is (.+?)'s power$/i)) && nameIs(m[2], sourceName)) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)} creatures you control get +1/+1 until end of turn.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump-each' || r.requirements.length) return null;
    return { effects: [{ kind: 'set-x', amount: { kind: 'source-power' } }, { ...r.effects[0], power: 'X', toughness: 'X' }], requirements: [] };
  }
  return null;
}

/** Whole-text readers (several sentences). Returns a compile result or null. */
export function wholeB136C(text, compileFn, opts = {}) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '');
  const sourceName = opts.sourceName || 'This card';
  let m;
  // Roalesk, Apex Hybrid: two proliferate choices in turn
  if (/^proliferate, then proliferate again\.?$/i.test(s)) {
    const label = 'Choose permanents and/or players with counters';
    return { supported: true, unsupported: [], effects: [{ kind: 'proliferate', bind: 'proliferate0' }, { kind: 'proliferate', bind: 'proliferate1' }], requirements: [{ kind: 'proliferate', bind: 'proliferate0', label }, { kind: 'proliferate', bind: 'proliferate1', label }] };
  }
  // Bretagard Stronghold
  if (compileFn && (m = s.match(/^(Put a \+1\/\+1 counter on each of up to (?:two|three) target creatures you control\.) They gain ((?:[a-z]+(?:, | and )?)+) until end of turn\.?(?: Activate only as a sorcery\.?)?$/i))) {
    const r = compileFn(m[1], opts), kws = m[2].split(/, | and /).filter(Boolean).map(x => x.toLowerCase());
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target' || !kws.length || !kws.every(k => /^(?:vigilance|lifelink|haste|trample|flying|deathtouch|first strike|reach|menace|indestructible)$/.test(k))) return null;
    const bind = r.requirements[0].bind;
    return { supported: true, unsupported: [], requirements: r.requirements, effects: [...r.effects, { kind: 'b101-each-bound', bind, effects: kws.map(k => ({ kind: 'grant-keyword', bind: '__each', keyword: k, enabled: true, expires: 'cleanup' })) }] };
  }
  // Expel from Orazca: the bounce, or (with the city's blessing, if the player wishes) the top of the library instead.
  if (compileFn && (m = s.match(/^Return (target nonland permanent) to its owner's hand\. If you have the city's blessing, you may put that permanent on top of its owner's library instead\.?$/i))) {
    const r = compileFn(`Return ${m[1]} to its owner's hand.`, opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'bounce' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const bind = r.requirements[0].bind, yn = `orazca${r.requirements.length}`;
    return { supported: true, unsupported: [], requirements: [...r.requirements, { kind: 'yes-no', bind: yn, label: "Put it on top of its owner's library instead? (only with the city's blessing)" }], effects: [{ kind: 'b136C-blessing-top', bind, yn }] };
  }
  // The Fifth Doctor
  if (/^put a \+1\/\+1 counter on each creature you control that didn'?t attack or enter this turn\. Untap those creatures\.?$/i.test(s))
    return { supported: true, unsupported: [], requirements: [], effects: [{ kind: 'b136C-doctor' }] };
  // Safana: the initiative gates both readings (three Treasures instead of one with a completed dungeon)
  if (compileFn && /^(?:If you have the initiative, )?create a Treasure token\. Create three of those tokens instead if you'?ve completed a dungeon\.?$/i.test(s)) {
    const r = compileFn("Create a Treasure token. If you've completed a dungeon, create three Treasure tokens instead.", opts);
    if (!ok(r) || r.requirements.length || r.effects.length !== 4 || r.effects.filter(e => e.kind === 'create-token').length !== 2) return null;
    const gate = /^If you have the initiative/i.test(s) ? [{ kind: 'condition', test: 'b113-designation', what: 'initiative', iv: true, skip: r.effects.length }] : [];
    return { supported: true, unsupported: [], requirements: [], effects: [...gate, ...r.effects] };
  }
  // Treasure Keeper: reveal until a nonland card with mana value N or less; cast it free (or not); every revealed card not cast goes to the bottom, random order
  if ((m = s.match(/^Reveal cards from the top of your library until you reveal a nonland card with mana value (\d+) or less\. You may cast that card without paying its mana cost\. Put all revealed cards not cast this way on the bottom of your library in a random order\.?$/i)))
    return { supported: true, unsupported: [], requirements: [{ kind: 'exile-until-cast', bind: 'revealCast0', maxMv: null, findMaxMv: Number(m[1]) }], effects: [{ kind: 'b136C-reveal-cast', bind: 'revealCast0' }] };
  // Foul-Tongue Shriek: "that much" is the life just lost, which is the number of attackers
  if (compileFn && /^Target opponent loses 1 life for each attacking creature you control\. You gain that much life\.?$/i.test(s)) {
    const r = compileFn('Target opponent loses 1 life for each attacking creature you control. You gain 1 life for each attacking creature you control.', opts);
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'player' || r.effects.filter(e => e.kind === 'life').length !== 2 || r.effects.some(e => !['set-x', 'life'].includes(e.kind))) return null;
    return r;
  }
  // Psychic Spiral: shuffle the graveyard into the library, then the target player mills that many cards
  if (compileFn && /^Shuffle all cards from your graveyard into your library\. Target player mills that many cards\.?$/i.test(s)) {
    const r = compileFn('Target player mills one card.', opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'mill' || r.requirements.length !== 1) return null;
    return { supported: true, unsupported: [], requirements: r.requirements, effects: [{ kind: 'b136C-count-gy' }, { kind: 'b114-gy-move', words: '', to: 'library' }, { ...r.effects[0], amount: { kind: 'binding', bind: '__b136n' } }] };
  }
  // Arcbound Overseer: "each creature you control with modular" is the keyword filter ("with flying")
  if (compileFn && (m = s.match(/^Put a \+1\/\+1 counter on each creature you control with (modular)\.?$/i))) {
    const r = compileFn('Put a +1/+1 counter on each creature you control with flying.', opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter-each' || !/kw:flying$/.test(r.effects[0].filter)) return null;
    return { ...r, effects: [{ ...r.effects[0], filter: r.effects[0].filter.replace(/kw:flying$/, 'kw:modular') }] };
  }
  // Bounding Felidar: a counter on each other creature you control, then one life for each of them
  if (/^Put a \+1\/\+1 counter on each other creature you control\. You gain 1 life for each of those creatures\.?$/i.test(s))
    return { supported: true, unsupported: [], requirements: [], effects: [{ kind: 'b136C-counters-life' }] };
  // Besmirch
  if (compileFn && /^Until end of turn, gain control of target creature and it gains haste\. Untap and goad that creature\.?$/i.test(s)) {
    const r = compileFn('Gain control of target creature until end of turn. It gains haste until end of turn. Untap that creature. Goad that creature.', opts);
    if (!ok(r) || r.requirements.length !== 1 || r.effects.map(e => e.kind).join() !== 'gain-control,grant-keyword,untap,goad' || r.effects.some(e => e.bind !== r.requirements[0].bind)) return null;
    return r;
  }
  // Manabond: reveal the hand, every land card onto the battlefield, then (if you did) discard what is left
  if (/^(?:you may )?reveal your hand and put all land cards from it onto the battlefield\. If you do, discard your hand\.?$/i.test(s)) {
    const optional = /^you may/i.test(s), bind = 'manabond0';
    return { supported: true, unsupported: [], requirements: optional ? [{ kind: 'yes-no', bind, label: 'Reveal your hand, put all land cards from it onto the battlefield, then discard your hand?' }] : [], effects: [...(optional ? [{ kind: 'condition', test: 'chosen', bind, skip: 1 }] : []), { kind: 'b136C-manabond' }] };
  }
  // Gather the Townsfolk: "Fateful hour — If you have 5 or less life, create five of those tokens instead."
  if (compileFn && (m = s.match(/^Create (a|an|one|two|three|four|five|six) ([^.]+? tokens?)\.\s*Fateful hour — If you have (\d+) or less life, create (one|two|three|four|five|six|seven|eight) of those tokens instead\.?$/i))) {
    const r = compileFn(`Create ${m[1]} ${m[2]}. If you have ${m[3]} or less life, create ${m[4]} ${m[2].replace(/tokens?$/i, 'tokens')} instead.`, opts);
    if (!ok(r) || r.requirements.length || r.effects.filter(e => e.kind === 'create-token').length !== 2 || r.effects.length !== 4) return null;
    return r;
  }
  // Anoint with Affliction: exile if mana value 3 or less; with corrupted (three or more poison counters on its controller) exile regardless
  if (compileFn && /^Exile target creature if it has mana value 3 or less\.\s+Corrupted — Exile that creature instead if its controller has three or more poison counters\.?$/i.test(s)) {
    const r = compileFn('Exile target creature.', opts);
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { supported: true, unsupported: [], requirements: r.requirements, effects: [{ kind: 'b136C-anoint', bind: r.requirements[0].bind, inner: r.effects[0] }] };
  }
  // Greasefang, Okiba Boss: back to hand at the beginning of your next end step (this turn's)
  if (compileFn && /^Return target Vehicle card from your graveyard to the battlefield\. It gains haste\. Return it to its owner's hand at the beginning of your next end step\.?$/i.test(s)) {
    const r = compileFn('Return target Vehicle card from your graveyard to the battlefield. It gains haste.', opts);
    if (!ok(r) || r.requirements.length !== 1 || r.effects.length !== 2 || r.effects[0].kind !== 'return-from-graveyard') return null;
    return { ...r, effects: [...r.effects, { kind: 'delay', when: { event: 'end-step', whose: 'owner', sameTurn: true }, effects: [{ kind: 'bounce-ids', fromBind: '__recent' }], requirements: [] }] };
  }
  // Shaile, Dean of Radiance: every creature that entered under your control this turn
  if (/^Put a \+1\/\+1 counter on each creature that entered the battlefield under your control this turn\.?$/i.test(s))
    return { supported: true, unsupported: [], requirements: [], effects: [{ kind: 'b136C-entered-counters' }] };
  // Political Triumph: the fourth plan counter
  if (/^Sacrifice it, draw a card, and put a \+1\/\+1 counter on each creature you control\.?$/i.test(s))
    return { supported: true, unsupported: [], requirements: [], effects: [{ kind: 'sacrifice', bind: 'sourceId' }, { kind: 'draw', scope: 'you', amount: 1 }, { kind: 'counter-each', scope: 'you', filter: 'creature', counter: '+1/+1', amount: 1 }] };
  // Wisecrack
  if (compileFn && /^Target creature deals damage equal to its power to itself\. If that creature is attacking, (?:Wisecrack|this spell) deals 2 damage to that creature's controller\.?$/i.test(s)) {
    const r = compileFn('Destroy target creature.', opts);
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { supported: true, unsupported: [], requirements: r.requirements, effects: [{ kind: 'b136C-wisecrack', bind: r.requirements[0].bind }] };
  }
  // Back for More: "When you do" (a creature came back) it fights up to one target creature you don't control
  if (compileFn && /^Return target creature card from your graveyard to the battlefield\. When you do, it fights up to one target creature you don'?t control\.?$/i.test(s)) {
    const a = compileFn('Return target creature card from your graveyard to the battlefield.', opts), b = compileFn("Destroy up to one target creature you don't control.", opts);
    if (!ok(a) || !ok(b) || a.requirements.length !== 1 || b.requirements.length !== 1 || a.effects[0].kind !== 'return-from-graveyard' || b.requirements[0].kind !== 'target' || !b.requirements[0].optional) return null;
    return { supported: true, unsupported: [], requirements: [a.requirements[0], { ...b.requirements[0], bind: 'backFight0' }], effects: [...a.effects, { kind: 'b136C-fight-returned', returnBind: a.requirements[0].bind, bind: 'backFight0' }] };
  }
  // Tivash, Gloom Summoner
  if (compileFn && (m = s.match(/^(?:If you gained life this turn, )?you may pay X life, where X is the amount of life you gained this turn\. If you do, create an X\/X ([a-z ,]+?) (creature token(?: with [a-z ]+)?)\.?$/i))) {
    const r = compileFn(`Create a 1/1 ${m[1]} ${m[2]}.`, opts);
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || Number(r.effects[0].amount) !== 1) return null;
    return { supported: true, unsupported: [], requirements: [{ kind: 'yes-no', bind: 'tivashPay', label: 'Pay life equal to the life you gained this turn to make a token that size?' }], effects: [{ kind: 'condition', test: 'chosen', bind: 'tivashPay', skip: 1 }, { kind: 'b136C-pay-x-token', token: r.effects[0] }] };
  }
  return null;
}

/** Applies a b136C-* effect. Returns true if handled. */
export function applyB136C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b136C-blessing-top': {
      const hit = bindings[effect.bind] ? locateCardInGame(game, bindings[effect.bind]) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The permanent is no longer on the battlefield.'); return true; }
      // Ascend: the spell gives the blessing as it resolves if you control ten or more permanents.
      const perms = (me?.deck?.battlefield || []).length;
      const blessing = !!me?.citysBlessing || perms >= 10;
      if (bindings[effect.yn] && blessing) notes.push(...applyFx([{ kind: 'to-library', bind: effect.bind, position: 'top' }]));
      else notes.push(...applyFx([{ kind: 'bounce', bind: effect.bind }]));
      return true;
    }
    case 'b136C-counter-opp-abilities': {
      const resolving = bindings.stackId || null;
      const keep = [];
      let n = 0;
      for (const obj of game.stack || []) {
        if (obj.id !== resolving && ['ability', 'trigger'].includes(obj.kind) && obj.controllerId && obj.controllerId !== controllerId) { n++; notes.push(`${obj.label || 'An ability'} is countered.`); }
        else keep.push(obj);
      }
      game.stack.splice(0, game.stack.length, ...keep);
      if (!n) notes.push('No opposing abilities are on the stack.');
      return true;
    }
    case 'b136C-reveal-cast': {
      const r = bindings[effect.bind] || {};
      const lib = me?.deck?.remainingLibrary || [];
      const at = r.hit ? lib.findIndex(c => c.instanceId === r.hit) : -1;
      const revealed = at >= 0 ? lib.slice(0, at + 1) : lib.slice();
      const casting = at >= 0 && r.cast ? lib[at] : null;
      const rest = revealed.filter(c => c !== casting);
      if (casting) moveCard(game, casting.instanceId, 'exile', { onEvent: emit });
      for (const c of rest) { const k = lib.indexOf(c); if (k >= 0) lib.splice(k, 1); }
      for (let j = rest.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [rest[j], rest[k]] = [rest[k], rest[j]]; }
      lib.push(...rest);
      for (const c of rest) c.zone = 'library';
      if (casting) { game.flow = game.flow || {}; game.flow.freeCast = { playerId: controllerId, instanceId: casting.instanceId }; }
      notes.push(`${me?.displayName || 'You'} reveal${revealed.length === 1 ? 's' : ''} ${revealed.length} card${revealed.length === 1 ? '' : 's'}${casting ? ` and cast${''} ${definitionFor(game, casting)?.name || 'the card'} for free` : ''}; the rest go to the bottom of the library.`);
      return true;
    }
    case 'b136C-manabond': {
      for (const c of (me?.deck?.hand || []).slice()) {
        if (/\bLand\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) moveCard(game, c.instanceId, 'battlefield', { controllerId, onEvent: emit });
      }
      notes.push(...applyFx([{ kind: 'discard-hand', scope: 'you' }]));
      return true;
    }
    case 'b136C-counters-life': {
      const ids = (me?.deck?.battlefield || []).filter(c => c.instanceId !== bindings.sourceId && (c.controllerId || controllerId) === controllerId && isCreature(definitionFor(game, c))).map(c => c.instanceId);
      for (const id of ids) notes.push(...applyFx([{ kind: 'counter', targetId: id, counter: '+1/+1', amount: 1 }]));
      if (ids.length) notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: ids.length, deltaSign: 1 }]));
      return true;
    }
    case 'b136C-anoint': {
      const hit = bindings[effect.bind] ? locateCardInGame(game, bindings[effect.bind]) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield.'); return true; }
      const d = definitionFor(game, hit.card), mv = Number(d?.manaValue ?? d?.cmc ?? 0);
      const owner = (game.players || []).find(p => p.playerId === (hit.card.controllerId || hit.player?.playerId));
      if (mv <= 3 || Number(owner?.poison || 0) >= 3) notes.push(...applyFx([effect.inner]));
      else notes.push(`${d?.name || 'The creature'} has mana value ${mv} and its controller has fewer than three poison counters, so nothing happens.`);
      return true;
    }
    case 'b136C-entered-counters': {
      const turn = Number(game.turnNumber || 0);
      const ids = (me?.deck?.battlefield || []).filter(c => Number(c.enteredTurn) === turn && (c.controllerId || controllerId) === controllerId && isCreature(definitionFor(game, c))).map(c => c.instanceId);
      for (const id of ids) notes.push(...applyFx([{ kind: 'counter', targetId: id, counter: '+1/+1', amount: 1 }]));
      if (!ids.length) notes.push('No creature entered this turn.');
      return true;
    }
    case 'b136C-wisecrack': {
      const id = bindings[effect.bind], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield.'); return true; }
      const owner = hit.card.controllerId || hit.player?.playerId;
      notes.push(...applyFx([{ kind: 'damage-from-selected-creature', sourceId: id, targetId: id }]));
      const after = locateCardInGame(game, id);
      if (after && after.zone === 'battlefield' && (game.combatState?.attackers || []).some(a => a.instanceId === id) && owner)
        notes.push(...applyFx([{ kind: 'damage', amount: 2, playerId: owner, sourceName: bindings.sourceName || 'Wisecrack' }]));
      return true;
    }
    case 'b136C-fight-returned': {
      const id = bindings[effect.returnBind], b = bindings[effect.bind];
      const a = id ? locateCardInGame(game, id) : null, hb = b ? locateCardInGame(game, b) : null;
      if (!a || a.zone !== 'battlefield') { notes.push('Nothing came back, so there is no fight.'); bindings.__notDone = true; return true; }
      if (!hb || hb.zone !== 'battlefield') { notes.push('No creature was chosen to fight.'); return true; }
      notes.push(...applyFx([{ kind: 'fight', sourceId: id, targetId: b }]));
      return true;
    }
    case 'b136C-count-gy': { bindings.__b136n = (me?.deck?.graveyard || []).length; return true; }
    case 'b136C-doctor': {
      const turn = Number(game.turnNumber || 0), done = [];
      for (const c of (me?.deck?.battlefield || []).slice()) {
        if ((c.controllerId || controllerId) !== controllerId || !isCreature(definitionFor(game, c))) continue;
        if (Number(c.attackedTurn) === turn || Number(c.enteredTurn) === turn) continue;
        done.push(c.instanceId);
      }
      for (const id of done) {
        notes.push(...applyFx([{ kind: 'counter', targetId: id, counter: '+1/+1', amount: 1 }]));
        const hit = locateCardInGame(game, id);
        if (hit && hit.zone === 'battlefield' && hit.card.tapped) { hit.card.tapped = false; notes.push(`${definitionFor(game, hit.card)?.name || 'A creature'} untaps.`); }
      }
      if (!done.length) notes.push('No creature qualifies.');
      return true;
    }
    case 'b136C-pay-x-token': {
      const x = lifeGainedB116A(game, controllerId);
      if (!me || x <= 0 || Number(me.life) < x) { bindings.__notDone = true; notes.push(x > 0 ? 'Not enough life to pay.' : 'No life was gained this turn.'); return true; }
      bindings.__notDone = false;
      notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: x, deltaSign: -1 }]));
      notes.push(...applyFx([{ ...effect.token, power: x, toughness: x }]));
      return true;
    }
    default: return false;
  }
}

/** Tally of the creatures that attacked this turn (called from triggers.js for every event): game.b136C = { turn, attackers: [{ controllerId, typeLine, token }] } */
export function tallyB136C(game, event) {
  if (event?.type !== 'attacks' || !event.sourceId) return;
  const turn = Number(game.turnNumber || 0);
  if (game.b136C?.turn !== turn) game.b136C = { turn, attackers: [] };
  const hit = locateCardInGame(game, event.sourceId), d = hit ? definitionFor(game, hit.card) : null;
  game.b136C.attackers.push({ id: event.sourceId, controllerId: event.controllerId || hit?.card?.controllerId || null, typeLine: String(d?.typeLine || ''), token: !!hit?.card?.token });
}

/** "you attacked with a Hero this turn [or a Hero entered the battlefield under your control this turn]" */
export function parseConditionB136C(t0) {
  const t = String(t0 || '').trim().replace(/\.$/, '').replace(/^if /i, '');
  const m = t.match(/^you attacked with (?:a|an) (.+?) this turn(?: or (?:a|an) (.+?) entered the battlefield under your control this turn)?$/i);
  if (!m) return null;
  const a = parseDescB113(m[1]), b = m[2] ? parseDescB113(m[2]) : null;
  if (!a || (m[2] && !b)) return null;
  return { test: 'b136C-attacked', alts: a, enteredAlts: b, iv: true };
}
export function conditionHoldsB136C(game, controllerId, effect, bindings) {
  if (effect.test !== 'b136C-attacked') return undefined;
  const turn = Number(game.turnNumber || 0);
  if ((game.b136C?.turn === turn ? game.b136C.attackers : []).some(r => r.controllerId === controllerId && fitsTypeLineB113(r.typeLine, r.token, effect.alts))) return true;
  if (!effect.enteredAlts) return false;
  const T = game.turnTally?.turn === turn ? game.turnTally : null;
  return !!T && (T.entered || []).some(r => r.controllerId === controllerId && fitsTypeLineB113(r.typeLine, r.token, effect.enteredAlts));
}
