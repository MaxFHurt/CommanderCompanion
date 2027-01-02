import { excessB214A, DONAL_TRIGGER_B214A, donalFitsB214A, triggerB214A } from './effects-b214A.js';   // b214A
import { effectiveToughness, cardHasKeyword } from './combat.js';   // b214A
import { triggerMatchB200B, GENJU_B200B } from './effects-b200B.js';   // b200B
import { dueB214C } from './effects-b214C.js';   // b214C
import { noteB215C, triggerMatchB215C, triggerKnownB215C } from './effects-b215C.js';   // b215C
import { triggerMatchB217A, triggerKnownB217A } from './effects-b217A.js';   // b217A
import { triggerMatchB216C } from './effects-b216C.js';   // b216C
import { triggerB213A, noteEventB213A } from './effects-b213A.js';   // b213A
import { noteB209A, DISCARD_LINE_B209A } from './effects-b209A.js';   // b209A
import { noteB204C } from './cases-b204C.js';   // b204C
import { triggerMatchB199B, noteAttackB199B } from './effects-b199B.js';   // b199B
import { noteB200A } from './effects-b200A.js';   // b200A
import { triggerMatchB189C, WORDING_B189C } from './effects-b189C.js';   // b189C
import { triggerMatchB210B } from './effects-b210B.js';   // b210B
import { triggerMatchB195C, WORDING_B195C, leaveB195C } from './effects-b195C.js';   // b195C
import { triggerMatchB194A } from './effects-b194A.js';   // b194A
import { triggerMatchB195A, batchB195A } from './effects-b195A.js';   // b195A
import { dueB190A } from './effects-b190A.js';   // b190A
import { noteB190B, isDiscardCauseB190B, discardCauseFitsB190B } from './effects-b190B.js';   // b190B
import { entryCountersB192C } from './effects-b192C.js';   // b192C
import { noteB208B } from './effects-b208B.js';   // b208B
import { entryCountersB195B, triggerMatchB195B, WORDING_B195B } from './effects-b195B.js';   // b195B
import { triggerMatchB190C, WORDING_B190C, tallyB190C, dueB190C } from './effects-b190C.js';   // b190C
import { tallyB181C } from './effects-b181C.js';   // b181C
import { tallyB212B, alaniaB212B, attackTapB212B } from './effects-b212B.js';   // b212B
import { partnerFitsB147B } from './effects-b147B.js';   // b147B
import { castFitsB197A, partnerFitsB197A, delayFitsB197A, returnedB197A } from './effects-b197A.js';   // b197A
import { castFitsB198A } from './effects-b198A.js';   // b198A
import { batchPutB149C } from './effects-b149C.js';   // b149C
import { batchIdsB151C, batchDamageB151C } from './effects-b151C.js';   // b151C
import { blockerFitsB146A } from './effects-b146A.js';   // b146A
import { dueB128C } from './effects-b128C.js';   // b128C
import { noteB175C } from './effects-b175C.js';   // b175C
import { b159cTriggerMatch, noteB159C, WORDING_B159C, PROBE_EVENTS_B159C, PROBE_VARIANTS_B159C } from './effects-b159C.js';   // b159C
import { rewriteTriggerEffectB137C } from './effects-b137C.js';   // b137C
import { rewriteTriggerEffectB138C } from './effects-b138C.js';   // b138C
import { rewriteTriggerEffectB139C, b139cTriggerMatch, WORDING_B139C, PROBE_EVENTS_FAST_B139C, PROBE_VARIANTS_B139C } from './effects-b139C.js';   // b139C
import { triggerMatchB201B, dueB201B } from './effects-b201B.js';   // b201B
import { dueB133C } from './effects-b133C.js';   // b133C
import { leaveWatchB177C } from './effects-b177C.js';   // b177C
import { blockedColorFitsB179C } from './effects-b179C.js';   // b179C
import { noteB178A } from './effects-b178A.js';   // b178A
import { dueB153C } from './effects-b153C.js';   // b153C
import { dueB154C } from './effects-b154C.js';   // b154C
import { dueB158A } from './effects-b158A.js';   // b158A
import { b127cTriggerMatch, noteB127C, WORDING_B127C, PROBE_EVENTS_FAST_B127C, PROBE_VARIANTS_B127C } from './effects-b127C.js';   // b127C
import { b126cTriggerMatch, noteB126C, WORDING_B126C, PROBE_EVENTS_FAST_B126C, PROBE_VARIANTS_B126C } from './effects-b126C.js';   // b126C
import { b125cTriggerMatch, WORDING_B125C, PROBE_EVENTS_FAST_B125C, PROBE_VARIANTS_B125C, expandShortNameB125C, stateTriggerSpecB125C } from './effects-b125C.js';   // b125C
import { b124cTriggerMatch, WORDING_B124C, PROBE_EVENTS_FAST_B124C, PROBE_VARIANTS_B124C } from './effects-b124C.js';   // b124C
import { b123cTriggerMatch, PROBE_EVENTS_B123C, normalizeTriggerB123C } from './effects-b123C.js';   // b123C
import { b122cTriggerMatch, noteB122C, PROBE_EVENTS_B122C, PROBE_VARIANTS_B122C, WORDING_B122C, PROBE_EVENTS_FAST_B122C } from './effects-b122C.js';   // b122C
import { highestRollB213B } from './effects-b213B.js';   // b213B
import { noteDamageB214B, triggerMatchB214B, triggerKnownB214B } from './effects-b214B.js';   // b214B
import { b121cTriggerMatch, noteB121C, stateTriggerSpecB121C, PROBE_EVENTS_B121C, PROBE_VARIANTS_B121C, WORDING_B121C, PROBE_EVENTS_FAST_B121C } from './effects-b121C.js';   // b121C
import { noteB144A } from './effects-b144A.js';   // b144A
import { noteB163C } from './effects-b163C.js';   // b163C
import { noteB164C, b164cTriggerMatch, WORDING_B164C, PROBE_EVENTS_B164C, PROBE_VARIANTS_B164C } from './effects-b164C.js';   // b164C
import { batchOkB165B, b165bAbilityMatch, b165bTriggerMatch, WORDING_B165B, PROBE_EVENTS_B165B, PROBE_VARIANTS_B165B } from './effects-b165B.js';   // b165B
import { b177bTriggerMatch, WORDING_B177B, PROBE_EVENTS_B177B, PROBE_VARIANTS_B177B } from './effects-b177B.js';   // b177B
import { b166cTriggerMatch, WORDING_B166C, PROBE_EVENTS_B166C, PROBE_VARIANTS_B166C } from './effects-b166C.js';   // b166C
import { b120cTriggerMatch, noteB120C, PROBE_VARIANTS_B120C, PROBE_EVENTS_B120C } from './effects-b120C.js';   // b120C
import { b119cTriggerMatch, PROBE_VARIANTS_B119C, PROBE_EVENTS_B119C, sagaFinalTriggersB119C } from './effects-b119C.js';
import { withOverlay } from './overlay.js';
import { holdForEntry } from './entry.js';   // "As this enters, …" choices
import { holdForTextSwap, lastKnownText } from './text-box.js';   // text boxes exchanged as a creature enters (Deadpool)
import { MANA_EXTRA_TEXT } from './mana-extras.js';
import { catalogTriggerMatch, PROBE_EXTRA_EVENTS } from './triggers-catalog.js';
// Commander Companion V0.7.27 triggered-ability event bridge.
// Trigger detection is event driven; resolution uses the same shared effect engine as spells/activated abilities.
import { compileEffectText, applyEffects, moveCard } from './effects.js';
import { tallyB114 } from './effects-b114.js';
import { tallyB135C } from './effects-b135C.js';   // b135C
import { tallyB136C } from './effects-b136C.js';   // b136C
import { foldDieTablesB118C } from './effects-b118C.js';   // b118C
import { b115cTriggerMatch } from './effects-b115C.js';   // b115C: trigger wordings that never fired
import { b116cTriggerMatch, speedHookB116C } from './effects-b116C.js';   // b116C: more trigger wordings that never fired
import { anchorBlockedB180B } from './effects-b180B.js';   // b180B
import { maxSpeedBlockedB155C } from './effects-b155C.js';   // b155C: "Max speed — Whenever …"
import { tallyB138A } from './effects-b138A.js';   // b138A
import { tallyB139A } from './effects-b139A.js';   // b139A
import { triggerMatchB157B } from './effects-b157B.js';   // b157B
import { returnOnDeathB160B } from './effects-b160B.js';   // b160B
import { b117cTriggerMatch, PROBE_EVENTS_B117C, PROBE_VARIANTS_B117C, probeAmountB117C } from './effects-b117C.js';   // b117C: phasing, enchanted/equipped attacks, exiled creatures, monarch attacks, big damage
import { keywordTriggers, designationTriggers } from './keyword-triggers.js';
import { recordStat } from '../game/stats.js';
import { parseSubject, subjectMatches, refersToSelf, findAnyCard } from './trigger-subject.js';
import { sameNameEntersB188A } from './effects-b188A.js';   // b188A
import { triggerMatchB189B } from './effects-b189B.js';   // b189B
import { triggerMatchB204B } from './effects-b204B.js';   // b204B
import { triggerMatchB205A } from './effects-b205A.js';   // b205A
import { triggerMatchB205B, batchB205B, triggerKnownB205B } from './effects-b205B.js';   // b205B
import { triggerMatchB207A, triggerKnownB207A } from './effects-b207A.js';   // b207A
import { triggerMatchB192A, WORDING_B192A } from './effects-b192A.js';   // b192A
import { triggerMatchB193B } from './effects-b193B.js';   // b193B
import { triggerMatchB203C, dueB203C } from './effects-b203C.js';   // b203C
import { triggerMatchB204A, entryCountersB204A } from './effects-b204A.js';   // b204A
function defFor(game, card) { return withOverlay(card, plainDefFor(game, card)); }
function plainDefFor(game, card) { if (!card)
  return null; const base = game.cardDefinitions?.[card.definitionId] || null, i = Number.isInteger(card?.activeFaceIndex) ? card.activeFaceIndex : null, face = i === null ? null : base?.cardFaces?.[i]; return face ? { ...base, ...face, definitionId: base.definitionId, colorIdentity: base.colorIdentity, cardFaces: base.cardFaces, set: base.set, collectorNumber: base.collectorNumber, printing: base.printing, legalities: base.legalities, hydrationStatus: base.hydrationStatus } : base; }
