// Phase 14 batch 32 (agent C): popular by-hand cards (effects-b142C.js). Each wording is played through the real engine.   node tests/node/b199.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(199);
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

section('compile: new wordings are supported, old near-misses stay by hand');

const P = (t, i, z) => t.P(i).deck[z];
const onBf = (t, i, c) => P(t, i, 'battlefield').some(x => x.instanceId === c.instanceId);
const inZone = (t, i, z, c) => P(t, i, z).some(x => x.instanceId === c.instanceId);
const ctr = (t, i, c, k) => Number((P(t, i, 'battlefield').find(x => x.instanceId === c.instanceId)?.counters || {})[k] || 0);
const bind = (r, i = 0) => r.requirements[i].bind;
// stack(): the first cards of a library become exactly these cards (mk() would hand back one and the same deck card each time)
const stack = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; cards.forEach((sc, k) => { const d = scryfallToDefinition(sc), id = `b199-def-${++uid}`; t.game.cardDefinitions[id] = { ...d, definitionId: id }; lib[k].definitionId = id; }); };
const MV = (name, type, mv, mc, x = {}) => ({ ...SC(name, type, '', x), cmc: mv, mana_cost: mc });
const lifeOf = (t, i) => t.P(i).life;
const BEAR = (n = 'Bear', p = 2, tt = 2) => SC(n, 'Creature — Bear', '', { p, t: tt });

section('Serrated Biskelion: a -1/-1 counter on this creature and one on the target');
{
  const r = comp('Put a -1/-1 counter on this creature and a -1/-1 counter on target creature.', 'Serrated Biskelion');
  check('compiles with one target', r.supported && r.requirements.length === 1 && r.effects.length === 2, JSON.stringify(r));
  const t = base(); const me = mk(t, 0, 'battlefield', SC('Serrated Biskelion', 'Artifact Creature — Construct', '', { p: 3, t: 3 })), tg = mk(t, 1, 'battlefield', BEAR());
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, [bind(r)]: tg.instanceId });
  check('one counter on each', ctr(t, 0, me, '-1/-1') === 1 && ctr(t, 1, tg, '-1/-1') === 1);
}

section('Repopulate: the TARGET player\'s graveyard');
{
  const r = comp("Shuffle all creature cards from target player's graveyard into that player's library.", 'Repopulate');
  check('compiles with a player target', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'player', JSON.stringify(r));
  const t = base(); const a = mk(t, 1, 'graveyard', BEAR('A')), b = mk(t, 1, 'graveyard', SC('Bolt', 'Instant')), mine = mk(t, 0, 'graveyard', BEAR('Mine'));
  const l1 = P(t, 1, 'remainingLibrary').length, l0 = P(t, 0, 'remainingLibrary').length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r)]: t.P(1).playerId });
  check('their creature card goes to their library; their instant and my own graveyard stay', inZone(t, 1, 'remainingLibrary', a) && inZone(t, 1, 'graveyard', b) && inZone(t, 0, 'graveyard', mine) && P(t, 1, 'remainingLibrary').length === l1 + 1 && P(t, 0, 'remainingLibrary').length === l0);
}

section('Devour Flesh: the player who sacrifices gains the toughness');
{
  const r = comp("Target player sacrifices a creature of their choice, then gains life equal to that creature's toughness.", 'Devour Flesh');
  check('compiles', r.supported && r.requirements.length === 2, JSON.stringify(r));
  const t = base(); const c = mk(t, 1, 'battlefield', BEAR('Wall', 0, 4)); const l1 = lifeOf(t, 1), l0 = lifeOf(t, 0);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r, 0)]: t.P(1).playerId, [bind(r, 1)]: [c.instanceId] });
  check('the creature dies; the TARGET player (not the caster) gains 4', inZone(t, 1, 'graveyard', c) && lifeOf(t, 1) === l1 + 4 && lifeOf(t, 0) === l0, `${l1}->${lifeOf(t, 1)}, ${l0}->${lifeOf(t, 0)}`);
  const t2 = base(); const o0 = lifeOf(t2, 1);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [bind(r, 0)]: t2.P(1).playerId, [bind(r, 1)]: [] });
  check('no creature to sacrifice: no life', lifeOf(t2, 1) === o0);
}

