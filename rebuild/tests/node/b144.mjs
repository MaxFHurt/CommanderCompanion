// Phase 14 batch 14 (B): wordings added in src/engine/effects-b124B.js. Each wording is played through the real engine with a case that must
// happen and a case that must not.   node tests/node/b144.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(14);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b144-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(decks = ['simic', 'simic']) {
  const t = newGame(decks); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const run = (t, text, bindings = {}, who = 0, name) => { const r = comp(text, name); applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, ...bindings }); return r; };
const creature = (t, i, name, type = 'Creature — Bear', p = 2, th = 2, x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p, t: th, ...x }));
const onBf = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
const inGy = (t, i, c) => t.P(i).deck.graveyard.some(x => x.instanceId === c.instanceId);
const tokens = (t, i, name) => t.P(i).deck.battlefield.filter(c => c.token && (t.game.cardDefinitions[c.definitionId]?.name === name)).length;

section('sacrifice with a list of types');
{
  const r = comp('Each opponent sacrifices a creature or enchantment of their choice.');
  const rq = r.requirements.find(q => q.kind === 'card-selection');
  check('Mire in Misery: supported, the choice is creature or enchantment', r.supported && rq && rq.filter === 'creature or enchantment', JSON.stringify(r.requirements));
  const t = base(), bear = creature(t, 1, 'Bear'), ench = mk(t, 1, 'battlefield', SC('Charm', 'Enchantment')), art = mk(t, 1, 'battlefield', SC('Relic', 'Artifact')), mine = creature(t, 0, 'Mine');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [rq.bind]: [ench.instanceId] });
  check('their enchantment goes; their creature, artifact and my creature stay', inGy(t, 1, ench) && onBf(t, 1, bear) && onBf(t, 1, art) && onBf(t, 0, mine));
  const r2 = comp('That player sacrifices an artifact, creature, or land of their choice.');
  const rq2 = r2.requirements.find(q => q.kind === 'card-selection');
  check('Braids: supported, three types', r2.supported && rq2.filter === 'artifact or creature or land', JSON.stringify(r2.requirements));
  const t2 = base(), braids = mk(t2, 0, 'battlefield', SC('Braids, Cabal Minion', 'Legendary Creature — Human Minion', "At the beginning of each player's upkeep, that player sacrifices an artifact, creature, or land of their choice.", { p: 2, t: 2 }));
  const foe = t2.P(1).playerId, q = queueTriggers(t2.game, { type: 'upkeep', playerId: foe });
  check('the upkeep of the opponent queues the trigger and "that player" is that opponent', q.length === 1 && triggerBindings(t2.game, q[0]).eventPlayer === foe);
  const land = mk(t2, 1, 'battlefield', SC('Swamp', 'Land'));
  applyEffects(t2.game, t2.P(0).playerId, comp('That player sacrifices an artifact, creature, or land of their choice.').effects, { sourceId: braids.instanceId, eventPlayer: foe, [rq2.bind]: [land.instanceId] });
  check('their land is sacrificed, not mine', inGy(t2, 1, land) && onBf(t2, 0, braids));
  check('unknown type words stay by hand', !comp('Each opponent sacrifices a creature or Walker of their choice.').supported);
}

