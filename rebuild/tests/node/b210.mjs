// Phase 14 batch 36 (agent B): Leeches, Break of Day, Dwarven Catapult, Pitchstone Wall, First Contact, Landslide, Plow Under, Murderous Spoils, Contempt, Time Elemental, Chaos Lord, Word of Undoing. Each check plays the wording through the real engine with the
// Each check plays the wording through the real engine and checks the outcome, with a negative case where it matters.   node tests/node/b210.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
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


const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i) => t.P(i).deck.graveyard;
const onBf = (t, c) => t.P(0).deck.battlefield.concat(t.P(1).deck.battlefield).some(x => x.instanceId === c.instanceId);
const inZone = (t, i, z, c) => (t.P(i).deck[z] || []).some(x => x.instanceId === c.instanceId);
const LEE = 'Target player loses all poison counters. Leeches deals that much damage to that player.';

section('Leeches');
{
  const r = comp(LEE, 'Leeches'); check('Leeches reads', r.supported, JSON.stringify(r.unsupported));
  check('a card with another name stays by hand', !comp(LEE, 'Test Card').supported);
  const t = base(); t.P(1).poison = 4; const l = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, player0: t.P(1).playerId });
  check('4 poison counters removed and 4 damage dealt', t.P(1).poison === 0 && t.P(1).life === l - 4, `${t.P(1).poison} ${l} -> ${t.P(1).life}`);
  const t2 = base(); const l2 = t2.P(1).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, player0: t2.P(1).playerId });
  check('no poison: no damage', t2.P(1).life === l2);
}

section('Break of Day');
{
  const txt = "Creatures you control get +1/+1 until end of turn. Fateful hour — If you have 5 or less life, those creatures gain indestructible until end of turn. (Damage and effects that say \"destroy\" don't destroy them.)";
  const r = comp(txt, 'Break of Day'); check('Break of Day reads', r.supported, JSON.stringify(r.unsupported));
  for (const life of [5, 6]) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })); const o = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 }));
    t.P(0).life = life;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
    const d = () => t.game.cardDefinitions[c.definitionId];
    check(`life ${life}: +1/+1 on mine only`, effectivePower(c, d(), t.game) === 3 && effectivePower(o, t.game.cardDefinitions[o.definitionId], t.game) === 2);
    check(`life ${life}: indestructible ${life <= 5 ? 'granted' : 'not granted'}`, hasKeyword(c, d(), 'indestructible', t.game) === (life <= 5));
  }
}

section('Dwarven Catapult');
{
  const r = comp('Dwarven Catapult deals X damage divided evenly, rounded down, among all creatures target opponent controls.', 'Dwarven Catapult');
  check('Catapult reads, X asked, opponent targeted', r.supported && r.requirements.some(q => q.kind === 'number' && q.bind === 'X') && r.requirements.some(q => q.kind === 'player'), JSON.stringify(r));
  const t = base(); const a = mk(t, 1, 'battlefield', SC('A', 'Creature — Bear', '', { p: 3, t: 3 })), b = mk(t, 1, 'battlefield', SC('B', 'Creature — Bear', '', { p: 3, t: 3 })), c = mk(t, 1, 'battlefield', SC('C', 'Creature — Bear', '', { p: 3, t: 3 }));
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 3, t: 3 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 7, player0: t.P(1).playerId });
  check('X=7 among three: 2 each (not dead at 3 toughness), mine untouched', [a, b, c].every(x => x.damageMarked === 2) && !mine.damageMarked, [a, b, c].map(x => x.damageMarked).join());
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 3, player0: t.P(1).playerId });
  check('X=3 among three: 1 more each, all three die (3 damage on toughness 3)', [a, b, c].every(x => !onBf(t, x)), [a, b, c].map(x => x.damageMarked).join());
  const t2 = base(); const z = mk(t2, 1, 'battlefield', SC('Z', 'Creature — Bear', '', { p: 3, t: 3 })), y = mk(t2, 1, 'battlefield', SC('Y', 'Creature — Bear', '', { p: 3, t: 3 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, X: 1, player0: t2.P(1).playerId });
  check('X=1 among two: rounds down to 0, nothing is hurt', !z.damageMarked && !y.damageMarked);
}

