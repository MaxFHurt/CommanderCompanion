// Card rules batch 87 (agent B): each card played through the real engine, choices answered.   node tests/node/b366.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(87);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { moveCard, definitionFor } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower } from '../../src/engine/combat.js';
import { costChanges } from '../../src/game/casting.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `q${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b366-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const lib = t.P(i).deck.remainingLibrary, c = lib.find(x => definitionFor(t.game, x)?.name === 'Forest') || lib[0];
  lib.splice(lib.indexOf(c), 1);
  c.definitionId = id; c.controllerId = t.P(i).playerId; c.enteredTurn = 0; c.controlSinceTurn = 0; c.zone = zone === 'library' ? 'library' : zone;
  (zone === 'library' ? lib : t.P(i).deck[zone]).push(c);
  return c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const top = (t, i, list) => { const made = list.map(s => mk(t, i, 'library', s)); const lib = t.P(i).deck.remainingLibrary; for (const c of made.slice().reverse()) { lib.splice(lib.indexOf(c), 1); lib.unshift(c); } return made; };
const zoneOf = (t, c) => { for (const p of t.game.players) for (const [z, a] of [['battlefield', p.deck.battlefield], ['graveyard', p.deck.graveyard], ['exile', p.deck.exile], ['hand', p.deck.hand], ['library', p.deck.remainingLibrary]]) if (a.some(x => x.instanceId === c.instanceId)) return z; return null; };
const bear = (name, p = 2, tough = 2, x = {}) => SC(name, x.type || 'Creature — Bear', x.text || '', { p, t: tough, ...x });
const asked = [];
function settle(t, pick) {
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) {
      asked.push(d);
      const v = pick?.(d);
      t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.filter(o => !o.disabled).slice(0, d.max).map(o => o.id) : d.kind === 'choose-one' ? d.options[0].id : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : null);
      continue;
    }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    const h = t.game.flow.priority.holderId;
    const r = t.ctl.dispatch({ type: 'pass' }, { playerId: h, isHost: false });
    if (!r.ok) throw new Error(r.error);
  }
}
function cast(t, card, pick) {
  asked.length = 0;
  const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0));
  if (!r.ok) throw new Error(`cast failed: ${r.error}`);
  settle(t, pick);
}
function main(t) { if (t.game.phase !== 'precombat-main') t.game.phase = 'precombat-main'; }
const spell = (t, name, type, text, x) => mk(t, 0, 'hand', SC(name, type, text, { cost: '{0}', ...x }));
const fire = (t, events, pick) => { asked.length = 0; for (const e of events) queueTriggers(t.game, e); settle(t, pick); };
const enters = (t, card, pick) => fire(t, [{ type: 'enters-battlefield', sourceId: card.instanceId, controllerId: card.controllerId, ownerId: card.ownerId, typeLine: definitionFor(t.game, card).typeLine }], pick);
const attacks = (t, card, pick) => fire(t, [{ type: 'attacks', sourceId: card.instanceId, controllerId: card.controllerId, defenderId: t.P(1).playerId }], pick);


section('Mercadia\'s Downfall');
{
  const t = base(); main(t);
  const a = mk(t, 0, 'battlefield', bear('Attacker', 2, 2));
  mk(t, 1, 'battlefield', SC('Nonbasic A', 'Land')); mk(t, 1, 'battlefield', SC('Nonbasic B', 'Land')); mk(t, 1, 'battlefield', SC('Basic', 'Basic Land — Island'));
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], defenders: [t.P(1).playerId], blocks: {}, damage: [] };
  cast(t, spell(t, "Mercadia's Downfall", 'Instant', 'Each attacking creature gets +1/+0 until end of turn for each nonbasic land defending player controls.'));
  check('+1/+0 per nonbasic land of the defending player (2), basics not counted', effectivePower(a, definitionFor(t.game, a), t.game) === 4, effectivePower(a, definitionFor(t.game, a), t.game));
}

