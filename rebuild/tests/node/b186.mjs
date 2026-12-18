// Phase 14 batch 28 (agent B): popular by-hand cards read exactly (effects-b138B.js).   node tests/node/b186.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard, resolveAmount } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { castModes, costChanges } from '../../src/game/casting.js';
import { analyzeDefinitionSupport, spellSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b186-def-${++uid}`;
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

const lib = (t, i) => t.P(i).deck.remainingLibrary;
const names = (t, i, zone) => t.P(i).deck[zone].map(c => t.game.cardDefinitions[c.definitionId]?.name);
const SOURCE = (t, i, text, name = 'Src', type = 'Artifact', x = {}) => mk(t, i, 'battlefield', SC(name, type, text, x));

section('Join the Dead: "Descend 4 —" label');
{
  const txt = "Target creature gets -5/-5 until end of turn.\nDescend 4 — That creature gets -10/-10 until end of turn instead if there are four or more permanent cards in your graveyard.";
  const r = comp(txt, 'Join the Dead'); check('compiles', r.supported && r.requirements.length === 1, JSON.stringify(r.unsupported));
  for (const n of [3, 4]) {
    const t = base(); const v = mk(t, 1, 'battlefield', SC('Titan', 'Creature — Giant', '', { p: 8, t: 8 }));
    for (let i = 0; i < n; i++) mk(t, 0, 'graveyard', SC(`G${i}`, 'Artifact'));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId });
    const alive = t.P(1).deck.battlefield.some(c => c.instanceId === v.instanceId);
    check(`${n} permanent cards: ${n >= 4 ? '-10/-10 kills the 8/8' : 'only -5/-5, the 8/8 lives'}`, alive === (n < 4));
  }
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Titan', 'Creature — Giant', '', { p: 8, t: 8 }));
  for (let i = 0; i < 4; i++) mk(t, 0, 'graveyard', SC(`I${i}`, 'Instant'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId });
  check('four instants are not permanent cards: only -5/-5', t.P(1).deck.battlefield.some(c => c.instanceId === v.instanceId));
}

section('Moment of Truth');
{
  const r = comp('Look at the top three cards of your library. Put one of those cards into your hand, one into your graveyard, and one on the bottom of your library.', 'Moment of Truth');
  check('compiles with one dig question', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'dig', JSON.stringify(r.unsupported));
  const t = base(); top(t, 0, [SC('A', 'Instant'), SC('B', 'Sorcery'), SC('C', 'Artifact')]);
  const [a, b, c] = lib(t, 0).slice(0, 3).map(x => x.instanceId); const h0 = hand(t), l0 = lib(t, 0).length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, dig0: { groups: [[b], [c], [a]], rest: [] } });
  check('B in hand, C in graveyard, A on the bottom', hand(t) === h0 + 1 && t.P(0).deck.hand.some(x => x.instanceId === b) && t.P(0).deck.graveyard.some(x => x.instanceId === c) && lib(t, 0).at(-1).instanceId === a, `${names(t, 0, 'graveyard')}`);
  check('library lost two cards', lib(t, 0).length === l0 - 2);
}

section('Inverter of Truth');
{
  const r = comp("Exile all cards from your library face down, then shuffle all cards from your graveyard into your library.", 'Inverter of Truth');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); mk(t, 0, 'graveyard', SC('G1', 'Instant')); mk(t, 0, 'graveyard', SC('G2', 'Sorcery')); const l0 = lib(t, 0).length, e0 = t.P(0).deck.exile.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('old library exiled, graveyard is the new library', t.P(0).deck.exile.length === e0 + l0 && lib(t, 0).length === 2 && t.P(0).deck.graveyard.length === 0, `${lib(t, 0).length} lib, ${t.P(0).deck.exile.length} exile`);
  check('the opponent is untouched', lib(t, 1).length > 0);
}

section('See Beyond');
{
  const r = comp('Draw two cards, then shuffle a card from your hand into your library.', 'See Beyond');
  check('compiles with a hand-card choice that includes the drawn cards', r.supported && r.requirements[0]?.kind === 'hand-card' && r.requirements[0].plusDraw === 2, JSON.stringify(r.requirements));
  const t = base(); top(t, 0, [SC('X', 'Instant'), SC('Y', 'Sorcery')]); const h0 = hand(t), l0 = lib(t, 0).length;
  const drawn = lib(t, 0)[0].instanceId;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, handShuffle0: drawn });
  check('net +1 card in hand, library back to -1', hand(t) === h0 + 1 && lib(t, 0).length === l0 - 1 && lib(t, 0).some(c => c.instanceId === drawn), `${h0}->${hand(t)} ${l0}->${lib(t, 0).length}`);
  const t2 = base(); const hp = mk(t2, 0, 'hand', SC('Held', 'Instant')).instanceId; const h2 = hand(t2); applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, handShuffle0: hp });
  check('a card that was already in hand can be the one shuffled in', lib(t2, 0).some(c => c.instanceId === hp) && hand(t2) === h2 + 1);
}

section('Abeyance');
{
  const r = comp("Until end of turn, target player can't cast instant or sorcery spells, and that player can't activate abilities that aren't mana abilities.\nDraw a card.", 'Abeyance');
  check('compiles with a player target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r.unsupported));
  const t = base(); const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('opponent is locked, caster is not; caster drew', t.game.castLocks.some(l => l.playerIds.includes(t.P(1).playerId) && l.onlyInstantSorcery) && !t.game.castLocks.some(l => l.playerIds.includes(t.P(0).playerId)) && t.game.abilityLocks.some(l => l.playerIds.includes(t.P(1).playerId)) && hand(t) === h0 + 1);
}

section('Tainted Aether');
{
  const r = comp('Its controller sacrifices a creature or land of their choice.', 'Tainted Aether');
  check('compiles', r.supported && r.requirements[0]?.playerBind === 'eventController', JSON.stringify(r.requirements));
  const t = base(); const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 }));
  const o1 = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), o2 = mk(t, 1, 'battlefield', SC('Wood', 'Land — Forest')), o3 = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventController: t.P(1).playerId, [r.requirements[0].bind]: [o2.instanceId] });
  const bf = t.P(1).deck.battlefield.map(c => c.instanceId);
  check('the entering creature\'s controller sacrifices the land they chose; nothing else of theirs or ours', !bf.includes(o2.instanceId) && bf.includes(o1.instanceId) && bf.includes(o3.instanceId) && t.P(0).deck.battlefield.some(c => c.instanceId === mine.instanceId));
  mk(t, 1, 'battlefield', SC('Wood2', 'Land — Forest'));
  let threw = false; try { applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventController: t.P(1).playerId, [r.requirements[0].bind]: [o3.instanceId] }); } catch (e) { threw = true; }
  check('an artifact is not a legal choice (and with two legal permanents a bad pick is refused)', threw);
}

section('Wilfred Mott');
{
  const txt = 'Put a time counter on this creature. Then look at the top X cards of your library, where X is the number of time counters on this creature. You may put a nonland permanent card with mana value 3 or less from among them onto the battlefield. Put the rest on the bottom of your library in a random order.';
  const r = comp(txt, 'Wilfred Mott'); check('compiles with no "Choose X" question', r.supported && !r.requirements.some(q => q.kind === 'number'), JSON.stringify(r.requirements.map(q => q.kind)));
  const t = base(); const w = SOURCE(t, 0, '', 'Wilfred Mott', 'Legendary Creature — Human Soldier', { p: 2, t: 2 }); w.counters = { time: 1 };
  top(t, 0, [SC('Land', 'Land'), SC('Cheap', 'Creature — Elf', '', { p: 1, t: 1 }), SC('Big', 'Creature — Giant', '', { p: 5, t: 5 })]);
  const l = lib(t, 0).slice(0, 3);
  const dreq = r.requirements.find(q => q.kind === 'dig'); check('the question sees two cards (1 counter + the new one)', resolveAmountForTest(t, dreq, w) === 2);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: w.instanceId, dig0: { groups: [[l[1].instanceId]], rest: [l[0].instanceId] } });
  check('counter added; the 2nd card (Cheap) is on the battlefield', w.counters.time === 2 && t.P(0).deck.battlefield.some(c => c.instanceId === l[1].instanceId), JSON.stringify(w.counters));
  check('the rest of the two looked-at cards went to the bottom; the third card is untouched', lib(t, 0).at(-1).instanceId === l[0].instanceId && lib(t, 0)[0].instanceId === l[2].instanceId);
}
function resolveAmountForTest(t, req, src) { return resolveAmount(t.game, t.P(0).playerId, req.amountExpr, { sourceId: src.instanceId }); }

section('Rootwire Amalgam');
{
  const r = comp("Create an X/X colorless Golem artifact creature token, where X is three times this creature's power. It gains haste until end of turn. Activate only as a sorcery.", 'Rootwire Amalgam');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const src = SOURCE(t, 0, '', 'Rootwire Amalgam', 'Artifact Creature — Golem', { p: 2, t: 3 });
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
  const tok = t.P(0).deck.battlefield.find(c => t.game.cardDefinitions[c.definitionId]?.name === 'Golem');
  check('a 6/6 Golem with haste', tok && effectivePower(tok, t.game.cardDefinitions[tok.definitionId], t.game) === 6 && hasKeyword(tok, t.game.cardDefinitions[tok.definitionId], 'haste', t.game), tok ? String(effectivePower(tok, t.game.cardDefinitions[tok.definitionId], t.game)) : 'no token');
}

section('Aligned Hedron Network');
{
  const r = comp('Exile all creatures with power 5 or greater until this artifact leaves the battlefield.', 'Aligned Hedron Network');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const net = SOURCE(t, 0, '', 'Aligned Hedron Network');
  const big = mk(t, 0, 'battlefield', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 })), obig = mk(t, 1, 'battlefield', SC('Their Big', 'Creature — Giant', '', { p: 7, t: 7 })), small = mk(t, 1, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 4, t: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: net.instanceId });
  const on = (i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
  check('power 5+ creatures of both players are exiled; the 4/4 stays', !on(0, big) && !on(1, obig) && on(1, small), JSON.stringify([on(0, big), on(1, obig), on(1, small)]));
  moveCard(t.game, net.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  check('when the artifact leaves, they return under their owners\' control', on(0, big) && on(1, obig), JSON.stringify([on(0, big), on(1, obig)]));
}

section('Quag Feast');
{
  const r = comp('Choose target creature, planeswalker, or Vehicle. Mill two cards, then destroy the chosen permanent if its mana value is less than or equal to the number of cards in your graveyard.', 'Quag Feast');
  check('compiles with one target', r.supported && r.requirements.length === 1, JSON.stringify(r.unsupported));
  for (const [mv, gy, dies] of [[3, 1, true], [4, 1, false], [2, 0, true], [3, 0, false], [0, 0, true]]) {
    const t = base(); const v = mk(t, 1, 'battlefield', { ...SC('Victim', 'Creature — Bear', '', { p: 2, t: 2 }), cmc: mv, mana_cost: `{${mv}}` });
    for (let i = 0; i < gy; i++) mk(t, 0, 'graveyard', SC(`G${i}`, 'Instant'));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: v.instanceId });
    const alive = t.P(1).deck.battlefield.some(c => c.instanceId === v.instanceId);
    check(`MV ${mv}, ${gy} in graveyard + 2 milled: ${dies ? 'destroyed' : 'survives'}`, alive === !dies, `gy ${t.P(0).deck.graveyard.length}`);
  }
}

section('Talus Paladin');
{
  const r = comp('You may have Allies you control gain lifelink until end of turn, and you may put a +1/+1 counter on this creature.', 'Talus Paladin');
  check('compiles with two yes/no questions', r.supported && r.requirements.length === 2 && r.requirements.every(q => q.kind === 'yes-no'), JSON.stringify(r.unsupported));
  for (const [a, b] of [[true, false], [false, true], [false, false]]) {
    const t = base(); const pal = SOURCE(t, 0, '', 'Talus Paladin', 'Creature — Human Knight Ally', { p: 3, t: 3 });
    const ally = mk(t, 0, 'battlefield', SC('Ally2', 'Creature — Kor Ally', '', { p: 1, t: 1 })), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: pal.instanceId, [r.requirements[0].bind]: a, [r.requirements[1].bind]: b });
    const ll = c => hasKeyword(c, t.game.cardDefinitions[c.definitionId], 'lifelink', t.game);
    check(`lifelink ${a}, counter ${b}`, ll(ally) === a && ll(pal) === a && !ll(bear) && (pal.counters?.['+1/+1'] || 0) === (b ? 1 : 0), JSON.stringify([ll(ally), ll(pal), ll(bear), pal.counters]));
  }
}
section('Allies plural');
check('"Allies you control" reads the Ally type', JSON.stringify(comp('Allies you control gain lifelink until end of turn.').effects).includes('anysub:Ally"'));

section('Triggers through the real event path');
{
  const t = base();
  const aeth = SOURCE(t, 0, 'Whenever a creature enters, its controller sacrifices a creature or land of their choice.', 'Tainted Aether', 'Enchantment');
  const c = mk(t, 1, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  t.game.pendingTriggers = [];
  moveCard(t.game, c.instanceId, 'battlefield', { controllerId: t.P(1).playerId, onEvent: e => queueTriggers(t.game, e) });
  const tr = t.game.pendingTriggers.find(x => x.sourceId === aeth.instanceId);
  check('Tainted Aether triggers when an opponent\'s creature enters', !!tr && tr.compiled?.supported, JSON.stringify(t.game.pendingTriggers.map(x => x.abilityText)));
  check('"its controller" is the entering creature\'s controller (the opponent)', tr && triggerBindings(t.game, tr).eventController === t.P(1).playerId, tr ? String(triggerBindings(t.game, tr).eventController) : '');
  const mine = mk(t, 0, 'hand', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 }));
  t.game.pendingTriggers = [];
  moveCard(t.game, mine.instanceId, 'battlefield', { controllerId: t.P(0).playerId, onEvent: e => queueTriggers(t.game, e) });
  const tr2 = t.game.pendingTriggers.find(x => x.sourceId === aeth.instanceId);
  check('and our own creature makes us the one who sacrifices', tr2 && triggerBindings(t.game, tr2).eventController === t.P(0).playerId);
}
{ // Abeyance: the lock really stops casting an instant but not a creature; activations of non-mana abilities
  const t = base(); const ab = comp("Until end of turn, target player can't cast instant or sorcery spells, and that player can't activate abilities that aren't mana abilities.\nDraw a card.", 'Abeyance');
  applyEffects(t.game, t.P(0).playerId, ab.effects, { sourceId: null, [ab.requirements[0].bind]: t.P(1).playerId });
  const lock = (type) => t.game.castLocks.find(l => l.turn === t.game.turnNumber && l.playerIds.includes(t.P(1).playerId) && !(l.noncreature && /\bCreature\b/i.test(type)) && !(l.onlyInstantSorcery && !/\b(?:Instant|Sorcery)\b/i.test(type)));
  check('the cast lock applies to Instant and Sorcery but not to Creature', !!lock('Instant') && !!lock('Sorcery') && !lock('Creature'));
}

const cnt = (t, i, name) => t.P(i).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === name).length;
section('Blight (Sourbread Auntie, Warren Torchmaster)');
{
  const r = comp('You may blight 2. If you do, create two 1/1 black and red Goblin creature tokens.', 'Sourbread Auntie');
  check('compiles with a yes/no and a creature choice', r.supported && r.requirements[0]?.kind === 'yes-no' && r.requirements[1]?.kind === 'card-selection', JSON.stringify(r.unsupported));
  for (const yes of [true, false]) {
    const t = base(); const src = SOURCE(t, 0, '', 'Sourbread Auntie', 'Creature — Goblin', { p: 3, t: 4 }); const other = mk(t, 0, 'battlefield', SC('Ox', 'Creature — Ox', '', { p: 4, t: 4 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [r.requirements[0].bind]: yes, [r.requirements[1].bind]: yes ? [other.instanceId] : [] });
    check(yes ? 'yes: two -1/-1 counters on the chosen creature, two Goblins' : 'no: nothing happens', yes ? other.counters?.['-1/-1'] === 2 && !src.counters?.['-1/-1'] && cnt(t, 0, 'Goblin') === 2 : !other.counters?.['-1/-1'] && cnt(t, 0, 'Goblin') === 0, JSON.stringify(other.counters));
  }
  const rt = comp('You may blight 1. When you do, target creature gains haste until end of turn.', 'Warren Torchmaster');
  check('Torchmaster compiles with a target', rt.supported && rt.requirements.some(q => q.kind === 'target'), JSON.stringify(rt.unsupported));
  const t = base(); const src = SOURCE(t, 0, '', 'Warren Torchmaster', 'Creature — Goblin', { p: 3, t: 3 }); const foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Ox', '', { p: 1, t: 1 }));
  const tq = rt.requirements.find(q => q.kind === 'target');
  applyEffects(t.game, t.P(0).playerId, rt.effects, { sourceId: src.instanceId, [rt.requirements[0].bind]: true, [rt.requirements[1].bind]: [src.instanceId], [tq.bind]: foe.instanceId });
  check('one -1/-1 counter on the chosen creature, then the target gains haste', src.counters?.['-1/-1'] === 1 && hasKeyword(foe, t.game.cardDefinitions[foe.definitionId], 'haste', t.game));
}
section('Nessian Wilds Ravager');
{
  const r = comp("If tribute wasn't paid, you may have this creature fight another target creature.", 'Nessian Wilds Ravager');
  check('compiles', r.supported && r.requirements[0]?.kind === 'yes-no', JSON.stringify(r.unsupported));
  for (const [paid, yes, fights] of [[false, true, true], [true, true, false], [false, false, false]]) {
    const t = base(); const src = SOURCE(t, 0, '', 'Ravager', 'Creature — Hydra', { p: 6, t: 6 }); src.tributePaid = paid; const foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Ox', '', { p: 1, t: 1 }));
    const tq = r.requirements.find(q => q.kind === 'target');
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId, [r.requirements[0].bind]: yes, [tq.bind]: foe.instanceId });
    check(`tribute paid ${paid}, answer ${yes}: ${fights ? 'fights' : 'no fight'}`, (Number(foe.damageMarked || 0) === 6 || !t.P(1).deck.battlefield.some(c => c.instanceId === foe.instanceId)) === fights, String(foe.damageMarked));
  }
}
section('Skull Storm');
{
  const full = "When you cast this spell, copy it for each time you've cast your commander from the command zone this game.\nEach opponent sacrifices a creature of their choice. Each opponent who can't loses half their life, rounded up.";
  const def = scryfallToDefinition(SC('Skull Storm', 'Sorcery', full));
  check('the spell is automatic (the sentences arrive one at a time)', spellSupport(def).supported, JSON.stringify(spellSupport(def).reasons));
  const r = comp('Each opponent sacrifices a creature of their choice. Each opponent who can\'t loses half their life, rounded up.', 'Skull Storm');
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); t.P(1).life = 41;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: { [t.P(1).playerId]: [v.instanceId] } });
  check('an opponent with a creature sacrifices it and keeps their life', !t.P(1).deck.battlefield.some(c => c.instanceId === v.instanceId) && t.P(1).life === 41);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: {} });
  check('the opponent who now cannot loses half of 41, rounded up (21)', t.P(1).life === 20, String(t.P(1).life));
}
section('Spiteful Repossession');
{
  const r = comp('Spiteful Repossession deals damage to each opponent who controls more lands than you equal to the difference. Then create a number of Treasure tokens equal to the damage dealt this way.', 'Spiteful Repossession');
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const t = base(); for (let i = 0; i < 5; i++) mk(t, 1, 'battlefield', SC(`L${i}`, 'Land')); for (let i = 0; i < 2; i++) mk(t, 0, 'battlefield', SC(`M${i}`, 'Land'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('3 damage to the opponent with 3 more lands, and 3 Treasures', t.P(1).life === 37 && cnt(t, 0, 'Treasure') === 3, `${t.P(1).life} life, ${cnt(t, 0, 'Treasure')} treasures`);
  const t2 = base(); for (let i = 0; i < 2; i++) { mk(t2, 1, 'battlefield', SC(`L${i}`, 'Land')); mk(t2, 0, 'battlefield', SC(`M${i}`, 'Land')); }
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('equal lands: no damage, no Treasure', t2.P(1).life === 40 && cnt(t2, 0, 'Treasure') === 0);
}

section('Breathless Knight');
{
  const txt = 'Flying, lifelink\nWhenever this creature or another creature you control enters, if that creature entered from a graveyard or you cast it from a graveyard, put a +1/+1 counter on this creature.';
  const def = scryfallToDefinition(SC('Breathless Knight', 'Creature — Spirit Knight', txt, { p: 2, t: 2 }));
  check('the card is automatic', analyzeDefinitionSupport(def).triggers.every(x => x.supported), JSON.stringify(analyzeDefinitionSupport(def).unsupported));
  for (const zone of ['graveyard', 'hand']) {
    const t = base(); const kn = mk(t, 0, 'battlefield', SC('Breathless Knight', 'Creature — Spirit Knight', txt, { p: 2, t: 2 }));
    const c = mk(t, 0, zone, SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); t.game.pendingTriggers = [];
    moveCard(t.game, c.instanceId, 'battlefield', { controllerId: t.P(0).playerId, onEvent: e => queueTriggers(t.game, e) });
    const tr = t.game.pendingTriggers.find(x => x.sourceId === kn.instanceId && x.event?.sourceId === c.instanceId);
    check(`${zone}: the trigger is there`, !!tr);
    const b = { ...triggerBindings(t.game, tr) };
    applyEffects(t.game, t.P(0).playerId, tr.compiled.effects, b);
    check(zone === 'graveyard' ? 'from a graveyard: +1/+1 counter' : 'from hand: no counter', (kn.counters?.['+1/+1'] || 0) === (zone === 'graveyard' ? 1 : 0), JSON.stringify(kn.counters));
  }
}

section('Garruk Relentless');
{
  const r = comp('Garruk Relentless deals 3 damage to target creature. That creature deals damage equal to its power to him.', 'Garruk Relentless');
  check('compiles with one target', r.supported && r.requirements.length === 1, JSON.stringify(r.unsupported));
  const t = base(); const g = SOURCE(t, 0, '', 'Garruk Relentless', 'Legendary Planeswalker — Garruk'); g.counters = { loyalty: 3 };
  const v = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 4, t: 5 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: g.instanceId, [r.requirements[0].bind]: v.instanceId });
  check('the Ogre has 3 damage; Garruk lost 4 loyalty (the creature\'s power, not his)', Number(v.damageMarked || 0) === 3 && (g.counters.loyalty ?? 0) <= 0 || t.P(0).deck.graveyard.some(c => c.instanceId === g.instanceId), JSON.stringify([v.damageMarked, g.counters]));
}

section('Drag to the Underworld');
{
  const txt = 'This spell costs {X} less to cast, where X is your devotion to black. (Each {B} in the mana costs of permanents you control counts toward your devotion to black.)\nDestroy target creature.';
  const def = scryfallToDefinition(SC('Drag to the Underworld', 'Instant', txt));
  check('the spell reads (the cost line is applied when casting)', spellSupport(def).supported, JSON.stringify(spellSupport(def).reasons));
  const t = base();
  check('no permanents: no reduction', costChanges(t.game, t.P(0), def, null).delta === 0);
  mk(t, 0, 'battlefield', { ...SC('Pitlord', 'Creature — Demon', '', { p: 2, t: 2 }), mana_cost: '{2}{B}{B}' });
  mk(t, 0, 'battlefield', { ...SC('Dark Ritual', 'Artifact', ''), mana_cost: '{B}' });
  mk(t, 1, 'battlefield', { ...SC('Theirs', 'Creature — Demon', '', { p: 2, t: 2 }), mana_cost: '{B}{B}{B}' });
  mk(t, 0, 'battlefield', { ...SC('Green', 'Creature — Elf', '', { p: 2, t: 2 }), mana_cost: '{G}{G}' });
  check('devotion to black 3 (only your black symbols): costs {3} less', costChanges(t.game, t.P(0), def, null).delta === -3, JSON.stringify(costChanges(t.game, t.P(0), def, null)));
}

section('Don & Leo, Problem Solvers');
{
  const r = comp("Exile up to one target artifact you control and up to one target creature you control. Then return them to the battlefield under their owners' control.", 'Don & Leo');
  check('compiles with two optional targets on different binds', r.supported && r.requirements.length === 2 && r.requirements[0].bind !== r.requirements[1].bind && r.requirements.every(q => q.optional), JSON.stringify(r.unsupported));
  const t = base(); const art = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), cr = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); cr.counters = { '+1/+1': 2 }; art.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: art.instanceId, [r.requirements[1].bind]: cr.instanceId });
  const bf = t.P(0).deck.battlefield, a2 = bf.find(c => t.game.cardDefinitions[c.definitionId]?.name === 'Rock'), c2 = bf.find(c => t.game.cardDefinitions[c.definitionId]?.name === 'Bear');
  check('both come back as new objects (counters gone, untapped)', a2 && c2 && !c2.counters?.['+1/+1'] && !a2.tapped, JSON.stringify([a2?.tapped, c2?.counters]));
  const t2 = base(); const cr2 = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); cr2.counters = { '+1/+1': 2 };
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: null, [r.requirements[1].bind]: cr2.instanceId });
  const c3 = t2.P(0).deck.battlefield.find(c => t2.game.cardDefinitions[c.definitionId]?.name === 'Bear');
  check('with no artifact chosen, the creature alone is flickered', c3 && !c3.counters?.['+1/+1']);
}

done();
