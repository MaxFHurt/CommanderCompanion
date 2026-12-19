// Phase 14 batch 7 (C): trigger wordings the game read but never fired, and conditional static lines (Threshold / Delirium / Hellbent / Descend).
//   - triggers: b117cTriggerMatch (hooked in triggers.js generalMatch after b116cTriggerMatch); b117cProbe* feed the audit's probe
//   - statics:  staticAutoB117C (hooked in effects-b116C.js staticAutoB116C), cantBeBlockedB117C / cantAttackBlockB117C (rules.js)
// New events sent by the game: 'phased-out' (flow.js untapStep, sent just before the permanent leaves the battlefield).
import { effectivePower, staticConditionHolds } from './combat.js';
import { findAnyCard, refersToSelf } from './trigger-subject.js';

const isCreatureLine = tl => /\bCreature\b/.test(String(tl || '').split('—')[0]);
const defOfCard = (game, card) => game.cardDefinitions?.[card?.definitionId] || null;

/** Is this player the monarch (status "monarch")? */
const isMonarch = p => (p?.statuses || []).some(x => String(x).toLowerCase() === 'monarch');

/** true / false when the wording is one of this batch's and understood for this event; undefined otherwise. */
export function b117cTriggerMatch(game, row, t, event, H) {
  let m;
  const me = row.player.playerId, selfId = row.card.instanceId;

  // "Whenever this creature phases in / phases out" (Shimmering Efreet, Teferi's Imp, Warping Wurm). Events come from flow.js untapStep.
  if ((m = t.match(/^When(?:ever)? (.+?) phases (in|out)$/i)) && refersToSelf(m[1], row.definition))
    return event.type === `phased-${m[2].toLowerCase()}` && event.sourceId === selfId;

  // "Whenever a creature you control that's enchanted or equipped attacks" (Reyav, Dogmeat): an Aura or Equipment is attached to the attacker.
  if (/^Whenever a creature you control that'?s enchanted or equipped attacks$/i.test(t)) {
    if (event.type !== 'attacks' || event.controllerId !== me) return false;
    if (row.card.attachedTo === event.sourceId) return true;   // this card is itself the Aura / Equipment (anything attached to a permanent is one)
    return (game.players || []).some(p => (p.deck?.battlefield || []).some(c => c.attachedTo === event.sourceId && /\b(?:Aura|Equipment)\b/.test(defOfCard(game, c)?.typeLine || '')));
  }

  // "Whenever an opponent casts a noncreature spell with mana value less than this creature's power" (Pollywog Prodigy).
  if ((m = t.match(/^Whenever an opponent casts a noncreature spell with mana value (less|greater) than (?:this creature|[A-Z][^']*)'s power$/i)) && /\bpower\b/.test(t)) {
    if (event.type !== 'spell-cast' || event.controllerId === me || isCreatureLine(event.typeLine)) return false;
    const power = effectivePower(row.card, row.definition, game), mv = Number(event.manaValue || 0);
    return m[1].toLowerCase() === 'less' ? mv < power : mv > power;
  }

  // "Whenever a creature is exiled from the battlefield" (Soulherder): any creature, any controller; tokens too (their type line is sent).
  if (/^Whenever a creature is exiled from the battlefield$/i.test(t))
    return event.type === 'zone-change' && event.from === 'battlefield' && event.to === 'exile' && isCreatureLine(event.typeLine);

  // "Whenever a permanent you control is put into a graveyard" (Aetherworks Marvel): from the battlefield (died, sacrificed, destroyed), not tokens.
  if (/^Whenever a permanent you control is put into a graveyard$/i.test(t))
    return event.type === 'put-into-graveyard' && event.from === 'battlefield' && event.lastControllerId === me;

  // "Whenever an opponent attacks you while you're the monarch" (Emberwilde Captain).
  if (/^Whenever an opponent attacks you while you'?re the monarch$/i.test(t))
    return event.type === 'attackers-declared' && event.controllerId !== me && (event.attacks || []).some(a => a.defenderId === me) && isMonarch(row.player);

  // "Whenever an opponent attacks you and/or one or more planeswalkers you control" (Cunning Rhetoric): once per attack declaration.
  if (/^Whenever an opponent attacks you and\/or one or more planeswalkers you control$/i.test(t))
    return event.type === 'attackers-declared' && event.controllerId !== me && (event.attacks || []).some(a => a.defenderId === me);

  // "Whenever a source you control deals 5 or more damage to a player" (Dragonborn Champion): one source, one damage event.
  if ((m = t.match(/^Whenever a source you control deals (\d+) or more damage to a player$/i))) {
    if (!['damage-player', 'combat-damage-player'].includes(event.type) || event.controllerId !== me) return false;
    return Number(event.amount || 0) >= Number(m[1]);
  }
  return undefined;
}

/** Audit probe: events and variants the matcher above needs (only tried when the usual probe never fires the trigger). */
export const PROBE_EVENTS_B117C = ['phased-in', 'phased-out'];
export const PROBE_VARIANTS_B117C = [{ event: { manaValue: 0 } }, { event: { from: 'battlefield', lastControllerId: 'me' } }];
/** Damage amount a probe event should carry for "deals 5 or more damage". */
export function probeAmountB117C(trigger) { const m = String(trigger || '').match(/deals (\d+) or more damage/i); return m ? Number(m[1]) : null; }

// ── Conditional statics: Threshold / Delirium / Hellbent / Descend ────────────────────────────────────────────────────────
// "Threshold — This creature can't be blocked as long as there are seven or more cards in your graveyard." (Cephalid Inkmage)
// "Delirium — This creature can't attack or block unless there are four or more card types among cards in your graveyard." (Patchwork Beastie)
// "Descend 8 — SELF can't attack or block unless there are eight or more permanent cards in your graveyard." (The Ancient One)
// "Delirium — This spell costs {2} less to cast if there are four or more card types among cards in your graveyard." (Dusk Feaster)
// "Threshold — You can't cast this spell unless there are seven or more cards in your graveyard." (Proft, Sinister Mastermind)
// "White creatures get +1/+1." + "Threshold — White creatures get an additional +1/+1 as long as …" (Divine Sacrament)
// The conditions are the ones combat.js controllerCond reads (staticConditionHolds); anything else stays by hand.
const COND = '(?:there are \\w+ or more cards in your graveyard|there are \\w+ or more card types among cards in your graveyard|there are \\w+ or more permanent cards in your graveyard|you have no cards in hand)';
const PREFIX = '(?:[A-Z][a-z]+(?: [a-z]+| \\d+)? — )?';
const NAME = '(?:This creature|[A-Z][^ ]*(?: [A-Z][^ ]*)*)';
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const bare = line => String(line || '').replace(/\([^()]*\)/g, '').trim();
const selfNames = def => { const full = String(def?.name || '').split(' // ')[0].trim(), out = ['This creature']; if (full) out.push(full, full.split(',')[0].trim()); return [...new Set(out)].filter(Boolean); };
const selfAlt = def => `(?:${selfNames(def).map(esc).join('|')})`;
const reUnblockable = alt => new RegExp(`^${PREFIX}${alt} can'?t be blocked as long as (${COND})\\.?$`, 'i');
const reRestrict = alt => new RegExp(`^${PREFIX}${alt} can'?t (attack or block|attack|block) unless (${COND})\\.?$`, 'i');
const reNoCast = new RegExp(`^${PREFIX}You can'?t cast this spell unless (${COND})\\.?$`, 'i');
const reCostLess = new RegExp(`^${PREFIX}This spell costs \\{(\\d+)\\} less to cast if (${COND})\\.?$`, 'i');
const linesOf = def => String(def?.oracleText || '').split('\n');

/** Does the printed text have these conditional lines (so wholesale "can't be blocked" / "can't block" tests must skip them)? */
export function withoutConditionalLinesB117C(def) {
  const text = String(def?.oracleText || '');
  if (!/ (?:as long as|unless) /.test(text)) return text;
  const alt = selfAlt(def), u = reUnblockable(alt), r = reRestrict(alt);
  return text.split('\n').filter(l => !(u.test(bare(l)) || r.test(bare(l)))).join('\n');
}
const holds = (game, card, cond) => !!game && !!card && staticConditionHolds(game, card, cond);

/** "can't be blocked as long as COND": is it unblockable right now? */
export function cantBeBlockedNowB117C(game, card, def) {
  const re = reUnblockable(selfAlt(def));
  return linesOf(def).some(l => { const m = bare(l).match(re); return !!m && holds(game, card, m[1]); });
}
/** "can't attack/block unless COND": the first reason this creature cannot do `what` ('attack' or 'block') now, or null. */
export function restrictedUnlessB117C(game, card, def, what) {
  if (!game || !card) return null;
  const re = reRestrict(selfAlt(def));
  for (const l of linesOf(def)) {
    const m = bare(l).match(re);
    if (!m || !(m[1].toLowerCase() === 'attack or block' || m[1].toLowerCase() === what)) continue;
    if (!holds(game, card, m[2])) return `It can't ${what} unless ${m[2]}.`;
  }
  return null;
}
/** "You can't cast this spell unless COND": the reason it cannot be cast now, or null. */
export function castRestrictionB117C(game, player, card, def) {
  for (const l of linesOf(def)) {
    const m = bare(l).match(reNoCast);
    if (m && !holds(game, { ...card, controllerId: player.playerId }, m[1])) return `You can't cast ${def?.name || 'this spell'} unless ${m[1]}.`;
  }
  return null;
}
/** "This spell costs {N} less to cast if COND": generic reduction now (0 when the condition fails). */
export function costLessIfB117C(game, player, card, def) {
  let n = 0;
  for (const l of linesOf(def)) {
    const m = bare(l).match(reCostLess);
    if (m && holds(game, { ...card, controllerId: player.playerId }, m[2])) n += Number(m[1]);
  }
  return n;
}
/** "White creatures get +1/+1." (every white creature, whoever controls it): the bonus this card's controller-less static gives `card`. */
export function plainColorAnthemB117C(game, card) {
  const out = { power: 0, toughness: 0 }, cdef = defOfCard(game, card);
  if (!game || !cdef || !/\bCreature\b/.test(String(cdef.typeLine || '').split('—')[0])) return out;
  const COLORS = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
  for (const p of game.players || []) for (const source of p.deck?.battlefield || []) {
    const text = String(defOfCard(game, source)?.oracleText || '');
    if (!/creatures get [+-]\d/.test(text)) continue;
    for (const l of text.split('\n')) {
      const m = bare(l).match(/^(White|Blue|Black|Red|Green) creatures get ([+-]\d+)\/([+-]\d+)\.?$/);
      if (m && (cdef.colors || []).includes(COLORS[m[1].toLowerCase()])) { out.power += Number(m[2]); out.toughness += Number(m[3]); }
    }
  }
  return out;
}
/** For the rules audit (effects-b116C staticAutoB116C): static lines this batch reads. */
export function staticAutoB117C(line) {
  const t = bare(line);
  // Draft-matters lines (Conspiracy: Cogwork Spy, Cogwork Tracker): they act only while drafting, so in a game they do nothing.
  const sentences = t.split(/(?<=\.)\s+/).filter(Boolean);
  if (sentences.length && sentences.every(x => /^(?:Reveal (?:this card|the next card you draft)(?: as you draft it)?(?: and note [^.]+)?|You may look at the next card drafted from this booster pack|This creature attacks a player you noted for cards named [^.]+ each combat if able)\.?$/i.test(x))) return true;
  return new RegExp(`^${PREFIX}${NAME} can'?t be blocked as long as ${COND}\\.?$`, 'i').test(t)
    || new RegExp(`^${PREFIX}${NAME} can'?t (?:attack or block|attack|block) unless ${COND}\\.?$`, 'i').test(t)
    || reNoCast.test(t) || reCostLess.test(t)
    || /^This spell costs \{\d+\} less to cast if you control (?:an?|two or more) [^.]+?\. It also costs \{\d+\} less to cast if you control (?:an?|two or more) [^.]+?\.?$/i.test(t)   // b140B: Geistlight Snare (casting.js costChanges reads both sentences)
    || /^(?:White|Blue|Black|Red|Green) creatures get [+-]\d+\/[+-]\d+\.?$/.test(t);
}
