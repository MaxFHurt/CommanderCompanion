// Phase 14 batch 14 (agent C): trigger wordings the game parsed but never fired. Each reader below plays one exact wording against an event the
// engine already sends (see the notes on each); anything it does not read returns undefined, so the older readers decide.
//   - Psychogenic Probe: "Whenever a spell or ability causes a player to shuffle their library"  ('library-shuffled', playerId = the shuffled player)
//   - Termination Facilitator: "Whenever a creature or planeswalker an opponent controls with a bounty counter on it is dealt damage"
//   - Liliana's Talent: "Whenever a creature deals damage to enchanted planeswalker"
//   - Spider-Slayer: "Whenever SELF deals damage to a Spider"
//   - Tetsuko Umezawa: "Whenever a creature an opponent controls with power or toughness 1 or less blocks"
//   - Circle of Affliction / Mangara's Equity: a source (creature) of the chosen color deals damage to you (or to a white creature you control)
//   - Death Tyrant: an attacking creature you control or a blocking creature an opponent controls dies (the combat lists still hold it)
//   - Brainstealer Dragon: a nonland permanent an opponent owns enters under your control (ETB event: controllerId = you, ownerId = them)
//   - Raggadragga: a creature you control with a mana ability attacks (an activated ability line that adds mana)
//   - Beastmaster's Magemark: a creature you control that is enchanted (an Aura is attached to it) becomes blocked
//   - Briarbridge Patrol: "Whenever this creature deals damage to one or more creatures" (one 'combat-damage-dealt' event per source for combat; one 'damage-permanent' per single-target noncombat damage)
//   - Mila, Crafty Companion: "Whenever an opponent attacks one or more planeswalkers you control"
//   - Party Dude: "Whenever one or more of your opponents are attacked"  (a player, not a planeswalker or battle they protect)
import { effectivePower, effectiveToughness } from './combat.js';

const DAMAGE_EVENTS = ['damage-permanent', 'combat-damage-creature'];
function cardAndDef(game, id) {
  for (const p of game.players || []) for (const c of p.deck?.battlefield || []) if (c.instanceId === id) return { card: c, def: game.cardDefinitions?.[c.definitionId] || null, controllerId: c.controllerId || p.playerId };
  return null;
}
/** The definition of a card in any zone or on the stack (a damage source may be a spell). */
function defAnywhere(game, id) {
  if (!id) return null;
  for (const p of game.players || []) for (const z of ['battlefield', 'graveyard', 'exile', 'hand', 'commandZone']) for (const c of p.deck?.[z] || []) if (c.instanceId === id) return game.cardDefinitions?.[c.definitionId] || null;
  for (const o of game.stack || []) if (o.card?.instanceId === id || o.sourceId === id) return game.cardDefinitions?.[o.card?.definitionId] || null;
  return null;
}
function typeLineOf(game, c) { return String(game.cardDefinitions?.[c?.definitionId]?.typeLine || ''); }

