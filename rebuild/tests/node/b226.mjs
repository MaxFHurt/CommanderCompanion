// Phase 15 batch 151 (agent C): Winota, Xu-Ifit, Rydia, Dauntless Dismantler, Nightmare Shepherd, Angelic Skirmisher ...
// Each wording is played through the real engine, with a negative case where it matters.
//   node tests/node/b226.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, cardMatchesFilter, locateCardInGame, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers, parseTriggeredAbilities } from '../../src/engine/triggers.js';
import { effectivePower, resolveCombat, cardHasKeyword } from '../../src/engine/combat.js';
import { triggerBindings } from '../../src/game/ops.js';
import { gatherB151C } from '../../src/engine/effects-b151C.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b226-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, t.white && i === 0 ? 'Plains' : 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const PID = (t, i = 0) => t.P(i).playerId;
const run = (t, text, bindings = {}, name, who = 0) => { const r = comp(text, name); applyEffects(t.game, PID(t, who), r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings }); return r; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const inZone = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);
const CRE = (n, p = 2, tt = 2) => SC(n, 'Creature — Bear', '', { p, t: tt });
const hasKw = (card, kw) => (card.temporaryEffects || []).some(e => e.kind === 'keyword' && e.keyword === kw && e.enabled !== false);

section('Winota: a Human from the top six enters tapped and attacking with indestructible');
{
  const txt = 'Look at the top six cards of your library. You may put a Human creature card from among them onto the battlefield tapped and attacking. It gains indestructible until end of turn. Put the rest of the cards on the bottom of your library in a random order.';
  const r = comp(txt, 'Winota, Joiner of Forces');
  check('reads whole', r.supported && r.effects[0].kind === 'dig' && r.effects[1].kind === 'b151C-dig-attack', JSON.stringify(r.effects));
  check('"a Human creature card" is the pick filter', r.effects[0].picks[0].filter === 'Human creature' && r.effects[0].picks[0].tapped === true);
  check('a non-Human type word stays by hand', !comp(txt.replace('Human', 'Dragonfly')).supported);
  check('without "attacking" stays by hand (other reader)', !/b151C/.test(JSON.stringify(comp(txt.replace(' and attacking', '')).effects)));
  const t = base();
  const att = mk(t, 0, 'battlefield', CRE('Goblin Attacker'));   // the non-Human that attacked
  const human = mk(t, 0, 'library', SC('Human Guy', 'Creature — Human Soldier', '', { p: 2, t: 2 }));
  const elf = mk(t, 0, 'library', SC('Elf Guy', 'Creature — Elf', '', { p: 2, t: 2 }));
  const lib = t.P(0).deck.remainingLibrary; for (const c of [elf, human]) { lib.splice(lib.indexOf(c), 1); lib.unshift(c); }
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [{ playerId: PID(t, 0), instanceId: att.instanceId, defenderId: PID(t, 1), targetId: null }], blocks: {}, defenders: [PID(t, 1)] };
  const libBefore = lib.length;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, eventCard: att.instanceId, [r.requirements[0].bind]: { groups: [[human.instanceId]], rest: [] }, onEvent: e => queueTriggers(t.game, e) });
  check('the Human is on the battlefield, tapped', inZone(t, 0, 'battlefield', human) && human.tapped === true);
  check('it is attacking (the same player as the other attacker)', t.game.combatState.attackers.some(a => a.instanceId === human.instanceId && a.defenderId === PID(t, 1)));
  check('it gains indestructible, the original attacker does not', hasKw(human, 'indestructible') && !hasKw(att, 'indestructible'));
  check('the rest went to the bottom (the Elf is not on the battlefield)', !inZone(t, 0, 'battlefield', elf) && lib.length === libBefore - 1 && lib.includes(elf));
  // choose nothing
  const t2 = base(); const att2 = mk(t2, 0, 'battlefield', CRE('Goblin Attacker'));
  const human2 = mk(t2, 0, 'library', SC('Human Guy', 'Creature — Human Soldier', '', { p: 2, t: 2 }));
  const lib2 = t2.P(0).deck.remainingLibrary; lib2.splice(lib2.indexOf(human2), 1); lib2.unshift(human2);
  t2.game.phase = 'declare-attackers';
  t2.game.combatState = { attackers: [{ playerId: PID(t2, 0), instanceId: att2.instanceId, defenderId: PID(t2, 1), targetId: null }], blocks: {}, defenders: [PID(t2, 1)] };
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null, eventCard: att2.instanceId, [r.requirements[0].bind]: { groups: [[]], rest: [] }, onEvent: e => queueTriggers(t2.game, e) });
  check('choosing none: nothing enters, nothing gains indestructible', !inZone(t2, 0, 'battlefield', human2) && !hasKw(att2, 'indestructible') && t2.game.combatState.attackers.length === 1);
}

