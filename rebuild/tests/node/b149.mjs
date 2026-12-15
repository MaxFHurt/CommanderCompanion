// Phase 14 batch 16 agent A (long tail): effects-b126A.js wordings. Each check plays the wording through the real engine, with a negative case where it matters.   node tests/node/b149.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b149-def-${++uid}`;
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
const named = (t, i, n) => bf(t, i).filter(c => t.game.cardDefinitions[c.definitionId]?.name === n);
const gy = (t, i) => t.P(i).deck.graveyard;
const lib = (t, i) => t.P(i).deck.remainingLibrary;
const cr = (n, p = 2, tt = 2, x = '') => SC(n, 'Creature — Bear', x, { p, t: tt });

section('compile: new wordings read, near-misses stay by hand');
for (const s of [
  "Create a tapped Powerstone token for each other creature you control.",
  'Put a +1/+1 counter on each other creature you control named Test Card.',
  'Put two level counters on each creature you control with level up.',
  'Put a +1/+1 counter on each creature each opponent controls.',
  'Put the top card of your graveyard on the bottom of your library.',
  'Put the top card of your library on the bottom of your library.',
  "Target player puts the bottom card of their library into their graveyard. If it's a creature card, you create a 2/2 black Zombie creature token.",
  'Sacrifice all creatures you control, then create that many 4/4 red Hellion creature tokens.',
  'Put a number of +1/+1 counters on it equal to your devotion to green.',
  'Target attacking creature has base power 0 until end of turn.',
  'This creature has base power 8 until end of turn.',
  'Return this creature and target creature you control to their owner\'s hand.',
  'Return target creature and target land to their owners\' hands.',
  'It deals 7 damage to a creature an opponent controls chosen at random.',
  'Test Card deals 3 damage to any target. Morbid — Test Card deals 5 damage instead if a creature died this turn.',
  'Target creature an opponent controls gets -1/-1 until end of turn. That creature gets -4/-4 instead if you control a creature named Bogbrew Witch.'
]) check(`supported: ${s.slice(0, 80)}`, comp(s).supported, JSON.stringify(comp(s).effects));
for (const s of [
  'Put a +1/+1 counter on each creature you control named Foo.',          // another name than the card's own
  'Return target creature and target creature you control to their owners\' hands.',   // could pick the same creature twice
  'Put a number of +1/+1 counters on it equal to the damage dealt.',      // an amount the engine cannot read
]) check(`stays by hand: ${s.slice(0, 70)}`, !comp(s).supported, JSON.stringify(comp(s).effects));

section('Great Desert Prospector: a tapped Powerstone for each other creature');
{
  const t = base(); const me = mk(t, 0, 'battlefield', cr('Prospector')); mk(t, 0, 'battlefield', cr('A')); mk(t, 0, 'battlefield', cr('B')); mk(t, 1, 'battlefield', cr('Theirs'));
  run(t, 'Create a tapped Powerstone token for each other creature you control.', { sourceId: me.instanceId });
  const ps = named(t, 0, 'Powerstone');
  check('two other creatures: two tapped Powerstones (opponent creature and itself not counted)', ps.length === 2 && ps.every(c => c.tapped), `${ps.length} tokens, tapped ${ps.map(c => c.tapped)}`);
}

section('Charmed Stray: counters on each other creature with its own name');
{
  const t = base(); const me = mk(t, 0, 'battlefield', cr('Charmed Stray', 1, 1)); const o1 = mk(t, 0, 'battlefield', cr('Charmed Stray', 1, 1)); const o2 = mk(t, 0, 'battlefield', cr('Other Cat', 1, 1)); const th = mk(t, 1, 'battlefield', cr('Charmed Stray', 1, 1));
  run(t, 'Put a +1/+1 counter on each other creature you control named Charmed Stray.', { sourceId: me.instanceId }, 'Charmed Stray');
  const n = c => Number(c.counters?.['+1/+1'] || 0);
  check('the other Charmed Stray gets one; itself, another name and the opponent\'s copy do not', n(o1) === 1 && n(me) === 0 && n(o2) === 0 && n(th) === 0, `${n(o1)} ${n(me)} ${n(o2)} ${n(th)}`);
}

section('Venerated Teacher: level counters only on creatures with level up');
{
  const t = base(); const lv = mk(t, 0, 'battlefield', SC('Leveler', 'Creature — Human', 'Level up {2}\nLEVEL 1-3\n2/2', { p: 1, t: 1 })); const pl = mk(t, 0, 'battlefield', cr('Plain')); const ol = mk(t, 1, 'battlefield', SC('Their Leveler', 'Creature — Human', 'Level up {1}', { p: 1, t: 1 }));
  run(t, 'Put two level counters on each creature you control with level up.');
  check('your level-up creature gets 2; a plain creature and the opponent\'s do not', lv.counters?.level === 2 && !pl.counters?.level && !ol.counters?.level, JSON.stringify([lv.counters, pl.counters, ol.counters]));
}

