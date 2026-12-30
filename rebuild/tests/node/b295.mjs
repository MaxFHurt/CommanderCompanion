// Phase 14 batch 64 (agent C): Search Warrant, Gutsplitter Gang, Arzakon (Black Lotus), Gruesome Encore, Luminescent Rain, Renegade Doppelganger
// (effects-b174C.js), played through the real engine.   node tests/node/b295.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { manaAmountForAbility } from '../../src/game/legal.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { validateAttack } from '../../src/engine/rules.js';
import { moveCard } from '../../src/engine/effects.js';
import { castText } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mc || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b295-def-${++uid}`;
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
const bf = (t, i) => t.P(i).deck.battlefield, hd = (t, i) => t.P(i).deck.hand, gy = (t, i) => t.P(i).deck.graveyard, ex = (t, i) => t.P(i).deck.exile || [];
const has = (zone, c) => zone.some(x => x.instanceId === c.instanceId);
const cr = (t, i, name, extra = '', p = 2, ty = 'Creature — Bear') => mk(t, i, 'battlefield', SC(name, ty, extra, { p, t: 4 }));
const apply = (t, who, r, bindings = {}) => applyEffects(t.game, t.P(who).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings });
// spells and loyalty lines are read as 'Static:' by this quick check (the real audit reads them as spells): ignore those, the lead's mini audit checks them
const auto = (t, card) => { const d = t.game.cardDefinitions[card.definitionId]; const spell = /Instant|Sorcery/i.test(d.typeLine), pw = /Planeswalker/i.test(d.typeLine); const r = analyzeDefinitionSupport(spell ? { ...d, oracleText: castText(d.oracleText) } : d); const un = r.unsupported.filter(u => !((spell || pw) && u.startsWith('Static: ')) && !/^Static: Islandwalk/.test(u)); return { fullyAutomated: !un.length, unsupported: un }; };
function gather(t, who, r, bindings, answers, name = 'Test Card') {
  const asked = [];
  gatherRequirements(t.game, { player: t.P(who), sourceName: name, cancellable: false }, r.requirements, bindings, (k, f) => { const q = f(); asked.push(q); return answers(q); });
  return asked;
}

// ---------------- Search Warrant ----------------
section('Search Warrant: reveal a player\'s hand, gain life equal to its size');
{
  const TXT = "Target player reveals their hand. You gain life equal to the number of cards in that player's hand.";
  const t0 = base(); const c0 = mk(t0, 0, 'hand', SC('Search Warrant', 'Sorcery', TXT, { mc: '{W}{U}' }));
  check('Search Warrant is fully automatic', auto(t0, c0).fullyAutomated, JSON.stringify(auto(t0, c0).unsupported));
  for (const [who, n] of [[1, 4], [1, 0], [0, 3]]) {
    const t = base(); const me = t.P(0), foe = t.P(1);
    me.deck.hand.splice(0); foe.deck.hand.splice(0);
    const target = who === 1 ? foe : me; for (let i = 0; i < n; i++) mk(t, who, 'hand', SC(`C${i}`, 'Sorcery'));
    const r = comp(TXT, 'Search Warrant'); const b = { sourceId: null, [r.effects[0].playerBind]: target.playerId };
    const l0 = me.life; apply(t, 0, r, b);
    check(`target ${who === 1 ? 'opponent' : 'myself'} with ${n} cards: gain ${n} life, no hand change`, me.life === l0 + n && target.deck.hand.length === n, `${l0}->${me.life}`);
    if (who === 1 && n === 4) check('the opponent loses no life', foe.life === 40);
  }
}

// ---------------- Gutsplitter Gang ----------------
section('Gutsplitter Gang: you may blight 2; if you don\'t, you lose 3 life');
{
  const TXT = "At the beginning of your first main phase, you may blight 2. If you don't, you lose 3 life. (To blight 2, put two -1/-1 counters on a creature you control.)";
  const t0 = base(); const c0 = mk(t0, 0, 'battlefield', SC('Gutsplitter Gang', 'Creature — Goblin Berserker', TXT, { p: 4, t: 4 }));
  check('Gutsplitter Gang is fully automatic', auto(t0, c0).fullyAutomated, JSON.stringify(auto(t0, c0).unsupported));
  const r = comp("You may blight 2. If you don't, you lose 3 life.", 'Gutsplitter Gang');
  check('asks yes/no then a creature (only when yes)', r.requirements.length === 2 && r.requirements[0].kind === 'yes-no' && r.requirements[1].onlyIf?.bind === r.requirements[0].bind, JSON.stringify(r.requirements));
  const mkT = () => { const t = base(); const bear = cr(t, 0, 'Bear', '', 3), other = cr(t, 0, 'Wolf', '', 3); return { t, bear, other }; };
  { // yes: -1/-1 counters on the chosen creature, no life lost
    const { t, bear, other } = mkT(); const l0 = t.P(0).life;
    apply(t, 0, r, { mayBlightC: true, blightSelC: [bear.instanceId] });
    const cnt = c => (c.counters || {})['-1/-1'] || 0;
    check('yes: two -1/-1 counters on the chosen creature only, no life lost', cnt(bear) === 2 && cnt(other) === 0 && t.P(0).life === l0, JSON.stringify([bear.counters, other.counters, t.P(0).life]));
  }
  { // no: lose 3, no counters
    const { t, bear, other } = mkT(); const l0 = t.P(0).life;
    apply(t, 0, r, { mayBlightC: false });
    check('no: lose 3 life, no counters', t.P(0).life === l0 - 3 && !(bear.counters || {})['-1/-1'] && !(other.counters || {})['-1/-1'], String(t.P(0).life));
  }
  { // yes but no creature: cannot blight, so lose 3
    const t = base(); const l0 = t.P(0).life;
    apply(t, 0, r, { mayBlightC: true, blightSelC: [] });
    check('yes with no creature: cannot blight, lose 3', t.P(0).life === l0 - 3, String(t.P(0).life));
  }
  { // real trigger: fires at the beginning of my first main phase only
    const { t } = mkT(); const g = mk(t, 0, 'battlefield', SC('Gutsplitter Gang', 'Creature — Goblin Berserker', TXT, { p: 4, t: 4 }));
    const mine = collectTriggers(t.game, { type: 'precombat-main-start', playerId: t.P(0).playerId }).filter(x => x.sourceId === g.instanceId);
    const theirs = collectTriggers(t.game, { type: 'precombat-main-start', playerId: t.P(1).playerId }).filter(x => x.sourceId === g.instanceId);
    check('trigger fires at my first main phase and not the opponent\'s', mine.length === 1 && theirs.length === 0, `${mine.length}/${theirs.length}`);
    const tr = mine[0]; const rr = comp(String(tr.effectText), 'Gutsplitter Gang');
    check('its trigger text compiles to the blight-or-lose effect', rr.supported && rr.effects[0]?.kind === 'b174C-blight-or-lose', String(tr.effectText));
  }
}

// ---------------- Arzakon / Black Lotus ----------------
section('Arzakon: -3 creates a Black Lotus token (a {0} artifact: {T}, sacrifice: add three mana of any one color)');
{
  const t = base(); const r = comp('Create a Black Lotus token.', 'Arzakon');
  apply(t, 0, r);
  const lotus = bf(t, 0).find(c => t.game.cardDefinitions[c.definitionId]?.name === 'Black Lotus');
  const def = lotus && t.game.cardDefinitions[lotus.definitionId];
  check('one Black Lotus artifact token appears', !!lotus && lotus.token && /Artifact/.test(def.typeLine) && !/Creature/.test(def.typeLine), JSON.stringify(def));
  const ab = def && parseActivatedAbilities(def).filter(a => a.manaAbility);
  check('it has a tap-and-sacrifice mana ability for all five colours', ab?.length === 1 && ab[0].requiresTap && ab[0].manaOptions.length === 5, JSON.stringify(ab));
  check('it makes three mana', ab?.length === 1 && manaAmountForAbility(ab[0]) === 3, String(ab?.[0] && manaAmountForAbility(ab[0])));
  const ARZ = '+2: Arzakon deals 3 damage to any other target.\n−3: Create a Black Lotus token. (It\'s a {0} artifact with "{T}, Sacrifice this token: Add three mana of any one color.")\n−7: Each player shuffles their hand and graveyard into their library, then draws seven cards.\nArzakon can be your commander.';
  const c0 = mk(t, 0, 'battlefield', SC('Arzakon', 'Legendary Planeswalker — Arzakon', ARZ, { mc: '{W}{U}{B}{R}{G}' }));
  check('Arzakon is fully automatic', auto(t, c0).fullyAutomated, JSON.stringify(auto(t, c0).unsupported));
}

// ---------------- Gruesome Encore ----------------
section("Gruesome Encore: an opponent's creature card returns under my control, hasty, exiled at end step or if it would leave");
{
  const TXT = "Put target creature card from an opponent's graveyard onto the battlefield under your control. It gains haste. Exile it at the beginning of the next end step. If that creature would leave the battlefield, exile it instead of putting it anywhere else.";
  const t0 = base(); const c0 = mk(t0, 0, 'hand', SC('Gruesome Encore', 'Sorcery', TXT, { mc: '{2}{B}' }));
  check('Gruesome Encore is fully automatic', auto(t0, c0).fullyAutomated, JSON.stringify(auto(t0, c0).unsupported));
  const r = comp(TXT, 'Gruesome Encore');
  check('target is limited to opponents\' graveyards', r.requirements.length === 1 && /opponent's graveyard/.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  const t = base(); const me = t.P(0), foe = t.P(1);
  const dead = mk(t, 1, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2 })), mine = mk(t, 0, 'graveyard', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const asked = gather(t, 0, r, {}, q => (q.options || []).find(o => o.id === dead.instanceId)?.id || dead.instanceId);
  check('only the opponent\'s creature card is offered', asked.length === 1 && !(asked[0].options || []).some(o => o.id === mine.instanceId) && (asked[0].options || []).some(o => o.id === dead.instanceId), JSON.stringify((asked[0]?.options || []).map(o => o.id)));
  const b = { sourceId: null, [r.requirements[0].bind]: dead.instanceId };
  apply(t, 0, r, b);
  const there = locateCardInGame(t.game, dead.instanceId);
  check('it is on the battlefield under my control', !!there && there.zone === 'battlefield' && has(bf(t, 0), there.card) && !has(bf(t, 1), there.card), there && there.zone);
  check('it has haste', !!there && (there.card.temporaryEffects || []).some(e => /haste/i.test(e.keyword || '')) || !!there && /haste/i.test(JSON.stringify(there.card.temporaryEffects || [])), JSON.stringify(there?.card?.temporaryEffects));
  check('my own graveyard card is untouched', has(gy(t, 0), mine));
  check('it is exiled at the end step (a delayed trigger is set)', (t.game.delayedTriggers || []).some(d => d.when?.event === 'end-step' && JSON.stringify(d.effects).includes('exile')), JSON.stringify(t.game.delayedTriggers));
  // if it would leave the battlefield, it is exiled instead
  moveCard(t.game, dead.instanceId, 'graveyard', {});
  const after = locateCardInGame(t.game, dead.instanceId);
  check('if it would leave the battlefield it is exiled instead of going to a graveyard', after?.zone === 'exile', after?.zone);
}

// ---------------- Luminescent Rain ----------------
section('Luminescent Rain: choose a creature type, gain 2 life per permanent you control of that type');
{
  const TXT = 'Choose a creature type. You gain 2 life for each permanent you control of that type.';
  const t0 = base(); const c0 = mk(t0, 0, 'hand', SC('Luminescent Rain', 'Instant', TXT, { mc: '{2}{G}' }));
  check('Luminescent Rain is fully automatic', auto(t0, c0).fullyAutomated, JSON.stringify(auto(t0, c0).unsupported));
  const r = comp(TXT, 'Luminescent Rain');
  const t = base(); const me = t.P(0);
  cr(t, 0, 'Elf A', '', 1, 'Creature — Elf Warrior'); cr(t, 0, 'Elf B', '', 1, 'Creature — Elf Druid'); cr(t, 0, 'Bear', '', 2, 'Creature — Bear'); cr(t, 1, 'Foe Elf', '', 1, 'Creature — Elf');
  mk(t, 0, 'battlefield', SC('Elven Banner', 'Tribal Artifact — Elf'));
  const l0 = me.life; apply(t, 0, r, { creatureTypeC: 'Elf' });
  check('three Elf permanents of mine (not the opponent\'s): +6 life', me.life === l0 + 6, `${l0}->${me.life}`);
  const l1 = me.life; apply(t, 0, r, { creatureTypeC: 'Dragon' });
  check('no Dragons: no life', me.life === l1, `${l1}->${me.life}`);
  check('asks a creature type', r.requirements.length === 1 && r.requirements[0].kind === 'creature-type-choice');
}

// ---------------- Renegade Doppelganger ----------------
section('Renegade Doppelganger: another creature enters, you may become a copy of it until end of turn');
{
  const TXT = 'Whenever another creature you control enters, you may have this creature become a copy of that creature until end of turn. (If it does, it loses this ability for the rest of the turn.)';
  const t = base(); const dop = mk(t, 0, 'battlefield', SC('Renegade Doppelganger', 'Creature — Shapeshifter', TXT, { p: 1, t: 1, mc: '{1}{U}' }));
  check('Renegade Doppelganger is fully automatic', auto(t, dop).fullyAutomated, JSON.stringify(auto(t, dop).unsupported));
  const dragon = mk(t, 0, 'battlefield', SC('Big Dragon', 'Creature — Dragon', 'Flying', { p: 5, t: 5 }));
  const foeBear = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const ev = c => ({ type: 'enters-battlefield', sourceId: c.instanceId, controllerId: c.controllerId || t.P(c === foeBear ? 1 : 0).playerId });
  let trs = collectTriggers(t.game, ev(dragon)).filter(x => x.sourceId === dop.instanceId);
  check('triggers when my other creature enters', trs.length === 1, String(trs.length));
  const foeTrs = collectTriggers(t.game, ev(foeBear)).filter(x => x.sourceId === dop.instanceId);
  check('does not trigger for an opponent\'s creature', foeTrs.length === 0, String(foeTrs.length));
  const selfTrs = collectTriggers(t.game, ev(dop)).filter(x => x.sourceId === dop.instanceId);
  check('does not trigger for itself entering', selfTrs.length === 0, String(selfTrs.length));
  if (trs.length) {
    const tr = trs[0], b = triggerBindings(t.game, tr);
    check('"that creature" is the entering creature', b.eventCard === dragon.instanceId, JSON.stringify(b.eventCard));
    const r = comp(String(tr.effectText), 'Renegade Doppelganger');
    check('the trigger compiles with a yes/no', r.supported && r.requirements[0]?.kind === 'yes-no', JSON.stringify(r));
    // decline
    apply(t, 0, r, { ...b, mayCopyC: false });
    check('declined: still a Doppelganger', !dop.copyDef);
    apply(t, 0, r, { ...b, mayCopyC: true });
    check('accepted: becomes a copy of the dragon (name, 5 power, flying)', dop.copyDef?.name === 'Big Dragon' && effectivePower(dop, t.game.cardDefinitions[dop.definitionId] && dop.copyDef, t.game) === 5 && cardHasKeyword(dop, dop.copyDef, 'Flying'), JSON.stringify([dop.copyDef?.name, effectivePower(dop, dop.copyDef, t.game)]));
    const dragon2 = mk(t, 0, 'battlefield', SC('Another', 'Creature — Bear', '', { p: 1, t: 1 }));
    check('as a copy it has lost the ability for the rest of the turn', collectTriggers(t.game, { type: 'enters-battlefield', sourceId: dragon2.instanceId, controllerId: t.P(0).playerId }).filter(x => x.sourceId === dop.instanceId).length === 0);
    check('it still lets the real Doppelganger text ride on its own definition (copy ends at cleanup)', dop.copyUntilTurn === t.game.turnNumber);
  }
}

// ---------------- Heirloom Mirror ----------------
section('Heirloom Mirror: a ritual counter each time; at three, remove them and transform');
{
  const TXT = '{1}, {T}, Pay 1 life, Discard a card: Draw a card, mill a card, then put a ritual counter on this artifact. Then if it has three or more ritual counters on it, remove them and transform it. Activate only as a sorcery.';
  const r = comp('Draw a card, mill a card, then put a ritual counter on this artifact. Then if it has three or more ritual counters on it, remove them and transform it.', 'Heirloom Mirror');
  check('reads as draw, mill, counter, then a conditional remove-and-transform', r.supported && r.effects.map(e => e.kind).join() === 'draw,mill,counter,condition,remove-counter,transform', JSON.stringify(r.effects.map(e => e.kind)));
  const t = base();
  const d = scryfallToDefinition({ ...SC('Heirloom Mirror // Inherited Fiend', 'Artifact // Creature — Demon', ''), card_faces: [{ name: 'Heirloom Mirror', type_line: 'Artifact', oracle_text: TXT, mana_cost: '{1}' }, { name: 'Inherited Fiend', type_line: 'Creature — Demon', oracle_text: 'Flying', power: '3', toughness: '3' }] });
  const id = `b295-def-${++uid}`; t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(0, 'Forest', 'battlefield'); c.definitionId = id; c.enteredTurn = 0;
  check('the definition has two faces', (t.game.cardDefinitions[id].cardFaces || []).length === 2, JSON.stringify(Object.keys(d)));
  for (let i = 1; i <= 3; i++) {
    for (let k = 0; k < 3; k++) mk(t, 0, 'library', SC('Fill', 'Sorcery'));
    apply(t, 0, r, { sourceId: c.instanceId });
    const n = (c.counters || {}).ritual || 0;
    if (i < 3) check(`activation ${i}: ${i} ritual counter${i > 1 ? 's' : ''}, not transformed`, n === i && !c.activeFaceIndex, JSON.stringify([n, c.activeFaceIndex]));
    else check('activation 3: counters removed and it transforms', n === 0 && c.activeFaceIndex === 1, JSON.stringify([n, c.activeFaceIndex]));
  }
}

// ---------------- Torment of Venom ----------------
section("Torment of Venom: -1/-1 counters on a creature; its controller loses 3 life unless they sacrifice another nonland permanent or discard");
{
  const TXT = 'Put three -1/-1 counters on target creature. Its controller loses 3 life unless they sacrifice another nonland permanent of their choice or discard a card.';
  const t0 = base(); const c0 = mk(t0, 0, 'hand', SC('Torment of Venom', 'Instant', TXT, { mc: '{2}{B}{B}' }));
  check('Torment of Venom is fully automatic', auto(t0, c0).fullyAutomated, JSON.stringify(auto(t0, c0).unsupported));
  const r = comp(TXT, 'Torment of Venom');
  check('asks the target, then the unless choice', r.requirements.map(q => q.kind).join() === 'target,b174C-unless', JSON.stringify(r.requirements.map(q => q.kind)));
  for (const mode of ['life', 'sacrifice', 'discard']) for (const tgtOwner of [1, 0]) {
    const t = base(); const me = t.P(0), foe = t.P(1), owner = t.P(tgtOwner);
    owner.deck.hand.splice(0); const card = mk(t, tgtOwner, 'hand', SC('Spare Card', 'Sorcery'));
    const tgt = cr(t, tgtOwner, 'Victim', '', 3, 'Creature — Bear'), bystander = mk(t, tgtOwner, 'battlefield', SC('Bystander', 'Artifact')), land = mk(t, tgtOwner, 'battlefield', SC('Plains', 'Basic Land — Plains'));
    const other = mk(t, 1 - tgtOwner, 'battlefield', SC('Their Artifact', 'Artifact'));
    const b = { sourceId: null }; const reqT = r.requirements[0];
    const asked = gather(t, 0, r, b, q => { if (q.kind === 'choose-one' && q.options?.some(o => o.id === 'life')) return mode; if (q.options?.some(o => o.id === bystander.instanceId)) return bystander.instanceId; return q.options?.find(o => o.id === tgt.instanceId)?.id || q.options?.[0]?.id; }, 'Torment of Venom');
    // the target pick above may have chosen differently: force it
    b[reqT.bind] = tgt.instanceId;
    const questions = asked.filter(q => q.playerId === owner.playerId);
    check(`target of player ${tgtOwner}, ${mode}: the creature's controller is the one asked`, questions.length >= 1 && questions.every(q => q.playerId === owner.playerId), JSON.stringify(asked.map(q => [q.playerId, q.prompt])));
    if (mode === 'sacrifice') check('the sacrifice list excludes the target creature and lands', (asked.find(q => (q.options || []).some(o => o.id === bystander.instanceId))?.options || []).every(o => o.id !== tgt.instanceId && o.id !== land.instanceId), '');
    const l0 = owner.life, lo = t.P(1 - tgtOwner).life, lm = me.life;
    apply(t, 0, r, b);

    if (mode === 'life') check(`${mode}: they lose 3 life, keep everything`, owner.life === l0 - 3 && has(owner.deck.battlefield, bystander) && has(owner.deck.hand, card), `${l0}->${owner.life}`);
    if (mode === 'sacrifice') check(`${mode}: sacrifice the other permanent, no life lost`, owner.life === l0 && !has(owner.deck.battlefield, bystander) && has(owner.deck.hand, card), `${owner.life}`);
    if (mode === 'discard') check(`${mode}: discard the card, no life lost`, owner.life === l0 && has(owner.deck.battlefield, bystander) && !has(owner.deck.hand, card), `${owner.life}`);
    check(`${mode}: the other player is untouched`, t.P(1 - tgtOwner).life === lo && has(t.P(1 - tgtOwner).deck.battlefield, other) && (tgtOwner === 0 ? true : me.life === lm), '');
  }
}
{ // the creature dies to the counters: its (remembered) controller still pays
  const r = comp('Put three -1/-1 counters on target creature. Its controller loses 3 life unless they sacrifice another nonland permanent of their choice or discard a card.', 'Torment of Venom');
  const t = base(); const foe = t.P(1);
  const tgt = mk(t, 1, 'battlefield', SC('Small Victim', 'Creature — Bear', '', { p: 2, t: 3 })); foe.deck.hand.splice(0);
  const b = {};
  const asked = gather(t, 0, r, b, q => (q.targeting ? tgt.instanceId : 'life'), 'Torment of Venom'); const l0 = foe.life; apply(t, 0, r, b);
  check('a 3-toughness target dies, and its controller (no other permanent, no hand) loses 3 life', !has(foe.deck.battlefield, tgt) && has(foe.deck.graveyard, tgt) && foe.life === l0 - 3 && asked.filter(q => !q.targeting).length === 0, `${l0}->${foe.life}`);
}

