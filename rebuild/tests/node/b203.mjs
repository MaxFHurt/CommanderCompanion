// Batch 34 (agent A): Crumble, Support Mission, Skull Raid, Thought Distortion, Revelation of Power, Morgue Burst, ... Each wording is played through the real engine.   node tests/node/b203.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { readFileSync } from 'node:fs';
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
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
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

section('Banewasp Affliction: the controller of the creature that died loses life equal to its toughness');
{
  const t = base();
  const bear = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 4 }));
  const aura = mk(t, 0, 'battlefield', SC('Banewasp Affliction', 'Enchantment — Aura', 'Enchant creature\nWhen enchanted creature dies, that creature\'s controller loses life equal to its toughness.'));
  aura.attachedTo = bear.instanceId;
  check('compiles', comp("that creature's controller loses life equal to its toughness.").supported);
  const l1 = t.P(1).life, l0 = t.P(0).life;
  t.game.pendingTriggers = [];
  moveCard(t.game, bear.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  const tr = (t.game.pendingTriggers || []).find(x => x.sourceId === aura.instanceId);
  check('the Aura triggers when the enchanted creature dies', !!tr);
  const b = triggerBindings(t.game, tr);
  applyEffects(t.game, id0(t), comp("that creature's controller loses life equal to its toughness.").effects, { sourceId: aura.instanceId, ...b });
  check("the creature's controller (the opponent) loses 4, not the Aura's controller", t.P(1).life === l1 - 4 && t.P(0).life === l0, `${l1}/${l0} -> ${t.P(1).life}/${t.P(0).life}`);
}

section('Ravenous Necrotitan: sacrifice a creature unless an opponent has three or more poison counters');
{
  const txt = 'Sacrifice a creature unless an opponent has three or more poison counters.';
  check('compiles', comp(txt).supported);
  for (const [poison, sacrificed] of [[0, true], [2, true], [3, false], [5, false]]) {
    const t = base(); const a = mk(t, 0, 'battlefield', SC('Fodder', 'Creature — Bear', '', { p: 1, t: 1 }));
    t.P(1).poison = poison;
    run(t, txt, { cards0: [a.instanceId] });
    check(`opponent poison ${poison}: ${sacrificed ? 'sacrificed' : 'kept'}`, bf(t, 0).some(c => c.instanceId === a.instanceId) === !sacrificed);
  }
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Fodder', 'Creature — Bear', '', { p: 1, t: 1 })); t.P(0).poison = 9;
  run(t, txt, { cards0: [a.instanceId] });
  check('my own poison does not count', !bf(t, 0).some(c => c.instanceId === a.instanceId));
}

section('Arms Race: the artifact put onto the battlefield gains haste, then is sacrificed at the next end step');
{
  const txt = 'You may put an artifact card from your hand onto the battlefield. That artifact gains haste. Sacrifice it at the beginning of the next end step.';
  check('compiles', comp(txt).supported);
  const t = base(); const golem = mk(t, 0, 'hand', SC('Golem', 'Artifact Creature — Golem', '', { p: 3, t: 3 }));
  run(t, txt, { handCard0: golem.instanceId });
  const g = bf(t, 0).find(c => c.instanceId === golem.instanceId);
  check('the artifact is on the battlefield', !!g);
  check('and has haste', !!g && hasKeyword(g, t.game.cardDefinitions[g.definitionId], 'haste', t.game));
  check('a sacrifice is waiting for the end step', (t.game.delayedTriggers || []).some(d => d.effects.some(e => e.kind === 'sacrifice-ids' && (e.ids || []).includes(golem.instanceId))));
  const t2 = base(); const h2 = hand(t2).length;
  run(t2, txt, {});
  check('choosing nothing does nothing', bf(t2, 0).length === bf(base(), 0).length && hand(t2).length === h2);
}

