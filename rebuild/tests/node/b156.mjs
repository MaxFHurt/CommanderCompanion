// Phase 14 batch 18 (agent B): wordings read by src/engine/effects-b128B.js. Each is played through the real engine.   node tests/node/b156.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(18);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b156-def-${++uid}`;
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
const gy = t => t.P(0).deck.graveyard.length;

section('Wormwood Dryad: gains a walk and deals damage to you');
{
  const txt = 'This creature gains forestwalk until end of turn and deals 1 damage to you.';
  const r = comp(txt, 'Wormwood Dryad'); check('compiles', r.supported, JSON.stringify(r));
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Wormwood Dryad', 'Creature — Dryad', '', { p: 1, t: 1 })); const l0 = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
  check('you take 1', t.P(0).life === l0 - 1, `${l0} -> ${t.P(0).life}`);
  check('it has forestwalk', (src.temporaryEffects || []).some(e => /forestwalk/i.test(JSON.stringify(e))) || JSON.stringify(src).includes('forestwalk'), JSON.stringify(src.temporaryEffects));
}

section('Fa\'adiyah Seer / Sindbad: draw and reveal; a nonland card is discarded');
{
  const txt = 'Draw a card and reveal it. If it isn\'t a land card, discard it.';
  check('compiles', comp(txt).supported);
  const t = base(); top(t, 0, [SC('Bolt', 'Instant')]); const h0 = hand(t), g0 = gy(t); run(t, txt);
  check('nonland: drawn then discarded', hand(t) === h0 && gy(t) === g0 + 1, `hand ${h0}->${hand(t)} gy ${g0}->${gy(t)}`);
  const t2 = base(); top(t2, 0, [SC('Grove', 'Basic Land — Forest')]); const h2 = hand(t2), g2 = gy(t2); run(t2, txt);
  check('land: kept in hand', hand(t2) === h2 + 1 && gy(t2) === g2, `hand ${h2}->${hand(t2)} gy ${g2}->${gy(t2)}`);
}

section('reveal until …: Hermit Druid, Sacred Guide, Treasure Hunt, Fathom Trawl');
{
  const names = (t, i, z) => t.P(i).deck[z].map(c => t.game.cardDefinitions[c.definitionId]?.name);
  const hd = 'Reveal cards from the top of your library until you reveal a basic land card. Put that card into your hand and all other cards revealed this way into your graveyard.';
  check('Hermit Druid compiles', comp(hd).supported);
  const t = base(); top(t, 0, [SC('S1', 'Instant'), SC('Wastes', 'Land'), SC('Nonbasic', 'Land'), SC('Grove', 'Basic Land — Forest'), SC('Next', 'Instant')]);
  run(t, hd);
  check('Hermit Druid: the basic land is in hand, the three others in the graveyard, the next card untouched', names(t, 0, 'hand').includes('Grove') && ['S1', 'Wastes', 'Nonbasic'].every(n => names(t, 0, 'graveyard').includes(n)) && t.P(0).deck.remainingLibrary[0] && t.game.cardDefinitions[t.P(0).deck.remainingLibrary[0].definitionId]?.name === 'Next', JSON.stringify([names(t, 0, 'hand'), names(t, 0, 'graveyard')]));
  const t2 = base(); const lib0 = t2.P(0).deck.remainingLibrary.length; run(t2, hd);
  check('Hermit Druid: no basic land in the deck-library of ordinary cards still ends cleanly', t2.P(0).deck.remainingLibrary.length <= lib0);

  const sg = 'Reveal cards from the top of your library until you reveal a white card. Put that card into your hand and exile all other cards revealed this way.';
  check('Sacred Guide compiles', comp(sg).supported);
  const t3 = base(); top(t3, 0, [SC('Blue', 'Instant', '', { colors: ['U'] }), SC('Colorless', 'Artifact'), SC('Angel', 'Creature — Angel', '', { colors: ['W'], p: 1, t: 1 }), SC('Next', 'Instant')]); run(t3, sg);
  check('Sacred Guide: the white card in hand, the two others exiled', names(t3, 0, 'hand').includes('Angel') && ['Blue', 'Colorless'].every(n => names(t3, 0, 'exile').includes(n)), JSON.stringify([names(t3, 0, 'hand'), names(t3, 0, 'exile')]));

  const th = 'Reveal cards from the top of your library until you reveal a nonland card, then put all cards revealed this way into your hand.';
  check('Treasure Hunt compiles', comp(th).supported);
  const t4 = base(); top(t4, 0, [SC('L1', 'Land'), SC('L2', 'Land'), SC('Bolt', 'Instant'), SC('Next', 'Instant')]); const h4 = hand(t4); run(t4, th);
  check('Treasure Hunt: two lands and the nonland card come to hand, the next stays', hand(t4) === h4 + 3 && t4.game.cardDefinitions[t4.P(0).deck.remainingLibrary[0].definitionId]?.name === 'Next', `${h4} -> ${hand(t4)}`);

  const ft = 'Reveal cards from the top of your library until you reveal three nonland cards. Put the nonland cards revealed this way into your hand, then put the rest of the revealed cards on the bottom of your library in any order.';
  check('Fathom Trawl compiles', comp(ft).supported);
  const t5 = base(); top(t5, 0, [SC('L1', 'Land'), SC('A', 'Instant'), SC('B', 'Instant'), SC('L2', 'Land'), SC('C', 'Instant'), SC('Next', 'Instant')]); const h5 = hand(t5), n5 = t5.P(0).deck.remainingLibrary.length; run(t5, ft);
  const lib5 = t5.P(0).deck.remainingLibrary;
  check('Fathom Trawl: the three nonland cards in hand, the two lands go to the bottom', hand(t5) === h5 + 3 && ['A', 'B', 'C'].every(n => names(t5, 0, 'hand').includes(n)) && lib5.length === n5 - 3 && ['L1', 'L2'].every(n => lib5.slice(-2).some(c => t5.game.cardDefinitions[c.definitionId]?.name === n)) && t5.game.cardDefinitions[lib5[0].definitionId]?.name === 'Next', JSON.stringify([names(t5, 0, 'hand').slice(-3), lib5.length, n5]));
}

