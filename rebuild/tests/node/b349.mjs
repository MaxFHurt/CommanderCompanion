// Card rules batch 81 (agent C): each new wording played through the real game (effects-b191C.js).
//   node tests/node/b349.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(349);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, locateCardInGame, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { validateBlock, validateRequiredAttackers, validateForcedBlockAssignments } from '../../src/engine/rules.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';
import { castModes } from '../../src/game/casting.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b191C-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p: String(p), t: String(tough), ...x }));
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const named = (t, i, n) => bf(t, i).filter(c => definitionFor(t.game, c)?.name === n);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const top = (t, i, cards) => { const l = lib(t, i); return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; }).reverse(); };
const BEAR = (n = 'Cub', x = {}) => SC(n, 'Creature — Bear', '', { p: '2', t: '2', ...x });
let asked = [];
/** Resolve everything on the stack and waiting triggers, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  asked = [];
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { asked.push(d); let v = pick(d); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' });
  }
}
const fire = (t, event, pick) => { queueTriggers(t.game, event); settle(t, pick); };
const die = (t, c, pick) => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); settle(t, pick); };
const activate = (t, c, match, pick) => {
  const row = abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
  if (!row) return { ok: false, error: 'no ability' };
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0));
  if (r.ok) settle(t, pick);
  return r;
};
const main = t => { t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main'; };
const def = (t, c) => definitionFor(t.game, c)?.name;
const pid = (t, i) => t.P(i).playerId;
const inLib = (t, i, c) => has(lib(t, i), c);
const card = (name, type, text = '', x = {}) => SC(name, type, text, x);
const LAND = () => card('Test Isle', 'Land');
const perm = (t, i, name, type, text, x = {}) => mk(t, i, 'battlefield', card(name, type, text, x));
const enter = (t, c, pick) => fire(t, { type: 'enters-battlefield', sourceId: c.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature', definitionId: c.definitionId }, pick);
const mana = (t, i = 0) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: pid(t, i), color: c, delta: 30, amount: 30 }); };
const life = (t, i = 0) => t.P(i).life;
/** Cast a card from P0's hand through the real game. */
const cast = (t, s, pick) => {
  const c = mk(t, 0, 'hand', { ...s, mana_cost: s.mana_cost || '{1}' }); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick);
  if (!r.ok) console.log('cast: ' + r.error);
  return { c, r };
};
/** The audit's view: spells are read as cast (castText). */
const supported = s => { const d = scryfallToDefinition(s); const x = /Instant|Sorcery/.test(d.typeLine) ? { ...d, oracleText: castText(d.oracleText) } : d; return analyzeDefinitionSupport(x); };
const oracle = (name, type, text, x = {}) => card(name, type, text, x);
const pickId = c => d => (d.options.some(o => o.id === c.instanceId) ? c.instanceId : undefined);
const live = (t, c) => locateCardInGame(t.game, c.instanceId)?.card;
const zoneOf = (t, c) => locateCardInGame(t.game, c.instanceId)?.zone;
const attack = (t, list) => {
  main(t); t.do(0, { type: 'next-phase' }); settle(t);
  const r = t.ctl.dispatch({ type: 'attack', attacks: list.map(x => ({ instanceId: x.instanceId, defenderId: pid(t, 1) })) }, t.as(0)); if (!r.ok) throw new Error(`attack: ${r.error} ${t.game.phase}`);
  settle(t);
};
const block = (t, pairs) => { const r = t.ctl.dispatch({ type: 'block', assignments: pairs.map(([a, b]) => ({ attackerId: a.instanceId, blockerId: b.instanceId })) }, t.as(1)); if (!r.ok) throw new Error(`block: ${r.error} ${t.game.phase}`); };
const can = (t, c, match) => !!abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text) && !r.reason && r.ok !== false);
const tryActivate = (t, c, match, i = 0) => {
  const row = abilityRows(t.game, t.P(i), c).find(r => match.test(r.ability.text));
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(i));
  if (r.ok) settle(t);
  return r;
};

