// Phase 14 batch 88 C: attack and block taxes (Ghostly Prison, Propaganda, Sphere of Safety …). Each wording is played through
// the real attack and block steps: asked, paid with real lands, refused, and with requirements ("attacks if able", goad).
//   node tests/node/b370.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { validateAttack, validateRequiredAttackers, validateBlock, validateBlockAssignments } from '../../src/engine/rules.js';
import { attackTaxB198C, blockTaxB198C, taxText, activationIncreaseB198C } from '../../src/engine/effects-b198C.js';
import { untapStep } from '../../src/game/flow.js';
import { syncAttachments } from '../../src/game/attachments.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b370-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  const card = (t.P(i).deck[zone] || []).find(x => x.instanceId === c.instanceId) || c;
  if (zone === 'battlefield' && !/Land/.test(scry.type_line)) { // the Forest's mana registration goes with its old face
    const p = t.P(i); if (card.manaCapacityRegistered) { p.mana.total.G -= 1; p.mana.available.G -= 1; card.manaCapacityRegistered = false; card.manaCapacityOptions = []; card.manaCapacityColor = null; }
  }
  return card;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  t.game.turnNumber = 5; t.game.phase = 'combat'; t.game.flow.priority = null; t.game.flow.queue = [];
  return t;
}
const lands = (t, i, n) => Array.from({ length: n }, () => t.give(i, 'Forest', 'battlefield'));
const bear = (t, i = 0, x = {}) => mk(t, i, 'battlefield', SC(x.name || 'Bear', x.type || 'Creature — Bear', x.text || '', { p: '2', t: '2', colors: x.colors || ['G'], keywords: x.keywords }));
const ench = (t, i, name, text, type = 'Enchantment', x = {}) => mk(t, i, 'battlefield', SC(name, type, text, /Creature/.test(type) ? { p: '1', t: '5', ...x } : x));
const id = (t, i) => t.P(i).playerId;
const combat = t => { t.game.phase = 'combat'; t.game.flow.priority = null; t.game.flow.queue = []; t.game.activePlayerId = id(t, 0); };
const attack = (t, cards, to = 1, targetId) => combat(t) || t.try(0, { type: 'attack', attacks: cards.map(c => ({ instanceId: c.instanceId, defenderId: id(t, to), ...(targetId ? { targetId } : {}) })) });
const untappedForests = (t, i) => t.P(i).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Forest' && !c.tapped).length;
const attackers = t => t.game.combatState?.attackers?.length || 0;
const full = scry => analyzeDefinitionSupport(scryfallToDefinition(scry));

const PRISON = "Creatures can't attack you unless their controller pays {2} for each creature they control that's attacking you.";
const BAIRD = "Creatures can't attack you or planeswalkers you control unless their controller pays {1} for each of those creatures.";

section('the static lines are now read');
for (const [name, type, text] of [
  ['Ghostly Prison', 'Enchantment', PRISON],
  ['Baird', 'Creature — Human Soldier', `Vigilance\n${BAIRD}`],
  ['Sphere of Safety', 'Enchantment', "Creatures can't attack you or planeswalkers you control unless their controller pays {X} for each of those creatures, where X is the number of enchantments you control."],
  ['Collective Restraint', 'Enchantment', "Domain — Creatures can't attack you unless their controller pays {X} for each creature they control that's attacking you, where X is the number of basic land types among lands you control."],
  ['Norn\'s Annex', 'Artifact', "Creatures can't attack you or planeswalkers you control unless their controller pays {W/P} for each of those creatures."],
  ['Elephant Grass', 'Enchantment', "Black creatures can't attack you.\nNonblack creatures can't attack you unless their controller pays {2} for each creature they control that's attacking you."],
  ['Archangel of Tithes', 'Creature — Angel', "As long as this creature is untapped, creatures can't attack you or planeswalkers you control unless their controller pays {1} for each of those creatures.\nAs long as this creature is attacking, creatures can't block unless their controller pays {1} for each of those creatures."],
  ['Onakke Oathkeeper', 'Creature — Ogre Spirit', "Creatures can't attack planeswalkers you control unless their controller pays {1} for each creature they control that's attacking a planeswalker you control."],
]) check(`${name}: nothing left by hand`, full(SC(name, type, text)).unsupported.length === 0, JSON.stringify(full(SC(name, type, text)).unsupported));
check('a tax with an unread price stays by hand', full(SC('Odd Prison', 'Enchantment', "Creatures can't attack you unless their controller pays {X} for each of those creatures, where X is the number of cards in your hand.")).unsupported.length === 1);

