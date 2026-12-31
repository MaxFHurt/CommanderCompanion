// Phase 14 batch 98 (agent A): wordings in effects-b208A.js, played through the resolution choices and applyEffects,
// triggers through queueTriggers and triggerBindings.   node tests/node/b397.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, locateCardInGame } from '../../src/engine/effects.js';
import { gatherB208A } from '../../src/engine/effects-b208A.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { triggerBindings } from '../../src/game/ops.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b397-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone === 'library' ? 'hand' : zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  if (zone === 'library') { const h = t.P(i).deck.hand; h.splice(h.indexOf(c), 1); c.zone = 'library'; t.P(i).deck.remainingLibrary.unshift(c); }
  return c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  t.game.turnNumber = 5;
  return t;
}
const BEAR = SC('Bear', 'Creature — Bear', '', { p: '2', t: '2', mv: 2 });
const bear = (t, i, p = 2, tough = p, zone = 'battlefield') => mk(t, i, zone, SC('Bear', 'Creature — Bear', '', { p: String(p), t: String(tough), mv: 2 }));
const at = (t, c) => locateCardInGame(t.game, c.instanceId)?.zone;
const util = { defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c) => ({ id: c.instanceId }) };
function play(t, name, text, bindings = {}, answer = () => null, sourceId = null) {
  const r = compileEffectText(text, { sourceName: name });
  if (!r.supported) throw new Error(`${name}: not supported ${JSON.stringify(r.unsupported)}`);
  const b = { sourceId, ...bindings }, asks = [];
  for (const q of r.requirements) gatherB208A(t.game, { player: t.P(0), source: sourceId ? locateCardInGame(t.game, sourceId)?.card : null, sourceName: name }, q, b,
    (key, make) => { const spec = make(); asks.push(spec); return answer(spec, key); }, 'k', name, {}, util);
  applyEffects(t.game, t.P(0).playerId, r.effects, b);
  return { r, b, asks };
}

section('every card reads as automatic');
const CARDS = [
  ['Bishop of Binding', 'Creature — Vampire Cleric', 'When this creature enters, exile target creature an opponent controls until this creature leaves the battlefield.\nWhenever this creature attacks, target Vampire gets +X/+X until end of turn, where X is the power of the exiled card.'],
  ['Betrayal at the Vault', 'Instant', 'Target creature you control deals damage equal to its power to each of two other target creatures.'],
  ['Last Stand', 'Sorcery', 'Target opponent loses 2 life for each Swamp you control. Last Stand deals damage to target creature equal to the number of Mountains you control. Create a 1/1 green Saproling creature token for each Forest you control. You gain 2 life for each Plains you control. Draw a card for each Island you control, then discard that many cards.'],
  ['Become Brutes', 'Sorcery', 'One or two target creatures each gain haste until end of turn. For each of those creatures, create a Monster Role token attached to it. (If you control another Role on it, put that one into the graveyard. Enchanted creature gets +1/+1 and has trample.)'],
  ["Cauldron's Gift", 'Sorcery', 'Adamant — If at least three black mana was spent to cast this spell, mill four cards.\nYou may choose a creature card in your graveyard. If you do, return it to the battlefield with an additional +1/+1 counter on it.'],
  ["Rofellos's Gift", 'Sorcery', 'Reveal any number of green cards in your hand. Return an enchantment card from your graveyard to your hand for each card revealed this way.'],
  ['Celestial Judgment', 'Sorcery', 'For each different power among creatures on the battlefield, choose a creature with that power. Destroy each creature not chosen this way.'],
  ['Cabal Therapist', 'Creature — Horror', 'Menace\nAt the beginning of your first main phase, you may sacrifice a creature. When you do, choose a nonland card name, then target player reveals their hand and discards all cards with that name.'],
  ['Séance', 'Enchantment', "At the beginning of each upkeep, you may exile target creature card from your graveyard. If you do, create a token that's a copy of that card, except it's a Spirit in addition to its other types. Exile it at the beginning of the next end step."],
  ['Induced Amnesia', 'Enchantment', "When this enchantment enters, target player exiles all cards from their hand face down, then draws that many cards.\nWhen this enchantment is put into a graveyard from the battlefield, return the exiled cards to their owner's hand."],
  ['Total War', 'Enchantment', "Whenever a player attacks with one or more creatures, destroy all untapped non-Wall creatures that player controls that didn't attack, except for creatures the player hasn't controlled continuously since the beginning of the turn."],
  ['Dual Nature', 'Enchantment', "Whenever a nontoken creature enters, its controller creates a token that's a copy of that creature.\nWhenever a nontoken creature leaves the battlefield, exile all tokens with the same name as that creature.\nWhen this enchantment leaves the battlefield, exile all tokens created with this enchantment."],
  ['Diplomatic Escort', 'Creature — Human Spellshaper', '{U}, {T}, Discard a card: Counter target spell or ability that targets a creature.'],
  ['Misinformation', 'Instant', "Put up to three target cards from an opponent's graveyard on top of their library in any order."],
  ['Sizzling Soloist', 'Creature — Human Citizen', "Alliance — Whenever another creature you control enters, target creature an opponent controls can't block this turn. If this is the second time this ability has resolved this turn, that creature attacks during its controller's next combat phase if able."],
  ["Feroz, Ulgrotha's Warden", 'Legendary Planeswalker — Feroz', "+2: Create two 1/1 blue Bird creature tokens with flying.\n0: Draw a card. You may put a permanent card with mana value 4 or less from your hand onto the battlefield.\n−7: Create a Feroz's Ban token. (It's a {6} artifact with \"Creature spells cost {2} more to cast.\")\nFeroz, Ulgrotha's Warden can be your commander."],
];
for (const [name, type, text] of CARDS) {
  const r = analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, { p: '1', t: '1' })));
  const bad = JSON.stringify(/Instant|Sorcery/.test(type) ? [r.spell] : [r.triggers, r.activated]).match(/"supported":false[^}]{0,300}/);
  check(`${name} is fully read`, !bad, bad?.[0]);
}

