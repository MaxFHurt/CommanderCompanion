// Phase 14 batch 8 (agent B): Heartwood tokens, "each opponent exiles the top card", "each opponent who can't", "If you don't / can't" after a
// milled pick, "Otherwise" after "If you do", "The damage can't be prevented", shuffling enchanted creature away, mana spent to cast.
// node tests/node/b126.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(26);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b126-def-${++uid}`;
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
const named = (t, i, n) => t.P(i).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === n);

section('Heartwood tokens');
{
  for (const s of ['Create a Heartwood token.', 'Create two tapped Heartwood tokens.']) check(`supported: ${s}`, comp(s).supported);
  const t = base(); run(t, 'Create two tapped Heartwood tokens.');
  const hw = named(t, 0, 'Heartwood');
  const d = t.game.cardDefinitions[hw[0]?.definitionId];
  check('two tapped Heartwood tokens, red and green artifacts', hw.length === 2 && hw.every(c => c.tapped) && d.colors.join() === 'R,G' && /Artifact/.test(d.typeLine), JSON.stringify(d));
  const a = analyzeDefinitionSupport(d);
  check('Heartwood has a supported mana ability', a && a.supported !== false, JSON.stringify(a)?.slice(0, 300));
  run(t, 'Create a Heartwood token.');
  check('one untapped Heartwood more', named(t, 0, 'Heartwood').filter(c => !c.tapped).length === 1);
}

section('Each opponent exiles the top card of their library');
{
  const t = base(); top(t, 1, [SC('Opp Top', 'Instant'), SC('Opp Two', 'Instant')]); top(t, 0, [SC('My Top', 'Instant')]);
  const l0 = t.P(0).deck.remainingLibrary.length, l1 = t.P(1).deck.remainingLibrary.length, e1 = t.P(1).deck.exile.length;
  run(t, 'Each opponent exiles the top card of their library.');
  check('the opponent exiles one card, I exile none', t.P(1).deck.remainingLibrary.length === l1 - 1 && t.P(1).deck.exile.length === e1 + 1 && t.P(0).deck.remainingLibrary.length === l0
    && t.game.cardDefinitions[t.P(1).deck.exile[t.P(1).deck.exile.length - 1].definitionId].name === 'Opp Top');
}

section('Each opponent who can\'t');
{
  const txt = 'Each opponent discards a card. For each opponent who can\'t, you draw a card.';
  check('compiles', comp(txt).supported);
  const t = base(); const h0 = t.P(0).deck.hand.length; run(t, txt);
  check('opponent has no cards: I draw', t.P(0).deck.hand.length === h0 + 1, `${h0} -> ${t.P(0).deck.hand.length}`);
  const t2 = base(); const c = mk(t2, 1, 'hand', SC('Spare', 'Instant')); const h2 = t2.P(0).deck.hand.length;
  run(t2, txt, { discardCards0: { [t2.P(1).playerId]: [c.instanceId] } });
  check('opponent discards: no draw', t2.P(0).deck.hand.length === h2 && t2.P(1).deck.hand.length === 0 && t2.P(1).deck.graveyard.includes(c));
  const t3 = base(); const l3 = t3.P(1).life; run(t3, 'Each opponent discards a card. Each opponent who can\'t loses 3 life.');
  check('empty hand: loses 3 life', t3.P(1).life === l3 - 3 && t3.P(0).life === 40, `${l3} -> ${t3.P(1).life}`);
  const t4 = base(); const c4 = mk(t4, 1, 'hand', SC('Spare', 'Instant')); const l4 = t4.P(1).life;
  run(t4, 'Each opponent discards a card. Each opponent who can\'t loses 3 life.', { discardCards0: { [t4.P(1).playerId]: [c4.instanceId] } });
  check('a card to discard: no life lost', t4.P(1).life === l4);
  const t5 = base(); const mine = mk(t5, 0, 'hand', SC('Mine', 'Instant')); const l5 = t5.P(1).life; const r5 = comp('Each player discards a card. Each opponent who can\'t loses 3 life.');
  check('each player: compiles', r5.supported);
  applyEffects(t5.game, t5.P(0).playerId, r5.effects, { sourceId: null, discardCards0: { [t5.P(0).playerId]: [mine.instanceId] } });
  check('Liliana: I discard, the empty-handed opponent loses 3', t5.P(1).life === l5 - 3 && t5.P(0).life === 40);
}

