// Batch 34 (agent A): Crumble, Support Mission, Skull Raid, Thought Distortion, Revelation of Power, Morgue Burst, ... Each wording is played through the real engine.   node tests/node/b203.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';


let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b203-def-${++uid}`;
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
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings }); return r; };
const bf = (t, i) => t.P(i).deck.battlefield;
const hand = (t, i = 0) => t.P(i).deck.hand;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const ex = (t, i = 0) => t.P(i).deck.exile || [];
const id0 = t => t.P(0).playerId, id1 = t => t.P(1).playerId;
const nameOf = (t, c) => t.game.cardDefinitions[c.definitionId]?.name;
const trig = (t, src, ev) => { t.game.pendingTriggers = []; queueTriggers(t.game, ev); const tr = (t.game.pendingTriggers || []).find(x => x.sourceId === src.instanceId); return tr ? { tr, b: triggerBindings(t.game, tr) } : null; };

section('Crumble: destroy an artifact, its controller gains life equal to its mana value');
{
  const txt = "Destroy target artifact. It can't be regenerated. That artifact's controller gains life equal to its mana value.";
  check('compiles', comp(txt).supported, JSON.stringify(comp(txt).unsupported));
  const t = base(); const a = mk(t, 1, 'battlefield', { ...SC('Rock', 'Artifact'), cmc: 4 });
  const l0 = t.P(0).life, l1 = t.P(1).life;
  run(t, txt, { target0: a.instanceId });
  check('the artifact is destroyed', !bf(t, 1).some(c => c.instanceId === a.instanceId) && gy(t, 1).some(c => c.instanceId === a.instanceId));
  check("its controller (the opponent) gains 4, the caster does not", t.P(1).life === l1 + 4 && t.P(0).life === l0, `${l0}/${l1} -> ${t.P(0).life}/${t.P(1).life}`);
  const t2 = base(); const mine = mk(t2, 0, 'battlefield', { ...SC('Mine', 'Artifact'), cmc: 2 }); const l2 = t2.P(0).life;
  run(t2, txt, { target0: mine.instanceId });
  check('destroying my own artifact: I gain 2', t2.P(0).life === l2 + 2, `${l2} -> ${t2.P(0).life}`);
}

section('Support Mission: the fifth quest counter puts two +1/+1 counters instead of one');
{
  const t = base();
  const sm = mk(t, 0, 'battlefield', SC('Support Mission', 'Enchantment', 'Whenever a creature you control enters, put a quest counter on this enchantment. Put a +1/+1 counter on that creature. If this enchantment has five or more quest counters on it, instead put two +1/+1 counters on that creature.'));
  const c = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const ev = { type: 'enters-battlefield', sourceId: c.instanceId, controllerId: id0(t), typeLine: 'Creature — Bear' };
  const got = trig(t, sm, ev);
  check('a creature entering triggers it', !!got);
  const r = comp('Put a quest counter on this enchantment. Put a +1/+1 counter on that creature. If this enchantment has five or more quest counters on it, instead put two +1/+1 counters on that creature.');
  const go = () => applyEffects(t.game, id0(t), r.effects, { sourceId: sm.instanceId, ...got.b });
  const counters = () => Number(c.counters?.['+1/+1'] || 0);
  for (let i = 1; i <= 4; i++) go();
  check('four resolutions: 4 quest counters, 4 +1/+1', sm.counters.quest === 4 && counters() === 4, `${sm.counters.quest} / ${counters()}`);
  go();
  check('fifth: 5 quest counters, +2 (6 total)', sm.counters.quest === 5 && counters() === 6, `${sm.counters.quest} / ${counters()}`);
  go();
  check('sixth: still two', counters() === 8, String(counters()));
}

section('Skull Raid: draw for each card the opponent could not discard');
{
  const txt = 'Target opponent discards two cards. If fewer than two cards were discarded this way, you draw cards equal to the difference.';
  check('compiles', comp(txt).supported);
  for (const [n, drawn] of [[3, 0], [1, 1], [0, 2]]) {
    const t = base(); t.P(1).deck.hand.splice(0);
    const cards = Array.from({ length: n }, (_, i) => mk(t, 1, 'hand', SC('C' + i, 'Sorcery')));
    const h0 = hand(t, 0).length;
    run(t, txt, { player0: id1(t), discardCards1: cards.slice(0, 2).map(c => c.instanceId) });
    check(`opponent holds ${n}: I draw ${drawn}`, hand(t, 0).length === h0 + drawn && hand(t, 1).length === Math.max(0, n - 2), `${h0} -> ${hand(t, 0).length}, opp ${hand(t, 1).length}`);
  }
}

section('Thought Distortion: exile noncreature, nonland cards from that player\'s hand and graveyard');
{
  const txt = "This spell can't be countered. Target opponent reveals their hand. Exile all noncreature, nonland cards from that player's hand and graveyard.";
  check('compiles', comp(txt).supported);
  const t = base(); t.P(1).deck.hand.splice(0);
  const h = [['Bear', 'Creature — Bear'], ['Forest', 'Basic Land — Forest'], ['Bolt', 'Instant'], ['Relic', 'Artifact'], ['ArtCreature', 'Artifact Creature — Golem']].map(([n, ty]) => mk(t, 1, 'hand', SC(n, ty)));
  const g = [mk(t, 1, 'graveyard', SC('Spell', 'Sorcery')), mk(t, 1, 'graveyard', SC('Dead', 'Creature — Elf'))];
  const mine = mk(t, 0, 'hand', SC('Mine', 'Instant'));
  run(t, txt, { player0: id1(t) });
  const names = c => c.map(x => nameOf(t, x)).sort().join(',');
  check('hand keeps creature and land cards only', names(hand(t, 1)) === 'ArtCreature,Bear,Forest', names(hand(t, 1)));
  check('graveyard keeps the creature card only', names(gy(t, 1)) === 'Dead', names(gy(t, 1)));
  check('the other nonland cards are exiled', names(ex(t, 1)) === 'Bolt,Relic,Spell', names(ex(t, 1)));
  check("my own hand is untouched", hand(t, 0).some(c => c.instanceId === mine.instanceId));
}

section('Revelation of Power: flying and lifelink only if the creature has a counter');
{
  const txt = 'Target creature gets +2/+2 until end of turn. If it has a counter on it, it also gains flying and lifelink until end of turn.';
  check('compiles', comp(txt).supported);
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Plain', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('Marked', 'Creature — Bear', '', { p: 2, t: 2 }));
  b.counters = { '+1/+1': 1 };
  run(t, txt, { target0: a.instanceId });
  run(t, txt, { target0: b.instanceId });
  const d = c => t.game.cardDefinitions[c.definitionId];
  check('no counter: +2 power only, no flying', effectivePower(a, d(a), t.game) === 4 && !hasKeyword(a, d(a), 'flying', t.game) && !hasKeyword(a, d(a), 'lifelink', t.game));
  check('with a counter: +2 power, flying and lifelink', effectivePower(b, d(b), t.game) === 5 && hasKeyword(b, d(b), 'flying', t.game) && hasKeyword(b, d(b), 'lifelink', t.game), String(effectivePower(b, d(b), t.game)));
}

section('Morgue Burst: damage equal to the power of the returned card');
{
  const txt = 'Return target creature card from your graveyard to your hand. Morgue Burst deals damage to any target equal to the power of the card returned this way.';
  check('compiles', comp(txt, 'Morgue Burst').supported);
  const t = base(); const big = mk(t, 0, 'graveyard', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 }));
  const l1 = t.P(1).life;
  run(t, txt, { grave0: big.instanceId, target0: id1(t) }, 'Morgue Burst');
  check('the card is in my hand', hand(t, 0).some(c => c.instanceId === big.instanceId));
  check('the opponent takes 5', t.P(1).life === l1 - 5, `${l1} -> ${t.P(1).life}`);
}

done();