section('"Each player who controls …"');
{
  const r = comp('Each player who controls a creature with power 4 or greater draws a card.');
  check('Shatter the Sky: supported', r.supported && r.effects[0].kind === 'b124B-each-controller', JSON.stringify(r.effects));
  const t = base(); creature(t, 0, 'Big', 'Creature — Giant', 4, 4); creature(t, 1, 'Small', 'Creature — Bear', 3, 3);
  const h0 = t.P(0).deck.hand.length, h1 = t.P(1).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('only the player with a power 4 creature draws', t.P(0).deck.hand.length === h0 + 1 && t.P(1).deck.hand.length === h1, `${t.P(0).deck.hand.length - h0} / ${t.P(1).deck.hand.length - h1}`);
  const r2 = comp('Each player who controls an artifact or enchantment creates a 2/2 green Bear creature token.');
  const t2 = base(); mk(t2, 0, 'battlefield', SC('Relic', 'Artifact')); mk(t2, 1, 'battlefield', SC('Charm', 'Enchantment')); const t3 = base(); mk(t3, 1, 'battlefield', SC('Charm', 'Enchantment'));
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null }); applyEffects(t3.game, t3.P(0).playerId, r2.effects, { sourceId: null });
  check('Fade from History: each who controls one gets a Bear', tokens(t2, 0, 'Bear') === 1 && tokens(t2, 1, 'Bear') === 1, `${tokens(t2, 0, 'Bear')} ${tokens(t2, 1, 'Bear')}`);
  check('the player with none gets none (and the token goes to the one who controls it, not the caster)', tokens(t3, 0, 'Bear') === 0 && tokens(t3, 1, 'Bear') === 1);
  const r3 = comp("Each player who controls a permanent named Bonder's Ornament draws a card.", "Bonder's Ornament");
  const t4 = base(); mk(t4, 1, 'battlefield', SC("Bonder's Ornament", 'Artifact')); const a0 = t4.P(0).deck.hand.length, a1 = t4.P(1).deck.hand.length;
  applyEffects(t4.game, t4.P(0).playerId, r3.effects, { sourceId: null });
  check("Bonder's Ornament: only a player who controls one draws", r3.supported && t4.P(0).deck.hand.length === a0 && t4.P(1).deck.hand.length === a1 + 1);
  check('a "who controls" with a verb we do not read stays by hand', !comp('Each player who controls a creature sacrifices it.').supported);
}

section('untap up to N lands');
{
  const r = comp('You untap up to six lands.');
  const t = base(); const lands = [0, 1, 2, 3, 4, 5, 6, 7].map(i => mk(t, 0, 'battlefield', SC(`L${i}`, 'Land'))); for (const l of lands) l.tapped = true;
  const foeLand = mk(t, 1, 'battlefield', SC('Foe', 'Land')); foeLand.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('Time Spiral: six of my eight tapped lands untap', r.supported && lands.filter(l => !l.tapped).length === 6 && foeLand.tapped, `${lands.filter(l => !l.tapped).length}`);
  const t2 = base(); const one = mk(t2, 0, 'battlefield', SC('Only', 'Land')); one.tapped = true; const un = mk(t2, 0, 'battlefield', SC('Fresh', 'Land'));
  const r2 = comp('Draw three cards, untap up to two lands, then discard a card.'); const h = t2.P(0).deck.hand.length;
  const rq = r2.requirements.find(q => q.kind === 'discard-cards'), junk = mk(t2, 0, 'hand', SC('Junk', 'Instant'));
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, [rq.bind]: [junk.instanceId] });
  check('Pore Over the Pages: supported, draws three, untaps the one tapped land, discards the chosen card', r2.supported && !one.tapped && t2.P(0).deck.hand.length === h + 3 && t2.P(0).deck.graveyard.some(c => c.instanceId === junk.instanceId), `${t2.P(0).deck.hand.length - h}`);
}

