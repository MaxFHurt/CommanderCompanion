// Phase 14 batch 15 (B): single-wordings readers (effects-b125B.js). Each wording is compiled, played through the real engine and its outcome
// checked, with a negative case where the wording could be misread.   node tests/node/b147.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(15);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b147-def-${++uid}`;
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
const auto = (name, type, text, x = {}) => { const rep = analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x))); return /Instant|Sorcery/.test(type) ? rep.spell.supported : rep.fullyAutomated; };   // (a spell's own text is judged by its compile, as the audit does)
const onBf = (t, i) => t.P(i).deck.battlefield;
const land = (t, i, sub) => mk(t, i, 'battlefield', SC(sub, `Basic Land — ${sub}`));
const bear = (t, i, name = 'Bear', colors = [], p = 2, th = 2) => mk(t, i, 'battlefield', SC(name, 'Creature — Bear', '', { p, t: th, colors }));

section('Patron of the Orochi / Llanowar Druid: "Untap all Forests and all green creatures." (every player\'s)');
{
  const r = comp('Untap all Forests and all green creatures.');
  check('compiles', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b125B-untap-all', JSON.stringify(r.effects));
  const t = base();
  const f0 = land(t, 0, 'Forest'), f1 = land(t, 1, 'Forest'), m0 = land(t, 0, 'Mountain');
  const g = bear(t, 1, 'Green Bear', ['G']), r0 = bear(t, 0, 'Red Bear', ['R']);
  for (const c of [f0, f1, m0, g, r0]) c.tapped = true;
  run(t, 'Untap all Forests and all green creatures.');
  check('both players\' Forests untap', !f0.tapped && !f1.tapped);
  check('an opponent\'s green creature untaps', !g.tapped);
  check('a Mountain and a red creature stay tapped', m0.tapped && r0.tapped);
  const t2 = base(), a = land(t2, 0, 'Forest'), b = land(t2, 1, 'Island'); a.tapped = b.tapped = true;
  run(t2, 'Untap all Forests.');
  check('Llanowar Druid: only Forests', !a.tapped && b.tapped);
  check('"Untap all creatures you control" keeps its old reading', comp('Untap all creatures you control.').effects[0]?.kind === 'untap-each');
  check('"untap all creatures that attacked this turn" keeps its old reading', comp('Untap all creatures that attacked this turn.').effects.every(e => !/^b125B/.test(e.kind)));
}

section('Morality Shift / Harness Infinity: exchange zones');
{
  const t = base(), p = t.P(0);
  const g1 = mk(t, 0, 'graveyard', SC('G1', 'Sorcery')), g2 = mk(t, 0, 'graveyard', SC('G2', 'Sorcery'));
  const lib0 = p.deck.remainingLibrary.length, lib = p.deck.remainingLibrary.slice(0, 3).map(c => c.instanceId);
  const gy0 = p.deck.graveyard.length;
  run(t, 'Exchange your graveyard and library. Then shuffle your library.');
  check('graveyard now holds the old library', p.deck.graveyard.length === lib0 && lib.every(id => p.deck.graveyard.some(c => c.instanceId === id)), `${p.deck.graveyard.length} vs ${lib0}`);
  check('library now holds the old graveyard', p.deck.remainingLibrary.length === gy0 && p.deck.remainingLibrary.some(c => c.instanceId === g1.instanceId) && p.deck.remainingLibrary.some(c => c.instanceId === g2.instanceId));
  check('zones are set on the cards', p.deck.graveyard.every(c => c.zone === 'graveyard') && p.deck.remainingLibrary.every(c => c.zone === 'library'));
  check("the opponent's zones are untouched", t.P(1).deck.graveyard.length === 0);
  const t2 = base(), q = t2.P(0);
  const h = q.deck.hand.length, gcard = mk(t2, 0, 'graveyard', SC('Old', 'Sorcery')); const hc = mk(t2, 0, 'hand', SC('InHand', 'Sorcery'));
  const h2 = q.deck.hand.length;
  run(t2, 'Exchange your hand and graveyard.');
  check('Harness Infinity: hand and graveyard swap', q.deck.hand.length === 1 && q.deck.hand[0].instanceId === gcard.instanceId && q.deck.graveyard.length === h2 && q.deck.graveyard.some(c => c.instanceId === hc.instanceId), `${q.deck.hand.length} ${q.deck.graveyard.length}`);
}

section('Taniwha: "all lands you control phase out"');
{
  const t = base(), mine = land(t, 0, 'Forest'), mine2 = land(t, 0, 'Island'), foe = land(t, 1, 'Forest'), b = bear(t, 0);
  run(t, 'All lands you control phase out.');
  check('my lands leave the battlefield (phased out)', !onBf(t, 0).some(c => c.instanceId === mine.instanceId || c.instanceId === mine2.instanceId) && (t.P(0).deck.phasedOut || []).length === 2);
  check('the opponent\'s land and my creature stay', onBf(t, 1).some(c => c.instanceId === foe.instanceId) && onBf(t, 0).some(c => c.instanceId === b.instanceId));
}

section('Armored Armadillo: "gets +X/+0 until end of turn, where X is its toughness"');
{
  const r = comp('This creature gets +X/+0 until end of turn, where X is its toughness.', 'Armored Armadillo');
  check('compiles', r.supported && r.effects[0]?.kind === 'b125B-self-stat-pump', JSON.stringify(r));
  const t = base(), a = bear(t, 0, 'Armored Armadillo', [], 1, 4);
  run(t, 'This creature gets +X/+0 until end of turn, where X is its toughness.', { sourceId: a.instanceId }, 'Armored Armadillo');
  const d = t.game.cardDefinitions[a.definitionId];
  check('power 1 -> 5, toughness stays 4', effectivePower(a, d, t.game) === 5 && effectiveToughness(a, d, t.game) === 4, `${effectivePower(a, d, t.game)}/${effectiveToughness(a, d, t.game)}`);
  run(t, 'This creature gets +X/+0 until end of turn, where X is its toughness.', { sourceId: a.instanceId }, 'Armored Armadillo');
  check('activating twice stacks on the new toughness (still 4)', effectivePower(a, d, t.game) === 9, String(effectivePower(a, d, t.game)));
  check('"+0/+0" or power-of-target wordings stay by hand', !comp('Target creature gets +X/+0 until end of turn, where X is its toughness.').supported || comp('Target creature gets +X/+0 until end of turn, where X is its toughness.').effects[0]?.kind !== 'b125B-self-stat-pump');
}

section('Seed the Land: "its controller creates a 1/1 Snake" (the controller of the land that entered)');
{
  const t = base(), seed = mk(t, 0, 'enchantment' in t.P(0).deck ? 'battlefield' : 'battlefield', SC('Seed the Land', 'Enchantment', 'Whenever a land enters, its controller creates a 1/1 green Snake creature token.'));
  const lnd = mk(t, 1, 'hand', SC('Forest', 'Basic Land — Forest'));
  const evs = [];
  moveCard(t.game, lnd.instanceId, 'battlefield', { controllerId: t.P(1).playerId, onEvent: e => evs.push(e) });
  const ev = evs.find(e => e.type === 'enters-battlefield');
  check('the entering land has an enters event', !!ev, JSON.stringify(evs.map(e => e.type)));
  const b = triggerBindings(t.game, { sourceId: seed.instanceId, event: ev });
  const r = comp('Its controller creates a 1/1 green Snake creature token.', 'Seed the Land');
  check('binds eventController to the land\'s controller', b.eventController === t.P(1).playerId, JSON.stringify([b.eventController, b.eventPlayer]));
  const before0 = onBf(t, 0).length, before1 = onBf(t, 1).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, b);
  check('the opponent (land\'s controller) gets the Snake, not Seed\'s controller', onBf(t, 1).length === before1 + 1 && onBf(t, 0).length === before0);
  check('after "Destroy target permanent." the sentence keeps its old reading', comp('Destroy target permanent. Its controller creates a 3/3 green Beast creature token.').effects.some(e => e.kind === 'remember-controller'));
  check('card is automatic', auto('Seed the Land', 'Enchantment', 'Whenever a land enters, its controller creates a 1/1 green Snake creature token.'));
}

