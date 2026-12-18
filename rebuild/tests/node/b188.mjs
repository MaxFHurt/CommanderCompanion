// Phase 14 batch 29 (agent A): Switcheroo, Corrupted Resolve, Phthisis, Twilight Shepherd, Careful Consideration ...
//   node tests/node/b188.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b188-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i) => t.P(i).deck.graveyard;
const creature = (t, i, name, p = 2, tt = 2) => mk(t, i, 'battlefield', SC(name, 'Creature — Bear', '', { p, t: tt }));
const PID = (t, i) => t.P(i).playerId;

section('Switcheroo');
{
  const r = comp('Exchange control of two target creatures.');
  check('compiles', r.supported && r.requirements.length === 1 && r.requirements[0].max === 2, JSON.stringify(r));
  const B = (x, y) => ({ sourceId: null, [r.requirements[0].bind]: [x, y] });
  const t = base(); const a = creature(t, 0, 'Mine'), b = creature(t, 1, 'Theirs');
  applyEffects(t.game, PID(t, 0), r.effects, B(a.instanceId, b.instanceId));
  check('exchanged', bf(t, 0).includes(b) && bf(t, 1).includes(a) && b.controllerId === PID(t, 0), `${bf(t, 0).map(c => c.instanceId)}`);
  const t2 = base(); const c = creature(t2, 1, 'X'), d = creature(t2, 1, 'Y');
  applyEffects(t2.game, PID(t2, 0), r.effects, B(c.instanceId, d.instanceId));
  check('same controller: nothing', bf(t2, 1).includes(c) && bf(t2, 1).includes(d) && !bf(t2, 0).length);
  const t3 = base(); const e = creature(t3, 1, 'Z');
  applyEffects(t3.game, PID(t3, 0), r.effects, B(e.instanceId, e.instanceId));
  check('same creature twice: nothing', bf(t3, 1).includes(e) && !bf(t3, 0).length);
}

section('Corrupted Resolve');
{
  const r = comp('Counter target spell if its controller is poisoned.');
  check('compiles', r.supported, JSON.stringify(r));
  for (const [poison, countered] of [[0, false], [2, true]]) {
    const t = base(); const sp = mk(t, 1, 'hand', SC('Bolt', 'Instant', 'Deal 3.'));
    t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(sp), 1);
    t.game.stack = [{ id: 'st1', kind: 'spell', card: sp, controllerId: PID(t, 1), label: 'Bolt' }];
    t.P(1).poison = poison;
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, stack0: 'st1' });
    check(`poison ${poison}: ${countered ? 'countered' : 'not countered'}`, countered ? !t.game.stack.length : t.game.stack.length === 1, JSON.stringify(t.game.stack.length));
  }
  // the CASTER's poison does not count: it is the target spell's controller
  const t = base(); const sp = mk(t, 1, 'hand', SC('Bolt', 'Instant', 'Deal 3.')); t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(sp), 1);
  t.game.stack = [{ id: 'st1', kind: 'spell', card: sp, controllerId: PID(t, 1), label: 'Bolt' }]; t.P(0).poison = 5;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, stack0: 'st1' });
  check('only the target spell controller counts', t.game.stack.length === 1);
}

section('Phthisis');
{
  const r = comp('Destroy target creature. Its controller loses life equal to its power plus its toughness.');
  check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); const v = creature(t, 1, 'Big', 5, 4); const life = t.P(1).life;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, target0: v.instanceId });
  check('destroyed and 9 life lost by its controller', gy(t, 1).includes(v) && t.P(1).life === life - 9 && t.P(0).life === 40, `${t.P(1).life}`);
  const t2 = base(); const m = creature(t2, 1, 'Mine2', 1, 3); m.counters = { '+1/+1': 2 }; const l2 = t2.P(1).life;
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null, target0: m.instanceId });
  check('counters count (3/5 = 8)', t2.P(1).life === l2 - 8, `${t2.P(1).life}`);
}

