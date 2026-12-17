// Phase 14 batch 1 (long tail): conditions (effects-b159.js), "this way" counts, "that many" after an earlier instruction,
// "instead" riders with a pronoun and "remove those counters". Each check plays the wording through the real engine with the
// condition true and false (or with a known count) and checks the outcome.   node tests/node/b159.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { castModes } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b159-def-${++uid}`;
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

// Play every trigger an event queues through the real bindings; returns the triggers that fired.
const fire = (t, ev) => {
  queueTriggers(t.game, ev);
  const ts = t.game.pendingTriggers.splice(0);
  for (const tr of ts) {
    const c = tr.compiled || compileEffectText(String(tr.effectText || '').replace(/^you may /i, ''), { sourceName: tr.sourceName });
    applyEffects(t.game, tr.controllerId, c.effects, { ...triggerBindings(t.game, tr), onEvent: e => queueTriggers(t.game, e) });
  }
  return ts;
};
// Move a card (dies / leaves) through the engine and let its triggers run.
const kill = (t, card) => { const evs = []; moveCard(t.game, card.instanceId, 'graveyard', { onEvent: e => evs.push(e) }); for (const e of evs) fire(t, e); };
import { definitionFor } from '../../src/engine/effects.js';
const require_def = (t, c) => definitionFor(t.game, c)?.typeLine || '';
const bf = (t, i) => t.P(i).deck.battlefield, gy = (t, i) => t.P(i).deck.graveyard;
const cnt = (t, i, name) => bf(t, i).filter(c => t.game.cardDefinitions[c.definitionId]?.name === name).length;

section('Blood Money: tapped Treasures for nontoken creatures destroyed');
{
  const txt = 'Destroy all creatures. For each nontoken creature destroyed this way, you create a tapped Treasure token.';
  check('supported', comp(txt).supported);
  const t = base();
  mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  mk(t, 1, 'battlefield', SC('Wolf', 'Creature — Wolf', '', { p: 2, t: 2 }));
  mk(t, 1, 'battlefield', SC('Elk', 'Creature — Elk', '', { p: 2, t: 2 }));
  const tok = mk(t, 1, 'battlefield', SC('Goblin', 'Token Creature — Goblin', '', { p: 1, t: 1 })); tok.token = true;
  run(t, txt);
  check('three nontoken creatures died: 3 Treasures for the caster', cnt(t, 0, 'Treasure') === 3, String(cnt(t, 0, 'Treasure')));
  check('Treasures enter tapped', bf(t, 0).filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Treasure').every(c => c.tapped));
  check('opponent gets none', cnt(t, 1, 'Treasure') === 0);
  const t2 = base(); const tk = mk(t2, 1, 'battlefield', SC('Goblin', 'Token Creature — Goblin', '', { p: 1, t: 1 })); tk.token = true;
  run(t2, txt); check('only a token died: no Treasure', cnt(t2, 0, 'Treasure') === 0);
}

section('Arcane Lighthouse');
{
  const txt = "Until end of turn, creatures your opponents control lose hexproof and shroud and can't have hexproof or shroud.";
  const r = comp(txt); check('supported', r.supported, JSON.stringify(r.unsupported));
  const t = base();
  const opp = mk(t, 1, 'battlefield', SC('Hexer', 'Creature — Elf', 'Hexproof', { p: 1, t: 1, keywords: ['Hexproof'] }));
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', 'Hexproof', { p: 1, t: 1, keywords: ['Hexproof'] }));
  check('before: opposing creature has hexproof', hasKeyword(opp, t.game.cardDefinitions[opp.definitionId], 'hexproof', t.game));
  run(t, txt);
  check('after: opposing creature has no hexproof', !hasKeyword(opp, t.game.cardDefinitions[opp.definitionId], 'hexproof', t.game));
  check('own creature keeps hexproof', hasKeyword(mine, t.game.cardDefinitions[mine.definitionId], 'hexproof', t.game));
}

section('Taunt from the Rampart');
{
  const txt = 'Goad all creatures your opponents control. Until your next turn, those creatures can\'t block. (Until your next turn, those creatures attack each combat if able and attack a player other than you if able.)';
  const r = comp(txt); check('supported', r.supported, JSON.stringify(r.unsupported));
  const t = base();
  const o = mk(t, 1, 'battlefield', SC('Guard', 'Creature — Human', '', { p: 1, t: 1 }));
  const m = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Human', '', { p: 1, t: 1 }));
  run(t, txt);
  const cb = c => (c.temporaryEffects || []).some(e => e.restriction === 'cant-block');
  check('opponent creature can\'t block', cb(o));
  check('own creature unaffected', !cb(m));
  check('opponent creature goaded', (o.temporaryEffects || []).some(e => e.kind === 'goad'));
  check('lasts until your next turn, not end of turn', (o.temporaryEffects || []).find(e => e.restriction === 'cant-block').expires === `turn-start:${t.P(0).playerId}`);
}

section('Stitch Together (threshold)');
{
  const txt = 'Return target creature card from your graveyard to your hand.\nThreshold — Return that card from your graveyard to the battlefield instead if there are seven or more cards in your graveyard.';
  const r = comp(txt); check('supported', r.supported, JSON.stringify(r.unsupported));
  for (const [n, where] of [[3, 'hand'], [7, 'battlefield']]) {
    const t = base(); const target = mk(t, 0, 'graveyard', SC('Dead', 'Creature — Zombie', '', { p: 1, t: 1 }));
    for (let i = 1; i < n; i++) mk(t, 0, 'graveyard', SC('Junk' + i, 'Sorcery'));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: target.instanceId });
    const inHand = t.P(0).deck.hand.some(c => c.instanceId === target.instanceId), onBf = bf(t, 0).some(c => c.instanceId === target.instanceId);
    check(`${n} cards in graveyard: returns to ${where}`, where === 'hand' ? inHand && !onBf : onBf && !inHand, `hand ${inHand} bf ${onBf}`);
  }
}

