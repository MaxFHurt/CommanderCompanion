// Phase 14 batch 11 (C), effects-b121C.js: state triggers ("When you control no artifacts, sacrifice this creature."), bounce triggers,
// "power or toughness N or less dies", "combat damage is dealt to you", Warrior damage, fourth noncreature spell, foretell, enlist, renown.
// Each wording is played through the real engine, with a negative case where it matters.   node tests/node/b136.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { settle } from '../../src/game/flow.js';
import { castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, rarity: 'common', set: 'tst', collector_number: String(uid), legalities: { commander: 'legal' } });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b136-def-${++uid}`;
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
const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const bf = (t, i) => t.P(i).deck.battlefield;
const inBf = (t, i, c) => bf(t, i).some(x => x.instanceId === c.instanceId);
const gy = (t, i) => t.P(i).deck.graveyard;
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); return analyzeDefinitionSupport(/Instant|Sorcery/.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d); };
/** Queue an event; the triggers that would go on the stack. */
const fire = (t, ev) => queueTriggers(t.game, ev);
/** Resolve one queued trigger: its effects with the engine's own bindings. */
const resolveRow = (t, row) => { const r = row.compiled?.supported ? row.compiled : comp(row.effectText); applyEffects(t.game, row.controllerId, r.effects, triggerBindings(t.game, row)); };
const settleNow = t => settle(t.game);

section('state triggers: "When you control no artifacts, sacrifice this creature."');
{
  const t = base();
  const dragon = mk(t, 0, 'battlefield', SC('Covetous Dragon', 'Creature — Dragon', 'Flying\nWhen you control no artifacts, sacrifice this creature.', { p: 6, t: 5 }));
  settleNow(t);
  check('no artifacts: sacrificed', !inBf(t, 0, dragon) && gy(t, 0).some(c => c.instanceId === dragon.instanceId));
  const t2 = base();
  const rock = mk(t2, 0, 'battlefield', SC('Rock', 'Artifact'));   // (the game settles as cards are given: the supporting permanent goes first)
  const d2 = mk(t2, 0, 'battlefield', SC('Covetous Dragon', 'Creature — Dragon', 'Flying\nWhen you control no artifacts, sacrifice this creature.', { p: 6, t: 5 }));
  settleNow(t2);
  check('with an artifact: stays', inBf(t2, 0, d2));
  mk(t2, 1, 'battlefield', SC('Foe Rock', 'Artifact'));
  moveCard(t2.game, rock.instanceId, 'graveyard');
  settleNow(t2);
  check('only the opponent has an artifact: sacrificed', !inBf(t2, 0, d2));
}
{
  const t = base();
  const s = mk(t, 0, 'battlefield', SC('Synod Centurion', 'Artifact Creature — Construct', 'When you control no other artifacts, sacrifice this creature.', { p: 4, t: 4 }));
  settleNow(t);
  check('"no other artifacts": itself is an artifact but does not count', !inBf(t, 0, s));
  const t2 = base();
  mk(t2, 0, 'battlefield', SC('Rock', 'Artifact'));
  const s2 = mk(t2, 0, 'battlefield', SC('Synod Centurion', 'Artifact Creature — Construct', 'When you control no other artifacts, sacrifice this creature.', { p: 4, t: 4 }));
  settleNow(t2);
  check('"no other artifacts": another artifact keeps it', inBf(t2, 0, s2));
}
{
  const txt = 'When you control no snow lands, sacrifice this creature.';
  const t = base();
  const s = mk(t, 0, 'battlefield', SC('Snow Serpent', 'Snow Creature — Serpent', txt, { p: 6, t: 6 }));
  mk(t, 0, 'battlefield', SC('Plain Forest', 'Basic Land — Forest'));
  settleNow(t);
  check('a non-snow land does not count', !inBf(t, 0, s));
  const t2 = base();
  mk(t2, 0, 'battlefield', SC('Snow Forest', 'Basic Snow Land — Forest'));
  const s2 = mk(t2, 0, 'battlefield', SC('Snow Serpent', 'Snow Creature — Serpent', txt, { p: 6, t: 6 }));
  settleNow(t2);
  check('a snow land keeps it', inBf(t2, 0, s2));
}
{
  const t = base();
  const e = mk(t, 0, 'battlefield', SC('Emperor Crocodile', 'Creature — Crocodile', 'When you control no other creatures, sacrifice this creature.', { p: 5, t: 5 }));
  settleNow(t);
  check('alone: sacrificed', !inBf(t, 0, e));
  const t2 = base();
  const e2 = mk(t2, 0, 'battlefield', SC('Emperor Crocodile', 'Creature — Crocodile', 'When you control no other creatures, sacrifice this creature.', { p: 5, t: 5 }));
  mk(t2, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  settleNow(t2);
  check('only the opponent has a creature: sacrificed', !inBf(t2, 0, e2));
  mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const e3 = mk(t2, 0, 'battlefield', SC('Emperor Crocodile', 'Creature — Crocodile', 'When you control no other creatures, sacrifice this creature.', { p: 5, t: 5 }));
  settleNow(t2);
  check('with another creature of yours: stays', inBf(t2, 0, e3));
}
{
  const t = base();
  const g = mk(t, 0, 'battlefield', SC('Goblins of the Flarg', 'Creature — Goblin Warrior', 'Mountainwalk\nWhen you control a Dwarf, sacrifice this creature.', { p: 2, t: 2 }));
  mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  settleNow(t);
  check('Dwarf rule: no Dwarf, stays', inBf(t, 0, g));
  mk(t, 0, 'battlefield', SC('Dwarf', 'Creature — Dwarf', '', { p: 1, t: 1 }));
  settleNow(t);
  check('Dwarf rule: a Dwarf you control, sacrificed', !inBf(t, 0, g));
  const t2 = base();
  const g2 = mk(t2, 0, 'battlefield', SC('Goblins of the Flarg', 'Creature — Goblin Warrior', 'Mountainwalk\nWhen you control a Dwarf, sacrifice this creature.', { p: 2, t: 2 }));
  mk(t2, 1, 'battlefield', SC('Dwarf', 'Creature — Dwarf', '', { p: 1, t: 1 }));
  settleNow(t2);
  check('Dwarf rule: an opponent\'s Dwarf does not count', inBf(t2, 0, g2));
}
{
  const txt = 'When you control a creature with toughness 2 or less, sacrifice this creature.';
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('Endangered Armodon', 'Creature — Elephant', txt, { p: 3, t: 3 }));
  mk(t, 1, 'battlefield', SC('Foe Mouse', 'Creature — Mouse', '', { p: 1, t: 1 }));
  settleNow(t);
  check('toughness rule: an opponent\'s small creature does not count', inBf(t, 0, a));
  mk(t, 0, 'battlefield', SC('Mouse', 'Creature — Mouse', '', { p: 1, t: 2 }));
  settleNow(t);
  check('toughness rule: your own toughness-2 creature: sacrificed', !inBf(t, 0, a));
}
{
  const txt = 'When you control seven or more Thrulls, sacrifice Endrek Sahr.';
  const t = base();
  const e = mk(t, 0, 'battlefield', SC('Endrek Sahr, Master Breeder', 'Legendary Creature — Human Wizard', txt, { p: 2, t: 2 }));
  for (let i = 0; i < 6; i++) mk(t, 0, 'battlefield', SC('Thrull', 'Creature — Thrull', '', { p: 1, t: 1 }));
  settleNow(t);
  check('six Thrulls: stays', inBf(t, 0, e));
  mk(t, 0, 'battlefield', SC('Thrull', 'Creature — Thrull', '', { p: 1, t: 1 }));
  settleNow(t);
  check('seven Thrulls: sacrificed by name', !inBf(t, 0, e));
}
{
  const txt = 'When no creatures are on the battlefield, sacrifice this enchantment.';
  const t = base();
  mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const e = mk(t, 0, 'battlefield', SC('Last Laugh', 'Enchantment', txt));
  settleNow(t);
  check('a creature of anyone keeps it', inBf(t, 0, e));
  const t2 = base();
  const e2 = mk(t2, 0, 'battlefield', SC('Last Laugh', 'Enchantment', txt));
  settleNow(t2);
  check('no creatures at all: sacrificed', !inBf(t2, 0, e2));
}
{
  const t = base();
  const d = mk(t, 0, 'battlefield', SC('Phyrexian Devourer', 'Artifact Creature — Phyrexian Construct', 'When this creature\'s power is 7 or greater, sacrifice it.', { p: 1, t: 1 }));
  d.counters = { '+1/+1': 5 };
  settleNow(t);
  check('power 6: stays', inBf(t, 0, d));
  d.counters = { '+1/+1': 6 };
  settleNow(t);
  check('power 7: sacrificed', !inBf(t, 0, d));
}
{
  const t = base();
  const s = mk(t, 0, 'battlefield', SC('Lurebound Scarecrow', 'Artifact Creature — Scarecrow', 'As this creature enters, choose a color.\nWhen you control no permanents of the chosen color, sacrifice this creature.', { p: 3, t: 3 }));
  settleNow(t);
  check('no colour chosen yet: stays', inBf(t, 0, s));
  s.chosenColor = 'R';
  settleNow(t);
  check('chosen red, nothing red: sacrificed', !inBf(t, 0, s));
  const t2 = base();
  mk(t2, 0, 'battlefield', SC('Red Bear', 'Creature — Bear', '', { colors: ['R'], p: 2, t: 2 }));
  const s2 = mk(t2, 0, 'battlefield', SC('Lurebound Scarecrow', 'Artifact Creature — Scarecrow', 'As this creature enters, choose a color.\nWhen you control no permanents of the chosen color, sacrifice this creature.', { p: 3, t: 3 }));
  s2.chosenColor = 'R';
  settleNow(t2);
  check('chosen red, a red permanent: stays', inBf(t2, 0, s2));
}

section('Arnyn: a creature you control with power or toughness 1 or less dies');
{
  const arnynText = 'Whenever a creature you control with power or toughness 1 or less dies, target opponent loses 2 life and you gain 2 life.';
  const t = base();
  const arn = mk(t, 0, 'battlefield', SC('Arnyn, Deathbloom Botanist', 'Legendary Creature — Vampire Druid', arnynText, { p: 2, t: 3 }));
  const mouse = mk(t, 0, 'battlefield', SC('Mouse', 'Creature — Mouse', '', { p: 3, t: 1 }));   // toughness 1
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const foe = mk(t, 1, 'battlefield', SC('Foe Mouse', 'Creature — Mouse', '', { p: 1, t: 1 }));
  const dies = c => ({ type: 'dies', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: c.controllerId || t.P(0).playerId, typeLine: 'Creature', last: { counters: { ...(c.counters || {}) } } });
  moveCard(t.game, bear.instanceId, 'graveyard');
  check('power 2 toughness 2 dies: no trigger', fire(t, dies(bear)).length === 0);
  moveCard(t.game, foe.instanceId, 'graveyard');
  check('an opponent\'s power-1 creature dies: no trigger', fire(t, { ...dies(foe), controllerId: t.P(1).playerId }).length === 0);
  moveCard(t.game, mouse.instanceId, 'graveyard');
  const rows = fire(t, dies(mouse));
  check('power 3 toughness 1 dies: triggers once', rows.length === 1 && rows[0].sourceId === arn.instanceId, String(rows.length));
  const big = mk(t, 0, 'battlefield', SC('Grown Mouse', 'Creature — Mouse', '', { p: 1, t: 1 }));
  big.counters = { '+1/+1': 2 };
  const ev = dies(big); moveCard(t.game, big.instanceId, 'graveyard');
  check('a 1/1 that had two +1/+1 counters (3/3) dies: no trigger', fire(t, ev).length === 0);
  const a = auto('Arnyn, Deathbloom Botanist', 'Legendary Creature — Vampire Druid', 'Deathtouch\n' + arnynText, { p: 2, t: 3 });
  check('Arnyn is fully automatic', a.fullyAutomated, JSON.stringify(a.unsupported));
}

section('Risona: "Whenever combat damage is dealt to you", once for each damage step');
{
  const txt = 'Whenever combat damage is dealt to you, remove an indestructible counter from Risona.';
  const t = base();
  const ris = mk(t, 0, 'battlefield', SC('Risona, Asari Commander', 'Legendary Creature — Human Samurai', 'Haste\nWhenever Risona deals combat damage to a player, if it doesn\'t have an indestructible counter on it, put an indestructible counter on it.\n' + txt, { p: 3, t: 3 }));
  const a = mk(t, 1, 'battlefield', SC('Foe A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Foe B', 'Creature — Bear', '', { p: 2, t: 2 }));
  const hit = (src, who) => ({ type: 'combat-damage-player', sourceId: src.instanceId, controllerId: src.controllerId || t.P(1).playerId, playerId: who, amount: 2 });
  check('an opponent is dealt damage: no trigger', fire(t, hit(ris, t.P(1).playerId)).filter(r => /dealt to you/.test(r.abilityText)).length === 0);
  const r1 = fire(t, hit(a, t.P(0).playerId)).filter(r => /dealt to you/.test(r.abilityText));
  check('I am dealt damage: triggers', r1.length === 1);
  const r2 = fire(t, hit(b, t.P(0).playerId)).filter(r => /dealt to you/.test(r.abilityText));
  check('a second creature in the same damage step: not a second trigger', r2.length === 0);
  ris.counters = { indestructible: 1 };
  resolveRow(t, r1[0]);
  check('it removes the indestructible counter', !ris.counters.indestructible, JSON.stringify(ris.counters));
  const own = fire(t, { type: 'combat-damage-player', sourceId: ris.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3 }).filter(r => /deals combat damage to a player/.test(r.abilityText));
  check('Risona hits a player: her own trigger fires', own.length === 1);
  resolveRow(t, own[0]);
  check('she gets an indestructible counter', ris.counters.indestructible === 1, JSON.stringify(ris.counters));
  resolveRow(t, own[0]);
  check('...and not a second one while she has it', ris.counters.indestructible === 1, JSON.stringify(ris.counters));
  const au = auto('Risona, Asari Commander', 'Legendary Creature — Human Samurai', 'Haste\nWhenever Risona deals combat damage to a player, if it doesn\'t have an indestructible counter on it, put an indestructible counter on it.\n' + txt, { p: 3, t: 3 });
  check('Risona is fully automatic', au.fullyAutomated, JSON.stringify(au.unsupported));
}
section('Mindblade Render: opponents dealt combat damage by a Warrior');
{
  const txt = 'Whenever your opponents are dealt combat damage, if any of that damage was dealt by a Warrior, you draw a card and you lose 1 life.';
  const t = base();
  mk(t, 0, 'battlefield', SC('Mindblade Render', 'Creature — Azra Warrior', txt, { p: 2, t: 2 }));
  const w1 = mk(t, 0, 'battlefield', SC('Warrior A', 'Creature — Human Warrior', '', { p: 2, t: 2 })), w2 = mk(t, 0, 'battlefield', SC('Warrior B', 'Creature — Orc Warrior', '', { p: 2, t: 2 })), e = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 2, t: 2 }));
  const foeW = mk(t, 1, 'battlefield', SC('Foe Warrior', 'Creature — Human Warrior', '', { p: 2, t: 2 }));
  const hit = (src, who) => ({ type: 'combat-damage-player', sourceId: src.instanceId, controllerId: src.controllerId, playerId: who, amount: 2 });
  const opp = t.P(1).playerId, me = t.P(0).playerId;
  check('a non-Warrior deals the damage: no trigger', fire(t, hit(e, opp)).length === 0);
  check('an opponent\'s Warrior hits me: no trigger', fire(t, hit(foeW, me)).length === 0);
  const rows = fire(t, hit(w1, opp));
  check('my Warrior hits an opponent: triggers', rows.length === 1);
  check('a second Warrior in the same step: no second trigger', fire(t, hit(w2, opp)).length === 0);
  const h0 = t.P(0).deck.hand.length, l0 = t.P(0).life;
  resolveRow(t, rows[0]);
  check('I draw a card and lose 1 life', t.P(0).deck.hand.length === h0 + 1 && t.P(0).life === l0 - 1, `${h0}->${t.P(0).deck.hand.length} life ${l0}->${t.P(0).life}`);
  const a = auto('Mindblade Render', 'Creature — Azra Warrior', txt, { p: 2, t: 2 });
  check('Mindblade Render is fully automatic', a.fullyAutomated, JSON.stringify(a.unsupported));
}
section('Electryte: damage to defending player, then damage to each blocking creature');
{
  const txt = 'Whenever this creature deals combat damage to defending player, it deals damage equal to its power to each blocking creature.';
  const t = base();
  const el = mk(t, 0, 'battlefield', SC('Electryte', 'Creature — Trilobite Beast', txt, { p: 3, t: 3 }));
  const other = mk(t, 0, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 }));
  const blk = mk(t, 1, 'battlefield', SC('Blocker', 'Creature — Bear', '', { p: 2, t: 5 }));
  const idle = mk(t, 1, 'battlefield', SC('Idle', 'Creature — Bear', '', { p: 2, t: 5 }));
  t.game.combatState = { attackers: [{ instanceId: el.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], blocks: { [el.instanceId]: { assignments: [{ blockerId: blk.instanceId }] } } };
  const ev = (src, who) => ({ type: 'combat-damage-player', sourceId: src.instanceId, controllerId: src.controllerId, playerId: who, amount: 3 });
  check('another creature dealing damage: no trigger', fire(t, ev(other, t.P(1).playerId)).length === 0);
  const rows = fire(t, ev(el, t.P(1).playerId));
  check('Electryte deals combat damage to the defending player: triggers', rows.length === 1);
  resolveRow(t, rows[0]);
  check('the blocking creature takes damage equal to its power; a non-blocker does not', blk.damageMarked === 3 && !idle.damageMarked, `${blk.damageMarked} ${idle.damageMarked}`);
  const a = auto('Electryte', 'Creature — Trilobite Beast', txt, { p: 3, t: 3 });
  check('Electryte is fully automatic', a.fullyAutomated, JSON.stringify(a.unsupported));
}

/** Move a card the way the engine does, queueing every event it emits; the triggers that went to wait. */
const moved = (t, id, to) => { const rows = []; moveCard(t.game, id, to, { onEvent: e => rows.push(...fire(t, e)) }); return rows; };

section('returned to a hand: Stormfront Riders, Justice, Azorius Aethermage, Warped Devotion');
{
  const t = base();
  const riders = mk(t, 0, 'battlefield', SC('Stormfront Riders', 'Creature — Human Soldier', 'Flying\nWhenever this creature or another creature is returned to your hand from the battlefield, create a 1/1 white Soldier creature token.', { p: 3, t: 3 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  const foe = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const sold = () => bf(t, 0).filter(c => def(t, c)?.name === 'Soldier Token' || /Soldier/.test(def(t, c)?.typeLine || '') && c.token).length;
  check('my creature bounced: triggers', moved(t, bear.instanceId, 'hand').filter(r => r.sourceId === riders.instanceId).length === 1);
  check('a nonbounce move (to the graveyard): no trigger', moved(t, mk(t, 0, 'battlefield', SC('Bear 2', 'Creature — Bear', '', { p: 2, t: 2 })).instanceId, 'graveyard').filter(r => r.sourceId === riders.instanceId).length === 0);
  check('my noncreature permanent bounced: no trigger', moved(t, rock.instanceId, 'hand').filter(r => r.sourceId === riders.instanceId).length === 0);
  check('an opponent\'s creature returned to their hand: no trigger', moved(t, foe.instanceId, 'hand').filter(r => r.sourceId === riders.instanceId).length === 0);
  const rows = moved(t, riders.instanceId, 'hand').filter(r => r.sourceId === riders.instanceId);
  check('Stormfront Riders itself returned: its own trigger fires (it looks back at itself)', rows.length === 1, String(rows.length));
  const a = auto('Stormfront Riders', 'Creature — Human Soldier', 'Flying\nWhen this creature enters, return two creatures you control to their owner\'s hand.\nWhenever this creature or another creature is returned to your hand from the battlefield, create a 1/1 white Soldier creature token.', { p: 3, t: 3 });
  check('Stormfront Riders is fully automatic', a.fullyAutomated, JSON.stringify(a.unsupported));
}
{
  const t = base();
  const j = mk(t, 0, 'battlefield', SC('Justice, Vance Astrovik', 'Legendary Creature — Mutant Hero', 'Flying\nWhen Justice enters, return up to one target nonland, nontoken permanent to its owner\'s hand.\nWhenever another nonland permanent you control is returned to its owner\'s hand, put a +1/+1 counter on Justice.', { p: 2, t: 2 }));
  const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), land = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  const foe = mk(t, 1, 'battlefield', SC('Foe Rock', 'Artifact'));
  check('my land bounced: no trigger', moved(t, land.instanceId, 'hand').filter(r => r.sourceId === j.instanceId).length === 0);
  check('their artifact bounced: no trigger', moved(t, foe.instanceId, 'hand').filter(r => r.sourceId === j.instanceId).length === 0);
  const rows = moved(t, rock.instanceId, 'hand').filter(r => r.sourceId === j.instanceId);
  check('my nonland permanent bounced: triggers', rows.length === 1);
  resolveRow(t, rows[0]);
  check('Justice gets a +1/+1 counter', j.counters?.['+1/+1'] === 1, JSON.stringify(j.counters));
  const a = auto('Justice, Vance Astrovik', 'Legendary Creature — Mutant Hero', 'Flying\nWhen Justice enters, return up to one target nonland, nontoken permanent to its owner\'s hand.\nWhenever another nonland permanent you control is returned to its owner\'s hand, put a +1/+1 counter on Justice.', { p: 2, t: 2 });
  check('Justice is fully automatic', a.fullyAutomated, JSON.stringify(a.unsupported));
}
{
  const t = base();
  const w = mk(t, 0, 'battlefield', SC('Warped Devotion', 'Enchantment', 'Whenever a permanent is returned to a player\'s hand, that player discards a card.'));
  const mine = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), foe = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  mk(t, 0, 'hand', SC('Spare', 'Sorcery')); mk(t, 1, 'hand', SC('Foe Spare', 'Sorcery'));
  const rows = moved(t, foe.instanceId, 'hand');
  check('an opponent\'s creature bounced: triggers', rows.length === 1);
  check('"that player" is the owner of the returned permanent (the opponent)', triggerBindings(t.game, rows[0]).eventPlayer === t.P(1).playerId);
  const rows2 = moved(t, mine.instanceId, 'hand');
  check('my own bounce: "that player" is me', rows2.length === 1 && triggerBindings(t.game, rows2[0]).eventPlayer === t.P(0).playerId);
  const dc = comp('that player discards a card.');
  check('the discard asks the bound player for a card (not the controller)', dc.requirements.some(r => /eventPlayer|that player/.test(JSON.stringify(r))) || dc.effects.some(e => /eventPlayer/.test(JSON.stringify(e))), JSON.stringify(dc));
  const a = auto('Warped Devotion', 'Enchantment', 'Whenever a permanent is returned to a player\'s hand, that player discards a card.');
  check('Warped Devotion is fully automatic', a.fullyAutomated, JSON.stringify(a.unsupported));
}
{
  const t = base();
  const ae = mk(t, 0, 'battlefield', SC('Azorius Aethermage', 'Creature — Human Wizard', 'Whenever a permanent is returned to your hand, you may pay {1}. If you do, draw a card.', { p: 1, t: 1 }));
  const mine = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), foe = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  check('an opponent\'s permanent returned to their hand: no trigger', moved(t, foe.instanceId, 'hand').length === 0);
  check('my permanent returned to my hand: triggers', moved(t, mine.instanceId, 'hand').length === 1);
  const a = auto('Azorius Aethermage', 'Creature — Human Wizard', 'Whenever a permanent is returned to your hand, you may pay {1}. If you do, draw a card.', { p: 1, t: 1 });
  check('Azorius Aethermage is fully automatic', a.fullyAutomated, JSON.stringify(a.unsupported));
}

section('Last Laugh: a permanent other than this one put into a graveyard from the battlefield');
{
  const txt = 'Whenever a permanent other than this enchantment is put into a graveyard from the battlefield, this enchantment deals 1 damage to each creature and each player.\nWhen no creatures are on the battlefield, sacrifice this enchantment.';
  const t = base();
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  const bear2 = mk(t, 0, 'battlefield', SC('Bear 2', 'Creature — Bear', '', { p: 2, t: 3 }));   // (giving a card settles the game: set the board up first)
  const ll = mk(t, 0, 'battlefield', SC('Last Laugh', 'Enchantment', txt));
  const rows = moved(t, rock.instanceId, 'graveyard');
  check('an artifact (anyone\'s) goes to the graveyard: triggers', rows.filter(r => r.sourceId === ll.instanceId).length === 1);
  check('a permanent leaving for the hand: no trigger', moved(t, bear.instanceId, 'hand').filter(r => r.sourceId === ll.instanceId).length === 0);
  const life0 = t.P(0).life, life1 = t.P(1).life;
  resolveRow(t, rows[0]);
  check('1 damage to each creature and each player', bear2.damageMarked === 1 && t.P(0).life === life0 - 1 && t.P(1).life === life1 - 1, `${bear2.damageMarked} ${life0}->${t.P(0).life} ${life1}->${t.P(1).life}`);
  const own = moved(t, ll.instanceId, 'graveyard');
  check('the enchantment itself leaving: no trigger', own.filter(r => r.sourceId === ll.instanceId).length === 0);
  const au = auto('Last Laugh', 'Enchantment', txt);
  check('Last Laugh is fully automatic', au.fullyAutomated, JSON.stringify(au.unsupported));
}
section('The Fantasticar: the fourth noncreature spell each turn');
{
  const txt = 'Flying\nWhenever you cast your fourth noncreature spell each turn, you may sacrifice The Fantasticar. If you do, create four 4/4 colorless Construct artifact creature tokens with flying and haste.';
  const t = base();
  const car = mk(t, 0, 'battlefield', SC('The Fantasticar', 'Legendary Artifact — Vehicle', txt, { p: 4, t: 4 }));
  const me = t.P(0);
  const cast = (type, who = me) => { who.counters = who.counters || {}; who.counters.castThisTurn = [...(who.counters.castThisTurn || []), { typeLine: type, colors: [], manaValue: 1 }]; return fire(t, { type: 'spell-cast', sourceId: 'zz' + (++uid), controllerId: who.playerId, typeLine: type, manaValue: 1 }); };
  const n = () => cast('Instant').filter(r => r.sourceId === car.instanceId).length;
  check('first, second, third noncreature spells: nothing', n() === 0 && n() === 0 && n() === 0);
  check('a creature spell does not count and does not trigger', cast('Creature — Elf').length === 0);
  check('the fourth noncreature spell: triggers', n() === 1);
  check('the fifth: no', n() === 0);
  const t2 = base();
  mk(t2, 0, 'battlefield', SC('The Fantasticar', 'Legendary Artifact — Vehicle', txt, { p: 4, t: 4 }));
  const foe = t2.P(1); foe.counters = foe.counters || {}; foe.counters.castThisTurn = [1, 2, 3, 4].map(() => ({ typeLine: 'Sorcery', colors: [], manaValue: 1 }));
  check('an opponent\'s fourth spell: no trigger', fire(t2, { type: 'spell-cast', sourceId: 'zz' + (++uid), controllerId: foe.playerId, typeLine: 'Sorcery', manaValue: 1 }).length === 0);
  const au = auto('The Fantasticar', 'Legendary Artifact — Vehicle', txt, { p: 4, t: 4 });
  check('the Fantasticar\'s fourth-spell trigger fires and reads', au.triggers.some(x => /fourth noncreature/.test(x.trigger) && x.supported), JSON.stringify(au.triggers.map(x => [x.trigger, x.supported])));
}
section('foretell, enlist, renown: the new events');
{
  const t = base();
  const dd = mk(t, 0, 'battlefield', SC('Dream Devourer', 'Creature — Demon Cleric', 'Each nonland card in your hand without foretell has foretell. Its foretell cost is equal to its mana cost reduced by {2}.\nWhenever you foretell a card, this creature gets +2/+0 until end of turn.', { p: 1, t: 1 }));
  check('foretold event (mine): triggers', fire(t, { type: 'foretold', sourceId: 'zz1', controllerId: t.P(0).playerId, playerId: t.P(0).playerId }).filter(r => r.sourceId === dd.instanceId).length === 1);
  check('an opponent foretells: no trigger', fire(t, { type: 'foretold', sourceId: 'zz2', controllerId: t.P(1).playerId, playerId: t.P(1).playerId }).length === 0);
  const g = mk(t, 0, 'battlefield', SC('Guardian of New Benalia', 'Creature — Human Soldier', 'Enlist\nWhenever this creature enlists a creature, scry 2.', { p: 1, t: 2 }));
  check('enlisted event: triggers', fire(t, { type: 'enlisted', sourceId: g.instanceId, targetId: dd.instanceId, controllerId: t.P(0).playerId }).filter(r => r.sourceId === g.instanceId).length === 1);
  check('another creature enlists: no trigger', fire(t, { type: 'enlisted', sourceId: dd.instanceId, targetId: g.instanceId, controllerId: t.P(0).playerId }).filter(r => r.sourceId === g.instanceId).length === 0);
  const v = mk(t, 0, 'battlefield', SC('Valeron Wardens', 'Creature — Human Monk', 'Renown 2\nWhenever a creature you control becomes renowned, draw a card.', { p: 2, t: 2 }));
  check('a creature of mine becomes renowned: triggers', fire(t, { type: 'renowned', sourceId: dd.instanceId, controllerId: t.P(0).playerId }).filter(r => r.sourceId === v.instanceId).length === 1);
  check('an opponent\'s creature becomes renowned: no trigger', fire(t, { type: 'renowned', sourceId: 'zz3', controllerId: t.P(1).playerId }).length === 0);
  // the engine's own effects emit them
  const evs = [];
  const rr = comp('Renown 1').supported;   // (keyword text is not an effect: the keyword trigger applies the 'renown' effect)
  applyEffects(t.game, t.P(0).playerId, [{ kind: 'renown', amount: 2 }], { sourceId: v.instanceId, onEvent: e => evs.push(e) });
  check('applying renown emits "renowned" and puts the counters on', evs.some(e => e.type === 'renowned' && e.sourceId === v.instanceId) && v.counters['+1/+1'] === 2 && v.renowned === true, JSON.stringify(evs.map(e => e.type)));
  const before = evs.length;
  applyEffects(t.game, t.P(0).playerId, [{ kind: 'renown', amount: 2 }], { sourceId: v.instanceId, onEvent: e => evs.push(e) });
  check('a creature that is already renowned does not emit again', evs.length === before);
  const en = [], tgt = mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 }));
  applyEffects(t.game, t.P(0).playerId, [{ kind: 'enlist', bind: 'enl' }], { sourceId: g.instanceId, enl: tgt.instanceId, onEvent: e => en.push(e) });
  check('applying enlist emits "enlisted" for the enlisting creature', en.some(e => e.type === 'enlisted' && e.sourceId === g.instanceId && e.targetId === tgt.instanceId) && tgt.tapped, JSON.stringify(en.map(e => e.type)));
}

section('Archivist of Gondor: at the beginning of the monarch\'s end step');
{
  const txt = 'When your commander deals combat damage to a player, if there is no monarch, you become the monarch.\nAt the beginning of the monarch\'s end step, that player draws a card.';
  const t = base();
  mk(t, 0, 'battlefield', SC('Archivist of Gondor', 'Creature — Human Advisor', txt, { p: 2, t: 2 }));
  const end = pid => fire(t, { type: 'end-step', playerId: pid, controllerId: pid }).filter(r => /monarch's end step/.test(r.abilityText));
  check('nobody is the monarch: no trigger', end(t.P(0).playerId).length === 0 && end(t.P(1).playerId).length === 0);
  t.P(1).statuses = ['Monarch'];
  check('an opponent is the monarch: it triggers on their end step only', end(t.P(1).playerId).length === 1 && end(t.P(0).playerId).length === 0);
  const rows = end(t.P(1).playerId), h1 = t.P(1).deck.hand.length, h0 = t.P(0).deck.hand.length;
  resolveRow(t, rows[0]);
  check('"that player" (the monarch) draws, not Archivist\'s controller', t.P(1).deck.hand.length === h1 + 1 && t.P(0).deck.hand.length === h0, `${h1}->${t.P(1).deck.hand.length} / ${h0}->${t.P(0).deck.hand.length}`);
  const au = auto('Archivist of Gondor', 'Creature — Human Advisor', txt, { p: 2, t: 2 });
  check('Archivist of Gondor is fully automatic', au.fullyAutomated, JSON.stringify(au.unsupported));
}
section('Resolute Veggiesaur: your third die each turn');
{
  const t = base();
  const v = mk(t, 0, 'battlefield', SC('Resolute Veggiesaur', 'Creature — Dinosaur Employee', 'Trample\nWhenever you roll your third die each turn, put a +1/+1 counter on this creature.', { p: 3, t: 3 }));
  const roll = who => { const rows = []; applyEffects(t.game, who.playerId, [{ kind: 'roll-die', sides: 6 }], { sourceId: null, onEvent: e => rows.push(...fire(t, e)) }); return rows.filter(r => r.sourceId === v.instanceId).length; };
  check('first and second dice: nothing', roll(t.P(0)) === 0 && roll(t.P(0)) === 0);
  check('an opponent\'s roll does not count for me', roll(t.P(1)) === 0);
  check('my third die: triggers', roll(t.P(0)) === 1);
  check('my fourth die: nothing', roll(t.P(0)) === 0);
  t.game.turnNumber += 1;
  check('next turn the count starts again', roll(t.P(0)) === 0 && roll(t.P(0)) === 0 && roll(t.P(0)) === 1);
  const au = auto('Resolute Veggiesaur', 'Creature — Dinosaur Employee', 'Trample\nWhenever you roll your third die each turn, put a +1/+1 counter on this creature.', { p: 3, t: 3 });
  check('Resolute Veggiesaur is fully automatic', au.fullyAutomated, JSON.stringify(au.unsupported));
}
section('Crawling Infestation / Crawling Sensation: cards put into your graveyard');
{
  const inf = 'At the beginning of your upkeep, you may mill two cards.\nWhenever one or more creature cards are put into your graveyard from anywhere during your turn, create a 1/1 green Insect creature token. This ability triggers only once each turn.';
  const t = base();
  const ci = mk(t, 0, 'battlefield', SC('Crawling Infestation', 'Enchantment', inf));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), foe = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const mine = (id, to = 'graveyard') => moved(t, id, to).filter(r => r.sourceId === ci.instanceId).length;
  check('an artifact goes to my graveyard: no trigger', mine(rock.instanceId) === 0);
  check('an opponent\'s creature goes to their graveyard: no trigger', mine(foe.instanceId) === 0);
  check('my creature goes to my graveyard on my turn: triggers', t.game.activePlayerId === t.P(0).playerId && mine(bear.instanceId) === 1);
  const bear2 = mk(t, 0, 'battlefield', SC('Bear 2', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.activePlayerId = t.P(1).playerId;
  check('during an opponent\'s turn: no trigger', mine(bear2.instanceId) === 0);
  const a = auto('Crawling Infestation', 'Enchantment', inf);
  check('Crawling Infestation is fully automatic', a.fullyAutomated, JSON.stringify(a.unsupported));
  const sen = 'At the beginning of your upkeep, you may mill two cards.\nWhenever one or more land cards are put into your graveyard from anywhere for the first time each turn, create a 1/1 green Insect creature token.';
  const t2 = base();
  const cs = mk(t2, 0, 'battlefield', SC('Crawling Sensation', 'Enchantment', sen));
  const l1 = mk(t2, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), l2 = mk(t2, 0, 'battlefield', SC('Forest 2', 'Basic Land — Forest')), b = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), fl = mk(t2, 1, 'battlefield', SC('Foe Forest', 'Basic Land — Forest'));
  const mv = id => moved(t2, id, 'graveyard').filter(r => r.sourceId === cs.instanceId).length;
  check('a creature: no trigger', mv(b.instanceId) === 0);
  check('an opponent\'s land: no trigger (and does not use up my first time)', mv(fl.instanceId) === 0);
  check('my first land card this turn: triggers', mv(l1.instanceId) === 1);
  check('a second land card the same turn: no trigger', mv(l2.instanceId) === 0);
  const a2 = auto('Crawling Sensation', 'Enchantment', sen);
  check('Crawling Sensation is fully automatic', a2.fullyAutomated, JSON.stringify(a2.unsupported));
}

done();