section('Calibrated Blast: reveal until a nonland card');
{
  const txt = "Reveal cards from the top of your library until you reveal a nonland card. Put the revealed cards on the bottom of your library in a random order. When you reveal a nonland card this way, Calibrated Blast deals damage equal to that card's mana value to any target.";
  const r = comp(txt, 'Calibrated Blast');
  check('compiles with a target', r.supported && r.requirements.length === 1, JSON.stringify(r));
  const t = base(); stack(t, 0, [SC('Forest', 'Basic Land — Forest'), SC('Forest', 'Basic Land — Forest'), MV('Big', 'Creature — Ogre', 3, '{2}{R}', { p: 3, t: 3 })]);
  const lib = P(t, 0, 'remainingLibrary'), first3 = lib.slice(0, 3).map(c => c.instanceId), after = lib[3].instanceId, n = lib.length, l1 = lifeOf(t, 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r)]: t.P(1).playerId });
  const lib2 = P(t, 0, 'remainingLibrary');
  check('3 damage (the creature\'s mana value)', lifeOf(t, 1) === l1 - 3, `${l1}->${lifeOf(t, 1)}`);
  check('the three revealed cards are the bottom three (the nonland one included), the next card is now on top', lib2.length === n && lib2[0].instanceId === after && lib2.slice(-3).map(c => c.instanceId).sort().join() === first3.slice().sort().join(), JSON.stringify([lib2.length, n, lib2[0].instanceId === after, lib2.slice(-3).map(c => c.instanceId), first3]));
  const t2 = base(); stack(t2, 0, [MV('Zero', 'Artifact', 0, '')]); const m1 = lifeOf(t2, 1);
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [bind(r)]: t2.P(1).playerId });
  check('mana value 0: no damage', lifeOf(t2, 1) === m1);
}

section("Dragonbroods' Relic: Reliquary Dragon token");
{
  const txt = 'Create a 4/4 Dragon creature token named Reliquary Dragon that\'s all colors. It has flying, lifelink, and "When this token enters, it deals 3 damage to any target." Activate only as a sorcery.';
  const r = comp(txt, "Dragonbroods' Relic");
  check('compiles', r.supported && r.effects[0].kind === 'create-token' && r.effects[0].name === 'Reliquary Dragon' && r.effects[0].colors.length === 5, JSON.stringify(r));
  const t = base(); const n0 = P(t, 0, 'battlefield').length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null });
  const tok = P(t, 0, 'battlefield').slice(n0)[0]; const d = tok && t.game.cardDefinitions[tok.definitionId];
  check('a 4/4 token with flying and lifelink, all five colours', !!tok && d.name === 'Reliquary Dragon' && hasKeyword(tok, d, 'flying') && hasKeyword(tok, d, 'lifelink') && (d.colors || []).length === 5, JSON.stringify(d));
  check('its own enters trigger is kept as rules text', /3 damage to any target/.test(d?.oracleText || ''));
}

section('Slimy Piper: +1/+1, or +2/+2 and indestructible with four creatures');
{
  const txt = 'Whenever this creature attacks, it gets +1/+1 until end of turn. If you control four or more creatures, it gets +2/+2 and gains indestructible until end of turn instead.';
  const r = comp(txt.replace(/^Whenever this creature attacks, /, ''), 'Slimy Piper');
  check('compiles', r.supported, JSON.stringify(r));
  for (const n of [3, 4]) {
    const t = base(); const me = mk(t, 0, 'battlefield', SC('Slimy Piper', 'Creature — Fungus Bard', '', { p: 1, t: 1 }));
    for (let i = 1; i < n; i++) mk(t, 0, 'battlefield', BEAR('Pal' + i));
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, eventCard: me.instanceId });
    const d = t.game.cardDefinitions[me.definitionId];
    check(`${n} creatures: power ${n === 4 ? 3 : 2}${n === 4 ? ' and indestructible' : ', not indestructible'} (never both bonuses)`, effectivePower(me, d, t.game) === (n === 4 ? 3 : 2) && hasKeyword(me, d, 'indestructible') === (n === 4), `${effectivePower(me, d, t.game)}`);
  }
}