/** Wordings this module reads (triggers.js triggerCanFire tries them first with a short event list). */
export const WORDING_B124C = /^Whenever (?:an opponent attacks one or more planeswalkers you control|.+ deals damage to one or more creatures|a creature you control with a mana ability attacks|a creature you control that'?s enchanted becomes blocked|a nonland permanent an opponent owns enters the battlefield under your control|a source of the chosen color deals damage to you|a creature of the chosen color deals damage to you or a white creature you control|an attacking creature you control or a blocking creature an opponent controls dies|a spell or ability causes a player to shuffle their library|a creature or planeswalker an opponent controls with a bounty counter on it is dealt damage|a creature deals damage to enchanted planeswalker|.+ deals damage to an? [A-Z][a-z]+|a creature an opponent controls with power or toughness 1 or less blocks|one or more of your opponents are attacked|a commander an opponent controls dies)$/;
export const PROBE_EVENTS_FAST_B124C = ['combat-damage-dealt', 'attacks', 'enters-battlefield', 'damage-player', 'combat-damage-player', 'library-shuffled', 'damage-permanent', 'combat-damage-creature', 'blocks', 'attackers-declared', 'dies'];
/** A mana ability: an activated ability (a cost, a colon) whose effect adds mana, and no target ("{T}: Add {G}", "{T}, Sacrifice this: Add one mana of any color"). */
export function hasManaAbilityB124C(oracleText) {
  return String(oracleText || '').replace(/\([^()]*\)/g, '').split('\n').some(line => /^[^:]*(?:\{[^}]+\}|Sacrifice|Tap|Remove)[^:]*:\s*(?:[^.]*\.\s*)*Add\b/.test(line.trim()) && !/^(?:When|Whenever|At)\b/i.test(line.trim()) && !/\btarget\b/i.test(line.split(':')[0]) && !/^\s*(?:Equip|Crew|Level up|Cycling|Ninjutsu|Channel)/i.test(line));
}
/** The probe's battlefield cards carry the counter the trigger names (variant.counters), so the bounty reader can be probed. */
export const PROBE_VARIANTS_B124C = [{ counters: { bounty: 1 } }, { event: { attacks: [{ id: 'x', defenderId: 'opp' }] } }, { event: { controllerId: 'opp', attacks: [{ id: 'x', defenderId: 'me', targetId: 'mine' }] } }];

