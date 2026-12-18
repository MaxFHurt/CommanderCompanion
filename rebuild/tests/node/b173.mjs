// Phase 14 batch 24 (agent A): popular by-hand cards (effects-b134A.js).   node tests/node/b173.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(73);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower } from '../../src/engine/combat.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b173-def-${++uid}`;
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
const ev = t => e => queueTriggers(t.game, e);
const run = (t, text, bindings = {}, name, who = 0) => { const r = comp(text, name); applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: ev(t), ...bindings }); return r; };
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const bear = (t, i, p = 2, tt = 2, n = 'Bear') => mk(t, i, 'battlefield', SC(n, 'Creature — Bear', '', { p, t: tt }));
const pend = t => (t.game.pendingTriggers || []).filter(x => x.compiled?.effects?.length);
const resolveAll = t => { const rows = t.game.pendingTriggers.splice(0); for (const row of rows) resolveTrigger(t.game, row, triggerBindings(t.game, row)); return rows.length; };

section('compile');
for (const [s, n] of [
  ['It gets +X/+X until end of turn, where X is the amount of {E} you have.', 'Razorfield Ripper'],
  ['Target player discards all the cards in their hand, then draws that many cards.'],
  ["Target player draws X cards plus an additional card for each time they've cast a commander from the command zone this game."],
  ["Exile up to one target creature you control without flying. Return it to the battlefield under its owner's control with a flying counter on it at the beginning of the next end step."],
  ['Tap all untapped creatures that player controls that didn\'t attack this turn. This artifact deals damage to the player equal to the number of creatures tapped this way.'],
  ['Put a hone counter on Sting for each creature target opponent controls. Attach Sting to up to one target creature you control.', "Sting, Bilbo's Sword"],
  ['Each equipped attacking creature gains double strike until end of turn.'],
  ['Choose target opponent. You get an amount of {E} equal to the number of nonbasic lands that player controls.'],
  ['Draw two cards. Then you may discard two cards. When you do, Ill-Timed Explosion deals X damage to each creature, where X is the greatest mana value among cards discarded this way.', 'Ill-Timed Explosion'],
  ['Until end of turn, whenever a creature you control with power 2 or less deals combat damage to a player, draw a card.'],
  ['Whenever a creature you control deals combat damage to a player or planeswalker this turn, draw a card.'],
]) check(`supported: ${s.slice(0, 70)}`, comp(s, n).supported, JSON.stringify(comp(s, n).unsupported));
check('Sting wording is only read for the card\'s own short name', !comp('Put a hone counter on Sting for each creature target opponent controls.', 'Other Card').supported);
check('"each equipped creature" with an odd keyword stays by hand', !comp('Each equipped attacking creature gains the chosen quality until end of turn.').supported);

section('Razorfield Ripper: X is the energy counters you have');
{
  const t = base(), c = bear(t, 0);
  t.P(0).counters = { ...(t.P(0).counters || {}), energy: 3 };
  run(t, 'It gets +X/+X until end of turn, where X is the amount of {E} you have.', { eventCard: c.instanceId });
  check('2/2 with 3 energy becomes 5/5', effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game) === 5, String(effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game)));
}

section('Collective Defiance: the chosen player discards the hand and draws that many');
{
  const t = base();
  for (let i = 0; i < 3; i++) mk(t, 1, 'hand', SC(`Card${i}`, 'Instant'));
  const h1 = hand(t, 1), h0 = hand(t, 0), gy = t.P(1).deck.graveyard.length;
  const r = comp('Target player discards all the cards in their hand, then draws that many cards.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId });
  check('the target player has the same number of cards', hand(t, 1) === h1, `${h1} -> ${hand(t, 1)}`);
  check('they discarded their old hand', t.P(1).deck.graveyard.length === gy + h1);
  check('the caster is untouched', hand(t, 0) === h0);
}

section("Commander's Insight");
{
  const t = base();
  t.P(1).commanders = [{ castCount: 2 }, { castCount: 1 }];
  const h = hand(t, 1);
  const r = comp("Target player draws X cards plus an additional card for each time they've cast a commander from the command zone this game.");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId, X: 2 });
  check('X=2 plus 3 commander casts draws 5 for the target player', hand(t, 1) === h + 5, `${h} -> ${hand(t, 1)}`);
  const t2 = base(), h2 = hand(t2, 0);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, player0: t2.P(0).playerId, X: 1 });
  check('no commander casts: just X', hand(t2, 0) === h2 + 1);
}

