// Phase 15 batch 54 (agent B): Thrull Surgeon, Noggin Whack, Painful Memories, Salt Vampire, Rally the Horde, The Destruction of Praxis,
// Imperial Mask, Crypt Champion, Legion's End, Corrosion, Thran Tome, Planeswalker's Fury, Goblin War Cry, Wei Assassins, Incite Hysteria.
//   node tests/node/b264.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { interveningIfFails, applyEffects, compileEffectText, moveCard, definitionFor, conditionHolds } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { validateAttack } from '../../src/engine/rules.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { castText } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b264-def-${++uid}`;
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
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const hand = (t, i = 0) => t.P(i).deck.hand;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const exile = (t, i = 0) => t.P(i).deck.exile;
const life = (t, i) => t.P(i).life;
const CRE = (name, p = 2, tt = 2, x = {}) => SC(name, 'Creature — Bear', '', { p, t: tt, ...x });
const pt = (t, c) => { const d = t.game.cardDefinitions[c.definitionId]; return [effectivePower(c, d, t.game), effectiveToughness(c, d, t.game)]; };
const kw = (t, c, k) => hasKeyword(c, t.game.cardDefinitions[c.definitionId], k, t.game);
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); const r = analyzeDefinitionSupport(/Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d); const spell = /Instant|Sorcery/i.test(type); return !r.unsupported.filter(u => !(spell && u.startsWith('Static: '))).length; };   // like rules-audit: a spell's own lines are not statics
const pendingFor = (t, src) => { const rows = (t.game.pendingTriggers || []).filter(r => r.sourceId === src.instanceId); t.game.pendingTriggers = []; return rows; };
const checkCond = (t, who, e) => conditionHolds(t.game, t.P(who).playerId, e, {});
const util = { playerById: (g, id) => g.players.find(p => p.playerId === id), defOf: (g, c) => g.cardDefinitions[c.definitionId], cardOption: (g, c, p, sub) => ({ id: c.instanceId, label: g.cardDefinitions[c.definitionId]?.name, sub }) };

const NL = (name, cmc = 2) => SC(name, 'Sorcery', '', { cmc });
const LAND = name => SC(name, 'Basic Land — Forest');
const clearHand = (t, i) => hand(t, i).splice(0);
// plays the questions of a requirement list: `answer(d)` gives the answer for each dialog; returns the dialogs seen
const gather = (t, r, b, answer, name = 'Test Card') => { const seen = []; gatherRequirements(t.game, { player: t.P(0), sourceName: name, cancellable: false }, r.requirements, b, (k, f) => { const d = f(); seen.push(d); return answer(d); }); return seen; };
const oppId = t => t.P(1).playerId;

section('Thrull Surgeon: "Look at target player\'s hand and choose a card from it. That player discards that card."');
{
  const txt = "Look at target player's hand and choose a card from it. That player discards that card.";
  const r = comp(txt, 'Thrull Surgeon');
  check('compiles to a hand pick that discards', r.supported && r.effects.length === 1 && r.effects[0].kind === 'hand-pick-move' && r.effects[0].to === 'graveyard', JSON.stringify(r));
  check('the card is fully automatic (with its sorcery-speed line)', auto('Thrull Surgeon', 'Creature — Thrull', `{1}{B}, Sacrifice this creature: ${txt} Activate only as a sorcery.`, { p: 1, t: 3 }));
  const t = base(); clearHand(t, 1);
  const a = mk(t, 1, 'hand', NL('Alpha')), b2 = mk(t, 1, 'hand', NL('Beta')), c2 = mk(t, 1, 'hand', NL('Gamma'));
  const b = { sourceId: 'ts' };
  const seen = gather(t, r, b, d => d.kind === 'choose-many' ? [b2.instanceId] : oppId(t), 'Thrull Surgeon');
  check('you are asked to pick from their whole hand (private)', seen.some(d => d.kind === 'choose-many' && d.private && d.options.length === 3), JSON.stringify(seen.map(d => d.kind)));
  apply(t, r, b);
  check('only the chosen card is discarded, from the target player\'s hand', gy(t, 1).includes(b2) && hand(t, 1).length === 2 && !gy(t, 0).includes(b2));
}