section('Twilight Shepherd');
{
  const r = comp('Return to your hand all cards in your graveyard that were put there from the battlefield this turn.', 'Twilight Shepherd');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base(); const a = creature(t, 0, 'Dead1'), b = creature(t, 0, 'Dead2'), c = creature(t, 0, 'Alive');
  const old = mk(t, 0, 'graveyard', SC('Old', 'Creature — Bear', '', { p: 1, t: 1 }));
  const kill = comp('Destroy target creature.');
  for (const x of [a, b]) applyEffects(t.game, PID(t, 0), kill.effects, { sourceId: null, [kill.requirements[0].bind]: x.instanceId, onEvent: e => queueTriggers(t.game, e) });
  const h0 = hand(t);
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  check('both dead creatures return', hand(t) === h0 + 2 && t.P(0).deck.hand.includes(a) && t.P(0).deck.hand.includes(b), `${h0} -> ${hand(t)}`);
  check('older graveyard card and live creature stay', gy(t, 0).includes(old) && bf(t, 0).includes(c));
  // another player's graveyard is not touched; a later turn forgets
  const t2 = base(); const o = creature(t2, 1, 'Theirs');
  applyEffects(t2.game, PID(t2, 0), kill.effects, { sourceId: null, [kill.requirements[0].bind]: o.instanceId, onEvent: e => queueTriggers(t2.game, e) });
  const h2 = hand(t2); applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null });
  check('opponent graveyard untouched', hand(t2) === h2 && gy(t2, 1).includes(o));
  t.game.turnNumber = (t.game.turnNumber || 0) + 1; const x = mk(t, 0, 'graveyard', SC('Z', 'Creature — Bear', '', { p: 1, t: 1 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  check('next turn: nothing returns', gy(t, 0).includes(x));
}

section('Careful Consideration');
{
  const txt = 'Target player draws four cards, then discards three cards. If you cast this spell during your main phase, instead that player draws four cards, then discards two cards.';
  const r = comp(txt);
  check('compiles', r.supported && r.requirements.length === 3, JSON.stringify(r.unsupported));
  for (const [main, n] of [[false, 3], [true, 2]]) {
    const t = base(); const h0 = hand(t); const pid = PID(t, 0);
    const picks = {}; const hd = t.P(0).deck.hand, lib = t.P(0).deck.remainingLibrary;
    const pool = [...hd, ...lib.slice(0, 4)];
    const bind = main ? 'discardCards1_b_two' : 'discardCards1_b';
    applyEffects(t.game, pid, r.effects, { sourceId: null, player0: pid, castInMain: main, [bind]: pool.slice(0, n).map(c => c.instanceId) });
    check(`${main ? 'main phase' : 'not main phase'}: draw 4, discard ${n}`, hand(t) === h0 + 4 - n, `${h0} -> ${hand(t)}`);
  }
}

section('Conquest Mission');
{
  const txt = 'Put a quest counter on this enchantment. Create a 1/1 colorless Borg artifact creature token. If this enchantment has six or more quest counters on it, create two of those tokens instead.';
  const r = comp(txt, 'Conquest Mission');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  for (const [have, tokens] of [[0, 1], [4, 1], [5, 2], [8, 2]]) {
    const t = base(); const cm = mk(t, 0, 'battlefield', SC('Conquest Mission', 'Enchantment')); if (have) cm.counters = { quest: have };
    const n0 = bf(t, 0).filter(c => c.token).length;
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: cm.instanceId });
    check(`${have} counters before: ${tokens} token(s), ${have + 1} counters`, bf(t, 0).filter(c => c.token).length === n0 + tokens && cm.counters.quest === have + 1, `${bf(t, 0).filter(c => c.token).length - n0} / ${cm.counters.quest}`);
  }
}