section('Forsaken Wastes: "that spell\'s controller loses 5 life" (whoever targeted it)');
{
  const t = base(), waste = mk(t, 0, 'battlefield', SC('Forsaken Wastes', 'World Enchantment', ''));
  const b = triggerBindings(t.game, { sourceId: waste.instanceId, event: { type: 'becomes-target', sourceId: waste.instanceId, controllerId: t.P(0).playerId, byPlayerId: t.P(1).playerId, byKind: 'spell', bySourceId: 'sp1' } });
  const r = comp("That spell's controller loses 5 life.", 'Forsaken Wastes');
  const l0 = t.P(0).life, l1 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, b);
  check('the player who targeted it loses 5', t.P(1).life === l1 - 5 && t.P(0).life === l0, `${l0}/${l1} -> ${t.P(0).life}/${t.P(1).life}`);
  check('after "Counter target spell." it keeps its old reading (the target\'s controller)', comp("Counter target spell. That spell's controller loses 2 life.").effects.some(e => e.kind === 'remember-controller'));
}

section('Predatory Rampage: "Each creature your opponents control blocks this turn if able"');
{
  const t = base(), mine = bear(t, 0, 'Mine'), foe = bear(t, 1, 'Foe'), foe2 = bear(t, 1, 'Foe2');
  run(t, 'Each creature your opponents control blocks this turn if able.');
  const has = c => (c.temporaryEffects || []).some(e => e.kind === 'must-block-any');
  check('every opposing creature must block', has(foe) && has(foe2));
  check('my creature does not', !has(mine));
  const late = bear(t, 1, 'Late');
  check('a creature that enters later is not affected', !has(late));
  check('card is automatic', auto('Predatory Rampage', 'Sorcery', 'Creatures you control get +3/+3 until end of turn. Each creature your opponents control blocks this turn if able.'));
}

