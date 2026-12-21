// Phase 14 batch 63 (agent A): Umbilicus / Blood Clock, Malfegor, Sonic Shrieker, Geometric Nexus, Kaya Ghost Assassin, Goliath Hatchery.   node tests/node/b290.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { staticAutoB116C } from '../../src/engine/effects-b116C.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { gatherRequirements } from '../../src/game/requirements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b290-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield, hd = (t, i) => t.P(i).deck.hand, gy = (t, i) => t.P(i).deck.graveyard;
const has = (zone, c) => zone.some(x => x.instanceId === c.instanceId);
const cr = (t, i, name, extra = '', p = 2) => mk(t, i, 'battlefield', SC(name, 'Creature — Bear', extra, { p, t: 2 }));
function gather(t, who, r, bindings, answers, name = 'Test Card') {
  const asked = [];
  gatherRequirements(t.game, { player: t.P(who), sourceName: name, cancellable: false }, r.requirements, bindings, (k, f) => { const q = f(); asked.push(q); return answers(q); });
  return asked;
}
const apply = (t, who, r, bindings = {}) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
// a real trigger of a card: the effect as the game compiles it, with the engine's own bindings
function trig(t, card, event, pick = x => true) {
  const tr = collectTriggers(t.game, event).find(x => x.sourceId === card.instanceId && pick(x));
  if (!tr) return null;
  const name = t.game.cardDefinitions[card.definitionId].name;
  return { tr, r: comp(String(tr.effectText || '').replace(/^you may /i, ''), name), b: triggerBindings(t.game, tr) };
}

// ---------------- Umbilicus / Blood Clock ----------------
section('Umbilicus / Blood Clock: that player pays 2 life or returns a permanent');
for (const [name, txt] of [['Umbilicus', "At the beginning of each player's upkeep, that player may pay 2 life. If they don't, they return a permanent they control to its owner's hand."], ['Blood Clock', "At the beginning of each player's upkeep, that player returns a permanent they control to its owner's hand unless they pay 2 life."]]) {
  const t = base(); const card = mk(t, 0, 'battlefield', SC(name, 'Artifact', txt));
  const def = t.game.cardDefinitions[card.definitionId];
  check(`${name}: the card is fully automatic`, analyzeDefinitionSupport(def).fullyAutomated, JSON.stringify(analyzeDefinitionSupport(def).unsupported));
  for (const upPlayer of [0, 1]) for (const mode of ['pay', 'return']) {
    const t2 = base(); const c2 = mk(t2, 0, 'battlefield', SC(name, 'Artifact', txt));
    const foe = t2.P(upPlayer), other = t2.P(1 - upPlayer);
    const mine = mk(t2, upPlayer, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), theirs = mk(t2, 1 - upPlayer, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 2, t: 2 }));
    const x = trig(t2, c2, { type: 'upkeep', playerId: foe.playerId });
    check(`${name}, player ${upPlayer} upkeep: triggers once with that player as the event player`, !!x && x.b.eventPlayer === foe.playerId, JSON.stringify(x?.b?.eventPlayer));
    if (!x) continue;
    const l0 = foe.life, ol = other.life;
    const asked = gather(t2, 0, x.r, x.b, q => (q.options.some(o => o.id === 'pay') ? mode : mine.instanceId));
    check(`${name}: the upkeep player is the one asked`, asked.length >= 1 && asked.every(q => q.playerId === foe.playerId), JSON.stringify(asked.map(q => q.playerId)));
    apply(t2, 0, x.r, x.b);
    if (mode === 'pay') check(`${name}: pays 2 life, keeps the permanent`, foe.life === l0 - 2 && has(bf(t2, upPlayer), mine) && has(bf(t2, 1 - upPlayer), theirs), `${l0}->${foe.life}`);
    else check(`${name}: returns the chosen permanent, no life paid, other player untouched`, foe.life === l0 && has(hd(t2, upPlayer), mine) && !has(bf(t2, upPlayer), mine) && other.life === ol && has(bf(t2, 1 - upPlayer), theirs));
  }
  { // nothing to return: no question, nothing happens (does not pay for nothing)
    const t2 = base(); const c2 = mk(t2, 0, 'battlefield', SC(name, 'Artifact', txt)); const foe = t2.P(1); const l0 = foe.life;
    const x = trig(t2, c2, { type: 'upkeep', playerId: foe.playerId });
    const asked = gather(t2, 0, x.r, x.b, q => q.options[0].id); apply(t2, 0, x.r, x.b);
    check(`${name}: a player with no permanents is not asked and loses nothing`, !asked.length && foe.life === l0, `${asked.length} ${l0}->${foe.life}`);
  }
  { // 1 life: cannot pay 2, must return
    const t2 = base(); const c2 = mk(t2, 0, 'battlefield', SC(name, 'Artifact', txt)); const foe = t2.P(1); foe.life = 1;
    const only = mk(t2, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    const x = trig(t2, c2, { type: 'upkeep', playerId: foe.playerId });
    const asked = gather(t2, 0, x.r, x.b, q => q.options[0].id); apply(t2, 0, x.r, x.b);
    check(`${name}: at 1 life they cannot pay and return the permanent`, foe.life === 1 && has(hd(t2, 1), only) && !asked.length, `${foe.life} ${asked.length}`);
  }
}

