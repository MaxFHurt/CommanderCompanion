// Phase 14 batch 31 (agent C): popular by-hand cards (effects-b141C.js). Each wording is played through the real engine.   node tests/node/b196.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(196);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b114-def-${++uid}`;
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
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const hand = t => t.P(0).deck.hand.length;

section('compile: new wordings are supported, old near-misses stay by hand');

const P = (t, i, z) => t.P(i).deck[z];
const onBf = (t, i, c) => P(t, i, 'battlefield').some(x => x.instanceId === c.instanceId);
const inZone = (t, i, z, c) => P(t, i, z).some(x => x.instanceId === c.instanceId);
const ctr = (t, i, c, k) => Number((P(t, i, 'battlefield').find(x => x.instanceId === c.instanceId)?.counters || {})[k] || 0);
const bind = (r, i = 0) => r.requirements[i].bind;

section('Thallid Omnivore: "If a Saproling was sacrificed this way"');
{
  const txt = 'This creature gets +2/+2 until end of turn. If a Saproling was sacrificed this way, you gain 2 life.';
  const r = comp(txt, 'Thallid Omnivore');
  check('compiles', r.supported && r.effects.some(e => e.test === 'b114-sacrificed-is'), JSON.stringify(r));
  check('a Human is not a real word for this reader (not a Saproling): near-miss stays by hand', !comp('If a Zork was sacrificed this way, you gain 2 life.').supported);
  for (const sap of [true, false]) {
    const t = base(); const l0 = t.P(0).life; const me = mk(t, 0, 'battlefield', SC('Thallid Omnivore', 'Creature — Fungus', '', { p: 2, t: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, sacrificedTypeLine: sap ? 'Creature — Saproling' : 'Creature — Goblin', sacrificedToken: true });
    check(sap ? 'Saproling sacrificed: gain 2' : 'Goblin sacrificed: no life', t.P(0).life === l0 + (sap ? 2 : 0), `${l0} -> ${t.P(0).life}`);
  }
}

section('Vigor Mortis / Necromantic Summons');
{
  const vm = comp('Return target creature card from your graveyard to the battlefield. If {G} was spent to cast this spell, that creature enters with an additional +1/+1 counter on it.', 'Vigor Mortis');
  check('Vigor Mortis compiles with one graveyard target', vm.supported && vm.requirements.length === 1 && vm.requirements[0].kind === 'graveyard-target', JSON.stringify(vm));
  for (const g of [true, false]) {
    const t = base(); const bear = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    const spell = mk(t, 0, 'hand', SC('Vigor Mortis', 'Sorcery')); spell.colorsSpent = g ? ['B', 'G'] : ['B'];
    applyEffects(t.game, t.P(0).playerId, vm.effects, { sourceId: spell.instanceId, [bind(vm)]: bear.instanceId });
    check(`G ${g ? 'spent' : 'not spent'}: Bear returns with ${g ? 1 : 0} counter`, onBf(t, 0, bear) && ctr(t, 0, bear, '+1/+1') === (g ? 1 : 0), JSON.stringify(P(t, 0, 'battlefield').find(x => x.instanceId === bear.instanceId)?.counters));
  }
  const ns = comp('Put target creature card from a graveyard onto the battlefield under your control. Spell mastery — If there are two or more instant and/or sorcery cards in your graveyard, that creature enters with two additional +1/+1 counters on it.', 'Necromantic Summons');
  check('Necromantic Summons compiles', ns.supported && ns.requirements.length === 1, JSON.stringify(ns));
  for (const n of [1, 2]) {
    const t = base(); const bear = mk(t, 1, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    for (let i = 0; i < n; i++) mk(t, 0, 'graveyard', SC('Bolt' + i, i ? 'Sorcery' : 'Instant'));
    applyEffects(t.game, t.P(0).playerId, ns.effects, { sourceId: null, [bind(ns)]: bear.instanceId });
    check(`${n} instant/sorcery in graveyard: ${n >= 2 ? 'two counters' : 'no counters'}, creature under my control`, onBf(t, 0, bear) && ctr(t, 0, bear, '+1/+1') === (n >= 2 ? 2 : 0), JSON.stringify(P(t, 0, 'battlefield').find(x => x.instanceId === bear.instanceId)?.counters));
  }
}

section('Shields Up!');
{
  const r = comp("Target artifact or creature you control gains hexproof and indestructible until end of turn. If it's a creature, put a +1/+1 counter on it.", 'Shields Up!');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  for (const creature of [true, false]) {
    const t = base(); const x = mk(t, 0, 'battlefield', SC('Thing', creature ? 'Creature — Bear' : 'Artifact', '', { p: 2, t: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: x.instanceId });
    check(creature ? 'creature gets +1/+1 counter' : 'artifact gets no counter', ctr(t, 0, x, '+1/+1') === (creature ? 1 : 0));
  }
}

section('Light Up the Night');
{
  const r = comp('Light Up the Night deals X damage to any target. It deals X plus 1 damage instead if that target is a creature or planeswalker.', 'Light Up the Night');
  check('compiles with X and a target', r.supported && r.requirements.length === 2, JSON.stringify(r));
  const xb = r.requirements.find(q => q.kind === 'number').bind, tb = r.requirements.find(q => q.kind === 'target').bind;
  { const t = base(); const l0 = t.P(1).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [xb]: 3, X: 3, [tb]: t.P(1).playerId }); check('player takes exactly X', t.P(1).life === l0 - 3, `${l0} -> ${t.P(1).life}`); }
  { const t = base(); const v = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 3, t: 4 })); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [xb]: 3, X: 3, [tb]: v.instanceId }); check('X=3 on a 3/4: X plus 1 kills it', !onBf(t, 1, v)); }
  { const t = base(); const v = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 3, t: 5 })); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [xb]: 3, X: 3, [tb]: v.instanceId }); check('X=3 on a 3/5 survives (4 damage, not 7)', onBf(t, 1, v)); }
}