section('Pitchstone Wall');
{
  const txt = 'Whenever you discard a card, you may sacrifice this creature. If you do, return the discarded card from your graveyard to your hand.';
  const d = analyzeDefinitionSupport({ name: 'Pitchstone Wall', typeLine: 'Creature — Wall', oracleText: 'Defender\n' + txt, abilities: [] });
  check('the whole card analyses as supported', !(d?.unsupported || d?.gaps || []).length || d?.supported !== false, JSON.stringify(d).slice(0, 300));
  const r = comp('You may sacrifice this creature. If you do, return the discarded card from your graveyard to your hand.', 'Pitchstone Wall');
  check('the sentence pair reads', r.supported, JSON.stringify(r.unsupported));
  for (const yes of [true, false]) {
    const t = base(); const w = mk(t, 0, 'battlefield', SC('Pitchstone Wall', 'Creature — Wall', '', { p: 0, t: 4 })); const dc = mk(t, 0, 'graveyard', SC('Discarded', 'Sorcery'));
    const b = { sourceId: w.instanceId, eventCard: dc.instanceId, eventPlayer: t.P(0).playerId }; for (const q of r.requirements) b[q.bind] = yes;
    applyEffects(t.game, t.P(0).playerId, r.effects, b);
    check(yes ? 'sacrificed: the card comes back to hand' : 'declined: wall stays, card stays in graveyard', yes ? (!onBf(t, w) && inZone(t, 0, 'hand', dc)) : (onBf(t, w) && inZone(t, 0, 'graveyard', dc)), `${onBf(t, w)} ${inZone(t, 0, 'hand', dc)}`);
  }
}

section('First Contact');
{
  const txt = "Mill four cards. You may put a permanent card from among them into your hand. If this spell is the first spell you've cast this game, you gain 2 life.";
  const r = comp(txt, 'First Contact'); check('First Contact reads', r.supported, JSON.stringify(r.unsupported));
  for (const n of [1, 2]) {
    const t = base(); t.P(0).castNamesGame = Array.from({ length: n }, (_, i) => ({ name: 'S' + i })); const l = t.P(0).life;
    const b = { sourceId: null }; for (const q of r.requirements) b[q.bind] = [];
    applyEffects(t.game, t.P(0).playerId, r.effects, b);
    check(`spell number ${n}: ${n === 1 ? '+2 life' : 'no life'}`, t.P(0).life === l + (n === 1 ? 2 : 0), `${l} -> ${t.P(0).life}`);
  }
}

section('Landslide');
{
  const r = comp('Sacrifice any number of Mountains. Landslide deals that much damage to target player or planeswalker.', 'Landslide');
  check('Landslide reads', r.supported && r.requirements.length === 2, JSON.stringify(r.unsupported));
  const t = base(); const m1 = mk(t, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain')), m2 = mk(t, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain')), m3 = mk(t, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain')), f = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest'));
  const l = t.P(1).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, cards0: [m1.instanceId, m2.instanceId], target0: t.P(1).playerId });
  check('two Mountains sacrificed, 2 damage, third Mountain and Forest stay', !onBf(t, m1) && !onBf(t, m2) && onBf(t, m3) && onBf(t, f) && t.P(1).life === l - 2, `${t.P(1).life}`);
  const t2 = base(); const m = mk(t2, 0, 'battlefield', SC('Mountain', 'Basic Land — Mountain')); const l2 = t2.P(1).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, cards0: [], target0: t2.P(1).playerId });
  check('zero Mountains: no damage', onBf(t2, m) && t2.P(1).life === l2);
  const q = r.requirements[0]; check('the Mountain choice is "up to"', q.upTo === true && /Mountain/.test(q.filter));
}

section('Plow Under');
{
  const r = comp("Put two target lands on top of their owners' libraries.", 'Plow Under'); check('Plow Under reads', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')), b = mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, multi0: [a.instanceId, b.instanceId] });
  check('each land goes on top of its owner\'s library', !onBf(t, a) && !onBf(t, b) && t.P(0).deck.remainingLibrary[0]?.instanceId === a.instanceId && t.P(1).deck.remainingLibrary[0]?.instanceId === b.instanceId);
}

section('Murderous Spoils');
{
  const txt = "Destroy target nonblack creature. It can't be regenerated. You gain control of all Equipment that were attached to it.";
  const r = comp(txt, 'Murderous Spoils'); check('Murderous Spoils reads', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const v = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Bear', '', { p: 2, t: 2 })); const e1 = mk(t, 1, 'battlefield', SC('Sword', 'Artifact — Equipment')), e2 = mk(t, 1, 'battlefield', SC('Axe', 'Artifact — Equipment')), other = mk(t, 1, 'battlefield', SC('Relic', 'Artifact'));
  e1.attachedTo = v.instanceId; e2.attachedTo = v.instanceId; other.attachedTo = null;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: v.instanceId });
  const ctl = c => (c.controllerId || t.P(1).playerId);
  check('creature dead, both Equipment now controlled by me, the other artifact is not', !onBf(t, v) && ctl(e1) === t.P(0).playerId && ctl(e2) === t.P(0).playerId && ctl(other) === t.P(1).playerId, `${ctl(e1)} ${ctl(e2)} ${ctl(other)}`);
}

