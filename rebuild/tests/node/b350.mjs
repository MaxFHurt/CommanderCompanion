// Card rules batch 82 (agent A): each new card played through the real game (effects-b192A.js).
//   node tests/node/b350.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(350);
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
import { castModes, castOptions } from '../../src/game/casting.js';
import { attach } from '../../src/game/attachments.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b192A-def-${++uid}`;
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

const modesFor = (t, i, c) => castOptions(t.game, t.P(i), c, definitionFor(t.game, c));
const good = s => { const r = supported(s); const u = r.unsupported.filter(x => !x.startsWith('Static')); check(`${s.name} is automatic`, !u.length, JSON.stringify(u)); };
const yes = d => (d.options?.some(o => o.id === 'yes') ? 'yes' : undefined);
const C = (t, i, name, p, tough, type = 'Creature — Bear', text = '', x = {}) => perm(t, i, name, type, text, { p: String(p), t: String(tough), ...x });

section('Odric, Lunarch Marshal');
{
  const t = base(); main(t);
  const s = oracle('Odric, Lunarch Marshal', 'Legendary Creature — Human Soldier', 'At the beginning of each combat, creatures you control gain first strike until end of turn if a creature you control has first strike. The same is true for flying, deathtouch, double strike, haste, hexproof, indestructible, lifelink, menace, reach, skulk, trample, and vigilance.', { p: '3', t: '3' });
  good(s);
  const o = mk(t, 0, 'battlefield', s);
  const flyer = C(t, 0, 'Bird', 1, 1, 'Creature — Bird', 'Flying', { keywords: ['Flying'] }), other = C(t, 0, 'Cub', 2, 2), foe = C(t, 1, 'Snake', 1, 1, 'Creature — Snake', 'Deathtouch', { keywords: ['Deathtouch'] });
  fire(t, { type: 'begin-combat', sourceId: null, controllerId: pid(t, 0), playerId: pid(t, 0) });
  check('the others gain flying', cardHasKeyword(live(t, other), definitionFor(t.game, live(t, other)), 'flying', t.game) && cardHasKeyword(live(t, o), definitionFor(t.game, live(t, o)), 'flying', t.game));
  check('nobody gains what only an opponent has, or nobody has', !cardHasKeyword(live(t, other), definitionFor(t.game, live(t, other)), 'deathtouch', t.game) && !cardHasKeyword(live(t, other), definitionFor(t.game, live(t, other)), 'first strike', t.game), JSON.stringify(live(t, other).temporaryEffects));
}

section('Return of the Wildspeaker');
{
  const t = base(); main(t);
  const s = oracle('Return of the Wildspeaker', 'Instant', 'Choose one —\n• Draw cards equal to the greatest power among non-Human creatures you control.\n• Non-Human creatures you control get +3/+3 until end of turn.', { cost: '{4}{G}' });
  good(s);
  C(t, 0, 'Cub', 4, 4); C(t, 0, 'Big Man', 9, 9, 'Creature — Human Soldier'); C(t, 1, 'Their Big', 8, 8);
  const before = hand(t);
  cast(t, s, d => (/mode/i.test(d.title || d.prompt || '') ? [0] : undefined));
  check('draws 4 (not the Human, not an opponent\'s)', hand(t) === before + 4, `${hand(t)} ${before}`);
}

section('Vengeful Ancestor');
{
  const t = base(); main(t);
  const s = oracle('Vengeful Ancestor', 'Creature — Spirit Dragon', 'Flying\nWhenever this creature enters or attacks, goad target creature.\nWhenever a goaded creature attacks, it deals 1 damage to its controller.', { p: '3', t: '4', keywords: ['Flying'] });
  good(s);
  const a = mk(t, 0, 'battlefield', s);
  const foe = C(t, 1, 'Ox', 2, 2);
  enter(t, a, pickId(foe));
  const l1 = life(t, 1);
  fire(t, { type: 'attacks', sourceId: foe.instanceId, controllerId: pid(t, 1), playerId: pid(t, 1), defenderId: pid(t, 0) });
  check('the goaded attacker deals 1 damage to its controller', life(t, 1) === l1 - 1, `${life(t, 1)} ${l1}`);
  const calm = C(t, 1, 'Elk', 2, 2);
  fire(t, { type: 'attacks', sourceId: calm.instanceId, controllerId: pid(t, 1), playerId: pid(t, 1), defenderId: pid(t, 0) });
  check('an attacker that is not goaded deals none', life(t, 1) === l1 - 1);
}

