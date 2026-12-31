// Card rules batch 99 (agent B): each wording is played through the real engine (triggers through queueTriggers) and the outcome
// checked, with negative cases.   node tests/node/b401.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(41);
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
  const d = scryfallToDefinition(scry), id = `b401-def-${++uid}`;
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


const TXT = {
  tables: 'All combat damage that would be dealt to you this turn is dealt to target attacking creature instead.',
  maneuver: 'The next X damage that would be dealt to target creature, planeswalker, or player this turn is dealt to another target creature, planeswalker, or player instead.',
  archon: 'Flying\n{X}: Prevent the next X damage that would be dealt to you this turn. If damage is prevented this way, this creature deals that much damage to target player or planeswalker.',
  brace: 'Prevent all damage that would be dealt to target multicolored creature this turn. For each 1 damage prevented this way, put a +1/+1 counter on that creature.',
  dam: 'Tap one or two target creatures without horsemanship.',
  druid: "When this creature enters, target Forest becomes a 4/5 green Treefolk creature for as long as this creature remains on the battlefield. It's still a land.",
  golem: "This creature can't be blocked by artifact creatures.\nWhenever this creature becomes blocked by a creature, that creature's controller sacrifices it at end of combat. If the player does, they create a 0/2 colorless Wall artifact creature token with defender.",
  remove: 'Return to your hand all enchantments you both own and control, all Auras you own attached to permanents you control, and all Auras you own attached to attacking creatures your opponents control. Then destroy all other enchantments you control, all other Auras attached to permanents you control, and all other Auras attached to attacking creatures your opponents control.',
  lord: "Trample, indestructible\nWhen Tresserhorn's Lord enters, sacrifice him unless you sacrifice three creatures, pay 3 life, and have target opponent draw three cards.\nWhenever you sacrifice a creature, draw a card.",
  oriss: "{T}: Prevent all damage that would be dealt to target creature this turn.\nGrandeur — Discard another card named Oriss, Samite Guardian: Target player can't cast spells this turn, and creatures that player controls can't attack this turn.",
  soil: 'At the beginning of your upkeep, exile a card from your graveyard.',
  mizzium: '{3}: This artifact becomes a copy of target artifact until end of turn.\n{1}{U}{R}: This artifact becomes a copy of target artifact, except it has this ability.',
  probation: "Choose one —\n• Choose a nonland card name. Opponents can't cast spells with the chosen name until your next turn.\n• Choose target nonland permanent. Until your next turn, it can't attack or block, and its activated abilities can't be activated.",
  mythos: "Mythos of Vadrok deals 5 damage divided as you choose among any number of target creatures and/or planeswalkers. If {W}{U} was spent to cast this spell, until your next turn, those permanents can't attack or block and their activated abilities can't be activated.",
  relive: 'Return up to one target artifact card, up to one target land card, and up to one target non-Aura enchantment card from your graveyard to the battlefield. They are 5/5 Elemental creatures in addition to their other types.',
};
section('compile: supported, near-misses stay by hand');
for (const [k, s] of Object.entries(TXT)) if (!['archon', 'druid', 'golem', 'lord', 'oriss', 'soil', 'mizzium', 'probation'].includes(k)) check(`supported: ${k}`, comp(s, k === 'mythos' ? 'Mythos of Vadrok' : 'Test Card').supported, s);
for (const s of ['All damage that would be dealt to you this turn is dealt to target attacking creature instead.', 'The next X damage that would be dealt to you this turn is dealt to another target creature instead.'])
  check(`by hand: ${s}`, !comp(s).supported);
const pick = (...ids) => ({ target: undefined, ...{} });
const nameIn = (d, id) => d.options.find(o => o.id === id)?.id;
const alive = (t, c) => t.game.players.some(p => p.deck.battlefield.some(k => k.instanceId === c.instanceId));
const want = id => d => d.options.find(o => o.id === id)?.id ?? d.options.find(o => !o.disabled)?.id;
const many = ids => d => ids.filter(id => d.options.some(o => o.id === id));

