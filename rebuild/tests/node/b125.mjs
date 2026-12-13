// Phase 14 batch 8, agent A: wordings from effects-b118A.js (and the "noncreature, nonland" trigger list).   node tests/node/b125.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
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
  const d = scryfallToDefinition(scry), id = `b125-def-${++uid}`;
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

const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const bf = (t, i) => t.P(i).deck.battlefield;

section('compile: "You create …" is "Create …"; readings that need more stay by hand');
for (const s of [
  'You create a 2/2 black Zombie creature token with decayed.',
  'you create a 2/1 black Villain creature token with menace.',
  'You create a 1/1 black Rat creature token with "This token can\'t block."',
  'you create two 1/1 white Soldier creature tokens.',
]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).effects));
for (const s of [
  "You create a token that's a copy of that creature.",
  'You create X 1/1 white Soldier creature tokens, where X is that creature\'s toughness.',
  'You create a number of Treasure tokens equal to twice the number of profit votes.',
  // batch 10: 'you create a Treasure token for each artifact that player controls.' now reads (Cavern-Hoard Dragon; that player = the damaged player)
]) check(`stays by hand: ${s}`, !comp(s).supported);

section('"You create" makes the tokens for the controller');
{
  const t = base(); const n0 = bf(t, 0).length, n1 = bf(t, 1).length;
  run(t, 'You create a 2/2 black Zombie creature token with decayed.');
  const z = bf(t, 0).filter(c => c.token);
  check('one Zombie token for the controller, none for the opponent', z.length === 1 && bf(t, 0).length === n0 + 1 && bf(t, 1).length === n1, `${bf(t, 0).length - n0} / ${bf(t, 1).length - n1}`);
  const d = t.game.cardDefinitions[z[0].definitionId];
  check('2/2 with decayed', String(d.power) === '2' && String(d.toughness) === '2' && /decayed/i.test(JSON.stringify(d.keywords || []) + (d.oracleText || '')), JSON.stringify(d));
}
{ // Crimson Cowl's whole line, played as the trigger text
  const t = base(); const n0 = bf(t, 0).length;
  run(t, 'you create a 2/1 black Villain creature token with menace.');
  check('Villain token made', bf(t, 0).length === n0 + 1 && bf(t, 0).some(c => c.token && /Villain/.test(t.game.cardDefinitions[c.definitionId]?.name || t.game.cardDefinitions[c.definitionId]?.typeLine || '')));
}

section('Honest Work / Enchanted River\'s Grasp: tap enchanted creature and remove all counters from it');
{
  const r = comp('Tap enchanted creature and remove all counters from it.');
  check('compiles to tap + remove-all on the enchanted creature', r.supported && r.effects.map(e => e.kind + ':' + e.bind).join() === 'tap:__attached,b118A-remove-all-counters:__attached', JSON.stringify(r.effects));
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 2 })); v.counters = { '+1/+1': 3, stun: 1, charge: 2 };
  const bystander = mk(t, 1, 'battlefield', SC('Bystander', 'Creature — Bear', '', { p: 2, t: 2 })); bystander.counters = { '+1/+1': 1 };
  const aura = mk(t, 0, 'battlefield', SC('Honest Work', 'Enchantment — Aura')); aura.attachedTo = v.instanceId;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: aura.instanceId });
  check('the enchanted creature is tapped and has no counters of any kind', v.tapped === true && Object.values(v.counters || {}).every(n => !n), JSON.stringify(v.counters));
  check('another creature keeps its counters and stays untapped', bystander.counters['+1/+1'] === 1 && !bystander.tapped);
  const r2 = comp('Remove all counters from this creature.');
  const self = mk(t, 0, 'battlefield', SC('Hydra', 'Creature — Hydra', '', { p: 0, t: 1 })); self.counters = { '+1/+1': 2, time: 1 };
  applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: self.instanceId });
  check('"Remove all counters from this creature" clears the source only', Object.values(self.counters || {}).every(n => !n) && bystander.counters['+1/+1'] === 1, JSON.stringify(self.counters));
  check('bare "remove all counters from it" stays by hand', !comp('Remove all counters from it.').supported);
}