section('Salvation Swan: flickers a creature back at the end step with a flying counter');
{
  const t = base(), c = bear(t, 0);
  const r = comp("Exile up to one target creature you control without flying. Return it to the battlefield under its owner's control with a flying counter on it at the beginning of the next end step.");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: c.instanceId, onEvent: ev(t) });
  check('exiled now', t.P(0).deck.exile.some(x => x.instanceId === c.instanceId) && !t.P(0).deck.battlefield.some(x => x.instanceId === c.instanceId));
  queueTriggers(t.game, { type: 'end-step', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  resolveAll(t);
  const back = t.P(0).deck.battlefield.find(x => x.instanceId === c.instanceId);
  check('back on the battlefield', !!back);
  check('with a flying counter', Number(back?.counters?.flying || 0) === 1, JSON.stringify(back?.counters));
  const t2 = base();
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t2) });
  check('"up to one": choosing nothing does nothing', (t2.game.delayedTriggers || []).length === 0);
}

section("Angel's Trumpet: taps the creatures that did not attack, damage = number tapped");
{
  const t = base();
  const a = bear(t, 1), b = bear(t, 1), c = bear(t, 1); c.tapped = true; a.attackedTurn = t.game.turnNumber;
  const life = t.P(1).life;
  const r = comp("Tap all untapped creatures that player controls that didn't attack this turn. This artifact deals damage to the player equal to the number of creatures tapped this way.");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t.P(1).playerId, onEvent: ev(t) });
  check('the one idle untapped creature is tapped, the attacker is not', b.tapped && !a.tapped);
  check('1 damage (the already tapped one does not count)', t.P(1).life === life - 1, `${life} -> ${t.P(1).life}`);
}

section('Dain Ironfoot: only equipped attacking creatures');
{
  const t = base();
  const a = bear(t, 0), b = bear(t, 0), c = bear(t, 0);
  const eq = mk(t, 0, 'battlefield', SC('Axe', 'Artifact — Equipment')); eq.attachedTo = a.instanceId;
  a.attacking = t.P(1).playerId; b.attacking = t.P(1).playerId;
  run(t, 'Each equipped attacking creature gains double strike until end of turn.');
  const ds = x => (x.temporaryEffects || []).some(e => e.kind === 'keyword' && e.keyword === 'double strike');
  check('equipped attacker gets it', ds(a));
  check('unequipped attacker and non-attacker do not', !ds(b) && !ds(c));
}

section('The Motherlode: energy for the nonbasic lands that player controls');
{
  const t = base();
  mk(t, 1, 'battlefield', SC('Cave', 'Land')); mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest')); mk(t, 1, 'battlefield', SC('Shrine', 'Land — Shrine'));
  run(t, 'Choose target opponent. You get an amount of {E} equal to the number of nonbasic lands that player controls.', { player0: t.P(1).playerId });
  check('2 nonbasic lands give 2 energy', Number(t.P(0).counters?.energy || 0) === 2, JSON.stringify(t.P(0).counters));
}

section('Ill-Timed Explosion: damage equals the greatest mana value discarded');
{
  const t = base();
  const big = mk(t, 0, 'hand', SC('Big', 'Sorcery', '', { cmc: 5 })), small = mk(t, 0, 'hand', SC('Small', 'Sorcery', '', { cmc: 2 }));
  const v = bear(t, 1, 2, 4, 'Wall'), w = bear(t, 1, 2, 6, 'Big Wall');
  const r = comp('Draw two cards. Then you may discard two cards. When you do, Ill-Timed Explosion deals X damage to each creature, where X is the greatest mana value among cards discarded this way.', 'Ill-Timed Explosion');
  const pick = [big.instanceId, small.instanceId];
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, mayDo1: true, discardCards0: pick, onEvent: ev(t) });
  check('the 4 toughness creature has 5 damage marked, so it is dead', !t.P(1).deck.battlefield.some(x => x.instanceId === v.instanceId) || Number(v.damageMarked || 0) >= 5, String(v.damageMarked));
  check('the 6 toughness creature survives with 5 marked', Number(w.damageMarked || 0) === 5, String(w.damageMarked));
  const t2 = base(); const x = bear(t2, 1, 2, 4);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, mayDo1: false, onEvent: ev(t2) });
  check('declining the discard: no damage', Number(x.damageMarked || 0) === 0);
}