section('Spoils of Evil');
{
  const r = comp("For each artifact or creature card in target opponent's graveyard, add {C} and you gain 1 life.", 'Spoils of Evil');
  check('compiles with ONE player target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const l0 = t.P(0).life;
  mk(t, 1, 'graveyard', SC('A', 'Artifact')); mk(t, 1, 'graveyard', SC('B', 'Creature — Bear', '', { p: 1, t: 1 })); mk(t, 1, 'graveyard', SC('C', 'Sorcery')); mk(t, 0, 'graveyard', SC('D', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r)]: t.P(1).playerId });
  check('two cards in their graveyard: gain 2 life', t.P(0).life === l0 + 2, `${l0} -> ${t.P(0).life}`);
  check('and 2 colorless mana in the pool', JSON.stringify(t.P(0).manaPool || t.P(0).mana || {}).includes('2'), JSON.stringify(t.P(0).manaPool || t.P(0).mana));
}

section('Fate Transfer');
{
  const r = comp('Move all counters from target creature onto another target creature.', 'Fate Transfer');
  check('compiles with two targets', r.supported && r.requirements.length === 2 && r.requirements[0].bind !== r.requirements[1].bind, JSON.stringify(r));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 1, t: 1 }));
  a.counters = { '+1/+1': 3, charge: 2 }; b.counters = { '+1/+1': 1 };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r, 0)]: a.instanceId, [bind(r, 1)]: b.instanceId });
  check('every counter moved, kinds kept, totals added', ctr(t, 1, b, '+1/+1') === 4 && ctr(t, 1, b, 'charge') === 2 && ctr(t, 0, a, '+1/+1') === 0 && ctr(t, 0, a, 'charge') === 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r, 0)]: b.instanceId, [bind(r, 1)]: b.instanceId });
  check('same creature twice changes nothing', ctr(t, 1, b, '+1/+1') === 4);
}