section('Giant Trap Door Spider / Hunting Kavu: exile this creature and the attacker');
{
  const txt = "Exile this creature and target creature without flying that's attacking you.";
  const r = comp(txt);
  check('one target and one resolution effect', r.supported && r.requirements.length === 1 && r.effects.length === 1, JSON.stringify(r));
  const setup = (defender, planeswalker = false) => {
    const t = base(); const spider = mk(t, 0, 'battlefield', SC('Spider', 'Creature — Spider', '', { p: 2, t: 4 })); const atk = mk(t, 1, 'battlefield', SC('Attacker', 'Creature — Ogre', '', { p: 3, t: 3 }));
    t.game.combatState = { attackers: [{ playerId: t.P(1).playerId, instanceId: atk.instanceId, defenderId: defender(t), targetId: planeswalker ? 'pw-1' : null }] };
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: spider.instanceId, [r.requirements[0].bind]: atk.instanceId });
    return { t, spider, atk };
  };
  { const { t, spider, atk } = setup(t => t.P(0).playerId);
    check('attacking you: both are exiled', !bf(t, 0).some(c => c.instanceId === spider.instanceId) && !bf(t, 1).some(c => c.instanceId === atk.instanceId) && t.P(0).deck.exile.some(c => c.instanceId === spider.instanceId) && t.P(1).deck.exile.some(c => c.instanceId === atk.instanceId)); }
  { const { t, spider, atk } = setup(() => 'someone-else');
    check('attacking another player: nothing is exiled', bf(t, 0).some(c => c.instanceId === spider.instanceId) && bf(t, 1).some(c => c.instanceId === atk.instanceId)); }
  { const { t, spider, atk } = setup(t => t.P(0).playerId, true);
    check('attacking your planeswalker is not attacking you: nothing is exiled', bf(t, 0).some(c => c.instanceId === spider.instanceId) && bf(t, 1).some(c => c.instanceId === atk.instanceId)); }
  check('without "attacking you" it is plain: exile the target, then this creature', comp('Exile this creature and target creature.').effects.map(e => e.kind + ':' + e.bind).join() === 'exile:target0,exile:sourceId');
}

section('Ethereal Haze: all damage dealt by creatures is prevented this turn');
{
  const r = comp('Prevent all damage that would be dealt by creatures this turn.');
  check('compiles', r.supported);
  const t = base(); const src = mk(t, 1, 'battlefield', SC('Biter', 'Creature — Wolf', '', { p: 3, t: 3 })); const tgt = mk(t, 0, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 5 }));
  const rock = mk(t, 1, 'battlefield', SC('Thrower', 'Artifact', ''));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const dmg = (id, from) => applyEffects(t.game, t.P(1).playerId, comp('This creature deals 3 damage to target creature.').effects, { sourceId: from, target0: id });
  dmg(tgt.instanceId, src.instanceId);
  check('a creature\'s damage is prevented', Number(tgt.damageMarked || 0) === 0, `${tgt.damageMarked}`);
  dmg(tgt.instanceId, rock.instanceId);
  check('damage from a non-creature source is not', Number(tgt.damageMarked || 0) === 3, `${tgt.damageMarked}`);
  const life = t.P(0).life; applyEffects(t.game, t.P(1).playerId, comp('This creature deals 2 damage to each opponent.').effects, { sourceId: src.instanceId });
  check('a creature\'s damage to a player is prevented too', t.P(0).life === life, `${life} -> ${t.P(0).life}`);
}

