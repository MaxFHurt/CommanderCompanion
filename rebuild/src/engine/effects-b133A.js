// Phase 14 batch 23 (agent A): popular by-hand cards, in EDHREC order. All code here; effects.js has only hook lines.
//  - Assemble the Entmoot: "Put a reach counter on each of them." (the tokens just created; keyword counters).
//  - Intellectual Offering: "Choose an opponent. You and that player each draw three cards." / "Choose an opponent. Untap all nonland permanents you control and all nonland permanents that player controls."
//  - Killian: "Tap up to one target creature and goad it."
//  - Kinscaer Sentry: "put a creature card with mana value X or less from your hand onto the battlefield tapped and attacking, where X is the number of attacking creatures you control."
//  - Aveline de Grandpré: "put that many +1/+1 counters on that creature" (the creature that dealt combat damage).
//  - Ayara's Oathsworn: "if it has fewer than four +1/+1 counters on it, put a +1/+1 counter on it. Then if it has exactly four, search your library for a card, put it into your hand, then shuffle."
//  - Demonlord Belzenlok: exile until a nonland card, put it into your hand, repeat on mana value 4 or more, then 1 damage to you per card.
//  - Sight of the Scalelords: "creatures you control with toughness 4 or greater get +2/+2 and gain vigilance until end of turn."
//  - Werewolf Pack Leader: "Until end of turn, this creature has base power and toughness 5/3, gains trample, and is a Werewolf."
//  - Yorvo: "if that creature's power is greater than Yorvo's power, put another +1/+1 counter on Yorvo."
//  - Krydle of Baldur's Gate: "that player loses 1 life and mills a card, then you gain 1 life and scry 1."
//  - Lita: "Create a 5/5 colorless Vehicle artifact token named Zeppelin with flying and crew 3."
//  - Mu Yanling: "Create a 3/2 colorless Vehicle artifact token with crew 1."
//  - Carnage: after a return, 'It gains "This creature attacks each combat if able" and "When this creature deals combat damage to a player, sacrifice it."'
import { locateCardInGame, definitionFor, resolveAmount, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const plain = (effects, requirements = []) => ({ effects, requirements, unsupported: [] });
const KNOWN = new Map((CREATURE_TYPES || []).map(x => [String(x).toLowerCase(), String(x)]));
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const KW_COUNTERS = /^(?:flying|first strike|double strike|deathtouch|haste|hexproof|indestructible|lifelink|menace|reach|trample|vigilance)$/i;
const isSelfName = (w, sourceName) => { const x = String(w || '').trim().toLowerCase(), full = String(sourceName || '').toLowerCase(), short = full.split(',')[0].trim(); return !!x && (x === full || x === short || x === 'this creature'); };
const reqCountOf = parts => (parts || []).reduce((n, p) => n + (p.requirements || []).length, 0);
const lastEffect = parts => [...(parts || [])].reverse().flatMap(p => [...(p.effects || [])].reverse())[0];

export const QUICK_B133A = /^(?:creatures you control with (?:power|toughness) \d+ or (?:less|greater) get [+-]\d+\/[+-]\d+ and gain [a-z, ]+ until end of turn\.?$|until end of turn, this creature has base power and toughness \d+\/\d+, gains [a-z ]+, and is an? [A-Z][a-z]+\.?$|(?:then )?if that creature'?s power is greater than .+?'?s power, put another \+1\/\+1 counter on .+?\.?$|put that many \+1\/\+1 counters on that creature\.?$|tap up to one target creature and goad it\.?$|(?:you may )?put a creature card with mana value X or less from your hand onto the battlefield tapped and attacking, where X is the number of attacking creatures you control\.?$|create an? \d+\/\d+ colorless Vehicle artifact token(?: named [A-Z][A-Za-z' -]+)? with (?:(?:flying|vigilance|reach|trample|haste|lifelink|menace) and )?crew \d+\.?$)/i;

/** One sentence. */
export function compileB133A(c, reqCount0 = 0, sourceName = 'This card', compileFn) {
  const t = clean(c);
  let m;
  // Killian: the tap and the goad take the same optional target.
  if (!reqCount0 && compileFn && /^tap up to one target creature and goad it$/i.test(t)) {
    const r = compileFn('Tap target creature and goad it.', { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.requirements.length !== 1 || r.effects[0].kind !== 'tap' || r.effects[1].kind !== 'goad' || r.effects.some(e => e.bind !== r.requirements[0].bind)) return null;
    return plain(r.effects.map(e => ({ ...e, optionalTarget: true })), r.requirements.map(q => ({ ...q, optional: true })));
  }
  // Sight of the Scalelords: a set picked by power / toughness gets the pump and the keyword (two readings that each work alone).
  if (!reqCount0 && compileFn && (m = t.match(/^(creatures you control with (?:power|toughness) \d+ or (?:less|greater)) get ([+-]\d+\/[+-]\d+) and gain ([a-z]+(?:(?:, | and |, and )[a-z ]+)*) until end of turn$/i))) {
    const a = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)} get ${m[2]} until end of turn.`, { sourceName }), g = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)} gain ${m[3]} until end of turn.`, { sourceName });
    if (!ok(a) || !ok(g) || a.effects.length !== 1 || a.effects[0].kind !== 'pump-each' || g.effects.some(e => e.kind !== 'grant-keyword-each' || e.filter !== a.effects[0].filter) || a.requirements.length || g.requirements.length) return null;
    return plain([...a.effects, ...g.effects]);
  }
  // Werewolf Pack Leader: this creature's own base power and toughness, a keyword and an extra creature type until end of turn.
  if (!reqCount0 && (m = t.match(/^until end of turn, this creature has base power and toughness (\d+)\/(\d+), gains (flying|vigilance|haste|lifelink|deathtouch|reach|menace|trample|first strike|indestructible|hexproof), and is an? ([A-Za-z]+)$/i)) && KNOWN.has(m[4].toLowerCase()))
    return plain([{ kind: 'animate', bind: 'sourceId', power: m[1], toughness: m[2], addTypes: [], subtypes: [KNOWN.get(m[4].toLowerCase())], keywords: [m[3][0].toUpperCase() + m[3].slice(1)], colors: null, expires: 'cleanup' }]);
  // Yorvo: after the new creature's counter, one more if its power is greater than this creature's power now.
  if (!reqCount0 && (m = t.match(/^(?:then )?if that creature'?s power is greater than (.+?)(?:'s|’s) power, put another \+1\/\+1 counter on (.+)$/i)) && isSelfName(m[1], sourceName) && isSelfName(m[2], sourceName))
    return plain([{ kind: 'b133A-power-more-counter' }]);
  // Aveline de Grandpré: "that creature" is the creature that dealt the damage (the trigger's card), "that many" the damage dealt.
  if (!reqCount0 && compileFn && /^put that many \+1\/\+1 counters on that creature$/i.test(t)) {
    const r = compileFn('Put that many +1/+1 counters on it.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.effects[0].bind !== 'eventCard' || r.requirements.length) return null;
    return plain(r.effects);
  }
  // Kinscaer Sentry: any creature card in hand may be picked; the mana value is checked as it resolves (X = your attacking creatures).
  if (!reqCount0 && /^(?:you may )?put a creature card with mana value X or less from your hand onto the battlefield tapped and attacking, where X is the number of attacking creatures you control$/i.test(t))
    return plain([{ kind: 'b133A-hand-attack-x', bind: 'handCard0' }], [{ kind: 'hand-card', bind: 'handCard0', filter: '', fitsWords: 'creature', label: 'creature card with mana value X or less (X = the attacking creatures you control) to put onto the battlefield tapped and attacking' }]);
  // Mu Yanling: a Vehicle token whose rules text is its crew ability.
  if ((m = t.match(/^create an? (\d+)\/(\d+) colorless Vehicle artifact token(?: named ([A-Z][A-Za-z' -]+?))? with (?:(flying|vigilance|reach|trample|haste|lifelink|menace) and )?crew (\d+)$/i)))
    return plain([{ kind: 'create-token', amount: 1, name: m[3] || 'Vehicle', typeLine: 'Token Artifact — Vehicle', colors: [], keywords: m[4] ? [m[4][0].toUpperCase() + m[4].slice(1).toLowerCase()] : [], power: Number(m[1]), toughness: Number(m[2]), oracleText: `Crew ${m[5]}` }]);
  return null;
}

/** Several sentences. */
export function compileSeqB133A(clauses, i, parts = [], sourceName = 'This card', compileFn) {
  const a = clean(clauses[i]), b = clean(clauses[i + 1] || '');
  let m, m2;
  // Assemble the Entmoot: keyword counters on each of the tokens just created.
  if ((m = a.match(/^put (a|an|one|two|three) ([a-z ]+?) counters? on each of them$/i)) && KW_COUNTERS.test(m[2])) {
    const prev = lastEffect(parts);
    if (!prev || !['create-token', 'b122B-token'].includes(prev.kind)) return null;
    return { part: plain([{ kind: 'b133A-counter-created', counter: m[2].toLowerCase(), amount: NUM[m[1].toLowerCase()] }]), consumed: 1 };
  }
  // Krydle of Baldur's Gate: what happens to the damaged player, then what you get.
  if (compileFn && (m = a.match(/^(that player loses \d+ life and mills a card), then (you gain \d+ life and scry \d+)$/i)) && (m2 = [null, m[2]])) {
    const x = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName }), y = compileFn(`${m2[1][0].toUpperCase()}${m2[1].slice(1)}.`, { sourceName });
    if (!ok(x) || !ok(y) || x.requirements.length || x.effects.length !== 2 || x.effects.some(e => e.bind !== 'eventPlayer') || y.effects.length !== 2) return null;
    return { part: plain([...x.effects, ...y.effects], y.requirements), consumed: 1 };
  }
  // Intellectual Offering: a chosen opponent and you each draw / the nonland permanents of both untap.
  if (/^choose an opponent$/i.test(a)) {
    const bind = `b133Aopp${reqCountOf(parts)}`;
    const req = [{ kind: 'player', bind, scope: 'opponent', label: 'an opponent' }];
    if ((m = b.match(/^you and that player each draw (a|one|two|three|four|five) cards?$/i)))
      return { part: plain([{ kind: 'draw', scope: 'you', amount: NUM[m[1].toLowerCase()] }, { kind: 'draw', scope: 'you', amount: NUM[m[1].toLowerCase()], bind }], req), consumed: 2 };
    if (/^untap all nonland permanents you control and all nonland permanents that player controls$/i.test(b))
      return { part: plain([{ kind: 'untap-each', scope: 'you', filter: 'nonland permanent' }, { kind: 'untap-each', scope: 'you', filter: 'nonland permanent', forPlayerBind: bind }], req), consumed: 2 };
    return null;
  }
  // Ayara's Oathsworn (this creature's own combat-damage trigger): one more counter below four, a search once it has exactly four. The search is asked only when it will happen.
  if (compileFn && /^if it has fewer than four \+1\/\+1 counters on it, put a \+1\/\+1 counter on it$/i.test(a) && /^(?:then )?if it has exactly four \+1\/\+1 counters on it, search your library for a card, put it into your hand, then shuffle$/i.test(b)) {
    const r = compileFn('Search your library for a card, put it into your hand, then shuffle.', { sourceName });
    if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'library-search' || r.effects.length !== 2 || r.effects[0].kind !== 'library-search' || r.effects[1].kind !== 'shuffle') return null;
    const k = r.effects.length;
    return { part: plain([
      { kind: 'condition', test: 'b133A-counters', counter: '+1/+1', max: 3, skip: 2 + k },
      { kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 },
      { kind: 'condition', test: 'b133A-counters', counter: '+1/+1', min: 4, max: 4, skip: k },
      ...r.effects,
    ], [{ ...r.requirements[0], onlyIf: { test: 'b133A-counters', counter: '+1/+1', min: 3, max: 3 } }]), consumed: 2 };
  }
  // Demonlord Belzenlok: the whole repeat loop is one effect.
  if (/^exile cards from the top of your library until you exile a nonland card, then put that card into your hand$/i.test(a) && /^if the card'?s mana value is 4 or greater, repeat this process$/i.test(b)) {
    const c3 = clean(clauses[i + 2] || '');
    if (!/^(?:SELFNAME|this creature|[A-Z][A-Za-z' ,-]+) deals 1 damage to you for each card put into your hand this way$/.test(c3)) return null;
    return { part: plain([{ kind: 'b133A-belzenlok', sourceName }]), consumed: 3 };
  }
  // Carnage: the creature just returned must attack each combat and is sacrificed when it deals combat damage to a player (no end).
  if ((m = a.match(/^it gains "this creature attacks each combat if able" and "(when this creature deals combat damage to a player, sacrifice it)\.?"$/i))) {
    const prev = lastEffect(parts);
    if (!prev || prev.kind !== 'return-from-graveyard' || prev.to !== 'battlefield' || !prev.bind) return null;
    return { part: plain([{ kind: 'b133A-carnage', bind: prev.bind, trigger: `W${m[1].slice(1)}.` }]), consumed: 1 };
  }
  return null;
}

/** Condition tests (effects.js conditionHolds hook). */
export function conditionHoldsB133A(game, controllerId, effect, bindings) {
  if (effect.test === 'b133A-counters') {
    const n = Number(locateCardInGame(game, bindings.sourceId)?.card?.counters?.[effect.counter] || 0);
    return n >= (effect.min ?? 0) && n <= (effect.max ?? Infinity);
  }
  return false;
}

/** Applies a b133A effect. Returns true when it handled the effect. */
export function applyB133A(game, controllerId, effect, bindings, notes, emit, run) {
  switch (effect.kind) {
    case 'b133A-counter-created': {
      let n = 0;
      for (const id of bindings.lastCreated || []) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') continue;
        hit.card.counters = { ...(hit.card.counters || {}), [effect.counter]: Number(hit.card.counters?.[effect.counter] || 0) + effect.amount };
        n++;
      }
      notes.push(`${n} token${n === 1 ? ' gets' : 's get'} a ${effect.counter} counter.`);
      return true;
    }
    case 'b133A-hand-attack-x': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const id = [].concat(bindings[effect.bind] || [])[0];
      const card = id && me?.deck?.hand?.find(c => c.instanceId === id);
      if (!card) { notes.push('Nothing was put onto the battlefield.'); return true; }
      const attackers = (game.combatState?.attackers || []).filter(a => a.playerId === controllerId && locateCardInGame(game, a.instanceId)?.zone === 'battlefield').length;
      const d = definitionFor(game, card);
      if (!/\bCreature\b/.test(String(d?.typeLine || '')) || Number(d?.manaValue ?? d?.cmc ?? 0) > attackers) { notes.push(`${d?.name || 'That card'} has a mana value above ${attackers}: it stays in hand.`); return true; }
      run([{ kind: 'b130C-hand-attack', bind: effect.bind }]);
      return true;
    }
    case 'b133A-belzenlok': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      let n = 0;
      for (;;) {
        let card = null;
        while (!card && (me?.deck?.remainingLibrary || []).length) {
          const top = me.deck.remainingLibrary[0];
          const land = /\bLand\b/.test(String(definitionFor(game, top)?.typeLine || ''));
          moveCard(game, top.instanceId, 'exile', { onEvent: emit });
          if (!land) card = top;
        }
        if (!card) break;
        moveCard(game, card.instanceId, 'hand', { onEvent: emit });
        n++;
        const d = definitionFor(game, card);
        if (!(Number(d?.manaValue ?? d?.cmc ?? 0) >= 4)) break;
      }
      notes.push(`${n} card${n === 1 ? ' is' : 's are'} put into ${me?.displayName || 'your'} hand.`);
      if (n > 0) run([{ kind: 'damage', amount: n, toController: true, sourceName: effect.sourceName }]);
      return true;
    }
    case 'b133A-power-more-counter': {
      const that = locateCardInGame(game, bindings.eventCard), me = locateCardInGame(game, bindings.sourceId);
      if (!that || that.zone !== 'battlefield' || !me || me.zone !== 'battlefield') return true;
      if (!(effectivePower(that.card, definitionFor(game, that.card), game) > effectivePower(me.card, definitionFor(game, me.card), game))) return true;
      me.card.counters = { ...(me.card.counters || {}), '+1/+1': Number(me.card.counters?.['+1/+1'] || 0) + 1 };
      notes.push(`${definitionFor(game, me.card)?.name || 'The creature'} gets another +1/+1 counter.`);
      return true;
    }
    case 'b133A-carnage': {
      const hit = locateCardInGame(game, [].concat(bindings[effect.bind] || [])[0]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The returned creature is not on the battlefield.'); return true; }
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'must-attack', expires: 'permanent' }];
      hit.card.temporaryGrants = [...(hit.card.temporaryGrants || []), { text: effect.trigger, until: 'permanent', turn: game.turnNumber }];
      hit.card.grantedText = [...(hit.card.grantedText || []), effect.trigger];
      notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} attacks each combat if able and is sacrificed when it deals combat damage to a player.`);
      return true;
    }
  }
  return false;
}
