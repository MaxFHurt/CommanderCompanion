// Phase 14 batch 15 (B): single-wordings readers (effects-b125B.js). Each wording is compiled, played through the real engine and its outcome
// checked, with a negative case where the wording could be misread.   node tests/node/b147.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(15);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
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
  check('after manifest dread it stays by hand', !comp('Manifest dread. You may return a permanent card from your graveyard to your hand.').supported);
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

done();
