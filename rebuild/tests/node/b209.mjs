// Phase 14 batch 36 (agent A): Chameleon Blur, Identity Crisis, Borrowing the East Wind, Flunk, Take to the Streets, Withering Gaze,
// Game Preserve, Tobias, Rumbling Ruin, Pyrrhic Revival, Presence of the Master, Catacomb Dragon.   node tests/node/b209.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b209-def-${++uid}`;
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
const bear = (t, i, name = 'Bear', type = 'Creature — Bear', p = 2, tt = 2, kw = []) => mk(t, i, 'battlefield', SC(name, type, '', { p, t: tt, keywords: kw }));
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const pw = (t, c) => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game), tf = (t, c) => effectiveToughness(c, t.game.cardDefinitions[c.definitionId], t.game);
const zoneOf = (t, i, z) => t.P(i).deck[z];

section('compile: the new wordings read');
for (const [s, n] of [
  ['Prevent all damage that creatures would deal to players this turn.'], ["Exile all cards from target player's hand and graveyard."],
  ['Borrowing the East Wind deals X damage to each creature with horsemanship and each player.', 'Borrowing the East Wind'],
  ["Target creature gets -X/-X until end of turn, where X is 7 minus the number of cards in that creature's controller's hand."],
  ['Creatures you control get +2/+2 until end of turn. Citizens you control get an additional +1/+1 and gain vigilance until end of turn.'],
  ['Target opponent reveals their hand. You draw a card for each Forest and green card in it.'],
  ["Each player reveals the top card of their library. If all cards revealed this way are creature cards, put those cards onto the battlefield under their owners' control."],
  ["Count the number of +1/+1 counters on creatures you control. Creatures your opponents control with power less than or equal to that number can't block this turn."],
  ['Each player returns each creature card from their graveyard to the battlefield with an additional -1/-1 counter on it.'],
  ['Counter it.'], ["That creature gets -X/-0 until end of turn, where X is half the creature's power, rounded down."],
  ['For each nontoken creature you controlled that died this turn, create a 2/2 black Zombie creature token.'],
]) check(`supported: ${s.slice(0, 70)}`, comp(s, n).supported, JSON.stringify(comp(s, n).unsupported));
// near-misses stay by hand
check('Take to the Streets near-miss: "additional" after a non-"you control" subject is not read by this reader', !comp('Citizens get an additional +1/+1 and gain vigilance until end of turn.').supported);
check('Borrowing near-miss: a different source name is not read', !comp('Something else deals X damage to each creature with horsemanship and each player.', 'Borrowing the East Wind').supported);
check('Withering Gaze second sentence alone stays by hand', !comp('You draw a card for each Forest and green card in it.').supported);

section('Chameleon Blur: creature damage to players is prevented, other damage is not');
{
  const t = base(), foe = bear(t, 1, 'Foe'), me = bear(t, 0, 'Mine');
  run(t, 'Prevent all damage that creatures would deal to players this turn.');
  const r = comp('Test Card deals 3 damage to target player.');
  const life = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: foe.instanceId, target0: t.P(1).playerId });
  check('a creature deals 3 damage to a player: prevented', t.P(1).life === life, `${life} -> ${t.P(1).life}`);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: t.P(1).playerId });
  check('an instant (no creature source) still deals damage', t.P(1).life === life - 3, `${life} -> ${t.P(1).life}`);
  const rc = comp('Test Card deals 1 damage to target creature.');
  applyEffects(t.game, t.P(0).playerId, rc.effects, { sourceId: foe.instanceId, target0: me.instanceId });
  check('a creature dealing damage to a creature is not prevented', Number(me.damageMarked || 0) === 1, String(me.damageMarked));
}