section('life loss by a fraction');
{
  const t = base(); t.P(0).life = 40; t.P(1).life = 7;
  const r = run(t, 'Each player loses a third of their life, rounded up.');
  check('Dire Fleet Ravager: 40 -> 26 and 7 -> 4 (rounded up)', r.supported && t.P(0).life === 26 && t.P(1).life === 4, `${t.P(0).life} ${t.P(1).life}`);
  const t2 = base(); t2.P(0).life = 20; t2.P(1).life = 9;
  run(t2, 'Each opponent loses half their life, rounded up.');
  check('Betor: each opponent loses half, rounded up; I lose nothing', t2.P(0).life === 20 && t2.P(1).life === 4, `${t2.P(0).life} ${t2.P(1).life}`);
  const t3 = base(); t3.P(1).life = 9; run(t3, 'Each opponent loses half their life, rounded down.');
  check('rounded down: 9 -> 5', t3.P(1).life === 5, `${t3.P(1).life}`);
  const t4 = base(['simic', 'simic', 'simic']); t4.P(1).life = 30; t4.P(2).life = 10; run(t4, 'Each opponent loses half their life, rounded up.');
  check('worked out per opponent (30 -> 15, 10 -> 5)', t4.P(1).life === 15 && t4.P(2).life === 5, `${t4.P(1).life} ${t4.P(2).life}`);
  const t5 = base(); t5.P(1).life = 0; t5.P(1).life = 1; run(t5, 'Each opponent loses half their life, rounded down.');
  check('one life rounded down: nothing lost', t5.P(1).life === 1);
}

section('comma lists and "shuffles"');
{
  const r = comp('Each opponent discards a card, you draw a card, and you gain 2 life.');
  check('Daemogoth Woe-Eater: supported', r.supported && r.effects.length === 3, JSON.stringify(r.effects));
  const t = base(); const l0 = t.P(0).life, h0 = t.P(0).deck.hand.length; const rq = r.requirements.find(q => q.kind === 'discard-cards');
  const fh = mk(t, 1, 'hand', SC('Foe card', 'Instant'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...(rq ? { [rq.bind]: [fh.instanceId] } : {}) });
  check('I draw 1 and gain 2; the opponent discards', t.P(0).deck.hand.length === h0 + 1 && t.P(0).life === l0 + 2 && t.P(1).deck.graveyard.some(c => c.instanceId === fh.instanceId));
  for (const s of ['Draw a card, then discard a card unless you control a land.', 'You may draw a card, and you gain 2 life.', 'Draw a card, and put it on the bottom of your library.', 'Target creature gets +1/+1, gains flying, and gains haste until end of turn.'])
    check(`not read as a list: ${s}`, !comp(s).supported, JSON.stringify(comp(s).effects));
  check('the plain list still reads', comp('You draw a card, and you gain 2 life.').supported && comp('Draw a card, gain 2 life, and scry 1.').supported);
  const r2 = comp('Target player shuffles.');
  check('Lantern of Insight: target player shuffles', r2.supported && r2.requirements.some(q => q.kind === 'player'), JSON.stringify(r2));
}

