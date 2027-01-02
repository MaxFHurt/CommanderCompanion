// Conditions added in build 130 (rules long tail, Phase 14 batch 1): the "If <condition>, …" riders whose action the engine already
// runs but whose condition it could not read. Hooked like batch 7: parseConditionB114 from effects.js parseCondition (tried after
// b113), conditionHoldsB114 from conditionHolds. Conditions that only read the game state or this turn's tallies carry `iv: true`
// so an intervening "if" is checked when the trigger would go on the stack (CR 603.4).
//
// Pieces:
// - "this way": what the effect being resolved has done so far is read from its own event log (bindings.__log, filled by
//   effects.js applyEffectsUnsafe from every event the resolution sends: zone changes, draws, discards, mills, damage, life lost).
// - this turn and last turn: triggers.js tallyTurn keeps game.turnTally; tallyB114 adds what batch 1 needs (crimes, cycling,
//   scry/surveil, loyalty abilities, life lost per player, damage to players, sacrificed type lines, cards put into graveyards,
//   counters put on permanents) and the previous turn's tally is kept as game.prevTurnTally.
// - "you control …": a descriptor (parseDescB113) with riders ("with a +1/+1 counter on it", "named X", "other than this …").
import { noteCombatB211C } from './effects-b211C.js';   // b211C
import { tallyB213B } from './effects-b213B.js';   // b213B
import { numberFromText, locateCardInGame, definitionFor, parseCondition, conditionHolds as conditionHoldsAny, moveCard } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { parseDescB113, fitsTypeLineB113, normalizeSelfB113 } from './effects-b113.js';
import { cardFitsWords } from './effects-catalog.js';

const cnt = w => { const s = String(w ?? '').toLowerCase(); return /^\d+$/.test(s) ? Number(s) : ({ a: 1, an: 1, one: 1, no: 0, zero: 0 })[s] ?? numberFromText(s); };
const playerById = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const alive = game => (game.players || []).filter(p => !p.eliminated);
const tlOf = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const isCreatureCard = (game, c) => /\bCreature\b/.test(tlOf(game, c));
const fitsCard = (game, card, alts) => { const d = definitionFor(game, card); return !!d && fitsTypeLineB113(d.typeLine, !!card.token, alts, d.colors || d.colorIdentity || []); };
const fitsDef = (game, defId, alts, token = false) => { const d = game.cardDefinitions?.[defId]; return !!d && fitsTypeLineB113(d.typeLine, token, alts, d.colors || d.colorIdentity || []); };
const allBattlefield = game => alive(game).flatMap(p => (p.deck?.battlefield || []).map(c => ({ c, p })));
const ctrlOf = (c, p) => c.controllerId || p.playerId;
const turnNo = game => Number(game.turnNumber || 0);

// ---- descriptors with riders ("creature with a +1/+1 counter on it", "creature named Mowu", "Thopters other than this creature") ----
function parseRichDesc(text) {
  let s = String(text || '').trim(), m;
  const extra = {};
  if ((m = s.match(/^(.+?) other than (?:this [a-z]+|SELF)$/i))) { extra.notSelf = true; s = m[1]; }
  if ((m = s.match(/^(.+?) named (.+)$/))) { extra.named = m[2].trim(); s = m[1]; }
  if ((m = s.match(/^(.+?) with (?:a|an|one or more) ([+\-\d/a-z]+ )?counters? on (?:it|them)$/i))) { extra.counter = (m[2] || '*').trim(); s = m[1]; }
  if ((m = s.match(/^(.+?) with (flying|decayed|defender|trample|haste|deathtouch|lifelink|toxic|vigilance|reach|menace|first strike|double strike)$/i))) { extra.keyword = m[2].toLowerCase(); s = m[1]; }
  if ((m = s.match(/^(.+?) with power (\w+) or (greater|less)$/i)) && cnt(m[2]) != null) { extra.power = { n: cnt(m[2]), less: /less/i.test(m[3]) }; s = m[1]; }
  if ((m = s.match(/^(.+?) with power greater than its base power$/i))) { extra.pumped = true; s = m[1]; }
  if ((m = s.match(/^face-down (.+)$/i))) { extra.faceDown = true; s = m[1]; }
  if ((m = s.match(/^(tapped|untapped|attacking|blocking) (.+)$/i))) { extra.state = m[1].toLowerCase(); s = m[2]; }
  if (/^outlaws?$/i.test(s)) return { alts: parseDescB113('Assassin or Mercenary or Pirate or Rogue or Warlock'), extra };
  if (/^commanders?$/i.test(s)) return { alts: parseDescB113('permanent'), extra: { ...extra, commander: true } };
  if (/^Ring-bearer$/i.test(s)) return { alts: parseDescB113('creature'), extra: { ...extra, ringBearer: true } };
  const alts = parseDescB113(s.replace(/^(?:a|an|another|one|the)\s+/i, ''));
  return alts ? { alts, extra } : null;
}
function richFits(game, card, player, spec, bindings) {
  if (!fitsCard(game, card, spec.alts)) return false;
  const x = spec.extra || {}, d = definitionFor(game, card);
  if (x.notSelf && card.instanceId === bindings?.sourceId) return false;
  if (x.named && String(d?.name || '').split(' // ')[0] !== x.named) return false;
  if (x.counter && !(x.counter === '*' ? Object.values(card.counters || {}).some(v => Number(v) > 0) : Number(card.counters?.[x.counter] || 0) > 0)) return false;
  if (x.keyword && !(new RegExp(`\\b${x.keyword}\\b`, 'i').test([...(d?.keywords || []), ...(card.temporaryEffects || []).filter(e => e?.kind === 'keyword').map(e => e.keyword), d?.oracleText || ''].join(' ')))) return false;
  if (x.power && !(x.power.less ? effectivePower(card, d, game) <= x.power.n : effectivePower(card, d, game) >= x.power.n)) return false;
  if (x.pumped && !(effectivePower(card, d, game) > Number(d?.power || 0))) return false;
  if (x.faceDown && !card.faceDown) return false;
  if (x.state === 'tapped' && !card.tapped) return false;
  if (x.state === 'untapped' && card.tapped) return false;
  if (x.state === 'attacking' && !(card.attacking || (game.combatState?.attackers || []).some(a => a.instanceId === card.instanceId))) return false;
  if (x.state === 'blocking' && !card.blocking) return false;
  if (x.commander && !(player?.commanders || []).some(k => k.cardId === card.definitionId) || x.commander && card.token) return false;
  if (x.ringBearer && !card.ringBearer && player?.ringBearerId !== card.instanceId) return false;
  return true;
}
const QTY = '(no|a|an|another|one or more|(\\w+) or more|(\\w+) or fewer|fewer than (\\w+)|exactly (\\w+)|at least (\\w+))';
function qty(m, base) {
  const w = String(m[base] || '').toLowerCase();
  if (w === 'no') return { op: 'eq', n: 0 };
  if (/^(?:a|an|another|one or more)$/.test(w)) return { op: 'ge', n: 1, another: w === 'another' };
  if (m[base + 1] != null && cnt(m[base + 1]) != null) return { op: 'ge', n: cnt(m[base + 1]) };
  if (m[base + 2] != null && cnt(m[base + 2]) != null) return { op: 'le', n: cnt(m[base + 2]) };
  if (m[base + 3] != null && cnt(m[base + 3]) != null) return { op: 'le', n: cnt(m[base + 3]) - 1 };
  if (m[base + 4] != null && cnt(m[base + 4]) != null) return { op: 'eq', n: cnt(m[base + 4]) };
  if (m[base + 5] != null && cnt(m[base + 5]) != null) return { op: 'ge', n: cnt(m[base + 5]) };
  return null;
}
const cmp = (v, q) => q.op === 'ge' ? v >= q.n : q.op === 'le' ? v <= q.n : v === q.n;
// batch 38 review: a card name after "named" keeps its letters ("creature named Keeper of Kookus" lost its s).
const pluralFix = s => { const i = String(s).search(/ named /); return i < 0 ? pluralFixHead(s) : pluralFixHead(String(s).slice(0, i)) + String(s).slice(i); };
const pluralFixHead = s => String(s).replace(/\bcreatures\b/gi, 'creature').replace(/\bpermanents\b/gi, 'permanent').replace(/\blands\b/gi, 'land').replace(/\bartifacts\b/gi, 'artifact').replace(/\benchantments\b/gi, 'enchantment').replace(/\b([A-Z][a-z]+)s\b/g, '$1');

// ---- the event log of the effect being resolved ----
const logOf = bindings => (bindings && bindings.__log) || [];
/** Excess damage dealt to permanents this way (CR 120.4a): damage beyond what was lethal before it (the event's `lethal`). */
export function excessB114(game, bindings) {
  return logOf(bindings).filter(e => (e.type === 'damage-permanent' || e.type === 'combat-damage-creature') && e.lethal != null && Number(e.amount) > 0)
    .reduce((a, e) => a + Math.max(0, Number(e.amount) - Number(e.lethal)), 0);
}
const typeLineOfEvent = (game, e) => String(e.typeLine || game.cardDefinitions?.[e.definitionId]?.typeLine || '');
function evFits(game, e, alts) { if (!alts) return true; const d = game.cardDefinitions?.[e.definitionId]; return fitsTypeLineB113(typeLineOfEvent(game, e), !!e.token, alts, d?.colors || d?.colorIdentity || []); }

const SELF = '(?:this (?:creature|permanent|artifact|enchantment|land|Equipment|Aura|Saga|Vehicle|planeswalker|card|spell|token|Spacecraft))';
const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5 };
const KW = 'flying|reach|trample|haste|vigilance|deathtouch|lifelink|menace|first strike|double strike|toxic|defender|hexproof|indestructible|mutate|decayed';