// ---------------- Malfegor ----------------
section('Malfegor: discard your hand, each opponent sacrifices a creature per card discarded');
{
  const txt = 'Flying\nWhen Malfegor enters, discard your hand. Each opponent sacrifices a creature of their choice for each card discarded this way.';
  const t0 = base(); const card0 = mk(t0, 0, 'battlefield', SC('Malfegor', 'Legendary Creature — Demon Dragon', txt, { p: 6, t: 6 }));
  check('Malfegor is fully automatic', analyzeDefinitionSupport(t0.game.cardDefinitions[card0.definitionId]).fullyAutomated, JSON.stringify(analyzeDefinitionSupport(t0.game.cardDefinitions[card0.definitionId]).unsupported));
  const r = comp('Discard your hand. Each opponent sacrifices a creature of their choice for each card discarded this way.', 'Malfegor');
  for (const [hand, creatures, want] of [[3, 5, 3], [2, 1, 1], [0, 4, 0], [4, 4, 4]]) {
    const t = base(); const me = t.P(0), foe = t.P(1);
    me.deck.hand.splice(0); for (let i = 0; i < hand; i++) mk(t, 0, 'hand', SC(`Card${i}`, 'Sorcery'));
    const mine = cr(t, 0, 'Mine'); const theirs = Array.from({ length: creatures }, (_, i) => cr(t, 1, `T${i}`));
    const b = { sourceId: null }; const asked = gather(t, 0, r, b, q => q.options[0].id);
    check(`hand ${hand}, ${creatures} creatures: only the opponent is asked`, asked.every(q => q.playerId === foe.playerId), JSON.stringify(asked.map(q => q.playerId)));
    apply(t, 0, r, b);
    const lost = theirs.filter(c => has(gy(t, 1), c)).length;
    check(`hand ${hand}, ${creatures} creatures: hand discarded, opponent sacrifices ${want}, my creature stays`, me.deck.hand.length === 0 && lost === want && has(bf(t, 0), mine), `lost ${lost}, hand ${me.deck.hand.length}`);
  }
  { // the opponent picks WHICH creatures
    const t = base(); const me = t.P(0); me.deck.hand.splice(0); for (let i = 0; i < 2; i++) mk(t, 0, 'hand', SC(`Card${i}`, 'Sorcery'));
    const a = cr(t, 1, 'A'), b2 = cr(t, 1, 'B'), c3 = cr(t, 1, 'C');
    const b = { sourceId: null }; gather(t, 0, r, b, q => (q.options.some(o => o.id === c3.instanceId) ? c3.instanceId : b2.instanceId)); apply(t, 0, r, b);
    check('the opponent\'s picks are the ones sacrificed', has(gy(t, 1), c3) && has(gy(t, 1), b2) && has(bf(t, 1), a));
  }
  check('near miss: "each player sacrifices … for each card discarded" stays by hand', !comp('Discard your hand. Each player sacrifices a creature for each card discarded this way.').supported);
}