section('Ghostly Prison: asked, paid with lands, refused, cancelled');
{
  const t = base(); ench(t, 1, 'Ghostly Prison', PRISON); const a = bear(t), b = bear(t); lands(t, 0, 4);
  const r = attack(t, [a, b]);
  check('two attackers: the question comes first', r.ok && t.decision()?.title.includes('Ghostly Prison') && attackers(t) === 0 && !a.tapped, JSON.stringify([r.error, t.decision(), attackers(t), t.game.mode]));
  check('it asks for {4}', /\{4\}/.test(t.decision()?.options[0].label || ''), JSON.stringify(t.decision()?.options));
  t.answer('pay0');
  check('paid: both attack, four lands tapped', attackers(t) === 2 && a.tapped && b.tapped && untappedForests(t, 0) === 0, `${attackers(t)} ${untappedForests(t, 0)}`);
}
{
  const t = base(); ench(t, 1, 'Ghostly Prison', PRISON); const a = bear(t); lands(t, 0, 1);
  attack(t, [a]);
  check('one land: paying is not offered', t.decision()?.options[0].disabled === true);
  check('paying anyway is refused', !t.try(0, { type: 'answer', key: t.decision().key, value: 'pay0' }).ok);
  t.answer('no');
  check('refused: no attack, nothing tapped', attackers(t) === 0 && !a.tapped && untappedForests(t, 0) === 1 && !t.game.flow.op);
}
{
  const t = base(3); ench(t, 1, 'Ghostly Prison', PRISON); const a = bear(t), b = bear(t);
  combat(t);
  t.try(0, { type: 'attack', attacks: [{ instanceId: a.instanceId, defenderId: id(t, 1) }, { instanceId: b.instanceId, defenderId: id(t, 2) }] });
  t.answer('no');
  check('"don\'t pay" keeps the free attack on the other player', attackers(t) === 1 && t.game.combatState.attackers[0].instanceId === b.instanceId && !a.tapped);
}
{
  const t = base(); ench(t, 1, 'Ghostly Prison', PRISON); const a = bear(t); lands(t, 0, 2);
  attack(t, [a]);
  const r = t.try(0, { type: 'cancel' });
  check('cancel: nothing happens', r.ok && attackers(t) === 0 && !a.tapped && untappedForests(t, 0) === 2);
}
{
  const t = base(); const a = bear(t); attack(t, [a]);
  check('no tax: attacks at once', attackers(t) === 1 && !t.game.flow.op);
}
{
  // A creature that taps as it attacks cannot also pay with its own mana; a vigilant one can.
  const t = base(); ench(t, 1, 'Small Prison', "Creatures can't attack you unless their controller pays {1} for each of those creatures.");
  const dork = bear(t, 0, { name: 'Elf', text: '{T}: Add {G}.' });
  dork.manaCapacityRegistered = true; dork.manaCapacityOptions = ['G']; dork.manaCapacityAmount = 1; t.P(0).mana.available.G += 1; t.P(0).mana.total.G += 1;
  attack(t, [dork]);
  check('the attacking mana creature cannot pay for itself', t.decision()?.options[0].disabled === true, JSON.stringify(t.decision()?.options));
}

