import { activationRuleB217A } from './effects-b217A.js';   // b217A
// Batch 64 review: "Activate only if …" restrictions that legal.js activationRules does not read.
// Before this, an ability whose restriction legal.js could not read was offered with no restriction at all (Idol of
// Oblivion drew every turn, Tectonic Edge hit at any time, Verges made both colours, Kelpie Guide tapped with 3 lands).
// Here each restriction sentence is split on "and only"; each part is read into a check. A sentence with a part that
// cannot be read makes activationOnlyB64R return null, and the audit (abilities.js) then keeps the card by hand.
import { activationPartB198A } from './effects-b198A.js';   // b198A
import { activationPartB201B } from './effects-b201B.js';   // b201B
import { activationPartB200B } from './effects-b200B.js';   // b200B
import { parseCondition, conditionHolds } from './effects.js';
import { effectivePower } from './combat.js';
import { activationRules } from '../game/legal.js';
import { activationPartB186C } from './effects-b186C.js';   // b186C
import { activationPartB187C } from './effects-b187C.js';   // b187C
import { activationPartB190A } from './effects-b190A.js';   // b190A
import { activationPartB190B } from './effects-b190B.js';   // b190B
import { activationPartB191A } from './effects-b191A.js';   // b191A
import { activationPartB191B } from './effects-b191B.js';   // b191B
import { activationPartB197A } from './effects-b197A.js';   // b197A
import { activationPartB192C } from './effects-b192C.js';   // b192C
import { activationPartB191C } from './effects-b191C.js';   // b191C

const MAIN = ['precombat-main', 'postcombat-main'];
const COMBAT = ['begin-combat', 'declare-attackers', 'declare-blockers', 'combat-damage', 'end-combat'];
const BEFORE_ATTACKERS = ['untap', 'upkeep', 'draw', 'precombat-main', 'begin-combat'];
const defOf = (game, card) => game?.cardDefinitions?.[card?.definitionId] || null;
const mine = (player, card) => (player?.deck?.battlefield || []).filter(c => (c.controllerId || player.playerId) === player.playerId);
const LAND_WORD = 'Plains|Island|Swamp|Mountain|Forest|Desert|Gate|Cave|Town|Sphere';

function selfWords(name) {
  const full = String(name || '').split(' // ')[0], short = full.split(',')[0];
  return [full, short].filter(Boolean).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') || '~';
}