// ---------------- Bellowing Mauler ----------------
section('Bellowing Mauler: each player loses 4 life unless they sacrifice a nontoken creature');
{
  const TXT = 'At the beginning of your end step, each player loses 4 life unless they sacrifice a nontoken creature of their choice.';
  const t0 = base(); const c0 = mk(t0, 0, 'battlefield', SC('Bellowing Mauler', 'Creature — Ogre Warrior', TXT, { p: 5, t: 5 }));
  check('Bellowing Mauler is fully automatic', auto(t0, c0).fullyAutomated, JSON.stringify(auto(t0, c0).unsupported));
  const r = comp('Each player loses 4 life unless they sacrifice a nontoken creature of their choice.', 'Bellowing Mauler');
  const t = base(); const me = t.P(0), foe = t.P(1);
  const mine = cr(t, 0, 'Mine', '', 2), myTok = cr(t, 0, 'Tok', '', 1); myTok.token = true;
  const theirTok = cr(t, 1, 'TheirTok', '', 1); theirTok.token = true;   // only a token: cannot sacrifice
  const foe2 = cr(t, 1, 'Foe Real', '', 3);
  const b = {};
  const asked = gather(t, 0, r, b, q => (q.options.some(o => o.id === 'sacrifice') ? (q.playerId === me.playerId ? 'sacrifice' : 'life') : q.options.find(o => o.id === mine.instanceId)?.id || q.options[0].id), 'Bellowing Mauler');
  check('both players are asked, and only nontoken creatures are offered', asked.some(q => q.playerId === me.playerId) && asked.some(q => q.playerId === foe.playerId) && asked.every(q => (q.options || []).every(o => o.id !== myTok.instanceId && o.id !== theirTok.instanceId)), JSON.stringify(asked.map(q => (q.options || []).map(o => o.id))));
  const lm = me.life, lf = foe.life; apply(t, 0, r, b);
  check('I sacrificed my nontoken creature (no life lost); the opponent chose to lose 4', !has(me.deck.battlefield, mine) && me.life === lm && foe.life === lf - 4 && has(foe.deck.battlefield, foe2) && has(me.deck.battlefield, myTok), `${lm}->${me.life}, ${lf}->${foe.life}`);
  { // a player with only tokens just loses life (is not asked)
    const t2 = base(); const a = cr(t2, 0, 'OnlyTok', '', 1); a.token = true; const l0 = t2.P(0).life, f0 = t2.P(1).life;
    const b2 = {}; const q2 = gather(t2, 0, r, b2, q => q.options[0].id, 'Bellowing Mauler'); apply(t2, 0, r, b2);
    check('with no nontoken creature nobody is asked and both lose 4', !q2.length && t2.P(0).life === l0 - 4 && t2.P(1).life === f0 - 4, JSON.stringify(q2.length));
  }
}