section('Go Blank: "Then exile that player\'s graveyard" (the targeted player)');
{
  const r = comp('Target player discards two cards. Then exile that player\'s graveyard.');
  check('compiles, bound to the targeted player', r.supported && r.effects[1]?.kind === 'b125B-exile-graveyard' && r.effects[1].playerBind === r.requirements[0].bind, JSON.stringify(r.effects));
  const t = base(); mk(t, 1, 'graveyard', SC('A', 'Sorcery')); mk(t, 1, 'graveyard', SC('B', 'Creature — Bear')); mk(t, 0, 'graveyard', SC('Mine', 'Sorcery'));
  applyEffects(t.game, t.P(0).playerId, [{ kind: 'b125B-exile-graveyard', playerBind: 'player0' }], { sourceId: null, player0: t.P(1).playerId });
  check('their graveyard is exiled, mine is not', t.P(1).deck.graveyard.length === 0 && t.P(0).deck.graveyard.length === 1 && t.P(1).deck.exile.length >= 2, `${t.P(1).deck.graveyard.length} ${t.P(0).deck.graveyard.length}`);
  check('without a targeted player before it, it stays by hand', !comp('Exile that player\'s graveyard.').supported);
}

section('Reap the Past: "Return X cards at random from your graveyard to your hand"');
{
  const r = comp('Return X cards at random from your graveyard to your hand. Exile Test Card.');
  check('compiles with X chosen by the player', r.supported && r.requirements.some(q => q.kind === 'number' && q.bind === 'X'), JSON.stringify(r.requirements));
  const t = base(); for (let i = 0; i < 4; i++) mk(t, 0, 'graveyard', SC('G' + i, 'Sorcery'));
  const h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects.slice(0, 1), { sourceId: null, X: 2 });
  check('X = 2: two cards return, two stay', t.P(0).deck.hand.length === h0 + 2 && t.P(0).deck.graveyard.length === 2, `${t.P(0).deck.hand.length - h0} ${t.P(0).deck.graveyard.length}`);
  applyEffects(t.game, t.P(0).playerId, r.effects.slice(0, 1), { sourceId: null, X: 9 });
  check('X larger than the graveyard: all of it returns, no error', t.P(0).deck.graveyard.length === 0 && t.P(0).deck.hand.length === h0 + 4);
  const t0 = base(); mk(t0, 0, 'graveyard', SC('Only', 'Sorcery'));
  applyEffects(t0.game, t0.P(0).playerId, r.effects.slice(0, 1), { sourceId: null, X: 0 });
  check('X = 0: nothing returns', t0.P(0).deck.graveyard.length === 1);
}