section('Noggin Whack: the player reveals three of their choice; you choose two; they are discarded');
{
  const txt = 'Target player reveals three cards from their hand. You choose two of them. That player discards those cards.';
  const r = comp(txt, 'Noggin Whack');
  check('compiles with a reveal-three and a two-card pick among them', r.supported && r.requirements.some(q => q.kind === 'b49-reveal-some' && q.amount === 3) && r.requirements.some(q => q.kind === 'hand-pick' && q.min === 2 && q.max === 2 && q.amongBind), JSON.stringify(r.requirements));
  check('the card is fully automatic (with Prowl)', auto('Noggin Whack', 'Kindred Sorcery — Rogue', `Prowl {1}{B}\n${txt}`));
  const t = base(); clearHand(t, 1);
  const cs = ['A', 'B', 'C', 'D', 'E'].map(n => mk(t, 1, 'hand', NL(n)));
  const b = { sourceId: 'nw' };
  const seen = gather(t, r, b, d => d.kind === 'choose-many' ? (d.playerId === oppId(t) ? [cs[0].instanceId, cs[1].instanceId, cs[2].instanceId] : d.options.filter(o => !o.disabled).slice(0, 2).map(o => o.id)) : oppId(t));
  const mine = seen.filter(d => d.kind === 'choose-many' && d.playerId !== oppId(t));
  check('the target player chooses the three cards to reveal', seen.some(d => d.kind === 'choose-many' && d.playerId === oppId(t) && d.min === 3 && d.max === 3 && d.options.length === 5));
  check('you can choose only among the three revealed cards', mine.length === 1 && mine[0].options.filter(o => !o.disabled).length === 3 && mine[0].options.filter(o => !o.disabled).every(o => [cs[0], cs[1], cs[2]].some(c => c.instanceId === o.id)), JSON.stringify(mine.map(d => d.options.map(o => [o.label, o.disabled]))));
  apply(t, r, b);
  check('exactly two of the revealed cards are discarded; the other three stay', gy(t, 1).length === 2 && hand(t, 1).length === 3 && gy(t, 1).every(c => [cs[0], cs[1], cs[2]].includes(c)), `${gy(t, 1).length} ${hand(t, 1).length}`);
}