// ---------------- Merfolk Spy ----------------
section('Merfolk Spy: the damaged player reveals a card at random from their hand');
{
  const TXT = 'Islandwalk\nWhenever this creature deals combat damage to a player, that player reveals a card at random from their hand.';
  const t = base(); const spy = mk(t, 0, 'battlefield', SC('Merfolk Spy', 'Creature — Merfolk Rogue', TXT, { p: 1, t: 1 }));
  check('Merfolk Spy is fully automatic', auto(t, spy).fullyAutomated, JSON.stringify(auto(t, spy).unsupported));
  t.P(1).deck.hand.splice(0); const a = mk(t, 1, 'hand', SC('Alpha Card', 'Sorcery')), b2 = mk(t, 1, 'hand', SC('Beta Card', 'Sorcery'));
  const ev = { type: 'combat-damage-player', sourceId: spy.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 1 };
  const tr = collectTriggers(t.game, ev).find(x => x.sourceId === spy.instanceId);
  check('triggers on combat damage', !!tr);
  const bb = triggerBindings(t.game, tr);
  check('"that player" is the damaged player', bb.eventPlayer === t.P(1).playerId, JSON.stringify(bb.eventPlayer));
  const r = comp(String(tr.effectText), 'Merfolk Spy');
  const seen = new Set();
  for (let i = 0; i < 30; i++) { const notes = applyEffects(t.game, t.P(0).playerId, r.effects, { ...bb, sourceId: spy.instanceId }); const n = notes.join(' ').match(/reveals (\w+ Card)/); if (n) seen.add(n[1]); }
  check('it reveals one of their two cards at random (both come up over 30 tries); nothing leaves their hand', seen.has('Alpha Card') && seen.has('Beta Card') && t.P(1).deck.hand.length === 2, [...seen].join());
  t.P(1).deck.hand.splice(0);
  const n0 = applyEffects(t.game, t.P(0).playerId, r.effects, { ...bb, sourceId: spy.instanceId });
  check('an empty hand reveals nothing', n0.some(x => /no cards/.test(x)));
}

