// Phase 14 batch 21 (agent C): popular by-hand cards (effects-b131C.js). Each wording is played through the real engine.   node tests/node/b166.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { definitionFor } from '../../src/engine/effects.js';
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
const hand = t => t.P(0).deck.hand.length;
import { tallyB114 } from '../../src/engine/effects-b114.js';
import { triggerBindings } from '../../src/game/ops.js';
const names = (t, i) => t.P(i).deck.battlefield.map(c => t.game.cardDefinitions[c.definitionId]?.name);
const count = (t, i, n) => names(t, i).filter(x => x === n).length;
const ART = n => SC(n, 'Artifact');

section('Tinybones: each opponent with no cards in hand loses 10 life');
{
  const txt = 'Each opponent with no cards in hand loses 10 life.';
  const r = comp(txt); check('compiles', r.supported && !r.requirements.length, JSON.stringify(r));
  const t = base(); const l0 = t.P(1).life; check('hand is empty', t.P(1).deck.hand.length === 0); run(t, txt);
  check('empty hand: loses 10', t.P(1).life === l0 - 10, `${l0} -> ${t.P(1).life}`);
  const t2 = base(); t2.give(1, 'Forest', 'hand'); const l2 = t2.P(1).life; check('opponent has cards', t2.P(1).deck.hand.length > 0); run(t2, txt);
  check('cards in hand: loses nothing', t2.P(1).life === l2);
  const t3 = base(); const l3 = t3.P(0).life; run(t3, txt);
  check('the controller is not an opponent', t3.P(0).life === l3);
}
section('Tinybones: "if an opponent discarded a card this turn"');
{
  const txt = "If an opponent discarded a card this turn, you draw a card and you lose 1 life.";
  const r = comp(txt); check('compiles', r.supported, JSON.stringify(r));
  const t = base(); const h0 = hand(t), l0 = t.P(0).life; run(t, txt);
  check('nobody discarded: nothing', hand(t) === h0 && t.P(0).life === l0);
  tallyB114(t.game, { type: 'discard', playerId: t.P(0).playerId }); run(t, txt);
  check('only I discarded: nothing', hand(t) === h0 && t.P(0).life === l0);
  tallyB114(t.game, { type: 'discard', playerId: t.P(1).playerId }); run(t, txt);
  check('an opponent discarded: draw and lose 1', hand(t) === h0 + 1 && t.P(0).life === l0 - 1, `${h0} -> ${hand(t)}, ${l0} -> ${t.P(0).life}`);
}

section('Jaws of Defeat: life loss equal to the difference between power and toughness');
{
  const txt = "Target opponent loses life equal to the difference between that creature's power and its toughness.";
  const r = comp(txt); check('compiles with a target opponent', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r));
  for (const [p, tt, lose] of [[5, 2, 3], [1, 4, 3], [2, 2, 0]]) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Guest', 'Creature — Bear', '', { p, t: tt })); const l0 = t.P(1).life;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: c.instanceId, player0: t.P(1).playerId });
    check(`${p}/${tt}: opponent loses ${lose}`, t.P(1).life === l0 - lose && t.P(0).life === 40 - 0 + (t.P(0).life - 40), `${l0} -> ${t.P(1).life}`);
  }
  const t = base(); const c = mk(t, 0, 'battlefield', SC('Guest', 'Creature — Bear', '', { p: 4, t: 1 })); c.counters = { '+1/+1': 1 }; const l0 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: c.instanceId, player0: t.P(1).playerId });
  check('counters count: 5/2 loses 3', t.P(1).life === l0 - 3, `${l0} -> ${t.P(1).life}`);
}