section('Ambitious Augmenter');
{
  const r = comp("If it had one or more counters on it, create a 0/0 green and blue Fractal creature token, then put this creature's counters on that token.", 'Ambitious Augmenter');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const a = creature(t, 0, 'Ambitious Augmenter', 1, 1); a.counters = { '+1/+1': 2, charge: 1 };
  const kill = comp('Destroy target creature.'); const evs = [];
  applyEffects(t.game, PID(t, 0), kill.effects, { sourceId: null, target0: a.instanceId, onEvent: e => evs.push(e) });
  const dies = evs.find(e => e.type === 'dies');
  check('the dies event remembers the counters', dies?.last?.counters?.['+1/+1'] === 2, JSON.stringify(dies?.last));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: a.instanceId, eventLast: dies.last });
  const tok = bf(t, 0).find(c => c.token);
  check('the token gets both counters', tok && tok.counters['+1/+1'] === 2 && tok.counters.charge === 1, JSON.stringify(tok?.counters));
  const t2 = base(); const n0 = bf(t2, 0).length;
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null, eventLast: { counters: {} } });
  check('no counters: no token', bf(t2, 0).length === n0);
}

section('Ludevic, Necro-Alchemist');
{
  const r = comp('That player may draw a card if a player other than you lost life this turn.', 'Ludevic, Necro-Alchemist');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const h1 = t => t.P(1).deck.hand.length;
  const go = (t, may) => applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, eventPlayer: PID(t, 1), theyMay0: may });
  const t = base(); let n = h1(t); go(t, true);
  check('nobody lost life: no draw', h1(t) === n);
  t.game.lostLifeTurn = { [PID(t, 0)]: t.game.turnNumber }; go(t, true);
  check('only Ludevic\'s controller lost life: no draw', h1(t) === n);
  t.game.lostLifeTurn = { [PID(t, 1)]: t.game.turnNumber }; go(t, true);
  check('the other player lost life: that player draws', h1(t) === n + 1 && t.P(0).deck.hand.length === hand(t), `${n} -> ${h1(t)}`);
  n = h1(t); go(t, false);
  check('declined: no draw', h1(t) === n);
  t.game.turnNumber += 1; go(t, true);
  check('life lost on an earlier turn does not count', h1(t) === n);
}

section('Nantuko Cultivator');
{
  const r = comp('You may discard any number of land cards. Put that many +1/+1 counters on this creature and draw that many cards.', 'Nantuko Cultivator');
  check('compiles', r.supported && r.requirements[0].filter === 'land', JSON.stringify(r));
  for (const k of [0, 2]) {
    const t = base(); const nc = creature(t, 0, 'Nantuko Cultivator', 4, 4);
    const lands = [0, 1].map(i => mk(t, 0, 'hand', SC('Forest' + i, 'Basic Land — Forest')));
    const h0 = hand(t);
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: nc.instanceId, discardUpTo0: lands.slice(0, k).map(c => c.instanceId) });
    check(`${k} lands: ${k} counters, hand ${h0} - ${k} + ${k}`, Number(nc.counters?.['+1/+1'] || 0) === k && hand(t) === h0, `${JSON.stringify(nc.counters)} ${hand(t)}`);
    check(`${k} lands: discarded`, gy(t, 0).filter(c => lands.includes(c)).length === k);
  }
}