section('"for each opponent who …"');
{
  const t = base(['simic', 'simic', 'simic']);
  applyEffects(t.game, t.P(0).playerId, comp('Target opponent loses 2 life.').effects, { sourceId: null, player0: t.P(1).playerId, onEvent: e => queueTriggers(t.game, e) });
  const r = comp('Investigate for each opponent who lost life this turn.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('Teysa: one Clue (one of two opponents lost life)', r.supported && tokens(t, 0, 'Clue') === 1, `${tokens(t, 0, 'Clue')}`);
  const t2 = base(['simic', 'simic', 'simic']); applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('nobody lost life: no Clue', tokens(t2, 0, 'Clue') === 0);
  const t3 = base(['simic', 'simic', 'simic']); applyEffects(t3.game, t3.P(0).playerId, comp('You lose 2 life.').effects, { sourceId: null, onEvent: e => queueTriggers(t3.game, e) });
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null });
  check('my own life loss does not count (only opponents)', tokens(t3, 0, 'Clue') === 0, `${tokens(t3, 0, 'Clue')}`);
  const r2 = comp('Investigate once for each opponent who has more cards in hand than you.');
  const t4 = base(['simic', 'simic', 'simic']); t4.P(0).deck.hand.length = 0; for (let i = 0; i < 3; i++) mk(t4, 1, 'hand', SC('A' + i, 'Instant')); t4.P(2).deck.hand.length = 0;
  applyEffects(t4.game, t4.P(0).playerId, r2.effects, { sourceId: null });
  check('Wojek Investigator: only the opponent with more cards counts', r2.supported && tokens(t4, 0, 'Clue') === 1, `${tokens(t4, 0, 'Clue')}`);
  const t5 = base(['simic', 'simic', 'simic']); t5.P(0).deck.hand.length = 0; t5.P(1).deck.hand.length = 0; t5.P(2).deck.hand.length = 0;
  applyEffects(t5.game, t5.P(0).playerId, r2.effects, { sourceId: null });
  check('everyone has none: no Clue', tokens(t5, 0, 'Clue') === 0);
  const r3 = comp('Create a 1/1 green Phyrexian Insect creature token with infect for each poison counter your opponents have.');
  const t6 = base(['simic', 'simic', 'simic']); t6.P(1).poison = 3; t6.P(2).poison = 2; t6.P(0).poison = 4; applyEffects(t6.game, t6.P(0).playerId, r3.effects, { sourceId: null });
  check('Phyrexian Swarmlord: 5 Insects (opponents only)', r3.supported && tokens(t6, 0, 'Insect') === 5, `${tokens(t6, 0, 'Insect')}`);
  const r4 = comp('Draw a card for each opponent who drew two or more cards this turn, then create a Treasure token for each opponent who had two or more lands enter the battlefield under their control this turn.');
  const t7 = base(['simic', 'simic', 'simic']);
  applyEffects(t7.game, t7.P(1).playerId, comp('Draw two cards.').effects, { sourceId: null, onEvent: e => queueTriggers(t7.game, e) });
  const h = t7.P(0).deck.hand.length; applyEffects(t7.game, t7.P(0).playerId, r4.effects, { sourceId: null });
  check("Smuggler's Share: one card for the opponent who drew two, no Treasure", r4.supported && t7.P(0).deck.hand.length === h + 1 && tokens(t7, 0, 'Treasure') === 0, `${t7.P(0).deck.hand.length - h} ${tokens(t7, 0, 'Treasure')}`);
}

section('excess damage tokens');
{
  const r = comp('Test Card deals X damage to target creature. Create a number of tapped Treasure tokens equal to the amount of excess damage dealt to that creature this way.');
  const rq = r.requirements.find(q => q.kind === 'target');
  const t = base(), vic = creature(t, 1, 'Victim', 'Creature — Bear', 2, 2);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 5, [rq.bind]: vic.instanceId });
  check('Hell to Pay: 5 damage to a 2/2 makes 3 tapped Treasures', r.supported && tokens(t, 0, 'Treasure') === 3 && t.P(0).deck.battlefield.filter(c => c.token && c.tapped).length === 3, `${tokens(t, 0, 'Treasure')}`);
  const t2 = base(), vic2 = creature(t2, 1, 'Victim', 'Creature — Bear', 2, 2);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, X: 2, [rq.bind]: vic2.instanceId });
  check('exactly lethal: no Treasure', tokens(t2, 0, 'Treasure') === 0);
  const t3 = base(), vic3 = creature(t3, 1, 'Victim', 'Creature — Bear', 2, 2); vic3.damageMarked = 1;
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, X: 3, [rq.bind]: vic3.instanceId });
  check('already damaged: only the damage beyond lethal counts (3 - 1 = 2)', tokens(t3, 0, 'Treasure') === 2, `${tokens(t3, 0, 'Treasure')}`);
  const r2 = comp('Test Card deals X damage to target creature. Create a number of 1/1 red Goblin creature tokens equal to the amount of excess damage dealt to that creature this way.');
  const t4 = base(), vic4 = creature(t4, 1, 'Victim', 'Creature — Bear', 1, 1);
  applyEffects(t4.game, t4.P(0).playerId, r2.effects, { sourceId: null, X: 4, [r2.requirements.find(q => q.kind === 'target').bind]: vic4.instanceId });
  check('Goblin Negotiation: 3 Goblins untapped', r2.supported && tokens(t4, 0, 'Goblin') === 3 && t4.P(0).deck.battlefield.filter(c => c.token && c.tapped).length === 0);
  const r3 = comp('Target creature you control deals damage equal to its power to target creature you don\'t control. Create a number of 1/1 green Elf Warrior creature tokens equal to the amount of excess damage dealt this way.');
  check('Windswift Slice: supported', r3.supported, JSON.stringify(r3.unsupported));
}