section('Bishop of Binding: X is the exiled card\'s power');
{
  const t = base(); const bishop = mk(t, 0, 'battlefield', SC('Bishop of Binding', 'Creature — Vampire Cleric', '', { p: '1', t: '1' }));
  const victim = bear(t, 1, 3);
  applyEffects(t.game, t.P(0).playerId, compileEffectText('Exile target creature an opponent controls until this creature leaves the battlefield.', { sourceName: 'Bishop of Binding' }).effects, { sourceId: bishop.instanceId, target0: victim.instanceId });
  play(t, 'Bishop of Binding', 'target Vampire gets +X/+X until end of turn, where X is the power of the exiled card.', { target0: bishop.instanceId }, undefined, bishop.instanceId);
  check('1/1 Vampire gets +3/+3', effectivePower(bishop, t.game.cardDefinitions[bishop.definitionId], t.game) === 4);
}

section('Betrayal at the Vault');
{
  const t = base(); const mine = bear(t, 0, 3); const a = bear(t, 1, 2), b = bear(t, 1, 4), c = bear(t, 1, 2);
  play(t, 'Betrayal at the Vault', CARDS[1][2], { target0: mine.instanceId, multiB208A: [a.instanceId, b.instanceId] });
  check('3 damage to each: the 2/2 dies, the 4/4 survives with 3 damage, the third is untouched', at(t, a) === 'graveyard' && at(t, b) === 'battlefield' && b.damageMarked === 3 && at(t, c) === 'battlefield' && !c.damageMarked, `${at(t, a)} ${b.damageMarked}`);
}

section('Last Stand');
{
  const t = base(); for (const s of ['Island', 'Island', 'Swamp']) mk(t, 0, 'battlefield', SC(s, `Basic Land — ${s}`));
  const old = mk(t, 0, 'hand', SC('Old', 'Instant')); const foe = bear(t, 1);
  const life = t.P(1).life;
  const { asks } = play(t, 'Last Stand', CARDS[2][2], { player0: t.P(1).playerId, target0: foe.instanceId }, spec => [old.instanceId, spec.options.find(o => o.sub === 'You draw this').id]);
  check('opponent loses 2', t.P(1).life === life - 2);
  check('asked to discard two of hand + the two to be drawn', asks[0]?.min === 2 && asks[0].options.length === 3, JSON.stringify(asks[0]?.options));
  check('draws two, discards the chosen two', t.P(0).deck.hand.length === 1 && at(t, old) === 'graveyard' && t.P(0).deck.graveyard.length === 2, `${t.P(0).deck.hand.length} ${t.P(0).deck.graveyard.length}`);
}