section('Velukan Dragon: die result minus one');
{
  const r = comp('Roll a six-sided die. This creature gets +X/+0 until end of turn, where X is the result minus 1.', 'Velukan Dragon');
  check('compiles', r.supported, JSON.stringify(r));
  let seen = new Set();
  for (let i = 0; i < 12; i++) {
    const t = base(); const me = mk(t, 0, 'battlefield', SC('Velukan Dragon', 'Creature — Dragon', '', { p: 4, t: 4 })); const b = { sourceId: me.instanceId };
    applyEffects(t.game, t.P(0).playerId, r.effects, b);
    const roll = Number(b.dieResult), pw = effectivePower(me, t.game.cardDefinitions[me.definitionId], t.game);
    seen.add(roll);
    if (pw !== 4 + roll - 1) check(`roll ${roll}: power ${4 + roll - 1}`, false, String(pw));
  }
  check('12 rolls all gave +(result-1)', true); check('different results seen', seen.size > 1);
}

section('Hallar: kicked spells only; counter first, then damage = counters');
{
  const txt = 'if that spell was kicked, put a +1/+1 counter on Hallar, then Hallar deals damage equal to the number of +1/+1 counters on it to each opponent.';
  const r = comp(txt, 'Hallar, the Firefletcher');
  check('compiles', r.supported, JSON.stringify(r));
  const t = base(); const me = mk(t, 0, 'battlefield', SC('Hallar, the Firefletcher', 'Legendary Creature — Elf Archer', '', { p: 3, t: 3 }));
  const sp = (kicked) => { const c = mk(t, 0, 'hand', SC('Spell', 'Sorcery')); t.game.stack = [{ id: 'st' + (++uid), card: c, kicked, controllerId: t.P(0).playerId }]; return { sourceId: me.instanceId, eventCard: c.instanceId, eventStackId: t.game.stack[0].id }; };
  let l = lifeOf(t, 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, sp(false));
  check('unkicked spell: nothing', ctr(t, 0, me, '+1/+1') === 0 && lifeOf(t, 1) === l);
  applyEffects(t.game, t.P(0).playerId, r.effects, sp(true));
  check('first kicked spell: 1 counter, 1 damage', ctr(t, 0, me, '+1/+1') === 1 && lifeOf(t, 1) === l - 1, `${l}->${lifeOf(t, 1)}`);
  applyEffects(t.game, t.P(0).playerId, r.effects, sp(true));
  check('second: 2 counters, 2 more damage', ctr(t, 0, me, '+1/+1') === 2 && lifeOf(t, 1) === l - 3, `${l}->${lifeOf(t, 1)}`);
  check('it does not hit the controller', lifeOf(t, 0) === 40);
}

section('Paradox Surveyor: a land or a card with {X} in its mana cost');
{
  const txt = 'Look at the top five cards of your library. You may reveal a land card or a card with {X} in its mana cost from among them and put it into your hand. Put the rest on the bottom of your library in a random order.';
  const r = comp(txt, 'Paradox Surveyor');
  check('compiles', r.supported && r.effects[0].kind === 'dig' && /\{X\}/.test(r.effects[0].picks[0].filter), JSON.stringify(r.effects));
  const xs = MV('Xspell', 'Sorcery', 1, '{X}{R}'), plain = MV('Plain', 'Sorcery', 2, '{1}{R}'), land = MV('Forest', 'Basic Land — Forest', 0, '');
  check('X spell, land fit; plain spell and creature with no X do not', cardFitsWords({ typeLine: 'Sorcery', manaCost: '{X}{R}' }, r.effects[0].picks[0].filter) && cardFitsWords({ typeLine: 'Basic Land — Forest', manaCost: '' }, r.effects[0].picks[0].filter) && !cardFitsWords({ typeLine: 'Sorcery', manaCost: '{1}{R}' }, r.effects[0].picks[0].filter) && !cardFitsWords({ typeLine: 'Creature — Elf', manaCost: '{2}{G}' }, r.effects[0].picks[0].filter));
  check('a creature with {X} in its cost fits (not just spells)', cardFitsWords({ typeLine: 'Creature — Hydra', manaCost: '{X}{G}' }, r.effects[0].picks[0].filter));
  check('"a land card or a creature card" now accepts a creature (the article was read as a type)', cardFitsWords({ typeLine: 'Creature — Elf' }, 'land card or a creature'));
}

