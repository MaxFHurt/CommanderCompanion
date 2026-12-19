// Phase 14 batch 44 (agent C): Amnesia, Persecute, Cease-Fire, Nature's Cloak, Dong Zhou, Wicker Warcrawler, Mark of Eviction, Samite Elder, Doctor Jane Foster.   node tests/node/b205.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { typeBlockedB137B } from '../../src/engine/effects-b137B.js';
import { castOptions } from '../../src/game/casting.js';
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
const P0 = t => t.P(0).playerId, P1 = t => t.P(1).playerId;
const ev = t => ({ sourceId: null, onEvent: e => queueTriggers(t.game, e) });

section('Amnesia / Persecute');
{
  const t = base(); const h = t.P(1).deck.hand;
  h.length = 0;
  mk(t, 1, 'hand', SC('Forest2', 'Basic Land — Forest')); mk(t, 1, 'hand', SC('Bear', 'Creature — Bear', '', { colors: ['G'] })); mk(t, 1, 'hand', SC('Bolt', 'Instant', '', { colors: ['R'] }));
  const r = comp('Target player reveals their hand and discards all nonland cards.', 'Amnesia');
  check('Amnesia reads', r.supported && !r.unsupported.length, JSON.stringify(r));
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, [r.requirements[0].bind]: P1(t) });
  check('the lands stay, the nonland cards go', t.P(1).deck.hand.length === 1 && /Land/.test(t.game.cardDefinitions[t.P(1).deck.hand[0].definitionId].typeLine), String(t.P(1).deck.hand.length));
  check('the two discarded are in the graveyard', t.P(1).deck.graveyard.length === 2);
}
{
  const t = base(); t.P(1).deck.hand.length = 0;
  mk(t, 1, 'hand', SC('Bear', 'Creature — Bear', '', { colors: ['G'] })); mk(t, 1, 'hand', SC('Bolt', 'Instant', '', { colors: ['R'] })); mk(t, 1, 'hand', SC('Rock', 'Artifact'));
  const r = comp('Choose a color. Target player reveals their hand and discards all cards of that color.', 'Persecute');
  check('Persecute reads, asks a colour and a player', r.supported && r.requirements.some(q => q.kind === 'color') && r.requirements.some(q => q.kind === 'player'), JSON.stringify(r.requirements));
  const cq = r.requirements.find(q => q.kind === 'color'), pq = r.requirements.find(q => q.kind === 'player');
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, [cq.bind]: 'R', [pq.bind]: P1(t) });
  const names = t.P(1).deck.hand.map(c => t.game.cardDefinitions[c.definitionId].name).sort();
  check('only the red card is discarded', names.join() === 'Bear,Rock', names.join());
}

section('Cease-Fire');
{
  const t = base(); const r = comp("Target player can't cast creature spells this turn. Draw a card.", 'Cease-Fire');
  check('reads with a player target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r));
  const cr = mk(t, 1, 'hand', SC('Bear', 'Creature — Bear', '', { colors: ['G'] })), sp = mk(t, 1, 'hand', SC('Bolt', 'Instant', '', { colors: ['G'] }));
  t.game.cardDefinitions[cr.definitionId].manaCost = '{0}'; t.game.cardDefinitions[sp.definitionId].manaCost = '{0}';
  t.game.activePlayerId = P1(t); t.game.phase = 'precombat-main'; t.game.stack = [];
  const can = c => castOptions(t.game, t.P(1), c, t.game.cardDefinitions[c.definitionId]).some(m => m.id === 'normal' && m.legal);
  const before = can(cr), h0 = hand(t);
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, [r.requirements[0].bind]: P1(t) });
  check('the caster draws a card', hand(t) === h0 + 1);
  check('creature cast is blocked now, the instant is not', before && !can(cr) && can(sp), `${before} ${can(cr)} ${can(sp)}`);
}

section("Nature's Cloak");
{
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Elf', 'Creature — Elf', '', { colors: ['G'], p: 1, t: 1 })), b = mk(t, 0, 'battlefield', SC('Imp', 'Creature — Imp', '', { colors: ['B'], p: 1, t: 1 }));
  const o = mk(t, 1, 'battlefield', SC('Ent', 'Creature — Treefolk', '', { colors: ['G'], p: 1, t: 1 }));
  const r = run(t, 'Green creatures you control gain forestwalk until end of turn.', {}, "Nature's Cloak");
  const kw = c => hasKeyword(c, t.game.cardDefinitions[c.definitionId], 'forestwalk', t.game);
  check('reads', r.supported && !r.unsupported.length);
  check('my green creature has forestwalk; my black one and their green one do not', kw(g) && !kw(b) && !kw(o), `${kw(g)} ${kw(b)} ${kw(o)}`);
}