section('tokens that are all colors, "its colors", "don\'t untap"');
{
  const t = base(); run(t, "Create a 2/2 Elemental creature token that's all colors.");
  const tok = t.P(0).deck.battlefield.find(c => c.token), d = t.game.cardDefinitions[tok.definitionId];
  check('The Wandering Minstrel: a token of all five colors', (d.colors || []).length === 5, JSON.stringify(d.colors));
  const t2 = base(), vic = creature(t2, 1, 'Two colors', 'Creature — Bear', 2, 2, { colors: ['G', 'U'] }), mono = creature(t2, 1, 'One', 'Creature — Bear', 2, 2, { colors: ['G'] });
  const r = comp('Destroy target creature or planeswalker. You gain 1 life for each of its colors.');
  const l0 = t2.P(0).life; applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: vic.instanceId });
  check('Breathe Your Last: destroyed a two-color creature, gain 2', r.supported && inGy(t2, 1, vic) && t2.P(0).life === l0 + 2, `${t2.P(0).life - l0}`);
  const l1 = t2.P(0).life; applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: mono.instanceId });
  check('a one-color creature: gain 1', t2.P(0).life === l1 + 1);
  const t3 = base(), bear = creature(t3, 1, 'Bear'), relic = mk(t3, 1, 'battlefield', SC('Relic', 'Artifact')), forest = mk(t3, 1, 'battlefield', SC('Forest', 'Land')), mine = creature(t3, 0, 'Mine');
  const r2 = comp("Artifacts and creatures target opponent controls don't untap during that player's next untap step.");
  applyEffects(t3.game, t3.P(0).playerId, r2.effects, { sourceId: null, [r2.requirements[0].bind]: t3.P(1).playerId });
  const skip = c => (c.temporaryEffects || []).some(e => e.kind === 'skip-next-untap');
  check('Icebreaker Kraken: their creature and artifact will not untap; land and my creature are fine', r2.supported && skip(bear) && skip(relic) && !skip(forest) && !skip(mine));
  const t4 = base(), b4 = creature(t4, 1, 'Bear'), o4 = creature(t4, 0, 'Mine'); const r3 = comp("Tap all creatures target player controls. Those creatures don't untap during that player's next untap step.");
  applyEffects(t4.game, t4.P(0).playerId, r3.effects, { sourceId: null, [r3.requirements[0].bind]: t4.P(1).playerId });
  check('Sleep: their creature is tapped and will not untap; mine is untouched', r3.supported && b4.tapped && skip(b4) && !o4.tapped && !skip(o4));
  const t5 = base(), l5 = mk(t5, 1, 'battlefield', SC('Forest', 'Land')); const r4 = comp("Lands target player controls don't untap during their next untap step.");
  applyEffects(t5.game, t5.P(0).playerId, r4.effects, { sourceId: null, [r4.requirements[0].bind]: t5.P(1).playerId });
  check('Mana Vapors: their land will not untap', r4.supported && skip(l5));
}

