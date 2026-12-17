// Phase 14 batch 19 (agent A): wordings of the most popular by-hand cards.
//   - "Until end of turn, creatures target player controls lose all abilities and have base power and toughness 0/2." (Sudden Spoiling)
//     Also "creatures your opponents control …" and "creatures you control …". Only the creatures there as it resolves (611.2c).
//   - "Each opponent reveals cards from the top of their library until they reveal a land card, then puts those cards into their
//     graveyard." (Consuming Aberration); "target opponent / target player / that player …" read the same way.
//   - "the exiled card's owner creates an X/X blue Illusion creature token, where X is the mana value of the exiled card." (Skyclave
//     Apparition, when it leaves the battlefield): one token for each card it still holds in exile, made by that card's owner.
//   - "Destroy each nonland permanent with mana value X whose controller was dealt combat damage by this creature this turn." (Steel Hellkite)
//   - Intervening/plain condition "its toughness was less than 1" (Massacre Girl): last-known toughness of the creature that died.
//   - "If it entered under your control, put a +1/+1 counter on SELF." after a flicker's delayed return (Phelia).
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { cardFitsWords } from './effects-catalog.js';
import { linkedIds } from './effects-linked.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const alive = game => (game.players || []).filter(p => !p.eliminated);
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const SELF = sn => `(?:this (?:creature|permanent|artifact|enchantment|land)|SELFNAME${sn ? `|${String(sn).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|${String(sn).split(',')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}` : ''})`;
const isCreatureType = w => (CREATURE_TYPES instanceof Set ? CREATURE_TYPES.has(w) : (CREATURE_TYPES || []).includes(w));
const REVEAL_WORDS = new Set(['land', 'creature', 'artifact', 'enchantment', 'planeswalker', 'nonland', 'instant', 'sorcery', 'noncreature']);

export const QUICK_B129A = /^(?:(?:Until end of turn, )?creatures (?:target player|your opponents|you) controls? lose all abilities and have base power and toughness|(?:each opponent|target opponent|target player|that player) reveals cards from the top of their library until they reveal|the exiled card's owner creates an X\/X|destroy each nonland permanent with mana value X whose controller was dealt combat damage by |target opponent loses life equal to the difference\.?$|[^.]+ and [A-Z][a-z]+s you control each get \+X\/\+X until end of turn, where X is the number of cards in your hand\.?$|[^.]+ deals damage to that player equal to the number of cards in their hand and you gain 1 life for each card in your hand\.?$)/i;

export function compileB129A(c, reqCount = 0, sourceName = 'This card', compileText = null) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // ---- Sudden Spoiling ----
  if ((m = t.match(/^(?:Until end of turn, )?creatures (target player controls|your opponents control|you control) lose all abilities and have base power and toughness (\d+)\/(\d+)(?: until end of turn)?$/i))) {
    const eff = { kind: 'b129A-lose-base', scope: /^you /i.test(m[1]) ? 'you' : /^your opp/i.test(m[1]) ? 'opponents' : 'you', power: Number(m[2]), toughness: Number(m[3]) };
    if (/^target player/i.test(m[1])) {
      const bind = `player${reqCount}`;
      return { effects: [{ ...eff, forPlayerBind: bind }], requirements: [{ kind: 'player', bind, scope: 'player', label: 'target player' }] };
    }
    return { effects: [eff], requirements: [] };
  }
  // ---- "the exiled card's owner creates an X/X blue Illusion creature token, where X is the mana value of the exiled card" (Skyclave Apparition) ----
  if ((m = t.match(/^the exiled card'?s owner creates an X\/X (white|blue|black|red|green|colorless) ([A-Z][a-z]+) creature token, where X is the mana value of the exiled card$/))) {
    const color = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G', colorless: null }[m[1].toLowerCase()];
    return { effects: [{ kind: 'b129A-linked-token', name: m[2], colors: color ? [color] : [] }], requirements: [] };
  }
  // ---- Ancient Cellarspawn: "Whenever you cast a spell, if the amount of mana spent to cast it was less than its mana value, target opponent loses life equal to the difference." ----
  if (/^target opponent loses life equal to the difference$/i.test(t)) {
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'life', scope: 'you', amount: { kind: 'b129A-mv-diff' }, deltaSign: -1, bind }], requirements: [{ kind: 'player', bind, scope: 'opponent', label: 'Target opponent' }] };
  }
  // ---- Sword of War and Peace: two sentences' worth in one: damage by cards in their hand, life for cards in yours ----
  if (compileText && (m = t.match(/^([^.]+) deals damage to that player equal to the number of cards in their hand and you gain 1 life for each card in your hand$/i))) {
    const a = compileText(`${m[1]} deals damage to that player equal to the number of cards in their hand.`, { sourceName }), b = compileText('You gain 1 life for each card in your hand.', { sourceName });
    if (a.supported && b.supported && !a.unsupported.length && !b.unsupported.length && !a.requirements.length && !b.requirements.length) return { effects: [...a.effects, ...b.effects], requirements: [] };
    return null;
  }
  // ---- Alandra, Sky Dreamer: "Alandra and Drakes you control each get +X/+X until end of turn, where X is the number of cards in your hand." ----
  if ((m = t.match(new RegExp(`^${SELF(sourceName)} and ([A-Z][a-z]+)s you control each get \\+X\\/\\+X until end of turn, where X is the number of cards in your hand$`, 'i'))) && isCreatureType(m[1]))
    return { effects: [{ kind: 'b129A-pump-self-type', subtype: m[1] }], requirements: [] };
  // ---- Steel Hellkite ----
  if (new RegExp(`^destroy each nonland permanent with mana value X whose controller was dealt combat damage by ${SELF(sourceName)} this turn$`, 'i').test(t))
    return { effects: [{ kind: 'b129A-destroy-hit-mv', amount: 'X' }], requirements: [] };
  return null;
}