section('Dong Zhou');
{
  const t = base(); const big = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 4, t: 4 }));
  const r = comp('Target creature an opponent controls deals damage equal to its power to that player.', 'Dong Zhou, the Tyrant');
  check('reads with one creature target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, [r.requirements[0].bind]: big.instanceId });
  check("the creature's controller takes its power in damage; the caster does not", t.P(1).life === 36 && t.P(0).life === 40, `${t.P(0).life} ${t.P(1).life}`);
  check('the creature takes no damage', !Number(big.damageMarked || 0));
}

section('Wicker Warcrawler');
{
  const t = base(); const w = mk(t, 0, 'battlefield', SC('Wicker Warcrawler', 'Artifact Creature — Scarecrow', 'Whenever this creature attacks or blocks, put a -1/-1 counter on it at end of combat.', { p: 6, t: 6 }));
  const r = comp('Put a -1/-1 counter on it at end of combat.', 'Wicker Warcrawler');
  check('the effect reads', r.supported && !r.unsupported.length, JSON.stringify(r));
  const trig = collectTriggers(t.game, { type: 'attacks', sourceId: w.instanceId, attackerId: w.instanceId, playerId: P0(t) });
  check('attack trigger fires for it and its body reads', trig.length === 1 && trig[0].compiled?.supported, JSON.stringify(trig[0]?.compiled));
  const trigB = collectTriggers(t.game, { type: 'blocks', sourceId: w.instanceId, blockerId: w.instanceId, attackerId: 'x', playerId: P0(t) });
  check('block trigger fires for it', trigB.length === 1, String(trigB.length));
  applyEffects(t.game, P0(t), r.effects, { sourceId: w.instanceId });
  check('not yet before combat ends', !Number((w.counters || {})['-1/-1']), JSON.stringify(w.counters));
  t.game.pendingTriggers = [];
  const due = queueTriggers(t.game, { type: 'end-combat', playerId: P0(t) });
  check('a delayed trigger comes due at end of combat', due.length === 1, String(due.length));
  if (due.length === 1) { applyEffects(t.game, P0(t), due[0].compiled.effects, { sourceId: w.instanceId }); check('the counter is put on it', Number((w.counters || {})['-1/-1'] || 0) === 1, JSON.stringify(w.counters)); }
}
{ // gone before combat ends: nothing happens, no error
  const t = base(); const w = mk(t, 0, 'battlefield', SC('Wicker Warcrawler', 'Artifact Creature — Scarecrow', '', { p: 6, t: 6 }));
  applyEffects(t.game, P0(t), comp('Put a -1/-1 counter on it at end of combat.').effects, { sourceId: w.instanceId });
  moveCard(t.game, w.instanceId, 'graveyard');
  t.game.pendingTriggers = [];
  const due = queueTriggers(t.game, { type: 'end-combat', playerId: P0(t) });
  let err = null; try { for (const d of due) applyEffects(t.game, P0(t), d.compiled.effects, { sourceId: w.instanceId }); } catch (e) { err = e; }
  check('a creature that left does not break the delayed counter', !err, String(err));
}

section('Mark of Eviction');
{
  const t = base(); const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const mark = mk(t, 0, 'battlefield', SC('Mark of Eviction', 'Enchantment — Aura', 'Enchant creature')), other = mk(t, 1, 'battlefield', SC('Pacifism', 'Enchantment — Aura', 'Enchant creature')), unrel = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  mark.attachedTo = bear.instanceId; other.attachedTo = bear.instanceId;
  const r = comp("Return enchanted creature and all Auras attached to that creature to their owners' hands.", 'Mark of Eviction');
  check('reads', r.supported && !r.unsupported.length, JSON.stringify(r));
  applyEffects(t.game, P0(t), r.effects, { sourceId: mark.instanceId, __attached: bear.instanceId });
  const inHand = (i, c) => t.P(i).deck.hand.some(x => x.instanceId === c.instanceId);
  check('creature returns to its owner, both Auras return to their owners', inHand(1, bear) && inHand(0, mark) && inHand(1, other), `${inHand(1, bear)} ${inHand(0, mark)} ${inHand(1, other)}`);
  check('an unrelated permanent stays', t.P(1).deck.battlefield.some(c => c.instanceId === unrel.instanceId));
}