section('"you may return a <type> card from your graveyard …" after a mill (Eccentric Farmer, Grapple with the Past, Teval, Experimental Overload)');
{
  const r = comp('Mill three cards, then you may return a land card from your graveyard to your hand.');
  check('compiles as mill + optional pick (min 0), the milled cards are choices', r.supported && r.requirements[0]?.kind === 'graveyard-multi' && r.requirements[0].min === 0 && r.requirements[0].max === 1 && r.requirements[0].plusMill === 3, JSON.stringify(r.requirements));
  const t = base(), land0 = mk(t, 0, 'graveyard', SC('Old Land', 'Basic Land — Forest')); const h0 = t.P(0).deck.hand.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [land0.instanceId] });
  check('the chosen land returns to hand', t.P(0).deck.hand.some(c => c.instanceId === land0.instanceId) && t.P(0).deck.hand.length === h0 + 1);
  check('and three cards were milled', t.P(0).deck.graveyard.length >= 3);
  const t2 = base(); const keep = mk(t2, 0, 'graveyard', SC('Keep', 'Basic Land — Forest'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [] });
  check('choosing none returns nothing (it is a "may")', t2.P(0).deck.graveyard.some(c => c.instanceId === keep.instanceId));
  const tv = comp('Mill three cards. Then you may return a land card from your graveyard to the battlefield tapped.');
  const t3 = base(), l3 = mk(t3, 0, 'graveyard', SC('Gy Land', 'Basic Land — Forest'));
  applyEffects(t3.game, t3.P(0).playerId, tv.effects, { sourceId: null, [tv.requirements[0].bind]: [l3.instanceId] });
  const back = onBf(t3, 0).find(c => c.instanceId === l3.instanceId);
  check('Teval: the land returns to the battlefield tapped', !!back && back.tapped === true);
  check('a "permanent" to the battlefield stays by hand (an Aura would come back attached to nothing)', !comp('Mill three cards. Then you may return a permanent card from your graveyard to the battlefield tapped.').supported);
  check('after a surveil it stays by hand (the surveilled card is not a choice yet)', !comp('Surveil 1, then you may return a land card from your graveyard to the battlefield tapped.').supported);
  check('after manifest dread: read since batch 103 (Under the Skin, the milled card can be returned)', comp('Manifest dread. You may return a permanent card from your graveyard to your hand.').supported);
  check('Eccentric Farmer, Grapple with the Past, Corpse Churn, Teval, Experimental Overload are automatic',
    auto('Eccentric Farmer', 'Creature — Human Peasant', 'When this creature enters, mill three cards, then you may return a land card from your graveyard to your hand.')
    && auto('Grapple with the Past', 'Instant', 'Mill three cards, then you may return a creature or land card from your graveyard to your hand.')
    && auto('Experimental Overload', 'Sorcery', 'Create an X/X blue and red Weird creature token, where X is the number of instant and sorcery cards in your graveyard. Then you may return an instant or sorcery card from your graveyard to your hand. Exile Experimental Overload.'));
}

section('Kazuul\'s Toll Collector: "Attach target Equipment you control to this creature"');
{
  const r = comp('Attach target Equipment you control to this creature.', 'Kazuul\'s Toll Collector');
  check('compiles with an Equipment target', r.supported && r.effects[0].kind === 'attach' && r.requirements[0]?.scope === 'target equipment you control', JSON.stringify(r));
  const t = base(), me = bear(t, 0, 'Toll Collector'), other = bear(t, 0, 'Other'), eq = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment'));
  eq.attachedTo = other.instanceId;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, [r.requirements[0].bind]: eq.instanceId });
  check('the Equipment moves to this creature', eq.attachedTo === me.instanceId, String(eq.attachedTo));
}

section('Aurification: "remove all gold counters from all creatures"');
{
  const t = base(), a = bear(t, 0, 'A'), b = bear(t, 1, 'B'), c = bear(t, 1, 'C');
  a.counters = { gold: 2, '+1/+1': 1 }; b.counters = { gold: 1 }; c.counters = { '+1/+1': 2 };
  run(t, 'Remove all gold counters from all creatures.');
  check('gold counters are gone from both players\' creatures', !a.counters.gold && !b.counters.gold);
  check('other counters stay', a.counters['+1/+1'] === 1 && c.counters['+1/+1'] === 2);
}

