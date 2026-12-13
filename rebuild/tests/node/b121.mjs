// Phase 14 batch 6 (C): trigger wordings the game parsed but never fired (effects-b116C.js) and their effects, played through
// queueTriggers + resolveTrigger with the engine's own trigger bindings.   node tests/node/b121.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(21);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger, auditTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b121-def-${++uid}`;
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
const SPELL = (t, who, typeLine, extra = {}) => ({ type: 'spell-cast', sourceId: `sp${++uid}`, controllerId: t.P(who).playerId, typeLine, colors: [], manaValue: 3, ...extra });
const names = t => (t.game.pendingTriggers || []).map(x => `${x.sourceName}`);
const clear = t => { t.game.pendingTriggers = []; };
const ON = t => e => queueTriggers(t.game, e);
/** queue the event, then resolve every trigger it queued with the engine's own bindings; returns the triggers. */
function fire(t, event, { resolve = true } = {}) {
  clear(t);
  const queued = queueTriggers(t.game, event) || [];
  const all = [...queued];
  if (resolve) for (let tr; (tr = t.game.pendingTriggers.shift());) { resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) }); if (!queued.includes(tr)) all.push(tr); }   // triggers queued while resolving count too
  return resolve ? all : queued;
}
const auto = (name, type, text, x = {}) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x))).fullyAutomated;
const fires = (type, text) => auditTriggers(scryfallToDefinition(SC('Test Card', type, text, { p: 2, t: 2 }))).map(a => a.fires);

section('wordings that fire');
for (const s of [
  'Whenever you cast another Vampire spell, draw a card.', 'Whenever you clash, draw a card.', 'Whenever an opponent shuffles their library, draw a card.',
  'Whenever you get one or more {E} (energy counters), draw a card.', 'Whenever a spell or ability you control counters a spell, draw a card.',
  'Whenever another creature you own dies, draw a card.', "Whenever a creature you control but don't own dies, draw a card.", 'Whenever a creature you control without flying dies, draw a card.',
  'Whenever you complete a dungeon, draw a card.', 'Whenever this creature evolves, draw a card.', "Whenever an opponent activates an ability of a creature or land that isn't a mana ability, draw a card.",
  'Whenever this creature saddles a Mount or crews a Vehicle during your main phase, draw a card.', 'Whenever you play a card from exile, draw a card.',
  'Whenever you cast a colorless spell with mana value 7 or greater, draw a card.', 'Whenever a player casts their first multicolored spell each turn, draw a card.',
]) check(`fires: ${s.split(',')[0]}`, fires('Creature — Elf', s).every(Boolean), JSON.stringify(fires('Creature — Elf', s)));

section('cast another Vampire spell (Edgar Markov)');
{
  const t = base(), edgar = mk(t, 0, 'battlefield', SC('Edgar Markov', 'Legendary Creature — Vampire Knight', 'Whenever you cast another Vampire spell, draw a card.', { p: 4, t: 4 }));
  const h0 = t.P(0).deck.hand.length;
  const yes = fire(t, SPELL(t, 0, 'Creature — Vampire'));
  check('another Vampire spell: triggers and resolves (drew a card)', yes.length === 1 && t.P(0).deck.hand.length === h0 + 1);
  check('a non-Vampire spell: no trigger', fire(t, SPELL(t, 0, 'Creature — Elf')).length === 0);
  check("an opponent's Vampire spell: no trigger", fire(t, SPELL(t, 1, 'Creature — Vampire')).length === 0);
  check('Edgar himself being cast: no trigger', fire(t, SPELL(t, 0, 'Legendary Creature — Vampire Knight', { sourceId: edgar.instanceId })).length === 0);
}

section('clash');
{
  const t = base(); mk(t, 0, 'battlefield', SC('Trap', 'Enchantment', 'Whenever you clash, draw a card.'));
  check('I clash: triggers', fire(t, { type: 'clash', playerId: t.P(0).playerId, controllerId: t.P(0).playerId, won: true }).length === 1);
  check('an opponent clashes: no trigger', fire(t, { type: 'clash', playerId: t.P(1).playerId, controllerId: t.P(1).playerId, won: true }).length === 0);
}