section('Thicket Elemental: kicked only, reveal to a creature, the rest shuffled in');
{
  const txt = 'if it was kicked, you may reveal cards from the top of your library until you reveal a creature card. If you do, put that card onto the battlefield and shuffle all other cards revealed this way into your library.';
  const r = comp(txt, 'Thicket Elemental');
  check('compiles with a question that is asked only when kicked', r.supported && r.requirements.length === 1 && r.requirements[0].kind === 'yes-no' && !!r.requirements[0].onlyIf, JSON.stringify(r));
  for (const [kicked, yes] of [[true, true], [true, false], [false, true]]) {
    const t = base(); const me = mk(t, 0, 'battlefield', SC('Thicket Elemental', 'Creature — Elemental', '', { p: 4, t: 4 })); me.kicked = kicked;
    stack(t, 0, [SC('Forest', 'Basic Land — Forest'), SC('Forest', 'Basic Land — Forest'), BEAR('Found')]);
    const n = P(t, 0, 'remainingLibrary').length; const found = P(t, 0, 'remainingLibrary')[2], bf0 = P(t, 0, 'battlefield').length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, eventCard: me.instanceId, mayDo0: yes });
    if (kicked && yes) check('kicked + yes: the creature enters, the library lost only that card', onBf(t, 0, found) && P(t, 0, 'remainingLibrary').length === n - 1, JSON.stringify([onBf(t, 0, found), P(t, 0, 'remainingLibrary').length, n]));
    else check(`${kicked ? 'declined' : 'not kicked'}: nothing happens`, !onBf(t, 0, found) && P(t, 0, 'battlefield').length === bf0 && P(t, 0, 'remainingLibrary').length === n);
  }
}

import { advanceTurn } from '../../src/engine/phase.js';
import { nextPhase as flowNextPhase } from '../../src/game/flow.js';

section('Elektra: pay 2 life of damage to get 4 damage on a creature');
{
  const r = comp('You may have her deal 2 damage to you. When you do, she deals 4 damage to target creature.', 'Elektra, Femme Fatale');
  check('compiles (yes/no and a target)', r.supported && r.requirements.length === 2 && r.requirements[0].kind === 'yes-no', JSON.stringify(r));
  for (const yes of [true, false]) {
    const t = base(); const me = mk(t, 0, 'battlefield', SC('Elektra, Femme Fatale', 'Legendary Creature — Human', '', { p: 3, t: 3 })), vic = mk(t, 1, 'battlefield', BEAR('Victim', 2, 5));
    const l0 = lifeOf(t, 0);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, [bind(r, 0)]: yes, [bind(r, 1)]: vic.instanceId });
    const dmg = Number(P(t, 1, 'battlefield').find(x => x.instanceId === vic.instanceId)?.damageMarked || 0);
    check(yes ? 'yes: I take 2 and the creature takes 4' : 'no: nothing happens', yes ? lifeOf(t, 0) === l0 - 2 && dmg === 4 : lifeOf(t, 0) === l0 && dmg === 0, `${l0}->${lifeOf(t, 0)}, dmg ${dmg}`);
  }
}