section('"<creatures> can\'t block this turn" (Awe for the Guilds, Flash of Defiance, Stoneshock Giant, Hero of Oxid Ridge, Mournwillow, Barrage of Boulders)');
{
  const cant = c => (c.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-block');
  const t = base(), mono = bear(t, 0, 'Mono', ['G']), multi = bear(t, 1, 'Multi', ['G', 'W']), colorless = bear(t, 1, 'Art', []);
  run(t, "Monocolored creatures can't block this turn.");
  check('Awe for the Guilds: only the one-colour creature', cant(mono) && !cant(multi) && !cant(colorless));
  const t2 = base(), g = bear(t2, 0, 'G', ['G']), w = bear(t2, 1, 'W', ['W']), r = bear(t2, 1, 'R', ['R']);
  run(t2, "Green creatures and white creatures can't block this turn.");
  check('Flash of Defiance: green and white, not red', cant(g) && cant(w) && !cant(r));
  const t3 = base(), mine = bear(t3, 0, 'Mine'), flyer = mk(t3, 1, 'battlefield', SC('Flyer', 'Creature — Bird', '', { p: 1, t: 1, keywords: ['Flying'] })), ground = bear(t3, 1, 'Ground');
  run(t3, "Creatures without flying your opponents control can't block this turn.");
  check('Stoneshock Giant: their creatures without flying only (not mine, not the flyer)', cant(ground) && !cant(flyer) && !cant(mine));
  const t4 = base(), small = bear(t4, 0, 'Small', [], 1, 1), big = bear(t4, 1, 'Big', [], 3, 3), sm2 = bear(t4, 1, 'Small2', [], 1, 2);
  run(t4, "Creatures with power 1 or less can't block this turn.");
  check('Hero of Oxid Ridge: power 1 or less, every player\'s', cant(small) && cant(sm2) && !cant(big));
  const t5 = base(), a = bear(t5, 0), b = bear(t5, 1);
  run(t5, "If you control a creature with power 4 or greater, creatures can't block this turn.");
  check('Barrage of Boulders: no creature with power 4, nothing happens', !cant(a) && !cant(b));
  const t6 = base(), huge = bear(t6, 0, 'Huge', [], 4, 4), c6 = bear(t6, 1);
  run(t6, "If you control a creature with power 4 or greater, creatures can't block this turn.");
  check('Barrage of Boulders: with a power-4 creature, everyone', cant(huge) && cant(c6));
  check('"Creatures you control can\'t block this turn" stays by hand', !comp("Creatures you control can't block this turn.").supported);
  check('cards are automatic', auto('Hero of Oxid Ridge', 'Creature — Human Knight', "Whenever this creature attacks, creatures with power 1 or less can't block this turn.") && auto('Awe for the Guilds', 'Sorcery', "Monocolored creatures can't block this turn."));
}

section('Rabble-Rouser / Cultivator of Blades: "attacking creatures get +X/+0 …, where X is this creature\'s power"');
{
  const r = comp("Attacking creatures get +X/+0 until end of turn, where X is this creature's power.", 'Rabble-Rouser');
  check('compiles', r.supported && r.effects.some(e => e.kind === 'pump-each') && r.effects[0].kind === 'set-x', JSON.stringify(r.effects));
  const t = base(), rr = bear(t, 0, 'Rabble-Rouser', [], 3, 3), att1 = bear(t, 0, 'Att1', [], 1, 1), idle = bear(t, 0, 'Idle', [], 1, 1);
  t.game.combatState = { attackers: [{ instanceId: att1.instanceId, defenderId: t.P(1).playerId }, { instanceId: rr.instanceId, defenderId: t.P(1).playerId }], blocks: {} };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: rr.instanceId });
  const dd = c => t.game.cardDefinitions[c.definitionId];
  check('every attacking creature gets +3/+0, a non-attacker does not', effectivePower(att1, dd(att1), t.game) === 4 && effectivePower(idle, dd(idle), t.game) === 1 && effectiveToughness(att1, dd(att1), t.game) === 1);
  const r2 = comp("Have other attacking creatures get +X/+X until end of turn, where X is this creature's power.", 'Cultivator of Blades');
  const t2 = base(), cb = bear(t2, 0, 'Cultivator', [], 2, 2), a2 = bear(t2, 0, 'A2', [], 1, 1);
  t2.game.combatState = { attackers: [{ instanceId: a2.instanceId, defenderId: t2.P(1).playerId }, { instanceId: cb.instanceId, defenderId: t2.P(1).playerId }], blocks: {} };
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: cb.instanceId });
  const d2 = c => t2.game.cardDefinitions[c.definitionId];
  check('Cultivator: other attackers get +2/+2, it does not', effectivePower(a2, d2(a2), t2.game) === 3 && effectivePower(cb, d2(cb), t2.game) === 2);
}

section('lands that become creatures: Natural Affinity, Jolrael, Thelonite Druid, Sylvan Awakening, Rude Awakening');
{
  const isCreature = (t, c) => /Creature/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '') || (c.temporaryEffects || []).some(e => e.kind === 'animate' && (e.addTypes || []).includes('Creature'));
  const t = base(), l0 = land(t, 0, 'Forest'), l1 = land(t, 1, 'Island'), b0 = bear(t, 0);
  run(t, "All lands become 2/2 creatures until end of turn. They're still lands.");
  check('Natural Affinity: every player\'s lands', isCreature(t, l0) && isCreature(t, l1));
  check('the Bear is unchanged', !(b0.temporaryEffects || []).some(e => e.kind === 'animate'));
  const t2 = base(), a = land(t2, 0, 'Forest'), b = land(t2, 1, 'Forest'), c = land(t2, 1, 'Island');
  const r = comp("All lands target player controls become 3/3 creatures until end of turn. They're still lands.");
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t2.P(1).playerId });
  check('Jolrael: only the targeted player\'s lands', isCreature(t2, b) && isCreature(t2, c) && !isCreature(t2, a));
  const t3 = base(), f = land(t3, 0, 'Forest'), i = land(t3, 0, 'Island'), of = land(t3, 1, 'Forest');
  run(t3, "Forests you control become 2/3 creatures until end of turn. They're still lands.");
  check('Thelonite Druid: only my Forests', isCreature(t3, f) && !isCreature(t3, i) && !isCreature(t3, of));
  const t4 = base(), x = land(t4, 0, 'Forest'), y = land(t4, 1, 'Forest');
  run(t4, "Until your next turn, all lands you control become 2/2 Elemental creatures with reach, indestructible, and haste. They're still lands.");
  check('Sylvan Awakening: my lands only, until my next turn', isCreature(t4, x) && !isCreature(t4, y) && x.temporaryEffects.some(e => /turn-start|your-next-turn/.test(String(e.expires))), JSON.stringify(x.temporaryEffects));
  check('cards are automatic', auto('Natural Affinity', 'Instant', "All lands become 2/2 creatures until end of turn. They're still lands.") && auto('Thelonite Druid', 'Creature — Human Cleric Druid', "{1}{G}, {T}, Sacrifice a creature: Forests you control become 2/3 creatures until end of turn. They're still lands."));
}