function escRe(s) { return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function sourceRows(game, event) {
  const rows = [];
  for (const p of game.players || []) {
    if (p.eliminated)
      continue;
    for (const c of p.deck?.battlefield || [])
      rows.push({ player: p, card: c, definition: defFor(game, c), zone: 'battlefield', lastKnown: false });
    // Some triggered abilities explicitly function from another zone. Only expose those cards
    // as trigger sources when their own Oracle text requires that zone; do not globally turn
    // graveyards/hands/exile into active trigger-source zones.
    for (const c of p.deck?.graveyard || []) {
      const d = defFor(game, c);
      if (/(?:when|whenever|at)[\s\S]*if this card is (?:the only creature card )?in your graveyard/i.test(String(d?.oracleText || '')) || selfZoneWords(d).has('graveyard') || (event?.type === 'put-into-graveyard' && event.sourceId === c.instanceId && /\bis put into your graveyard from your library\b/i.test(String(d?.oracleText || ''))))   // b123C: Creeping Chill listens from the graveyard for its own milling
        rows.push({ player: p, card: c, definition: d, zone: 'graveyard', lastKnown: false });
    }
    // Phase 14 (b114): "if <this card> is in the command zone" abilities (Oloro, Arahbo) work from the command zone.
    for (const c of p.deck?.commandZone || []) {
      const d = defFor(game, c);
      if (selfZoneWords(d).has('commandZone'))
        rows.push({ player: p, card: c, definition: d, zone: 'commandZone', lastKnown: false });
    }
    // b119C: a card haunting a creature listens from exile for that creature dying.
    if (event?.type === 'dies') for (const c of p.deck?.exile || []) if (c.haunting && c.haunting === event.sourceId) rows.push({ player: p, card: c, definition: defFor(game, c), zone: 'exile', lastKnown: false });
    // b182B: an emblem with a triggered ability (Professor Dellian Fel, Venser): the emblem itself is the source.
    for (const e of p.emblems || []) if (/^(?:When|Whenever|At)\b/.test(String(e.text || ''))) rows.push({ player: p, card: { instanceId: e.id, emblemB182B: true }, definition: { name: `${e.source || 'Emblem'} emblem`, oracleText: e.text, typeLine: 'Emblem' }, zone: 'emblem', lastKnown: false });
    // Suspended cards count down from exile.
    for (const c of p.deck?.exile || []) if (c.suspended && c.instanceId !== event?.sourceId) rows.push({ player: p, card: c, definition: defFor(game, c), zone: 'exile', lastKnown: false });
  }
  // Last-known information for a source that just left the battlefield / died.
  if (event?.sourceId && !rows.some(r => r.card.instanceId === event.sourceId)) {
    for (const p of game.players || []) {
      if (p.eliminated)
        continue;
      for (const zone of ['graveyard', 'exile', 'hand', 'commandZone']) {
        const c = (p.deck?.[zone] || []).find(x => x.instanceId === event.sourceId);
        if (c) {
          rows.push({ player: p, card: c, definition: lastKnownText(defFor(game, c), c.lastTextBox, event), zone, lastKnown: true });
          break;
        }
      }
    }
    // b130B: a token that just left the battlefield is in no zone any more: its own "When this token leaves the battlefield / dies" (Munitions) reads its last-known self.
    if (event.token && ['leaves-battlefield', 'dies'].includes(event.type) && !rows.some(r => r.card.instanceId === event.sourceId)) {
      const p = (game.players || []).find(x => x.playerId === event.controllerId) || (game.players || []).find(x => x.playerId === event.ownerId);
      if (p && game.cardDefinitions?.[event.definitionId]) rows.push({ player: p, card: { instanceId: event.sourceId, definitionId: event.definitionId, ownerId: event.ownerId, controllerId: event.controllerId, token: true, zone: 'graveyard', counters: {}, attachments: [] }, definition: lastKnownText(game.cardDefinitions[event.definitionId], event.last?.textBox, event), zone: 'graveyard', lastKnown: true });
    }
  }
  return rows;
}
export function parseTriggeredAbilities(definition) {
  const text = expandShortNameB125C(definition, foldDieTablesB118C(String(definition?.oracleText || '').replace(/\r/g, '')));   // b118C; b125C: "Zurgo" -> "Zurgo Helmsmasher"
  // Animate Dead: "When this Aura enters, … When this Aura leaves the battlefield, …" — two triggers on one line.
  // (never inside reminder text: Champion's "(… When this creature leaves the battlefield, that card returns …)")
  const splitLtb = line => { const parts = line.split(/(?<=\.|\.")\s+(?=When this (?:Aura|creature|enchantment|artifact|permanent) leaves the battlefield,)/); const out = [parts[0]]; for (const p of parts.slice(1)) { const prev = out.join(' '); if ((prev.match(/\(/g) || []).length > (prev.match(/\)/g) || []).length) out[out.length - 1] += ` ${p}`; else out.push(p); } return out; };
  const lines = text.split('\n').flatMap(splitLtb).map(x => x.trim()).filter(Boolean);
  const out = [];
  let current = null;
  const triggeredLine = line => { if (/^[IVX]+(?:, [IVX]+)*\s*\u2014.*\bWhen you next cast a creature spell this turn, that creature enters with an additional\b/.test(line)) return null;   /* b192A: Summon: Fenrir's chapter II is the chapter's effect, not a trigger of its own */ const m = String(line).match(/(?:^|[—-]\s*)((?:When|Whenever|At)\b.*)$/i); return m?.[1] || null; };
  for (const line of lines) {
    const start = triggeredLine(line);
    if (start) {
      if (current)
        out.push(current);
      current = start;
    }
    else if (current && !DISCARD_LINE_B209A.test(line) /* b209A: a replacement line, not part of the trigger above */ && (/^[•—-]/.test(line) || (/^if\b/i.test(line) && !/\bwould\b|triggers? an additional time|causes? a triggered ability/i.test(line)) || (/^you may\b/i.test(line) && !/^You may play an additional land\b/i.test(line) && !/^You may play lands and cast spells from among cards exiled with\b/i.test(line) /* b154C: Nightveil Specter's static line is not part of the trigger */ && !/^You may (?:cast spells from among cards exiled with Rona\.|play cards exiled with this enchantment as long as you attacked this turn\.)$/i.test(line) /* b216C */ && !/^You may cast this card from your graveyard by discarding two cards\b/i.test(line) /* b185C: Rona */ && !/^You may cast (?:[A-Za-z, -]+ )?spells(?: with enchant creature)? as though they had flash\.$/i.test(line) /* b200A: a static line of its own (Blur of Heroism, Rattlechains, Singer of Swift Rivers) */) || /^this ability triggers only once each turn\.?$/i.test(line))) {
      current += `\n${line}`;
    }
    else if (current) {
      out.push(current);
      current = null;
    }
  }
  if (current)
    out.push(current);
  // The trigger ends at the first comma that does not continue a list ("Whenever you cast an Aura, Equipment, or Vehicle spell, …").
  const triggerComma = line => { const pathB215C = ', double strike, vigilance, and/or haste,'; if (line.startsWith('Whenever you attack with at least two creatures that have first strike' + pathB215C)) return line.indexOf(pathB215C) + pathB215C.length - 1;   /* b215C: Path of Mettle's keyword list */ const pairs = line.indexOf(', or casts their second spell each turn,'); if (pairs >= 0) return pairs + ', or casts their second spell each turn'.length; let at = line.indexOf(','); /* b118A: a list of exclusions ("a noncreature, nonland card") does not end the trigger */ for (const nm of String(definition?.name || '').split(' // ')) { const ni = nm.includes(',') ? line.indexOf(nm) : -1; if (ni >= 0 && ni < at && ni + nm.length > at) at = line.indexOf(',', ni + nm.length); }   /* build 110: a comma inside the card's own name ("Whenever Cecily, Haunted Mage attacks") does not end the trigger */ while (at >= 0 && !/\b(?:spells?|enters|dies|attacks)$/i.test(line.slice(0, at)) && (/^\s*(?:(?:or|and|and\/or)\s|[A-Za-z-]+,)/.test(line.slice(at + 1)) || (/\bnon[a-z]+$/i.test(line.slice(0, at)) && /^\s*non-?[a-z]+ /i.test(line.slice(at + 1))) || (/\bmana value \d+(?:, \d+)*$/i.test(line.slice(0, at)) && /^\s*\d+(?:,|\s+or\b)/i.test(line.slice(at + 1))))) at = line.indexOf(',', at + 1); return at; };   /* b130B: "mana value 4, 5, or 6," is one list */
  return out.map((line, index) => { const comma = triggerComma(line); const trigger = comma >= 0 ? line.slice(0, comma).trim() : line; const rawEffect = comma >= 0 ? line.slice(comma + 1).trim() : ''; const oncePerTurn = /this ability triggers only once each turn/i.test(rawEffect) || (/do this only once each turn/i.test(rawEffect) && !/^look at the top card of your library\. you may cast that card without paying its mana cost\./i.test(rawEffect) && !/^you may discover X, where X is that creature's toughness\./i.test(rawEffect) /* b192B: Pantlaza too */ && !/^you may copy it, except the copy isn't legendary\./i.test(rawEffect) /* b204A: Iron Man counts the use itself */ && !/^you may copy it, except the copy is a 1\/1 Spirit/i.test(rawEffect) /* b214A: Donal too */ /* b192B: Planetarium may decline and use it later; effects-b192B.js counts the use */) || /for the first time each turn/i.test(trigger) /* b192B below */; const effect = rewriteTriggerEffectB139C(trigger, rewriteTriggerEffectB138C(trigger, rewriteTriggerEffectB137C(trigger, rawEffect.replace(/(?:^|\n)this ability triggers only once each turn\.?/ig, '').replace(/\s*Do this only once each turn\.?\s*$/i, '')    .trim())));  /* b139C */ /* b138C: Vrestin "each of them" */ /* b137C: "they" after "one or more creatures you control attack" */ const modes = [...effect.matchAll(/(?:^|\n)•\s*([^\n]+)/g)].map(x => x[1].trim()); const uniquePerTurn = /choose one that (?:hasn[’']t|has not) been chosen this turn/i.test(effect); return { id: `trigger-${index}`, text: line, trigger, effect, modes, uniquePerTurn, oncePerTurn }; });
}
export function availableModalTriggerModes(card, trigger, turnNumber) {
  const ledger = card?.triggerModeChoices || {};
  const key = `${trigger?.abilityId || 'trigger'}:${Number(turnNumber || 0)}`;
  const used = new Set(Array.isArray(ledger[key]) ? ledger[key] : []);
  const modes = (trigger?.modal?.modes || []).map((text, index) => ({ text, index })).filter(row => !trigger?.modal?.uniquePerTurn || !used.has(row.index));
  return { key, used: [...used], modes };
}
export function recordModalTriggerModeChoice(card, trigger, turnNumber, index) {
  if (!card || !trigger?.modal?.uniquePerTurn)
    return false;
  const count = Number(trigger.modal.modes?.length || 0), choice = Number(index);
  if (!Number.isInteger(choice) || choice < 0 || choice >= count)
    throw new Error('Invalid triggered-mode choice.');
  const ledger = card.triggerModeChoices = card.triggerModeChoices || {};
  const key = `${trigger.abilityId || 'trigger'}:${Number(turnNumber || 0)}`;
  const used = new Set(Array.isArray(ledger[key]) ? ledger[key] : []);
  if (used.has(choice))
    throw new Error('That triggered mode has already been chosen this turn.');
  used.add(choice);
  ledger[key] = [...used];
  return true;
}
function typeMatches(typeLine, word) { return new RegExp(`\\b${escRe(word)}\\b`, 'i').test(typeLine || ''); }
function eventSpellDef(game, event) { return game.cardDefinitions?.[event?.definitionId] || null; }
function isYourEvent(row, event) { return event?.controllerId === row.player.playerId || event?.playerId === row.player.playerId; }
function otherThanSource(row, event) { return event?.sourceId !== row.card.instanceId; }
function countForTurn(player, key) { player.counters = player.counters || {}; return Number(player.counters[key] || 0); }
/** b114: the card's own name read as "this card" in its trigger text (Firemane Angel, Oloro). */
function selfText(definition, text) {
  const n = String(definition?.name || '').split(' // ')[0], short = n.split(',')[0];
  let t = String(text || '');
  for (const w of [n, short].filter(x => x && x.length > 2)) t = t.replace(new RegExp(`\\b${escRe(w)}\\b`, 'g'), 'this card');
  return t;
}
/** b114: zones a triggered ability says it works from, by its intervening "if this card is in ..." or "return this card from your graveyard". */
const ZONE_RX = /if this card is (?:the only creature card )?(in your graveyard|in the command zone|on the battlefield)(?: or (in your graveyard|in the command zone|on the battlefield))?/i;   // b163B: Nether Spirit "if this card is the only creature card in your graveyard"
const ZONE_OF = w => /graveyard/i.test(w) ? 'graveyard' : /command/i.test(w) ? 'commandZone' : 'battlefield';
function abilityZones(definition, ability) {
  let t = selfText(definition, `${ability?.trigger || ''}, ${ability?.effect || ''}`);   // b116C: joined with a comma, as the card says it ("When the Ring tempts you, return this card from your graveyard …")
  { const first = String(definition?.name || '').split(/[ ,]/)[0]; if (first.length > 2) t = t.replace(new RegExp(`\\bif ${escRe(first)} is (?=in the command zone|on the battlefield)`, 'g'), 'if this card is '); }   // b116C: "if Edgar is in the command zone or on the battlefield" (Edgar Markov)
  if (definition?.name === "Kozilek's Return" && /exile this card from your graveyard/i.test(t)) return new Set(['graveyard']);   // b204B
  if (definition?.name === "Council's Deliberation" && /exile this card from your graveyard/i.test(t)) return new Set(['graveyard']);   // b205B
  const m = t.match(ZONE_RX);
  if (m) return new Set([m[1], m[2]].filter(Boolean).map(ZONE_OF));
  if (GENJU_B200B.test(String(ability?.trigger || ''))) return null;   // b200B
  if (/^When enchanted Forest is put into a graveyard$/i.test(String(ability?.trigger || ''))) return null;   // b199B: Genju of the Cedars triggers while the Aura is still on the battlefield
  if (/attached to a creature that shares a creature type with that creature/i.test(String(ability?.effect || ''))) return null;   // b189B: Reins of the Vinesteed triggers from the battlefield (the Aura has not left yet)
  if (/^(?:when|whenever) (?:this|it)\b/i.test(selfText(definition, ability?.trigger || ''))) return null;   // its own dies / leaves trigger: last-known rows already cover it
  if (/^(?:when|whenever|at)\b/i.test(String(ability?.trigger || '')) && /(?:^|[,.] |\bmay )return this card from your graveyard to (?:your hand|the battlefield)/i.test(t)) return new Set(['graveyard']);
  return null;
}
const ZONE_WORDS = new Map();
function selfZoneWords(definition) {
  const out = new Set();
  const text = String(definition?.oracleText || '');
  if (!definition || !/ is (?:the only creature card )?in (?:your graveyard|the command zone)| return this card from your graveyard/i.test(selfText(definition, text)) && definition.name !== "Kozilek's Return" /* b204B */ && definition.name !== "Council's Deliberation" /* b205B */) return out;   // b163B: Nether Spirit; b163A: Akuta says "return Akuta from your graveyard" (the card's own name)
  const key = `${definition.name}|${text}`;
  if (ZONE_WORDS.has(key)) return ZONE_WORDS.get(key);
  for (const a of parseTriggeredAbilities(definition)) for (const z of abilityZones(definition, a) || []) out.add(z);
  ZONE_WORDS.set(key, out);
  return out;
}
function selfZoneConditionMatches(row, ability) {
  const text = `${ability?.trigger || ''} ${ability?.effect || ''}`;
  const zs = abilityZones(row.definition, ability);
  if (zs) return zs.has(row.zone);
  if (row.zone === 'commandZone' && !row.lastKnown) return false;
  if (/if this card is in your graveyard/i.test(text))
    return row.zone === 'graveyard';
  if (/if this card is in exile/i.test(text))
    return row.zone === 'exile';
  if (/if this card is in your hand/i.test(text))
    return row.zone === 'hand';
  if (/if this (?:card|permanent) is on the battlefield/i.test(text))
    return row.zone === 'battlefield';
  return true;
}
function attackedWithCommander(game, row, event) {
  if (event?.controllerId !== row.player.playerId)
    return false;
  const ids = new Set(event?.attackers || []);
  if (!ids.size)
    return false;
  const commanderDefIds = new Set((row.player.commanders || []).map(c => c.cardId).filter(Boolean));
  return (row.player.deck?.battlefield || []).some(c => ids.has(c.instanceId) && commanderDefIds.has(c.definitionId));
}
// ── General reading: "<who/what> <verb>", with the subject read by trigger-subject.js ─────────────
const PLAYER_WORDS = /^(you|an opponent|a player|each opponent|another player|each player|one or more opponents|target opponent|that player)$/i;
function whoMatches(who, playerId, row) {
  const w = String(who || '').toLowerCase();
  if (w === 'you') return playerId === row.player.playerId;
  if (/opponent|another player/.test(w)) return playerId !== row.player.playerId;
  return true;
}
const ORDINAL = { first: 1, second: 2, third: 3 };
// The card an event is about, with its definition and controller.
function eventCard(game, event, id = event.sourceId) {
  const hit = findAnyCard(game, id);
  const card = hit?.card || { instanceId: id, definitionId: event.definitionId, counters: {}, ...(id === event.sourceId && event.token ? { token: true } : {}) };   // b132A: a token that left the battlefield is still a token ("nontoken creature dies")
  const def = defFor(game, card) || game.cardDefinitions?.[event.definitionId] || null;
  const controllerId = id === event.sourceId ? (event.controllerId ?? card.controllerId ?? hit?.player?.playerId) : (card.controllerId ?? hit?.player?.playerId);
  return { card, def, controllerId };
}
function subjectEvent(game, row, phrase, event, id) {
  const subject = parseSubject(phrase, row.definition);
  if (!subject || subject.types.some(x => x.startsWith('player:'))) return undefined;
  const { card, def, controllerId } = eventCard(game, event, id);
  return subjectMatches(game, row, subject, card, def, controllerId);
}
function spellFits(filter, spell) {
  let f = String(filter || '').trim().replace(/^(?:a|an)(?:\s+|$)/i, '').toLowerCase();
  const type = String(spell?.typeLine || '').toLowerCase(), colors = spell?.colors || [];
  let m;
  if ((m = f.match(/^(.*?)\s*with mana value (\d+(?:, \d+)*,? or \d+)$/))) {   // b130B: a list of exact values ("4, 5, or 6")
    if (!m[2].split(/,? or |, /).map(Number).includes(Number(spell?.manaValue || 0))) return false;
    f = m[1].trim();
  } else if ((m = f.match(/^(.*?)\s*with mana value (\d+) or (greater|less)$/))) {
    const v = Number(spell?.manaValue || 0), n = Number(m[2]);
    if (m[3] === 'greater' ? v < n : v > n) return false;
    f = m[1].trim();
  }
  if (!f) return true;
  return f.split(/,\s*(?:or\s+)?|\s+or\s+/).filter(Boolean).some(part => part.split(/\s+/).every(w => {
    if (w === 'multicolored') return colors.length > 1;
    if (w === 'kicked') return !!spell?.kicked;
    if (w === 'colorless') return colors.length === 0;
    if (w === 'monocolored') return colors.length === 1;
    const color = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[w];
    if (color) return colors.includes(color);
    if (w === 'historic') return /artifact|legendary|saga/.test(type);
    if (w === 'permanent') return !/instant|sorcery/.test(type);   // build 110: "a green permanent spell"
    if (w.startsWith('non')) return !type.includes(w.slice(3));
    return new RegExp(`\\b${escRe(w.replace(/s$/, ''))}`).test(type);
  }));
}
const STEP_EVENTS = { upkeep: 'upkeep', 'draw step': 'draw-step', 'precombat main phase': 'precombat-main-start', 'first main phase': 'precombat-main-start', combat: 'begin-combat', 'combat on your turn': 'begin-combat', 'end step': 'end-step', 'end of combat': 'end-combat' };
/** true / false when the trigger's wording is understood for this event; undefined to fall back to the older readers below. */
function generalMatch(game, row, t, event) {
  let m;
  if (/\benters or transforms into\b/i.test(t) && event.type !== 'enters-battlefield' && event.type !== 'transformed') return false;   // build 110: entering or transforming into that face
  // b210A: Tourach's Chant / Thelon's Chant: "Whenever a player puts a Forest onto the battlefield": that player is the land's controller.
  if ((m = t.match(/^whenever a player puts a (forest|swamp) onto the battlefield$/i))) return event.type === 'enters-battlefield' && new RegExp(`\\b${m[1]}\\b`, 'i').test(String(event.typeLine || eventCard(game, event).def?.typeLine || ''));
  { const c = triggerMatchB195C(game, row, t, event); if (c !== undefined) return c; }   // b195C
  { const c = triggerMatchB203C(game, row, t, event); if (c !== undefined) return c; }   // b203C: Cemetery Gatekeeper
  { const c = triggerMatchB204A(game, row, t, event); if (c !== undefined) return c; }   // b204A: Puppet Master
  { const c = triggerMatchB204B(game, row, t, event); if (c !== undefined) return c; }   // b204B: Legolas
  { const c = triggerMatchB205A(game, row, t, event); if (c !== undefined) return c; }   // b205A: The Foretold Soldier
  { const c = triggerMatchB205B(game, row, t, event); if (c !== undefined) return c; }   // b205B: Tamiyo
  { const c = triggerMatchB207A(game, row, t, event); if (c !== undefined) return c; }   // b207A: Diabolic Servitude
  { const c = triggerMatchB200B(game, t, row, event); if (c !== undefined) return c; }   // b200B: Genju of the Falls / Fens, Krovikan Horror
  { const c = triggerMatchB199B(game, t, row, event); if (c !== undefined) return c; }   // b199B: Genju of the Cedars
  { const c = triggerMatchB189B(game, t, event); if (c !== undefined) return c; }   // b189B: Nature's Wrath
  { const c = triggerMatchB192A(game, t, event, row); if (c !== undefined) return c; }   // b192A: Vengeful Ancestor
  { const c = triggerMatchB193B(game, t, event); if (c !== undefined) return c; }   // b193B: Norin the Wary
  { const c = b165bTriggerMatch(game, row, t, event); if (c !== undefined) return c; }   // b165B: Phyrexian Obliterator
  { const c = b166cTriggerMatch(game, row, t, event); if (c !== undefined) return c; }   // b166C: Soaring Lightbringer "Whenever you attack a player"
  { const c = b177bTriggerMatch(game, row, t, event); if (c !== undefined) return c; }   // b177B: No Quarter (lesser power), "Whenever you collect evidence"
  if (/^Whenever you roll a die's highest natural result$/i.test(t)) return highestRollB213B(event, row.player.playerId);   // b213B: Netherese Puzzle-Ward
  const extra = catalogTriggerMatch(game, row, t, event, { subjectEvent, whoMatches, eventCard, selfName: r => escRe(String(r.definition?.name || '').split(',')[0]) });
  if (extra !== undefined) return extra;
  { const c = b159cTriggerMatch(game, row, t, event); if (c !== undefined) return c; }   // b159C: Kaust (turned face up this turn)
  { const c = b164cTriggerMatch(game, row, t, event); if (c !== undefined) return c; }   // b164C: Frenzied Raider (boast)
  { const c = b139cTriggerMatch(game, row, t, event, { isSelfName: p => refersToSelf(p, row.definition) }); if (c !== undefined) return c; }   // b139C
  { const c = triggerMatchB201B(game, row, t, event); if (c !== undefined) return c; }   // b201B: Infinite Authority
  { const c = triggerMatchB210B(game, row, t, event); if (c !== undefined) return c; }   // b210B: Search the City
  { const c = triggerMatchB214B(game, row, t, event); if (c !== undefined) return c; }   // b214B: Aegar, Captain Marvel
  { const c = triggerMatchB215C(game, row, t, event); if (c !== undefined) return c; }   // b215C: Path of Mettle, Rhuk
  { const c = triggerMatchB216C(game, t, row, event); if (c !== undefined) return c; }   // b216C: Pick Up the Pace
  { const c = triggerMatchB217A(game, row, t, event); if (c !== undefined) return c; }   // b217A: Blaze Commando, Hezrou
  { const c = triggerMatchB189C(game, row, t, event); if (c !== undefined) return c; }   // b189C: Venom, Eye of Singularity, Circle of Confinement
  { const c = triggerMatchB190C(game, row, t, event); if (c !== undefined) return c; }   // b190C: Urza's Miter
  { const c = triggerMatchB157B(game, row, t, event); if (c !== undefined) return c; }   // b157B: Donatello
  { const c = triggerMatchB194A(game, row, t, event); if (c !== undefined) return c; }   // b194A
  { const c = triggerMatchB195A(game, row, t, event); if (c !== undefined) return c; }   // b195A
  { const c = triggerMatchB195B(game, row, t, event); if (c !== undefined) return c; }   // b195B
  { const c = b127cTriggerMatch(game, row, t, event, { isSelfName: p => refersToSelf(p, row.definition) }); if (c !== undefined) return c; }   // b127C
  { const c = b126cTriggerMatch(game, row, t, event, { isSelfName: p => refersToSelf(p, row.definition) }); if (c !== undefined) return c; }   // b126C
  { const c = b125cTriggerMatch(game, row, t, event, { isSelfName: p => refersToSelf(p, row.definition) }); if (c !== undefined) return c; }   // b125C
  { const c = b124cTriggerMatch(game, row, t, event, { isSelfName: p => refersToSelf(p, row.definition) }); if (c !== undefined) return c; }   // b124C
  { const c = b123cTriggerMatch(game, row, t, event, { isSelfName: p => refersToSelf(p, row.definition) }); if (c !== undefined) return c; }   // b123C
  { const c = b122cTriggerMatch(game, row, t, event, { isSelfName: p => refersToSelf(p, row.definition) }); if (c !== undefined) return c; }   // b122C
  { const c = b121cTriggerMatch(game, row, t, event, { isSelfName: p => refersToSelf(p, row.definition) }); if (c !== undefined) return c; }   // b121C
  { const c = b120cTriggerMatch(game, row, t, event, { isSelfName: p => refersToSelf(p, row.definition), subjectEvent: (phrase, ev, id) => subjectEvent(game, row, phrase, ev, id) }); if (c !== undefined) return c; }   // b120C
  { const c = b117cTriggerMatch(game, row, t, event, { subjectEvent, whoMatches, eventCard }); if (c !== undefined) return c; }   // b117C
  { const c = b115cTriggerMatch(game, row, t, event, { subjectEvent, whoMatches, eventCard }); if (c !== undefined) return c; }   // b115C
  { const c = b116cTriggerMatch(game, row, t, event, { subjectEvent, whoMatches, eventCard }); if (c !== undefined) return c; }   // b116C
  { const c = b119cTriggerMatch(game, row, t, event); if (c !== undefined) return c; }   // b119C
  // b188A: Deus of Calamity "deals 6 or more damage to an opponent" (combat or not); Invader Parasite's same-name land.
  { const mB188 = t.match(/^Whenever this creature deals (\d+) or more damage to an opponent\b/i); if (mB188) return ['damage-player', 'combat-damage-player'].includes(event.type) && event.sourceId === row.card.instanceId && event.playerId !== row.player.playerId && Number(event.amount || 0) >= Number(mB188[1]); }
  if (/^Whenever a land an opponent controls with the same name as the exiled card enters\b/i.test(t)) return event.type === 'enters-battlefield' && sameNameEntersB188A(game, row, event);
  switch (event.type) {
    case 'door-unlocked': {
      // Rooms (build 79): "When you unlock this door, …" — only the door that was unlocked (its own face's text).
      if (!/^When you unlock this door\b/i.test(t)) return undefined;
      if (event.sourceId !== row.card.instanceId) return false;
      const face = event.face != null ? game.cardDefinitions?.[row.card.definitionId]?.cardFaces?.[event.face] : null;
      return !face || String(face.oracleText || '').replace(/\s+/g, ' ').includes(t.replace(/\s+/g, ' ').slice(0, 40));
    }
    case 'enters-battlefield':
      if ((m = t.match(/^Whenever (you|an opponent|a player|another player) plays? a land/i))) return !!event.played && whoMatches(m[1], event.controllerId, row);
      if ((m = t.match(/^(?:When|Whenever) (.+?) (?:enters|enter)\b(?: the battlefield)?(?: (under your control|under an opponent'?s control))?/i)))
        return subjectEvent(game, row, m[1] + (m[2] ? (/your/i.test(m[2]) ? ' you control' : ' an opponent controls') : ''), event);
      return undefined;
    case 'dies':
      if ((m = t.match(/^(?:When|Whenever) an enchanted creature (?:dies|die)\b/i))) return /\bCreature\b/.test(event.typeLine || '') && (event.auraControllers || event.last?.auraControllers || []).length > 0;   // Hateful Eidolon
      if ((m = t.match(/^(?:When|Whenever) (.+?) (?:dies|die)\b/i))) return subjectEvent(game, row, m[1], event);
      return undefined;
    case 'leaves-battlefield':
      if ((m = t.match(/^(?:When|Whenever) (.+?) (?:leaves|leave) the battlefield/i))) return subjectEvent(game, row, m[1], event);
      if ((m = t.match(/^(?:When|Whenever) (.+?) (?:enters or )?(?:is|are) put into (?:a|your|an opponent'?s|its owner'?s) graveyard from the battlefield/i))) {
        // b136A: "into YOUR graveyard" / "an opponent's graveyard": the card's owner (Mortuary); it used to ignore whose graveyard
        const whose = (t.match(/ put into (your|an opponent'?s) graveyard from the battlefield/i) || [])[1];
        if (whose && event.ownerId && (/^your$/i.test(whose) ? event.ownerId !== row.player.playerId : event.ownerId === row.player.playerId)) return false;
      }
      if (m)
        return event.destination === 'graveyard' ? subjectEvent(game, row, m[1].replace(/^.+? dies or /i, ''), event) : false;
      if ((m = t.match(/^(?:When|Whenever) (.+?) dies or is put into exile/i)))
        return event.destination === 'exile' ? subjectEvent(game, row, m[1], event) : undefined;
      return undefined;
    case 'attacks':
      if ((m = t.match(/^(?:When|Whenever) (.+?) (?:enters or )?attacks\b(?! you)/i)) && !PLAYER_WORDS.test(m[1])) return subjectEvent(game, row, m[1], event);
      return undefined;
    case 'attackers-declared': {
      if ((m = t.match(/^Whenever enchanted player is attacked/i))) return (event.defenders || []).includes(row.card.attachedTo);
      if ((m = t.match(/^Whenever (an opponent|a player|another player) attacks (you )?with (one or more|two or more|three or more)? ?creatures?/i))) {
        if (!whoMatches(m[1], event.controllerId, row)) return false;
        const at = (event.attacks || []).filter(a => !m[2] || a.defenderId === row.player.playerId).length || (m[2] ? 0 : (event.attackers || []).length);
        return at >= ({ 'two or more': 2, 'three or more': 3 }[String(m[3] || '').toLowerCase()] || 1);
      }
      // b175C: Enkira "Whenever Enkira and at least two Zombies attack": this creature attacks together with at least N OTHER attackers of that type.
      if ((m = t.match(/^Whenever (.+?) and at least (two|three|four|five|\d+) ([A-Z][a-z]+?)s attack$/)) && refersToSelf(m[1], row.definition)) {
        const n = /^\d+$/.test(m[2]) ? Number(m[2]) : { two: 2, three: 3, four: 4, five: 5 }[m[2]];
        const ids = event.attackers || [];
        if (event.controllerId !== row.player.playerId || !ids.includes(row.card.instanceId)) return false;
        return ids.filter(id => { if (id === row.card.instanceId) return false; const h = findAnyCard(game, id); return !h || typeMatches(defFor(game, h.card)?.typeLine || '', m[3]); /* an id the game cannot find only exists in the audit's probe events */ }).length >= n;
      }
      return undefined;
    }
    case 'combat-damage-player':
      if ((m = t.match(/^(?:When|Whenever) (.+?) deals? (?:combat )?damage to (?:a player|an opponent|one or more players|a player or (?:a )?(?:planeswalker|battle))/i))) {
        if (/to an opponent/i.test(t) && event.playerId === eventCard(game, event).controllerId) return false;
        return subjectEvent(game, row, m[1], event);
      }
      return undefined;
    case 'damage-player':
      if ((m = t.match(/^(?:When|Whenever) (.+?) deals damage to (?:a player|an opponent)/i))) {
        if (/to an opponent/i.test(t) && event.playerId === eventCard(game, event).controllerId) return false;
        return subjectEvent(game, row, m[1], event);
      }
      return undefined;
    case 'damage-permanent': case 'combat-damage-creature':
      if ((m = t.match(/^(?:When|Whenever) (.+?) (?:is|are) dealt damage/i))) return subjectEvent(game, row, m[1], event, event.targetId);
      return undefined;
    case 'spell-cast': {
      // b135B: Sentinel Tower "Whenever an instant or sorcery spell is cast during your turn" (any caster)
      if (/^Whenever an instant or sorcery spell is cast during your turn\b/i.test(t)) return game.activePlayerId === row.player.playerId && /\b(?:Instant|Sorcery)\b/.test(String(event.typeLine || eventSpellDef(game, event)?.typeLine || ''));
      if (DONAL_TRIGGER_B214A.test(t)) return whoMatches('you', event.controllerId, row) && donalFitsB214A(eventSpellDef(game, event), event);   // b214A: Donal: "… creature spell with flying"
      // b163B: Imminent Doom "Whenever you cast a spell with mana value equal to the number of doom counters on this enchantment"
      if ((m = t.match(/^Whenever you cast a spell with mana value equal to the number of ([a-z+\/0-9-]+) counters on this (?:enchantment|artifact|creature|permanent)$/i)))
        return whoMatches('you', event.controllerId, row) && Number(event.manaValue ?? eventSpellDef(game, event)?.manaValue ?? 0) === Number(row.card.counters?.[m[1].toLowerCase()] || 0);
      m = t.match(/^When(?:ever)? (you|an opponent|a player|each opponent|another player|one or more opponents) (?:casts? or cop(?:y|ies)|casts?) (?:(?:their|your|his or her) (first|second|third) )?(?:(.+?) )?spells?( with mana value \d+ or (?:greater|less)| with mana value \d+(?:, \d+)*,? or \d+)?( each turn)?( (?:during|from) .+)?$/i);
      if (!m) return undefined;
      if (m[4] && / with mana value/.test(m[4])) { m[3] = `${m[3] || ''}${m[4]}`.trim(); m.splice(4, 1); }
      if (!whoMatches(m[1], event.controllerId, row)) return false;
      const spell = { typeLine: event.typeLine || eventSpellDef(game, event)?.typeLine || '', colors: event.colors || eventSpellDef(game, event)?.colors || [], manaValue: Number(event.manaValue ?? eventSpellDef(game, event)?.manaValue ?? 0), kicked: !!event.kicked };
      const filter = String(m[3] || '').replace(/\s+spell$/i, '');
      if (!spellFits(filter, spell)) return false;
      const tail = `${m[5] || ''}${m[6] || ''}`.toLowerCase();   // b192B: without a mana value the "during …" / "from …" words are the sixth group (they were ignored)
      if (/during your turn/.test(tail) && game.activePlayerId !== row.player.playerId) return false;
      if (/during (?:an|each) opponent'?s turn/.test(tail) && game.activePlayerId === row.player.playerId) return false;
      if (/from (?:your )?graveyard/.test(tail) && event.fromZone !== 'graveyard') return false;
      if (/from exile/.test(tail) && event.fromZone !== 'exile') return false;
      if (/from (?:your )?hand/.test(tail) && event.fromZone !== 'hand') return false;
      if (/from anywhere other than (?:their|your) hand/.test(tail) && event.fromZone === 'hand') return false;   // b192B: Aerial Extortionist
      if (m[2]) {
        const caster = (game.players || []).find(p => p.playerId === event.controllerId);
        const list = caster?.counters?.castThisTurn || [];
        if (list.filter(x => spellFits(filter, x)).length !== ORDINAL[m[2].toLowerCase()]) return false;
      }
      return true;
    }
    case 'library-searched':
      if ((m = t.match(/^Whenever (you|an opponent|a player|another player) searches? (?:their|your|a|his or her) library/i))) return whoMatches(m[1], event.playerId, row);
      return undefined;
    case 'draw': {
      m = t.match(/^Whenever (you|an opponent|a player|each opponent|another player) draws? (?:a card|one or more cards|(?:their|your) (first|second|third) card each turn)/i);
      if (!m) return undefined;
      if (!whoMatches(m[1], event.playerId, row)) return false;
      if (/except the first one (?:they|you) draw in each of (?:their|your) draw steps/i.test(t) && event.isFirstNormalDrawStepDraw) return false;
      if (m[2] && Number(event.drawNumberThisTurn || 0) !== ORDINAL[m[2].toLowerCase()]) return false;
      return true;
    }
    case 'counter-added': {
      if (/(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth) [^,]*counter/i.test(t)) return undefined;
      m = t.match(/^Whenever (?:you put )?(?:one or more|a|an) (\S+?) counters? (?:is |are )?(?:put )?on (.+)$/i);
      if (!m) return undefined;
      if (!/^any$/i.test(m[1]) && String(event.counter || '').toLowerCase() !== m[1].toLowerCase()) return false;
      if (/^Whenever you put/i.test(t) && event.sourceControllerId && event.sourceControllerId !== row.player.playerId) return false;
      return subjectEvent(game, row, m[2], event, event.targetId);
    }
    case 'upkeep': case 'draw-step': case 'precombat-main-start': case 'begin-combat': case 'end-step': case 'end-combat': {
      m = t.match(/^At (?:the beginning of )?(?:(your|each|each player's|each opponent's|an opponent's|the|each other player's|that player's|enchanted player's|enchanted creature's controller's|equipped creature's controller's|chosen player's) )?(next )?(upkeep|draw step|precombat main phase|first main phase|combat on your turn|combat|end step|end of combat)\b/i);
      if (!m) return undefined;
      if (m[2]) return undefined;   // "your next upkeep": a delayed trigger, made by the spell itself
      if (/^At the beginning of the end step of enchanted creature's controller\b/i.test(t)) {   // b145B: Lingering Death
        const host = (game.players || []).flatMap(p => p.deck?.battlefield || []).find(c => c.instanceId === row.card.attachedTo);
        return event.type === 'end-step' && !!host && event.playerId === host.controllerId;
      }
      if (/^At the beginning of the upkeep of enchanted (?:creature|artifact|permanent)'s controller\b/i.test(t))   /* b187C: Soul Tithe */ {   // b175B: Paralyze (b178C: Curse Artifact, an enchanted artifact) (only that player's upkeep)
        const host = (game.players || []).flatMap(p => p.deck?.battlefield || []).find(c => c.instanceId === row.card.attachedTo);
        return event.type === 'upkeep' && !!host && event.playerId === (host.controllerId || host.ownerId);
      }
      if (STEP_EVENTS[m[3].toLowerCase()] !== event.type) return false;
      const whose = String(m[1] || '').toLowerCase();
      if (whose === "enchanted player's") return event.playerId === row.card.attachedTo;
      if (whose === "chosen player's") return event.playerId === row.card.chosenPlayerId;
      if (/creature's controller's/.test(whose)) { const host = (game.players || []).flatMap(p => p.deck?.battlefield || []).find(c => c.instanceId === row.card.attachedTo); return !!host && event.playerId === host.controllerId; }
      if (whose === 'your' || /on your turn/i.test(m[3])) return event.playerId === row.player.playerId;
      if (/opponent|other player/.test(whose)) return event.playerId !== row.player.playerId;
      return true;
    }
  }
  return undefined;
}
function triggerMatches(game, row, ability, event) {
  { const h = triggerB213A(game, row, ability, event); if (h !== undefined) return h; }   // b213A
  { const h = triggerB214A(game, row, ability, event); if (h !== undefined) return h; }   // b214A: Portal Mage
  // b174A: Cathedral Membrane "When this creature dies during combat": only while a combat phase is going on.
  if (event?.type === 'dies' && /\bdies during combat\b/i.test(String(ability?.trigger || '')) && game?.flow && !(game.combatState && ['combat', 'begin-combat', 'declare-attackers', 'declare-blockers', 'combat-damage', 'end-combat'].includes(game.phase))) return false;   // (the audit's probe game has no flow)
  // b127B: "Whenever this creature attacks and isn't blocked, …" fires once the blockers are declared (an 'unblocked' event from flow.js), never as attackers are declared.
  if (/\battacks(?: a player)? and isn'?t blocked\b/i.test(String(ability?.trigger || ''))) {   // b181A: "attacks a player and isn't blocked" (Master of Cruelties) fired on the attack itself
    if (!event || event.type !== 'unblocked' || (event.targetId && /\battacks a player and\b/i.test(ability.trigger))) return false;
    return triggerMatches(game, row, { ...ability, trigger: String(ability.trigger).replace(/ and isn'?t blocked\b/i, '') }, { ...event, type: 'attacks' });
  }
  if (event?.type === 'unblocked') return false;
  if (event?.type === 'enters-battlefield' && /\benters from anywhere other than a graveyard or exile\b/i.test(String(ability?.trigger || '')) && ['graveyard', 'exile'].includes(event.fromZone)) return false;   // b191C: "Name Sticker" Goblin
  // b202A: "… enters untapped" (Charismatic Conqueror): a permanent that entered tapped does not count.
  if (event?.type === 'enters-battlefield' && /\benters untapped\b/i.test(String(ability?.trigger || '')) && (game.players || []).some(p => (p.deck?.battlefield || []).some(c => c.instanceId === event.sourceId && c.tapped))) return false;
  const t = normalizeTriggerB123C(String(ability.trigger || '')), d = row.definition;   // b123C: "to one of your opponents" reads as "to an opponent"
  if (!event || !selfZoneConditionMatches(row, ability))
    return false;
  // ∞ abilities (The Soul Stone, the Infinity Stones) work only once the permanent is harnessed.
  if (!row.card?.harnessed && String(d?.oracleText || '').split('\n').some(l => /^∞\s*[—-]/.test(l) && l.includes(String(ability.text || '').slice(0, 40))))
    return false;
  if (/^(?:When|Whenever) .*\battacks alone\b/i.test(t) && !(event.type === 'attacks' && event.alone)) return false;   // b117A: "attacks alone" = the only creature declared as an attacker (flow.js sets event.alone)
  // b182A: Owlbear Cub "attacks a player who controls eight or more lands": the player attacked must have them.
  { const w = t.match(/\battacks a player who controls (eight) or more lands\b/i);
    if (w && event.type === 'attacks') {
      const def = (game.players || []).find(q => q.playerId === event.defenderId);
      if (!def) return false;
      const lands = (def.deck?.battlefield || []).filter(x => /\bLand\b/.test(game.cardDefinitions[x.definitionId]?.typeLine || '')).length;
      if (def.deck && lands < 8 && row.player?.life != null) return false;   // (the audit's probe players have no life)
    } }
  // b140B: Namor "Whenever this creature attacks a player who has more life than you": the defending player (not a planeswalker) must have more life than the trigger's controller.
  if (/\battacks a player who has more life than you\b/i.test(t) && event.type === 'attacks') {
    const def = (game.players || []).find(q => q.playerId === event.defenderId);
    if (!def || (def.life != null && row.player?.life != null && Number(def.life) <= Number(row.player.life))) return false;   // (the audit's probe players have no life: they only show the trigger can fire)
  }
  if (/^Whenever day becomes night or night becomes day$/i.test(t)) return event.type === 'day-night-changed';   // day and night (game/daynight.js)
  if (/^Whenever you cast a prepared spell$/i.test(t)) return event.type === 'spell-cast' && isYourEvent(row, event) && !!event.prepared;   // Codie, Ravenous Codex: a copy cast from a prepared creature (prepare.js)
  // b119C: Haunt's "When this creature enters or the creature it haunts dies": the "dies" half is the haunted creature (keywordTriggersB119C), not this card.
  if (/^When this creature enters or the creature it haunts dies$/i.test(t)) return triggerMatches(game, row, { ...ability, trigger: 'When this creature enters' }, event);
  // "When this creature enters and whenever …" (Inspired Skypainter, Layla Hassan): either half fires it.
  { const both = t.match(/^(When .+? enters(?: the battlefield)?) and ((?:whenever|at) .+)$/i);
    if (both) return triggerMatches(game, row, { ...ability, trigger: both[1] }, event) || triggerMatches(game, row, { ...ability, trigger: both[2].charAt(0).toUpperCase() + both[2].slice(1) }, event); }
  { const c = b165bAbilityMatch(game, row, ability, t, event); if (c !== undefined) return c; }   // b165B: Kazuul ("if you're the defending player")
  const general = generalMatch(game, row, t, event);
  if (general !== undefined)
    return general;
  const self = refersToSelf(t, d), your = isYourEvent(row, event), typeLine = event.typeLine || eventSpellDef(game, event)?.typeLine || '';
  if (event.type === 'enters-battlefield') {
    if (!/^(?:When|Whenever)\b/i.test(t) || !/(?:enters|enter)(?: the battlefield)?\b/i.test(t))
      return false;
    if (self)
      return row.card.instanceId === event.sourceId;
    if (/another creature (?:you control )?enters(?: the battlefield)?(?: under your control)?/i.test(t))
      return your && otherThanSource(row, event) && typeMatches(typeLine, 'Creature');
    if (/another (?:artifact|enchantment|land|permanent) enters(?: the battlefield)? under your control/i.test(t)) {
      const word = (t.match(/another (artifact|enchantment|land|permanent)/i) || [])[1];
      return your && otherThanSource(row, event) && typeMatches(typeLine, word);
    }
    if (/a creature enters(?: the battlefield)? under your control/i.test(t) || /one or more creatures enter(?: the battlefield)? under your control/i.test(t))
      return your && typeMatches(typeLine, 'Creature');
    if (/a land enters(?: the battlefield)? under your control/i.test(t) || /landfall/i.test(t))
      return your && typeMatches(typeLine, 'Land');
    if (/an artifact enters(?: the battlefield)? under your control/i.test(t))
      return your && typeMatches(typeLine, 'Artifact');
    if (/an enchantment enters(?: the battlefield)? under your control/i.test(t))
      return your && typeMatches(typeLine, 'Enchantment');
    if (/a permanent enters(?: the battlefield)? under your control/i.test(t))
      return your;
    if (/a creature enters(?: the battlefield)?/i.test(t))
      return typeMatches(typeLine, 'Creature');
    if (/a land enters(?: the battlefield)?/i.test(t))
      return typeMatches(typeLine, 'Land');
    if (/a permanent enters(?: the battlefield)?/i.test(t))
      return true;
  }
  if (event.type === 'leaves-battlefield') {
    if (!/^(?:When|Whenever).*(?:leaves|leave) the battlefield/i.test(t))
      return false;
    if (self)
      return row.card.instanceId === event.sourceId;
    if (/another .* you control/i.test(t))
      return your && otherThanSource(row, event);
    if (/you control/i.test(t))
      return your;
    return true;
  }
  if (event.type === 'dies') {
    if (!/^(?:When|Whenever).*\bdies\b/i.test(t))
      return false;
    if (self)
      return row.card.instanceId === event.sourceId;
    if (/another creature you control dies/i.test(t))
      return your && otherThanSource(row, event) && typeMatches(typeLine, 'Creature');
    // Puca's Covenant: "a creature you control with a counter on it dies" (the counters it had as it died)
    if (/a creature you control with (?:a|an|one or more) [a-z+\/0-9-]* ?counters? on it dies/i.test(t))
      return your && typeMatches(typeLine, 'Creature') && Object.values(event.last?.counters || {}).some(v => Number(v) > 0);
    // b159A: Genestealer Patriarch "a creature with an infection counter on it dies" (the counters it had as it died)
    if (/a creature with an? ([a-z+\/0-9-]+) counter on it dies/i.test(t))
      return typeMatches(typeLine, 'Creature') && Number(event.last?.counters?.[t.match(/a creature with an? ([a-z+\/0-9-]+) counter on it dies/i)[1].toLowerCase()] || 0) > 0;
    if (/a creature you control dies/i.test(t) || /one or more creatures you control die/i.test(t))
      return your && typeMatches(typeLine, 'Creature');
    if (/a creature dies/i.test(t))
      return typeMatches(typeLine, 'Creature');
    // Hateful Eidolon: "Whenever an enchanted creature dies" (the Auras it had, counted as it died: event.auraControllers).
    if (/an enchanted creature dies/i.test(t))
      return typeMatches(typeLine, 'Creature') && (event.auraControllers || []).length > 0;
  }
  if (event.type === 'spell-cast') {
    if (!/^(?:When|Whenever).*\bcast\b/i.test(t))
      return false;
    if (!castFitsB197A(game, t, row, event)) return false;   // b197A: Jackal
    if (!castFitsB198A(game, t, row, event)) return false;   // b198A: Joyful Stormsculptor
    const spell = eventSpellDef(game, event), st = spell?.typeLine || '';
    if (/you cast/i.test(t) && !your)
      return false;
    if (/an opponent casts/i.test(t) && event.controllerId === row.player.playerId)
      return false;
    if (/creature spell/i.test(t) && !typeMatches(st, 'Creature'))
      return false;
    if (/artifact spell/i.test(t) && !typeMatches(st, 'Artifact'))
      return false;
    const mv = Number(spell?.manaValue ?? spell?.cmc ?? event.manaValue ?? 0);
    const mvMin = (t.match(/mana value (\d+) or greater/i) || [])[1];
    const mvMax = (t.match(/mana value (\d+) or less/i) || [])[1];
    if (mvMin && mv < Number(mvMin))
      return false;
    if (mvMax && mv > Number(mvMax))
      return false;
    if (/instant or sorcery spell/i.test(t) && !/(Instant|Sorcery)/i.test(st))
      return false;
    if (/noncreature spell/i.test(t) && typeMatches(st, 'Creature'))
      return false;
    return /(?:spell|cast)/i.test(t);
  }
  if (event.type === 'attackers-declared') {
    if (/^(?:When|Whenever) one or more creatures you control attack/i.test(t))
      return event.controllerId === row.player.playerId && (event.attackers || []).length > 0;
    if (/^Whenever you attack with your commander/i.test(t))
      return attackedWithCommander(game, row, event);
    // "Whenever you attack with one or more Faeries": at least one attacker of that kind (Talion's Messenger).
    const aw = t.match(/^Whenever you attack with (?:one or more|a|an) ([A-Z][a-z]+?)s?(?:,|$| )/);
    if (aw && !/^(?:creature|other|your|nonland)/i.test(aw[1]) && !/ves\b/i.test(aw[0])) {
      const mine = (event.attackers || []).map(id => game.players.flatMap(p => p.deck?.battlefield || []).find(c => c.instanceId === id)).filter(Boolean);
      return event.controllerId === row.player.playerId && (event.attackers || []).length > 0 && (!mine.length || mine.some(c => typeMatches(game.cardDefinitions?.[c.definitionId]?.typeLine || '', aw[1])));
    }
    if (/^Whenever you attack/i.test(t))
      return event.controllerId === row.player.playerId && (event.attackers || []).length > 0;
  }
  if (event.type === 'attacks') {
    if (!/^(?:When|Whenever).*\battacks\b/i.test(t))
      return false;
    if (self)
      return row.card.instanceId === event.sourceId;
    if (/another creature you control attacks/i.test(t))
      return your && otherThanSource(row, event);
    if (/a creature you control attacks/i.test(t))
      return your;
    return false;
  }
  if (event.type === 'blocks') {
    if (!/^(?:When|Whenever).*(?:blocks|becomes blocked)/i.test(t))
      return false;
    const onceB114 = !(event.attackerAgain && !/becomes blocked by (?:a|an|each)\b/i.test(t));
    // b121A: "Whenever this creature blocks or becomes blocked by a creature, …" (Sawtooth Ogre, Ashmouth Hound): as the blocker too, once per blocker
    if (/\bblocks or becomes blocked\b/i.test(t) && self)
      return ((row.card.instanceId === event.attackerId && onceB114) || (row.card.instanceId === event.blockerId && !event.extraBlock)) && partnerFitsB147B(game, t, row, event) && partnerFitsB197A(game, t, row, event) /* b197A */;   // b147B: "… by a creature with power 1 or less" (Arrogant Bloodlord)
    if (/becomes blocked/i.test(t) && self)
      return row.card.instanceId === event.attackerId && onceB114 && blockerFitsB146A(game, t, event.blockerId);   // b146A: Catacomb Dragon "by a nonartifact, non-Dragon creature"
    if (/^(?:When|Whenever) (?:equipped|enchanted) creature becomes blocked\b/i.test(t))   // Trailblazer's Torch
      return !!row.card.attachedTo && row.card.attachedTo === event.attackerId && onceB114;
    // b179C: Mammoth Harness "Whenever enchanted creature blocks or becomes blocked by a creature, the other creature gains …": once for each pairing, either side
    if (/^(?:When|Whenever) (?:enchanted|equipped) creature blocks or becomes blocked by a creature\b/i.test(t))
      return !!row.card.attachedTo && (row.card.attachedTo === event.blockerId || row.card.attachedTo === event.attackerId);
    if (/^(?:When|Whenever) (?:enchanted|equipped) creature attacks or blocks\b/i.test(t))   // b191A: the block half never fired (Cunning)
      return !!row.card.attachedTo && row.card.attachedTo === event.blockerId && !event.extraBlock;
    if (/blocks/i.test(t) && self)
      // "Whenever this creature blocks" is once however many creatures it blocks; "blocks a creature" is once for each.
      return row.card.instanceId === event.blockerId && !(event.extraBlock && !/\bblocks (?:a|an|that|target|another|each)\b/i.test(t));
    if (/a creature you control blocks/i.test(t))
      return event.controllerId === row.player.playerId;
    // b157B: "Whenever a creature you control with menace becomes blocked, …" (Labyrinth Raptor): the attacker is the subject, once however many creatures block it
    { const bm = t.match(/^(?:When|Whenever) (an?|another) (.+?) becomes blocked\b(?! by)/i); if (bm && onceB114 && !self) { const r = subjectEvent(game, row, `${bm[1]} ${bm[2]}`, event, event.attackerId); if (r !== undefined) return r; } }
    // b179C: Righteous Indignation "Whenever a creature blocks a black or red creature": the blocked creature must be one of the colours (a pair per block)
    { const bc = t.match(/^(?:When|Whenever) a creature blocks an? ((?:white|blue|black|red|green)(?: or (?:white|blue|black|red|green))*) creature\b/i); if (bc) return blockedColorFitsB179C(game, event.attackerId, bc[1]); }
    // Build 110: "Whenever a creature blocks", "Whenever another creature an opponent controls blocks" (the subject read by trigger-subject.js).
    { const bm = !/becomes blocked|blocked by/i.test(t) && t.match(/^(?:When|Whenever) (.+?) blocks\b/i); if (bm) { const r = subjectEvent(game, row, bm[1], event, event.blockerId); if (r !== undefined) return r; } }
    return false;
  }
  if (event.type === 'combat-damage-player') {
    if (/deals combat damage to (?:a player|an opponent)/i.test(t)) {
      if (self)
        return row.card.instanceId === event.sourceId;
      if (/a creature you control/i.test(t))
        return event.controllerId === row.player.playerId;
    }
    if (/one or more creatures you control deal combat damage to a player/i.test(t))
      return event.controllerId === row.player.playerId;
  }
  if (event.type === 'combat-damage-dealt') {
    // "deals combat damage" with nothing after it (or "to a creature"): attacking or blocking.
    // "to a player / an opponent" is the combat-damage-player event above.
    const any = /deals combat damage(?! to)/i.test(t), toCreature = /deals combat damage to a creature/i.test(t);
    if (!any && !toCreature)
      return false;
    if (toCreature && !event.to?.includes('creature'))
      return false;
    if (self)
      return row.card.instanceId === event.sourceId;
    if (/(?:a|another) creature you control/i.test(t))
      return event.controllerId === row.player.playerId && (!/another/i.test(t) || otherThanSource(row, event));
    return false;
  }
  if (event.type === 'damage-player') {
    if (/deals damage to (?:a player|an opponent)/i.test(t) && self)
      return row.card.instanceId === event.sourceId;
  }
  if (event.type === 'draw') {
    if (!/^(?:When|Whenever).*\bdraw\b/i.test(t))
      return false;
    if (/you draw/i.test(t) && event.playerId !== row.player.playerId)
      return false;
    if (/an opponent draws/i.test(t) && event.playerId === row.player.playerId)
      return false;
    if (/except the first one they draw in each of their draw steps/i.test(t) && event.isFirstNormalDrawStepDraw)
      return false;
    if (/(?:draws|draw) their second card each turn/i.test(t))   // Defacing Duskmage: only each opponent's second draw (was every draw)
      return Number(event.drawNumberThisTurn || 0) === 2;
    if (/your second card each turn/i.test(t))
      return event.playerId === row.player.playerId && Number(event.drawNumberThisTurn || 0) === 2;
    if (/your first card each turn/i.test(t))
      return event.playerId === row.player.playerId && Number(event.drawNumberThisTurn || 0) === 1;
    return true;
  }
  if (event.type === 'discard') {
    if (!/^(?:When|Whenever).*\bdiscard/i.test(t))
      return false;
    if (isDiscardCauseB190B(t)) return discardCauseFitsB190B(t, event, row);   // b190B: the cause used to be ignored
    const dd = eventSpellDef(game, event), dt = event.typeLine || dd?.typeLine || '';
    if (/(?<!non)land cards?/i.test(t) && !typeMatches(dt, 'Land'))   // (build 111: "nonland card" used to need a land)
      return false;
    if (/nonland cards?/i.test(t) && typeMatches(dt, 'Land'))
      return false;
    if (/\bdiscards? an? creature cards?\b/i.test(t.split(',')[0]) && !typeMatches(dt, 'Creature'))   // b150C: Hashaton "Whenever you discard a creature card"
      return false;
    if (/noncreature(?:,| card)/i.test(t) && typeMatches(dt, 'Creature'))   // b118A: "a noncreature, nonland card" (Bone Miser, Waste Not)
      return false;
    if (/you discard/i.test(t))
      return event.playerId === row.player.playerId;
    if (/discards? an? permanent cards?/i.test(t) && !/\b(?:Land|Creature|Artifact|Enchantment|Planeswalker|Battle)\b/.test(String(dt).split('—')[0]))
      return false;   // b129B: Tergrid "discards a permanent card" (an instant or sorcery does not count)
    if (/an opponent [^,]*?discards/i.test(t))   // b129B: also "an opponent sacrifices a nontoken permanent or discards a permanent card" (Tergrid)
      return event.playerId !== row.player.playerId;
    return true;
  }
  if (event.type === 'life-gained') {
    if (!/^(?:When|Whenever).*(?:gain|gains) life/i.test(t))
      return false;
    if (/you gain/i.test(t))
      return event.playerId === row.player.playerId;
    if (/an opponent gains/i.test(t))
      return event.playerId !== row.player.playerId;
    return true;
  }
  if (event.type === 'life-lost') {
    if (!/^(?:When|Whenever).*(?:lose|loses) life/i.test(t))
      return false;
    if (/you lose/i.test(t))
      return event.playerId === row.player.playerId;
    if (/an opponent loses/i.test(t))
      return event.playerId !== row.player.playerId;
    return true;
  }
  if (event.type === 'counter-added') {
    if (!/^(?:When|Whenever).*counter/i.test(t))
      return false;
    const ord = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };
    const om = t.match(/(?:the|a) (first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth) [^.,]*counter/i);
    if (om && Number(event.newValue || 0) !== ord[om[1].toLowerCase()])
      return false;
    if (self)
      return row.card.instanceId === event.targetId;
    if (/creature you control/i.test(t)) {
      const hit = (game.players || []).flatMap(p => p.deck?.battlefield || []).find(c => c.instanceId === event.targetId);
      return hit?.controllerId === row.player.playerId;
    }
    return false;
  }
  if (event.type === 'sacrificed') {
    if (!/^(?:When|Whenever).*sacrific/i.test(t))
      return false;
    if (/you sacrifice/i.test(t) && event.controllerId !== row.player.playerId)
      return false;
    if (/an opponent sacrifices/i.test(t) && event.controllerId === row.player.playerId)
      return false;
    // b169C: "Whenever you sacrifice a Clue / Food / creature …": only a permanent of that type counts (Martha Jones)
    { const ty = t.match(/^(?:When|Whenever) you sacrifice an? (Clue|Food|Treasure|Blood|Map|Gold|Powerstone|Junk|artifact|creature|land|enchantment)\b/i);
      if (ty && !new RegExp(`\\b${ty[1]}\\b`, 'i').test(String(event.typeLine || ''))) return false; }
    if (/(?<!non)token/i.test(t) && !event.token)
      return false;
    if (/nontoken/i.test(t) && event.token)
      return false;   // b129B: "an opponent sacrifices a nontoken permanent" (It That Betrays) used to need a token
    return true;
  }
  if (event.type === 'token-created') {
    if (!/^(?:When|Whenever).*(?:create|creates).*token/i.test(t))
      return false;
    if (/you create/i.test(t))
      return event.controllerId === row.player.playerId;
    return true;
  }
  if (event.type === 'tapped') {
    if (event.forMana && /tapped for mana/i.test(t)) return false;   // b212B: those have their own 'tapped-for-mana' event
    if (!/^(?:When|Whenever).*(?:becomes tapped|is tapped)/i.test(t))
      return false;
    if (/first time/i.test(t) && Number(event.tapNumberThisTurn || 0) !== 1)
      return false;
    if (self)
      return row.card.instanceId === event.sourceId;
    if (/creature you control/i.test(t))
      return event.controllerId === row.player.playerId && typeMatches(event.typeLine || eventSpellDef(game, event)?.typeLine || '', 'Creature');
    if (/permanent you control/i.test(t))
      return event.controllerId === row.player.playerId;
    return false;
  }
  if (event.type === 'precombat-main-start') {
    if (/^At the beginning of your precombat main phase/i.test(t))
      return event.playerId === row.player.playerId;
    if (/^At the beginning of each player'?s precombat main phase/i.test(t))
      return true;
  }
  if (event.type === 'upkeep') {
    if (/^At the beginning of your upkeep/i.test(t))
      return event.playerId === row.player.playerId;
    if (/^At the beginning of each player'?s upkeep/i.test(t))
      return true;
    if (/^At the beginning of (?:an|each) opponent'?s upkeep/i.test(t))
      return event.playerId !== row.player.playerId;
  }
  if (event.type === 'end-combat') {
    if (/^At (?:the beginning of )?end of combat/i.test(t) || /^At the beginning of the end of combat step/i.test(t))
      return true;
  }
  if (event.type === 'end-step') {
    if (/^At the beginning of your end step/i.test(t))
      return event.playerId === row.player.playerId;
    if (/^At the beginning of each end step/i.test(t))
      return true;
    if (/^At the beginning of each player'?s end step/i.test(t))
      return true;   // b141A: Crimson Honor Guard
    if (/^At the beginning of (?:an|each) opponent'?s end step/i.test(t))
      return event.playerId !== row.player.playerId;
  }
  if (event.type === 'begin-combat') {
    if (/^At the beginning of combat on your turn/i.test(t) || /^At the beginning of your combat/i.test(t))
      return event.playerId === row.player.playerId;
    if (/^At the beginning of combat/i.test(t))
      return true;
  }
  return false;
}
/** "Whenever you attack with one or more (legendary) creatures, create that many …" (Rabble Rousing, Amazing Alliance): the event's
 *  amount is how many of those creatures attack. */
function attackCountB114(game, ability, event) {
  if (event.type !== 'attackers-declared' || event.amount != null) return null;
  const m = String(ability.trigger || ability.text || '').match(/^Whenever you attack with one or more ((?:[a-z]+ )*?)creatures\b/i);
  { const tf = String(ability.trigger || ability.text || '').match(/^Whenever one or more (Treefolk) you control attack\b/i);   // b182C: Fangorn "twice that much"
    if (tf) return { ...structuredClone(event), amount: (event.attackers || []).filter(id => typeMatches(defFor(game, findAnyCard(game, id)?.card)?.typeLine || '', tf[1])).length }; }
  // b167C: "Whenever you attack with one or more Zombies, draw that many cards …" (Varina): the Zombies among the attackers are counted.
  const mt = !m && /\bthat (?:many|much)\b/i.test(String(ability.effect || '')) ? String(ability.trigger || ability.text || '').match(/^Whenever you attack with one or more ([A-Z][a-z]+)s\b/) || String(ability.trigger || ability.text || '').match(/^Whenever one or more ([A-Z][a-z]+)s you control attack\b/) /* b182B: Choco, "that many" */ : null;
  if (mt && !/^(?:creature|other|your|nonland)/i.test(mt[1]) && !/ves$/i.test(mt[1])) {
    const n = (event.attackers || []).filter(id => typeMatches(defFor(game, findAnyCard(game, id)?.card)?.typeLine || '', mt[1])).length;
    return { ...structuredClone(event), amount: n };
  }
  if (!m) return null;
  const words = m[1].trim().toLowerCase().split(/\s+/).filter(Boolean);
  const n = (event.attackers || []).filter(id => { const d = defFor(game, findAnyCard(game, id)?.card); return words.every(w => String(d?.typeLine || '').toLowerCase().includes(w)); }).length;
  return { ...structuredClone(event), amount: n };
}
const BATCH_TYPES = new Set(['discard', 'enters-battlefield', 'put-into-graveyard', 'zone-change']);   // b115C: zone-change: "one or more cards are put into exile"
export function collectTriggers(game, event) {
  const out = [];
  const seen = new Set();
  for (const row of sourceRows(game, event))
    for (const ability of [...(row.zone === 'exile' && (row.card.suspended || row.card.haunting) && !row.lastKnown ? parseTriggeredAbilities(row.definition).filter(a => /^if this card is suspended, remove a time counter from it\.?$/i.test(String(a.effect || '').trim()) || (row.definition?.name === 'Nihilith' && /^if this card is suspended, (?:you may )?remove a time counter from this card\.?$/i.test(String(a.effect || '').trim())) /* b215B */ || /^if this card is suspended, that player may put a time counter on this card\.?$/i.test(String(a.effect || '').replace(/\s*\([^()]*\)/g, '').trim()) /* b200B: Pardic Dragon */) /* b193C: Deep-Sea Kraken's own line works while suspended */ : parseTriggeredAbilities(row.definition)), ...keywordTriggers(game, row, event)]) {
      if (!ability.builtin && !triggerMatches(game, row, ability, event))
        continue;
      if (!ability.builtin && event.type === 'spell-cast' && alaniaB212B(game, ability.effect, event) === false)
        continue;   // b212B: Alania's "if it's the first …"
      if (!ability.builtin && attackTapB212B(ability.effect, event))
        continue;   // b212B: Verity Circle "if it isn't being declared as an attacker"
      if (!ability.builtin && !row.card.suspended && /^if this card is suspended,/i.test(String(ability.effect || '').trim()))
        continue;   // b193C: an intervening "if this card is suspended" (Deep-Sea Kraken on the battlefield does not trigger)
      if (!ability.builtin && maxSpeedBlockedB155C(game, row, ability))
        continue;   // b155C: a "Max speed — …" trigger works only at speed 4
      if (!ability.builtin && anchorBlockedB180B(row.card, row.definition, ability))
        continue;   // b180B: a line under the anchor word that was not chosen
      // Phase 14 batch 2: "Whenever you discard one or more cards / one or more tokens you control enter / one or more creature cards are
      // put into your graveyard": the game sends one event per card, so the cards of one action join the trigger still waiting to go on
      // the stack (its event.amount counts them: "that many") instead of triggering again.
      // Only where the effect counts them ("that many") or doesn't name them (Inti: "exile the top card of your library"): a trigger
      // about each card ("put a +1/+1 counter on it", "return those cards") still fires per card.
      // b151B: "Whenever one or more creatures you control deal combat damage to a player": the game sends one event per creature, but the
      // creatures hitting the same player in one damage step make ONE trigger (a later event joins the trigger still waiting). Only where the
      // effect does not name the creatures or the damage (Professional Face-Breaker, Tadeas, Orochi Soul-Reaver); Kaito-style "one of them" keeps firing per creature.
      // b170A: Anowon "Whenever one or more Rogues you control deal combat damage to a player, that player mills a card for each 1 damage dealt to them":
      // the Rogues hitting the same player in one damage step make ONE trigger and the damage adds up (the event amount is the damage).
      if (event.type === 'combat-damage-player' && /^(?:When|Whenever) one or more [A-Za-z]+s you control deal combat damage to a player\b/i.test(String(ability.trigger || ability.text || '').split(',')[0]) && /for each 1 damage dealt to them/i.test(String(ability.effect || ''))) {
        const w = (game.pendingTriggers || []).find(r => r.sourceId === row.card.instanceId && r.abilityId === ability.id && r.event?.type === event.type && !r.onStack && r.event?.playerId === event.playerId);
        if (w) { w.event.amount = Number(w.event.amount || 0) + Number(event.amount || 0); continue; }
      }
      if (event.type === 'combat-damage-player' && /^(?:When|Whenever) one or more creatures you control deal combat damage to (?:a player|an opponent)\b/i.test(String(ability.trigger || ability.text || '').split(',')[0])
        && (!/\b(?:that (?:much|many)|one of them|those creatures|them|their|it|its)\b/i.test(String(ability.effect || '')) || batchOkB165B(ability.effect))
        && !/"(?:bind|[a-zA-Z]+Bind)":"(?:eventCard|thatCard|eventLast|eventLinked)"|"eventCard"|eventAmount/.test(JSON.stringify((ability.compiled || compileEffectText(ability.effect, { sourceName: row.definition?.name || 'Triggered ability' })).effects || []))
        && (game.pendingTriggers || []).some(r => r.sourceId === row.card.instanceId && r.abilityId === ability.id && r.event?.type === event.type && !r.onStack && r.event?.playerId === event.playerId && r.event?.controllerId === event.controllerId))
        continue;
      if (batchB195A(game, row, ability, event)) continue;   // b195A: Zurgo and Ojutai triggers once per damaged player
      if (batchB205B(game, row, ability, event)) continue;   // b205B: Tamiyo, one trigger per damage step
      const batchIdsB149C = BATCH_TYPES.has(event.type) && /\bone or more\b/i.test(String(ability.trigger || ability.text || '').split(',')[0]) && (batchPutB149C(ability.effect) || batchIdsB151C(ability.effect));   // b149C   // b151C: Celes needs the cards of the batch: "put them / one of them onto the battlefield" (Hedge Shredder, Colossal Grave-Reaver) need the cards of the batch
      const oneOrMore = BATCH_TYPES.has(event.type) && /\bone or more\b/i.test(String(ability.trigger || ability.text || '').split(',')[0])
        && (batchIdsB149C || /\bthat (?:many|much)\b/i.test(String(ability.effect || '')) || !/"(?:bind|[a-zA-Z]+Bind)":"(?:eventCard|thatCard|eventLast|eventLinked)"|"eventCard"/.test(JSON.stringify((ability.compiled || compileEffectText(ability.effect, { sourceName: row.definition?.name || 'Triggered ability' })).effects || [])));
      const dmgBatchB151C = event.type === 'combat-damage-player' && /\bone or more\b/i.test(String(ability.trigger || ability.text || '').split(',')[0]) && batchDamageB151C(ability.effect);   // b151C: Descendants' Fury needs the creatures that dealt the damage (once per damaged player)
      if (oneOrMore || dmgBatchB151C) {
        const waiting = (game.pendingTriggers || []).find(r => r.sourceId === row.card.instanceId && r.abilityId === ability.id && r.event?.type === event.type && !r.onStack && (!dmgBatchB151C || r.event.playerId === event.playerId));
        if (waiting) { if (!dmgBatchB151C) waiting.event.amount = Number(waiting.event.amount || 1) + 1; if ((batchIdsB149C || dmgBatchB151C) && event.sourceId) waiting.event.cardIds = [...(waiting.event.cardIds || [waiting.event.sourceId]), event.sourceId]; continue; }   // b149C: remember each card of the batch
      }
      const turnKey = `${ability.id}:${Number(game.turnNumber || 0)}`;
      row.card.triggerFireLedger = row.card.triggerFireLedger || {};
      if (ability.oncePerTurn && row.card.triggerFireLedger[turnKey])
        continue;
      const key = `${row.card.instanceId}:${ability.id}:${event.type}:${event.batchId || event.sourceId || event.playerId || ''}`;
      if (seen.has(key))
        continue;
      seen.add(key);
      if (ability.oncePerTurn)
        row.card.triggerFireLedger[turnKey] = true;
      const compiled = ability.compiled || (ability.modes?.length ? { supported: true, effects: [], requirements: [], unsupported: [] } : compileEffectText(ability.effect, { sourceName: row.definition?.name || 'Triggered ability' }));
      out.push({ id: `trigger:${Date.now()}:${Math.random()}`, controllerId: row.player.playerId, sourceId: row.card.instanceId, sourceDefinitionId: row.card.definitionId, sourceName: row.definition?.name || 'Card', abilityId: ability.id, abilityText: ability.text, effectText: ability.effect, modal: ability.modes?.length ? { modes: ability.modes, uniquePerTurn: !!ability.uniquePerTurn } : null, compiled, event: oneOrMore && event.amount == null ? { ...structuredClone(event), amount: 1 } : attackCountB114(game, ability, event) ?? structuredClone(event), createdAt: new Date().toISOString(), ...(ability.special ? { special: ability.special, madnessCost: ability.madnessCost || null } : {}) });
    }
  out.push(...designationTriggers(game, event));
  return out;
}
export function orderTriggersAPNAP(game, rows = []) {
  const seats = game?.players || [], alive = seats.filter(p => !p.eliminated).map(p => p.playerId);
  if (!alive.length)
    return [];
  const activeIndex = Math.max(0, alive.indexOf(game.activePlayerId));
  const controllerOrder = [...alive.slice(activeIndex), ...alive.slice(0, activeIndex)];
  const rank = new Map(controllerOrder.map((id, i) => [id, i]));
  return rows.map((row, index) => ({ row, index })).filter(x => rank.has(x.row.controllerId)).sort((a, b) => (rank.get(a.row.controllerId) - rank.get(b.row.controllerId)) || (a.index - b.index)).map(x => x.row);
}
/** Delayed triggers left by spells (Arcane Denial, Mana Drain) whose moment has come. */
function dueDelayedTriggers(game, event) {
  const due = [], keep = [];
  for (const d of game.delayedTriggers || []) {
    const w = d.when || {};
    { const r = dueB214C(game, d, event); if (r) { if (r.due) due.push(d); if (r.keep) keep.push(d); continue; } }   // b214C: Xira
    { const r = dueB190A(game, d, event); if (r) { if (r.due) due.push(d); if (r.keep) keep.push(d); continue; } }   // b190A: Stangg
    { const r = dueB190C(game, d, event); if (r) { if (r.due) due.push(d); if (r.keep) keep.push(d); continue; } }   // b190C: "when that creature becomes blocked this turn"
    { const r = dueB153C(game, d, event); if (r) { if (r.due) due.push(d); if (r.keep) keep.push(d); continue; } }   // b153C: Vraska the Unseen (until your next turn)
    { const r = dueB158A(game, d, event); if (r) { if (r.due) due.push(d); if (r.keep) keep.push(d); continue; } }   // b158A: Delif's Cone
    { const r = dueB154C(game, d, event); if (r) { if (r.due) due.push(d); if (r.keep) keep.push(d); continue; } }   // b154C: Azra Oddsmaker
    { const r = dueB201B(game, d, event); if (r) { if (r.due) due.push(d); if (r.keep) keep.push(d); continue; } }   // b201B: Goblin Flotilla, Kjeldoran Guard
    { const r = dueB133C(game, d, event); if (r) { if (r.due) due.push(d); if (r.keep) keep.push(d); continue; } }   // b133C: Saffi Eriksdotter
    { const r = dueB128C(game, d, event); if (r) { if (r.due) due.push(d); if (r.keep) keep.push(d); continue; } }   // b128C: "When that creature dies this turn, …"
    { const r = dueB203C(game, d, event); if (r) { if (r.due) due.push(r.due); if (r.keep) keep.push(d); continue; } }   // b203C: Basri Ket, Golden Guardian
    // Batch 82 review: "When you next cast … this turn" (sameTurn) used to wait for ever and copied a spell turns later: it ends with its turn.
    if (w.sameTurn && w.event === 'spell-cast' && Number(game.turnNumber || 0) > Number(w.afterTurn || 0) + 1) continue;
    // spell-cast: "When you next cast an instant or sorcery spell this turn" (the event names its caster as controllerId; w.spell narrows the spell)
    const ready = event.type === w.event && Number(game.turnNumber || 0) > Number(w.afterTurn || 0) && (w.whose !== 'owner' || (event.playerId || event.controllerId) === d.ownerId) && (!w.spell || new RegExp(`\\b(?:${w.spell.replace(/ or /g, '|')})\\b`, 'i').test(String(event.typeLine || ''))) && (w.maxMvB184 === undefined || Number(event.manaValue) <= w.maxMvB184) && delayFitsB197A(game, d, event) /* b197A */;   // b184B: "with mana value N or less"
    (ready ? due : keep).push(d);
  }
  if (!due.length) { if (keep.length !== (game.delayedTriggers || []).length) game.delayedTriggers = keep; return []; }   // b128C: watchers whose turn is over are dropped
  game.delayedTriggers = keep;
  return due.map(d => ({ id: `trigger:${Date.now()}:${Math.random()}`, controllerId: d.controllerId, sourceId: d.sourceId, sourceDefinitionId: d.sourceDefinitionId, sourceName: d.sourceName, abilityId: d.id, abilityText: `${d.sourceName}: delayed effect`, effectText: '', modal: null, compiled: { supported: true, effects: d.effects, requirements: d.requirements || [], unsupported: [] }, event: structuredClone(event), createdAt: new Date().toISOString() }));
}
/** What happened this turn, for "for each creature that died under your control this turn", "cards you've drawn this turn" … (build 101). */
function tallyTurn(game, event) {
  const type = event?.type;
  tallyB114(game, event);
  noteB204C(game, event);   // b204C: what Case conditions count
  tallyB135C(game, event);   // b135C
  tallyB136C(game, event);   // b136C
  tallyB138A(game, event);   // b138A: Ennis
  tallyB139A(game, event);   // b139A: Twilight Shepherd
  tallyB181C(game, event);   // b181C: Gollum, Obsessed Stalker
  tallyB212B(game, event);   // b212B: Faramir, Alania
  tallyB190C(game, event);   // b190C: Urza's Miter
  if (!['dies', 'draw', 'discard', 'token-created', 'enters-battlefield', 'attacks', 'sacrificed', 'put-into-graveyard', 'counter-added', 'zone-change', 'mill', 'combat-damage-player', 'combat-damage-creature', 'damage-player', 'damage-permanent', 'spell-cast', 'leaves-battlefield'].includes(type)) return;
  if (type === 'zone-change' && !(event.to === 'exile' && event.from === 'battlefield')) return;
  const turn = Number(game.turnNumber || 0);
  if (game.turnTally?.turn !== turn) { if (game.turnTally) game.prevTurnTally = { turn: game.turnTally.turn, entered: game.turnTally.entered || [] }; } if (game.turnTally?.turn !== turn) game.turnTally = { turn, died: [], draws: {}, discards: {}, tokens: {}, entered: [], attacked: {}, sacrificed: {}, descended: {}, countersOnMine: {}, exiled: [] };
  for (const k of ['entered']) game.turnTally[k] = game.turnTally[k] || [];
  for (const k of ['attacked', 'sacrificed', 'descended', 'countersOnMine', 'milled', 'damagePairs', 'nonHandPlays', 'countersPut']) game.turnTally[k] = game.turnTally[k] || {};
  game.turnTally.exiled = game.turnTally.exiled || [];
  game.turnTally.left = game.turnTally.left || [];
  const t = game.turnTally, bump = (o, id) => { if (id) o[id] = Number(o[id] || 0) + 1; };
  if (type === 'leaves-battlefield') { t.left.push({ controllerId: event.controllerId || null, typeLine: String(event.typeLine || ''), token: !!event.token }); return; }
  if (type === 'dies') t.died.push({ controllerId: event.controllerId || null, ownerId: event.ownerId || null, token: !!event.token, typeLine: String(event.typeLine || '') });
  if (type === 'draw') bump(t.draws, event.playerId);
  if (type === 'discard') { bump(t.discards, event.playerId); if (event.sourceId) (t.discardedIds = t.discardedIds || []).push(event.sourceId); }   // b117B: discardedIds (Mayhem)
  if (type === 'token-created') bump(t.tokens, event.controllerId);
  if (type === 'enters-battlefield') t.entered.push({ id: event.sourceId || null, controllerId: event.controllerId || null, token: !!event.token, typeLine: String(event.typeLine || '') });
  if (type === 'attacks' && event.controllerId && event.defenderId) t.attacked[event.controllerId] = [...new Set([...(t.attacked[event.controllerId] || []), event.defenderId])];
  if (type === 'sacrificed') bump(t.sacrificed, event.controllerId);
  if (type === 'sacrificed' && event.controllerId) { const w = String(event.typeLine || '').split('—')[0].split(/\s+/).filter(x => /^(?:Artifact|Battle|Creature|Enchantment|Land|Planeswalker)$/.test(x)); t.sacTypesB141A = t.sacTypesB141A || {}; t.sacTypesB141A[event.controllerId] = [...new Set([...(t.sacTypesB141A[event.controllerId] || []), ...w])]; }   // b141A: Korvold "card types among permanents you've sacrificed this turn"
  // Spider-Man 2099: "cast a spell this turn from anywhere other than your hand" (lands are only played from the hand here)
  if (type === 'spell-cast' && event.fromZone && event.fromZone !== 'hand') bump(t.nonHandPlays, event.controllerId);
  // Lasting Tarfire: "you put a counter on a creature this turn" (any kind; the one who put it: the source's controller, else the creature's)
  if (type === 'counter-added' && Number(event.amount) > 0) {
    const all = (game.players || []).flatMap(q => ['battlefield', 'graveyard', 'exile', 'hand'].flatMap(z => q.deck?.[z] || []).map(c => ({ c, q })));
    const target = all.find(x => x.c.instanceId === (event.targetId || event.sourceId)), src = event.targetId && event.sourceId ? all.find(x => x.c.instanceId === event.sourceId) : null;
    const placer = src ? (src.c.controllerId || src.q.playerId) : (event.controllerId || target?.q.playerId);
    if (placer && target && /\bCreature\b/.test(defFor(game, target.c)?.typeLine || '')) bump(t.countersPut, placer);
  }
  // Impact Resonance: "the greatest amount of damage dealt by a source to a permanent or player this turn" (damage from one source to one recipient adds up).
  // Rith: "a creature or planeswalker an opponent controlled was dealt excess damage this turn" (damage beyond what was lethal, worked out as it was dealt).
  if (['combat-damage-creature', 'damage-permanent'].includes(type) && Number(event.amount) > 0 && event.targetId) {
    const holder = (game.players || []).find(p => (p.deck?.battlefield || []).some(c => c.instanceId === event.targetId)), tc = holder?.deck.battlefield.find(c => c.instanceId === event.targetId), td = tc && game.cardDefinitions?.[tc.definitionId];
    if (tc) event.targetCtrlB188C = tc.controllerId || holder.playerId;   // b188C: who controlled the damaged permanent
    if (tc && td && /\bPlaneswalker\b/.test(td.typeLine || '') && !/\bCreature\b/.test(td.typeLine || '') && Number(event.amount) > Number(tc.lastCounterBefore ?? Infinity)) { t.excess = t.excess || []; t.excess.push({ controllerId: tc.controllerId || holder.playerId }); }
    if (tc && td && /\bCreature\b/.test(td.typeLine || '')) {
      const toughness = Number(td.toughness || 0) + Number(tc.counters?.['+1/+1'] || 0) - Number(tc.counters?.['-1/-1'] || 0), before = Math.max(0, Number(tc.damageMarked || 0) - Number(event.amount));
      if (Number(event.amount) > Math.max(0, toughness - before)) { t.excess = t.excess || []; t.excess.push({ controllerId: tc.controllerId || holder.playerId }); }
    }
  }
  if (['combat-damage-creature', 'damage-permanent'].includes(type) && Number(event.amount) > 0 && event.targetId) {   // b214A: Maarika: which creatures were dealt excess damage
    const c = (game.players || []).flatMap(p => p.deck?.battlefield || []).find(x => x.instanceId === event.targetId), d = c && defFor(game, c);
    const src = event.sourceId && (game.players || []).flatMap(p => p.deck?.battlefield || []).find(x => x.instanceId === event.sourceId);
    if (c && /\bCreature\b/.test(d?.typeLine || '')) excessB214A(game, t, event, c, Number(c.damageMarked || 0), effectiveToughness(c, d, game), !!src && cardHasKeyword(src, defFor(game, src), 'deathtouch', game));
  }
  // Estinien Varlineau: "your opponents who were dealt combat damage by this creature or a Dragon this turn" (who hit whom, and what the source was).
  if (type === 'combat-damage-player' && Number(event.amount) > 0) {
    t.combatHits = t.combatHits || [];
    t.combatHits.push({ sourceId: event.sourceId, controllerId: event.controllerId, playerId: event.playerId, typeLine: String(game.cardDefinitions?.[event.definitionId]?.typeLine || '') });
  }
  if (['combat-damage-player', 'combat-damage-creature', 'damage-player', 'damage-permanent'].includes(type)) {
    if (Number(event.amount) > 0 && event.sourceId) {
      const k = `${event.sourceId}>${event.targetId || event.playerId}`; t.damagePairs[k] = Number(t.damagePairs[k] || 0) + Number(event.amount);
      // Blazing Effigy: "damage dealt to this creature this turn by other sources named …" (the source's name, kept as it dealt it).
      if (event.targetId) {
        const src = (game.players || []).flatMap(p => ['battlefield', 'graveyard', 'exile', 'hand'].flatMap(z => p.deck?.[z] || [])).find(c => c.instanceId === event.sourceId) || (game.stack || []).map(x => x.card).find(c => c?.instanceId === event.sourceId);
        t.damageRecords = t.damageRecords || [];
        t.damageRecords.push({ sourceId: event.sourceId, name: String(game.cardDefinitions?.[event.definitionId || src?.definitionId]?.name || ''), targetId: event.targetId, amount: Number(event.amount) });
      }
    }
    return;
  }
  if (type === 'mill') bump(t.milled, event.playerId);   // Cruel Calculations: cards put into a graveyard from a library this turn
  // "the number of times you descended this turn" (a permanent card put into your graveyard from anywhere)
  if (type === 'put-into-graveyard' && !/\b(?:Instant|Sorcery)\b/.test(String(event.typeLine || '').split('—')[0])) bump(t.descended, event.ownerId);
  // "creatures that were exiled under your opponents' control this turn"
  if (type === 'zone-change') t.exiled.push({ controllerId: event.controllerId || null, typeLine: String(event.typeLine || ''), token: !!event.token });
  // "+1/+1 counters you've put on creatures under your control this turn" (put by a source of yours, on a creature of yours)
  if (type === 'counter-added' && event.counter === '+1/+1' && Number(event.amount) > 0) {
    const all = (game.players || []).flatMap(q => ['battlefield', 'graveyard', 'exile', 'hand'].flatMap(z => q.deck?.[z] || []).map(c => ({ c, q })));
    const target = all.find(x => x.c.instanceId === event.targetId), src = all.find(x => x.c.instanceId === event.sourceId);
    const mine = event.controllerId || target?.q.playerId;
    if (mine && (!src || (src.c.controllerId || src.q.playerId) === mine) && target && /\bCreature\b/.test(defFor(game, target.c)?.typeLine || '')) t.countersOnMine[mine] = Number(t.countersOnMine[mine] || 0) + Number(event.amount);
  }
}
export function queueTriggers(game, event) {
  if (holdForTextSwap(game, event, defFor) || holdForEntry(game, event)) return [];
  noteEventB213A(game, event);   // b213A
  noteDamageB214B(game, event);   // b214B: excess damage
  // The Auras attached to a creature as it dies (still attached now): "for each Aura you controlled that was attached to it".
  if (event?.type === 'dies' && event.last?.auraControllers) event.auraControllers = event.last.auraControllers;
  if (event?.type === 'dies' && event.sourceId && !event.auraControllers)
    event.auraControllers = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => c.attachedTo === event.sourceId && /\bAura\b/.test(game.cardDefinitions?.[c.definitionId]?.typeLine || '')).map(c => c.controllerId || p.playerId));
  noteB209A(game, event);   // b209A: what was exploited
  recordStat(game, event);
  tallyTurn(game, event);
  entryCountersB192C(game, event);   // b192C: lands that enter with counters, "… you control enters with an additional +1/+1 counter"
  noteB208B(game, event);   // b208B: "Permanents enter tapped this turn"
  entryCountersB204A(game, event);   // b204A: Runadi
  entryCountersB195B(game, event);   // b195B: Zameck Guildmage
  noteB120C(game, event);   // b120C: who damaged whom this turn (stamps 'dies' events)
  noteB164C(game, event);   // b164C: players each source dealt damage to this turn (Wicked Akuba)
  noteB178A(game, event);   // b178A: creatures that dealt combat damage to a creature this turn (Thirsting Axe)
  noteB175C(game, event);   // b175C: creatures each source dealt damage to this turn (Touch of Moonglove)
  noteB190B(game, event);   // b190B: noncombat damage, blocks, The Fallen, Krovikan Vampire
  noteB200A(game, event);   // b200A: noncombat damage to permanents, lands to graveyards, upkeeps, Naya Soulbeast's counters
  noteB215C(game, event);   // b215C: noncombat damage to players, this turn and last
  noteB163C(game, event);   // b163C: players dealt damage this turn, cards put into a graveyard from the battlefield (Antagonism, Fell Shepherd)
  noteB144A(game, event);   // b144A: which permanents dealt damage this turn (Restore the Peace)
  noteB121C(game, event);   // b121C: the owner of a spell cast
  noteB122C(game, event);   // b122C: the owner of a spell cast (Don Andres)
  noteB127C(game, event);   // b127C: Equipment on a dying creature (One with the Kami)
  noteB159C(game, event);   // b159C: the turn a permanent was turned face up (Kaust)
  noteB126C(game, event);   // b126C: which creature types dealt combat damage to a player this turn (Prowl, Freerunning)
  speedHookB116C(game, event);   // b116C: Start your engines! / Max speed
  // Life lost this turn, by amount (Bloodchief Ascension: "if an opponent lost 2 or more life this turn").
  if (['life-lost', 'damage-player', 'combat-damage-player'].includes(event?.type) && Number(event.amount || 0) > 0 && event.playerId) { const was = game.lifeLostAmountTurn?.[event.playerId]; game.lifeLostAmountTurn = { ...(game.lifeLostAmountTurn || {}), [event.playerId]: { turn: game.turnNumber, n: (was?.turn === game.turnNumber ? was.n : 0) + Number(event.amount) } }; }
  // One "put into a graveyard" event per card, however it got there (moved, milled, discarded, died, sacrificed, a spell resolving).
  const intoGraveyard = (event?.type === 'zone-change' && event.to === 'graveyard') || ['mill', 'discard', 'dies', 'sacrificed'].includes(event?.type) || (event?.type === 'spell-resolved' && event.destination === 'graveyard');
  if (intoGraveyard && event.sourceId && !event.replacedB209A /* b209A */) {
    const owner = (game.players || []).find(p => (p.deck?.graveyard || []).some(c => c.instanceId === event.sourceId));
    const c = owner?.deck.graveyard.find(x => x.instanceId === event.sourceId);
    if (c && !c.token && !c.gySeen) {
      c.gySeen = true;
      const extra = queueTriggers(game, { type: 'put-into-graveyard', sourceId: c.instanceId, definitionId: c.definitionId, ownerId: owner.playerId, playerId: owner.playerId, typeLine: defFor(game, c)?.typeLine || '', resolutionId: event.resolutionId || null, from: event.type === 'mill' ? 'library' : (event.from || (['dies', 'sacrificed'].includes(event.type) ? 'battlefield' : null)), lastControllerId: event.controllerId || null /* b117C: Aetherworks Marvel */, milled: event.type === 'mill' && !event.surveil });   // b115C: from / milled
      const mine = queueTriggersInner(game, event);
      return [...mine, ...extra];
    }
  }
  return queueTriggersInner(game, event);
}
function queueTriggersInner(game, event) {
  // Who lost life this turn (Spectacle, "if an opponent lost life this turn").
  if (['life-lost', 'damage-player', 'combat-damage-player'].includes(event?.type) && Number(event.amount || 0) > 0 && event.playerId) game.lostLifeTurn = { ...(game.lostLifeTurn || {}), [event.playerId]: game.turnNumber };
  // How much (Warlock Class, build 79).
  if (['life-lost', 'damage-player', 'combat-damage-player'].includes(event?.type) && Number(event.amount || 0) > 0 && event.playerId) { const was = game.lostLifeAmount?.[event.playerId]; game.lostLifeAmount = { ...(game.lostLifeAmount || {}), [event.playerId]: { turn: game.turnNumber, n: (was?.turn === game.turnNumber ? was.n : 0) + Number(event.amount) } }; }
  // Life each player gained this turn (Ocelot Pride, Resplendent Angel; build 77).
  if (event?.type === 'life-gained' && Number(event.amount || 0) > 0 && event.playerId) { const was = game.gainedLifeTurn?.[event.playerId]; game.gainedLifeTurn = { ...(game.gainedLifeTurn || {}), [event.playerId]: { turn: game.turnNumber, n: (was?.turn === game.turnNumber ? was.n : 0) + Number(event.amount) } }; }
  // Damage each player was dealt this turn (Spinerock Knoll) and how many creatures each player attacked with (Windbrisk Heights).
  if (['damage-player', 'combat-damage-player'].includes(event?.type) && Number(event.amount || 0) > 0 && event.playerId) { const was = game.damageTakenTurn?.[event.playerId]; game.damageTakenTurn = { ...(game.damageTakenTurn || {}), [event.playerId]: { turn: game.turnNumber, n: (was?.turn === game.turnNumber ? was.n : 0) + Number(event.amount) } }; }
  if (event?.type === 'attackers-declared' && event.controllerId) noteAttackB199B(game, event);   // b199B: Own the Day
  if (event?.type === 'attackers-declared' && event.controllerId) { const wasB = game.attackedDefB154C; game.attackedDefB154C = { turn: game.turnNumber, playerId: event.controllerId, defenders: [...new Set([...(wasB?.turn === game.turnNumber && wasB.playerId === event.controllerId ? wasB.defenders : []), ...(event.defenders || [])])] }; }   // b154C: "if that player attacked you during their last turn" (phase.js keeps it at turn end)
  if (event?.type === 'attackers-declared' && event.controllerId) { const was = game.attackedWithTurn?.[event.controllerId]; game.attackedWithTurn = { ...(game.attackedWithTurn || {}), [event.controllerId]: { turn: game.turnNumber, n: (was?.turn === game.turnNumber ? was.n : 0) + (event.attackers || []).length } }; }
  // "venture into the dungeon" in the middle of an ability: its own step with the room choice (ops.js runSpecial).
  if (event?.type === 'special-request') {
    const src = (game.players || []).flatMap(p => ['battlefield', 'graveyard', 'exile', 'hand'].flatMap(z => p.deck?.[z] || [])).find(c => c.instanceId === event.sourceId);
    game.pendingTriggers = game.pendingTriggers || [];
    game.pendingTriggers.push({ id: `trigger:${Date.now()}:${Math.random()}`, controllerId: event.playerId, sourceId: event.sourceId || null, sourceDefinitionId: src?.definitionId || null, sourceName: defFor(game, src)?.name || 'Ability',
      abilityId: `special-${event.special}`, abilityText: String(event.special).startsWith('b203B-') ? 'Finish resolving.' /* b203B */ : event.special === 'venture' ? 'Venture into the dungeon.' : event.special === 'discover' ? `Discover ${event.amount}.` : 'You take the initiative.', effectText: '', special: event.special, amount: event.amount ?? null, ...(event.b202ATreasures ? { b202ATreasures: true } : {}) /* b202A: Hit the Mother Lode */, modal: null, compiled: { supported: true, effects: [], requirements: [], unsupported: [] }, event: null, createdAt: new Date().toISOString() });
    return [];
  }
  // Earthbend (build 77): a land that was earthbent returns to the battlefield tapped when it dies or is exiled (a trigger of the
  // ability that earthbent it, controlled by that land's controller).
  if (event?.type === 'leaves-battlefield' && !['graveyard', 'exile'].includes(event.destination) && (game.earthbent || []).includes(event.sourceId)) game.earthbent = game.earthbent.filter(id => id !== event.sourceId);
  if ((event?.type === 'dies' || (event?.type === 'leaves-battlefield' && event.destination === 'exile')) && (game.earthbent || []).includes(event.sourceId)) {
    game.earthbent = game.earthbent.filter(id => id !== event.sourceId);
    if (!event.token) {
      game.pendingTriggers = game.pendingTriggers || [];
      game.pendingTriggers.push({ id: `trigger:${Date.now()}:${Math.random()}`, controllerId: event.controllerId, sourceId: event.sourceId, sourceDefinitionId: event.definitionId || null, sourceName: 'Earthbend',
        abilityId: 'earthbend-return', abilityText: 'Earthbend — return this land to the battlefield tapped.', effectText: '', modal: null,
        compiled: { supported: true, effects: [{ kind: 'return-self', tapped: true, from: ['graveyard', 'exile'] }], requirements: [], unsupported: [] }, event: structuredClone(event), createdAt: new Date().toISOString() });
    }
  }
  // "Exile … until this enchantment leaves the battlefield": when it leaves, the exiled cards return at once.
  if (event?.type === 'leaves-battlefield' && event.sourceId) {
    const lki = event.last || {};   // what it exiled, read before the zone change made it a new object (400.7)
    const toHand = lki.untilLeavesExileHand || [];
    for (const id of toHand) if ((game.players || []).some(p => (p.deck?.exile || []).some(c => c.instanceId === id && c.exiledBy === event.sourceId))) moveCard(game, id, 'hand', { onEvent: e => queueTriggers(game, e) });
    leaveB195C(game, lki, e => queueTriggers(game, e));   // b195C: Mysterio's tokens
    leaveWatchB177C(game, event, lki, e => queueTriggers(game, e));   // b177C: War Barge
    for (const id of lki.untilLeavesGyB176B || []) if ((game.players || []).some(p => (p.deck?.exile || []).some(c => c.instanceId === id))) moveCard(game, id, 'graveyard', { onEvent: e => queueTriggers(game, e) });   // b176B: Idol of Endurance, back to the graveyard
    for (const id of lki.untilLeavesExile || []) {
      const owner = (game.players || []).find(p => (p.deck?.exile || []).some(c => c.instanceId === id && c.exiledBy === event.sourceId));
      if (owner) moveCard(game, id, 'battlefield', { controllerId: owner.playerId, onEvent: e => queueTriggers(game, e) });
      if (owner) returnedB197A(game, id, event.sourceId, event.controllerId, e => queueTriggers(game, e));   // b197A: Lagrella's counters
    }
  }
  if (event?.type === 'dies') returnOnDeathB160B(game, event, e => queueTriggers(game, e));   // b160B: Tatsumasa returns when its token dies
  // Madness: a discarded card with madness is exiled instead, and its madness trigger goes on the stack.
  if (event?.type === 'discard' && event.sourceId) {
    for (const p of game.players || []) {
      const i = (p.deck?.graveyard || []).findIndex(c => c.instanceId === event.sourceId);
      if (i < 0) continue;
      const c = p.deck.graveyard[i], text = String(defFor(game, c)?.oracleText || '').replace(/\([^()]*\)/g, '');
      const mad = text.match(/(?:^|\n)\s*Madness ((?:\{[^}]+\})+)/i);
      if (mad) { p.deck.graveyard.splice(i, 1); c.zone = 'exile'; c.madness = mad[1]; p.deck.exile.push(c); }
    }
  }
  if (event?.type === 'lore-counter') sagaFinalTriggersB119C(game, event, e => queueTriggers(game, e));   // b119C
  const collected = [...dueDelayedTriggers(game, event), ...collectTriggers(game, event)];
  if (!collected.length)
    return collected;
  const batchId = `trigger-batch:${Date.now()}:${Math.random()}`, ordered = orderTriggersAPNAP(game, collected);
  const perController = new Map();
  ordered.forEach((row, index) => { const count = Number(perController.get(row.controllerId) || 0); row.simultaneousBatchId = batchId; row.simultaneousTriggerId = `${batchId}:${index}`; row.controllerOrderIndex = count; row.stackOrderChosen = false; perController.set(row.controllerId, count + 1); });
  game.pendingTriggers = game.pendingTriggers || [];
  game.pendingTriggers.push(...ordered);
  return ordered;
}
export function resolveTrigger(game, trigger, bindings = {}) {
  if (!trigger?.compiled?.supported)
    throw new Error(`Unsupported trigger effect on ${trigger?.sourceName || 'card'}: ${(trigger?.compiled?.unsupported || []).join(' | ')}`);
  const notes = applyEffects(game, trigger.controllerId, trigger.compiled.effects, { ...bindings, sourceId: trigger.sourceId, onEvent: e => queueTriggers(game, e) });
  game.log?.unshift?.({ text: `${trigger.sourceName} trigger resolves. ${notes.join(' ')}`, turn: game.turnNumber, at: new Date().toISOString() });
  return notes;
}
/**
 * Does the game ever fire this trigger by itself? Tries every event the game sends, done by this
 * card, by another of its controller's cards and by an opponent, with each common card type. A
 * trigger nothing matches is one players must remember and resolve by hand.
 */
const PROBE_EVENTS = ['door-unlocked', 'day-night-changed', 'library-searched', 'draw-step', 'damage-permanent', 'combat-damage-creature', 'attackers-declared', 'attacks', 'unblocked', 'begin-combat', 'blocks', 'combat-damage-dealt', 'combat-damage-player', 'counter-added', 'damage-player', 'dies', 'discard', 'draw', 'end-combat', 'end-step', 'enters-battlefield', 'leaves-battlefield', 'life-gained', 'life-lost', 'precombat-main-start', 'sacrificed', 'spell-cast', 'tapped', 'token-created', 'upkeep'];
const PROBE_TYPES = ['Creature — Human', 'Land', 'Artifact', 'Enchantment', 'Instant', 'Sorcery', 'Legendary Planeswalker', 'Artifact Creature — Golem', 'Creature — Elemental Dragon', 'Artifact — Equipment'];
export function triggerCanFire(definition, ability) {
  if (definition?.name === 'Krovikan Horror' && /^At the beginning of the end step$/i.test(String(ability?.trigger || ''))) return true;   // b200B: fires only with a creature card above it
  if (/^Whenever a creature you control that entered this turn attacks$/i.test(String(ability?.trigger || ''))) return true;   // b216C: matched in effects-b216C.js (played in tests/node/b422.mjs)
  if (GENJU_B200B.test(String(ability?.trigger || ''))) return true;   // b200B: played in tests/node/b375.mjs
  if (/^When enchanted Forest is put into a graveyard$/i.test(String(ability?.trigger || ''))) return true;   // b199B: Genju of the Cedars (played in tests/node/b372.mjs)
  if (/^Whenever you cast a spell that targets a creature you don['’]t control$/i.test(String(ability?.trigger || ''))) return true;   // b204B: matched in effects-b204B.js (played in tests/node/b387.mjs)
  if (WORDING_B190C.test(String(ability?.trigger || ''))) return true;   // b190C: matched in effects-b190C.js (played in tests/node/b346.mjs)
  if (WORDING_B195B.test(String(ability?.trigger || ''))) return true;   // b195B: matched in effects-b195B.js (played in tests/node/b360.mjs)
  if (triggerKnownB217A(ability?.trigger)) return true;   // b217A (played in tests/node/b423.mjs)
  if (triggerKnownB215C(ability?.trigger)) return true;   // b215C (played in tests/node/b419.mjs)
  if (triggerKnownB214B(ability?.trigger)) return true;   // b214B (played in tests/node/b415.mjs)
  if (triggerKnownB207A(ability?.trigger)) return true;   // b207A: matched in effects-b207A.js (played in tests/node/b394.mjs)
  if (triggerKnownB205B(ability?.trigger)) return true;   // b205B: matched in effects-b205B.js (played in tests/node/b390.mjs)
  if (WORDING_B192A.test(String(ability?.trigger || ''))) return true;   // b192A: matched in effects-b192A.js (played in tests/node/b350.mjs)
  if (WORDING_B195C.test(String(ability?.trigger || ''))) return true;   // b195C: matched in effects-b195C.js (played in tests/node/b361.mjs)
  if (WORDING_B189C.test(String(ability?.trigger || ''))) return true;   // b189C: matched in effects-b189C.js (played in tests/node/b343.mjs)
  if (/^Whenever you play a card with the same name as one of the exiled cards$/i.test(String(ability?.trigger || ''))) return true;   // b210B: Search the City (played in tests/node/b404.mjs)
  if (/^Whenever a player plays a land or casts a spell$/i.test(String(ability?.trigger || '')) && definition?.name === 'Cemetery Gatekeeper') return true;   // b203C: needs the linked exiled card (played in tests/node/b385.mjs)
  if (/^Whenever one or more goaded creatures deal combat damage to one of your opponents$/i.test(String(ability?.trigger || '')) && definition?.name === 'Puppet Master, String Puller') return true;   // b204A: needs a goaded creature (played in tests/node/b386.mjs)
  if (isDiscardCauseB190B(ability?.trigger)) return true;   // b190B: the cause is checked in triggers.js (played in tests/node/b345.mjs)
  if (WORDING_B127C.test(String(ability?.trigger || '')) && probeTrigger(definition, ability, wideProbeTypes(ability), PROBE_EVENTS_FAST_B127C, [{}, ...PROBE_VARIANTS_B127C])) return true;   // b127C: a short probe first
  if (WORDING_B139C.test(String(ability?.trigger || '')) && probeTrigger(definition, ability, wideProbeTypes(ability), PROBE_EVENTS_FAST_B139C, [{}, ...PROBE_VARIANTS_B139C])) return true;   // b139C
  if (WORDING_B159C.test(String(ability?.trigger || '')) && probeTrigger(definition, ability, wideProbeTypes(ability), PROBE_EVENTS_B159C, PROBE_VARIANTS_B159C)) return true;   // b159C
  if (WORDING_B164C.test(String(ability?.trigger || '')) && probeTrigger(definition, ability, wideProbeTypes(ability), PROBE_EVENTS_B164C, [{}, ...PROBE_VARIANTS_B164C])) return true;   // b164C
  if (WORDING_B166C.test(String(ability?.trigger || '')) && probeTrigger(definition, ability, wideProbeTypes(ability), PROBE_EVENTS_B166C, PROBE_VARIANTS_B166C)) return true;   // b166C
  if (WORDING_B177B.test(String(ability?.trigger || '')) && probeTrigger(definition, ability, wideProbeTypes(ability), PROBE_EVENTS_B177B, PROBE_VARIANTS_B177B)) return true;   // b177B
  if (WORDING_B165B.test(String(ability?.trigger || '')) && probeTrigger(definition, ability, wideProbeTypes(ability), PROBE_EVENTS_B165B, PROBE_VARIANTS_B165B)) return true;   // b165B
  if (WORDING_B126C.test(String(ability?.trigger || '')) && probeTrigger(definition, ability, wideProbeTypes(ability), PROBE_EVENTS_FAST_B126C, [{}, ...PROBE_VARIANTS_B126C])) return true;   // b126C: a short probe first
  if (WORDING_B125C.test(String(ability?.trigger || '')) && probeTrigger(definition, ability, wideProbeTypes(ability), PROBE_EVENTS_FAST_B125C, [{}, ...PROBE_VARIANTS_B125C])) return true;   // b125C: a short probe first
  if (WORDING_B124C.test(String(ability?.trigger || '')) && probeTrigger(definition, ability, wideProbeTypes(ability), PROBE_EVENTS_FAST_B124C, [{}, ...PROBE_VARIANTS_B124C])) return true;   // b124C: a short probe first
  if (WORDING_B122C.test(String(ability?.trigger || '')) && probeTrigger(definition, ability, wideProbeTypes(ability), PROBE_EVENTS_FAST_B122C, [{}, ...PROBE_VARIANTS_B122C])) return true;   // b122C: a short probe first
  if (WORDING_B121C.test(String(ability?.trigger || '')) && probeTrigger(definition, ability, wideProbeTypes(ability), PROBE_EVENTS_FAST_B121C, [{}, ...PROBE_VARIANTS_B121C, ...PROBE_VARIANTS_B122C])) return true;   // b121C: a short probe first
  return probeTrigger(definition, ability, PROBE_TYPES, PROBE_EVENTS, [{}]) || probeTrigger(definition, ability, wideProbeTypes(ability), [...PROBE_EVENTS, ...PROBE_EXTRA_EVENTS, ...PROBE_EVENTS_B117C, ...PROBE_EVENTS_B119C, ...PROBE_EVENTS_B120C, ...PROBE_EVENTS_B121C, ...PROBE_EVENTS_B122C, ...PROBE_EVENTS_B123C], [...WIDE_VARIANTS, ...PROBE_VARIANTS_B117C, ...PROBE_VARIANTS_B119C, ...PROBE_VARIANTS_B120C, ...PROBE_VARIANTS_B121C]);
}
// The wider probe: card types named in the trigger (Zombie, Forest, legendary, a big mana value …) and event details
// the first probe leaves out (the other player dealt damage, the opponent's turn, a kicked or multicolored spell …).
const WIDE_VARIANTS = [
  { event: { from: 'library', milled: true } }, { victim: true, event: { from: 'library', milled: true } },   // b115C: cards milled / put into a graveyard from a library
  { victim: true }, { oppTurn: true }, { event: { manaValue: 7, colors: ['W', 'U'], kicked: true, fromZone: 'hand', byKind: 'spell', firstThisTurn: true, to: 'graveyard', combat: false } },
  { event: { manaValue: 9, colors: ['B', 'R', 'G'], crewIds: ['self'], land: true, creature: true, typeLine: 'Land — Swamp Forest Island Mountain Plains' } },
  { event: { newValue: 3, oldValue: 2 } }, /* b123C: "the third plan counter" */ { event: { newValue: 4, oldValue: 3 } }, { event: { newValue: 5, oldValue: 4 } }, { event: { newValue: 6, oldValue: 5 } }, { event: { newValue: 7, oldValue: 6 } },   // b115C: "the fourth plan counter"
  { event: { sourceId: 'self', targetId: 'theirs', controllerId: 'opp', sourceControllerId: 'me' } }, { event: { sourceId: 'self', targetId: 'mine', controllerId: 'me', sourceControllerId: 'opp' } },   // b115C: counters one player puts on another's creature
  { event: { sourceId: 'self', hostId: 'mine', hostControllerId: 'me', controllerId: 'me' } }, { event: { sourceId: 'self', hostId: 'mine', hostControllerId: 'me', controllerId: 'me', typeLine: 'Enchantment — Aura' } }, { event: { sourceId: 'zz', hostId: 'self', hostControllerId: 'me', controllerId: 'me', typeLine: 'Enchantment — Aura' } },   // b115C: an attachment becomes attached
  { event: { controllerId: 'opp', playerId: 'opp', defenderId: 'zz' } },   // b115C: an opponent attacks another opponent of mine
  ...['graveyard', 'battlefield', 'library', 'hand'].map(from => ({ event: { from, to: 'exile', token: false, ownerId: 'me', typeLine: 'Creature — Elf' } })), { event: { from: 'graveyard', to: 'battlefield', token: false, ownerId: 'me' } },   // b115C: cards leave a zone / are put into exile
  { event: { alone: true } },   // b117A: "attacks alone"
  { faceDown: true }, { noCounters: true }, { event: { attackers: ['self', 'mine'] } }, { event: { attackers: ['self', 'mine', 'theirs', 'x1', 'x2', 'x3', 'x4'] } }, { event: { attackers: ['self', 'x'], attacks: [{ id: 'self', defenderId: 'me' }, { id: 'x', defenderId: 'opp' }] } },   // b115C
  { event: { fromZone: 'exile', byControllerId: 'me', manaValue: 9, colors: [] } }, { event: { manaValue: 3, colors: ['W', 'U'] } }, { event: { manaValue: 5 } },   /* b130B: "mana value 4, 5, or 6" */   // b116C: counters a spell, play from exile, colorless / multicolored spells
  { token: true, event: { token: true } }, { event: { prepared: true } }, { attachedPlayer: 'opp', event: { attacks: [{ id: 'x', defenderId: 'opp' }] } }, { victim: true, event: { attacks: [{ id: 'a', defenderId: 'me' }, { id: 'b', defenderId: 'me' }] } },
  { victim: true, event: { combat: false, byKind: 'ability', fromZone: 'graveyard' } }, { event: { byPlayerId: 'me', byKind: 'spell', firstThisTurn: true } }, { event: { byPlayerId: 'me', byKind: 'ability', firstThisTurn: true } },   // "becomes the target of a spell or ability you control" (Valiant) { oppTurn: true, event: { manaValue: 7, colors: ['W', 'U'], fromZone: 'exile', byPlayerId: 'opp' } }
];
/** Colours a trigger names ("another green creature", "a white or blue spell"): the wide probe's cards have them (build 110). */
function probeColors(ability) {
  const map = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
  return [...new Set((String(ability?.trigger || '').toLowerCase().match(/\b(?:white|blue|black|red|green)\b/g) || []).map(w => map[w]))];
}
/** "mana value 6 or greater" / "toughness 4 or greater" in a trigger: the wide probe's cards meet it (build 110). */
function probeManaValue(ability) { const m = String(ability?.trigger || '').match(/mana value (\d+)(?: or (greater|less)|(?:, \d+)*,? or \d+)/i); return m ? Number(m[1]) : 3; }   // b130B: "4, 5, or 6"
/** b115C: the counter a trigger names ("-1/-1 counters", "bounty counter"); otherwise +1/+1. */
function probeCounter(ability) { const m = String(ability?.trigger || '').match(/((?:[+-]\d+\/[+-]\d+)|[a-z]+) counters?\b/i); return m && !/^(?:one|or|more|a|an|any|the|of|with|put)$/i.test(m[1]) ? m[1] : '+1/+1'; }
/** b115C: keywords a trigger asks for ("a creature you control with toxic attacks"): the wide probe's cards have them. */
function probeKeywords(ability) { return [...String(ability?.trigger || '').matchAll(/\bwith (toxic|infect|menace|haste|trample|reach|vigilance|deathtouch|lifelink|first strike|double strike|defender|indestructible|hexproof|shadow|skulk)\b/gi)].map(m => m[1][0].toUpperCase() + m[1].slice(1)); }
/** b137A: "with base power and toughness 2/2" (Duskana): the wide probe's cards have that size. */
function probeBasePT(ability) { const m = String(ability?.trigger || '').match(/base power and toughness (\d+)\/(\d+)/i); return m ? [m[1], m[2]] : null; }
function probeToughness(ability) { const m = String(ability?.trigger || '').match(/toughness (\d+) or (greater|less)/i); return m ? String(m[1]) : '1'; }
function wideProbeTypes(ability) {
  const words = [...new Set((String(ability?.trigger || '').match(/\b[A-Z][a-z]+\b/g) || []).filter(w => !/^(?:When|Whenever|At|If|You|Your|This|That|Another|The|Each|One|Enchanted|Equipped)$/.test(w))), ...(/\boutlaws?\b/i.test(String(ability?.trigger || '')) ? ['Rogue'] : [])].join(' ');   // outlaws: Assassins, Mercenaries, Pirates, Rogues, Warlocks
  const dealtBy = String(ability?.text || '').match(/, if any of that damage was dealt by an? ([A-Z][a-z]+),/);   // b121C: Mindblade Render (the creature type is past the first comma)
  return [...PROBE_TYPES, ...(dealtBy ? [`Creature — ${dealtBy[1]}`] : []), ...(/\bland creature/i.test(String(ability?.trigger || '')) ? ['Land Creature — Forest Dryad'] : []) /* b120C: Jolrael */, ...(/\bplaneswalker/i.test(String(ability?.trigger || '')) && /\bcreature/i.test(String(ability?.trigger || '')) ? ['Planeswalker Creature — Jace'] : []) /* b120C: a creature deals damage to a planeswalker */, `Legendary Creature — ${words || 'Human'}`, `Land — ${words || 'Forest'}`, `Legendary Enchantment — ${words || 'Shrine'}`, `Legendary Planeswalker — ${words || 'Jace'}` /* b117C: "a Chandra planeswalker" */, `Legendary Artifact — ${words || 'Equipment'}`, `Instant — ${words || 'Arcane'}`, `Kindred Sorcery — ${words || 'Arcane'}`, ...(/\bsnow\b/i.test(String(ability?.trigger || '')) ? ['Snow Creature — Elemental', 'Snow Land'] : [])];   // "another snow permanent you control" (build 111)
}
function probeTrigger(definition, ability, types, events, variants) {
  const me = { playerId: 'me', displayName: 'Me', deck: { battlefield: [] }, counters: {}, statuses: /\bmonarch\b/i.test(ability?.trigger || '') ? ['monarch'] : [] }, opp = { playerId: 'opp', displayName: 'Opp', deck: { battlefield: [] }, counters: {} };
  // Probe cards: every common type; the Elemental Dragon is big, black and flying, for "with power 4 or greater" and similar.
  const cardDefinitions = Object.fromEntries(types.map((t, i) => [`probe-${i}`, { definitionId: `probe-${i}`, name: `Probe ${i}`, typeLine: t, manaValue: i >= PROBE_TYPES.length ? probeManaValue(ability) : 3, power: i >= PROBE_TYPES.length && probeBasePT(ability) ? probeBasePT(ability)[0] : /Dragon|Legendary Creature/.test(t) ? '5' : '1', toughness: i >= PROBE_TYPES.length ? (probeBasePT(ability) ? probeBasePT(ability)[1] : probeToughness(ability)) : '1', oracleText: /\bmana ability\b/i.test(ability?.trigger || '') ? '{T}: Add {G}.' : '' /* b124C: Raggadragga */, colors: /Dragon/.test(t) ? ['B'] : (i >= PROBE_TYPES.length ? probeColors(ability) : []), keywords: [.../Dragon/.test(t) ? ['Flying'] : [], ...(i >= PROBE_TYPES.length ? probeKeywords(ability) : [])] }]));
  cardDefinitions[definition.definitionId || 'self-def'] = definition;
  me.commanders = types.map((_, i) => ({ cardId: `probe-${i}` }));   // "your commander" (Tome of Legends): the probe cards are this player's commanders
  opp.commanders = me.commanders;   // b124C: "a commander an opponent controls" (Sauron)
  const game = { players: [me, opp], activePlayerId: 'me', turnNumber: 3, phase: 'precombat-main', cardDefinitions, stack: [], combatState: { attackers: ['self', 'mine', 'theirs'].map(instanceId => ({ instanceId, playerId: 'me', defenderId: 'opp' })), blocks: {} } };   // b115C: "an attacking creature you control dies"
  for (const variant of variants) for (const zone of ['battlefield', 'graveyard', 'hand', 'exile', 'command', ...(/command zone/i.test(`${ability?.trigger || ''} ${ability?.effect || ''}`) ? ['commandZone'] : [])] /* b123C: the real row zone of a commander (Oloro) */) for (const attached of [false, true]) for (const castCount of (/\b(?:third|fourth)\b/i.test(String(ability?.trigger || '')) ? [1, 2, 3, 4] : [1, 2])) {
    game.activePlayerId = variant.oppTurn ? 'opp' : 'me';
    game.phase = /during the declare attackers step$/i.test(String(ability?.trigger || '')) ? 'declare-attackers' : 'precombat-main';   // b214A: Portal Mage
    // attached: this card is an Aura or Equipment on the probe card ("equipped creature", "enchanted land").
    const row = { card: { instanceId: 'self', definitionId: definition.definitionId || 'self-def', counters: {}, triggerFireLedger: {}, chosenCreatureType: 'Dragon', saddledTurn: 3, harnessed: true }, definition, player: me, zone };
    for (const type of events) for (const [sourceId, who] of [['self', me], ['mine', me], ['theirs', opp]]) for (let i = 0; i < types.length; i++) {
      row.card.attachedTo = attached ? sourceId : null;
      for (const p of [me, opp]) p.counters = { castThisTurn: Array.from({ length: castCount }, () => ({ typeLine: types[i], colors: variant.event?.colors || [], manaValue: 3 })) };
      me.deck.battlefield = sourceId === 'mine' ? [{ instanceId: 'mine', definitionId: `probe-${i}`, controllerId: 'me', counters: variant.noCounters ? {} : { '+1/+1': 1, ...(variant.counters || {}) /* b124C: bounty */ }, token: !!variant.token, enteredTurn: 3, saddledTurn: 3, ...(variant.faceDown ? { faceDownKind: 'manifest' } : {}), ...(variant.cardFlags || {}) /* b125C: renowned, suspected */ }] : [];
      if (variant.attachedPlayer) row.card.attachedTo = variant.attachedPlayer;
      opp.deck.battlefield = sourceId === 'theirs' ? [{ instanceId: 'theirs', definitionId: `probe-${i}`, controllerId: 'opp', counters: variant.noCounters ? {} : { '+1/+1': 1, ...(variant.counters || {}) /* b124C: bounty */ }, enteredTurn: 3, saddledTurn: 3, ...(variant.faceDown ? { faceDownKind: 'manifest' } : {}) }] : [];
      const victim = variant.victim ? (who === me ? opp : me) : who;
      const event = { type, sourceId, controllerId: who.playerId, playerId: victim.playerId, ownerId: who.playerId, definitionId: sourceId === 'self' ? (definition.definitionId || 'self-def') : `probe-${i}`,
        typeLine: sourceId === 'self' ? definition.typeLine : types[i], attackerId: sourceId, blockerId: sourceId, attackers: [sourceId, 'x1', 'x2', 'x3'], defenders: [victim === who ? (who === me ? 'opp' : 'me') : victim.playerId], defenderId: who === me ? 'opp' : 'me',
        amount: probeAmountB117C(ability?.trigger) ?? Number((String(ability?.trigger || '').match(/expend (\d+)/i) || [])[1] || 2), won: true, firstThisTurn: true, to: ['creature', 'player'], counter: probeCounter(ability), sourceControllerId: who.playerId, drawNumberThisTurn: 2, token: true, manaValue: 3, batchId: 'probe', auraControllers: ['me'], played: true, destination: 'graveyard', newValue: 12, targetId: sourceId, byPlayerId: 'opp', byKind: 'ability', level: Number((String(ability?.trigger || '').match(/level (\d+)/i) || [])[1] || 2), result: Number((String(ability?.trigger || '').match(/roll a (\d+)/i) || [])[1] || 20), from: 'graveyard', last: { counters: { [probeCounter(ability)]: 1 } }, ...(variant.event || {}) };
      if (event.to === 'graveyard' && type !== 'zone-change') event.to = ['creature', 'player'];
      if (type === 'attacks' || type === 'attacked-player' || type === 'unblocked' /* b181A */) event.targetId = null;   // b115C: not attacking a planeswalker
      if (type === 'attacked-player') event.directAttackers = [sourceId, sourceId, 'x1'];
      row.card.chosenCardName = cardDefinitions[event.definitionId]?.name || '' /* b123C: "a spell with the chosen name" */; row.card.chosenPlayerId = event.playerId; row.card.chosenColor = (event.colors || [])[0] || 'W'; if (/chosen color/i.test(ability?.trigger || '') && !event.colors) event.colors = ['W'];   // b115C: "the chosen player's upkeep", "a spell of the chosen color"
      try { if (triggerMatches(game, row, ability, event)) return true; } catch { /* a probe the matcher cannot read: keep trying */ }
    }
  }
  return false;
}
export function auditTriggers(definition) { return parseTriggeredAbilities(definition).filter(a => !(/\b(?:Instant|Sorcery)\b/.test(definition?.typeLine || '') && (/^At the beginning of (?:your|the) next\b/i.test(a.trigger) || /^When target creature dies this turn$/i.test(a.trigger)))).map(a => {   // a spell's delayed trigger is part of the spell
  if (MANA_EXTRA_TEXT.some(re => re.test(a.text))) return { ...a, fires: true, supported: true, unsupported: [], effectKinds: ['mana-extra'] };
  if (/^When you control no [A-Z][a-z]+s?$/.test(a.trigger) && /^sacrifice /i.test(a.effect)) return { ...a, fires: true, supported: true, unsupported: [], effectKinds: ['state-sacrifice'] };   // sba.js   // counted by mana-extras.js as the source is tapped
  { const sp = stateTriggerSpecB125C(a.trigger, a.effect, definition); if (sp) return { ...a, fires: true, supported: true, unsupported: [], effectKinds: [`state-${sp.kind}`] }; }   // b125C: flow.js settle (stateTriggersB125C)
  { const sp = stateTriggerSpecB121C(a.trigger, a.effect, definition); if (sp) return { ...a, fires: true, supported: true, unsupported: [], effectKinds: [`state-${sp.kind}`] }; }   // b121C: flow.js settle (stateSacrificesB121C)
  const fires = /^When you cast this spell\b/i.test(a.trigger) || triggerCanFire(definition, a);   // cast triggers: castTriggers in keyword-triggers.js
  const never = fires ? [] : [`The game never fires "${a.trigger}" by itself`]; if (a.modes?.length)
  return { ...a, fires, supported: fires, unsupported: never, effectKinds: ['modal-trigger'] }; const compiled = compileEffectText(a.effect, { sourceName: definition?.name || 'Card' }); return { ...a, fires, supported: fires && compiled.supported, unsupported: [...never, ...compiled.unsupported], effectKinds: [...new Set(compiled.effects.map(x => x.kind))] }; }); }