section('Past in Flames and Will of the Jeskai');
{
  const t = base(); main(t);
  const s = oracle('Past in Flames', 'Sorcery', 'Each instant and sorcery card in your graveyard gains flashback until end of turn. The flashback cost is equal to its mana cost.\nFlashback {4}{R}', { cost: '{3}{R}', keywords: ['Flashback'] });
  good(s);
  const bolt = mk(t, 0, 'graveyard', oracle('Zap', 'Instant', 'Draw a card.', { cost: '{1}' })), bear = mk(t, 0, 'graveyard', BEAR());
  cast(t, s);
  check('the instant gains flashback', live(t, bolt).grantedFlashback?.turn === t.game.turnNumber && modesFor(t, 0, live(t, bolt)).some(m => m.id === 'flashback'), JSON.stringify([live(t, bolt).grantedFlashback, t.game.turnNumber, modesFor(t, 0, live(t, bolt))]));
  check('the creature card does not', !live(t, bear).grantedFlashback);
  const before = hand(t); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: bolt.instanceId }, t.as(0)); settle(t);
  check('cast with flashback, then exiled', r.ok && zoneOf(t, bolt) === 'exile' && hand(t) === before + 1, `${r.error} ${zoneOf(t, bolt)}`);
  good(oracle('Will of the Jeskai', 'Sorcery', 'Choose one. If you control a commander as you cast this spell, you may choose both instead.\n• Each player may discard their hand and draw five cards.\n• Each instant and sorcery card in your graveyard gains flashback until end of turn. The flashback cost is equal to its mana cost.', { cost: '{3}{R}' }));
}

section('Run Away Together');
{
  const t = base(); main(t);
  const s = oracle('Run Away Together', 'Instant', "Choose two target creatures controlled by different players. Return those creatures to their owners' hands.", { cost: '{1}{U}' });
  good(s);
  const a = C(t, 0, 'Mine', 1, 1), b = C(t, 1, 'Theirs', 1, 1), b2 = C(t, 1, 'Theirs Too', 1, 1);
  cast(t, s, d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined));
  check('one of each player returned', zoneOf(t, a) === 'hand' && zoneOf(t, b) === 'hand' && zoneOf(t, b2) === 'battlefield', `${zoneOf(t, a)} ${zoneOf(t, b)} ${zoneOf(t, b2)}`);
  const c = C(t, 1, 'C', 1, 1);
  cast(t, s, d => (d.kind === 'choose-many' ? [b2.instanceId, c.instanceId] : undefined));
  check('two of the same player: only one of them', [b2, c].filter(x => zoneOf(t, x) === 'hand').length <= 1);
}

section('Mirage Mirror');
{
  const t = base(); main(t);
  const s = oracle('Mirage Mirror', 'Artifact', '{2}: This artifact becomes a copy of target artifact, creature, enchantment, or land until end of turn.', { cost: '{3}' });
  good(s);
  const m = mk(t, 0, 'battlefield', s), ox = C(t, 1, 'Big Ox', 6, 6);
  mana(t); const r = activate(t, m, /copy/, pickId(ox));
  check('it is a copy', r.ok && def(t, live(t, m)) === 'Big Ox', `${r.error} ${def(t, live(t, m))}`);
  t.game.turnNumber += 0; for (let n = 0; n < 40 && t.game.activePlayerId === pid(t, 0); n++) { t.do(0, { type: 'next-phase' }); settle(t); }
  check('and itself again after the turn', def(t, live(t, m)) === 'Mirage Mirror', def(t, live(t, m)));
}

section('Pest Infestation');
{
  const t = base(); main(t);
  const s = oracle('Pest Infestation', 'Sorcery', 'Destroy up to X target artifacts and/or enchantments. Create twice X 1/1 black and green Pest creature tokens with "When this token dies, you gain 1 life."', { cost: '{X}{X}{G}' });
  good(s);
  const a = perm(t, 1, 'Relic', 'Artifact', ''), e = perm(t, 1, 'Ward', 'Enchantment', ''), k = perm(t, 1, 'Keep', 'Artifact', ''), cr = C(t, 1, 'Ox', 2, 2);
  cast(t, s, d => (d.kind === 'number' ? 2 : d.kind === 'choose-many' ? [a.instanceId, e.instanceId] : undefined));
  check('two destroyed', zoneOf(t, a) === 'graveyard' && zoneOf(t, e) === 'graveyard' && zoneOf(t, k) === 'battlefield' && zoneOf(t, cr) === 'battlefield');
  check('four Pests', named(t, 0, 'Pest').length === 4, `${named(t, 0, 'Pest').length}`);
}