section('Become Brutes');
{
  const t = base(); const a = bear(t, 0), b = bear(t, 0), c = bear(t, 0);
  play(t, 'Become Brutes', CARDS[3][2], { multi0: [a.instanceId, b.instanceId] });
  syncAttachments(t.game);
  const pow = x => effectivePower(x, t.game.cardDefinitions[x.definitionId], t.game);
  check('both get a Monster Role and haste, not the third', pow(a) === 3 && pow(b) === 3 && pow(c) === 2 && cardHasKeyword(a, t.game.cardDefinitions[a.definitionId], 'haste', t.game), `${pow(a)} ${pow(b)} ${pow(c)}`);
}

section("Cauldron's Gift");
for (const black of [3, 2]) {
  const t = base(); const spell = mk(t, 0, 'graveyard', SC("Cauldron's Gift", 'Sorcery'));
  t.P(0).deck.graveyard.splice(t.P(0).deck.graveyard.indexOf(spell), 1); spell.zone = 'stack'; spell.colorCounts = { B: black };
  t.game.stack = [{ id: 's1', kind: 'spell', controllerId: t.P(0).playerId, card: spell, colorCounts: { B: black }, label: 'gift' }];
  const top = bear(t, 0, 2, 2, 'library');
  const { asks } = play(t, "Cauldron's Gift", CARDS[4][2], {}, spec => spec.options.find(o => o.id === top.instanceId)?.id || null, spell.instanceId);
  if (black === 3) check('adamant: a creature milled this way can be chosen and returns with a counter', at(t, top) === 'battlefield' && top.counters?.['+1/+1'] === 1, `${at(t, top)} ${asks.length}`);
  else check('without adamant nothing is milled and it cannot be chosen', at(t, top) === 'remainingLibrary' && !asks.length, `${at(t, top)} ${asks.length}`);
}

section("Rofellos's Gift");
{
  const t = base(); const g1 = mk(t, 0, 'hand', SC('Elf', 'Creature — Elf', '', { colors: ['G'] })); const red = mk(t, 0, 'hand', SC('Gob', 'Creature — Goblin', '', { colors: ['R'] }));
  const e1 = mk(t, 0, 'graveyard', SC('E1', 'Enchantment')), e2 = mk(t, 0, 'graveyard', SC('E2', 'Enchantment'));
  play(t, "Rofellos's Gift", CARDS[5][2], { revealB208A: [g1.instanceId] }, spec => [e2.instanceId]);
  check('one green card revealed, one chosen enchantment returns', at(t, e2) === 'hand' && at(t, e1) === 'graveyard' && at(t, red) === 'hand');
}

section('Celestial Judgment');
{
  const t = base(); const a = bear(t, 0, 2), b = bear(t, 1, 2), c = bear(t, 1, 5);
  play(t, 'Celestial Judgment', CARDS[6][2], {}, () => b.instanceId);
  check('one creature of each power is kept, the rest die', at(t, a) === 'graveyard' && at(t, b) === 'battlefield' && at(t, c) === 'battlefield');
}

section('Cabal Therapist');
for (const sac of [true, false]) {
  const t = base(); const fodder = bear(t, 0); const x = mk(t, 1, 'hand', SC('Bolt', 'Instant')), y = mk(t, 1, 'hand', SC('Other', 'Instant'));
  play(t, 'Cabal Therapist', 'you may sacrifice a creature. When you do, choose a nonland card name, then target player reveals their hand and discards all cards with that name.', {},
    spec => spec.kind === 'text' ? 'Bolt' : spec.options.some(o => o.id === t.P(1).playerId) ? t.P(1).playerId : sac ? fodder.instanceId : null);
  check(`sacrifice=${sac}: ${sac ? 'the named card is discarded' : 'nothing happens'}`, at(t, fodder) === (sac ? 'graveyard' : 'battlefield') && at(t, x) === (sac ? 'graveyard' : 'hand') && at(t, y) === 'hand');
}