section('Green Dragon');
{
  const r = comp('Until end of turn, whenever a creature an opponent controls is dealt damage, destroy it.', 'Green Dragon');
  check('compiles', r.supported && r.effects[0].kind === 'b128C-watch', JSON.stringify(r.unsupported));
  const t = base(); const G = t.game;
  const drag = creature(t, 0, 'Green Dragon', 4, 4), mine = creature(t, 0, 'Mine', 2, 5), foe = creature(t, 1, 'Foe', 2, 6), foe2 = creature(t, 1, 'Foe2', 2, 6);
  applyEffects(G, PID(t, 0), r.effects, { sourceId: drag.instanceId, onEvent: e => queueTriggers(G, e) });
  const drain = () => { for (const row of G.pendingTriggers.splice(0)) resolveTrigger(G, row, triggerBindings(G, row)); };
  const dmg = (target, amount, extra = {}) => queueTriggers(G, { type: 'damage-permanent', targetId: target.instanceId, amount, sourceId: drag.instanceId, controllerId: PID(t, 0), ...extra });
  dmg(mine, 2); drain();
  check('damage to my own creature: nothing', bf(t, 0).includes(mine));
  dmg(foe, 0); drain();
  check('zero damage: nothing', bf(t, 1).includes(foe));
  dmg(foe, 1); drain();
  check('1 damage to an opponent creature destroys it', gy(t, 1).includes(foe) && bf(t, 1).includes(foe2));
  queueTriggers(G, { type: 'combat-damage-creature', targetId: foe2.instanceId, amount: 2, sourceId: mine.instanceId, controllerId: PID(t, 0) }); drain();
  check('combat damage destroys too, and the watcher stays', gy(t, 1).includes(foe2));
  t.game.turnNumber += 1; const foe3 = creature(t, 1, 'Foe3', 1, 1); dmg(foe3, 1); drain();
  check('next turn: over', bf(t, 1).includes(foe3));
}

section('Storm, Queen of Wakanda');
{
  const text = 'Flying\nWhenever a creature with flying attacks you, Storm deals damage equal to her power to that creature.';
  const t = base(); const G = t.game;
  const storm = mk(t, 0, 'battlefield', SC('Storm, Queen of Wakanda', 'Legendary Creature — Mutant Noble Hero', text, { p: 3, t: 3, keywords: ['Flying'] }));
  const flyer = mk(t, 1, 'battlefield', SC('Bird', 'Creature — Bird', 'Flying', { p: 2, t: 5, keywords: ['Flying'] }));
  const walker = mk(t, 1, 'battlefield', SC('Walker', 'Creature — Bear', '', { p: 2, t: 5 }));
  const drain = () => { for (const row of G.pendingTriggers.splice(0)) resolveTrigger(G, row, triggerBindings(G, row)); };
  queueTriggers(G, { type: 'attacks', sourceId: walker.instanceId, controllerId: PID(t, 1), defenderId: PID(t, 0) }); drain();
  check('a creature without flying: nothing', !Number(walker.damageMarked || 0));
  queueTriggers(G, { type: 'attacks', sourceId: flyer.instanceId, controllerId: PID(t, 1), defenderId: PID(t, 1) }); drain();
  check('a flyer not attacking me: nothing', !Number(flyer.damageMarked || 0));
  queueTriggers(G, { type: 'attacks', sourceId: flyer.instanceId, controllerId: PID(t, 1), defenderId: PID(t, 0) }); drain();
  check('a flyer attacking me takes damage equal to her power', Number(flyer.damageMarked || 0) === 3 && !Number(storm.damageMarked || 0), `${flyer.damageMarked}`);
}