section("shuffles their library (Cosi's Trickster)");
{
  const t = base(); mk(t, 0, 'battlefield', SC("Cosi's Trickster", 'Creature — Merfolk Wizard', 'Whenever an opponent shuffles their library, put a +1/+1 counter on this creature.', { p: 1, t: 2 }));
  applyEffects(t.game, t.P(1).playerId, comp('Shuffle your library.').effects, { sourceId: null, onEvent: ON(t) });
  check('an opponent shuffling their library queues the trigger once', names(t).length === 1, JSON.stringify(names(t)));
  clear(t);
  applyEffects(t.game, t.P(0).playerId, comp('Shuffle your library.').effects, { sourceId: null, onEvent: ON(t) });
  check('my own shuffle: no trigger', names(t).length === 0);
}

section('energy (Fabrication Module, Territorial Gorger)');
{
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Gorger', 'Creature — Gremlin', 'Whenever you get one or more {E} (energy counters), this creature gets +2/+2 until end of turn.', { p: 3, t: 3 }));
  applyEffects(t.game, t.P(0).playerId, comp('You get {E}{E}.').effects, { sourceId: null, onEvent: ON(t) });
  check('getting two energy at once queues one trigger', names(t).length === 1, JSON.stringify(names(t)));
  const q = t.game.pendingTriggers.splice(0);
  for (const tr of q) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) });
  check('Gorger gets +2/+2', effectivePower(g, t.game.cardDefinitions[g.definitionId], t.game) === 5 && t.P(0).counters.energy === 2);
  clear(t);
  applyEffects(t.game, t.P(1).playerId, comp('You get {E}.').effects, { sourceId: null, onEvent: ON(t) });
  check('an opponent getting energy: no trigger', names(t).length === 0);
  const t2 = base(); mk(t2, 0, 'battlefield', SC('Scribe', 'Creature — Human', 'Whenever you get one or more {E} during your turn, draw a card.', { p: 1, t: 1 }));
  t2.game.activePlayerId = t2.P(1).playerId;
  applyEffects(t2.game, t2.P(0).playerId, comp('You get {E}.').effects, { sourceId: null, onEvent: ON(t2) });
  check('"during your turn": not on the opponent\'s turn', names(t2).length === 0);
  t2.game.activePlayerId = t2.P(0).playerId;
  applyEffects(t2.game, t2.P(0).playerId, comp('You get {E}.').effects, { sourceId: null, onEvent: ON(t2) });
  check('"during your turn": on my own turn', names(t2).length === 1);
}

section('saddles a Mount or crews a Vehicle during your main phase (Canyon Vaulter, Reckless Velocitaur)');
{
  const t = base();
  const pilot = mk(t, 0, 'battlefield', SC('Reckless Velocitaur', 'Creature — Minotaur Pilot', 'Whenever this creature saddles a Mount or crews a Vehicle during your main phase, that Mount or Vehicle gets +2/+0 and gains trample until end of turn.', { p: 3, t: 3 }));
  const veh = mk(t, 0, 'battlefield', SC('Cart', 'Artifact — Vehicle', 'Crew 1', { p: 3, t: 3 })), other = mk(t, 0, 'battlefield', SC('Helper', 'Creature — Elf', '', { p: 1, t: 1 }));
  t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main';
  const vd = () => t.game.cardDefinitions[veh.definitionId];
  fire(t, { type: 'crewed', sourceId: veh.instanceId, controllerId: t.P(0).playerId, crewIds: [pilot.instanceId] });
  check('the crewed Vehicle gets +2/+0 and trample (not the pilot)', effectivePower(veh, vd(), t.game) === 5 && cardHasKeyword(veh, vd(), 'trample', t.game) && effectivePower(pilot, t.game.cardDefinitions[pilot.definitionId], t.game) === 3);
  check('crewed by another creature: no trigger', fire(t, { type: 'crewed', sourceId: veh.instanceId, controllerId: t.P(0).playerId, crewIds: [other.instanceId] }).length === 0);
  t.game.phase = 'combat';
  check('not in a main phase: no trigger', fire(t, { type: 'crewed', sourceId: veh.instanceId, controllerId: t.P(0).playerId, crewIds: [pilot.instanceId] }).length === 0);
  t.game.phase = 'postcombat-main';
  check('second main phase: triggers (saddled)', fire(t, { type: 'saddled', sourceId: veh.instanceId, controllerId: t.P(0).playerId, crewIds: [pilot.instanceId] }).length === 1);
  t.game.phase = 'precombat-main'; t.game.activePlayerId = t.P(1).playerId;
  check("on the opponent's turn: no trigger", fire(t, { type: 'crewed', sourceId: veh.instanceId, controllerId: t.P(0).playerId, crewIds: [pilot.instanceId] }).length === 0);
}

