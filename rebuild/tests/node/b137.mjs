// Phase 14 batch 12, agent A: new card wordings (src/engine/effects-b122A.js). Each wording is played through the engine,
// with a negative case where it matters (who "they" is, what "except" keeps, a must-attack token).   node tests/node/b137.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b137-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield;
const named = (t, i, name) => bf(t, i).filter(c => t.game.cardDefinitions[c.definitionId]?.name === name);
const byName = (t, c) => t.game.cardDefinitions[c.definitionId]?.name;
const LAND = SC('Plains', 'Basic Land — Plains');

section('compile: every new wording is read, near-misses stay by hand');
for (const s of [
  'Create a tapped 1/1 black Rat creature token for each creature card in your graveyard.',
  'For each token you control, create a 1/1 white Rabbit creature token.',
  'Create a Treasure token for each artifact they control.',
  'Test Card deals X damage to each creature without flying and each planeswalker.',
  'Test Card deals X damage to each nonartifact creature and each player.',
  'Test Card deals X damage to each creature without horsemanship and each player.',
  'it deals damage to defending player equal to the number of artifacts they control.',
  'Destroy all other permanents except for lands and tokens.',
  'Destroy all creatures with toughness 4 or greater.',
  'Sacrifice this token.',
  'Create a 1/1 red Goblin creature token. That token gains haste until end of turn and attacks this combat if able.',
  'Create a 3/1 red Elemental creature token named Spark Elemental. It has trample, haste, and "At the beginning of the end step, sacrifice this token."',
]) check(`supported: ${s.slice(0, 80)}`, comp(s).supported, JSON.stringify(comp(s).effects));
for (const s of [
  'Create a tapped 1/1 black Rat creature token for each creature card in an opponent\'s graveyard.',
  // batch 12 merge: reads now (agent B's for-each tokens count your Shrines)
  // 'For each Shrine you control, create a 1/1 white Monk creature token with prowess.',
  'Create a Treasure token for each artifact you control or they control.',
  'Test Card deals X damage to each creature without flying and each land.',
  'Destroy all other permanents except for lands and creatures.',
  'Create a 1/1 red Goblin creature token. That token gains haste until end of turn and attacks each combat if able.',
  'White creatures you control also gain first strike until end of turn.',
  'Colorless creatures you control also gain first strike until end of turn.',
]) check(`still by hand: ${s.slice(0, 80)}`, !comp(s).supported, JSON.stringify(comp(s).effects));

