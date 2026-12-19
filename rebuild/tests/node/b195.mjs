// Phase 14 batch 31 (agent B): wordings of src/engine/effects-b141B.js, each played through the real engine.   node tests/node/b195.mjs
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b114.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b114-def-${++uid}`;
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
const P = (t, i = 0) => t.P(i);
const bf = (t, i) => P(t, i).deck.battlefield;
const cr = (t, i, name, p, tt, text = '') => mk(t, i, 'battlefield', SC(name, 'Creature — Test', text, { p, t: tt }));

section('Freelance Muscle: greatest power and/or toughness among OTHER creatures you control');
{
  const w = "it gets +X/+X until end of turn, where X is the greatest power and/or toughness among other creatures you control.";
  check('reads', comp(w).supported);
  const t = base(); const me = cr(t, 0, 'Freelance Muscle', 5, 5);
  cr(t, 0, 'Wall', 0, 6); cr(t, 0, 'Tiny', 3, 1); cr(t, 1, 'Enemy', 9, 9);
  run(t, w, { sourceId: me.instanceId });
  check('+6/+6 (toughness 6 of the Wall; the 9/9 opponent creature and itself do not count)', effectivePower(me, t.game.cardDefinitions[me.definitionId], t.game) === 11, String(effectivePower(me, t.game.cardDefinitions[me.definitionId], t.game)));
  const t2 = base(); const me2 = cr(t2, 0, 'Freelance Muscle', 5, 5);
  run(t2, w, { sourceId: me2.instanceId });
  check('alone: no bonus', effectivePower(me2, t2.game.cardDefinitions[me2.definitionId], t2.game) === 5);
}

section('Generous Revival: the counter comes with it');
{
  const w = 'Return target creature card with mana value 3 or less from your graveyard to the battlefield with an additional +1/+1 counter on it.';
  check('reads', comp(w).supported);
  const t = base(); const c = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  run(t, w, { grave0: c.instanceId });
  const now = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('on the battlefield with a +1/+1 counter', !!now && now.counters?.['+1/+1'] === 1, JSON.stringify(now?.counters));
}

section('Culmination of Studies: counts the cards really exiled');
{
  const w = 'Exile the top X cards of your library. For each land card exiled this way, create a Treasure token. For each blue card exiled this way, draw a card. For each red card exiled this way, Culmination of Studies deals 1 damage to each opponent.';
  const r = comp(w, 'Culmination of Studies');
  check('reads', r.supported && r.effects.length === 1, JSON.stringify(r.unsupported));
  const t = base(); top(t, 0, [SC('Isle', 'Basic Land — Island'), SC('Peak', 'Basic Land — Mountain'), SC('Blue', 'Creature — Test', '', { colors: ['U'], p: 1, t: 1 }), SC('Red', 'Creature — Test', '', { colors: ['R'], p: 1, t: 1 }), SC('Red2', 'Sorcery', '', { colors: ['R'] }), SC('Deep', 'Creature — Test', '', { p: 1, t: 1 })]);
  const h0 = hand(t), l1 = P(t, 1).life, lib0 = P(t, 0).deck.remainingLibrary.length;
  applyEffects(t.game, P(t, 0).playerId, r.effects, { sourceId: null, X: 5 });
  const tre = bf(t, 0).filter(c => /Treasure/.test(t.game.cardDefinitions[c.definitionId]?.name || c.name || '')).length;
  check('5 exiled (and one drawn)', P(t, 0).deck.remainingLibrary.length === lib0 - 6, String(lib0 - P(t, 0).deck.remainingLibrary.length));
  check('two lands: two Treasures', tre === 2, String(tre));
  check('one blue card: draws one', hand(t) === h0 + 1, `${h0} -> ${hand(t)}`);
  check('two red cards: 2 damage to the opponent', P(t, 1).life === l1 - 2, `${l1} -> ${P(t, 1).life}`);
}

section("Nissa's Revelation: scry 5, reveal; creature draws power and gains toughness");
{
  const w = "Scry 5, then reveal the top card of your library. If it's a creature card, you draw cards equal to its power and you gain life equal to its toughness.";
  check('reads', comp(w).supported);
  const t = base(); top(t, 0, [SC('Ogre', 'Creature — Ogre', '', { p: 3, t: 2 })]);
  const h0 = hand(t), l0 = P(t, 0).life;
  run(t, w);
  check('creature on top: draws 3, gains 2', hand(t) === h0 + 3 && P(t, 0).life === l0 + 2, `${h0} -> ${hand(t)}, ${l0} -> ${P(t, 0).life}`);
  const t2 = base(); top(t2, 0, [SC('Rock', 'Sorcery')]);
  const h2 = hand(t2); run(t2, w);
  { // the scry is done first: bottoming the Ogre reveals the card under it
    const t3 = base(); top(t3, 0, [SC('Ogre', 'Creature — Ogre', '', { p: 3, t: 2 }), SC('Isle', 'Basic Land — Island')]);
    const ids = P(t3, 0).deck.remainingLibrary.slice(0, 5).map(c => c.instanceId), h3 = hand(t3);
    run(t3, w, { scry0: { top: ids.slice(1), bottom: [ids[0]] } });
    check('Ogre bottomed: a land is revealed, nothing drawn', hand(t3) === h3 && P(t3, 0).life === 40, `${h3} -> ${hand(t3)}`);
  }
  check('not a creature: nothing', hand(t2) === h2 && P(t2, 0).life === 40);
}

section('Hog-Monkey Rampage: counter only with power 4 or more, before the fight');
{
  const w = 'Choose target creature you control and target creature an opponent controls. Put a +1/+1 counter on the creature you control if it has power 4 or greater. Then those creatures fight each other.';
  check('reads', comp(w).supported);
  const t = base(); const a = cr(t, 0, 'Big', 4, 4), b = cr(t, 1, 'Foe', 1, 9);
  run(t, w, { target0: a.instanceId, target1: b.instanceId });
  check('power 4: counter', a.counters?.['+1/+1'] === 1, JSON.stringify(a.counters));
  check('and it fought with the +1 (5 damage)', (b.damageMarked || 0) === 5, String(b.damageMarked));
  const t2 = base(); const a2 = cr(t2, 0, 'Small', 3, 3), b2 = cr(t2, 1, 'Foe', 1, 9);
  run(t2, w, { target0: a2.instanceId, target1: b2.instanceId });
  check('power 3: no counter', !a2.counters?.['+1/+1']);
}

section('Scuttling Sentinel: counter, blue Crab, hexproof (until end of turn)');
{
  const w = 'Put a +1/+1 counter on another target creature you control. Until end of turn, that creature becomes a blue Crab in addition to its other types and gains hexproof.';
  const r = comp(w);
  check('reads', r.supported && r.requirements[0]?.notSource, JSON.stringify(r.unsupported));
  const t = base(); const a = cr(t, 0, 'Elf', 1, 1);
  run(t, w, { target0: a.instanceId });
  const d = t.game.cardDefinitions[a.definitionId];
  check('counter put on it', a.counters?.['+1/+1'] === 1);
  check('hexproof', hasKeyword(a, d, 'hexproof', t.game));
}

section('Prophesied End: draw only if it was not attacking');
{
  const w = "Destroy target creature. If it wasn't attacking, its controller draws a card.";
  check('reads', comp(w).supported);
  const t = base(); const v = cr(t, 1, 'Victim', 2, 2); const h1 = P(t, 1).deck.hand.length, h0 = hand(t);
  run(t, w, { target0: v.instanceId });
  check('not attacking: destroyed, its controller (not me) draws', P(t, 1).deck.hand.length === h1 + 1 && hand(t) === h0 && !bf(t, 1).some(c => c.instanceId === v.instanceId));
  const t2 = base(); const v2 = cr(t2, 1, 'Raider', 2, 2); const g1 = P(t2, 1).deck.hand.length;
  t2.game.combatState = { attackers: [{ instanceId: v2.instanceId, playerId: P(t2, 1).playerId, defenderId: P(t2, 0).playerId }], blocks: {} };
  run(t2, w, { target0: v2.instanceId });
  check('attacking: destroyed, no draw', P(t2, 1).deck.hand.length === g1 && !bf(t2, 1).some(c => c.instanceId === v2.instanceId));
}

section('Sporogenesis: a Saproling for each FUNGUS counter on the creature that died (not other counters)');
{
  const w = 'Create a 1/1 green Saproling creature token for each fungus counter on that creature.';
  check('reads', comp(w).supported);
  const t = base(); const d = mk(t, 0, 'graveyard', SC('Mushroom', 'Creature — Fungus', '', { p: 1, t: 1 })), src = mk(t, 0, 'battlefield', SC('Sporogenesis', 'Enchantment'));
  const n0 = bf(t, 0).length;
  run(t, w, { sourceId: src.instanceId, eventCard: d.instanceId, eventCounters: { fungus: 2, '+1/+1': 3 } });
  check('2 fungus counters: 2 Saprolings', bf(t, 0).length === n0 + 2, String(bf(t, 0).length - n0));
}

section("Patrician's Scorn: free only after another white spell this turn");
{
  const text = "If you've cast another white spell this turn, you may cast this spell without paying its mana cost.\nDestroy all enchantments.";
  const t = base(); const h = mk(t, 0, 'hand', SC("Patrician's Scorn", 'Sorcery', text, { colors: ['W'] })); t.game.cardDefinitions[h.definitionId].manaCost = '{3}{W}{W}';
  const modes = () => castModes(t.game, t.P(0), h, t.game.cardDefinitions[h.definitionId]).map(m => m.id);
  check('no spell cast yet: no free mode', !modes().includes('free-condition'), modes().join());
  t.P(0).counters.castThisTurn = [{ typeLine: 'Creature', colors: ['G'], manaValue: 2 }];
  check('only a green spell cast: still no free mode', !modes().includes('free-condition'));
  t.P(0).counters.castThisTurn.push({ typeLine: 'Instant', colors: ['W'], manaValue: 1 });
  check('a white spell cast: free mode', modes().includes('free-condition') && modes().includes('normal'), modes().join());
  const an = analyzeDefinitionSupport({ ...scryfallToDefinition(SC("Patrician's Scorn", 'Sorcery', text, { colors: ['W'] })), definitionId: `an-${++uid}` });
  check('the sentence is not left as an unread effect', !(an.gaps || []).some(g => /cast this spell/.test(JSON.stringify(g))), JSON.stringify(an.gaps));
}

section('Lithomantic Barrage: 5 damage instead if the target is white and/or blue');
{
  const w = 'Lithomantic Barrage deals 1 damage to target creature or planeswalker. It deals 5 damage instead if that target is white and/or blue.';
  check('reads', comp(w, 'Lithomantic Barrage').supported);
  for (const [colors, want, label] of [[['W'], 5, 'white'], [['U'], 5, 'blue'], [['W', 'U'], 5, 'white and blue'], [['R'], 1, 'red'], [[], 1, 'colourless']]) {
    const t = base(); const v = mk(t, 1, 'battlefield', SC('Target', 'Creature — Test', '', { p: 1, t: 9, colors })); 
    run(t, w, { target0: v.instanceId }, 'Lithomantic Barrage');
    check(`${label} target takes ${want}`, v.damageMarked === want, String(v.damageMarked));
  }
}

section('U.S.S. Stargazer: a tapped and attacking token, exiled at end of combat');
{
  const w = 'Create a tapped and attacking 4/3 colorless Spacecraft Illusion artifact creature token with flying. Exile that token at end of combat.';
  const r = comp(w); check('reads', r.supported && r.effects[0].tapped && r.effects[0].attacking && r.effects.some(e => e.kind === 'delay'), JSON.stringify(r.unsupported));
  check('a plural wording still stays by hand', !comp('Create two tapped and attacking 4/3 colorless Illusion creature tokens with flying.').supported);
}

section('Wanderwine Farewell: a token per permanent really returned, if you control a Merfolk');
{
  const w = "Return one or two target nonland permanents to their owners' hands. Then if you control a Merfolk, create a 1/1 white and blue Merfolk creature token for each permanent returned to its owner's hand this way.";
  const r = comp(w); check('reads', r.supported && r.requirements[0].min === 1 && r.requirements[0].max === 2, JSON.stringify(r.unsupported));
  const mer = t => bf(t, 0).filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Merfolk Token' || /Merfolk/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')).length;
  const t = base(); cr(t, 0, 'Merman', 1, 1).definitionId && 0;
  const m = bf(t, 0).find(c => c.name === 'Merman' || true); t.game.cardDefinitions[m.definitionId].typeLine = 'Creature — Merfolk';
  const a = cr(t, 1, 'A', 1, 1), b = cr(t, 1, 'B', 1, 1), n0 = bf(t, 0).length;
  run(t, w, { [r.requirements[0].bind]: [a.instanceId, b.instanceId] });
  check('Merfolk in play, two returned: two tokens', bf(t, 0).length === n0 + 2 && bf(t, 1).length === 0, `${bf(t, 0).length - n0} tokens`);
  const t2 = base(); const c = cr(t2, 1, 'C', 1, 1), n2 = bf(t2, 0).length;
  run(t2, w, { [r.requirements[0].bind]: [c.instanceId] });
  check('no Merfolk: nothing created', bf(t2, 0).length === n2);
  const t3 = base(); cr(t3, 0, 'Merman', 1, 1); const m3 = bf(t3, 0)[0]; t3.game.cardDefinitions[m3.definitionId].typeLine = 'Creature — Merfolk';
  run(t3, w, { [r.requirements[0].bind]: [m3.instanceId] });
  check('the only Merfolk is the one returned: no token', bf(t3, 0).length === 0, String(bf(t3, 0).length));
}

section("Devouring Tendrils: life only if the permanent I don't control dies this turn");
{
  const w = "Target creature you control deals damage equal to its power to target creature or planeswalker you don't control. When the permanent you don't control dies this turn, you gain 2 life.";
  const r = comp(w, 'Devouring Tendrils'); check('reads', r.supported, JSON.stringify(r.unsupported));
  for (const [tough, want] of [[2, 2], [9, 0]]) {
    const t = base(); const G = t.game;
    const mine = cr(t, 0, 'Champion', 3, 3), foe = cr(t, 1, 'Foe', 1, tough); const l0 = P(t, 0).life;
    applyEffects(G, P(t, 0).playerId, r.effects, { sourceId: null, target0: mine.instanceId, target1: foe.instanceId, onEvent: e => queueTriggers(G, e) });
    for (const row of (G.pendingTriggers || []).splice(0)) resolveTrigger(G, row, triggerBindings(G, row));
    check(`foe toughness ${tough}: ${want ? 'dies, gain 2' : 'survives, no life'}`, P(t, 0).life === l0 + want, `${l0} -> ${P(t, 0).life}`);
  }
}

section('Fractalize: base X+1 / X+1, green and blue Fractal only, until end of turn');
{
  const w = 'Until end of turn, target creature becomes a green and blue Fractal with base power and toughness each equal to X plus 1.';
  const r = comp(w, 'Fractalize'); check('reads', r.supported && r.requirements.some(q => q.kind === 'number'), JSON.stringify(r.unsupported));
  const t = base(); const v = cr(t, 1, 'Giant', 7, 7);
  applyEffects(t.game, P(t, 0).playerId, r.effects, { sourceId: null, X: 3, target0: v.instanceId });
  const d = definitionFor(t.game, v);
  check('now 4/4', effectivePower(v, d, t.game) === 4, String(effectivePower(v, d, t.game)));
  const te = (v.temporaryEffects || []).find(e => e.kind === 'animate');
  check('green and blue Fractal, other types replaced', te && te.colors?.join() === 'G,U' && te.subtypes?.join() === 'Fractal' && te.replaceSubtypes, JSON.stringify(te));
}

section("Starke of Rath: the destroyed permanent's controller gains control of Starke");
{
  const w = "Destroy target artifact or creature. That permanent's controller gains control of Starke of Rath.";
  const r = comp(w, 'Starke of Rath'); check('reads', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const st = cr(t, 0, 'Starke of Rath', 2, 2), v = cr(t, 1, 'Victim', 1, 1);
  run(t, w, { sourceId: st.instanceId, target0: v.instanceId }, 'Starke of Rath');
  check('victim destroyed, Starke now under the opponent', !bf(t, 1).some(c => c.instanceId === v.instanceId) && bf(t, 1).some(c => c.instanceId === st.instanceId) && !bf(t, 0).some(c => c.instanceId === st.instanceId), `${bf(t, 0).length}/${bf(t, 1).length}`);
}

done();