section('base power and toughness with keywords, additional counters, "also"');
{
  const r = comp('Until end of turn, target creature you control has base power and toughness 4/4 and gains flying and hexproof.');
  check('Water Wings: supported (animate + two keywords)', r.supported && r.effects.length === 3 && r.effects[0].kind === 'animate', JSON.stringify(r.effects));
  const t = base(), bear = creature(t, 0, 'Bear', 'Creature — Bear', 1, 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: bear.instanceId });
  const d = definitionFor(t.game, bear);
  check('the creature is 4/4 with flying and hexproof until end of turn', effectivePower(bear, d, t.game) === 4 && effectiveToughness(bear, d, t.game) === 4 && cardHasKeyword(bear, d, 'flying') && cardHasKeyword(bear, d, 'hexproof'), `${effectivePower(bear, d, t.game)}/${effectiveToughness(bear, d, t.game)}`);
  const r2 = comp('Until end of turn, that creature has base power and toughness 4/4 and gains indestructible.');
  check('"that creature" reading is supported with one binding', r2.supported && new Set(r2.effects.map(e => e.bind)).size === 1, JSON.stringify(r2.effects));
  check('"gains all creature types" or a quoted ability stays by hand', !comp('Until end of turn, that creature has base power and toughness 4/4 and gains all creature types.').supported);
  const t2 = base(), big = creature(t2, 0, 'Big', 'Creature — Giant', 6, 6), vic = creature(t2, 0, 'Ally', 'Creature — Bear', 1, 1);
  const r3 = comp('Untap another target creature you control. Until end of turn, that creature has base power and toughness 4/4 and gains indestructible.');
  check('Taranika text as a whole compiles, both effects on the one target', r3.supported && new Set(r3.effects.map(e => e.bind)).size === 1 && r3.effects.length === 3, JSON.stringify(r3.effects));
}
{
  const r = comp('Return target creature card from your graveyard to the battlefield with two additional +1/+1 counters on it.');
  const t = base(), dead = mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: dead.instanceId });
  const back = t.P(0).deck.battlefield.find(c => c.instanceId === dead.instanceId);
  check('Evil Reawakened: it returns with two +1/+1 counters', r.supported && back && Number(back.counters?.['+1/+1'] || 0) === 2, JSON.stringify(back?.counters));
  check('"an additional counter" (one) is left alone', !comp('Return target creature card from your graveyard to the battlefield with an additional +1/+1 counter on it.').effects.some(e => e.amount === 2));
}
{
  const txt = "Each opponent sacrifices a creature of their choice. If you control a Liliana planeswalker, each opponent also discards a card.";
  const r = comp(txt, "Liliana's Triumph");
  check("Liliana's Triumph: supported", r.supported, JSON.stringify(r.unsupported));
  const play = lili => {
    const t = base(), foe = creature(t, 1, 'Foe', 'Creature — Bear'); if (lili) mk(t, 0, 'battlefield', SC('Liliana, Test', 'Legendary Planeswalker — Liliana'));
    const h = mk(t, 1, 'hand', SC('Foe Card', 'Instant')); const sac = r.requirements.find(q => q.kind === 'card-selection'), dis = r.requirements.find(q => q.kind === 'discard-cards');
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [sac.bind]: [foe.instanceId], [dis.bind]: [h.instanceId] });
    return { sacrificed: inGy(t, 1, foe), discarded: t.P(1).deck.graveyard.some(c => c.instanceId === h.instanceId) };
  };
  const a = play(true), b = play(false);
  check('with a Liliana: sacrifice and discard', a.sacrificed && a.discarded, JSON.stringify(a));
  check('without: the sacrifice only', b.sacrificed && !b.discarded, JSON.stringify(b));
}