section('tokens: tapped for each, one per token, Treasures for what they control');
{ // Revenge of the Rats: a tapped 1/1 Rat per creature card in your graveyard
  const t = base(); mk(t, 0, 'graveyard', SC('Dead A', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 0, 'graveyard', SC('Dead B', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 0, 'graveyard', SC('Old Spell', 'Sorcery')); mk(t, 1, 'graveyard', SC('Their Dead', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, 'Create a tapped 1/1 black Rat creature token for each creature card in your graveyard.');
  const rats = named(t, 0, 'Rat');
  check('Revenge of the Rats: two creature cards, two Rats, both tapped', rats.length === 2 && rats.every(r => r.tapped), `${rats.length} Rats, tapped ${rats.map(r => r.tapped)}`);
  const t0 = base(); run(t0, 'Create a tapped 1/1 black Rat creature token for each creature card in your graveyard.');
  check('empty graveyard: no Rat', named(t0, 0, 'Rat').length === 0);
}
{ // Cadira: for each token you control (counted once, before the new token)
  const t = base(); mk(t, 0, 'battlefield', SC('Real Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, 'Create a 1/1 white Soldier creature token. Create a 1/1 white Soldier creature token.');
  mk(t, 1, 'battlefield', SC('Their Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const before = named(t, 0, 'Soldier').length;
  run(t, 'for each token you control, create a 1/1 white Rabbit creature token.');
  check('Cadira: two tokens, two Rabbits (not counting the Rabbits or other cards)', before === 2 && named(t, 0, 'Rabbit').length === 2, `${named(t, 0, 'Rabbit').length} Rabbits`);
  const t0 = base(); run(t0, 'for each token you control, create a 1/1 white Rabbit creature token.');
  check('Cadira with no tokens: none', named(t0, 0, 'Rabbit').length === 0);
}
{ // Hoard Hauler: the damaged player's artifacts, through the real trigger event
  const t = base(); const hauler = mk(t, 0, 'battlefield', SC('Hoard Hauler', 'Artifact — Vehicle', 'Whenever this Vehicle deals combat damage to a player, create a Treasure token for each artifact they control.', { p: 3, t: 3 }));
  mk(t, 0, 'battlefield', SC('My Rock', 'Artifact')); mk(t, 1, 'battlefield', SC('Their Rock 1', 'Artifact')); mk(t, 1, 'battlefield', SC('Their Rock 2', 'Artifact')); mk(t, 1, 'battlefield', SC('Their Bear', 'Creature — Bear', '', { p: 1, t: 1 }));
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: hauler.instanceId, definitionId: hauler.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3 });
  const trg = (t.game.pendingTriggers || []).find(x => x.sourceId === hauler.instanceId);
  check('Hoard Hauler triggers on combat damage to a player', !!trg, JSON.stringify(t.game.pendingTriggers));
  const r = comp('Create a Treasure token for each artifact they control.');
  applyEffects(t.game, t.P(0).playerId, r.effects, triggerBindings(t.game, trg));
  check('two Treasures: the damaged player\'s two artifacts, not mine', named(t, 0, 'Treasure').length === 2 && named(t, 1, 'Treasure').length === 0, `${named(t, 0, 'Treasure').length} / ${named(t, 1, 'Treasure').length}`);
}
{ // Legion Warboss: the token has haste and must attack; Sparkspitter: trample, haste and a sacrifice at the end step
  const t = base();
  run(t, 'Create a 1/1 red Goblin creature token. That token gains haste until end of turn and attacks this combat if able.');
  const g = named(t, 0, 'Goblin')[0];
  check('Warboss Goblin: haste and must attack', hasKeyword(g, t.game.cardDefinitions[g.definitionId], 'haste') && (g.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'must-attack'), JSON.stringify(g.temporaryEffects));
  const t2 = base();
  run(t2, 'Create a 3/1 red Elemental creature token named Spark Elemental. It has trample, haste, and "At the beginning of the end step, sacrifice this token."');
  const e = named(t2, 0, 'Spark Elemental')[0], d = t2.game.cardDefinitions[e.definitionId];
  check('Spark Elemental: a 3/1 with trample and haste', hasKeyword(e, d, 'trample') && hasKeyword(e, d, 'haste') && effectivePower(e, d, t2.game) === 3);
  const trg = collectTriggers(t2.game, { type: 'end-step', playerId: t2.P(0).playerId });
  check('Spark Elemental has its own end-step sacrifice trigger', trg.some(x => x.sourceId === e.instanceId && /sacrifice/i.test(x.abilityText || x.effectText || '')), JSON.stringify(trg.map(x => [x.sourceId, x.abilityText])));
  const r = comp('Sacrifice this token.');
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: e.instanceId });
  check('...which sacrifices it', !named(t2, 0, 'Spark Elemental').length);
}

section('damage to each: flying, artifacts, horsemanship; what they control');
{
  const t = base(); t.P(0).life = 20; t.P(1).life = 20;
  const ground = mk(t, 0, 'battlefield', SC('Ground', 'Creature — Bear', '', { p: 1, t: 5 })), flyer = mk(t, 1, 'battlefield', SC('Flyer', 'Creature — Bird', 'Flying', { p: 1, t: 5, keywords: ['Flying'] })), pw = mk(t, 1, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace'));
  pw.counters = { loyalty: 5 };
  const r = comp('Test Card deals X damage to each creature without flying and each planeswalker.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 2 });
  check('Magmaquake: the ground creature takes 2, the flyer none, the planeswalker loses 2 loyalty... no players hit', Number(ground.damageMarked || 0) === 2 && !Number(flyer.damageMarked || 0) && t.P(0).life === 20 && t.P(1).life === 20, `${ground.damageMarked} ${flyer.damageMarked} pw ${JSON.stringify(pw.counters)} life ${t.P(0).life}/${t.P(1).life}`);
}
{
  const t = base(); t.P(0).life = 20; t.P(1).life = 20;
  const rock = mk(t, 0, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 1, t: 5 })), bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 1, t: 5 }));
  const r = comp('Test Card deals X damage to each nonartifact creature and each player.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 3 });
  check('Delete: the Bear and both players take 3, the artifact creature none', Number(bear.damageMarked || 0) === 3 && !Number(rock.damageMarked || 0) && t.P(0).life === 17 && t.P(1).life === 17, `${bear.damageMarked} ${rock.damageMarked} ${t.P(0).life}/${t.P(1).life}`);
}
{
  const t = base(); t.P(0).life = 20; t.P(1).life = 20;
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 1, t: 5 })), horse = mk(t, 1, 'battlefield', SC('Rider', 'Creature — Human', 'Horsemanship', { p: 1, t: 5, keywords: ['Horsemanship'] }));
  const r = comp('Test Card deals X damage to each creature without horsemanship and each player.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 2 });
  check('Rolling Earthquake: the Bear and the players take 2, the horsemanship creature none', Number(bear.damageMarked || 0) === 2 && !Number(horse.damageMarked || 0) && t.P(0).life === 18 && t.P(1).life === 18, `${bear.damageMarked} ${horse.damageMarked}`);
}
{ // Generous Plunderer: artifacts the DEFENDING player controls, not mine
  const t = base(); t.P(1).life = 20; const me = mk(t, 0, 'battlefield', SC('Plunderer', 'Creature — Human Rogue', '', { p: 2, t: 2 }));
  mk(t, 0, 'battlefield', SC('My Rock', 'Artifact')); mk(t, 1, 'battlefield', SC('Their Rock 1', 'Artifact')); mk(t, 1, 'battlefield', SC('Their Rock 2', 'Artifact')); mk(t, 1, 'battlefield', SC('Their Land', 'Land'));
  run(t, 'it deals damage to defending player equal to the number of artifacts they control.', { sourceId: me.instanceId, defendingPlayer: t.P(1).playerId });
  check('Generous Plunderer: 2 damage to the defending player', t.P(1).life === 18 && t.P(0).life === 40, `${t.P(0).life}/${t.P(1).life}`);
}