section('Portal of Sanctuary');
{
  const r = comp("Return target creature you control and each Aura attached to it to their owners' hands. Activate only during your turn.", 'Portal of Sanctuary');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const a1 = mk(t, 0, 'battlefield', SC('Pacifism', 'Enchantment — Aura')), a2 = mk(t, 1, 'battlefield', SC('Curse', 'Enchantment — Aura')), eq = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment')), other = mk(t, 0, 'battlefield', SC('Aura2', 'Enchantment — Aura'));
  a1.attachedTo = c.instanceId; a2.attachedTo = c.instanceId; eq.attachedTo = c.instanceId;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r)]: c.instanceId });
  check('creature and both Auras (even an opponent\'s) return to their owners\' hands', inZone(t, 0, 'hand', c) && inZone(t, 0, 'hand', a1) && inZone(t, 1, 'hand', a2), `hand0 ${P(t, 0, 'hand').length} hand1 ${P(t, 1, 'hand').length} bf ${P(t, 0, 'battlefield').length} ${a1.zone}`);
  check('Equipment and unattached Aura stay', onBf(t, 0, eq) && onBf(t, 0, other));
}

section('Mine Worker / Throne of Empires');
{
  const r = comp('You gain 1 life. If you control creatures named Power Plant Worker and Tower Worker, you gain 3 life instead.', 'Mine Worker');
  check('Mine Worker compiles', r.supported, JSON.stringify(r));
  for (const [names, want] of [[[], 1], [['Power Plant Worker'], 1], [['Power Plant Worker', 'Tower Worker'], 3]]) {
    const t = base(); const l0 = t.P(0).life; for (const n of names) mk(t, 0, 'battlefield', SC(n, 'Artifact Creature — Assembly-Worker', '', { p: 2, t: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
    check(`${names.length} of the two named creatures: gain ${want}`, t.P(0).life === l0 + want, `${l0} -> ${t.P(0).life}`);
  }
  { const t = base(); const l0 = t.P(0).life; mk(t, 1, 'battlefield', SC('Power Plant Worker', 'Artifact Creature — Assembly-Worker', '', { p: 2, t: 2 })); mk(t, 1, 'battlefield', SC('Tower Worker', 'Artifact Creature — Assembly-Worker', '', { p: 2, t: 2 })); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); check('named creatures an opponent controls do not count', t.P(0).life === l0 + 1); }
  const th = comp('Create a 1/1 white Soldier creature token. Create five of those tokens instead if you control artifacts named Crown of Empires and Scepter of Empires.', 'Throne of Empires');
  check('Throne compiles', th.supported, JSON.stringify(th));
  for (const full of [false, true]) {
    const t = base(); if (full) { mk(t, 0, 'battlefield', SC('Crown of Empires', 'Artifact')); mk(t, 0, 'battlefield', SC('Scepter of Empires', 'Artifact')); }
    const n0 = P(t, 0, 'battlefield').length; applyEffects(t.game, t.P(0).playerId, th.effects, { sourceId: null });
    check(full ? 'both artifacts: five Soldiers' : 'neither: one Soldier', P(t, 0, 'battlefield').length - n0 === (full ? 5 : 1), `${P(t, 0, 'battlefield').length - n0}`);
  }
}

section('Cruel Grimnarch');
{
  const r = comp("Each opponent discards a card. For each opponent who can't, you gain 4 life.", 'Cruel Grimnarch');
  check('compiles', r.supported, JSON.stringify(r));
  for (const hasCard of [true, false]) {
    const t = base(); const l0 = t.P(0).life; P(t, 1, 'hand').splice(0); if (hasCard) mk(t, 1, 'hand', SC('Card', 'Sorcery'));
    const rq = r.requirements[0]; const sel = hasCard ? { [rq.bind]: [P(t, 1, 'hand')[0].instanceId] } : {};
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...sel });
    check(hasCard ? 'opponent discards, no life' : 'opponent has no card: gain 4', t.P(0).life === l0 + (hasCard ? 0 : 4) && (!hasCard || P(t, 1, 'hand').length === 0), `${l0} -> ${t.P(0).life}, hand ${P(t, 1, 'hand').length}`);
  }
}