section('Phyrexian Rebirth: destroy all creatures, then an X/X token');
{
  const txt = 'Destroy all creatures, then create an X/X colorless Phyrexian Horror artifact creature token, where X is the number of creatures destroyed this way.';
  const r = comp(txt, 'Phyrexian Rebirth'); check('compiles', r.supported && !r.requirements.length, JSON.stringify(r));
  const t = base();
  mk(t, 0, 'battlefield', SC('A', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 0, 'battlefield', SC('B', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 1, 'battlefield', SC('C', 'Creature — Bear', '', { p: 2, t: 2 }));
  mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  run(t, txt, {}, 'Phyrexian Rebirth');
  const h = t.P(0).deck.battlefield.find(c => t.game.cardDefinitions[c.definitionId]?.name === 'Horror');
  check('all three creatures died, one Horror', count(t, 0, 'A') + count(t, 0, 'B') + count(t, 1, 'C') === 0 && !!h);
  const hd = h && t.game.cardDefinitions[h.definitionId];
  check('the Horror is 3/3 and an artifact', hd && String(hd.power) === '3' && String(hd.toughness) === '3' && /Artifact/.test(hd.typeLine), JSON.stringify(hd && [hd.power, hd.toughness, hd.typeLine]));
  check('non-creatures stay', count(t, 1, 'Rock') === 1);
  const t2 = base(); run(t2, txt, {}, 'Phyrexian Rebirth');
  check("no creatures: a 0/0 Horror", count(t2, 0, "Horror") === 1);
}

section('Canoptek Scarab Swarm: tokens for artifact and land cards exiled from a graveyard');
{
  const txt = "Exile target player's graveyard. For each artifact or land card exiled this way, create a 1/1 colorless Insect artifact creature token with flying.";
  const r = comp(txt, 'Canoptek Scarab Swarm'); check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base();
  for (const s of [ART('Relic'), SC('Forest', 'Basic Land — Forest'), SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }), SC('Bolt', 'Instant'), SC('Wasteland', 'Land'), SC('Golem', 'Artifact Creature — Golem', '', { p: 1, t: 1 })]) { const c = mk(t, 1, 'graveyard', s); }
  const g0 = t.P(1).deck.graveyard.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId });
  const bugs = t.P(0).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Insect');
  check(`graveyard of ${g0} exiled`, t.P(1).deck.graveyard.length === 0, String(t.P(1).deck.graveyard.length));
  check('four Insects (Relic, Forest, Wasteland, Golem)', bugs.length === 4, String(bugs.length));
  check('Insects fly', bugs.every(c => /flying/i.test((t.game.cardDefinitions[c.definitionId]?.keywords || []).join(' ') + (c.keywords || []).join(' '))), JSON.stringify(bugs[0]));
}

section('Scavenged Brawler: four +1/+1 counters and four keyword counters');
{
  const txt = 'Choose target creature. Put four +1/+1 counters, a flying counter, a vigilance counter, a trample counter, and a lifelink counter on that creature.';
  const r = comp(txt, 'Scavenged Brawler'); check('compiles with one target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId });
  check('counters', v.counters['+1/+1'] === 4 && v.counters.flying === 1 && v.counters.vigilance === 1 && v.counters.trample === 1 && v.counters.lifelink === 1, JSON.stringify(v.counters));
  check('it now has flying and lifelink', hasKeyword(v, t.game.cardDefinitions[v.definitionId], 'flying', t.game) && hasKeyword(v, t.game.cardDefinitions[v.definitionId], 'lifelink', t.game));
  const r2 = comp('Put four +1/+1 counters, a flying counter, and a vigilance counter on target creature.');
  check('a list on "target creature" is not read here', !r2.effects.some(e => e.kind === 'counter' && e.counter === 'flying') || r2.effects.every(e => e.kind !== 'counter' || e.bind === 'target0'), JSON.stringify(r2.effects));
}

section('Clown Car: roll X six-sided dice');
{
  const txt = 'Roll X six-sided dice. For each odd result, create a 1/1 white Clown Robot artifact creature token. For each even result, put a +1/+1 counter on this Vehicle.';
  const r = comp(txt, 'Clown Car'); check('compiles', r.supported, JSON.stringify(r));
  const t = base(); const car = mk(t, 0, 'battlefield', SC('Clown Car', 'Artifact — Vehicle'));
  const rolls = []; const orig = Math.random; let k = 0; const seq = [0.0, 0.2, 0.4, 0.6, 0.8, 0.99]; Math.random = () => { const v = seq[k++ % seq.length]; return v; };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: car.instanceId, X: 6 });
  Math.random = orig;
  const odd = count(t, 0, 'Robot'), even = Number(car.counters?.['+1/+1'] || 0);
  check('six dice: 1,2,3,4,5,6 = three tokens and three counters', odd === 3 && even === 3, `${odd} tokens, ${even} counters`);
  const t2 = base(); const car2 = mk(t2, 0, 'battlefield', SC('Clown Car', 'Artifact — Vehicle'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: car2.instanceId, X: 0 });
  check('X = 0: nothing', count(t2, 0, 'Robot') === 0 && !car2.counters?.['+1/+1']);
}