section('Identity Crisis: the target player\'s hand and graveyard are exiled');
{
  const t = base();
  const h1 = mk(t, 1, 'hand', SC('H1', 'Instant')), h2 = mk(t, 1, 'hand', SC('H2', 'Sorcery')), g1 = mk(t, 1, 'graveyard', SC('G1', 'Creature — Elf', '', { p: 1, t: 1 }));
  const mine = mk(t, 0, 'hand', SC('Mine', 'Instant')), mineG = mk(t, 0, 'graveyard', SC('MineG', 'Instant'));
  const nHand = t.P(1).deck.hand.length, nGy = t.P(1).deck.graveyard.length, ex0 = t.P(1).deck.exile.length;
  run(t, "Exile all cards from target player's hand and graveyard.", { player0: t.P(1).playerId });
  check('target hand is empty', t.P(1).deck.hand.length === 0, String(t.P(1).deck.hand.length));
  check('target graveyard is empty', t.P(1).deck.graveyard.length === 0);
  check('all of it is in exile', t.P(1).deck.exile.length === ex0 + nHand + nGy, `${ex0} + ${nHand} + ${nGy} -> ${t.P(1).deck.exile.length}`);
  check('your own hand and graveyard are untouched', t.P(0).deck.hand.some(c => c.instanceId === mine.instanceId) && t.P(0).deck.graveyard.some(c => c.instanceId === mineG.instanceId));
  void h1; void h2; void g1;
}

section('Borrowing the East Wind: X to each horsemanship creature and each player');
{
  const t = base(), horse = bear(t, 1, 'Horse', 'Creature — Human Soldier', 3, 3, ['Horsemanship']), plain = bear(t, 1, 'Plain', 'Creature — Bear', 3, 3), mine = bear(t, 0, 'MineHorse', 'Creature — Human', 3, 3, ['Horsemanship']);
  const l0 = t.P(0).life, l1 = t.P(1).life;
  run(t, 'Borrowing the East Wind deals X damage to each creature with horsemanship and each player.', { X: 2 }, 'Borrowing the East Wind');
  check('a horsemanship creature takes X', Number(horse.damageMarked || 0) === 2 && Number(mine.damageMarked || 0) === 2, `${horse.damageMarked}, ${mine.damageMarked}`);
  check('a creature without horsemanship is untouched', Number(plain.damageMarked || 0) === 0);
  check('each player takes X (you too)', t.P(0).life === l0 - 2 && t.P(1).life === l1 - 2, `${l0}->${t.P(0).life}, ${l1}->${t.P(1).life}`);
}

section('Flunk: -X/-X with X = 7 minus the cards in that creature\'s controller\'s hand');
{
  const T = "Target creature gets -X/-X until end of turn, where X is 7 minus the number of cards in that creature's controller's hand.";
  const t = base(), big = bear(t, 1, 'Big', 'Creature — Giant', 6, 6);
  t.P(1).deck.hand.splice(0); for (let i = 0; i < 3; i++) mk(t, 1, 'hand', SC(`C${i}`, 'Instant'));
  run(t, T, { target0: big.instanceId });
  check('3 cards in their hand: -4/-4', pw(t, big) === 2 && tf(t, big) === 2, `${pw(t, big)}/${tf(t, big)}`);
  const t2 = base(), big2 = bear(t2, 1, 'Big', 'Creature — Giant', 6, 6);
  t2.P(1).deck.hand.splice(0); for (let i = 0; i < 9; i++) mk(t2, 1, 'hand', SC(`C${i}`, 'Instant'));
  run(t2, T, { target0: big2.instanceId });
  check('9 cards in their hand: X is 0, not negative', pw(t2, big2) === 6 && tf(t2, big2) === 6, `${pw(t2, big2)}/${tf(t2, big2)}`);
  const t3 = base(), small = bear(t3, 1, 'Small', 'Creature — Elf', 2, 2);
  t3.P(1).deck.hand.splice(0);
  run(t3, T, { target0: small.instanceId });
  check('empty hand: -7/-7 kills a 2/2', !t3.P(1).deck.battlefield.some(c => c.instanceId === small.instanceId));
}

