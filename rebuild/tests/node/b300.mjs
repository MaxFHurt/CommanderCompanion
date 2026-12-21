// Phase 14 batch 66 (agent B): Non-Human Cannonball, Sawtooth Loon, Ceta Sanctuary, Clockwork Servant, Jagged Poppet, Idol of Endurance.   node tests/node/b300.mjs
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b114.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';


import { triggerBindings } from '../../src/game/ops.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { activationBlock } from '../../src/game/legal.js';
import { activationOnlyReasonB64R } from '../../src/engine/activation-b64r.js';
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
const hand = t => t.P(0).deck.hand.length;
const cmcCard = (name, type, cm, x = {}) => { const s = SC(name, type, '', x); s.cmc = cm; return s; };

section('Non-Human Cannonball: die roll, damage only on 4 or less');
{
  const txt = 'Roll a six-sided die. If the result is 4 or less, this creature deals that much damage to you.';
  check('compiles', comp(txt).supported && comp(txt).effects.length === 3, JSON.stringify(comp(txt).effects));
  check('a 5-or-less near miss stays by hand', !comp('Roll a six-sided die. If the result is 4 or less, this creature deals that much damage to each opponent.').supported);
  let low = 0, high = 0, bad = 0;
  for (let i = 0; i < 40; i++) {
    const t = base(); const l0 = t.P(0).life, b = { sourceId: null };
    applyEffects(t.game, t.P(0).playerId, comp(txt, 'Cannonball').effects, b);
    const r = Number(b.dieResult), lost = l0 - t.P(0).life;
    if (r <= 4) low++; else high++;
    if (r <= 4 ? lost !== r : lost !== 0) bad++;
  }
  check('damage is exactly the roll when 4 or less, else none', bad === 0, `${bad} wrong`);
  check('both outcomes were seen', low > 0 && high > 0, `${low}/${high}`);
}

section('Sawtooth Loon: draw two, put two cards from hand on the bottom');
{
  const txt = 'Draw two cards, then put two cards from your hand on the bottom of your library.';
  const r = comp(txt);
  check('compiles', r.supported && r.requirements.length === 1 && r.requirements[0].plusDraw === 2, JSON.stringify(r));
  const t = base(); const a = mk(t, 0, 'hand', SC('A', 'Instant')), b = mk(t, 0, 'hand', SC('B', 'Instant')), c = mk(t, 0, 'hand', SC('C', 'Instant'));
  const lib0 = t.P(0).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, b176Bbot: [a.instanceId, c.instanceId] });
  const lib = t.P(0).deck.remainingLibrary;
  check('hand: 3 + 2 drawn - 2 = 3', hand(t) === 3, `${hand(t)}`);
  check('library back to its size', lib.length === lib0, `${lib0} -> ${lib.length}`);
  check('the chosen cards are the bottom two, in order', lib[lib.length - 2].instanceId === a.instanceId && lib[lib.length - 1].instanceId === c.instanceId);
  const t2 = base(); const x = mk(t2, 0, 'hand', SC('X', 'Instant'));
  let threw = false; try { applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, b176Bbot: [x.instanceId] }); } catch { threw = true; }
  check('choosing one card instead of two is refused', threw);
  const t3 = base(); const y = mk(t3, 0, 'hand', SC('Y', 'Instant'));
  threw = false; try { applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: null, b176Bbot: [y.instanceId, y.instanceId] }); } catch { threw = true; }
  check('the same card twice is refused', threw);
}

section('Ceta Sanctuary: red or green permanent: loot; both: draw two then discard');
{
  const txt = 'if you control a red or green permanent, draw a card, then discard a card. If you control a red permanent and a green permanent, instead draw two cards, then discard a card.';
  const r = comp(txt);
  check('compiles', r.supported, JSON.stringify(r.unsupported));
  const play = (perms) => {
    const t = base(); for (const col of perms) mk(t, 0, 'battlefield', SC(`P${col}`, 'Creature — Elf', '', { colors: [col], p: 1, t: 1 }));
    const d = mk(t, 0, 'hand', SC('Junk', 'Instant')); const h0 = hand(t);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, discardCards0: [d.instanceId] });
    return hand(t) - h0;
  };
  check('red only: draw 1, discard 1 (net 0)', play(['R']) === 0);
  check('green only: net 0', play(['G']) === 0);
  check('both: draw 2, discard 1 (net +1)', play(['R', 'G']) === 1);
  const t = base(); const d = mk(t, 0, 'hand', SC('Junk', 'Instant')); const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, discardCards0: [d.instanceId] });
  check('neither colour: nothing happens', hand(t) === h0);
  check('a different colour pair stays by hand when the wording differs', !comp('if you control a red or green permanent, draw a card, then discard a card. If you control a red permanent and a blue permanent, instead draw two cards, then discard a card.').supported);
}