section('Xu-Ifit: the returned creature is a Skeleton with no abilities');
{
  const txt = "Return target creature card from your graveyard to the battlefield. It's a Skeleton in addition to its other types and has no abilities. Activate only as a sorcery.";
  const r = comp(txt, 'Xu-Ifit, Osteoharmonist');
  check('reads whole', r.supported && r.effects[1].kind === 'b151C-become' && r.requirements[0].kind === 'graveyard-target', JSON.stringify(r.effects));
  const t = base();
  const dead = mk(t, 0, 'graveyard', SC('Flying Elf', 'Creature — Elf Druid', 'Flying\nWhenever this creature attacks, draw a card.', { p: 3, t: 3, keywords: ['Flying'] }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: dead.instanceId, onEvent: e => queueTriggers(t.game, e) });
  const d = definitionFor(t.game, dead);
  check('it is on the battlefield', inZone(t, 0, 'battlefield', dead));
  check('it is a Skeleton and still an Elf Druid creature', /Skeleton/.test(d.typeLine) && /Elf/.test(d.typeLine) && /Creature/.test(d.typeLine), d.typeLine);
  check('it has no abilities', !/Flying/i.test(String(d.oracleText || '')) && !(d.keywords || []).some(k => /flying/i.test(k)), JSON.stringify([d.oracleText, d.keywords]));
  check('its power and toughness stay', effectivePower(dead, d, t.game) === 3);
  check('a non-creature type word stays by hand', !comp(txt.replace('Skeleton', 'Artifact')).supported);
}

section('Rydia: a Saga with mana value X returns with a finality counter and haste');
{
  const txt = 'Return target Saga card with mana value X from your graveyard to the battlefield with a finality counter on it. It gains haste until end of turn. Activate only as a sorcery.';
  const r = comp(txt, 'Rydia, Summoner of Mist');
  check('reads whole', r.supported && r.requirements[0].kind === 'graveyard-target' && /mana value x/i.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  const t = base();
  const saga = mk(t, 0, 'graveyard', SC('Test Saga', 'Enchantment — Saga', 'I — Draw a card.', { mv: 3 }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, X: 3, [r.requirements[0].bind]: saga.instanceId, onEvent: e => queueTriggers(t.game, e) });
  check('the Saga is on the battlefield with a finality counter', inZone(t, 0, 'battlefield', saga) && saga.counters?.finality === 1, JSON.stringify(saga.counters));
  check('it gains haste until end of turn', hasKw(saga, 'haste'));
  check('without the sorcery restriction it is the same reading', comp(txt.replace(' Activate only as a sorcery.', '')).supported);
  check('a different counter is not read', !/finality/.test(JSON.stringify(comp(txt.replace('finality', 'stun')).effects)));
}

section('Dauntless Dismantler: destroy each artifact with mana value exactly X');
{
  const r = comp('Destroy each artifact with mana value X.', 'Dauntless Dismantler');
  check('reads', r.supported && r.effects[0].kind === 'b123B-mass' && r.effects[0].mvEquals === 'X', JSON.stringify(r.effects));
  const t = base();
  const a2 = mk(t, 0, 'battlefield', SC('Two Rock', 'Artifact', '', { mv: 2 })), a3 = mk(t, 1, 'battlefield', SC('Three Rock', 'Artifact', '', { mv: 3 })), a1 = mk(t, 1, 'battlefield', SC('One Rock', 'Artifact', '', { mv: 1 }));
  const c2 = mk(t, 1, 'battlefield', SC('Two Bear', 'Creature — Bear', '', { mv: 2, p: 2, t: 2 }));
  const ind = mk(t, 1, 'battlefield', SC('Hard Rock', 'Artifact', 'Indestructible', { mv: 2, keywords: ['Indestructible'] }));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, X: 2, onEvent: e => queueTriggers(t.game, e) });
  check('both players\' mana value 2 artifacts: the plain one is destroyed', inZone(t, 0, 'graveyard', a2));
  check('mana value 1 and 3 artifacts stay', inZone(t, 1, 'battlefield', a1) && inZone(t, 1, 'battlefield', a3));
  check('a creature with mana value 2 stays, an indestructible artifact stays', inZone(t, 1, 'battlefield', c2) && inZone(t, 1, 'battlefield', ind));
  const t0 = base(); const tok = mk(t0, 1, 'battlefield', SC('Zero Rock', 'Artifact', '', { mv: 0 }));
  applyEffects(t0.game, PID(t0, 0), r.effects, { sourceId: null, X: 0, onEvent: e => queueTriggers(t0.game, e) });
  check('X = 0 destroys the mana value 0 artifact', inZone(t0, 1, 'graveyard', tok));
  check('"X or less" still reads as before', comp('Destroy all artifacts with mana value X or less.').effects[0].mvAtMost === 'X');
}