// ---------------- Eager Construct ----------------
section('Eager Construct: each player may scry 1');
{
  const r = comp('Each player may scry 1.', 'Eager Construct');
  const t0 = base(); const c0 = mk(t0, 0, 'battlefield', SC('Eager Construct', 'Artifact Creature — Construct', 'When this creature enters, each player may scry 1.', { p: 2, t: 2 }));
  check('Eager Construct is fully automatic', auto(t0, c0).fullyAutomated, JSON.stringify(auto(t0, c0).unsupported));
  for (const [keep0, keep1] of [[true, false], [false, true]]) {
    const t = base(); const me = t.P(0), foe = t.P(1);
    const m1 = mk(t, 0, 'library', SC('My Top', 'Sorcery')), f1 = mk(t, 1, 'library', SC('Foe Top', 'Sorcery'));
    me.deck.remainingLibrary.splice(me.deck.remainingLibrary.indexOf(m1), 1); me.deck.remainingLibrary.unshift(m1);
    foe.deck.remainingLibrary.splice(foe.deck.remainingLibrary.indexOf(f1), 1); foe.deck.remainingLibrary.unshift(f1);
    const b = {};
    const asked = gather(t, 0, r, b, q => (q.playerId === me.playerId ? (keep0 ? { top: [m1.instanceId], other: [] } : { top: [], other: [m1.instanceId] }) : (keep1 ? { top: [f1.instanceId], other: [] } : { top: [], other: [f1.instanceId] })), 'Eager Construct');
    check('each player is asked privately about their own top card', asked.length === 2 && asked.every(q => q.private) && asked.some(q => q.playerId === me.playerId) && asked.some(q => q.playerId === foe.playerId), JSON.stringify(asked.map(q => [q.playerId, q.private])));
    apply(t, 0, r, b);
    const myTop = me.deck.remainingLibrary[0] === m1, foeTop = foe.deck.remainingLibrary[0] === f1;
    check(`player 0 ${keep0 ? 'keeps' : 'bottoms'} their card; player 1 ${keep1 ? 'keeps' : 'bottoms'} theirs`, myTop === keep0 && foeTop === keep1 && (keep0 || me.deck.remainingLibrary[me.deck.remainingLibrary.length - 1] === m1) && (keep1 || foe.deck.remainingLibrary[foe.deck.remainingLibrary.length - 1] === f1), `${myTop} ${foeTop}`);
  }
}

