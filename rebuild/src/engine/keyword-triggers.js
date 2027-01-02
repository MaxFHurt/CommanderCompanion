import { castCopyB187C } from './effects-b187C.js';   // b187C
// Triggered abilities that come from keywords and from how a card was cast, rather than from
// "When/Whenever/At" text: prowess, undying, persist, evoke, dash, blitz, cascade, storm, sagas.
// Each returns a ready-to-resolve ability: either effect text the normal compiler understands,
// or precompiled effects, or a `special` the game layer resolves with choices (cascade …).

import { castCopyB215B } from './effects-b215B.js';   // b215B
import { compileEffectText, definitionFor } from './effects.js';
import { keywordTriggersB119C, finalChapterExtraB119C } from './effects-b119C.js';
import { keywordTriggersB49 } from './keyword-triggers-b49.js';
import { caseTriggerB204C } from './cases-b204C.js';   // b204C
import { keywordTriggersB126C } from './effects-b126C.js';   // b126C

const strip = text => String(text || '').replace(/\([^()]*\)/g, '');

export function hasKeyword(def, word) {
  const re = new RegExp(`(?:^|\\n|,\\s*)\\s*${word}\\b`, 'i');
  return re.test(strip(def?.oracleText)) || (def?.keywords || []).some(k => String(k).toLowerCase() === word.toLowerCase());
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

/** Saga chapters: [{ chapters: [1,2], text }]. */
export function sagaChapters(def) {
  if (!/\bSaga\b/i.test(def?.typeLine || '')) return [];
  const out = [];
  for (const line of strip(def.oracleText).split('\n')) {
    const m = line.match(/^\s*((?:I|II|III|IV|V|VI)(?:\s*,\s*(?:I|II|III|IV|V|VI))*)\s*[—-]\s*(.+)$/);
    if (m) out.push({ chapters: m[1].split(/\s*,\s*/).map(r => ROMAN.indexOf(r) + 1), text: m[2].trim() });
  }
  return out;
}

export function sagaFinalChapter(def) {
  return Math.max(0, ...sagaChapters(def).flatMap(c => c.chapters));
}

/** Built-in abilities of `row` (a source on the battlefield, or last-known for a card that left) for this event. */
export function keywordTriggers(game, row, event) {
  const out = [];
  const d = row.definition, card = row.card;
  if (!d || !card || !event) return out;
  const self = event.sourceId === card.instanceId;
  const add = (id, text, effect, extra = {}) => out.push({ id: `keyword-${id}`, text, trigger: '', effect, modes: [], builtin: true, ...extra });
  const onField = row.zone === 'battlefield' && !row.lastKnown;
  caseTriggerB204C(game, row, event, add);   // b204C: Cases solve at their controller's end step

  if (onField && event.type === 'spell-cast' && event.controllerId === row.player.playerId && !/Creature/i.test(event.typeLine || '') && hasKeyword(d, 'Prowess'))
    add('prowess', 'Prowess — this creature gets +1/+1 until end of turn.', 'This creature gets +1/+1 until end of turn.');

  // Exalted: each instance gives a creature attacking alone +1/+1.
  if (onField && event.type === 'attackers-declared' && event.controllerId === row.player.playerId && (event.attackers || []).length === 1) {
    const granted = (card.temporaryEffects || []).filter(e => e?.kind === 'keyword' && e.enabled !== false && /^exalted$/i.test(String(e.keyword || ''))).length;   // b181B: Rammas Echor grants exalted
    const count = granted + ((strip(d.oracleText).match(/(?:^|\n|,\s*)\s*Exalted\b/gi) || []).length || (!granted && (d.keywords || []).some(k => /^exalted$/i.test(k)) ? 1 : 0));
    for (let i = 0; i < count; i++)
      add(`exalted-${i}`, 'Exalted — the creature attacking alone gets +1/+1 until end of turn.', '', { compiled: { supported: true, requirements: [], unsupported: [], effects: [{ kind: 'pump', targetId: event.attackers[0], power: 1, toughness: 1, expires: 'cleanup' }] } });
  }
  // Exploit: when it enters, you may sacrifice a creature (ops.js asks; "when it exploits a creature" triggers follow).
  if (onField && self && event.type === 'enters-battlefield' && /(?:^|\n)\s*Exploit\b/i.test(strip(d.oracleText)))
    add('exploit', `Exploit — you may sacrifice a creature.`, '', { special: 'exploit' });
  // Offspring / squad: as it enters, token copies (offspring: a 1/1 copy; squad: one copy for each time the cost was paid).
  if (onField && self && event.type === 'enters-battlefield' && !card.token && (card.offspring || card.squadCount)) {
    const n = card.offspring ? 1 : Number(card.squadCount || 0);
    add('copies', card.offspring ? `Offspring — create a 1/1 token copy of ${d.name}.` : `Squad — create ${n} token cop${n === 1 ? 'y' : 'ies'} of ${d.name}.`, '', { compiled: { supported: true, requirements: [], unsupported: [], effects: Array.from({ length: n }, () => ({ kind: 'copy-token', targetId: card.instanceId, ...(card.offspring ? { setPower: 1, setToughness: 1 } : {}) })) } });
  }
  keywordTriggersB119C(game, row, event, add);   // b119C: Haunt
  keywordTriggersB126C(game, row, event, add);   // b126C: Impending counters
  keywordTriggersB49(game, row, event, add, { defOf: (g, c) => definitionFor(g, c) });
  // Hideaway N: when it enters, look at the top N cards and exile one face down (effects-b49.js); its other ability plays it later.
  const hide = onField && self && event.type === 'enters-battlefield' && strip(d.oracleText).match(/(?:^|\n)\s*Hideaway (\d+)/i);
  if (hide) add('hideaway', `Hideaway ${hide[1]} — look at the top ${hide[1]} cards of your library and exile one face down.`, '', { compiled: { supported: true, requirements: [{ kind: 'b49-hideaway', bind: 'hideaway0', amount: Number(hide[1]) }], unsupported: [], effects: [{ kind: 'hideaway', bind: 'hideaway0', amount: Number(hide[1]) }] } });
  // Soulbond: when this or another creature you control enters, you may pair them (both unpaired).
  if (onField && event.type === 'enters-battlefield' && /(?:^|\n)\s*Soulbond\b/i.test(strip(d.oracleText)) && !card.pairedWith) {
    const other = event.sourceId !== card.instanceId ? (row.player.deck?.battlefield || []).find(c => c.instanceId === event.sourceId) : null;
    if (self) add('soulbond', `Soulbond — you may pair ${d.name} with another unpaired creature you control.`, '', { special: 'soulbond' });
    else if (other && !other.pairedWith && event.controllerId === row.player.playerId && /\bCreature\b/.test(event.typeLine || '')) add('soulbond', `Soulbond — you may pair ${d.name} with the creature that entered.`, '', { special: 'soulbond' });
  }
  // Suspend: at the beginning of its owner's upkeep, remove a time counter (ops.js casts it when the last one goes).
  if (row.zone === 'exile' && card.suspended && event.type === 'upkeep' && event.playerId === row.player.playerId && Number(card.counters?.time || 0) > 0)
    add('suspend', `Suspend — remove a time counter from ${d.name}.`, '', { special: 'suspend' });
  // Miracle: the first card drawn this turn may be revealed and cast for its miracle cost.
  const miracle = self && event.type === 'draw' && row.zone === 'hand' && Number(event.drawNumberThisTurn) === 1 && strip(d.oracleText).match(/(?:^|\n)\s*Miracle ((?:\{[^}]+\})+)/i);
  if (miracle) add('miracle', `Miracle — you may cast ${d.name} for ${miracle[1]}.`, '', { special: 'miracle', madnessCost: miracle[1] });
  if (self && event.type === 'discard' && row.zone === 'exile' && card.madness)
    add('madness', `Madness — you may cast ${d.name} for ${card.madness}.`, '', { special: 'madness', madnessCost: card.madness });
  if (onField && self && event.type === 'enters-battlefield' && card.castMode === 'evoke')
    add('evoke', 'Evoke — sacrifice it when it enters.', 'Sacrifice this creature.');

  if (onField && event.type === 'end-step' && card.castMode === 'dash')
    add('dash', 'Dash — return it to its owner’s hand at the beginning of the end step.', 'Return this creature to its owner’s hand.');

  if (onField && event.type === 'end-step' && card.castMode === 'blitz')
    add('blitz', 'Blitz — sacrifice it at the beginning of the end step.', 'Sacrifice this creature.');

  if (self && event.type === 'dies' && row.zone === 'graveyard') {
    const last = event.last || {};
    if (last.castMode === 'blitz') add('blitz-draw', 'Blitz — when it dies, draw a card.', 'Draw a card.');
    if (!event.token && (hasKeyword(d, 'Undying') || last.grantedReturnB205A?.includes('undying') /* b205A */) && !Number(last.counters?.['+1/+1'] || 0))
      add('undying', 'Undying — it returns with a +1/+1 counter.', '', { compiled: { supported: true, requirements: [], unsupported: [], effects: [{ kind: 'return-self', counter: '+1/+1' }] } });
    // b213A: Afterlife N given until end of turn (Afterlife Insurance): one more instance for each grant the creature had as it died.
    (event.last?.afterlifeB213A || []).forEach((n, i) => add(`afterlife-b213A-${i}`, `Afterlife ${n} — create ${n} 1/1 white and black Spirit tokens with flying.`, '', { compiled: { supported: true, requirements: [], unsupported: [], effects: [{ kind: 'create-token', amount: Number(n), power: 1, toughness: 1, name: 'Spirit', typeLine: 'Token Creature — Spirit', colors: ['W', 'B'], keywords: ['Flying'] }] } }));
    // Afterlife N: when it dies, create N 1/1 white and black Spirit creature tokens with flying.
    const after = strip(d.oracleText).match(/(?:^|\n|,\s*)\s*Afterlife (\d+)/i);
    if (after) add('afterlife', `Afterlife ${after[1]} — create ${after[1]} 1/1 white and black Spirit tokens with flying.`, '', { compiled: { supported: true, requirements: [], unsupported: [], effects: [{ kind: 'create-token', amount: Number(after[1]), power: 1, toughness: 1, name: 'Spirit', typeLine: 'Token Creature — Spirit', colors: ['W', 'B'], keywords: ['Flying'] }] } });
    if (!event.token && (hasKeyword(d, 'Persist') || last.grantedReturnB205A?.includes('persist') /* b205A: Rhys grants it */) && !Number(last.counters?.['-1/-1'] || 0))
      add('persist', 'Persist — it returns with a -1/-1 counter.', '', { compiled: { supported: true, requirements: [], unsupported: [], effects: [{ kind: 'return-self', counter: '-1/-1' }] } });
  }

  // Sagas: a lore counter as it enters and after your draw step; each chapter triggers.
  if (onField && event.type === 'lore-counter' && self) {
    for (const ch of sagaChapters(d)) {
      if (ch.chapters.some(n => n > event.from && n <= event.to)) add(`chapter-${ch.chapters.join('-')}`, `Chapter ${ch.chapters.map(n => ROMAN[n - 1]).join(', ')} — ${ch.text}`, ch.text, ch.chapters.includes(sagaFinalChapter(d)) ? finalChapterExtraB119C(ch.text, d.name) : {});   // b119C: the final chapter tells "whenever the final chapter ability resolves"
    }
  }
  return out;
}