section('planeswalkers: "you" against "you or planeswalkers you control"');
{
  const t = base(); ench(t, 1, 'Ghostly Prison', PRISON);
  const a = bear(t); const walker = mk(t, 1, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test', '+1: Draw a card.')); walker.counters = { loyalty: 3 };
  check('Prison does not tax the planeswalker', taxText(attackTaxB198C(t.game, a, id(t, 1), walker.instanceId)) === '' && taxText(attackTaxB198C(t.game, a, id(t, 1))) === '{2}');
  attack(t, [a], 1, walker.instanceId);
  check('attacks the planeswalker with no question', attackers(t) === 1 && !t.game.flow.op);
  const t2 = base(); ench(t2, 1, 'Baird', BAIRD, 'Creature — Human Soldier'); const b = bear(t2); const w2 = mk(t2, 1, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test', '')); w2.counters = { loyalty: 3 };
  check('Baird taxes both', taxText(attackTaxB198C(t2.game, b, id(t2, 1), w2.instanceId)) === '{1}' && taxText(attackTaxB198C(t2.game, b, id(t2, 1))) === '{1}');
  const t3 = base(); ench(t3, 1, 'Onakke Oathkeeper', "Creatures can't attack planeswalkers you control unless their controller pays {1} for each creature they control that's attacking a planeswalker you control.", 'Creature — Ogre'); const c = bear(t3); const w3 = mk(t3, 1, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test', '')); w3.counters = { loyalty: 3 };
  check('Oathkeeper taxes only the planeswalker', taxText(attackTaxB198C(t3.game, c, id(t3, 1), w3.instanceId)) === '{1}' && taxText(attackTaxB198C(t3.game, c, id(t3, 1))) === '');
}

section('amounts and conditions');
{
  const t = base(); ench(t, 1, 'Sphere of Safety', "Creatures can't attack you or planeswalkers you control unless their controller pays {X} for each of those creatures, where X is the number of enchantments you control."); const a = bear(t);
  check('Sphere counts itself', taxText(attackTaxB198C(t.game, a, id(t, 1))) === '{1}');
  ench(t, 1, 'Charm', '', 'Enchantment'); ench(t, 0, 'Theirs', '', 'Enchantment');
  check('and your other enchantments, not the attacker\'s', taxText(attackTaxB198C(t.game, a, id(t, 1))) === '{2}');
  const t2 = base(); ench(t2, 1, 'Collective Restraint', "Domain — Creatures can't attack you unless their controller pays {X} for each creature they control that's attacking you, where X is the number of basic land types among lands you control."); const b = bear(t2);
  check('no lands: no tax', taxText(attackTaxB198C(t2.game, b, id(t2, 1))) === '');
  lands(t2, 1, 2); ench(t2, 1, 'Dual', '', 'Land — Island Swamp');
  check('domain 3', taxText(attackTaxB198C(t2.game, b, id(t2, 1))) === '{3}', taxText(attackTaxB198C(t2.game, b, id(t2, 1))));
  const t3 = base(); ench(t3, 1, 'Dáin', 'Storied (If you control three or more artifacts, legendaries, and/or Sagas, you have an enduring story for the rest of the game.)\nAs long as you have an enduring story, creatures can\'t attack you unless their controller pays {1} for each of those creatures.', 'Legendary Creature — Dwarf'); const c = bear(t3);
  check('no enduring story: no tax', taxText(attackTaxB198C(t3.game, c, id(t3, 1))) === '');
  ench(t3, 1, 'Rock', '', 'Artifact'); ench(t3, 1, 'Rock2', '', 'Artifact');
  check('enduring story: {1}', taxText(attackTaxB198C(t3.game, c, id(t3, 1))) === '{1}');
  const t4 = base(); const angel = ench(t4, 1, 'Archangel of Tithes', "As long as this creature is untapped, creatures can't attack you or planeswalkers you control unless their controller pays {1} for each of those creatures.", 'Creature — Angel'); const d = bear(t4);
  check('untapped Angel taxes', taxText(attackTaxB198C(t4.game, d, id(t4, 1))) === '{1}');
  angel.tapped = true;
  check('tapped Angel does not', taxText(attackTaxB198C(t4.game, d, id(t4, 1))) === '');
  const t5 = base(); ench(t5, 1, 'Nils', "Each creature with one or more counters on it can't attack you or planeswalkers you control unless its controller pays {X}, where X is the number of counters on that creature.", 'Creature — Human'); const e = bear(t5), f = bear(t5);
  e.counters = { '+1/+1': 2, stun: 1 };
  check('Nils: by the creature\'s counters', taxText(attackTaxB198C(t5.game, e, id(t5, 1))) === '{3}' && taxText(attackTaxB198C(t5.game, f, id(t5, 1))) === '');
  const t6 = base(); ench(t6, 1, 'Ghostly Prison', PRISON); ench(t6, 1, 'Propaganda', PRISON); const g = bear(t6);
  check('two prisons stack', taxText(attackTaxB198C(t6.game, g, id(t6, 1))) === '{4}');
}

section('Elephant Grass');
{
  const GRASS = "Black creatures can't attack you.\nNonblack creatures can't attack you unless their controller pays {2} for each creature they control that's attacking you.";
  const t = base(); ench(t, 1, 'Elephant Grass', GRASS); const black = bear(t, 0, { name: 'Rat', colors: ['B'] }), green = bear(t); lands(t, 0, 2);
  check('black cannot attack you', !validateAttack({ game: t.game, attackerId: id(t, 0), defenderId: id(t, 1), instance: black, definition: t.game.cardDefinitions[black.definitionId] }).legal);
  check('black is refused', !attack(t, [black]).ok && !black.tapped);
  check('nonblack pays 2', taxText(attackTaxB198C(t.game, green, id(t, 1))) === '{2}');
  const walker = mk(t, 1, 'battlefield', SC('Walker', 'Legendary Planeswalker — Test', '')); walker.counters = { loyalty: 3 };
  attack(t, [black], 1, walker.instanceId);
  check('black may still attack the planeswalker', attackers(t) === 1, JSON.stringify(t.game.log[0]));
}

section("Norn's Annex: mana or life");
{
  const ANNEX = "Creatures can't attack you or planeswalkers you control unless their controller pays {W/P} for each of those creatures.";
  const t = base(); ench(t, 1, "Norn's Annex", ANNEX, 'Artifact'); const a = bear(t); const life = t.P(0).life;
  attack(t, [a]);
  check('no white mana: pay 2 life', /2 life/.test(t.decision()?.options[0].label || ''), JSON.stringify(t.decision()?.options));
  t.answer(t.decision().options[0].id);
  check('2 life paid, it attacks', attackers(t) === 1 && t.P(0).life === life - 2);
  const t2 = base(); ench(t2, 1, "Norn's Annex", ANNEX, 'Artifact'); const b = bear(t2); mk(t2, 0, 'battlefield', SC('Plains', 'Basic Land — Plains', '')); const p = t2.P(0); const plains = p.deck.battlefield.at(-1);
  plains.manaCapacityRegistered = false; p.mana.available.G -= 1; p.mana.total.G -= 1; plains.manaCapacityRegistered = true; plains.manaCapacityOptions = ['W']; plains.manaCapacityColor = 'W'; p.mana.available.W += 1; p.mana.total.W += 1;
  attack(t2, [b]);
  check('with a Plains both ways are offered', t2.decision()?.options.length === 3, JSON.stringify(t2.decision()?.options));
  const life2 = p.life; t2.answer('pay0');
  check('paid with the Plains', attackers(t2) === 1 && p.life === life2 && plains.tapped);
}

section('Auras: Brainwash, Oppressive Rays, Cowed by Wisdom');
{
  const t = base(); const a = bear(t); const aura = ench(t, 1, 'Brainwash', "Enchant creature\nEnchanted creature can't attack unless its controller pays {3}.", 'Enchantment — Aura'); aura.attachedTo = a.instanceId; syncAttachments(t.game); lands(t, 0, 3);
  combat(t); const v0 = validateAttack({ game: t.game, attackerId: id(t, 0), defenderId: id(t, 1), instance: a, definition: t.game.cardDefinitions[a.definitionId] });
  check('the Aura is not a flat ban', v0.legal, JSON.stringify(v0.reasons));
  attack(t, [a]); t.answer('pay0');
  check('pays {3} and attacks', attackers(t) === 1 && untappedForests(t, 0) === 0);
  const pac = base(); const b = bear(pac); const x = ench(pac, 1, 'Pacifism', "Enchant creature\nEnchanted creature can't attack or block.", 'Enchantment — Aura'); x.attachedTo = b.instanceId; syncAttachments(pac.game);
  combat(pac); check('Pacifism is still a ban', !validateAttack({ game: pac.game, attackerId: id(pac, 0), defenderId: id(pac, 1), instance: b, definition: pac.game.cardDefinitions[b.definitionId] }).legal);
}
{
  const RAYS = "Enchant creature\nEnchanted creature can't attack or block unless its controller pays {3}.\nActivated abilities of enchanted creature cost {3} more to activate.";
  const t = base(); const a = bear(t); const aura = ench(t, 1, 'Oppressive Rays', RAYS, 'Enchantment — Aura'); aura.attachedTo = a.instanceId; syncAttachments(t.game);
  check('Rays: {3} to attack and to block', taxText(attackTaxB198C(t.game, a, id(t, 1))) === '{3}' && taxText(blockTaxB198C(t.game, a)) === '{3}');
  check('Rays: abilities cost {3} more', activationIncreaseB198C(t.game, a) === 3 && activationIncreaseB198C(t.game, aura) === 0);
  const c = base(); const b = bear(c); const w = ench(c, 1, 'Cowed by Wisdom', "Enchant creature\nEnchanted creature can't attack or block unless its controller pays {1} for each card in your hand.", 'Enchantment — Aura'); w.attachedTo = b.instanceId; syncAttachments(c.game);
  check('Cowed: empty hand is free', taxText(attackTaxB198C(c.game, b, id(c, 1))) === '');
  c.give(1, 'Forest', 'hand'); c.give(1, 'Forest', 'hand');
  check('Cowed: {1} per card in the Aura controller\'s hand', taxText(attackTaxB198C(c.game, b, id(c, 1))) === '{2}');
}

section('blocking: Archangel of Tithes attacking, Rays on the blocker');
{
  const ANGEL = "As long as this creature is attacking, creatures can't block unless their controller pays {1} for each of those creatures.";
  const t = base(); const angel = ench(t, 0, 'Angel', ANGEL, 'Creature — Angel', { p: '3', t: '5' }); const b1 = bear(t, 1), b2 = bear(t, 1); lands(t, 1, 2);
  check('the Angel can still block', validateBlock({ blocker: angel, definition: t.game.cardDefinitions[angel.definitionId], game: t.game }).legal);
  attack(t, [angel]);
  t.game.flow.queue = []; t.game.phase = 'declare-blockers'; t.game.flow.blocks = { pending: [id(t, 1)] };
  const r = t.try(1, { type: 'block', assignments: [{ blockerId: b1.instanceId, attackerId: angel.instanceId }, { blockerId: b2.instanceId, attackerId: angel.instanceId }] });
  check('the block asks for {2}', r.ok && /\{2\}/.test(t.decision()?.options[0].label || ''), `${r.error} ${JSON.stringify(t.decision())}`);
  t.answer('pay0');
  check('paid: both block', t.game.combatState.blocks[id(t, 1)].assignments.length === 2 && untappedForests(t, 1) === 0);
}
{
  const ANGEL = "As long as this creature is attacking, creatures can't block unless their controller pays {1} for each of those creatures.";
  const t = base(); const angel = ench(t, 0, 'Angel', ANGEL, 'Creature — Angel'); const b1 = bear(t, 1);
  angel.temporaryEffects = [{ kind: 'must-be-blocked', expires: 'cleanup' }];
  attack(t, [angel]); t.game.flow.queue = []; t.game.phase = 'declare-blockers'; t.game.flow.blocks = { pending: [id(t, 1)] };
  check('"must be blocked" forces no payment', validateBlockAssignments({ game: t.game, defender: t.P(1), assignments: [] }).legal);
  t.try(1, { type: 'block', assignments: [{ blockerId: b1.instanceId, attackerId: angel.instanceId }] });
  t.answer('no');
  check("don't pay: no block, the step goes on", t.game.combatState.blocks[id(t, 1)].assignments.length === 0 && !t.game.flow.blocks);
}

section('a tax is never forced by "attacks if able" or goad');
{
  const t = base(); ench(t, 1, 'Ghostly Prison', PRISON); const a = bear(t);
  a.temporaryEffects = [{ kind: 'combat-restriction', restriction: 'must-attack' }];
  check('not forced to pay', validateRequiredAttackers({ game: t.game, player: t.P(0), draft: [] }).legal);
  const t2 = base(); const b = bear(t2); b.temporaryEffects = [{ kind: 'combat-restriction', restriction: 'must-attack' }];
  check('without a tax it must attack', !validateRequiredAttackers({ game: t2.game, player: t2.P(0), draft: [] }).legal);
  const t3 = base(3); ench(t3, 2, 'Ghostly Prison', PRISON); const c = bear(t3); c.temporaryEffects = [{ kind: 'goad', by: id(t3, 1) }];
  combat(t3); const v = validateAttack({ game: t3.game, attackerId: id(t3, 0), defenderId: id(t3, 1), instance: c, definition: t3.game.cardDefinitions[c.definitionId] });
  check('goaded: may attack the goader when the only other player taxes it', v.legal, JSON.stringify(v.reasons));
  const t4 = base(3); const e = bear(t4); e.temporaryEffects = [{ kind: 'goad', by: id(t4, 1) }]; combat(t4);
  const goadRefused = !validateAttack({ game: t4.game, attackerId: id(t4, 0), defenderId: id(t4, 1), instance: e, definition: t4.game.cardDefinitions[e.definitionId] }).legal;
  check('(without a tax the goad does refuse the goader)', goadRefused);
}

section('temporary taxes: Sivitri, Forbidding Spirit, Yojimbo, War Tax');
const comp = text => compileEffectText(text, { sourceName: 'Test Card' });
const run = (t, i, text, bindings = {}) => { const r = comp(text); applyEffects(t.game, id(t, i), r.effects, { sourceId: null, ...bindings }); return r; };
{
  const SIV = "Until your next turn, creatures can't attack you or planeswalkers you control unless their controller pays 2 life for each of those creatures.";
  const t = base(); const r = run(t, 1, SIV); const a = bear(t), life = t.P(0).life;
  check('Sivitri compiles', r.supported, JSON.stringify(r.unsupported));
  attack(t, [a]); t.answer('pay0');
  check('2 life per attacker', attackers(t) === 1 && t.P(0).life === life - 2);
  t.game.turnNumber += 1; t.game.activePlayerId = id(t, 0); untapStep(t.game);
  check('still there on another turn', (t.game.b198CTax || []).length === 1);
  t.game.turnNumber += 1; t.game.activePlayerId = id(t, 1); untapStep(t.game);
  check('gone at your next turn', (t.game.b198CTax || []).length === 0);
}
{
  const t = base(); const r = run(t, 1, "until your next turn, creatures can't attack you unless their controller pays {2} for each of those creatures."); const a = bear(t);
  check('Yojimbo / Forbidding Spirit wording compiles', r.supported && taxText(attackTaxB198C(t.game, a, id(t, 1))) === '{2}', JSON.stringify(r.unsupported));
}
{
  const t = base(); const r = comp("This turn, creatures can't attack unless their controller pays {X} for each attacking creature they control.");
  applyEffects(t.game, id(t, 1), r.effects, { X: 3 }); const a = bear(t), b = bear(t, 1);
  check('War Tax: everyone, everywhere', r.supported && taxText(attackTaxB198C(t.game, a, id(t, 1))) === '{3}' && taxText(attackTaxB198C(t.game, b, id(t, 0))) === '{3}');
  t.game.turnNumber += 1;
  check('War Tax ends with the turn', taxText(attackTaxB198C(t.game, a, id(t, 1))) === '');
}
{
  const t = base(); const cleric = bear(t, 1, { name: 'Cleric', type: 'Creature — Human Cleric' }); bear(t, 0, { name: 'Cleric2', type: 'Creature — Elf Cleric' }); const a = bear(t);
  const text = 'Until end of turn, target creature gains "This creature can\'t attack or block unless its controller pays {1} for each Cleric on the battlefield."';
  const r = comp(text);
  check('Whipgrass compiles with its target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  applyEffects(t.game, id(t, 1), r.effects, { [r.requirements[0]?.bind]: a.instanceId });
  syncAttachments(t.game);
  check('{1} for each Cleric, to attack and block', taxText(attackTaxB198C(t.game, a, id(t, 1))) === '{2}' && taxText(blockTaxB198C(t.game, a)) === '{2}', taxText(attackTaxB198C(t.game, a, id(t, 1))));
  check('not on others', taxText(attackTaxB198C(t.game, cleric, id(t, 0))) === '');
}
{
  const t = base(); const r = comp('Create X Treasure tokens, where X is the number of opponents who control a creature with power 4 or greater.');
  mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: '4', t: '4' }));
  const count = () => t.P(0).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Treasure').length;
  applyEffects(t.game, id(t, 0), r.effects, {});
  check('Yojimbo IV: one Treasure for one such opponent', r.supported && count() === 1, `${count()} ${JSON.stringify(r.unsupported)}`);
}
done();