section('reveal until … with a rider on that card\'s mana value');
{
  const ee = 'Choose any target. Reveal cards from the top of your library until you reveal a nonland card. Test Card deals damage equal to that card\'s mana value to that permanent or player. Put the revealed cards on the bottom of your library in any order.';
  const r = comp(ee); check('Erratic Explosion compiles with one any-target choice', r.supported && r.requirements.length === 1 && r.requirements[0].scope === 'any target', JSON.stringify(r));
  const t = base(); top(t, 0, [SC('L1', 'Land'), SC('Big', 'Sorcery', '', { cmc: 3 }), SC('Next', 'Instant')]); const h0 = hand(t), l1 = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('3 damage to the chosen player, hand unchanged, both revealed cards on the bottom', t.P(1).life === l1 - 3 && hand(t) === h0 && t.P(0).deck.remainingLibrary.slice(-2).length === 2 && t.game.cardDefinitions[t.P(0).deck.remainingLibrary[0].definitionId]?.name === 'Next', `${l1} -> ${t.P(1).life}`);
  const er = 'Choose any target. Reveal cards from the top of your library until you reveal a nonland card. Test Card deals damage equal to that card\'s mana value to that permanent or player. Put the nonland card into your hand and the rest on the bottom of your library in any order.';
  const r2 = comp(er); check('Explosive Revelation compiles', r2.supported);
  const t2 = base(); top(t2, 0, [SC('L1', 'Land'), SC('Big', 'Sorcery', '', { cmc: 2 })]); const h2 = hand(t2), l2 = t2.P(1).life;
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, [r2.requirements[0].bind]: t2.P(1).playerId });
  check('Explosive Revelation: 2 damage and the nonland card to hand', t2.P(1).life === l2 - 2 && hand(t2) === h2 + 1, `${l2} -> ${t2.P(1).life}, hand ${h2} -> ${hand(t2)}`);

  const gm = 'Reveal cards from the top of your library until you reveal a nonland card. This creature gets +X/+0 until end of turn, where X is that card\'s mana value. Put the revealed cards on the bottom of your library in any order.';
  const r3 = comp(gm, 'Goblin Machinist'); check('Goblin Machinist compiles', r3.supported, JSON.stringify(r3.unsupported));
  const t3 = base(); const src = mk(t3, 0, 'battlefield', SC('Goblin Machinist', 'Creature — Goblin', '', { p: 0, t: 5 })); top(t3, 0, [SC('L', 'Land'), SC('Five', 'Sorcery', '', { cmc: 5 })]);
  const def = () => t3.game.cardDefinitions[src.definitionId];
  applyEffects(t3.game, t3.P(0).playerId, r3.effects, { sourceId: src.instanceId });
  check('Goblin Machinist gets +5/+0', effectivePower(src, def(), t3.game) === 5, String(effectivePower(src, def(), t3.game)));

  const em = 'Choose target creature. Reveal cards from the top of your library until you reveal a nonland card. That creature gets +X/-X until end of turn, where X is that card\'s mana value. Put all cards revealed this way on the bottom of your library in any order.';
  const r4 = comp(em, 'Erratic Mutation'); check('Erratic Mutation compiles with a creature target', r4.supported && r4.requirements.length === 1, JSON.stringify(r4));
  const t4 = base(); const v = mk(t4, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 3, t: 3 })); top(t4, 0, [SC('Three', 'Sorcery', '', { cmc: 3 })]);
  applyEffects(t4.game, t4.P(0).playerId, r4.effects, { sourceId: null, [r4.requirements[0].bind]: v.instanceId });
  check('the 3/3 gets +3/-3 and dies', !t4.P(1).deck.battlefield.some(c => c.instanceId === v.instanceId));

  const cb = 'Reveal cards from the top of your library until you reveal a land card. Test Card deals damage equal to the number of nonland cards revealed this way to any target. If the revealed land card was a Mountain, Test Card deals double that damage instead. Put the revealed cards on the bottom of your library in any order.';
  const r5 = comp(cb); check('Goblin Charbelcher compiles with an any-target choice', r5.supported && r5.requirements.length === 1, JSON.stringify(r5));
  for (const [land, dmg] of [['Basic Land — Mountain', 4], ['Basic Land — Forest', 2]]) {
    const tt = base(); top(tt, 0, [SC('A', 'Instant'), SC('B', 'Instant'), SC('Land', land), SC('Next', 'Instant')]); const lf = tt.P(1).life;
    applyEffects(tt.game, tt.P(0).playerId, r5.effects, { sourceId: null, [r5.requirements[0].bind]: tt.P(1).playerId });
    check(`Charbelcher: two nonland cards then ${land.split('— ')[1]}: ${dmg} damage`, tt.P(1).life === lf - dmg, `${lf} -> ${tt.P(1).life}`);
  }
}