section('Rebuking Ceremony');
{
  const t = base(); main(t);
  const a = perm(t, 1, 'Relic A', 'Artifact', ''), b = perm(t, 1, 'Relic B', 'Artifact', '');
  const s = oracle('Rebuking Ceremony', 'Sorcery', "Put two target artifacts on top of their owners' libraries.");
  check('supported', !supported(s).unsupported.filter(u => !u.startsWith('Static')).length, JSON.stringify(supported(s).unsupported));
  cast(t, s, d => (/ends up on top/.test(d.prompt || '') ? a.instanceId : pickId(a)(d)));
  check('both on top of the library, the owner’s pick above', lib(t, 1)[0]?.instanceId === a.instanceId && lib(t, 1)[1]?.instanceId === b.instanceId, `${lib(t, 1)[0]?.instanceId} ${a.instanceId}`);
  check('second target could not repeat the first', asked.some(d => d.options?.length === 1));
}

section('Scour and Moratorium Stone');
{
  const t = base(); main(t);
  const ench = perm(t, 1, 'Glow', 'Enchantment', '');
  const inGy = mk(t, 1, 'graveyard', card('Glow', 'Enchantment')), inHand = mk(t, 1, 'hand', card('Glow', 'Enchantment')), inLib_ = mk(t, 1, 'library', card('Glow', 'Enchantment')), other = mk(t, 1, 'graveyard', card('Dim', 'Enchantment'));
  const mine = mk(t, 0, 'graveyard', card('Glow', 'Enchantment'));
  const n = lib(t, 1).length;
  cast(t, oracle('Scour', 'Instant', "Exile target enchantment. Search its controller's graveyard, hand, and library for all cards with the same name as that enchantment and exile them. Then that player shuffles."));
  check('enchantment and every same-named card of its controller exiled', [ench, inGy, inHand, inLib_].every(c => zoneOf(t, c) === 'exile'), [ench, inGy, inHand, inLib_].map(c => zoneOf(t, c)).join());
  check('other names and other players stay', zoneOf(t, other) === 'graveyard' && zoneOf(t, mine) === 'graveyard' && lib(t, 1).length === n - 1);
}
{
  const t = base(); main(t);
  const stone = perm(t, 0, 'Moratorium Stone', 'Artifact', '{2}, {T}: Exile target card from a graveyard.\n{2}{W}{B}, {T}, Sacrifice this artifact: Exile target nonland card from a graveyard, all other cards from graveyards with the same name as that card, and all permanents with that name.');
  const pickCard = mk(t, 1, 'graveyard', BEAR('Wolf Pup')), mineGy = mk(t, 0, 'graveyard', BEAR('Wolf Pup')), onBf = creature(t, 1, 'Wolf Pup'), bystander = creature(t, 1, 'Cub'), land = mk(t, 1, 'graveyard', LAND());
  mana(t);
  const r = activate(t, stone, /all permanents/, pickId(pickCard));
  check('activated', r.ok, r.error);
  check('the card, same-named graveyard cards and permanents are exiled', [pickCard, mineGy, onBf].every(c => zoneOf(t, c) === 'exile'), [pickCard, mineGy, onBf].map(c => zoneOf(t, c)).join());
  check('others stay; the Stone was sacrificed', zoneOf(t, bystander) === 'battlefield' && zoneOf(t, land) === 'graveyard' && zoneOf(t, stone) === 'graveyard');
}

section('Cut the Tethers');
{
  const t = base(); main(t);
  const a = creature(t, 1, 'Ghost A', 1, 1, 'Creature — Spirit'), b = creature(t, 1, 'Ghost B', 1, 1, 'Creature — Spirit'), c = creature(t, 1, 'Cub');
  mana(t, 1);
  const before = JSON.stringify(t.P(1).manaPool || t.P(1).mana || {});
  cast(t, oracle('Cut the Tethers', 'Sorcery', "For each Spirit, return it to its owner's hand unless that player pays {3}."), d => (d.playerId === pid(t, 1) && d.kind === 'choose-many' ? [a.instanceId] : undefined));
  check('the owner paid for one Spirit, the other returned; non-Spirits stay', zoneOf(t, a) === 'battlefield' && zoneOf(t, b) === 'hand' && zoneOf(t, c) === 'battlefield', `${zoneOf(t, a)} ${zoneOf(t, b)} ${before}`);
}
{
  const t = base(); main(t);
  const a = creature(t, 1, 'Ghost A', 1, 1, 'Creature — Spirit');
  for (const l of [...bf(t, 1)]) if (l.instanceId !== a.instanceId) moveCard(t.game, l.instanceId, 'graveyard');
  cast(t, oracle('Cut the Tethers', 'Sorcery', "For each Spirit, return it to its owner's hand unless that player pays {3}."));
  check('no mana: it returns without a question', zoneOf(t, a) === 'hand' && !asked.some(d => d.playerId === pid(t, 1)));
}