section('Tazri: party cost reduction');
{
  const t = base(); const tz = SC('Tazri, Beacon of Unity', 'Legendary Creature — Human Warrior', 'This spell costs {1} less to cast for each creature in your party.', { p: 4, t: 6 });
  const card = mk(t, 0, 'hand', tz), d = definitionFor(t.game, card);
  for (const n of ['Bear one', 'Bear two']) mk(t, 0, 'battlefield', bear(n));
  check('two Bears are no party: no reduction', costChanges(t.game, t.P(0), d, card).delta === 0, JSON.stringify(costChanges(t.game, t.P(0), d, card)));
  mk(t, 0, 'battlefield', bear('Cleric', 1, 1, { type: 'Creature — Human Cleric' })); mk(t, 0, 'battlefield', bear('Warrior', 1, 1, { type: 'Creature — Human Warrior' }));
  mk(t, 0, 'battlefield', bear('Warrior 2', 1, 1, { type: 'Creature — Human Warrior' }));
  check('Cleric + Warrior (+ a second Warrior): {2} less', costChanges(t.game, t.P(0), d, card).delta === -2, JSON.stringify(costChanges(t.game, t.P(0), d, card)));
}

section('Moira, Urborg Haunt');
{
  const t = base(); main(t);
  const m = mk(t, 0, 'battlefield', bear('Moira, Urborg Haunt', 3, 2, { type: 'Legendary Creature — Spirit Wizard', text: 'Menace\nWhenever Moira deals combat damage to a player, return to the battlefield target creature card in your graveyard that was put there from the battlefield this turn.' }));
  const died = mk(t, 0, 'battlefield', bear('Died today')), old = mk(t, 0, 'graveyard', bear('Old corpse'));
  const ev = []; moveCard(t.game, died.instanceId, 'graveyard', { onEvent: e => ev.push(e) }); for (const e of ev) queueTriggers(t.game, e);
  fire(t, [{ type: 'combat-damage-player', sourceId: m.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3 }]);
  check('the creature that died this turn returns, the old one does not', zoneOf(t, died) === 'battlefield' && zoneOf(t, old) === 'graveyard', `${zoneOf(t, died)} ${zoneOf(t, old)}`);
}

section('Celestial Gatekeeper');
{
  const t = base(); main(t);
  const g = mk(t, 0, 'battlefield', bear('Celestial Gatekeeper', 2, 2, { type: 'Creature — Bird Cleric', text: 'Flying\nWhen this creature dies, exile it, then return up to two target Bird and/or Cleric permanent cards from your graveyard to the battlefield.' }));
  const b = mk(t, 0, 'graveyard', bear('Gull', 1, 1, { type: 'Creature — Bird' })), c = mk(t, 0, 'graveyard', bear('Priest', 1, 1, { type: 'Creature — Human Cleric' })), x = mk(t, 0, 'graveyard', bear('Plain bear'));
  const ev = []; moveCard(t.game, g.instanceId, 'graveyard', { onEvent: e => ev.push(e) });
  fire(t, ev);
  const d = asked.find(q => q.kind === 'choose-many');
  check('only Birds and Clerics are offered', !!d && d.options.map(o => o.id).sort().join() === [b.instanceId, c.instanceId].sort().join(), JSON.stringify(d?.options?.map(o => o.label)));
  check('Gatekeeper exiled, the two return, the bear stays', zoneOf(t, g) === 'exile' && zoneOf(t, b) === 'battlefield' && zoneOf(t, c) === 'battlefield' && zoneOf(t, x) === 'graveyard', `${zoneOf(t, g)} ${zoneOf(t, b)} ${zoneOf(t, c)}`);
}

section('Retrieve');
{
  const t = base(); main(t);
  const cr = mk(t, 0, 'graveyard', bear('Gy Bear')), art = mk(t, 0, 'graveyard', SC('Relic', 'Artifact')), ins = mk(t, 0, 'graveyard', SC('Zap', 'Instant'));
  const s = spell(t, 'Retrieve', 'Sorcery', 'Return up to one target creature card and up to one target noncreature permanent card from your graveyard to your hand. Exile Retrieve.');
  cast(t, s);
  check('two separate picks, each with its own kind', asked.filter(q => q.kind === 'choose-many').length === 2 && asked.every(q => !(q.options || []).some(o => o.id === ins.instanceId)));
  check('both return, Retrieve is exiled', zoneOf(t, cr) === 'hand' && zoneOf(t, art) === 'hand' && zoneOf(t, s) === 'exile', `${zoneOf(t, cr)} ${zoneOf(t, art)} ${zoneOf(t, s)}`);
}