// ---------------- Sonic Shrieker ----------------
section('Sonic Shrieker: 2 damage to any target, gain 2; a player dealt damage discards a card');
{
  const txt = 'When this creature enters, it deals 2 damage to any target and you gain 2 life. If a player is dealt damage this way, they discard a card.';
  const t0 = base(); const c0 = mk(t0, 0, 'battlefield', SC('Sonic Shrieker', 'Creature — Phyrexian Bat', 'Flying\n' + txt, { p: 2, t: 2 }));
  check('Sonic Shrieker is fully automatic', analyzeDefinitionSupport(t0.game.cardDefinitions[c0.definitionId]).fullyAutomated, JSON.stringify(analyzeDefinitionSupport(t0.game.cardDefinitions[c0.definitionId]).unsupported));
  const r = comp('It deals 2 damage to any target and you gain 2 life. If a player is dealt damage this way, they discard a card.', 'Sonic Shrieker');
  check('compiles with the damage target and the discard pick (target first)', r.supported && r.requirements[0].kind === 'target' && r.requirements[1].kind === 'b173A-hand-pick', JSON.stringify(r.requirements));
  { // opponent
    const t = base(); const foe = t.P(1); foe.deck.hand.splice(0); const keep = mk(t, 1, 'hand', SC('Keep', 'Sorcery')), lose = mk(t, 1, 'hand', SC('Lose', 'Sorcery'));
    const l0 = foe.life, me0 = t.P(0).life, b = { sourceId: null };
    const asked = gather(t, 0, r, b, q => (q.options.some(o => o.id === foe.playerId) ? foe.playerId : lose.instanceId));
    check('the damaged player is the one who picks the discard', asked.some(q => q.playerId === foe.playerId && q.options.some(o => o.id === lose.instanceId)), JSON.stringify(asked.map(q => q.playerId)));
    apply(t, 0, r, b);
    check('opponent: 2 damage, I gain 2, they discard the chosen card only', foe.life === l0 - 2 && t.P(0).life === me0 + 2 && has(gy(t, 1), lose) && has(hd(t, 1), keep), `${l0}->${foe.life}`);
  }
  { // myself
    const t = base(); const me = t.P(0); me.deck.hand.splice(0); const only = mk(t, 0, 'hand', SC('Only', 'Sorcery')); const l0 = me.life, b = { sourceId: null };
    gather(t, 0, r, b, q => me.playerId); apply(t, 0, r, b);
    check('hitting myself: I take 2, gain 2 and discard', me.life === l0 && has(gy(t, 0), only));
  }
  { // a creature: no discard, nobody else loses cards
    const t = base(); const foe = t.P(1); const hand0 = foe.deck.hand.length; const bear = cr(t, 1, 'Bear'); const b = { sourceId: null };
    gather(t, 0, r, b, q => bear.instanceId); apply(t, 0, r, b);
    check('a creature target: damaged, nobody discards', t.P(1).deck.hand.length === hand0 && (bear.damageMarked || 0) === 2 || has(gy(t, 1), bear), `${bear.damageMarked}`);
  }
  { // empty hand: nothing to discard, no error
    const t = base(); const foe = t.P(1); foe.deck.hand.splice(0); const l0 = foe.life, b = { sourceId: null };
    gather(t, 0, r, b, q => foe.playerId); apply(t, 0, r, b);
    check('opponent with no hand: still takes 2, no error', foe.life === l0 - 2);
  }
}