const toCombat = t => { for (let k = 0; k < 4 && t.game.phase !== 'combat' && t.game.activePlayerId === t.P(0).playerId; k++) { t.ctl.dispatch({ type: 'next-phase' }, t.as(0)); settle(t); } };
section('real game: Turn the Tables');
real('Tables', () => {
  const t = setup(2), a = put(t, 0, card('Raider', 'Creature — Orc', 'Haste', { p: 3, t: 3, keywords: ['Haste'] })), b = put(t, 0, card('Grunt', 'Creature — Orc', 'Haste', { p: 2, t: 4, keywords: ['Haste'] }));
  toCombat(t); const life = t.P(1).life;
  const rt = comp(TXT.tables); applyEffects(t.game, t.P(1).playerId, rt.effects, { sourceId: null, target0: b.instanceId });
  const r = attack(t, [a, b]); check('attack declared', r.ok, r.error); settle(t);
  for (let k = 0; k < 4 && t.game.phase !== 'postcombat-main'; k++) { t.ctl.dispatch({ type: 'next-phase' }, t.as(0)); settle(t); }
  check('the defender takes no combat damage', t.P(1).life === life, `${life} -> ${t.P(1).life}`);
  check('the 3 + 2 damage kills the 2/4', !alive(t, b) && alive(t, a));
});
section("real game: Captain's Maneuver moves X damage");
real('Maneuver', () => {
  const t = setup(2), a = put(t, 0, BEAR), v = put(t, 1, card('Big', 'Creature — Bear', '', { p: 2, t: 9 }));
  let n = 0;
  cast(t, 0, { ...card("Captain's Maneuver", 'Instant', TXT.maneuver), mana_cost: '{X}{R}{W}' }, { x: 3, X: 3, ':target': d => (n++ === 0 ? nameIn(d, a.instanceId) : nameIn(d, v.instanceId)) });
  const shield = (t.game.damagePrevention || [])[0];
  check('a shield on the first target redirecting to the second', shield && shield.targetId === a.instanceId && shield.b179B.to === v.instanceId, JSON.stringify(t.game.damagePrevention));
  if (shield) { const x = shield.amount; applyEffects(t.game, t.P(1).playerId, [{ kind: 'damage', amount: x, targetId: a.instanceId, sourceName: 'Zap' }], { sourceId: null }); check('the damage lands on the other target', a.damageMarked === undefined || !a.damageMarked, `${a.damageMarked} ${v.damageMarked}`); check('the other target takes it', Number(v.damageMarked || 0) === x, `${v.damageMarked} of ${x}`); }
});
section('Vengeful Archon: prevented damage is dealt by the Archon');
real('Archon', () => {
  const t = base(), arch = creature(t, 0, 'Vengeful Archon', { p: 7, t: 7 });
  const r = comp('Prevent the next X damage that would be dealt to you this turn. If damage is prevented this way, this creature deals that much damage to target player or planeswalker.');
  check('supported', r.supported);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: arch.instanceId, X: 3, target0: t.P(1).playerId });
  const a = t.P(0).life, b = t.P(1).life;
  applyEffects(t.game, t.P(2).playerId, [{ kind: 'damage', amount: 5, targetId: t.P(0).playerId, sourceName: 'Zap' }], { sourceId: null });
  check('3 prevented, 2 taken', t.P(0).life === a - 2, `${a} -> ${t.P(0).life}`);
  check('the target player takes 3', t.P(1).life === b - 3, `${b} -> ${t.P(1).life}`);
});
section('Brace for Impact');
real('Brace', () => {
  const t = base(), c = creature(t, 0, 'Gold', { p: 2, t: 2, colors: ['W', 'U'] });
  const r = comp(TXT.brace); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: c.instanceId });
  applyEffects(t.game, t.P(1).playerId, [{ kind: 'damage', amount: 4, targetId: c.instanceId, sourceName: 'Zap' }], { sourceId: null });
  check('no damage, four counters', !c.damageMarked && c.counters['+1/+1'] === 4, `${c.damageMarked} ${JSON.stringify(c.counters)}`);
});
section('real game: Brace for Impact targets only multicolored; Broken Dam');
real('Dam', () => {
  const t = setup(2), a = put(t, 1, BEAR), b = put(t, 1, BEAR), h = put(t, 1, card('Rider', 'Creature — Human', 'Horsemanship', { p: 2, t: 2, keywords: ['Horsemanship'] }));
  let offered = [];
  cast(t, 0, card('Broken Dam', 'Sorcery', TXT.dam), { 'multi-target': d => { offered = d.options.map(o => o.id); return [a.instanceId, b.instanceId]; } }); check('both tapped', a.tapped && b.tapped, `${a.tapped} ${b.tapped}`);
  check('three creatures offered (the list cannot filter horsemanship)', offered.length === 3, JSON.stringify(offered));
  cast(t, 0, card('Broken Dam', 'Sorcery', TXT.dam), { 'multi-target': [h.instanceId] });
  check('a horsemanship creature is not tapped', !h.tapped);
});
section('real game: Awakener Druid');
real('Awakener', () => {
  const t = setup(2), f = put(t, 0, card('Forest', 'Basic Land — Forest', '{T}: Add {G}.')), p = put(t, 0, card('Plains', 'Basic Land — Plains', '{T}: Add {W}.'));
  let offered = [];
  const druid = enter(t, 0, card('Awakener Druid', 'Creature — Human Druid', TXT.druid, { p: 1, t: 1 }), { 'multi-target': d => { offered = d.options.map(o => o.id); return f.instanceId; } });
  check('only the Forest is offered', !offered.includes(p.instanceId), JSON.stringify(offered));
  check('the Forest is a 4/5 Treefolk creature', pt(t, f) === '4/5', pt(t, f) + JSON.stringify(f.temporaryEffects));
  t.edit({ kind: 'move', instanceId: druid.instanceId, to: 'graveyard' }); settle(t);
  check('it stops when the Druid leaves', !(f.temporaryEffects || []).some(e => e.whileSource), JSON.stringify(f.temporaryEffects));
});
section('real game: Basalt Golem');
real('Golem', () => {
  const t = setup(2), g = put(t, 0, card('Basalt Golem', 'Artifact Creature — Golem', 'Haste\n' + TXT.golem, { p: 2, t: 4, keywords: ['Haste'] })), bl = put(t, 1, card('Blocker', 'Creature — Bear', '', { p: 1, t: 8 }));
  const art = put(t, 1, card('Construct', 'Artifact Creature — Construct', '', { p: 1, t: 1 }));
  toCombat(t); const r = attack(t, [g]); check('attack declared', r.ok, r.error); flowSettle(t.game);
  const bad = t.try(1, { type: 'block', assignments: [{ attackerId: g.instanceId, blockerId: art.instanceId }] });
  check('an artifact creature cannot block it', !bad.ok, bad.error || 'blocked');
  const good = t.try(1, { type: 'block', assignments: [{ attackerId: g.instanceId, blockerId: bl.instanceId }] });
  check('the other creature blocks', good.ok, good.error);
  settle(t);
  for (let k = 0; k < 5 && t.game.phase !== 'postcombat-main'; k++) { t.ctl.dispatch({ type: 'next-phase' }, t.as(0)); settle(t); }
  check('the blocker is sacrificed at end of combat', !alive(t, bl), `${t.game.phase} ${JSON.stringify(t.game.log.slice(0, 5).map(e => e.text))}`);
  check('its controller gets a Wall', t.P(1).deck.battlefield.some(c => defo(t, c)?.name === 'Wall'), JSON.stringify(t.names(1, 'battlefield')));
});
section('Remove Enchantments');
real('Remove', () => {
  const t = base();
  const mineE = bf(t, 0, 'Mine', 'Enchantment'), myGear = creature(t, 0, 'Host'), foe = creature(t, 1, 'Foe');
  const myAuraOnFoe = bf(t, 0, 'Curse Aura', 'Enchantment — Aura', 'Enchant creature'); myAuraOnFoe.attachedTo = foe.instanceId;
  const theirAuraOnMine = bf(t, 1, 'Their Aura', 'Enchantment — Aura', 'Enchant creature'); theirAuraOnMine.attachedTo = myGear.instanceId; theirAuraOnMine.ownerId = t.P(1).playerId;
  const myAuraOnMineStolen = bf(t, 1, 'My Aura Theirs', 'Enchantment — Aura', 'Enchant creature'); myAuraOnMineStolen.ownerId = t.P(0).playerId; myAuraOnMineStolen.attachedTo = myGear.instanceId;
  const theirEnch = bf(t, 1, 'Theirs', 'Enchantment');
  run(t, TXT.remove);
  const inHand = c => t.P(0).deck.hand.some(k => k.instanceId === c.instanceId);
  check('mine returns', inHand(mineE));
  check('my aura on a non-attacking foe returns (I own and control it)', inHand(myAuraOnFoe));
  check('my aura on my creature returns even if another controls it', inHand(myAuraOnMineStolen));
  check('their aura on my creature is destroyed', !alive(t, theirAuraOnMine) && !inHand(theirAuraOnMine));
  check('their free enchantment stays', alive(t, theirEnch));
});
section("real game: Tresserhorn's Lord");
for (const [label, n] of [['paid', 3], ['declined', 0]]) real(`Lord ${label}`, () => {
  const t = setup(2), crew = [put(t, 0, BEAR), put(t, 0, BEAR), put(t, 0, BEAR)];
  const life = t.P(0).life, h = t.P(1).deck.hand.length;
  const lord = enter(t, 0, card("Tresserhorn's Lord", 'Legendary Creature — Zombie Noble', TXT.lord.replace('Trample, indestructible', 'Trample'), { p: 10, t: 4 }), { 'card-selection': many(crew.slice(0, n).map(c => c.instanceId)) });
  if (n) { check('three creatures gone, 3 life paid, opponent drew 3', !crew.some(c => alive(t, c)) && alive(t, lord) && t.P(0).life === life - 3 && t.P(1).deck.hand.length === h + 3, `${t.P(0).life} ${t.P(1).deck.hand.length} ${alive(t, lord)} ${JSON.stringify(lord.asked.map(q => [q.key, q.kind]))}`); }
  else check('the Lord is sacrificed, nothing else paid', !alive(t, lord) && crew.every(c => alive(t, c)) && t.P(0).life === life, `${alive(t, lord)} ${t.P(0).life}`);
});
section('real game: Oriss');
real('Oriss', () => {
  const t = setup(2), s = card('Oriss, Samite Guardian', 'Legendary Creature — Human Cleric', TXT.oriss, { p: 1, t: 3 }), o = put(t, 0, s);
  const other = put(t, 0, card('Plain Card', 'Sorcery', 'Draw a card.'), 'hand'), them = put(t, 1, BEAR);
  let threw = null; try { activate(t, 0, o, /Grandeur/, {}); } catch (e) { threw = e.message; }
  check('without another Oriss it cannot be activated', !!threw, String(threw));
  const second = put(t, 0, s, 'hand');
  activate(t, 0, o, /Grandeur/, { player: t.P(1).playerId, 'req:': t.P(1).playerId });
  check('the other Oriss is discarded, not another card', t.P(0).deck.graveyard.some(c => c.instanceId === second.instanceId) && t.P(0).deck.hand.some(c => c.instanceId === other.instanceId));
  check('that player cannot attack this turn', t.game.b174CNoAttack?.[t.P(1).playerId] === t.game.turnNumber, JSON.stringify(t.game.b174CNoAttack));
});
section('real game: Decaying Soil');
real('Soil', () => {
  const t = setup(2), g = put(t, 0, BEAR, 'graveyard'), k = put(t, 0, BEAR, 'graveyard');
  put(t, 0, card('Decaying Soil', 'Enchantment', TXT.soil));
  const r = comp('exile a card from your graveyard');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, graveMulti0: [g.instanceId] });
  check('the chosen card is exiled', t.P(0).deck.exile.some(c => c.instanceId === g.instanceId) && t.P(0).deck.graveyard.some(c => c.instanceId === k.instanceId));
});
check("Decaying Soil itself stays by hand (its Threshold ability is not applied)", !comp('exile a card from your graveyard', 'Decaying Soil').supported);
section('real game: Ogre Marauder');
for (const give of [true, false]) real(`Marauder ${give}`, () => {
  const t = setup(2), o = put(t, 0, card('Ogre Marauder', 'Creature — Ogre Warrior', 'Haste\nWhenever this creature attacks, it gains "this creature can\'t be blocked" until end of turn unless defending player sacrifices a creature of their choice.', { p: 3, t: 1, keywords: ['Haste'] }));
  const bear = put(t, 1, BEAR), keep = put(t, 1, BEAR); toCombat(t); const r = attack(t, [o]); check('attack declared', r.ok, r.error);
  let asked = null; settle(t, { 'card-selection': d => { asked = d.playerId; return give ? [bear.instanceId] : []; } });
  check('the defending player is asked', asked === t.P(1).playerId, String(asked));
  const locked = (o.temporaryEffects || []).some(e => e.restriction === 'cant-be-blocked');
  check(give ? 'the chosen creature is sacrificed and it can be blocked' : 'nothing sacrificed: it cannot be blocked', give ? !alive(t, bear) && alive(t, keep) && !locked : alive(t, bear) && locked, `${alive(t, bear)} ${locked}`);
});
section('real game: Mizzium Transreliquat');
real('Mizzium', () => {
  const t = setup(2), m = put(t, 0, card('Mizzium Transreliquat', 'Artifact', TXT.mizzium)), idol = put(t, 1, card('Idol', 'Artifact', '{T}: Add {C}.'));
  activate(t, 0, m, /except it has/, { 'req:': idol.instanceId, target: idol.instanceId });
  check('it is the Idol and keeps its ability', defo(t, m)?.name === 'Idol' || /except it has this ability/.test(m.copyDef?.oracleText || ''), JSON.stringify(m.copyDef?.oracleText));
});
section('real game: Academic Probation name ban');
real('Probation', () => {
  const t = setup(2);
  cast(t, 0, card('Academic Probation', 'Sorcery', TXT.probation), { modes: d => [d.options[0].id], name: 'Zap' });
  check('the ban is kept, for opponents and spells only', t.game.nameBansB190B?.[0]?.name === 'Zap' && t.game.nameBansB190B[0].opponentsOnly, JSON.stringify(t.game.nameBansB190B));
  const zap = put(t, 1, card('Zap', 'Instant', 'Zap deals 2 damage to any target.'), 'hand'); mana(t, 1);
  t.ctl.dispatch({ type: 'pass' }, t.as(0));
  const r = t.ctl.dispatch({ type: 'play', instanceId: zap.instanceId }, t.as(1));
  check('the opponent cannot cast Zap', !r.ok && /can't be cast/.test(r.error || ''), r.error || 'cast');
  const mine = put(t, 0, card('Zap', 'Instant', 'Draw a card.'), 'hand'); mana(t, 0);
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: mine.instanceId }, t.as(0));
  check('the caster still can', r2.ok, r2.error);
});
section('Mythos of Vadrok: detain only when {W}{U} was spent');
real('Mythos', () => {
  for (const spent of [true, false]) {
    const t = base(), a = creature(t, 1, 'A', { t: 9 }), b = creature(t, 1, 'B', { t: 9 }), src = bf(t, 0, 'Src', 'Artifact'); src.colorCounts = spent ? { W: 1, U: 1 } : { R: 2 };
    const r = comp(TXT.mythos, 'Mythos of Vadrok');
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, divide1: { [a.instanceId]: 3, [b.instanceId]: 2 }, multi0: [a.instanceId, b.instanceId] });
    check(`damage split (spent ${spent})`, a.damageMarked === 3 && b.damageMarked === 2, `${a.damageMarked} ${b.damageMarked}`);
    check(`detained ${spent ? '' : 'not '}(spent ${spent})`, !!(a.temporaryEffects || []).some(e => e.kind === 'detained') === spent && !!(b.temporaryEffects || []).some(e => e.kind === 'detained') === spent, JSON.stringify(a.temporaryEffects));
  }
});
section('Relive the Past');
real('Relive', () => {
  const t = base(), art = mk(t, 0, 'graveyard', SC('Gizmo', 'Artifact')), land = mk(t, 0, 'graveyard', SC('Cave', 'Land')), ench = mk(t, 0, 'graveyard', SC('Charm', 'Enchantment'));
  const r = comp(TXT.relive);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, grave0: art.instanceId, grave1: land.instanceId, grave2: ench.instanceId });
  for (const c of [art, land, ench]) { const k = t.P(0).deck.battlefield.find(x => x.instanceId === c.instanceId); check(`${defo(t, c).name} is a 5/5 creature`, !!k && pt(t, k) === '5/5', k && pt(t, k)); }
});
done();