section('Clockwork Servant: three mana of one colour');
{
  const r = comp('If at least three mana of the same color was spent to cast it, draw a card.');
  check('compiles', r.supported, JSON.stringify(r));
  const go = counts => { const t = base(); const s = mk(t, 0, 'battlefield', SC('Servant', 'Artifact Creature — Construct', '', { p: 2, t: 2 })); s.colorCounts = counts; const h0 = hand(t);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: s.instanceId }); return hand(t) - h0; };
  check('GGG: draws', go({ G: 3 }) === 1);
  check('G G U: no draw', go({ G: 2, U: 1 }) === 0);
  check('UUUU: draws', go({ U: 4 }) === 1);
  check('colourless / unrecorded: no draw', go({}) === 0);
}

section('Jagged Poppet: discard as many cards as the damage');
{
  const r = comp('Discard that many cards.');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base(); const a = mk(t, 0, 'hand', SC('A', 'Instant')), b = mk(t, 0, 'hand', SC('B', 'Instant')), c = mk(t, 0, 'hand', SC('C', 'Instant'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventAmount: 2, discardCards0: [a.instanceId, b.instanceId] });
  check('2 damage: two discarded', hand(t) === 1 && t.P(0).deck.graveyard.length === 2, `${hand(t)}/${t.P(0).deck.graveyard.length}`);
}

section('Idol of Endurance: exile small creature cards until it leaves, then they return to the graveyard');
{
  const txt = 'Exile all creature cards with mana value 3 or less from your graveyard until this artifact leaves the battlefield.';
  const r = comp(txt, 'Idol of Endurance');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base();
  const idol = mk(t, 0, 'battlefield', SC('Idol of Endurance', 'Artifact'));
  const small = mk(t, 0, 'graveyard', cmcCard('Small', 'Creature — Elf', 2, { p: 1, t: 1 })), big = mk(t, 0, 'graveyard', cmcCard('Big', 'Creature — Giant', 4, { p: 4, t: 4 })), spell = mk(t, 0, 'graveyard', cmcCard('Bolt', 'Instant', 1));
  for (const c of [small, big, spell]) t.game.cardDefinitions[c.definitionId].manaValue = Number(t.game.cardDefinitions[c.definitionId].manaValue ?? c.cmc ?? 0);
  t.game.cardDefinitions[small.definitionId].manaValue = 2; t.game.cardDefinitions[big.definitionId].manaValue = 4;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: idol.instanceId });
  const inGy = id => t.P(0).deck.graveyard.some(c => c.instanceId === id), inEx = id => t.P(0).deck.exile.some(c => c.instanceId === id);
  check('the small creature card is exiled', inEx(small.instanceId));
  check('the big creature card and the instant stay', inGy(big.instanceId) && inGy(spell.instanceId));
  moveCard(t.game, idol.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  check('when the Idol leaves, the card is back in the graveyard', inGy(small.instanceId) && !inEx(small.instanceId));
  // negative: the Idol already gone as it resolves: nothing is exiled for good
  const t2 = base(); const small2 = mk(t2, 0, 'graveyard', cmcCard('Small', 'Creature — Elf', 2, { p: 1, t: 1 })); t2.game.cardDefinitions[small2.definitionId].manaValue = 2;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null });
  check('no source on the battlefield: nothing is exiled', t2.P(0).deck.graveyard.some(c => c.instanceId === small2.instanceId));
}