// ---------------- Geometric Nexus ----------------
section('Geometric Nexus: a player casts an instant or sorcery: charge counters equal to its mana value');
{
  const txt = "Whenever a player casts an instant or sorcery spell, put a number of charge counters on this artifact equal to that spell's mana value.";
  const t = base(); const nx = mk(t, 0, 'artifact' === 'x' ? 'hand' : 'battlefield', SC('Geometric Nexus', 'Artifact', txt, { cmc: 2 }));
  check('compiles with the cast bindings', comp("Put a number of charge counters on this artifact equal to that spell's mana value.").supported);
  for (const [who, mv, type, want] of [[0, 3, 'Instant', 3], [1, 5, 'Sorcery', 5], [0, 2, 'Creature — Bear', 0]]) {
    const t2 = base(); const n2 = mk(t2, 0, 'battlefield', SC('Geometric Nexus', 'Artifact', txt, { cmc: 2 }));
    const ev = { type: 'spell-cast', stackId: 's1', controllerId: t2.P(who).playerId, playerId: t2.P(who).playerId, sourceId: 'spell1', manaValue: mv, typeLine: type };
    const x = trig(t2, n2, ev);
    if (!want) { check(`a ${type} spell does not trigger it`, !x); continue; }
    check(`player ${who} casts a ${type} of mana value ${mv}: it triggers`, !!x);
    if (!x) continue;
    gather(t2, 0, x.r, x.b, q => q.options[0].id); apply(t2, 0, x.r, { ...x.b, sourceId: n2.instanceId });
    check(`${mv} charge counters`, Number(n2.counters?.charge || 0) === want, JSON.stringify(n2.counters));
  }
  const x0 = comp('Put a number of +1/+1 counters on this creature equal to the number of lands you control.');
  check('other "put a number of … counters equal to …" wordings read as X only when the amount reads', x0.supported ? x0.effects.some(e => e.amount === 'X') : true);
}

// ---------------- Kaya, Ghost Assassin ----------------
section('Kaya, Ghost Assassin: exile Kaya or up to one target creature, return at your next upkeep, lose 2 life');
{
  const r = comp("Exile Kaya or up to one target creature. Return that card to the battlefield under its owner's control at the beginning of your next upkeep. You lose 2 life.", 'Kaya, Ghost Assassin');
  check('compiles', r.supported && r.effects[0].kind === 'b173A-exile-self-or' && r.requirements[0].optional === true, JSON.stringify(r));
  check('another card named differently does not read "Exile Kaya"', !comp("Exile Kaya or up to one target creature. Return that card to the battlefield under its owner's control at the beginning of your next upkeep. You lose 2 life.", 'Other Walker').supported);
  { // no target: exile Kaya
    const t = base(); const kaya = mk(t, 0, 'battlefield', SC('Kaya, Ghost Assassin', 'Legendary Planeswalker — Kaya', '', { cmc: 4 })); const l0 = t.P(0).life;
    const b = { sourceId: kaya.instanceId }; gather(t, 0, r, b, q => null); apply(t, 0, r, b);
    check('no target: Kaya is exiled, I lose 2', !has(bf(t, 0), kaya) && t.P(0).deck.exile.some(c => c.instanceId === kaya.instanceId) && t.P(0).life === l0 - 2, `${t.P(0).life}`);
    { const dd = (t.game.delayedTriggers || []).find(d => d.when?.event === 'upkeep'); const id = dd?.effects?.[0]?.ids?.[0]; check('the delayed return names the card now in exile', !!id && t.P(0).deck.exile.some(c => c.instanceId === id), JSON.stringify(dd?.effects)); }
    check('a delayed return is set for my next upkeep and names Kaya', (t.game.delayedTriggers || []).some(d => d.when?.event === 'upkeep' && JSON.stringify(d.effects).includes(kaya.instanceId.split(':')[0])), JSON.stringify(t.game.delayedTriggers));
  }
  { // target a creature (opponent's): exile it, Kaya stays
    const t = base(); const kaya = mk(t, 0, 'battlefield', SC('Kaya, Ghost Assassin', 'Legendary Planeswalker — Kaya', '', { cmc: 4 })); const bear = cr(t, 1, 'Bear'); const l0 = t.P(0).life;
    const b = { sourceId: kaya.instanceId }; gather(t, 0, r, b, q => bear.instanceId); apply(t, 0, r, b);
    check('target: the creature is exiled, Kaya stays, I lose 2', !has(bf(t, 1), bear) && t.P(1).deck.exile.some(c => c.instanceId === bear.instanceId) && has(bf(t, 0), kaya) && t.P(0).life === l0 - 2);
    const d = (t.game.delayedTriggers || []).find(x => x.when?.event === 'upkeep');
    check('the delayed return belongs to me and names the creature', !!d && d.controllerId === t.P(0).playerId && JSON.stringify(d.effects).includes(bear.instanceId.split(':')[0]) && !JSON.stringify(d.effects).includes(kaya.instanceId.split(':')[0]), JSON.stringify(d));
  }
}