section('Bone Dancer: take the top creature card of the defending player\'s graveyard; then no combat damage');
{
  const txt = "you may put the top creature card of defending player's graveyard onto the battlefield under your control. If you do, this creature assigns no combat damage this turn.";
  check('compiles', comp(txt).supported);
  const t = base(); const dancer = mk(t, 0, 'battlefield', SC('Bone Dancer', 'Creature — Zombie', "Whenever this creature attacks and isn't blocked, " + txt, { p: 2, t: 2 }));
  const old = mk(t, 1, 'graveyard', SC('Old Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  const spell = mk(t, 1, 'graveyard', SC('Bolt', 'Instant'));
  const fresh = mk(t, 1, 'graveyard', SC('Fresh Ogre', 'Creature — Ogre', '', { p: 3, t: 3 }));
  const spell2 = mk(t, 1, 'graveyard', SC('Bolt 2', 'Instant'));
  const got = trig(t, dancer, { type: 'unblocked', sourceId: dancer.instanceId, controllerId: id0(t), defenderId: id1(t) });
  check("it triggers when unblocked and the defending player is the opponent", !!got && got.b.defendingPlayer === id1(t), JSON.stringify(got?.b?.defendingPlayer));
  applyEffects(t.game, id0(t), comp(txt).effects, { sourceId: dancer.instanceId, ...got.b, mayDo0: true });
  check('the TOP creature card (the most recent) comes back under my control', bf(t, 0).some(c => c.instanceId === fresh.instanceId) && gy(t, 1).some(c => c.instanceId === old.instanceId));
  check('Bone Dancer assigns no combat damage', (dancer.temporaryEffects || []).some(e => e.kind === 'no-combat-damage'));
  const t2 = base(); const d2 = mk(t2, 0, 'battlefield', SC('Bone Dancer', 'Creature — Zombie', '', { p: 2, t: 2 })); mk(t2, 1, 'graveyard', SC('Old Elf', 'Creature — Elf', '', { p: 1, t: 1 }));
  applyEffects(t2.game, id0(t2), comp(txt).effects, { sourceId: d2.instanceId, defendingPlayer: id1(t2), mayDo0: false });
  check('declined: nothing returns and damage is still dealt', gy(t2, 1).length === 1 && !(d2.temporaryEffects || []).some(e => e.kind === 'no-combat-damage'));
  const t3 = base(); const d3 = mk(t3, 0, 'battlefield', SC('Bone Dancer', 'Creature — Zombie', '', { p: 2, t: 2 })); mk(t3, 1, 'graveyard', SC('Bolt', 'Instant'));
  applyEffects(t3.game, id0(t3), comp(txt).effects, { sourceId: d3.instanceId, defendingPlayer: id1(t3), mayDo0: true });
  check('no creature card there: nothing happens, damage is still dealt ("if you do")', !(d3.temporaryEffects || []).some(e => e.kind === 'no-combat-damage'));
}

section('Ego Erasure: creatures target player controls get -2/-0 and lose all creature types');
{
  const txt = 'Creatures target player controls get -2/-0 and lose all creature types until end of turn.';
  check('compiles', comp(txt).supported);
  check('compiles under the Changeling line too', comp('Changeling\n' + txt, 'Ego Erasure').supported);
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Elf', 'Creature — Elf Warrior', '', { p: 3, t: 3 })), b = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf Warrior', '', { p: 3, t: 3 }));
  run(t, txt, { player0: id1(t) });
  const d = c => t.game.cardDefinitions[c.definitionId];
  check("the target player's creature gets -2/-0", effectivePower(a, d(a), t.game) === 1);
  check('and has no creature types left (Creature stays)', (a.temporaryEffects || []).some(e => e.kind === 'animate' && e.replaceSubtypes && !(e.subtypes || []).length));
  check('my own creature is untouched', effectivePower(b, d(b), t.game) === 3 && !(b.temporaryEffects || []).length);
}

section('Restore the Peace: return each creature that dealt damage this turn to its owner\'s hand');
{
  const txt = "Return each creature that dealt damage this turn to its owner's hand.";
  check('compiles', comp(txt).supported);
  const t = base();
  const a = mk(t, 0, 'battlefield', SC('Hitter', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 4 })), c = mk(t, 1, 'battlefield', SC('Bystander', 'Creature — Bear', '', { p: 2, t: 2 })), d = mk(t, 0, 'battlefield', SC('Pinger', 'Creature — Bear', '', { p: 1, t: 1 }));
  queueTriggers(t.game, { type: 'combat-damage-creature', sourceId: a.instanceId, targetId: b.instanceId, controllerId: id0(t), amount: 2 });
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: d.instanceId, playerId: id1(t), controllerId: id0(t), amount: 1 });
  queueTriggers(t.game, { type: 'damage-permanent', sourceId: c.instanceId, targetId: a.instanceId, controllerId: id1(t), amount: 0 });
  run(t, txt, {});
  const inHand = (i, x) => hand(t, i).some(h => h.instanceId === x.instanceId);
  check('the creature that hit a creature returns (to its owner)', inHand(0, a) && !bf(t, 0).includes(a));
  check('the creature that hit a player returns', inHand(0, d));
  check('a creature that was only damaged stays', bf(t, 1).some(x => x.instanceId === b.instanceId));
  check('a creature that dealt 0 damage stays', bf(t, 1).some(x => x.instanceId === c.instanceId));
  const t2 = base(); const e = mk(t2, 0, 'battlefield', SC('Old', 'Creature — Bear', '', { p: 2, t: 2 }));
  t2.game.b144Dealt = { turn: t2.game.turnNumber - 1, ids: [e.instanceId] };
  run(t2, txt, {});
  check('damage dealt on an earlier turn does not count', bf(t2, 0).some(x => x.instanceId === e.instanceId));
}