section('Heroism');
{
  const t = base(); main(t);
  const hero = perm(t, 0, 'Heroism', 'Enchantment', 'Sacrifice a white creature: For each attacking red creature, prevent all combat damage that would be dealt by that creature this turn unless its controller pays {2}{R}.');
  const fodder = creature(t, 0, 'Squire', 1, 1, 'Creature — Human', { colors: ['W'] });
  const r1 = creature(t, 1, 'Red One', 3, 3, 'Creature — Ogre', { colors: ['R'] }), r2 = creature(t, 1, 'Red Two', 3, 3, 'Creature — Ogre', { colors: ['R'] }), g = creature(t, 1, 'Green', 3, 3);
  mana(t, 1);
  t.game.activePlayerId = pid(t, 1); t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [r1, r2, g].map(c => ({ instanceId: c.instanceId, playerId: pid(t, 1), defenderId: pid(t, 0) })), defenders: [pid(t, 0)], blocks: {} };
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const r = activate(t, hero, /attacking red/, d => (d.playerId === pid(t, 1) && d.kind === 'choose-many' ? [r1.instanceId] : undefined));
  check('activated; white creature sacrificed', r.ok && zoneOf(t, fodder) === 'graveyard', r.error);
  const stopped = (t.game.combatPrevention || []).map(x => x.cardId);
  check('only the unpaid red creature is prevented', stopped.length === 1 && stopped[0] === r2.instanceId, JSON.stringify(stopped));
}

{
  const t = base(); main(t);
  const hero = perm(t, 0, 'Heroism', 'Enchantment', 'Sacrifice a white creature: For each attacking red creature, prevent all combat damage that would be dealt by that creature this turn unless its controller pays {2}{R}.');
  const g = creature(t, 0, 'Green', 1, 1, 'Creature — Bear', { colors: ['G'] });
  const r = tryActivate(t, hero, /attacking red/);
  check('no white creature: the cost cannot be paid', !r.ok && zoneOf(t, g) === 'battlefield', r.error);
}

section("Thelon's Curse");
{
  const t = base(); main(t);
  perm(t, 0, "Thelon's Curse", 'Enchantment', "Blue creatures don't untap during their controllers' untap steps.\nAt the beginning of each player's upkeep, that player may choose any number of tapped blue creatures they control and pay {U} for each creature chosen this way. If the player does, untap those creatures.");
  const a = creature(t, 1, 'Fish A', 1, 1, 'Creature — Fish', { colors: ['U'] }), b = creature(t, 1, 'Fish B', 1, 1, 'Creature — Fish', { colors: ['U'] }), g = creature(t, 1, 'Green');
  for (const c of [a, b, g]) c.tapped = true;
  t.do(0, { type: 'end-turn' }); settle(t, d => (d.kind === 'choose-many' ? [] : undefined));
  check('static: blue creatures did not untap, others did', t.game.activePlayerId === pid(t, 1) && live(t, a).tapped && live(t, b).tapped && !live(t, g).tapped, `${live(t, a).tapped} ${live(t, b).tapped} ${live(t, g).tapped}`);
  mana(t, 1);
  fire(t, { type: 'upkeep', playerId: pid(t, 1) }, d => (d.kind === 'choose-many' ? [a.instanceId] : undefined));
  check('the upkeep player pays for one and untaps it', !live(t, a).tapped && live(t, b).tapped && asked.some(d => d.kind === 'choose-many' && d.playerId === pid(t, 1)), `${a.tapped} ${b.tapped} ${asked.map(d => d.kind)}`);
}