section('Clown Car: cast with X in the real game, then its enter trigger');
{
  const castX = (def, x) => {
    const t = newGame(['simic', 'simic']); t.keepAll();
    for (let i = 0; i < 8; i++) { const l = t.give(0, 'Forest', 'battlefield'); l.enteredTurn = 0; }
    const c = t.give(0, 'Forest', 'hand'), nid = `b166-cast-${++uid}`;
    t.game.cardDefinitions[nid] = { ...t.game.cardDefinitions[c.definitionId], definitionId: nid, manaCost: '{X}', cmc: 0, manaValue: 0, types: ['Artifact'], ...def }; c.definitionId = nid;
    t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
    for (let g = 0; g < 30; g++) { let d = t.decision(); if (!d) { t.passAll(); d = t.decision(); if (!d) break; } t.ctl.dispatch({ type: 'answer', key: d.key, value: d.kind === 'number' ? x : d.kind === 'confirm' ? true : (d.options || []).filter(o => !o.disabled)[0]?.id }, { playerId: d.playerId, isHost: false }); }
    t.passAll();
    return { t, c };
  };
  const txt = 'When this Vehicle enters, roll X six-sided dice. For each odd result, create a 1/1 white Clown Robot artifact creature token. For each even result, put a +1/+1 counter on this Vehicle.';
  for (const x of [4, 0]) {
    const { t, c } = castX({ name: 'Clown Car', typeLine: 'Artifact — Vehicle', oracleText: txt }, x);
    const car = t.P(0).deck.battlefield.find(y => y.instanceId === c.instanceId), robots = t.P(0).deck.battlefield.filter(y => y.token && /Clown Robot/.test(t.game.cardDefinitions[y.definitionId]?.typeLine || '')).length;
    check(`cast with X = ${x}: the Vehicle is in play and ${x} dice split into tokens and counters`, !!car && robots + Number(car.counters?.['+1/+1'] || 0) === x, `${robots} tokens, ${car?.counters?.['+1/+1'] || 0} counters`);
  }
}

section('Jaws of Defeat in play: the creature that entered is "that creature"');
{
  const t = base();
  const jaws = mk(t, 0, 'battlefield', SC('Jaws of Defeat', 'Enchantment', 'Whenever a creature you control enters, target opponent loses life equal to the difference between that creature\'s power and its toughness.'));
  const g = mk(t, 0, 'battlefield', SC('Guest', 'Creature — Bear', '', { p: 6, t: 1 }));
  const trig = collectTriggers(t.game, { type: 'enters-battlefield', sourceId: g.instanceId, definitionId: g.definitionId, controllerId: t.P(0).playerId, typeLine: 'Creature — Bear' });
  check('the trigger is collected for my creature', trig.some(x => x.sourceId === jaws.instanceId), JSON.stringify(trig.map(x => x.sourceId)));
  const other = collectTriggers(t.game, { type: 'enters-battlefield', sourceId: g.instanceId, definitionId: g.definitionId, controllerId: t.P(1).playerId, typeLine: 'Creature — Bear' });
  check('not for an opponent\'s creature', !other.some(x => x.sourceId === jaws.instanceId));
  const b = trig[0] && triggerBindings(t.game, trig.find(x => x.sourceId === jaws.instanceId));
  check('eventCard is the entering creature', b && b.eventCard === g.instanceId, JSON.stringify(b));
}

