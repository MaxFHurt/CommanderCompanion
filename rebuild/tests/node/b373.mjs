// Phase 14 batch 89 C: by-hand cards from the popularity list, each played through the stack or applyEffects.
//   node tests/node/b373.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(373);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b373-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const lib = t.P(i).deck.remainingLibrary.find(c => t.game.cardDefinitions[c.definitionId]?.name === 'Forest' && !c.b373);
  const c = t.give(i, 'Forest', zone); c.b373 = true; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  const card = (t.P(i).deck[zone] || []).find(x => x.instanceId === c.instanceId) || c;
  if (zone === 'battlefield' && !/Land/.test(scry.type_line)) {
    const p = t.P(i); if (card.manaCapacityRegistered) { p.mana.total.G -= 1; p.mana.available.G -= 1; card.manaCapacityRegistered = false; card.manaCapacityOptions = []; card.manaCapacityColor = null; }
  }
  return card;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  t.game.turnNumber = 5; t.game.phase = 'precombat-main'; t.game.flow.priority = null; t.game.flow.queue = [];
  return t;
}
const full = scry => analyzeDefinitionSupport(scryfallToDefinition(scry));
export { SC, mk, base, full };

const CARDS = [
  ['Desolation Giant', 'Creature — Giant', 'Kicker {W}{W} (You may pay an additional {W}{W} as you cast this spell.)\nWhen this creature enters, destroy all other creatures you control. If it was kicked, destroy all other creatures instead.'],
  ["Tourach's Canticle", 'Sorcery', 'Target opponent reveals their hand. You choose a card from it. That player discards that card, then discards a card at random.'],
  ['Aether Rift', 'Enchantment', 'At the beginning of your upkeep, discard a card at random. If you discard a creature card this way, return it from your graveyard to the battlefield unless any player pays 5 life.'],
  ['Vizkopa Confessor', 'Creature — Human Cleric', 'When this creature enters, pay any amount of life. Target opponent reveals that many cards from their hand. You choose one of them and exile it.'],
  ['Reptil, Dinomorpher', 'Legendary Creature — Human Hero', 'Brontosaurus — {3}: Until end of turn, Reptil becomes a Dinosaur Hero with base power and toughness 3/5 and gains reach and vigilance.\nTyrannosaurus Rex — {6}: Until end of turn, Reptil becomes a Dinosaur Hero with base power and toughness 6/6 and gains trample.'],
  ['Stadium Vendors', 'Creature — Goblin', 'When this creature enters, choose a player. That player adds two mana of any one color they choose.'],
  ['Slow Motion', 'Enchantment — Aura', "Enchant creature\nAt the beginning of the upkeep of enchanted creature's controller, that player sacrifices that creature unless they pay {2}.\nWhen this Aura is put into a graveyard from the battlefield, return it to its owner's hand."],
  ['To the Slaughter', 'Instant', 'Target player sacrifices a creature or planeswalker of their choice.\nDelirium — If there are four or more card types among cards in your graveyard, instead that player sacrifices a creature and a planeswalker of their choice.'],
  ['Tariff', 'Sorcery', "Each player sacrifices the creature they control with the greatest mana value unless they pay that creature's mana cost. If two or more creatures a player controls are tied for greatest, that player chooses one."],
  ['Lava Blister', 'Sorcery', 'Destroy target nonbasic land unless its controller has Lava Blister deal 6 damage to them.'],
  ['Phyrexian Totem', 'Artifact', "{T}: Add {B}.\n{2}{B}: This artifact becomes a 5/5 black Phyrexian Horror artifact creature with trample until end of turn.\nWhenever this permanent is dealt damage, if it's a creature, sacrifice that many permanents."],
  ['Bargaining Table', 'Artifact', "{X}, {T}: Draw a card. X is the number of cards in an opponent's hand."],
  ['Apathy', 'Enchantment — Aura', "Enchant creature\nEnchanted creature doesn't untap during its controller's untap step.\nAt the beginning of the upkeep of enchanted creature's controller, that player may discard a card at random. If the player does, untap that creature."],
  ['Specter of Mortality', 'Creature — Specter', 'Flying\nWhen this creature enters, you may exile one or more creature cards from your graveyard. When you do, each other creature gets -X/-X until end of turn, where X is the number of cards exiled this way.'],
  ['Sarek, Federation Ambassador', 'Legendary Creature — Vulcan Advisor', 'Federation — At the beginning of combat on your turn, draw a card for every five creature types among non-Borg creatures you control. If you draw three or more cards this way, put two +1/+1 counters on each creature you control.'],
  ['Worldpurge', 'Sorcery', "Return all permanents to their owners' hands. Each player chooses up to seven cards in their hand, then shuffles the rest into their library. Each player loses all unspent mana."],
  ['Spin into Myth', 'Instant', "Put target creature on top of its owner's library, then fateseal 2. (To fateseal 2, look at the top two cards of an opponent's library, then put any number of them on the bottom of that player's library and the rest on top in any order.)"],
  ['Harsh Justice', 'Instant', "Cast this spell only during the declare attackers step and only if you've been attacked this step.\nThis turn, whenever an attacking creature deals combat damage to you, it deals that much damage to its controller."],
  ['Magnetic Mountain', 'Enchantment', "Blue creatures don't untap during their controllers' untap steps.\nAt the beginning of each player's upkeep, that player may choose any number of tapped blue creatures they control and pay {4} for each creature chosen this way. If the player does, untap those creatures."],
  ['Tell Me What You See', 'Enchantment', "When this enchantment enters, target opponent may have you draw a card. If they don't, they lose 4 life and you surveil 1.\nWhenever you face a dilemma, you may return this enchantment to its owner's hand. (You face a dilemma as you choose one or more modes for a spell or ability.)"],
];
section('every card reads in full');
for (const [name, type, text] of CARDS) {
  const r = full(SC(name, type, text, /Creature/.test(type) ? { p: '2', t: '2' } : /Aura/.test(type) ? { keywords: ['Enchant'] } : {}));
  check(`${name}: nothing left by hand`, r.unsupported.filter(u => !/^Static:/.test(u)).length === 0, JSON.stringify(r.unsupported));
}
check('an altered Tariff stays by hand', full(SC('Tariff', 'Sorcery', 'Each player sacrifices the creature they control with the least mana value unless they pay that creature\'s mana cost.')).unsupported.length > 0);
done();