section('Séance');
{
  const t = base(); const sea = mk(t, 0, 'battlefield', SC('Séance', 'Enchantment')); const dead = bear(t, 0, 2, 2, 'graveyard');
  play(t, 'Séance', 'exile target creature card from your graveyard. If you do, create a token that\'s a copy of that card, except it\'s a Spirit in addition to its other types. Exile it at the beginning of the next end step.', { grave0: dead.instanceId }, undefined, sea.instanceId);
  const token = t.P(0).deck.battlefield.find(c => c.token);
  check('a Spirit Bear token is made', !!token && /Bear Spirit/.test(t.game.cardDefinitions[token.definitionId].typeLine) && at(t, dead) === 'exile', token && t.game.cardDefinitions[token.definitionId].typeLine);
  check('one delayed exile naming the token', JSON.stringify(t.game.delayedTriggers || t.game.delayed || []).includes(token?.instanceId));
}

section('Induced Amnesia');
{
  const t = base(); const am = mk(t, 0, 'battlefield', SC('Induced Amnesia', 'Enchantment'));
  const h = [mk(t, 1, 'hand', SC('A', 'Instant')), mk(t, 1, 'hand', SC('B', 'Instant'))];
  play(t, 'Induced Amnesia', 'target player exiles all cards from their hand face down, then draws that many cards.', { player0: t.P(1).playerId }, undefined, am.instanceId);
  check('both exiled face down, two new cards', h.every(c => at(t, c) === 'exile') && t.P(1).deck.hand.length === 2);
  moveCard(t.game, am.instanceId, 'graveyard');
  play(t, 'Induced Amnesia', "return the exiled cards to their owner's hand.", {}, undefined, am.instanceId);
  check('they come back to their owner', h.every(c => at(t, c) === 'hand') && t.P(1).deck.hand.length === 4);
}

section('Total War');
{
  const t = base(); const war = mk(t, 1, 'battlefield', SC('Total War', 'Enchantment', CARDS[10][2]));
  const attacker = bear(t, 0), idle = bear(t, 0), tapped = bear(t, 0), wall = mk(t, 0, 'battlefield', SC('W', 'Creature — Wall', '', { p: '0', t: '4' })), fresh = bear(t, 0), other = bear(t, 1);
  tapped.tapped = true; attacker.tapped = true; fresh.controlSinceTurn = 5;
  queueTriggers(t.game, { type: 'attackers-declared', controllerId: t.P(0).playerId, attackers: [attacker.instanceId], attacks: [{ id: attacker.instanceId, defenderId: t.P(1).playerId }] });
  const item = (t.game.pendingTriggers || []).concat(t.game.stack || []).find(x => x.sourceId === war.instanceId);
  check('the trigger is queued', !!item);
  const b = item ? triggerBindings(t.game, item) : {};
  play(t, 'Total War', "destroy all untapped non-Wall creatures that player controls that didn't attack, except for creatures the player hasn't controlled continuously since the beginning of the turn.", b, undefined, war.instanceId);
  check('only the idle creature dies', at(t, idle) === 'graveyard' && [attacker, tapped, wall, fresh, other].every(c => at(t, c) === 'battlefield'), [idle, attacker, tapped, wall, fresh, other].map(c => at(t, c)).join(' '));
}

section('Dual Nature');
{
  const t = base(); const dn = mk(t, 0, 'battlefield', SC('Dual Nature', 'Enchantment')); const orig = bear(t, 1);
  const first = compileEffectText("its controller creates a token that's a copy of that creature.", { sourceName: 'Dual Nature' }).effects;
  applyEffects(t.game, t.P(0).playerId, first, { sourceId: dn.instanceId, thatCard: orig.instanceId, eventCard: orig.instanceId });
  const token = t.P(1).deck.battlefield.find(c => c.token);
  moveCard(t.game, orig.instanceId, 'graveyard');
  play(t, 'Dual Nature', 'exile all tokens with the same name as that creature.', { eventCard: orig.instanceId }, undefined, dn.instanceId);
  check('its controller made a copy, and the same-named token is exiled', !!token && !t.P(1).deck.battlefield.includes(token));
  const other = bear(t, 1); applyEffects(t.game, t.P(0).playerId, first, { sourceId: dn.instanceId, thatCard: other.instanceId, eventCard: other.instanceId });
  const mine = bear(t, 0); mine.token = true;
  moveCard(t.game, dn.instanceId, 'graveyard');
  play(t, 'Dual Nature', 'exile all tokens created with this enchantment.', {}, undefined, dn.instanceId);
  check('tokens made with it go, another token stays', !t.P(1).deck.battlefield.some(c => c.token) && t.P(0).deck.battlefield.filter(c => c.token).length === 1 && at(t, mine) === 'battlefield');
}