section('Nogi, Draco-Zealot: with three Dragons, becomes a 5/5 Dragon with flying until end of turn');
{
  const txt = 'If you control three or more Dragons, until end of turn, Nogi becomes a Dragon with base power and toughness 5/5 and gains flying.';
  const r = comp(txt, 'Nogi, Draco-Zealot'); check('compiles', r.supported, JSON.stringify(r));
  for (const dragons of [3, 2]) {
    const t = base(); const nogi = mk(t, 0, 'battlefield', SC('Nogi, Draco-Zealot', 'Legendary Creature — Kobold Shaman', '', { p: 1, t: 2 }));
    for (let i = 0; i < dragons; i++) mk(t, 0, 'battlefield', SC('Drake' + i, 'Creature — Dragon', '', { p: 4, t: 4 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: nogi.instanceId });
    const d = definitionFor(t.game, nogi);
    if (dragons >= 3) check('three Dragons: 5/5 flying Dragon (no longer a Kobold Shaman)', effectivePower(nogi, d, t.game) === 5 && hasKeyword(nogi, d, 'flying', t.game) && /Dragon/.test(d.typeLine) && !/Kobold/.test(d.typeLine), `${effectivePower(nogi, d, t.game)} ${d.typeLine}`);
    else check('two Dragons: nothing happens', effectivePower(nogi, d, t.game) === 1 && !hasKeyword(nogi, d, 'flying', t.game) && /Kobold/.test(d.typeLine), `${effectivePower(nogi, d, t.game)} ${d.typeLine}`);
  }
}

section("Liliana's Contract: four Demons with different names wins the game");
{
  const txt = 'If you control four or more Demons with different names, you win the game.';
  const r = comp(txt, "Liliana's Contract"); check('compiles', r.supported, JSON.stringify(r));
  const names4 = ['Alpha', 'Beta', 'Gamma', 'Delta'];
  const build = list => { const t = base(); for (const n of list) mk(t, 0, 'battlefield', SC(n, 'Creature — Demon', '', { p: 1, t: 1 })); return t; };
  const won = t => { applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); return !!t.P(1).counters?.lostGame; };
  const tw = build(names4); check('four different names: wins', won(tw), '');
  const tn = build(['Alpha', 'Alpha', 'Beta', 'Gamma']); check('two share a name: no win', !won(tn));
  const tm = build(names4.slice(0, 3)); mk(tm, 0, 'battlefield', SC('Delta', 'Creature — Devil', '', { p: 1, t: 1 })); check('a Devil is not a Demon: no win', !won(tm));
  const to = build(names4.slice(0, 3)); mk(to, 1, 'battlefield', SC('Delta', 'Creature — Demon', '', { p: 1, t: 1 })); check("an opponent's Demon does not count", !won(to));
  const rr = comp('If you control four or more Demons with different names, draw a card.'); check('its condition is flagged as an intervening if', rr.effects[0]?.iv === true, JSON.stringify(rr.effects[0]));
}

section('Molten Psyche: metalcraft damage equal to the cards that player has drawn');
{
  const txt = 'Metalcraft — If you control three or more artifacts, Molten Psyche deals damage to each opponent equal to the number of cards that player has drawn this turn.';
  const r = comp(txt, 'Molten Psyche'); check('compiles', r.supported, JSON.stringify(r));
  const t = base(); t.P(1).counters.cardsDrawnThisTurn = 7; for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', ART('Rock' + i));
  const l0 = t.P(1).life; run(t, txt, {}, 'Molten Psyche');
  check('three artifacts: 7 damage', t.P(1).life === l0 - 7, `${l0} -> ${t.P(1).life}`);
  const t2 = base(); t2.P(1).counters.cardsDrawnThisTurn = 7; for (let i = 0; i < 2; i++) mk(t2, 0, 'battlefield', ART('Rock' + i));
  const l2 = t2.P(1).life; run(t2, txt, {}, 'Molten Psyche');
  check('two artifacts: nothing', t2.P(1).life === l2);
  const r2 = comp(txt, 'Other Card'); check('another card name stays by hand', !r2.supported);
}
done();
