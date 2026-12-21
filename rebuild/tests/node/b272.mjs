// Phase 14 batch 57 (agent A): Death's Presence, Anvil of Bogardan, blight N (Sinister Gnarlbark, Shadow Urchin), Ashcoat of the Shadow Swarm.
//   node tests/node/b272.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b272-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const apply = (t, r, bindings = {}, who = 0) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
const bf = (t, i = 0) => t.P(i).deck.battlefield, gy = (t, i = 0) => t.P(i).deck.graveyard, hand = (t, i = 0) => t.P(i).deck.hand, lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const CRE = (name, p = 2, tt = 2, x = {}) => SC(name, 'Creature — Bear', '', { p, t: tt, ...x });
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const r = analyzeDefinitionSupport(/Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d); const spell = /Instant|Sorcery/i.test(type); return !r.unsupported.filter(u => !(spell && u.startsWith('Static: ')) && !/^Static: (?:Enchant |Plainswalk|Morph )/.test(u)).length; };
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const play = (t, src, event) => { queueTriggers(t.game, event); return pendingFor(t, src).map(row => ({ row, b: { ...triggerBindings(t.game, row), sourceId: src.instanceId }, r: comp(row.effectText || row.abilityText, row.sourceName || 'Test Card') })); };
const gather = (t, r, b, answer, who = 0, source = null) => { const seen = []; gatherRequirements(t.game, { player: t.P(who), sourceName: 'Test Card', cancellable: false, source }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d, seen.length - 1); }); return seen; };
const topLib = (t, i, cards) => { const l = lib(t, i); for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); } };

const A = (...rxs) => d => { const ids = rxs.map(rx => optId(d, rx)).filter(Boolean); return d.kind === 'choose-one' ? ids[0] : ids; };
const optId = (d, rx) => (d.options || []).find(o => rx.test(JSON.stringify(o)))?.id;

section("Death's Presence: counters equal to the power of the creature that died, on a target creature you control");
{
  const TXT = "Whenever a creature you control dies, put X +1/+1 counters on target creature you control, where X is the power of the creature that died.";
  check('the card is automatic', auto("Death's Presence", 'Enchantment', TXT));
  const t = base(); const src = mk(t, 0, 'battlefield', SC("Death's Presence", 'Enchantment', TXT));
  const dier = mk(t, 0, 'battlefield', CRE('Big Dier', 5, 5)), other = mk(t, 0, 'battlefield', CRE('Keeper', 1, 1)), foe = mk(t, 1, 'battlefield', CRE('Foe', 3, 3));
  dier.counters = { '+1/+1': 1 };   // power 6 as it dies
  let rows = [];
  moveCard(t.game, dier.instanceId, 'graveyard', { onEvent: e => rows.push(...play(t, src, e)) });
  check('one trigger', rows.length === 1, String(rows.length));
  const { r, b } = rows[0];
  check('compiles to counters with the last-known power', r.supported && r.effects[0].amount?.bind === '__lastPower', JSON.stringify(r));
  check('the power as it died is bound (5 + counter)', b.__lastPower === 6, String(b.__lastPower));
  const seen = gather(t, r, b, A(/Keeper/));
  check('the dead creature is not a choice', !seen.some(d => (d.options || []).some(o => /Big Dier/.test(JSON.stringify(o)))));
  apply(t, r, b);
  check('Keeper got 6 counters', Number(other.counters?.['+1/+1'] || 0) === 6, JSON.stringify(other.counters));
  const t2 = base(); const s2 = mk(t2, 0, 'battlefield', SC("Death's Presence", 'Enchantment', TXT)); const f2 = mk(t2, 1, 'battlefield', CRE('Foe', 3, 3));
  let n = 0; moveCard(t2.game, f2.instanceId, 'graveyard', { onEvent: e => { n += play(t2, s2, e).length; } });
  check("an opponent's creature dying: no trigger", n === 0, String(n));
}