section('Subira / Flitterwing Nuisance: draws once per creature that connects');
{
  const t = base();
  const small = bear(t, 0, 2, 2, 'Small'), big = bear(t, 0, 4, 4, 'Big');
  run(t, 'Until end of turn, whenever a creature you control with power 2 or less deals combat damage to a player, draw a card.', {}, 'Subira');
  const h0 = hand(t);
  const dmg = (c, p) => queueTriggers(t.game, { type: 'combat-damage-player', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: p, power: p });
  dmg(big, 4); resolveAll(t);
  check('a power 4 creature does not draw', hand(t) === h0);
  dmg(small, 2); resolveAll(t);
  check('a power 2 creature draws', hand(t) === h0 + 1, `${h0} -> ${hand(t)}`);
  dmg(small, 2); resolveAll(t);
  check('and again for each hit this turn', hand(t) === h0 + 2);
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: bear(t, 1).instanceId, controllerId: t.P(1).playerId, playerId: t.P(0).playerId, amount: 2, power: 2 }); resolveAll(t);
  check('an opponent\'s creature does not', hand(t) === h0 + 2);
}
{
  const t = base();
  const c = bear(t, 0, 3, 3), pw = mk(t, 1, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test'));
  run(t, 'Whenever a creature you control deals combat damage to a player or planeswalker this turn, draw a card.', {}, 'Flitterwing Nuisance');
  const h0 = hand(t);
  queueTriggers(t.game, { type: 'combat-damage-creature', sourceId: c.instanceId, controllerId: t.P(0).playerId, targetId: pw.instanceId, amount: 3, power: 3 }); resolveAll(t);
  check('damage to a planeswalker draws', hand(t) === h0 + 1, `${h0} -> ${hand(t)}`);
  const other = bear(t, 1);
  queueTriggers(t.game, { type: 'combat-damage-creature', sourceId: c.instanceId, controllerId: t.P(0).playerId, targetId: other.instanceId, amount: 3, power: 3 }); resolveAll(t);
  check('damage to a creature does not', hand(t) === h0 + 1);
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: c.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3, power: 3 }); resolveAll(t);
  check('damage to a player draws', hand(t) === h0 + 2);
}

section('Sting: hone counters add +1/+0 to the equipped creature');
{
  const t = base();
  const c = bear(t, 0, 2, 2), sting = mk(t, 0, 'battlefield', SC("Sting, Bilbo's Sword", 'Legendary Artifact — Equipment'));
  bear(t, 1); bear(t, 1);
  run(t, 'Put a hone counter on Sting for each creature target opponent controls. Attach Sting to up to one target creature you control.', { sourceId: sting.instanceId, player31: t.P(1).playerId, target0: c.instanceId }, "Sting, Bilbo's Sword");
  check('two hone counters', Number(sting.counters?.hone || 0) === 2, JSON.stringify(sting.counters));
  check('equipped creature is 4/2', effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game) === 4);
}

section('Prismari Pianist: three tokens for a spell with mana value 5 or more');
{
  const txt = "Create a 1/1 blue and red Elemental creature token. If that spell's mana value is 5 or greater, create three of those tokens instead.";
  const count = (t, cmc) => { const sp = mk(t, 0, 'hand', SC('Spell', 'Sorcery', '', { cmc })); const n0 = t.P(0).deck.battlefield.length; run(t, txt, { eventCard: sp.instanceId }); return t.P(0).deck.battlefield.length - n0; };
  check('mana value 3: one token', count(base(), 3) === 1);
  check('mana value 4: one token', count(base(), 4) === 1);
  check('mana value 5: three tokens', count(base(), 5) === 3);
  check('mana value 7: three tokens', count(base(), 7) === 3);
}