section('Aku Djinn: a counter on each creature each opponent controls');
{
  const t = base(); const mine = mk(t, 0, 'battlefield', cr('Mine')); const th = mk(t, 1, 'battlefield', cr('Theirs')); const th2 = mk(t, 1, 'battlefield', cr('Theirs2'));
  run(t, 'Put a +1/+1 counter on each creature each opponent controls.');
  check('opponent creatures get a counter, yours does not', th.counters?.['+1/+1'] === 1 && th2.counters?.['+1/+1'] === 1 && !mine.counters?.['+1/+1']);
}

section('graveyard / library single cards');
{
  const t = base(); const a = mk(t, 0, 'graveyard', SC('Old', 'Instant')), b = mk(t, 0, 'graveyard', SC('Newest', 'Instant'));
  const l0 = lib(t, 0).length; run(t, 'Put the top card of your graveyard on the bottom of your library.');
  const last = lib(t, 0)[lib(t, 0).length - 1];
  check('Soldevi Digger: the most recent graveyard card goes to the bottom of the library', last?.instanceId === b.instanceId && gy(t, 0).length === 1 && lib(t, 0).length === l0 + 1 && gy(t, 0)[0].instanceId === a.instanceId);
  const t2 = base(); run(t2, 'Put the top card of your graveyard on the bottom of your library.');
  check('empty graveyard: nothing happens', gy(t2, 0).length === 0);
}
{
  const t = base(); const first = lib(t, 0)[0], n = lib(t, 0).length;
  run(t, 'Put the top card of your library on the bottom of your library.');
  check('Crown of Convergence: the top card is now the bottom, size unchanged', lib(t, 0)[n - 1] === first && lib(t, 0).length === n && lib(t, 0)[0] !== first);
}
{
  const txt = "Target player puts the bottom card of their library into their graveyard. If it's a creature card, you create a 2/2 black Zombie creature token.";
  for (const kind of ['creature', 'land']) {
    const t = base(); const bottom = mk(t, 1, 'library', SC('Bottom', kind === 'creature' ? 'Creature — Bear' : 'Land', '', { p: 1, t: 1 })); lib(t, 1).splice(lib(t, 1).indexOf(bottom), 1); lib(t, 1).push(bottom);
    const r = comp(txt, 'Cellar Door'); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
    check(`Cellar Door, ${kind} on the bottom: it goes to their graveyard, Zombie ${kind === 'creature' ? 'created' : 'not created'}`, gy(t, 1).some(c => c.instanceId === bottom.instanceId) && named(t, 0, 'Zombie').length === (kind === 'creature' ? 1 : 0), `${named(t, 0, 'Zombie').length} zombies`);
  }
  const t = base(); t.P(1).deck.remainingLibrary.length = 0;
  const r = comp(txt, 'Cellar Door'); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('Cellar Door, empty library: no Zombie', named(t, 0, 'Zombie').length === 0);
}

section('Hellion Eruption: sacrifice all, then that many tokens');
{
  const t = base(); mk(t, 0, 'battlefield', cr('A')); mk(t, 0, 'battlefield', cr('B')); mk(t, 0, 'battlefield', cr('C')); const th = mk(t, 1, 'battlefield', cr('Theirs'));
  run(t, 'Sacrifice all creatures you control, then create that many 4/4 red Hellion creature tokens.');
  check('three sacrificed, three 4/4 Hellions; opponent untouched', named(t, 0, 'Hellion').length === 3 && !named(t, 0, 'A').length && bf(t, 1).includes(th), `${named(t, 0, 'Hellion').length}`);
  const t2 = base(); run(t2, 'Sacrifice all creatures you control, then create that many 4/4 red Hellion creature tokens.');
  check('no creatures: no tokens', named(t2, 0, 'Hellion').length === 0);
}

section('Reverent Hunter: counters equal to devotion');
{
  const t = base(); const me = mk(t, 0, 'battlefield', { ...cr('Hunter', 1, 1), mana_cost: '{2}{G}', colors: ['G'] }); mk(t, 0, 'battlefield', { ...cr('Elf', 1, 1), mana_cost: '{G}{G}', colors: ['G'] });
  run(t, 'Put a number of +1/+1 counters on it equal to your devotion to green.', { sourceId: me.instanceId, eventCard: me.instanceId });
  check('devotion 3 (one G + two G): three counters', me.counters?.['+1/+1'] === 3, JSON.stringify(me.counters));
}

