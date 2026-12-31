// Phase 14 batch 92 B: popular by-hand cards, each played through the real game.   node tests/node/b380.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(380);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { candidatesFor, canTarget, protectedFrom } from '../../src/game/requirements.js';
import { castText, effectRunsByItself } from '../../src/game/ops.js';
import { damageStopped } from '../../src/engine/entry.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b380-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const spare = t.P(i).deck.remainingLibrary.find(x => t.game.cardDefinitions[x.definitionId]?.name === 'Forest' && !x.b380);
  const c = spare || t.give(i, 'Forest', zone); if (spare && zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone }); c.b380 = true; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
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
    if (d) { asked.push(d); let v = pick(d); if (process.env.DBG) console.log("Q", d.kind, d.title, d.prompt, d.options && d.options.map(o => o.id + ":" + o.label).join(), "->", JSON.stringify(v)); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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


const step = (t, i) => { t.game.activePlayerId = pid(t, i); };
import { declareAttack, declareBlocks } from '../../src/game/flow.js';
import { validateBlockAssignments } from '../../src/engine/rules.js';
import { lifeGainAmount } from '../../src/engine/replacements.js';
const auto = s => { const d = scryfallToDefinition(s); const r = analyzeDefinitionSupport(d); return r.unsupported.filter(u => !u.startsWith('Static')).length; };

section('Gilded Drake');
const DRAKE = card('Gilded Drake', 'Creature — Drake', "Flying\nWhen this creature enters, exchange control of this creature and up to one target creature an opponent controls. If you don't or can't make an exchange, sacrifice this creature. This ability still resolves if its target becomes illegal.", { p: '3', t: '3', keywords: ['Flying'] });
{
  const t = base(); const foe = creature(t, 1, 'Theirs', 5, 5);
  const d = mk(t, 0, 'battlefield', DRAKE); enter(t, d, q => q.options?.find(o => o.id === foe.instanceId)?.id);
  check('their creature is yours', has(bf(t, 0), foe));
  check('the Drake is theirs', has(bf(t, 1), d));
}
{
  const t = base(); const d = mk(t, 0, 'battlefield', DRAKE); enter(t, d);
  check('no creature to take: the Drake is sacrificed', has(gy(t, 0), d));
}

for (const how of ['leaves', 'hexproof']) {
  const t = base(); const foe = creature(t, 1, 'Theirs', 5, 5);
  const d = mk(t, 0, 'battlefield', DRAKE);
  queueTriggers(t.game, { type: 'enters-battlefield', sourceId: d.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature', definitionId: d.definitionId });
  for (let n = 0; n < 20 && !(t.game.stack || []).length; n++) { const q = t.decision(); if (q) t.answer(foe.instanceId); else { t.game.flow.priority ||= { holderId: pid(t, 0), passed: [] }; break; } }
  const q = t.decision(); if (q) t.answer(foe.instanceId);
  if (how === 'leaves') moveCard(t.game, foe.instanceId, 'graveyard', {});
  else foe.temporaryEffects = [...(foe.temporaryEffects || []), { kind: 'keyword', keyword: 'Hexproof', enabled: true }];
  settle(t, q2 => foe.instanceId);
  if (how === 'leaves') check('the target left: the Drake is sacrificed', has(gy(t, 0), d));
  else check('the target gained hexproof: no theft', !has(bf(t, 0), foe));
  if (how === 'hexproof') console.log('   (drake on', has(bf(t, 0), d) ? 'your battlefield' : has(gy(t, 0), d) ? 'graveyard' : 'theirs', ')');
}

section('Ink-Eyes');
const INK = card('Ink-Eyes, Servant of Oni', 'Legendary Creature — Rat Ninja', "Whenever Ink-Eyes deals combat damage to a player, you may put target creature card from that player's graveyard onto the battlefield under your control.\n{1}{B}: Regenerate Ink-Eyes.", { p: '5', t: '4' });
{
  const t = base(); main(t);
  const ink = mk(t, 0, 'battlefield', INK);
  const theirs = mk(t, 1, 'graveyard', BEAR('Dead Theirs')), mine = mk(t, 0, 'graveyard', BEAR('Dead Mine'));
  t.game.phase = "combat"; t.game.flow.priority = null; declareAttack(t.game, pid(t, 0), [{ instanceId: ink.instanceId, defenderId: pid(t, 1) }]);
  let opts = null;
  fire(t, { type: 'combat-damage-player', sourceId: ink.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 5, combat: true }, q => { const o = q.options?.find(o => o.id === theirs.instanceId); if (o) { opts = q.options.map(x => x.id); return o.id; } });
  check('only that player\'s creature cards are offered', opts && !opts.includes(mine.instanceId));
  check('it comes back under your control', has(bf(t, 0), theirs));
}

section('Angel of Destiny');
const ANGEL = card('Angel of Destiny', 'Creature — Angel Cleric', 'Flying, double strike\nWhenever a creature you control deals combat damage to a player, you and that player each gain that much life.\nAt the beginning of your end step, if you have at least 15 life more than your starting life total, each player this creature attacked this turn loses the game.', { p: '2', t: '6', keywords: ['Flying'] });
{
  const t = base(); main(t);
  const a = mk(t, 0, 'battlefield', ANGEL);
  const [l0, l1] = [life(t, 0), life(t, 1)];
  fire(t, { type: 'combat-damage-player', sourceId: a.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 2, combat: true });
  check('both gain', life(t, 0) === l0 + 2 && life(t, 1) === l1 + 2);
  t.game.phase = "combat"; t.game.flow.priority = null; declareAttack(t.game, pid(t, 0), [{ instanceId: a.instanceId, defenderId: pid(t, 1) }]);
  t.game.flow.queue = []; t.game.flow.priority = null; t.game.combatState = null;
  fire(t, { type: 'end-step', controllerId: pid(t, 0), playerId: pid(t, 0) });
  check('not enough life: nobody loses', !t.P(1).counters?.lostGame && !t.P(1).eliminated);
  t.P(0).life = 60;
  fire(t, { type: 'end-step', controllerId: pid(t, 0), playerId: pid(t, 0) });
  check('the attacked player loses', !!(t.P(1).counters?.lostGame || t.P(1).eliminated || t.game.status === 'complete'));
  check('you do not', !t.P(0).counters?.lostGame && !t.P(0).eliminated);
}

section('Lux Artillery');
const LUX = card('Lux Artillery', 'Artifact', 'Whenever you cast an artifact creature spell, it gains sunburst. (It enters with a +1/+1 counter on it for each color of mana spent to cast it.)\nAt the beginning of your end step, if there are thirty or more counters among artifacts and creatures you control, this artifact deals 10 damage to each opponent.');
{
  const t = base(); main(t); mk(t, 0, 'battlefield', LUX);
  const { c, r } = cast(t, card('Golemite', 'Artifact Creature — Golem', '', { p: '1', t: '1', cost: '{W}{U}' , cmc: 2 }));
  const on = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('it enters with counters for each colour spent', r.ok && on?.counters?.['+1/+1'] >= 1);
  const l1 = life(t, 1);
  fire(t, { type: 'end-step', controllerId: pid(t, 0), playerId: pid(t, 0) });
  check('under thirty counters: no damage', life(t, 1) === l1);
  on.counters['+1/+1'] = 30;
  fire(t, { type: 'end-step', controllerId: pid(t, 0), playerId: pid(t, 0) });
  check('thirty counters: 10 damage', life(t, 1) === l1 - 10);
}

section('Vexing Puzzlebox');
const BOX = card('Vexing Puzzlebox', 'Artifact', 'Whenever you roll one or more dice, put a number of charge counters on this artifact equal to the result.\n{T}: Add one mana of any color. Roll a d20.\n{T}, Remove 100 charge counters from this artifact: Search your library for an artifact card, put that card onto the battlefield, then shuffle.');
{
  const t = base(); main(t); const b = mk(t, 0, 'battlefield', BOX);
  fire(t, { type: 'die-rolled', playerId: pid(t, 0), controllerId: pid(t, 0), result: 7, amount: 7, sides: 20 });
  check('counters equal to the result', b.counters?.charge === 7);
  fire(t, { type: 'die-rolled', playerId: pid(t, 1), controllerId: pid(t, 1), result: 5, amount: 5, sides: 20 });
  check('not for an opponent\'s roll', b.counters?.charge === 7);
  const r = activate(t, b, /Roll a d20/);
  check('its mana ability rolls and counts', r.ok && b.counters?.charge > 7);
  }

section('Ghost Vacuum');
const VAC = card('Ghost Vacuum', 'Artifact', '{T}: Exile target card from a graveyard.\n{6}, {T}, Sacrifice this artifact: Put each creature card exiled with this artifact onto the battlefield under your control with a flying counter on it. Each of them is a 1/1 Spirit in addition to its other types. Activate only as a sorcery.');
{
  const t = base(); main(t); const v = mk(t, 0, 'battlefield', VAC);
  const dead = mk(t, 1, 'graveyard', BEAR('Big', { p: '6', t: '6' }));
  activate(t, v, /Exile target card/, q => q.options?.find(o => o.id === dead.instanceId)?.id);
  v.tapped = false; mana(t);
  const r = activate(t, v, /Put each creature/);
  const on = bf(t, 0).find(x => x.instanceId === dead.instanceId);
  check('it returns under your control', r.ok && !!on);
  check('1/1 flying Spirit and still a Bear', on && effectivePower(on, definitionFor(t.game, on), t.game) === 1 && effectiveToughness(on, definitionFor(t.game, on), t.game) === 1 && cardHasKeyword(on, definitionFor(t.game, on), 'Flying', t.game) && /Spirit/.test(definitionFor(t.game, on).typeLine) && /Bear/.test(definitionFor(t.game, on).typeLine));
  }

section('Ancient Bronze Dragon');
const BRONZE = card('Ancient Bronze Dragon', 'Creature — Elder Dragon', 'Flying\nWhenever this creature deals combat damage to a player, roll a d20. When you do, put X +1/+1 counters on each of up to two target creatures, where X is the result.', { p: '7', t: '7' });
{
  const t = base(); const d = mk(t, 0, 'battlefield', BRONZE), a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), c = creature(t, 0, 'C');
  fire(t, { type: 'combat-damage-player', sourceId: d.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 7, combat: true }, q => q.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined);
  const n = a.counters?.['+1/+1'];
  check('two creatures get the rolled number', n >= 1 && n <= 20 && b.counters?.['+1/+1'] === n && !c.counters?.['+1/+1']);
}

section('The Lord of Pain');
const PAIN = card('The Lord of Pain', 'Legendary Creature — Demon', "Menace\nYour opponents can't gain life.\nWhenever a player casts their first spell each turn, choose another target player. The Lord of Pain deals damage equal to that spell's mana value to the chosen player.", { p: '5', t: '5', keywords: ['Menace'] });
{
  const t = base(); main(t); mk(t, 0, 'battlefield', PAIN);
  check('opponents cannot gain life', lifeGainAmount(t.game, pid(t, 1), 3) === 0);
  check('you can', lifeGainAmount(t.game, pid(t, 0), 3) === 3);
  const [l0, l1] = [life(t, 0), life(t, 1)];
  let offered = null;
  const { r } = cast(t, card('Trinket', 'Artifact', '', { cost: '{3}', cmc: 3 }), q => { if (q.options?.some(o => o.id === pid(t, 1))) offered = q.options.map(o => o.id); return undefined; });
  check('the other player takes the spell\'s mana value', r.ok && life(t, 1) === l1 - 3 && life(t, 0) === l0);
  check('the caster is not offered', !offered || !offered.includes(pid(t, 0)));
  const l2 = life(t, 1);
  cast(t, card('Trinket Two', 'Artifact', '', { cost: '{2}', cmc: 2 }));
  check('not for the second spell', life(t, 1) === l2);
}

section('Lae\'zel\'s Acrobatics');
const ACRO = card("Lae'zel's Acrobatics", 'Instant', "Exile all nontoken creatures you control, then roll a d20.\n1—9 | Return those cards to the battlefield under their owner's control at the beginning of the next end step.\n10—20 | Return those cards to the battlefield under their owner's control, then exile them again. Return those cards to the battlefield under their owner's control at the beginning of the next end step.", { cost: '{3}{W}', cmc: 4 });
for (const roll of [0.1, 0.9]) {
  const t = base(); main(t); const real = Math.random; const a = creature(t, 0, 'A'), theirs = creature(t, 1, 'T');
  const { r } = cast(t, ACRO, q => { Math.random = () => roll; return undefined; });
  Math.random = real;
  check('cast: my creature is exiled, theirs stays', r.ok && !has(bf(t, 0), a) && has(bf(t, 1), theirs));
  t.game.phase = 'end-step';
  moveEnd(t);
  check('it returns at the next end step', has(bf(t, 0), a));
}
function moveEnd(t) { fire(t, { type: 'end-step', controllerId: pid(t, 0), playerId: pid(t, 0) }); }

section('Mirri');
const MIRRI = card('Mirri, Weatherlight Duelist', 'Legendary Creature — Cat Warrior', "First strike\nWhenever Mirri attacks, each opponent can't block with more than one creature this combat.\nAs long as Mirri is tapped, no more than one creature can attack you each combat.", { p: '3', t: '2', keywords: ['First strike'] });
{
  const t = base(); main(t); const m = mk(t, 0, 'battlefield', MIRRI), x = creature(t, 1, 'X'), y = creature(t, 1, 'Y');
  t.game.phase = "combat"; t.game.flow.priority = null; declareAttack(t.game, pid(t, 0), [{ instanceId: m.instanceId, defenderId: pid(t, 1) }]);
  queueTriggers(t.game, { type: 'attacks', sourceId: m.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) }); settle(t);
  const rows = [{ attackerId: m.instanceId, blockerId: x.instanceId }, { attackerId: m.instanceId, blockerId: y.instanceId }];
  check('two blockers are refused', !validateBlockAssignments({ game: t.game, defender: t.P(1), assignments: rows }).legal);
  check('one blocker is fine', validateBlockAssignments({ game: t.game, defender: t.P(1), assignments: rows.slice(0, 1) }).legal);
}
{
  const t = base(); main(t); const m = mk(t, 0, 'battlefield', MIRRI), x = creature(t, 1, 'X'), y = creature(t, 1, 'Y');
  t.game.activePlayerId = pid(t, 1);
  const rows = [x, y].map(c => ({ instanceId: c.instanceId, defenderId: pid(t, 0) }));
  m.tapped = true;
  let err = ''; try { t.game.phase = "combat"; t.game.flow.priority = null; declareAttack(t.game, pid(t, 1), rows); } catch (e) { err = e.message; }
  check('tapped Mirri: two attackers are refused', /one creature can attack/.test(err));
}

done();
