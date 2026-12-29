// Card rules batch 80 (agent B): each new wording played through the real game (effects-b190B.js).
//   node tests/node/b345.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(345);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword, resolveCombat } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b190B-def-${++uid}`;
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
const src = (t, i, name, text, type = 'Enchantment', x = {}) => perm(t, i, name, type, text, x);
const step = (t, i, phase) => { t.game.activePlayerId = pid(t, i); t.game.phase = phase; };
const red = (n = 'Imp') => SC(n, 'Creature — Imp', '', { p: '3', t: '3', colors: ['R'] });
const comp = (text, name) => compileEffectText(text, { sourceName: name });
const fx = (t, text, name, bindings = {}) => { const r = comp(text, name); applyEffects(t.game, pid(t, 0), r.effects, { onEvent: e => queueTriggers(t.game, e), ...bindings }); settle(t); return r; };
const pickName = re => d => d.options?.find?.(o => re.test(o.label))?.id;

section('Lava Runner: whoever targets it sacrifices a land');
{
  const t = base(); main(t);
  const runner = perm(t, 0, 'Lava Runner', 'Creature — Lizard', 'Haste\nWhenever this creature becomes the target of a spell or ability, that spell or ability\'s controller sacrifices a land of their choice.', { p: '2', t: '2' });
  const land = mk(t, 1, 'battlefield', LAND()), mine = mk(t, 0, 'battlefield', LAND());
  fire(t, { type: 'becomes-target', sourceId: runner.instanceId, controllerId: pid(t, 0), byPlayerId: pid(t, 1), byKind: 'spell', definitionId: runner.definitionId });
  check('the opponent sacrifices a land', !has(bf(t, 1), land) && has(bf(t, 0), mine), JSON.stringify(asked.map(d => d.title)));
}

section('Dermoplasm');
{
  const t = base(); main(t);
  const d = creature(t, 0, 'Dermoplasm', 1, 1, 'Creature — Shapeshifter');
  const m = mk(t, 0, 'hand', SC('Masked', 'Creature — Beast', 'Morph {2}{G}', { p: '4', t: '4' })), plain = mk(t, 0, 'hand', BEAR());
  fx(t, 'you may put a creature card with a morph ability from your hand onto the battlefield face up. If you do, return this creature to its owner\'s hand.', 'Dermoplasm', { sourceId: d.instanceId });
  check('nothing happens without a choice (effects only)', has(bf(t, 0), d));
  const t2 = base(); main(t2);
  const s = perm(t2, 0, 'Dermoplasm', 'Creature — Shapeshifter', 'When this creature is turned face up, you may put a creature card with a morph ability from your hand onto the battlefield face up. If you do, return this creature to its owner\'s hand.', { p: '1', t: '1' });
  const m2 = mk(t2, 0, 'hand', SC('Masked', 'Creature — Beast', 'Morph {2}{G}', { p: '4', t: '4' })); mk(t2, 0, 'hand', BEAR());
  fire(t2, { type: 'turned-face-up', sourceId: s.instanceId, controllerId: pid(t2, 0), definitionId: s.definitionId }, d2 => d2.options?.find?.(o => o.instanceId === m2.instanceId)?.id);
  const offered = asked.flatMap(a => a.options || []).map(o => o.label);
  check('only morph creatures are offered', offered.includes('Masked') && !offered.includes('Cub'), offered.join(','));
  check('the morph creature enters and Dermoplasm returns to hand', has(bf(t2, 0), m2) && !has(bf(t2, 0), s) && has(t2.P(0).deck.hand, s), asked.length);
}

section('Shifty Doppelganger');
{
  const t = base(); main(t); mana(t);
  const s = perm(t, 0, 'Shifty Doppelganger', 'Creature — Shapeshifter', '{3}{U}, Exile this creature: You may put a creature card from your hand onto the battlefield. If you do, that creature gains haste until end of turn. At the beginning of the next end step, sacrifice that creature. If you do, return this card to the battlefield.', { p: '1', t: '1' });
  const big = mk(t, 0, 'hand', BEAR('Big'));
  const r = activate(t, s, /Exile this creature/, d => d.options?.find?.(o => o.instanceId === big.instanceId)?.id);
  check('activates', r.ok, r.error);
  check('exiled as a cost, the card enters with haste', has(t.P(0).deck.exile, s) && has(bf(t, 0), big) && cardHasKeyword(big, definitionFor(t.game, big), 'Haste', t.game));
  fire(t, { type: 'end-step', playerId: pid(t, 0) });
  check('at the end step it is sacrificed and Doppelganger returns', has(gy(t), big) && has(bf(t, 0), s));
}