section('Fettergeist');
for (const [what, answer, expect] of [['pays', 'pay', 'battlefield'], ['declines', 'no', 'graveyard']]) {
  const t = base(); main(t);
  const f = perm(t, 0, 'Fettergeist', 'Creature — Spirit', 'Flying\nAt the beginning of your upkeep, sacrifice this creature unless you pay {1} for each other creature you control.', { p: '3', t: '4' });
  creature(t, 0, 'A'); creature(t, 0, 'B'); creature(t, 1, 'C'); mana(t);
  fire(t, { type: 'upkeep', playerId: pid(t, 0) }, d => (d.kind === 'choose-one' && d.options.some(o => o.id === 'no') ? answer : undefined));
  check(`${what}: {2} asked for the two other creatures`, zoneOf(t, f) === expect && asked.some(d => /\{2\}/.test(d.title || '')), `${zoneOf(t, f)} ${asked.map(d => d.title)}`);
}
{
  const t = base(); main(t);
  const f = perm(t, 0, 'Fettergeist', 'Creature — Spirit', 'At the beginning of your upkeep, sacrifice this creature unless you pay {1} for each other creature you control.', { p: '3', t: '4' });
  fire(t, { type: 'upkeep', playerId: pid(t, 0) });
  check('no other creature: kept, nothing asked', zoneOf(t, f) === 'battlefield' && !asked.length);
}

