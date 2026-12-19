// Phase 14 batch 37 (agent B): effects-b147B.js. Each wording is played through the real engine.   node tests/node/b213.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(13);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b213-def-${++uid}`;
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
const hasKeyword = (g, c, k) => cardHasKeyword(c, definitionFor(g, c), k, g);
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const bf = (t, i) => t.P(i).deck.battlefield;
const tl = (t, c) => definitionFor(t.game, c).typeLine;

section('compile: new wordings are supported');
for (const s of [
  'Target land an opponent controls becomes an Island until end of turn.',
  "Target land becomes a Swamp until its controller's next untap step.",
  'Until end of turn, this creature becomes a Dragon, gets +5/+3, and gains flying and trample.',
  'This creature loses defender and becomes a Human until end of turn.',
  "This creature's base power becomes equal to target creature's power.",
  "This creature's base toughness becomes equal to 1 plus the number of creature cards in your graveyard.",
  'This creature deals X damage to any target and X damage to itself, where X is the number of Elemental cards in your graveyard.',
  'Count the number of permanents you control. Your life total becomes that number.',
  "Tap target creature. Prevent all combat damage that would be dealt by that creature this turn. It doesn't untap during its controller's next two untap steps.",
]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).unsupported));

section('Kukemssa Serpent / Orcish Farmer: land types');
{
  const t = base(); const land = mk(t, 1, 'battlefield', SC('Fields', 'Land — Plains'));
  const r = run(t, 'Target land an opponent controls becomes an Island until end of turn.', { target0: land.instanceId });
  check('the opponent\'s land is an Island', /Island/.test(tl(t, land)) && !/Plains/.test(tl(t, land)), tl(t, land));
  check('the scope keeps "an opponent controls"', /opponent controls/.test(r.requirements[0].scope), r.requirements[0].scope);
  advanceTurn(t.game);
  check('back to a Plains after the turn', /Plains/.test(tl(t, land)) && !/Island/.test(tl(t, land)), tl(t, land));
}
{
  const t = base(); const land = mk(t, 1, 'battlefield', SC('Fields', 'Land — Plains'));
  run(t, "Target land becomes a Swamp until its controller's next untap step.", { target0: land.instanceId });
  check('Orcish Farmer: a Swamp now', /Swamp/.test(tl(t, land)) && !/Plains/.test(tl(t, land)), tl(t, land));
  advanceTurn(t.game);   // to player 2's turn (the land's controller): the effect ends as that turn begins
  check('still the land\'s controller\'s turn: reverted', /Plains/.test(tl(t, land)) && !/Swamp/.test(tl(t, land)), tl(t, land));
  const t2 = base(); const land2 = mk(t2, 0, 'battlefield', SC('Fields', 'Land — Plains'));
  run(t2, "Target land becomes a Swamp until its controller's next untap step.", { target0: land2.instanceId });
  advanceTurn(t2.game);   // the opponent's turn begins: the land's controller's next untap step has not come yet
  check('not reverted before its controller\'s untap step', /Swamp/.test(tl(t2, land2)), tl(t2, land2));
  advanceTurn(t2.game);
  check('reverted when its controller\'s turn begins', /Plains/.test(tl(t2, land2)), tl(t2, land2));
}

section('Dragonsoul Knight / Wishful Merfolk');
{
  const t = base(); const k = mk(t, 0, 'battlefield', SC('Dragonsoul Knight', 'Creature — Human Knight', 'First strike', { p: 2, t: 2 }));
  run(t, 'Until end of turn, this creature becomes a Dragon, gets +5/+3, and gains flying and trample.', { sourceId: k.instanceId });
  const d = definitionFor(t.game, k);
  check('a 7/5 Dragon with flying and trample', /Dragon/.test(d.typeLine) && !/Knight/.test(d.typeLine) && effectivePower(k, d, t.game) === 7 && effectiveToughness(k, d, t.game) === 5 && hasKeyword(t.game, k, 'flying') && hasKeyword(t.game, k, 'trample'), `${d.typeLine} ${effectivePower(k, d, t.game)}/${effectiveToughness(k, d, t.game)}`);
  advanceTurn(t.game);
  const d2 = definitionFor(t.game, k);
  check('all of it ends with the turn', /Knight/.test(d2.typeLine) && effectivePower(k, d2, t.game) === 2 && !hasKeyword(t.game, k, 'flying'), d2.typeLine);
}
{
  const t = base(); const w = mk(t, 0, 'battlefield', SC('Wishful Merfolk', 'Creature — Merfolk', 'Defender', { p: 3, t: 3, keywords: ['Defender'] }));
  check('has defender first', hasKeyword(t.game, w, 'defender'));
  run(t, 'This creature loses defender and becomes a Human until end of turn.', { sourceId: w.instanceId });
  check('no defender, a Human', !hasKeyword(t.game, w, 'defender') && /Human/.test(tl(t, w)) && !/Merfolk/.test(tl(t, w)), tl(t, w));
  advanceTurn(t.game);
  check('back to a Merfolk with defender', hasKeyword(t.game, w, 'defender') && /Merfolk/.test(tl(t, w)));
}