section('Trade Caravan');
{
  const t = base(); mana(t);
  const c = perm(t, 0, 'Trade Caravan', 'Creature — Human Nomad', 'At the beginning of your upkeep, put a currency counter on this creature.\nRemove two currency counters from this creature: Untap target basic land. Activate only during an opponent\'s upkeep.', { p: '1', t: '1' });
  c.counters = { currency: 2 };
  const l = mk(t, 0, 'battlefield', card('Forest', 'Basic Land — Forest')); l.tapped = true;
  step(t, 0, 'upkeep'); t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const r0 = activate(t, c, /Untap/);
  check('not in your own upkeep', !r0.ok, r0.error);
  step(t, 1, 'upkeep'); t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const r = activate(t, c, /Untap/, d => d.options?.find?.(o => o.instanceId === l.instanceId || o.id === l.instanceId)?.id);
  check('in an opponent\'s upkeep', r.ok, r.error);
  const now = id => bf(t, 0).find(x => x.instanceId === id);
  check('the land untaps and the counters are paid', !now(l.instanceId).tapped && !now(c.instanceId).counters.currency, JSON.stringify(now(c.instanceId).counters));
}

section('Beam me up');
{
  const t = base(); main(t); mana(t);
  const c = mk(t, 0, 'graveyard', card('Boarding Action', 'Sorcery', 'Create a 2/1 red Klingon Warrior creature token with haste.\nBeam me up {2}{R} (You may cast this card from your graveyard for {2}{R} if you also return a creature you control to its owner\'s hand. Then exile this spell.)', { cost: '{1}{R}' }));
  const r0 = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  check('not without a creature to return', !r0.ok, r0.error);
  const bear = creature(t, 0, 'Rider');
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId, mode: 'b190B-beam' }, t.as(0));
  settle(t);
  check('cast from the graveyard', r.ok, r.error);
  check('the creature returns, the token is made, the spell is exiled', has(t.P(0).deck.hand, bear) && named(t, 0, 'Warrior').length === 1 && has(t.P(0).deck.exile, c), `${asked.map(d => d.title)} ${named(t, 0, 'Warrior').length}`);
  for (const n of ['Look at the top two cards of your library. Put one of them into your hand and the other into your graveyard.', 'Draw a card.', 'Distribute two +1/+1 counters among one or two target creatures.'])
    check(`the spell reads without the line: ${n.slice(0, 30)}`, comp(`${n}\nBeam me up {1}{B}`, 'X').supported === comp(n, 'X').supported);
}