section('Liliana, the Necromancer −7');
{
  const t = base(); main(t);
  const pw = mk(t, 0, 'battlefield', SC('Liliana, the Necromancer', 'Legendary Planeswalker — Liliana', '+1: Target player loses 2 life.\n−1: Return target creature card from your graveyard to your hand.\n−7: Destroy up to two target creatures. Put up to two creature cards from graveyards onto the battlefield under your control.', { loyalty: '4' }));
  pw.counters = { loyalty: 8 };
  const victim = mk(t, 1, 'battlefield', bear('Victim')), corpse = mk(t, 1, 'graveyard', bear('Their corpse'));
  const row = analyzeDefinitionSupport(definitionFor(t.game, pw)).activated.find(a => /Destroy/.test(a.ability.text));
  asked.length = 0;
  const r = t.ctl.dispatch({ type: 'activate', instanceId: pw.instanceId, abilityId: row.ability.id }, t.as(0));
  check('activates', r.ok, r.error);
  settle(t, d => (d.kind === 'choose-many' && /graveyards/.test(d.prompt) ? [victim.instanceId, corpse.instanceId] : d.kind === 'choose-many' ? [victim.instanceId] : undefined));
  check('victim destroyed and reanimated under your control with the corpse', zoneOf(t, victim) === 'battlefield' && zoneOf(t, corpse) === 'battlefield' && t.P(0).deck.battlefield.some(x => x.instanceId === victim.instanceId), `${zoneOf(t, victim)} ${zoneOf(t, corpse)}`);
  check('loyalty 8 - 7', Number(pw.counters.loyalty) === 1, pw.counters.loyalty);
}

section('Silver Surfer');
{
  const t = base(); main(t);
  const s = mk(t, 0, 'battlefield', bear('Silver Surfer, Cosmic Voyager', 5, 5, { type: 'Legendary Creature — Alien Hero', text: "Flash\nFlying\nWhen Silver Surfer enters, exile any number of other target permanents you control. Return those cards to the battlefield under their owner's control at the beginning of the next end step. If a land enters this way, it enters tapped." }));
  const a = mk(t, 0, 'battlefield', bear('Friend')), l = mk(t, 0, 'battlefield', SC('Field', 'Land')), theirs = mk(t, 1, 'battlefield', bear('Theirs'));
  enters(t, s);
  const d = asked.find(q => q.kind === 'choose-many');
  check('offers your other permanents only', !!d && !d.options.some(o => o.id === s.instanceId || o.id === theirs.instanceId));
  check('both exiled', zoneOf(t, a) === 'exile' && zoneOf(t, l) === 'exile', `${zoneOf(t, a)} ${zoneOf(t, l)}`);
  queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId }); settle(t);
  check('both return at the next end step, the land tapped, the creature not', zoneOf(t, a) === 'battlefield' && zoneOf(t, l) === 'battlefield' && t.P(0).deck.battlefield.find(x => x.instanceId === l.instanceId).tapped && !t.P(0).deck.battlefield.find(x => x.instanceId === a.instanceId).tapped, `${zoneOf(t, a)} ${zoneOf(t, l)}`);
}

section('Silver Surfer: an Aura coming back');
{
  const t = base(); main(t);
  const s = mk(t, 0, 'battlefield', bear('Silver Surfer, Cosmic Voyager', 5, 5, { type: 'Legendary Creature — Alien Hero', text: "When Silver Surfer enters, exile any number of other target permanents you control. Return those cards to the battlefield under their owner's control at the beginning of the next end step. If a land enters this way, it enters tapped." }));
  const host = mk(t, 0, 'battlefield', bear('Host'));
  const aura = mk(t, 0, 'battlefield', SC('Wings', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has flying.'));
  aura.attachedTo = host.instanceId;
  enters(t, s, d => (d.kind === 'choose-many' ? [aura.instanceId, host.instanceId] : undefined));
  asked.length = 0;
  queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId }); settle(t, d => (/enchant/.test(d.prompt) ? host.instanceId : undefined));
  const back = t.P(0).deck.battlefield.find(x => x.instanceId === aura.instanceId);
  check('its owner chooses what it enchants, the returning creature included', asked.some(d => /enchant/.test(d.prompt) && d.options.some(o => o.id === s.instanceId) && d.options.some(o => o.id === host.instanceId)) && back?.attachedTo === host.instanceId && zoneOf(t, host) === 'battlefield', `${zoneOf(t, aura)} ${back?.attachedTo}`);
}