/** Sentences that need the whole sentence (a ", then" would be cut before a single-clause reader sees it). Returns { part, consumed } or null. */
export function compileSeqB129A(clauses, i, parts, sourceName = 'This card') {
  const c0 = String(clauses[i] || '').replace(/\([^()]*\)/g, '').trim().replace(/\.$/, '');
  let m;
  // ---- Consuming Aberration: the opponents' libraries are milled up to and including the first card of a kind ----
  if ((m = c0.match(/^(each opponent|target opponent|target player|that player) reveals cards from the top of their library until they reveal (a|an) ([a-z]+) card, then puts those cards into their graveyard$/i)) && REVEAL_WORDS.has(m[3].toLowerCase())) {
    const who = m[1].toLowerCase(), filter = m[3].toLowerCase();
    if (who === 'each opponent') return { part: { effects: [{ kind: 'b129A-mill-until', scope: 'opponents', filter }], requirements: [], unsupported: [] }, consumed: 1 };
    if (who === 'that player') return { part: { effects: [{ kind: 'b129A-mill-until', scope: 'you', filter, forPlayerBind: 'eventPlayer' }], requirements: [], unsupported: [] }, consumed: 1 };
    const bind = `player${parts.reduce((n, p) => n + (p.requirements || []).length, 0)}`;
    return { part: { effects: [{ kind: 'b129A-mill-until', scope: 'you', filter, forPlayerBind: bind }], requirements: [{ kind: 'player', bind, scope: who === 'target opponent' ? 'opponent' : 'player', label: who }], unsupported: [] }, consumed: 1 };
  }
  // ---- Phelia: "At the beginning of the next end step, return that card to the battlefield under its owner's control. If it entered under your control, put a +1/+1 counter on SELF." ----
  // Read as the older reader reads the first sentence (a delayed return of the card just exiled), with the counter inside the delay.
  if (/^At the beginning of the next end step, return that card to the battlefield under its owner'?s control$/i.test(c0) && (m = String(clauses[i + 1] || '').replace(/\.$/, '').match(new RegExp(`^If it entered under your control, put an? (\\+1\\/\\+1) counter on ${SELF(sourceName)}$`, 'i'))) && parts.length) {
    return { part: { effects: [{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'return-ids', fromBind: '__recent', yours: false, tapped: false }, { kind: 'b129A-counter-if-yours', counter: m[1] }], requirements: [] }], requirements: [], unsupported: [] }, consumed: 2 };
  }
  return null;
}