/** One restriction part → (game, player, card, ability) => reason or null; null when it is not understood. */
function partCheck(p, name) {
  const s = p.trim().replace(/,$/, '');
  let m;
  if (/^as an instant$/i.test(s)) return () => null;
  { const c = activationPartB201B(s, defOf); if (c) return c; }   // b201B: Kjeldoran Guard
  { const c = activationPartB200B(s); if (c) return c; }   // b200B: Hakim
  { const c = activationPartB197A(s); if (c) return c; }   // b197A: Cavernous Maw
  { const c = activationPartB190A(s); if (c) return c; }   // b190A: Trap Runner
  { const c = activationPartB191B(s); if (c) return c; }   // b191B: Kongming's Contraptions
  { const c = activationPartB192C(s); if (c) return c; }   // b192C: Diamond City, Blitzball
  { const c = activationPartB191C(s); if (c) return c; }   // b191C: Grizzled Wolverine, Cinder Crawler, Sawback Manticore, Sea Troll
  if (/^if you control your commander$/i.test(s)) return (g, pl) => mine(pl).some(c => !c.token && (pl.commanders || []).some(k => k.cardId === c.definitionId)) ? null : 'Only if you control your commander.';   // b198B: T'Chaka
  if (/^once$/i.test(s)) return (g, pl, c, a) => c?.exhaustedB128?.[a?.id] ? 'Only once.' : null;   // b184B: In the Trenches (ops.js marks it)
  if (/^if an opponent controls at least two more lands than you$/i.test(s)) return (g, pl) => (g.players || []).some(o => o.playerId !== pl.playerId && !o.eliminated && mine(o).filter(c => /\bLand\b/.test(defOf(g, c)?.typeLine || '')).length >= mine(pl).filter(c => /\bLand\b/.test(defOf(g, c)?.typeLine || '')).length + 2) ? null : 'Only if an opponent controls at least two more lands than you.';   // b184B: Isolated Watchtower
  if (/^as a sorcery$/i.test(s)) return (g, pl) => (g.activePlayerId === pl.playerId && MAIN.includes(g.phase) && !(g.stack || []).length) ? null : 'Only as a sorcery.';
  // b115X: b189A: Rocket Launcher: controlled since before your most recent turn began (flow.js untapStep records that turn).
  if (/^if you['’]ve controlled this (?:artifact|creature|permanent) continuously since the beginning of your most recent turn$/i.test(s)) return (g, pl, c) => {
    const began = g.activePlayerId === pl.playerId ? Number(g.turnNumber) : Number(pl.lastTurnB189A ?? -1);
    return Number(c?.controlSinceTurn ?? c?.enteredTurn ?? 0) < began ? null : 'Only if you have controlled it continuously since your most recent turn began.';
  };
  if (/^once each turn$/i.test(s)) return (g, pl, c, a) => c?.activatedTurn?.[a?.id] === g.turnNumber ? 'Only once each turn.' : null;
  if (/^during your turn$/i.test(s)) return (g, pl) => g.activePlayerId === pl.playerId ? null : 'Only during your turn.';
  if (/^during an opponent'?s turn$/i.test(s)) return (g, pl) => g.activePlayerId !== pl.playerId ? null : 'Only during an opponent’s turn.';
  if (/^during your turn, before attackers are declared$/i.test(s)) return (g, pl) => g.activePlayerId === pl.playerId && BEFORE_ATTACKERS.includes(g.phase) ? null : 'Only during your turn, before attackers are declared.';
  if (/^during combat$/i.test(s)) return g => COMBAT.includes(g.phase) ? null : 'Only during combat.';
  if (/^during the end of combat step$/i.test(s)) return g => g.phase === 'end-combat' ? null : 'Only during the end of combat step.';   // b181B: Desert
  if (/^during any upkeep step$/i.test(s)) return g => g.phase === 'upkeep' ? null : 'Only during an upkeep step.';
  if (/^during your upkeep$/i.test(s)) return (g, pl) => g.activePlayerId === pl.playerId && g.phase === 'upkeep' ? null : 'Only during your upkeep.';
  if (/^if this creature is attacking$/i.test(s)) return (g, pl, c) => (g.combatState?.attackers || []).some(x => x.instanceId === c?.instanceId) ? null : 'Only while this creature is attacking.';   // b188B: Forgestoker Dragon
  if (/^during the declare attackers step$/i.test(s)) return g => g.phase === 'declare-attackers' ? null : 'Only during the declare attackers step.';   // b187B: Nemesis Phoenix
  if (/^if you['’]re attacking two or more opponents$/i.test(s)) return (g, pl) => new Set((g.combatState?.attackers || []).filter(a => a.playerId === pl.playerId && !a.targetId).map(a => a.defenderId)).size >= 2 ? null : 'Only while you are attacking two or more opponents.';   // b187B: Nemesis Phoenix
  if (/^during the declare blockers step$/i.test(s)) return g => g.phase === 'declare-blockers' ? null : 'Only during the declare blockers step.';
  // "if you control a Swamp or a Mountain" (the Verges): a land with either subtype.
  if ((m = s.match(new RegExp(`^if you control an? (${LAND_WORD}) or an? (${LAND_WORD})$`)))) {
    const re = new RegExp(`\\b(?:${m[1]}|${m[2]})\\b`);
    return (g, pl) => mine(pl).some(c => /\bLand\b/.test(defOf(g, c)?.typeLine || '') && re.test(defOf(g, c)?.typeLine || '')) ? null : `Only if you control a ${m[1]} or a ${m[2]}.`;
  }
  // "if this land entered this turn or if you control a basic land" (Gleaming Bastion …), "if this creature entered this turn".
  if ((m = s.match(/^if this (?:land|creature|artifact|permanent) entered this turn( or if you control a basic land)?$/i))) {
    const basic = !!m[1];
    return (g, pl, c) => (Number(c?.enteredTurn) === Number(g.turnNumber) || (basic && mine(pl).some(x => /\bBasic\b/.test(defOf(g, x)?.typeLine || '') && /\bLand\b/.test(defOf(g, x)?.typeLine || '')))) ? null : `Only ${s}.`;
  }
  // "if Kitsa's power is 3 or greater"
  if ((m = s.match(new RegExp(`^if (?:this creature|${selfWords(name)})['’]s power is (\\d+) or greater$`, 'i')))) {
    const n = Number(m[1]);
    return (g, pl, c) => Number(effectivePower(c, defOf(g, c), g)) >= n ? null : `Only if its power is ${n} or greater.`;
  }
  // b176A: "if there are five colors among permanents you control" (Puca's Eye)
  if ((m = s.match(/^if there are (two|three|four|five) colors among permanents you control$/i))) {
    const n = { two: 2, three: 3, four: 4, five: 5 }[m[1].toLowerCase()];
    return (g, pl) => new Set(mine(pl).flatMap(c => defOf(g, c)?.colors || [])).size >= n ? null : `Only if there are ${m[1]} colors among permanents you control.`;
  }
  // b182A: Tomb Tyrant "only if there are at least three Zombie creature cards in your graveyard"
  if (/^if there are at least three zombie creature cards in your graveyard$/i.test(s))
    return (g, pl) => (pl.deck?.graveyard || []).filter(c => { const t = defOf(g, c)?.typeLine || ''; return /\bCreature\b/.test(t) && /\bZombie\b/.test(t); }).length >= 3 ? null : 'Only if there are at least three Zombie creature cards in your graveyard.';
  // b180A: Urabrask "if you've cast three or more instant and/or sorcery spells this turn"
  if ((m = s.match(/^if you['’]ve cast (two|three|four|five) or more instant and\/or sorcery spells this turn$/i))) {
    const n = { two: 2, three: 3, four: 4, five: 5 }[m[1].toLowerCase()];
    return (g, pl) => (pl.counters?.castThisTurn || []).filter(x => /\b(?:Instant|Sorcery)\b/.test(String(x.typeLine || ''))).length >= n ? null : `Only after you have cast ${m[1]} or more instant and/or sorcery spells this turn.`;
  }
  // b180A: Matzalantli "if there are four or more permanent types among cards in your graveyard"
  if ((m = s.match(/^if there are (two|three|four|five|six) or more permanent types among cards in your graveyard$/i))) {
    const n = { two: 2, three: 3, four: 4, five: 5, six: 6 }[m[1].toLowerCase()];
    return (g, pl) => ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Land', 'Planeswalker'].filter(t => (pl.deck?.graveyard || []).some(c => new RegExp(`\\b${t}\\b`).test(String(defOf(g, c)?.typeLine || '').split('—')[0].split('//')[0]))).length >= n ? null : `Only if there are ${m[1]} or more permanent types among cards in your graveyard.`;
  }
  { const r = activationRuleB217A(s); if (r) return r; }   // b217A: coven
  // b180B: "if you control three or more lands with the same name" (Sceptre of Eternal Glory, Endless Atlas)
  if (/^if you control three or more lands with the same name$/i.test(s)) return (g, pl) => {
    const n = {};
    for (const c of mine(pl)) { const d = defOf(g, c); if (/\bLand\b/.test(d?.typeLine || '')) n[d.name] = (n[d.name] || 0) + 1; }
    return Object.values(n).some(v => v >= 3) ? null : 'Only if you control three or more lands with the same name.';
  };
  // b189C: Ashen Ghoul "if three or more creature cards are above this card" (the graveyard keeps the newest card last).
  if (/^if three or more creature cards are above (?:this card|ashen ghoul|it)$/i.test(s)) return (g, pl, c) => {
    const gy = pl.deck?.graveyard || [], i = gy.findIndex(x => x.instanceId === c?.instanceId);
    return i >= 0 && gy.slice(i + 1).filter(x => /\bCreature\b/.test(String(defOf(g, x)?.typeLine || '').split('—')[0])).length >= 3 ? null : 'Only with three or more creature cards above it in your graveyard.';
  };
  // b206B: Detective's Satchel (triggers.js keeps the types of permanents each player sacrificed this turn)
  if (/^if you've sacrificed an artifact this turn$/i.test(s.replace(/\u2019/g, "'"))) return (g, pl) => (g.turnTally?.sacTypesB141A?.[pl.playerId] || []).includes('Artifact') && g.turnTally.turn === Number(g.turnNumber || 0) ? null : 'Only if you\u2019ve sacrificed an artifact this turn.';
  if (/^if there are nine or more lands with different names among the basic, sphere, and locus lands you control$/i.test(s))   // b215A: Monument to Perfection
    return (g, pl) => new Set(mine(pl).map(c => defOf(g, c)).filter(d => { const t = String(d?.typeLine || ''); return /\bLand\b/.test(t) && /\b(?:Basic|Sphere|Locus)\b/.test(t); }).map(d => d.name)).size >= 9 ? null : 'Only with nine or more differently named basic, Sphere, and Locus lands.';
  { const c198 = activationPartB198A(s); if (c198) return c198; }   // b198A
  { const c190 = activationPartB190B(s); if (c190) return c190; }   // b190B
  { const c191 = activationPartB191A(s); if (c191) return c191; }   // b191A: Earthlore
  { const c186 = activationPartB186C(s); if (c186) return c186; }   // b186C
  { const c187 = activationPartB187C(s, name); if (c187) return c187; }   // b187C
  if ((m = s.match(/^if (.+)$/i))) {
    const cond = parseCondition(m[1]);
    if (!cond || cond.test === 'always') return null;
    return (g, pl, c) => conditionHolds(g, pl.playerId, cond, { sourceId: c?.instanceId || null, sourceName: defOf(g, c)?.name }) ? null : `Only if ${m[1]}.`;
  }
  return null;
}

/**
 * The extra checks for an ability's "Activate only …" sentences that legal.js does not read: [] when there are none
 * (or legal.js reads them all), null when a part cannot be read.
 */
export function activationOnlyB64R(text, name = '') {
  const out = [];
  for (const m of String(text || '').matchAll(/Activate (?:this ability )?only ([^.]+)\./gi)) {
    if (activationRules(m[0])) continue;   // legal.js reads and enforces it
    for (const part of m[1].split(/,?\s+and only\s+/i)) {
      const chk = partCheck(part, name);
      if (!chk) return null;
      out.push(chk);
    }
  }
  return out;
}

/** Why this ability cannot be activated now because of such a restriction, or null. */
export function activationOnlyReasonB64R(game, player, card, ability, def = null) {
  // b175C: Withering Wisps "Activate no more times each turn than the number of snow Swamps you control." (ops.js counts each activation in card.activatedCount)
  { const lim = String(ability?.text || '').match(/Activate no more times each turn than the number of snow ([A-Z][a-z]+)s you control\./);
    if (game && player && lim) {
      const n = (player.deck?.battlefield || []).filter(c => (c.controllerId || player.playerId) === player.playerId && /\bSnow\b/.test(defOf(game, c)?.typeLine || '') && new RegExp(`\\b${lim[1]}\\b`).test(defOf(game, c)?.typeLine || '')).length;
      const used = card?.activatedCount?.[ability.id]?.turn === game.turnNumber ? Number(card.activatedCount[ability.id].n || 0) : 0;
      if (used >= n) return `No more times this turn than the number of snow ${lim[1]}s you control (${n}).`;
    } }
  if (!game || !player || !/Activate (?:this ability )?only/i.test(String(ability?.text || ''))) return null;
  const checks = activationOnlyB64R(ability.text, (def || defOf(game, card))?.name);
  for (const chk of checks || []) {
    const r = chk(game, player, card, ability);
    if (r) return r;
  }
  return null;
}
