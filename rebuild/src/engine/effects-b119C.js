// Phase 14 batch 9 (C): keyword mechanics and triggers the engine left by hand.   // b119C
export function staticAutoB119C(line) {
  const t = String(line || '').replace(/\([^()]*\)/g, '').trim();
  // Aura: "Threshold — Enchanted creature gets an additional +2/-2 as long as …" (combat.js conditionalSelf reads it from the Aura).
  const m = t.match(/^(?:Threshold|Delirium|Hellbent) — Enchanted creature gets an additional [+-]\d+\/[+-]\d+ as long as (.+?)\.?$/);
  if (m && /^(?:there are \w+ or more cards in your graveyard|there are \w+ or more card types among cards in your graveyard|you have no cards in hand)$/.test(m[1])) return true;
  if (cumulativeOrAutoB119C(t) || /^Haunt$/.test(t)) return true;   // Haunt: keywordTriggersB119C (creatures only: spell lines are not judged here)
  return false;
}
// "Cumulative upkeep {W} or {U}" (keyword-triggers-b49.js, ops.js costAlts): either symbol, once per age counter.
export function cumulativeOrAutoB119C(line) {
  return /^Cumulative upkeep\s+\{[^}]+\} or \{[^}]+\}\s*$/i.test(String(line || '').replace(/\([^()]*\)/g, '').trim());
}

// ---- Haunt (creatures) ----
// "Haunt. When this creature enters or the creature it haunts dies, <effect>."  The "enters" half is an ordinary trigger. The rest:
//  - this creature dies (keywordTriggersB119C, graveyard row): a trigger with a target creature; on resolution the card goes from the
//    graveyard to exile haunting that creature (card.haunting = its id), only if the target is still on the battlefield;
//  - the haunted creature dies (triggers.js sourceRows lists the exiled card for that event): the card's own "enters or the creature
//    it haunts dies" ability goes on the stack again (a copy of the parsed ability, so modes and targets work the same way).
import { locateCardInGame, moveCard, definitionFor } from './effects.js';
import { parseTriggeredAbilities } from './triggers.js';

const strip = text => String(text || '').replace(/\([^()]*\)/g, '');
const hasHaunt = d => /(?:^|\n)\s*Haunt\b/.test(strip(d?.oracleText)) && /\bCreature\b/.test(d?.typeLine || '');

export function keywordTriggersB119C(game, row, event, add) {
  const d = row.definition, card = row.card;
  if (!d || !card || !event || event.type !== 'dies') return;
  if (event.sourceId === card.instanceId && row.zone === 'graveyard' && !event.token && !card.token && hasHaunt(d))
    add('haunt', 'Haunt — exile it haunting target creature.', '', { compiled: { supported: true, requirements: [{ kind: 'target', bind: 'hauntTarget', scope: 'target creature', label: 'target creature' }], unsupported: [], effects: [{ kind: 'b119C-haunt', bind: 'hauntTarget' }] } });
  if (row.zone === 'exile' && card.haunting && card.haunting === event.sourceId && hasHaunt(d)) {
    const ab = parseTriggeredAbilities(d).find(a => /creature it haunts dies/i.test(String(a.trigger || a.text || '')));
    card.haunting = null;   // it haunts once: the exiled card stays in exile and the ability does not trigger again
    if (ab) add('haunt-dies', ab.text, ab.effect, { ...ab, id: 'keyword-haunt-dies', builtin: true });
  }
}

export function applyHauntB119C(game, controllerId, effect, bindings, notes) {
  const hit = locateCardInGame(game, bindings.sourceId), target = locateCardInGame(game, bindings[effect.bind]);
  if (!hit || hit.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard, so it does not haunt.'); return; }
  if (!target || target.zone !== 'battlefield' || !/\bCreature\b/.test(definitionFor(game, target.card)?.typeLine || '')) { notes.push('The target is gone, so the card does not haunt.'); return; }
  const moved = moveCard(game, hit.card.instanceId, 'exile', {});
  moved.card.haunting = target.card.instanceId;
  notes.push(`${definitionFor(game, moved.card)?.name || 'The card'} is exiled haunting ${definitionFor(game, target.card)?.name || 'a creature'}.`);
}

// ---- trigger wordings ----
/** true / false when the wording is one of this batch's; undefined otherwise (triggers.js generalMatch). */
export function b119cTriggerMatch(game, row, t, event) {
  const me = row.player.playerId;
  const creatureCard = id => { const hit = locateCardInGame(game, id); return !!hit && /\bCreature\b/.test(definitionFor(game, hit.card)?.typeLine || ''); };
  // "Whenever you tap an untapped creature an opponent controls" (Hylda, Solitary Sanctuary, Icewrought Sentry); "… one or more untapped
  // creatures your opponents control" (Sharae: the once-per-turn limit is the ability's own). The tapping effect's controller is on the event.
  if (/^Whenever you tap (?:an untapped creature an opponent controls|one or more untapped creatures your opponents control)$/i.test(t)) {
    if (event.type !== 'tapped') return false;
    return event.byControllerId === me && event.controllerId && event.controllerId !== me && event.wasTapped === false && creatureCard(event.sourceId);
  }
  if (/^Whenever the final chapter ability of a Saga you control triggers$/i.test(t)) return event.type === 'saga-final-triggers' && event.controllerId === me;
  if (/^Whenever the final chapter ability of a Saga you control resolves$/i.test(t)) return event.type === 'saga-final-resolved' && event.controllerId === me;
  return undefined;
}

/** Extra probe variants for triggers.js triggerCanFire (does the game ever fire this wording?). */
export const PROBE_VARIANTS_B119C = [
  { event: { byControllerId: 'me', wasTapped: false } },   // "Whenever you tap an untapped creature an opponent controls"
];

// ---- Sagas: "Whenever the final chapter ability of a Saga you control triggers / resolves" ----
// 'saga-final-triggers' is queued by triggers.js when a lore counter reaches the last chapter (sagaFinalTriggersB119C);
// 'saga-final-resolved' comes from a marker effect added to the final chapter's own effects (finalChapterExtraB119C, applied in effects.js).
import { sagaChapters, sagaFinalChapter } from './keyword-triggers.js';
import { compileEffectText } from './effects.js';

export function sagaFinalTriggersB119C(game, event, queue) {
  if (event?.type !== 'lore-counter' || !event.sourceId) return;
  const hit = locateCardInGame(game, event.sourceId), d = hit && definitionFor(game, hit.card);
  if (!d) return;
  const fin = sagaFinalChapter(d);
  if (fin > event.from && fin <= event.to) queue({ type: 'saga-final-triggers', sourceId: event.sourceId, controllerId: event.controllerId, definitionId: event.definitionId });
}
/** `extra` for the final chapter's keyword trigger: its effects plus the marker, only when the text compiles on its own. */
export function finalChapterExtraB119C(text, sourceName) {
  if (/\b(?:venture|discover|initiative|search your library|cascade|storm)\b/i.test(text)) return {};
  const r = compileEffectText(text, { sourceName });
  if (!r.supported || r.unsupported?.length || !r.effects.length) return {};
  return { compiled: { ...r, effects: [...r.effects, { kind: 'b119C-saga-final' }] } };
}
export function applySagaFinalB119C(game, controllerId, bindings, notes, emit) {
  emit({ type: 'saga-final-resolved', sourceId: bindings.sourceId, controllerId });
}
export const PROBE_EVENTS_B119C = ['saga-final-triggers', 'saga-final-resolved'];