section('sets of creatures by type: Gempalm Avenger, Blaring Captain, Triceraton Commander');
{
  const sol = (t, i, name, extra = 'Soldier') => mk(t, i, 'battlefield', SC(name, `Creature — Human ${extra}`, '', { p: 1, t: 1 }));
  const t = base(), s0 = sol(t, 0, 'S0'), s1 = sol(t, 1, 'S1'), o = mk(t, 1, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 1, t: 1 }));
  run(t, 'Soldier creatures get +1/+1 and gain first strike until end of turn.');
  const dd = c => t.game.cardDefinitions[c.definitionId];
  check('every Soldier (any controller) gets +1/+1 and first strike; a Wolf does not', effectivePower(s0, dd(s0), t.game) === 2 && effectivePower(s1, dd(s1), t.game) === 2 && effectivePower(o, dd(o), t.game) === 1);
  check('first strike was granted', (s1.temporaryEffects || []).some(e => e.kind === 'keyword' && e.keyword === 'first strike'));
  const t2 = base(), me = mk(t2, 0, 'battlefield', SC('Triceraton', 'Creature — Dinosaur Soldier', '', { p: 2, t: 2 })), d2 = mk(t2, 0, 'battlefield', SC('Dino', 'Creature — Dinosaur', '', { p: 1, t: 1 })), od = mk(t2, 1, 'battlefield', SC('Foe Dino', 'Creature — Dinosaur', '', { p: 1, t: 1 }));
  run(t2, 'Dinosaurs you control other than this creature get +1/+1 and gain flying until end of turn.', { sourceId: me.instanceId });
  const dd2 = c => t2.game.cardDefinitions[c.definitionId];
  check('Triceraton: my other Dinosaurs only', effectivePower(d2, dd2(d2), t2.game) === 2 && effectivePower(me, dd2(me), t2.game) === 2 && effectivePower(od, dd2(od), t2.game) === 1 && (d2.temporaryEffects || []).some(e => e.keyword === 'flying'));
  const t3 = base(), w1 = mk(t3, 0, 'battlefield', SC('W1', 'Creature — Human Warrior', '', { p: 1, t: 1 })), w2 = mk(t3, 0, 'battlefield', SC('W2', 'Creature — Human Warrior', '', { p: 1, t: 1 }));
  t3.game.combatState = { attackers: [{ instanceId: w1.instanceId, defenderId: t3.P(1).playerId }], blocks: {} };
  run(t3, 'Attacking Warriors get +1/+1 until end of turn.');
  const dd3 = c => t3.game.cardDefinitions[c.definitionId];
  check('Blaring Captain: only the attacking Warrior', effectivePower(w1, dd3(w1), t3.game) === 2 && effectivePower(w2, dd3(w2), t3.game) === 1);
  check('"Goblins you control get +1/+1" keeps its old reading', comp('Goblins you control get +1/+1 until end of turn.').effects.every(e => !/^b125B/.test(e.kind)) && comp('Goblins you control get +1/+1 until end of turn.').supported);
}