section('Slumbering Walker');
{
  const t = base(); main(t);
  const w = mk(t, 0, 'battlefield', bear('Slumbering Walker', 4, 7, { type: 'Creature — Giant Warrior', text: 'This creature enters with two -1/-1 counters on it.\nAt the beginning of your end step, you may remove a counter from this creature. When you do, return target creature card with power 2 or less from your graveyard to the battlefield.' }));
  w.counters = { '-1/-1': 2 };
  const small = mk(t, 0, 'graveyard', bear('Small', 2, 2)), big = mk(t, 0, 'graveyard', bear('Big', 5, 5));
  fire(t, [{ type: 'end-step', playerId: t.P(0).playerId }], d => (/remove a counter/i.test(d.prompt) ? '-1/-1' : undefined));
  check('one counter removed, the small creature returns', w.counters['-1/-1'] === 1 && zoneOf(t, small) === 'battlefield' && zoneOf(t, big) === 'graveyard', `${JSON.stringify(w.counters)} ${zoneOf(t, small)}`);
  const small2 = mk(t, 0, 'graveyard', bear('Small 2', 1, 1));
  fire(t, [{ type: 'end-step', playerId: t.P(0).playerId }], d => (/remove a counter/i.test(d.prompt) ? 'no' : undefined));
  check('declined: nothing happens', w.counters['-1/-1'] === 1 && zoneOf(t, small2) === 'graveyard');
}

section("Death's Oasis");
{
  const t = base(); main(t);
  mk(t, 0, 'battlefield', SC("Death's Oasis", 'Enchantment', "Whenever a nontoken creature you control dies, mill two cards. Then return a creature card with lesser mana value than the creature that died from your graveyard to your hand.\n{1}, Sacrifice this enchantment: You gain life equal to the greatest mana value among creatures you control."));
  const dier = mk(t, 0, 'battlefield', bear('Dier', 3, 3, { cmc: 3, cost: '{3}' }));
  const same = mk(t, 0, 'graveyard', bear('Same cost', 3, 3, { cmc: 3, cost: '{3}' }));
  const [milled, other] = top(t, 0, [bear('Cheap milled', 1, 1, { cmc: 1, cost: '{1}' }), SC('Zap', 'Instant')]);
  const ev = []; moveCard(t.game, dier.instanceId, 'graveyard', { onEvent: e => ev.push(e) });
  fire(t, ev);
  const d = asked.find(q => q.kind === 'choose-one' && q.options.some(o => o.id === milled.instanceId));
  check('the milled cheaper creature is offered, the equal one is not', !!d && !d.options.some(o => o.id === same.instanceId || o.id === dier.instanceId), JSON.stringify(d?.options?.map(o => o.label)));
  check('it goes to hand, the other milled card stays', zoneOf(t, milled) === 'hand' && zoneOf(t, other) === 'graveyard');
}

section('Shanna, Purifying Blade');
{
  const text = "Lifelink\nAt the beginning of your end step, you may pay {X}. If you do, draw X cards. X can't be greater than the amount of life you gained this turn.";
  const t = base(); main(t);
  mk(t, 0, 'battlefield', bear('Shanna, Purifying Blade', 3, 3, { type: 'Legendary Creature — Human Warrior', text }));
  t.P(0).mana.available.G = 4;
  t.game.gainedLifeTurn = { [t.P(0).playerId]: { turn: t.game.turnNumber, n: 3 } };
  const h = t.P(0).deck.hand.length;
  fire(t, [{ type: 'end-step', playerId: t.P(0).playerId }]);
  const d = asked.find(q => q.kind === 'number');
  check('X capped by life gained (3, with 4 lands)', d?.max === 3, d?.max);
  check('pays 3 and draws 3', t.P(0).deck.hand.length === h + 3 && t.P(0).mana.available.G === 1, `${t.P(0).deck.hand.length - h} ${t.P(0).mana.available.G}`);
}