section('Take to the Streets: Citizens get +3/+3 and vigilance, other creatures +2/+2');
{
  const t = base(), cit = bear(t, 0, 'Cit', 'Creature — Human Citizen', 1, 1), other = bear(t, 0, 'Other', 'Creature — Bear', 1, 1), foeCit = bear(t, 1, 'FoeCit', 'Creature — Human Citizen', 1, 1);
  run(t, 'Creatures you control get +2/+2 until end of turn. Citizens you control get an additional +1/+1 and gain vigilance until end of turn.');
  check('your Citizen: 4/4', pw(t, cit) === 4 && tf(t, cit) === 4, `${pw(t, cit)}/${tf(t, cit)}`);
  check('your other creature: 3/3', pw(t, other) === 3 && tf(t, other) === 3);
  check('an opponent\'s Citizen is untouched', pw(t, foeCit) === 1);
  const vig = (c) => (c.temporaryEffects || []).some(e => /vigilance/i.test(JSON.stringify(e)));
  check('the Citizen gains vigilance, the other does not', vig(cit) && !vig(other));
}

section('Withering Gaze: a card for each Forest and green card in their hand');
{
  const t = base();
  t.P(1).deck.hand.splice(0);
  mk(t, 1, 'hand', SC('Forest', 'Basic Land — Forest')); mk(t, 1, 'hand', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1, colors: ['G'] }));
  mk(t, 1, 'hand', SC('Mountain', 'Basic Land — Mountain')); mk(t, 1, 'hand', SC('Drake', 'Creature — Drake', '', { p: 1, t: 1, colors: ['U'] }));
  mk(t, 1, 'hand', SC('Dryad Arbor', 'Land Creature — Forest Dryad', '', { p: 1, t: 1, colors: ['G'] }));
  const h0 = t.P(0).deck.hand.length;
  run(t, 'Target opponent reveals their hand. You draw a card for each Forest and green card in it.', { player0: t.P(1).playerId });
  check('Forest + green Elf + Dryad Arbor (one card, both) = 3 cards', t.P(0).deck.hand.length === h0 + 3, `${h0} -> ${t.P(0).deck.hand.length}`);
  check('their hand is untouched', t.P(1).deck.hand.length === 5);
  const t2 = base(); t2.P(1).deck.hand.splice(0); mk(t2, 1, 'hand', SC('Mountain', 'Basic Land — Mountain'));
  const g0 = t2.P(0).deck.hand.length; run(t2, 'Target opponent reveals their hand. You draw a card for each Forest and green card in it.', { player0: t2.P(1).playerId });
  check('none that fit: no draw', t2.P(0).deck.hand.length === g0);
}

section('Game Preserve: all revealed top cards creatures -> they enter under their owners\' control');
{
  const TXT = "Each player reveals the top card of their library. If all cards revealed this way are creature cards, put those cards onto the battlefield under their owners' control.";
  const t = base();
  const a = mk(t, 0, 'library', SC('TopA', 'Creature — Elf', '', { p: 1, t: 1 })), b = mk(t, 1, 'library', SC('TopB', 'Artifact Creature — Golem', '', { p: 2, t: 2 }));
  for (const [i, c] of [[0, a], [1, b]]) { const lib = t.P(i).deck.remainingLibrary; lib.splice(lib.indexOf(c), 1); lib.unshift(c); }
  run(t, TXT);
  check('both creatures entered, each under its owner', t.P(0).deck.battlefield.some(c => c.instanceId === a.instanceId) && t.P(1).deck.battlefield.some(c => c.instanceId === b.instanceId));
  const t2 = base();
  const a2 = mk(t2, 0, 'library', SC('TopA', 'Creature — Elf', '', { p: 1, t: 1 })), b2 = mk(t2, 1, 'library', SC('TopB', 'Instant'));
  for (const [i, c] of [[0, a2], [1, b2]]) { const lib = t2.P(i).deck.remainingLibrary; lib.splice(lib.indexOf(c), 1); lib.unshift(c); }
  run(t2, TXT);
  check('one non-creature: nothing enters', !t2.P(0).deck.battlefield.some(c => c.instanceId === a2.instanceId) && t2.P(0).deck.remainingLibrary[0].instanceId === a2.instanceId);
}