section('creatures dying: own, not own, without flying');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Athreos', 'Legendary Enchantment Creature — God', 'Whenever another creature you own dies, draw a card.', { p: 5, t: 5 }));
  const d = (owner, ctl, type = 'Creature — Bear') => ({ type: 'dies', sourceId: `dead${++uid}`, controllerId: t.P(ctl).playerId, ownerId: t.P(owner).playerId, typeLine: type, last: { counters: {}, auraControllers: [] } });
  check('Athreos: a creature I own that I control dies', fire(t, d(0, 0)).length === 1);
  check('Athreos: a creature I own that an opponent controls dies', fire(t, d(0, 1)).length === 1);
  check("Athreos: an opponent's creature dies: no", fire(t, d(1, 1)).length === 0);
  check('Athreos: a noncreature dies: no', fire(t, d(0, 0, 'Artifact')).length === 0);
  const t2 = base(); mk(t2, 0, 'battlefield', SC('Amalgam', 'Creature — Ape Snake', "Whenever a creature you control but don't own dies, you gain 2 life.", { p: 3, t: 3 }));
  const d2 = (owner, ctl) => ({ type: 'dies', sourceId: `dead${++uid}`, controllerId: t2.P(ctl).playerId, ownerId: t2.P(owner).playerId, typeLine: 'Creature — Bear', last: { counters: {}, auraControllers: [] } });
  check('Amalgam: I control it, the opponent owns it: triggers', fire(t2, d2(1, 0)).length === 1);
  check('Amalgam: I own it: no', fire(t2, d2(0, 0)).length === 0);
  check('Amalgam: the opponent controls it: no', fire(t2, d2(1, 1)).length === 0);
  const t3 = base(); mk(t3, 0, 'battlefield', SC('Broodmoth', 'Creature — Insect', 'Flying\nWhenever a creature you control without flying dies, you gain 2 life.', { p: 3, t: 3 }));
  const fl = SC('Bird', 'Creature — Bird', 'Flying', { p: 1, t: 1, keywords: ['Flying'] }), gr = SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 });
  const dd = (card, ctl = 0, last = { counters: {}, auraControllers: [] }) => { const c = mk(t3, ctl, 'graveyard', card); return { type: 'dies', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t3.P(ctl).playerId, ownerId: t3.P(ctl).playerId, typeLine: 'Creature', last }; };
  check('Broodmoth: a creature without flying dies: triggers', fire(t3, dd(gr)).length === 1);
  check('Broodmoth: a flyer dies: no', fire(t3, dd(fl)).length === 0);
  check('Broodmoth: a creature with a flying counter dies: no', fire(t3, dd(gr, 0, { counters: { flying: 1 }, auraControllers: [] })).length === 0);
  check("Broodmoth: an opponent's creature dies: no", fire(t3, dd(gr, 1)).length === 0);
  check('Broodmoth: a creature that had an Aura (might have given flying): not read', fire(t3, dd(gr, 0, { counters: {}, auraControllers: ['x'] })).length === 0);
}