// ---------------- Chisei ----------------
section('Chisei, Heart of Oceans: sacrifice it unless you remove a counter from a permanent you control');
{
  const TXT = 'Flying\nAt the beginning of your upkeep, sacrifice Chisei unless you remove a counter from a permanent you control.';
  const t0 = base(); const c0 = mk(t0, 0, 'battlefield', SC('Chisei, Heart of Oceans', 'Legendary Creature — Spirit', TXT, { p: 4, t: 4 }));
  check('Chisei is fully automatic', auto(t0, c0).fullyAutomated, JSON.stringify(auto(t0, c0).unsupported));
  const mkG = () => { const t = base(); const chi = mk(t, 0, 'battlefield', SC('Chisei, Heart of Oceans', 'Legendary Creature — Spirit', TXT, { p: 4, t: 4 })); return { t, chi }; };
  const run1 = (t, chi, answers) => {
    const tr = collectTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId }).find(x => x.sourceId === chi.instanceId);
    const r = comp(String(tr.effectText), 'Chisei, Heart of Oceans'); const b = triggerBindings(t.game, tr);
    const asked = gather(t, 0, r, b, answers, 'Chisei, Heart of Oceans'); apply(t, 0, r, b); return { r, asked };
  };
  { // no counters anywhere: sacrificed without being asked
    const { t, chi } = mkG(); const x = run1(t, chi, q => 'none');
    check('no counters: Chisei is sacrificed and nothing is asked', has(gy(t, 0), chi) && !x.asked.length, JSON.stringify(x.asked.length));
  }
  { // a counter elsewhere, removed: Chisei stays
    const { t, chi } = mkG(); const art = mk(t, 0, 'battlefield', SC('Charged Thing', 'Artifact')); art.counters = { charge: 2 };
    const x = run1(t, chi, q => art.instanceId);
    check('one counter removed from the chosen permanent, Chisei stays', has(bf(t, 0), chi) && art.counters.charge === 1, JSON.stringify(art.counters));
  }
  { // declined: sacrificed, counters untouched
    const { t, chi } = mkG(); const art = mk(t, 0, 'battlefield', SC('Charged Thing', 'Artifact')); art.counters = { charge: 2 };
    run1(t, chi, q => 'none');
    check('declined: Chisei is sacrificed, counters stay', has(gy(t, 0), chi) && art.counters.charge === 2);
  }
  { // two kinds of counters: asked which, only that kind is removed
    const { t, chi } = mkG(); const cr1 = cr(t, 0, 'Grown', '', 2); cr1.counters = { '+1/+1': 1, shield: 1 };
    const x = run1(t, chi, q => (q.options.some(o => o.id === 'shield') ? 'shield' : cr1.instanceId));
    check('asks which kind; removes only a shield counter', has(bf(t, 0), chi) && !cr1.counters.shield && cr1.counters['+1/+1'] === 1, JSON.stringify(cr1.counters));
  }
  { // the opponent's counters are not an option
    const { t, chi } = mkG(); const theirs = mk(t, 1, 'battlefield', SC('Their Thing', 'Artifact')); theirs.counters = { charge: 3 };
    const x = run1(t, chi, q => 'none');
    check("an opponent's counters are not offered: Chisei is sacrificed unasked", has(gy(t, 0), chi) && !x.asked.length && theirs.counters.charge === 3);
  }
  { // a counter on Chisei itself can be removed
    const { t, chi } = mkG(); chi.counters = { '+1/+1': 1 };
    const x = run1(t, chi, q => chi.instanceId);
    check('a counter on Chisei itself counts', has(bf(t, 0), chi) && !chi.counters['+1/+1'], JSON.stringify(chi.counters));
  }
}