/** true / false when this batch reads the wording, undefined to leave it to the other readers. */
export function b124cTriggerMatch(game, row, t, event, h = {}) {
  const me = row.player.playerId, selfId = row.card.instanceId;
  let m;
  // Psychogenic Probe: only spells and abilities shuffle libraries in this game; 'library-shuffled' carries the shuffled player.
  if (/^Whenever a spell or ability causes a player to shuffle their library$/i.test(t)) return event.type === 'library-shuffled' && !!event.playerId;
  // Termination Facilitator: a damaged permanent of an opponent that has a bounty counter (the counter is read when the damage is dealt).
  if (/^Whenever a creature or planeswalker an opponent controls with a bounty counter on it is dealt damage$/i.test(t)) {
    if (!DAMAGE_EVENTS.includes(event.type) || !(Number(event.amount) > 0)) return false;
    const hit = cardAndDef(game, event.targetId);
    return !!hit && hit.controllerId !== me && /\b(?:Creature|Planeswalker)\b/.test(String(hit.def?.typeLine || '')) && Number(hit.card.counters?.bounty || 0) > 0;
  }
  // Liliana's Talent: the damaged permanent is what this Aura enchants; the source must be a creature.
  if (/^Whenever a creature deals damage to enchanted planeswalker$/i.test(t)) {
    if (!DAMAGE_EVENTS.includes(event.type) || !(Number(event.amount) > 0) || !row.card.attachedTo || event.targetId !== row.card.attachedTo) return false;
    const src = cardAndDef(game, event.sourceId);
    return !!src && /\bCreature\b/.test(String(src.def?.typeLine || ''));
  }
  // Spider-Slayer: "Whenever SELF deals damage to a Spider" (the damaged creature has that subtype).
  if ((m = t.match(/^Whenever (.+?) deals damage to an? ([A-Z][a-z]+)$/)) && h.isSelfName && h.isSelfName(m[1]) && !/^(?:Creature|Player|Opponent|Planeswalker|Battle|Permanent|Artifact|Land|Enchantment)$/.test(m[2])) {
    if (!DAMAGE_EVENTS.includes(event.type) || !(Number(event.amount) > 0) || event.sourceId !== selfId) return false;
    const hit = cardAndDef(game, event.targetId);
    return !!hit && /\bCreature\b/.test(String(hit.def?.typeLine || '')) && new RegExp(`\\b${m[2]}\\b`).test(String(hit.def?.typeLine || '').split('—')[1] || '');
  }
  // Tetsuko Umezawa: one creature an opponent controls is declared as a blocker ('blocks' carries blockerId); its power or its toughness is 1 or less.
  if (/^Whenever a creature an opponent controls with power or toughness 1 or less blocks$/i.test(t)) {
    if (event.type !== 'blocks' || !event.blockerId) return false;
    const b = cardAndDef(game, event.blockerId);
    if (!b || b.controllerId === me || !/\bCreature\b/.test(String(b.def?.typeLine || ''))) return false;
    return Number(effectivePower(b.card, b.def, game)) <= 1 || Number(effectiveToughness(b.card, b.def, game)) <= 1;
  }
  // Circle of Affliction: damage to you from a source (creature, spell, planeswalker ...) of the chosen color; the color comes from "As this enters, choose a color".
  if (/^Whenever a source of the chosen color deals damage to you$/i.test(t)) {
    if ((event.type !== 'damage-player' && event.type !== 'combat-damage-player') || event.playerId !== me || !(Number(event.amount) > 0)) return false;
    const c = row.card.chosenColor, d = defAnywhere(game, event.sourceId);
    return !!c && !!d && (d.colors || []).includes(c);
  }
  // Mangara's Equity: a creature of the chosen color (black or red) deals damage to you or to a white creature you control.
  if (/^Whenever a creature of the chosen color deals damage to you or a white creature you control$/i.test(t)) {
    const c = row.card.chosenColor;
    if (!c || !(Number(event.amount) > 0)) return false;
    const d = defAnywhere(game, event.sourceId);
    if (!d || !/\bCreature\b/.test(String(d.typeLine || '')) || !(d.colors || []).includes(c)) return false;
    if (event.type === 'damage-player' || event.type === 'combat-damage-player') return event.playerId === me;
    if (!DAMAGE_EVENTS.includes(event.type)) return false;
    const hit = cardAndDef(game, event.targetId);
    return !!hit && hit.controllerId === me && /\bCreature\b/.test(String(hit.def?.typeLine || '')) && (hit.def?.colors || []).includes('W');
  }
  // Death Tyrant: the dying creature is still in the combat lists (combatState) when its 'dies' event is sent; a blocker is read from the blockers' assignments.
  if (/^Whenever an attacking creature you control or a blocking creature an opponent controls dies$/i.test(t)) {
    if (event.type !== 'dies' || !/\bCreature\b/.test(String(event.typeLine || ''))) return false;
    const cs = game.combatState;
    if (!cs) return false;
    if (event.controllerId === me) return (cs.attackers || []).some(a => a.instanceId === event.sourceId);
    return Object.values(cs.blocks || {}).some(b => (b?.assignments || []).some(a => a.blockerId === event.sourceId));
  }
  // Brainstealer Dragon: it enters under my control but is owned by someone else (a token is owned by its creator, so it never counts).
  if (/^Whenever a nonland permanent an opponent owns enters the battlefield under your control$/i.test(t)) {
    if (event.type !== 'enters-battlefield' || event.token || event.controllerId !== me || !event.ownerId || event.ownerId === me) return false;
    const tl = String(event.typeLine || game.cardDefinitions?.[event.definitionId]?.typeLine || '');
    return !!tl && !/\bLand\b/.test(tl);
  }
  // Raggadragga: the attacking creature is mine and has a mana ability (the card's own text; mana from granted abilities is not read).
  if (/^Whenever a creature you control with a mana ability attacks$/i.test(t)) {
    if (event.type !== 'attacks' || event.controllerId !== me) return false;
    const a = cardAndDef(game, event.sourceId);
    return !!a && hasManaAbilityB124C(a.def?.oracleText);
  }
  // Beastmaster's Magemark: a creature I control with any Aura attached to it becomes blocked (once per attacker: the first block, flow.js attackerAgain).
  if (/^Whenever a creature you control that'?s enchanted becomes blocked$/i.test(t)) {
    if (event.type !== 'blocks' || event.attackerAgain) return false;
    const a = cardAndDef(game, event.attackerId);
    if (!a || a.controllerId !== me || !/\bCreature\b/.test(String(a.def?.typeLine || ''))) return false;
    return (row.card.attachedTo === event.attackerId && /\bAura\b/.test(String(row.definition?.typeLine || ''))) || (game.players || []).some(p => (p.deck?.battlefield || []).some(x => x.attachedTo === event.attackerId && /\bAura\b/.test(typeLineOf(game, x))));
  }
  // Briarbridge Patrol: damage by this creature to at least one creature, once per damage event (combat: the per-source 'combat-damage-dealt' lists what it hit).
  if ((m = t.match(/^Whenever (.+?) deals damage to one or more creatures$/i)) && h.isSelfName && h.isSelfName(m[1])) {
    if (event.type === 'combat-damage-dealt') return event.sourceId === selfId && Number(event.amount) > 0 && (event.to || []).includes('creature');
    if (event.type === 'damage-permanent') { const hit = cardAndDef(game, event.targetId); return event.sourceId === selfId && Number(event.amount) > 0 && !!hit && /\bCreature\b/.test(String(hit.def?.typeLine || '')); }
    return false;
  }
  // Mila, Crafty Companion: one trigger per attack declaration in which an opponent has at least one creature attacking a planeswalker I control.
  if (/^Whenever an opponent attacks one or more planeswalkers you control$/i.test(t)) {
    if (event.type !== 'attackers-declared' || event.controllerId === me) return false;
    const mine = new Set((row.player.deck?.battlefield || []).filter(c => /\bPlaneswalker\b/.test(typeLineOf(game, c))).map(c => c.instanceId));
    return (event.attacks || []).some(a => a.targetId && mine.has(a.targetId));
  }
  // Party Dude: an opponent of this card's controller is the player attacked (attacks on their planeswalkers and battles have a targetId).
  if (/^Whenever one or more of your opponents are attacked$/i.test(t)) {
    if (event.type !== 'attackers-declared') return false;
    const alive = new Set((game.players || []).filter(p => !p.eliminated && p.playerId !== me).map(p => p.playerId));
    return (event.attacks || []).some(a => !a.targetId && alive.has(a.defenderId));
  }
  return undefined;
}