// ---------------- Kroxa and Kunoros ----------------
section('Kroxa and Kunoros: exile five cards from your graveyard, then return a creature card');
{
  const txt = 'Vigilance, menace, lifelink\nWhenever Kroxa and Kunoros enters or attacks, you may exile five cards from your graveyard. When you do, return target creature card from your graveyard to the battlefield.';
  const t0 = base(); const k0 = mk(t0, 0, 'battlefield', SC('Kroxa and Kunoros', 'Legendary Creature — Elder Giant Dog', txt, { p: 6, t: 6 }));
  const rep = analyzeDefinitionSupport(t0.game.cardDefinitions[k0.definitionId]);
  check('the card is fully automatic', rep.fullyAutomated, JSON.stringify(rep.unsupported));
  for (const ev of [{ type: 'enters-battlefield', sourceId: k0.instanceId, controllerId: t0.P(0).playerId }, { type: 'attacks', sourceId: k0.instanceId, controllerId: t0.P(0).playerId, defenderId: t0.P(1).playerId }])
    check(`it triggers on ${ev.type}`, collectTriggers(t0.game, ev).some(x => x.sourceId === k0.instanceId), JSON.stringify(collectTriggers(t0.game, ev).map(x => x.abilityText)));
  const r = comp('Exile five cards from your graveyard. When you do, return target creature card from your graveyard to the battlefield.', 'Kroxa and Kunoros');
  { // 8 cards, 2 creatures: the chosen creature returns, the five chosen others are exiled, the rest stay
    const t = base(); const me = t.P(0); me.deck.graveyard.splice(0);
    const fodder = Array.from({ length: 6 }, (_, i) => mk(t, 0, 'graveyard', SC(`Fodder${i}`, 'Sorcery')));
    const big = mk(t, 0, 'graveyard', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 })), small = mk(t, 0, 'graveyard', SC('Small', 'Creature — Bear', '', { p: 1, t: 1 }));
    const foeCreature = mk(t, 1, 'graveyard', SC('FoeBear', 'Creature — Bear', '', { p: 1, t: 1 }));
    const b = { sourceId: null };
    const asked = gather(t, 0, r, b, q => (q.kind === 'choose-many' ? [fodder[0], fodder[1], fodder[2], fodder[3], small].map(c => c.instanceId) : big.instanceId));
    check('only my creature cards are offered as the target', asked[0].options.length === 2 && asked[0].options.every(o => [big.instanceId, small.instanceId].includes(o.id)), JSON.stringify(asked[0].options));
    check('the five to exile do not include the target', !asked[1].options.some(o => o.id === big.instanceId) && asked[1].options.length === 7, JSON.stringify(asked[1].options.length));
    apply(t, 0, r, b);
    const ex = id => t.P(0).deck.exile.some(c => c.instanceId.split(':')[0] === id.split(':')[0]);
    check('the five chosen cards are exiled; the others stay', [fodder[0], fodder[1], fodder[2], fodder[3], small].every(c => ex(c.instanceId)) && me.deck.graveyard.length === 2 && has(gy(t, 0), fodder[4]) && has(gy(t, 0), fodder[5]), `gy ${me.deck.graveyard.length}`);
    check('the chosen creature returns to the battlefield under my control', bf(t, 0).some(c => c.instanceId.split(':')[0] === big.instanceId.split(':')[0]) && !has(gy(t, 0), big));
    check("the opponent's graveyard is untouched", has(gy(t, 1), foeCreature));
  }
  { // not enough cards: nothing is exiled, nothing returns
    const t = base(); const me = t.P(0); me.deck.graveyard.splice(0);
    const a = mk(t, 0, 'graveyard', SC('A', 'Sorcery')), big = mk(t, 0, 'graveyard', SC('Big', 'Creature — Giant', '', { p: 5, t: 5 }));
    const b = { sourceId: null }; gather(t, 0, r, b, q => q.options[0].id); apply(t, 0, r, b);
    check('too few cards: nothing happens', me.deck.graveyard.length === 2 && !bf(t, 0).some(c => c.instanceId === big.instanceId));
  }
  { // five other cards but no creature card: nothing happens
    const t = base(); const me = t.P(0); me.deck.graveyard.splice(0);
    for (let i = 0; i < 7; i++) mk(t, 0, 'graveyard', SC(`F${i}`, 'Sorcery'));
    const b = { sourceId: null }; const asked = gather(t, 0, r, b, q => q.options[0].id); apply(t, 0, r, b);
    check('no creature card: not asked, nothing exiled', !asked.length && me.deck.graveyard.length === 7);
  }
  check('near miss: a different count word or a non-creature return stays by hand', !comp('Exile five cards from your graveyard. When you do, return target card from your graveyard to the battlefield.').supported);
}