section('Wreck Hunter');
{
  const r = comp("Choose target player. You create a tapped Powerstone token for each nonland card in that player's graveyard that was put there from the battlefield this turn.", 'Wreck Hunter');
  check('compiles with a player target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 })), l = mk(t, 1, 'battlefield', SC('Wasteland', 'Land')), old = mk(t, 1, 'graveyard', SC('Old', 'Creature — Bear', '', { p: 1, t: 1 }));
  const ev = e => queueTriggers(t.game, e); moveCard(t.game, a.instanceId, 'graveyard', { onEvent: ev }); moveCard(t.game, l.instanceId, 'graveyard', { onEvent: ev });
  const n0 = P(t, 0, 'battlefield').length; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r)]: t.P(1).playerId });
  const toks = P(t, 0, 'battlefield').slice(n0);
  check('one tapped Powerstone (the creature only; not the land, not the older card)', toks.length === 1 && t.game.cardDefinitions[toks[0].definitionId]?.name === 'Powerstone' && toks[0].tapped, JSON.stringify(toks.map(x => [x.name, x.tapped])));
}

section('Magnetic Snuffler');
{
  const r = comp('Return target Equipment card from your graveyard to the battlefield attached to this creature.', 'Magnetic Snuffler');
  check('compiles with one graveyard target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'graveyard-target', JSON.stringify(r));
  for (const here of [true, false]) {
    const t = base(); const me = mk(t, 0, 'battlefield', SC('Magnetic Snuffler', 'Artifact Creature — Construct', '', { p: 2, t: 2 })), sw = mk(t, 0, 'graveyard', SC('Sword', 'Artifact — Equipment'));
    if (!here) moveCard(t.game, me.instanceId, 'graveyard', {});
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, [bind(r)]: sw.instanceId });
    const eq = P(t, 0, 'battlefield').find(x => x.instanceId === sw.instanceId);
    check(here ? 'Sword returns attached to the Snuffler' : 'Snuffler gone: Sword returns unattached, no crash', !!eq && (here ? eq.attachedTo === me.instanceId : !eq.attachedTo), JSON.stringify(eq?.attachedTo));
  }
}

section('Magmablood Archaic');
{
  const r = comp('Creatures you control get +1/+0 until end of turn for each color of mana spent to cast that spell.', 'Magmablood Archaic');
  check('compiles', r.supported, JSON.stringify(r));
  for (const colors of [['R', 'U'], []]) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), o = mk(t, 1, 'battlefield', SC('Opp', 'Creature — Bear', '', { p: 2, t: 2 }));
    t.game.stack = [{ id: 'stk1', kind: 'spell', card: mk(t, 0, 'hand', SC('Bolt', 'Instant')), controllerId: t.P(0).playerId, colorsSpent: colors }];
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventStackId: 'stk1' });
    check(`${colors.length} colors spent: my Bear is ${2 + colors.length}/2, the opponent's stays 2/2`, effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game) === 2 + colors.length && effectivePower(o, t.game.cardDefinitions[o.definitionId], t.game) === 2);
  }
}

section('Zar Ojanen');
{
  const r = comp('Put a +1/+1 counter on each creature you control with toughness less than the number of basic land types among lands you control.', 'Zar Ojanen, Scion of Efrava');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Small', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 0, 'battlefield', SC('Big', 'Creature — Bear', '', { p: 3, t: 3 })), o = mk(t, 1, 'battlefield', SC('Opp', 'Creature — Bear', '', { p: 1, t: 1 }));
  mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')); mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island')); mk(t, 0, 'battlefield', SC('Plains', 'Basic Land — Plains')); mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('4 basic land types: toughness 1 gets a counter, toughness 3 gets one (3 < 4), the opponent\'s does not', ctr(t, 0, a, '+1/+1') === 1 && ctr(t, 0, b, '+1/+1') === 1 && ctr(t, 1, o, '+1/+1') === 0, `${ctr(t, 0, a, '+1/+1')} ${ctr(t, 0, b, '+1/+1')}`);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('second time: Big is now toughness 4 (not less than 4): no counter; Small (toughness 2) gets one', ctr(t, 0, a, '+1/+1') === 2 && ctr(t, 0, b, '+1/+1') === 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('third time: Small (toughness 3) still gets one, Big does not', ctr(t, 0, b, '+1/+1') === 1 && ctr(t, 0, a, '+1/+1') === 3);
}