section('Twenty-Toed Toad: win check');
const won = t => !!t.P(1).counters?.lostGame && !t.P(0).counters?.lostGame;
{
  const txt = 'you win the game if there are twenty or more counters on it or you have twenty or more cards in hand.';
  const r = comp(txt); check('supported', r.supported, JSON.stringify(r.unsupported));
  const mkToad = () => { const t = base(); const toad = mk(t, 0, 'battlefield', SC('Toad', 'Creature — Frog')); return { t, toad }; };
  { const { t, toad } = mkToad(); toad.counters = { '+1/+1': 19 }; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: toad.instanceId });
    check('19 counters, small hand: no win', !won(t), JSON.stringify([t.game.winnerId, t.game.gameOver])); }
  { const { t, toad } = mkToad(); toad.counters = { '+1/+1': 12, 'stun': 8 }; applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: toad.instanceId });
    check('20 counters of any kind: win', won(t), JSON.stringify([t.game.winnerId, t.game.gameOver])); }
  { const { t, toad } = mkToad(); for (let i = 0; i < 20; i++) mk(t, 0, 'hand', SC('C' + i, 'Sorcery')); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: toad.instanceId });
    check('20 cards in hand: win', won(t), JSON.stringify([t.game.winnerId, t.game.gameOver])); }
}