section('Samite Elder');
{
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Gold Thing', 'Artifact', '', { colors: ['W', 'U'] })), a = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), o = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 }));
  const r = comp("Choose target permanent you control. Creatures you control gain protection from each of that permanent's colors until end of turn.", 'Samite Elder');
  check('reads with one target', r.supported && r.requirements.length === 1 && !r.unsupported.length, JSON.stringify(r));
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, [r.requirements[0].bind]: src.instanceId });
  const kw = (c, w) => hasKeyword(c, t.game.cardDefinitions[c.definitionId], `protection from ${w}`, t.game);
  check('my creature gains protection from white and blue only', kw(a, 'white') && kw(a, 'blue') && !kw(a, 'red'), `${kw(a, 'white')} ${kw(a, 'blue')} ${kw(a, 'red')}`);
  check("the opponent's creature gains nothing", !kw(o, 'white'));
  const t2 = base(); const rock = mk(t2, 0, 'battlefield', SC('Rock', 'Artifact')), b2 = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, P0(t2), r.effects, { sourceId: null, [r.requirements[0].bind]: rock.instanceId });
  check('a colorless permanent gives nothing', !hasKeyword(b2, t2.game.cardDefinitions[b2.definitionId], 'protection from white', t2.game));
}

section('Doctor Jane Foster');
{
  const txt = 'Return target creature card with mana value 3 or less from your graveyard to your hand. If you gained life this turn, return that card to the battlefield instead.';
  const r = comp(txt, 'Doctor Jane Foster');
  check('reads', r.supported && !r.unsupported.length && r.requirements.length === 1, JSON.stringify(r));
  for (const gained of [false, true]) {
    const t = base(); const g = mk(t, 0, 'graveyard', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    if (gained) t.game.gainedLifeTurn = { [P0(t)]: { turn: t.game.turnNumber, n: 2 } };
    const h0 = hand(t);
    applyEffects(t.game, P0(t), r.effects, { sourceId: null, [r.requirements[0].bind]: g.instanceId });
    const onBf = t.P(0).deck.battlefield.some(c => c.instanceId === g.instanceId), inHand = t.P(0).deck.hand.some(c => c.instanceId === g.instanceId);
    check(gained ? 'life gained: it enters the battlefield, not the hand' : 'no life gained: it goes to hand', gained ? onBf && !inHand : inHand && !onBf && hand(t) === h0 + 1, `bf ${onBf} hand ${inHand}`);
  }
}

section('Tower of Coireall / Dawnglow Infusion / Snarl Song / Daghatar');
{
  const t = base(); const att = mk(t, 0, 'battlefield', SC('Runner', 'Creature — Elf', '', { p: 2, t: 2 }));
  const r = comp("Target creature can't be blocked by Walls this turn.", 'Tower of Coireall');
  check('Tower reads', r.supported && r.requirements.length === 1, JSON.stringify(r));
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, [r.requirements[0].bind]: att.instanceId });
  const wall = mk(t, 1, 'battlefield', SC('Wall of Stone', 'Creature — Wall', '', { p: 0, t: 8 })), bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  check('a Wall cannot block it, a Bear can', !!typeBlockedB137B(att, t.game.cardDefinitions[wall.definitionId]) && !typeBlockedB137B(att, t.game.cardDefinitions[bear.definitionId]));
}
{
  const txt = 'You gain X life if {G} was spent to cast this spell and X life if {W} was spent to cast this spell.';
  const r = comp(txt, 'Dawnglow Infusion');
  check('Dawnglow reads with one X', r.supported && r.requirements.length === 1 && r.requirements[0].bind === 'X', JSON.stringify(r.requirements));
  for (const [spent, gain] of [[['G', 'W'], 8], [['G'], 4], [['W'], 4], [['R'], 0]]) {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Dawnglow Infusion', 'Sorcery')); src.colorsSpent = spent;
    applyEffects(t.game, P0(t), r.effects, { sourceId: src.instanceId, X: 4 });
    check(`spent ${spent.join('')}: gain ${gain}`, t.P(0).life === 40 + gain, String(t.P(0).life));
  }
}
{
  const txt = 'Converge \u2014 Create two 0/0 green and blue Fractal creature tokens. Put X +1/+1 counters on each of them and you gain X life, where X is the number of colors of mana spent to cast this spell.';
  const r = comp(txt, 'Snarl Song');
  check('Snarl Song reads', r.supported && !r.unsupported.length, JSON.stringify(r));
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Snarl Song', 'Sorcery')); src.colorsSpent = ['G', 'U', 'W'];
  const before = t.P(0).deck.battlefield.length;
  applyEffects(t.game, P0(t), r.effects, { sourceId: src.instanceId });
  const toks = t.P(0).deck.battlefield.filter(c => c.token);
  check('two tokens, each with three counters; three life', toks.length === 2 && toks.every(c => Number(c.counters?.['+1/+1']) === 3) && t.P(0).life === 43, `${toks.length} ${JSON.stringify(toks.map(c => c.counters))} ${t.P(0).life}`);
}
{
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Big', 'Creature — Elf', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 1, t: 1 }));
  a.counters = { '+1/+1': 2 };
  const r = comp('Move a +1/+1 counter from target creature onto a second target creature.', 'Daghatar the Adamant');
  check('Daghatar reads with two targets', r.supported && r.requirements.length === 2 && r.requirements[1].excludeBind === r.requirements[0].bind, JSON.stringify(r.requirements));
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, target0: a.instanceId, target1: b.instanceId });
  check('one counter moved', a.counters['+1/+1'] === 1 && b.counters?.['+1/+1'] === 1, JSON.stringify([a.counters, b.counters]));
  const c = mk(t, 0, 'battlefield', SC('Bare', 'Creature — Elf', '', { p: 1, t: 1 }));
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, target0: c.instanceId, target1: b.instanceId });
  check('no counter on the first: nothing moves', b.counters['+1/+1'] === 1 && !c.counters?.['+1/+1']);
}