section('Temporary Lockdown');
{
  const r = comp('Exile each nonland permanent with mana value 2 or less until this enchantment leaves the battlefield.', 'Temporary Lockdown');
  check('compiles', r.supported && !r.requirements.length, JSON.stringify(r));
  const t = base();
  const me = mk(t, 0, 'battlefield', { ...SC('Temporary Lockdown', 'Enchantment'), cmc: 3, mana_cost: '{1}{W}{W}' });
  const mkMv = (i, name, type, mv, x = {}) => { return mk(t, i, 'battlefield', { ...SC(name, type, '', x), cmc: mv, mana_cost: mv ? `{${mv}}` : '' }); };
  const small = mkMv(0, 'Small', 'Artifact', 1), small2 = mkMv(1, 'Small2', 'Creature — Bear', 2, { p: 1, t: 1 }), big = mkMv(1, 'Big', 'Creature — Bear', 3, { p: 1, t: 1 }), land = mkMv(0, 'Forest', 'Basic Land — Forest', 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId });
  check('MV 1 and 2 nonland permanents of both players are exiled; MV 3 and the land stay', !onBf(t, 0, small) && !onBf(t, 1, small2) && onBf(t, 1, big) && onBf(t, 0, land));
  moveCard(t.game, me.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  check('when the enchantment leaves, they come back', onBf(t, 0, small) && onBf(t, 1, small2));
}

section('Tokka & Rahzar');
{
  const r = comp('If the amount of mana spent to cast it was less than its mana value, Tokka & Rahzar deal 3 damage to that player.', 'Tokka & Rahzar, Terrible Twos');
  check('compiles (plural "deal")', r.supported && r.effects.some(e => e.kind === 'damage' && e.bind === 'eventPlayer'), JSON.stringify(r));
  for (const spent of [1, 3]) {
    const t = base(); const l1 = t.P(1).life, card = mk(t, 1, 'hand', { ...SC('Big Spell', 'Sorcery'), cmc: 3, mana_cost: '{3}' });
    t.game.stack = [{ id: 'stk9', kind: 'spell', card, controllerId: t.P(1).playerId }];
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t.P(1).playerId, eventStackId: 'stk9', eventManaSpent: spent });
    check(spent < 3 ? 'spent 1 on a 3-value spell: 3 damage to the caster' : 'paid in full: no damage', t.P(1).life === l1 - (spent < 3 ? 3 : 0), `${l1} -> ${t.P(1).life}`);
  }
}

section('Seven of Nine: draw, then discard unless five differently named lands');
{
  const r = comp('Draw a card. Then discard a card unless you control five or more differently named lands.', 'Seven of Nine, Unassimilated');
  check('compiles with a gated discard', r.supported && r.requirements.length === 1 && r.requirements[0].onlyIf, JSON.stringify(r));
  for (const names of [['Forest', 'Forest', 'Island', 'Plains', 'Swamp', 'Swamp'], ['Forest', 'Island', 'Plains', 'Swamp', 'Mountain']]) {
    const t = base(); for (const n of names) mk(t, 0, 'battlefield', SC(n, `Basic Land — ${n}`));
    const l = mk(t, 0, 'library', SC('Top', 'Sorcery')); P(t, 0, 'remainingLibrary').splice(P(t, 0, 'remainingLibrary').indexOf(l), 1); P(t, 0, 'remainingLibrary').unshift(l);
    const h0 = P(t, 0, 'hand').length; const dis = mk(t, 0, 'hand', SC('Junk', 'Sorcery'));
    const five = new Set(names).size >= 5;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: five ? [] : [dis.instanceId] });
    check(five ? 'five different names: nothing discarded, drawn card kept' : 'four different names: one card discarded after the draw', P(t, 0, 'hand').length === h0 + (five ? 2 : 1), `${P(t, 0, 'hand').length} (start ${h0})`);
    check(five ? 'Junk still in hand' : 'Junk discarded', five ? inZone(t, 0, 'hand', dis) : inZone(t, 0, 'graveyard', dis));
  }
}