section('Anvil of Bogardan: the player whose draw step it is draws an additional card, then discards a card');
{
  const TXT = "Players have no maximum hand size.\nAt the beginning of each player's draw step, that player draws an additional card, then discards a card.";
  check('the card is automatic', auto('Anvil of Bogardan', 'Artifact', TXT, {}));
  for (const who of [0, 1]) {
    const t = base(); const src = mk(t, 0, 'battlefield', SC('Anvil of Bogardan', 'Artifact', TXT));
    topLib(t, who, [CRE('Drawn Card')]);
    const pl = t.P(who).playerId, h0 = hand(t, who).length, o = 1 - who, oh0 = hand(t, o).length;
    t.game.activePlayerId = pl;
    const rows = play(t, src, { type: 'draw-step', playerId: pl, controllerId: pl, activePlayerId: pl });
    check(`player ${who}'s draw step: one trigger`, rows.length === 1, String(rows.length));
    const { r, b } = rows[0];
    check('eventPlayer is the draw-step player', b.eventPlayer === pl, String(b.eventPlayer));
    const seen = gather(t, r, b, A(/Drawn Card/), 0);
    apply(t, r, b);
    const drew = hand(t, who).length, inGy = gy(t, who).some(c => definitionFor(t.game, c).name === 'Drawn Card');
    check(`player ${who}: one card drawn, one discarded (the drawn card is a legal pick)`, drew === h0 && inGy, `${h0} -> ${drew}, gy ${gy(t, who).length}`);
    check('the other player is untouched', hand(t, o).length === oh0 && gy(t, o).length === 0);
  }
}

section('blight N: put N -1/-1 counters on a creature you control (not optional)');
{
  const TXT = 'At the beginning of your end step, draw a card and blight 1. (Put a -1/-1 counter on a creature you control.)';
  check('Sinister Gnarlbark is automatic', auto('Sinister Gnarlbark', 'Creature — Plant Wizard', TXT, { p: 3, t: 3 }));
  check('Shadow Urchin is automatic', auto('Shadow Urchin', 'Creature — Shapeshifter', 'Whenever this creature attacks, blight 1. (Put a -1/-1 counter on a creature you control.)', { p: 3, t: 4 }));
  const r = comp('draw a card and blight 1.');
  check('draw then one counter', r.supported && r.effects.length === 2 && r.effects[1].counter === '-1/-1' && r.effects[1].amount === 1, JSON.stringify(r));
  const t = base(); const a = mk(t, 0, 'battlefield', CRE('Mine A', 3, 3)), bb = mk(t, 0, 'battlefield', CRE('Mine B', 3, 3)), foe = mk(t, 1, 'battlefield', CRE('Foe', 3, 3));
  const b = {}; const seen = gather(t, r, b, A(/Mine B/));
  check('with two creatures I must pick one (no decline)', seen.every(d => !d.allowNone));
  check('only my creatures are offered', seen.every(d => !(d.options || []).some(o => /Foe/.test(JSON.stringify(o)))) && seen.some(d => (d.options || []).some(o => /Mine A/.test(JSON.stringify(o)))), JSON.stringify(seen).slice(0, 300));
  const h0 = hand(t).length; apply(t, r, b);
  check('drew a card and the chosen creature got a -1/-1 counter', hand(t).length === h0 + 1 && Number(bb.counters?.['-1/-1'] || 0) === 1 && !a.counters?.['-1/-1'], JSON.stringify([bb.counters, a.counters]));
  const r2 = comp('blight 2.'); const b2 = {}; gather(t, r2, b2, A(/Mine A/)); apply(t, r2, b2);
  check('blight 2: two counters', Number(a.counters?.['-1/-1'] || 0) === 2, JSON.stringify(a.counters));
  const t3 = base(); const r3 = comp('blight 1.'); const b3 = {}; gather(t3, r3, b3, () => []);
  let threw = false; try { apply(t3, r3, b3); } catch (e) { threw = true; }
  check('with no creature: nothing happens, no error', !threw);
}

