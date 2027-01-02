// Every legal way to cast a card from where it is, with what each way costs:
// normal, evoke, dash, blitz, overload, morph/megamorph/disguise (face down) from hand;
// flashback and escape from a graveyard; a foretold card or an adventurer's creature from exile.
// Costs include commander tax, cost increases and reductions (eminence, affinity, Thalia …),
// convoke (tap creatures) and delve (exile graveyard cards). Kicker, multikicker and buyback
// are extra costs asked for after the way to cast is chosen.

import { costTypeFitsB206A } from '../engine/effects-b206A.js';   // b206A
import { escapeB205A, costLessB205A } from '../engine/effects-b205A.js';   // b205A
import { escapeB215A, revealHandModeB215A } from '../engine/effects-b215A.js';   // b215A
import { emblemRetraceB203B, costLessB203B, costMoreB203B } from '../engine/effects-b203B.js';   // b203B
import { anyTimesCostB201A } from '../engine/effects-b201A.js';   // b201A
import { costLessB199B } from '../engine/effects-b199B.js';   // b199B
import { optionalArtifactB198B, costLessB198B } from '../engine/effects-b198B.js';   // b198B
import { lessForEachB192C } from '../engine/effects-b192C.js';   // b192C
import { costLessB187A, corruptedFlashbackB187A } from '../engine/effects-b187A.js';   // b187A
import { flashbackLifeB191A } from '../engine/effects-b191A.js';   // b191A
import { flashbackReductionB207C } from '../engine/effects-b207C.js';   // b207C
import { cantPlayEntry, costEntry } from '../engine/entry.js';
import { castLockB144B } from '../engine/effects-b144B.js';   // b144B
import { castLockB211C } from '../engine/effects-b211C.js';   // b211C
import { castLockB192A } from '../engine/effects-b192A.js';   // b192A
import { nameLockB193B } from '../engine/effects-b193B.js';   // b193B
import { handLockB180A } from '../engine/effects-b180A.js';   // b180A
import { costLessB138B } from '../engine/effects-b138B.js';   // b138B
import { costLessB147C } from '../engine/effects-b147C.js';   // b147C
import { costLessB154B } from '../engine/effects-b154B.js';   // b154B
import { nextLessB135C } from '../engine/effects-b135C.js';   // b135C
import { lessAllB142A } from '../engine/effects-b142A.js';   // b142A
import { nextSpellLessB119A } from '../engine/effects-b119A.js';   // b119A
import { altModesB126C } from '../engine/effects-b126C.js';   // b126C
import { exilePlayPermission } from '../engine/effects-catalog.js';
import { checkCondition } from '../engine/effects.js';
import { trapB217C } from '../engine/effects-b217C.js';   // b217C
import { effectivePower } from '../engine/combat.js';
import { parseManaCost, validatePlay } from '../engine/rules.js';
import { defOf, definitionsMap, isLand, opponentsOf } from './helpers.js';
import { FACE_DOWN_ID, faceDownDefinition } from '../engine/face-down.js';
import { altPaySpecs, altPayAvailable } from './alt-costs.js';
import { anyColorB212C } from '../engine/effects-b212C.js';   // b212C
import { graveyardModeB207A } from '../engine/effects-b207A.js';   // b207A
import { costLessIfB117C, castRestrictionB117C } from '../engine/effects-b117C.js';   // b117C
import { costLessB189A } from '../engine/effects-b189A.js';   // b115X: b189A
import { partyB197B } from '../engine/effects-b197B.js';   // b197B
import { colorLessB195B, flashModesB195B } from '../engine/effects-b195B.js';   // b195B
import { colorLessB204B, castModesB204B, faceDownLessB204B } from '../engine/effects-b204B.js';   // b204B
import { beamCostB190B } from '../engine/effects-b190B.js';   // b190B
import { costLessB123C, costMoreB123C } from '../engine/effects-b123C.js';   // b123C
import { costLessB171B } from '../engine/effects-b171B.js';   // b171B
import { costLessB182A } from '../engine/effects-b182A.js';   // b182A
import { undauntedGrantsB159B } from '../engine/effects-b159B.js';   // b159B
import { affinityGrantB160A } from '../engine/effects-b160A.js';   // b160A

export { FACE_DOWN_ID, faceDownDefinition };

const COST = '((?:\\{[^}]+\\})+)';
const strip = text => String(text || '').replace(/\([^()]*\)/g, '');

/** A keyword followed by a mana cost on its own line, e.g. "Flashback {2}{U}". Non-mana costs return null. */
export function keywordCost(text, word) {
  const m = strip(text).match(new RegExp(`(?:^|\\n)\\s*${word}(?:\\s*[—-]\\s*|\\s+)${COST}(?=\\s*(?:$|\\n|,|\\.))`, 'i'));
  return m ? m[1] : null;
}

const NUMBER_B181C = { two: 2, three: 3, four: 4, five: 5 };   // b181C
export function escapeCost(text) {
  // b181C: Squee, Dubious Monarch words the same graveyard casting without the keyword
  const sq = strip(text).match(/(?:^|\n)\s*You may cast this card from your graveyard by paying ((?:\{[^}]+\})+) and exiling (\w+) other cards from your graveyard rather than paying its mana cost\./i);
  if (sq && NUMBER_B181C[sq[2].toLowerCase()]) return { cost: sq[1], exile: NUMBER_B181C[sq[2].toLowerCase()] };
  const m = strip(text).match(new RegExp(`(?:^|\\n)\\s*Escape\\s*[—-]\\s*${COST},\\s*Exile (\\w+) other cards? from your graveyard`, 'i'));
  if (!m) return null;
  const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  return { cost: m[1], exile: Number(m[2]) || words[m[2].toLowerCase()] || 0 };
}

export function isAdventure(base) {
  return base?.layout === 'adventure' || (base?.cardFaces?.length === 2 && /Adventure/i.test(base.cardFaces[1]?.typeLine || ''));
}

/** Generic mana added (+) or removed (−) from a cost string; colored symbols are never reduced. */
export function adjustGeneric(cost, delta) {
  const symbols = [...String(cost || '').matchAll(/\{([^}]+)\}/g)].map(x => x[1]);
  let generic = 0;
  const rest = [];
  for (const s of symbols) { if (/^\d+$/.test(s)) generic += Number(s); else rest.push(s); }
  generic = Math.max(0, generic + delta);
  const xs = rest.filter(s => /^X$/i.test(s)), others = rest.filter(s => !/^X$/i.test(s));
  return [...xs.map(s => `{${s}}`), generic ? `{${generic}}` : '', ...others.map(s => `{${s}}`)].join('') || (symbols.length ? '{0}' : '');
}

export function genericOf(cost) { return parseManaCost(cost || '').generic; }

// ---------------------------------------------------------------------------------------------
// Cost increases and reductions

const COLOR_WORDS = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };

/** Does a spell match a phrase such as "Dragon", "noncreature", "instant and sorcery", "white creature"? */
export function spellMatches(def, phrase) {
  const p = String(phrase || '').toLowerCase().replace(/\bspells?\b/g, '').trim();
  if (!p) return true;
  const type = String(def?.typeLine || '').toLowerCase();
  return p.split(/\s+(?:and|or)\s+|,\s*/).filter(Boolean).some(part => part.split(/\s+/).every(word => {
    if (word === 'noncreature') return !type.includes('creature');
    if (word === 'nonartifact') return !type.includes('artifact');
    if (word === 'multicolored') return (def?.colors || []).length > 1;
    if (word === 'colorless') return !(def?.colors || []).length;
    if (COLOR_WORDS[word]) return (def?.colors || []).includes(COLOR_WORDS[word]);
    if (word === 'historic') return /artifact|legendary|saga/.test(type);
    return type.includes(word.replace(/s$/, ''));
  }));
}