section('discard caused by an opponent (Psychic Purge, Mangara\'s Blessing, Guerrilla Tactics)');
{
  const gt = 'Guerrilla Tactics deals 2 damage to any target.\nWhen a spell or ability an opponent controls causes you to discard this card, Guerrilla Tactics deals 4 damage to any target.';
  check('the trigger line is no longer part of the spell', comp(gt, 'Guerrilla Tactics').effects.length === 1, JSON.stringify(comp(gt, 'Guerrilla Tactics').effects));
  const purge = () => card('Psychic Purge', 'Sorcery', 'Psychic Purge deals 1 damage to any target.\nWhen a spell or ability an opponent controls causes you to discard this card, that player loses 5 life.');
  const t = base(); main(t); const c = mk(t, 0, 'hand', purge());
  const l1 = life(t, 1);
  applyEffects(t.game, pid(t, 1), comp('Target player discards a card.').effects, { player0: pid(t, 0), discardCards1: [c.instanceId], onEvent: e => queueTriggers(t.game, e) });
  settle(t, d => d.options?.find?.(o => o.instanceId === c.instanceId)?.id);
  check('an opponent\'s effect: that player loses 5', has(gy(t), c) && life(t, 1) === l1 - 5, `${life(t, 1)} ${has(gy(t), c)}`);
  const t2 = base(); main(t2); const c2 = mk(t2, 0, 'hand', purge()); const l2 = life(t2, 1);
  fire(t2, { type: 'discard', playerId: pid(t2, 0), sourceId: c2.instanceId, definitionId: c2.definitionId, cost: true });
  fire(t2, { type: 'discard', playerId: pid(t2, 0), sourceId: c2.instanceId, definitionId: c2.definitionId });
  fire(t2, { type: 'discard', playerId: pid(t2, 0), sourceId: c2.instanceId, definitionId: c2.definitionId, byController: pid(t2, 0) });
  check('a cost, the cleanup step or your own effect: nothing', life(t2, 1) === l2);
  const t3 = base(); main(t3);
  const m = mk(t3, 0, 'graveyard', card("Mangara's Blessing", 'Instant', 'You gain 5 life.\nWhen a spell or ability an opponent controls causes you to discard this card, you gain 2 life, and you return this card from your graveyard to your hand at the beginning of the next end step.'));
  const h = life(t3, 0);
  fire(t3, { type: 'discard', playerId: pid(t3, 0), sourceId: m.instanceId, definitionId: m.definitionId, byController: pid(t3, 1) });
  check('Blessing: gain 2 now, still in the graveyard', life(t3, 0) === h + 2 && has(gy(t3), m), `${life(t3, 0) - h}`);
  fire(t3, { type: 'end-step', playerId: pid(t3, 1) });
  check('back to hand at the end step', has(t3.P(0).deck.hand, m));
}

section('Conjurer\'s Ban');
{
  const t = base(); main(t);
  const s = card("Conjurer's Ban", 'Sorcery', "Choose a card name. Until your next turn, spells with the chosen name can't be cast and lands with the chosen name can't be played.\nDraw a card.");
  cast(t, s, d => (d.kind === 'text' ? 'Cub' : undefined));
  mana(t, 0); const cub = mk(t, 0, 'hand', BEAR('Cub', { mana_cost: '{1}' }));
  const r = t.ctl.dispatch({ type: 'play', instanceId: cub.instanceId }, t.as(0));
  check('the named spell cannot be cast', !r.ok, r.error);
  t.game.activePlayerId = pid(t, 0); t.game.turnNumber += 2;
  const { turnStartB190B } = await import('../../src/engine/effects-b190B.js');
  turnStartB190B(t.game, pid(t, 0));
  check('the ban ends at your next turn', !(t.game.nameBansB190B || []).length);
}