section('damage in two parts: Hail Storm, Kaervek\'s Hex, Sarkhan; Warpath');
{
  const dmg = c => Number(c.damageMarked || 0);
  const t = base(), a1 = bear(t, 1, 'Att', [], 3, 5), mine = bear(t, 0, 'Mine', [], 3, 5), foe2 = bear(t, 1, 'Idle', [], 3, 5);
  t.game.combatState = { attackers: [{ instanceId: a1.instanceId, defenderId: t.P(0).playerId }], blocks: {} };
  const r = comp('Hail Storm deals 2 damage to each attacking creature and 1 damage to you and each creature you control.', 'Hail Storm');
  check('Hail Storm compiles', r.supported, JSON.stringify(r.unsupported));
  const life0 = t.P(0).life, life1 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('2 to the attacker, 1 to me and my creature, nothing else', dmg(a1) === 2 && dmg(mine) === 1 && dmg(foe2) === 0 && t.P(0).life === life0 - 1 && t.P(1).life === life1, `${dmg(a1)} ${dmg(mine)} ${dmg(foe2)} ${t.P(0).life}/${t.P(1).life}`);
  const t2 = base(), blk = bear(t2, 0, 'Black', ['B'], 3, 5), grn = bear(t2, 0, 'Green', ['G'], 3, 5), gb = bear(t2, 1, 'GreenBlack', ['G', 'B'], 3, 5);
  run(t2, "Kaervek's Hex deals 1 damage to each nonblack creature and an additional 1 damage to each green creature.", {}, "Kaervek's Hex");
  check("Kaervek's Hex: green takes 2, black takes 0, green-black takes 1? (nonblack excludes it) 0 + 1", dmg(blk) === 0 && dmg(grn) === 2 && dmg(gb) === 1, `${dmg(blk)} ${dmg(grn)} ${dmg(gb)}`);
  const t3 = base(), o1 = bear(t3, 1, 'Opp1', [], 3, 9), m1 = bear(t3, 0, 'Mine', [], 3, 9);
  const l1 = t3.P(1).life;
  run(t3, 'Sarkhan deals 4 damage to each opponent and each creature your opponents control.', {}, 'Sarkhan');
  check('Sarkhan: each opponent and their creatures, not mine', t3.P(1).life === l1 - 4 && dmg(o1) === 4 && dmg(m1) === 0);
  const t4 = base(), att = bear(t4, 0, 'A', [], 3, 9), blocker = bear(t4, 1, 'B', [], 3, 9), idle = bear(t4, 1, 'Idle', [], 3, 9), unblocked = bear(t4, 0, 'U', [], 3, 9);
  t4.game.combatState = { attackers: [{ instanceId: att.instanceId, defenderId: t4.P(1).playerId }, { instanceId: unblocked.instanceId, defenderId: t4.P(1).playerId }], blocks: { x: { assignments: [{ attackerId: att.instanceId, blockerId: blocker.instanceId }] } } };
  run(t4, 'Warpath deals 3 damage to each blocking creature and each blocked creature.', {}, 'Warpath');
  check('Warpath: the blocker and the blocked attacker, not the unblocked attacker or an idle creature', dmg(att) === 3 && dmg(blocker) === 3 && dmg(unblocked) === 0 && dmg(idle) === 0, `${dmg(att)} ${dmg(blocker)} ${dmg(unblocked)} ${dmg(idle)}`);
  check('Seismic Wave\'s split with a target is now read (batch 51 A)', !!comp('Seismic Wave deals 2 damage to any target and 1 damage to each nonartifact creature target opponent controls.', 'Seismic Wave').supported);
}