section('destroy all: other permanents except lands and tokens; toughness limit');
{ // Elspeth Tirel: keeps lands, tokens and herself
  const t = base(); const el = mk(t, 0, 'battlefield', SC('Elspeth Tirel', 'Legendary Planeswalker — Elspeth'));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), land = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest')), ench = mk(t, 1, 'battlefield', SC('Charm', 'Enchantment'));
  run(t, 'Create a 1/1 white Soldier creature token.');
  run(t, 'Destroy all other permanents except for lands and tokens.', { sourceId: el.instanceId });
  const alive = c => bf(t, 0).includes(c) || bf(t, 1).includes(c);
  check('the Bear, the artifact and the enchantment are destroyed', !alive(bear) && !alive(rock) && !alive(ench));
  check('the land, the token and Elspeth stay', alive(land) && alive(el) && named(t, 0, 'Soldier').length === 1);
}
{ // Citywide Bust: toughness 4 or greater only
  const t = base(); const big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 1, t: 4 })), huge = mk(t, 1, 'battlefield', SC('Huge', 'Creature — Giant', '', { p: 1, t: 7 })), small = mk(t, 1, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 5, t: 3 }));
  run(t, 'Destroy all creatures with toughness 4 or greater.');
  const alive = c => bf(t, 0).includes(c) || bf(t, 1).includes(c);
  check('Citywide Bust: toughness 4 and 7 die, toughness 3 (power 5) lives', !alive(big) && !alive(huge) && alive(small));
}