section('reveal until two land cards (U.S.S. Voyager)');
{
  const tx = 'Reveal cards from the top of your library until you reveal two land cards. Put those land cards onto the battlefield tapped and the rest on the bottom of your library in a random order.';
  check('compiles', comp(tx).supported);
  const t = base(); top(t, 0, [SC('A', 'Instant'), SC('LandOne', 'Land'), SC('B', 'Instant'), SC('LandTwo', 'Land'), SC('Next', 'Instant')]); const bf0 = t.P(0).deck.battlefield.length; run(t, tx);
  const bf = t.P(0).deck.battlefield.slice(bf0);
  check('the two lands arrive tapped, A and B go to the bottom, Next is on top', bf.length === 2 && bf.every(c => c.tapped) && t.game.cardDefinitions[t.P(0).deck.remainingLibrary[0].definitionId]?.name === 'Next' && t.P(0).deck.remainingLibrary.slice(-2).every(c => ['A', 'B'].includes(t.game.cardDefinitions[c.definitionId]?.name)), JSON.stringify(bf.map(c => [t.game.cardDefinitions[c.definitionId]?.name, c.tapped])));
}

section('another player reveals until …: Polymorph, Transmogrify, Destroy the Evidence, Balustrade Spy, Mirko Vosk');
{
  const nm = (t, c) => t.game.cardDefinitions[c.definitionId]?.name;
  const poly = 'Destroy target creature. It can\'t be regenerated. Its controller reveals cards from the top of their library until they reveal a creature card. The player puts that card onto the battlefield, then shuffles all other cards revealed this way into their library.';
  const r = comp(poly, 'Polymorph'); check('Polymorph compiles, one creature target', r.supported && r.requirements.length === 1, JSON.stringify(r.unsupported));
  const t = base(); const victim = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 2 }));
  top(t, 1, [SC('L', 'Land'), SC('Spell', 'Instant'), SC('Dragon', 'Creature — Dragon', '', { p: 5, t: 5 }), SC('Next', 'Instant')]);
  const lib1 = t.P(1).deck.remainingLibrary.length, l0 = t.P(0).deck.battlefield.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: victim.instanceId });
  const bf1 = t.P(1).deck.battlefield;
  check('the victim is gone and its controller (not the caster) got the Dragon', !bf1.some(c => c.instanceId === victim.instanceId) && bf1.some(c => nm(t, c) === 'Dragon') && !t.P(0).deck.battlefield.some(c => nm(t, c) === 'Dragon'), JSON.stringify(bf1.map(c => nm(t, c))));
  const dragon = bf1.find(c => nm(t, c) === 'Dragon');
  check('the Dragon is controlled by the victim\'s controller', !dragon.controllerId || dragon.controllerId === t.P(1).playerId);
  check('the revealed land and spell went back into the library (shuffled), the Dragon left it', t.P(1).deck.remainingLibrary.length === lib1 - 1 && t.P(1).deck.remainingLibrary.filter(c => ['L', 'Spell'].includes(nm(t, c))).length === 2);

  const trans = 'Exile target creature. That creature\'s controller reveals cards from the top of their library until they reveal a creature card. That player puts that card onto the battlefield, then shuffles the rest into their library.';
  const r2 = comp(trans, 'Transmogrify'); check('Transmogrify compiles', r2.supported);
  const t2 = base(); const own = mk(t2, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 })); top(t2, 0, [SC('Elf', 'Creature — Elf', '', { p: 1, t: 1 }), SC('Next', 'Instant')]);
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, [r2.requirements[0].bind]: own.instanceId });
  check('exiling your own creature: you get the next creature from your library', t2.P(0).deck.battlefield.some(c => nm(t2, c) === 'Elf') && !t2.P(0).deck.battlefield.some(c => c.instanceId === own.instanceId));

  const de = 'Destroy target land. Its controller reveals cards from the top of their library until they reveal a land card, then puts those cards into their graveyard.';
  const r3 = comp(de, 'Destroy the Evidence'); check('Destroy the Evidence compiles', r3.supported);
  const t3 = base(); const land = mk(t3, 1, 'battlefield', SC('Their Land', 'Land')); top(t3, 1, [SC('S', 'Instant'), SC('S2', 'Instant'), SC('L2', 'Land'), SC('Next', 'Instant')]); const g1 = t3.P(1).deck.graveyard.length;
  applyEffects(t3.game, t3.P(0).playerId, r3.effects, { sourceId: null, [r3.requirements[0].bind]: land.instanceId });
  check('the land and the three revealed cards are in its controller\'s graveyard, Next stays on top', t3.P(1).deck.graveyard.length === g1 + 4 && nm(t3, t3.P(1).deck.remainingLibrary[0]) === 'Next', `${g1} -> ${t3.P(1).deck.graveyard.length}`);

  const bs = 'Target player reveals cards from the top of their library until they reveal a land card, then puts those cards into their graveyard.';
  const r4 = comp(bs, 'Balustrade Spy'); check('Balustrade Spy compiles with a player target', r4.supported && r4.requirements[0].kind === 'player');
  const t4 = base(); top(t4, 1, [SC('S', 'Instant'), SC('L2', 'Land'), SC('Next', 'Instant')]); const g4 = t4.P(1).deck.graveyard.length, g4me = t4.P(0).deck.graveyard.length;
  applyEffects(t4.game, t4.P(0).playerId, r4.effects, { sourceId: null, [r4.requirements[0].bind]: t4.P(1).playerId });
  check('only the target player mills (2 cards)', t4.P(1).deck.graveyard.length === g4 + 2 && t4.P(0).deck.graveyard.length === g4me);

  const mv = 'That player reveals cards from the top of their library until they reveal four land cards, then puts those cards into their graveyard.';
  const r5 = comp(mv, 'Mirko Vosk'); check('Mirko Vosk compiles', r5.supported);
  const t5 = base(); top(t5, 1, [SC('A', 'Land'), SC('B', 'Instant'), SC('C', 'Land'), SC('D', 'Land'), SC('E', 'Land'), SC('Next', 'Instant')]); const g5 = t5.P(1).deck.graveyard.length;
  applyEffects(t5.game, t5.P(0).playerId, r5.effects, { sourceId: null, eventPlayer: t5.P(1).playerId });
  check('the damaged player (eventPlayer) puts five cards into their graveyard', t5.P(1).deck.graveyard.length === g5 + 5 && nm(t5, t5.P(1).deck.remainingLibrary[0]) === 'Next', `${g5} -> ${t5.P(1).deck.graveyard.length}`);
}

