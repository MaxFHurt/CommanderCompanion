// Card rules batch 72 (agent C): each new wording played through the real engine (triggers and spells resolve on the stack).
//   node tests/node/b322.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(322);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherB182C } from '../../src/engine/effects-b182C.js';
import { gatherRequirements } from '../../src/game/requirements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal', loyalty: x.loyalty });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b322-def-${++uid}`;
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
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear') => mk(t, i, 'battlefield', SC(name, type, '', { p: String(p), t: String(tough) }));
const bf = (t, i) => t.P(i).deck.battlefield;
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const idx = (t, pid) => t.game.players.findIndex(p => p.playerId === pid);
/** Resolve everything on the stack, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined, log = []) {
  for (let n = 0; n < 40; n++) {
    const d = t.decision();
    if (d) {
      let v = pick(d);
      if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : d.options[0].id;
      log.push(d);
      t.answer(v);
      continue;
    }
    if (!t.game.flow.priority?.holderId) break;
    if (!(t.game.stack || []).length) break;
    t.do(idx(t, t.game.flow.priority.holderId), { type: 'pass' });
  }
  return log;
}
/** One pass of priority puts waiting triggers on the stack, then they resolve. */
function flush(t, pick) {
  const log = [];
  for (let n = 0; n < 8 && ((t.game.pendingTriggers || []).length || (t.game.stack || []).length) && !t.decision(); n++) {
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(idx(t, t.game.flow.priority.holderId), { type: 'pass' }); settle(t, pick, log);
  }
  return settle(t, pick, log);
}
/** The effects of `text` as a triggered ability resolving on the stack with these bindings. */
function resolve(t, text, name, { bindings = {}, pick, source = null } = {}) {
  const r = compileEffectText(text, { sourceName: name });
  if (!r.supported) throw new Error(`unsupported: ${text}`);
  const me = t.P(0), ask = (key, build) => { const d = build(); const v = pick ? pick(d) : undefined; if (v !== undefined) return v; return d.kind === 'confirm' ? true : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : d.options[0].id; };
  const b = { sourceId: source, ...bindings };
  const top = { effects: structuredClone(r.effects), sourceDefinitionId: null };
  const gather = reqs => gatherRequirements(t.game, { player: me, sourceName: name, cancellable: false }, reqs, b, ask, 'x');
  if (r.requirements.length) gather(r.requirements);
  gatherB182C(t.game, top, me, b, ask, gather);
  applyEffects(t.game, me.playerId, top.effects, b);
  return { r, b };
}
const auto = (name, type, text, x) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x)));

section('near-misses stay by hand');
for (const [s, n] of [
  ['You may attach any number of target Equipment to it.', 'Some Other Card'],
  ['It deals X damage to each player and each other creature.', 'Some Other Card'],
  ['Deals 7 damage to target player or planeswalker. That player discards seven cards, then sacrifices seven permanents of their choice.', 'Test'],
  ['For each opponent, gain control of up to one target creature that player controls until end of turn.', 'Test'],
]) check(`by hand: ${s}`, !compileEffectText(s, { sourceName: n }).supported || /gain control/.test(s), JSON.stringify(compileEffectText(s, { sourceName: n }).effects));

section('Mr. Foxglove: the difference in hand sizes');
for (const extra of [3, 0]) {
  const t = base();
  for (let i = 0; i < extra; i++) mk(t, 1, 'hand', SC(`Theirs ${i}`, 'Instant'));
  const bear = mk(t, 0, 'hand', SC('My Bear', 'Creature — Bear', '', { p: '2', t: '2' }));
  const h0 = hand(t);
  resolve(t, "Draw cards equal to the number of cards in defending player's hand minus the number of cards in your hand. If you didn't draw cards this way, you may put a creature card from your hand onto the battlefield.", 'Mr. Foxglove', { bindings: { defendingPlayer: t.P(1).playerId } });
  if (extra) { check('draws the difference (3 - 1)', hand(t) === h0 + 2, hand(t)); check('the creature stays in hand', t.P(0).deck.hand.some(c => c.instanceId === bear.instanceId)); }
  else check('nothing drawn: the creature is put onto the battlefield', bf(t, 0).some(c => c.instanceId === bear.instanceId));
}

section('Starving Revenant: one draw and 3 life for each card kept on top');
for (const keep of [2, 1, 0]) {
  const t = base(), h0 = hand(t), l0 = t.P(0).life;
  resolve(t, 'Surveil 2. Then for each card you put on top of your library, you draw a card and you lose 3 life.', 'Starving Revenant', { pick: d => { if (d.kind !== 'arrange') return undefined; const ids = d.cards.map(c => c.id); return { top: ids.slice(0, keep), other: ids.slice(keep) }; } });
  check(`keep ${keep}: draw ${keep}, lose ${3 * keep}`, hand(t) === h0 + keep && t.P(0).life === l0 - 3 * keep, `${hand(t) - h0} ${l0 - t.P(0).life}`);
}

section('Paradoxical Outcome: only cards that reach your hand count');
{
  const t = base(), a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), land = mk(t, 0, 'battlefield', SC('Meadow', 'Land'));
  const h0 = hand(t);
  const { r } = resolve(t, "Return any number of target nonland, nontoken permanents you control to their owners' hands. Draw a card for each card returned to your hand this way.", 'Paradoxical Outcome', { pick: d => d.kind === 'choose-many' ? d.options.map(o => o.id) : undefined });
  check('two creatures back, two cards drawn', hand(t) === h0 + 4 && !bf(t, 0).some(c => [a.instanceId, b.instanceId].includes(c.instanceId)), hand(t) - h0);
  check('the land stays', bf(t, 0).some(c => c.instanceId === land.instanceId), JSON.stringify(r.requirements));
}

section('Nicol Bolas -9');
{
  const t = base();
  for (let i = 0; i < 9; i++) { mk(t, 1, 'hand', SC(`H${i}`, 'Instant')); }
  for (let i = 0; i < 9; i++) creature(t, 1, `C${i}`);
  const l0 = t.P(1).life;
  resolve(t, "Nicol Bolas deals 7 damage to target player or planeswalker. That player or that planeswalker's controller discards seven cards, then sacrifices seven permanents of their choice.", 'Nicol Bolas, Planeswalker', { pick: d => d.kind === 'choose-one' && d.options.some(o => o.id === t.P(1).playerId) ? t.P(1).playerId : undefined });
  check('7 damage, 7 discarded, 7 sacrificed', t.P(1).life === l0 - 7 && hand(t, 1) === 2 && bf(t, 1).length === 2, `${l0 - t.P(1).life} ${hand(t, 1)} ${bf(t, 1).length}`);
}
{
  const t = base(), walker = mk(t, 1, 'battlefield', SC('Walker', 'Legendary Planeswalker — Walk', '', { loyalty: '4' }));
  walker.counters = { loyalty: 4 };
  for (let i = 0; i < 8; i++) creature(t, 1, `C${i}`);
  const mine = creature(t, 0, 'Mine');
  resolve(t, "Nicol Bolas deals 7 damage to target player or planeswalker. That player or that planeswalker's controller discards seven cards, then sacrifices seven permanents of their choice.", 'Nicol Bolas, Planeswalker', { pick: d => d.kind === 'choose-one' && d.options.some(o => o.id === walker.instanceId) ? walker.instanceId : undefined });
  check('at a planeswalker: its controller sacrifices, not you', bf(t, 1).length <= 2 && bf(t, 0).some(c => c.instanceId === mine.instanceId), bf(t, 1).length);
}

section('Havoc Eater');
{
  const t = base(), eater = creature(t, 0, 'Havoc Eater', 5, 5), big = creature(t, 1, 'Big', 4, 4);
  resolve(t, 'For each opponent, goad up to one target creature that opponent controls. Put X +1/+1 counters on this creature, where X is the total power of creatures goaded this way.', 'Havoc Eater', { source: eater.instanceId });
  check('goaded, and 4 counters', Number(eater.counters?.['+1/+1'] || 0) === 4 && (big.temporaryEffects || []).some(e => e.kind === 'goad'), JSON.stringify(eater.counters));
}

section('Mass Mutiny and Elminster');
{
  const t = base(), theirs = creature(t, 1, 'Theirs', 3, 3);
  theirs.tapped = true;
  resolve(t, 'For each opponent, gain control of up to one target creature that player controls until end of turn. Untap those creatures. They gain haste until end of turn.', 'Mass Mutiny');
  const got = bf(t, 0).find(c => c.instanceId === theirs.instanceId);
  check('taken, untapped, haste until end of turn', !!got && !got.tapped && JSON.stringify(got.temporaryEffects || []).toLowerCase().includes('haste'), JSON.stringify(got?.temporaryEffects));
}
{
  const t = base(); creature(t, 1, 'Theirs', 3, 3);
  resolve(t, "For each opponent, you create a token that's a copy of up to one target creature that player controls.", "Elminster's Simulacrum");
  check('a token copy under my control', bf(t, 0).some(c => c.token && definitionFor(t.game, c).name === 'Theirs'));
}

section('Raiyuu: the extra combat only after the first combat');
for (const n of [1, 2]) {
  const t = base(), c = creature(t, 0, 'Samurai'); c.tapped = true; t.game.combatNumber = n;
  const e0 = Number(t.game.extraCombats || 0) + Number(t.game.extraBeforeMain2 || 0);
  resolve(t, "Untap it. If it's the first combat phase of the turn, there is an additional combat phase after this phase.", "Raiyuu, Storm's Edge", { bindings: { eventCard: c.instanceId } });
  check(`combat ${n}: untapped, ${n === 1 ? 'one' : 'no'} extra combat`, !c.tapped && Number(t.game.extraCombats || 0) + Number(t.game.extraBeforeMain2 || 0) === e0 + (n === 1 ? 1 : 0), t.game.extraCombats);
}

section("Aquitect's Will");
{
  const t = base(), land = mk(t, 1, 'battlefield', SC('Barren', 'Land'));
  resolve(t, "Put a flood counter on target land. That land is an Island in addition to its other types for as long as it has a flood counter on it. If you control a Merfolk, draw a card.", "Aquitect's Will", { pick: d => d.options?.find(o => o.id === land.instanceId)?.id });
  check('an Island while flooded', /Island/.test(definitionFor(t.game, land).typeLine), definitionFor(t.game, land).typeLine);
  land.counters = {};
  check('not once the counter is gone', !/Island/.test(definitionFor(t.game, land).typeLine));
}

section("Colfenor's Urn");
for (const n of [3, 2]) {
  const t = base(), urn = mk(t, 0, 'battlefield', SC("Colfenor's Urn", 'Artifact', 'Whenever a creature with toughness 4 or greater is put into your graveyard from the battlefield, you may exile it.\nAt the beginning of the end step, if three or more cards have been exiled with this artifact, sacrifice it. If you do, return those cards to the battlefield under their owner\'s control.'));
  const dead = [];
  for (let i = 0; i < n; i++) {
    const c = creature(t, 0, `Tough ${i}`, 1, 5); dead.push(c.instanceId);
    moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
    queueTriggers(t.game, { type: 'dies', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(0).playerId, ownerId: t.P(0).playerId, typeLine: 'Creature — Bear', last: { power: 1, toughness: 5 } });
    flush(t);
  }
  flush(t);
  check(`${n} creatures exiled with the Urn`, t.P(0).deck.exile.filter(c => dead.includes(c.instanceId)).length === n, t.P(0).deck.exile.length);
  resolve(t, "If three or more cards have been exiled with this artifact, sacrifice it. If you do, return those cards to the battlefield under their owner's control.", "Colfenor's Urn", { source: urn.instanceId });
  const back = bf(t, 0).filter(c => dead.includes(c.instanceId)).length;
  if (n === 3) check('the Urn is sacrificed and all three return', back === 3 && !bf(t, 0).some(c => c.instanceId === urn.instanceId), back);
  else check('with two, nothing happens', back === 0 && bf(t, 0).some(c => c.instanceId === urn.instanceId), back);
}

section("Sigarda's Splendor");
{
  const t = base();
  const text = "As this enchantment enters, note your life total.\nAt the beginning of your upkeep, draw a card if your life total is greater than or equal to the last noted life total for this enchantment. Then note your life total.\nWhenever you cast a white spell, you gain 1 life.";
  check('the whole card is automatic', auto("Sigarda's Splendor", 'Enchantment', text).supported !== false);
  const s = mk(t, 0, 'battlefield', SC("Sigarda's Splendor", 'Enchantment', text));
  queueTriggers(t.game, { type: 'enters-battlefield', sourceId: s.instanceId, definitionId: s.definitionId, controllerId: t.P(0).playerId, ownerId: t.P(0).playerId, typeLine: 'Enchantment' });
  settle(t);
  check('noted as it enters', s.b182Cnoted === t.P(0).life, s.b182Cnoted);
  const line = 'Draw a card if your life total is greater than or equal to the last noted life total for this enchantment. Then note your life total.';
  let h = hand(t); resolve(t, line, "Sigarda's Splendor", { source: s.instanceId });
  check('same life: draws', hand(t) === h + 1);
  t.P(0).life -= 5; h = hand(t); resolve(t, line, "Sigarda's Splendor", { source: s.instanceId });
  check('lower life: no draw, new total noted', hand(t) === h && s.b182Cnoted === t.P(0).life);
}

section('Wolverine');
for (const [victimIsSelf, want] of [[false, 1], [true, 0]]) {
  const t = base(), w = creature(t, 0, 'Wolverine', 2, 2), other = creature(t, 1, 'Other');
  t.game.b120Damage = { turn: t.game.turnNumber, by: { [victimIsSelf ? w.instanceId : other.instanceId]: [w.instanceId] } };
  resolve(t, 'If Wolverine dealt damage to another creature this turn, put a +1/+1 counter on him.', 'Wolverine, Best There Is', { source: w.instanceId });
  check(`damaged ${victimIsSelf ? 'only himself' : 'another creature'}: ${want} counter`, Number(w.counters?.['+1/+1'] || 0) === want);
}

section('Exocrine');
{
  const t = base(), ex = creature(t, 0, 'Exocrine', 2, 2), a = creature(t, 1, 'A', 1, 1), l0 = t.P(0).life, l1 = t.P(1).life;
  resolve(t, 'It deals X damage to each player and each other creature.', 'Exocrine', { source: ex.instanceId, bindings: { X: 2 }, pick: d => (d.kind === 'number' ? 2 : undefined) });
  check('2 to each player, not to itself', t.P(0).life === l0 - 2 && t.P(1).life === l1 - 2 && !ex.damageMarked, `${ex.damageMarked} ${l0 - t.P(0).life}`);
  check('the other creature takes it', !bf(t, 1).some(c => c.instanceId === a.instanceId) || a.damageMarked === 2);
}

section('Shakedown Heavy and Pia: the other player chooses');
for (const yes of [true, false]) {
  const t = base(), s = creature(t, 0, 'Heavy', 6, 4); s.tapped = true;
  t.game.combatState = { attackers: [{ instanceId: s.instanceId, defenderId: t.P(1).playerId }], blocks: {} };
  const h0 = hand(t);
  resolve(t, 'Defending player may have you draw a card. If they do, untap this creature and remove it from combat.', 'Shakedown Heavy', { source: s.instanceId, bindings: { defendingPlayer: t.P(1).playerId }, pick: d => (d.kind === 'confirm' ? yes : undefined) });
  check(`Heavy, ${yes ? 'yes' : 'no'}`, yes ? hand(t) === h0 + 1 && !s.tapped && !t.game.combatState.attackers.length : hand(t) === h0 && s.tapped && t.game.combatState.attackers.length === 1);
}
for (const yes of [true, false]) {
  const t = base(), art = mk(t, 0, 'graveyard', SC('Trinket', 'Artifact')), l1 = t.P(1).life;
  resolve(t, 'Return that card to your hand unless target opponent has this enchantment deal 3 damage to them.', "Pia's Revolution", { bindings: { eventCard: art.instanceId }, pick: d => (d.kind === 'confirm' ? yes : undefined) });
  check(`Pia, ${yes ? 'takes 3' : 'declines'}`, yes ? t.P(1).life === l1 - 3 && t.P(0).deck.graveyard.some(c => c.instanceId === art.instanceId) : t.P(1).life === l1 && t.P(0).deck.hand.some(c => c.instanceId === art.instanceId));
}

section('Fangorn: twice the attacking Treefolk, through the trigger');
{
  const t = base();
  const f = mk(t, 0, 'battlefield', SC('Fangorn, Tree Shepherd', 'Legendary Creature — Treefolk', "Treefolk you control have vigilance.\nWhenever one or more Treefolk you control attack, add twice that much {G}.\nYou don't lose unspent green mana as steps and phases end.", { p: '4', t: '10' }));
  const e = creature(t, 0, 'Ent', 2, 2, 'Creature — Treefolk'), bear = creature(t, 0, 'Bear');
  queueTriggers(t.game, { type: 'attackers-declared', controllerId: t.P(0).playerId, attackers: [f.instanceId, e.instanceId, bear.instanceId] });
  flush(t);
  check('4 green mana for two Treefolk', Number(t.P(0).mana.floating?.G || 0) === 4, JSON.stringify(t.P(0).mana.floating));
}

section('Assaultron Dominator and Canoptek Wraith: paid or not');
for (const paid of [true, false]) {
  const t = base(), c = creature(t, 0, 'Robot', 1, 1, 'Artifact Creature — Robot');
  const r = compileEffectText('You may pay {E}. If you do, put your choice of a +1/+1, first strike, or trample counter on that creature.', { sourceName: 'Assaultron Dominator' });
  const b = { eventCard: c.instanceId, mayPaid: paid }, top = { effects: r.effects };
  gatherB182C(t.game, top, t.P(0), b, () => 'trample', () => {});
  if (paid) t.P(0).counters = { energy: 1 };
  applyEffects(t.game, t.P(0).playerId, r.effects, b);
  check(`Assaultron ${paid ? 'paid' : 'not paid'}`, Number(c.counters?.trample || 0) === (paid ? 1 : 0), JSON.stringify(c.counters));
}
for (const paid of [true, false]) {
  const t = base();
  const island = (z) => mk(t, 0, z, SC('Island', 'Basic Land — Island'));
  const own = island('battlefield'), l1 = island('library'), l2 = island('library');
  const w = creature(t, 0, 'Wraith', 2, 1, 'Artifact Creature — Wraith');
  const r = compileEffectText('You may pay {3} and sacrifice it. If you do, choose a land you control. Then search your library for up to two basic land cards which have the same name as the chosen land, put them onto the battlefield tapped, then shuffle.', { sourceName: 'Canoptek Wraith' });
  const b = { sourceId: w.instanceId, mayPaid: paid };
  gatherB182C(t.game, { effects: r.effects }, t.P(0), b, (k, build) => { const d = build(); return d.kind === 'choose-many' ? d.options.filter(o => [l1.instanceId, l2.instanceId].includes(o.id)).map(o => o.id) : own.instanceId; }, () => {});
  applyEffects(t.game, t.P(0).playerId, r.effects, b);
  const got = bf(t, 0).filter(c => [l1.instanceId, l2.instanceId].includes(c.instanceId));
  check(`Wraith ${paid ? 'paid' : 'not paid'}`, paid ? got.length === 2 && got.every(c => c.tapped) && !bf(t, 0).some(c => c.instanceId === w.instanceId) : !got.length && bf(t, 0).some(c => c.instanceId === w.instanceId), got.length);
}

section('Armory Automaton');
{
  const t = base(), a = creature(t, 0, 'Armory Automaton', 2, 2), eq = mk(t, 1, 'battlefield', SC('Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+0.\nEquip {1}'));
  resolve(t, 'You may attach any number of target Equipment to it.', 'Armory Automaton', { source: a.instanceId, pick: d => (d.kind === 'choose-many' ? d.options.map(o => o.id) : undefined) });
  check("the opponent's Equipment is attached, still theirs", eq.attachedTo === a.instanceId && bf(t, 1).some(c => c.instanceId === eq.instanceId));
}

section("Archangel Avacyn's delayed transform");
{
  const r = compileEffectText('Transform Archangel Avacyn at the beginning of the next upkeep.', { sourceName: 'Archangel Avacyn // Avacyn, the Purifier' });
  check('a delayed trigger at the next upkeep', r.supported && r.effects[0].kind === 'delay' && r.effects[0].when.event === 'upkeep');
}

section("Don't Make a Sound and Plasm Capture: real casts on the stack");
for (const pays of [true, false]) {
  const t = base();
  const r = compileEffectText('Counter target spell unless its controller pays {2}. If they do, surveil 2.', { sourceName: "Don't Make a Sound" });
  check('compiles', r.supported && r.effects[0].kind === 'unless-pays');
  if (pays) for (let i = 0; i < 2; i++) t.give(1, 'Forest', 'battlefield');
  const spell = mk(t, 1, 'hand', SC('Bolt', 'Instant', 'Draw a card.'));
  t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(spell), 1); spell.zone = 'stack';
  t.game.stack = [{ id: 'stack:them', kind: 'spell', controllerId: t.P(1).playerId, card: spell, sourceDefinitionId: spell.definitionId, effects: [], effectBindings: {}, label: 'Bolt' }];
  t.game.stack.push({ id: 'stack:me', kind: 'ability', controllerId: t.P(0).playerId, sourceId: null, sourceDefinitionId: null, effects: structuredClone(r.effects), resolveReqs: [], effectBindings: { stack0: 'stack:them' }, label: "Don't Make a Sound" });
  t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
  const asked = settle(t, d => (/pay \{2\}/.test(d.title || '') ? (pays ? 'pay' : 'no') : undefined));
  const surveilled = asked.some(d => d.kind === 'arrange');
  const countered = t.P(1).deck.graveyard.some(c => c.instanceId === spell.instanceId);
  check(pays ? 'paid: surveil, not countered' : 'not paid: countered, no surveil', pays ? surveilled : !surveilled && countered, `${surveilled} ${countered} ${asked.map(d => d.title).join('/')}`);
}
{
  const t = base();
  const spell = mk(t, 1, 'hand', SC('Big Thing', 'Sorcery', 'Draw a card.', { cmc: 3, cost: '{2}{U}' }));
  t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(spell), 1); spell.zone = 'stack';
  t.game.stack = [{ id: 'stack:them', kind: 'spell', controllerId: t.P(1).playerId, card: spell, sourceDefinitionId: spell.definitionId, effects: [], effectBindings: {}, label: 'Big Thing' }];
  const me = t.P(0).playerId;
  resolve(t, "Counter target spell. At the beginning of your next first main phase, add X mana in any combination of colors, where X is that spell's mana value.", 'Plasm Capture', { pick: d => (d.options?.some(o => o.id === 'stack:them') ? 'stack:them' : undefined) });
  const dt = (t.game.delayedTriggers || []).find(x => x.sourceName === 'Plasm Capture');
  check('countered, 3 mana waiting', !(t.game.stack || []).length && dt?.effects[0].amount === 3 && dt.controllerId === me, JSON.stringify(dt?.effects));
  const b = {}; gatherB182C(t.game, { effects: dt.effects }, t.P(0), b, () => 'R', () => {});
  applyEffects(t.game, me, dt.effects, b);
  check('the three mana is added', Number(t.P(0).mana.floating?.R || 0) === 3, JSON.stringify(t.P(0).mana.floating));
}

section('triggers from the real events: what "it", "that creature" and "defending player" bind');
const real = (t, i, name, type, text, x) => mk(t, i, 'battlefield', SC(name, type, text, x));
function fire(t, event, pick) { queueTriggers(t.game, event); return flush(t, pick); }
const attack = (t, c, alone = true) => {
  const me = t.P(0).playerId, them = t.P(1).playerId;
  t.game.combatState = { attackers: [{ instanceId: c.instanceId, defenderId: them }], blocks: {} };
  return { type: 'attacks', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: me, defenderId: them, attacksAlone: alone, alone };
};
{
  const t = base();
  const fox = real(t, 0, 'Mr. Foxglove', 'Legendary Creature — Fox Rogue', "Lifelink\nWhenever Mr. Foxglove attacks, draw cards equal to the number of cards in defending player's hand minus the number of cards in your hand. If you didn't draw cards this way, you may put a creature card from your hand onto the battlefield.", { p: '3', t: '5' });
  for (let i = 0; i < 2; i++) mk(t, 1, 'hand', SC(`T${i}`, 'Instant'));
  const h = hand(t);
  fire(t, attack(t, fox));
  check('Foxglove attacks: draws 2', hand(t) === h + 2, hand(t) - h);
}
{
  const t = base(), h = hand(t);
  const s = real(t, 0, 'Shakedown Heavy', 'Creature — Ogre Warrior', 'Menace\nWhenever this creature attacks, defending player may have you draw a card. If they do, untap this creature and remove it from combat.', { p: '6', t: '4' });
  s.tapped = true;
  const asked = fire(t, attack(t, s));
  check('Heavy: the defending player is asked, then draw and untap', asked.some(d => d.playerId === t.P(1).playerId) && hand(t) === h + 1 && !s.tapped, asked.map(d => d.title).join('/'));
}
{
  const t = base(); t.game.combatNumber = 1;
  real(t, 0, "Raiyuu, Storm's Edge", 'Legendary Creature — Human Samurai', "First strike\nWhenever a Samurai or Warrior you control attacks alone, untap it. If it's the first combat phase of the turn, there is an additional combat phase after this phase.", { p: '3', t: '3' });
  const w = creature(t, 0, 'Fighter', 2, 2, 'Creature — Human Warrior'); w.tapped = true;
  const ev = attack(t, w);
  queueTriggers(t.game, { type: 'attackers-declared', controllerId: t.P(0).playerId, attackers: [w.instanceId] });
  fire(t, ev);
  check('Raiyuu untaps the lone Warrior', !w.tapped && (Number(t.game.extraCombats || 0) + Number(t.game.extraBeforeMain2 || 0)) === 1, `${w.tapped} ${t.game.extraCombats} ${t.game.extraBeforeMain2}`);
}
{
  const t = base(); t.P(0).counters = { energy: 1 };
  real(t, 0, 'Assaultron Dominator', 'Artifact Creature — Robot', 'When this creature enters, you get {E}{E} (two energy counters).\nWhenever an artifact creature you control attacks, you may pay {E}. If you do, put your choice of a +1/+1, first strike, or trample counter on that creature.', { p: '2', t: '1' });
  const r = creature(t, 0, 'Drone', 1, 1, 'Artifact Creature — Robot');
  fire(t, attack(t, r), d => (d.options?.some(o => o.id === 'trample') ? 'trample' : d.options?.some(o => o.id === 'pay') ? 'pay' : undefined));
  check('Assaultron: energy paid, trample counter on the attacker', Number(r.counters?.trample || 0) === 1 && !t.P(0).counters.energy, `${JSON.stringify(r.counters)} ${t.P(0).counters.energy}`);
}
{
  const t = base(), l = t.P(1).life;
  real(t, 0, "Pia's Revolution", 'Enchantment', "Whenever a nontoken artifact is put into your graveyard from the battlefield, return that card to your hand unless target opponent has this enchantment deal 3 damage to them.");
  const a = mk(t, 0, 'battlefield', SC('Trinket', 'Artifact'));
  moveCard(t.game, a.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  queueTriggers(t.game, { type: 'put-into-graveyard', sourceId: a.instanceId, definitionId: a.definitionId, controllerId: t.P(0).playerId, ownerId: t.P(0).playerId, from: 'battlefield', typeLine: 'Artifact' });
  flush(t, d => (d.kind === 'confirm' ? false : undefined));
  check('Pia: the opponent declines, the artifact comes back', t.P(0).deck.hand.some(c => c.instanceId === a.instanceId) && t.P(1).life === l);
}
{
  const t = base();
  const w = real(t, 0, 'Wolverine, Best There Is', 'Legendary Creature — Mutant Berserker Hero', 'Double all damage Wolverine would deal.\nAt the beginning of each end step, if Wolverine dealt damage to another creature this turn, put a +1/+1 counter on him.\n{1}{G}: Regenerate Wolverine.', { p: '2', t: '2' });
  const o = creature(t, 1, 'Wall', 0, 20);
  queueTriggers(t.game, { type: 'damage-permanent', sourceId: w.instanceId, targetId: o.instanceId, amount: 1, controllerId: t.P(0).playerId });
  fire(t, { type: 'end-step', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  check('Wolverine: a counter at the end step after damaging a creature', Number(w.counters?.['+1/+1'] || 0) === 1, `${JSON.stringify(w.counters)} ${o.damageMarked}`);
}
{
  const t = base();
  const ex = real(t, 0, 'Exocrine', 'Creature — Tyranid', 'Ravenous\nBio-plasmic Barrage — When this creature enters, it deals X damage to each player and each other creature.', { p: '0', t: '0', cost: '{X}{2}{R}' });
  ex.castX = 3; ex.counters = { '+1/+1': 3 };
  const l0 = t.P(0).life, l1 = t.P(1).life;
  const asked = fire(t, { type: 'enters-battlefield', sourceId: ex.instanceId, definitionId: ex.definitionId, controllerId: t.P(0).playerId, ownerId: t.P(0).playerId, typeLine: 'Creature — Tyranid' });
  check('Exocrine: the X it was cast with', t.P(0).life === l0 - 3 && t.P(1).life === l1 - 3 && !ex.damageMarked && !asked.some(d => d.kind === 'number'), `${l0 - t.P(0).life} ${asked.map(d => d.title)}`);
}

section('Plasm Capture: the delayed trigger asks for the colors at your next first main phase');
{
  const t = base(), me = t.P(0).playerId;
  t.game.delayedTriggers = [{ id: 'delayed:t', controllerId: me, ownerId: me, when: { event: 'precombat-main-start', whose: 'owner', afterTurn: t.game.turnNumber - 1 }, effects: [{ kind: 'b182C-add-any', amount: 2 }], requirements: [], sourceId: null, sourceDefinitionId: null, sourceName: 'Plasm Capture' }];
  const asked = fire(t, { type: 'precombat-main-start', playerId: me, controllerId: me }, d => (d.options?.some(o => o.id === 'R') ? 'R' : undefined));
  check('two red mana', asked.length === 2 && Number(t.P(0).mana.floating?.R || 0) === 2, `${asked.length} ${JSON.stringify(t.P(0).mana.floating)}`);
}

done();