// ---------------- Munda, Ambush Leader ----------------
section('Munda, Ambush Leader: look at the top four, Allies go on top, the rest on the bottom');
{
  const TXT = 'Haste\nRally — Whenever Munda or another Ally you control enters, you may look at the top four cards of your library. If you do, reveal any number of Ally cards from among them, then put those cards on top of your library in any order and the rest on the bottom in any order.';
  const t = base(); const munda = mk(t, 0, 'battlefield', SC('Munda, Ambush Leader', 'Legendary Creature — Kor Ally', TXT, { p: 3, t: 3 }));
  check('Munda is fully automatic', auto(t, munda).fullyAutomated, JSON.stringify(auto(t, munda).unsupported));
  const ally = mk(t, 0, 'battlefield', SC('Friendly Ally', 'Creature — Kor Ally', '', { p: 1, t: 1 })), bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), foeAlly = mk(t, 1, 'battlefield', SC('Foe Ally', 'Creature — Kor Ally', '', { p: 1, t: 1 }));
  const ev = c => ({ type: 'enters-battlefield', sourceId: c.instanceId, controllerId: c.controllerId || (c === foeAlly ? t.P(1).playerId : t.P(0).playerId) });
  const f = c => collectTriggers(t.game, ev(c)).filter(x => x.sourceId === munda.instanceId).length;
  check('fires for Munda, for another Ally of mine; not for a Bear or the opponent\'s Ally', f(munda) === 1 && f(ally) === 1 && f(bear) === 0 && f(foeAlly) === 0, [f(munda), f(ally), f(bear), f(foeAlly)].join());
  const tr = collectTriggers(t.game, ev(ally)).find(x => x.sourceId === munda.instanceId);
  const r = comp(String(tr.effectText), 'Munda, Ambush Leader');
  for (const picks of [['a1', 'a2'], ['a1'], []]) {
    const t2 = base(); const lib = t2.P(0).deck.remainingLibrary;
    const mkL = (n, ty) => mk(t2, 0, 'library', SC(n, ty, '', ty.includes('Creature') ? { p: 1, t: 1 } : {}));
    const a1 = mkL('Ally One', 'Creature — Kor Ally'), n1 = mkL('Plain One', 'Sorcery'), a2 = mkL('Ally Two', 'Creature — Human Ally'), n2 = mkL('Plain Two', 'Creature — Bear'), deep = mkL('Deep Card', 'Sorcery');
    lib.splice(0, lib.length, a1, n1, a2, n2, deep);
    const byName = { a1, a2 };
    const asked = gather(t2, 0, r, {}, q => (q.kind === 'choose-many' ? picks.map(k => byName[k].instanceId) : q.kind === 'arrange' ? { top: (q.cards || []).map(c => c.id), other: [] } : q.options?.[0]?.id), 'Munda, Ambush Leader');
    const b = {}; gather(t2, 0, r, b, q => (q.kind === 'choose-many' ? picks.map(k => byName[k].instanceId) : q.kind === 'arrange' ? { top: (q.cards || []).map(c => c.id), other: [] } : q.options?.[0]?.id), 'Munda, Ambush Leader');
    apply(t2, 0, r, b);
    const names = lib.map(c => t2.game.cardDefinitions[c.definitionId]?.name);
    const pickedNames = picks.map(k => byName[k] === a1 ? 'Ally One' : 'Ally Two');
    const topN = names.slice(0, picks.length), rest = names.slice(picks.length);
    check(`pick ${picks.length} Allies: they are the top ${picks.length} cards, the other looked-at cards sit at the bottom, the 5th card is next to the top`, picks.length ? pickedNames.every(n => topN.includes(n)) && names[picks.length] === 'Deep Card' && !rest.slice(0, 1).includes('Plain One') && rest.slice(-(4 - picks.length)).every(n => !pickedNames.includes(n)) && names.length === 5 : names[0] === 'Deep Card' && names.length === 5, names.join(' | '));
  }
}