section('Leave No Trace (Radiance): target and every other enchantment sharing a colour');
{
  const r = comp('Radiance — Destroy target enchantment and each other enchantment that shares a color with it.', 'Leave No Trace');
  check('compiles with one target', r.supported && r.requirements.length === 1 && r.effects[0].kind === 'b142C-radiance-destroy', JSON.stringify(r));
  const t = base();
  const tgt = mk(t, 1, 'battlefield', SC('Target', 'Enchantment', '', { colors: ['W', 'U'] })), shareW = mk(t, 0, 'battlefield', SC('ShareW', 'Enchantment', '', { colors: ['W'] })), shareU = mk(t, 1, 'battlefield', SC('ShareU', 'Enchantment', '', { colors: ['U', 'B'] }));
  const other = mk(t, 1, 'battlefield', SC('Other', 'Enchantment', '', { colors: ['R'] })), colorless = mk(t, 0, 'battlefield', SC('None', 'Enchantment')), whiteArt = mk(t, 0, 'battlefield', SC('WhiteCreature', 'Creature — Bear', '', { colors: ['W'], p: 1, t: 1 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r)]: tgt.instanceId });
  check('target and both colour-sharing enchantments are destroyed (either player\'s)', !onBf(t, 1, tgt) && !onBf(t, 0, shareW) && !onBf(t, 1, shareU));
  check('a red enchantment, a colourless one and a white CREATURE stay', onBf(t, 1, other) && onBf(t, 0, colorless) && onBf(t, 0, whiteArt));
  const t2 = base(); const c1 = mk(t2, 1, 'battlefield', SC('Colourless', 'Enchantment')), c2 = mk(t2, 0, 'battlefield', SC('Colourless2', 'Enchantment'));
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { sourceId: null, [bind(r)]: c1.instanceId });
  check('a colourless target shares no colour: only it is destroyed', !onBf(t2, 1, c1) && onBf(t2, 0, c2));
}

section('Heated Argument: the extra 2 only when a graveyard card is exiled');
{
  const txt = "Heated Argument deals 6 damage to target creature. You may exile a card from your graveyard. If you do, Heated Argument also deals 2 damage to that creature's controller.";
  const r = comp(txt, 'Heated Argument');
  check('compiles (target, yes/no, pick)', r.supported && r.requirements.length === 3, JSON.stringify(r.requirements));
  for (const yes of [true, false]) {
    const t = base(); const vic = mk(t, 1, 'battlefield', BEAR('Victim', 2, 9)), gy = mk(t, 0, 'graveyard', BEAR('Fodder')); const l1 = lifeOf(t, 1), l0 = lifeOf(t, 0);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r, 0)]: vic.instanceId, [bind(r, 1)]: yes, [bind(r, 2)]: yes ? [gy.instanceId] : [] });
    check(yes ? 'exiled: the creature\'s controller takes 2, my life is untouched' : 'declined: no extra damage', lifeOf(t, 1) === (yes ? l1 - 2 : l1) && lifeOf(t, 0) === l0 && (inZone(t, 0, 'exile', gy) === yes), `${l1}->${lifeOf(t, 1)}`);
    check('the creature always takes 6', Number(P(t, 1, 'battlefield').find(x => x.instanceId === vic.instanceId)?.damageMarked || 0) === 6);
  }
  const t = base(); const vic = mk(t, 1, 'battlefield', BEAR('Victim', 2, 9)); const l1 = lifeOf(t, 1);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r, 0)]: vic.instanceId, [bind(r, 1)]: true, [bind(r, 2)]: [] });
  check('says yes but has no graveyard card to exile: no extra damage', lifeOf(t, 1) === l1);
}