section('Diplomatic Escort');
{
  const t = base(); const foe = bear(t, 0);
  t.game.stack = [{ id: 'a1', kind: 'ability', controllerId: t.P(1).playerId, label: 'ping', effectBindings: { target0: foe.instanceId } }];
  play(t, 'Diplomatic Escort', 'Counter target spell or ability that targets a creature.', { stack0: 'a1' });
  check('the ability is countered', !t.game.stack.length);
}

section('Misinformation');
{
  const t = base(); const x = mk(t, 1, 'graveyard', SC('X', 'Instant')), y = mk(t, 1, 'graveyard', SC('Y', 'Instant')), z = mk(t, 1, 'graveyard', SC('Z', 'Instant'));
  play(t, 'Misinformation', CARDS[13][2], {}, () => [y.instanceId, x.instanceId]);
  const lib = t.P(1).deck.remainingLibrary;
  check('the first pick ends on top, the unchosen one stays', lib[0] === y && lib[1] === x && at(t, z) === 'graveyard', `${lib[0]?.instanceId === y.instanceId}`);
}

section('Sizzling Soloist');
{
  const r = compileEffectText(CARDS[14][2].replace(/^.*?enters, /, ''), { sourceName: 'Sizzling Soloist' });
  check('restriction, then the second-time condition around the forced attack', r.effects.map(e => e.kind).join() === 'combat-restriction,condition,b195B-must-next' && r.effects[2].bind === r.effects[0].bind, JSON.stringify(r.effects));
  for (const count of [1, 2]) {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Sizzling Soloist', 'Creature — Human')); const foe = bear(t, 1);
    const b = { sourceId: src.instanceId, target0: foe.instanceId, abilityCount: count, __abilityCount: count };
    t.game.b114Tally = { turn: t.game.turnNumber, ability: {} };
    applyEffects(t.game, t.P(0).playerId, r.effects, b);
    check(`resolution ${count}: the creature can't block`, JSON.stringify(foe).includes('cant-block'));
  }
}

section("Feroz");
{
  const t = base(); const f = mk(t, 0, 'battlefield', SC('Feroz', 'Legendary Planeswalker — Feroz', '', { loyalty: '4' }));
  const rock = mk(t, 0, 'library', SC('Rock', 'Artifact', '', { mv: 4 }));
  play(t, "Feroz, Ulgrotha's Warden", 'Draw a card. You may put a permanent card with mana value 4 or less from your hand onto the battlefield.', {}, () => rock.instanceId, f.instanceId);
  check('the card just drawn can be put onto the battlefield', at(t, rock) === 'battlefield');
  play(t, "Feroz, Ulgrotha's Warden", "Create a Feroz's Ban token.", {}, undefined, f.instanceId);
  const ban = t.P(0).deck.battlefield.find(c => c.token);
  const d = ban && t.game.cardDefinitions[ban.definitionId];
  check('a {6} artifact with the cost text', !!d && /Artifact/.test(d.typeLine) && d.manaValue === 6 && /cost \{2\} more/.test(d.oracleText), JSON.stringify(d));
}

section('a "0:" planeswalker ability is a loyalty ability');
{
  const rows = parseActivatedAbilities({ name: 'X', typeLine: 'Legendary Planeswalker — X', oracleText: '0: Draw a card.' });
  check('loyaltyDelta 0, so it keeps sorcery timing and once a turn', rows[0].loyaltyDelta === 0);
  check('a {0} cost elsewhere is not one', parseActivatedAbilities({ name: 'Y', typeLine: 'Artifact', oracleText: '0: Draw a card.' })[0]?.loyaltyDelta !== 0);
}

done();