section('Niko Aris');
{
  const r = comp("Up to one target creature you control can't be blocked this turn. Whenever that creature deals damage this turn, return it to its owner's hand.", 'Niko Aris');
  check('compiles', r.supported && r.requirements.length === 1 && r.requirements[0].optional, JSON.stringify(r.unsupported));
  const t = base(); const G = t.game;
  const me = creature(t, 0, 'Runner', 2, 2), other = creature(t, 0, 'Other', 2, 2);
  const drain = () => { for (const row of G.pendingTriggers.splice(0)) resolveTrigger(G, row, triggerBindings(G, row)); };
  applyEffects(G, PID(t, 0), r.effects, { sourceId: null, target0: me.instanceId, onEvent: e => queueTriggers(G, e) });
  queueTriggers(G, { type: 'combat-damage-player', sourceId: other.instanceId, controllerId: PID(t, 0), playerId: PID(t, 1), amount: 2, power: 2 }); drain();
  check('another creature dealing damage: nothing', bf(t, 0).includes(other) && bf(t, 0).includes(me));
  queueTriggers(G, { type: 'combat-damage-player', sourceId: me.instanceId, controllerId: PID(t, 0), playerId: PID(t, 1), amount: 0, power: 0 }); drain();
  check('no damage dealt: nothing', bf(t, 0).includes(me));
  const h0 = hand(t);
  queueTriggers(G, { type: 'combat-damage-player', sourceId: me.instanceId, controllerId: PID(t, 0), playerId: PID(t, 1), amount: 2, power: 2 }); drain();
  check('the chosen creature deals damage: back to its owner\'s hand', !bf(t, 0).includes(me) && hand(t) === h0 + 1);
  // nothing chosen: no watcher, nothing returns
  const t2 = base(); const g2 = creature(t2, 0, 'Solo', 2, 2);
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null, target0: null, onEvent: e => queueTriggers(t2.game, e) });
  queueTriggers(t2.game, { type: 'combat-damage-player', sourceId: g2.instanceId, controllerId: PID(t2, 0), playerId: PID(t2, 1), amount: 2, power: 2 });
  check('no target chosen: nothing returns', !(t2.game.pendingTriggers || []).length && bf(t2, 0).includes(g2));
}

section('Uugguu, the Omniplasm');
{
  const text = "Whenever another nontoken Ooze creature you control dies, create two tokens that are copies of that creature, except they're 2/2 and they aren't legendary.";
  const t = base(); const G = t.game;
  const uug = mk(t, 0, 'battlefield', SC('Uugguu, the Omniplasm', 'Legendary Creature — Ooze', text, { p: 4, t: 4 }));
  const ooze = mk(t, 0, 'battlefield', SC('Big Ooze', 'Legendary Creature — Ooze', 'Trample', { p: 6, t: 6, keywords: ['Trample'] }));
  const bear = creature(t, 0, 'Bear', 2, 2), foeOoze = mk(t, 1, 'battlefield', SC('Foe Ooze', 'Creature — Ooze', '', { p: 3, t: 3 }));
  const drain = () => { for (const row of G.pendingTriggers.splice(0)) resolveTrigger(G, row, triggerBindings(G, row)); };
  const die = c => { moveCard(G, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(G, e) }); drain(); };
  const toks = () => bf(t, 0).filter(c => c.token);
  die(bear); die(foeOoze);
  check('a non-Ooze and an opponent Ooze: nothing', !toks().length);
  die(ooze);
  const ts = toks(), d0 = ts[0] && definitionFor(G, ts[0]);
  check('two copy tokens', ts.length === 2, `${ts.length}`);
  check('2/2, named Big Ooze, not legendary, keeps Trample', ts.every(c => effectivePower(c, definitionFor(G, c), G) === 2 && effectiveToughness(c, definitionFor(G, c), G) === 2) && d0?.name === 'Big Ooze' && !/Legendary/.test(d0.typeLine) && /Ooze/.test(d0.typeLine), JSON.stringify(d0));
  die(ts[0]); check('a token Ooze dying does nothing more', toks().length === 1);
}

section('Wurmquake');
{
  const txt = 'Corrupted — Create an X/X green Phyrexian Wurm creature token with trample and toxic 1, where X is the amount of mana spent to cast this spell. Then for each opponent with three or more poison counters, you create another one of those tokens.';
  const r = comp(txt, 'Wurmquake');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  for (const [pois, n] of [[0, 1], [2, 1], [3, 2]]) {
    const t = base(); const sp = mk(t, 0, 'graveyard', SC('Wurmquake', 'Sorcery')); sp.manaSpentCount = 6; t.P(1).poison = pois;
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: sp.instanceId });
    const toks = bf(t, 0).filter(c => c.token);
    check(`opponent with ${pois} poison: ${n} token(s), each 6/6 trample toxic 1`, toks.length === n && toks.every(c => effectivePower(c, definitionFor(t.game, c), t.game) === 6 && hasKeyword(c, definitionFor(t.game, c), 'trample', t.game) && /toxic 1/i.test((definitionFor(t.game, c).keywords || []).join())), `${toks.length}`);
  }
}