/** Cast triggers of the spell itself (it is on the stack, so it is not a normal trigger source). */
export function castTriggers(game, player, card, def) {
  const out = [];
  const text = strip(def?.oracleText);
  const m = text.match(/(?:^|\n)\s*Cascade\b/gi) || [];
  if ((player?.temporaryPermissions || []).some(x => x?.kind === 'next-spell-keyword' && x.keyword === 'cascade' && !x.types && !x.allTypes && !(x.noncreature && /\bCreature\b/.test(def?.typeLine || ''))) || (game?.stack || []).some(x => x?.kind === 'spell' && x.card === card && x.grantedCascadeB159B)) m.push('Cascade');   // Dark Apostle; b159B: a grant used up by this spell is remembered on it (typed grants too)
  for (let i = 0; i < Number((game?.stack || []).find(x => x?.kind === 'spell' && x.card === card)?.cascadeHandB213C || 0); i++) m.push('Cascade');   // b213C: Yidris, Maelstrom Wielder
  for (let i = 0; i < (m?.length || 0); i++) out.push({ special: 'cascade', label: 'Cascade', text: 'Cascade — exile cards from the top of your library until you exile a nonland card with lesser mana value. You may cast it without paying its mana cost.' });
  const rip = text.match(/(?:^|\n)\s*Ripple (\d+)\b/i);   // b191C: Surging cards
  if (rip) out.push({ special: 'ripple', amount: Number(rip[1]), label: `Ripple ${rip[1]}`, text: `Ripple ${rip[1]} — you may reveal the top ${rip[1]} cards of your library and cast cards with the same name free; the rest go to the bottom.` });
  const disc = text.match(/When you cast this spell, discover (\d+)/i);
  if (disc) out.push({ special: 'discover', amount: Number(disc[1]), label: `Discover ${disc[1]}`, text: `Discover ${disc[1]} — exile cards from the top of your library until you exile a nonland card with mana value ${disc[1]} or less. Cast it free or put it into your hand.` });
  const stormNext = (game?.stack || []).some(x => x?.kind === 'spell' && x.card === card && x.grantedStormB155B);   // b155B: Crackling Spellslinger "the next instant or sorcery spell you cast this turn has storm" (transactions.js marks the spell)
  // b192B: Ral, Crackling Wit's emblem: every instant or sorcery spell you cast has storm (one more instance than any it has itself).
  if (/\b(?:Instant|Sorcery)\b/.test(def?.typeLine || '')) for (const e of player?.emblems || []) if (/^Instant and sorcery spells you cast have storm\.$/i.test(e.text || '')) out.push({ special: 'storm', label: 'Storm', text: 'Storm — copy this spell for each spell cast before it this turn.' });
  if (/(?:^|\n)\s*Storm\b/i.test(text) || stormNext) out.push({ special: 'storm', label: 'Storm', text: 'Storm — copy this spell for each spell cast before it this turn.' });
  const copyB182A = (game?.stack || []).find(x => x?.kind === 'spell' && x.card === card && x.grantedCopyB157A);
  if (copyB182A) out.push({ special: 'storm', stormCount: copyB182A.copiesB182A || 1, /* b182A: Storm King's Thunder copies X times */ label: 'Copy', text: 'Copy this spell. You may choose new targets for the copy.' });   // b157A: one copy, same machinery as storm
  if (/(?:^|\n)\s*Gravestorm\b/i.test(text)) out.push({ special: 'storm', gravestorm: true, label: 'Gravestorm', text: 'Gravestorm — copy this spell for each permanent put into a graveyard this turn.' });   // b157C
  // b158A: Ancestral Communion "When you cast this spell while you control your commander, copy this spell. You may choose a new target for the copy." (one copy, same machinery as storm)
  if (/(?:^|\n)\s*When you cast this spell while you control your commander, copy this spell\./i.test(text) && (player?.deck?.battlefield || []).some(c => !c.token && (player.commanders || []).some(k => k.cardId === c.definitionId)))
    out.push({ special: 'storm', stormCount: 1, label: 'Copy', text: 'Copy this spell. You may choose a new target for the copy.' });
  // b159B: Mentor's Guidance "When you cast this spell, copy it if you control a planeswalker, Cleric, …" (one copy, checked as the trigger resolves: ops.js reads copyIfB159B)
  { const mc = text.match(/(?:^|\n)\s*When you cast this spell, copy it if you control an? ([^.\n]+)\.(?=\n|$)/i); if (mc) out.push({ special: 'storm', stormCount: 1, copyIfB159B: mc[1], label: 'Copy', text: `Copy this spell if you control a ${mc[1]}.` }); }
  // b183C: Malicious Affliction "Morbid — When you cast this spell, if a creature died this turn, you may copy … and may choose a new target for the copy." (ops.js checks it and may decline)
  { const mm = text.match(/(?:^|\n)\s*(?:Morbid \u2014 )?When you cast this spell, if a creature died this turn, you may copy [^.\n]+? and may choose a new target for the copy\.(?=\n|$)/i); if (mm) out.push({ special: 'storm', stormCount: 1, copyIfB159B: 'b183C-morbid', label: 'Copy', text: 'You may copy this spell if a creature died this turn.' }); }
  // b175C: Lumaret's Favor "Infusion — When you cast this spell, copy it if you gained life this turn. You may choose new targets for the copy." (ops.js checks it as the trigger resolves)
  { const mg = text.match(/(?:^|\n)\s*(?:Infusion — )?When you cast this spell, copy it if you gained life this turn\.(?: You may choose new targets for the copy\.)?(?=\n|$)/i); if (mg) out.push({ special: 'storm', stormCount: 1, copyIfB159B: 'b175C-gained-life', label: 'Copy', text: 'Copy this spell if you gained life this turn.' }); }
  if (/(?:^|\n)\s*Descend 8 \u2014 When you cast this spell, if there are eight or more permanent cards in your graveyard, copy this spell twice\./i.test(text)) out.push({ special: 'storm', stormCount: 2, copyIfB159B: 'b204B-descend8', label: 'Copy', text: 'Copy this spell twice if there are eight or more permanent cards in your graveyard.' });   // b204B: Bygone Marvels
  { const sn = castCopyB187C(game, player, text); if (sn) out.push(sn); }   // b187C: Social Snub
  { const sf = castCopyB215B(game, player, def, text); if (sf) out.push(sf); }   // b215B: Storm of Forms
  // "When you cast this spell, draw four cards." (Kozilek, Ulamog, Emrakul …): an ordinary trigger of the spell.
  for (const m of text.matchAll(/(?:^|\n)\s*When you cast this spell, (?!discover|copy it if you control an? |copy it for each kind of counter )([^\n]+)/gi)) out.push({ special: null, label: 'Cast trigger', text: `When you cast this spell, ${m[1].trim()}`, effect: m[1].trim() });
  return out;
}