section('Visions of Ruin: a Treasure for each artifact the opponents sacrificed');
{
  const t = base(); mk(t, 1, 'battlefield', SC('Rock', 'Artifact')); mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 }));
  const r = comp('Each opponent sacrifices an artifact. For each artifact sacrificed this way, you create a Treasure token.', 'Visions of Ruin');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  const rock = t.P(1).deck.battlefield.find(c => t.game.cardDefinitions[c.definitionId].name === 'Rock');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, cards0: { [t.P(1).playerId]: [rock.instanceId] }, onEvent: ev(t) });
  const treasures = t.P(0).deck.battlefield.filter(c => /Treasure/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '') || c.name === 'Treasure').length;
  check('the artifact was sacrificed', !t.P(1).deck.battlefield.some(c => c.instanceId === rock.instanceId));
  check('one Treasure', treasures === 1, String(treasures));
  const t2 = base(), n0 = t2.P(0).deck.battlefield.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t2) });
  check('no artifact to sacrifice: no Treasure', t2.P(0).deck.battlefield.length === n0);
}

section('Adrestia / Luxurious Locomotive: what crewed the Vehicle this turn');
{
  const txt = 'If an Assassin crewed it this turn, draw a card. Adrestia becomes an Assassin in addition to its other types until end of turn.';
  const mkv = (t, crewTypes) => {
    const v = mk(t, 0, 'battlefield', SC('Adrestia', 'Legendary Artifact — Vehicle', '', { p: 4, t: 3 }));
    const ids = crewTypes.map(tp => mk(t, 0, 'battlefield', SC('Crew', `Creature — ${tp}`, '', { p: 1, t: 1 })).instanceId);
    v.crewedBy = { turn: t.game.turnNumber, ids };
    return v;
  };
  const t = base(), v = mkv(t, ['Human Assassin', 'Elf']), h0 = hand(t);
  run(t, txt, { sourceId: v.instanceId }, 'Adrestia');
  check('an Assassin crewed it: draws a card', hand(t) === h0 + 1, `${h0} -> ${hand(t)}`);
  check('and it becomes an Assassin', (v.temporaryEffects || []).some(e => (e.subtypes || []).includes('Assassin')));
  const t2 = base(), v2 = mkv(t2, ['Elf']), h2 = hand(t2);
  run(t2, txt, { sourceId: v2.instanceId }, 'Adrestia');
  check('no Assassin crewed it: no card and no new type (the whole trigger is conditional)', hand(t2) === h2 && !(v2.temporaryEffects || []).length);
  const t3 = base(), v3 = mkv(t3, ['Elf']); v3.crewedBy.turn = t3.game.turnNumber - 1;
  run(t3, txt, { sourceId: v3.instanceId }, 'Adrestia');
  check('a crew from an earlier turn does not count', !(v3.temporaryEffects || []).length);
  const t4 = base(), v4 = mkv(t4, ['Elf', 'Elf', 'Goblin']), n0 = t4.P(0).deck.battlefield.length;
  run(t4, 'Create a Treasure token for each creature that crewed it this turn.', { sourceId: v4.instanceId }, 'Luxurious Locomotive');
  check('three creatures crewed: three Treasures', t4.P(0).deck.battlefield.length === n0 + 3, String(t4.P(0).deck.battlefield.length - n0));
}

section('Kabira Evangel: Allies (the type Ally) get protection from the chosen color');
{
  const t = base();
  const ally = mk(t, 0, 'battlefield', SC('Ally', 'Creature — Human Cleric Ally', '', { p: 1, t: 1 })), other = bear(t, 0), theirs = mk(t, 1, 'battlefield', SC('Ally', 'Creature — Human Ally', '', { p: 1, t: 1 }));
  run(t, 'You may choose a color. If you do, Allies you control gain protection from the chosen color until end of turn.', { mayDo0: true, color0: 'R', sourceId: mk(t, 0, 'battlefield', SC('Kabira Evangel', 'Creature — Human Cleric Ally', '', { p: 2, t: 2 })).instanceId }, 'Kabira Evangel');
  const prot = c => (c.temporaryEffects || []).some(e => e.kind === 'keyword' && /protection/i.test(e.keyword));
  check('my Ally gets protection', prot(ally), JSON.stringify(ally.temporaryEffects));
  check('my non-Ally and their Ally do not', !prot(other) && !prot(theirs));
  const t2 = base(), a2 = mk(t2, 0, 'battlefield', SC('Ally', 'Creature — Human Ally', '', { p: 1, t: 1 }));
  run(t2, 'You may choose a color. If you do, Allies you control gain protection from the chosen color until end of turn.', { mayDo0: false, sourceId: mk(t2, 0, 'battlefield', SC('Kabira Evangel', 'Creature — Human Cleric Ally', '', { p: 2, t: 2 })).instanceId }, 'Kabira Evangel');
  check('declining: nothing', !prot(a2));
  const t3 = base(), a3 = mk(t3, 0, 'battlefield', SC('Ally', 'Creature — Human Ally', '', { p: 1, t: 1 }));
  run(t3, 'Allies you control get +1/+1 until end of turn.');
  check('"Allies you control get +1/+1" finds the type Ally (it used to match nothing)', effectivePower(a3, t3.game.cardDefinitions[a3.definitionId], t3.game) === 2);
}