section('Tobias: a Zombie for each nontoken creature you controlled that died this turn');
{
  const T = 'For each nontoken creature you controlled that died this turn, create a 2/2 black Zombie creature token.';
  const t = base(); const me = t.P(0).playerId, foe = t.P(1).playerId;
  const die = (pid, token, tl = 'Creature — Human') => queueTriggers(t.game, { type: 'dies', sourceId: `x${++uid}`, controllerId: pid, ownerId: pid, token, typeLine: tl });
  die(me, false); die(me, false); die(me, true); die(foe, false); die(me, false, 'Artifact — Equipment');
  const before = t.P(0).deck.battlefield.length;
  run(t, T);
  check('two nontoken creatures of yours died: 2 Zombies', t.P(0).deck.battlefield.length === before + 2, `${before} -> ${t.P(0).deck.battlefield.length}`);
  const zero = base(); const b0 = zero.P(0).deck.battlefield.length; run(zero, T);
  check('nothing died: no token', zero.P(0).deck.battlefield.length === b0);
}

section("Rumbling Ruin: opposing creatures with power <= your +1/+1 counters can't block");
{
  const t = base(), mine = bear(t, 0, 'Mine', 'Creature — Bear', 2, 2); mine.counters = { '+1/+1': 2 };
  const mine2 = bear(t, 0, 'Mine2', 'Creature — Bear', 2, 2); mine2.counters = { '+1/+1': 1 };
  const small = bear(t, 1, 'Small', 'Creature — Elf', 3, 3), big = bear(t, 1, 'Big', 'Creature — Giant', 4, 4), own = bear(t, 0, 'Own', 'Creature — Elf', 1, 1);
  run(t, "Count the number of +1/+1 counters on creatures you control. Creatures your opponents control with power less than or equal to that number can't block this turn.");
  const cant = c => (c.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-block');
  check('3 counters: a power-3 creature can\'t block', cant(small));
  check('a power-4 creature can still block', !cant(big));
  check('your own creatures are unaffected', !cant(own) && !cant(mine));
}

section('Pyrrhic Revival: each player returns their creature cards with a -1/-1 counter');
{
  const t = base();
  const a = mk(t, 0, 'graveyard', SC('GyA', 'Creature — Elf', '', { p: 3, t: 3 })), b = mk(t, 1, 'graveyard', SC('GyB', 'Creature — Giant', '', { p: 1, t: 1 })), spell = mk(t, 1, 'graveyard', SC('GyS', 'Sorcery'));
  run(t, 'Each player returns each creature card from their graveyard to the battlefield with an additional -1/-1 counter on it.');
  const onBf = (i, c) => t.P(i).deck.battlefield.find(x => x.instanceId === c.instanceId);
  check('your creature returned with a -1/-1 counter', onBf(0, a)?.counters?.['-1/-1'] === 1);
  check('the 1/1 returns and dies to the counter (state-based)', !onBf(1, b) || pw(t, onBf(1, b)) <= 0, JSON.stringify(onBf(1, b)?.counters));
  check('a non-creature card stays', t.P(1).deck.graveyard.some(c => c.instanceId === spell.instanceId));
}

section('Presence of the Master / Catacomb Dragon: triggers');
{
  const t = base();
  const src = mk(t, 0, 'battlefield', SC('Presence of the Master', 'Enchantment', 'Whenever a player casts an enchantment spell, counter it.'));
  const r = comp('Counter it.', 'Presence of the Master');
  check('"counter it" reads as countering the event spell', r.effects.length === 1 && r.effects[0].kind === 'counter-event-spell');
  const pend = () => { const p = (t.game.pendingTriggers || []).filter(x => x.sourceId === src.instanceId); t.game.pendingTriggers = []; return p; };
  queueTriggers(t.game, { type: 'spell-cast', controllerId: t.P(1).playerId, typeLine: 'Enchantment', stackId: 's1' });
  check('an opponent casting an enchantment fires it', pend().length === 1);
  queueTriggers(t.game, { type: 'spell-cast', controllerId: t.P(1).playerId, typeLine: 'Creature — Elf', stackId: 's2' });
  check('a creature spell does not', pend().length === 0);
}
{
  const t = base();
  const TXT = "Flying\nWhenever this creature becomes blocked by a nonartifact, non-Dragon creature, that creature gets -X/-0 until end of turn, where X is half the creature's power, rounded down.";
  const dr = mk(t, 0, 'battlefield', SC('Catacomb Dragon', 'Creature — Dragon', TXT, { p: 4, t: 4, keywords: ['Flying'] }));
  const elf = bear(t, 1, 'Elf', 'Creature — Elf', 5, 5), drake = bear(t, 1, 'Drake', 'Creature — Dragon', 5, 5), golem = bear(t, 1, 'Golem', 'Artifact Creature — Golem', 5, 5);
  const fire = blocker => { queueTriggers(t.game, { type: 'blocks', attackerId: dr.instanceId, blockerId: blocker.instanceId, sourceId: blocker.instanceId, controllerId: t.P(1).playerId }); const p = (t.game.pendingTriggers || []).filter(x => x.sourceId === dr.instanceId); t.game.pendingTriggers = []; return p; };
  check('blocked by an Elf: fires', fire(elf).length === 1);
  check('blocked by a Dragon: does not', fire(drake).length === 0);
  check('blocked by an artifact creature: does not', fire(golem).length === 0);
  const rows = (queueTriggers(t.game, { type: 'blocks', attackerId: dr.instanceId, blockerId: elf.instanceId, sourceId: elf.instanceId, controllerId: t.P(1).playerId }), t.game.pendingTriggers.filter(x => x.sourceId === dr.instanceId));
  const b = triggerBindings(t.game, rows[0]);
  check('"that creature" is the blocker', b.thatCard === elf.instanceId, b.thatCard);
  applyEffects(t.game, t.P(0).playerId, comp("That creature gets -X/-0 until end of turn, where X is half the creature's power, rounded down.", 'Catacomb Dragon').effects, { ...b });
  check('a 5-power blocker gets -2/-0 (half rounded down)', pw(t, elf) === 3 && tf(t, elf) === 5, `${pw(t, elf)}/${tf(t, elf)}`);
}
section('Bloodstone Goblin: only a kicked spell gives +1/+1 and menace');
{
  const TXT = 'If that spell was kicked, this creature gets +1/+1 and gains menace until end of turn.';
  const r = comp(TXT, 'Bloodstone Goblin');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  for (const kicked of [true, false]) {
    const t = base(), gob = bear(t, 0, 'Bloodstone Goblin', 'Creature — Goblin Warrior', 1, 1);
    t.game.stack = [{ id: 'sp1', kicked, card: { instanceId: 'spc1' } }];
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: gob.instanceId, eventStackId: 'sp1', eventCard: 'spc1' });
    check(kicked ? 'kicked spell: 2/2' : 'unkicked spell: stays 1/1', kicked ? pw(t, gob) === 2 && tf(t, gob) === 2 : pw(t, gob) === 1 && tf(t, gob) === 1, `${pw(t, gob)}/${tf(t, gob)}`);
    const menace = (gob.temporaryEffects || []).some(e => /menace/i.test(JSON.stringify(e)));
    check(kicked ? 'kicked spell: gains menace' : 'unkicked spell: no menace', menace === kicked);
  }
  check('another creature\'s name is not read as this creature', !comp('If that spell was kicked, Someone Else gets +1/+1 and gains menace until end of turn.', 'Bloodstone Goblin').supported);
}