// ---------------- Ellie and Alan ----------------
section('Ellie and Alan: exile a creature card from your graveyard as the cost, discover X');
{
  const txt = '{T}, Exile a creature card from your graveyard: Discover X, where X is the mana value of the exiled card. Activate only as a sorcery.';
  const t0 = base(); const e0 = mk(t0, 0, 'battlefield', SC('Ellie and Alan, Paleontologists', 'Legendary Creature — Human Scientist', txt, { p: 3, t: 3 }));
  const rep = analyzeDefinitionSupport(t0.game.cardDefinitions[e0.definitionId]);
  check('the card is fully automatic', rep.fullyAutomated, JSON.stringify(rep.unsupported));
  const r = comp('Discover X, where X is the mana value of the exiled card.', 'Ellie and Alan, Paleontologists');
  check('compiles to a discover for the exiled card\'s mana value', r.supported && r.effects[0].kind === 'b123B-discover' && r.effects[0].amount.stat === 'mana value', JSON.stringify(r));
  { // the real activation: the cost exiles the chosen creature card, discover X uses ITS mana value
    const t = base(); const me = t.P(0); t.game.phase = 'precombat-main'; t.game.activePlayerId = me.playerId;
    const ell = mk(t, 0, 'battlefield', SC('Ellie and Alan, Paleontologists', 'Legendary Creature — Human Scientist', txt, { p: 3, t: 3 }));
    const gone = mk(t, 0, 'graveyard', SC('Gone Giant', 'Creature — Giant', '', { p: 4, t: 4, cmc: 4 }));
    const five = mk(t, 0, 'library', SC('Five Drop', 'Creature — Bear', '', { p: 1, t: 1, cmc: 5 })), four = mk(t, 0, 'library', SC('Four Drop', 'Creature — Bear', '', { p: 1, t: 1, cmc: 4 }));
    me.deck.remainingLibrary = [five, four, ...me.deck.remainingLibrary.filter(c => c !== five && c !== four)];
    const ab = parseActivatedAbilities(t.game.cardDefinitions[ell.definitionId]).filter(a => !a.manaAbility)[0];
    const seen = [];
    t.game.events = t.game.events || [];
    const r1 = t.ctl.dispatch({ type: 'activate', instanceId: ell.instanceId, abilityId: ab.id }, t.as(0));
    let guard = 0, d = t.decision();
    while (r1.ok && d && guard++ < 6) { seen.push(d.title || d.kind); t.answer(d.options ? d.options[0].id : undefined); d = t.decision(); }
    check('the activation is accepted', r1.ok, JSON.stringify(r1));
    check('the cost exiled the creature card', me.deck.exile.some(c => c.instanceId.split(':')[0] === gone.instanceId.split(':')[0]) && !has(gy(t, 0), gone), JSON.stringify(seen));
    check('discover 4 hits the mana value 4 card (skipping the 5)', seen.some(x => /Four Drop/.test(String(x))) && !seen.some(x => /Five Drop/.test(String(x))), JSON.stringify(seen));
  }
  check('near miss: "the mana value of the discarded card" is not this reader', !comp('Discover X, where X is the mana value of the sacrificed card.').effects.some(e => e.amount?.stat === 'mana value'));
}