section('Jagged Poppet / Clockwork Servant: through the real trigger path');
{
  const t = base();
  const pop = mk(t, 0, 'battlefield', SC('Jagged Poppet', 'Artifact Creature — Scarecrow', 'Whenever this creature is dealt damage, discard that many cards.\nWhenever this creature deals combat damage to a player, if you have no cards in hand, that player discards cards equal to the damage.', { p: 3, t: 3 }));
  const h = [1, 2, 3].map(i => mk(t, 0, 'hand', SC('H' + i, 'Instant')));
  for (const ev of [{ type: 'combat-damage-creature', sourceId: pop.instanceId === 'x' ? '' : 'other', controllerId: t.P(1).playerId, targetId: pop.instanceId, amount: 2 }, { type: 'damage-permanent', targetId: pop.instanceId, amount: 2, sourceId: 'other', controllerId: t.P(1).playerId }]) {
    const trg = collectTriggers(t.game, ev).filter(x => x.sourceId === pop.instanceId);
    check(`dealt-damage trigger fires on ${ev.type}`, trg.length === 1, String(trg.length));
    if (trg.length) { const b = triggerBindings(t.game, trg[0]); check(`  eventAmount is the damage (${ev.type})`, b.eventAmount === 2, JSON.stringify(b.eventAmount)); }
  }
  const dmg = { type: 'combat-damage-player', sourceId: pop.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3, power: 3 };
  let trg = collectTriggers(t.game, dmg).filter(x => x.sourceId === pop.instanceId);
  trg = collectTriggers(t.game, dmg).filter(x => x.sourceId === pop.instanceId);
  if (trg.length) { const o0 = [1, 2].map(i => mk(t, 1, 'hand', SC('N' + i, 'Instant'))); const g1 = t.P(1).deck.graveyard.length;
    applyEffects(t.game, t.P(0).playerId, trg[0].compiled.effects, { ...triggerBindings(t.game, trg[0]), discB174B: o0.map(c => c.instanceId) });
    check('with cards still in hand, resolving does nothing (condition checked as it resolves)', t.P(1).deck.graveyard.length === g1, `${g1} -> ${t.P(1).deck.graveyard.length}`);
    for (const c of o0) moveCard(t.game, c.instanceId, 'graveyard'); }
  for (const c of h) moveCard(t.game, c.instanceId, 'graveyard');
  trg = collectTriggers(t.game, dmg).filter(x => x.sourceId === pop.instanceId);
  check('empty hand: it fires', trg.length === 1);
  if (trg.length) {
    const b = triggerBindings(t.game, trg[0]);
    check('that player is the damaged player, amount the damage', b.eventPlayer === t.P(1).playerId && b.eventAmount === 3, JSON.stringify([b.eventPlayer, b.eventAmount]));
    const o = [1, 2, 3, 4].map(i => mk(t, 1, 'hand', SC('O' + i, 'Instant'))); const g0 = t.P(1).deck.graveyard.length;
    applyEffects(t.game, t.P(0).playerId, trg[0].compiled.effects, { ...b, discB174B: [o[0].instanceId, o[1].instanceId, o[2].instanceId] });
    check('the opponent discards 3', t.P(1).deck.graveyard.length === g0 + 3, `${g0} -> ${t.P(1).deck.graveyard.length}`);
  }
}
{
  const t = base();
  const mkServant = counts => { const s = mk(t, 0, 'battlefield', SC('Clockwork Servant', 'Artifact Creature — Construct', 'When this creature enters, if at least three mana of the same color was spent to cast it, draw a card.', { p: 2, t: 2 })); s.colorCounts = counts; return s; };
  const ev = s => ({ type: 'enters-battlefield', sourceId: s.instanceId, controllerId: t.P(0).playerId, ownerId: t.P(0).playerId, definitionId: s.definitionId, typeLine: 'Artifact Creature — Construct' });
  const a = mkServant({ R: 3 }), b = mkServant({ R: 2, G: 1 });
  const ta = collectTriggers(t.game, ev(a)).filter(x => x.sourceId === a.instanceId), tb = collectTriggers(t.game, ev(b)).filter(x => x.sourceId === b.instanceId);
  check('RRR: the trigger goes on the stack', ta.length === 1, String(ta.length));
  const h0 = hand(t);
  if (ta.length) applyEffects(t.game, t.P(0).playerId, ta[0].compiled.effects, triggerBindings(t.game, ta[0]));
  check('RRR: resolving draws a card', hand(t) === h0 + 1, `${h0} -> ${hand(t)}`);
  const h1 = hand(t);
  if (tb.length) applyEffects(t.game, t.P(0).playerId, tb[0].compiled.effects, triggerBindings(t.game, tb[0]));
  check('RRG: resolving draws nothing (condition checked as it resolves)', hand(t) === h1, `${h1} -> ${hand(t)}`);
}
section('Edifice of Authority: detain, only with three brick counters');
{
  const txt = "Until your next turn, target creature can't attack or block and its activated abilities can't be activated. Activate only if there are three or more brick counters on this artifact.";
  const r = comp(txt, 'Edifice of Authority');
  check('compiles to detain', r.supported && r.effects.some(e => e.kind === 'b110-detain') && r.effects.some(e => e.restriction === 'cant-attack-or-block'), JSON.stringify(r));
  const t = base();
  const ed = mk(t, 0, 'battlefield', SC('Edifice of Authority', 'Artifact', "{1}, {T}: Until your next turn, target creature can't attack or block and its activated abilities can't be activated. Activate only if there are three or more brick counters on this artifact."));
  const def = t.game.cardDefinitions[ed.definitionId];
  const ab = (analyzeDefinitionSupport(def).activated || [])[0]?.ability;
  check('the ability is found', !!ab);
  if (ab) {
    ed.counters = { brick: 2 }; const two = activationBlock(t.game, t.P(0), ed, ab) || activationOnlyReasonB64R(t.game, t.P(0), ed, ab, def);
    ed.counters = { brick: 3 }; const three = activationBlock(t.game, t.P(0), ed, ab) || activationOnlyReasonB64R(t.game, t.P(0), ed, ab, def);
    check('two counters: blocked', !!two, String(two)); check('three counters: allowed', !three, String(three));
  }
  const foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Ogre', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: ed.instanceId, target0: foe.instanceId });
  check('the target is detained until my next turn', (foe.temporaryEffects || []).some(e => e.kind === 'detained' && /turn-start/.test(e.expires)) && (foe.temporaryEffects || []).some(e => e.restriction === 'cant-attack-or-block'));
}