section('Monstrous Step');
{
  const r = comp('Target creature gets +7/+7 until end of turn. Up to one other target creature blocks it this turn if able.', 'Monstrous Step');
  check('reads with an optional second target', r.supported && r.requirements.length === 2 && r.requirements[1].optional, JSON.stringify(r.requirements));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Runner', 'Creature — Elf', '', { p: 2, t: 2 })), b = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, target0: a.instanceId, target1: b.instanceId });
  check('+7/+7 and the other creature is forced to block it', effectivePower(a, t.game.cardDefinitions[a.definitionId], t.game) === 9 && (b.temporaryEffects || []).some(e => e.kind === 'forced-block' && e.attackerId === a.instanceId), JSON.stringify(b.temporaryEffects));
  const t2 = base(); const a2 = mk(t2, 0, 'battlefield', SC('Runner', 'Creature — Elf', '', { p: 2, t: 2 })), b2 = mk(t2, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, P0(t2), r.effects, { sourceId: null, target0: a2.instanceId });
  check('no second target: only the pump', effectivePower(a2, t2.game.cardDefinitions[a2.definitionId], t2.game) === 9 && !(b2.temporaryEffects || []).length);
}

section('Graft Surgeon');
{
  const r = comp('Put its counters on up to one target creature you control.', 'Graft Surgeon');
  check('reads with an optional target', r.supported && r.requirements.length === 1 && r.requirements[0].optional, JSON.stringify(r));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Friend', 'Creature — Elf', '', { p: 1, t: 1 }));
  applyEffects(t.game, P0(t), r.effects, { sourceId: null, eventCounters: { '+1/+1': 2, shield: 1 }, [r.requirements[0].bind]: a.instanceId });
  check('its counters (all kinds) land on the target', a.counters?.['+1/+1'] === 2 && a.counters?.shield === 1, JSON.stringify(a.counters));
  const t2 = base(); const b = mk(t2, 0, 'battlefield', SC('Friend', 'Creature — Elf', '', { p: 1, t: 1 }));
  applyEffects(t2.game, P0(t2), r.effects, { sourceId: null, eventCounters: { '+1/+1': 2 } });
  check('no target chosen: nothing happens', !Object.keys(b.counters || {}).length);
  const gs = mk(t2, 0, 'battlefield', SC('Graft Surgeon', 'Creature — Human Cleric', 'This creature enters with a +1/+1 counter on it.\nWhen this creature dies, put its counters on up to one target creature you control.', { p: 2, t: 2 }));
  const trig = collectTriggers(t2.game, { type: 'dies', sourceId: gs.instanceId, definitionId: gs.definitionId, controllerId: P0(t2), eventCard: gs.instanceId });
  check('its dies trigger is read', trig.some(x => x.compiled?.supported && x.compiled.effects.some(e => e.kind === 'counters-from-event')), JSON.stringify(trig.map(x => x.compiled?.effects)));
}

done();