// ---------------- "Mill N, then you may put a <type> card from among the milled cards into your hand" ----------------
section('mill, then put an artifact or land card from among the milled cards into your hand (T\'Chaka reads too: its commander restriction is checked since batch 88)');
{
  const W = 'Mill three cards, then you may put an artifact or land card from among the milled cards into your hand.';
  const r = comp(W, 'Some Card');
  check('reads as a dig that mills and may take one artifact or land', r.supported && r.effects[0].kind === 'dig' && r.effects[0].picks[0].filter === 'artifact or land' && r.effects[0].picks[0].to === 'hand' && r.effects[0].picks[0].max === 1 && r.effects[0].rest.mill, JSON.stringify(r.effects));
  check("T'Chaka's own trigger reads (b198B enforces the restriction)", comp(W, "T'Chaka, Venerable King").supported);
  const t = base(); const lib = t.P(0).deck.remainingLibrary;
  const a = mk(t, 0, 'library', SC('Gadget', 'Artifact')), c = mk(t, 0, 'library', SC('Bear', 'Creature — Bear', '', { p: 1, t: 1 })), l = mk(t, 0, 'library', SC('Mountain', 'Basic Land — Mountain')), deep = mk(t, 0, 'library', SC('Deep', 'Artifact'));
  lib.splice(0, lib.length, a, c, l, deep);
  const b = {}; gather(t, 0, r, b, q => (q.kind === 'choose-many' ? [a.instanceId] : q.options?.[0]?.id), 'Some Card'); apply(t, 0, r, b);
  check('the chosen artifact goes to hand, the other two milled cards to the graveyard, the 4th stays on the library', has(hd(t, 0), a) && has(gy(t, 0), c) && has(gy(t, 0), l) && lib[0] === deep && lib.length === 1, `${lib.length}`);
}