section('Thundercloud Elemental, Indigo Faerie, Yukora, Soulquake, Decree of Annihilation, Infernal Caretaker');
{
  const t = base(), small = bear(t, 0, 'Small', [], 1, 2), big = bear(t, 1, 'Big', [], 3, 4);
  run(t, 'Tap all creatures with toughness 2 or less.');
  check('Thundercloud: toughness 2 taps, 4 does not', small.tapped && !big.tapped);
  const t2 = base(), c = bear(t2, 0, 'Green', ['G']);
  const r = comp('Target permanent becomes blue in addition to its other colors until end of turn.');
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: c.instanceId });
  const colors = definitionFor(t2.game, c).colors;
  check('Indigo Faerie: the creature is now green and blue', colors.includes('G') && colors.includes('U'), JSON.stringify(colors));
  check('Indigo Faerie compiles with a permanent target', r.supported && r.requirements[0].scope === 'target permanent');
  check('the animate effect carries addColors (colour kept, blue added)', r.effects[0].addColors[0] === 'U' && r.effects[0].colors === null && (c.temporaryEffects || []).some(e => e.kind === 'animate' && e.addColors?.[0] === 'U'), JSON.stringify(c.temporaryEffects));
  const t3 = base(), ogre = mk(t3, 0, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 1, t: 1 })), human = bear(t3, 0, 'Human'), opp = bear(t3, 1, 'Opp'), chg = mk(t3, 0, 'battlefield', SC('Shapeshifter', 'Creature — Shapeshifter', 'Changeling', { p: 1, t: 1 }));
  run(t3, 'Sacrifice all non-Ogre creatures you control.');
  const gone = id => !onBf(t3, 0).some(x => x.instanceId === id);
  check('Yukora: my non-Ogre creatures are sacrificed, the Ogre and the opponent\'s creature stay', gone(human.instanceId) && !gone(ogre.instanceId) && onBf(t3, 1).some(x => x.instanceId === opp.instanceId));
  const t4 = base(), x1 = bear(t4, 0), x2 = bear(t4, 1), l = land(t4, 0, 'Forest'); const g1 = mk(t4, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 1, t: 1 })), g2 = mk(t4, 1, 'graveyard', SC('Old Spell', 'Sorcery')), g3 = mk(t4, 1, 'graveyard', SC('Dead Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  run(t4, "Return all creatures on the battlefield and all creature cards in graveyards to their owners' hands.");
  check('Soulquake: creatures on both sides and in both graveyards go to their owners\' hands; the land and the Sorcery stay', t4.P(0).deck.hand.some(c => c.instanceId === x1.instanceId) && t4.P(1).deck.hand.some(c => c.instanceId === x2.instanceId) && t4.P(0).deck.hand.some(c => c.instanceId === g1.instanceId) && t4.P(1).deck.hand.some(c => c.instanceId === g3.instanceId) && onBf(t4, 0).some(c => c.instanceId === l.instanceId) && t4.P(1).deck.graveyard.some(c => c.instanceId === g2.instanceId));
  const t5 = base(), art = mk(t5, 0, 'battlefield', SC('Rock', 'Artifact')), ench = mk(t5, 0, 'battlefield', SC('Ward', 'Enchantment')), ld = land(t5, 1, 'Island'), cr = bear(t5, 1); const h0 = mk(t5, 0, 'hand', SC('InHand', 'Sorcery')), gg = mk(t5, 1, 'graveyard', SC('Gy', 'Sorcery'));
  const myHand = t5.P(0).deck.hand.length;
  run(t5, 'Exile all artifacts, creatures, and lands from the battlefield, all cards from all graveyards, and all cards from all hands.');
  check('Decree: the artifact, creature and land are exiled, the enchantment stays', !onBf(t5, 0).some(c => c.instanceId === art.instanceId) && !onBf(t5, 1).some(c => c.instanceId === ld.instanceId || c.instanceId === cr.instanceId) && onBf(t5, 0).some(c => c.instanceId === ench.instanceId));
  check('Decree: hands and graveyards are emptied', t5.P(0).deck.hand.length === 0 && t5.P(1).deck.hand.length === 0 && t5.P(1).deck.graveyard.length === 0 && myHand > 0);
  const t6 = base(), zm = mk(t6, 0, 'graveyard', SC('Zomb', 'Creature — Zombie', '', { p: 1, t: 1 })), zo = mk(t6, 1, 'graveyard', SC('Foe Zomb', 'Creature — Zombie', '', { p: 1, t: 1 })), el = mk(t6, 1, 'graveyard', SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  run(t6, "Return all Zombie cards from all graveyards to their owners' hands.");
  check('Infernal Caretaker: Zombies from both graveyards to their owners\' hands, the Elf stays', t6.P(0).deck.hand.some(c => c.instanceId === zm.instanceId) && t6.P(1).deck.hand.some(c => c.instanceId === zo.instanceId) && t6.P(1).deck.graveyard.some(c => c.instanceId === el.instanceId));
}

section('Modified creatures, Nature\'s Will, Gleeful Arsonist');
{
  const t = base(), plain = bear(t, 0, 'Plain'), cnt = bear(t, 0, 'Counter'); cnt.counters = { '+1/+1': 1 };
  run(t, 'Modified creatures you control gain trample until end of turn.');
  const has = (c, k) => (c.temporaryEffects || []).some(e => JSON.stringify(e).includes(k));
  check('modified creatures: the one with a counter gains the keyword, the plain one does not', has(cnt, 'trample') && !has(plain, 'trample'), JSON.stringify(cnt.temporaryEffects));
  const t2 = base(), a = bear(t2, 0, 'A'); const r = comp('This creature deals damage equal to its power to that player.', 'Gleeful Arsonist');
  check('Gleeful Arsonist compiles', r.supported && !r.unsupported?.length, JSON.stringify(r.unsupported));
  const r2 = comp('Tap all lands target player controls. Untap all lands you control.', "Nature's Will");
  check("Nature's Will compiles to tap-each plus untap-each", r2.supported && r2.effects.some(e => e.kind === 'tap-each') && r2.effects.some(e => e.kind === 'untap-each'));
}

done();