section('Contempt');
{
  const r = comp("Return it and this Aura to their owners' hands at end of combat.", 'Contempt'); check('Contempt reads', r.supported, JSON.stringify(r.unsupported));
  check('another card with that wording stays by hand', !comp("Return it and this Aura to their owners' hands at end of combat.", 'Test Card').supported);
  const t = base(); const cr = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), au = mk(t, 0, 'battlefield', SC('Contempt', 'Enchantment — Aura')); au.attachedTo = cr.instanceId;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: au.instanceId, eventCard: cr.instanceId });
  check('nothing moves at once; a delayed trigger waits', onBf(t, cr) && onBf(t, au) && (t.game.delayedTriggers || []).length === 1);
  const dt = t.game.delayedTriggers[0];
  applyEffects(t.game, t.P(0).playerId, dt.effects, { sourceId: au.instanceId, eventCard: cr.instanceId });
  check('when it fires both return to hand', !onBf(t, cr) && !onBf(t, au) && inZone(t, 0, 'hand', cr) && inZone(t, 0, 'hand', au));
}

section('Time Elemental');
{
  const txt = 'At end of combat, sacrifice it and it deals 5 damage to you.';
  const r = comp(txt, 'Time Elemental'); check('Time Elemental reads', r.supported, JSON.stringify(r.unsupported));
  check('another name stays by hand', !comp(txt, 'Test Card').supported);
  const t = base(); const te = mk(t, 0, 'battlefield', SC('Time Elemental', 'Creature — Elemental', '', { p: 0, t: 2 })); const l = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: te.instanceId });
  check('nothing yet', onBf(t, te) && t.P(0).life === l && (t.game.delayedTriggers || []).length === 1);
  applyEffects(t.game, t.P(0).playerId, t.game.delayedTriggers[0].effects, { sourceId: te.instanceId });
  check('at end of combat: sacrificed, I take 5', !onBf(t, te) && t.P(0).life === l - 5, `${l} -> ${t.P(0).life}`);
}

section('Chaos Lord');
{
  const r = comp('Target opponent gains control of this creature if the number of permanents is even.', 'Chaos Lord'); check('Chaos Lord reads', r.supported, JSON.stringify(r.unsupported));
  for (const extra of [0, 1]) {
    const t = base(); const cl = mk(t, 0, 'battlefield', SC('Chaos Lord', 'Creature — Human', '', { p: 6, t: 6 }));
    const n0 = bf(t, 0).length + bf(t, 1).length;
    for (let k = 0; k < ((n0 % 2) ? 1 : 0) + extra; k++) mk(t, 1, 'battlefield', SC('Rock' + k, 'Artifact'));
    const n = bf(t, 0).length + bf(t, 1).length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: cl.instanceId, player0: t.P(1).playerId });
    const ctl = cl.controllerId || t.P(0).playerId;
    check(`${n} permanents: ${n % 2 ? 'stays mine' : 'goes to the opponent'}`, (n % 2 === 0) === (ctl === t.P(1).playerId), `${n} ${ctl}`);
  }
}