section('"If you don\'t" / "If you can\'t" after a pick from the milled cards');
{
  const txt = 'Mill three cards. You may put a land card from among the cards milled this way into your hand. If you don\'t, put a +1/+1 counter on this creature.';
  const r = comp(txt); check('compiles', r.supported, JSON.stringify(r.unsupported));
  const counters = c => c.counters?.['+1/+1'] || 0;
  for (const pick of [true, false]) {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Prowler', 'Creature — Bear', '', { p: 1, t: 1 }));
    top(t, 0, [SC('A', 'Instant'), SC('L', 'Land'), SC('C', 'Artifact')]);
    const land = t.P(0).deck.remainingLibrary[1];
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, dig0: { groups: [pick ? [land.instanceId] : []], rest: [] } });
    check(pick ? 'took the land: no counter, land in hand' : 'took nothing: a +1/+1 counter', pick ? counters(src) === 0 && t.P(0).deck.hand.includes(land) : counters(src) === 1);
  }
  { const t = base(); const src = mk(t, 0, 'battlefield', SC('Prowler', 'Creature — Bear', '', { p: 1, t: 1 })); top(t, 0, [SC('A', 'Instant'), SC('B', 'Instant'), SC('C', 'Artifact')]);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, dig0: { groups: [[]], rest: [] } });
    check('no land milled: a counter', counters(src) === 1); }
  const r2 = comp('Mill three cards. You may put a noncreature, nonland card from among the cards milled this way into your hand. If you don\'t, put a +1/+1 counter on this creature.');
  check('Fallaji Archaeologist wording compiles', r2.supported, JSON.stringify(r2.unsupported));
  const r3 = comp('Mill three cards. Put a land card from among the milled cards into your hand. If you can\'t, create a Treasure token.');
  check('Patient Naturalist wording compiles', r3.supported, JSON.stringify(r3.unsupported));
  for (const land of [true, false]) {
    const t = base(); top(t, 0, [SC('A', 'Instant'), SC(land ? 'L' : 'B', land ? 'Land' : 'Instant'), SC('C', 'Artifact')]);
    const pick = t.P(0).deck.remainingLibrary[1];
    applyEffects(t.game, t.P(0).playerId, r3.effects, { sourceId: null, dig0: { groups: [land ? [pick.instanceId] : []], rest: [] } });
    check(land ? 'a land milled: taken, no Treasure' : 'no land milled: a Treasure', named(t, 0, 'Treasure').length === (land ? 0 : 1));
  }
  check('"If you don\'t" after an unrelated clause is not read', !comp('Draw a card. If you don\'t, put a +1/+1 counter on this creature.').supported);
  check('"If you can\'t" after an optional pick is not read', !comp('Mill three cards. You may put a land card from among the cards milled this way into your hand. If you can\'t, create a Treasure token.').supported);
}

section('"Otherwise" after "You may sacrifice a Food. If you do, …"');
{
  const txt = 'You may sacrifice a Food. If you do, target creature gets +4/+4 until end of turn. Otherwise, that creature gets +2/+2 until end of turn.';
  const r = comp(txt, 'Pippin'); check('compiles', r.supported, JSON.stringify(r.unsupported));
  const cases = [['declines', false, false, 2], ['says yes but has no Food', true, false, 2], ['sacrifices a Food', true, true, 4]];
  for (const [label, yes, food, bonus] of cases) {
    const t = base(); const v = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    const f = food ? mk(t, 0, 'battlefield', SC('Food', 'Artifact — Food')) : null;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, mayDo0: yes, target0: v.instanceId, ...(f ? { cards0: [f.instanceId] } : {}) });
    const pe = (v.temporaryEffects || []).filter(e => e.kind === 'pump' || e.power != null).map(e => e.power);
    check(`${label}: +${bonus}/+${bonus}`, pe.length === 1 && pe[0] === bonus && (!food || !t.P(0).deck.battlefield.includes(f)), JSON.stringify(v.temporaryEffects));
  }
}

section('"The damage can\'t be prevented."');
{
  const txt = 'Test Card deals 5 damage to target white or blue creature. The damage can\'t be prevented.';
  const r = comp(txt); check('compiles', r.supported, JSON.stringify(r.unsupported));
  for (const unp of [true, false]) {
    const t = base(); const v = mk(t, 1, 'battlefield', SC('Wall', 'Creature — Wall', '', { p: 0, t: 9, colors: ['W'] }));
    t.game.damagePrevention = [{ targetId: v.instanceId, amount: 99, anyTarget: false }];
    const rr = comp(unp ? txt : 'Test Card deals 5 damage to target white or blue creature.');
    applyEffects(t.game, t.P(0).playerId, rr.effects, { sourceId: null, target0: v.instanceId });
    check(unp ? 'unpreventable: 5 damage dealt through the shield' : 'plain damage is prevented', unp ? Number(v.damageMarked || 0) === 5 : Number(v.damageMarked || 0) === 0, `${v.damageMarked}`);
    check('the effect ends with the spell', t.game.unpreventableTurn !== t.game.turnNumber || t.game.unpreventableTurn === undefined && false || t.game.unpreventableTurn == null, `${t.game.unpreventableTurn}`);
  }
}