section('Bone Miser / Waste Not: "a noncreature, nonland card" is one trigger condition');
{
  const t = base();
  const src = mk(t, 0, 'battlefield', SC('Bone Miser', 'Creature — Zombie Wizard', 'Whenever you discard a noncreature, nonland card, draw a card.', { p: 2, t: 2 }));
  const ab = analyzeDefinitionSupport(t.game.cardDefinitions[src.definitionId]);
  check('the trigger parses with its draw effect', (ab.triggers || []).some(x => /noncreature, nonland card$/.test(x.trigger) && /draw a card/i.test(x.effect)), JSON.stringify((ab.triggers || []).map(x => [x.trigger, x.effect])));
  for (const [type, fires] of [['Instant', true], ['Sorcery', true], ['Artifact', true], ['Creature — Bear', false], ['Land', false], ['Artifact Creature — Golem', false]]) {
    t.game.pendingTriggers = [];
    queueTriggers(t.game, { type: 'discard', playerId: t.P(0).playerId, sourceId: `x-${type}`, typeLine: type });
    check(`you discard ${type}: ${fires ? 'fires' : 'no trigger'}`, (pendingFor(t, src).length > 0) === fires);
  }
  queueTriggers(t.game, { type: 'discard', playerId: t.P(1).playerId, sourceId: 'x-opp', typeLine: 'Instant' });
  check('an opponent discarding does not trigger "you discard"', pendingFor(t, src).length === 0);
  const t2 = base();
  const waste = mk(t2, 0, 'battlefield', SC('Waste Not', 'Enchantment', 'Whenever an opponent discards a noncreature, nonland card, draw a card.'));
  queueTriggers(t2.game, { type: 'discard', playerId: t2.P(1).playerId, sourceId: 'x-a', typeLine: 'Sorcery' });
  check('Waste Not: opponent discards a sorcery: fires', pendingFor(t2, waste).length === 1);
  queueTriggers(t2.game, { type: 'discard', playerId: t2.P(1).playerId, sourceId: 'x-b', typeLine: 'Creature — Elf' });
  queueTriggers(t2.game, { type: 'discard', playerId: t2.P(0).playerId, sourceId: 'x-c', typeLine: 'Sorcery' });
  check('Waste Not: opponent discards a creature, or you discard a sorcery: no trigger', pendingFor(t2, waste).length === 0);
}

section('Brainstealer Dragon: "If you cast a spell this way, you may spend mana as though …" turns on the permission\'s any-mana flag');
{
  const r = comp("Exile the top card of each opponent's library. You may play those cards for as long as they remain exiled. If you cast a spell this way, you may spend mana as though it were mana of any color to cast it.");
  check('one permit with anyMana, until forever', r.supported && r.effects.length === 2 && r.effects[1].kind === 'b114-permit' && r.effects[1].anyMana && r.effects[1].until === 'forever', JSON.stringify(r.effects));
  check('the rider alone (no permission before it) stays by hand', !comp('If you cast a spell this way, you may spend mana as though it were mana of any color to cast it.').supported);
}

section('Stolen Strategy / Mezzio Mugger: exile the top card of each opponent\'s / player\'s library, then play them');
{
  const strat = "Exile the top card of each opponent's library. Until end of turn, you may cast spells from among those exiled cards, and you may spend mana as though it were mana of any color to cast those spells.";
  const r = comp(strat);
  check('supported with the permission', r.supported && r.effects.map(e => e.kind).join() === 'b118A-exile-top-each,b114-permit', JSON.stringify(r.effects));
  check('an exile with no permission after it stays by hand', !comp("Exile the top card of each opponent's library.").supported && !comp("Exile the top card of each player's library.").supported);
  const t = base(); top(t, 0, [SC('Mine', 'Creature — Elf', '', { p: 1, t: 1 })]); top(t, 1, [SC('Theirs', 'Sorcery')]);
  const mine = t.P(0).deck.remainingLibrary[0], theirs = t.P(1).deck.remainingLibrary[0], l0 = t.P(0).deck.remainingLibrary.length, l1 = t.P(1).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('only the opponent\'s top card leaves its library', t.P(0).deck.remainingLibrary.length === l0 && t.P(1).deck.remainingLibrary.length === l1 - 1);
  const ex = t.P(0).deck.exile.find(c => c.instanceId === theirs.instanceId);
  check('it is exiled and playable by you this turn, cast only, any mana type', !!ex && ex.playPermission?.playerId === t.P(0).playerId && ex.playPermission.until === 'turn' && ex.playPermission.castOnly && ex.playPermission.anyMana, JSON.stringify(ex?.playPermission));
  check('your own top card is untouched', t.P(0).deck.remainingLibrary[0].instanceId === mine.instanceId);
  const t2 = base(); top(t2, 0, [SC('Mine', 'Land')]); top(t2, 1, [SC('Theirs', 'Land')]);
  const m2 = t2.P(0).deck.remainingLibrary[0], th2 = t2.P(1).deck.remainingLibrary[0];
  const r2 = comp("Exile the top card of each player's library. You may play those cards this turn, and you may spend mana as though it were mana of any color to cast those spells.");
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null });
  const ex2 = [...t2.P(0).deck.exile, ...t2.P(1).deck.exile];
  check('each player\'s top card is exiled and playable by you', [m2, th2].every(c => ex2.find(x => x.instanceId === c.instanceId)?.playPermission?.playerId === t2.P(0).playerId), JSON.stringify(ex2.map(c => c.playPermission)));
}

done();