section('Profaner of the Dead');
{
  const r = comp("Return to their owners' hands all creatures your opponents control with toughness less than the exploited creature's toughness.", 'Profaner of the Dead');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const prof = creature(t, 0, 'Profaner of the Dead', 3, 3);
  const mine = creature(t, 0, 'Mine', 1, 1), small = creature(t, 1, 'Small', 1, 2), eq = creature(t, 1, 'Equal', 1, 4), big = creature(t, 1, 'Big', 1, 6);
  t.game.b139AExploit = { sourceId: prof.instanceId, toughness: 4 };
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: prof.instanceId });
  check('only opposing creatures with toughness below 4 go back', !bf(t, 1).includes(small) && bf(t, 1).includes(eq) && bf(t, 1).includes(big) && bf(t, 0).includes(mine) && t.P(1).deck.hand.includes(small));
  const t2 = base(); const p2 = creature(t2, 0, 'Profaner of the Dead', 3, 3), f2 = creature(t2, 1, 'F', 1, 1);
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: p2.instanceId });
  check('no exploit this time: nothing', bf(t2, 1).includes(f2));
}

section('Surtland Flinger');
{
  const txt = "You may sacrifice another creature. When you do, this creature deals damage equal to the sacrificed creature's power to any target. If the sacrificed creature was a Giant, this creature deals twice that much damage instead.";
  const r = comp(txt, 'Surtland Flinger');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  for (const [type, may, dmg] of [['Creature — Giant', true, 6], ['Creature — Bear', true, 3], ['Creature — Giant', false, 0]]) {
    const t = base(); const fl = creature(t, 0, 'Surtland Flinger', 4, 4);
    const v = mk(t, 0, 'battlefield', SC('Victim', type, '', { p: 3, t: 3 }));
    const life = t.P(1).life;
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: fl.instanceId, mayDo0: may, cards0: [v.instanceId], target0: PID(t, 1) });
    check(`${type}, ${may ? 'sacrificed' : 'declined'}: ${dmg} damage`, t.P(1).life === life - dmg && (may ? gy(t, 0).includes(v) : bf(t, 0).includes(v)), `${t.P(1).life}`);
  }
}

section('Heart-Shaped Herb');
{
  const txt = "You may sacrifice a creature. If you do, return that card to the battlefield under its owner's control with three +1/+1 counters on it and you become the monarch.";
  const r = comp(txt, 'Heart-Shaped Herb');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const mon = t => t.game.monarchId || t.game.monarch || t.P(0).monarch || (t.P(0).statuses || []).join();
  { const t = base(); const v = creature(t, 0, 'Victim', 2, 2);
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, mayDo0: true, cards0: [v.instanceId] });
    check('sacrificed card returns with three +1/+1 counters', bf(t, 0).includes(v) && v.counters?.['+1/+1'] === 3 && !gy(t, 0).includes(v), JSON.stringify(v.counters));
    check('you become the monarch', /monarch/i.test(JSON.stringify(mon(t))), JSON.stringify(mon(t))); }
  { const t = base(); const v = creature(t, 0, 'Victim', 2, 2);
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, mayDo0: false, cards0: [v.instanceId] });
    check('declined: nothing happens', bf(t, 0).includes(v) && !v.counters?.['+1/+1'] && !/monarch/i.test(JSON.stringify(mon(t)))); }
  { const t = base(); const v = mk(t, 0, 'battlefield', SC('Stolen', 'Creature — Bear', '', { p: 2, t: 2 })); v.ownerId = PID(t, 1);
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, mayDo0: true, cards0: [v.instanceId] });
    check('a card owned by an opponent returns to its owner', bf(t, 1).includes(v) && v.counters?.['+1/+1'] === 3, JSON.stringify([bf(t, 0).includes(v), v.ownerId === PID(t, 1)])); }
}