section('Shuffle enchanted creature into its owner\'s library');
{
  const r = comp('Shuffle enchanted creature into its owner\'s library.'); check('compiles', r.supported);
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 2 }));
  const aura = mk(t, 0, 'battlefield', SC('Curse Aura', 'Enchantment — Aura', 'Enchant creature'));
  v.attachedTo = null; aura.attachedTo = v.instanceId;
  const l1 = t.P(1).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: aura.instanceId, __attached: v.instanceId });
  check('the creature is in its owner\'s library, not on the battlefield', !t.P(1).deck.battlefield.includes(v) && t.P(1).deck.remainingLibrary.some(c => c.instanceId === v.instanceId) && t.P(1).deck.remainingLibrary.length === l1 + 1);
}

section('Mana spent to cast that spell');
{
  const r = comp('This creature gets +X/+0 until end of turn, where X is the amount of mana spent to cast that spell.');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const w = mk(t, 0, 'battlefield', SC('Manawurm', 'Creature — Wurm', '', { p: 4, t: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: w.instanceId, eventManaSpent: 5 });
  const pw = (w.temporaryEffects || []).map(e => e.power);
  check('+5/+0 for a spell with 5 mana spent', pw.length === 1 && Number(pw[0]) === 5, JSON.stringify(w.temporaryEffects));
}

section('Devoid / Changeling first line of a spell');
{
  check('Devoid line is not part of the effect', comp('Devoid (This card has no color.)\nTarget creature can\'t be blocked this turn.\nDraw a card.').supported);
  check('Changeling line too', comp('Changeling (This card is every creature type.)\nCreatures target player controls get +0/+1 and gain all creature types until end of turn.').supported);
  check('"Devoid" in the middle of a text is not dropped', !comp('Draw a card.\nDevoid\nExile target creature and target land.').supported);
}

section('"You may pay {B}. If you don\'t, …" and "You may sacrifice / discard …. If you don\'t, …"');
{
  const r = comp("You may pay {B}. If you don't, tap this creature and it deals 2 damage to you.", 'Demon');
  check('pay form compiles with an inverted may-pay', r.supported && r.effects[0].kind === 'may-pay' && r.effects[0].invert === true, JSON.stringify(r.effects));
  for (const paid of [true, false]) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Demon', 'Creature — Demon', '', { p: 6, t: 6 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId, mayPaid: paid });
    check(paid ? 'paid: untouched' : 'not paid: tapped and 2 damage to me', paid ? !c.tapped && t.P(0).life === 40 : c.tapped && t.P(0).life === 38, `${c.tapped} ${t.P(0).life}`);
  }
  const r2 = comp("You may sacrifice an artifact. If you don't, tap this creature and it deals 2 damage to you.", 'Demon');
  check('sacrifice form compiles', r2.supported, JSON.stringify(r2.unsupported));
  const cases = [['declines', false, true], ['says yes with an artifact', true, true], ['says yes with no artifact', true, false]];
  for (const [label, yes, has] of cases) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Demon', 'Creature — Demon', '', { p: 6, t: 6 }));
    const a = has ? mk(t, 0, 'battlefield', SC('Relic', 'Artifact')) : null;
    applyEffects(t.game, t.P(0).playerId, r2.effects, { sourceId: c.instanceId, mayDo0: yes, ...(a && yes ? { cards0: [a.instanceId] } : {}) });
    const sacked = a && !t.P(0).deck.battlefield.includes(a), punished = c.tapped && t.P(0).life === 38;
    check(`${label}: ${yes && has ? 'sacrificed, no penalty' : 'penalty'}`, yes && has ? sacked && !punished && !c.tapped : punished && !sacked, `${c.tapped} ${t.P(0).life} ${sacked}`);
  }
  const r3 = comp("You may discard a card. If you don't, sacrifice this creature and draw a card.", 'Paladin');
  check('discard form compiles', r3.supported, JSON.stringify(r3.unsupported));
  for (const yes of [true, false]) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Paladin', 'Creature — Human', '', { p: 4, t: 4 })); const h = mk(t, 0, 'hand', SC('Spare', 'Instant'));
    applyEffects(t.game, t.P(0).playerId, r3.effects, { sourceId: c.instanceId, mayDo0: yes, ...(yes ? { discardCards0: [h.instanceId] } : {}) });
    check(yes ? 'discarded: Paladin stays' : 'kept the card: Paladin sacrificed, a card drawn', yes ? t.P(0).deck.battlefield.includes(c) && t.P(0).deck.graveyard.includes(h) : !t.P(0).deck.battlefield.includes(c) && t.P(0).deck.hand.length === 2);
  }
  const r4 = comp("You may sacrifice a creature. If you do, put a +1/+1 counter on this creature. If you don't, remove a +1/+1 counter from this creature.", 'Crovax');
  check('Crovax: three sentences compile', r4.supported, JSON.stringify(r4.unsupported));
  for (const yes of [true, false]) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Crovax', 'Creature — Vampire', '', { p: 4, t: 4 })); c.counters = { '+1/+1': 4 }; const f = mk(t, 0, 'battlefield', SC('Fodder', 'Creature — Bear', '', { p: 1, t: 1 }));
    const yn = r4.requirements.find(q => q.kind === 'yes-no')?.bind || 'mayDo0', pick = r4.requirements.find(q => q.kind === 'card-selection')?.bind || 'cards0';   // batch 13: read by effects-b123A (its own bind names)
    applyEffects(t.game, t.P(0).playerId, r4.effects, { sourceId: c.instanceId, [yn]: yes, ...(yes ? { [pick]: [f.instanceId] } : {}) });
    check(yes ? 'sacrificed a creature: 5 counters' : 'declined: 3 counters', c.counters['+1/+1'] === (yes ? 5 : 3), JSON.stringify(c.counters));
  }
  check('"If you don\'t" after a plain instruction is not read', !comp("Draw a card. If you don't, tap this creature.").supported);
}