section('Riptide Mangler / Wall of Tombstones: base P/T changes');
{
  const t = base(); const m = mk(t, 0, 'battlefield', SC('Riptide Mangler', 'Creature — Beast', '', { p: 1, t: 5 }));
  const big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 6, t: 6 }));
  run(t, "This creature's base power becomes equal to target creature's power.", { sourceId: m.instanceId, target0: big.instanceId });
  const d = definitionFor(t.game, m);
  check('Mangler is 6/5 for good', effectivePower(m, d, t.game) === 6 && effectiveToughness(m, d, t.game) === 5);
  advanceTurn(t.game); advanceTurn(t.game);
  check('and it stays so', effectivePower(m, definitionFor(t.game, m), t.game) === 6);
  // a counter on top still counts, and the copied number is the target's CURRENT power
  const t2 = base(); const m2 = mk(t2, 0, 'battlefield', SC('Riptide Mangler', 'Creature — Beast', '', { p: 1, t: 5 }));
  const buffed = mk(t2, 1, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 1, t: 1 }));
  buffed.counters = { '+1/+1': 2 };
  run(t2, "This creature's base power becomes equal to target creature's power.", { sourceId: m2.instanceId, target0: buffed.instanceId });
  check('uses the target\'s current power (1 + two counters = 3)', effectivePower(m2, definitionFor(t2.game, m2), t2.game) === 3);
}
{
  const t = base(); const w = mk(t, 0, 'battlefield', SC('Wall of Tombstones', 'Creature — Wall', 'Defender', { p: 0, t: 1 }));
  for (let i = 0; i < 3; i++) mk(t, 0, 'graveyard', SC(`Dead ${i}`, 'Creature — Elf', '', { p: 1, t: 1 }));
  mk(t, 0, 'graveyard', SC('Spell', 'Instant'));
  run(t, "This creature's base toughness becomes equal to 1 plus the number of creature cards in your graveyard.", { sourceId: w.instanceId });
  check('toughness is 1 + 3 creature cards = 4 (power untouched)', effectiveToughness(w, definitionFor(t.game, w), t.game) === 4 && effectivePower(w, definitionFor(t.game, w), t.game) === 0);
}

section('Sunflare Shaman / Touch of the Eternal');
{
  const t = base(); const s = mk(t, 0, 'battlefield', SC('Sunflare Shaman', 'Creature — Elemental Shaman', '', { p: 1, t: 5 }));
  mk(t, 0, 'graveyard', SC('Fire Elemental', 'Creature — Elemental', '', { p: 1, t: 1 }));
  mk(t, 0, 'graveyard', SC('Air Elemental', 'Creature — Elemental', '', { p: 1, t: 1 }));
  mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r = run(t, 'This creature deals X damage to any target and X damage to itself, where X is the number of Elemental cards in your graveyard.', { sourceId: s.instanceId, target0: t.P(1).playerId });
  check('2 to the opponent and 2 to itself', t.P(1).life === 38 && Number(s.damageMarked || 0) === 2, `${t.P(1).life} ${s.damageMarked}`);
}
{
  const t = base(); for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC(`Rock ${i}`, 'Artifact'));
  const n = t.P(0).deck.battlefield.length;
  run(t, 'Count the number of permanents you control. Your life total becomes that number.');
  check(`life total becomes the ${n} permanents`, t.P(0).life === n, `${t.P(0).life}`);
}