section('End of the Hunt');
{
  const t = base(); main(t);
  const small = mk(t, 1, 'battlefield', bear('Small', 1, 1, { cmc: 1 })), big = mk(t, 1, 'battlefield', bear('Big', 5, 5, { cmc: 5 })), pw = mk(t, 1, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test', '', { cmc: 5, loyalty: '3' }));
  pw.counters = { loyalty: 3 };
  cast(t, spell(t, 'End of the Hunt', 'Sorcery', 'Target opponent exiles a creature or planeswalker they control with the greatest mana value among creatures and planeswalkers they control.'), d => (/Exile which/.test(d.prompt) ? pw.instanceId : undefined));
  const d = asked.find(q => /Exile which/.test(q.prompt));
  check('the opponent picks between the tied 5s', d?.playerId === t.P(1).playerId && d.options.length === 2);
  check('the pick is exiled, the rest stay', zoneOf(t, pw) === 'exile' && zoneOf(t, big) === 'battlefield' && zoneOf(t, small) === 'battlefield');
}

section('Collision of Realms');
{
  const t = base(); main(t);
  const mine = mk(t, 0, 'battlefield', bear('Mine')), theirs = mk(t, 1, 'battlefield', bear('Theirs')), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  for (const p of t.game.players) p.deck.remainingLibrary.forEach(c => { c.__x = 1; });
  const [a] = top(t, 0, [bear('Fresh A', 4, 4)]), [b] = top(t, 1, [bear('Fresh B', 4, 4)]);
  cast(t, spell(t, 'Collision of Realms', 'Sorcery', 'Each player shuffles all creatures they own into their library. Each player who shuffled a nontoken creature into their library this way reveals cards from the top of their library until they reveal a creature card, then puts that card onto the battlefield and the rest on the bottom of their library in a random order.'));
  const bf = i => t.P(i).deck.battlefield.filter(c => /Creature/.test(definitionFor(t.game, c).typeLine)).length;
  check('each player ends with one creature, the artifact stays', bf(0) === 1 && bf(1) === 1 && zoneOf(t, rock) === 'battlefield', `${bf(0)} ${bf(1)}`);
  check('library cards are not lost', [mine, theirs, a, b].every(c => zoneOf(t, c)));
}

section('Death Is Irrelevant');
{
  const t = base(); main(t);
  mk(t, 0, 'battlefield', SC('Death Is Irrelevant', 'Enchantment', "Artifact creatures you control have indestructible.\nAt the beginning of your end step, assimilate target creature card from a graveyard. (Put it onto the battlefield under your control with a +1/+1 counter. It's a Borg artifact creature and loses all other creature types.)"));
  const c = mk(t, 1, 'graveyard', bear('Their bear'));
  fire(t, [{ type: 'end-step', playerId: t.P(0).playerId }]);
  const now = t.P(0).deck.battlefield.find(x => x.instanceId === c.instanceId);
  const { cardHasKeyword } = await import('../../src/engine/combat.js');
  check('under your control with a +1/+1 counter', !!now && now.counters['+1/+1'] === 1, zoneOf(t, c));
  check('a Borg artifact creature, no longer a Bear', /Artifact/.test(definitionFor(t.game, now).typeLine) && /Borg/.test(definitionFor(t.game, now).typeLine) && !/Bear/.test(definitionFor(t.game, now).typeLine), definitionFor(t.game, now).typeLine);
  check('indestructible through the artifact anthem', cardHasKeyword(now, definitionFor(t.game, now), 'indestructible', t.game));
}

section('Assimilation Assessor');
{
  const t = base(); main(t);
  const s = mk(t, 0, 'battlefield', bear('Assimilation Assessor', 5, 5, { type: 'Artifact Creature — Borg', text: "When this creature enters, exile target opponent's graveyard.\nWhenever this creature attacks, assimilate a creature card exiled with it. (Put it onto the battlefield under your control with a +1/+1 counter. It's a Borg artifact creature and loses all other creature types.)" }));
  const c = mk(t, 1, 'graveyard', bear('Their bear')), mineExile = mk(t, 0, 'exile', bear('Exiled elsewhere'));
  enters(t, s);
  check('their graveyard is exiled', zoneOf(t, c) === 'exile', zoneOf(t, c));
  attacks(t, s);
  check('the card exiled with it is assimilated, not another exiled card', zoneOf(t, c) === 'battlefield' && zoneOf(t, mineExile) === 'exile' && t.P(0).deck.battlefield.some(x => x.instanceId === c.instanceId), zoneOf(t, c));
}

section('Moonlight Bargain');
{
  const t = base(); main(t);
  const five = top(t, 0, [1, 2, 3, 4, 5].map(i => SC('Card ' + i, 'Sorcery')));
  const life = t.P(0).life;
  cast(t, spell(t, 'Moonlight Bargain', 'Instant', 'Look at the top five cards of your library. For each card, put that card into your graveyard unless you pay 2 life. Then put the rest into your hand.'), d => (d.kind === 'choose-many' ? [five[1].instanceId, five[3].instanceId] : undefined));
  check('pays 4 life, keeps the two, mills the other three', t.P(0).life === life - 4 && five.map(c => zoneOf(t, c)).join() === 'graveyard,hand,graveyard,hand,graveyard', `${t.P(0).life - life} ${five.map(c => zoneOf(t, c))}`);
}

section('Standardize');
{
  const t = base(); main(t);
  const a = mk(t, 0, 'battlefield', bear('A')), b = mk(t, 1, 'battlefield', bear('B', 1, 1, { type: 'Creature — Elf Druid' })), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact — Equipment'));
  cast(t, spell(t, 'Standardize', 'Instant', 'Choose a creature type other than Wall. Each creature becomes that type until end of turn.'), d => (d.kind === 'text' ? 'Goblin' : undefined));
  const sub = c => definitionFor(t.game, c).typeLine;
  check('every creature is now only a Goblin', /Goblin/.test(sub(a)) && /Goblin/.test(sub(b)) && !/Elf|Druid|Bear/.test(sub(a) + sub(b)), `${sub(a)} | ${sub(b)}`);
  check('the artifact is untouched', /Equipment/.test(sub(rock)) && !/Goblin/.test(sub(rock)));
  check('Wall is not offered', !asked.find(q => q.kind === 'text').suggestions.includes('Wall'));
}

section('Sensei Golden-Tail');
{
  const t = base(); main(t);
  const s = mk(t, 0, 'battlefield', bear('Sensei Golden-Tail', 2, 1, { type: 'Legendary Creature — Fox Samurai', text: 'Bushido 1\n{1}{W}, {T}: Put a training counter on target creature. That creature gains bushido 1 and becomes a Samurai in addition to its other creature types. Activate only as a sorcery.' }));
  const c = mk(t, 0, 'battlefield', bear('Pupil'));
  t.P(0).mana.available.W = 2;
  const row = analyzeDefinitionSupport(definitionFor(t.game, s)).activated[0];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: s.instanceId, abilityId: row.ability.id }, t.as(0)); settle(t, d => (d.kind === 'choose-one' && d.options.some(o => o.id === c.instanceId) ? c.instanceId : undefined));
  check('activates', r.ok, r.error);
  check('a training counter, a Samurai Bear', c.counters.training === 1 && /Samurai/.test(definitionFor(t.game, c).typeLine) && /Bear/.test(definitionFor(t.game, c).typeLine), definitionFor(t.game, c).typeLine);
  t.game.combatState = { attackers: [{ instanceId: c.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], defenders: [t.P(1).playerId], blocks: {}, damage: [] };
  const blk = mk(t, 1, 'battlefield', bear('Blocker'));
  fire(t, [{ type: 'blocks', blockerId: blk.instanceId, attackerId: c.instanceId, controllerId: t.P(1).playerId }]);
  check('bushido 1: +1/+1 when blocked', effectivePower(c, definitionFor(t.game, c), t.game) === 3, effectivePower(c, definitionFor(t.game, c), t.game));
}