section('flip several coins: Goblin Traprunner, Two-Headed Giant, Flock of Rabid Sheep');
{
  const realRandom = Math.random, seq = vals => { let k = 0; Math.random = () => vals[k++ % vals.length]; };
  const nm = (t, c) => t.game.cardDefinitions[c.definitionId]?.name;
  const tr = 'Flip three coins. For each flip you win, create a 1/1 red Goblin creature token that\'s tapped and attacking.';
  check('Traprunner compiles', comp(tr, 'Goblin Traprunner').supported);
  for (const [vals, want] of [[[0.1, 0.9, 0.1], 2], [[0.9, 0.9, 0.9], 0], [[0.1, 0.1, 0.1], 3]]) {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Goblin Traprunner', 'Creature — Goblin', '', { p: 2, t: 2 })); seq(vals);
    run(t, tr, { sourceId: src.instanceId }, 'Goblin Traprunner'); Math.random = realRandom;
    const gobs = t.P(0).deck.battlefield.filter(c => nm(t, c) === 'Goblin');
    check(`${want} flips won: ${want} Goblin tokens`, gobs.length === want && gobs.every(c => c.tapped), `${gobs.length}`);
  }
  const gi = 'Flip two coins. If both coins come up heads, this creature gains double strike until end of turn. If both coins come up tails, this creature gains menace until end of turn.';
  check('Two-Headed Giant compiles', comp(gi, 'Two-Headed Giant').supported);
  const kw = (t, c, k) => JSON.stringify([c.temporaryEffects, c.grantedKeywords, c.keywordsGranted]).includes(k);
  for (const [vals, want] of [[[0.1, 0.1], 'double strike'], [[0.9, 0.9], 'menace'], [[0.1, 0.9], null]]) {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Two-Headed Giant', 'Creature — Giant', '', { p: 4, t: 4 })); seq(vals);
    run(t, gi, { sourceId: src.instanceId }, 'Two-Headed Giant'); Math.random = realRandom;
    const ds = kw(t, src, 'double strike'), mn = kw(t, src, 'menace');
    check(`${JSON.stringify(vals)}: ${want || 'no keyword'}`, want === 'double strike' ? ds && !mn : want === 'menace' ? mn && !ds : !ds && !mn, JSON.stringify(src.temporaryEffects));
  }
  const fl = 'Flip X coins. For each flip you win, create a 2/2 green Sheep creature token named Rabid Sheep.';
  const rf = comp(fl, 'Flock of Rabid Sheep'); check('Flock compiles with an X choice', rf.supported && rf.requirements.some(q => q.bind === 'X'), JSON.stringify(rf.requirements));
  const t = base(); seq([0.1, 0.1, 0.9, 0.1]); applyEffects(t.game, t.P(0).playerId, rf.effects, { sourceId: null, X: 4 }); Math.random = realRandom;
  check('X = 4, three wins: three Rabid Sheep', t.P(0).deck.battlefield.filter(c => nm(t, c) === 'Rabid Sheep').length === 3);
}