function countPhrase(game, player, phrase) {
  const s = String(phrase || '').toLowerCase();
  // b141A: Korvold, Gleeful Glutton "for each card type among permanents you've sacrificed this turn" (triggers.js keeps the types)
  if (/^card types? among permanents you(?:['’]ve| have) sacrificed this turn$/.test(s.trim())) return game.turnTally?.turn === Number(game.turnNumber || 0) ? (game.turnTally.sacTypesB141A?.[player.playerId] || []).length : 0;
  // Domain: "for each basic land type among lands you control"
  if (/^basic land types? among lands you control$/.test(s.trim())) {
    const kinds = new Set();
    for (const c of player.deck?.battlefield || []) { const t = String(defOf(game, c)?.typeLine || ''); if (/\bLand\b/.test(t)) for (const w of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) if (t.includes(w)) kinds.add(w); }
    return kinds.size;
  }
  if (/^cards? you(?:['’]ve| have) drawn this turn$/.test(s.trim())) return Math.max(0, Number(player.counters?.cardsDrawnThisTurn || 0));   // b174A: Deem Inferior
  if (/^noncreature, nonland cards? in your graveyard$/.test(s.trim())) return (player.deck?.graveyard || []).filter(c => !/\b(?:Creature|Land)\b/.test(String(defOf(game, c)?.typeLine || '').split('\u2014')[0])).length;   // b186B: Serpent of the Pass (it counted 0)
  if (/^creatures? in your party$/.test(s.trim())) return partyB197B(game, player);   // b197B: Tazri (it counted every creature you control)
  if (/opponent/.test(s)) return opponentsOf(game, player.playerId).length;
  const word = (s.match(/^(?:other )?(\w+)/) || [])[1] || 'card';
  const mvm = s.match(/ with mana value (\d+) or (greater|more|less|fewer)\b/);   // b157A: "a permanent with mana value 4 or greater you control" (Terrific Team-Up)
  const typeOk = c => {
    const t = String(defOf(game, c)?.typeLine || '').toLowerCase();
    if (mvm) { const mv = Number(defOf(game, c)?.manaValue ?? defOf(game, c)?.cmc ?? 0); if (/^(?:greater|more)$/.test(mvm[2]) ? mv < Number(mvm[1]) : mv > Number(mvm[1])) return false; }
    return ['card', 'permanent'].includes(word) || t.includes(word.replace(/s$/, ''));
  };
  if (/in your graveyard/.test(s)) return (player.deck?.graveyard || []).filter(typeOk).length;
  if (/in your hand/.test(s)) return (player.deck?.hand || []).filter(typeOk).length;
  if (/on the battlefield/.test(s)) return (game.players || []).flatMap(p => p.deck?.battlefield || []).filter(typeOk).length;
  return (player.deck?.battlefield || []).filter(typeOk).length;
}

/** Total generic change to a spell's cost from its own text and from permanents (and eminence). */
export function costChanges(game, player, def, card) {
  const notes = [];
  let delta = 0;
  const own = strip(def?.oracleText);
  let m;
  if ((m = own.match(/This spell costs \{(\d+)\} less to cast for each ([^.]+)\./i))) {
    const n = Number(m[1]) * countPhrase(game, player, m[2]);
    if (n) { delta -= n; notes.push(`${n} less (${m[2]})`); }
  }
  if ((m = own.match(/This spell costs \{(\d+)\} less to cast if you control (?:an?|two or more) ([^.]+?)\./i))) {
    if (countPhrase(game, player, `${m[2]} you control`) > 0) { delta -= Number(m[1]); notes.push(`${m[1]} less`); }
  }
  // b140B: "It also costs {1} less to cast if you control an enchantment." (Geistlight Snare): a second, separate reduction.
  if ((m = own.match(/\bIt also costs \{(\d+)\} less to cast if you control (?:an?|two or more) ([^.]+?)\./i))) {
    if (countPhrase(game, player, `${m[2]} you control`) > 0) { delta -= Number(m[1]); notes.push(`${m[1]} less`); }
  }
  { const n = costLessB203B(game, player, def); if (n) { delta -= n; notes.push(`${n} less (metalcraft)`); } }   // b203B: Stoic Rebuttal
  { const n = costMoreB203B(card); if (n) { delta += n; notes.push(`${n} more (Soul Partition)`); } }   // b203B
  { const n = costLessB138B(game, player, def); if (n) { delta -= n; notes.push(`${n} less (devotion)`); } }   // b138B: Drag to the Underworld "costs {X} less, where X is your devotion to black"
  { const n = costLessB154B(game, player, def); if (n) { delta -= n; notes.push(`${n} less (total power)`); } }   // b154B: Volcanic Salvo "costs {X} less, where X is the total power of creatures you control"
  { const n = costLessB147C(game, player, def); if (n) { delta -= n; notes.push(`${n} less (differently named lands)`); } }   // b147C: Cloak and Phaser
  { const n = costLessIfB117C(game, player, card, def); if (n) { delta -= n; notes.push(`${n} less`); } }   // b117C: "This spell costs {2} less to cast if there are four or more card types among cards in your graveyard" (Delirium)
  { const n = costLessB199B(game, player, def); if (n) { delta -= n; notes.push(`${n} less (attacked)`); } }   // b199B: Own the Day
  { const n = costLessB189A(player, def); if (n) { delta -= n; notes.push(`${n} less`); } }   // b115X: b189A: The End
  { const n = costLessB205A(game, player, def); if (n) { delta -= n; notes.push(`${n} less`); } }   // b205A: Oskar
  { const n = costLessB198B(game, def); if (n) { delta -= n; notes.push(`${n} less (Cheering Fanatic)`); } }   // b198B
  { const n = costLessB123C(game, player, card, def); if (n) { delta -= n; notes.push(`${n} less`); } }   // b123C: Raid / Morbid "This spell costs {N} less to cast if you attacked this turn / a creature died this turn"
  { const n = costLessB182A(game, player, def); if (n) { delta -= n; notes.push(`${n} less`); } }   // b182A: Will, Scion of Peace (white and/or blue spells this turn)
  { const n = costLessB187A(game, player, def); if (n) { delta -= n; notes.push(`${n} less (attacked)`); } }   // b187A: Swat Away
  { const n = costLessB171B(game, player, card, def); if (n) { delta -= n; notes.push(`${n} less`); } }   // b171B: Corrupted — costs {2} less if an opponent has three or more poison counters (Distorted Curiosity)
  { const n = costMoreB123C(game, player, def); if (n) { delta += n; notes.push(`${n} more (chosen name)`); } }   // b123C: Curse of Silence
  { const n = nextLessB135C(player, def); if (n) { delta -= n; notes.push(`${n} less (next spell this turn)`); } }   // b135C: "The next instant or sorcery spell you cast this turn costs {N} less" (Kaza)
  { const n = lessAllB142A(player, def); if (n) { delta -= n; notes.push(`${n} less (this turn)`); } }   // b142A: "Instant and sorcery spells you cast this turn cost {1} less to cast" (Spellbinding Soprano)
  { const n = nextSpellLessB119A(player); if (n) { delta -= n; notes.push(`${n} less (next spell this turn)`); } }   // b119A: "The next spell you cast this turn costs {1} less to cast" (Hardened Berserker)
  if ((m = own.match(/(?:^|\n)\s*Affinity for (\w+)/i))) {
    const n = countPhrase(game, player, `${m[1]} you control`);
    if (n) { delta -= n; notes.push(`affinity −${n}`); }
  }
  { const n = affinityGrantB160A(game, player, def); if (n) { delta -= n; notes.push(`affinity −${n}`); } }   // b160A: Don & Raph "the next noncreature spell … has affinity for artifacts"
  if (/(?:^|\n)\s*Undaunted\b/i.test(own) || undauntedGrantsB159B(player, def, opponentsOf(game, player.playerId).length)) {   // b159B: Võx "the next artifact creature spell … has undaunted"
    const n = opponentsOf(game, player.playerId).length;
    if (n) { delta -= n; notes.push(`undaunted −${n}`); }
  }
  const sources = [];
  for (const p of game.players || []) {
    if (p.eliminated) continue;
    for (const c of p.deck?.battlefield || []) sources.push({ p, c, zone: 'battlefield' });
    for (const c of p.deck?.commandZone || []) sources.push({ p, c, zone: 'command' });
    for (const e of p.emblems || []) sources.push({ p, c: { instanceId: e.id, emblemText: String(e.text || '') }, zone: 'emblem' });   // b155B: emblem "Artifact spells you cast cost {1} less to cast." (Saheeli, Filigree Master)
  }
  for (const { p, c, zone } of sources) {
    if (card && c.instanceId === card.instanceId) continue;
    const text = zone === 'emblem' ? c.emblemText : strip(defOf(game, c)?.oracleText);
    const srcName = zone === 'emblem' ? 'Emblem' : defOf(game, c)?.name;   // b155B
    for (let line of text.split('\n')) {
      const eminence = /^\s*Eminence\b/i.test(line);
      if (zone === 'command' && !eminence) continue;
      let r;
      if (c.entry || /chosen name|of the chosen/.test(line)) { const n = costEntry(player, def, p, line); if (n !== null) { if (n) { delta += n; notes.push(`${srcName}: ${Math.abs(n)} ${n > 0 ? 'more' : 'less'}`); } continue; } }   // choices made as it entered (entry.js)
      if (/^\s*Max speed\s*[—-]/i.test(line)) { if (Number(p.speed || 0) < 4) continue; line = line.replace(/^\s*Max speed\s*[—-]\s*/i, ''); }   // b122C: "Max speed — Spells you cast cost {1} less to cast." (Racers' Scoreboard) only at max speed
      if ((r = line.match(/^\s*Spells your opponents cast from graveyards or from exile cost \{(\d+)\} more to cast\.?\s*$/i))) {   // b211B: Aven Interrupter
        if (p.playerId !== player.playerId && (card?.zone === 'graveyard' || card?.zone === 'exile')) { delta += Number(r[1]); notes.push(`${srcName}: ${r[1]} more`); }
        continue;
      }
      if ((r = line.match(/^\s*Spells you cast but don'?t own cost \{(\d+)\} less to cast\.?\s*$/i))) {   // b154B: Gonti, Canny Acquisitor
        if (p.playerId === player.playerId && card && card.ownerId && card.ownerId !== player.playerId) { delta -= Number(r[1]); notes.push(`${srcName}: ${r[1]} less (not yours)`); }
        continue;
      }
      if ((r = line.match(/(other )?([^.,]*?)spells you cast cost \{(\d+)\} less to cast/i)) && p.playerId === player.playerId) {
        if (r[1] && card && c.definitionId === card.definitionId) continue;
        if (/^\s*During your turn, /i.test(line) && game.activePlayerId !== player.playerId) continue;   // b192C: Temur Battlecrier
        const n = Number(r[3]) * lessForEachB192C(game, player, c, def, line);   // b192C: "… less to cast for each …" (the count was dropped: Animar, Hamza, Mizzix, Heliod)
        if (n && spellMatches(def, r[2].replace(/^.*\b(?:other)\s+/i, ''))) { delta -= n; notes.push(`${srcName}: ${n} less`); }
      } else if ((r = line.match(/([^.,]*?)spells (your opponents cast |you cast )?cost \{(\d+)\} more to cast/i))) {
        const who = r[2] || '';
        if (/opponents/i.test(who) && p.playerId === player.playerId) continue;
        if (/you cast/i.test(who) && p.playerId !== player.playerId) continue;
        if (spellMatches(def, r[1])) { delta += Number(r[3]); notes.push(`${srcName}: ${r[3]} more`); }
      }
    }
  }
  return { delta, notes };
}

/** Untapped creatures a convoke spell may tap, as flexible mana sources paid last. */
export function convokeSources(game, player, card) {
  return (player.deck?.battlefield || [])
    .filter(c => !c.tapped && c.instanceId !== card?.instanceId && /Creature/i.test(defOf(game, c)?.typeLine || ''))
    .map(c => {
      const colors = defOf(game, c)?.colors || [];
      return { instanceId: c.instanceId, options: colors.length ? [...colors] : ['C'], zone: 'battlefield', convoke: true };
    });
}

export function hasConvoke(def) { return /(?:^|\n)\s*Convoke\b/i.test(strip(def?.oracleText)); }
/** Improvise: untapped artifacts may be tapped to pay generic mana, paid last. */
/** "The next [noncreature] spell you cast this turn has improvise/cascade" (Archway of Innovation, Dark Apostle). */
export function nextSpellHas(player, def, keyword) {
  return (player?.temporaryPermissions || []).some(x => x?.kind === 'next-spell-keyword' && x.keyword === keyword && !(x.noncreature && /\bCreature\b/.test(def?.typeLine || '')));
}
export function hasImprovise(def) { return /(?:^|\n)\s*Improvise\b/i.test(strip(def?.oracleText)); }
export function improviseSources(game, player, card) {
  return (player.deck?.battlefield || [])
    .filter(c => !c.tapped && c.instanceId !== card?.instanceId && /\bArtifact\b/i.test(defOf(game, c)?.typeLine || ''))
    .map(c => ({ instanceId: c.instanceId, options: ['C'], zone: 'battlefield', convoke: true, improvise: true }));
}
export function hasDelve(def) { return /(?:^|\n)\s*Delve\b/i.test(strip(def?.oracleText)); }

/** Graveyard cards a delve spell could exile (not itself). */
export function delveCards(player, card) {
  return (player.deck?.graveyard || []).filter(c => c.instanceId !== card?.instanceId);
}

// ---------------------------------------------------------------------------------------------
// The ways to cast

const MODE_LABEL = {
  normal: 'Cast', flashback: 'Flashback', escape: 'Escape', evoke: 'Evoke', dash: 'Dash', blitz: 'Blitz', overload: 'Overload', cleave: 'Cleave',
  'jump-start': 'Jump-start', mayhem: 'Mayhem', harmonize: 'Harmonize', retrace: 'Retrace', 'b190B-beam': 'Beam me up (return a creature you control)', 'b185C-two': 'Cast from the graveyard (discard two cards)', 'commander-free': 'Cast free (you control a commander)', 'free-hand': 'Cast without paying its mana cost (this turn)', 'free-condition': 'Cast without paying its mana cost (condition met)', 'free-exile': 'Cast without paying its mana cost', 'force-exile': 'Exile a blue card instead of paying', morph: 'Cast face down (morph)', megamorph: 'Cast face down (megamorph)', disguise: 'Cast face down (disguise)', foretell: 'Cast foretold', adventure: 'Cast from adventure', plot: 'Cast plotted (free)', emerge: 'Emerge (sacrifice a creature)', spectacle: 'Spectacle', disturb: 'Disturb (back face)', prototype: 'Prototype', surge: 'Surge', awaken: 'Awaken', bestow: 'Bestow (as an Aura)', mutate: 'Mutate', converted: 'More Than Meets the Eye (converted)'
};

/** Does this player control a commander on the battlefield? (Fierce Guardianship, Deadly Rollick …) */
export function controlsACommander(game, player) {
  const ids = new Set((game.players || []).flatMap(p => (p.commanders || []).map(c => c.cardId)));
  return (player.deck?.battlefield || []).some(c => ids.has(c.definitionId) && !c.token);
}

/**
 * "As an additional cost to cast this spell, …": { kind: 'sacrifice', filter, label } | { kind: 'discard' } |
 * { kind: 'life-x' }, or null.
 */
/** Monstrous Emergence / Close Encounter: the creatures you control, and the creature cards you may reveal (hand) or choose (warped, in exile). */
export function choosePowerRows(game, player, card, extra) {
  const isCreature = c => /\bCreature\b/.test(defOf(game, c)?.typeLine || '');
  const mine = (player.deck.battlefield || []).filter(isCreature).map(c => ({ card: c, zone: 'battlefield' }));
  const other = extra?.warped ? (player.deck.exile || []).filter(c => c.warped && isCreature(c)).map(c => ({ card: c, zone: 'exile' }))
    : (player.deck.hand || []).filter(c => c.instanceId !== card?.instanceId && isCreature(c)).map(c => ({ card: c, zone: 'hand' }));
  return [...mine, ...other];
}
export function additionalCost(def) {
  const text = strip(def?.oracleText || '');
  let m;
  if ((m = text.match(/As an additional cost to cast this spell, sacrifice (?:a|an) ([a-z ]+?)(?: or (?:a|an)? ?([a-z ]+?))?\./i)))
    return { kind: 'sacrifice', filters: [m[1], m[2]].filter(Boolean).map(x => x.trim().toLowerCase()), label: `Sacrifice a ${[m[1], m[2]].filter(Boolean).join(' or ')}` };
  if (/As an additional cost to cast this spell, sacrifice all creatures you control\./i.test(text)) return { kind: 'sacrifice-all', label: 'Sacrifice all creatures you control' };   // b187C: Soulblast
  if (/As an additional cost to cast this spell, sacrifice any number of creatures\./i.test(text)) return { kind: 'sacrifice-any', label: 'Sacrifice any number of creatures' };   // b210A: Vicious Betrayal
  if (/As an additional cost to cast this spell, you may sacrifice any number of Spirits\./i.test(text)) return { kind: 'sacrifice-any', subtype: 'Spirit', label: 'Sacrifice any number of Spirits' };   // b215B: Devouring Greed
  if (/As an additional cost to cast this spell, exile an instant or sorcery card from your graveyard\./i.test(text) && def?.name === 'Draconic Intervention') return { kind: 'exile-gy-b215B', label: 'Exile an instant or sorcery card from your graveyard' };   // b215B
  if (/As an additional cost to cast this spell, tap an untapped creature you control\./i.test(text)) return { kind: 'tap-creature', label: 'Tap an untapped creature you control' };   // b217A: Swallow Whole
  if (/As an additional cost to cast this spell, discard a card\./i.test(text)) return { kind: 'discard', label: 'Discard a card' };
  if (/As an additional cost to cast this spell, discard X cards(?: at random)?\./i.test(text)) return { kind: 'discard-x', random: /at random\./i.test(text.match(/As an additional cost to cast this spell, discard X cards[^.]*\./i)?.[0] || ''), label: /at random\./i.test(text.match(/As an additional cost to cast this spell, discard X cards[^.]*\./i)?.[0] || '') ? 'Discard X cards at random' : 'Discard X cards' };   // b117B: "at random" (Devastating Dreams)   // Restless Dreams, Nostalgic Dreams: X is the number discarded (build 111)
  // Monstrous Emergence, Close Encounter: choose a creature you control or reveal a creature card from your hand (or a warped one in exile); its power is used by the spell.
  if (/As an additional cost to cast this spell, reveal a creature card from your hand\./i.test(text)) return { kind: 'reveal-creature', label: 'Reveal a creature card from your hand' };   // b191B: Living Destiny
  if (/As an additional cost to cast this spell, reveal a colorless creature card from your hand\./i.test(text)) return { kind: 'reveal-creature', colorless: true, label: 'Reveal a colorless creature card from your hand' };   // b193A: Calamity of the Titans
  if ((m = text.match(/As an additional cost to cast this spell, choose a creature you control or (reveal a creature card from your hand|a warped creature card you own in exile)\./i)))
    return { kind: 'choose-power', warped: /warped/i.test(m[1]), label: /warped/i.test(m[1]) ? 'Choose a creature you control or a warped creature card you own in exile' : 'Choose a creature you control or reveal a creature card from your hand' };
  if (/As an additional cost to cast this spell, pay X life\./i.test(text)) return { kind: 'life-x', label: 'Pay X life' };
  return null;
}

/** Ways this card could be cast from its current zone (before checking mana and timing). */
export function castModes(game, player, card, def, base = null) {
  base = base || game.cardDefinitions?.[card.realDefinitionId || card.definitionId];
  const text = def?.oracleText || '';
  const zone = card.zone;
  const modes = [];
  // b182B: a legendary instant or sorcery can be cast only while you control a legendary creature or planeswalker (CR 205.4e).
  if (/\bLegendary\b[^\u2014]*\b(?:Instant|Sorcery)\b/.test(def?.typeLine || '') && !(player.deck.battlefield || []).some(c => { const t = String(defOf(game, c)?.typeLine || '').split('\u2014')[0]; return /\bLegendary\b/.test(t) && /\b(?:Creature|Planeswalker)\b/.test(t); })) return modes;
  const graveyardPermission = (player.temporaryPermissions || []).some(x => x?.kind === 'cast-from-zone' && x?.zone === 'graveyard' && (!x.subtype || new RegExp(`\\b${x.subtype}\\b`).test(String(def?.typeLine || '').split('—')[1] || '')));   // b153B: "Zombie spells" only
  if (zone === 'hand' || (zone === 'command' && !card.companion) || (zone === 'graveyard' && graveyardPermission)) {   // a companion is put into hand first
    if (def?.manaCost || isLand(def)) modes.push({ id: 'normal', cost: def.manaCost || '' });
  }
  if (zone === 'hand') {
    // More Than Meets the Eye {cost}: cast it converted (its back face).
    const mtmte = keywordCost(base?.cardFaces?.[0]?.oracleText || base?.oracleText || text, 'More Than Meets the Eye');
    if (mtmte && (base?.cardFaces || []).length > 1) modes.push({ id: 'converted', cost: mtmte, backFace: 1 });
    // Mutate {cost}: cast it onto a non-Human creature you own (ops.js asks which, and over or under).
    const mutate = keywordCost(text, 'Mutate');
    if (mutate && (player.deck.battlefield || []).some(c => c.ownerId === player.playerId && /\bCreature\b/.test(defOf(game, c)?.typeLine || '') && !/\bHuman\b/.test(defOf(game, c)?.typeLine || ''))) modes.push({ id: 'mutate', cost: mutate });
    // Bestow {cost}: cast it as an Aura that enchants a creature.
    const bestow = keywordCost(text, 'Bestow');
    if (bestow) modes.push({ id: 'bestow', cost: bestow });
    // Prototype {cost} — P/T: a smaller version (ops.js / overlay.js).
    const proto = String(text).replace(/\([^()]*\)/g, '').match(/(?:^|\n)\s*Prototype ((?:\{[^}]+\})+)\s*[—-]\s*(\d+)\/(\d+)/i);
    if (proto) modes.push({ id: 'prototype', cost: proto[1], prototype: { cost: proto[1], power: proto[2], toughness: proto[3] } });
    for (const am of altModesB126C(game, player, card, def, text)) modes.push(am);   // b126C: Prowl, Freerunning, Impending
    for (const id of ['evoke', 'dash', 'blitz', 'overload', 'cleave']) {
      const cost = keywordCost(text, id);
      if (cost) modes.push({ id, cost });
    }
    // Face-down casting uses the whole card's text (a morph card's front face).
    for (const id of ['megamorph', 'morph', 'disguise']) {
      const up = keywordCost(base?.oracleText || text, id);
      if (up) { modes.push({ id, cost: '{3}', faceDown: id === 'megamorph' ? 'morph' : id, turnUpCost: up, megamorph: id === 'megamorph' }); break; }
    }
  }
  for (const bm of castModesB204B(game, player, card, def, text, keywordCost)) modes.push(bm);   // b204B: Silver Scrutiny, web-slinging
  // b185A: Rout, Harbinger of the Tides: "You may cast this spell as though it had flash if you pay {2} more to cast it."
  { const fp = (zone === 'hand' || zone === 'command') && def?.manaCost && String(text).match(/(?:^|\n)\s*You may cast this spell as though it had flash if you pay ((?:\{[^}]+\})+) more to cast it\b/i);
    if (fp) modes.push({ id: 'flash-paid', cost: def.manaCost + fp[1], flash: true, altLabel: `Pay ${fp[1]} more and cast it as though it had flash` }); }
  if ((zone === 'hand' || zone === 'command') && /If you control a commander, you may cast this spell without paying its mana cost/i.test(text) && controlsACommander(game, player))
    modes.push({ id: 'commander-free', cost: '' });
  // b137C: "Until end of turn, you may cast spells from your hand without paying their mana costs." (Chandra, Flame's Catalyst)
  if (zone === 'hand' && !isLand(def) && def?.manaCost && (player.temporaryPermissions || []).some(x => x?.kind === 'free-cast-hand'))
    modes.push({ id: 'free-hand', cost: '' });
  // b137A: Massacre: "If an opponent controls a Plains and you control a Swamp, you may cast this spell without paying its mana cost."
  { const fm = (zone === 'hand' || zone === 'command') && String(text || '').match(/(?:^|\n)\s*If an opponent controls an? (Plains|Island|Swamp|Mountain|Forest)(?: and you control an? (Plains|Island|Swamp|Mountain|Forest))?, you may cast this spell without paying its mana cost\./i);
    const holds = (p, ty) => (p.deck?.battlefield || []).some(c => new RegExp(`\\b${ty}\\b`, 'i').test(String(defOf(game, c)?.typeLine || '').split('—').slice(1).join(' ')));
    if (fm && (game.players || []).some(p => p.playerId !== player.playerId && !p.eliminated && holds(p, fm[1])) && (!fm[2] || holds(player, fm[2]))) modes.push({ id: 'free-condition', cost: '' }); }
  // b141B: Patrician's Scorn: "If you've cast another white spell this turn, you may cast this spell without paying its mana cost." (this spell is not yet in the list, so any white spell there is "another")
  { const fm = (zone === 'hand' || zone === 'command') && String(text || '').match(/(?:^|\n)\s*If you'?ve cast another (white|blue|black|red|green) spell this turn, you may cast this spell without paying its mana cost\./i);
    const col = fm && { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[fm[1].toLowerCase()];
    if (fm && (player.counters?.castThisTurn || []).some(x => (x.colors || []).includes(col))) modes.push({ id: 'free-condition', cost: '' }); }
  // b183C: Once Upon a Time: free if it's the first spell you've cast this game.
  if ((zone === 'hand' || zone === 'command') && /(?:^|\n)\s*If this spell is the first spell you['\u2019]?ve cast this game, you may cast it without paying its mana cost\./i.test(String(text || '')) && !(player.castNamesGame || []).length) modes.push({ id: 'free-condition', cost: '' });
  // Force of Will ("pay 1 life and exile a blue card"), Force of Negation ("if it's not your turn").
  const forceCost = text.match(/(If it'?s not your turn, )?You may (?:pay (\d+) life and )?exile an? (white|blue|black|red|green) card from your hand rather than pay this spell'?s mana cost/i);
  if (zone === 'hand' && forceCost && !(forceCost[1] && game.activePlayerId === player.playerId)) {
    const color = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[forceCost[3].toLowerCase()];
    if ((player.deck.hand || []).some(c => c.instanceId !== card.instanceId && (defOf(game, c)?.colors || []).includes(color)) && Number(player.life || 0) >= Number(forceCost[2] || 0))
      modes.push({ id: 'force-exile', cost: '', exileColor: color, lifeCost: Number(forceCost[2] || 0) });
  }
  // Surge {cost}: instead of its mana cost, if you've cast another spell this turn.
  const surge = zone === 'hand' ? keywordCost(text, 'Surge') : null;
  if (surge && Number(player.counters?.spellsCastThisTurn || 0) > 0) modes.push({ id: 'surge', cost: surge });
  // Awaken N—{cost}: instead of its mana cost; it also puts N +1/+1 counters on a land you control, which becomes a 0/0
  // Elemental creature with haste (ops.js castText adds that sentence).
  const awk = zone === 'hand' && strip(text).match(/(?:^|\n)\s*Awaken (\d+)\s*[—-]\s*((?:\{[^}]+\})+)/i);
  if (awk && player.deck.battlefield.some(c => /\bLand\b/.test(defOf(game, c)?.typeLine || ''))) modes.push({ id: 'awaken', cost: awk[2], awaken: Number(awk[1]) });
  // Spectacle {cost}: instead of its mana cost, if an opponent lost life this turn.
  const spectacle = zone === 'hand' ? keywordCost(text, 'Spectacle') : null;
  if (spectacle && game.players.some(p => p.playerId !== player.playerId && game.lostLifeTurn?.[p.playerId] === game.turnNumber)) modes.push({ id: 'spectacle', cost: spectacle });
  // Emerge {cost}: cast it by sacrificing a creature and paying the emerge cost reduced by that creature's mana value.
  const emerge = zone === 'hand' ? keywordCost(text, 'Emerge') : null;
  if (emerge) {
    const mvs = (player.deck.battlefield || []).filter(c => /\bCreature\b/i.test(defOf(game, c)?.typeLine || '')).map(c => Number(defOf(game, c)?.manaValue ?? defOf(game, c)?.cmc ?? 0));
    if (mvs.length) modes.push({ id: 'emerge', cost: adjustGeneric(emerge, -Math.max(...mvs)), emerge });
  }
  // "If you control a Swamp, you may pay 4 life rather than pay this spell's mana cost." (Snuff Out), "If an opponent cast
  // three or more spells this turn, you may pay {0} …" (Mindbreak Trap), "You may pay {B} rather than pay this spell's
  // mana cost if there are thirteen or more creatures on the battlefield." (Blasphemous Edict), "You may sacrifice a
  // nontoken white creature rather than pay …" (Flare of Fortitude).
  if (zone === 'hand') {
    for (const alt of text.matchAll(/(?:^|\n|\.\s+)(?:If ([^,.]+), )?you may (pay ((?:\{[^}]+\})+)|pay (\d+) life|sacrifice an? ([a-z ]+?)) rather than pay this spell'?s mana cost(?: if ([^.]+))?\./gi)) {
      const cond = alt[1] || alt[6];
      if (cond && (trapB217C(game, player.playerId, cond) ?? checkCondition(game, player.playerId, cond, { sourceId: card.instanceId })) !== true) continue;   // b217C
      if (alt[4] && Number(player.life || 0) < Number(alt[4])) continue;
      if (alt[5]) {
        const words = alt[5].toLowerCase().split(/\s+/);
        const fits = c => { const d = defOf(game, c), t = String(d?.typeLine || '').toLowerCase(); return words.every(w => w === 'nontoken' ? !c.token : w === 'token' ? !!c.token : /^(white|blue|black|red|green)$/.test(w) ? (d?.colors || []).includes({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[w]) : w === 'permanent' || t.includes(w)); };
        if (!(player.deck.battlefield || []).some(fits)) continue;
        modes.push({ id: 'alt-cost', cost: '', altSacrifice: alt[5].toLowerCase(), altLabel: `Sacrifice a ${alt[5]} instead of paying` });
        continue;
      }
      modes.push({ id: 'alt-cost', cost: alt[3] || '', altLife: alt[4] ? Number(alt[4]) : 0, altLabel: alt[4] ? `Pay ${alt[4]} life instead` : `Pay ${alt[3]} instead` });
    }
  }
  if (zone === 'hand') for (const spec of altPaySpecs(text)) if (altPayAvailable(game, player, card, spec)) modes.push({ id: 'alt-cost', cost: '', altPay: spec, altLabel: spec.label });
  if (zone === 'graveyard' && card.graveyardCastPermission?.turn === game.turnNumber && card.graveyardCastPermission.playerId === player.playerId && !isLand(def))
    modes.push({ id: card.graveyardCastPermission.free ? 'free-exile' : 'normal', cost: card.graveyardCastPermission.free ? '' : (def?.manaCost || '') });
  // b154C: "You may cast this card from your graveyard." (Their Number Is Legion): from its owner's graveyard, for its mana cost.
  if (zone === 'graveyard' && card.ownerId === player.playerId && /(?:^|\n)\s*You may cast this card from your graveyard\.?\s*(?:\n|$)/i.test(strip(text)) && /Instant|Sorcery/i.test(def?.typeLine || '') && def?.manaCost && !modes.some(x => x.id === 'normal')) modes.push({ id: 'normal', cost: def.manaCost });   // instants and sorceries only: Skaab Ruinator / Hogaak (creatures with extra casting rules) stay as they were
  // b122C: "Max speed — You may cast this card from your graveyard." (Lightwheel Enhancements): at speed 4, for its mana cost.
  if (zone === 'graveyard' && Number(player.speed || 0) >= 4 && card.ownerId === player.playerId && /(?:^|\n)\s*Max speed\s*[—-]\s*You may cast this card from your graveyard\.?\s*(?:\n|$)/i.test(strip(text)) && !isLand(def) && def?.manaCost) modes.push({ id: 'normal', cost: def.manaCost });
  if (zone === 'graveyard') {
    // Snapcaster Mage: flashback until end of turn, for its mana cost.
    if (card.grantedFlashback?.turn === game.turnNumber && card.grantedFlashback.playerId === player.playerId && def?.manaCost && !keywordCost(text, 'Flashback')) modes.push({ id: 'flashback', cost: card.grantedFlashback.cost || def.manaCost, exileAfter: true });   // b158A: Archmage's Newt, flashback {0} when saddled
    const fb = keywordCost(text, 'Flashback');
    if (fb) modes.push({ id: 'flashback', cost: flashbackReductionB207C(game, player, text) ? adjustGeneric(fb, -flashbackReductionB207C(game, player, text)) : fb /* b207C: Visions of Dread */, exileAfter: true, altLife: flashbackLifeB191A(text) });   // b191A: "Pay N life" was not paid
    { const cf = !fb && corruptedFlashbackB187A(game, player, def); if (cf) modes.push({ id: 'flashback', cost: cf, exileAfter: true }); }   // b187A: Viral Spawning
    { const gm = graveyardModeB207A(game, player, card, def); if (gm) modes.push(gm); }   // b207A: Glimpse the Cosmos
    // b207A: Cabal Therapy's "Flashback—Sacrifice a creature." (ops.js asks which)
    if (/(?:^|\n)Flashback—Sacrifice a creature\.(?:\s*\(|\s*(?:\n|$))/i.test(text) && (player.deck?.battlefield || []).some(c => !c.phasedOut && /\bCreature\b/.test(defOf(game, c)?.typeLine || ''))) modes.push({ id: 'flashback', cost: '', exileAfter: true, sacCreatureB207A: true });
    const hz = keywordCost(text, 'Harmonize');   // build 112: cast from the graveyard; a tapped creature's power pays part (ops.js)
    if (hz) modes.push({ id: 'harmonize', cost: hz, exileAfter: true });
    else if (card.harmonizeB206A === game.turnNumber && /\b(?:Instant|Sorcery)\b/.test(def?.typeLine || '') && def?.manaCost) modes.push({ id: 'harmonize', cost: def.manaCost, exileAfter: true });   // b206A: Songcrafter Mage
    const js = keywordCost(text, 'Jump-start') !== null || /(?:^|\n)\s*Jump-start\b/i.test(strip(text));
    if (js && def?.manaCost) modes.push({ id: 'jump-start', cost: def.manaCost, exileAfter: true, discard: 1 });
    if (def?.manaCost && /(?:^|\n)\s*You may cast this card from your graveyard by discarding two cards in addition to paying its other costs\./i.test(strip(text))) modes.push({ id: 'b185C-two', cost: def.manaCost, discardTwo: true });   // b185C: Rona
    { const bm = beamCostB190B(text); if (bm) modes.push({ id: 'b190B-beam', cost: bm, exileAfter: true, returnCreature: true }); }   // b190B: Beam me up
    if ((/(?:^|\n)\s*Retrace\b/i.test(strip(text)) || emblemRetraceB203B(game, player, def)) && def?.manaCost) modes.push({ id: 'retrace', cost: def.manaCost, discardLand: true });
    // Disturb {cost}: cast the back face from the graveyard; it is exiled if it would go to a graveyard later.
    const disturb = keywordCost(base?.cardFaces?.[0]?.oracleText || base?.oracleText || text, 'Disturb');
    if (disturb && (base?.cardFaces || []).length > 1) modes.push({ id: 'disturb', cost: disturb, backFace: 1 });
    // b117B: Mayhem {cost}: cast from the graveyard for the mayhem cost if you discarded it this turn (it goes to the graveyard again as usual).
    const mayhem = keywordCost(text, 'Mayhem');
    if (mayhem && game.turnTally?.turn === game.turnNumber && (game.turnTally.discardedIds || []).includes(card.instanceId) && card.ownerId === player.playerId) modes.push({ id: 'mayhem', cost: mayhem });
    const esc = escapeCost(text) || escapeB205A(game, player, card) || escapeB215A(game, card, def);   // b215A: Confession Dial   // b205A: The Grim Captain's Locker
    if (esc && delveCards(player, card).length >= esc.exile) modes.push({ id: 'escape', cost: esc.cost, escapeExile: esc.exile, exileAfter: /Instant|Sorcery/i.test(def?.typeLine || '') });
  }
  { const m215 = zone === 'hand' && revealHandModeB215A(game, player, card, def); if (m215) modes.push(m215); }   // b215A: Land Grant
  // Impulse draw: "You may play that card this turn." (and "… without paying its mana cost").
  const permit = zone === 'exile' ? exilePlayPermission(game, player, card) : null;
  // "… and mana of any type can be spent to cast that spell" (Hostage Taker, Gonti, Daxos): coloured symbols are paid as generic.
  if (permit?.lifeMvB213C && !isLand(def)) { const life = Number(def?.manaValue ?? def?.cmc ?? 0); if (Number(player.life || 0) >= life) modes.push({ id: 'normal', cost: '', lifeCost: life, payLifeB213C: life }); }   // b213C: Inside Information: life instead of mana
  else if (permit && !(permit.castOnly && isLand(def)) && (def?.manaCost || isLand(def) || permit.free)) modes.push({ id: permit.free ? 'free-exile' : 'normal', cost: permit.free ? '' : permit.altCost != null ? permit.altCost : permit.anyMana ? anyTypeCost(def.manaCost || '') : (def.manaCost || '') });   // b123B: altCost (airbend: {2} rather than the mana cost)
  // Prepared: the copy of a prepared creature's spell (prepare.js), cast for its own cost.
  if (zone === 'exile' && card.preparedOf && card.controllerId === player.playerId && def?.manaCost !== undefined) modes.push({ id: 'normal', cost: def.manaCost || '' });
  // b188B: Khan, Vengeful Heart: "You may cast this card from exile."
  if (zone === 'exile' && card.ownerId === player.playerId && def?.manaCost && /(?:^|\n)\s*You may cast this card from exile\.\s*(?:\n|$)/i.test(strip(text)) && !modes.some(x => x.id === 'normal')) modes.push({ id: 'normal', cost: def.manaCost });
  if (zone === 'exile' && card.ownerId === player.playerId) {
    if (card.foretold && card.foretoldTurn !== game.turnNumber) {
      const cost = card.foretellCost != null ? card.foretellCost : keywordCost(base?.oracleText || text, 'Foretell');   // b155A: Ethereal Valkyrie sets its own foretell cost
      if (cost || card.foretellCost === '') modes.push({ id: 'foretell', cost });
    }
    if (card.onAdventure && !/Adventure/i.test(def?.typeLine || '')) modes.push({ id: 'adventure', cost: def?.manaCost || '' });
    // Plot: cast it on a later turn without paying its mana cost, only as a sorcery.
    if (card.plotted && card.plottedTurn !== game.turnNumber) modes.push({ id: 'plot', cost: '', sorceryOnly: true });
  }
  if (anyColorB212C(game, player, def)) modes.forEach(m => { if (m.cost) m.cost = anyTypeCost(m.cost); });   // b212C: Oath of Nissa
  return flashModesB195B(game, player, def, modes).map(mode => ({ ...mode, label: mode.altLabel || MODE_LABEL[mode.id] || mode.id }));   // b195B: Savage Summoning
}

/** Idea anymanacast (Phase 14): a cost payable with mana of any type. {R} and {C} become {1}, {2/R} becomes {2}, {R/G} becomes {1};
 *  {X}, snow and Phyrexian symbols (which can still be paid with life) stay as printed. */
export function anyTypeCost(cost) {
  return String(cost || '').replace(/\{([WUBRGC])\}/g, '{1}').replace(/\{2\/[WUBRG]\}/g, '{2}').replace(/\{[WUBRG]\/[WUBRG]\}/g, '{1}');
}

/** Kicker / multikicker / buyback costs printed on a spell. */
export function extraCosts(def) {
  const text = def?.oracleText || '';
  const kickers = strip(text).match(/(?:^|\n)\s*Kicker ((?:\{[^}]+\})+) and\/or ((?:\{[^}]+\})+)/i);
  return {
    kicker: kickers ? kickers[1] : keywordCost(text, 'Kicker'), kicker2: kickers ? kickers[2] : null,
    multikicker: keywordCost(text, 'Multikicker') || anyTimesCostB201A(text),   // b201A: Taste of Paradise
    buyback: keywordCost(text, 'Buyback'),
    // Build 49: Entwine / Escalate (modal spells), Replicate (copies), Offspring and Squad (token copies as it enters),
    // Casualty N and Bargain (optional sacrifices as you cast it).
    entwine: keywordCost(text, 'Entwine'),
    escalate: keywordCost(text, 'Escalate'),
    replicate: keywordCost(text, 'Replicate'),
    offspring: keywordCost(text, 'Offspring'),
    squad: keywordCost(text, 'Squad'),
    casualty: (strip(text).match(/(?:^|\n)\s*Casualty (\d+|X)\b/i) || [])[1] || null,
    bargain: /(?:^|\n)\s*Bargain\b/i.test(strip(text)) || optionalArtifactB198B(strip(text)), bargainArtifact: optionalArtifactB198B(strip(text)),   // b198B: Voltage Surge
    conspire: /(?:^|\n)\s*Conspire\b/i.test(strip(text)),
    teamwork: (strip(text).match(/(?:^|\n)\s*Teamwork (\d+)\b/i) || [])[1] || null   // b176A
  };
}

/** The full cost for one way to cast, with tax and cost changes; also the convoke sources to count. */
export function modeCost(game, player, card, def, mode, { tax = 0, extra = '' } = {}) {
  let cost = (mode.cost || '') + (extra || '');
  if (mode.faceDown) cost = mode.cost; // face-down spells have no other costs printed on them
  const changes = mode.faceDown ? { delta: 0, notes: [] } : costChanges(game, player, def, card);
  cost = adjustGeneric(cost, tax + changes.delta);
  if (!mode.faceDown) cost = colorLessB195B(game, player, def, cost);   // b195B: Even the Score
  if (!mode.faceDown) cost = colorLessB204B(game, player, def, cost);   // b204B: Ertai's Scorn
  else { const n = faceDownLessB204B(player); if (n) cost = adjustGeneric(cost, -n); }   // b204B: Panoptic Projektor
  const improvise = hasImprovise(def) || nextSpellHas(player, def, 'improvise');   // Archway of Innovation
  const conv = hasConvoke(def) || exileConvokeB211B(game, player, card, def) /* b211B */ || nextSpellHas(player, def, 'convoke');   // b158B: Flockchaser Phantom "the next spell you cast this turn has convoke"
  return { cost, notes: changes.notes, convoke: mode.faceDown ? [] : [...(conv ? convokeSources(game, player, card) : []), ...(improvise ? improviseSources(game, player, card).filter(x => !(conv && convokeSources(game, player, card).some(y => y.instanceId === x.instanceId))) : [])], delve: !mode.faceDown && hasDelve(def) ? delveCards(player, card).length : 0 };
}

/** Legality of each way to cast. Delve counts as paid with the most cards the graveyard allows. */
export function castOptions(game, player, card, def, { commander = null } = {}) {
  const kind = isLand(def) ? 'land' : 'cast';
  const modes = castModes(game, player, card, def);
  const rules = game.rulesConfig || {};
  const tax = commander && rules.commanderTax !== false ? Number(commander.commanderTax || 0) : 0;
  return modes.map(mode => {
    if (kind === 'land') {
      const result = validatePlay({ game, player, definition: def, instance: card, kind, definitions: definitionsMap(game) });
      { const why = cantPlayEntry(game, player, def, 'land'); if (why) { result.legal = false; result.reasons = [why, ...(result.reasons || [])]; } }   // Null Chamber
      return { ...mode, ...result };
    }
    const priced = modeCost(game, player, card, def, mode, { tax });
    const delve = Math.min(priced.delve, genericOf(priced.cost));
    let cost = adjustGeneric(priced.cost, -delve);
    if (mode.id === 'harmonize') cost = adjustGeneric(cost, -Math.max(0, ...(player.deck?.battlefield || []).filter(c => !c.tapped && /\bCreature\b/.test(defOf(game, c)?.typeLine || '')).map(c => effectivePower(c, defOf(game, c), game))));   // the best creature to tap
    const definition = mode.faceDown ? faceDownDefinition(mode.faceDown) : mode.flash ? { ...def, keywords: [...(def.keywords || []), 'Flash'] } : def;   // b185A: flash
    const result = validatePlay({ game, player, definition, instance: card, kind, commander, definitions: definitionsMap(game), costOverride: cost, extraFlex: priced.convoke });
    if (mode.discard && !(player.deck?.hand || []).length) { result.legal = false; result.reasons = [...(result.reasons || []), 'You need a card in hand to discard.']; }
    if (mode.discardTwo && (player.deck?.hand || []).length < 2) { result.legal = false; result.reasons = [...(result.reasons || []), 'You need two cards in hand to discard.']; }   // b185C
    if (mode.returnCreature && !(player.deck?.battlefield || []).some(c => /\bCreature\b/.test(defOf(game, c)?.typeLine || ''))) { result.legal = false; result.reasons = [...(result.reasons || []), 'You need a creature you control to return to its owner\u2019s hand.']; }   // b190B
    if (mode.tappedOnly && !(player.deck?.battlefield || []).some(c => c.tapped && /\bCreature\b/.test(defOf(game, c)?.typeLine || ''))) { result.legal = false; result.reasons = [...(result.reasons || []), 'You need a tapped creature you control to return to its owner\u2019s hand.']; }   // b204B
    if (mode.discardLand && !(player.deck?.hand || []).some(c => isLand(defOf(game, c)))) { result.legal = false; result.reasons = [...(result.reasons || []), 'You need a land card in hand to discard.']; }
    if (mode.faceDown) result.reasons = result.reasons.filter(r => !/color identity/i.test(r));
    if (mode.sorceryOnly && !(game.activePlayerId === player.playerId && ['precombat-main', 'postcombat-main'].includes(game.phase) && !(game.stack || []).length)) { result.legal = false; result.reasons = ['A plotted card can be cast only as a sorcery.', ...(result.reasons || [])]; }
    // Silence, Ranger-Captain of Eos: "Your opponents can't cast (noncreature) spells this turn."
    { const why = mode.faceDown ? null : cantPlayEntry(game, player, def); if (why) { result.legal = false; result.reasons = [why, ...(result.reasons || [])]; } }   // names, types and numbers chosen as a permanent entered (entry.js)
    { const why = handLockB180A(game, player, card); if (why) { result.legal = false; result.reasons = [why, ...(result.reasons || [])]; } }   // b180A: Avatar's Wrath
    { const why = castLockB144B(game, player, def); if (why) { result.legal = false; result.reasons = [why, ...(result.reasons || [])]; } }   // b144B: Moonhold, Sphinx's Decree
    { const why = castLockB211C(game, player, def); if (why) { result.legal = false; result.reasons = [why, ...(result.reasons || [])]; } }   // b211C: Hope of Ghirapur
    { const why = mode.faceDown ? null : castLockB192A(game, def); if (why) { result.legal = false; result.reasons = [why, ...(result.reasons || [])]; } }   // b192A: Single Combat
    { const why = mode.faceDown ? null : nameLockB193B(game, player, def); if (why) { result.legal = false; result.reasons = [why, ...(result.reasons || [])]; } }   // b193B: Reflector Mage
    const lock = (game.castLocks || []).find(l => l.turn === game.turnNumber && l.playerIds.includes(player.playerId) && !(l.noncreature && /\bCreature\b/i.test(def?.typeLine || '')) && !(l.onlyInstantSorcery && !/\b(?:Instant|Sorcery)\b/i.test(def?.typeLine || '')) && !(l.onlyCreature && !/\bCreature\b/i.test(def?.typeLine || '')));   // b138B: Abeyance   // b144C: Cease-Fire (creature spells only)
    if (lock) { result.legal = false; result.reasons = [`${lock.source || 'An effect'} stops you casting ${lock.noncreature ? 'noncreature ' : lock.onlyCreature ? 'creature ' : ''}spells this turn.`, ...(result.reasons || [])]; }
    { const why = mode.faceDown ? null : castRestrictionB117C(game, player, card, def); if (why) { result.legal = false; result.reasons = [why, ...(result.reasons || [])]; } }   // b117C: Threshold "You can't cast this spell unless …"
    const extra = mode.faceDown ? null : additionalCost(def);
    if (extra?.kind === 'sacrifice' && !(player.deck?.battlefield || []).some(c => extra.filters.some(f => costTypeFitsB206A(defOf(game, c)?.typeLine, f) /* b206A */))) { result.legal = false; result.reasons = [...(result.reasons || []), `You need a ${extra.filters.join(' or ')} to sacrifice.`]; }
    if (extra?.kind === 'tap-creature' && !(player.deck.battlefield || []).some(c => !c.tapped && /\bCreature\b/.test(String(game.cardDefinitions[c.definitionId]?.typeLine || '').split('\u2014')[0]))) { result.legal = false; result.reasons = [...(result.reasons || []), 'You need an untapped creature to tap.']; }   // b217A
    if (extra?.kind === 'reveal-creature' && !(player.deck.hand || []).some(c => c.instanceId !== card.instanceId && (!extra.colorless || !(game.cardDefinitions[c.definitionId]?.colors || []).length) /* b193A */ && /\bCreature\b/.test(String(game.cardDefinitions[c.definitionId]?.typeLine || '').split('\u2014')[0]))) { result.legal = false; result.reasons = [...(result.reasons || []), 'You need a creature card in your hand to reveal.']; }   // b191B
    if (extra?.kind === 'exile-gy-b215B' && !(player.deck.graveyard || []).some(c => c.instanceId !== card.instanceId && /\b(?:Instant|Sorcery)\b/.test(defOf(game, c)?.typeLine || ''))) { result.legal = false; result.reasons = [...(result.reasons || []), 'You need an instant or sorcery card in your graveyard to exile.']; }   // b215B
    if (extra?.kind === 'choose-power' && !choosePowerRows(game, player, card, extra).length) { result.legal = false; result.reasons = [...(result.reasons || []), extra.warped ? 'You need a creature you control or a warped creature card in exile.' : 'You need a creature you control or a creature card in your hand.']; }
    if (extra?.kind === 'discard' && (player.deck?.hand || []).length < 2) { result.legal = false; result.reasons = [...(result.reasons || []), 'You need another card in hand to discard.']; }
    return { ...mode, ...result, legal: mode.faceDown ? result.reasons.length === 0 : result.legal, fullCost: priced.cost, notes: priced.notes };
  });
}

// b211B: Party Thrasher "Noncreature spells you cast from exile have convoke."
function exileConvokeB211B(game, player, card, def) {
  return card?.zone === 'exile' && !/\bCreature\b/.test(def?.typeLine || '') && (player.deck?.battlefield || []).some(c => !c.phasedOut && !c.faceDownKind && /(?:^|\n)Noncreature spells you cast from exile have convoke\b/i.test(defOf(game, c)?.oracleText || ''));
}