// ---------------- Sandman's Quicksand ----------------
section("Sandman's Quicksand: -2/-2 to all creatures, or only to opponents' creatures if the mayhem cost was paid");
{
  const r = comp("All creatures get -2/-2 until end of turn. If this spell's mayhem cost was paid, creatures your opponents control get -2/-2 until end of turn instead.", "Sandman's Quicksand");
  check('compiles (the condition then the instead branch)', r.supported && r.effects.filter(e => e.kind === 'pump-each').length === 2, JSON.stringify(r.effects));
  for (const mode of ['normal', 'mayhem']) {
    const t = base(); const mine = cr(t, 0, 'Mine', '', 4), theirs = cr(t, 1, 'Theirs', '', 4);
    const spell = mk(t, 0, 'hand', SC("Sandman's Quicksand", 'Sorcery'));
    t.game.__resolvingFull = { kind: 'spell', card: spell, castMode: mode, fromZone: mode === 'mayhem' ? 'graveyard' : 'hand' };
    try { apply(t, 0, r, { sourceId: spell.instanceId }); } finally { delete t.game.__resolvingFull; }
    const pw = c => (c.temporaryEffects || []).filter(e => e.kind === 'pt').reduce((n, e) => n + Number(e.power || 0), 0);
    check(`${mode}: opponents' creatures get -2/-2`, pw(theirs) === -2, JSON.stringify(theirs.temporaryEffects));
    check(`${mode}: my creatures ${mode === 'mayhem' ? 'are untouched' : 'get -2/-2'}`, pw(mine) === (mode === 'mayhem' ? 0 : -2), JSON.stringify(mine.temporaryEffects));
  }
}

// ---------------- Majestic Myriarch ----------------
section('Majestic Myriarch: twice the creatures; gains each keyword a creature you control has');
{
  const txt = "Majestic Myriarch's power and toughness are each equal to twice the number of creatures you control.\nAt the beginning of each combat, this creature gains flying until end of turn if you control a creature with flying. The same is true for first strike, double strike, deathtouch, haste, hexproof, indestructible, lifelink, menace, reach, trample, and vigilance.";
  const t = base(); const my = mk(t, 0, 'battlefield', SC('Majestic Myriarch', 'Creature — Chimera', txt, { p: 0, t: 0 }));
  const rep = analyzeDefinitionSupport(t.game.cardDefinitions[my.definitionId]);
  check('the card is fully automatic (the CDA static is one the audit knows)', rep.unsupported.every(u => /^Static: /.test(u) && staticAutoB116C(u.replace(/^Static: /, ''))), JSON.stringify(rep.unsupported));
  const def = () => t.game.cardDefinitions[my.definitionId];
  check('alone: power and toughness 2', effectivePower(my, def(), t.game) === 2 && effectiveToughness(my, def(), t.game) === 2, `${effectivePower(my, def(), t.game)}/${effectiveToughness(my, def(), t.game)}`);
  const flier = cr(t, 0, 'Flier', 'Flying'), dt = cr(t, 0, 'Toucher', 'Deathtouch'), theirs = mk(t, 1, 'battlefield', SC('Their Trampler', 'Creature — Bear', 'Trample', { p: 1, t: 1, keywords: ['Trample'] }));
  check('with two more creatures of mine: 6/6 (opponents\' creatures do not count)', effectivePower(my, def(), t.game) === 6 && effectiveToughness(my, def(), t.game) === 6, `${effectivePower(my, def(), t.game)}`);
  const r = comp("This creature gains flying until end of turn if you control a creature with flying. The same is true for first strike, double strike, deathtouch, haste, hexproof, indestructible, lifelink, menace, reach, trample, and vigilance.", 'Majestic Myriarch');
  check('compiles to one check per keyword (12)', r.supported && r.effects.filter(e => e.kind === 'grant-keyword').length === 12, String(r.effects.length));
  const has2 = k => cardHasKeyword(my, def(), k, t.game);
  check('before the trigger it has none of them', !['flying', 'deathtouch', 'trample', 'first strike', 'haste'].some(has2), ['flying', 'deathtouch', 'trample', 'first strike', 'haste'].filter(has2).join(','));
  apply(t, 0, r, { sourceId: my.instanceId });
  check('it gains flying and deathtouch (creatures I control have them)', has2('flying') && has2('deathtouch'));
  check('it does not gain trample (only an opponent has it), nor others', !has2('trample') && !has2('first strike') && !has2('lifelink') && !has2('haste') && !has2('vigilance'), ['trample','first strike','lifelink','haste','vigilance','menace','reach'].filter(has2).join(','));
  check('near miss: a mismatched keyword stays by hand', !comp('This creature gains flying until end of turn if you control a creature with reach. The same is true for first strike and trample.', 'Majestic Myriarch').supported);
}

