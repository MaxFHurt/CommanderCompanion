// Card rules batch 71 (agent A): each wording is played through the real engine (triggers through queueTriggers) and the outcome
// checked, with negative cases.   node tests/node/b317.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(17);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword, combatDamagePowerB134C } from '../../src/engine/combat.js';
import { goadersOf } from '../../src/engine/rules.js';
import { lifeGainAmount } from '../../src/engine/replacements.js';
import { triggerBindings } from '../../src/game/ops.js';

import { settle as flowSettle } from '../../src/game/flow.js';
import { abilityRows } from '../../src/game/legal.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b317-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const bf = (t, i, name, type, text = '', x = {}) => mk(t, i, 'battlefield', SC(name, type, text, x));
const creature = (t, i, name, x = {}) => bf(t, i, name, x.type || 'Creature — Goblin', x.text || '', { p: 2, t: 2, ...x });
const onBf = (t, c) => t.game.players.some(p => p.deck.battlefield.some(k => k.instanceId === c.instanceId));
const supported = (name, type, text) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, type.includes('Creature') ? { p: 2, t: 2 } : {})));
const trig = (t, event) => collectTriggers(t.game, event);

section('Brave the Elements: only white creatures, the chosen colour');
{
  const t = base(); const w = creature(t, 0, 'White', { colors: ['W'] }), g = creature(t, 0, 'Green', { colors: ['G'] }), o = creature(t, 1, 'Theirs', { colors: ['W'] });
  const r = comp('Choose a color. White creatures you control gain protection from the chosen color until end of turn.');
  check('supported', r.supported, JSON.stringify(r.effects));
  applyEffects(t.game, t.P(0).playerId, r.effects, { [r.requirements[0].bind]: 'red' });
  const prot = c => (c.temporaryEffects || []).some(e => e.keyword === 'protection from red');
  check('white creature protected, green and the opponent\'s not', prot(w) && !prot(g) && !prot(o), JSON.stringify([w.temporaryEffects, g.temporaryEffects]));
}
section('Sphinx\'s Tutelage');
{
  const txt = "Target opponent mills two cards. If two nonland cards that share a color were milled this way, repeat this process.";
  const r = comp(txt); check('supported', r.supported);
  const t = base(); top(t, 1, [SC('A', 'Instant', '', { colors: ['U'] }), SC('B', 'Sorcery', '', { colors: ['U', 'R'] }), SC('C', 'Instant', '', { colors: ['U'] }), SC('L', 'Land')]);
  const g0 = t.P(1).deck.graveyard.length; applyEffects(t.game, t.P(0).playerId, r.effects, { player0: t.P(1).playerId });
  check('shared colour repeats once, a land stops it', t.P(1).deck.graveyard.length === g0 + 4, String(t.P(1).deck.graveyard.length - g0));
  const t2 = base(); top(t2, 1, [SC('A', 'Instant', '', { colors: ['U'] }), SC('B', 'Instant', '', { colors: ['R'] })]); const g2 = t2.P(1).deck.graveyard.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { player0: t2.P(1).playerId });
  check('different colours: two cards only', t2.P(1).deck.graveyard.length === g2 + 2);
}
section('Final Act: each opponent loses all counters');
{
  const t = base(); t.P(0).poison = 3; t.P(1).poison = 4; t.P(1).counters.energy = 5; t.P(1).counters.experience = 2; t.P(1).counters.cardsDrawnThisTurn = 2;
  run(t, 'Each opponent loses all counters.');
  check('opponents cleared, you keep yours', t.P(1).poison === 0 && t.P(1).counters.energy === 0 && t.P(1).counters.experience === 0 && t.P(0).poison === 3);
  check('turn tallies are not counters', t.P(1).counters.cardsDrawnThisTurn === 2);
}
section('Martial Impetus');
{
  const t = base(); const mine = creature(t, 1, 'Enchanted'), other = creature(t, 1, 'Other'), atMe = creature(t, 1, 'AtMe');
  const aura = bf(t, 0, 'Martial Impetus', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1 and is goaded.'); aura.attachedTo = mine.instanceId;
  check('the Aura goads for its controller', goadersOf(t.game, mine, t.P(1).playerId).has(t.P(0).playerId));
  check('other creatures are not goaded', goadersOf(t.game, other, t.P(1).playerId).size === 0);
  t.game.combatState = { attackers: [mine, other, atMe].map(c => ({ instanceId: c.instanceId, playerId: t.P(1).playerId, defenderId: c === atMe ? t.P(0).playerId : t.P(2).playerId, targetId: null })), blocks: {} };
  const r = comp("Each other creature that's attacking one of your opponents gets +1/+1 until end of turn."); check('supported', r.supported);
  applyEffects(t.game, t.P(0).playerId, r.effects, { eventCard: mine.instanceId, sourceId: aura.instanceId });
  const d = c => t.game.cardDefinitions[c.definitionId];
  check('the other attacker of my opponent gets +1/+1', effectivePower(other, d(other), t.game) === 3);
  check('not the one attacking me, nor the enchanted one (beyond the Aura)', effectivePower(atMe, d(atMe), t.game) === 2 && !(mine.temporaryEffects || []).some(e => e.kind === 'pt' && e.expires === 'cleanup'));
}
section('Screaming Nemesis');
{
  const txt = "It deals that much damage to any other target. If a player is dealt damage this way, they can't gain life for the rest of the game.";
  const r = comp(txt, 'Screaming Nemesis'); check('supported, not itself', r.supported && r.requirements[0].notSource, JSON.stringify(r));
  const t = base(); const n = creature(t, 0, 'Screaming Nemesis', { text: `Whenever this creature is dealt damage, ${txt[0].toLowerCase()}${txt.slice(1)}` });
  const rows = trig(t, { type: 'damage-permanent', targetId: n.instanceId, amount: 3, sourceId: null, controllerId: t.P(1).playerId });
  check('triggers on damage', rows.length === 1, String(rows.length));
  const l = t.P(1).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: n.instanceId, eventAmount: 3, [r.requirements[0].bind]: t.P(1).playerId });
  check('3 damage, then no life gain ever', t.P(1).life === l - 3 && lifeGainAmount(t.game, t.P(1).playerId, 5) === 0);
  t.game.turnNumber += 5; check('still none turns later; others still gain', lifeGainAmount(t.game, t.P(1).playerId, 5) === 0 && lifeGainAmount(t.game, t.P(2).playerId, 5) === 5);
  const c = creature(t, 2, 'Victim', { t: 9 }); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: n.instanceId, eventAmount: 2, [r.requirements[0].bind]: c.instanceId });
  check('a creature target changes no player', lifeGainAmount(t.game, t.P(2).playerId, 5) === 5);
}
section('Sephiroth');
{
  const txt = 'You may put a cell counter on target creature. Until end of turn, each modified creature you control has base power and toughness 7/5.';
  const r = comp(txt); check('supported', r.supported, JSON.stringify(r.effects));
  for (const yes of [true, false]) {
    const t = base(); const a = creature(t, 0, 'Plain'), b = creature(t, 0, 'Counted'), c = creature(t, 0, 'Other'); b.counters = { '+1/+1': 1 };
    const binds = { [r.requirements[0].bind]: yes, [r.requirements[1].bind]: a.instanceId };
    applyEffects(t.game, t.P(0).playerId, r.effects, binds);
    const d = k => definitionFor(t.game, k);
    check(`${yes ? 'yes' : 'no'}: the already modified one is 8/6`, effectivePower(b, d(b), t.game) === 8 && effectiveToughness(b, d(b), t.game) === 6, `${effectivePower(b, d(b), t.game)}`);
    check(`${yes ? 'yes' : 'no'}: the target ${yes ? 'gets the counter and becomes 7/5' : 'is unchanged'}`, effectivePower(a, d(a), t.game) === (yes ? 7 : 2) && effectivePower(c, d(c), t.game) === 2);
  }
}
section('Coercive Recruiter');
{
  const r = comp('Gain control of target creature until end of turn. Untap that creature. Until end of turn, it gains haste and becomes a Pirate in addition to its other types.');
  check('supported', r.supported, JSON.stringify(r.effects));
  const t = base(); const v = creature(t, 1, 'Victim'); v.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { [r.requirements[0].bind]: v.instanceId });
  check('mine, untapped, haste, Pirate', t.P(0).deck.battlefield.includes(v) && !v.tapped && (v.temporaryEffects || []).some(e => e.keyword === 'haste') && (v.temporaryEffects || []).some(e => JSON.stringify(e).includes('Pirate')), JSON.stringify(v.temporaryEffects));
}
section('Baldin');
{
  const r = comp('Up to one hundred target creatures each get +0/+X until end of turn, where X is the number of cards in your hand.'); check('supported', r.supported);
  const t = base(); const a = creature(t, 0, 'A'), b = creature(t, 1, 'B'), c = creature(t, 0, 'C'); for (let i = 0; i < 3; i++) mk(t, 0, 'hand', SC('H', 'Instant'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  const d = k => t.game.cardDefinitions[k.definitionId];
  check('chosen +0/+3, others not', effectiveToughness(a, d(a), t.game) === 5 && effectiveToughness(b, d(b), t.game) === 5 && effectiveToughness(c, d(c), t.game) === 2 && effectivePower(a, d(a), t.game) === 2);
}
section('Yes Man');
{
  const txt = 'Target opponent gains control of Yes Man. When they do, you draw two cards and put a quest counter on Yes Man. Activate only during your turn.';
  const r = comp(txt, 'Yes Man, Personal Securitron'); check('supported', r.supported, JSON.stringify(r));
  const t = base(); const y = creature(t, 0, 'Yes Man, Personal Securitron'); const h = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: y.instanceId, [r.requirements[0].bind]: t.P(1).playerId });
  check('given away, I drew two, one quest counter', t.P(1).deck.battlefield.includes(y) && t.P(0).deck.hand.length === h + 2 && y.counters.quest === 1, JSON.stringify(y.counters));
  const l = comp('Its owner creates a tapped 1/1 white Soldier creature token for each quest counter on it.'); check('leave line supported', l.supported);
  moveCard(t.game, y.instanceId, 'graveyard');
  applyEffects(t.game, t.P(1).playerId, l.effects, { sourceId: y.instanceId, eventCard: y.instanceId, eventCounters: { quest: 2 } });
  const tok = p => p.deck.battlefield.filter(c => c.token).length;
  check('the owner gets the tokens', tok(t.P(0)) === 2 && tok(t.P(1)) === 0, `${tok(t.P(0))} ${tok(t.P(1))}`);
}
section('Treebeard and The Ooze');
{
  const r = comp('Put that many +1/+1 counters on target Halfling or Treefolk.'); check('supported', r.supported && r.requirements[0].scope === 'target halfling or treefolk creature');
  const t = base(); const a = creature(t, 0, 'Ent', { type: 'Creature — Treefolk' });
  applyEffects(t.game, t.P(0).playerId, r.effects, { [r.requirements[0].bind]: a.instanceId, eventAmount: 3 });
  check('3 counters', a.counters['+1/+1'] === 3);
  const o = comp('Create a Mutagen token for each +1/+1 counter on it.'); check('Ooze supported', o.supported);
  applyEffects(t.game, t.P(0).playerId, o.effects, { eventCounters: { '+1/+1': 2 } });
  check('two Mutagens', t.P(0).deck.battlefield.filter(c => c.token).length === 2);
  const ooze = bf(t, 0, 'The Ooze', 'Legendary Artifact', 'Whenever a creature you control with a +1/+1 counter on it leaves the battlefield, create a Mutagen token for each +1/+1 counter on it.');
  const events = []; const has = creature(t, 0, 'Has'), none = creature(t, 0, 'None'); has.counters = { '+1/+1': 2 };
  for (const c of [has, none]) moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => events.push(e) });
  const fired = events.filter(e => e.type === 'leaves-battlefield').map(e => trig(t, e).filter(x => x.sourceId === ooze.instanceId));
  check('fires for the creature with a counter', fired[0]?.length === 1, JSON.stringify(fired.map(f => f.length)));
  if (fired[1]?.length) { const n0 = t.P(0).deck.battlefield.filter(c => c.token).length; applyEffects(t.game, t.P(0).playerId, o.effects, triggerBindings(t.game, fired[1][0])); check('a creature without counters makes no Mutagen', t.P(0).deck.battlefield.filter(c => c.token).length === n0); }
  check('the trigger knows the counters', triggerBindings(t.game, fired[0][0]).eventCounters?.['+1/+1'] === 2);
}
section('Search for Azcanta');
{
  const r = comp('Surveil 1. Then if you have seven or more cards in your graveyard, you may transform Search for Azcanta.', 'Search for Azcanta'); check('supported', r.supported, JSON.stringify(r));
  const def = { ...SC('Search for Azcanta', 'Legendary Enchantment'), layout: 'transform', card_faces: [{ name: 'Search for Azcanta', type_line: 'Legendary Enchantment', oracle_text: '', mana_cost: '' }, { name: 'Azcanta', type_line: 'Legendary Land', oracle_text: '', mana_cost: '' }] };
  for (const [n, yes, face] of [[2, true, 0], [7, false, 0], [7, true, 1]]) {
    const t = base(); const a = mk(t, 0, 'battlefield', def); for (let i = 0; i < n; i++) mk(t, 0, 'graveyard', SC('G', 'Instant'));
    const binds = { sourceId: a.instanceId }; for (const q of r.requirements) binds[q.bind] = q.kind === 'yes-no' ? yes : { top: [t.P(0).deck.remainingLibrary[0].instanceId], graveyard: [] };
    applyEffects(t.game, t.P(0).playerId, r.effects, binds);
    check(`${n} in graveyard, ${yes ? 'yes' : 'no'}: face ${face}`, Number(a.activeFaceIndex || 0) === face, String(a.activeFaceIndex));
  }
}
section('Bucknard\'s Everfull Purse');
{
  const r = comp('Roll a d4 and create a number of Treasure tokens equal to the result. The player to your right gains control of this artifact.'); check('supported', r.supported);
  const t = base(); const p = bf(t, 0, 'Purse', 'Artifact');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: p.instanceId });
  const n = t.P(0).deck.battlefield.filter(c => c.token).length;
  check('1-4 Treasures for me, the purse goes to the previous player', n >= 1 && n <= 4 && t.P(2).deck.battlefield.includes(p) && !t.P(1).deck.battlefield.includes(p), String(n));
}
section('Master of Cruelties');
{
  const txt = "that player's life total becomes 1. This creature assigns no combat damage this combat.";
  const r = comp(txt); check('supported', r.supported);
  const t = base(); const m = creature(t, 0, 'Master of Cruelties', { text: `This creature can only attack alone.\nWhenever this creature attacks a player and isn't blocked, ${txt}` }), x = creature(t, 0, 'Buddy');
  const rows = trig(t, { type: 'unblocked', sourceId: m.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId, targetId: null });
  if (rows[0]) console.log('  bindings', JSON.stringify(triggerBindings(t.game, rows[0])));
  check('triggers when unblocked', rows.length === 1, String(rows.length));
  t.game.combatState = { attackers: [{ instanceId: m.instanceId, defenderId: t.P(1).playerId, targetId: null }], blocks: {} };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: m.instanceId, defendingPlayer: t.P(1).playerId });
  check('life becomes 1 and no combat damage', t.P(1).life === 1 && m.temporaryEffects.some(e => e.kind === 'no-combat-damage'));
  const ev = { sourceId: m.instanceId, controllerId: t.P(0).playerId, defenderId: t.P(1).playerId };
  check('nothing on the attack itself, nor for a planeswalker attack', !trig(t, { ...ev, type: 'attacks', targetId: null }).length && !trig(t, { ...ev, type: 'unblocked', targetId: x.instanceId }).length);
}
section('Divine Reckoning');
{
  const r = comp('Each player chooses a creature they control. Destroy the rest.'); check('supported', r.supported, JSON.stringify(r));
  const t = base(); const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), c = creature(t, 1, 'C'), d = creature(t, 1, 'D'), e = creature(t, 2, 'E'), art = bf(t, 0, 'Rock', 'Artifact');
  applyEffects(t.game, t.P(0).playerId, r.effects, { [r.requirements[0].bind]: { [t.P(0).playerId]: [a.instanceId], [t.P(1).playerId]: [d.instanceId], [t.P(2).playerId]: [e.instanceId] } });
  check('each keeps the chosen one', [a, d, e, art].every(k => onBf(t, k)) && ![b, c].some(k => onBf(t, k)));
}
section('whole cards read as automatic');
for (const [name, type, text] of [
  ['Brave the Elements', 'Instant', 'Choose a color. White creatures you control gain protection from the chosen color until end of turn.'],
  ["Sphinx's Tutelage", 'Enchantment', "Whenever you draw a card, target opponent mills two cards. If two nonland cards that share a color were milled this way, repeat this process.\n{5}{U}: Draw a card, then discard a card."],
  ['Screaming Nemesis', 'Creature — Spirit', "Haste\nWhenever this creature is dealt damage, it deals that much damage to any other target. If a player is dealt damage this way, they can't gain life for the rest of the game."],
]) { const s = supported(name, type, text); check(name, s.automated ?? s.supported ?? !(s.gaps || []).length, JSON.stringify(s).slice(0, 300)); }