section('Telekinesis: two untap steps');
{
  const t = base(); const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, "Tap target creature. Prevent all combat damage that would be dealt by that creature this turn. It doesn't untap during its controller's next two untap steps.", { target0: bear.instanceId });
  check('tapped', bear.tapped === true);
  const skip = (bear.temporaryEffects || []).find(e => e.kind === 'skip-next-untap');
  check('two steps stored', skip && skip.steps === 2, JSON.stringify(bear.temporaryEffects));
  t.end(0);   // the opponent's turn 1: first untap step
  check('still tapped after the first untap step', bear.tapped === true);
  t.end(1); t.end(0);   // the opponent's turn 2: second untap step
  check('still tapped after the second untap step', bear.tapped === true);
  t.end(1); t.end(0);   // the opponent's turn 3: it untaps
  check('untaps on the third', bear.tapped === false);
}

section('Gremlin Infestation / Mind Whip / Urborg Stalker: the upkeep player and the enchanted permanent');
{
  const t = base(); const art = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  const aura = mk(t, 0, 'battlefield', SC('Gremlin Infestation', 'Enchantment — Aura', ''));
  aura.attachedTo = art.instanceId;
  const l1 = t.P(1).life, l0 = t.P(0).life;
  run(t, "This Aura deals 2 damage to enchanted artifact's controller.", { sourceId: aura.instanceId }, 'Gremlin Infestation');
  check('Gremlin Infestation hurts the artifact\'s controller (not the Aura\'s)', t.P(1).life === l1 - 2 && t.P(0).life === l0, `${l1} -> ${t.P(1).life}, ${l0} -> ${t.P(0).life}`);
  aura.attachedTo = null;
  run(t, "This Aura deals 2 damage to enchanted artifact's controller.", { sourceId: aura.instanceId }, 'Gremlin Infestation');
  check('attached to nothing: nobody is hurt', t.P(1).life === l1 - 2 && t.P(0).life === l0);
}
{
  const txt = "That player may pay {3}. If they don't, this Aura deals 2 damage to that player and you tap that creature.";
  const r = comp(txt, 'Mind Whip');
  check('Mind Whip compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  check('other Auras stay by hand', !comp(txt, 'Some Aura').supported);
  const t = base(); const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const aura = mk(t, 0, 'battlefield', SC('Mind Whip', 'Enchantment — Aura', '')); aura.attachedTo = bear.instanceId;
  const b = triggerBindings(t.game, { sourceId: aura.instanceId, event: { type: 'upkeep', playerId: t.P(1).playerId } });
  const l1 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b, unlessPaid: true });
  check('paid: no damage, not tapped', t.P(1).life === l1 && !bear.tapped, `${t.P(1).life} ${bear.tapped}`);
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('not paid: 2 damage to that player and the creature is tapped', t.P(1).life === l1 - 2 && bear.tapped === true, `${t.P(1).life} ${bear.tapped}`);
}
{
  const txt = 'If that player controls a nonblack, nonland permanent, this creature deals 1 damage to that player.';
  const r = comp(txt, 'Urborg Stalker');
  check('Urborg Stalker compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const st = mk(t, 0, 'battlefield', SC('Urborg Stalker', 'Creature — Horror', '', { p: 2, t: 2, colors: ['B'] }));
  const v = t.P(1); const l = v.life;
  const b = triggerBindings(t.game, { sourceId: st.instanceId, event: { type: 'upkeep', playerId: v.playerId } });
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('nothing nonblack nonland: no damage', v.life === l);
  mk(t, 1, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
  mk(t, 1, 'battlefield', SC('Black Bear', 'Creature — Zombie', '', { p: 1, t: 1, colors: ['B'] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('only a land and a black creature: no damage', v.life === l, `${v.life}`);
  mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b });
  check('a colorless artifact: 1 damage to that player', v.life === l - 1 && t.P(0).life === 40, `${v.life}`);
  const v0 = t.P(0); const l0 = v0.life;
  const b0 = triggerBindings(t.game, { sourceId: st.instanceId, event: { type: 'upkeep', playerId: v0.playerId } });
  applyEffects(t.game, t.P(0).playerId, r.effects, { ...b0 });
  check('on its controller\'s upkeep it checks the controller (a black creature only): no damage', v0.life === l0);
}
{
  const text = 'Enchant creature\nYou control enchanted creature.\nAt the beginning of your upkeep, sacrifice this Aura unless you return a land you control to its owner\'s hand.';
  check('Vapor Snare compiles', comp("Sacrifice this Aura unless you return a land you control to its owner's hand.").supported);
}

section('Dead Ringers: destroyed only when both have the same colors');
{
  const txt = "Destroy two target nonblack creatures unless either one is a color the other isn't. They can't be regenerated.";
  const r = comp(txt, 'Dead Ringers');
  check('compiles with two targets', r.supported && !r.unsupported.length && r.requirements[0].kind === 'multi-target', JSON.stringify(r.requirements));
  const go = (a, b) => { const t = base(); const x = mk(t, 1, 'battlefield', SC('A', 'Creature — Elf', '', { p: 1, t: 1, colors: a })), y = mk(t, 1, 'battlefield', SC('B', 'Creature — Elf', '', { p: 1, t: 1, colors: b })); applyEffects(t.game, t.P(0).playerId, r.effects, { [r.requirements[0].bind]: [x.instanceId, y.instanceId] }); return bf(t, 1).length; };
  check('both green: both destroyed', go(['G'], ['G']) === 0);
  check('green and blue: neither destroyed', go(['G'], ['U']) === 2);
  check('green and green-blue: neither destroyed', go(['G'], ['G', 'U']) === 2);
  check('both colorless: both destroyed', go([], []) === 0);
  check('colorless and green: neither destroyed', go([], ['G']) === 2);
  check('green-blue and blue-green: both destroyed', go(['G', 'U'], ['U', 'G']) === 0);
}
section('Endemic Plague: creatures sharing a type with the sacrificed creature');
{
  const r = comp("Destroy all creatures that share a creature type with the sacrificed creature. They can't be regenerated.", 'Endemic Plague');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base();
  const e1 = mk(t, 0, 'battlefield', SC('Elf A', 'Creature — Elf Warrior', '', { p: 1, t: 1 })), e2 = mk(t, 1, 'battlefield', SC('Warrior B', 'Creature — Human Warrior', '', { p: 1, t: 1 })), g = mk(t, 1, 'battlefield', SC('Giant', 'Creature — Giant', '', { p: 4, t: 4 }));
  const cl = mk(t, 1, 'battlefield', SC('Shifter', 'Creature — Shapeshifter', 'Changeling', { p: 1, t: 1, keywords: ['Changeling'] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, sacrificedTypeLine: 'Creature — Goblin Warrior' });
  check('Warriors and the changeling die, the Giant stays', !bf(t, 0).includes(e1) && !bf(t, 1).includes(e2) && !bf(t, 1).includes(cl) && bf(t, 1).includes(g), JSON.stringify(bf(t, 1).map(c => c.instanceId === g.instanceId)));
}
section('Ether Well: the top, or the bottom for a red creature if you choose');
{
  const txt = "Put target creature on top of its owner's library. If that creature is red, you may put it on the bottom of its owner's library instead.";
  const r = comp(txt, 'Ether Well');
  check('compiles with a target and a yes-no', r.supported && r.requirements.length === 2 && r.requirements[1].kind === 'yes-no', JSON.stringify(r.requirements));
  const go = (colors, bottom) => { const t = base(); const c = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Elf', '', { p: 1, t: 1, colors })); applyEffects(t.game, t.P(0).playerId, r.effects, { [r.requirements[0].bind]: c.instanceId, [r.requirements[1].bind]: bottom }); const lib = t.P(1).deck.remainingLibrary; return lib[0] === c ? 'top' : lib[lib.length - 1] === c ? 'bottom' : 'nowhere'; };
  check('red, chosen: bottom', go(['R'], true) === 'bottom');
  check('red, not chosen: top', go(['R'], false) === 'top');
  check('green, "chosen": still the top', go(['G'], true) === 'top');
}
section('Demigod of Revenge / Scab-Clan Giant / Banshee / Aven Windreader');
{
  const r = comp('Return all cards named Demigod of Revenge from your graveyard to the battlefield.', 'Demigod of Revenge');
  check('compiles for its own name only', r.supported && !comp('Return all cards named Demigod of Revenge from your graveyard to the battlefield.', 'Other Card').supported);
  const t = base(); const a = mk(t, 0, 'graveyard', SC('Demigod of Revenge', 'Creature — Spirit Avatar', '', { p: 5, t: 4 })), b = mk(t, 0, 'graveyard', SC('Demigod of Revenge', 'Creature — Spirit Avatar', '', { p: 5, t: 4 })), o = mk(t, 0, 'graveyard', SC('Other', 'Creature', '', { p: 1, t: 1 }));
  const theirs = mk(t, 1, 'graveyard', SC('Demigod of Revenge', 'Creature — Spirit Avatar', '', { p: 5, t: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('both of mine return, the other card and the opponent\'s stay', bf(t, 0).includes(a) && bf(t, 0).includes(b) && t.P(0).deck.graveyard.includes(o) && t.P(1).deck.graveyard.includes(theirs));
}
{
  const r = comp('It fights target creature an opponent controls chosen at random.', 'Scab-Clan Giant');
  check('Scab-Clan Giant compiles, others don\'t', r.supported && !r.requirements.length && !comp('It fights target creature an opponent controls chosen at random.', 'Other').supported);
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Scab-Clan Giant', 'Creature — Giant Warrior', '', { p: 5, t: 4 }));
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: 1, t: 1 }));
  const hex = mk(t, 1, 'battlefield', SC('Hex', 'Creature — Elf', 'Hexproof', { p: 1, t: 1, keywords: ['Hexproof'] }));
  const vic = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Elf', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId });
  check('the only legal creature fights: it dies, the Giant takes 2', !bf(t, 1).includes(vic) && bf(t, 1).includes(hex) && bf(t, 0).includes(mine) && Number(g.damageMarked || 0) === 2, `${g.damageMarked}`);
}
{
  const r = comp('This creature deals half X damage, rounded down, to any target, and half X damage, rounded up, to you.', 'Banshee');
  check('Banshee compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const b = mk(t, 0, 'battlefield', SC('Banshee', 'Creature — Spirit', '', { p: 1, t: 1 }));
  const nb = r.requirements.find(q => q.kind === 'number').bind, tb = r.requirements.find(q => q.kind === 'target').bind;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: b.instanceId, [nb]: 5, [tb]: t.P(1).playerId, X: 5 });
  check('X = 5: 2 to the target, 3 to you', t.P(1).life === 38 && t.P(0).life === 37, `${t.P(1).life} ${t.P(0).life}`);
}
{
  const r = comp('Target player reveals the top card of their library.', 'Aven Windreader');
  check('Aven Windreader compiles', r.supported && r.requirements[0].kind === 'player');
  const t = base(); const top = t.P(1).deck.remainingLibrary[0]; const n = t.P(1).deck.remainingLibrary.length;
  const notes = applyEffects(t.game, t.P(0).playerId, r.effects, { [r.requirements[0].bind]: t.P(1).playerId });
  check('reveal only: the library is untouched', t.P(1).deck.remainingLibrary.length === n && t.P(1).deck.remainingLibrary[0] === top, JSON.stringify(notes));
}
section('Arrogant Bloodlord: only against a creature with power 1 or less');
{
  const txt = 'Whenever this creature blocks or becomes blocked by a creature with power 1 or less, destroy this creature at end of combat.';
  const r = comp('Destroy this creature at end of combat.', 'Arrogant Bloodlord');
  check('compiles for the Bloodlord only', r.supported && !comp('Destroy this creature at end of combat.', 'Other').supported);
  const run1 = (power, asBlocker) => {
    const t = base();
    const lord = mk(t, 0, 'battlefield', SC('Arrogant Bloodlord', 'Creature — Vampire Knight', txt, { p: 4, t: 4 }));
    const other = mk(t, 1, 'battlefield', SC('Other', 'Creature — Elf', '', { p: power, t: 3 }));
    const ev = asBlocker ? { blockerId: lord.instanceId, attackerId: other.instanceId, sourceId: lord.instanceId, controllerId: t.P(0).playerId } : { blockerId: other.instanceId, attackerId: lord.instanceId, sourceId: other.instanceId, controllerId: t.P(1).playerId };
    queueTriggers(t.game, { type: 'blocks', ...ev });
    return pendingFor(t, lord).length;
  };
  check('blocked by a 1-power creature: triggers', run1(1, false) === 1);
  check('blocked by a 3-power creature: no trigger', run1(3, false) === 0);
  check('blocks a 0-power creature: triggers', run1(0, true) === 1);
  check('blocks a 2-power creature: no trigger', run1(2, true) === 0);
}
section('Feint: blockers tapped, combat damage prevented both ways');
{
  const r = comp("Tap all creatures blocking target attacking creature. Prevent all combat damage that would be dealt this turn by that creature and each creature blocking it.", 'Feint');
  check('compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const att = mk(t, 0, 'battlefield', SC('Attacker', 'Creature — Elf', '', { p: 3, t: 3 }));
  const b1 = mk(t, 1, 'battlefield', SC('B1', 'Creature — Elf', '', { p: 1, t: 3 })), b2 = mk(t, 1, 'battlefield', SC('B2', 'Creature — Elf', '', { p: 1, t: 3 })), idle = mk(t, 1, 'battlefield', SC('Idle', 'Creature — Elf', '', { p: 1, t: 3 }));
  t.game.combatState = { attackers: [{ instanceId: att.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], blocks: { [t.P(1).playerId]: { confirmed: true, assignments: [{ attackerId: att.instanceId, blockerId: b1.instanceId }, { attackerId: att.instanceId, blockerId: b2.instanceId }] } } };
  applyEffects(t.game, t.P(0).playerId, r.effects, { [r.requirements[0].bind]: att.instanceId });
  const pv = (t.game.combatPrevention || []).map(x => x.cardId).sort();
  check('both blockers tapped, the idle creature not', b1.tapped && b2.tapped && !idle.tapped);
  check('damage by the attacker and both blockers prevented, not by the idle one', JSON.stringify(pv) === JSON.stringify([att.instanceId, b1.instanceId, b2.instanceId].sort()), JSON.stringify(pv));
}

section('Crash Landing / Ritual of the Returned / Slavering Nulls');
{
  const r = comp('Target creature with flying loses flying until end of turn. Crash Landing deals damage to that creature equal to the number of Forests you control.', 'Crash Landing');
  check('Crash Landing compiles with one target', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r.unsupported));
  const t = base(); const bird = mk(t, 1, 'battlefield', SC('Bird', 'Creature — Bird', 'Flying', { p: 2, t: 9, keywords: ['Flying'] }));
  for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC(`Forest ${i}`, 'Basic Land — Forest'));
  mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island')); mk(t, 1, 'battlefield', SC('Their Forest', 'Basic Land — Forest'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { [r.requirements[0].bind]: bird.instanceId });
  check('loses flying and takes 3 (my Forests only)', !hasKeyword(t.game, bird, 'flying') && Number(bird.damageMarked || 0) === 3, `${bird.damageMarked}`);
}
{
  const r = comp("Exile target creature card from your graveyard. Create a black Zombie creature token. Its power is equal to that card's power and its toughness is equal to that card's toughness.", 'Ritual of the Returned');
  check('Ritual compiles', r.supported && !r.unsupported.length, JSON.stringify(r.unsupported));
  const t = base(); const dead = mk(t, 0, 'graveyard', SC('Big Dead', 'Creature — Ogre', '', { p: 5, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { [r.requirements[0].bind]: dead.instanceId });
  const z = bf(t, 0).find(c => c.token);
  check('card exiled, a black 5/2 Zombie token', !t.P(0).deck.graveyard.includes(dead) && z && /Zombie/.test(tl(t, z)) && effectivePower(z, definitionFor(t.game, z), t.game) === 5 && effectiveToughness(z, definitionFor(t.game, z), t.game) === 2 && (definitionFor(t.game, z).colors || []).join('') === 'B', z && `${tl(t, z)} ${definitionFor(t.game, z).power}/${definitionFor(t.game, z).toughness}`);
}
{
  const txt = 'If you control a Swamp, you may have that player discard a card.';
  const r = comp(txt, 'Slavering Nulls');
  check('Slavering Nulls compiles with a yes-no and a discard', r.supported && !r.unsupported.length && r.requirements.some(q => q.kind === 'yes-no') && r.requirements.some(q => q.kind === 'discard-cards'), JSON.stringify(r.requirements));
  const go = (swamp, say) => {
    const t = base(); if (swamp) mk(t, 0, 'battlefield', SC('Swamp', 'Basic Land — Swamp'));
    const victim = t.P(1); const card = mk(t, 1, 'hand', SC('Spare', 'Sorcery')); const n = victim.deck.hand.length;
    const yn = r.requirements.find(q => q.kind === 'yes-no'), dc = r.requirements.find(q => q.kind === 'discard-cards');
    const bind = { sourceId: null, eventPlayer: victim.playerId, [yn.bind]: say, [dc.bind]: [card.instanceId] };
    applyEffects(t.game, t.P(0).playerId, r.effects, bind);
    return n - victim.deck.hand.length;
  };
  check('Swamp + yes: discards one', go(true, true) === 1);
  check('Swamp + no: nothing', go(true, false) === 0);
  check('no Swamp + yes: nothing', go(false, true) === 0);
}

done();