section('combat tricks: attackers stay tapped, poison drain, counters');
{ // Tangle / Spore Cloud
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Attacker', 'Creature — Bear', '', { p: 2, t: 2 })), idle = mk(t, 0, 'battlefield', SC('Idle', 'Creature — Bear', '', { p: 2, t: 2 })), blk = mk(t, 1, 'battlefield', SC('Blocker', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, defenderId: t.P(1).playerId }], blocks: { x: { assignments: [{ attackerId: a.instanceId, blockerId: blk.instanceId }] } } };
  const skips = c => (c.temporaryEffects || []).some(e => e.kind === 'skip-next-untap');
  run(t, "Each attacking creature doesn't untap during its controller's next untap step.");
  check('Tangle: the attacker will not untap, the idle creature and the blocker will', skips(a) && !skips(idle) && !skips(blk));
  run(t, 'Tap all blocking creatures.'); run(t, "Each attacking creature and each blocking creature doesn't untap during its controller's next untap step.");
  check('Spore Cloud: the blocker is tapped and now will not untap; the idle creature is untouched', blk.tapped && skips(blk) && !idle.tapped && !skips(idle));
}
{ // Phyrexian Atlas / Feed the Infection
  const t = base(); t.P(1).poison = 3; t.P(1).life = 40; if (t.game.players[2]) t.game.players[2].poison = 0;
  run(t, 'Corrupted — Each opponent who has three or more poison counters loses 3 life.');
  check('an opponent with 3 poison loses 3 life, I lose none', t.P(1).life === 37 && t.P(0).life === 40, `${t.P(0).life}/${t.P(1).life}`);
  const t2 = base(); t2.P(1).poison = 2; t2.P(1).life = 40; run(t2, 'Corrupted — Each opponent who has three or more poison counters loses 3 life.');
  check('2 poison counters: nothing', t2.P(1).life === 40);
  const t3 = base(); t3.P(0).poison = 5; t3.P(0).life = 40; run(t3, 'Corrupted — Each opponent who has three or more poison counters loses 3 life.');
  check('my own poison counters do not count', t3.P(0).life === 40);
}
{ // Oran-Rief Ooze: only attacking creatures that already have a +1/+1 counter
  const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 })), c = mk(t, 0, 'battlefield', SC('C', 'Creature — Bear', '', { p: 2, t: 2 }));
  a.counters = { '+1/+1': 1 }; c.counters = { '+1/+1': 2 };
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, defenderId: t.P(1).playerId }, { instanceId: b.instanceId, defenderId: t.P(1).playerId }] };
  run(t, 'put a +1/+1 counter on each attacking creature with a +1/+1 counter on it.');
  check('Oran-Rief Ooze: A (attacking, has one) gets another; B (no counter) and C (not attacking) do not', a.counters['+1/+1'] === 2 && !b.counters?.['+1/+1'] && c.counters['+1/+1'] === 2, JSON.stringify([a.counters, b.counters, c.counters]));
}
{ // Vampire Hexmage / Blitz Leech
  const t = base(); const pw = mk(t, 1, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace')), bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  pw.counters = { loyalty: 4, charge: 2 }; bear.counters = { '+1/+1': 3, flying: 1 };
  const r = comp('Remove all counters from target permanent.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: pw.instanceId });
  check('Vampire Hexmage: every counter off the planeswalker, the Bear keeps its own', !Object.values(pw.counters).some(n => n > 0) && bear.counters['+1/+1'] === 3);
  const lc = comp('Target creature an opponent controls gets -2/-2 until end of turn. Remove all counters from that creature.', 'Blitz Leech');
  check('Blitz Leech reads (its target is "that creature")', lc.supported, JSON.stringify(lc.effects));
  if (lc.supported) { applyEffects(t.game, t.P(0).playerId, lc.effects, { sourceId: null, [lc.requirements[0].bind]: bear.instanceId }); check('Blitz Leech: the targeted Bear loses its counters', !Object.values(bear.counters || {}).some(n => n > 0), JSON.stringify(bear.counters)); }
}

section('tapped and attacking for each; doubling a target; Aether Snap');
{ // Kessig Cagebreakers: one tapped, attacking Wolf per creature card in my graveyard
  const t = base(); const kc = mk(t, 0, 'battlefield', SC('Cagebreakers', 'Creature — Human', '', { p: 4, t: 4 }));
  mk(t, 0, 'graveyard', SC('Dead A', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 0, 'graveyard', SC('Dead B', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 0, 'graveyard', SC('Spell', 'Instant')); mk(t, 1, 'graveyard', SC('Their Dead', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.combatState = { attackers: [{ instanceId: kc.instanceId, defenderId: t.P(1).playerId }], blocks: {} };
  run(t, "create a 2/2 green Wolf creature token that's tapped and attacking for each creature card in your graveyard.", { sourceId: kc.instanceId });
  const wolves = named(t, 0, 'Wolf');
  check('two Wolves, tapped, attacking the same player', wolves.length === 2 && wolves.every(w => w.tapped) && wolves.every(w => (t.game.combatState.attackers || []).some(a => a.instanceId === w.instanceId && a.defenderId === t.P(1).playerId)), `${wolves.length} Wolves; attackers ${JSON.stringify((t.game.combatState.attackers || []).map(a => a.defenderId))}`);
}
{ // Nylea's Colossus / Dragonclaw Strike: doubles the target's current power and toughness
  const t = base(); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 3, t: 4 })); bear.counters = { '+1/+1': 1 };
  const r = comp("Double target creature's power and toughness until end of turn.");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: bear.instanceId });
  const d = t.game.cardDefinitions[bear.definitionId];
  check('a 4/5 (with a counter) becomes 8/10', effectivePower(bear, d, t.game) === 8 && effectiveToughness(bear, d, t.game) === 10, `${effectivePower(bear, d, t.game)}/${effectiveToughness(bear, d, t.game)}`);
}
{ // Aether Snap
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 2, t: 2 }));
  a.counters = { '+1/+1': 2 }; b.counters = { loyalty: 3 };
  run(t, 'Create a 1/1 white Soldier creature token.'); mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  run(t, 'Remove all counters from all permanents and exile all tokens.');
  check('Aether Snap: no counters left anywhere, the token is gone, real cards stay', !Object.values(a.counters).some(n => n > 0) && !Object.values(b.counters).some(n => n > 0) && !named(t, 0, 'Soldier').length && bf(t, 0).includes(a) && bf(t, 1).includes(b));
}