section('Nightmare Shepherd: exile the dead creature, get a 1/1 Nightmare copy');
{
  const txt = "You may exile it. If you do, create a token that's a copy of that creature, except it's 1/1 and it's a Nightmare in addition to its other types.";
  const r = comp(txt, 'Nightmare Shepherd');
  check('reads whole', r.supported && r.effects.some(e => e.kind === 'b151C-exiled-copy') && r.requirements[0].kind === 'yes-no', JSON.stringify(r.effects));
  const t = base();
  const dead = mk(t, 0, 'graveyard', SC('Big Dragon', 'Creature — Dragon', 'Flying', { p: 5, t: 5, keywords: ['Flying'], colors: ['R'], mv: 6, cost: '{4}{R}{R}' }));
  const yn = r.requirements[0].bind;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, eventCard: dead.instanceId, [yn]: true, onEvent: e => queueTriggers(t.game, e) });
  const tok = t.P(0).deck.battlefield.find(c => c.token && definitionFor(t.game, c).name === 'Big Dragon');
  check('the card is exiled', inZone(t, 0, 'exile', dead));
  const d = tok && definitionFor(t.game, tok);
  check('a token copy exists: 1/1, Dragon Nightmare, still red with flying', !!tok && d.power === '1' && d.toughness === '1' && /Dragon/.test(d.typeLine) && /Nightmare/.test(d.typeLine) && /Flying/.test(d.oracleText + (d.keywords || []).join()) && (d.colors || []).includes('R'), tok && JSON.stringify(d));
  const t2 = base();
  const dead2 = mk(t2, 0, 'graveyard', SC('Big Dragon', 'Creature — Dragon', 'Flying', { p: 5, t: 5 }));
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null, eventCard: dead2.instanceId, [yn]: false, onEvent: e => queueTriggers(t2.game, e) });
  check('declining: it stays in the graveyard and no token appears', inZone(t2, 0, 'graveyard', dead2) && !t2.P(0).deck.battlefield.some(c => c.token));
}

section('Dauntless Dismantler in a real game: {X}{X}{W} costs twice X');
{
  const play = (plains, x) => {
    const t = newGame(['white', 'simic']); t.keepAll(); t.white = true;
    for (let i = 0; i < plains; i++) t.give(0, 'Plains', 'battlefield');
    const dm = mk(t, 0, 'battlefield', SC('Dauntless Dismantler', 'Creature — Human Artificer', 'Artifacts your opponents control enter tapped.\n{X}{X}{W}, Sacrifice this creature: Destroy each artifact with mana value X.', { p: 1, t: 1, cost: '{W}', colors: ['W'] }));
    const r2 = mk(t, 1, 'battlefield', SC('Two Rock', 'Artifact', '', { mv: 2 })), r3 = mk(t, 1, 'battlefield', SC('Three Rock', 'Artifact', '', { mv: 3 }));
    t.end(0); t.end(1);
    const ab = t.view(0).players[0].battlefield.find(c => c.id === dm.instanceId).abilities[0];
    t.do(0, { type: 'activate', instanceId: dm.instanceId, abilityId: ab.id });
    let ok = true;
    try { t.answer(x); } catch (e) { ok = false; }
    return { t, dm, r2, r3, ok };
  }
  // (the test creature is made from a Plains card, which the game counts as one more white source: 4 lands = 5 mana)
  const a = play(4, 2);
  check('X = 2 with five mana: Two Rock destroyed, Three Rock stays, Dismantler sacrificed',
    inZone(a.t, 1, 'graveyard', a.r2) && inZone(a.t, 1, 'battlefield', a.r3) && inZone(a.t, 0, 'graveyard', a.dm));
  check('every land was tapped (X is paid twice)', a.t.P(0).deck.battlefield.filter(c => c.tapped).length === 4, String(a.t.P(0).deck.battlefield.filter(c => c.tapped).length));
  const b = play(3, 2);
  check('X = 2 with only four mana cannot be paid: nothing destroyed', !inZone(b.t, 1, 'graveyard', b.r2) && inZone(b.t, 0, 'battlefield', b.dm));
}

section('Winota, Nightmare Shepherd, Angelic Skirmisher: the triggers fire for the right events');
{
  const t = base();
  const w = mk(t, 0, 'battlefield', SC('Winota, Joiner of Forces', 'Legendary Creature — Human Warrior', 'Whenever a non-Human creature you control attacks, look at the top six cards of your library. You may put a Human creature card from among them onto the battlefield tapped and attacking. It gains indestructible until end of turn. Put the rest of the cards on the bottom of your library in a random order.', { p: 3, t: 4 }));
  const goblin = mk(t, 0, 'battlefield', SC('Goblin', 'Creature — Goblin', '', { p: 2, t: 2 })), human = mk(t, 0, 'battlefield', SC('Soldier', 'Creature — Human Soldier', '', { p: 2, t: 2 }));
  const ev = c => ({ type: 'attacks', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: PID(t, 0), defenderId: PID(t, 1) });
  const n0 = (t.game.pendingTriggers || []).length;
  queueTriggers(t.game, ev(goblin));
  check('a non-Human attacker triggers Winota', (t.game.pendingTriggers || []).length === n0 + 1);
  const trig = (t.game.pendingTriggers || [])[n0];
  check('"it" binds the attacker (eventCard) so the new attacker joins its defender', triggerBindings(t.game, trig).eventCard === goblin.instanceId, JSON.stringify(triggerBindings(t.game, trig)));
  queueTriggers(t.game, ev(human));
  check('a Human attacker does not', (t.game.pendingTriggers || []).length === n0 + 1);
}
{
  const t = base();
  const sk = mk(t, 0, 'battlefield', SC('Angelic Skirmisher', 'Creature — Angel', 'Flying\nAt the beginning of each combat, choose first strike, vigilance, or lifelink. Creatures you control gain that ability until end of turn.', { p: 3, t: 3, keywords: ['Flying'] }));
  const n0 = (t.game.pendingTriggers || []).length;
  queueTriggers(t.game, { type: 'begin-combat', playerId: PID(t, 1) });
  const trig = (t.game.pendingTriggers || [])[n0];
  check('it triggers at the opponent\'s combat too ("each combat"), with three modes', !!trig && trig.modal?.modes?.length === 3 && /first strike/.test(trig.modal.modes[0]) && /vigilance/.test(trig.modal.modes[1]) && /lifelink/.test(trig.modal.modes[2]), JSON.stringify(trig?.modal));
  const bear = mk(t, 0, 'battlefield', CRE('Bear')), foe = mk(t, 1, 'battlefield', CRE('Foe Bear'));
  const r = comp(trig.modal.modes[2]);
  check('each mode is a plain gain-keyword effect for the creatures you control', r.supported, JSON.stringify(r));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: sk.instanceId, onEvent: e => queueTriggers(t.game, e) });
  check('lifelink: my creatures gain it, the opponent\'s do not', hasKw(bear, 'lifelink') && hasKw(sk, 'lifelink') && !hasKw(foe, 'lifelink'));
  check('another list of words is not rewritten', !comp('choose first strike, vigilance, or lifelink.').supported);
}