export function parseConditionB114(t0) {
  const t = String(t0 || '').trim().replace(/’/g, "'").replace(/^it's /i, 'it is ');
  let m, d;
  const one = parseConditionB114One(t);
  if (one) return one;
  // "A and B" / "A or B": both halves read on their own (anything earlier readers took as a whole is never split here).
  for (const [sep, test] of [[' and ', 'b114-and'], [' or ', 'b114-or']]) {
    const bits = t.split(sep);
    for (let k = 1; k < bits.length; k++) {
      const a = bits.slice(0, k).join(sep), b = bits.slice(k).join(sep);
      const pa = parseCondition(a), pb = parseCondition(b.replace(/^(?:if )/i, ''));
      if (pa && pb) return { test, parts: [pa, pb], iv: !!(pa.iv && pb.iv) };
    }
  }
  return null;
}
function parseConditionB114One(t0) {
  const t = normalizeSelfB113(String(t0 || '').trim()).replace(/^it's /i, 'it is ');
  let m, d;
  // ---- aliases of wordings read elsewhere ----
  if ((m = t.match(/^another (.+? died (?:under your control )?this turn)$/i))) { const c = parseCondition(`a ${m[1]}`); if (c) return c; }
  if (/^you cast (?:it|this spell|this creature) from anywhere other than your hand$/i.test(t)) return parseCondition('it was cast from anywhere other than your hand');
  if ((m = t.match(/^a player cast (\w+) or more spells last turn$/i)) && cnt(m[1]) != null) return { test: 'last-turn-spells', atLeast: cnt(m[1]) };
  // ---- this permanent's zone ----
  if ((m = t.match(/^this (?:permanent|card|creature) is in (?:the command zone|your graveyard|exile)(?: or on the battlefield)?$/i)) || /^this card is exiled$/i.test(t)) {
    const zones = [/command zone/i.test(t) ? 'commandZone' : /graveyard/i.test(t) ? 'graveyard' : 'exile', ...(/or on the battlefield/i.test(t) ? ['battlefield'] : [])];
    return { test: 'b114-src-zone', zones };
  }
  if (/^this permanent isn't a creature$/i.test(t)) return { test: 'b114-src-creature', not: true };
  // ---- that player / defending player ----
  if ((m = t.match(/^(that player|defending player) has (\w+) or (fewer|more) cards in hand$/i)) && cnt(m[2]) != null) return { test: 'b114-player-hand', who: /defending/i.test(m[1]) ? 'defending' : 'that', n: cnt(m[2]), more: /more/i.test(m[3]) };
  if (/^defending player is poisoned$/i.test(t)) return { test: 'b114-player-poisoned', who: 'defending' };
  if ((m = t.match(/^(that player|defending player) controls more lands than (you|each other player)$/i))) return { test: 'b114-player-more-lands', who: /defending/i.test(m[1]) ? 'defending' : 'that', each: /each/i.test(m[2]) };
  if ((m = t.match(/^that player didn't cast a (?:(creature|noncreature) )?spell this turn$/i))) return { test: 'b114-player-cast-none', alts: m[1] ? parseDescB113(m[1]) : null };
  if (/^that player had another land enter the battlefield under their control this turn$/i.test(t)) return { test: 'b114-player-lands-entered', n: 2 };
  if (/^it is not that player's turn$/i.test(t)) return { test: 'b114-not-player-turn' };
  if ((m = t.match(/^there are (\w+) (?:or more )?basic land types among lands (you|that player) control(?:s)?$/i)) && cnt(m[1]) != null) return { test: 'b114-domain', n: cnt(m[1]), who: /that/i.test(m[2]) ? 'that' : 'you', iv: true };
  if ((m = t.match(/^there are (\w+) or more mana values among cards in your graveyard$/i)) && cnt(m[1]) != null) return { test: 'b114-gy-mvs', n: cnt(m[1]), iv: true };
  if (/^an Aura you controlled was attached to it$/i.test(t)) return { test: 'b114-aura-was-mine' };
  if (/^this creature didn't attack or come under your control this turn$/i.test(t)) return { test: 'b114-src-quiet', iv: true };
  // ---- this turn: hands and graveyards ----
  if (/^a permanent was (?:returned|put) (?:to|into) your hand from the battlefield this turn$/i.test(t)) return { test: 'b114-to-hand-turn', iv: true };
  if ((m = t.match(/^(?:a|an) (.+?) card was put into your graveyard from anywhere this turn$/i)) && (d = parseDescB113(m[1]))) return { test: 'b114-gy-any-turn', alts: d, iv: true };
  // ---- this ability, counted this turn ----
  if ((m = t.match(/^this is the (first|second|third|fourth|fifth) time this ability has resolved this turn$/i))) return { test: 'b114-ability-count', n: ORD[m[1].toLowerCase()], exact: true, key: t.toLowerCase() };
  if ((m = t.match(/^this ability has been activated (\w+) or more times this turn$/i)) && cnt(m[1]) != null) return { test: 'b114-ability-count', n: cnt(m[1]), exact: false, key: t.toLowerCase() };
  // ---- you control / your opponents control ----
  if ((m = t.match(new RegExp(`^you (don't |do not )?control ${QTY} (.+)$`, 'i'))) && !/ that | this turn$| among |(?<!other| greater) than |\band\b.*\b(?:have|has)\b/i.test(m[8].replace(/power greater than its base power$/i, 'POWERUP'))) {
    const q = qty(m, 2), spec = parseRichDesc(pluralFix(m[8]));
    if (q && spec) return { test: 'b114-control', q: m[1] ? { op: 'eq', n: 0 } : q, spec, other: !!q.another, iv: true };
  }
  if ((m = t.match(/^(your opponents control|no opponent controls|an opponent controls|defending player controls) (no|a|an|one or more) (.+)$/i)) && (d = parseRichDesc(pluralFix(m[3])))) {
    const none = /^no$/i.test(m[2]) || /^no opponent/i.test(m[1]);   // b140B: was /^no /, never true (m[2] is just "no"), so "controls no X" read as "controls an X"
    return { test: 'b114-opp-control', spec: d, none, who: /defending/i.test(m[1]) ? 'defending' : 'opps', iv: true };
  }
  if (/^you control a commander$/i.test(t)) return { test: 'b114-control', q: { op: 'ge', n: 1 }, spec: parseRichDesc('commander'), iv: true };
  if ((m = t.match(/^you control (fewer|more) (creatures|lands|artifacts|permanents) than (an opponent|each opponent)$/i))) return { test: 'b114-control-vs', fewer: /fewer/i.test(m[1]), filter: pluralFix(m[2]), each: /each/i.test(m[3]), iv: true };
  if ((m = t.match(/^(?:you control|there are) (\w+) or more creatures that share a creature type$/i)) && cnt(m[1]) != null) return { test: 'b114-share-type', n: cnt(m[1]), iv: true };
  if (/^you control (?:a creature with the greatest power among creatures on the battlefield|each creature on the battlefield with the greatest power)$/i.test(t)) return { test: 'b114-greatest-power', each: /^you control each/i.test(t), iv: true };
  if ((m = t.match(/^you control (\w+) or more permanents you don't own$/i)) && cnt(m[1]) != null) return { test: 'b114-not-own', n: cnt(m[1]), iv: true };
  if ((m = t.match(/^you control (\w+) or more creatures that each have toughness greater than their power$/i)) && cnt(m[1]) != null) return { test: 'b114-tough-gt-power', n: cnt(m[1]), iv: true };
  if (/^all nonland permanents you control are white$/i.test(t)) return { test: 'b114-all-color', color: 'W', iv: true };
  // ---- the battlefield ----
  if ((m = t.match(/^there are (no|\w+ or more|\w+ or fewer) (.+?) on the battlefield$/i)) && (d = parseRichDesc(pluralFix(m[2])))) {
    const w = m[1].toLowerCase(), q = w === 'no' ? { op: 'eq', n: 0 } : /more/.test(w) ? { op: 'ge', n: cnt(w.split(' ')[0]) } : { op: 'le', n: cnt(w.split(' ')[0]) };
    if (q.n != null) return { test: 'b114-battlefield', q, spec: d, iv: true };
  }
  if ((m = t.match(/^(?:a|an) (.+?) is on the battlefield$/i)) && (d = parseRichDesc(m[1]))) return { test: 'b114-battlefield', q: { op: 'ge', n: 1 }, spec: d, iv: true };
  if ((m = t.match(/^(?:a|an) ([A-Z][a-z]+) is attacking$/)) && (d = parseRichDesc(`attacking ${m[1]}`))) return { test: 'b114-battlefield', q: { op: 'ge', n: 1 }, spec: d, iv: true };
  // ---- this turn ----
  if (/^you(?:'ve| have) committed a crime this turn$/i.test(t)) return { test: 'b114-tally', key: 'crimes', who: 'you', n: 1, iv: true };
  if ((m = t.match(/^you cycled (\w+) or more cards this turn$/i)) && cnt(m[1]) != null) return { test: 'b114-tally', key: 'cycled', who: 'you', n: cnt(m[1]), iv: true };
  if (/^you(?:'ve| have) scried or surveilled this turn$/i.test(t)) return { test: 'b114-tally', key: 'scried', who: 'you', n: 1, iv: true };
  if (/^you(?:'ve| have) activated a loyalty ability this turn$/i.test(t)) return { test: 'b114-tally', key: 'loyalty', who: 'you', n: 1, iv: true };
  if (/^you created a token this turn$/i.test(t)) return { test: 'b114-tally', key: 'tokens', who: 'you', n: 1, iv: true };
  if ((m = t.match(/^you(?:'ve| have)? discarded (?:a|one or more) cards? this turn$/i))) return { test: 'b114-tally', key: 'discards', who: 'you', n: 1, iv: true };
  if (/^a player discarded a card this turn$/i.test(t)) return { test: 'b114-tally', key: 'discards', who: 'any', n: 1, iv: true };
  if ((m = t.match(/^you(?:'ve)? drew (\w+) or more cards this turn$/i)) && cnt(m[1]) != null) return { test: 'b114-tally', key: 'draws', who: 'you', n: cnt(m[1]), iv: true };
  if (/^you(?:'ve| have) drawn more than one card this turn$/i.test(t)) return { test: 'b114-tally', key: 'draws', who: 'you', n: 2, iv: true };
  if ((m = t.match(/^you were dealt (\w+) or more damage this turn$/i)) && cnt(m[1]) != null) return { test: 'b114-tally', key: 'dealtTo', who: 'you', n: cnt(m[1]), iv: true };
  if (/^you didn't lose life this turn$/i.test(t)) return { test: 'b114-tally', key: 'lifeLost', who: 'you', n: 1, not: true, iv: true };
  if (/^you lost life last turn$/i.test(t)) return { test: 'b114-tally', key: 'lifeLost', who: 'you', n: 1, last: true, iv: true };
  if (/^an opponent lost life last turn$/i.test(t)) return { test: 'b114-tally', key: 'lifeLost', who: 'opp', n: 1, last: true, iv: true };
  if (/^you didn't play a land this turn$/i.test(t)) return { test: 'b114-land-played', not: true, iv: true };
  if ((m = t.match(/^you sacrificed (?:a|an) (.+?) this turn$/i)) && (d = /^permanent$/i.test(m[1]) ? parseDescB113('permanent') : parseDescB113(m[1]))) return { test: 'b114-sacrificed-turn', alts: d, iv: true };
  if ((m = t.match(/^you sacrificed (\w+) or more (.+?) this turn$/i)) && cnt(m[1]) != null && (d = parseDescB113(pluralFix(m[2])))) return { test: 'b114-sacrificed-turn', alts: d, n: cnt(m[1]), iv: true };
  if (/^no creatures died this turn$/i.test(t)) return { test: 'b114-none-died', iv: true };
  if (/^no permanents left the battlefield this turn$/i.test(t)) return { test: 'b114-none-left', iv: true };
  if ((m = t.match(/^(?:a|an) (.+?) died under an opponent's control this turn$/i)) && (d = parseDescB113(m[1]))) return { test: 'b114-died-opp', alts: d, iv: true };
  if ((m = t.match(/^(?:a|an) (.+?) entered the battlefield under an opponent's control this turn$/i)) && (d = parseDescB113(m[1]))) return { test: 'b114-entered-opp', alts: d, iv: true };
  if ((m = t.match(/^(?:a|an) (.+?) (?:was|were) put into (your|a) graveyard from the battlefield this turn$/i)) && (d = parseDescB113(m[1]))) return { test: 'b114-gy-from-bf', alts: d, mine: /your/i.test(m[2]), iv: true };
  if (/^a \+1\/\+1 counter was put on a permanent under your control this turn$/i.test(t)) return { test: 'b114-counter-on-mine', iv: true };
  if (/^you put a counter on this creature this turn$/i.test(t)) return { test: 'b114-counter-on-self', iv: true };
  if ((m = t.match(/^you(?:'ve| have) cast (\w+) or more (instant and sorcery|instant or sorcery|creature|noncreature|artifact|enchantment) spells this turn$/i)) && cnt(m[1]) != null) return { test: 'b114-cast-n', n: cnt(m[1]), alts: parseDescB113(m[2].replace(/ and /, ' or ')), iv: true };
  if ((m = t.match(/^you(?:'ve| have) cast a spell with mana value (\w+) or greater this turn$/i)) && cnt(m[1]) != null) return { test: 'b114-cast-mv', n: cnt(m[1]), iv: true };
  if ((m = t.match(/^(?:it is|it was) the (second|third) (creature |noncreature |instant or sorcery )?spell you(?:'ve)? cast this turn$/i))) return { test: 'b114-cast-nth', n: ORD[m[1].toLowerCase()], alts: m[2] ? parseDescB113(m[2].trim()) : null };
  if (/^this creature was dealt damage this turn$/i.test(t)) return { test: 'b114-src-dealt', iv: true };
  if (/^this creature didn't enter the battlefield this turn$/i.test(t)) return { test: 'b114-src-entered', not: true, iv: true };
  if (/^this creature attacked or blocked this turn$/i.test(t)) return { test: 'b114-src-fought', iv: true };
  // ---- this permanent ----
  if ((m = t.match(new RegExp(`^${SELF} (?:has|had) no ([+\\-\\d/a-z]+) counters on it$`, 'i')))) return { test: 'b114-src-counters', counter: m[1].toLowerCase(), op: 'eq', n: 0 };
  if ((m = t.match(new RegExp(`^there are no ([+\\-\\d/a-z]+) counters on ${SELF}$`, 'i')))) return { test: 'b114-src-counters', counter: m[1].toLowerCase(), op: 'eq', n: 0 };
  if ((m = t.match(new RegExp(`^${SELF} (?:has|had) (?:a|an) ([+\\-\\d/a-z]+) counter on it$`, 'i')))) return { test: 'b114-src-counters', counter: m[1].toLowerCase(), op: 'ge', n: 1 };
  if ((m = t.match(new RegExp(`^${SELF} doesn't have (?:a|an) ([+\\-\\d/a-z]+) counter on it$`, 'i')))) return { test: 'b114-src-counters', counter: m[1].toLowerCase(), op: 'eq', n: 0 };
  if ((m = t.match(new RegExp(`^${SELF} has (\\w+) or fewer ([+\\-\\d/a-z]+) counters on it$`, 'i'))) && cnt(m[1]) != null) return { test: 'b114-src-counters', counter: m[2].toLowerCase(), op: 'le', n: cnt(m[1]) };
  if ((m = t.match(new RegExp(`^${SELF} has fewer than (\\w+) ([+\\-\\d/a-z]+) counters on it$`, 'i'))) && cnt(m[1]) != null) return { test: 'b114-src-counters', counter: m[2].toLowerCase(), op: 'le', n: cnt(m[1]) - 1 };
  if ((m = t.match(new RegExp(`^${SELF} isn't a creature$`, 'i')))) return { test: 'b114-src-creature', not: true };
  if ((m = t.match(new RegExp(`^${SELF} is monstrous$`, 'i')))) return { test: 'b114-src-flag', flag: 'monstrous' };
  if ((m = t.match(new RegExp(`^${SELF}'s power is (\\w+) or (?:more|greater)$`, 'i'))) && cnt(m[1]) != null) return { test: 'b113-src-stat', stat: 'power', n: cnt(m[1]), less: false };
  if ((m = t.match(new RegExp(`^${SELF} is enchanted by (\\w+) or more Auras$`, 'i'))) && cnt(m[1]) != null) return { test: 'b114-src-auras', n: cnt(m[1]) };
  if ((m = t.match(/^(enchanted|equipped) (creature|permanent) is (?:a |an )?(.+)$/i))) {
    const host = m[1].toLowerCase(), body = m[3].trim();
    if (/^(tapped|untapped)$/i.test(body)) return { test: 'b114-host-state', host, state: body.toLowerCase() };
    if ((d = parseDescB113(`${m[2]} ${body}`.replace(/^(creature|permanent) (white|blue|black|red|green)$/i, '$2 $1'))) || (d = parseDescB113(body))) return { test: 'b114-host-is', host, alts: d };
  }
  if ((m = t.match(/^(enchanted|equipped) creature has (\w[\w ]*)$/i)) && new RegExp(`^(?:${KW})$`, 'i').test(m[2])) return { test: 'b114-host-kw', host: m[1].toLowerCase(), keyword: m[2].toLowerCase() };
  if ((m = t.match(/^(enchanted|equipped) creature's power is (\w+) or greater$/i)) && cnt(m[2]) != null) return { test: 'b114-host-power', host: m[1].toLowerCase(), n: cnt(m[2]) };
  // ---- you: hand, library, graveyard, life ----
  if (/^you have (?:a|one or more) cards? in (?:your )?hand$/i.test(t)) return { test: 'b114-zone-count', zone: 'hand', q: { op: 'ge', n: 1 }, iv: true };
  if (/^you have no cards in (?:your )?hand$/i.test(t)) return { test: 'b114-zone-count', zone: 'hand', q: { op: 'eq', n: 0 }, iv: true };
  if ((m = t.match(/^you have (\w+) or more cards in your library$/i)) && cnt(m[1]) != null) return { test: 'b114-zone-count', zone: 'remainingLibrary', q: { op: 'ge', n: cnt(m[1]) }, iv: true };
  if ((m = t.match(/^(\w+) or more cards are in your graveyard$/i)) && cnt(m[1]) != null) return { test: 'b114-zone-count', zone: 'graveyard', q: { op: 'ge', n: cnt(m[1]) }, iv: true };
  if ((m = t.match(/^(\w+) or more (.+?) cards are in your graveyard$/i)) && cnt(m[1]) != null && (d = parseDescB113(m[2]))) return { test: 'b114-zone-count', zone: 'graveyard', alts: d, q: { op: 'ge', n: cnt(m[1]) }, iv: true };
  if ((m = t.match(/^there are fewer than (\w+) (.+?) cards in your graveyard$/i)) && cnt(m[1]) != null && (d = parseDescB113(m[2]))) return { test: 'b114-zone-count', zone: 'graveyard', alts: d, q: { op: 'le', n: cnt(m[1]) - 1 }, iv: true };
  if ((m = t.match(/^there(?:'s| is) (?:a|an) (.+?) card in your graveyard$/i)) && (d = parseDescB113(m[1]))) return { test: 'b114-zone-count', zone: 'graveyard', alts: d, q: { op: 'ge', n: 1 }, iv: true };
  if ((m = t.match(/^your life total is less than (\w+)$/i)) && cnt(m[1]) != null) return { test: 'b113-life', op: 'le', n: cnt(m[1]) - 1, iv: true };
  if ((m = t.match(/^(?:that player|they) (?:has|have) (\w+) or less life$/i)) && cnt(m[1]) != null) return { test: 'b114-that-player-life', n: cnt(m[1]) };
  if (/^that player is you$/i.test(t)) return { test: 'b114-that-player-you' };
  if (/^you have a full party$/i.test(t)) return { test: 'b114-full-party', iv: true };
  if ((m = t.match(/^your team controls (another|a|an) (.+)$/i)) && (d = parseRichDesc(m[2]))) return { test: 'b114-control', q: { op: 'ge', n: 1 }, spec: d, other: /another/i.test(m[1]), iv: true };
  if (/^your team gained life this turn$/i.test(t)) return { test: 'gained-life', min: 1 };
  // ---- combat ----
  if (/^it is the first combat phase of the turn$/i.test(t)) return { test: 'b114-first-combat', iv: true };
  if (/^you didn't attack with a creature this turn$/i.test(t)) return { test: 'b113-attacked', not: true, iv: true };
  if ((m = t.match(/^you attacked with creatures with total power (\w+) or greater this combat$/i)) && cnt(m[1]) != null) return { test: 'b114-attack-power', n: cnt(m[1]), iv: true };
  if (/^this creature dealt damage to an opponent this turn$/i.test(t)) return { test: 'b114-src-hit-opp', iv: true };
  if (/^you had another creature enter the battlefield under your control last turn$/i.test(t)) return { test: 'b114-entered-last', iv: true };
  // ---- the sacrificed one ----
  if ((m = t.match(/^the sacrificed (creature|permanent|artifact|land|enchantment) was (?:a |an )?(.+)$/i)) && (d = parseDescB113(m[2]))) return { test: 'b114-sacrificed-is', alts: d };
  // ---- the card "it" / "that creature" is ----
  const R = "(?:it|that (?:creature|permanent|card|artifact|land|enchantment|token))";
  if ((m = t.match(new RegExp(`^the card's (.+)$`, 'i')))) { const c = parseCondition(`that card's ${m[1]}`); if (c) return c; }
  if ((m = t.match(new RegExp(`^${R} (?:was|is) a token$`, 'i')))) return { test: 'b114-ref-token' };
  if ((m = t.match(new RegExp(`^${R} (?:wasn't|isn't|was not|is not) a token$`, 'i')))) return { test: 'b114-ref-token', not: true };
  if ((m = t.match(new RegExp(`^${R} had (?:a|one or more) counters? on it$`, 'i')))) return { test: 'b114-ref-counters' };
  if ((m = t.match(new RegExp(`^${R} entered (?:the battlefield )?this turn$`, 'i')))) return { test: 'b114-ref-entered' };
  if ((m = t.match(new RegExp(`^${R} (was|wasn't) dealt damage this turn$`, 'i')))) return { test: 'b114-ref-dealt', not: /n't/.test(m[1]) };
  if ((m = t.match(new RegExp(`^${R} dealt combat damage to a player this turn$`, 'i')))) return { test: 'b114-ref-hit-player' };
  if ((m = t.match(new RegExp(`^${R} had (power|toughness) (\\w+) or (less|greater)$`, 'i'))) && cnt(m[2]) != null) return { test: 'b113-ref-stat', stat: m[1].toLowerCase(), n: cnt(m[2]), less: /less/i.test(m[3]), bind: 'lastTarget' };
  if ((m = t.match(new RegExp(`^(?:its|that creature's) (power|toughness) was (\\w+) or (less|greater)$`, 'i'))) && cnt(m[2]) != null) return { test: 'b113-ref-stat', stat: m[1].toLowerCase(), n: cnt(m[2]), less: /less/i.test(m[3]), bind: 'lastTarget' };
  if ((m = t.match(new RegExp(`^${R} has (power|toughness) (\\w+) or (less|greater)$`, 'i'))) && cnt(m[2]) != null) return { test: 'b113-ref-stat', stat: m[1].toLowerCase(), n: cnt(m[2]), less: /less/i.test(m[3]), bind: 'lastTarget' };
  if ((m = t.match(new RegExp(`^${R} is (\\d+)/(\\d+)$`, 'i')))) return { test: 'b114-ref-pt', p: Number(m[1]), t: Number(m[2]) };
  if ((m = t.match(new RegExp(`^${R} (?:is|was) (enchanted or equipped|enchanted|equipped)$`, 'i'))) || (m = t.match(/^it is (enchanted or equipped|enchanted|equipped)$/i))) return { test: 'b114-ref-attached', what: m[1].toLowerCase() };
  if ((m = t.match(new RegExp(`^${R} (has|doesn't have|didn't have|had) (${KW})$`, 'i')))) return { test: 'b114-ref-kw', keyword: m[2].toLowerCase(), not: /n't/.test(m[1]) };
  if ((m = t.match(/^that creature's power is greater than this creature's(?: power)?$/i))) return { test: 'b114-ref-vs-self', mode: 'power' };
  if ((m = t.match(/^(?:that creature|it) has greater power or toughness than this creature$/i)) || /^its power is greater than this creature's power or its toughness is greater than this creature's toughness$/i.test(t)) return { test: 'b114-ref-vs-self', mode: 'either' };
  if ((m = t.match(/^you controlled (?:it|that (?:permanent|creature|artifact|enchantment|land))$/i))) return { test: 'b114-ref-controlled', who: 'you' };
  if ((m = t.match(/^you control (?:that creature|that permanent|it)$/i))) return { test: 'b114-ref-control-now', who: 'you' };
  if ((m = t.match(/^an opponent controls (?:that creature|that permanent|it)$/i))) return { test: 'b114-ref-control-now', who: 'opp' };
  // ---- "this way": what this effect has done ----
  if (/^you (?:didn't|did not) put a card into your hand this way$/i.test(t)) return { test: 'b114-way-zone', to: 'hand', who: 'you', not: true };
  if ((m = t.match(/^you put (?:a|an) (?:(.+?) )?card into your hand this way$/i)) && (!m[1] || (d = parseDescB113(m[1])))) return { test: 'b114-way-zone', to: 'hand', who: 'you', alts: m[1] ? d : null };
  if (/^you draw one or more cards this way$/i.test(t)) return { test: 'b114-way-ev', type: 'draw', who: 'you' };
  if (/^you didn't draw cards this way$/i.test(t)) return { test: 'b114-way-ev', type: 'draw', who: 'you', not: true };
  if (/^you didn't put a card onto the battlefield this way$/i.test(t)) return { test: 'b114-way-zone', to: 'battlefield', not: true };
  if ((m = t.match(/^you put (?:a|an) (.+?) onto the battlefield this way$/i)) && (d = parseDescB113(m[1]))) return { test: 'b114-way-zone', to: 'battlefield', alts: d };
  if ((m = t.match(/^(you|that player) discard(?:ed|s) (?:a|an) (?:(.+?) )?card this way$/i)) && (!m[2] || (d = parseDescB113(m[2])))) return { test: 'b114-way-ev', type: 'discard', who: /you/i.test(m[1]) ? 'you' : 'any', alts: m[2] ? d : null };
  if ((m = t.match(/^(?:at least one |an? )(.+?) card (?:was|is) milled this way$/i)) && (d = parseDescB113(m[1]))) return { test: 'b114-way-ev', type: 'mill', who: 'any', alts: d };
  if ((m = t.match(/^(?:at least one |an? )(.+?) card (?:was|is) put into (?:a|your|their) graveyard this way$/i)) && (d = parseDescB113(m[1]))) return { test: 'b114-way-zone', to: 'graveyard', alts: d };
  if ((m = t.match(/^(?:at least one |an? )(.+?)(?: card)? (?:was|is) (?:put into exile|exiled) this way$/i)) && (d = parseDescB113(m[1]))) return { test: 'b114-way-zone', to: 'exile', alts: d };
  if ((m = t.match(/^(?:a|an|another) (.+?) was returned (?:to (?:your|its owner's) hand )?this way$/i)) && (d = parseDescB113(m[1]))) return { test: 'b114-way-zone', to: 'hand', alts: d, fromBattlefield: true };
  if ((m = t.match(/^(?:a|an) (.+?) is destroyed this way$/i)) && (d = parseDescB113(m[1]))) return { test: 'b114-way-zone', to: 'graveyard', alts: d, fromBattlefield: true, destroyed: true };
  if ((m = t.match(/^you sacrificed (?:a|an) (.+?) this way$/i)) && (d = parseDescB113(m[1]))) return { test: 'b114-way-ev', type: 'sacrificed', who: 'you', alts: d };
  if (/^(?:a|that) player is dealt damage this way$/i.test(t)) return { test: 'b114-way-damage', to: 'player' };
  if ((m = t.match(/^(?:a|an) (.+?) is dealt damage this way$/i)) && (d = parseDescB113(m[1].replace(/^non(white|blue|black|red|green) permanent$/i, 'non$1 permanent')) || /^non(white|blue|black|red|green) permanent$/i.test(m[1]))) return { test: 'b114-way-damage', to: 'permanent', alts: d || null, notColor: (m[1].match(/^non(white|blue|black|red|green)/i) || [])[1]?.toLowerCase() || null };
  if ((m = t.match(/^excess damage was dealt (?:to (?:a|that) (creature|permanent) )?this way$/i)) || /^excess damage was dealt this way$/i.test(t)) return { test: 'b114-way-excess' };
  if (/^you lost life this way$/i.test(t)) return { test: 'b114-way-ev', type: 'life-lost', who: 'you' };
  if ((m = t.match(/^you put (\w+) or more \+1\/\+1 counters on creatures this way$/i)) && cnt(m[1]) != null) return { test: 'b114-way-counters', n: cnt(m[1]) };
  if ((m = t.match(/^two cards that share a card type are discarded this way$/i))) return { test: 'b114-way-share-type', type: 'discard' };
  return null;
}

// ---- tallies kept for batch 1 (called from triggers.js tallyTurn for every event) ----
export function tallyB114(game, event) {
  tallyB213B(game, event);   // b213B: lands that entered this turn
  noteCombatB211C(game, event);   // b211C: who was dealt combat damage this turn, and by what
  const type = event?.type, turn = turnNo(game);
  if (!game.b114Tally || game.b114Tally.turn !== turn) { if (game.b114Tally) game.prevB114Tally = game.b114Tally; game.b114Tally = { turn, active: game.activePlayerId || null }; }
  const t = game.b114Tally, bump = (k, id, n = 1) => { if (!id) return; t[k] = t[k] || {}; t[k][id] = Number(t[k][id] || 0) + Number(n); };
  const push = (k, row) => { t[k] = t[k] || []; t[k].push(row); };
  if (type === 'crime') bump('crimes', event.playerId);
  else if (type === 'cycled') bump('cycled', event.playerId);
  else if (type === 'scry' || type === 'surveil') bump('scried', event.playerId);
  else if (type === 'ability-activated') { const d = game.cardDefinitions?.[event.definitionId]; if (/\bPlaneswalker\b/.test(d?.typeLine || '')) bump('loyalty', event.controllerId); bump('activations', `${event.sourceId}`); }
  else if (type === 'token-created') bump('tokens', event.controllerId || event.playerId);
  else if (type === 'discard') bump('discards', event.playerId);
  else if (type === 'draw') bump('draws', event.playerId);
  else if (type === 'life-lost') bump('lifeLost', event.playerId, event.amount || 1);
  else if (type === 'damage-player' || type === 'combat-damage-player') { if (type === 'combat-damage-player') bump('combatB184C', event.playerId, event.amount || 0); /* b184C: Sidequest Blitzball */ if (Number(event.amount) > 0) { bump('dealtTo', event.playerId, event.amount); bump('lifeLost', event.playerId, event.amount); } }
  else if (type === 'sacrificed') push('sacrificed', { controllerId: event.controllerId, typeLine: String(event.typeLine || ''), token: !!event.token, definitionId: event.definitionId });
  else if (type === 'zone-change' && event.to === 'hand' && event.from === 'battlefield') push('toHand', { ownerId: event.ownerId, controllerId: event.controllerId });
  else if (type === 'zone-change' && event.to === 'graveyard') push('toGraveyard', { id: event.sourceId, from: event.from, ownerId: event.ownerId, controllerId: event.controllerId, typeLine: String(event.typeLine || ''), definitionId: event.definitionId, token: !!event.token });
  else if (type === 'counter-added' && Number(event.amount) > 0) push('counters', { targetId: event.targetId || event.sourceId, sourceId: event.sourceId, counter: event.counter, controllerId: event.controllerId || null });
  else if (type === 'damage-permanent' || type === 'combat-damage-creature') { if (Number(event.amount) > 0 && event.targetId) bump('dealtToCard', event.targetId, event.amount); }
  else if (type === 'attacks' || type === 'blocks') bump('fought', event.sourceId || event.blockerId);
}
const tally = game => (game.b114Tally?.turn === turnNo(game) ? game.b114Tally : {});
const lastTally = game => (game.prevB114Tally?.turn === turnNo(game) - 1 ? game.prevB114Tally : {});
const tallied = (T, key, who, controllerId) => { const o = T[key] || {}; return who === 'you' ? Number(o[controllerId] || 0) : who === 'opp' ? Object.entries(o).filter(([k]) => k !== controllerId).reduce((a, [, v]) => Math.max(a, Number(v)), 0) : Object.values(o).reduce((a, v) => a + Number(v), 0); };

// ---- the card "it" is (as effects-b113.js refIdB113: the target, the revealed or moved card, the trigger's card) ----
function refIdB114(bindings) {
  const lastMoved = [].concat(bindings.lastMoved || []).slice(-1)[0];
  return bindings.target0 || bindings.revealedTop || [].concat(bindings.lastLinkedMoved || []).slice(-1)[0] || lastMoved || bindings.eventCard || bindings.thatCard || null;
}
const whoPlayer = (game, who, bindings) => playerById(game, who === 'defending' ? (bindings.eventDefender || bindings.defendingPlayer || game.combatState?.attackers?.find(a => a.instanceId === bindings.sourceId)?.defenderId) : (bindings.player0 || bindings.eventPlayer));
// ---- evaluation ----
export function conditionHoldsB114(game, controllerId, effect, bindings = {}) {
  const me = playerById(game, controllerId), turn = turnNo(game);
  const T = tally(game), TT = game.turnTally?.turn === turn ? game.turnTally : {};
  const src = () => locateCardInGame(game, bindings.sourceId)?.card || null;
  switch (effect.test) {
    case 'b114-ability-count': {
      // Counted as the condition is read: each resolution of this ability reads it once.
      if (!game.b114Res || game.b114Res.turn !== turn) game.b114Res = { turn, n: {} };
      const k = `${bindings.sourceId || ''}|${effect.key}`;
      // once per resolution, however often the condition is read (an "instead" pair reads it twice)
      if (!bindings.__b114Counted) Object.defineProperty(bindings, '__b114Counted', { value: new Set(), enumerable: false, configurable: true });
      if (!bindings.__b114Counted.has(k)) { bindings.__b114Counted.add(k); game.b114Res.n[k] = Number(game.b114Res.n[k] || 0) + 1; }
      return effect.exact ? game.b114Res.n[k] === effect.n : game.b114Res.n[k] >= effect.n;
    }
    case 'b114-control': {
      const mine = (me?.deck?.battlefield || []).filter(c => richFits(game, c, me, effect.spec, bindings) && !(effect.other && c.instanceId === bindings.sourceId));
      return cmp(mine.length, effect.q);
    }
    case 'b114-opp-control': {
      const opps = effect.who === 'defending' ? [playerById(game, bindings.defendingPlayer || bindings.eventDefender || game.combatState?.attackers?.find(a => a.instanceId === bindings.sourceId)?.defenderId)].filter(Boolean) : alive(game).filter(p => p.playerId !== controllerId);
      const n = opps.reduce((a, p) => a + (p.deck?.battlefield || []).filter(c => richFits(game, c, p, effect.spec, bindings)).length, 0);
      return effect.none ? n === 0 : n > 0;
    }
    case 'b114-control-vs': {
      const f = new RegExp(`\\b${effect.filter}\\b`, 'i'), n = p => (p.deck?.battlefield || []).filter(c => effect.filter === 'permanent' || f.test(tlOf(game, c))).length, mine = n(me || { deck: {} });
      const others = alive(game).filter(p => p.playerId !== controllerId), ok = p => effect.fewer ? mine < n(p) : mine > n(p);
      return effect.each ? others.length > 0 && others.every(ok) : others.some(ok);
    }
    case 'b114-share-type': {
      const by = new Map();
      for (const c of (me?.deck?.battlefield || []).filter(c => isCreatureCard(game, c))) for (const s of new Set(String(tlOf(game, c).split('—')[1] || '').trim().split(/\s+/).filter(Boolean))) by.set(s, (by.get(s) || 0) + 1);
      return [...by.values()].some(v => v >= effect.n);
    }
    case 'b114-greatest-power': {
      const all = allBattlefield(game).filter(x => isCreatureCard(game, x.c)), pw = x => effectivePower(x.c, definitionFor(game, x.c), game);
      if (!all.length) return false;
      const top = Math.max(...all.map(pw)), best = all.filter(x => pw(x) === top);
      return effect.each ? best.every(x => ctrlOf(x.c, x.p) === controllerId) : best.some(x => ctrlOf(x.c, x.p) === controllerId);
    }
    case 'b114-not-own': return (me?.deck?.battlefield || []).filter(c => c.ownerId && c.ownerId !== controllerId).length >= effect.n;
    case 'b114-tough-gt-power': return (me?.deck?.battlefield || []).filter(c => isCreatureCard(game, c) && effectiveToughness(c, definitionFor(game, c), game) > effectivePower(c, definitionFor(game, c), game)).length >= effect.n;
    case 'b114-all-color': return (me?.deck?.battlefield || []).filter(c => !/\bLand\b/.test(tlOf(game, c))).every(c => (definitionFor(game, c)?.colors || []).includes(effect.color));
    case 'b114-battlefield': return cmp(allBattlefield(game).filter(x => richFits(game, x.c, x.p, effect.spec, bindings)).length, effect.q);
    case 'b114-tally': {
      const v = tallied(effect.last ? lastTally(game) : T, effect.key, effect.who, controllerId);
      return effect.not ? v < effect.n : v >= effect.n;
    }
    case 'b114-land-played': { const v = Number(me?.counters?.landsPlayedThisTurn || 0) > 0; return effect.not ? !v : v; }
    case 'b114-sacrificed-turn': return (T.sacrificed || []).filter(r => r.controllerId === controllerId && fitsTypeLineB113(r.typeLine, r.token, effect.alts, game.cardDefinitions?.[r.definitionId]?.colors || [])).length >= (effect.n || 1);
    case 'b114-none-died': return !(TT.died || []).length && !(game.creaturesDied?.turn === turn && Number(game.creaturesDied.n || 0) > 0);
    case 'b114-none-left': return !(TT.left || []).length;
    case 'b114-died-opp': return (TT.died || []).some(r => r.controllerId && r.controllerId !== controllerId && fitsTypeLineB113(r.typeLine, r.token, effect.alts, []));
    case 'b114-entered-opp': return (TT.entered || []).some(r => r.controllerId && r.controllerId !== controllerId && fitsTypeLineB113(r.typeLine, r.token, effect.alts, []));
    case 'b114-gy-from-bf': return (T.toGraveyard || []).some(r => r.from === 'battlefield' && (!effect.mine || r.ownerId === controllerId) && fitsTypeLineB113(r.typeLine, r.token, effect.alts, []));
    case 'b114-counter-on-mine': return (T.counters || []).some(r => r.counter === '+1/+1' && (me?.deck?.battlefield || []).some(c => c.instanceId === r.targetId));
    case 'b114-counter-on-self': return (T.counters || []).some(r => r.targetId === bindings.sourceId && (!r.controllerId || r.controllerId === controllerId));
    case 'b114-cast-n': return (me?.counters?.castThisTurn || []).filter(s => !effect.alts || fitsTypeLineB113(s.typeLine, false, effect.alts, s.colors || [])).length >= effect.n;
    case 'b114-cast-mv': return (me?.counters?.castThisTurn || []).some(s => Number(s.manaValue || 0) >= effect.n);
    case 'b114-cast-nth': {
      const list = (me?.counters?.castThisTurn || []).filter(s => !effect.alts || fitsTypeLineB113(s.typeLine, false, effect.alts, s.colors || []));
      return list.length === effect.n;
    }
    case 'b114-src-dealt': return Number((T.dealtToCard || {})[bindings.sourceId] || 0) > 0 || Number(src()?.damageMarked || 0) > 0;
    case 'b114-src-entered': { const v = Number(src()?.enteredTurn ?? -1) === turn; return effect.not ? !v : v; }
    case 'b114-src-fought': return Number((T.fought || {})[bindings.sourceId] || 0) > 0 || !!src()?.attacking || !!src()?.blocking;
    case 'b114-src-counters': { const c = src(); if (!c) return false; const v = Number(c.counters?.[effect.counter] || 0); return cmp(v, { op: effect.op, n: effect.n }); }
    case 'b114-src-creature': { const c = src(); const v = !!c && /\bCreature\b/.test(tlOf(game, c)) || (c?.temporaryEffects || []).some(e => e?.kind === 'animate' || e?.kind === 'becomes-creature'); return effect.not ? !v : v; }
    case 'b114-src-flag': return !!src()?.[effect.flag];
    case 'b114-src-auras': return allBattlefield(game).filter(x => x.c.attachedTo === bindings.sourceId && /\bAura\b/.test(tlOf(game, x.c))).length >= effect.n;
    case 'b114-host-state': case 'b114-host-is': case 'b114-host-kw': case 'b114-host-power': {
      const s = src(), hostHit = s?.attachedTo ? locateCardInGame(game, s.attachedTo) : null, h = hostHit?.zone === 'battlefield' ? hostHit.card : null;
      if (!h) return false;
      const d = definitionFor(game, h);
      if (effect.test === 'b114-host-state') return effect.state === 'tapped' ? !!h.tapped : !h.tapped;
      if (effect.test === 'b114-host-is') return fitsCard(game, h, effect.alts);
      if (effect.test === 'b114-host-power') return effectivePower(h, d, game) >= effect.n;
      return new RegExp(`\\b${effect.keyword}\\b`, 'i').test([...(d?.keywords || []), ...(h.temporaryEffects || []).filter(e => e?.kind === 'keyword').map(e => e.keyword)].join(' '));
    }
    case 'b114-way-zone': {
      const hit = logOf(bindings).filter(e => e.type === 'zone-change' && (e.to === effect.to || effect.destroyed && e.from === 'battlefield' && /^(?:command|commandZone)$/.test(e.to)) && (!effect.fromBattlefield || e.from === 'battlefield') && (effect.to !== 'hand' || effect.who !== 'you' || (e.ownerId || controllerId) === controllerId) && evFits(game, e, effect.alts))
        .concat(effect.to === 'hand' && !effect.fromBattlefield ? logOf(bindings).filter(e => e.type === 'draw' && (effect.who !== 'you' || e.playerId === controllerId) && evFits(game, { ...e, typeLine: game.cardDefinitions?.[e.definitionId]?.typeLine }, effect.alts)) : []);
      return effect.not ? !hit.length : hit.length > 0;
    }
    case 'b114-way-ev': {
      const hit = logOf(bindings).filter(e => e.type === effect.type && (effect.who !== 'you' || (e.playerId || e.controllerId) === controllerId) && (!effect.alts || evFits(game, e, effect.alts)));
      return effect.not ? !hit.length : hit.length > 0;
    }
    case 'b114-way-damage': {
      return logOf(bindings).some(e => {
        if (!(Number(e.amount) > 0)) return false;
        if (effect.to === 'player') return e.type === 'damage-player' || e.type === 'combat-damage-player';
        if (!(e.type === 'damage-permanent' || e.type === 'combat-damage-creature') || !e.targetId) return false;
        const h = locateCardInGame(game, e.targetId); if (!h) return false;
        if (effect.notColor) return !(definitionFor(game, h.card)?.colors || []).includes({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[effect.notColor]);
        return !effect.alts || fitsCard(game, h.card, effect.alts);
      });
    }
    case 'b114-way-excess': return excessB114(game, bindings) > 0;
    case 'b114-way-counters': return logOf(bindings).filter(e => e.type === 'counter-added' && e.counter === '+1/+1').reduce((a, e) => a + Number(e.amount || 0), 0) >= effect.n;
    case 'b114-way-share-type': {
      const tls = logOf(bindings).filter(e => e.type === effect.type).map(e => String(typeLineOfEvent(game, e)).split('—')[0]);
      const TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Land', 'Planeswalker', 'Sorcery', 'Kindred'];
      return TYPES.some(ty => tls.filter(x => new RegExp(`\\b${ty}\\b`).test(x)).length >= 2);
    }
    case 'b114-zone-count': return cmp((me?.deck?.[effect.zone] || []).filter(c => !effect.alts || fitsCard(game, c, effect.alts)).length, effect.q);
    case 'b114-that-player-life': { const p = playerById(game, bindings.player0 || bindings.eventPlayer); return !!p && Number(p.life || 0) <= effect.n; }
    case 'b114-that-player-you': return (bindings.player0 || bindings.eventPlayer) === controllerId;
    case 'b114-full-party': {
      const roles = ['Cleric', 'Rogue', 'Warrior', 'Wizard'], cs = (me?.deck?.battlefield || []).filter(c => isCreatureCard(game, c)).map(c => roles.filter(r => new RegExp(`\\b${r}\\b`).test(tlOf(game, c)) || /\bchangeling\b/i.test((definitionFor(game, c)?.keywords || []).join(' '))));
      const assign = (i, used) => i === roles.length || cs.some((r, k) => !used.has(k) && r.includes(roles[i]) && assign(i + 1, new Set([...used, k])));
      return assign(0, new Set());
    }
    case 'b114-first-combat': return Number(game.combatNumber || 1) <= 1;
    case 'b114-attack-power': return (game.combatState?.attackers || []).filter(a => a.playerId === controllerId).reduce((n, a) => { const h = locateCardInGame(game, a.instanceId); return n + (h ? Math.max(0, effectivePower(h.card, definitionFor(game, h.card), game)) : 0); }, 0) >= effect.n;
    case 'b114-src-hit-opp': return Object.entries(TT.damagePairs || {}).some(([k, v]) => { const [s, to] = k.split('>'); return s === bindings.sourceId && Number(v) > 0 && alive(game).some(p => p.playerId === to && p.playerId !== controllerId); });
    case 'b114-entered-last': { const L = game.prevTurnTally?.turn === turn - 1 ? game.prevTurnTally : null; return !!L && (L.entered || []).some(r => r.controllerId === controllerId && /\bCreature\b/.test(r.typeLine) && r.id !== bindings.sourceId); }
    case 'b114-sacrificed-is': return !!bindings.sacrificedTypeLine && fitsTypeLineB113(bindings.sacrificedTypeLine, !!bindings.sacrificedToken, effect.alts, bindings.sacrificedColors || []);
    case 'b114-ref-token': case 'b114-ref-counters': case 'b114-ref-entered': case 'b114-ref-dealt': case 'b114-ref-hit-player': case 'b114-ref-pt': case 'b114-ref-attached': case 'b114-ref-kw': case 'b114-ref-vs-self': case 'b114-ref-controlled': case 'b114-ref-control-now': {
      const id = refIdB114(bindings), hit = id ? locateCardInGame(game, id) : null, c = hit?.card || null, isEvent = id && id === bindings.eventCard;
      let v;
      switch (effect.test) {
        case 'b114-ref-token': v = c ? !!c.token : (isEvent ? !!bindings.eventToken : false); break;
        case 'b114-ref-counters': v = isEvent && bindings.eventCounters ? Object.values(bindings.eventCounters).some(x => Number(x) > 0) : !!c && Object.values(c.counters || {}).some(x => Number(x) > 0); break;
        case 'b114-ref-entered': v = !!c && hit.zone === 'battlefield' && Number(c.enteredTurn ?? -1) === turn; break;
        case 'b114-ref-dealt': v = !!id && (Number((T.dealtToCard || {})[id] || 0) > 0 || Number(c?.damageMarked || 0) > 0); if (effect.not) v = !v; return v;
        case 'b114-ref-hit-player': v = (TT.combatHits || []).some(r => r.sourceId === id); break;
        case 'b114-ref-pt': { const d = c && definitionFor(game, c); v = !!d && effectivePower(c, d, game) === effect.p && effectiveToughness(c, d, game) === effect.t; break; }
        case 'b114-ref-attached': { const on = allBattlefield(game).filter(x => x.c.attachedTo === id).map(x => tlOf(game, x.c)); v = effect.what === 'enchanted' ? on.some(x => /\bAura\b/.test(x)) : effect.what === 'equipped' ? on.some(x => /\bEquipment\b/.test(x)) : on.some(x => /\bAura\b|\bEquipment\b/.test(x)); break; }
        case 'b114-ref-kw': { const d = c && definitionFor(game, c); v = !!d && new RegExp(`\\b${effect.keyword}\\b`, 'i').test([...(d.keywords || []), ...(c.temporaryEffects || []).filter(e => e?.kind === 'keyword').map(e => e.keyword)].join(' ')); if (!d) return false; if (effect.not) v = !v; return v; }
        case 'b114-ref-vs-self': {
          const s0 = src(), d = c && definitionFor(game, c), sd = s0 && definitionFor(game, s0);
          if (!d || !sd) return false;
          const p1 = effectivePower(c, d, game), p2 = effectivePower(s0, sd, game), t1 = effectiveToughness(c, d, game), t2 = effectiveToughness(s0, sd, game);
          v = effect.mode === 'power' ? p1 > p2 : p1 > p2 || t1 > t2; break;
        }
        case 'b114-ref-controlled': { const ev = logOf(bindings).filter(e => e.sourceId === id && e.controllerId).slice(-1)[0]; const was = ev ? ev.controllerId : (c ? (c.controllerId || hit.player?.playerId) : null); v = was === controllerId; break; }
        case 'b114-ref-control-now': { const who = c && hit.zone === 'battlefield' ? (c.controllerId || hit.player?.playerId) : null; v = !!who && (effect.who === 'you' ? who === controllerId : who !== controllerId); break; }
      }
      return effect.not ? !v : !!v;
    }
    case 'b114-and': return effect.parts.every(p => conditionHoldsAny(game, controllerId, p, bindings));
    case 'b114-or': return effect.parts.some(p => conditionHoldsAny(game, controllerId, p, bindings));
    case 'b114-src-zone': { const h = locateCardInGame(game, bindings.sourceId); if (h && effect.zones.includes(h.zone)) return true; return effect.zones.includes('commandZone') && !h && (me?.commandZone || me?.deck?.commandZone || []).some?.(c => c.instanceId === bindings.sourceId) || false; }
    case 'b114-player-hand': { const p = whoPlayer(game, effect.who, bindings); const n = (p?.deck?.hand || []).length; return !!p && (effect.more ? n >= effect.n : n <= effect.n); }
    case 'b114-player-poisoned': { const p = whoPlayer(game, effect.who, bindings); return !!p && Number(p.poison || 0) > 0; }
    case 'b114-player-more-lands': {
      const p = whoPlayer(game, effect.who, bindings), lands = q => (q?.deck?.battlefield || []).filter(c => /\bLand\b/.test(tlOf(game, c))).length;
      if (!p) return false;
      return effect.each ? alive(game).filter(q => q.playerId !== p.playerId).every(q => lands(p) > lands(q)) : lands(p) > lands(me);
    }
    case 'b114-player-cast-none': { const p = whoPlayer(game, 'that', bindings); return !!p && !(p.counters?.castThisTurn || []).some(s => !effect.alts || fitsTypeLineB113(s.typeLine, false, effect.alts, s.colors || [])); }
    case 'b114-player-lands-entered': { const p = whoPlayer(game, 'that', bindings); return !!p && (TT.entered || []).filter(r => r.controllerId === p.playerId && /\bLand\b/.test(r.typeLine)).length >= effect.n; }
    case 'b114-not-player-turn': { const p = whoPlayer(game, 'that', bindings); return !!p && game.activePlayerId !== p.playerId; }
    case 'b114-domain': {
      const p = effect.who === 'that' ? whoPlayer(game, 'that', bindings) : me;
      const types = new Set((p?.deck?.battlefield || []).flatMap(c => ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].filter(b => new RegExp(`\\b${b}\\b`).test(tlOf(game, c)) && /\bLand\b/.test(tlOf(game, c)))));
      return types.size >= effect.n;
    }
    case 'b114-gy-mvs': return new Set((me?.deck?.graveyard || []).map(c => Number(definitionFor(game, c)?.manaValue ?? definitionFor(game, c)?.cmc ?? 0))).size >= effect.n;
    case 'b114-aura-was-mine': return (bindings.eventAuraControllers || []).includes(controllerId);
    case 'b114-src-quiet': { const c = src(); if (!c) return false; return !Number((T.fought || {})[bindings.sourceId] || 0) && !c.attacking && Number(c.controlSinceTurn ?? -1) !== turn; }
    case 'b114-to-hand-turn': return (T.toHand || []).some(r => r.ownerId === controllerId);
    case 'b114-gy-any-turn': return (T.toGraveyard || []).some(r => r.ownerId === controllerId && !r.token && fitsTypeLineB113(r.typeLine, false, effect.alts, []));
    default: return undefined;
  }
}

// ---- amounts read from this resolution's event log: "for each creature card milled this way", "the number of land cards
// discarded this way", "for each Spirit sacrificed this way". Accepted only when an earlier instruction of the same text does
// that (effects.js compileEffectText checks it), so a cost paid before the effect is never counted as 0.
const VERB_EVENTS = {
  milled: e => e.type === 'mill',
  discarded: e => e.type === 'discard',
  drawn: e => e.type === 'draw',
  exiled: e => e.type === 'zone-change' && e.to === 'exile',
  sacrificed: e => e.type === 'sacrificed',
  destroyed: e => e.type === 'zone-change' && e.from === 'battlefield' && e.to === 'graveyard',
  died: e => e.type === 'dies',
  returned: e => e.type === 'zone-change' && e.to === 'hand' && e.from === 'battlefield',
  graveyard: e => (e.type === 'zone-change' && e.to === 'graveyard') || e.type === 'mill' || e.type === 'discard',   // b192C: milled and discarded cards too (Dread Summons)
};
export const VERB_EFFECTS_B114 = {
  milled: /^(?:mill|dig)$|mill/, discarded: /discard|twister|wheel/, drawn: /^draw$|draw/, exiled: /exile|impulse|zone-each/, sacrificed: /sacrific|edict/, destroyed: /destroy|wipe|zone-each/,
  died: /destroy|wipe|damage|sacrific|fight|edict/, returned: /bounce|return|zone-each/, graveyard: /mill|destroy|discard|sacrific|wipe|dig|zone-each/,
};
export function parseCountB114(phrase) {
  const p = String(phrase || '').trim().replace(/\.$/, '');
  let m;
  // "for each card named Rite of Flame in each graveyard" / "in all graveyards"
  if ((m = p.match(/^cards? named (.+?) in (?:each graveyard|all graveyards)$/i))) return { kind: 'b114-named-gy', name: m[1].toLowerCase() };
  // "for each 1 life your opponents have lost this turn" (Neheb, the Eternal)
  if (/^1 life (?:your opponents have|each opponent has|opponents have) lost this turn$/i.test(p)) return { kind: 'b114-opp-lost' };
  if (!(m = p.match(/^(?:the number of )?(.+?) (?:that (?:was|were) )?(milled|discarded|drawn|exiled|sacrificed|destroyed|returned|put into (?:a|your|their|that player's) graveyard|that died) this way$/i))) return null;
  let desc = m[1].trim(), verb = m[2].toLowerCase();
  if (/^put into/.test(verb)) verb = 'graveyard';
  if (verb === 'that died') verb = 'died';
  if (/\b(?:you controlled|they controlled|target|that player|among|with|and)\b/i.test(desc)) return null;
  const card = /\bcards?$/i.test(desc);
  desc = desc.replace(/\s*\bcards?$/i, '').trim();
  const KNOWN = /^(?:non)?(?:artifact|battle|creature|enchantment|instant|land|planeswalker|sorcery|kindred|legendary|basic|snow|token|nontoken|permanent|white|blue|black|red|green|colorless|multicolored|or|and)s?$/i;
  desc = desc.split(/\s+/).map(w => KNOWN.test(w) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const alts = !desc ? null : parseDescB113(pluralFix(desc));
  if (desc && !alts) return null;
  return { kind: 'b114-log', verb, alts, card };
}
/** Counts for parseCountB114's non-log kinds. */
export function countOtherB114(game, controllerId, expr) {
  if (expr.kind === 'b114-named-gy') return (game.players || []).reduce((n, p) => n + (p.deck?.graveyard || []).filter(c => String(definitionFor(game, c)?.name || '').toLowerCase() === expr.name).length, 0);
  if (expr.kind === 'b114-opp-lost') { const t = game.b114Tally; if (!t || t.turn !== turnNo(game)) return 0; return Object.entries(t.lifeLost || {}).filter(([id]) => id !== controllerId).reduce((n, [, v]) => n + Number(v || 0), 0); }
  return 0;
}
export function countLogB114(game, controllerId, expr, bindings = {}) {
  const f = VERB_EVENTS[expr.verb];
  if (!f) return 0;
  const seen = new Set();
  return logOf(bindings).filter(e => f(e) && (!expr.card || !e.token) && evFits(game, e, expr.alts) && !seen.has(`${expr.verb === 'graveyard' ? 'gy' : e.type}:${e.sourceId}`) && seen.add(`${expr.verb === 'graveyard' ? 'gy' : e.type}:${e.sourceId}`)).length;
}

// ---- "that many" / "that much" after an instruction of the same text: what that instruction did (its events) ----
export function prevAmountB114(game, controllerId, expr, bindings = {}) {
  const log = logOf(bindings), cur = Number(bindings.__fxSeq || 0);
  const prior = log.filter(e => Number(e.__fx) < cur);
  if (!prior.length) return 0;
  const seq = Math.max(...prior.map(e => Number(e.__fx))), evs = prior.filter(e => Number(e.__fx) === seq);
  if (expr.what === 'amount') return evs.filter(e => /^(?:damage-player|damage-permanent|combat-damage-player|combat-damage-creature|life-lost)$/.test(e.type) && !(e.type === 'life-lost' && evs.some(x => /damage-player/.test(x.type) && x.playerId === e.playerId))).reduce((n, e) => n + Math.max(0, Number(e.amount || 0)), 0);
  if (expr.what === 'counters') return evs.filter(e => e.type === 'counter-removed').reduce((n, e) => n + Math.max(0, Number(e.amount || 0)), 0);
  const ids = new Set(evs.filter(e => /^(?:zone-change|discard|draw|mill|sacrificed|token-created)$/.test(e.type) && !(e.type === 'zone-change' && evs.some(x => x !== e && x.sourceId === e.sourceId && /^(?:discard|mill|sacrificed)$/.test(x.type)))).map(e => `${e.type === 'sacrificed' || e.type === 'discard' || e.type === 'mill' ? 'x' : e.type}:${e.sourceId}`));
  return ids.size;
}
const THAT_KINDS = { count: /^(?:mill|discard|discard-hand|draw|sacrifice-many|exile-many|destroy-many|zone-each|bounce-many|b101-exile-graveyard|edict|wipe)$/, amount: /^(?:damage|damage-each|life|b101-per-player|drain)$/ };
/** "Sacrifice any number of creatures. Draw that many cards." — "that many" is what the instruction just before did. */
export function compileB114Sequence(clauses, i, { sourceName, parts = [], compile }) {
  const c0 = String(clauses[i] || '').replace(/\([^()]*\)/g, '').trim();
  // "Tap up to two target creatures. Put a stun counter on each of them." (Rime Chill, Succumb to the Cold, Donatello)
  { const c1 = String(clauses[i + 1] || '').replace(/\([^()]*\)/g, '').trim(), sm = c1.match(/^Put (a|an|one|two|three) ([a-z+\-\/\d]+) counters? on each of them\.?$/i);
    if (sm && /^Tap (?:up to|one or) (?:one|two|three|four|five) target /i.test(c0)) {
      const oneOr = /^Tap one or /i.test(c0);
      const r = compile(c0.replace(/^Tap one or /i, 'Tap up to '), { sourceName });
      const q = (r.requirements || []).find(x => x.kind === 'multi-target');
      if (r.supported && !r.unsupported.length && q && r.effects.length === 1 && r.effects[0].kind === 'tap-many' && r.effects[0].bind === q.bind) {
        const n = { a: 1, an: 1, one: 1, two: 2, three: 3 }[sm[1].toLowerCase()];
        const reqs = r.requirements.map(x => x === q && oneOr ? { ...x, min: 1, label: x.label.replace(/^Choose up to /, 'Choose 1 or ') } : x);
        return { part: { effects: [...r.effects, { kind: 'b101-each-bound', bind: q.bind, effects: [{ kind: 'counter', bind: '__each', counter: sm[2].toLowerCase(), amount: n }] }], requirements: reqs, unsupported: [] }, consumed: 2 };
      }
    }
  }
  if (i === 0 || !/\bthat (?:many|much)\b/i.test(c0) || /\bX\b/.test(clauses.join(' ')) || /\bthat many (?:times|plus|minus)\b|\btwice that\b/i.test(c0)) return null;
  const prevFx = parts.length ? (parts[parts.length - 1].effects || []) : [];
  const last = prevFx.filter(e => e.kind !== 'condition' && e.kind !== 'set-x').slice(-1)[0];
  if (!last || (parts[parts.length - 1].unsupported || []).length) return null;
  const what = /\bthat much\b/i.test(c0) ? 'amount' : last.kind === 'remove-counter' ? 'counters' : 'count';
  const countable = what === 'counters' ? last.amount?.kind === 'b114-counters-on' : THAT_KINDS[what].test(last.kind);
  if (!countable) return null;
  // Read on its own, "that many" is the trigger's amount; after an instruction that counts (removing every counter of a kind,
  // sacrificing, milling …) it is that count. Only that new kind of instruction overrides a reading that already worked.
  { const alone = compile(c0, { sourceName }); if (alone.supported && !alone.unsupported.length && what !== 'counters') return null; }
  const r = compile(c0.replace(/\bthat (?:many|much)\b/gi, 'X'), { sourceName });
  if (!r.supported || r.unsupported.length || !r.effects.length) return null;
  if ((r.requirements || []).some(q => ['amount', 'max', 'min', 'total'].some(k => String(q[k]).toUpperCase() === 'X'))) return null;   // a choice made before it resolves can't know the count
  return { part: { effects: [{ kind: 'set-x', amount: { kind: 'b114-prev', what } }, ...r.effects], requirements: (r.requirements || []).filter(q => !(q.kind === 'number' && q.bind === 'X')), unsupported: [] }, consumed: 1 };
}

// ---- Phase 14 batch 2: single-sentence wordings (hooked early in effects.js compileSingleClauseRaw) ----
const PERMIT_WHO = "(that card|those cards|it|them|the exiled cards?|cards exiled this way|the cards exiled this way|that spell)";
const PERMIT_LAST = "(?:it|they|that card|those cards|the exiled cards?) remains? exiled";
const PERMIT_ANY = /,? and (?:mana of any type can be spent to cast (?:that spell|it|them|those spells)|you may spend (?:colorless )?mana as though it were mana of any (?:color|type) to cast (?:that spell|it|them|those spells))$/i;
/** "You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell." (Hostage Taker,
 *  Gonti), "Until the end of your next turn, you may play cards exiled this way." (Hex Magic), "You may cast that card without paying
 *  its mana cost." (Stolen Goods): a play permission for the cards the previous instruction exiled. */
export function compilePermitB114(c) {
  let t = String(c || '').trim().replace(/\.$/, '');
  let anyMana = false;
  // "… and mana of any type can be spent to cast that spell" (Hostage Taker, Gonti): casting.js pays the coloured symbols as generic
  // (idea anymanacast, owner yes 13 Dec).
  if (PERMIT_ANY.test(t)) { anyMana = true; t = t.replace(PERMIT_ANY, ''); }
  let until = null, m;
  const lead = t.match(new RegExp(`^(Until end of turn|Until the end of your next turn|Until your next end step|For as long as ${PERMIT_LAST}),\\s*`, 'i'));
  if (lead) { until = lead[1]; t = t.slice(lead[0].length); }
  let alts = null;
  // "you may cast noncreature spells from among those cards" / "play lands and cast spells from among them": a filtered permission.
  const among = t.match(new RegExp(`^you may (play lands and cast|cast) ((?:[a-z, -]+? )?)spells from among (?:them|those cards|the exiled cards|those exiled cards|cards exiled this way)(?: (this turn|until end of turn|until the end of your next turn|until your next end step|for as long as ${PERMIT_LAST}))?(?: (without paying (?:its|their) mana costs?))?(?: (this turn|for as long as ${PERMIT_LAST}))?$`, 'i'));
  if (among) {
    if (among[2].trim()) { alts = parseDescB113(`${among[2].trim().replace(/ and /g, " or ")} card`); if (!alts) return null; }
    m = [among[0], /lands/i.test(among[1]) ? 'play' : 'cast', 'them', among[3], among[4], among[5]];
  } else if (!(m = t.match(new RegExp(`^you may (play|cast) ${PERMIT_WHO}(?: (this turn|until end of turn|until the end of your next turn|until your next end step|for as long as ${PERMIT_LAST}))?(?: (without paying (?:its|their) mana costs?))?(?: (this turn|for as long as ${PERMIT_LAST}))?$`, 'i')))) return null;
  const dur = String(until || m[3] || m[5] || '').toLowerCase();
  const free = !!m[4];
  const span = !dur ? (free ? 'now' : null) : /next turn|next end step/.test(dur) ? 'next-turn' : /as long as/.test(dur) ? 'forever' : 'turn';
  if (!span) return null;
  if (span === 'now' && /^play$/i.test(m[1])) return null;   // playing a land in the middle of an effect: left by hand
  return { kind: 'b114-permit', until: span, castOnly: /^cast$/i.test(m[1]), free, anyMana, one: /^(?:that card|it|that spell|the exiled card)$/i.test(m[2]), ...(alts ? { alts } : {}) };
}
/** Cards the earlier instructions of this effect put into exile (newest last), from the effect's own events. */
function exiledThisWayB114(game, bindings) {
  const ids = [];
  for (const e of logOf(bindings)) if (e.type === 'zone-change' && e.to === 'exile' && e.sourceId && !e.token && !ids.includes(e.sourceId)) ids.push(e.sourceId);
  return ids.filter(id => locateCardInGame(game, id)?.zone === 'exile');
}
export function applyPermitB114(game, controllerId, effect, bindings, notes) {
  let ids = exiledThisWayB114(game, bindings);
  if (!ids.length) ids = [].concat(bindings.lastMoved || []).filter(id => locateCardInGame(game, id)?.zone === 'exile');
  // "that card" / "it": the card found ("until they exile a nonland card"), else the last card exiled.
  if (effect.one) ids = bindings.__b114Hits ? bindings.__b114Hits.filter(id => ids.includes(id)) : ids.slice(-1);
  const me = (game.players || []).find(p => p.playerId === controllerId);
  if (!ids.length || !me) { notes.push('There is no exiled card to play.'); return; }
  const names = [];
  for (const id of ids) {
    const h = locateCardInGame(game, id); if (!h) continue;
    const d = definitionFor(game, h.card);
    if (effect.alts && !fitsCard(game, h.card, effect.alts)) continue;
    if (effect.alts && effect.castOnly && /\bLand\b/.test(d?.typeLine || '') && !/\b(?:Instant|Sorcery|Creature|Artifact|Enchantment|Planeswalker|Battle)\b/.test(d?.typeLine || '')) continue;   // a land is not a spell
    delete h.card.hiddenExile;
    if (effect.until === 'now') {
      if (/\bLand\b/.test(d?.typeLine || '') && !/\b(?:Instant|Sorcery|Creature|Artifact|Enchantment|Planeswalker|Battle)\b/.test(d?.typeLine || '')) continue;
      if (h.player && h.player.playerId !== controllerId) {   // another player's card: kept with your exiled cards while you cast it
        const at = h.player.deck.exile.indexOf(h.card);
        if (at >= 0) { h.player.deck.exile.splice(at, 1); me.deck.exile.push(h.card); }
      }
      game.flow = game.flow || {}; game.flow.freeCastQueue = game.flow.freeCastQueue || [];
      game.flow.freeCastQueue.push({ playerId: controllerId, instanceId: id });
    } else {
      h.card.playPermission = { playerId: controllerId, until: effect.until, grantedTurn: game.turnNumber, castOnly: !!effect.castOnly, free: !!effect.free, anyMana: !!effect.anyMana, ...(effect.exileInstead ? { exileInstead: true } : {}) };   // b151A: exileInstead
      // Another player's card: kept with your exiled cards so you can cast it (it still belongs to its owner).
      if (h.player && h.player.playerId !== controllerId) {
        const at = h.player.deck.exile.indexOf(h.card);
        if (at >= 0) { h.player.deck.exile.splice(at, 1); me.deck.exile.push(h.card); }
      }
    }
    names.push(d?.name || 'a card');
  }
  if (!names.length) { notes.push('There is no exiled spell to cast.'); return; }
  notes.push(effect.until === 'now' ? `${me.displayName} may cast ${names.join(', ')} without paying its mana cost.`
    : `${me.displayName} may ${effect.castOnly ? 'cast' : 'play'} ${names.join(', ')}${effect.free ? ' without paying its mana cost' : ''} ${effect.until === 'turn' ? 'this turn' : effect.until === 'next-turn' ? 'until the end of their next turn' : effect.until === 'b175A-next-turn-start' ? 'until their next turn' : 'for as long as it remains exiled'}${effect.anyMana ? ', spending mana of any type' : ''}.`);
}
/** "Target opponent exiles cards from the top of their library until they exile a nonland card." (Stolen Goods, Gríma, Chaos Wand) /
 *  "exile cards from the top of your library until you exile an instant or sorcery card." Returns { effects, requirements } or null. */
export function compileExileUntilB114(c, reqCount = 0) {
  const t = String(c || '').trim().replace(/\.$/, '');
  const m = t.match(/^(?:(target opponent|target player|that player|each opponent|defending player) exiles|(?:you )?exile) cards from the top of (?:their|your|his or her) library until (?:they|you) exile (?:a|an) ([a-z ,-]+?) card$/i);
  if (!m) return null;
  const alts = parseDescB113(m[2].trim());
  if (!alts) return null;
  const who = String(m[1] || 'you').toLowerCase(), requirements = [];
  let playerBind = null;
  if (/^target/.test(who)) { playerBind = `player${reqCount}`; requirements.push({ kind: 'player', bind: playerBind, scope: /opponent/.test(who) ? 'opponent' : 'player', label: who }); }
  else if (who === 'that player') playerBind = 'eventPlayer';
  else if (who === 'defending player') playerBind = 'defendingPlayer';
  return { effects: [{ kind: 'b114-exile-until', who: who === 'each opponent' ? 'each-opponent' : playerBind ? 'bound' : 'you', playerBind, alts }], requirements };
}
export function applyExileUntilB114(game, controllerId, effect, bindings, notes, emit) {
  const players = effect.who === 'each-opponent' ? alive(game).filter(p => p.playerId !== controllerId)
    : effect.who === 'you' ? alive(game).filter(p => p.playerId === controllerId)
    : alive(game).filter(p => p.playerId === bindings[effect.playerBind]);
  if (!players.length) { notes.push('There is no library to exile from.'); return; }
  const hits = [];
  for (const p of players) {
    const lib = p.deck?.remainingLibrary || [];
    let n = 0, hit = null;
    while (lib.length) {
      const card = lib[0], ok = fitsCard(game, card, effect.alts);
      moveCard(game, card.instanceId, 'exile', { onEvent: emit }); n++;
      if (ok) { hit = card; break; }
    }
    if (hit) hits.push(hit.instanceId);
    notes.push(`${p.displayName} exiles ${n} card${n === 1 ? '' : 's'}${hit ? `, finding ${definitionFor(game, hit)?.name}` : ' without finding one'}.`);
  }
  bindings.lastMoved = hits;
  bindings.__b114Hits = hits;
}
/** "Then that player puts the exiled cards that weren't cast this way on the bottom of their library in a random order." /
 *  "Put the rest on the bottom of your library in a random order." after b114-exile-until: every card it exiled except the ones
 *  waiting to be cast. (A card its controller then declines to cast stays in exile.) */
export function compileRestBottomB114(c) {
  const t = String(c || '').trim().replace(/\.$/, '');
  if (/^(?:Then )?(?:that player puts|you put|put|target opponent puts|each opponent puts) (?:the rest|the exiled cards that weren't cast this way|all cards exiled this way that weren't cast|the other exiled cards|all other cards exiled this way) on the bottom of (?:their|your|that|his or her|its owner's) library in a random order$/i.test(t)) return { kind: 'b114-rest-bottom' };
  return null;
}
export function applyRestBottomB114(game, controllerId, bindings, notes) {
  const pending = new Set([game.flow?.freeCast, ...(game.flow?.freeCastQueue || [])].filter(Boolean).map(x => x.instanceId));
  const ids = exiledThisWayB114(game, bindings).filter(id => !pending.has(id) && !locateCardInGame(game, id)?.card?.playPermission);
  const moving = [];
  for (const id of ids) {
    const h = locateCardInGame(game, id); if (!h) continue;
    const owner = (game.players || []).find(p => p.playerId === (h.card.ownerId || h.player.playerId)) || h.player;
    h.array.splice(h.index, 1); h.card.zone = 'library'; moving.push([owner, h.card]);
  }
  for (let j = moving.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [moving[j], moving[k]] = [moving[k], moving[j]]; }
  for (const [owner, card] of moving) owner.deck.remainingLibrary.push(card);
  notes.push(ids.length ? `${ids.length} exiled card${ids.length === 1 ? ' goes' : 's go'} to the bottom of the library in a random order.` : 'No other exiled cards.');
}
/** Small one-sentence wordings: "Investigate that many times." (Piper Wright, Lonis) and "You and that player each draw that many
 *  cards." (Diviner Spirit, Xyris). "That many" is the trigger's amount (combat damage dealt, counters put). */
export function compileMiscB114(c, reqCount = 0) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // "Add two mana of different colors." (Firemind Vessel, Guild Globe) / "Add two mana in any combination of colors." / "Add three mana of any one color."
  if ((m = t.match(/^Add (two|three) mana (of different colors|in any combination of colors|of any one color)$/i))) {
    const n = m[1].toLowerCase() === 'two' ? 2 : 3, how = m[2].toLowerCase();
    const req = k => ({ kind: 'color', bind: `manaColor${reqCount + k}`, includeColorless: false, label: n > 1 ? `mana color ${k + 1}` : 'mana color' });
    if (/one color/.test(how)) return { effects: [{ kind: 'add-mana', amount: n, color: null, colorBind: `manaColor${reqCount}` }], requirements: [req(0)] };
    const requirements = Array.from({ length: n }, (_, k) => req(k));
    return { effects: requirements.map((q, k) => ({ kind: 'add-mana', amount: 1, color: null, colorBind: q.bind, ...(/different/.test(how) && k === 0 ? { distinct: requirements.map(x => x.bind) } : {}) })), requirements };
  }
  const many = { kind: 'binding', bind: 'thatMany' };
  if (/^Investigate that many times$/i.test(t)) return { effects: [{ kind: 'create-token', amount: many, name: 'Clue', typeLine: 'Token Artifact — Clue', oracleText: '{2}, Sacrifice this artifact: Draw a card.' }], requirements: [] };
  // "When this creature dies, put it on the bottom of its owner's library." (Murderous Rider) / "Whenever a creature you control dies,
  // put it on the bottom …" (The Cauldron of Eternity): the trigger's card, else this card. Only as a text's first instruction.
  if (/^Put (?:it|this card) on the bottom of its owner's library$/i.test(t)) return { effects: [{ kind: 'b114-self-bottom' }], requirements: [] };
  if (/^Put (?:it|this card) into its owner's library third from the top$/i.test(t)) return { effects: [{ kind: 'b114-self-bottom', position: 2 }], requirements: [] };   // God-Eternals (from the graveyard or exile)
  if (/^You and that player each draw that many cards$/i.test(t)) return { effects: [{ kind: 'draw', scope: 'you', amount: many }, { kind: 'draw', scope: 'you', amount: many, forPlayerBind: 'eventPlayer' }], requirements: [] };
  return null;
}
export function applySelfBottomB114(game, bindings, notes, emit, effect = null) {
  let hit = bindings.eventCard ? locateCardInGame(game, bindings.eventCard) : null;
  const zones = effect?.position != null ? ['graveyard', 'exile'] : ['graveyard', 'battlefield'];
  if (!hit || !zones.includes(hit.zone)) hit = locateCardInGame(game, bindings.sourceId);
  if (!hit || !zones.includes(hit.zone)) { notes.push('The card has already left the graveyard.'); return; }
  moveCard(game, hit.card.instanceId, 'library', { position: effect?.position ?? 'bottom', onEvent: emit });
  notes.push(`${definitionFor(game, hit.card)?.name || 'The card'} goes ${effect?.position != null ? 'third from the top of' : 'to the bottom of'} its owner's library.`);
}
/** Batch 3 wordings.
 *  "Move a +1/+1 counter from this artifact onto target creature." (Explorer's Cache, Weapon Rack, Simic Fluxmage) and "from target
 *  creature [you control] onto this creature" (Arcbound Fiend, Cytoplast Root-Kin). With no counter to move, nothing moves.
 *  "Return this card from your graveyard to the battlefield attached to that creature." (Dragon Wings, Smoke Shroud): the trigger's creature.
 *  "This creature/It deals N damage to each creature blocking it." (Battle-Scarred Goblin; Trailblazer's Torch, the equipped creature). */
export function compileMoreB114(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  if ((m = t.match(/^move a \+1\/\+1 counter from (this (?:artifact|creature)|target creature(?: you control)?) onto (this creature|target creature(?: you control)?)$/i))) {
    const from = m[1].toLowerCase(), to = m[2].toLowerCase();
    if (from.startsWith('target') === to.startsWith('target')) return null;   // two targets / self to self: not read
    const tgt = from.startsWith('target') ? from : to, bind = `target${reqCount}`;
    return { effects: [{ kind: 'b114-move-counter', from: from.startsWith('target') ? bind : 'self', to: to.startsWith('target') ? bind : 'self' }], requirements: [{ kind: 'target', bind, scope: tgt, label: tgt }] };
  }
  if (/^return this card from your graveyard to the battlefield attached to that creature$/i.test(t)) return { effects: [{ kind: 'b114-return-attached' }], requirements: [] };
  // "Return an instant or sorcery card at random from your graveyard to your hand." (Charmbreaker Devils, Haunted Fengraf, Make a Wish,
  // Moldgraf Monstrosity "two creature cards … to the battlefield"): no choice, the cards are picked at random.
  if ((m = t.match(/^return (a|an|one|two|three) ((?:[a-z]+ )*?(?:or [a-z]+ )?)cards? at random from your graveyard to (your hand|the battlefield)$/i)))
    return { effects: [{ kind: 'b114-random-return', amount: numberFromText(m[1].replace(/^an?$/i, 'one')), words: m[2].trim().toLowerCase(), to: /hand/i.test(m[3]) ? 'hand' : 'battlefield' }], requirements: [] };
  // "shuffle all creature cards from your graveyard into your library" (Barishi, Rooting Kavu) / "exile all creature cards from your graveyard" (Zombie Mob)
  if ((m = t.match(/^(shuffle|exile) all (creature )?cards from your graveyard( into your library)?$/i)) && (m[1].toLowerCase() === 'shuffle') === !!m[3])
    return { effects: [{ kind: 'b114-gy-move', words: (m[2] || '').trim().toLowerCase(), to: m[1].toLowerCase() === 'shuffle' ? 'library' : 'exile' }], requirements: [] };
  // "it deals 6 damage to each creature defending player controls" (Lord of Shatterskull Pass, Swathcutter Giant)
  if ((m = t.match(/^it deals (one|two|three|four|five|six|\d+) damage to each creature defending player controls$/i)))
    return { effects: [{ kind: 'damage-each', amount: numberFromText(m[1]), creatures: 'bound', creaturesBind: 'defendingPlayer', sourceName }], requirements: [] };
  // "each creature blocking it gets -1/-1 until end of turn" (Plague Wight)
  if ((m = t.match(/^each creature blocking it gets ([+-]\d+)\/([+-]\d+) until end of turn$/i)))
    return { effects: [{ kind: 'b114-blockers-pump', power: Number(m[1]), toughness: Number(m[2]) }], requirements: [] };
  // "This creature deals 1 damage to any target and 1 damage to itself." (Reckless Embermage, Psionic Entity)
  if ((m = t.match(/^this creature deals (one|two|three|four|\d+) damage to any target and (one|two|three|four|\d+) damage to itself$/i)))
    return { effects: [{ kind: 'damage', amount: numberFromText(m[1]), bind: `target${reqCount}`, sourceName }, { kind: 'damage', amount: numberFromText(m[2]), bind: 'sourceId', sourceName }], requirements: [{ kind: 'target', bind: `target${reqCount}`, scope: 'any target', label: 'any target' }] };
  // "it deals 1 damage to the player or planeswalker it's attacking" (Scorch Spitter, Rakdos Roustabout)
  if ((m = t.match(/^it deals (one|two|three|four|\d+) damage to the player or planeswalker it's attacking$/i)))
    return { effects: [{ kind: 'b114-attacked-damage', amount: numberFromText(m[1]), sourceName }], requirements: [] };
  // "Attach this Aura to target creature." (Stasis Cell, Detainment Spell, Bound by Moonsilver: all "Enchant creature")
  if (/^attach this aura to target creature$/i.test(t)) return { effects: [{ kind: 'attach', equipmentBind: 'sourceId', creatureBind: `target${reqCount}` }], requirements: [{ kind: 'target', bind: `target${reqCount}`, scope: 'target creature', label: 'target creature' }] };
  // "goad each creature that player controls" (Komainu Battle Armor, Marisi): the creatures that player controls now.
  if ((m = t.match(/^goad each creature (that player|target opponent|defending player) controls$/i))) {
    if (/target/i.test(m[1])) return { effects: [{ kind: 'goad-each', playerBind: `player${reqCount}` }], requirements: [{ kind: 'player', bind: `player${reqCount}`, scope: 'opponent', label: 'target opponent' }] };
    return { effects: [{ kind: 'goad-each', playerBind: /defending/i.test(m[1]) ? 'defendingPlayer' : 'eventPlayer' }], requirements: [] };
  }
  if ((m = t.match(/^(it|this creature) deals (one|two|three|four|five|\d+) damage to each creature blocking it$/i)))
    return { effects: [{ kind: 'damage-each', amount: numberFromText(m[2]), creatures: 'blocking', attacker: m[1].toLowerCase() === 'it' ? 'it' : 'self', sourceName }], requirements: [] };
  return null;
}
export function applyMoveCounterB114(game, effect, bindings, notes, emit) {
  const id = k => (k === 'self' ? bindings.sourceId : bindings[k]);
  const a = locateCardInGame(game, id(effect.from)), b = locateCardInGame(game, id(effect.to));
  if (!a || a.zone !== 'battlefield' || !b || b.zone !== 'battlefield') { notes.push('The counter has nowhere to move.'); return; }
  const have = Number(a.card.counters?.['+1/+1'] || 0);
  if (!have) { notes.push(`${definitionFor(game, a.card)?.name || 'It'} has no +1/+1 counter to move.`); return; }
  a.card.counters['+1/+1'] = have - 1;
  if (!a.card.counters['+1/+1']) delete a.card.counters['+1/+1'];
  const oldValue = Number(b.card.counters?.['+1/+1'] || 0);
  b.card.counters = { ...(b.card.counters || {}), '+1/+1': oldValue + 1 };
  notes.push(`A +1/+1 counter moves from ${definitionFor(game, a.card)?.name || 'one permanent'} onto ${definitionFor(game, b.card)?.name || 'another'}.`);
  emit({ type: 'counter-added', targetId: b.card.instanceId, controllerId: b.card.controllerId, sourceId: bindings.sourceId || null, counter: '+1/+1', amount: 1, oldValue, newValue: oldValue + 1 });
}
export function applyReturnAttachedB114(game, controllerId, bindings, notes, emit) {
  const me = locateCardInGame(game, bindings.sourceId), host = bindings.eventCard ? locateCardInGame(game, bindings.eventCard) : null;
  if (!me || me.zone !== 'graveyard') { notes.push('This card is no longer in the graveyard.'); return; }
  if (!host || host.zone !== 'battlefield' || !/\bCreature\b/.test(definitionFor(game, host.card)?.typeLine || '')) { notes.push('That creature is no longer on the battlefield, so this card stays in the graveyard.'); return; }   // CR 303.4g: an Aura with nothing to enchant stays put
  moveCard(game, me.card.instanceId, 'battlefield', { onEvent: emit });
  const now = locateCardInGame(game, me.card.instanceId);
  if (now?.zone === 'battlefield') now.card.attachedTo = host.card.instanceId;
  notes.push(`${definitionFor(game, me.card)?.name || 'This card'} returns attached to ${definitionFor(game, host.card)?.name || 'that creature'}.`);
}
/** The creatures blocking the attacker: "it"/"this creature" is the source, or the creature it is attached to (Equipment). */
export function blockersOfB114(game, bindings, who) {
  const src = locateCardInGame(game, bindings.sourceId);
  const isAttach = src?.card?.attachedTo && /\b(?:Equipment|Aura)\b/.test(definitionFor(game, src.card)?.typeLine || '');
  const attackerId = who === 'it' && isAttach ? src.card.attachedTo : bindings.sourceId;
  const ids = Object.values(game.combatState?.blocks || {}).flatMap(b => (b.assignments || []).filter(a => a.attackerId === attackerId).map(a => a.blockerId));
  return { attackerId, ids: [...new Set(ids)] };
}
export function applyRandomReturnB114(game, controllerId, effect, notes, emit) {
  const p = (game.players || []).find(x => x.playerId === controllerId);
  const pool = (p?.deck?.graveyard || []).filter(c => cardFitsWords(definitionFor(game, c), effect.words));
  const picked = [];
  while (picked.length < effect.amount && pool.length) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  for (const c of picked) moveCard(game, c.instanceId, effect.to, { ...(effect.to === 'battlefield' ? { controllerId } : {}), onEvent: emit });
  notes.push(picked.length ? `${picked.map(c => definitionFor(game, c)?.name || 'A card').join(', ')} ${picked.length === 1 ? 'returns' : 'return'} at random to ${effect.to === 'hand' ? 'your hand' : 'the battlefield'}.` : 'No card in the graveyard to return.');
}
export function applyGyMoveB114(game, controllerId, effect, notes, emit) {
  const p = (game.players || []).find(x => x.playerId === controllerId);
  const cards = (p?.deck?.graveyard || []).filter(c => cardFitsWords(definitionFor(game, c), effect.words));
  for (const c of cards) moveCard(game, c.instanceId, effect.to, { onEvent: emit });
  if (effect.to === 'library') { const lib = p.deck.remainingLibrary; for (let j = lib.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [lib[j], lib[k]] = [lib[k], lib[j]]; } }
  notes.push(`${cards.length} card${cards.length === 1 ? '' : 's'} from the graveyard ${effect.to === 'library' ? 'shuffled into the library' : 'exiled'}.`);
}
/** "the player or planeswalker it's attacking": the attack's planeswalker, else the defending player. */
export function attackedByB114(game, bindings) {
  const a = (game.combatState?.attackers || []).find(x => x.instanceId === bindings.sourceId);
  return a ? (a.targetId || a.defenderId) : null;
}
