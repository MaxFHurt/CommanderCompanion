// Phase 14 batch 15 (agent C): trigger wordings the game parsed but never fired, state triggers, and a few static readings.
//   - Short legendary names: "Whenever Zurgo attacks" / "put a +1/+1 counter on Legolas" for Zurgo Helmsmasher / Legolas Greenleaf (expandShortNameB125C,
//     hooked where triggered and activated abilities are parsed: the written short name becomes the full name, which every reader knows)
//   - Aragorn, Hornburg Hero: a renowned creature you control deals combat damage to a player ('combat-damage-player'; the creature's card.renowned)
//   - Goro-Goro and Satoru: one or more creatures you control that entered this turn deal combat damage to a player (once per damaged player and damage step)
//   - Spinneret and Spiderling: this creature deals 4 or more damage (combat: the per-source 'combat-damage-dealt' total; other damage: one event each)
//   - Clandestine Meddler: one or more suspected creatures you control attack (once per attack declaration, 'attackers-declared')
//   - Bloodfeather Phoenix / Chandra's Phoenix: an instant or sorcery spell (or a red planeswalker) you control deals damage to an opponent
//   - Zurgo Helmsmasher: a creature dealt damage by this creature this turn dies ('dies' carries damagedByIds, effects-b120C.js)
//   - Corruption of Towashi: a permanent you control transforms ('transformed')
//   - State triggers: Floodgate ("When this creature has flying, sacrifice it"), Student of Elements (flip), Immortal Coil (lose the game): stateTriggersB125C (flow.js settle)
//   - Named characteristic-defining P/T: "Battle Squadron's power and toughness are each equal to the number of creatures you control" (cdaCountB125C, combat.js)
//   - Tifa, Martial Artist: a creature of mine with power 7 or greater deals combat damage to a player (once per damaged player and damage step); the extra combat only in my first combat phase
//   - Avalanche of Sector 7: an opponent activates an ability of an artifact they control ('ability-activated' and 'tapped-for-mana'); its power is the number of artifacts my opponents control (cdaCountB125C)
//   - Jolly Gerbils: 'gift-given' (ops.js puts a 'b125C-gift-given' marker after the gift's own effects, instants and sorceries only; a permanent's gift is still by hand)
//   - Rune-Tail: "When you have 30 or more life, flip Rune-Tail" (state trigger)
import { applyEffects } from './effects.js';
import { cardHasKeyword, effectivePower } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const typeLineOf = (game, c) => String(game.cardDefinitions?.[c?.definitionId]?.typeLine || '');
const defOfCard = (game, c) => game.cardDefinitions?.[c?.definitionId] || null;
const isCreatureLine = tl => /\bCreature\b/.test(String(tl || '').split('—')[0]);
function findOnField(game, id) {
  if (!id) return null;
  for (const p of game.players || []) for (const c of p.deck?.battlefield || []) if (c.instanceId === id) return { card: c, player: p, def: defOfCard(game, c) };
  return null;
}
/** The definition of a card in any zone or on the stack (a damage source may be a spell that is resolving). */
function defAnywhere(game, id) {
  if (!id) return null;
  for (const p of game.players || []) for (const z of ['battlefield', 'graveyard', 'exile', 'hand', 'commandZone']) for (const c of p.deck?.[z] || []) if (c.instanceId === id) return game.cardDefinitions?.[c.definitionId] || null;
  for (const o of game.stack || []) if (o.card?.instanceId === id || o.sourceId === id) return game.cardDefinitions?.[o.card?.definitionId] || game.cardDefinitions?.[o.definitionId] || null;
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Short legendary names

const TITLES = new Set(['The', 'A', 'An', 'Lord', 'Lady', 'King', 'Queen', 'Sir', 'Captain', 'General', 'Doctor', 'Dr.', 'Professor', 'Commander', 'Prince', 'Princess', 'Count', 'Baron', 'Duke', 'Emperor', 'Admiral', 'Ensign', 'Lieutenant', 'Lt.', 'Chief', 'Mother', 'Father', 'Brother', 'Sister', 'Saint', 'Master', 'Mr.', 'Mrs.', 'Ms.', 'Old', 'Young', 'Grand', 'High', 'Great']);
const TYPEWORDS = new Set(['Artifact', 'Creature', 'Enchantment', 'Land', 'Planeswalker', 'Instant', 'Sorcery', 'Battle', 'Equipment', 'Aura', 'Vehicle', 'Legendary', 'Basic', 'Snow', 'Token', 'Spell']);
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const expandCache = new Map();
/**
 * Legendary cards write their own name short ("Zurgo" for Zurgo Helmsmasher, "King Darien" for King Darien XLVIII). The readers know the full name
 * and the part before a comma, so the longest leading part of the name that the text uses is written out in full. A name with a comma is left alone.
 * Not changed: "named Ajani's Pridemate" (a token's name), "Ajani's Pridemate", or a part that is a title, a card type or a creature type.
 */
export function expandShortNameB125C(definition, text) {
  // Aragorn, Hornburg Hero: "double the number of +1/+1 counters on it" is the creature that dealt the damage, not Aragorn (compileB125C below reads "that creature").
  const s = String(text || '').replace(/(Whenever a renowned creature you control deals combat damage to a player, double the number of [+\-\d\/]+ counters on) it\b/, '$1 that renowned creature');
  if (!definition || !/\bLegendary\b/.test(String(definition.typeLine || ''))) return s;
  const key = `${definition.name}|${s}`;
  if (expandCache.has(key)) return expandCache.get(key);
  let out = s;
  // A two-faced card is left alone: the faces' names would be read against each other's text ("Katilda's power" is not "Katilda's Rising Dawn").
  for (const full of String(definition.name || '').includes(' // ') ? [] : [String(definition.name || '').trim()].filter(Boolean)) {
    if (full.includes(',') || /["“]/.test(full) || /^The /.test(full)) continue;
    const words = full.split(/\s+/);
    if (words.length < 2) continue;
    for (let n = words.length - 1; n >= 1; n--) {
      const prefix = words.slice(0, n).join(' ');
      if (prefix.length < 4 || !/^\p{Lu}/u.test(prefix) || /\s\p{Ll}+$/u.test(prefix)) continue;   // batch 15 review: no prefix ending in "the" / "of"
      if (n === 1 && (TITLES.has(prefix) || TYPEWORDS.has(prefix) || CREATURE_TYPES.some(t => t === prefix || `${t}s` === prefix || `${t}es` === prefix))) continue;
      const rest = full.slice(prefix.length);
      const re = new RegExp(`(?<![\\p{L}\\p{N}'’-])(?<!named )${esc(prefix)}(?![\\p{L}\\p{N}-])(?!${esc(rest)})(?!['’]s \\p{Lu})(?! (?:(?:the|of|and) )?\\p{Lu})`, 'gu');   // batch 15 review: not part of another name ("Marit Lage", "Tuktuk the Returned")
      if (!re.test(out)) continue;
      out = out.replace(new RegExp(re.source, 'gu'), full);
      break;
    }
  }
  if (expandCache.size > 4000) expandCache.clear();
  expandCache.set(key, out);
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Trigger wordings

/** Wordings this module reads (triggers.js triggerCanFire tries them first with a short event list). */
export const WORDING_B125C = /^(?:Whenever (?:a renowned creature you control deals combat damage to a player|one or more creatures you control that entered this turn deal combat damage to a player|one or more creatures you control with power \d+ or greater deal combat damage to a player|.+ deals \d+ or more damage|one or more suspected creatures you control attack|an instant or sorcery spell you control deals damage to an opponent(?: or battle)?|an opponent is dealt damage by a (?:red|white|blue|black|green) instant or sorcery spell you control or by a (?:red|white|blue|black|green) planeswalker you control|a creature dealt damage by .+ this turn dies|a permanent you control transforms or a permanent you control enters transformed|you give a gift|an opponent activates an ability of an artifact they control))$/i;
export const PROBE_EVENTS_FAST_B125C = ['combat-damage-player', 'combat-damage-dealt', 'damage-player', 'damage-permanent', 'attackers-declared', 'dies', 'transformed', 'enters-battlefield', 'gift-given', 'ability-activated', 'tapped-for-mana'];
export const PROBE_VARIANTS_B125C = [{ event: { damagedByIds: ['self'] } }, { cardFlags: { renowned: true, suspected: true } }, { counters: { '+1/+1': 9 } } /* power 7 or greater */];

/** Is there already a trigger of this wording waiting (not on the stack) for this card? ("one or more": once per damage step) */
function waitingFor(game, selfId, t, pred = () => true) {
  return (game.pendingTriggers || []).some(r => r.sourceId === selfId && !r.onStack && String(r.abilityText || '').startsWith(t) && pred(r.event || {}));
}

/** true / false when the wording is one of this batch's; undefined otherwise (triggers.js generalMatch). */
export function b125cTriggerMatch(game, row, t, event, h = {}) {
  const me = row.player.playerId, selfId = row.card.instanceId;
  let m;

  // Aragorn, Hornburg Hero: the creature was already renowned when it dealt the damage (the renown trigger of the same damage only now makes it so).
  if (/^Whenever a renowned creature you control deals combat damage to a player$/i.test(t)) {
    if (event.type !== 'combat-damage-player' || event.controllerId !== me || !(Number(event.amount) > 0)) return false;
    const src = findOnField(game, event.sourceId);
    return !!src && !!src.card.renowned && isCreatureLine(src.def?.typeLine);
  }

  // Goro-Goro and Satoru: a creature of mine that entered this turn deals combat damage to a player; one trigger for each player damaged in a damage step.
  if (/^Whenever one or more creatures you control that entered this turn deal combat damage to a player$/i.test(t)) {
    if (event.type !== 'combat-damage-player' || event.controllerId !== me || !(Number(event.amount) > 0)) return false;
    const src = findOnField(game, event.sourceId);
    if (!src || !isCreatureLine(src.def?.typeLine) || Number(src.card.enteredTurn) !== Number(game.turnNumber)) return false;
    return !waitingFor(game, selfId, t, e => e.playerId === event.playerId);
  }

  // Tifa, Martial Artist: a creature of mine with power 7 or greater deals combat damage to a player; one trigger for each player damaged in a damage step.
  if ((m = t.match(/^Whenever one or more creatures you control with power (\d+) or greater deal combat damage to a player$/i))) {
    if (event.type !== 'combat-damage-player' || event.controllerId !== me || !(Number(event.amount) > 0)) return false;
    const src = findOnField(game, event.sourceId), power = src ? Number(effectivePower(src.card, src.def, game)) : Number(event.amount);
    if (!(power >= Number(m[1])) || (src && !isCreatureLine(src.def?.typeLine))) return false;
    return !waitingFor(game, selfId, t, e => e.playerId === event.playerId);
  }

  // Spinneret and Spiderling, Deus of Calamity style: "Whenever SELF deals 4 or more damage": combat damage is one event per source (all its targets
  // together), any other damage is one event for each target.
  if ((m = t.match(/^Whenever (.+?) deals (\d+) or more damage$/i)) && h.isSelfName && h.isSelfName(m[1])) {
    const need = Number(m[2]);
    if (event.type === 'combat-damage-dealt') return event.sourceId === selfId && Number(event.amount) >= need;
    if (event.type === 'damage-player' || event.type === 'damage-permanent') return event.sourceId === selfId && !event.combat && Number(event.amount) >= need;
    return false;
  }

  // Clandestine Meddler: at least one of my attackers is suspected; once for the whole attack declaration.
  if (/^Whenever one or more suspected creatures you control attack$/i.test(t)) {
    if (event.type !== 'attackers-declared' || event.controllerId !== me) return false;
    return (event.attackers || []).some(id => { const c = findOnField(game, id); return !!c && !!c.card.suspected && (c.card.controllerId || c.player.playerId) === me; });
  }

  // Bloodfeather Phoenix, Satyr Firedancer style: an instant or sorcery spell I control deals damage (noncombat) to an opponent (or to a battle).
  if ((m = t.match(/^Whenever an instant or sorcery spell you control deals damage to an opponent( or battle)?$/i))) {
    if (event.controllerId !== me || !(Number(event.amount) > 0)) return false;
    const d = defAnywhere(game, event.sourceId);
    if (!d || !/\b(?:Instant|Sorcery)\b/.test(String(d.typeLine || '').split('—')[0])) return false;
    if (event.type === 'damage-player') return event.playerId !== me;
    if (m[1] && event.type === 'damage-permanent') { const hit = findOnField(game, event.targetId); return !!hit && /\bBattle\b/.test(String(hit.def?.typeLine || '')); }
    return false;
  }

  // Chandra's Phoenix: an opponent is dealt damage by a red instant or sorcery spell I control, or by a red planeswalker I control.
  if ((m = t.match(/^Whenever an opponent is dealt damage by an? (white|blue|black|red|green) instant or sorcery spell you control or by an? (white|blue|black|red|green) planeswalker you control$/i)) && m[1].toLowerCase() === m[2].toLowerCase()) {
    if ((event.type !== 'damage-player' && event.type !== 'combat-damage-player') || event.controllerId !== me || event.playerId === me || !(Number(event.amount) > 0)) return false;
    const c = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[1].toLowerCase()];
    const d = defAnywhere(game, event.sourceId);
    if (!d || !(d.colors || []).includes(c)) return false;
    const tl = String(d.typeLine || '');
    if (/\b(?:Instant|Sorcery)\b/.test(tl.split('—')[0])) return event.type === 'damage-player';
    return !!findOnField(game, event.sourceId) && /\bPlaneswalker\b/.test(tl);
  }

  // Zurgo Helmsmasher: the creature that died was dealt damage by this creature earlier this turn (dies events carry damagedByIds).
  if ((m = t.match(/^Whenever a creature dealt damage by (.+?) this turn dies$/i)) && h.isSelfName && h.isSelfName(m[1])) {
    if (event.type !== 'dies' || !isCreatureLine(event.typeLine)) return false;
    return (event.damagedByIds || []).includes(selfId);
  }

  // Corruption of Towashi: a permanent I control transforms (the game sends 'transformed' with the permanent's controller).
  if (/^Whenever a permanent you control transforms or a permanent you control enters transformed$/i.test(t)) {
    if (event.type === 'transformed') { const c = findOnField(game, event.sourceId); return !!c && (c.card.controllerId || c.player.playerId) === me; }
    if (event.type === 'enters-battlefield') return event.controllerId === me && !!event.transformed;
    return false;
  }

  // Avalanche of Sector 7: an opponent activates an ability of an artifact they control (mana abilities count: the game sends them as 'tapped-for-mana').
  if (/^Whenever an opponent activates an ability of an artifact they control$/i.test(t)) {
    if ((event.type !== 'ability-activated' && event.type !== 'tapped-for-mana') || event.controllerId === me || !event.controllerId) return false;
    const tl = String(event.typeLine || defOfCard(game, { definitionId: event.definitionId })?.typeLine || findOnField(game, event.sourceId)?.def?.typeLine || '');
    return /\bArtifact\b/.test(tl.split('—')[0]);
  }

  // Jolly Gerbils: the gift was given (casting.js / ops.js: 'gift-given', sent when the promised gift is given to the opponent).
  if (/^Whenever you give a gift$/i.test(t)) return event.type === 'gift-given' && event.controllerId === me;
  return undefined;
}

/** triggerBindings (ops.js) for these wordings: which card "it" is. */
export function bindingsB125C(ev, text, bindings, trigger) {
  const s = String(text || '');
  // Bloodfeather Phoenix: "It gains haste": the Phoenix, not the spell that dealt the damage.
  if (/^Whenever an instant or sorcery spell you control deals damage to an opponent or battle/i.test(s)) bindings.eventCard = trigger.sourceId;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// State triggers: "When this creature has flying, sacrifice it." / "…, flip it." / "When you have 30 or more life, flip Rune-Tail." / "When there are no cards in your graveyard, you lose the game."

/** The face a permanent shows now (a flipped card reads its back face's text). */
function faceDef(game, card) {
  const base = defOfCard(game, card), i = Number.isInteger(card?.activeFaceIndex) ? card.activeFaceIndex : 0, face = base?.cardFaces?.[i];
  return face ? { ...base, ...face, name: face.name || base.name } : base;
}
/** The condition and the kind of a state trigger of this batch, or null. test(game, player, card) is true when the condition holds now. */
export function stateTriggerSpecB125C(trigger, effect, definition) {
  const t = String(trigger || '').replace(/\.$/, ''), e = String(effect || '').trim().replace(/\.$/, '');
  const full = String(definition?.name || '').split(' // ')[0], short = full.split(',')[0];
  const self = new RegExp(`^(?:this (?:creature|permanent)|${esc(full)}|${esc(short)})$`, 'i');
  const selfIt = new RegExp(`^(?:it|${esc(full)}|${esc(short)})$`, 'i');
  let m;
  // Floodgate / Student of Elements: "When this creature has flying, sacrifice it." / "…, flip it."
  if ((m = t.match(/^When (.+?) has flying$/i)) && self.test(m[1]) && (m = e.match(/^(sacrifice|flip) it$/i)))
    return { kind: m[1].toLowerCase(), test: (game, player, card) => cardHasKeyword(card, { ...faceDef(game, card), oracleText: '' } /* the trigger line itself says "flying" */, 'flying', game) };
  // Rune-Tail: "When you have 30 or more life, flip Rune-Tail."
  if ((m = t.match(/^When you have (\d+) or more life$/i)) && (m[2] = e.match(/^flip (.+)$/i)) && selfIt.test(m[2][1]))
    return { kind: 'flip', test: (game, player) => Number(player.life) >= Number(m[1]) };
  // Immortal Coil: "When there are no cards in your graveyard, you lose the game."
  if (/^When there are no cards in your graveyard$/i.test(t) && /^you lose the game$/i.test(e))
    return { kind: 'lose', test: (game, player) => !(player.deck?.graveyard || []).length && !player.counters?.lostGame };
  return null;
}
/** Run every permanent's state trigger of this batch that holds now. Called from flow.js settle after the older state triggers
 * (commit and log come from game/ops.js and game/helpers.js). Returns true when something happened. */
export function stateTriggersB125C(game, commit, log) {
  const doIt = (kind, p, c) => {
    if (kind === 'sacrifice') commit(game, { type: 'move-card', playerId: p.playerId, instanceId: c.instanceId, to: 'graveyard', silent: true });
    else if (kind === 'flip') applyEffects(game, p.playerId, [{ kind: 'flip-self' }], { sourceId: c.instanceId });
    else if (kind === 'lose') applyEffects(game, p.playerId, [{ kind: 'game-result', win: false }], { sourceId: c.instanceId });
  };
  let changed = false;
  for (let guard = 0; guard < 10; guard++) {
    let acted = false;
    for (const p of game.players || []) {
      if (p.eliminated) continue;
      for (const c of [...(p.deck?.battlefield || [])]) {
        const d = faceDef(game, c), text = String(d?.oracleText || '');
        if (!d || !/(?:^|\n)When [^,\n]+, (?:sacrifice it|flip |you lose the game)/.test(text)) continue;
        for (const line of text.split('\n')) {
          const m = line.match(/^(When [^,]+), ((?:sacrifice it|flip [^.]+|you lose the game))\.?$/i);
          const spec = m && stateTriggerSpecB125C(m[1], m[2], d);
          if (!spec || !spec.test(game, p, c)) continue;
          doIt(spec.kind, p, c, d, m[1]);
          log(game, `${m[1]}: ${d.name} ${spec.kind === 'sacrifice' ? 'is sacrificed' : spec.kind === 'flip' ? 'is flipped' : 'makes ' + p.displayName + ' lose the game'}.`);
          acted = changed = true;
          break;
        }
        if (acted) break;
      }
      if (acted) break;
    }
    if (!acted) break;
  }
  return changed;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Characteristic-defining power and toughness written with the card's own name

/** "Battle Squadron's power and toughness are each equal to the number of creatures you control." / "Avalanche of Sector 7's power is equal to the number of
 * artifacts your opponents control." / "Duggan's power and toughness are each equal to the number of cards in your hand." -> {power, toughness} to add, or null. */
const CDA_COUNT = '((?:lands|creatures|artifacts|enchantments|permanents) (?:you control|your opponents control)|cards in your hand|(?:creature )?cards in your graveyard)';
export function cdaCountB125C(game, card, def, controllerOf) {
  const text = String(def?.oracleText || '');
  if (!/ (?:power and toughness are each|power is|toughness is) equal to (?:twice )?the number of /.test(text)) return null;   // b173A: "twice" (Majestic Myriarch)
  const full = String(def?.name || '').split(' // ')[0], short = full.split(',')[0];
  const m = text.match(new RegExp(`(?:^|\\n)(?:[A-Z][A-Za-z]+ — )?(?:${esc(full)}|${esc(short)}${card?.textBox ? '|This creature' : ''})['’]s (power and toughness are each|power is|toughness is) equal to (twice )?the number of ${CDA_COUNT}\\.?(?:\\n|$)`));   // b173A: (twice )? is group 2
  if (!m) return null;
  const me = controllerOf(game, card);
  if (!me) return null;
  const phrase = m[3];
  if (/This creature/.test(m[0]) && !m[2] && /and toughness/.test(m[1]) && / you control$/.test(phrase)) return null;   // an exchanged text box says "this creature": combat.js selfScalingPt already counts these
  let n = 0;
  if (/ in your hand$/.test(phrase)) n = (me.deck?.hand || []).length;
  else if (/ in your graveyard$/.test(phrase)) n = (me.deck?.graveyard || []).filter(c => !/^creature cards/.test(phrase) || isCreatureLine(typeLineOf(game, c))).length;
  else {
    const w = phrase.split(' ')[0].replace(/s$/, ''), opp = /opponents control$/.test(phrase);
    for (const p of game.players || []) if (opp ? p.playerId !== me.playerId && !p.eliminated : p.playerId === me.playerId)
      n += (p.deck?.battlefield || []).filter(c => w === 'permanent' || new RegExp(`\\b${w}\\b`, 'i').test(typeLineOf(game, c))).length;
  }
  if (m[2]) n *= 2;   // b173A
  const both = /power and toughness/.test(m[1]);
  return { power: both || /^power/.test(m[1]) ? n : 0, toughness: both || /^toughness/.test(m[1]) ? n : 0 };
}
/** Audit: is this static line one the game applies (the CDA above)? */
export function staticAutoB125C(line) {
  return new RegExp(`^(?:[A-Z][A-Za-z]+ — )?[A-Z][^\\n]*?['’]s (?:power and toughness are each|power is|toughness is) equal to (?:twice )?the number of ${CDA_COUNT}\\.?$`).test(String(line || '').replace(/\([^()]*\)/g, '').trim());
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Effects

export const QUICK_B125C = /^(?:double the number of [+\-\d\/]+ counters on that renowned creature|if it'?s the first combat phase of your turn, there is an additional combat phase after this phase)\.?$/i;
/** One-sentence wordings (effects.js compileSingleClauseRaw hook). "that creature" is the creature of the trigger's event (eventCard). */
export function compileB125C(c) {
  const m = String(c).match(/^double the number of ([+\-\d\/]+) counters on that renowned creature\.?$/i);
  if (m) return { effects: [{ kind: 'double-counter', bind: 'eventCard', counter: m[1] }], requirements: [] };
  // Tifa, Martial Artist: the extra combat only on my own turn and only after the turn's first combat phase (game.combatNumber; effects-b114.js 'b114-first-combat').
  if (/^if it'?s the first combat phase of your turn, there is an additional combat phase after this phase\.?$/i.test(c))
    return { effects: [{ kind: 'condition', test: 'your-turn', skip: 2 }, { kind: 'condition', test: 'b114-first-combat', skip: 1 }, { kind: 'extra-combat' }], requirements: [] };
  return null;
}

/** Apply a b125C effect. 'b125C-gift-given': the promised gift was just given (ops.js puts it right after the gift's own effects). */
export function applyB125C(game, controllerId, effect, bindings, notes, emit) {
  if (effect.kind === 'b125C-gift-given') { emit({ type: 'gift-given', controllerId, playerId: bindings.giftPlayer || null, sourceId: bindings.sourceId || null }); return true; }
  return false;
}