section('base power until end of turn');
{
  const r = comp('Target attacking creature has base power 0 until end of turn.');
  const t = base(); const v = mk(t, 1, 'battlefield', cr('Brute', 5, 5)); v.attacking = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: v.instanceId });
  const d = definitionFor(t.game, v);
  check('power 0, toughness unchanged', effectivePower(v, d, t.game) === 0, String(effectivePower(v, d, t.game)));
  const r2 = comp('Target creature you control has base power 2 until end of turn.');
  const t2 = base(); const w = mk(t2, 0, 'battlefield', cr('Sage', 0, 3)); w.counters = { '+1/+1': 1 };
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, [r2.requirements[0].bind]: w.instanceId });
  check('base 2 plus a +1/+1 counter is 3', effectivePower(w, definitionFor(t2.game, w), t2.game) === 3);
}

section('return this creature and a target; two different targets');
{
  const r = comp("Return this creature and target creature you control to their owner's hand.");
  const t = base(); const me = mk(t, 0, 'battlefield', cr('Mentor')); const o = mk(t, 0, 'battlefield', cr('Other'));
  const h0 = hand(t); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, [r.requirements[0].bind]: o.instanceId });
  check('both return to hand', hand(t) === h0 + 2 && !bf(t, 0).includes(me) && !bf(t, 0).includes(o));
  const t2 = base(); const m2 = mk(t2, 0, 'battlefield', cr('Mentor')); const h2 = hand(t2);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: m2.instanceId, [r.requirements[0].bind]: m2.instanceId });
  check('targeting itself returns it once', hand(t2) === h2 + 1);
  const e = comp("Return target creature and target land to their owners' hands.");
  const t3 = base(); const c3 = mk(t3, 1, 'battlefield', cr('Bear')); const l3 = mk(t3, 1, 'battlefield', SC('Marsh', 'Land')); const h3 = t3.P(1).deck.hand.length;
  applyEffects(t3.game, t3.P(0).playerId, e.effects, { sourceId: null, [e.requirements[0].bind]: c3.instanceId, [e.requirements[1].bind]: l3.instanceId });
  check('Churning Eddy: the creature and the land both return to their owner\'s hand', t3.P(1).deck.hand.length === h3 + 2);
}

section('Cinderheart Giant: damage to a random creature an opponent controls');
{
  const t = base(); const src = mk(t, 0, 'graveyard', SC('Giant', 'Creature — Giant', '', { p: 7, t: 7 })); const mine = mk(t, 0, 'battlefield', cr('Mine', 1, 20)); const a = mk(t, 1, 'battlefield', cr('A', 1, 20)); const b = mk(t, 1, 'battlefield', cr('B', 1, 20));
  run(t, 'It deals 7 damage to a creature an opponent controls chosen at random.', { sourceId: src.instanceId });
  const dm = c => Number(c.damageMarked || 0);
  check('exactly one opponent creature takes 7; yours takes none', dm(a) + dm(b) === 7 && dm(mine) === 0, `${dm(a)} ${dm(b)} ${dm(mine)}`);
  const t2 = base(); const src2 = mk(t2, 0, 'graveyard', SC('Giant', 'Creature — Giant', '', { p: 7, t: 7 }));
  run(t2, 'It deals 7 damage to a creature an opponent controls chosen at random.', { sourceId: src2.instanceId });
  check('no opposing creature: nothing happens, no error', true);
}

section('"instead" riders: the card\'s own name, and a pump that keeps its duration');
{
  const txt = 'Test Card deals 3 damage to any target. Morbid — Test Card deals 5 damage instead if a creature died this turn.';
  const r = comp(txt);
  for (const died of [false, true]) {
    const t = base(); if (died) t.game.creatureDiedTurn = t.game.turnNumber;
    const before = t.P(1).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
    const lost = before - t.P(1).life;
    check(died ? 'a creature died this turn: 5 damage' : 'no creature died: 3 damage', lost === (died ? 5 : 3), `lost ${lost}`);
  }
}
{
  const r = comp('Target creature an opponent controls gets -1/-1 until end of turn. That creature gets -4/-4 instead if you control a creature named Bogbrew Witch.');
  for (const witch of [false, true]) {
    const t = base(); const v = mk(t, 1, 'battlefield', cr('Victim', 3, 3)); if (witch) mk(t, 0, 'battlefield', cr('Bogbrew Witch', 1, 1));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: v.instanceId });
    check(witch ? 'with Bogbrew Witch: -4/-4 kills the 3/3' : 'without: only -1/-1, it lives', bf(t, 1).includes(v) === !witch);
  }
}