section('Vaultborn Tyrant: dies, copy that is also an artifact (not for a token)');
{
  const txt = 'When this creature dies, if it\'s not a token, create a token that\'s a copy of it, except it\'s an artifact in addition to its other types.';
  const mkT = () => { const t = base(); const v = mk(t, 0, 'battlefield', SC('Vaultborn Tyrant', 'Creature — Dinosaur God', txt, { p: 6, t: 6 })); return { t, v }; };
  const { t, v } = mkT(); kill(t, v);
  const toks = bf(t, 0).filter(c => c.token && t.game.cardDefinitions[c.definitionId]?.name === 'Vaultborn Tyrant');
  check('a real Tyrant dies: one token copy', toks.length === 1, String(toks.length));
  const tl = toks[0] && t.game.cardDefinitions[toks[0].definitionId].typeLine;
  check('the copy is an artifact in addition to its other types', /Artifact Creature — Dinosaur God/.test(tl || ''), tl);
  check('the copy keeps its power and toughness', toks[0] && Number(t.game.cardDefinitions[toks[0].definitionId].power) === 6, JSON.stringify(t.game.cardDefinitions[toks[0]?.definitionId]?.power));
  const m = mkT(); m.v.token = true; kill(m.t, m.v);
  check('a token Tyrant dies: no copy', bf(m.t, 0).filter(c => c.token).length === 0, String(bf(m.t, 0).filter(c => c.token).length));
}

section('Unstoppable Slasher: returns tapped with two stun counters only if it had no counters');
{
  const txt = "When this creature dies, if it had no counters on it, return it to the battlefield tapped under its owner's control with two stun counters on it.";
  for (const [counters, ret] of [[{}, true], [{ '+1/+1': 1 }, false]]) {
    const t = base(); const v = mk(t, 0, 'battlefield', SC('Unstoppable Slasher', 'Creature — Skeleton', txt, { p: 2, t: 2 })); v.counters = { ...counters };
    kill(t, v);
    const back = bf(t, 0).find(c => c.instanceId === v.instanceId);
    check(`counters ${JSON.stringify(counters)}: ${ret ? 'returns' : 'stays dead'}`, !!back === ret, `back ${!!back}`);
    if (ret) { check('returns tapped', back.tapped === true); check('with two stun counters', back.counters?.stun === 2, JSON.stringify(back.counters)); }
  }
}

section('Defense of the Heart: needs an opponent with three creatures');
{
  const txt = 'At the beginning of your upkeep, if an opponent controls three or more creatures, sacrifice this enchantment, search your library for up to two creature cards, put those cards onto the battlefield, then shuffle.';
  const r = comp('If an opponent controls three or more creatures, sacrifice this enchantment, search your library for up to two creature cards, put those cards onto the battlefield, then shuffle.', 'Defense of the Heart');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  for (const n of [2, 3]) {
    const t = base(); const d = mk(t, 0, 'battlefield', SC('Defense of the Heart', 'Enchantment', txt));
    for (let i = 0; i < n; i++) mk(t, 1, 'battlefield', SC('Grunt' + i, 'Creature — Orc', '', { p: 1, t: 1 }));
    mk(t, 0, 'library', SC('Fetch1', 'Creature — Elf', '', { p: 1, t: 1 })); mk(t, 0, 'library', SC('Fetch2', 'Creature — Elf', '', { p: 1, t: 1 }));
    const bind = r.requirements[0].bind;
    const ids = t.P(0).deck.remainingLibrary.filter(c => /^Fetch/.test(t.game.cardDefinitions[c.definitionId]?.name)).map(c => c.instanceId);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: d.instanceId, [bind]: { ids, chosen: null } });
    const gone = !bf(t, 0).some(c => c.instanceId === d.instanceId), fetched = bf(t, 0).filter(c => /^Fetch/.test(t.game.cardDefinitions[c.definitionId]?.name)).length;
    check(`${n} opposing creatures: ${n >= 3 ? 'sacrificed and two creatures fetched' : 'nothing happens'}`, n >= 3 ? gone && fetched === 2 : !gone && fetched === 0, `gone ${gone} fetched ${fetched}`);
  }
  // one opponent with three, versus three opponents with one each
}