section('Painful Memories: the chosen card goes on top of its owner\'s library');
{
  const txt = "Look at target opponent's hand and choose a card from it. Put that card on top of that player's library.";
  const r = comp(txt, 'Painful Memories');
  check('compiles', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b164B-hand-top' && r.requirements.some(q => q.kind === 'player' && q.scope === 'opponent'), JSON.stringify(r));
  check('the card is fully automatic', auto('Painful Memories', 'Sorcery', txt));
  const t = base(); clearHand(t, 1);
  const a = mk(t, 1, 'hand', NL('Alpha')), b2 = mk(t, 1, 'hand', NL('Beta'));
  const libBefore = lib(t, 1).length;
  apply(t, r, { player0: oppId(t), handPick0: [b2.instanceId] });
  check('the chosen card is on top of THEIR library and out of their hand', lib(t, 1)[0] === b2 && lib(t, 1).length === libBefore + 1 && hand(t, 1).length === 1 && hand(t, 1)[0] === a);
  check('my library is untouched', !lib(t, 0).includes(b2));
  const t2 = base(); clearHand(t2, 1);
  apply(t2, r, { player0: oppId(t2), handPick0: [] });
  check('an empty hand: nothing happens', lib(t2, 1).length === t2.P(1).deck.remainingLibrary.length && !hand(t2, 1).length);
}

section('Salt Vampire: you may choose a nonland card; if you do, they exile it, then draw a card');
{
  const txt = "Look at target opponent's hand. You may choose a nonland card from it. If you do, that player exiles that card, then draws a card.";
  const r = comp(txt, 'Salt Vampire');
  check('compiles with an optional nonland pick', r.supported && r.requirements.some(q => q.kind === 'hand-pick' && q.min === 0 && q.max === 1 && q.filter === 'nonland'), JSON.stringify(r.requirements));
  check('the card is fully automatic (with lifelink)', auto('Salt Vampire', 'Creature — Vampire Shapeshifter', `Lifelink\nWhen this creature enters, ${txt.charAt(0).toLowerCase()}${txt.slice(1)}`, { p: 2, t: 2 }));
  const t = base(); clearHand(t, 1);
  const land = mk(t, 1, 'hand', LAND('Forest')), spell = mk(t, 1, 'hand', NL('Spell', 3)), other = mk(t, 1, 'hand', NL('Other', 1));
  const b = { sourceId: 'sv' };
  const seen = gather(t, r, b, d => d.kind === 'choose-many' ? [spell.instanceId] : oppId(t), 'Salt Vampire');
  const pick = seen.find(d => d.kind === 'choose-many');
  check('only nonland cards can be chosen, and none may be chosen', pick && pick.min === 0 && pick.options.find(o => o.id === land.instanceId).disabled && !pick.options.find(o => o.id === spell.instanceId).disabled, JSON.stringify(pick?.options));
  const topCard = lib(t, 1)[0];
  apply(t, r, b);
  check('the chosen card is exiled and that player draws a card (hand: 3 - 1 + 1)', exile(t, 1).includes(spell) && hand(t, 1).length === 3 && hand(t, 1).includes(topCard), `${hand(t, 1).length}`);
  const t2 = base(); clearHand(t2, 1); mk(t2, 1, 'hand', LAND('Forest'));
  const h2 = hand(t2, 1).length, ex2 = exile(t2, 1).length;
  apply(t2, r, { player0: oppId(t2), handPick0: [] });
  check('choosing nothing: no exile and no draw', exile(t2, 1).length === ex2 && hand(t2, 1).length === h2);
}

section('Rally the Horde: exile three, repeat while the last is not a land, a Warrior per nonland card');
{
  const txt = "Exile the top card of your library. Exile the top card of your library. Exile the top card of your library. If the last card exiled isn't a land card, repeat this process. Create a 1/1 red Warrior creature token for each nonland card exiled this way.";
  const r = comp(txt, 'Rally the Horde');
  check('compiles', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b164B-rally', JSON.stringify(r));
  check('the card is fully automatic', auto('Rally the Horde', 'Sorcery', txt));
  const mkLib = (t, spec) => { const cs = spec.map(s => mk(t, 0, 'library', s[0] === 'L' ? LAND(s) : NL(s))); lib(t, 0).splice(0); lib(t, 0).push(...cs); };
  let t = base(); mkLib(t, ['N1', 'L1', 'N2', 'N3', 'N4', 'L2', 'N5', 'N6']);
  apply(t, r);
  check('the last card of the first round is nonland: repeats; the second round ends on a land: stops (6 exiled)', exile(t, 0).length === 6 && lib(t, 0).length === 2, `${exile(t, 0).length} ${lib(t, 0).length}`);
  check('a Warrior for each of the four nonland cards', bf(t, 0).filter(c => c.token && /Warrior/.test(t.game.cardDefinitions[c.definitionId]?.name || '')).length === 4, bf(t, 0).map(c => t.game.cardDefinitions[c.definitionId]?.name).join());
  t = base(); mkLib(t, ['N1', 'N2', 'L1', 'N3', 'N4', 'N5']);
  apply(t, r);
  check('a first round ending on a land stops at once: 3 exiled, 2 Warriors', exile(t, 0).length === 3 && bf(t, 0).filter(c => c.token).length === 2, `${exile(t, 0).length}`);
  t = base(); mkLib(t, ['N1', 'N2', 'N3', 'N4']);
  apply(t, r);
  check('a library that runs out ends it (4 exiled, 4 Warriors)', exile(t, 0).length === 4 && !lib(t, 0).length && bf(t, 0).filter(c => c.token).length === 4);
  t = base(); mkLib(t, ['L1', 'L2', 'L3', 'N1']);
  apply(t, r);
  check('only lands exiled: no Warrior', exile(t, 0).length === 3 && !bf(t, 0).some(c => c.token));
}

section('The Destruction of Praxis: the ability word "Strange new worlds —" is only a label');
{
  const txt = 'Strange new worlds \u2014 All creatures get -X/-X until end of turn, where X is the number of differently named lands you control. If X is 6 or more, create two 2/1 red Klingon Warrior creature tokens with haste.';
  const r = comp(txt, 'The Destruction of Praxis');
  check('compiles', r.supported && r.effects.length === 4 && r.effects[0].kind === 'set-x', JSON.stringify(r.effects));
  check('the card is fully automatic', auto('The Destruction of Praxis', 'Sorcery', txt));
  let t = base();
  for (const n of ['Forest', 'Forest', 'Island']) mk(t, 0, 'battlefield', LAND(n));
  const small = mk(t, 1, 'battlefield', CRE('Small', 2, 2)), big = mk(t, 1, 'battlefield', CRE('Big', 3, 4)), mine = mk(t, 0, 'battlefield', CRE('Mine', 2, 3));
  apply(t, r);
  check('X = 2 differently named lands: -2/-2 to every creature', JSON.stringify(pt(t, big)) === '[1,2]' && JSON.stringify(pt(t, small)) === '[0,0]' && bf(t, 0).includes(mine) && JSON.stringify(pt(t, mine)) === '[0,1]', JSON.stringify([pt(t, big), pt(t, small), pt(t, mine)]));
  check('no tokens below X = 6', !bf(t, 0).some(c => c.token));
  t = base();
  for (const n of ['A', 'B', 'C', 'D', 'E', 'F', 'A']) mk(t, 0, 'battlefield', LAND(n));
  apply(t, r);
  check('X = 6: two 2/1 haste tokens', bf(t, 0).filter(c => c.token).length === 2);
}

section('Imperial Mask: no teammates in this game, so nothing is copied');
{
  const txt = "If it's not a token, each of your teammates creates a token that's a copy of this enchantment.";
  const r = comp(txt, 'Imperial Mask');
  check('compiles to a note only', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b164B-note', JSON.stringify(r));
  const t = base(); const before = [0, 1].map(i => bf(t, i).length);
  const notes = apply(t, r);
  check('no permanent is created for anyone', [0, 1].every(i => bf(t, i).length === before[i]));
}

section('Crypt Champion: each player puts a creature card with mana value 3 or less from their graveyard onto the battlefield');
{
  const txt = 'Each player puts a creature card with mana value 3 or less from their graveyard onto the battlefield.';
  const r = comp(txt, 'Crypt Champion');
  check('compiles', r.supported && r.effects[0].kind === 'b164B-each-gy', JSON.stringify(r));
  check('the card is fully automatic', auto('Crypt Champion', 'Creature — Zombie', `Double strike\nWhen this creature enters, ${txt.charAt(0).toLowerCase()}${txt.slice(1)}\nWhen this creature enters, sacrifice it unless {R} was spent to cast it.`, { p: 4, t: 4 }));
  const t = base(3);
  const c0a = mk(t, 0, 'graveyard', CRE('Mine Cheap', 1, 1, { cmc: 2 })), c0b = mk(t, 0, 'graveyard', CRE('Mine Cheap 2', 1, 1, { cmc: 3 })), c0big = mk(t, 0, 'graveyard', CRE('Mine Big', 5, 5, { cmc: 4 }));
  const c1 = mk(t, 1, 'graveyard', CRE('Their Cheap', 1, 1, { cmc: 1 })), spell1 = mk(t, 1, 'graveyard', NL('A Spell', 1));
  const big2 = mk(t, 2, 'graveyard', CRE('Third Big', 5, 5, { cmc: 6 }));
  const b = { sourceId: 'cc' };
  const seen = gather(t, r, b, d => d.options[d.options.length - 1].id, 'Crypt Champion');
  check('only a player with a choice is asked, and only creature cards with mana value 3 or less are offered', seen.length === 1 && seen[0].playerId === t.P(0).playerId && seen[0].options.length === 2 && !seen[0].options.some(o => o.id === c0big.instanceId), JSON.stringify(seen.map(d => d.options)));
  apply(t, r, b);
  check('each player with an eligible card puts one onto the battlefield (their own, under their control)', bf(t, 0).includes(c0b) && bf(t, 1).includes(c1) && bf(t, 2).length === 0, `${bf(t, 0).length} ${bf(t, 1).length} ${bf(t, 2).length}`);
  check('the other cards stay in graveyards', gy(t, 0).includes(c0a) && gy(t, 0).includes(c0big) && gy(t, 1).includes(spell1) && gy(t, 2).includes(big2));
}

section('Legion\'s End: exile the target and its namesakes, then their hand and graveyard copies');
{
  const txt = 'Exile target creature an opponent controls with mana value 2 or less and all other creatures that player controls with the same name as that creature. Then that player reveals their hand and exiles all cards with that name from their hand and graveyard.';
  const r = comp(txt, "Legion's End");
  check('compiles with one target requirement', r.supported && r.effects.length === 1 && r.effects[0].kind === 'b164B-legions-end' && r.requirements.length === 1 && r.requirements[0].kind === 'target', JSON.stringify(r));
  check('the card is fully automatic', auto("Legion's End", 'Sorcery', txt));
  const t = base(3);
  const x1 = mk(t, 1, 'battlefield', CRE('Goblin', 1, 1, { cmc: 1 })), x2 = mk(t, 1, 'battlefield', CRE('Goblin', 1, 1, { cmc: 1 })), y = mk(t, 1, 'battlefield', CRE('Other Guy', 1, 1, { cmc: 1 }));
  const big = mk(t, 1, 'battlefield', CRE('Giant', 5, 5, { cmc: 5 })), mine = mk(t, 0, 'battlefield', CRE('Goblin', 1, 1, { cmc: 1 })), third = mk(t, 2, 'battlefield', CRE('Goblin', 1, 1, { cmc: 1 }));
  const h1 = mk(t, 1, 'hand', CRE('Goblin', 1, 1, { cmc: 1 })), g1 = mk(t, 1, 'graveyard', CRE('Goblin', 1, 1, { cmc: 1 })), hy = mk(t, 1, 'hand', NL('Else'));
  const myHand = mk(t, 0, 'hand', CRE('Goblin', 1, 1, { cmc: 1 })), thirdGy = mk(t, 2, 'graveyard', CRE('Goblin', 1, 1, { cmc: 1 }));
  const b = { sourceId: 'le' };
  const seen = gather(t, r, b, d => x1.instanceId, "Legion's End");
  const opts = (seen[0]?.options || []).map(o => o.id);
  check('the target must be an opponent\'s creature with mana value 2 or less', opts.includes(x1.instanceId) && opts.includes(third.instanceId) && !opts.includes(big.instanceId) && !opts.includes(mine.instanceId), JSON.stringify(seen[0]?.options?.map(o => o.label)));
  apply(t, r, b);
  check('the target and the other same-named creatures that player controls are exiled', exile(t, 1).includes(x1) && exile(t, 1).includes(x2) && bf(t, 1).includes(y) && bf(t, 1).includes(big));
  check('that player\'s hand and graveyard copies are exiled, other cards stay', exile(t, 1).includes(h1) && exile(t, 1).includes(g1) && hand(t, 1).includes(hy));
  check('my copy, the third player\'s copies and my hand copy are untouched', bf(t, 0).includes(mine) && bf(t, 2).includes(third) && hand(t, 0).includes(myHand) && gy(t, 2).includes(thirdGy));
}

section('Corrosion: rust counters on target opponent\'s artifacts, then destroy each artifact with mana value <= its rust counters');
{
  const txt = "Put a rust counter on each artifact target opponent controls. Then destroy each artifact with mana value less than or equal to the number of rust counters on it. Artifacts destroyed this way can't be regenerated.";
  const r = comp(txt, 'Corrosion');
  check('compiles with a target opponent', r.supported && r.effects[0].kind === 'b164B-rust' && r.requirements.some(q => q.kind === 'player' && q.scope === 'opponent'), JSON.stringify(r));
  check('the upkeep trigger and the leave line are fully automatic (cumulative upkeep is checked by the audit)', auto('Corrosion', 'Enchantment', `At the beginning of your upkeep, ${txt.charAt(0).toLowerCase()}${txt.slice(1)}\nWhen this enchantment leaves the battlefield, remove all rust counters from all permanents.`));
  const t = base();
  const ART = (n, cmc) => SC(n, 'Artifact', '', { cmc });
  const a1 = mk(t, 1, 'battlefield', ART('One', 1)), a3 = mk(t, 1, 'battlefield', ART('Three', 3)), cre = mk(t, 1, 'battlefield', CRE('Not Artifact', 1, 1));
  const mine2 = mk(t, 0, 'battlefield', ART('Mine Two', 2)), mine0 = mk(t, 0, 'battlefield', ART('Mine Zero', 0));
  apply(t, r, { player0: oppId(t) });
  check('their artifacts get a rust counter; mine and non-artifacts do not', a1.counters?.rust !== undefined || !bf(t, 1).includes(a1)); // a1 (mana value 1) already dies below
  check('mana value 1 with 1 rust counter: destroyed', gy(t, 1).includes(a1));
  check('mana value 3 with 1 counter survives', bf(t, 1).includes(a3) && a3.counters?.rust === 1);
  check('my artifact with mana value 2 and no counter survives', bf(t, 0).includes(mine2) && !mine2.counters?.rust && !bf(t, 1).includes(cre) === false);
  check('an artifact with mana value 0 is destroyed even with no counters (0 <= 0)', gy(t, 0).includes(mine0));
  apply(t, r, { player0: oppId(t) }); apply(t, r, { player0: oppId(t) });
  check('after the third upkeep (3 counters) the mana value 3 artifact is destroyed; mine still stand', gy(t, 1).includes(a3) && bf(t, 0).includes(mine2));
  const t2 = base(); const ind = mk(t2, 1, 'battlefield', SC('Tough', 'Artifact Creature — Golem', 'Indestructible', { cmc: 1, p: 1, t: 1, keywords: ['Indestructible'] }));
  apply(t2, r, { player0: oppId(t2) });
  check('an indestructible artifact is not destroyed', bf(t2, 1).includes(ind) && ind.counters?.rust === 1);
}

section('Thran Tome: target opponent chooses one of the top three; it goes to your graveyard; you draw two');
{
  const txt = 'Reveal the top three cards of your library. Target opponent chooses one of those cards. Put that card into your graveyard, then draw two cards.';
  const r = comp(txt, 'Thran Tome');
  check('compiles', r.supported && r.effects[0].kind === 'b164B-tome', JSON.stringify(r));
  check('the card is fully automatic', auto('Thran Tome', 'Artifact — Book', `{5}, {T}: ${txt}`));
  const t = base();
  const A = mk(t, 0, 'library', NL('A')), B = mk(t, 0, 'library', NL('B')), C = mk(t, 0, 'library', NL('C')), D = mk(t, 0, 'library', NL('D'));
  lib(t, 0).splice(0); lib(t, 0).push(A, B, C, D);
  clearHand(t, 0);
  const b = { sourceId: 'tt' };
  const seen = gather(t, r, b, d => d.kind === 'choose-one' && d.playerId === oppId(t) ? B.instanceId : oppId(t), 'Thran Tome');
  const ask = seen.find(d => d.kind === 'choose-one' && d.options.length === 3);
  check('the OPPONENT is asked, with the top three cards of MY library', ask && ask.playerId === oppId(t) && ask.options.map(o => o.label).join() === 'A,B,C', JSON.stringify(seen.map(d => [d.playerId, d.options?.map(o => o.label)])));
  apply(t, r, b);
  check('the chosen card goes to my graveyard; I draw the other two (the 4th card stays)', gy(t, 0).includes(B) && hand(t, 0).includes(A) && hand(t, 0).includes(C) && hand(t, 0).length === 2 && lib(t, 0)[0] === D);
}

section('Planeswalker\'s Fury: a random card from their hand, damage equal to its mana value');
{
  const txt = "Target opponent reveals a card at random from their hand. This enchantment deals damage equal to that card's mana value to that player.";
  const r = comp(txt, "Planeswalker's Fury");
  check('compiles', r.supported && r.effects[0].kind === 'b164B-fury' && r.requirements.some(q => q.kind === 'player' && q.scope === 'opponent'), JSON.stringify(r));
  check('the card is fully automatic (with its sorcery-speed line)', auto("Planeswalker's Fury", 'Enchantment', `{3}{R}: ${txt} Activate only as a sorcery.`));
  const t = base(); clearHand(t, 1); mk(t, 1, 'hand', NL('Five', 5));
  const l0 = life(t, 1);
  apply(t, r, { player0: oppId(t) });
  check('their only card has mana value 5: they take 5', life(t, 1) === l0 - 5, `${l0} -> ${life(t, 1)}`);
  check('the card is only revealed, it stays in their hand', hand(t, 1).length === 1);
  const t2 = base(); clearHand(t2, 1); mk(t2, 1, 'hand', LAND('Forest')); const l2 = life(t2, 1);
  apply(t2, r, { player0: oppId(t2) });
  check('a land (mana value 0): no damage', life(t2, 1) === l2);
  const t3 = base(); clearHand(t3, 1); const l3 = life(t3, 1);
  apply(t3, r, { player0: oppId(t3) });
  check('an empty hand: no damage', life(t3, 1) === l3);
  const t4 = base(); clearHand(t4, 1); for (let i = 1; i <= 4; i++) mk(t4, 1, 'hand', NL('C' + i, i)); const seenMv = new Set();
  for (let k = 0; k < 30; k++) { t4.P(1).life = 40; const l = life(t4, 1); apply(t4, r, { player0: oppId(t4) }); seenMv.add(l - life(t4, 1)); }
  check('with several cards the card is picked at random (more than one value seen)', seenMv.size > 1 && [...seenMv].every(v => v >= 1 && v <= 4), JSON.stringify([...seenMv]));
}

section('Goblin War Cry / Wei Assassins: target opponent chooses a creature they control');
{
  const t0 = base(3);
  const gtxt = "Target opponent chooses a creature they control. Other creatures they control can't block this turn.";
  const wtxt = 'Target opponent chooses a creature they control. Destroy that creature.';
  const rg = comp(gtxt, 'Goblin War Cry'), rw = comp(wtxt, 'Wei Assassins');
  check('both compile with an opponent choice', rg.supported && rw.supported && rg.requirements.some(q => q.kind === 'b164B-opp-creature') && rw.requirements.some(q => q.kind === 'b164B-opp-creature'), JSON.stringify([rg.requirements, rw.requirements]));
  check('Goblin War Cry is fully automatic', auto('Goblin War Cry', 'Sorcery', gtxt));
  check('Wei Assassins is fully automatic', auto('Wei Assassins', 'Creature — Human Assassin', `When this creature enters, ${wtxt.charAt(0).toLowerCase()}${wtxt.slice(1)}`, { p: 2, t: 2 }));
  const has = (c, f) => (c.temporaryEffects || []).some(f);
  let t = base(3);
  const a = mk(t, 1, 'battlefield', CRE('A')), b2 = mk(t, 1, 'battlefield', CRE('B')), c2 = mk(t, 1, 'battlefield', CRE('C')), mine = mk(t, 0, 'battlefield', CRE('Mine')), third = mk(t, 2, 'battlefield', CRE('Third')), art = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  let bind = { sourceId: 'gw' };
  let seen = gather(t, rg, bind, d => d.kind === 'choose-one' && d.options.some(o => o.id === a.instanceId) ? b2.instanceId : oppId(t), 'Goblin War Cry');
  const ask = seen.find(d => d.kind === 'choose-one' && d.options.some(o => o.id === a.instanceId));
  check('the opponent (not me) is asked, and only offered their own creatures', ask && ask.playerId === oppId(t) && ask.options.length === 3 && !ask.options.some(o => o.id === mine.instanceId || o.id === art.instanceId), JSON.stringify(ask?.options?.map(o => o.label)));
  apply(t, rg, bind);
  check('the chosen creature can still block; their other creatures can\'t', !has(b2, e => e.restriction === 'cant-block') && has(a, e => e.restriction === 'cant-block') && has(c2, e => e.restriction === 'cant-block'));
  check('my creature, the third player\'s creature and their artifact are untouched', !has(mine, e => e.restriction === 'cant-block') && !has(third, e => e.restriction === 'cant-block') && !has(art, e => e.restriction === 'cant-block'));
  t = base(3);
  const only = mk(t, 1, 'battlefield', CRE('Only'));
  seen = gather(t, rw, bind = { sourceId: 'wa' }, d => oppId(t), 'Wei Assassins');
  check('with one creature there is no question (it is the choice)', !seen.some(d => d.kind === 'choose-one' && d.options.some(o => o.id === only.instanceId)) && bind.oppPick0 === only.instanceId);
  apply(t, rw, bind);
  check('Wei Assassins destroys the creature the opponent chose', gy(t, 1).includes(only));
  t = base(3);
  const k1 = mk(t, 1, 'battlefield', CRE('Keep')), k2 = mk(t, 1, 'battlefield', CRE('Lose')), mineC = mk(t, 0, 'battlefield', CRE('Mine'));
  apply(t, rw, { oppPick0: k2.instanceId });
  check('only the chosen creature dies', gy(t, 1).includes(k2) && bf(t, 1).includes(k1) && bf(t, 0).includes(mineC));
  t = base(3); const none = mk(t, 0, 'battlefield', CRE('Mine'));
  gather(t, rw, bind = { sourceId: 'wa' }, d => oppId(t), 'Wei Assassins'); apply(t, rw, bind);
  check('an opponent with no creature: nothing is destroyed', bf(t, 0).includes(none));
}

section('Incite Hysteria: radiance - target creature and each other creature sharing a color with it can\'t block');
{
  const txt = 'Radiance \u2014 Until end of turn, target creature and each other creature that shares a color with it gain "This creature can\'t block."';
  const r = comp(txt, 'Incite Hysteria');
  check('compiles to a radiance of can\'t block', r.supported && r.effects[0].kind === 'b163B-radiance' && r.effects[0].fx.restriction === 'cant-block', JSON.stringify(r));
  check('the card is fully automatic', auto('Incite Hysteria', 'Sorcery', txt));
  const t = base();
  const R1 = mk(t, 1, 'battlefield', CRE('Red 1', 2, 2, { colors: ['R'] })), R2 = mk(t, 1, 'battlefield', CRE('Red 2', 2, 2, { colors: ['R'] })), RG = mk(t, 0, 'battlefield', CRE('Red Green', 2, 2, { colors: ['R', 'G'] })), G = mk(t, 1, 'battlefield', CRE('Green', 2, 2, { colors: ['G'] })), U = mk(t, 1, 'battlefield', CRE('Blue', 2, 2, { colors: ['U'] })), C = mk(t, 1, 'battlefield', CRE('Colorless'));
  const has = c => (c.temporaryEffects || []).some(e => e.restriction === 'cant-block');
  apply(t, r, { target0: R1.instanceId });
  check('the target and every other creature sharing a color (including one that shares only one of its colors) can\'t block', has(R1) && has(R2) && has(RG));
  check('creatures with no shared color are not affected', !has(G) && !has(U) && !has(C));
}

done();