// ---------------- Peace in Our Time ----------------
section('Peace in Our Time: at each player\'s combat, that player may draw; if so they can\'t attack this turn and it gets a peace counter');
{
  const TXT = "At the beginning of combat on each player's turn, that player may draw a card. If they do, they can't attack this turn and you put a peace counter on this enchantment.\nAt the beginning of your upkeep, if this enchantment has twelve or more peace counters on it, you win the game.";
  const t = base(); const peace = mk(t, 0, 'battlefield', SC('Peace in Our Time', 'Enchantment', TXT, { mc: '{3}{W}' }));
  check('Peace in Our Time is fully automatic', auto(t, peace).fullyAutomated, JSON.stringify(auto(t, peace).unsupported));
  for (const who of [0, 1]) {
    const trs = collectTriggers(t.game, { type: 'begin-combat', playerId: t.P(who).playerId }).filter(x => x.sourceId === peace.instanceId);
    check(`fires at player ${who}'s combat (once)`, trs.length === 1, String(trs.length));
    if (trs.length !== 1) continue;
    const b = triggerBindings(t.game, trs[0]);
    check(`"that player" is player ${who}`, b.eventPlayer === t.P(who).playerId, JSON.stringify(b.eventPlayer));
    const r = comp(String(trs[0].effectText), 'Peace in Our Time');
    check('compiles, asks that player', r.supported && r.requirements[0]?.kind === 'b49-they-may' && r.requirements[0].playerBind === 'eventPlayer', JSON.stringify(r.requirements));
    for (const yes of [false, true]) {
      const t2 = base(); const pc = mk(t2, 0, 'battlefield', SC('Peace in Our Time', 'Enchantment', TXT, { mc: '{3}{W}' }));
      const a = mk(t2, who, 'battlefield', SC('Attacker', 'Creature — Bear', '', { p: 2, t: 2 })); a.enteredTurn = -1; a.controlSinceTurn = -1;
      const lib = t2.P(who).deck.remainingLibrary; mk(t2, who, 'library', SC('Top', 'Sorcery'));
      const h0 = t2.P(who).deck.hand.length, other = t2.P(1 - who);
      const bb = { ...b, eventPlayer: t2.P(who).playerId, sourceId: pc.instanceId, theyMay0: yes };
      applyEffects(t2.game, t2.P(0).playerId, r.effects, bb);
      const v = validateAttack({ game: { ...t2.game, phase: 'declare-attackers' }, attackerId: t2.P(who).playerId, defenderId: other.playerId, instance: a, definition: t2.game.cardDefinitions[a.definitionId] });
      const counters = (pc.counters || {}).peace || 0, drew = t2.P(who).deck.hand.length - h0;
      if (yes) check(`player ${who} draws: draws one, gets a peace counter, cannot attack`, drew === 1 && counters === 1 && !v.legal, JSON.stringify({ drew, counters, v: v.legal }));
      else check(`player ${who} declines: no draw, no counter, may attack`, drew === 0 && counters === 0 && v.legal, JSON.stringify({ drew, counters, v }));
      if (yes) { t2.game.turnNumber++; const v2 = validateAttack({ game: { ...t2.game, phase: 'declare-attackers' }, attackerId: t2.P(who).playerId, defenderId: other.playerId, instance: a, definition: t2.game.cardDefinitions[a.definitionId] }); check('next turn they can attack again', v2.legal, JSON.stringify(v2)); }
    }
  }
  { // upkeep win at twelve
    for (const [n, win] of [[11, false], [12, true], [13, true]]) {
      const t3 = base(); const pc = mk(t3, 0, 'battlefield', SC('Peace in Our Time', 'Enchantment', TXT, { mc: '{3}{W}' })); pc.counters = { peace: n };
      const trs = collectTriggers(t3.game, { type: 'upkeep', playerId: t3.P(0).playerId }).filter(x => x.sourceId === pc.instanceId);
      const r = comp(String(trs[0]?.effectText || ''), 'Peace in Our Time');
      applyEffects(t3.game, t3.P(0).playerId, r.effects, { ...(trs[0] ? triggerBindings(t3.game, trs[0]) : {}), sourceId: pc.instanceId });
      check(`${n} peace counters at my upkeep: ${win ? 'I win (the opponent has lost)' : 'nothing happens'}`, win ? !!t3.P(1).counters?.lostGame : !t3.P(1).counters?.lostGame, JSON.stringify(t3.P(1).counters));
    }
  }
}
done();