section('Deep Space Scan: draw per differently named land, no maximum hand size');
{
  const r = comp('Strange new worlds — Draw X cards, where X is the number of differently named lands you control. You have no maximum hand size until your next turn.', 'Deep Space Scan');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base(); for (const n of ['Island', 'Island', 'Swamp', 'Forest']) mk(t, 0, 'battlefield', SC(n, 'Basic Land — ' + n));
  const h0 = hand(t); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('three differently named lands: draws three', hand(t) === h0 + 3, `${h0} -> ${hand(t)}`);
}
section('Defiant Vanguard: at end of combat destroy it and every creature it blocked');
{
  const r = comp('At end of combat, destroy it and all creatures it blocked this turn.', 'Defiant Vanguard');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base();
  const van = mk(t, 0, 'battlefield', SC('Defiant Vanguard', 'Creature — Human Knight', '', { p: 2, t: 2 }));
  const hit = mk(t, 1, 'battlefield', SC('Hit', 'Creature — Ogre', '', { p: 3, t: 3 })), other = mk(t, 1, 'battlefield', SC('Other', 'Creature — Ogre', '', { p: 3, t: 3 }));
  t.game.combatState = { attackers: [{ instanceId: hit.instanceId }, { instanceId: other.instanceId }], blocks: { [t.P(0).playerId]: { assignments: [{ attackerId: hit.instanceId, blockerId: van.instanceId }] } } };
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: van.instanceId });
  const alive = c => t.game.players.some(p => p.deck.battlefield.some(x => x.instanceId === c.instanceId));
  check('nothing dies right away', alive(van) && alive(hit) && alive(other));
  queueTriggers(t.game, { type: 'end-combat', playerId: t.P(1).playerId });
  const pend = (t.game.pendingTriggers || []).filter(x => x.compiled?.effects?.some(e => e.kind === 'destroy'));
  check('a delayed trigger is waiting at end of combat', pend.length === 1, String((t.game.pendingTriggers || []).length));
  if (pend.length) resolveTrigger(t.game, pend[0], { ...triggerBindings(t.game, pend[0]) });
  check('the blocker and the creature it blocked are destroyed', !alive(van) && !alive(hit));
  check('a creature it did not block survives', alive(other));
}
section('Magus of the Unseen: take an artifact for the turn, it is tapped when it goes back');
{
  const txt = 'Untap target artifact an opponent controls and gain control of it until end of turn. It gains haste until end of turn. When you lose control of the artifact, tap it.';
  const r = comp(txt, 'Magus of the Unseen');
  check('reads: untap, control, haste, tap-on-revert; one target', r.supported && r.effects.length === 4 && r.effects[3].kind === 'b174A-tap-on-revert' && r.requirements.length === 1, JSON.stringify(r.effects));
  const t = base();
  const rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact', '', {})); rock.tapped = true;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: rock.instanceId });
  check('I control it, untapped', t.P(0).deck.battlefield.includes(rock) && !rock.tapped);
  advanceTurn(t.game);
  check('end of turn: back with its owner and TAPPED', t.P(1).deck.battlefield.includes(rock) && rock.tapped === true);
  check('"sacrifice it" instead of "tap it" stays by hand', !comp('Untap target artifact an opponent controls and gain control of it until end of turn. It gains haste until end of turn. When you lose control of the artifact, sacrifice it.').supported);
}
done();