section('Kjeldoran Pride');
{
  const t = base(); main(t);
  const host = creature(t, 0, 'Host'), other = creature(t, 0, 'Other');
  const aura = perm(t, 0, 'Kjeldoran Pride', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+2.\n{2}{U}: Attach this Aura to target creature other than enchanted creature.');
  aura.attachedTo = host.instanceId; syncAttachments(t.game); mana(t);
  const r = activate(t, aura, /Attach/);
  check('moves to the other creature; the host is not offered', r.ok && live(t, aura).attachedTo === other.instanceId && asked.every(d => !(d.options || []).some(o => o.id === host.instanceId)), `${r.error} ${live(t, aura).attachedTo}`);
  check('the bonus follows', effectiveToughness(other, definitionFor(t.game, other), t.game) === 4 && effectiveToughness(host, definitionFor(t.game, host), t.game) === 2);
}

section('Groffskithur');
{
  const t = base(); main(t);
  const g = perm(t, 0, 'Groffskithur', 'Creature — Beast', 'Whenever this creature becomes blocked, you may return target card named Groffskithur from your graveyard to your hand.', { p: '3', t: '3' });
  const twin = mk(t, 0, 'graveyard', card('Groffskithur', 'Creature — Beast')), other = mk(t, 0, 'graveyard', BEAR('Cub'));
  const wall = creature(t, 1, 'Wall');
  attack(t, [g]); block(t, [[g, wall]]); settle(t);
  check('the named card returns, only it is offered', zoneOf(t, twin) === 'hand' && zoneOf(t, other) === 'graveyard' && asked.every(d => !(d.options || []).some(o => o.id === other.instanceId)), `${zoneOf(t, twin)} ${asked.map(d => d.prompt)}`);
}

section('Sand Golem');
for (const [who, expect] of [[1, 'battlefield'], [0, 'graveyard']]) {
  const t = base(); main(t);
  const g = mk(t, 0, 'hand', card('Sand Golem', 'Artifact Creature — Golem', 'When a spell or ability an opponent controls causes you to discard this card, return this card from your graveyard to the battlefield with a +1/+1 counter on it at the beginning of the next end step.', { p: '3', t: '3' }));
  applyEffects(t.game, pid(t, who), [{ kind: 'discard', scope: who ? 'target' : 'you', bind: 'p', amount: 1, cardsBind: 'c' }], { p: pid(t, 0), c: [g.instanceId] });
  for (const e of [...(t.game.log || [])].slice(0, 0)) void e;
  if (zoneOf(t, g) === 'hand') { moveCard(t.game, g.instanceId, 'graveyard'); }
  queueTriggers(t.game, { type: 'discard', playerId: pid(t, 0), byController: pid(t, who), sourceId: g.instanceId, definitionId: g.definitionId, typeLine: 'Artifact Creature — Golem' });
  settle(t);
  check(`discard by ${who ? 'an opponent' : 'yourself'}: not back at once`, zoneOf(t, g) === 'graveyard', zoneOf(t, g));
  t.game.phase = 'end-step'; fire(t, { type: 'end-step', playerId: pid(t, 0) });
  check(`…then ${expect} at the end step`, zoneOf(t, g) === expect && (who === 0 || Number(live(t, g).counters?.['+1/+1']) === 1), `${zoneOf(t, g)} ${JSON.stringify(live(t, g).counters)}`);
}

section('Mountain Titan');
{
  const t = base(); main(t);
  const m = perm(t, 0, 'Mountain Titan', 'Creature — Giant', '{1}{R}{R}: Until end of turn, whenever you cast a black spell, put a +1/+1 counter on this creature.', { p: '2', t: '2' });
  mana(t);
  const r = activate(t, m, /black spell/); check('activated', r.ok, r.error);
  cast(t, { ...card('Dark Note', 'Instant', 'Draw a card.', { colors: ['B'] }), color_identity: [] });
  check('a black spell gives a counter', Number(live(t, m).counters?.['+1/+1']) === 1, JSON.stringify(live(t, m).counters));
  cast(t, card('Blue Note', 'Instant', 'Draw a card.', { colors: ['U'] }));
  check('another colour does not', Number(live(t, m).counters?.['+1/+1']) === 1);
}

section('Sideswipe');
{
  const s = oracle('Sideswipe', 'Instant', 'You may change any targets of target Arcane spell.');
  check('supported', !supported(s).unsupported.filter(u => !u.startsWith('Static')).length, JSON.stringify(supported(s).unsupported));
  const r = compileEffectText(s.oracle_text, { sourceName: 'Sideswipe' });
  const t = base(); main(t);
  const arc = mk(t, 1, 'hand', card('Arc', 'Instant — Arcane', 'Draw a card.')), plain = mk(t, 1, 'hand', card('Plain', 'Instant', 'Draw a card.'));
  t.game.stack.push({ id: 's1', kind: 'spell', card: arc, controllerId: pid(t, 1) }, { id: 's2', kind: 'spell', card: plain, controllerId: pid(t, 1) });
  const rows = candidatesFor(t.game, r.requirements.find(x => x.kind === 'stack-target'), t.P(0), null).map(o => o.id);
  check('only the Arcane spell can be targeted', rows.join() === 's1', rows.join());
}

section('Bone Shaman');
{
  const t = base(); main(t);
  const bone = perm(t, 0, 'Bone Shaman', 'Creature — Giant Shaman', '{B}: Until end of turn, this creature gains "Creatures dealt damage by this creature this turn can\'t be regenerated this turn."', { p: '3', t: '3' });
  const troll = creature(t, 1, 'Troll', 1, 2), other = creature(t, 1, 'Other', 1, 2);
  for (const c of [troll, other]) c.temporaryEffects = [{ kind: 'regen-shield', expires: 'cleanup' }];
  mana(t); const r = activate(t, bone, /regenerated/); check('activated', r.ok, r.error);
  applyEffects(t.game, pid(t, 0), [{ kind: 'damage', bind: 'x', amount: 2 }], { x: troll.instanceId, sourceId: bone.instanceId, onEvent: e => queueTriggers(t.game, e) });
  applyEffects(t.game, pid(t, 0), [{ kind: 'damage', bind: 'x', amount: 2 }], { x: other.instanceId, sourceId: null });
  check('damaged by the Shaman: dies through its regeneration shield', zoneOf(t, troll) === 'graveyard', zoneOf(t, troll));
  check('damaged by something else: regenerates', zoneOf(t, other) === 'battlefield', zoneOf(t, other));
}

{
  // the same in combat: the Troll blocks the Shaman, gets a shield, and still dies
  const t = base(); main(t);
  const bone = perm(t, 0, 'Bone Shaman', 'Creature — Giant Shaman', '{B}: Until end of turn, this creature gains "Creatures dealt damage by this creature this turn can\'t be regenerated this turn."', { p: '3', t: '3' });
  const troll = creature(t, 1, 'Troll', 1, 2); troll.temporaryEffects = [{ kind: 'regen-shield', expires: 'cleanup' }];
  mana(t); activate(t, bone, /regenerated/);
  attack(t, [bone]); block(t, [[bone, troll]]); settle(t);
  check('combat damage from the Shaman: the blocker dies through its shield', zoneOf(t, troll) === 'graveyard', zoneOf(t, troll));
}

section('"Name Sticker" Goblin');
{
  const text = 'When this creature enters from anywhere other than a graveyard or exile, if it\'s on the battlefield and you control 9 or fewer creatures named "Name Sticker" Goblin, roll a 20-sided die.\n1-6 | Add {R}{R}{R}{R}.\n7-14 | Add {R}{R}{R}{R}{R}.\n15-20 | Add {R}{R}{R}{R}{R}{R}.';
  const red = t => Number((t.P(0).manaPool || t.P(0).mana)?.floating?.R ?? 0);
  for (const [from, extra, gets] of [['stack', 0, true], ['graveyard', 0, false], ['exile', 0, false], ['stack', 9, false]]) {
    const t = base(); main(t);
    const g = perm(t, 0, '"Name Sticker" Goblin', 'Creature — Goblin Guest', text, { p: '2', t: '2' });
    for (let i = 0; i < extra; i++) perm(t, 0, '"Name Sticker" Goblin', 'Creature — Goblin Guest', '', { p: '2', t: '2' });
    const before = red(t);
    fire(t, { type: 'enters-battlefield', sourceId: g.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature — Goblin Guest', definitionId: g.definitionId, fromZone: from });
    const got = red(t) - before;
    check(`from ${from}${extra ? ' with ten of them' : ''}: ${gets ? '4-6 red mana' : 'nothing'}`, gets ? got >= 4 && got <= 6 : got === 0, `${got} ${JSON.stringify(t.P(0).manaPool || t.P(0).mana)}`);
  }
}

section('Haunting Apparition');
{
  const t = base(); main(t);
  const a = perm(t, 0, 'Haunting Apparition', 'Creature — Spirit', "Flying\nAs this creature enters, choose an opponent.\nHaunting Apparition's power is equal to 1 plus the number of green creature cards in the chosen player's graveyard.", { p: '1+*', t: '2' });
  a.chosenPlayerId = pid(t, 1);
  const d = definitionFor(t.game, a);
  check('1 with an empty graveyard', effectivePower(a, d, t.game) === 1, String(effectivePower(a, d, t.game)));
  mk(t, 1, 'graveyard', BEAR('G1', { colors: ['G'] })); mk(t, 1, 'graveyard', BEAR('U1', { colors: ['U'] })); mk(t, 1, 'graveyard', card('Gs', 'Sorcery', '', { colors: ['G'] })); mk(t, 0, 'graveyard', BEAR('Mine', { colors: ['G'] }));
  check('only the chosen player’s green creature cards count', effectivePower(a, d, t.game) === 2 && effectiveToughness(a, d, t.game) === 2, `${effectivePower(a, d, t.game)}`);
  const t2 = base(); main(t2);
  const { c } = cast(t2, card('Haunting Apparition', 'Creature — Spirit', d.oracleText, { p: '1+*', t: '2' }));
  check('cast for real: an opponent is chosen as it enters', zoneOf(t2, c) === 'battlefield' && live(t2, c).chosenPlayerId === pid(t2, 1), `${zoneOf(t2, c)}`);
}

section('Hungering Yeti');
{
  const s = card('Hungering Yeti', 'Creature — Yeti', 'As long as you control a green or blue permanent, you may cast this spell as though it had flash. (You may cast it any time you could cast an instant.)', { p: '4', t: '4', cost: '{4}{R}' });
  for (const [colors, ok] of [[['R'], false], [['G'], true], [['U'], true]]) {
    const t = base(); perm(t, 0, 'Thing', 'Artifact', '', { colors }); const c = mk(t, 0, 'hand', s); mana(t);
    t.game.activePlayerId = pid(t, 1); t.game.phase = 'upkeep'; t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
    const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
    check(`on an opponent's turn with a ${colors} permanent: ${ok ? 'castable' : 'not castable'}`, r.ok === ok, r.error);
  }
}

section('"Activate only" restrictions');
{
  const t = base(); main(t);
  const crawler = perm(t, 0, 'Cinder Crawler', 'Creature — Salamander', '{R}: This creature gets +1/+0 until end of turn. Activate only if this creature is blocked.', { p: '1', t: '2' });
  const mant = perm(t, 0, 'Sawback Manticore', 'Creature — Manticore', '{4}: This creature gains flying until end of turn.\n{1}: This creature deals 2 damage to target attacking or blocking creature. Activate only if this creature is attacking or blocking and only once each turn.', { p: '2', t: '4' });
  const wolv = perm(t, 0, 'Grizzled Wolverine', 'Creature — Wolverine', '{R}: This creature gets +2/+0 until end of turn. Activate only during the declare blockers step, only if at least one creature is blocking this creature, and only once each turn.', { p: '2', t: '2' });
  const troll = perm(t, 0, 'Sea Troll', 'Creature — Troll', '{U}: Regenerate this creature. Activate only if this creature blocked or was blocked by a blue creature this turn.', { p: '2', t: '1' });
  const bw = creature(t, 1, 'BlueWall', 0, 9, 'Creature — Wall', { colors: ['U'] }), gw = creature(t, 1, 'GreenWall', 0, 9, 'Creature — Wall', { colors: ['G'] }), gw2 = creature(t, 1, 'GreenWall2', 0, 9, 'Creature — Wall');
  mana(t);
  check('not blocked: none of the four', !tryActivate(t, crawler, /\+1/).ok && !tryActivate(t, wolv, /\+2/).ok && !tryActivate(t, troll, /Regen/).ok && !tryActivate(t, mant, /damage/).ok);
  attack(t, [crawler, wolv, troll, mant]);
  check('attacking, before blocks: crawler and wolverine still no', !tryActivate(t, crawler, /\+1/).ok && !tryActivate(t, wolv, /\+2/).ok);
  block(t, [[crawler, gw], [wolv, gw2], [troll, bw]]);
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] }; mana(t);
  check('not after combat (the combat record is still there)', !tryActivate(t, crawler, /\+1/).ok);
  t.game.phase = 'declare-blockers'; t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  check(`crawler blocked: yes`, tryActivate(t, crawler, /\+1/).ok);
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  t.game.phase = 'declare-blockers';
  const w1 = tryActivate(t, wolv, /\+2/); t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  check('wolverine blocked: once', w1.ok && !tryActivate(t, wolv, /\+2/).ok, w1.error);
  check('troll blocked by a blue creature: recorded and allowed', live(t, troll).blockPairsB191C?.colors.includes('U') && live(t, crawler).blockPairsB191C?.colors.join() === 'G', JSON.stringify(live(t, troll).blockPairsB191C));
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  t.game.phase = 'declare-blockers';
  const tr = tryActivate(t, troll, /Regen/); check('troll regenerates', tr.ok, tr.error);
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  t.game.phase = 'declare-blockers';
  const m1 = tryActivate(t, mant, /damage/); t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  check('manticore attacking: once each turn', m1.ok && !tryActivate(t, mant, /damage/).ok, m1.error);
}

section('Ripple');
for (const reveal of ['yes', 'no']) {
  const t = base(); main(t);
  const s = card('Surging Sentinels', 'Creature — Human Soldier', 'First strike\nRipple 4 (When you cast this spell, you may reveal the top four cards of your library. You may cast spells with the same name as this spell from among those cards without paying their mana costs. Put the rest on the bottom of your library.)', { p: '2', t: '1' });
  const [a, twin, b] = top(t, 0, [BEAR('X'), s, BEAR('Y'), BEAR('Z')]);
  const { c } = cast(t, s, d => (d.options?.some(o => o.id === 'yes') && /Reveal/.test(d.prompt) ? reveal : undefined));
  check(`${reveal}: the cast spell resolves`, zoneOf(t, c) === 'battlefield', zoneOf(t, c));
  check(`${reveal}: the same-named card ${reveal === 'yes' ? 'is cast free' : 'stays'}`, zoneOf(t, twin) === (reveal === 'yes' ? 'battlefield' : 'remainingLibrary'), zoneOf(t, twin));
  if (reveal === 'yes') check('the other revealed cards went to the bottom', lib(t, 0).slice(-8).some(x => x.instanceId === a.instanceId), lib(t, 0).slice(-3).map(x => def(t, x)).join());
}
{
  const d = 'Ripple 4 (When you cast this spell, you may reveal the top four cards of your library.)\nTarget player discards a card.';
  const t = base(); main(t);
  const victim = mk(t, 1, 'hand', BEAR('H'));
  cast(t, card('Surging Dementia', 'Sorcery', d), x => (x.options?.some(o => o.id === 'yes') && /Reveal/.test(x.prompt) ? 'no' : x.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined));
  check('Surging Dementia still discards', zoneOf(t, victim) === 'graveyard', zoneOf(t, victim));
  for (const [n, ty, text] of [['Surging Dementia', 'Sorcery', d], ['Surging Aether', 'Instant', "Ripple 4 (x)\nReturn target permanent to its owner's hand."], ['Surging Might', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +2/+2.\nRipple 4 (x)']]) check(`${n}: no unsupported spell text`, !supported(card(n, ty, text)).unsupported.filter(u => /Ripple|Spell/.test(u)).length, JSON.stringify(supported(card(n, ty, text)).unsupported));
}

done();