/** The monarch and the initiative: abilities of the designation, not of a card. */
export function designationTriggers(game, event) {
  const out = [];
  const holder = status => (game.players || []).find(p => !p.eliminated && (p.statuses || []).some(s => s.toLowerCase() === status));
  const row = (player, name, effect, extra = {}) => out.push({
    id: `trigger:${Date.now()}:${Math.random()}`, controllerId: player.playerId, sourceId: null, sourceDefinitionId: null, sourceName: name,
    abilityId: `designation-${name}`, abilityText: effect, effectText: effect, modal: null,
    compiled: compileEffectText(effect, { sourceName: name }), event: structuredClone(event), createdAt: new Date().toISOString(), ...extra
  });
  const monarch = holder('monarch'), initiative = holder('initiative');
  if (event.type === 'end-step' && monarch && event.playerId === game.activePlayerId) row(monarch, 'The monarch', 'Draw a card.');
  if (event.type === 'upkeep' && initiative && event.playerId === initiative.playerId) row(initiative, 'The initiative', 'Venture into Undercity.', { special: 'initiative-venture' });
  if (event.type === 'combat-damage-player') {
    const attacker = (game.players || []).find(p => p.playerId === event.controllerId);
    if (attacker && monarch && event.playerId === monarch.playerId && attacker.playerId !== monarch.playerId) row(attacker, 'The monarch', 'You become the monarch.');
    if (attacker && initiative && event.playerId === initiative.playerId && attacker.playerId !== initiative.playerId) row(attacker, 'The initiative', 'You take the initiative.', { special: 'initiative' });
  }
  return out;
}