section('Strixhaven Stadium: the tenth point counter makes that player lose');
{
  const txt = 'Put a point counter on this artifact. Then if it has ten or more point counters on it, remove them all and that player loses the game.';
  const r = comp(txt, 'Strixhaven Stadium');
  check('reads whole', r.supported && r.effects.some(e => e.kind === 'b151C-remove-all-counters') && r.effects.at(-1).forPlayerBind === 'eventPlayer', JSON.stringify(r.effects));
  const t = base();
  const st = mk(t, 0, 'battlefield', SC('Strixhaven Stadium', 'Artifact', txt));
  st.counters = { point: 3 };
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: st.instanceId, eventPlayer: PID(t, 1), onEvent: e => queueTriggers(t.game, e) });
  check('3 counters: one more (4), nobody loses', st.counters.point === 4 && !t.P(1).counters?.lostGame && !t.P(0).counters?.lostGame, JSON.stringify(st.counters));
  st.counters = { point: 9 };
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: st.instanceId, eventPlayer: PID(t, 1), onEvent: e => queueTriggers(t.game, e) });
  check('the tenth counter: all removed', !st.counters.point, JSON.stringify(st.counters));
  check('the damaged player (not the controller) loses the game', !!t.P(1).counters?.lostGame && !t.P(0).counters?.lostGame, JSON.stringify([t.P(1).counters, t.P(0).counters]));
}

section('Gilraen: blink; if you do not return it now, it returns at the next end step with two counters');
{
  const txt = "Exile another target creature you control. You may return that card to the battlefield under its owner's control. If you don't, at the beginning of the next end step, return that card to the battlefield under its owner's control with a vigilance counter and a lifelink counter on it.";
  const r = comp(txt, 'Gilraen, Dúnedain Protector');
  check('reads whole', r.supported && r.requirements.length === 2 && r.requirements[0].notSource && r.requirements[1].kind === 'yes-no', JSON.stringify(r.effects));
  for (const now of [true, false]) {
    const t = base();
    const g = mk(t, 0, 'battlefield', CRE('Gilraen')), bear = mk(t, 0, 'battlefield', CRE('Bear', 3, 3));
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: g.instanceId, [r.requirements[0].bind]: bear.instanceId, [r.requirements[1].bind]: now, onEvent: e => queueTriggers(t.game, e) });
    const back = () => t.P(0).deck.battlefield.find(c => c.instanceId === bear.instanceId);
    if (now) {
      check('yes: it is back at once, without counters, and nothing is waiting', !!back() && !back().counters?.vigilance && (t.game.delayedTriggers || []).length === 0, JSON.stringify([back()?.counters, t.game.delayedTriggers?.length]));
    } else {
      check('no: it stays exiled for now, a delayed return is waiting', inZone(t, 0, 'exile', bear) && (t.game.delayedTriggers || []).length === 1);
      const rows = queueTriggers(t.game, { type: 'end-step', playerId: PID(t, 0) });
      check('at the end step the delayed trigger comes due', rows.length === 1, String(rows.length));
      applyEffects(t.game, PID(t, 0), rows[0].compiled.effects, { sourceId: g.instanceId, ...(rows[0].bindings || {}) });
      check('it returns with a vigilance counter and a lifelink counter', !!back() && back().counters?.vigilance === 1 && back().counters?.lifelink === 1, JSON.stringify([back()?.zone, back()?.counters]));
    }
  }
}

// P(att) attacks P(dfd) with the given creatures, unblocked, and combat damage is dealt.
function combat(t, attackers, att = 1, dfd = 0) {
  t.game.combatState = { attackers: attackers.map(a => ({ instanceId: a.instanceId, playerId: PID(t, att), defenderId: PID(t, dfd), targetId: null })), blocks: {}, defenders: [PID(t, dfd)] };
  t.game.activePlayerId = PID(t, att); t.game.phase = 'combat-damage';
  for (const a of attackers) a.attacking = PID(t, dfd);
  return resolveCombat(t.game, { attackerPlayerId: PID(t, att), onEvent: e => queueTriggers(t.game, e) });
}