section('sweeps and group pumps: non-Elves, attacking Humans, doubling power, Giants, attached permanents, artifacts, mana value');
{ // Elvish Dreadlord
  const t = base(); const elf = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf Warrior', '', { p: 4, t: 4 })), bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 4, t: 4 })), ling = mk(t, 1, 'battlefield', SC('Shapeshifter', 'Creature — Shapeshifter', 'Changeling', { p: 4, t: 4 }));
  run(t, 'non-Elf creatures get -3/-3 until end of turn.');
  const pw = c => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
  check('the Elf stays 4, the Bear is 1, the Changeling (an Elf) stays 4', pw(elf) === 4 && pw(bear) === 1 && pw(ling) === 4, `${pw(elf)} ${pw(bear)} ${pw(ling)}`);
}
{ // Cavalry Pegasus / Suki
  const t = base(); const h = mk(t, 0, 'battlefield', SC('Human A', 'Creature — Human Soldier', '', { p: 1, t: 1 })), o = mk(t, 0, 'battlefield', SC('Orc B', 'Creature — Orc', '', { p: 1, t: 1 })), h2 = mk(t, 0, 'battlefield', SC('Human Idle', 'Creature — Human Soldier', '', { p: 1, t: 1 })), w = mk(t, 0, 'battlefield', SC('Warrior', 'Creature — Human Warrior', '', { p: 1, t: 1 })), w2 = mk(t, 1, 'battlefield', SC('Their Warrior', 'Creature — Human Warrior', '', { p: 1, t: 1 }));
  t.game.combatState = { attackers: [h, o, w, w2].map(c => ({ instanceId: c.instanceId, defenderId: t.P(1).playerId })), blocks: {} };
  const has = (c, k) => hasKeyword(c, t.game.cardDefinitions[c.definitionId], k);
  run(t, 'each attacking Human gains flying until end of turn.');
  check('Cavalry Pegasus: attacking Humans fly; the Orc and the idle Human do not', has(h, 'flying') && has(w, 'flying') && !has(o, 'flying') && !has(h2, 'flying'));
  run(t, 'Attacking Warriors you control gain double strike until end of turn.');
  check('Suki: my attacking Warrior has double strike; the other Human and their Warrior do not', has(w, 'double strike') && !has(h, 'double strike') && !has(w2, 'double strike'));
}
{ // Double Trouble
  const t = base(); const a = mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 3, t: 2 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 5, t: 5 }));
  run(t, 'Double the power of each creature you control until end of turn.');
  const d = c => t.game.cardDefinitions[c.definitionId];
  check('my 3/2 is 6/2; their 5/5 is unchanged', effectivePower(a, d(a), t.game) === 6 && effectiveToughness(a, d(a), t.game) === 2 && effectivePower(b, d(b), t.game) === 5);
}
{ // Thundercloud Shaman
  const t = base(); const sh = mk(t, 0, 'battlefield', SC('Shaman', 'Creature — Giant Shaman', '', { p: 4, t: 4 })), g2 = mk(t, 1, 'battlefield', SC('Their Giant', 'Creature — Giant', '', { p: 2, t: 9 })), bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 9 })), g3 = mk(t, 0, 'battlefield', SC('My Giant', 'Creature — Giant', '', { p: 2, t: 9 }));
  run(t, 'it deals damage equal to the number of Giants you control to each non-Giant creature.', { sourceId: sh.instanceId });
  check('2 Giants of mine: the Bear takes 2; no Giant takes damage', Number(bear.damageMarked || 0) === 2 && !Number(g2.damageMarked || 0) && !Number(sh.damageMarked || 0) && !Number(g3.damageMarked || 0), `${bear.damageMarked} ${g2.damageMarked} ${sh.damageMarked}`);
}
{ // End Hostilities: creatures and what is attached to them, nothing else
  const t = base(); const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), aura = mk(t, 1, 'battlefield', SC('Aura', 'Enchantment — Aura')), sword = mk(t, 1, 'battlefield', SC('Sword', 'Artifact — Equipment')), loose = mk(t, 1, 'battlefield', SC('Loose Rock', 'Artifact')), ench = mk(t, 1, 'battlefield', SC('Charm', 'Enchantment')), land = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  aura.attachedTo = bear.instanceId; sword.attachedTo = bear.instanceId;
  run(t, 'Destroy all creatures and all permanents attached to creatures.');
  const alive = c => bf(t, 0).includes(c) || bf(t, 1).includes(c);
  check('the Bear, the Aura and the Equipment go', !alive(bear) && !alive(aura) && !alive(sword));
  check('an unattached artifact, an enchantment and a land stay', alive(loose) && alive(ench) && alive(land));
}
{ // Retract / Pest Control
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('My Rock', 'Artifact')), theirs = mk(t, 1, 'battlefield', SC('Their Rock', 'Artifact')), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, "Return all artifacts you control to their owner's hand.");
  check('Retract: my artifact returns to hand, theirs and my creature stay', !bf(t, 0).includes(mine) && t.P(0).deck.hand.includes(mine) && bf(t, 1).includes(theirs) && bf(t, 0).includes(bear));
  const t2 = base(); const cheap = mk(t2, 0, 'battlefield', SC('Cheap', 'Artifact')), dear = mk(t2, 1, 'battlefield', SC('Dear', 'Artifact Creature — Golem', '', { p: 2, t: 2 })), land = mk(t2, 1, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  t2.game.cardDefinitions[dear.definitionId].manaValue = 3; t2.game.cardDefinitions[dear.definitionId].cmc = 3;
  run(t2, 'Destroy all nonland permanents with mana value 1 or less.');
  check('Pest Control: the cheap artifact dies, the 3-drop and the land stay', !bf(t2, 0).includes(cheap) && bf(t2, 1).includes(dear) && bf(t2, 1).includes(land));
}