section('Wall of Mourning / Loxodon Lifechanter / Invasion of Ulgrotha / Essence Backlash');
{
  const r = comp('Exile a card from the top of your library face down for each opponent you have.', 'Wall of Mourning');
  check('Wall of Mourning compiles', r.supported, JSON.stringify(r));
  const t = base(); top(t, 0, [SC('A', 'Sorcery'), SC('B', 'Sorcery')]); const n0 = P(t, 0, 'remainingLibrary').length, ex0 = P(t, 0, 'exile').length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('one opponent: exactly one card leaves the library into exile', P(t, 0, 'remainingLibrary').length === n0 - 1 && P(t, 0, 'exile').length === ex0 + 1, `${n0} -> ${P(t, 0, 'remainingLibrary').length}`);
}
{
  const r = comp('Have your life total become the total toughness of creatures you control.', 'Loxodon Lifechanter');
  check('Lifechanter compiles', r.supported && !r.requirements.length, JSON.stringify(r));
  const rm = comp('You may have your life total become the total toughness of creatures you control.', 'Loxodon Lifechanter');
  check('with "you may" it asks yes/no', rm.supported && rm.requirements[0]?.kind === 'yes-no', JSON.stringify(rm));
  const t = base(); mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 1, t: 4 })); mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 5, t: 6 })); mk(t, 1, 'battlefield', SC('Opp', 'Creature — Bear', '', { p: 1, t: 9 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('life total becomes 10 (own creatures only)', t.P(0).life === 10, `${t.P(0).life}`);
  const t2 = base(); const l = t2.P(0).life; applyEffects(t2.game, t2.P(0).playerId, rm.effects, { sourceId: null, [rm.requirements[0].bind]: false });
  check('declined: life unchanged', t2.P(0).life === l);
}
{
  const r = comp('It deals 3 damage to any other target and you gain 3 life.', 'Invasion of Ulgrotha // Grandmother Ravi Sengir');
  check('Invasion compiles for its own card only', r.supported && r.requirements.length === 1 && !comp('It deals 3 damage to any other target and you gain 3 life.', 'Other Card').supported, JSON.stringify(r));
  const t = base(); const l0 = t.P(0).life, o0 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r)]: t.P(1).playerId });
  check('3 damage to the target and 3 life for me', t.P(1).life === o0 - 3 && t.P(0).life === l0 + 3, `${o0} -> ${t.P(1).life}, ${l0} -> ${t.P(0).life}`);
}
{
  const r = comp("Counter target creature spell. Essence Backlash deals damage equal to that spell's power to its controller.", 'Essence Backlash');
  check('Essence Backlash compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const l1 = t.P(1).life;
  const c = mk(t, 1, 'hand', SC('Big Bear', 'Creature — Bear', '', { p: 4, t: 4 }));
  t.game.stack = [{ id: 'stkB', kind: 'spell', card: c, controllerId: t.P(1).playerId }];
  let err = null; try { applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r)]: 'stkB' }); } catch (e) { err = e; }
  check('the spell is countered and its controller takes 4', !err && !(t.game.stack || []).some(x => x.id === 'stkB') && t.P(1).life === l1 - 4, `${err?.message} ${l1} -> ${t.P(1).life}`);
}

section('Gomazoa');
{
  const r = comp("Put this creature and each creature it's blocking on top of their owners' libraries, then those players shuffle.", 'Gomazoa');
  check('compiles', r.supported && !r.requirements.length, JSON.stringify(r));
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Gomazoa', 'Creature — Jellyfish', '', { p: 0, t: 1 })), a = mk(t, 1, 'battlefield', SC('Attacker', 'Creature — Bear', '', { p: 3, t: 3 })), b = mk(t, 1, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 3, t: 3 }));
  t.game.combatState = { attackers: [{ instanceId: a.instanceId }, { instanceId: b.instanceId }], blocks: { [t.P(0).playerId]: { confirmed: true, assignments: [{ blockerId: g.instanceId, attackerId: a.instanceId }] } } };
  const l0 = P(t, 0, 'remainingLibrary').length, l1 = P(t, 1, 'remainingLibrary').length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId });
  check('Gomazoa goes to its owner\'s library, the blocked attacker to its owner\'s; the unblocked one stays', inZone(t, 0, 'remainingLibrary', g) && inZone(t, 1, 'remainingLibrary', a) && onBf(t, 1, b) && P(t, 0, 'remainingLibrary').length === l0 + 1 && P(t, 1, 'remainingLibrary').length === l1 + 1);
}

done();
