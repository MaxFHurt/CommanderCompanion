// Phase 14 batch 34 (agent A): popular by-hand cards. All code here; effects.js has only hook lines.
//  - Crumble: "Destroy target artifact. It can't be regenerated. That artifact's controller gains life equal to its mana value."
//  - Support Mission: "Put a quest counter on this enchantment. Put a +1/+1 counter on that creature. If … five or more quest counters …, instead put two +1/+1 counters …"
//  - Skull Raid: "Target opponent discards two cards. If fewer than two cards were discarded this way, you draw cards equal to the difference."
//  - Thought Distortion: "Target opponent reveals their hand. Exile all noncreature, nonland cards from that player's hand and graveyard."
//  - Revelation of Power: "Target creature gets +2/+2 until end of turn. If it has a counter on it, it also gains flying and lifelink until end of turn."
//  - Morgue Burst: "Return target creature card from your graveyard to your hand. SELF deals damage to any target equal to the power of the card returned this way."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const cardType = d => String(d?.typeLine || '').split('—')[0];

export function wholeB144A(text, compileFn, sourceName = 'This card') {
  const s0 = norm(text);
  let m;
  if (!compileFn || !s0) return null;
  const short = String(sourceName || '').split(',')[0].trim();
  // The card's own name (or short name) read as "this spell" / "this permanent".
  const s = short && short.length > 2 ? s0.split(sourceName).join('this spell').split(short).join('this spell') : s0;

  // Crumble: "Destroy target artifact. It can't be regenerated. That artifact's controller gains life equal to its mana value."
  if ((m = s.match(/^destroy target (artifact|creature|enchantment|land|planeswalker)\. (it can't be regenerated\. )?that \1's controller (gains|loses) life equal to its (power|toughness|mana value)\.?$/i))) {
    const r = compileFn(`Destroy target ${m[1]}. ${m[2] || ''}Its controller ${m[3]} life equal to its ${m[4]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'remember-controller' || r.effects[1].kind !== 'destroy' || r.effects[2].kind !== 'life' || r.requirements.length !== 1) return null;
    return r;
  }

  // Support Mission: "Put a quest counter on this enchantment. Put a +1/+1 counter on that creature. If this enchantment has five or more quest counters on it, instead put two +1/+1 counters on that creature."
  if ((m = s.match(/^put an? ([a-z]+) counter on (this (?:enchantment|artifact|creature|permanent))\. put a \+1\/\+1 counter on that creature\. if \2 has (one|two|three|four|five|six|\d+) or more \1 counters on it, instead put (two|three) \+1\/\+1 counters on that creature\.?$/i))) {
    const min = NUM[m[3].toLowerCase()] ?? Number(m[3]), more = NUM[m[4].toLowerCase()];
    const a = compileFn(`Put a ${m[1]} counter on ${m[2]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'counter' || a.requirements.length || !(min >= 2) || !more) return null;
    return { effects: [a.effects[0], { kind: 'b144A-counters-instead', bind: 'thatCard', counter: m[1].toLowerCase(), min, amount: more }], requirements: [], unsupported: [], supported: true };
  }

  // Skull Raid: "Target opponent discards two cards. If fewer than two cards were discarded this way, you draw cards equal to the difference."
  if ((m = s.match(/^(target opponent discards (two|three) cards)\. if fewer than \2 cards were discarded this way, you draw cards equal to the difference\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'discard' || r.effects[0].amount !== NUM[m[2].toLowerCase()]) return null;
    return { effects: [...r.effects, { kind: 'b144A-draw-difference', n: r.effects[0].amount }], requirements: r.requirements, unsupported: [], supported: true };
  }

  // Thought Distortion: "Target opponent reveals their hand. Exile all noncreature, nonland cards from that player's hand and graveyard."
  if ((m = s.match(/^(?:this spell can't be countered\. )?target opponent reveals their hand\. exile all ((?:non[a-z]+(?:, | and |, and )?)+) cards from that player's hand and graveyard\.?$/i))) {
    const types = [...m[1].matchAll(/non([a-z]+)/gi)].map(x => x[1].toLowerCase());
    if (!types.length || types.some(t => !['creature', 'land', 'artifact', 'enchantment', 'instant', 'sorcery', 'planeswalker'].includes(t))) return null;
    const r = compileFn('Target opponent reveals their hand.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'reveal-hand' || r.requirements.length !== 1 || r.requirements[0].kind !== 'player') return null;
    return { effects: [...r.effects, { kind: 'b144A-exile-nontypes', playerBind: r.effects[0].playerBind, zones: ['hand', 'graveyard'], notTypes: types }], requirements: r.requirements, unsupported: [], supported: true };
  }

  // Revelation of Power: "Target creature gets +2/+2 until end of turn. If it has a counter on it, it also gains flying and lifelink until end of turn."
  if ((m = s.match(/^(target creature gets [+-]\d+\/[+-]\d+ until end of turn)\. if it has a counter on it, it also gains ((?:flying|lifelink|vigilance|trample|haste|reach|menace|deathtouch|first strike|indestructible)(?: and (?:flying|lifelink|vigilance|trample|haste|reach|menace|deathtouch|first strike|indestructible))?) until end of turn\.?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName }), b = compileFn(`Target creature gains ${m[2]} until end of turn.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'pump' || a.requirements.length !== 1 || !b.effects.length || b.effects.some(e => e.kind !== 'grant-keyword') || b.requirements.length !== 1) return null;
    const bind = a.effects[0].bind;
    return { effects: [a.effects[0], { kind: 'b144A-if-counter', bind, then: b.effects.map(e => ({ ...e, bind })) }], requirements: a.requirements, unsupported: [], supported: true };
  }

  // Morgue Burst: "Return target creature card from your graveyard to your hand. SELF deals damage to any target equal to the power of the card returned this way."
  if ((m = s.match(/^(return target creature card from your graveyard to your hand)\. this spell deals damage to (any target) equal to the power of the card returned this way\.?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName }), b = compileFn(`This spell deals 1 damage to ${m[2]}.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'return-from-graveyard' || a.requirements.length !== 1 || b.effects.length !== 1 || b.effects[0].kind !== 'damage' || b.requirements.length !== 1) return null;
    return { effects: [a.effects[0], { ...b.effects[0], amount: { kind: 'binding', bind: '__lastPower' } }], requirements: [...a.requirements, ...b.requirements], unsupported: [], supported: true };
  }

  return null;
}

/** Apply. Returns true when it handled the effect. applyFx(effects) runs ordinary effects with the same bindings. */
export function applyB144A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b144A-counters-instead': {
      // the "instead" count is read after this resolution's own counter was added to the source
      const src = locateCardInGame(game, bindings.sourceId);
      const n = Number(src?.card?.counters?.[effect.counter] || 0);
      const amount = n >= effect.min ? effect.amount : 1;
      const hit = locateCardInGame(game, bindings[effect.bind] || bindings.eventCard);
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      notes.push(...applyFx([{ kind: 'counter', bind: effect.bind, counter: '+1/+1', amount }]));
      return true;
    }
    case 'b144A-draw-difference': {
      const n = (bindings.__log || []).filter(e => e.type === 'discard').length;
      const diff = Math.max(0, effect.n - n);
      if (diff > 0) notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: diff }]));
      else notes.push('Enough cards were discarded, so nothing is drawn.');
      return true;
    }
    case 'b144A-exile-nontypes': {
      const pid = bindings[effect.playerBind];
      const p = (game.players || []).find(q => q.playerId === pid);
      if (!p) { notes.push('No player was chosen.'); return true; }
      const ids = [];
      for (const z of effect.zones) for (const c of p.deck?.[z] || []) {
        const t = cardType(definitionFor(game, c));
        if (!effect.notTypes.some(x => new RegExp(`\\b${x}\\b`, 'i').test(t))) ids.push(c.instanceId);
      }
      for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
      notes.push(`${ids.length} card${ids.length === 1 ? ' is' : 's are'} exiled from ${p.displayName}'s hand and graveyard.`);
      return true;
    }
    case 'b144A-if-counter': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      if (!Object.values(hit.card.counters || {}).some(v => Number(v) > 0)) { notes.push('It has no counter on it.'); return true; }
      notes.push(...applyFx(effect.then));
      return true;
    }
    default: return false;
  }
}