section('Call the Coppercoats');
{
  const t = base(); main(t);
  const s = oracle('Call the Coppercoats', 'Instant', 'Strive — This spell costs {1}{W} more to cast for each target beyond the first.\nChoose any number of target opponents. Create X 1/1 white Human Soldier creature tokens, where X is the number of creatures those opponents control.', { cost: '{2}{W}', keywords: ['Strive'] });
  good(s);
  C(t, 1, 'A', 1, 1); C(t, 1, 'B', 1, 1); C(t, 1, 'C', 1, 1); C(t, 0, 'Mine', 1, 1);
  cast(t, s, d => (d.kind === 'choose-many' ? [pid(t, 1)] : undefined));
  check('one token for each creature of the chosen opponent', named(t, 0, 'Soldier').length === 3, `${named(t, 0, 'Soldier').length}`);
}

section('Tree of Perdition');
{
  const t = base(); main(t);
  const s = oracle('Tree of Perdition', 'Creature — Plant', "Defender\n{T}: Exchange target opponent's life total with this creature's toughness.", { p: '0', t: '13', keywords: ['Defender'] });
  good(s);
  const tree = mk(t, 0, 'battlefield', s);
  t.P(1).life = 40;
  const r = activate(t, tree, /Exchange/);
  check('life 13, toughness 40', r.ok && life(t, 1) === 13 && effectiveToughness(live(t, tree), definitionFor(t.game, live(t, tree)), t.game) === 40, `${r.error} ${life(t, 1)} ${effectiveToughness(live(t, tree), definitionFor(t.game, live(t, tree)), t.game)}`);
  check('power unchanged', effectivePower(live(t, tree), definitionFor(t.game, live(t, tree)), t.game) === 0);
}

section('Tempt with Bunnies');
{
  const t = base(); main(t);
  const s = oracle('Tempt with Bunnies', 'Sorcery', 'Tempting Offer — Draw a card and create a 1/1 white Rabbit creature token. Then each opponent may draw a card and create a 1/1 white Rabbit creature token. For each opponent who does, you draw a card and you create a 1/1 white Rabbit creature token.', { cost: '{2}{W}' });
  good(s);
  let h0 = hand(t), h1 = hand(t, 1);
  cast(t, s, yes);
  check('accepted: me 2 cards and 2 Rabbits, them 1 and 1', hand(t) === h0 + 2 && named(t, 0, 'Rabbit').length === 2 && hand(t, 1) === h1 + 1 && named(t, 1, 'Rabbit').length === 1, `${hand(t) - h0} ${named(t, 0, 'Rabbit').length} ${hand(t, 1) - h1} ${named(t, 1, 'Rabbit').length}`);
  h0 = hand(t); h1 = hand(t, 1);
  cast(t, s, d => (d.options?.some(o => o.id === 'no') ? 'no' : undefined));
  check('declined: 1 and nothing', hand(t) === h0 + 1 && named(t, 0, 'Rabbit').length === 3 && hand(t, 1) === h1 && named(t, 1, 'Rabbit').length === 1);
}

section('Archfiend of Depravity');
{
  const t = base(); main(t);
  const s = oracle('Archfiend of Depravity', 'Creature — Demon', "Flying\nAt the beginning of each opponent's end step, that player chooses up to two creatures they control, then sacrifices the rest.", { p: '5', t: '4', keywords: ['Flying'] });
  good(s);
  mk(t, 0, 'battlefield', s);
  const mine = [C(t, 0, 'M1', 1, 1), C(t, 0, 'M2', 1, 1), C(t, 0, 'M3', 1, 1)], theirs = [C(t, 1, 'T1', 1, 1), C(t, 1, 'T2', 1, 1), C(t, 1, 'T3', 1, 1), C(t, 1, 'T4', 1, 1)];
  fire(t, { type: 'end-step', controllerId: pid(t, 1), playerId: pid(t, 1) }, d => (d.kind === 'choose-many' ? [theirs[1].instanceId, theirs[3].instanceId] : undefined));
  check('the opponent keeps two', theirs.map(c => zoneOf(t, c)).join() === 'graveyard,battlefield,graveyard,battlefield', theirs.map(c => zoneOf(t, c)).join());
  check('mine are untouched', mine.every(c => zoneOf(t, c) === 'battlefield'));
  fire(t, { type: 'end-step', controllerId: pid(t, 0), playerId: pid(t, 0) });
  check('not on my end step', mine.every(c => zoneOf(t, c) === 'battlefield'));
}