section('damage to you for each, exact N targets, "have each opponent lose", "each" with a counter kind');
{
  const r = comp('This creature deals 2 damage to you for each Treasure you control.');
  const t = base(); for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC('Treasure', 'Token Artifact — Treasure')); const l0 = t.P(0).life, l1 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('Black Market Tycoon: 3 Treasures, 6 damage to me, none to them', r.supported && t.P(0).life === l0 - 6 && t.P(1).life === l1, `${l0 - t.P(0).life} / ${l1 - t.P(1).life}`);
  const r1 = comp('Destroy six target creatures.');
  check('Hex: needs exactly six targets', r1.supported && r1.requirements[0].min === 6 && r1.requirements[0].max === 6, JSON.stringify(r1.requirements));
  const t2 = base(), cs = [0, 1, 2, 3, 4, 5, 6].map(i => creature(t2, 1, `C${i}`));
  applyEffects(t2.game, t2.P(0).playerId, r1.effects, { sourceId: null, [r1.requirements[0].bind]: cs.slice(0, 6).map(c => c.instanceId) });
  check('six are destroyed, the seventh is not', cs.slice(0, 6).every(c => inGy(t2, 1, c)) && onBf(t2, 1, cs[6]));
  const r2 = comp('Destroy up to six target nonland permanents, then create six 2/2 green Cat Warrior creature tokens with forestwalk.');
  check('Lord Windgrace: up to six, then six tokens', r2.supported && r2.requirements[0].min === 0 && r2.requirements[0].max === 6 && r2.effects[1].amount === 6, JSON.stringify(r2.requirements));
  const r3 = comp('You may have each opponent lose 1 life.');
  const t3 = base(); applyEffects(t3.game, t3.P(0).playerId, r3.effects, { sourceId: null, [r3.requirements[0].bind]: true });
  const t4 = base(); applyEffects(t4.game, t4.P(0).playerId, r3.effects, { sourceId: null, [r3.requirements[0].bind]: false });
  check('Faerie Tauntings: asks first; yes: they lose 1, no: nothing', r3.supported && r3.requirements[0].kind === 'yes-no' && t3.P(1).life === 39 && t4.P(1).life === 40, `${t3.P(1).life} ${t4.P(1).life}`);
  const r4 = comp('Destroy each creature your opponents control with a prey counter on it.');
  const t5 = base(), marked = creature(t5, 1, 'Marked'), plain = creature(t5, 1, 'Plain'), mine = creature(t5, 0, 'Mine'); marked.counters = { prey: 1 }; mine.counters = { prey: 1 };
  applyEffects(t5.game, t5.P(0).playerId, r4.effects, { sourceId: null });
  check('Tetzimoc: only their creature with a prey counter dies', r4.supported && inGy(t5, 1, marked) && onBf(t5, 1, plain) && onBf(t5, 0, mine));
  check('a "with a counter on it" with no kind still works as before', comp('Destroy all creatures with a counter on it.').supported);
}

section('"each of your opponents", the "for each player who was dealt damage" counts');
{
  const r = comp('Each of your opponents discards a card.');
  const t = base(['simic', 'simic', 'simic']), a = mk(t, 1, 'hand', SC('A', 'Instant')), b = mk(t, 2, 'hand', SC('B', 'Instant'));
  const dq = r.requirements.find(q => q.kind === 'discard-cards');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [dq.bind]: { [t.P(1).playerId]: [a.instanceId], [t.P(2).playerId]: [b.instanceId] } });
  check('Everything Pizza: supported, as "each opponent"', r.supported && r.effects[0].scope === 'each-opponent', JSON.stringify(r.effects));
  check('"protection from each of your opponents" is not turned into "each opponent"', !JSON.stringify(comp('Target creature gains protection from each of your opponents until end of turn.').effects).includes('each-opponent'));
  const r2 = comp('Put a +1/+1 counter on this creature for each opponent who was dealt damage this turn.');
  const t2 = base(['simic', 'simic', 'simic']), me = creature(t2, 0, 'Me', 'Creature — Bear', 1, 1);
  applyEffects(t2.game, t2.P(1).playerId, comp('Test Card deals 2 damage to target opponent.').effects, { sourceId: null, target0: t2.P(2).playerId, onEvent: e => queueTriggers(t2.game, e) });
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: me.instanceId });
  check('Furious Spinesplitter: one opponent was dealt damage, one counter', r2.supported && Number(me.counters?.['+1/+1'] || 0) === 1, JSON.stringify(me.counters));
}

done();