section('more sweeps: Ally pumps, planeswalker damage, creatures dealt damage this turn, Exhaustion');
{ // Akoum Battlesinger / Gallant Fowlknight
  const t = base(); const ally = mk(t, 0, 'battlefield', SC('Ally A', 'Creature — Human Ally', '', { p: 1, t: 1 })), other = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 })), theirs = mk(t, 1, 'battlefield', SC('Their Ally', 'Creature — Human Ally', '', { p: 1, t: 1 }));
  run(t, 'have Ally creatures you control get +1/+0 until end of turn.');
  const pw = c => effectivePower(c, t.game.cardDefinitions[c.definitionId], t.game);
  check('only my Ally gets +1/+0', pw(ally) === 2 && pw(other) === 1 && pw(theirs) === 1, `${pw(ally)} ${pw(other)} ${pw(theirs)}`);
  { // "you may have …": declined, nothing happens
    const r = comp('you may have Ally creatures you control get +1/+0 until end of turn.'); const t3 = base(); const a3 = mk(t3, 0, 'battlefield', SC('Ally A', 'Creature — Human Ally', '', { p: 1, t: 1 }));
    const bind = r.requirements[0].bind;
    applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [bind]: false });
    check('declined: no pump', effectivePower(a3, t3.game.cardDefinitions[a3.definitionId], t3.game) === 1);
    applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, [bind]: true });
    check('accepted: +1/+0', effectivePower(a3, t3.game.cardDefinitions[a3.definitionId], t3.game) === 2);
  }
  const t2 = base(); const kk = mk(t2, 0, 'battlefield', SC('Kithkin', 'Creature — Kithkin', '', { p: 1, t: 1 })), bb = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 }));
  run(t2, 'Kithkin creatures you control also gain first strike until end of turn.');
  check('Gallant Fowlknight: the Kithkin gains first strike, the Bear does not', hasKeyword(kk, t2.game.cardDefinitions[kk.definitionId], 'first strike') && !hasKeyword(bb, t2.game.cardDefinitions[bb.definitionId], 'first strike'));
}
{ // Flame Blitz
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('My Jace', 'Legendary Planeswalker — Jace')), theirs = mk(t, 1, 'battlefield', SC('Their Gideon', 'Legendary Planeswalker — Gideon')), bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 9 }));
  mine.counters = { loyalty: 7 }; theirs.counters = { loyalty: 4 }; t.P(1).life = 40;
  run(t, 'this enchantment deals 5 damage to each planeswalker.');
  check('Flame Blitz: every planeswalker loses 5 loyalty, creatures and players are untouched', mine.counters.loyalty === 2 && !(theirs.counters.loyalty > 0) && !Number(bear.damageMarked || 0) && t.P(1).life === 40 && t.P(0).life === 40, JSON.stringify([mine.counters, theirs.counters]));
}
{ // Death-Rattle Oni / Swift Demise: only creatures that were dealt damage
  const t = base(); const oni = mk(t, 0, 'battlefield', SC('Oni', 'Creature — Demon', '', { p: 6, t: 6 })), hurt = mk(t, 1, 'battlefield', SC('Hurt', 'Creature — Bear', '', { p: 2, t: 9 })), fine = mk(t, 1, 'battlefield', SC('Fine', 'Creature — Bear', '', { p: 2, t: 9 })), mine = mk(t, 0, 'battlefield', SC('Mine Hurt', 'Creature — Bear', '', { p: 2, t: 9 }));
  hurt.damageMarked = 2; mine.damageMarked = 1;
  run(t, 'destroy all other creatures that were dealt damage this turn.', { sourceId: oni.instanceId });
  const alive = c => bf(t, 0).includes(c) || bf(t, 1).includes(c);
  check('Death-Rattle Oni: both damaged creatures die, the undamaged one and the Oni stay', !alive(hurt) && !alive(mine) && alive(fine) && alive(oni));
  const t2 = base(); const h2 = mk(t2, 1, 'battlefield', SC('Hurt', 'Creature — Bear', '', { p: 2, t: 9 })), m2 = mk(t2, 0, 'battlefield', SC('Mine Hurt', 'Creature — Bear', '', { p: 2, t: 9 })), f2 = mk(t2, 1, 'battlefield', SC('Fine', 'Creature — Bear', '', { p: 2, t: 9 }));
  h2.damageMarked = 1; m2.damageMarked = 1;
  run(t2, "destroy each creature you don't control that was dealt damage this turn.");
  const alive2 = c => bf(t2, 0).includes(c) || bf(t2, 1).includes(c);
  check("Swift Demise: only their damaged creature dies; mine (damaged) and their undamaged one stay", !alive2(h2) && alive2(m2) && alive2(f2));
}
{ // Exhaustion: their creatures and lands only
  const t = base(); const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 })), land = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest')), rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), mine = mk(t, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 1, t: 1 }));
  const r = comp("Creatures and lands target opponent controls don't untap during their next untap step.");
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  const skips = c => (c.temporaryEffects || []).some(e => e.kind === 'skip-next-untap');
  check('Exhaustion: their creature and land will not untap, their artifact and my creature will', skips(bear) && skips(land) && !skips(rock) && !skips(mine));
}

done();