section('Single Combat');
{
  const t = base(); main(t);
  const s = oracle('Single Combat', 'Sorcery', "Each player chooses a creature or planeswalker they control, then sacrifices the rest. Players can't cast creature or planeswalker spells until the end of your next turn.", { cost: '{3}{W}{W}' });
  good(s);
  const a = C(t, 0, 'M1', 1, 1), b = C(t, 0, 'M2', 1, 1), pw = perm(t, 1, 'Walker', 'Legendary Planeswalker — Jace', '', { loyalty: '3' }), c = C(t, 1, 'T1', 1, 1), art = perm(t, 1, 'Relic', 'Artifact', '');
  cast(t, s, d => (d.options?.some(o => o.id === b.instanceId) ? b.instanceId : d.options?.some(o => o.id === c.instanceId) ? c.instanceId : undefined));
  check('one each is kept', zoneOf(t, a) === 'graveyard' && zoneOf(t, b) === 'battlefield' && zoneOf(t, pw) === 'graveyard' && zoneOf(t, c) === 'battlefield' && zoneOf(t, art) === 'battlefield');
  const spell = mk(t, 0, 'hand', BEAR('Later', { cost: '{1}' }));
  check('no creature spells now', modesFor(t, 0, spell).every(m => !m.legal));
  const fresh = () => mk(t, 0, 'hand', BEAR('Again', { cost: '{1}' }));
  const turnOf = () => t.game.activePlayerId;
  const next = () => { const from = turnOf(); for (let n = 0; n < 60 && turnOf() === from; n++) { const i = t.game.players.findIndex(p => p.playerId === from); t.do(i, { type: 'next-phase' }); settle(t); t.discardIfNeeded?.(i); } };
  next(); check('still not on the opponent\'s turn', modesFor(t, 1, mk(t, 1, 'hand', BEAR('Theirs', { cost: '{1}' }))).every(m => (m.reasons || []).some(r => /Single Combat/.test(r))));
  next(); main(t); check('still not on my next turn', (modesFor(t, 0, fresh())[0]?.reasons || []).some(r => /Single Combat/.test(r)), JSON.stringify([t.game.turnNumber, t.game.activePlayerId === pid(t,0), modesFor(t, 0, fresh())]));
  next(); check('allowed after it', !(modesFor(t, 0, fresh())[0]?.reasons || []).some(r => /Single Combat/.test(r)), `${t.game.turnNumber}`);
}