section('Goad each creature target player controls');
{
  const r = comp('Goad each creature target player controls.'); check('compiles with a player target', r.supported && r.requirements[0]?.kind === 'player', JSON.stringify(r.requirements));
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); const l = mk(t, 1, 'battlefield', SC('Forest', 'Land')); const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId });
  const goaded = c => (c.temporaryEffects || []).some(e => e.kind === 'goad');
  check('their creature is goaded; their land and my creature are not', goaded(a) && !goaded(l) && !goaded(mine));
}
section('Hellrider: damage to what the attacking creature attacks');
{
  const r = comp("This creature deals 1 damage to the player or planeswalker it's attacking.", 'Hellrider'); check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const h = mk(t, 0, 'battlefield', SC('Hellrider', 'Creature — Devil', '', { p: 3, t: 3 })); const g = mk(t, 0, 'battlefield', SC('Goblin', 'Creature — Goblin', '', { p: 1, t: 1 }));
  t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: g.instanceId, defenderId: t.P(1).playerId, targetId: null }], defenders: [t.P(1).playerId] };
  const l1 = t.P(1).life; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: h.instanceId, eventCard: g.instanceId });
  check('another creature attacks, Hellrider is home: the defending player takes 1', t.P(1).life === l1 - 1 && t.P(0).life === 40, `${l1} -> ${t.P(1).life}`);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: h.instanceId, eventCard: h.instanceId });
  check('the trigger\'s creature is not attacking: nothing happens', t.P(1).life === l1 - 1);
}
section('Life lost / spells cast this turn, mill half');
{
  const r = comp("You gain life equal to the life you've lost this turn.", 'Korlis'); check('Children of Korlis compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const g = t.game;
  const onEvent = e => queueTriggers(g, e);   // the game's event pipeline (it keeps the per-turn tallies)
  run(t, 'Test Card deals 3 damage to you.', { onEvent }); run(t, 'You lose 2 life.', { onEvent });
  const l0 = t.P(0).life; applyEffects(g, t.P(0).playerId, r.effects, { sourceId: null });
  check('3 damage and 2 life lost: gains 5', t.P(0).life === l0 + 5, `${l0} -> ${t.P(0).life}`);
  const t2 = base(); const l2 = t2.P(0).life; applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('nothing lost this turn: gains 0', t2.P(0).life === l2);
}
{
  const rug = comp("They lose 1 life for each spell they've cast this turn.", 'Rug'), liz = comp("This creature deals damage to that player equal to the number of noncreature spells they've cast this turn.", 'Lizard');
  check('Rug and Lizard compile', rug.supported && liz.supported, JSON.stringify([rug.unsupported, liz.unsupported]));
  const t = base(); const opp = t.P(1); opp.counters = { ...(opp.counters || {}), castThisTurn: [{ typeLine: 'Instant' }, { typeLine: 'Creature — Bear' }, { typeLine: 'Sorcery' }] };
  const src = mk(t, 0, 'battlefield', SC('Lizard', 'Creature — Lizard', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, rug.effects, { sourceId: src.instanceId, eventPlayer: opp.playerId });
  check('Rug: the caster who cast 3 spells loses 3, the controller nothing', opp.life === 37 && t.P(0).life === 40, `${opp.life} ${t.P(0).life}`);
  applyEffects(t.game, t.P(0).playerId, liz.effects, { sourceId: src.instanceId, eventPlayer: opp.playerId });
  check('Lizard: 2 noncreature spells cast: 2 damage to that player', opp.life === 35 && t.P(0).life === 40, `${opp.life}`);
}
{
  const r = comp('Target player mills half their library, rounded up.'); check('Fleet Swallower compiles', r.supported && r.requirements[0]?.kind === 'player');
  for (const n of [7, 4]) {
    const t = base(); const lib = t.P(1).deck.remainingLibrary; lib.splice(n); const gy = t.P(1).deck.graveyard.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId });
    check(`${n} cards: mills ${Math.ceil(n / 2)}`, t.P(1).deck.remainingLibrary.length === n - Math.ceil(n / 2) && t.P(1).deck.graveyard.length === gy + Math.ceil(n / 2));
  }
}
section('Skullknocker Ogre: "If the player does, they draw a card"');
{
  const r = comp('That player discards a card at random. If the player does, they draw a card.'); check('compiles', r.supported, JSON.stringify(r.unsupported));
  for (const has of [true, false]) {
    const t = base(); const opp = t.P(1); if (has) mk(t, 1, 'hand', SC('Spare', 'Instant'));
    const lib0 = opp.deck.remainingLibrary.length, gy0 = opp.deck.graveyard.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventPlayer: opp.playerId });
    check(has ? 'discards the one card, then draws a card (the library shrinks)' : 'empty hand: no discard, no draw', has ? opp.deck.graveyard.length === gy0 + 1 && opp.deck.remainingLibrary.length === lib0 - 1 && opp.deck.hand.length === 1 : opp.deck.graveyard.length === gy0 && opp.deck.remainingLibrary.length === lib0, `${opp.deck.hand.length} ${opp.deck.graveyard.length - gy0} ${lib0 - opp.deck.remainingLibrary.length}`);
    check('I do not draw', t.P(0).deck.hand.length === 0);
  }
}
section('Voice of Resurgence token: as big as the number of creatures you control');
{
  const r = comp('Create a green and white Elemental creature token with "This token\'s power and toughness are each equal to the number of creatures you control."'); check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 0, 'battlefield', SC('Bear 2', 'Creature — Bear', '', { p: 2, t: 2 })); mk(t, 1, 'battlefield', SC('Their Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const tok = named(t, 0, 'Elemental')[0], d = t.game.cardDefinitions[tok.definitionId];
  check('3 of my creatures counting itself: a 3/3, green and white', effectivePower(tok, d, t.game) === 3 && effectiveToughness(tok, d, t.game) === 3 && d.colors.join() === 'G,W', `${effectivePower(tok, d, t.game)}/${effectiveToughness(tok, d, t.game)}`);
  mk(t, 0, 'battlefield', SC('Bear 3', 'Creature — Bear', '', { p: 2, t: 2 }));
  check('it grows with the count', effectivePower(tok, d, t.game) === 4);
}
section('Thor: exile from the graveyard, play it until the end of your next turn');
{
  const r = comp('Exile target Equipment, instant, or sorcery card from your graveyard. Until the end of your next turn, you may play that card.'); check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const sword = mk(t, 0, 'graveyard', SC('Blade', 'Artifact — Equipment'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, grave0: sword.instanceId });
  const c = t.P(0).deck.exile.find(x => x.instanceId === sword.instanceId);
  check('the card is exiled with a permission lasting through my next turn', !!c && c.playPermission?.until === 'next-turn' && c.playPermission.playerId === t.P(0).playerId && !c.playPermission.castOnly, JSON.stringify(c?.playPermission));
}
done();