section('Katsumasa, the Animator: a creature with flying; base 1/1 only if it is not a Vehicle');
{
  const txt = "Until end of turn, target noncreature artifact you control becomes an artifact creature and gains flying. If it's not a Vehicle, it has base power and toughness 1/1 until end of turn.";
  const pw = (t, c) => effectivePower(c, definitionFor(t.game, c), t.game);
  const t = base(), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  run(t, txt, { target0: rock.instanceId }, 'Katsumasa, the Animator');
  check('a plain artifact is now a 1/1', pw(t, rock) === 1, String(pw(t, rock)));
  check('with flying', (rock.temporaryEffects || []).some(e => e.kind === 'animate' && (e.keywords || []).includes('Flying')));
  const t2 = base(), car = mk(t2, 0, 'battlefield', SC('Car', 'Artifact — Vehicle', '', { p: 3, t: 3 }));
  run(t2, txt, { target0: car.instanceId }, 'Katsumasa, the Animator');
  check('a 3/3 Vehicle stays 3/3', pw(t2, car) === 3, String(pw(t2, car)));
}

section('T-45 Power Armor: pay {E}, untap the equipped creature, a counter of your choice');
{
  const txt = 'You may pay {E}. If you do, untap equipped creature, then put your choice of a menace, trample, or lifelink counter on it.';
  const mkt = () => { const t = base(); const c = bear(t, 0); c.tapped = true; const eq = mk(t, 0, 'battlefield', SC('T-45 Power Armor', 'Artifact — Equipment')); eq.attachedTo = c.instanceId; t.P(0).counters = { ...(t.P(0).counters || {}), energy: 2 }; return { t, c, eq }; };
  const { t, c, eq } = mkt();
  run(t, txt, { sourceId: eq.instanceId, mayPaid: true, kwB134A: 'Trample' }, 'T-45 Power Armor');
  check('untapped', !c.tapped);
  check('trample counter', Number(c.counters?.trample || 0) === 1 && !c.counters?.menace, JSON.stringify(c.counters));
  check('one energy paid', Number(t.P(0).counters.energy) === 1);
  const m2 = mkt();
  run(m2.t, txt, { sourceId: m2.eq.instanceId, mayPaid: false, kwB134A: 'Trample' }, 'T-45 Power Armor');
  check('not paid: stays tapped, no counter, energy kept', m2.c.tapped && !Object.keys(m2.c.counters || {}).length && Number(m2.t.P(0).counters.energy) === 2, JSON.stringify(m2.c.counters));
}

section('Memory Worm: the player who took the damage discards then draws');
{
  const t = base(), worm = mk(t, 0, 'battlefield', SC('Memory Worm', 'Creature — Alien Worm', '', { p: 2, t: 2 }));
  const pick = mk(t, 1, 'hand', SC('Pick', 'Instant'));
  const h1 = hand(t, 1), h0 = hand(t, 0), life = t.P(1).life, g1 = t.P(1).deck.graveyard.length;
  run(t, 'Memory Worm deals 2 damage to target player. That player discards a card, then draws a card. Put a +1/+1 counter on this creature.', { sourceId: worm.instanceId, target0: t.P(1).playerId, discardCards1: [pick.instanceId] }, 'Memory Worm');
  check('2 damage to the target player', t.P(1).life === life - 2, `${life} -> ${t.P(1).life}`);
  check('they discarded the chosen card and drew one', t.P(1).deck.graveyard.length === g1 + 1 && hand(t, 1) === h1, `${h1} -> ${hand(t, 1)}`);
  check('the caster did not draw or discard', hand(t, 0) === h0);
  check('a +1/+1 counter on the Worm', Number(worm.counters?.['+1/+1'] || 0) === 1);
}