section('Seraph and Krovikan Vampire');
{
  const t = base(); main(t);
  const s = perm(t, 0, 'Seraph', 'Creature — Angel', 'Flying\nWhenever a creature dealt damage by this creature this turn dies, put that card onto the battlefield under your control at the beginning of the next end step. Sacrifice the creature when you lose control of this creature.', { p: '4', t: '4' });
  const v = creature(t, 1, 'Victim');
  fire(t, { type: 'damage-permanent', sourceId: s.instanceId, targetId: v.instanceId, permanentId: v.instanceId, amount: 1, controllerId: pid(t, 0) });
  die(t, v);
  check('not at once', has(gy(t, 1), v));
  fire(t, { type: 'end-step', playerId: pid(t, 0) });
  check('under your control at the end step', has(bf(t, 0), v), `${has(gy(t, 1), v)}`);
  moveCard(t.game, s.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  const { leashB190B } = await import('../../src/engine/effects-b190B.js'); leashB190B(t.game);
  check('sacrificed when you lose control of Seraph', !has(bf(t, 0), v) && has(gy(t, 1), v));
  const t2 = base(); main(t2);
  const k = perm(t2, 0, 'Krovikan Vampire', 'Creature — Vampire', 'At the beginning of each end step, if a creature dealt damage by this creature this turn died, put that card onto the battlefield under your control. Sacrifice it when you lose control of this creature.', { p: '3', t: '3' });
  const w = creature(t2, 1, 'Prey'), other = creature(t2, 1, 'Other');
  fire(t2, { type: 'combat-damage-creature', sourceId: k.instanceId, targetId: w.instanceId, permanentId: w.instanceId, amount: 3, controllerId: pid(t2, 0) });
  die(t2, w); die(t2, other);
  fire(t2, { type: 'end-step', playerId: pid(t2, 0) });
  check('only the damaged one comes back', has(bf(t2, 0), w) && has(gy(t2, 1), other), JSON.stringify(t2.game.b190Bdied));
}

section('Circle of Protection: Shadow and Samite Ministration');
{
  const t = base(); main(t); mana(t);
  const cop = src(t, 0, 'Circle of Protection: Shadow', '{1}: The next time a creature of your choice with shadow would deal damage to you this turn, prevent that damage.');
  const sh = creature(t, 1, 'Wraith', 3, 3, 'Creature — Wraith', { keywords: ['Shadow'], text: 'Shadow' }); creature(t, 1, 'Plain');
  const r = activate(t, cop, /shadow/, d => d.options?.find?.(o => o.instanceId === sh.instanceId)?.id);
  check('activates', r.ok, r.error);
  const offered = asked.flatMap(a => a.options || []).map(o => o.label);
  check('only shadow creatures', offered.includes('Wraith') && !offered.includes('Plain'), offered.join());
  check('a shield against it', (t.game.damagePrevention || []).some(x => x.sourceId === sh.instanceId && x.oneShot && x.targetId === pid(t, 0)));
  const t2 = base(); main(t2);
  const imp = mk(t2, 1, 'battlefield', red());
  const { preventDamage } = await import('../../src/engine/effects.js');
  cast(t2, card('Samite Ministration', 'Instant', 'Prevent all damage that would be dealt to you this turn by a source of your choice. Whenever damage from a black or red source is prevented this way this turn, you gain that much life.'), d => d.options?.find?.(o => o.instanceId === imp.instanceId || o.id === imp.instanceId)?.id);
  const l = life(t2, 0);
  check('damage from the red source is prevented', preventDamage(t2.game, pid(t2, 0), 3, imp.instanceId) === 0, JSON.stringify(t2.game.damagePrevention));
  check('and you gain that much life', life(t2, 0) === l + 3, `${life(t2, 0) - l}`);
}

section('Guard Dogs');
{
  const t = base(); main(t); mana(t);
  const dog = perm(t, 0, 'Guard Dogs', 'Creature — Dog', '{2}{W}, {T}: Choose a permanent you control. Prevent all combat damage target creature would deal this turn if it shares a color with that permanent.', { p: '2', t: '2' });
  const mine = perm(t, 0, 'Red Relic', 'Artifact', '', { colors: ['R'] }), imp = mk(t, 1, 'battlefield', red()), blue = creature(t, 1, 'Drake', 2, 2, 'Creature — Drake', { colors: ['U'] });
  activate(t, dog, /Choose a permanent/, d => d.options?.find?.(o => o.instanceId === imp.instanceId || o.instanceId === mine.instanceId)?.id);
  check('shares a colour: combat damage prevented', (t.game.damagePrevention || []).some(x => x.sourceId === imp.instanceId && x.b127A?.combatOnly), JSON.stringify([asked.map(a => a.title), t.game.damagePrevention]));
  dog.tapped = false;
  activate(t, dog, /Choose a permanent/, d => d.options?.find?.(o => o.instanceId === blue.instanceId || o.instanceId === mine.instanceId)?.id);
  check('no shared colour: nothing', !(t.game.damagePrevention || []).some(x => x.sourceId === blue.instanceId));
}

section('Energy Vortex');
{
  const t = base(); main(t);
  const v = src(t, 0, 'Energy Vortex', 'As this enchantment enters, choose an opponent.\nAt the beginning of your upkeep, remove all vortex counters from this enchantment.\nAt the beginning of the chosen player\'s upkeep, this enchantment deals 3 damage to that player unless they pay {1} for each vortex counter on this enchantment.\n{X}: Put X vortex counters on this enchantment. Activate only during your upkeep.');
  v.chosenPlayerId = pid(t, 1); v.counters = { vortex: 2 };
  const l = life(t, 1); mana(t, 1); step(t, 1, 'upkeep');
  fire(t, { type: 'upkeep', playerId: pid(t, 1) }, d => (d.options?.some(o => o.id === 'no') ? 'no' : undefined));
  check('asked to pay {2}; declining deals 3', asked.some(d => /\{2\}/.test(d.title)) && life(t, 1) === l - 3, `${life(t, 1) - l} ${asked.map(d => d.title)}`);
  mana(t, 1);
  fire(t, { type: 'upkeep', playerId: pid(t, 1) }, d => (d.options?.some(o => o.id === 'pay') ? 'pay' : undefined));
  check('paying: no damage', life(t, 1) === l - 3, `${life(t, 1) - l}`);
}

section('Psychic Allergy');
{
  const t = base(); main(t);
  const a = src(t, 0, 'Psychic Allergy', "As this enchantment enters, choose a color.\nAt the beginning of each opponent's upkeep, this enchantment deals X damage to that player, where X is the number of nontoken permanents of the chosen color they control.\nAt the beginning of your upkeep, destroy this enchantment unless you sacrifice two Islands.");
  a.chosenColor = 'R';
  mk(t, 1, 'battlefield', red()); mk(t, 1, 'battlefield', red('Imp2')); creature(t, 1, 'Green', 2, 2, 'Creature — Bear', { colors: ['G'] });
  const l = life(t, 1); step(t, 1, 'upkeep');
  fire(t, { type: 'upkeep', playerId: pid(t, 1) });
  check('2 red permanents: 2 damage', life(t, 1) === l - 2, `${life(t, 1) - l}`);
  const isl = [mk(t, 0, 'battlefield', card('Island', 'Basic Land — Island')), mk(t, 0, 'battlefield', card('Island', 'Basic Land — Island'))];
  step(t, 0, 'upkeep');
  fire(t, { type: 'upkeep', playerId: pid(t, 0) }, d => (d.kind === 'choose-many' ? isl.map(c => c.instanceId) : undefined));
  check('two Islands paid: it stays', has(bf(t, 0), a) && isl.every(c => has(gy(t), c)));
  fire(t, { type: 'upkeep', playerId: pid(t, 0) });
  check('no Islands: destroyed', !has(bf(t, 0), a));
}

section('The Fallen');
{
  const t = base(); main(t);
  const f = perm(t, 0, 'The Fallen', 'Creature — Zombie', 'At the beginning of your upkeep, this creature deals 1 damage to each opponent and planeswalker it has dealt damage to this game.', { p: '2', t: '3' });
  const l = life(t, 1), l0 = life(t, 0);
  step(t, 0, 'upkeep'); fire(t, { type: 'upkeep', playerId: pid(t, 0) });
  check('nobody damaged yet', life(t, 1) === l);
  fire(t, { type: 'combat-damage-player', sourceId: f.instanceId, playerId: pid(t, 1), amount: 2, controllerId: pid(t, 0) });
  fire(t, { type: 'upkeep', playerId: pid(t, 0) });
  check('that opponent takes 1', life(t, 1) === l - 1 && life(t, 0) === l0, `${life(t, 1) - l}`);
}

section('Venomous Breath');
{
  const t = base(); main(t);
  const a = creature(t, 0, 'Attacker'), b = creature(t, 1, 'Blocker'), c = creature(t, 1, 'Bystander');
  t.game.phase = 'declare-blockers';
  queueTriggers(t.game, { type: 'blocks', blockerId: b.instanceId, attackerId: a.instanceId, sourceId: b.instanceId, controllerId: pid(t, 1) }); settle(t);
  fx(t, "Choose target creature. At this turn's next end of combat, destroy all creatures that blocked or were blocked by it this turn.", 'Venomous Breath', { target0: a.instanceId, target: a.instanceId });
  check('not yet', has(bf(t, 1), b));
  fire(t, { type: 'end-combat', playerId: pid(t, 0) });
  check('its blocker is destroyed, not the others', !has(bf(t, 1), b) && has(bf(t, 1), c) && has(bf(t, 0), a));
}

section('Grim Repriser');
{
  const t = base(); main(t); mana(t);
  const g = mk(t, 0, 'graveyard', card('Grim Repriser', 'Creature — Zombie Bard', 'Prowess\n{B}{R}: Return this card from your graveyard to the battlefield with a finality counter on it. Activate only if an opponent has been dealt noncombat damage this turn.', { p: '2', t: '1' }));
  const r0 = activate(t, g, /finality/);
  check('not before noncombat damage', !r0.ok, r0.error);
  fire(t, { type: 'combat-damage-player', playerId: pid(t, 1), amount: 2, sourceId: null });
  check('combat damage does not count', !activate(t, g, /finality/).ok);
  fire(t, { type: 'damage-player', playerId: pid(t, 1), amount: 1, sourceId: null, combat: false });
  const r = activate(t, g, /finality/);
  check('after noncombat damage', r.ok && has(bf(t, 0), g), r.error);
}

section('Mind Extraction');
{
  const t = base(); main(t);
  const r = comp("Target player reveals their hand and discards all cards of each of the sacrificed creature's colors.", 'Mind Extraction');
  const a = mk(t, 1, 'hand', red()), b = mk(t, 1, 'hand', BEAR('Bluey', { colors: ['U'] })), c = mk(t, 1, 'hand', BEAR('Grey'));
  applyEffects(t.game, pid(t, 0), r.effects, { player0: pid(t, 1), sacrificedColors: ['R'], onEvent: e => queueTriggers(t.game, e) });
  check('red discarded, the others kept', has(gy(t, 1), a) && !has(gy(t, 1), b) && !has(gy(t, 1), c));
}

section('Happy Hogan');
for (const where of ['second', 'bottom']) {
  const t = base(); main(t);
  const h = perm(t, 0, 'Happy Hogan', 'Legendary Creature — Human Advisor', 'Vigilance\nWhen Happy Hogan enters, the owner of target creature an opponent controls puts it into their library second from the top or on the bottom.', { p: '2', t: '2' });
  const v = creature(t, 1, 'Victim');
  enter(t, h, d => (d.options?.some(o => o.id === where) ? where : d.options?.find?.(o => o.instanceId === v.instanceId || o.id === v.instanceId)?.id));
  const l = lib(t, 1), i = l.findIndex(x => x.instanceId === v.instanceId);
  check(`${where}`, where === 'second' ? i === 1 : i === l.length - 1, `${i} of ${l.length} ${asked.map(d => d.title)}`);
  check('the owner chooses', asked.some(d => d.playerId === pid(t, 1) && d.options?.some(o => o.id === 'second')));
}

section('Shorecrasher Elemental');
{
  const t = base(); main(t); mana(t);
  const s = perm(t, 0, 'Shorecrasher Elemental', 'Creature — Elemental', '{U}: Exile this creature, then return it to the battlefield face down under its owner\'s control.\nMegamorph {4}{U}', { p: '3', t: '3' });
  s.counters = { '+1/+1': 2 };
  const r = activate(t, s, /face down/);
  const c = bf(t, 0).find(x => x.instanceId === s.instanceId);
  check('returns face down as a 2/2 without its counters', r.ok && c?.faceDownKind === 'morph' && effectivePower(c, definitionFor(t.game, c), t.game) === 2 && !c.counters?.['+1/+1'], `${r.error} ${c?.faceDownKind}`);
  check('can be turned face up for its megamorph cost', c?.castFlags?.turnUpCost === '{4}{U}' && c.castFlags.megamorph);
}

section('audit');
for (const [n, type, text] of [
  ['Lava Runner', 'Creature — Lizard', "Haste\nWhenever this creature becomes the target of a spell or ability, that spell or ability's controller sacrifices a land of their choice."],
  ['The Fallen', 'Creature — Zombie', 'At the beginning of your upkeep, this creature deals 1 damage to each opponent and planeswalker it has dealt damage to this game.'],
  ['Trade Caravan', 'Creature — Human Nomad', "At the beginning of your upkeep, put a currency counter on this creature.\nRemove two currency counters from this creature: Untap target basic land. Activate only during an opponent's upkeep."],
]) {
  const rep = analyzeDefinitionSupport(scryfallToDefinition(SC(n, type, text, { p: '1', t: '1' })));
  check(`${n} is automatic`, rep.fullyAutomated, JSON.stringify(rep.unsupported));
}
done();