section('counters a spell, dungeons, evolve, activated abilities, cast from exile');
{
  const t = base(); mk(t, 0, 'battlefield', SC('Mentor', 'Creature — Merfolk Wizard', 'Whenever a spell or ability you control counters a spell, you gain 1 life.', { p: 1, t: 1 }));
  check('my spell counters a spell: triggers', fire(t, { type: 'spell-countered', sourceId: 'x1', controllerId: t.P(1).playerId, byControllerId: t.P(0).playerId }).length === 1);
  check("an opponent's spell counters a spell: no", fire(t, { type: 'spell-countered', sourceId: 'x1', controllerId: t.P(0).playerId, byControllerId: t.P(1).playerId }).length === 0);
}
{
  const t = base(); mk(t, 0, 'battlefield', SC('Crawler', 'Creature — Human', 'Whenever you complete a dungeon, draw a card.', { p: 1, t: 1 }));
  check('I complete a dungeon: triggers', fire(t, { type: 'dungeon-completed', playerId: t.P(0).playerId, controllerId: t.P(0).playerId }).length === 1);
  check('an opponent completes one: no', fire(t, { type: 'dungeon-completed', playerId: t.P(1).playerId, controllerId: t.P(1).playerId }).length === 0);
}
{ // evolve: the counter, then "whenever this creature evolves"
  const t = base(); const ev = mk(t, 0, 'battlefield', SC('Radstag', 'Creature — Elk Mutant', 'Evolve (Whenever a creature you control enters, if that creature has greater power or toughness than this creature, put a +1/+1 counter on this creature.)\nWhenever this creature evolves, you gain 3 life.', { p: 1, t: 1 }));
  const big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 3, t: 3 })), small = mk(t, 0, 'battlefield', SC('Tiny', 'Creature — Elf', '', { p: 0, t: 0 }));
  const life0 = t.P(0).life;
  const q = fire(t, { type: 'enters-battlefield', sourceId: big.instanceId, controllerId: t.P(0).playerId, typeLine: 'Creature — Giant' });
  check('a bigger creature enters: evolve resolves (counter) and "evolves" triggers (3 life)', ev.counters['+1/+1'] === 1 && t.P(0).life === life0 + 3, JSON.stringify([ev.counters, t.P(0).life - life0, q.map(x => x.sourceName)]));
  const life1 = t.P(0).life; fire(t, { type: 'enters-battlefield', sourceId: small.instanceId, controllerId: t.P(0).playerId, typeLine: 'Creature — Elf' });
  check('a smaller creature enters: no evolve, no life', t.P(0).life === life1 && ev.counters['+1/+1'] === 1);
}
{ // Harsh Mentor / Runic Armasaur: an opponent activates an ability
  const t = base(); mk(t, 0, 'battlefield', SC('Harsh Mentor', 'Creature — Human Cleric', "Whenever an opponent activates an ability of an artifact, creature, or land on the battlefield, if it isn't a mana ability, this creature deals 2 damage to that player.", { p: 2, t: 2 }));
  const foe = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 })), ench = mk(t, 1, 'battlefield', SC('Ench', 'Enchantment', ''));
  const l0 = t.P(1).life, m0 = t.P(0).life;
  const q = fire(t, { type: 'ability-activated', sourceId: foe.instanceId, definitionId: foe.definitionId, controllerId: t.P(1).playerId });
  check('Harsh Mentor: the opponent activates a creature ability: 2 damage to that opponent, not to me', q.length === 1 && t.P(1).life === l0 - 2 && t.P(0).life === m0, JSON.stringify([t.P(1).life - l0, t.P(0).life - m0]));
  check("Harsh Mentor: an enchantment's ability: no", fire(t, { type: 'ability-activated', sourceId: ench.instanceId, definitionId: ench.definitionId, controllerId: t.P(1).playerId }).length === 0);
  const mine = mk(t, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  check('Harsh Mentor: my own activation: no', fire(t, { type: 'ability-activated', sourceId: mine.instanceId, definitionId: mine.definitionId, controllerId: t.P(0).playerId }).length === 0);
  const t2 = base(); mk(t2, 0, 'battlefield', SC('Armasaur', 'Creature — Dinosaur', "Whenever an opponent activates an ability of a creature or land that isn't a mana ability, you may draw a card.", { p: 2, t: 2 }));
  const art = mk(t2, 1, 'battlefield', SC('Rock', 'Artifact', ''));
  check("Runic Armasaur: an artifact's ability: no", fire(t2, { type: 'ability-activated', sourceId: art.instanceId, definitionId: art.definitionId, controllerId: t2.P(1).playerId }, { resolve: false }).length === 0);
}
{ // Prosper: a spell cast from exile
  const t = base(); mk(t, 0, 'battlefield', SC('Prosper', 'Legendary Creature — Tiefling Warlock', 'Whenever you play a card from exile, draw a card.', { p: 3, t: 3 }));
  check('cast from exile: triggers', fire(t, SPELL(t, 0, 'Creature — Elf', { fromZone: 'exile' })).length === 1);
  check('cast from hand: no', fire(t, SPELL(t, 0, 'Creature — Elf', { fromZone: 'hand' })).length === 0);
  check('an opponent casts from exile: no', fire(t, SPELL(t, 1, 'Creature — Elf', { fromZone: 'exile' })).length === 0);
}