section('Terrapact Intimidator');
for (const answer of ['yes', 'no']) {
  const t = base(); main(t);
  const s = mk(t, 0, 'battlefield', bear('Terrapact Intimidator', 2, 1, { type: 'Creature — Kavu Scout', text: "When this creature enters, target opponent may have you create two Lander tokens. If they don't, put two +1/+1 counters on this creature. (A Lander token is an artifact with \"{2}, {T}, Sacrifice this token: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.\")" }));
  enters(t, s, d => (/Lander/.test(d.prompt) ? answer : undefined));
  const landers = t.P(0).deck.battlefield.filter(x => definitionFor(t.game, x).name === 'Lander').length;
  check(`opponent answers ${answer}`, asked.some(q => /Lander/.test(q.prompt) && q.playerId === t.P(1).playerId) && (answer === 'yes' ? landers === 2 && !s.counters?.['+1/+1'] : landers === 0 && s.counters['+1/+1'] === 2), `${landers} ${JSON.stringify(s.counters)}`);
}

section('Stream of Thought');
{
  const t = base(); main(t);
  const a = mk(t, 0, 'graveyard', bear('Keep me')), b = mk(t, 0, 'graveyard', SC('Zap', 'Instant'));
  const opp = t.P(1).deck.graveyard.length;
  cast(t, spell(t, 'Stream of Thought', 'Sorcery', 'Target player mills four cards. You shuffle up to four cards from your graveyard into your library.\nReplicate {2}{U}{U}'), d => (d.kind === 'choose-one' && d.options.some(o => o.id === t.P(1).playerId) ? t.P(1).playerId : d.kind === 'choose-many' ? [a.instanceId] : d.kind === 'number' ? 0 : undefined));
  check('the opponent mills four', t.P(1).deck.graveyard.length === opp + 4, t.P(1).deck.graveyard.length - opp);
  check('the chosen card goes back into your library', zoneOf(t, a) === 'library' && zoneOf(t, b) === 'graveyard', `${zoneOf(t, a)} ${zoneOf(t, b)}`);
}