section('Kaya, Geist Hunter -2: twice as many tokens until end of turn');
{
  const r = comp('Until end of turn, if one or more tokens would be created under your control, twice that many of those tokens are created instead.', 'Kaya, Geist Hunter');
  check('reads', r.supported && r.effects[0].kind === 'b151C-token-double', JSON.stringify(r.effects));
  const t = base(); const tokens = i => t.P(i).deck.battlefield.filter(c => c.token).length;
  run(t, 'Create two 1/1 white Soldier creature tokens.');
  check('before the ability: 2 tokens', tokens(0) === 2);
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  run(t, 'Create two 1/1 white Soldier creature tokens.');
  check('after it: two more become four (6 in all)', tokens(0) === 6, String(tokens(0)));
  run(t, 'Create a Treasure token.');
  check('a Treasure is doubled too (any token)', tokens(0) === 8, String(tokens(0)));
  run(t, 'Create a 1/1 white Soldier creature token.', {}, 'Foe', 1);
  check('the opponent\'s tokens are not doubled', tokens(1) === 1, String(tokens(1)));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null });
  run(t, 'Create a 1/1 white Soldier creature token.');
  check('activated twice: four times as many', tokens(0) === 12, String(tokens(0)));
  t.game.turnNumber += 1;
  run(t, 'Create a 1/1 white Soldier creature token.');
  check('next turn it is over', tokens(0) === 13, String(tokens(0)));
}

section('Jeska, Thrice Reborn 0: triple combat damage to my opponents until my next turn');
{
  const r = comp('Choose target creature. Until your next turn, if that creature would deal combat damage to one of your opponents, it deals triple that damage to that player instead.', 'Jeska, Thrice Reborn');
  check('reads with one creature target', r.supported && r.requirements.length === 1 && r.effects[0].kind === 'b151C-temp-damage', JSON.stringify(r));
  const t = base(); const mine = mk(t, 0, 'battlefield', CRE('My Bear', 2, 2)), theirs = mk(t, 1, 'battlefield', CRE('Their Bear', 2, 2)), other = mk(t, 0, 'battlefield', CRE('Other Bear', 2, 2));
  t.P(0).life = 40; t.P(1).life = 40;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: mine.instanceId });
  combat(t, [mine, other], 0, 1);
  check('my chosen creature hits an opponent for 3 x 2 = 6, the other for 2 (8 in all)', t.P(1).life === 32, String(t.P(1).life));
  const t2 = base(); const foe = mk(t2, 1, 'battlefield', CRE('Their Bear', 2, 2));
  t2.P(0).life = 40; t2.P(1).life = 40;
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: foe.instanceId });
  combat(t2, [foe], 1, 0);
  check('an opponent\'s creature chosen: its damage to ME (not one of my opponents) is not tripled', t2.P(0).life === 38, String(t2.P(0).life));
  const t3 = base(); const mine3 = mk(t3, 0, 'battlefield', CRE('My Bear', 2, 2));
  t3.P(1).life = 40;
  applyEffects(t3.game, PID(t3, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: mine3.instanceId });
  check('it is marked to end when my next turn starts (phase.js removes turn-start markers)', mine3.temporaryEffects.some(e => e.kind === 'b151C-triple-damage' && e.expires === `turn-start:${PID(t3, 0)}`));
}

section('Sokrates: prevent the damage, both players draw half that many cards');
{
  const txt = 'Until end of turn, target creature gains "If this creature would deal combat damage to a player, prevent that damage. This creature\'s controller and that player each draw half that many cards, rounded down."';
  const r = comp(txt, 'Sokrates, Athenian Teacher');
  check('reads with one creature target', r.supported && r.requirements.length === 1 && r.effects[0].effect === 'b151C-sokrates', JSON.stringify(r));
  const t = base(); const att = mk(t, 1, 'battlefield', CRE('Big Bear', 5, 5));
  for (let i = 0; i < 6; i++) { mk(t, 0, 'library', SC('Filler' + i, 'Basic Land — Forest')); mk(t, 1, 'library', SC('Filler' + i, 'Basic Land — Forest')); }
  t.P(0).life = 40;
  const h0 = t.P(0).deck.hand.length, h1 = t.P(1).deck.hand.length;
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: att.instanceId });
  combat(t, [att], 1, 0);
  check('5 damage is prevented: no life lost', t.P(0).life === 40, String(t.P(0).life));
  check('each of them draws half of 5, rounded down = 2', t.P(0).deck.hand.length === h0 + 2 && t.P(1).deck.hand.length === h1 + 2, `${t.P(0).deck.hand.length - h0} ${t.P(1).deck.hand.length - h1}`);
  const t2 = base(); const att2 = mk(t2, 1, 'battlefield', CRE('Big Bear', 5, 5));
  t2.P(0).life = 40; combat(t2, [att2], 1, 0);
  check('without the ability the damage is dealt as usual', t2.P(0).life === 35, String(t2.P(0).life));
  const t3 = base(); const att3 = mk(t3, 1, 'battlefield', CRE('Big Bear', 5, 5)), other3 = mk(t3, 1, 'battlefield', CRE('Other Bear', 3, 3));
  t3.P(0).life = 40;
  applyEffects(t3.game, PID(t3, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: att3.instanceId });
  combat(t3, [att3, other3], 1, 0);
  check('only the chosen creature is stopped: the other still deals 3', t3.P(0).life === 37, String(t3.P(0).life));
}