section('counter with a destination: Memory Lapse, Lapse of Certainty, Faerie Trickery');
{
  const nm = (t, c) => t.game.cardDefinitions[c.definitionId]?.name;
  const spellOn = (t, scry) => { const c = mk(t, 1, 'hand', scry); t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(c), 1); c.zone = 'stack'; t.game.stack = [{ id: 'st1', kind: 'spell', card: c, controllerId: t.P(1).playerId, label: scry.name }]; return c; };
  const ml = 'Counter target spell. If that spell is countered this way, put it on top of its owner\'s library instead of into that player\'s graveyard.';
  const r = comp(ml, 'Memory Lapse'); check('Memory Lapse compiles with a spell target', r.supported && r.requirements[0].kind === 'stack-target', JSON.stringify(r));
  const t = base(); const c = spellOn(t, SC('Their Spell', 'Sorcery'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: 'st1' });
  check('the spell is countered and is the top card of its owner\'s library, not in the graveyard', t.game.stack.length === 0 && t.P(1).deck.remainingLibrary[0] === c && !t.P(1).deck.graveyard.includes(c) && c.zone === 'library', `${c.zone}`);
  const ft = 'Counter target non-Faerie spell. If that spell is countered this way, exile it instead of putting it into its owner\'s graveyard.';
  const r2 = comp(ft, 'Faerie Trickery'); check('Faerie Trickery compiles, filter non-Faerie', r2.supported && r2.requirements[0].spellFilter === 'nonfaerie', JSON.stringify(r2.requirements));
  const t2 = base(); const c2 = spellOn(t2, SC('Their Spell', 'Sorcery'));
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, [r2.requirements[0].bind]: 'st1' });
  check('exiled instead of the graveyard', t2.P(1).deck.exile.includes(c2) && !t2.P(1).deck.graveyard.includes(c2));
}