section('It That Betrays / Tergrid: put the sacrificed or discarded card onto the battlefield');
{
  const txt = 'Whenever an opponent sacrifices a nontoken permanent, put that card onto the battlefield under your control.';
  const t = base(); mk(t, 0, 'battlefield', SC('It That Betrays', 'Creature — Eldrazi', txt, { p: 11, t: 14 }));
  const victim = mk(t, 1, 'battlefield', SC('Victim', 'Creature — Elf', '', { p: 1, t: 1 }));
  const evs = []; moveCard(t.game, victim.instanceId, 'graveyard', { onEvent: e => evs.push(e) });
  check('engine sends a sacrifice-type event', evs.length > 0, evs.map(e => e.type).join());
  const sac = { type: 'sacrificed', sourceId: victim.instanceId, controllerId: t.P(1).playerId, ownerId: t.P(1).playerId, typeLine: 'Creature — Elf', token: false };
  const fired = fire(t, sac);
  check('the trigger fires', fired.length === 1, String(fired.length));
  check('the card is now on my battlefield', bf(t, 0).some(c => c.instanceId === victim.instanceId), `bf0 ${bf(t, 0).length}`);
  const t2 = base(); mk(t2, 0, 'battlefield', SC('It That Betrays', 'Creature — Eldrazi', txt, { p: 11, t: 14 }));
  const mine = mk(t2, 0, 'graveyard', SC('Mine', 'Creature — Elf', '', { p: 1, t: 1 }));
  const f2 = fire(t2, { type: 'sacrificed', sourceId: mine.instanceId, controllerId: t2.P(0).playerId, ownerId: t2.P(0).playerId, typeLine: 'Creature — Elf', token: false });
  check('my own sacrifice does not trigger', f2.length === 0);
}

{ // Tergrid: the same card also reacts to an opponent's discard of a permanent card, and only to those
  const txt = 'Whenever an opponent sacrifices a nontoken permanent or discards a permanent card, you may put that card from a graveyard onto the battlefield under your control.';
  const mkG = () => { const t = base(); mk(t, 0, 'battlefield', SC('Tergrid', 'Legendary Creature — Nightmare God', txt, { p: 4, t: 5 })); return t; };
  const disc = (t, who, card) => ({ type: 'discard', sourceId: card.instanceId, playerId: t.P(who).playerId, controllerId: t.P(who).playerId, typeLine: t.game.cardDefinitions[card.definitionId].typeLine });
  { const t = mkG(); const c = mk(t, 1, 'graveyard', SC('Dropped', 'Creature — Elf', '', { p: 1, t: 1 }));
    const f = fire(t, disc(t, 1, c)); check('opponent discards a creature card: fires and takes it', f.length === 1 && bf(t, 0).some(x => x.instanceId === c.instanceId), `fired ${f.length}`); }
  { const t = mkG(); const c = mk(t, 1, 'graveyard', SC('Bolt', 'Instant'));
    check('opponent discards an instant: no trigger', fire(t, disc(t, 1, c)).length === 0); }
  { const t = mkG(); const c = mk(t, 0, 'graveyard', SC('Mine', 'Creature — Elf', '', { p: 1, t: 1 }));
    check('I discard a creature: no trigger', fire(t, disc(t, 0, c)).length === 0); }
  { const t = mkG(); const c = mk(t, 1, 'graveyard', SC('Token', 'Token Creature — Elf', '', { p: 1, t: 1 }));
    check('a token sacrificed: no trigger', fire(t, { type: 'sacrificed', sourceId: c.instanceId, controllerId: t.P(1).playerId, ownerId: t.P(1).playerId, typeLine: 'Token Creature — Elf', token: true }).length === 0); }
}

section('Endurance: a player puts their graveyard on the bottom of their library');
{
  const r = comp('Up to one target player puts all the cards from their graveyard on the bottom of their library in a random order.', 'Endurance');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  const t = base(); for (let i = 0; i < 4; i++) mk(t, 1, 'graveyard', SC('G' + i, 'Sorcery'));
  const g0 = gy(t, 0).length, lib1 = t.P(1).deck.remainingLibrary.length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: t.P(1).playerId });
  check('their graveyard is empty', gy(t, 1).length === 0);
  check('their library grew by four', t.P(1).deck.remainingLibrary.length === lib1 + 4, `${lib1} -> ${t.P(1).deck.remainingLibrary.length}`);
  check('the cards are at the bottom', t.P(1).deck.remainingLibrary.slice(-4).every(c => /^G\d$/.test(t.game.cardDefinitions[c.definitionId]?.name)));
  check('my graveyard is untouched', gy(t, 0).length === g0);
}

