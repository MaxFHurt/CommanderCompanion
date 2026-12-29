// Phase 14 batch 22 (agent A): popular by-hand cards, in EDHREC order. All code here; effects.js has only hook lines.
//  - Cosmic Hunger: "Target creature you control deals damage equal to its power to another target creature, planeswalker, or battle."
//  - Batwing Brume: "Prevent all combat damage that would be dealt this turn if {W} was spent to cast this spell."
//  - Iron Apprentice: "if it had counters on it, put those counters on target creature you control" (the counters it died with).
//  - Mechanist: "Until end of turn, target artifact token you control becomes a 3/1 Construct artifact creature with flying."
//  - Tangletrove Kelp, Vihaan: "other Clues / Treasures you control become 6/6 Plant creatures in addition to their other types until end of turn."
//  - See the Truth, Accumulate Wisdom: "Put each of those cards into your hand instead if <condition>" after a look-at-the-top pick.
//  - Day of Black Sun: "Each creature with mana value X or less loses all abilities until end of turn. Destroy those creatures."
//  - Storm of Souls: "Each of them is a 1/1 Spirit with flying in addition to its other types." after a mass return.
//  - Shelinda: "Put a +1/+1 counter on that creature if its power is less than SELF's power. Otherwise, put a +1/+1 counter on SELF."
//  - Elven Farsight: "you may reveal the top card of your library. If a creature card is revealed this way, draw a card."
import { uncounterableB186C } from './effects-b186C.js';   // b186C
import { locateCardInGame, definitionFor, resolveAmount, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { cardFitsWords } from './effects-catalog.js';
import { compileB110Sequence } from './effects-b110.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const plain = (effects, requirements = []) => ({ effects, requirements, unsupported: [] });
const KNOWN = new Map((CREATURE_TYPES || []).map(x => [String(x).toLowerCase(), String(x)]));
const alive = game => (game.players || []).filter(p => !p.eliminated);
const typeLineOf = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const ARTIFACT_KINDS = /^(?:clues?|treasures?|foods?|bloods?|golds?|maps?|powerstones?|incubators?)$/i;

export const QUICK_B132A = /^(?:target creature you control deals damage equal to (?:its power|twice its power) to (?:another )?target creature(?:,| or) planeswalker(?:, or battle)?(?: you don'?t control)?\.?$|prevent all combat damage that would be dealt this turn if \{[WUBRG]\} was spent to cast this spell\.?$|if it had counters on it, put those counters on target creature you control\.?$|(?:until end of turn, )?target (?:artifact )?token you control becomes |(?:have )?(?:other )?(?:clues?|treasures?|foods?|bloods?|golds?|maps?) you control become |that player gets an additional poison counter\.?$|each creature target opponent controls loses all abilities, becomes an? )/i;

/** One sentence. */
export function compileB132A(c, reqCount0 = 0, sourceName = 'This card', compileFn) {
  const t = clean(c);
  let m;
  // Cosmic Hunger, Animist's Might: the second target may also be a planeswalker (or a battle); the damage code already takes loyalty / defense off those.
  if (!reqCount0 && compileFn && (m = t.match(/^target creature you control deals damage equal to (its power|twice its power) to (another )?target (creature, planeswalker, or battle|creature or planeswalker)( you don'?t control)?$/i)) && (!!m[2] !== !!m[4])) {
    const r = compileFn(`Target creature you control deals damage equal to ${m[1].toLowerCase()} to ${m[2] ? 'another target creature' : "target creature you don't control"}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage-from-selected-creature' || r.requirements.length !== 2) return null;
    const [a, b] = r.requirements;
    if (a.scope !== 'target creature you control' || b.scope !== (m[2] ? 'target creature' : "target creature you don't control") || b.excludeBind !== a.bind) return null;
    const scope = `target ${m[3].toLowerCase()}${m[4] ? " you don't control" : ''}`;
    return plain(r.effects, [a, { ...b, scope, label: m[2] ? `another ${scope}` : scope }]);
  }
  // Batwing Brume: the colour spent on the spell decides whether combat damage is prevented.
  if (!reqCount0 && (m = t.match(/^prevent all combat damage that would be dealt this turn if (\{[WUBRG]\}) was spent to cast this spell$/i))) {
    return plain([{ kind: 'condition', test: 'b49-color-spent', color: m[1][1].toUpperCase(), skip: 1 }, { kind: 'prevent-combat', scope: 'all' }]);
  }
  // Necrogen Rotpriest: "that player gets an additional poison counter" is one more poison counter (the toxic ones come from the keyword).
  if (compileFn && (m = t.match(/^(that) player gets an additional poison counter$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} player gets a poison counter.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'player-counter' || r.effects[0].counter !== 'poison') return null;
    return plain(r.effects, r.requirements);
  }
  // Curious Colossus: every creature the chosen opponent controls loses its abilities, is also a Coward, and has base power and toughness 1/1 (no end).
  if (!reqCount0 && (m = t.match(/^each creature target opponent controls loses all abilities, becomes an? ([A-Z][a-z]+) in addition to its other types, and has base power and toughness (\d+)\/(\d+)$/i)) && KNOWN.has(m[1].toLowerCase())) {
    return plain([{ kind: 'b132A-opp-creatures-become', bind: 'player0', subtype: KNOWN.get(m[1].toLowerCase()), power: m[2], toughness: m[3] }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }]);
  }
  // Iron Apprentice: the counters the creature had as it died go onto the chosen creature (last known information).
  if (compileFn && /^if it had counters on it, put those counters on target creature you control$/i.test(t)) {
    const r = compileFn('Put a +1/+1 counter on target creature you control.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.requirements.length !== 1) return null;
    return plain([{ kind: 'b132A-move-event-counters', bind: r.effects[0].bind }], r.requirements);
  }
  // The Mechanist: a target artifact token (the older reader knows only "target artifact you control").
  if (!reqCount0 && compileFn && (m = t.match(/^(?:until end of turn, )?target (artifact )?token you control becomes (.+?)(?: until end of turn)?$/i)) && (/^until end of turn, /i.test(t) || / until end of turn$/i.test(t))) {
    const r = compileFn(`Target ${m[1] ? 'artifact' : 'permanent'} you control becomes ${m[2]} until end of turn.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'animate' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const scope = `target ${m[1] ? 'artifact ' : ''}token you control`;
    return plain(r.effects, [{ ...r.requirements[0], scope, label: scope }]);
  }
  // Tangletrove Kelp, Vihaan: every Clue / Treasure you control (the other ones, for the Kelp that is one itself) becomes a creature until end of turn.
  if (!reqCount0 && (m = t.match(/^(?:have )?(other )?(clues?|treasures?|foods?|bloods?|golds?|maps?) you control become (?:an? )?(\d+)\/(\d+) ([A-Za-z ]+?) creatures? in addition to their other types until end of turn$/i))) {
    const kind = m[2].replace(/s$/i, ''), cap = kind[0].toUpperCase() + kind.slice(1).toLowerCase();
    const words = m[5].split(/\s+/).filter(Boolean), subtypes = [], addTypes = ['Creature'];
    for (const w of words) {
      if (/^artifact$/i.test(w)) { if (!addTypes.includes('Artifact')) addTypes.push('Artifact'); continue; }
      const key = String(w).toLowerCase();
      if (!/^[A-Z]/.test(w) || !KNOWN.has(key)) return null;
      subtypes.push(KNOWN.get(key));
    }
    return plain([{ kind: 'b132A-animate-kind', subtype: cap, others: !!m[1], power: m[3], toughness: m[4], addTypes, subtypes }]);
  }
  return null;
}

/** Two or three sentences in a row (parts = what is compiled so far). */
export function compileSeqB132A(clauses, i, parts = [], sourceName = 'This card', compileFn) {
  const a = clean(clauses[i]), b = clean(clauses[i + 1] || '');
  let m, m2;
  // See the Truth / Accumulate Wisdom: after "Put one of those cards into your hand and the rest on the bottom …" a condition takes all of them.
  if ((m = a.match(/^(?:if (.+?), put each of those cards into your hand instead|put each of those cards into your hand instead if (.+))$/i))) {
    const condText = m[1] || m[2];
    const part = [...parts].reverse().find(p => (p.effects || []).some(e => e.kind === 'dig'));
    const at = part ? part.effects.findIndex(e => e.kind === 'dig') : -1;
    const dig = at >= 0 ? part.effects[at] : null;
    if (!dig || dig.playerBind || dig.amountExpr || (dig.picks || []).length !== 1 || dig.picks[0].to !== 'hand' || dig.picks[0].filter || dig.picks[0].all || !Number.isInteger(dig.amount)) return null;
    if (part.effects.some(e => e.kind === 'condition' && e.test === 'b132A-never')) return null;
    if (!compileFn) return null;
    const probe = compileFn(`If ${condText}, draw a card.`, { sourceName });
    const cond = ok(probe) && probe.effects[0]?.kind === 'condition' && probe.effects.length === 2 && !probe.requirements.length ? probe.effects[0] : null;
    if (!cond) return null;
    part.effects.splice(at, 0, { ...cond, skip: 1 }, { kind: 'b132A-dig-all', bind: dig.bind, amount: dig.amount });
    return { part: plain([]), consumed: 1 };
  }
  // Day of Black Sun: the creatures that lose their abilities are the ones destroyed.
  if (compileFn && (m = a.match(/^each creature with mana value (X|\d+) or less loses all abilities until end of turn$/i)) && /^destroy those creatures$/i.test(b)) {
    const r = compileFn(`Destroy all creatures with mana value ${m[1]} or less.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b123B-mass' || r.effects[0].verb !== 'destroy' || String(r.effects[0].mvAtMost) !== m[1] || r.effects[0].notSource) return null;
    return { part: plain([{ kind: 'b132A-lose-abilities-mv', mvAtMost: r.effects[0].mvAtMost }, r.effects[0]], r.requirements), consumed: 2 };
  }
  // Storm of Souls: the cards a mass return put onto the battlefield are 1/1 Spirits with flying (in addition to their other types).
  if ((m = a.match(/^each of them is an? (\d+)\/(\d+) ([a-z]+(?: [a-z]+)*)(?: creature)? with (flying|vigilance|haste|lifelink|deathtouch|reach|menace|trample) in addition to its other types$/i))) {
    const prev = [...parts].reverse().flatMap(p => [...(p.effects || [])].reverse())[0];
    if (!prev || prev.kind !== 'graveyard-zone-each' || prev.to !== 'battlefield') return null;
    const subtypes = m[3].split(' ');
    if (!subtypes.every(w => KNOWN.has(w.toLowerCase()))) return null;
    return { part: plain([{ kind: 'b132A-animate-moved', power: m[1], toughness: m[2], subtypes: subtypes.map(w => KNOWN.get(w.toLowerCase())), keywords: [m[4][0].toUpperCase() + m[4].slice(1)] }]), consumed: 1 };
  }
  // Shelinda: a counter on the creature that entered when it is smaller than this one, otherwise on this one.
  if ((m = a.match(/^put a \+1\/\+1 counter on that creature if its power is less than (.+?)(?:'s|’s) power$/i))) {
    const o = b.match(/^otherwise, put a \+1\/\+1 counter on (.+)$/i);
    const short = String(sourceName || '').split(',')[0].trim().toLowerCase(), want = m[1].trim().toLowerCase();
    if (!o || o[1].trim().toLowerCase() !== want) return null;
    if (!(/^(?:this creature|this permanent)$/.test(want) || want === String(sourceName || '').toLowerCase() || want === short)) return null;
    return { part: plain([{ kind: 'b132A-power-counter' }]), consumed: 2 };
  }
  // Cait Sith: "scry 1, then exile the top card of your library. You may play that card this turn. When you exile a card this way, target creature
  // you control gets +X/+0 until end of turn, where X is that card's mana value." (the older readers do not take "scry N, then exile")
  if (compileFn && (m = a.match(/^scry (\d+), then exile the top card of your library$/i)) && /^you may play that card this turn$/i.test(b) && (m2 = clean(clauses[i + 2] || '').match(/^when you exile a card this way, (target creature you control gets \+X\/\+0 until end of turn, where X is that card'?s mana value)$/i))) {
    const scry = compileFn(`Scry ${m[1]}.`, { sourceName });
    const rest = compileFn(`Exile the top card of your library. You may play that card this turn. ${m2[1][0].toUpperCase()}${m2[1].slice(1)}.`, { sourceName });
    if (!ok(scry) || scry.effects.length !== 1 || scry.effects[0].kind !== 'scry' || !ok(rest)) return null;
    if (rest.effects.map(e => e.kind).join() !== 'impulse,set-x,pump' || rest.requirements.length !== 1 || rest.effects[0].amount !== 1) return null;
    return { part: { effects: [...scry.effects, ...rest.effects], requirements: [...scry.requirements, ...rest.requirements], unsupported: [] }, consumed: 3 };
  }
  // Valkyrie's Call: after "return that card to the battlefield … with a +1/+1 counter on it", "It has flying and is an Angel in addition to its other types."
  if ((m = a.match(/^it has (flying|vigilance|haste|lifelink|deathtouch|reach|menace|trample|indestructible) and is an? ([a-z]+) in addition to its other types$/i)) && KNOWN.has(m[2].toLowerCase())) {
    const flat = [...parts].reverse().flatMap(p => [...(p.effects || [])].reverse());
    const ret = flat.find(e => e.kind === 'return-ids' || e.kind === 'return-from-graveyard');
    if (!ret || ret.kind !== 'return-ids' || ret.tapped || flat[0]?.bind !== '__returned') return null;
    return { part: plain([{ kind: 'animate', bind: '__returned', power: null, toughness: null, addTypes: [], subtypes: [KNOWN.get(m[2].toLowerCase())], keywords: [m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()], colors: null, expires: null }]), consumed: 1 };
  }
  // Aurelia, Exemplar of Justice: the one (optional) creature gets the pump; the keywords depend on its colour.
  if (!parts.some(q => (q.requirements || []).length) && compileFn && /^choose up to one target creature you control$/i.test(a) && (m = b.match(/^until end of turn, that creature gets ([+-]\d+\/[+-]\d+), gains (\w+) if it'?s (white|blue|black|red|green), and gains (\w+) if it'?s (white|blue|black|red|green)$/i))) {
    const pump = compileFn(`Up to one target creature you control gets ${m[1]} until end of turn.`, { sourceName });
    const g1 = compileFn(`Target creature you control gains ${m[2].toLowerCase()} until end of turn if it's ${m[3].toLowerCase()}.`, { sourceName });
    const g2 = compileFn(`Target creature you control gains ${m[4].toLowerCase()} until end of turn if it's ${m[5].toLowerCase()}.`, { sourceName });
    const good = r => ok(r) && r.requirements.length === 1 && r.requirements[0].bind === 'target0';
    if (!good(pump) || !good(g1) || !good(g2) || pump.effects.length !== 1 || pump.effects[0].kind !== 'pump' || g1.effects.length !== 2 || g2.effects.length !== 2 || g1.effects[0].kind !== 'condition' || g2.effects[0].kind !== 'condition' || g1.effects[1].kind !== 'grant-keyword' || g2.effects[1].kind !== 'grant-keyword') return null;
    return { part: plain([...pump.effects, ...g1.effects, ...g2.effects], pump.requirements), consumed: 2 };
  }
  // Elixir: "Shuffle all nonland cards from your graveyard into your library. You gain life equal to the number of cards shuffled into your library this way."
  if ((m = a.match(/^shuffle all (nonland |creature )?cards from your graveyard into your library$/i)) && /^you gain life equal to the number of cards shuffled into your library this way$/i.test(b))
    return { part: plain([{ kind: 'b132A-shuffle-gy-gain', words: (m[1] || '').trim().toLowerCase() }]), consumed: 2 };
  // Glen Elendra's Answer: every spell and ability the opponents control is countered; a Faerie for each one that was.
  if (compileFn && /^counter all spells your opponents control and all abilities your opponents control$/i.test(a) && (m = b.match(/^(create an? 1\/1 blue and black Faerie creature token with flying) for each spell and ability countered this way$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount !== 1) return null;
    return { part: plain([{ kind: 'b132A-counter-all-opp', token: r.effects[0] }]), consumed: 2 };
  }
  // Ral Zarek: "Flip five coins. Take an extra turn after this one for each coin that comes up heads."
  if ((m = a.match(/^flip (two|three|four|five|six|seven|eight|nine|ten) coins$/i)) && /^take an extra turn after this one for each coin that comes up heads$/i.test(b)) {
    const n = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }[m[1].toLowerCase()];
    return { part: plain([{ kind: 'b132A-flip-heads', n, then: [{ kind: 'extra-turn', playerBind: null }] }]), consumed: 2 };
  }
  // Elven Farsight: "you may reveal the top card. If a creature card is revealed this way, …" is the older "If it's a creature card, …" reading.
  if (/^(?:scry \d+, then )?you may reveal the top card of your library$/i.test(a) && (m = b.match(/^if an? ((?:[a-z-]+ )?(?:land|creature|artifact|enchantment|instant|sorcery|nonland|permanent)(?: or (?:[a-z-]+ )?(?:land|creature|artifact|enchantment|instant|sorcery|nonland|permanent))*) card is revealed this way, (.+)$/i))) {
    const copy = clauses.slice(), sc = a.match(/^scry (\d+), then /i);
    copy[i] = 'you may reveal the top card of your library.';
    copy[i + 1] = `If it's a ${m[1]} card, ${m[2]}`;
    const r = compileB110Sequence(copy, i, { sourceName, parts });
    if (!r || !r.part || (r.part.unsupported || []).length || r.consumed !== 2) return null;
    if (!sc) return r;
    const scry = compileFn ? compileFn(`Scry ${sc[1]}.`, { sourceName }) : null;
    if (!ok(scry) || scry.effects.length !== 1 || scry.effects[0].kind !== 'scry') return null;
    return { part: { effects: [...scry.effects, ...r.part.effects], requirements: [...scry.requirements, ...r.part.requirements], unsupported: [] }, consumed: 2 };
  }
  return null;
}

// ---- apply ----
export function applyB132A(game, controllerId, effect, bindings, notes, emit = () => {}, applyFx = () => []) {
  switch (effect.kind) {
    case 'b132A-shuffle-gy-gain': {
      const me = alive(game).find(p => p.playerId === controllerId);
      const cards = (me?.deck?.graveyard || []).filter(c => cardFitsWords(definitionFor(game, c), effect.words));
      for (const c of cards) moveCard(game, c.instanceId, 'library', { onEvent: emit });
      const lib = me.deck.remainingLibrary;
      for (let j = lib.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [lib[j], lib[k]] = [lib[k], lib[j]]; }
      if (cards.length) notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: cards.length, deltaSign: 1 }]));
      notes.push(`${cards.length} card${cards.length === 1 ? '' : 's'} shuffled from the graveyard into the library.`);
      return true;
    }
    case 'b132A-counter-all-opp': {
      let n = 0;
      for (const obj of [...(game.stack || [])]) {
        if (!obj || obj.controllerId === controllerId || obj.id === bindings.stackId) continue;
        if (obj.kind === 'spell') {
          if (obj.cantBeCountered || /This spell can'?t be countered/i.test(String(definitionFor(game, obj.card)?.oracleText || '').replace(/Hellbent \u2014 [^\n]*/g, '').replace(/[^\n.]*\bIf [^\n]*?, this spell can'?t be countered[^\n]*/gi, '') /* batch 76 review: Banefire, Exquisite Firecraft, Dragonlord's Prerogative are conditional */ /* b186C: Demonfire's is conditional */) || uncounterableB186C(game, obj)) { notes.push(`${obj.label || 'A spell'} can't be countered.`); continue; }
          notes.push(...applyFx([{ kind: 'counter-spell', stackId: obj.id }]));
          n++;
        } else if (obj.kind === 'ability' || obj.kind === 'trigger') {
          const i = game.stack.findIndex(x => x.id === obj.id);
          if (i >= 0) { game.stack.splice(i, 1); notes.push(`${obj.label || 'An ability'} is countered.`); n++; }
        }
      }
      if (n > 0 && effect.token) notes.push(...applyFx([{ ...effect.token, amount: n }]));
      return true;
    }
    case 'b132A-flip-heads': {
      let heads = 0;
      for (let k = 0; k < effect.n; k++) { const h = Math.random() < 0.5; if (h) heads++; emit({ type: 'coin-flipped', playerId: controllerId, controllerId, won: h }); }
      notes.push(`${alive(game).find(p => p.playerId === controllerId)?.displayName || 'You'} flips ${effect.n} coins: ${heads} heads, ${effect.n - heads} tails.`);
      for (let k = 0; k < heads; k++) notes.push(...applyFx(effect.then));
      return true;
    }
    case 'b132A-dig-all': {
      // The player looked at the top cards and picked one; the condition says they all go to the hand.
      const me = alive(game).find(p => p.playerId === controllerId);
      const lib = me?.deck?.remainingLibrary || [];
      const ids = lib.slice(0, Math.max(0, Number(effect.amount) || 0)).map(c => c.instanceId);
      bindings[effect.bind] = { groups: [ids], rest: [] };
      notes.push('All of those cards go into the hand instead.');
      return true;
    }
    case 'b132A-move-event-counters': {
      const counters = bindings.eventCounters || {};
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!Object.values(counters).some(v => Number(v) > 0)) { notes.push('It had no counters on it.'); return true; }
      if (!hit || hit.zone !== 'battlefield') { notes.push('The chosen creature is no longer on the battlefield.'); return true; }
      for (const [kind, v] of Object.entries(counters)) {
        const n = Math.max(0, Number(v) || 0);
        if (!n) continue;
        hit.card.counters = { ...(hit.card.counters || {}), [kind]: Number(hit.card.counters?.[kind] || 0) + n };
        notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} gets ${n} ${kind} counter${n === 1 ? '' : 's'}.`);
      }
      return true;
    }
    case 'b132A-opp-creatures-become': {
      const who = alive(game).find(p => p.playerId === bindings[effect.bind]);
      if (!who || who.playerId === controllerId) { notes.push('There is no opponent to choose.'); return true; }
      let n = 0;
      for (const card of who.deck?.battlefield || []) {
        if ((card.controllerId || who.playerId) !== who.playerId || !/\bCreature\b/.test(typeLineOf(game, card))) continue;
        card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', loseAbilities: true, addTypes: [], subtypes: [effect.subtype], keywords: [], colors: null, power: effect.power, toughness: effect.toughness }];
        n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} of ${who.displayName} lose${n === 1 ? 's' : ''} all abilities, become${n === 1 ? 's' : ''} ${effect.subtype}${n === 1 ? '' : 's'}, and ${n === 1 ? 'has' : 'have'} base power and toughness ${effect.power}/${effect.toughness}.`);
      return true;
    }
    case 'b132A-animate-kind': {
      let n = 0;
      for (const p of alive(game)) {
        if (p.playerId !== controllerId) continue;
        for (const card of p.deck?.battlefield || []) {
          if ((card.controllerId || p.playerId) !== controllerId) continue;
          if (effect.others && card.instanceId === bindings.sourceId) continue;
          if (!new RegExp(`\\b${effect.subtype}\\b`, 'i').test(typeLineOf(game, card).split('—').slice(1).join(' '))) continue;
          card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', addTypes: effect.addTypes, subtypes: effect.subtypes, keywords: [], colors: null, power: effect.power, toughness: effect.toughness, expires: 'cleanup' }];
          n++;
        }
      }
      notes.push(`${n} ${effect.subtype}${n === 1 ? '' : 's'} become${n === 1 ? 's' : ''} ${effect.power}/${effect.toughness} creature${n === 1 ? '' : 's'} until end of turn.`);
      return true;
    }
    case 'b132A-lose-abilities-mv': {
      const x = resolveAmount(game, controllerId, effect.mvAtMost, bindings);
      let n = 0;
      for (const p of alive(game)) for (const card of p.deck?.battlefield || []) {
        const d = definitionFor(game, card);
        if (!/\bCreature\b/.test(d?.typeLine || '') || Number(d?.manaValue ?? d?.cmc ?? 0) > x) continue;
        card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', loseAbilities: true, addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }];
        n++;
      }
      notes.push(`${n} creature${n === 1 ? ' loses' : 's lose'} all abilities until end of turn.`);
      return true;
    }
    case 'b132A-animate-moved': {
      const ids = [].concat(bindings.lastMoved || []);
      let n = 0;
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') continue;
        hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: effect.subtypes, keywords: effect.keywords, colors: null, power: effect.power, toughness: effect.toughness }];
        n++;
      }
      notes.push(`${n} returned creature${n === 1 ? ' is' : 's are'} ${effect.power}/${effect.toughness} ${effect.subtypes.join(' ')}${n === 1 ? '' : 's'} with ${effect.keywords.join(', ').toLowerCase()}.`);
      return true;
    }
    case 'b132A-power-counter': {
      const that = locateCardInGame(game, bindings.thatCard || bindings.eventCard), me = locateCardInGame(game, bindings.sourceId);
      if (!me || me.zone !== 'battlefield') { notes.push('The source is no longer on the battlefield.'); return true; }
      const smaller = !!that && that.zone === 'battlefield' && effectivePower(that.card, definitionFor(game, that.card), game) < effectivePower(me.card, definitionFor(game, me.card), game);
      const to = smaller ? that : me;
      if (to.zone !== 'battlefield') return true;
      to.card.counters = { ...(to.card.counters || {}), '+1/+1': Number(to.card.counters?.['+1/+1'] || 0) + 1 };
      notes.push(`${definitionFor(game, to.card)?.name || 'A creature'} gets a +1/+1 counter.`);
      return true;
    }
  }
  return false;
}