section('Ever-Watching Threshold / Syphon Flesh / Mists of Lorien');
{
  const txt = "If they attacked you and/or a planeswalker you control, draw a card.";
  check('supported', comp(txt).supported);
  const t = base(), h0 = hand(t);
  run(t, txt, { eventAttacks: [{ id: 'x', defenderId: t.P(1).playerId }] });
  check('they attacked someone else: no card', hand(t) === h0);
  run(t, txt, { eventAttacks: [{ id: 'x', defenderId: t.P(1).playerId }, { id: 'y', defenderId: t.P(0).playerId, targetId: 'pw' }] });
  check('one attacker at me or my planeswalker: a card', hand(t) === h0 + 1, `${h0} -> ${hand(t)}`);
  // the trigger carries the attacks
  const bb = triggerBindings(t.game, { sourceId: null, event: { type: 'attackers-declared', controllerId: t.P(1).playerId, attacks: [{ id: 'x', defenderId: t.P(0).playerId }] } });
  check('trigger bindings carry the attacks', (bb.eventAttacks || []).length === 1);
}
{
  const t = base(); const fod = bear(t, 1, 1, 1, 'Fodder'); bear(t, 1, 1, 1, 'Fodder2');
  const r = comp('Each other player sacrifices a creature of their choice. You create a 2/2 black Zombie creature token for each creature sacrificed this way.', 'Syphon Flesh');
  check('Syphon Flesh text compiles', r.supported, JSON.stringify(r.unsupported));
  const n0 = t.P(0).deck.battlefield.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, cards0: { [t.P(1).playerId]: [fod.instanceId] }, onEvent: ev(t) });
  check('they lost one creature', t.P(1).deck.battlefield.length === 1);
  check('I got exactly one Zombie', t.P(0).deck.battlefield.length === n0 + 1);
  const t2 = base(), m0 = t2.P(0).deck.battlefield.length;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, onEvent: ev(t2) });
  check('nothing to sacrifice: no Zombie', t2.P(0).deck.battlefield.length === m0);
}
{
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('Two A', 'Artifact', '', { cmc: 2 })), b = mk(t, 1, 'battlefield', SC('Two B', 'Creature — Bear', '', { p: 1, t: 1, cmc: 2 })), c = mk(t, 1, 'battlefield', SC('Three', 'Creature — Bear', '', { p: 1, t: 1, cmc: 3 }));
  const land = mk(t, 1, 'battlefield', SC('Two Land', 'Land', '', { cmc: 2 }));
  const r = comp("Return target nonland permanent and each other nonland permanent with the same mana value as that permanent to their owners' hands.", 'Mists of Lorien');
  check('Mists compiles', r.supported);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: a.instanceId, onEvent: ev(t) });
  const inHand = (i, x) => t.P(i).deck.hand.some(h => h.instanceId === x.instanceId);
  check('the target and the other mana value 2 permanent return, each to its owner', inHand(0, a) && inHand(1, b));
  check('a different mana value and a land stay', t.P(1).deck.battlefield.includes(c) && t.P(1).deck.battlefield.includes(land));
}

section('Enigma Sphinx / Gandalf: back into the library, N down');
{
  const t = base(), c = bear(t, 0, 2, 2, 'Sphinx');
  moveCard(t.game, c.instanceId, 'graveyard', { moveReason: 'destroy' });
  run(t, 'Put it into your library third from the top.', { eventCard: c.instanceId });
  const lib = t.P(0).deck.remainingLibrary;
  check('third from the top', lib.findIndex(x => x.instanceId === c.instanceId) === 2, String(lib.findIndex(x => x.instanceId === c.instanceId)));
  check('no longer in the graveyard', !t.P(0).deck.graveyard.some(x => x.instanceId === c.instanceId));
  const t2 = base(), g = bear(t2, 0, 3, 3, 'Gandalf'); moveCard(t2.game, g.instanceId, 'graveyard', { moveReason: 'destroy' });
  run(t2, "Put it into its owner's library fifth from the top.", { eventCard: g.instanceId });
  check('fifth from the top', t2.P(0).deck.remainingLibrary.findIndex(x => x.instanceId === g.instanceId) === 4);
}