section('False Peace: no combat phases in the target player\'s next turn');
{
  const r = comp('Target player skips all combat phases of their next turn.', 'False Peace');
  check('compiles', r.supported && r.requirements.length === 1 && r.effects[0].kind === 'b142C-skip-combat', JSON.stringify(r));
  const t = base(); const g = t.game, opp = t.P(1);
  applyEffects(g, t.P(0).playerId, r.effects, { sourceId: null, [bind(r)]: opp.playerId });
  check('the player is marked, their current turn is unaffected', opp.skipCombatPending === true && g.skipCombatTurn == null);
  advanceTurn(g);   // to the opponent
  check('their turn: combat is skipped', g.activePlayerId === opp.playerId && g.skipCombatTurn === g.turnNumber && opp.skipCombatPending === false);
  g.phase = 'precombat-main'; g.flow.queue = []; g.flow.op = null; g.flow.priority = null; g.stack = []; g.pendingTriggers = [];
  flowNextPhase(g, opp.playerId);
  check('from the first main phase straight to the second', g.phase === 'postcombat-main', g.phase);
  g.extraCombats = 1; flowNextPhase(g, opp.playerId);
  check('an extra combat does not happen either', g.phase === 'end-step', g.phase);
  advanceTurn(g); advanceTurn(g);   // back around to the opponent
  g.phase = 'precombat-main'; g.flow.queue = []; g.flow.op = null; g.flow.priority = null; g.stack = []; g.pendingTriggers = [];
  flowNextPhase(g, g.activePlayerId);
  check('the following turn has combat again', g.phase === 'combat', g.phase);
}

section('Thunderous Orator: only the keywords you already control on a creature');
{
  const r = comp('it gains flying until end of turn if you control a creature with flying. The same is true for first strike, double strike, deathtouch, indestructible, lifelink, menace, and trample.', 'Thunderous Orator');
  check('compiles (eight checks)', r.supported && r.effects.filter(e => e.kind === 'grant-keyword').length === 8, JSON.stringify(r.effects.length));
  const t = base(); const me = mk(t, 0, 'battlefield', SC('Thunderous Orator', 'Creature — Kor Wizard', '', { p: 1, t: 1, keywords: ['Vigilance'] }));
  mk(t, 0, 'battlefield', SC('Flyer', 'Creature — Bird', 'Flying', { p: 1, t: 1, keywords: ['Flying'] })); mk(t, 0, 'battlefield', SC('Lifer', 'Creature — Bear', 'Lifelink', { p: 1, t: 1, keywords: ['Lifelink'] }));
  mk(t, 1, 'battlefield', SC('OppTrampler', 'Creature — Bear', 'Trample', { p: 1, t: 1, keywords: ['Trample'] }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: me.instanceId, eventCard: me.instanceId });
  const d = t.game.cardDefinitions[me.definitionId];
  check('gains flying and lifelink (my creatures have them)', hasKeyword(me, d, 'flying') && hasKeyword(me, d, 'lifelink'));
  check('does not gain trample (only an opponent has it) nor first strike/menace/…', !hasKeyword(me, d, 'trample') && !hasKeyword(me, d, 'first strike') && !hasKeyword(me, d, 'menace') && !hasKeyword(me, d, 'deathtouch') && !hasKeyword(me, d, 'double strike') && !hasKeyword(me, d, 'indestructible'));
}

section('Wirefly Hive: win = a Wirefly, lose = every Wirefly destroyed');
{
  const txt = 'Flip a coin. If you win the flip, create a 2/2 colorless Insect artifact creature token with flying named Wirefly. If you lose the flip, destroy all permanents named Wirefly.';
  const r = comp(txt, 'Wirefly Hive');
  check('compiles', r.supported, JSON.stringify(r));
  let won = 0, lost = 0;
  for (let i = 0; i < 24 && (!won || !lost); i++) {
    const t = base(); const mkW = k => { for (let j = 0; j < k; j++) applyEffects(t.game, t.P(k === 2 ? 1 : 0).playerId, comp('Create a 2/2 colorless Insect artifact creature token with flying named Wirefly.').effects, { sourceId: null }); };
    mkW(1); mkW(2);
    const named = () => [...P(t, 0, 'battlefield'), ...P(t, 1, 'battlefield')].filter(c => t.game.cardDefinitions[c.definitionId]?.name === 'Wirefly').length, n0 = named();
    const b = { sourceId: null }; applyEffects(t.game, t.P(0).playerId, r.effects, b);
    const n1 = named();
    if (b.coinWon === true || n1 === n0 + 1) { won++; if (n1 !== n0 + 1) check('win: one more Wirefly', false, `${n0}->${n1}`); }
    else { lost++; if (n1 !== 0) check('lose: all Wireflies destroyed (both players\')', false, `${n0}->${n1}`); }
  }
  check('both outcomes seen and right', won > 0 && lost > 0, `${won}/${lost}`);
}