// ---- conditions ----
export function parseConditionB129A(text) {
  const t = String(text || '').trim().replace(/\.$/, '');
  let m;
  if ((m = t.match(/^(?:its|that creature's) (power|toughness) was (less|greater) than (\d+)$/i))) return { test: 'b129A-last-stat', stat: m[1].toLowerCase(), less: /less/i.test(m[2]), n: Number(m[3]), iv: false };
  if (/^no mana was spent to cast that spell$/i.test(t)) return { test: 'b49-no-mana-spent' };   // Roiling Vortex: the spell that was cast (eventManaSpent)
  if (/^your life total is greater than your starting life total$/i.test(t)) return { test: 'b129A-life-gt-start' };   // Cosmos Elixir
  // "that player has more cards in hand / life than each other player", "controls more lands than each other player" (Battle Angels of Tyr): strictly more than every other player
  if ((m = t.match(/^that player (?:has more (cards in hand|life)|controls more (lands|creatures|artifacts|enchantments)) than each other player$/i))) return { test: 'b129A-most', stat: (m[1] || m[2]).toLowerCase() };
  return null;
}
export function conditionHoldsB129A(game, controllerId, effect, bindings) {
  if (effect.test === 'b129A-life-gt-start') {
    const me = alive(game).find(p => p.playerId === controllerId);
    return !!me && Number(me.life) > Number(game.rules?.startingLife || game.rulesConfig?.startingLife || me.startingLife || 40);
  }
  if (effect.test === 'b129A-most') {
    const me = alive(game).find(p => p.playerId === bindings.eventPlayer);
    if (!me) return false;
    const val = p => effect.stat === 'life' ? Number(p.life) : effect.stat === 'cards in hand' ? (p.deck?.hand || []).length : (p.deck?.battlefield || []).filter(c => new RegExp(`\\b${effect.stat.replace(/s$/, '')}\\b`, 'i').test(String(definitionFor(game, c)?.typeLine || ''))).length;
    const mine = val(me);
    return alive(game).filter(p => p !== me).every(p => mine > val(p));
  }
  if (effect.test !== 'b129A-last-stat') return undefined;
  // The creature as it left the battlefield (last-known information, 603.10); a creature still in play is read as it is.
  let v = bindings.eventLast && bindings.eventLast[effect.stat] != null ? Number(bindings.eventLast[effect.stat]) : null;
  if (v == null) return false;
  return effect.less ? v < effect.n : v > effect.n;
}

// ---- amounts ----
export function amountB129A(game, controllerId, amount, bindings) {
  if (amount.kind === 'b129A-mv-diff') return Math.max(0, Number(bindings.eventManaValue || 0) - Number(bindings.eventManaSpent ?? 0));   // the spell that was cast (its event's mana value and the mana spent on it)
  return 0;
}

// ---- apply ----
export function applyB129A(game, controllerId, effect, bindings, notes, emit, run, runAs) {
  if (effect.kind === 'b129A-lose-base') {
    let n = 0;
    for (const p of alive(game)) {
      if (effect.scope === 'you' ? p.playerId !== controllerId : p.playerId === controllerId) continue;
      for (const card of p.deck?.battlefield || []) {
        if (!/\bCreature\b/.test(String(definitionFor(game, card)?.typeLine || ''))) continue;
        card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', loseAbilities: true, addTypes: [], subtypes: [], keywords: [], colors: null, power: effect.power, toughness: effect.toughness, expires: 'cleanup' }];
        n++;
      }
    }
    notes.push(`${n} creature${n === 1 ? ' loses' : 's lose'} all abilities and ${n === 1 ? 'has' : 'have'} base power and toughness ${effect.power}/${effect.toughness} until end of turn.`);
    return true;
  }
  if (effect.kind === 'b129A-pump-self-type') {
    const me = alive(game).find(p => p.playerId === controllerId), x = (me?.deck?.hand || []).length;
    const ids = new Set();
    const src = locateCardInGame(game, bindings.sourceId);
    if (src && src.zone === 'battlefield') ids.add(src.card.instanceId);
    for (const c of me?.deck?.battlefield || []) if (/\bChangeling\b/i.test(String(definitionFor(game, c)?.oracleText || '')) && /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '')) || new RegExp(`\\b${effect.subtype}s?\\b`).test(String(definitionFor(game, c)?.typeLine || '').split('—').slice(1).join(' ')) && /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || ''))) ids.add(c.instanceId);
    for (const id of ids) { const h = locateCardInGame(game, id); if (h) h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'pt', power: x, toughness: x, expires: 'cleanup' }]; }
    notes.push(`${ids.size} creature${ids.size === 1 ? ' gets' : 's get'} +${x}/+${x} until end of turn.`);
    return true;
  }
  if (effect.kind === 'b129A-mill-until') {
    const targets = effect.scope === 'opponents' ? alive(game).filter(p => p.playerId !== controllerId) : alive(game).filter(p => p.playerId === controllerId);
    for (const p of targets) {
      const lib = p.deck?.remainingLibrary || [];
      const mill = [];
      for (const c of lib) { mill.push(c); if (cardFitsWords(definitionFor(game, c), effect.filter)) break; }
      for (const c of mill) moveCard(game, c.instanceId, 'graveyard', { onEvent: emit });
      notes.push(`${p.displayName} reveals ${mill.length} card${mill.length === 1 ? '' : 's'} and puts them into their graveyard.`);
    }
    return true;
  }
  if (effect.kind === 'b129A-linked-token') {
    const ids = linkedIds(game, bindings);
    for (const id of ids) {
      const h = locateCardInGame(game, id), d = h && definitionFor(game, h.card);
      if (!h || !d) continue;
      const mv = Math.max(0, Number(d.manaValue ?? d.cmc ?? 0));
      runAs(h.card.ownerId, [{ kind: 'create-token', amount: 1, power: mv, toughness: mv, name: effect.name, typeLine: `Token Creature — ${effect.name}`, keywords: [], colors: effect.colors || [] }], { ...bindings });
    }
    if (!ids.length) notes.push('There is no exiled card, so no token is made.');
    return true;
  }
  if (effect.kind === 'b129A-destroy-hit-mv') {
    const x = Math.max(0, Number(bindings.X ?? bindings.x ?? 0) || 0);
    const hit = new Set(((game.turnTally?.turn === game.turnNumber ? game.turnTally.combatHits : null) || []).filter(h => h.sourceId === bindings.sourceId).map(h => h.playerId));
    let any = 0;
    for (const pid of hit) {
      if (!alive(game).some(p => p.playerId === pid)) continue;
      runAs(controllerId, [{ kind: 'zone-each', scope: 'target-player', playerId: pid, filter: 'nonland permanent', to: 'graveyard', destroy: true, mvMode: 'eq', amount: x }], { ...bindings });
      any++;
    }
    if (!any) notes.push('No player was dealt combat damage by it this turn.');
    return true;
  }
  if (effect.kind === 'b129A-counter-if-yours') {
    const id = bindings.__returned, h = id && locateCardInGame(game, id);
    if (h && h.zone === 'battlefield' && h.card.enteredTurn === game.turnNumber && (h.card.controllerId || h.player?.playerId) === controllerId) {
      const s = locateCardInGame(game, bindings.sourceId);
      if (s && s.zone === 'battlefield') run([{ kind: 'counter', bind: 'sourceId', counter: effect.counter, amount: 1 }]);
    }
    return true;
  }
  return false;
}
