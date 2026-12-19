// Phase 15 batch 151 (agent C): Winota, Xu-Ifit, Rydia, Dauntless Dismantler, Nightmare Shepherd, Angelic Skirmisher ...
// Each wording is played through the real engine, with a negative case where it matters.
//   node tests/node/b226.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, cardMatchesFilter, locateCardInGame, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers, parseTriggeredAbilities } from '../../src/engine/triggers.js';
import { effectivePower } from '../../src/engine/combat.js';
import { triggerBindings } from '../../src/game/ops.js';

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

done();