section('Word of Undoing');
{
  const r = comp("Return target creature and all white Auras you own attached to it to their owners' hands.", 'Word of Undoing'); check('Word of Undoing reads', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const cr = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const wa = mk(t, 0, 'battlefield', SC('White Aura', 'Enchantment — Aura', '', { colors: ['W'] })), ba = mk(t, 0, 'battlefield', SC('Black Aura', 'Enchantment — Aura', '', { colors: ['B'] })), fa = mk(t, 1, 'battlefield', SC('Foe White Aura', 'Enchantment — Aura', '', { colors: ['W'] }));
  wa.attachedTo = cr.instanceId; ba.attachedTo = cr.instanceId; fa.attachedTo = cr.instanceId;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: cr.instanceId });
  check('creature to its owner\'s hand, my white Aura to mine; black Aura and their white Aura are not returned by the spell', inZone(t, 1, 'hand', cr) && inZone(t, 0, 'hand', wa) && !inZone(t, 0, 'hand', ba) && !inZone(t, 1, 'hand', fa), `${inZone(t, 1, 'hand', cr)} ${inZone(t, 0, 'hand', wa)} ${inZone(t, 0, 'hand', ba)} ${inZone(t, 1, 'hand', fa)}`);
}
section('Walking Sponge');
{
  const r = comp('Target creature loses your choice of flying, first strike, or trample until end of turn.', 'Walking Sponge'); check('Walking Sponge reads, with a choice', r.supported && r.requirements.some(q => q.kind === 'choose-text' && q.options.length === 3), JSON.stringify(r.unsupported));
  const t = base(); const c = mk(t, 1, 'battlefield', SC('Drake', 'Creature — Drake', 'Flying, trample', { p: 2, t: 2, keywords: ['Flying', 'Trample'] }));
  const d = () => t.game.cardDefinitions[c.definitionId];
  check('starts with flying and trample', hasKeyword(c, d(), 'flying', t.game) && hasKeyword(c, d(), 'trample', t.game));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: c.instanceId, kwLose0: 'Flying' });
  check('chose flying: loses flying, keeps trample', !hasKeyword(c, d(), 'flying', t.game) && hasKeyword(c, d(), 'trample', t.game));
  const t2 = base(); const c2 = mk(t2, 1, 'battlefield', SC('Drake', 'Creature — Drake', 'Flying', { p: 2, t: 2, keywords: ['Flying'] }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, target0: c2.instanceId, kwLose0: 'Trample' });
  check('chose trample: keeps flying', hasKeyword(c2, t2.game.cardDefinitions[c2.definitionId], 'flying', t2.game));
}

section('Monsoon');
{
  const r = comp('Tap all untapped Islands that player controls and this enchantment deals X damage to the player, where X is the number of Islands tapped this way.', 'Monsoon'); check('Monsoon reads', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const i1 = mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island')), i2 = mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island')), i3 = mk(t, 1, 'battlefield', SC('Island', 'Basic Land — Island')), f = mk(t, 1, 'battlefield', SC('Forest', 'Basic Land — Forest')), mine = mk(t, 0, 'battlefield', SC('Island', 'Basic Land — Island'));
  i3.tapped = true; const l1 = t.P(1).life, l0 = t.P(0).life;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t.P(1).playerId });
  check('two untapped Islands tapped, the tapped one and the Forest not counted: 2 damage to that player only', i1.tapped && i2.tapped && !f.tapped && !mine.tapped && t.P(1).life === l1 - 2 && t.P(0).life === l0, `${l1} -> ${t.P(1).life}`);
  const t2 = base(); const l2 = t2.P(1).life;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, eventPlayer: t2.P(1).playerId });
  check('no Islands: no damage', t2.P(1).life === l2);
}

section('Scarab of the Unseen');
{
  const r = comp("Return all Auras attached to target permanent you own to their owners' hands. Draw a card at the beginning of the next turn's upkeep.", 'Scarab of the Unseen'); check('Scarab reads', r.supported && r.effects.length === 2, JSON.stringify(r.unsupported));
  const t = base(); const lnd = mk(t, 0, 'battlefield', SC('Forest', 'Basic Land — Forest')); const a1 = mk(t, 0, 'battlefield', SC('Aura A', 'Enchantment — Aura')), a2 = mk(t, 1, 'battlefield', SC('Aura B', 'Enchantment — Aura')), eq = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment'));
  a1.attachedTo = lnd.instanceId; a2.attachedTo = lnd.instanceId; eq.attachedTo = lnd.instanceId; const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: lnd.instanceId });
  check('both Auras go to their owners\' hands; the Equipment stays; the draw waits', inZone(t, 0, 'hand', a1) && inZone(t, 1, 'hand', a2) && onBf(t, eq) && onBf(t, lnd) && hand(t) === h0 + 1 && (t.game.delayedTriggers || []).length === 1, `${hand(t) - h0}`);
}
done();