/** triggerBindings (ops.js) for these wordings: which card "it" / "that creature" is. */
export function bindingsB124C(ev, text, bindings, game) {
  const s = String(text || '');
  // Termination Facilitator "destroy it": the damaged permanent, not the source of the damage.
  if (DAMAGE_EVENTS.includes(ev.type) && ev.targetId && /with a bounty counter on it is dealt damage/i.test(s)) bindings.eventCard = ev.targetId;
  // Liliana's Talent "destroy that creature": the creature that dealt the damage.
  if (DAMAGE_EVENTS.includes(ev.type) && ev.sourceId && /deals damage to enchanted planeswalker/i.test(s)) bindings.thatCard = ev.sourceId;
  // Tetsuko Umezawa "that creature's controller": the blocker, not the attacker it blocks.
  if (ev.type === 'blocks' && ev.blockerId && /with power or toughness 1 or less blocks/i.test(s)) bindings.thatCard = ev.blockerId;
  // Mangara's Equity "that creature": the creature that dealt the damage (not the white creature it hit).
  if (DAMAGE_EVENTS.includes(ev.type) && ev.sourceId && /a creature of the chosen color deals damage to you or a white creature/i.test(s)) bindings.thatCard = ev.sourceId;
  // Beastmaster's Magemark "it": the creature that became blocked (the event's source is the blocker).
  if (ev.type === 'blocks' && ev.attackerId && /that'?s enchanted becomes blocked/i.test(s)) { bindings.eventCard = ev.attackerId; bindings.thatCard = ev.attackerId; }
  // Brainstealer Dragon "they lose life equal to its mana value": they = the permanent's owner; it = the permanent that entered.
  if (ev.type === 'enters-battlefield' && ev.ownerId && /enters the battlefield under your control, they lose life/i.test(s)) {
    bindings.eventPlayer = ev.ownerId;
    const d = game?.cardDefinitions?.[ev.definitionId];
    bindings.__lastManaValue = Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
  }
  return bindings;
}