section('Acorn Catapult');
{
  const r = comp("This artifact deals 1 damage to any target. That permanent's controller or that player creates a 1/1 green Squirrel creature token.", 'Acorn Catapult');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const sq = (t, i) => bf(t, i).filter(c => c.token && definitionFor(t.game, c)?.name === 'Squirrel').length;
  { const t = base(); const foe = creature(t, 1, 'Foe', 1, 1);
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, target0: foe.instanceId });
    check('a creature that dies still gives its controller a Squirrel', gy(t, 1).includes(foe) && sq(t, 1) === 1 && sq(t, 0) === 0); }
  { const t = base(); const life = t.P(1).life;
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, target0: PID(t, 1) });
    check('a player: takes 1 and creates the Squirrel', t.P(1).life === life - 1 && sq(t, 1) === 1 && sq(t, 0) === 0); }
  { const t = base(); const mine = creature(t, 0, 'Mine', 3, 3);
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, target0: mine.instanceId });
    check('my own creature: I get the Squirrel', sq(t, 0) === 1 && sq(t, 1) === 0 && Number(mine.damageMarked || 0) === 1); }
}

section('Monoxa, Midway Manager');
{
  const text = "Whenever you roll a 3 or higher, Monoxa gains first strike until end of turn. If the roll was 4 or higher, it gains menace until end of turn. If the roll was 5 or higher, it gains lifelink until end of turn.\n{6}: Roll a six-sided die.";
  for (const [roll, fs, mn, ll] of [[2, 0, 0, 0], [3, 1, 0, 0], [4, 1, 1, 0], [6, 1, 1, 1]]) {
    const t = base(); const G = t.game;
    const mo = mk(t, 0, 'battlefield', SC('Monoxa, Midway Manager', 'Legendary Creature — Vampire Employee', text, { p: 3, t: 3 }));
    queueTriggers(G, { type: 'die-rolled', playerId: PID(t, 0), controllerId: PID(t, 0), result: roll, amount: roll, sides: 6 });
    for (const row of G.pendingTriggers.splice(0)) resolveTrigger(G, row, triggerBindings(G, row));
    const has = k => (mo.temporaryEffects || []).some(e => e.kind === 'keyword' && String(e.keyword).toLowerCase() === k && e.enabled !== false);
    check(`roll ${roll}: first strike ${fs}, menace ${mn}, lifelink ${ll}`, has('first strike') === !!fs && has('menace') === !!mn && has('lifelink') === !!ll, `${has('first strike')} ${has('menace')} ${has('lifelink')}`);
  }
  const t = base(); const G = t.game;
  const mo = mk(t, 0, 'battlefield', SC('Monoxa, Midway Manager', 'Legendary Creature — Vampire Employee', text, { p: 3, t: 3 }));
  queueTriggers(G, { type: 'die-rolled', playerId: PID(t, 1), controllerId: PID(t, 1), result: 6, amount: 6, sides: 6 });
  check('an opponent rolling does not trigger it', !(G.pendingTriggers || []).length);
}

section('Imagecrafter');
{
  const r = comp('Choose a creature type other than Wall. Target creature becomes that type until end of turn.', 'Imagecrafter');
  check('compiles', r.supported && r.requirements.length === 2, JSON.stringify(r.unsupported));
  const tb = r.requirements.find(q => q.kind === 'target').bind, cb = r.requirements.find(q => q.kind === 'creature-type-choice').bind;
  for (const [type, becomes] of [['Zombie', true], ['Wall', false]]) {
    const t = base(); const c = creature(t, 1, 'Bear', 2, 2);
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [tb]: c.instanceId, [cb]: type });
    const d = definitionFor(t.game, c);
    check(`${type}: ${becomes ? 'becomes it' : 'nothing'}`, /Zombie/.test(d.typeLine) === becomes && !/Bear/.test(d.typeLine) === becomes, d.typeLine);
  }
}

done();