section('Petals of Insight: bottom the three cards and get the spell back, or draw them');
{
  const txt = 'Look at the top three cards of your library. You may put those cards on the bottom of your library in any order. If you do, return this spell to its owner\'s hand. Otherwise, draw three cards.';
  check('compiles', comp(txt).supported);
  const src = 'spell-src';
  for (const yes of [true, false]) {
    const t = base(); top(t, 0, [SC('A', 'Instant'), SC('B', 'Sorcery'), SC('C', 'Artifact'), SC('D', 'Land')]);
    const lib = t.P(0).deck.remainingLibrary, h0 = hand(t).length, n0 = lib.length, a = lib[0].instanceId;
    t.game.resolvingSpellId = src; t.game.spellToHand = null;
    run(t, txt, { sourceId: src, mayDo0: yes });
    if (yes) check('yes: the top three go to the bottom, nothing drawn, spell returns to hand', lib.length === n0 && lib[lib.length - 3].instanceId === a && hand(t).length === h0 && t.game.spellToHand === src, `${lib[0] && lib[0].instanceId} ${t.game.spellToHand}`);
    else check('no: draws three, the spell is not returned', hand(t).length === h0 + 3 && t.game.spellToHand !== src);
  }
}

section('Hazezon Tamar: X Sand Warriors at the beginning of your next upkeep, X = lands then');
{
  const txt = 'Create X 1/1 Sand Warrior creature tokens that are red, green, and white at the beginning of your next upkeep, where X is the number of lands you control at that time.';
  const r = comp(txt); check('compiles, no X question', r.supported && !(r.requirements || []).length, JSON.stringify(r.requirements));
  const t = base(); const haz = mk(t, 0, 'battlefield', SC('Hazezon Tamar', 'Legendary Creature — Human Warrior', '', { p: 2, t: 4 }));
  for (let i = 0; i < 2; i++) mk(t, 0, 'battlefield', SC('Plains' + i, 'Basic Land — Plains'));
  run(t, txt, { sourceId: haz.instanceId });
  check('nothing is created yet', !bf(t, 0).some(c => /Sand Warrior/.test(c.definitionId && t.game.cardDefinitions[c.definitionId]?.typeLine || '')));
  const d = (t.game.delayedTriggers || [])[0];
  check('a delayed trigger waits for my upkeep', !!d && d.when.event === 'upkeep' && d.when.whose === 'owner');
  for (let i = 2; i < 5; i++) mk(t, 0, 'battlefield', SC('Plains' + i, 'Basic Land — Plains'));   // lands arrive before the upkeep
  applyEffects(t.game, id0(t), d.effects, { sourceId: haz.instanceId });
  const toks = bf(t, 0).filter(c => c.token && /Sand Warrior/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || ''));
  check('five lands at that time: five 1/1 Sand Warriors named Sand Warrior', toks.length === 5 && toks.every(c => t.game.cardDefinitions[c.definitionId]?.name === 'Sand Warrior'), String(toks.length));
}

section('Holistic Wisdom: return the card only if it shares a card type with the card exiled as a cost');
{
  const txt = 'Return target card from your graveyard to your hand if it shares a card type with the card exiled as a cost.';
  check('compiles', comp(txt).supported);
  check('the activation remembers the type line of the card it exiled from the hand', /costExiledTypeLine/.test(readFileSync('src/game/ops.js', 'utf8')));
  for (const [exiled, back, name] of [['Artifact Creature — Golem', 'Creature — Elf', true], ['Instant', 'Sorcery', false], ['Land', 'Basic Land — Forest', true], ['Kindred Instant — Elf', 'Creature — Elf', false]]) {
    const t = base(); const g = mk(t, 0, 'graveyard', SC('Target', back));
    run(t, txt, { grave0: g.instanceId, costExiledTypeLine: exiled });
    check(`exiled ${exiled}, target ${back}: ${name ? 'returns' : 'stays'}`, hand(t).some(c => c.instanceId === g.instanceId) === name);
  }
}

section('Eliminate the Impossible: Clue, -2/-0 to opposing creatures, and they stop being suspected');
{
  const txt = "Investigate. Creatures your opponents control get -2/-0 until end of turn. If any of them are suspected, they're no longer suspected.";
  check('compiles', comp(txt).supported);
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Suspect', 'Creature — Rogue', '', { p: 3, t: 3 })), b = mk(t, 0, 'battlefield', SC('MySuspect', 'Creature — Rogue', '', { p: 3, t: 3 }));
  a.suspected = true; b.suspected = true;
  const n0 = bf(t, 0).length;
  run(t, txt, {});
  const d = c => t.game.cardDefinitions[c.definitionId];
  check('the opposing creature is no longer suspected and has -2 power', !a.suspected && effectivePower(a, d(a), t.game) === 1);
  check('my own suspected creature stays suspected and unshrunk', b.suspected === true && effectivePower(b, d(b), t.game) === 3);
  check('I made a Clue', bf(t, 0).length === n0 + 1 && bf(t, 0).some(c => c.token && /Clue/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '')));
}

done();