section('Warren Weirding: a sacrificed Goblin gives that player two Goblin Rogues');
{
  const txt = 'Target player sacrifices a creature of their choice. If a Goblin is sacrificed this way, that player creates two 1/1 black Goblin Rogue creature tokens, and those tokens gain haste until end of turn.';
  const r = comp(txt, 'Warren Weirding');
  check('compiles', r.supported && r.requirements.length === 2, JSON.stringify(r));
  for (const [type, label] of [['Creature — Goblin Warrior', 'Goblin'], ['Creature — Bear', 'Bear']]) {
    const t = base(); const v = mk(t, 1, 'battlefield', SC(label, type, '', { p: 1, t: 1 })); const mine = P(t, 0, 'battlefield').length, theirs = P(t, 1, 'battlefield').length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r, 0)]: t.P(1).playerId, [bind(r, 1)]: [v.instanceId] });
    check(`${label} sacrificed: ${label === 'Goblin' ? 'the target player (not me) gets 2 hasty tokens' : 'no tokens'}`, P(t, 0, 'battlefield').length === mine && P(t, 1, 'battlefield').length === theirs - 1 + (label === 'Goblin' ? 2 : 0), `${theirs}->${P(t, 1, 'battlefield').length}`);
    if (label === 'Goblin') { const tk = P(t, 1, 'battlefield').filter(c => c.token); check('tokens are 1/1 Goblin Rogues with haste', tk.length === 2 && tk.every(c => { const d = t.game.cardDefinitions[c.definitionId]; return /Goblin Rogue/.test(d.typeLine) && hasKeyword(c, d, 'haste'); })); }
  }
  const t = base(); const mine = P(t, 0, 'battlefield').length, theirs = P(t, 1, 'battlefield').length;
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [bind(r, 0)]: t.P(1).playerId, [bind(r, 1)]: [] });
  check('no creature to sacrifice: no tokens', P(t, 1, 'battlefield').length === theirs && P(t, 0, 'battlefield').length === mine);
}

section('Lost in the Woods: a revealed Forest removes the ATTACKER; the card goes to the bottom either way');
{
  const txt = "Reveal the top card of your library. If it's a Forest card, remove that creature from combat. Then put the revealed card on the bottom of your library.";
  const r = comp(txt, 'Lost in the Woods');
  check('compiles', r.supported && r.effects[0].kind === 'b142C-reveal-remove-attacker', JSON.stringify(r));
  for (const forest of [true, false]) {
    const t = base(); const atk = mk(t, 1, 'battlefield', BEAR('Attacker'));
    t.game.combatState = { attackers: [{ instanceId: atk.instanceId, defenderId: t.P(0).playerId }], defenders: [], blocks: {}, damage: [], waitingFor: null, resolved: false };
    stack(t, 0, [forest ? SC('Forest', 'Basic Land — Forest') : SC('Island', 'Basic Land — Island')]);
    const lib = P(t, 0, 'remainingLibrary'), id = lib[0].instanceId, n = lib.length;
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, eventCard: atk.instanceId });
    const lib2 = P(t, 0, 'remainingLibrary');
    check(forest ? 'Forest: the attacker leaves combat' : 'Island: the attacker stays in combat', t.game.combatState.attackers.some(a => a.instanceId === atk.instanceId) === !forest);
    check('the revealed card is now the bottom card, library size unchanged', lib2.length === n && lib2[n - 1].instanceId === id && lib2[0].instanceId !== id);
  }
}

done();