section('Thundermaw Hellkite: damage to the opposing fliers, then tap those creatures');
{
  const tx = 'It deals 1 damage to each creature with flying your opponents control. Tap those creatures.';
  const r = comp(tx, 'Thundermaw Hellkite'); check('compiles', r.supported && r.requirements.length === 0, JSON.stringify(r.unsupported));
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Thundermaw Hellkite', 'Creature — Dragon', '', { p: 5, t: 5, keywords: ['Flying'] }));
  const bird = mk(t, 1, 'battlefield', SC('Bird', 'Creature — Bird', '', { p: 1, t: 3, keywords: ['Flying'] })), tiny = mk(t, 1, 'battlefield', SC('Sprite', 'Creature — Faerie', '', { p: 1, t: 1, keywords: ['Flying'] }));
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), mine = mk(t, 0, 'battlefield', SC('My Bird', 'Creature — Bird', '', { p: 1, t: 3, keywords: ['Flying'] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
  check('the 1/3 flier is tapped and damaged, the 1/1 flier died', !!bird.tapped && Number(bird.damageMarked || 0) === 1 && !t.P(1).deck.battlefield.includes(tiny));
  check('a ground creature of the opponent and my own flier are untouched', !bear.tapped && !mine.tapped && Number(mine.damageMarked || 0) === 0 && Number(bear.damageMarked || 0) === 0);
}

section('Arjun / Mindmoil: hand to the bottom, draw that many');
{
  const tx = 'Put the cards in your hand on the bottom of your library in any order, then draw that many cards.';
  check('compiles', comp(tx, 'Mindmoil').supported);
  const t = base(); top(t, 0, [SC('N1', 'Instant'), SC('N2', 'Instant'), SC('N3', 'Instant')]);
  const old = [mk(t, 0, 'hand', SC('H1', 'Instant')), mk(t, 0, 'hand', SC('H2', 'Instant'))]; const lib0 = t.P(0).deck.remainingLibrary.length;
  run(t, tx, {}, 'Mindmoil'); const nm = c => t.game.cardDefinitions[c.definitionId]?.name;
  check('two cards in hand, the new ones drawn from the top, old ones at the bottom', hand(t) === 2 && lib0 + 2 - 2 === t.P(0).deck.remainingLibrary.length && ['N1', 'N2'].every(n => t.P(0).deck.hand.some(c => nm(c) === n)) && old.every(c => t.P(0).deck.remainingLibrary.slice(-2).includes(c)), JSON.stringify(t.P(0).deck.hand.map(nm)));
  const t2 = base(); const h = hand(t2); run(t2, tx, {}, 'Mindmoil'); check('empty hand: nothing happens', hand(t2) === h || h === 0);
}

done();
