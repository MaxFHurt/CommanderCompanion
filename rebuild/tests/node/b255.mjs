// Phase 15 batch 51 (agent B): Lt. Arex, Master of Winds, Exuberant Wolfbear, Glint Raker, Artificer's Hex, Season of the Witch, Old-Growth Dryads, Nick Fury (effects-b161B.js).
//   node tests/node/b255.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(255);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger } from '../../src/engine/triggers.js';
import { triggerBindings, castText } from '../../src/game/ops.js';
import { validateRequiredAttackers, validateBlock } from '../../src/engine/rules.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { cardFitsWords } from '../../src/engine/effects-catalog.js';
import { effectivePower, effectiveToughness, cardHasKeyword, combatDamagePowerB134C } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, layout: 'normal', legalities: {}, image_uris: null, rarity: 'rare', set: 'tst', collector_number: String(uid) });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b255-def-${++uid}`;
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
const ON = t => e => queueTriggers(t.game, e);
const named = (t, i, n) => t.P(i).deck.battlefield.filter(c => t.game.cardDefinitions[c.definitionId]?.name === n);
const drain = t => { for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) }); };

const asCard = (t, name, text) => { const c = t.hand(0, name); t.game.cardDefinitions[c.definitionId] = { ...t.game.cardDefinitions[c.definitionId], oracleText: text }; return c; };
const settle = (t, picks = {}, seen = []) => {
  for (let guard = 0; guard < 30 && t.decision(); guard++) {
    const d = t.decision(), key = Object.keys(picks).find(k => d.key.includes(k));
    let v = key !== undefined ? picks[key] : undefined;
    if (typeof v === 'function') v = v(d);
    seen.push({ key: d.key, playerId: d.playerId, min: d.min, prompt: d.prompt, options: d.options });
    if (v === undefined) { const open = (d.options || []).filter(o => !o.disabled); v = d.kind === 'choose-many' ? open.slice(0, Math.max(d.min || 0, 1)).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open[0]?.id; }
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
  t.passAll();
};
const cast = (t, card, picks, seen) => { t.autoPass = false; const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error); settle(t, picks, seen); };
const isLand = (t, c) => /Land/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || '');
const bfNames = (t, i) => t.P(i).deck.battlefield.map(c => t.game.cardDefinitions[c.definitionId]?.name);
const here = (t, i, c, zone) => (t.P(i).deck[zone] || []).some(x => x.instanceId === c.instanceId);

section('Lt. Arex: draw three, then up to three land cards from hand onto the battlefield tapped');
{
  const TXT = 'Draw three cards. You may put up to three land cards from your hand onto the battlefield tapped.';
  const r = comp(TXT, 'Lt. Arex, Ever-Adapting');
  check('compiles: a draw, three optional land picks that include the drawn cards', r.supported && r.effects.length === 4 && r.requirements.length === 3 && r.requirements.every(q => q.kind === 'hand-card' && q.filter === 'land' && q.plusDraw === 3), JSON.stringify(r));
  check('no-draw wording reads too; "up to two" stays with its own reader', comp('You may put up to three land cards from your hand onto the battlefield tapped.').supported && !comp('Put up to three creature cards from your hand onto the battlefield tapped.').supported);
  const t = base();
  const l1 = mk(t, 0, 'hand', SC('Land A', 'Basic Land — Forest')), l2 = mk(t, 0, 'hand', SC('Land B', 'Basic Land — Island')), l3 = mk(t, 0, 'hand', SC('Land C', 'Basic Land — Swamp')), l4 = mk(t, 0, 'hand', SC('Land D', 'Basic Land — Plains')), cr = mk(t, 0, 'hand', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, handCard0: l1.instanceId, handCard1: l2.instanceId, handCard2: l3.instanceId });
  const bf = t.P(0).deck.battlefield.filter(c => [l1, l2, l3].some(x => x.instanceId === c.instanceId));
  check('the three chosen lands arrive tapped', bf.length === 3 && bf.every(c => c.tapped), JSON.stringify(bfNames(t, 0)));
  check('the fourth land and the creature stay in hand', here(t, 0, l4, 'hand') && here(t, 0, cr, 'hand'));
  const t2 = base(); const a = mk(t2, 0, 'hand', SC('Land A', 'Basic Land — Forest'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, handCard0: a.instanceId });
  check('choosing fewer (or none) is fine', t2.P(0).deck.battlefield.filter(c => c.instanceId === a.instanceId && c.tapped).length === 1);
  check('the pick filter is lands only (requirements.js offers no creature)', r.requirements.every(q => q.filter === 'land'));
}

section('Master of Winds: may have base power and toughness become 4/1 or 1/4');
{
  const TXT = "you may have this creature's base power and toughness become 4/1 or 1/4 until end of turn.";
  const r = comp(TXT, 'Master of Winds');
  check('compiles with a may and a choice', r.supported && r.requirements.length === 2 && r.requirements.every(q => q.kind === 'yes-no'), JSON.stringify(r));
  check('without "you may" it is not read as optional (stays by hand)', !comp("Have this creature's base power and toughness become 4/1 or 1/4 until end of turn.", 'Master of Winds').supported);
  const mkMaster = t => mk(t, 0, 'battlefield', SC('Master of Winds', 'Creature — Sphinx Wizard', '', { p: 2, t: 4 }));
  for (const [may, first, want] of [[true, true, '4/1'], [true, false, '1/4'], [false, true, '2/4']]) {
    const t = base(), c = mkMaster(t);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: c.instanceId, mayB161B: may, firstB161B: first });
    const d = definitionFor(t.game, c);
    check(`${may ? (first ? 'yes, 4/1' : 'yes, 1/4') : 'declined'}: ${want}`, `${effectivePower(c, d, t.game)}/${effectiveToughness(c, d, t.game)}` === want, `${effectivePower(c, d, t.game)}/${effectiveToughness(c, d, t.game)}`);
  }
}

section('Exuberant Wolfbear: a Human you control gets base P/T equal to this creature\'s');
{
  const TXT = "you may have the base power and toughness of target Human you control become equal to this creature's power and toughness until end of turn.";
  const r = comp(TXT, 'Exuberant Wolfbear');
  check('compiles with a may and a Human target', r.supported && r.requirements.some(q => q.kind === 'target' && /human/i.test(q.scope)), JSON.stringify(r.requirements));
  check('another creature type and "this creature" are required (not just any pronoun)', !comp("you may have the base power and toughness of target Human you control become equal to its power and toughness until end of turn.").supported);
  const t = base(); const bear = mk(t, 0, 'battlefield', SC('Exuberant Wolfbear', 'Creature — Wolf Bear', '', { p: 4, t: 5 })), h = mk(t, 0, 'battlefield', SC('Villager', 'Creature — Human', '', { p: 1, t: 1 }));
  const tq = r.requirements.find(q => q.kind === 'target');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: bear.instanceId, mayB161B: true, [tq.bind]: h.instanceId });
  check('the Human becomes 4/5', effectivePower(h, definitionFor(t.game, h), t.game) === 4 && effectiveToughness(h, definitionFor(t.game, h), t.game) === 5);
  check('the Wolfbear itself is unchanged', effectivePower(bear, definitionFor(t.game, bear), t.game) === 4);
  const t2 = base(); const bear2 = mk(t2, 0, 'battlefield', SC('Exuberant Wolfbear', 'Creature — Wolf Bear', '', { p: 4, t: 5 })), h2 = mk(t2, 0, 'battlefield', SC('Villager', 'Creature — Human', '', { p: 1, t: 1 }));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: bear2.instanceId, mayB161B: false, [tq.bind]: h2.instanceId });
  check('declined: the Human stays 1/1', effectivePower(h2, definitionFor(t2.game, h2), t2.game) === 1);
}

section('Glint Raker: reveal that many cards, an artifact to hand, the rest to the graveyard');
{
  const TXT = 'you may reveal that many cards from the top of your library. Put an artifact card revealed this way into your hand and the rest into your graveyard.';
  const r = comp(TXT, 'Glint Raker');
  check('compiles with a may, and the dig reads the trigger amount', r.supported && r.effects.some(e => e.kind === 'dig' && e.amountExpr?.bind === 'eventAmount') && r.requirements.some(q => q.kind === 'dig' && q.onlyIf), JSON.stringify(r));
  const mkTop = t => { const a = mk(t, 0, 'library', SC('Junk1', 'Creature — Bear', '', { p: 1, t: 1 })), art = mk(t, 0, 'library', SC('Trinket', 'Artifact')), c = mk(t, 0, 'library', SC('Junk2', 'Sorcery')), d = mk(t, 0, 'library', SC('Deep', 'Sorcery')); const lib = t.P(0).deck.remainingLibrary; for (const x of [d, c, art, a]) { lib.splice(lib.indexOf(x), 1); lib.unshift(x); } return { a, art, c, d }; };
  { const t = base(), { a, art, c, d } = mkTop(t); const gy0 = t.P(0).deck.graveyard.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventAmount: 3, mayB161B: true, dig0: { groups: [[art.instanceId]], rest: [a.instanceId, c.instanceId] } });
    check('3 damage: the artifact goes to hand, the other two cards to the graveyard, the fourth stays', here(t, 0, art, 'hand') && here(t, 0, a, 'graveyard') && here(t, 0, c, 'graveyard') && here(t, 0, d, 'remainingLibrary') && t.P(0).deck.graveyard.length === gy0 + 2, `gy ${t.P(0).deck.graveyard.length - gy0}`); }
  { const t = base(), { a, art, c, d } = mkTop(t);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventAmount: 3, mayB161B: false, dig0: { groups: [[art.instanceId]], rest: [a.instanceId, c.instanceId] } });
    check('declined: nothing moves', here(t, 0, art, 'remainingLibrary') && here(t, 0, a, 'remainingLibrary') && !t.P(0).deck.graveyard.some(x => x.instanceId === a.instanceId)); }
  { // the real trigger binding carries the damage as eventAmount
    const t = base(); const rk = mk(t, 0, 'battlefield', SC('Glint Raker', 'Creature — Drake', 'Whenever this creature deals combat damage to a player, you may reveal that many cards from the top of your library. Put an artifact card revealed this way into your hand and the rest into your graveyard.', { p: 1, t: 1 }));
    const b = triggerBindings(t.game, { sourceId: rk.instanceId, event: { type: 'combat-damage-player', sourceId: rk.instanceId, playerId: t.P(1).playerId, controllerId: t.P(0).playerId, amount: 5 } });
    check('the combat damage trigger binds eventAmount to the damage', b.eventAmount === 5, JSON.stringify(b)); }
}

section("Artificer's Hex: destroy the creature the enchanted Equipment is attached to");
{
  const r = comp("if enchanted Equipment is attached to a creature, destroy that creature.", "Artificer's Hex");
  check('compiles', r.supported && r.effects.length === 1, JSON.stringify(r));
  const t = base(); const hex = mk(t, 0, 'battlefield', SC("Artificer's Hex", 'Enchantment — Aura')), eq = mk(t, 1, 'battlefield', SC('Sword', 'Artifact — Equipment')), cr = mk(t, 1, 'battlefield', SC('Wearer', 'Creature — Bear', '', { p: 2, t: 2 })), other = mk(t, 1, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 }));
  hex.attachedTo = eq.instanceId; eq.attachedTo = cr.instanceId;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: hex.instanceId });
  check('the equipped creature dies, the Equipment and the other creature stay', here(t, 1, cr, 'graveyard') && here(t, 1, eq, 'battlefield') && here(t, 1, other, 'battlefield'));
  const t2 = base(); const hex2 = mk(t2, 0, 'battlefield', SC("Artificer's Hex", 'Enchantment — Aura')), eq2 = mk(t2, 1, 'battlefield', SC('Sword', 'Artifact — Equipment')), cr2 = mk(t2, 1, 'battlefield', SC('Wearer', 'Creature — Bear', '', { p: 2, t: 2 }));
  hex2.attachedTo = eq2.instanceId;
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: hex2.instanceId });
  check('an unattached Equipment: nothing is destroyed', here(t2, 1, cr2, 'battlefield'));
}

section('Season of the Witch: untapped creatures that did not attack (and could have) are destroyed');
{
  const r = comp("destroy all untapped creatures that didn't attack this turn, except for creatures that couldn't attack.", 'Season of the Witch');
  check('compiles', r.supported && r.effects.length === 1, JSON.stringify(r));
  const t = base(); t.game.turnNumber = 5; t.game.activePlayerId = t.P(0).playerId;
  const old = f => { const c = mk(t, 0, 'battlefield', SC(f.n, f.type || 'Creature — Bear', '', { p: 2, t: 2, keywords: f.kw || [] })); c.controlSinceTurn = 1; c.enteredTurn = 1; return c; };
  const idle = old({ n: 'Idle' }), attacked = old({ n: 'Attacker' }), tapped = old({ n: 'Tapped' }), wall = old({ n: 'Wall', kw: ['Defender'] });
  const sick = mk(t, 0, 'battlefield', SC('Sick', 'Creature — Bear', '', { p: 2, t: 2 })); sick.controlSinceTurn = 5; sick.enteredTurn = 5;
  const foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Bear', '', { p: 2, t: 2 })); foe.controlSinceTurn = 1;
  attacked.attackedTurn = 5; tapped.tapped = true;
  const art = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('the idle creature dies', here(t, 0, idle, 'graveyard'));
  check('the attacker, the tapped creature survive', here(t, 0, attacked, 'battlefield') && here(t, 0, tapped, 'battlefield'));
  check('a creature with defender, a summoning-sick one, and the other player\'s creature could not attack: they survive', here(t, 0, wall, 'battlefield') && here(t, 0, sick, 'battlefield') && here(t, 1, foe, 'battlefield'));
  check('a non-creature is untouched', here(t, 0, art, 'battlefield'));
}

section('Old-Growth Dryads: each opponent may search for a basic land, tapped');
{
  const TXT = 'Each opponent may search their library for a basic land card, put it onto the battlefield tapped, then shuffle.';
  const r = comp(TXT, 'Old-Growth Dryads');
  check('compiles to a their-search for the other players, tapped, basic land', r.supported && r.effects.length === 1 && r.effects[0].kind === 'their-search' && r.effects[0].others && r.effects[0].tapped && r.effects[0].filter === 'basic land', JSON.stringify(r.effects));
  check('the untapped wording reads untapped; Hired Giant\'s land wording is not taken', comp(TXT.replace(' tapped', '')).effects[0]?.tapped === false && !comp('Each other player may search their library for a land card and put that card onto the battlefield. Then each player who searched their library this way shuffles.').effects.some(e => e.filter === 'basic land'));
  const setup = () => { const t = newGame(['simic', 'simic']); t.keepAll(); for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield'); for (let i = 0; i < 2; i++) t.give(0, 'Island', 'battlefield'); t.give(0, 'Giant Growth'); return t; };
  for (const take of [true, false]) {
    const t = setup(), spell = asCard(t, 'Giant Growth', castText(TXT, {})), seen = [];
    const lib1 = t.P(1).deck.remainingLibrary.length, lib0 = t.P(0).deck.remainingLibrary.length, lands1 = t.P(1).deck.battlefield.filter(c => isLand(t, c)).length;
    cast(t, spell, { 'their-search': d => take ? [d.options[0].id] : [] }, seen);
    const asks = seen.filter(s => s.key.includes('their-search'));
    check(`${take ? 'takes' : 'declines'}: only the opponent is asked, and may choose none`, asks.length === 1 && asks[0].playerId === t.P(1).playerId && asks[0].min === 0, JSON.stringify(asks.map(a => [a.key, a.min])));
    const gained = t.P(1).deck.battlefield.filter(c => isLand(t, c)).length - lands1;
    check(take ? 'a basic land arrives TAPPED under the opponent' : 'no land arrives', take ? gained === 1 && t.P(1).deck.remainingLibrary.length === lib1 - 1 && t.P(1).deck.battlefield.filter(c => isLand(t, c)).every(c => c.tapped) && t.P(1).deck.battlefield.filter(c => isLand(t, c)).every(c => /Basic/.test(t.game.cardDefinitions[c.definitionId]?.typeLine)) : gained === 0 && t.P(1).deck.remainingLibrary.length === lib1, `${gained}`);
    check('the controller searches nothing', t.P(0).deck.remainingLibrary.length === lib0);
  }
}

section('Nick Fury, Spymaster: draw, then a creature card with mana value 3 or less enters tapped, attacking, indestructible');
{
  const TXT = 'Draw a card. Then you may put a creature card with mana value 3 or less from your hand onto the battlefield. It enters tapped and attacking and gains indestructible until end of turn.';
  const r = comp(TXT, 'Nick Fury, Spymaster');
  check('compiles with the drawn card pickable and the mana-value limit kept', r.supported && r.requirements.length === 1 && r.requirements[0].plusDraw === 1 && /mana value 3 or less/.test(r.requirements[0].fitsWords), JSON.stringify(r.requirements));
  check('a different keyword list is not guessed', !comp(TXT.replace('indestructible', 'sparkle')).supported);
  const setup = () => { const t = base(); t.game.turnNumber = 4; t.game.phase = 'declare-attackers'; t.game.activePlayerId = t.P(0).playerId;
    const nick = mk(t, 0, 'battlefield', SC('Nick Fury, Spymaster', 'Legendary Creature — Human Spy', '', { p: 3, t: 3 })), hero = mk(t, 0, 'battlefield', SC('Lone Hero', 'Creature — Human', '', { p: 2, t: 2 }));
    t.game.combatState = { attackers: [{ instanceId: hero.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId, targetId: null }], defenders: [t.P(1).playerId], blocks: {} };
    return { t, nick, hero }; };
  { const { t, nick, hero } = setup(); const small = mk(t, 0, 'hand', SC('Small', 'Creature — Elf', '', { p: 1, t: 1, cmc: 2 }));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: nick.instanceId, eventCard: hero.instanceId, handCard0: small.instanceId });
    const c = t.P(0).deck.battlefield.find(x => x.instanceId === small.instanceId);
    check('the creature enters tapped and attacking the same player', !!c && c.tapped && t.game.combatState.attackers.some(a => a.instanceId === small.instanceId && a.defenderId === t.P(1).playerId));
    check('and gains indestructible until end of turn', !!c && cardHasKeyword(c, definitionFor(t.game, c), 'Indestructible', t.game)); }
  { const d = n => ({ typeLine: 'Creature — Giant', manaValue: n, cmc: n, name: 'x' });
    check('the pick filter keeps mana value 3 or less and drops 4+, noncreatures', cardFitsWords(d(3), r.requirements[0].fitsWords) && !cardFitsWords(d(5), r.requirements[0].fitsWords) && !cardFitsWords({ ...d(2), typeLine: 'Sorcery' }, r.requirements[0].fitsWords)); }
}

section('Verdant Succession: the dead creature\'s controller may search for a card with the same name');
{
  const TXT = "that creature's controller may search their library for a card with the same name as that creature, put it onto the battlefield, then shuffle.";
  const r = comp(TXT, 'Verdant Succession');
  check('compiles to a their-search bound to the dying creature\'s controller and name', r.supported && r.effects.length === 1 && r.effects[0].kind === 'their-search' && r.effects[0].playerBind === 'eventController' && r.effects[0].sameNameDef === 'eventDefinitionIdB161B', JSON.stringify(r.effects));
  const ORACLE = 'Whenever a green nontoken creature dies, ' + TXT;
  const setup = () => {
    const t = newGame(['simic', 'simic']); t.keepAll(); t.autoPass = false;
    const vs = t.give(0, 'Giant Growth', 'battlefield'); t.game.cardDefinitions[vs.definitionId] = { ...t.game.cardDefinitions[vs.definitionId], name: 'Verdant Succession', typeLine: 'Enchantment', oracleText: ORACLE };
    const mkGreen = (i, zone, name = 'Green Bear', colors = ['G']) => { const d = scryfallToDefinition(SC(name, 'Creature — Bear', '', { p: 2, t: 2, colors })), id = `b255-def-${++uid}`; t.game.cardDefinitions[id] = { ...d, definitionId: id }; const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; return t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone].find(x => x.instanceId === c.instanceId); };
    return { t, mkGreen };
  };
  for (const [who, label] of [[1, "an opponent's creature: the opponent searches"], [0, 'your own creature: you search']]) {
    const { t, mkGreen } = setup();
    const dead = mkGreen(who, 'battlefield'), copy = mkGreen(who, 'library'), other = mkGreen(who, 'library', 'Other Name'); const lib = t.P(who).deck.remainingLibrary; lib.splice(lib.indexOf(copy), 1); lib.splice(5, 0, copy);
    moveCard(t.game, dead.instanceId, 'graveyard', { onEvent: ON(t) }); flowSettle(t.game);
    const seen = [];
    settle(t, { 'their-search': d => [d.options.find(o => o.label === 'Green Bear')?.id].filter(Boolean) }, seen);
    const asks = seen.filter(s => s.key.includes('their-search'));
    check(`${label}: asked once, only offered the same-name card`, asks.length === 1 && asks[0].playerId === t.P(who).playerId && asks[0].options.length === 1 && asks[0].options[0].label === 'Green Bear' && asks[0].min === 0, JSON.stringify(asks.map(a => [a.key, a.playerId, a.options.map(o => o.label)])));
    check(`${label}: the copy is on the battlefield under that player, the other card stays in the library`, t.P(who).deck.battlefield.some(c => c.instanceId === copy.instanceId) && here(t, who, other, 'remainingLibrary'));
  }
  { const { t, mkGreen } = setup(); const dead = mkGreen(1, 'battlefield', 'Blue Bear', ['U']); mkGreen(1, 'library', 'Blue Bear', ['U']);
    moveCard(t.game, dead.instanceId, 'graveyard', { onEvent: ON(t) }); flowSettle(t.game); const seen = []; settle(t, {}, seen);
    check('a non-green creature does not trigger it', !seen.some(s => s.key.includes('their-search'))); }
  { const { t, mkGreen } = setup(); const dead = mkGreen(1, 'battlefield'); mkGreen(1, 'library');
    moveCard(t.game, dead.instanceId, 'graveyard', { onEvent: ON(t) }); flowSettle(t.game); const seen = []; const lib1 = t.P(1).deck.remainingLibrary.length; settle(t, { 'their-search': () => [] }, seen);
    check('declining brings nothing back and leaves the library alone', t.P(1).deck.remainingLibrary.length === lib1 && !t.P(1).deck.battlefield.some(c => t.game.cardDefinitions[c.definitionId]?.name === 'Green Bear')); }
}

section('Flameblade Angel: damage to you or your permanents by an opponent\'s source; 1 damage to that source\'s controller');
{
  const TXT = "you may have this creature deal 1 damage to that source's controller.";
  const r = comp(TXT, 'Flameblade Angel');
  check('compiles with a may', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'yes-no', JSON.stringify(r));
  check('without "you may" it stays by hand', !comp("Have this creature deal 1 damage to that source's controller.", 'Flameblade Angel').supported);
  const ORACLE = 'Flying\nWhenever a source an opponent controls deals damage to you or a permanent you control, ' + TXT;
  const setup = () => { const t = base(); const ang = mk(t, 0, 'battlefield', SC('Flameblade Angel', 'Creature — Angel', ORACLE, { p: 4, t: 4, keywords: ['Flying'] })), mine = mk(t, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 2 })), theirs = mk(t, 1, 'battlefield', SC('Their Bear', 'Creature — Bear', '', { p: 2, t: 2 })), src = mk(t, 1, 'battlefield', SC('Pinger', 'Creature — Goblin', '', { p: 1, t: 1 })); return { t, ang, mine, theirs, src }; };
  const fire = (t, ev, may = true) => { t.game.pendingTriggers = []; queueTriggers(t.game, ev); const n = t.game.pendingTriggers.length; for (let tr; (tr = t.game.pendingTriggers.shift());) resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), mayB161B: may, onEvent: ON(t) }); return n; };
  const life = (t, i) => t.P(i).life ?? t.P(i).deck.life ?? t.game.players[i].life;
  { const { t, src } = setup(); const l1 = life(t, 1), l0 = life(t, 0);
    const n = fire(t, { type: 'damage-player', playerId: t.P(0).playerId, amount: 2, sourceId: src.instanceId, controllerId: t.P(1).playerId, combat: false });
    check('damage to you by an opponent\'s source: one trigger, that source\'s controller takes 1', n === 1 && life(t, 1) === l1 - 1 && life(t, 0) === l0, `${n} ${l1}->${life(t, 1)}`); }
  { const { t, mine, src } = setup(); const l1 = life(t, 1);
    const n = fire(t, { type: 'damage-permanent', targetId: mine.instanceId, amount: 1, sourceId: src.instanceId, controllerId: t.P(1).playerId });
    check('damage to a permanent you control: one trigger, that source\'s controller takes 1', n === 1 && life(t, 1) === l1 - 1, `${n} ${l1}->${life(t, 1)}`); }
  { const { t, mine, src } = setup(); const l1 = life(t, 1);
    const n = fire(t, { type: 'combat-damage-creature', targetId: mine.instanceId, amount: 3, sourceId: src.instanceId, controllerId: t.P(1).playerId, definitionId: src.definitionId });
    check('combat damage to your creature also triggers it', n === 1 && life(t, 1) === l1 - 1, `${n}`); }
  { const { t, mine, src } = setup(); const l1 = life(t, 1);
    const n = fire(t, { type: 'damage-permanent', targetId: mine.instanceId, amount: 1, sourceId: src.instanceId, controllerId: t.P(1).playerId }, false);
    check('declining deals no damage', n === 1 && life(t, 1) === l1); }
  { const { t, theirs, src } = setup();
    const n = fire(t, { type: 'damage-permanent', targetId: theirs.instanceId, amount: 1, sourceId: src.instanceId, controllerId: t.P(1).playerId });
    check('damage to the opponent\'s own permanent does not trigger it', n === 0); }
  { const { t, mine, ang } = setup();
    const n = fire(t, { type: 'damage-permanent', targetId: mine.instanceId, amount: 1, sourceId: ang.instanceId, controllerId: t.P(0).playerId });
    const n2 = fire(t, { type: 'damage-player', playerId: t.P(0).playerId, amount: 1, sourceId: ang.instanceId, controllerId: t.P(0).playerId, combat: false });
    check('your own source hurting you or your permanents does not trigger it', n === 0 && n2 === 0, `${n} ${n2}`); }
  { const { t, src } = setup();
    const n = fire(t, { type: 'damage-player', playerId: t.P(1).playerId, amount: 2, sourceId: src.instanceId, controllerId: t.P(1).playerId, combat: false });
    check('damage to the opponent does not trigger it', n === 0); }
}

section('Idris, Soul of the TARDIS: exile another artifact you control until Idris leaves');
{
  const r = comp('exile another artifact you control until this creature leaves the battlefield.', 'Idris, Soul of the TARDIS');
  check('compiles with a choice (not a target) of another artifact you control', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'card-selection' && r.requirements[0].notSource && r.requirements[0].filter === 'artifact', JSON.stringify(r));
  check('another source name is not "this creature"', !comp('exile another artifact you control until Someone Else leaves the battlefield.', 'Idris, Soul of the TARDIS').supported);
  const t = base(); const idris = mk(t, 0, 'battlefield', SC('Idris, Soul of the TARDIS', 'Legendary Artifact Creature — Construct', '', { p: 3, t: 3 })), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), foe = mk(t, 1, 'battlefield', SC('Foe Rock', 'Artifact'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: idris.instanceId, b161Bidris: [rock.instanceId] });
  check('the chosen artifact is exiled', here(t, 0, rock, 'exile') && here(t, 0, idris, 'battlefield'));
  moveCard(t.game, idris.instanceId, 'graveyard', { onEvent: ON(t) }); flowSettle(t.game);
  check('when Idris leaves, the artifact returns', here(t, 0, rock, 'battlefield'), JSON.stringify(t.P(0).deck.exile.map(c => c.instanceId)));
  const t2 = base(); const i2 = mk(t2, 0, 'battlefield', SC('Idris, Soul of the TARDIS', 'Legendary Artifact Creature — Construct', '', { p: 3, t: 3 })), f2 = mk(t2, 1, 'battlefield', SC('Foe Rock', 'Artifact'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: i2.instanceId, b161Bidris: [f2.instanceId] });
  check('an opponent\'s artifact (or Idris itself) cannot be chosen', here(t2, 1, f2, 'battlefield'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: i2.instanceId, b161Bidris: [i2.instanceId] });
  check('Idris does not exile itself', here(t2, 0, i2, 'battlefield'));
  const t3 = base(); const i3 = mk(t3, 0, 'battlefield', SC('Idris, Soul of the TARDIS', 'Legendary Artifact Creature — Construct', '', { p: 3, t: 3 }));
  applyEffects(t3.game, t3.P(0).playerId, r.effects, { sourceId: i3.instanceId });
  check('no other artifact: nothing happens', here(t3, 0, i3, 'battlefield'));
}

section('Ultimate Nullification: exile all creatures and graveyards');
{
  const r = comp("Exile all creatures and graveyards. Put Ultimate Nullification on the bottom of its owner's library.", 'Ultimate Nullification');
  check('compiles with the spell going to the bottom of the library', r.supported && r.effects.length === 3 && r.effects[2].kind === 'self-library-nth', JSON.stringify(r));
  check('a different card name after "Put" is not read as this spell', !comp("Exile all creatures and graveyards. Put Something Else on the bottom of its owner's library.", 'Ultimate Nullification').supported);
  const t = base(); const a = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 })), b = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 1, t: 1 })), land = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), g0 = mk(t, 0, 'graveyard', SC('Old0', 'Sorcery')), g1 = mk(t, 1, 'graveyard', SC('Old1', 'Instant'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  check('every creature is exiled, noncreatures stay', here(t, 0, a, 'exile') && here(t, 1, b, 'exile') && here(t, 0, land, 'battlefield'));
  check('both graveyards are exiled', here(t, 0, g0, 'exile') && here(t, 1, g1, 'exile') && t.P(0).deck.graveyard.length === 0 && t.P(1).deck.graveyard.length === 0);
}

section('Undercity Plague: target player loses 1 life, discards a card, then sacrifices a permanent of their choice');
{
  const r = comp('Target player loses 1 life, discards a card, then sacrifices a permanent of their choice.', 'Undercity Plague');
  check('compiles with one player target and the two choices', r.supported && r.requirements.map(q => q.kind).join() === 'player,discard-cards,card-selection', JSON.stringify(r.requirements));
  const rc = comp('Target player loses 1 life, discards a card, then sacrifices a permanent of their choice.\nCipher (Then you may exile this spell card encoded on a creature you control. Whenever that creature deals combat damage to a player, its controller may cast a copy of the encoded card without paying its mana cost.)', 'Undercity Plague');
  check('the Cipher line is kept (it is read as the encode choice)', rc.supported && rc.effects.some(e => e.kind === 'b112-cipher') && rc.requirements.some(q => q.kind === 'choose-permanent'), JSON.stringify(rc.effects.map(e => e.kind)));
  check('"loses 2 life" keeps its number; a different sacrifice type is not taken', comp('Target player loses 2 life, discards a card, then sacrifices a permanent of their choice.').effects[0]?.amount === 2 && !comp('Target player loses 1 life, discards a card, then sacrifices a creature of their choice.').supported);
  const t = base(); const h1 = mk(t, 1, 'hand', SC('Keep', 'Sorcery')), h2 = mk(t, 1, 'hand', SC('Toss', 'Sorcery')), p1 = mk(t, 1, 'battlefield', SC('Keeper', 'Artifact')), p2 = mk(t, 1, 'battlefield', SC('Tossed', 'Artifact')), mine = mk(t, 0, 'battlefield', SC('Mine', 'Artifact'));
  const life0 = t.P(1).life, mylife = t.P(0).life;
  const [pq, dq, sq] = r.requirements;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [pq.bind]: t.P(1).playerId, [dq.bind]: [h2.instanceId], [sq.bind]: [p2.instanceId] });
  check('that player loses 1 life, you do not', t.P(1).life === life0 - 1 && t.P(0).life === mylife);
  check('they discard the card they chose', here(t, 1, h2, 'graveyard') && here(t, 1, h1, 'hand'));
  check('they sacrifice the permanent they chose; yours is untouched', here(t, 1, p2, 'graveyard') && here(t, 1, p1, 'battlefield') && here(t, 0, mine, 'battlefield'));
}

done();