// ---------------- Goliath Hatchery ----------------
section('Goliath Hatchery: corrupted upkeep, choose a creature, draw its total toxic value');
{
  const txt = 'Corrupted — At the beginning of your upkeep, if an opponent has three or more poison counters, choose a creature you control, then draw cards equal to its total toxic value.';
  const t0 = base(); const c0 = mk(t0, 0, 'battlefield', SC('Goliath Hatchery', 'Enchantment', txt));
  const rep = analyzeDefinitionSupport(t0.game.cardDefinitions[c0.definitionId]);
  check('the upkeep ability compiles (the enters ability is a separate clause)', !(rep.unsupported || []).some(g => /Corrupted|upkeep/i.test(g)), JSON.stringify(rep.unsupported));
  const r = comp('If an opponent has three or more poison counters, choose a creature you control, then draw cards equal to its total toxic value.', 'Goliath Hatchery');
  for (const [poison, want] of [[3, 3], [2, 0]]) {
    const t = base(); const me = t.P(0); t.P(1).poison = poison;
    const tox = cr(t, 0, 'Toxic Bear', 'Toxic 2\nToxic 1'), plain = cr(t, 0, 'Plain'), one = cr(t, 0, 'One', 'Toxic 1');
    const lib0 = me.deck.remainingLibrary.length, h0 = me.deck.hand.length;
    const b = { sourceId: null }; const asked = gather(t, 0, r, b, q => tox.instanceId);
    apply(t, 0, r, b);
    check(`opponent at ${poison} poison: draws ${want}`, me.deck.hand.length === h0 + want, `${h0}->${me.deck.hand.length}`);
    if (want) check('the creature is chosen by me from my creatures', asked.length === 1 && asked[0].options.length === 3, JSON.stringify(asked.map(q => q.options?.length)));
  }
  { // a creature with no toxic draws nothing
    const t = base(); t.P(1).poison = 5; const plain = cr(t, 0, 'Plain'); const h0 = t.P(0).deck.hand.length; const b = { sourceId: null };
    gather(t, 0, r, b, q => plain.instanceId); apply(t, 0, r, b);
    check('a creature without toxic: no cards', t.P(0).deck.hand.length === h0);
  }
  { // no creature: nothing, no error
    const t = base(); t.P(1).poison = 5; const h0 = t.P(0).deck.hand.length; const b = { sourceId: null };
    gather(t, 0, r, b, q => q.options[0].id); apply(t, 0, r, b);
    check('no creature: nothing happens', t.P(0).deck.hand.length === h0);
  }
}
done();