section('Celes, Rune Knight: a +1/+1 counter on each creature when one of the entering creatures came from a graveyard');
{
  const trigText = 'Whenever one or more other creatures you control enter, if one or more of them entered from a graveyard or was cast from a graveyard, put a +1/+1 counter on each creature you control.';
  const r = comp('if one or more of them entered from a graveyard or was cast from a graveyard, put a +1/+1 counter on each creature you control.', 'Celes, Rune Knight');
  check('reads', r.supported && r.effects[0].test === 'b151C-batch-from-graveyard', JSON.stringify(r.effects));
  const setup = () => {
    const t = base();
    const celes = mk(t, 0, 'battlefield', SC('Celes, Rune Knight', 'Legendary Creature — Human Wizard Knight', trigText, { p: 3, t: 3 }));
    const a = mk(t, 0, 'battlefield', CRE('Old Friend', 1, 1));
    return { t, celes, a };
  };
  const enter = (t, id, from, extra = {}) => {
    const c = t.P(0).deck.hand.find(x => x.instanceId === id) || t.P(0).deck.graveyard.find(x => x.instanceId === id);
    moveCard(t.game, id, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
    return c;
  };
  const resolveAll = t => {
    const rows = t.game.pendingTriggers || [];
    for (const row of rows.splice(0)) {
      const eff = row.compiled.effects, ev = row.event;
      applyEffects(t.game, row.controllerId, eff, { ...triggerBindings(t.game, row), onEvent: e => queueTriggers(t.game, e) });   // the real bindings of the trigger
    }
    return rows.length;
  };
  const counters = (c) => c.counters?.['+1/+1'] || 0;
  { // a creature returns from the graveyard: everyone grows
    const { t, celes, a } = setup(); const n0 = (t.game.pendingTriggers || []).length;
    const x = mk(t, 0, 'graveyard', CRE('Risen', 2, 2));
    moveCard(t.game, x.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
    check('one trigger', (t.game.pendingTriggers || []).length === n0 + 1, String((t.game.pendingTriggers || []).length));
    resolveAll(t);
    check('every creature I control (also Celes and the one that came back) has a +1/+1 counter', [celes, a, x].every(c => counters(c) === 1), JSON.stringify([celes, a, x].map(counters)));
  }
  { // a creature comes from the hand: nothing
    const { t, celes, a } = setup();
    const x = mk(t, 0, 'hand', CRE('Fresh', 2, 2));
    moveCard(t.game, x.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
    resolveAll(t);
    check('from the hand: no counters', [celes, a, x].every(c => counters(c) === 0));
  }
  { // two creatures enter together, only one from the graveyard: ONE trigger, counters once
    const { t, celes, a } = setup(); const n0 = (t.game.pendingTriggers || []).length;
    const h = mk(t, 0, 'hand', CRE('Fresh', 2, 2)), g = mk(t, 0, 'graveyard', CRE('Risen', 2, 2));
    moveCard(t.game, h.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
    moveCard(t.game, g.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
    check('a batch of two makes one trigger', (t.game.pendingTriggers || []).length === n0 + 1, String((t.game.pendingTriggers || []).length - n0));
    resolveAll(t);
    check('+1/+1 once on each creature', [celes, a, h, g].every(c => counters(c) === 1), JSON.stringify([celes, a, h, g].map(counters)));
  }
  { // Celes herself entering does not count ("other")
    const t = base(); const n0 = (t.game.pendingTriggers || []).length;
    const celes = mk(t, 0, 'graveyard', SC('Celes, Rune Knight', 'Legendary Creature — Human Wizard Knight', trigText, { p: 3, t: 3 }));
    moveCard(t.game, celes.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
    check('Celes entering from the graveyard does not trigger herself', (t.game.pendingTriggers || []).length === n0);
  }
  { // an opponent's creature does not count
    const { t, celes } = setup(); const n0 = (t.game.pendingTriggers || []).length;
    const x = mk(t, 1, 'graveyard', CRE('Their Risen', 2, 2));
    moveCard(t.game, x.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
    check('a creature entering under the opponent\'s control does not trigger it', (t.game.pendingTriggers || []).length === n0);
  }
}

section("Descendants' Fury: sacrifice one of the creatures that dealt damage, find one that shares a type");
{
  const trigText = 'Whenever one or more creatures you control deal combat damage to a player, you may sacrifice one of them. If you do, reveal cards from the top of your library until you reveal a creature card that shares a creature type with the sacrificed creature. Put that card onto the battlefield and the rest on the bottom of your library in a random order.';
  const effText = trigText.slice(trigText.indexOf(',') + 1).trim();
  const r = comp(effText, "Descendants' Fury");
  check('reads', r.supported && r.effects[0].kind === 'b151C-sac-reveal-share' && r.requirements[0].kind === 'b151C-batch-sacrifice', JSON.stringify(r));
  const mkT = () => {
    const t = base();
    const fury = mk(t, 0, 'battlefield', SC("Descendants' Fury", 'Enchantment', trigText));
    const elf = mk(t, 0, 'battlefield', SC('Elf Scout', 'Creature — Elf Scout', '', { p: 2, t: 2 })), goblin = mk(t, 0, 'battlefield', SC('Goblin Raider', 'Creature — Goblin Warrior', '', { p: 3, t: 3 }));
    return { t, fury, elf, goblin };
  };
  { // one trigger for two creatures that hit the same player
    const { t, elf, goblin } = mkT(); const n0 = (t.game.pendingTriggers || []).length;
    combat(t, [elf, goblin], 0, 1);
    const rows = (t.game.pendingTriggers || []).slice(n0);
    check('two creatures hitting one player: ONE trigger, remembering both creatures', rows.length === 1 && (rows[0].event.cardIds || []).length === 2 && rows[0].event.cardIds.includes(elf.instanceId) && rows[0].event.cardIds.includes(goblin.instanceId), JSON.stringify(rows.map(x => x.event)));
    check('the bindings list both creatures', triggerBindings(t.game, rows[0]).eventCardIds?.length === 2);
  }
  { // the choice offers the creatures that dealt damage and "none"
    const { t, elf, goblin } = mkT(); const n0 = (t.game.pendingTriggers || []).length;
    const bystander = mk(t, 0, 'battlefield', CRE('Bystander'));
    combat(t, [elf, goblin], 0, 1);
    const row = (t.game.pendingTriggers || [])[n0]; const b = triggerBindings(t.game, row);
    let asked = null;
    gatherB151C(t.game, { player: t.P(0) }, r.requirements[0], b, (k, fn) => { asked = fn(); return 'none'; }, 'k', 'T', {}, { cardOption: (g, c) => ({ id: c.instanceId, label: definitionFor(g, c).name }) });
    check('options: the two attackers and "none" (not the bystander)', asked.options.length === 3 && asked.options.some(o => o.id === 'none') && !asked.options.some(o => o.id === bystander.instanceId), JSON.stringify(asked.options.map(o => o.label)));
  }
  { // a single creature: its own trigger, the choice offers just it
    const { t, elf } = mkT(); const n0 = (t.game.pendingTriggers || []).length;
    combat(t, [elf], 0, 1);
    const row = (t.game.pendingTriggers || [])[n0]; const b = triggerBindings(t.game, row);
    let asked = null;
    gatherB151C(t.game, { player: t.P(0) }, r.requirements[0], b, (k, fn) => { asked = fn(); return elf.instanceId; }, 'k', 'T', {}, { cardOption: (g, c) => ({ id: c.instanceId, label: definitionFor(g, c).name }) });
    check('one creature: one trigger, the choice is that creature or none', (t.game.pendingTriggers || []).length === n0 + 1 && asked.options.length === 2 && asked.options[0].id === elf.instanceId, JSON.stringify(asked?.options));
  }
  { // sacrifice the Elf: find the Elf Warrior, the non-sharing cards go to the bottom
    const { t, elf } = mkT();
    const lib = t.P(0).deck.remainingLibrary;
    const land = mk(t, 0, 'library', SC('A Land', 'Basic Land — Forest')), gob = mk(t, 0, 'library', CRE('Wrong Type', 2, 2)), target = mk(t, 0, 'library', SC('Elf Warrior', 'Creature — Elf Warrior', '', { p: 2, t: 2 })), after = mk(t, 0, 'library', SC('Elf After', 'Creature — Elf', '', { p: 1, t: 1 }));
    for (const c of [after, target, gob, land]) { lib.splice(lib.indexOf(c), 1); lib.unshift(c); }
    const before = lib.length;
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: elf.instanceId, onEvent: e => queueTriggers(t.game, e) });
    check('the Elf is sacrificed', inZone(t, 0, 'graveyard', elf));
    check('the Elf Warrior (shares Elf) enters; the later Elf stays in the library', inZone(t, 0, 'battlefield', target) && lib.includes(after));
    check('the revealed land and the Bear go to the bottom, the rest keeps its place', lib.length === before - 1 && lib.slice(-2).includes(land) && lib.slice(-2).includes(gob) && lib[0] === after, lib.slice(0, 2).map(c => definitionFor(t.game, c).name).join());
  }
  { // none chosen: nothing happens
    const { t, elf } = mkT(); const lib = t.P(0).deck.remainingLibrary; const n = lib.length;
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: 'none', onEvent: e => queueTriggers(t.game, e) });
    check('no sacrifice, no reveal', inZone(t, 0, 'battlefield', elf) && lib.length === n);
  }
  { // nothing shares a type: the whole library is revealed and put back on the bottom, nothing enters
    const { t, goblin } = mkT(); const lib = t.P(0).deck.remainingLibrary; const n = lib.length; const bf0 = t.P(0).deck.battlefield.length;
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: goblin.instanceId, onEvent: e => queueTriggers(t.game, e) });
    check('sacrificed, nothing shares Goblin or Warrior: nothing enters, library intact', inZone(t, 0, 'graveyard', goblin) && t.P(0).deck.battlefield.length === bf0 - 1 && lib.length === n);
  }
  { // a creature with changeling is found for any sacrificed creature
    const { t, elf } = mkT(); const lib = t.P(0).deck.remainingLibrary;
    const cl = mk(t, 0, 'library', SC('Shapeshifter', 'Creature — Shapeshifter', 'Changeling', { p: 1, t: 1, keywords: ['Changeling'] })); lib.splice(lib.indexOf(cl), 1); lib.unshift(cl);
    applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: elf.instanceId, onEvent: e => queueTriggers(t.game, e) });
    check('a changeling shares every creature type', inZone(t, 0, 'battlefield', cl));
  }
}