section('Enigma Sphinx / Gandalf: the real triggers fire and bring the card back');
for (const [name, text] of [['Enigma Sphinx', 'When this creature is put into your graveyard from the battlefield, put it into your library third from the top.'], ['Gandalf, White Rider', 'When Gandalf dies, you may put it into its owner\'s library fifth from the top.']]) {
  const t = base(), c = mk(t, 0, 'battlefield', SC(name, 'Legendary Creature — Avatar Wizard', text, { p: 2, t: 2 }));
  moveCard(t.game, c.instanceId, 'graveyard', { onEvent: ev(t), moveReason: 'destroy' });
  const rows = pend(t);
  check(`${name}: the trigger is queued`, rows.length === 1, String(rows.length));
  if (rows.length) {
    const row = t.game.pendingTriggers.splice(0).find(x => x.compiled?.effects?.length);
    resolveTrigger(t.game, row, { ...triggerBindings(t.game, row), mayDo0: true });
    const at = t.P(0).deck.remainingLibrary.findIndex(x => x.instanceId === c.instanceId);
    check(`${name}: it is back in the library at the right depth`, at === (name === 'Enigma Sphinx' ? 2 : 4), String(at));
  }
}

section('Shard of the Void Dragon / Cauldron Haze / Mind Funeral');
{
  const t = base(); const land = mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp')), art = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  const r = comp('Each opponent sacrifices a nonland permanent of their choice.', 'Shard of the Void Dragon');
  check('Shard compiles', r.supported && r.requirements[0].filter === 'nonland permanent');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, cards0: { [t.P(1).playerId]: [art.instanceId] }, onEvent: ev(t) });
  check('the artifact is sacrificed, the land stays', !t.P(1).deck.battlefield.includes(art) && t.P(1).deck.battlefield.includes(land));
}
{
  const t = base(), a = bear(t, 0), b = bear(t, 0), c = bear(t, 0);
  run(t, 'Choose any number of target creatures. Each of those creatures gains persist until end of turn.', { anyNumber0: [a.instanceId, b.instanceId] }, 'Cauldron Haze');
  const has = x => (x.temporaryEffects || []).some(e => e.kind === 'keyword' && e.keyword === 'persist');
  check('the two chosen creatures gain persist, the third does not', has(a) && has(b) && !has(c), JSON.stringify([a, b, c].map(has)));
}
{
  const t = base(), lib = t.P(1).deck.remainingLibrary;
  const kinds = ['Land', 'Creature — Bear', 'Land', 'Land', 'Instant', 'Land', 'Land'];
  const made = kinds.map((k, i) => mk(t, 1, 'library', SC(`Lib${i}`, k)));
  lib.splice(0, lib.length, ...made);
  const gy0 = t.P(1).deck.graveyard.length;
  run(t, 'Target opponent reveals cards from the top of their library until four land cards are revealed. That player puts all cards revealed this way into their graveyard.', { player0: t.P(1).playerId }, 'Mind Funeral');
  check('milled up to and including the fourth land (6 cards)', t.P(1).deck.graveyard.length === gy0 + 6 && lib.length === 1, `${t.P(1).deck.graveyard.length - gy0} / ${lib.length}`);
  const t2 = base(), l2 = t2.P(1).deck.remainingLibrary;
  const made2 = [0, 1, 2].map(i => mk(t2, 1, 'library', SC(`Lib${i}`, 'Instant')));
  l2.splice(0, l2.length, ...made2);
  const g2 = t2.P(1).deck.graveyard.length;
  run(t2, 'Target opponent reveals cards from the top of their library until four land cards are revealed. That player puts all cards revealed this way into their graveyard.', { player0: t2.P(1).playerId }, 'Mind Funeral');
  check('no lands: the whole library goes', t2.P(1).deck.graveyard.length === g2 + 3 && l2.length === 0);
}

section('cards read as automatic');
const auto = (name, type, text, x = {}) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x))).fullyAutomated;
check('Collective Defiance mode text compiles', comp('Target player discards all the cards in their hand, then draws that many cards.').supported);
done();