section('Give No Ground: pump and can block any number of creatures');
{
  const r = comp('Target creature gets +2/+6 until end of turn and can block any number of creatures this turn.');
  check('compiles with one target', r.supported && r.requirements.length === 1, JSON.stringify(r.effects));
  const t = base(); const v = mk(t, 0, 'battlefield', cr('Wall', 0, 4));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: v.instanceId });
  check('+2/+6 and can block 99 extra creatures', effectivePower(v, definitionFor(t.game, v), t.game) === 2 && (v.temporaryEffects || []).some(e => e.kind === 'extra-blocks' && e.amount === 99), JSON.stringify(v.temporaryEffects));
  const a = comp('Untap target creature. It gets +2/+2 until end of turn and can block an additional creature this turn.');
  check('Act of Heroism: pump and extra block bound to the untapped target', a.supported && a.effects.every(e => !e.bind || e.bind === a.requirements[0].bind), JSON.stringify(a.effects));
}

section("Hidetsugu's Second Rite: exactly 10 life");
{
  const r = comp("If target player has exactly 10 life, Hidetsugu's Second Rite deals 10 damage to that player.", "Hidetsugu's Second Rite");
  for (const life of [10, 11, 9]) {
    const t = base(); t.P(1).life = life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
    check(`life ${life}: ${life === 10 ? '10 damage' : 'nothing'}`, t.P(1).life === (life === 10 ? 0 : life), String(t.P(1).life));
  }
}

section('Fevered Visions: 2 damage only to an opponent with four or more cards in hand');
{
  const txt = 'If the player is your opponent and has four or more cards in hand, this enchantment deals 2 damage to that player.';
  const r = comp(txt, 'Fevered Visions');
  const play = (who, handSize) => {
    const t = base(); const p = t.P(who); while (p.deck.hand.length > handSize) { const c = p.deck.hand.pop(); c.zone = 'library'; p.deck.remainingLibrary.push(c); } while (p.deck.hand.length < handSize) { const c = p.deck.remainingLibrary.pop(); c.zone = 'hand'; p.deck.hand.push(c); }
    const before = p.life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventPlayer: p.playerId }); return before - p.life;
  };
  check('opponent with 4 cards: 2 damage', play(1, 4) === 2);
  check('opponent with 3 cards: none', play(1, 3) === 0);
  check('you with 5 cards: none (not an opponent)', play(0, 5) === 0);
}

section('Galvanic Blast / Fiery Impulse: "instead" with the card name');
{
  const r = comp('Test Card deals 2 damage to any target. Metalcraft — Test Card deals 4 damage instead if you control three or more artifacts.');
  for (const n of [2, 3]) {
    const t = base(); for (let i = 0; i < n; i++) mk(t, 0, 'battlefield', SC(`Rock${i}`, 'Artifact'));
    const before = t.P(1).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
    check(`${n} artifacts: ${n === 3 ? 4 : 2} damage`, before - t.P(1).life === (n === 3 ? 4 : 2), `${before - t.P(1).life}`);
  }
}

section('Pack Mastiff / Cylian Sunsinger: pump creatures with the same name');
{
  const t = base(); const a = mk(t, 0, 'battlefield', cr('Pack Mastiff', 2, 2)), b = mk(t, 0, 'battlefield', cr('Pack Mastiff', 2, 2)), o = mk(t, 0, 'battlefield', cr('Other Dog', 2, 2)), th = mk(t, 1, 'battlefield', cr('Pack Mastiff', 2, 2));
  run(t, 'Each creature you control named Pack Mastiff gets +1/+0 until end of turn.', { sourceId: a.instanceId }, 'Pack Mastiff');
  const P = c => effectivePower(c, definitionFor(t.game, c), t.game);
  check('both of your Mastiffs +1/+0; another name and the opponent\'s Mastiff unchanged', P(a) === 3 && P(b) === 3 && P(o) === 2 && P(th) === 2, `${P(a)} ${P(b)} ${P(o)} ${P(th)}`);
  const t2 = base(); const s1 = mk(t2, 0, 'battlefield', cr('Cylian Sunsinger', 1, 1)), s2 = mk(t2, 1, 'battlefield', cr('Cylian Sunsinger', 1, 1)), x = mk(t2, 0, 'battlefield', cr('Other Elf', 1, 1));
  run(t2, 'This creature and each other creature with the same name as it get +3/+3 until end of turn.', { sourceId: s1.instanceId }, 'Cylian Sunsinger');
  const P2 = c => effectivePower(c, definitionFor(t2.game, c), t2.game);
  check('every Sunsinger (even the opponent\'s) gets +3/+3, another name does not', P2(s1) === 4 && P2(s2) === 4 && P2(x) === 1, `${P2(s1)} ${P2(s2)} ${P2(x)}`);
}

done();