section('Garnet, Princess of Alexandria: remove lore counters from Sagas, +1/+1 counters on Garnet');
{
  const txt = 'You may remove a lore counter from each of any number of Sagas you control. Put a +1/+1 counter on Garnet for each lore counter removed this way.';
  const r = comp(txt, 'Garnet, Princess of Alexandria');
  check('reads', r.supported && r.effects[0].kind === 'b151C-saga-lore-to-counters' && r.requirements[0].kind === 'b151C-choose-sagas', JSON.stringify(r));
  const t = base();
  const garnet = mk(t, 0, 'battlefield', SC('Garnet, Princess of Alexandria', 'Legendary Creature — Human Noble Cleric', 'Lifelink', { p: 2, t: 2 }));
  const s1 = mk(t, 0, 'battlefield', SC('Saga One', 'Enchantment — Saga', 'I — Draw a card.\nII — Draw a card.\nIII — Draw a card.')), s2 = mk(t, 0, 'battlefield', SC('Saga Two', 'Enchantment — Saga', 'I — Draw a card.\nII — Draw a card.')), s3 = mk(t, 1, 'battlefield', SC('Their Saga', 'Enchantment — Saga', 'I — Draw a card.\nII — Draw a card.'));
  s1.counters = { lore: 2 }; s2.counters = { lore: 1 }; s3.counters = { lore: 2 };
  let asked = null;
  const b = {};
  gatherB151C(t.game, { player: t.P(0) }, r.requirements[0], b, (k, fn) => { asked = fn(); return [s1.instanceId, s2.instanceId]; }, 'k', 'T', {}, { defOf: (g, c) => definitionFor(g, c), cardOption: (g, c, p, sub) => ({ id: c.instanceId, label: definitionFor(g, c).name, sub }) });
  check('the choice lists my Sagas with lore counters (not theirs)', asked.options.length === 2 && !asked.options.some(o => o.id === s3.instanceId) && asked.min === 0, JSON.stringify(asked.options.map(o => o.label)));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: garnet.instanceId, ...b, onEvent: e => queueTriggers(t.game, e) });
  check('one lore counter off each chosen Saga', s1.counters.lore === 1 && !s2.counters.lore && s3.counters.lore === 2, JSON.stringify([s1.counters, s2.counters, s3.counters]));
  check('Garnet gets one +1/+1 counter for each (2)', garnet.counters['+1/+1'] === 2, JSON.stringify(garnet.counters));
  const t2 = base(); const g2 = mk(t2, 0, 'battlefield', SC('Garnet, Princess of Alexandria', 'Legendary Creature — Human Noble Cleric', 'Lifelink', { p: 2, t: 2 })), sg = mk(t2, 0, 'battlefield', SC('Saga One', 'Enchantment — Saga', 'I — Draw a card.\nII — Draw a card.\nIII — Draw a card.'));
  sg.counters = { lore: 2 };
  applyEffects(t2.game, PID(t2, 0), r.effects, { sourceId: g2.instanceId, b151Csagas: [], onEvent: e => queueTriggers(t2.game, e) });
  check('choosing none: nothing changes', sg.counters.lore === 2 && !g2.counters?.['+1/+1']);
  let none = false;
  const b3 = {}; gatherB151C(t2.game, { player: t2.P(1) }, r.requirements[0], b3, () => { none = true; return []; }, 'k', 'T', {}, { defOf: (g, c) => definitionFor(g, c), cardOption: () => ({}) });
  check('with no Sagas of mine the player is not asked', !none && b3.b151Csagas.length === 0);
}