section("Older lines on these cards (now counted automatic): Tazri's look, Death's Oasis' sacrifice, Stream of Thought's replicate");
{
  const t = base(); main(t);
  const tz = mk(t, 0, 'battlefield', bear('Tazri, Beacon of Unity', 4, 6, { type: 'Legendary Creature — Human Warrior', text: 'This spell costs {1} less to cast for each creature in your party.\n{2/U}{2/B}{2/R}{2/G}: Look at the top six cards of your library. You may reveal up to two Cleric, Rogue, Warrior, Wizard, and/or Ally cards from among them and put them into your hand. Put the rest on the bottom of your library in a random order.' }));
  const six = top(t, 0, [bear('Elf Cleric', 1, 1, { type: 'Creature — Elf Cleric' }), bear('Plain Bear'), bear('An Ally', 1, 1, { type: 'Creature — Ally' }), bear('A Wizard', 1, 1, { type: 'Creature — Wizard' }), SC('Zap', 'Instant'), SC('Rock', 'Artifact')]);
  for (const c of 'UBRG') t.P(0).mana.available[c] = 2;
  const row = analyzeDefinitionSupport(definitionFor(t.game, tz)).activated[0];
  asked.length = 0;
  const r = t.ctl.dispatch({ type: 'activate', instanceId: tz.instanceId, abilityId: row.ability.id }, t.as(0)); settle(t);
  const d = asked.find(q => (q.options || q.cards || []).some(o => (o.id || o.instanceId) === six[0].instanceId));
  check('activates, at most two, Cleric / Ally / Wizard only', r.ok && [0, 2, 3].filter(i => zoneOf(t, six[i]) === 'hand').length === 2 && [1, 4, 5].every(i => zoneOf(t, six[i]) === 'library'), `${r.error || ''} ${six.map(c => zoneOf(t, c))} ${JSON.stringify(d?.options?.map(o => o.label))}`);
}
{
  const t = base(); main(t);
  const o = mk(t, 0, 'battlefield', SC("Death's Oasis", 'Enchantment', "Whenever a nontoken creature you control dies, mill two cards. Then return a creature card with lesser mana value than the creature that died from your graveyard to your hand.\n{1}, Sacrifice this enchantment: You gain life equal to the greatest mana value among creatures you control."));
  mk(t, 0, 'battlefield', bear('Five', 5, 5, { cmc: 5, cost: '{5}' }));
  t.P(0).mana.available.G = 1; const life = t.P(0).life;
  const row = analyzeDefinitionSupport(definitionFor(t.game, o)).activated[0];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: o.instanceId, abilityId: row.ability.id }, t.as(0)); settle(t);
  check('sacrificed, 5 life', r.ok && zoneOf(t, o) === 'graveyard' && t.P(0).life === life + 5, `${r.error || ''} ${t.P(0).life - life}`);
}
{
  const t = base(); main(t);
  const opp = t.P(1).deck.graveyard.length;
  t.P(0).mana.available.U = 7;
  cast(t, spell(t, 'Stream of Thought', 'Sorcery', 'Target player mills four cards. You shuffle up to four cards from your graveyard into your library.\nReplicate {2}{U}{U}'), d => (d.kind === 'choose-one' && d.options.some(o => o.id === t.P(1).playerId) ? t.P(1).playerId : d.kind === 'choose-many' ? [] : d.kind === 'number' ? 1 : d.kind === 'confirm' ? false : undefined));
  check('replicated once: eight cards', t.P(1).deck.graveyard.length === opp + 8, `${t.P(1).deck.graveyard.length - opp} ${asked.map(a => a.kind + ':' + a.title)}`);
}

done();
