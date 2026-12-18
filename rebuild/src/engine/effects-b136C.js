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