section('Walking Bulwark: a defender attacks with haste and deals damage equal to its toughness');
{
  const txt = "Until end of turn, target creature with defender gains haste, can attack as though it didn't have defender, and assigns combat damage equal to its toughness rather than its power. Activate only as a sorcery.";
  const r = comp(txt, 'Walking Bulwark');
  check('reads with one target "creature with defender"', r.supported && r.requirements.length === 1 && /with defender/.test(r.requirements[0].scope), JSON.stringify(r.requirements));
  const t = base();
  const wall = mk(t, 0, 'battlefield', SC('Stone Wall', 'Creature — Wall', 'Defender', { p: 0, t: 5, keywords: ['Defender'] }));
  wall.enteredTurn = t.game.turnNumber;   // summoning sick
  const d = () => definitionFor(t.game, wall);
  check('before: it has defender', cardHasKeyword(wall, d(), 'Defender', t.game));
  applyEffects(t.game, PID(t, 0), r.effects, { sourceId: null, [r.requirements[0].bind]: wall.instanceId, onEvent: e => queueTriggers(t.game, e) });
  check('after: no defender, haste', !cardHasKeyword(wall, d(), 'Defender', t.game) && cardHasKeyword(wall, d(), 'Haste', t.game));
  t.P(1).life = 40; combat(t, [wall], 0, 1);
  check('it deals 5 (its toughness) to the opponent', t.P(1).life === 35, String(t.P(1).life));
  const t2 = base(); const wall2 = mk(t2, 0, 'battlefield', SC('Stone Wall', 'Creature — Wall', 'Defender', { p: 0, t: 5, keywords: ['Defender'] }));
  t2.P(1).life = 40; combat(t2, [wall2], 0, 1);
  check('without it the 0-power wall deals nothing', t2.P(1).life === 40);
  check('a target without defender is not a legal choice (scope says so)', /defender/.test(r.requirements[0].scope));
}

done();