section('Ashcoat of the Shadow Swarm: may mill four; if you do, return up to two Rats from the graveyard');
{
  const TXT = 'At the beginning of your end step, you may mill four cards. If you do, return up to two Rat creature cards from your graveyard to your hand. (To mill a card, put the top card of your library into your graveyard.)';
  check('the card is automatic', auto('Ashcoat of the Shadow Swarm', 'Creature — Rat', TXT, { p: 2, t: 2 }));
  const r = comp('you may mill four cards. If you do, return up to two Rat creature cards from your graveyard to your hand.');
  const RAT = n => SC(n, 'Creature — Rat', '', { p: 1, t: 1 });
  const setup = () => { const t = base(); mk(t, 0, 'graveyard', RAT('Old Rat')); topLib(t, 0, [RAT('Milled Rat 1'), CRE('Milled Bear'), RAT('Milled Rat 2'), RAT('Milled Rat 3')]); return t; };
  { // yes: the milled rats can be picked, a bear cannot
    const t = setup(); const b = {};
    const seen = gather(t, r, b, d => d.kind === 'confirm' || d.kind === 'yes-no' ? true : ['Old Rat', 'Milled Rat 1', 'Milled Rat 2'].map(n => optId(d, new RegExp(n))).filter(Boolean));
    const pick = seen.find(d => (d.options || []).length);
    check('the milled Rats and the old Rat are offered, the Bear is not', pick && ['Old Rat', 'Milled Rat 1', 'Milled Rat 3'].every(n => optId(pick, new RegExp(n))) && !optId(pick, /Milled Bear/), JSON.stringify(seen).slice(0, 300));
    apply(t, r, b);
    const names = hand(t).map(c => definitionFor(t.game, c).name);
    check('four cards milled', gy(t).length + names.filter(n => /Rat/.test(n)).length >= 5, String(gy(t).length));
    check('up to two Rats returned (those picked)', names.filter(n => /Rat/.test(n)).length >= 2 && !names.includes('Milled Bear'), JSON.stringify(names));
  }
  { // no: nothing milled, nothing returned even if picked
    const t = setup(); const b = {}; const l0 = lib(t).length;
    gather(t, r, b, d => d.kind === 'confirm' || d.kind === 'yes-no' ? false : [optId(d, /Old Rat/)].filter(Boolean));
    apply(t, r, b);
    check('declined: library untouched, Old Rat stays in the graveyard', lib(t).length === l0 && gy(t).some(c => definitionFor(t.game, c).name === 'Old Rat') && !hand(t).some(c => definitionFor(t.game, c).name === 'Old Rat'));
  }
}

section('"Players have no maximum hand size." (Anvil of Bogardan) lifts the cleanup discard for every player');
{
  const hasPrompt = withCard => {
    const t = newGame(['white', 'simic'], { keepHands: true }); t.keepAll();
    if (withCard) mk(t, 1, 'battlefield', SC('Hand Cap Test', 'Artifact', 'Players have no maximum hand size.'));
    for (let i = 0; i < 3; i++) t.edit({ kind: 'draw', playerId: t.P(0).playerId, count: 1 });
    t.do(0, { type: 'end-turn' });
    return { prompt: t.view(0).prompt?.kind === 'discard', hand: t.P(0).deck.hand.length };
  };
  const without = hasPrompt(false), withIt = hasPrompt(true);
  check('without it: 11 cards and a discard prompt', without.prompt && without.hand === 11, JSON.stringify(without));
  check("with it (on the opponent's side): no prompt, nothing discarded", !withIt.prompt && withIt.hand === 11, JSON.stringify(withIt));
}

section("Kroxa: each opponent discards; one who didn't discard a nonland card loses 3 life");
{
  const TXT = "When Kroxa enters, sacrifice it unless it escaped.\nWhenever Kroxa enters or attacks, each opponent discards a card, then each opponent who didn't discard a nonland card this way loses 3 life.";
  check('the triggers are automatic (escape is read by casting.js)', auto("Kroxa, Titan of Death's Hunger", 'Legendary Enchantment Creature — Elk Noble', TXT, { p: 6, t: 6 }));
  const r = comp("each opponent discards a card, then each opponent who didn't discard a nonland card this way loses 3 life.");
  const t = base(4); t.game.players.forEach(p => { p.life = 40; });
  const bear = () => CRE('Hand Bear'), forest = () => SC('Hand Forest', 'Basic Land — Forest');
  mk(t, 1, 'hand', bear()); mk(t, 1, 'hand', forest());      // picks the nonland
  mk(t, 2, 'hand', bear()); mk(t, 2, 'hand', forest());      // picks the land
  for (const c of hand(t, 3).splice(0)) lib(t, 3).push(c);   // empty hand
  mk(t, 0, 'hand', forest());                                // mine: untouched
  const b = {};
  gather(t, r, b, d => d.playerId === t.P(1).playerId ? [optId(d, /Hand Bear/)] : d.playerId === t.P(2).playerId ? [optId(d, /Hand Forest/)] : []);
  apply(t, r, b);
  check('opponent 1 discarded a nonland: no life loss', t.P(1).life === 40 && gy(t, 1).length === 1, `${t.P(1).life}`);
  check('opponent 2 discarded a land: loses 3', t.P(2).life === 37 && gy(t, 2).length === 1, `${t.P(2).life}`);
  check('opponent 3 had no card to discard: loses 3', t.P(3).life === 37, `${t.P(3).life}`);
  check('I discard nothing and lose nothing', hand(t, 0).length === 1 && t.P(0).life === 40);
}

done();