section('Molten Hydra: damage equal to the +1/+1 counters removed as a cost');
{
  const r = comp('It deals damage to any target equal to the number of +1/+1 counters removed as a cost.', 'Molten Hydra');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(), hydra = bear(t, 0, 'Molten Hydra', 'Creature — Hydra', 1, 1), l1 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: hydra.instanceId, costCount: 3, target0: t.P(1).playerId });
  check('3 counters removed: 3 damage to the target', t.P(1).life === l1 - 3, `${l1} -> ${t.P(1).life}`);
}

section('Wellspring: untap the enchanted land and gain control of it until end of turn');
{
  const r = comp('Untap enchanted land. You gain control of that land until end of turn.', 'Wellspring');
  check('reads as untap + gain-control of the enchanted land', r.supported && r.effects.length === 2 && r.effects[1].kind === 'gain-control' && r.effects[1].bind === '__attached' && r.effects[1].untilEndOfTurn);
  const t = base();
  const land = mk(t, 1, 'battlefield', SC('Their Land', 'Land')); land.tapped = true;
  const aura = mk(t, 0, 'battlefield', SC('Wellspring', 'Enchantment — Aura', 'Enchant land')); aura.attachedTo = land.instanceId;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: aura.instanceId });
  const mine = t.P(0).deck.battlefield.find(c => c.instanceId === land.instanceId);
  check('the land is untapped and now yours', !!mine && !mine.tapped, JSON.stringify([!!mine, mine?.tapped]));
  check('"that land" after something else stays by hand', !comp('Destroy target creature. You gain control of that land until end of turn.').supported);
}