// ---- the same cards through the real game: cast / trigger / activate, answering each question ----
function put(t, i, s, zone = 'battlefield') {
  const d = scryfallToDefinition(s), id = `b317r-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const p = t.P(i), c = p.deck.remainingLibrary.pop();
  Object.assign(c, { definitionId: id, zone, controllerId: p.playerId, ownerId: p.playerId, enteredTurn: 0, controlSinceTurn: 0, counters: d.loyalty ? { loyalty: Number(d.loyalty) } : {}, temporaryEffects: [] });
  const z = zone === 'library' ? p.deck.remainingLibrary : p.deck[zone];
  if (zone === 'library') z.unshift(c); else z.push(c);
  return c;
}
function setup(n = 3) {
  const t = newGame(Array(n).fill('simic')); t.keepAll(); t.autoPass = false;
  for (const p of t.game.players) { p.deck.hand.splice(0).forEach(c => { c.zone = 'graveyard'; }); p.deck.graveyard.splice(0).forEach(c => { c.zone = 'library'; p.deck.remainingLibrary.push(c); }); }
  return t;
}
/** Answers every question; `a` maps a part of the key to an answer (or a function of the decision). Returns the questions asked. */
function settle(t, a = {}) {
  const asked = [];
  for (let n = 0; n < 80; n++) {
    flowSettle(t.game); t.passAll();
    const d = t.decision();
    if (!d) break;
    asked.push(d);
    let v;
    for (const [k, x] of Object.entries(a)) if (d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.allowNone ? null : d.options?.find(o => !o.disabled)?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
  }
  return asked;
}
const mana = (t, i) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(i).playerId, color: c, delta: 20, amount: 20 }); };
const enter = (t, i, s, a) => { const c = put(t, i, s, 'hand'); t.edit({ kind: 'move', instanceId: c.instanceId, to: 'battlefield' }); c.asked = settle(t, a); return c; };
const cast = (t, i, s, a) => { const c = put(t, i, s, 'hand'); mana(t, i); const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(i)); if (!r.ok) throw new Error(`${s.name}: ${r.error}`); c.asked = settle(t, a); return c; };
const activate = (t, i, c, re, a) => { mana(t, i); const row = abilityRows(t.game, t.P(i), c).find(x => re.test(x.ability.text || x.ability.label || '')); if (!row) throw new Error(`no ability ${re}`); const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(i)); if (!r.ok) throw new Error(`activate: ${r.error}`); return settle(t, a); };
const card = (name, type, text = '', x = {}) => ({ ...SC(name, type, text, x), mana_cost: '{1}', cmc: 1 });
const real = (label, fn) => { try { fn(); } catch (e) { check(`${label}: ran`, false, e.stack.split('\n').slice(0, 4).join(' | ')); } };
const defo = (t, c) => definitionFor(t.game, c);
const pt = (t, c) => `${effectivePower(c, defo(t, c), t.game)}/${effectiveToughness(c, defo(t, c), t.game)}`;
const nextCombat = t => { t.ctl.dispatch({ type: 'next-phase' }, t.as(0)); settle(t); };
const attack = (t, list) => { const r = t.ctl.dispatch({ type: 'attack', attacks: list.map(c => ({ instanceId: c.instanceId, defenderId: t.P(1).playerId })) }, t.as(0)); return r; };
const BEAR = card('Test Bear', 'Creature — Bear', '', { p: 2, t: 2 });

section('real game: Brave the Elements');
real('Brave', () => {
  const t = setup(), w = put(t, 0, card('White Bear', 'Creature — Bear', '', { p: 2, t: 2, colors: ['W'] }));
  cast(t, 0, card('Brave the Elements', 'Instant', 'Choose a color. White creatures you control gain protection from the chosen color until end of turn.'), { color: 'red', b139C: 'red' });
  check('the white creature has protection from red', cardHasKeyword(w, defo(t, w), 'protection from red', t.game), JSON.stringify(w.temporaryEffects));
});
section('real game: Divine Reckoning asks each player');
real('Reckoning', () => {
  const t = setup(), a = put(t, 0, BEAR), b = put(t, 0, BEAR), c = put(t, 1, BEAR), d = put(t, 1, BEAR);
  const x = cast(t, 0, card('Divine Reckoning', 'Sorcery', 'Each player chooses a creature they control. Destroy the rest.'), {});
  const alive = k => t.game.players.some(p => p.deck.battlefield.includes(k));
  check('one creature each survives', [a, b].filter(alive).length === 1 && [c, d].filter(alive).length === 1, JSON.stringify(x.asked.map(q => [q.key, q.playerId])));
  check('both players were asked', new Set(x.asked.filter(q => q.kind === 'choose-many').map(q => q.playerId)).size === 2);
});
section('real game: Sphinx\'s Tutelage on a draw, Treebeard on life gain');
real('Tutelage', () => {
  const t = setup(); put(t, 0, card("Sphinx's Tutelage", 'Enchantment', 'Whenever you draw a card, target opponent mills two cards. If two nonland cards that share a color were milled this way, repeat this process.'));
  const g = t.P(1).deck.graveyard.length; cast(t, 0, card('Draw One', 'Instant', 'Draw a card.'), {});
  check('that opponent milled at least two', t.game.players[1].deck.graveyard.length + t.game.players[2].deck.graveyard.length >= g + 2);
});
real('Treebeard', () => {
  const t = setup(), tb = put(t, 0, card('Treebeard, Gracious Host', 'Legendary Creature — Treefolk', 'Whenever you gain life, put that many +1/+1 counters on target Halfling or Treefolk.', { p: 3, t: 5 }));
  put(t, 0, BEAR); cast(t, 0, card('Gain Three', 'Instant', 'You gain 3 life.'), {});
  check('Treebeard gets 3 counters (the only legal target)', tb.counters['+1/+1'] === 3, JSON.stringify(tb.counters));
});
section('real game: Screaming Nemesis is damaged');
real('Nemesis', () => {
  const t = setup(), n = put(t, 0, card('Screaming Nemesis', 'Creature — Spirit', "Whenever this creature is dealt damage, it deals that much damage to any other target. If a player is dealt damage this way, they can't gain life for the rest of the game.", { p: 3, t: 3 }));
  const l = t.P(1).life; const x = cast(t, 0, card('Zap', 'Instant', 'Zap deals 2 damage to target creature.'), { target: d => d.options.find(o => o.id === n.instanceId)?.id ?? d.options.find(o => o.id === t.P(1).playerId)?.id });
  check('the opponent takes 2 and cannot gain life', t.P(1).life === l - 2 && lifeGainAmount(t.game, t.P(1).playerId, 4) === 0, `${l - t.P(1).life} ${JSON.stringify(x.asked.map(q => q.key))}`);
});
section('real game: Sephiroth attacks, saying no to the counter');
for (const yes of [false, true]) real(`Sephiroth ${yes}`, () => {
  const t = setup(), s = put(t, 0, card('Sephiroth, Fallen Hero', 'Legendary Creature — Human Avatar Soldier', 'Whenever Sephiroth attacks, you may put a cell counter on target creature. Until end of turn, each modified creature you control has base power and toughness 7/5.', { p: 7, t: 5 }));
  const m = put(t, 0, BEAR), plain = put(t, 0, BEAR); m.counters = { '+1/+1': 1 };
  nextCombat(t); const r = attack(t, [s]); if (!r.ok) throw new Error(r.error);
  const asked = settle(t, { 'yes-no': yes, target: plain.instanceId });
  check(`${yes}: the modified creature is 8/6 either way`, pt(t, m) === '8/6', pt(t, m));
  check(`${yes}: the target`, pt(t, plain) === (yes ? '7/5' : '2/2'), pt(t, plain));
});
section('real game: Baldin attacks, damage by toughness');
real('Baldin', () => {
  const t = setup(), b = put(t, 0, card('Baldin, Century Herdmaster', 'Legendary Creature — Human Warrior', 'During your turn, each creature assigns combat damage equal to its toughness rather than its power.\nWhenever Baldin attacks, up to one hundred target creatures each get +0/+X until end of turn, where X is the number of cards in your hand.', { p: 0, t: 7 }));
  for (let k = 0; k < 2; k++) put(t, 0, card('H', 'Instant'), 'hand');
  nextCombat(t); const r = attack(t, [b]); if (!r.ok) throw new Error(r.error);
  const asked = settle(t, { multi: d => d.options.filter(o => o.id === b.instanceId).map(o => o.id) });
  check('Baldin is 0/9', pt(t, b) === '0/9', pt(t, b));
  check('and would assign 9', combatDamagePowerB134C(b, defo(t, b), t.game) === 9);
});
section('real game: Master of Cruelties');
real('Cruelties', () => {
  const master = card('Master of Cruelties', 'Creature — Demon', "First strike, deathtouch\nThis creature can only attack alone.\nWhenever this creature attacks a player and isn't blocked, that player's life total becomes 1. This creature assigns no combat damage this combat.", { p: 1, t: 4 });
  const t = setup(), m = put(t, 0, master), b = put(t, 0, BEAR);
  nextCombat(t);
  check('cannot attack with another creature', !attack(t, [m, b]).ok);
  const r = attack(t, [m]); if (!r.ok) throw new Error(r.error);
  for (let k = 0; k < 6; k++) { settle(t); if (t.game.phase === 'postcombat-main') break; t.ctl.dispatch({ type: 'next-phase' }, t.as(0)); }
  check('the defending player ends at 1 life', t.P(1).life === 1, `${t.P(1).life} ${t.game.phase}`);
});
section('real game: Yes Man activates and is given away');
real('Yes Man', () => {
  const t = setup(), y = put(t, 0, card('Yes Man, Personal Securitron', 'Legendary Artifact Creature — Robot', '{T}: Target opponent gains control of Yes Man. When they do, you draw two cards and put a quest counter on Yes Man. Activate only during your turn.\nWild Card — When Yes Man leaves the battlefield, its owner creates a tapped 1/1 white Soldier creature token for each quest counter on it.', { p: 2, t: 2 }));
  const h = t.P(0).deck.hand.length; activate(t, 0, y, /gains control/, { player: t.P(1).playerId });
  check('P1 controls it, I drew two, one quest counter', t.P(1).deck.battlefield.includes(y) && t.P(0).deck.hand.length === h + 2 && y.counters.quest === 1, JSON.stringify(y.counters));
  cast(t, 0, card('Murder It', 'Instant', 'Destroy target creature.'), { target: y.instanceId });
  const soldiers = k => t.P(k).deck.battlefield.filter(c => c.token).length;
  check('it dies: I (the owner) get one Soldier', soldiers(0) === 1 && soldiers(1) === 0, `${soldiers(0)} ${soldiers(1)}`);
});
section('real game: Sephiroth, The Reunion pays its cost');
real('Reunion', () => {
  const t = setup(), s = put(t, 0, card('Sephiroth, Fallen Hero', 'Legendary Creature — Human Avatar Soldier', 'The Reunion — {3}, Sacrifice a modified creature: Return this card from your graveyard to the battlefield tapped.', { p: 7, t: 5 }), 'graveyard');
  const plain = put(t, 0, BEAR), m = put(t, 0, BEAR); m.counters = { '+1/+1': 1 };
  activate(t, 0, s, /Return this card/, {});
  check('the modified creature is sacrificed, not the plain one; Sephiroth returns tapped', t.P(0).deck.battlefield.includes(plain) && !t.P(0).deck.battlefield.includes(m) && t.P(0).deck.battlefield.some(c => c.instanceId === s.instanceId && c.tapped), JSON.stringify(t.P(0).deck.battlefield.map(c => c.instanceId)));
});
done();