section("Animist's Awakening: spell mastery untaps the lands it put onto the battlefield");
{
  const txt = 'Reveal the top X cards of your library. Put all land cards from among them onto the battlefield tapped and the rest on the bottom of your library in a random order.\nSpell mastery — If there are two or more instant and/or sorcery cards in your graveyard, untap those lands.';
  const r = comp(txt, "Animist's Awakening"); check('supported', r.supported, JSON.stringify(r.unsupported));
  for (const [gyCards, untapped] of [[2, true], [1, false]]) {
    const t = base(); top(t, 0, [SC('Isle', 'Basic Land — Island'), SC('Peak', 'Basic Land — Mountain'), SC('Ponder', 'Sorcery')]);
    const lib = t.P(0).deck.remainingLibrary; const lands = lib.slice(0, 2).map(c => c.instanceId), rest = [lib[2].instanceId];
    for (let i = 0; i < gyCards; i++) mk(t, 0, 'graveyard', SC('Spell' + i, i ? 'Instant' : 'Sorcery'));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 3, dig0: { groups: [lands], rest } });
    const onBf = bf(t, 0).filter(c => lands.includes(c.instanceId));
    check(`${gyCards} instant/sorcery cards: two lands enter`, onBf.length === 2, String(onBf.length));
    check(`${gyCards} instant/sorcery cards: lands ${untapped ? 'untapped' : 'tapped'}`, onBf.every(c => !!c.tapped === !untapped), JSON.stringify(onBf.map(c => c.tapped)));
  }
}

section('Portal to Phyrexia: the returned creature is also a Phyrexian');
{
  const r = comp("Put target creature card from a graveyard onto the battlefield under your control. It's a Phyrexian in addition to its other types.", 'Portal to Phyrexia');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  const t = base(); const dead = mk(t, 1, 'graveyard', SC('Dead Elf', 'Creature — Elf Druid', '', { p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: dead.instanceId });
  const now = bf(t, 0).find(c => c.instanceId === dead.instanceId);
  check('it enters under my control', !!now);
  const tl = now && require_def(t, now);
  check('it is a Phyrexian Elf Druid', /Elf/.test(tl) && /Druid/.test(tl) && /Phyrexian/.test(tl), tl);
}

section('Triumph of Ferocity / Thickest in the Thicket: the creature with the greatest power (ties count)');
{
  const txt = 'Draw a card if you control the creature with the greatest power or tied for the greatest power.';
  const r = comp(txt, 'Triumph of Ferocity'); check('supported', r.supported, JSON.stringify(r.unsupported));
  for (const [mine, theirs, draws] of [[3, 2, true], [3, 3, true], [2, 5, false]]) {
    const t = base(); mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: mine, t: 3 })); mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Orc', '', { p: theirs, t: 3 }));
    const h0 = hand(t); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
    check(`my power ${mine} vs ${theirs}: ${draws ? 'draws' : 'no draw'}`, hand(t) === h0 + (draws ? 1 : 0), `${h0} -> ${hand(t)}`);
  }
  const t = base(); const h0 = hand(t); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('no creatures at all: no draw', hand(t) === h0);
  const r2 = comp('Draw two cards if you control the creature with the greatest power or tied for the greatest power.', 'Thickest in the Thicket');
  const t2 = base(); mk(t2, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: 4, t: 3 })); const g0 = hand(t2);
  applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null });
  check('Thickest in the Thicket draws two', hand(t2) === g0 + 2, `${g0} -> ${hand(t2)}`);
}

done();