section('more spell / ring / monarch wordings');
{
  const t = base(); mk(t, 0, 'battlefield', SC('Tracker', 'Artifact Creature — Construct', 'Whenever you cast a spell other than your first spell each turn, draw a card.', { p: 1, t: 1 }));
  t.P(0).counters.castThisTurn = [{ typeLine: 'Instant', colors: [], manaValue: 1 }];
  check('first spell of the turn: no trigger', fire(t, SPELL(t, 0, 'Instant')).length === 0);
  t.P(0).counters.castThisTurn.push({ typeLine: 'Instant', colors: [], manaValue: 1 });
  check('second spell: triggers', fire(t, SPELL(t, 0, 'Instant')).length === 1);
  const t2 = base(); mk(t2, 0, 'battlefield', SC('Retreat', 'Enchantment', 'Whenever you cast your first outlaw spell each turn, draw a card.'));
  t2.P(0).counters.castThisTurn = [{ typeLine: 'Creature — Elf', colors: [], manaValue: 1 }, { typeLine: 'Creature — Rogue', colors: [], manaValue: 1 }];
  check('first outlaw spell (not first spell): triggers', fire(t2, SPELL(t2, 0, 'Creature — Rogue')).length === 1);
  t2.P(0).counters.castThisTurn.push({ typeLine: 'Creature — Pirate', colors: [], manaValue: 1 });
  check('second outlaw spell: no', fire(t2, SPELL(t2, 0, 'Creature — Pirate')).length === 0);
  check('a non-outlaw spell: no', fire(t2, SPELL(t2, 0, 'Creature — Elf')).length === 0);
}
{
  const t = base(); mk(t, 0, 'battlefield', SC('Lich', 'Creature — Zombie', 'Whenever you become the monarch, draw a card.', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, comp('You become the monarch.').effects, { sourceId: null, onEvent: ON(t) });
  check('I become the monarch: triggers', names(t).length === 1, JSON.stringify(names(t)));
  clear(t);
  applyEffects(t.game, t.P(1).playerId, comp('You become the monarch.').effects, { sourceId: null, onEvent: ON(t) });
  check('an opponent becomes the monarch: no', names(t).length === 0);
  const t2 = base(); mk(t2, 0, 'battlefield', SC('Garland', 'Creature — Knight', 'Whenever an opponent becomes the monarch, you gain 1 life.', { p: 1, t: 1 }));
  applyEffects(t2.game, t2.P(1).playerId, comp('You become the monarch.').effects, { sourceId: null, onEvent: ON(t2) });
  check('an opponent becomes the monarch: triggers', names(t2).length === 1);
}

section('Thieving Amalgam, Luminous Broodmoth, Entangling Trap, Edgar Markov (whole abilities)');
{
  const t = base(); mk(t, 0, 'battlefield', SC('Amalgam', 'Creature — Ape Snake', "Whenever a creature you control but don't own dies, its owner loses 2 life and you gain 2 life.", { p: 3, t: 3 }));
  const l = [t.P(0).life, t.P(1).life];
  const q = fire(t, { type: 'dies', sourceId: 'dead1', controllerId: t.P(0).playerId, ownerId: t.P(1).playerId, typeLine: 'Creature — Bear', last: { counters: {}, auraControllers: [] } });
  check("Amalgam: the creature's owner (the opponent) loses 2, I gain 2", q.length === 1 && t.P(1).life === l[1] - 2 && t.P(0).life === l[0] + 2, JSON.stringify([t.P(0).life - l[0], t.P(1).life - l[1]]));
}
{
  const t = base(); mk(t, 0, 'battlefield', SC('Broodmoth', 'Creature — Insect', 'Flying\nWhenever a creature you control without flying dies, return it to the battlefield under its owner\'s control with a flying counter on it.', { p: 3, t: 3 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), bd = () => t.game.cardDefinitions[bear.definitionId];
  const ev = []; moveCard(t.game, bear.instanceId, 'graveyard', { onEvent: e => ev.push(e) });
  const died = ev.find(e => e.type === 'dies');
  check('the engine sends "dies" for the bear', !!died);
  fire(t, died);
  check('Broodmoth returns the bear to the battlefield with a flying counter, and it has flying', t.P(0).deck.battlefield.includes(bear) && bear.counters.flying === 1 && cardHasKeyword(bear, bd(), 'flying', t.game), JSON.stringify([bear.zone, bear.counters]));
  const ev2 = []; moveCard(t.game, bear.instanceId, 'graveyard', { onEvent: e => ev2.push(e) });
  check('a creature with a flying counter dying does not trigger it again', fire(t, ev2.find(e => e.type === 'dies')).length === 0 && !t.P(0).deck.battlefield.includes(bear));
}
{
  const t = base(); mk(t, 0, 'battlefield', SC('Entangling Trap', 'Enchantment', "Whenever you clash, tap target creature an opponent controls. If you won, that creature doesn't untap during its controller's next untap step."));
  const foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 })), foe2 = mk(t, 1, 'battlefield', SC('Foe2', 'Creature — Bear', '', { p: 2, t: 2 }));
  const compiled = () => (t.game.pendingTriggers || [])[0];
  for (const [won, who] of [[true, foe], [false, foe2]]) {
    clear(t); queueTriggers(t.game, { type: 'clash', playerId: t.P(0).playerId, controllerId: t.P(0).playerId, won });
    const tr = compiled(); const b = { ...triggerBindings(t.game, tr), target0: who.instanceId, onEvent: ON(t) };
    resolveTrigger(t.game, tr, b);
    check(`clash ${won ? 'won' : 'lost'}: the creature is tapped and ${won ? 'does not untap next turn' : 'untaps as usual'}`, who.tapped === true && !!(who.skipUntap || who.noUntap || JSON.stringify(who.temporaryEffects || []).match(/untap/i)) === won, JSON.stringify([who.tapped, who.temporaryEffects, who.skipUntap]));
  }
}
{
  const t = base(); const e = mk(t, 0, 'battlefield', SC('Edgar Markov', 'Legendary Creature — Vampire Knight', 'Eminence — Whenever you cast another Vampire spell, if Edgar is in the command zone or on the battlefield, create a 1/1 black Vampire creature token.\nFirst strike, haste', { p: 4, t: 4 }));
  t.P(0).deck.battlefield.splice(t.P(0).deck.battlefield.indexOf(e), 1); t.P(0).deck.commandZone.push(e); e.zone = 'command';
  const n0 = t.P(0).deck.battlefield.length;
  fire(t, SPELL(t, 0, 'Creature — Vampire'));
  check('Edgar in the command zone: a Vampire token is created', t.P(0).deck.battlefield.length === n0 + 1, JSON.stringify([e.zone, t.P(0).deck.battlefield.length - n0]));
}

done();