section('Lethal Scheme');
{
  const t = base(); main(t);
  const s = oracle('Lethal Scheme', 'Instant', 'Convoke\nDestroy target creature or planeswalker. Each creature that convoked this spell connives.', { cost: '{2}{B}{B}', keywords: ['Convoke', 'Connive'] });
  good(s);
  const a = C(t, 0, 'Helper A', 1, 1, 'Creature — Bear', '', { colors: ['B'] }), b = C(t, 0, 'Helper B', 1, 1, 'Creature — Bear', '', { colors: ['B'] }), foe = C(t, 1, 'Ox', 5, 5);
  top(t, 0, [BEAR('Spell1'), BEAR('Spell2'), BEAR('Spell3')]);
  const c = mk(t, 0, 'hand', s);
  for (const col of ['B']) t.edit({ kind: 'mana', playerId: pid(t, 0), color: col, delta: 2, amount: 2 });
  const h = hand(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  settle(t, d => (/convoke/i.test(`${d.title} ${d.prompt}`) ? [a.instanceId, b.instanceId] : d.options?.some(o => o.id === foe.instanceId) ? foe.instanceId : undefined));
  check('cast and destroyed', r.ok && zoneOf(t, foe) === 'graveyard', `${r.error} ${zoneOf(t, foe)}`);
  check('both convokers connived: counters for the nonland discards', Number(live(t, a).counters?.['+1/+1'] || 0) === 1 && Number(live(t, b).counters?.['+1/+1'] || 0) === 1, JSON.stringify([live(t, a).counters, live(t, b).counters, asked.map(d => d.title)]));
  check('a draw and a discard each', hand(t) === h - 1 && gy(t).length >= 3, `${hand(t)} ${h} ${gy(t).length}`);
}

section("Hunter's Insight");
{
  const t = base(); main(t);
  const s = oracle("Hunter's Insight", 'Instant', 'Choose target creature you control. Whenever that creature deals combat damage to a player or planeswalker this turn, draw that many cards.', { cost: '{2}{G}' });
  good(s);
  const a = C(t, 0, 'Ox', 3, 3), b = C(t, 0, 'Cub', 2, 2);
  cast(t, s, pickId(a));
  let h = hand(t);
  fire(t, { type: 'combat-damage-player', sourceId: a.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 3 });
  check('draws 3', hand(t) === h + 3, `${hand(t) - h}`);
  h = hand(t);
  fire(t, { type: 'combat-damage-player', sourceId: b.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 2 });
  check('nothing for another creature', hand(t) === h);
}

section('Aetheric Amplifier');
{
  const t = base(); main(t);
  const s = oracle('Aetheric Amplifier', 'Artifact', '{T}: Add one mana of any color.\n{4}, {T}: Choose one. Activate only as a sorcery.\n• Double the number of each kind of counter on target permanent.\n• Double the number of each kind of counter you have.', { cost: '{3}' });
  good(s);
  const amp = mk(t, 0, 'battlefield', s), ox = C(t, 0, 'Ox', 3, 3);
  t.P(0).poison = 2;
  live(t, ox).counters = { '+1/+1': 2, shield: 1 };
  mana(t); let r = activate(t, amp, /Double/, d => (d.kind === 'choose-many' ? [0] : pickId(ox)(d)));
  check('permanent counters doubled', r.ok && live(t, ox).counters['+1/+1'] === 4 && live(t, ox).counters.shield === 2 && t.P(0).poison === 2, `${r.error} ${JSON.stringify(live(t, ox).counters)}`);
  live(t, amp).tapped = false; mana(t); r = activate(t, amp, /Double/, d => (d.kind === 'choose-many' ? [1] : undefined));
  check('player counters doubled', r.ok && t.P(0).poison === 4 && live(t, ox).counters['+1/+1'] === 4, `${r.error} ${t.P(0).poison}`);
}

section('Gonti, Lord of Luxury');
{
  const t = base(); main(t);
  const s = oracle('Gonti, Lord of Luxury', 'Legendary Creature — Aetherborn Rogue', "Deathtouch\nWhen Gonti enters, look at the top four cards of target opponent's library, exile one of them face down, then put the rest on the bottom of that library in a random order. You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell.", { p: '2', t: '3', keywords: ['Deathtouch'] });
  good(s);
  const g = mk(t, 0, 'battlefield', s);
  const four = top(t, 1, [BEAR('W1'), BEAR('W2'), BEAR('W3'), BEAR('W4')]), n = lib(t, 1).length;
  enter(t, g, d => (d.options?.some(o => o.id === four[2].instanceId) ? four[2].instanceId : undefined));
  const got = live(t, four[2]);
  check('the chosen card is exiled and castable', zoneOf(t, four[2]) === 'exile' && got.playPermission?.playerId === pid(t, 0) && got.playPermission?.anyMana, JSON.stringify(got.playPermission));
  check('the other three are on the bottom', lib(t, 1).length === n - 1 && lib(t, 1).slice(-3).every(c => [four[0], four[1], four[3]].some(x => x.instanceId === c.instanceId)));
}

const many = ids => d => (d.kind === 'choose-many' && d.options.some(o => ids.includes(o.id)) ? ids.filter(id => d.options.some(o => o.id === id)) : undefined);
const optId = id => d => (d.options?.some(o => o.id === id) ? id : undefined);
const AURA = () => card('Test Ward', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.', { cost: '{1}', cmc: 1, keywords: ['Enchant'] });

section('Eerie Ultimatum');
{
  const t = base(); main(t);
  const s = oracle('Eerie Ultimatum', 'Sorcery', 'Return any number of permanent cards with different names from your graveyard to the battlefield.', { cost: '{5}' });
  good(s);
  const host = C(t, 0, 'Host', 2, 2), a = mk(t, 0, 'graveyard', BEAR('Twin')), a2 = mk(t, 0, 'graveyard', BEAR('Twin')), b = mk(t, 0, 'graveyard', LAND()), aura = mk(t, 0, 'graveyard', AURA()), z = mk(t, 0, 'graveyard', card('Zap', 'Instant', 'Draw a card.'));
  cast(t, s, d => (d.kind === 'choose-many' ? d.options.map(o => o.id) : d.options?.some(o => o.id === host.instanceId) ? host.instanceId : undefined));
  check('one of each name returns, not the instant', zoneOf(t, b) === 'battlefield' && [a, a2].filter(c => zoneOf(t, c) === 'battlefield').length === 1 && zoneOf(t, z) === 'graveyard');
  check('the Aura comes back attached', zoneOf(t, aura) === 'battlefield' && live(t, aura).attachedTo, `${zoneOf(t, aura)} ${live(t, aura).attachedTo}`);
}

section('Genesis Wave');
{
  const t = base(); main(t);
  const s = oracle('Genesis Wave', 'Sorcery', "Reveal the top X cards of your library. You may put any number of permanent cards with mana value X or less from among them onto the battlefield. Then put all cards revealed this way that weren't put onto the battlefield into your graveyard.", { cost: '{X}{G}{G}{G}' });
  good(s);
  const [a, big, spell, land, under] = top(t, 0, [BEAR('Small', { cost: '{1}', cmc: 1 }), BEAR('Huge', { cost: '{9}', cmc: 9 }), card('Zap', 'Instant', 'Draw a card.'), LAND(), BEAR('Under')]);
  cast(t, s, d => (d.kind === 'number' ? 4 : d.kind === 'choose-many' ? d.options.map(o => o.id) : undefined));
  check('permanents with mana value 4 or less enter', zoneOf(t, a) === 'battlefield' && zoneOf(t, land) === 'battlefield', `${zoneOf(t, a)} ${zoneOf(t, land)}`);
  check('the rest of the four go to the graveyard', zoneOf(t, big) === 'graveyard' && zoneOf(t, spell) === 'graveyard' && zoneOf(t, under) === 'remainingLibrary', `${zoneOf(t, big)} ${zoneOf(t, spell)} ${zoneOf(t, under)}`);
}

section('Lively Dirge');
{
  const t = base(); main(t);
  const s = oracle('Lively Dirge', 'Sorcery', 'Spree (Choose one or more additional costs.)\n+ {1} — Search your library for a card, put it into your graveyard, then shuffle.\n+ {2} — Return up to two creature cards with total mana value 4 or less from your graveyard to the battlefield.', { cost: '{1}{B}', keywords: ['Spree'] });
  good(s);
  const a = mk(t, 0, 'graveyard', BEAR('Three', { cost: '{3}', cmc: 3 })), b = mk(t, 0, 'graveyard', BEAR('Two', { cost: '{2}', cmc: 2 })), c = mk(t, 0, 'graveyard', BEAR('One', { cost: '{1}', cmc: 1 }));
  cast(t, s, d => (d.options?.some(o => o.label?.startsWith?.('Return')) ? [1] : d.kind === 'choose-many' && d.options.some(o => o.id === a.instanceId) ? [a.instanceId, b.instanceId] : undefined));
  check('over the total: only the first returns', zoneOf(t, a) === 'battlefield' && zoneOf(t, b) === 'graveyard', `${zoneOf(t, a)} ${zoneOf(t, b)} ${asked.map(d => d.prompt).join('|')}`);
}

section("Patriarch's Bidding");
{
  const t = base(); main(t);
  const s = oracle("Patriarch's Bidding", 'Sorcery', 'Each player chooses a creature type. Each player returns all creature cards of a type chosen this way from their graveyard to the battlefield.', { cost: '{3}{B}{B}' });
  good(s);
  const elf = mk(t, 0, 'graveyard', card('Elfy', 'Creature — Elf', '', { p: '1', t: '1' })), gob = mk(t, 0, 'graveyard', card('Gob', 'Creature — Goblin', '', { p: '1', t: '1' })), bear = mk(t, 0, 'graveyard', BEAR());
  const theirs = mk(t, 1, 'graveyard', card('Their Elf', 'Creature — Elf', '', { p: '1', t: '1' }));
  cast(t, s, d => (/Bidding|type/.test(d.prompt) ? (d.playerId === pid(t, 0) ? 'Elf' : 'Goblin') : undefined));
  check('both chosen types return for each player', zoneOf(t, elf) === 'battlefield' && zoneOf(t, gob) === 'battlefield' && zoneOf(t, bear) === 'graveyard' && bf(t, 1).some(c => c.instanceId === theirs.instanceId), `${zoneOf(t, elf)} ${zoneOf(t, gob)} ${zoneOf(t, theirs)}`);
}

section('Wild Magic Surge');
{
  const t = base(); main(t);
  const s = oracle('Wild Magic Surge', 'Instant', 'Destroy target permanent an opponent controls. Its controller reveals cards from the top of their library until they reveal a permanent card that shares a card type with that permanent. They put that card onto the battlefield and the rest on the bottom of their library in a random order.', { cost: '{R}{R}' });
  good(s);
  const relic = perm(t, 1, 'Relic', 'Artifact', '');
  const [x, y, z, w] = top(t, 1, [BEAR('Not'), card('Zap', 'Instant', 'Draw a card.'), card('Found', 'Artifact', ''), BEAR('Under')]);
  const n = lib(t, 1).length;
  cast(t, s, pickId(relic));
  check('destroyed, the first artifact enters under its controller', zoneOf(t, relic) === 'graveyard' && bf(t, 1).some(c => c.instanceId === z.instanceId), `${zoneOf(t, relic)} ${zoneOf(t, z)}`);
  check('the others go to the bottom', lib(t, 1).length === n - 1 && lib(t, 1)[0].instanceId === w.instanceId && lib(t, 1).slice(-2).every(c => [x.instanceId, y.instanceId].includes(c.instanceId)));
}

section('Akiri, Fearless Voyager');
{
  const t = base(); main(t);
  const s = oracle('Akiri, Fearless Voyager', 'Legendary Creature — Kor Warrior', 'Whenever you attack a player with one or more equipped creatures, draw a card.\n{W}: You may unattach an Equipment from a creature you control. If you do, tap that creature and it gains indestructible until end of turn.', { p: '3', t: '3' });
  const u = supported(s).unsupported; check('the activated ability reads', !u.some(x => x.startsWith('Activated')), JSON.stringify(u));
  const a = mk(t, 0, 'battlefield', s), ox = C(t, 0, 'Ox', 2, 2), sword = perm(t, 0, 'Sword', 'Artifact — Equipment', 'Equip {1}');
  attach(t.game, sword.instanceId, ox.instanceId);
  mana(t); const r = activate(t, a, /unattach/, optId(sword.instanceId));
  check('unattached, tapped and indestructible', r.ok && !live(t, sword).attachedTo && live(t, ox).tapped && cardHasKeyword(live(t, ox), definitionFor(t.game, live(t, ox)), 'indestructible', t.game), `${r.error} ${live(t, sword).attachedTo} ${live(t, ox).tapped}`);
}

section('Brudiclad, Telchor Engineer');
{
  const t = base(); main(t);
  const s = oracle('Brudiclad, Telchor Engineer', 'Legendary Artifact Creature — Phyrexian Artificer', 'Creature tokens you control have haste.\nAt the beginning of combat on your turn, create a 2/1 blue Phyrexian Myr artifact creature token. Then you may choose a token you control. If you do, each other token you control becomes a copy of that token.', { p: '4', t: '4' });
  good(s);
  mk(t, 0, 'battlefield', s);
  const big = C(t, 0, 'Wurm', 6, 6, 'Token Creature — Wurm'); live(t, big).token = true;
  const real = C(t, 0, 'Real Bear', 2, 2);
  fire(t, { type: 'begin-combat', sourceId: null, controllerId: pid(t, 0), playerId: pid(t, 0) }, optId(big.instanceId));
  const tokens = bf(t, 0).filter(c => c.token);
  check('the new Myr becomes a Wurm, cards stay', tokens.length === 2 && tokens.every(c => def(t, c) === 'Wurm') && def(t, live(t, real)) === 'Real Bear', `${tokens.map(c => def(t, c))}`);
  check('creature tokens have haste', tokens.every(c => cardHasKeyword(c, definitionFor(t.game, c), 'haste', t.game)), JSON.stringify(tokens.map(c => [def(t, c), c.instanceId, cardHasKeyword(c, definitionFor(t.game, c), 'haste', t.game)])));
}

section('Seize the Spotlight');
{
  const t = base(); main(t);
  const s = oracle('Seize the Spotlight', 'Sorcery', 'Each opponent chooses fame or fortune. For each player who chose fame, gain control of a creature that player controls until end of turn. Untap those creatures and they gain haste until end of turn. For each player who chose fortune, you draw a card and create a Treasure token.', { cost: '{2}{R}' });
  good(s);
  const foe = C(t, 1, 'Ox', 4, 4); live(t, foe).tapped = true;
  cast(t, s, optId('fame'));
  check('taken, untapped, hasty', bf(t, 0).some(c => c.instanceId === foe.instanceId) && !live(t, foe).tapped && cardHasKeyword(live(t, foe), definitionFor(t.game, live(t, foe)), 'haste', t.game), `${zoneOf(t, foe)}`);
  const h = hand(t);
  cast(t, s, optId('fortune'));
  check('fortune: a card and a Treasure', hand(t) === h + 1 && named(t, 0, 'Treasure').length === 1, `${hand(t) - h}`);
}

section('The Eternal Wanderer');
{
  const t = base(); main(t);
  const s = oracle('The Eternal Wanderer', 'Legendary Planeswalker', "No more than one creature can attack The Eternal Wanderer each combat.\n+1: Exile up to one target artifact or creature. Return that card to the battlefield under its owner's control at the beginning of that player's next end step.\n0: Create a 2/2 white Samurai creature token with double strike.\n−4: For each player, choose a creature that player controls. Each player sacrifices all creatures they control not chosen this way.", { loyalty: '6' });
  const u = supported(s).unsupported; check('its loyalty abilities read', !u.some(x => x.startsWith('Activated')), JSON.stringify(u));
  const w = mk(t, 0, 'battlefield', s); live(t, w).counters = { loyalty: 6 };
  const foe = C(t, 1, 'Ox', 4, 4);
  let r = activate(t, w, /Exile up to one/, pickId(foe));
  check('exiled', r.ok && zoneOf(t, foe) === 'exile', `${r.error} ${zoneOf(t, foe)}`);
  fire(t, { type: 'end-step', controllerId: pid(t, 0), playerId: pid(t, 0) });
  check('not at my end step', zoneOf(t, foe) === 'exile');
  fire(t, { type: 'end-step', controllerId: pid(t, 1), playerId: pid(t, 1) });
  check('back at its owner\'s end step', zoneOf(t, foe) === 'battlefield' && bf(t, 1).some(c => c.instanceId === foe.instanceId), zoneOf(t, foe));
  const a = C(t, 0, 'A', 1, 1), b = C(t, 0, 'B', 1, 1), c = C(t, 1, 'C', 1, 1);
  live(t, w).counters.loyalty = 6; live(t, w).loyaltyUsedTurn = undefined; t.game.turnNumber += 2; main(t);
  r = activate(t, w, /For each player/, d => (d.options?.some(o => o.id === b.instanceId) ? b.instanceId : d.options?.some(o => o.id === c.instanceId) ? c.instanceId : undefined));
  check('one creature each is kept', r.ok && zoneOf(t, a) === 'graveyard' && zoneOf(t, b) === 'battlefield' && zoneOf(t, c) === 'battlefield' && zoneOf(t, foe) === 'graveyard', `${r.error} ${zoneOf(t, a)} ${zoneOf(t, b)} ${zoneOf(t, c)} ${zoneOf(t, foe)}`);
}

section('Flame of Anor');
{
  const s = oracle('Flame of Anor', 'Instant', 'Choose one. If you control a Wizard as you cast this spell, you may choose two instead.\n• Target player draws two cards.\n• Destroy target artifact.\n• Flame of Anor deals 5 damage to target creature.', { cost: '{1}{U}{R}' });
  good(s);
  const t = base(); main(t);
  const relic = perm(t, 1, 'Relic', 'Artifact', ''), foe = C(t, 1, 'Ox', 4, 4);
  let max = null;
  cast(t, s, d => { if (d.kind === 'choose-many' && /mode/i.test(d.prompt)) { max = d.max; return [1]; } return pickId(relic)(d); });
  check('one mode without a Wizard', max === 1 && zoneOf(t, relic) === 'graveyard' && zoneOf(t, foe) === 'battlefield', `${max}`);
  C(t, 0, 'Sage', 1, 1, 'Creature — Human Wizard');
  cast(t, s, d => { if (d.kind === 'choose-many' && /mode/i.test(d.prompt)) { max = d.max; return [0, 2]; } return d.options?.some(o => o.id === foe.instanceId) ? foe.instanceId : undefined; });
  check('two with a Wizard', max === 2 && zoneOf(t, foe) === 'graveyard', `${max} ${zoneOf(t, foe)}`);
}

done();