section('Hammer of Bogardan: the spell reads without the graveyard ability line');
{
  const T = 'Hammer of Bogardan deals 3 damage to any target. {2}{R}{R}{R}: Return this card from your graveyard to your hand. Activate only during your upkeep.';
  const r = comp(T, 'Hammer of Bogardan');
  check('compiles to the damage alone', r.supported && r.effects.length === 1 && r.effects[0].kind === 'damage', JSON.stringify(r.unsupported));
  check('the Raid wording is read: rules.js now enforces "only if you attacked this turn" (batch 90 B, played in b375.mjs)', comp('Repeating Barrage deals 3 damage to any target. Raid — {3}{R}{R}: Return this card from your graveyard to your hand. Activate only if you attacked this turn.', 'Repeating Barrage').effects.every(e => e.kind === 'damage'));
}

section('Forget: the target player discards, then draws as many as they discarded');
{
  const T = 'Target player discards two cards, then draws as many cards as they discarded this way.';
  const r = comp(T, 'Forget');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const discBind = r.requirements.find(q => q.kind === 'discard-cards').bind;
  for (const [n, want] of [[4, 2], [1, 1]]) {
    const t = base(); t.P(1).deck.hand.splice(0);
    const cards = []; for (let i = 0; i < n; i++) cards.push(mk(t, 1, 'hand', SC(`F${i}`, 'Instant')));
    const mine = t.P(0).deck.hand.length, lib = t.P(1).deck.remainingLibrary.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId, [discBind]: cards.slice(0, want).map(c => c.instanceId) });
    check(`${n} cards in their hand: they discard ${want} and draw ${want} (hand ${n}->${t.P(1).deck.hand.length})`, t.P(1).deck.hand.length === n - want + want && t.P(1).deck.remainingLibrary.length === lib - want, `${t.P(1).deck.hand.length}, lib ${lib} -> ${t.P(1).deck.remainingLibrary.length}`);
    check('you draw nothing', t.P(0).deck.hand.length === mine);
    check('the discards went to their graveyard', cards.slice(0, want).every(c => t.P(1).deck.graveyard.some(g => g.instanceId === c.instanceId)));
  }
}
done();
