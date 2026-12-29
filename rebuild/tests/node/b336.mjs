// Card rules batch 77 (agent B): each new wording played through the real game (effects-b187B.js).
//   node tests/node/b336.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(336);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor, protectionsOf } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b187B-def-${++uid}`;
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
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p: String(p), t: String(tough), ...x }));
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const named = (t, i, n) => bf(t, i).filter(c => definitionFor(t.game, c)?.name === n);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const top = (t, i, cards) => { const l = lib(t, i); return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; }).reverse(); };
const BEAR = (n = 'Cub', x = {}) => SC(n, 'Creature — Bear', '', { p: '2', t: '2', ...x });
let asked = [];
/** Resolve everything on the stack and waiting triggers, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  asked = [];
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { asked.push(d); const v = pick(d); t.answer(v !== undefined ? v : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), bottom: [] } : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' });
  }
}
const fire = (t, event, pick) => { queueTriggers(t.game, event); settle(t, pick); };
const die = (t, c, pick) => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); settle(t, pick); };
const activate = (t, c, match, pick) => {
  const row = abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
  if (!row) return { ok: false, error: 'no ability' };
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0));
  if (r.ok) settle(t, pick);
  return r;
};
const main = t => { t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main'; };

const def = (t, c) => definitionFor(t.game, c)?.name;
const pid = (t, i) => t.P(i).playerId;
const inLib = (t, i, c) => has(lib(t, i), c);
const card = (name, type, text = '', x = {}) => SC(name, type, text, x);
const LAND = () => card('Test Isle', 'Land');
const perm = (t, i, name, type, text, x = {}) => mk(t, i, 'battlefield', card(name, type, text, x));
const enter = (t, c, pick) => fire(t, { type: 'enters-battlefield', sourceId: c.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature', definitionId: c.definitionId }, pick);
const mana = (t, i = 0) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: pid(t, i), color: c, delta: 30, amount: 30 }); };
const life = (t, i = 0) => t.P(i).life;
/** Cast a card from P0's hand through the real game. */
const cast = (t, s, pick) => {
  const c = mk(t, 0, 'hand', { ...s, mana_cost: s.mana_cost || '{1}' }); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick);
  if (!r.ok) console.log('cast: ' + r.error);
  return { c, r };
};
/** The audit's view: spells are read as cast (castText); the statics of instants, sorceries and level bands are not gaps. */
const supported = s => {
  const d = scryfallToDefinition(s), spell = /Instant|Sorcery/.test(d.typeLine);
  return analyzeDefinitionSupport(spell ? { ...d, oracleText: castText(d.oracleText) } : d).unsupported.filter(x => !(x.startsWith('Static:') && (spell || /^Static: (?:LEVEL|Level up|\d)/.test(x))));
};
const opt = (d, id) => d.options?.find(o => o.id === id)?.id;

const ids = d => (d.options || []).map(o => o.id);
const clear = t => { t.game.stack = []; };
const bfHas = (t, i, c) => has(bf(t, i), c);

section('Alpha Brawl');
{
  const S = card('Alpha Brawl', 'Sorcery', 'Target creature an opponent controls deals damage equal to its power to each other creature that player controls, then each of those creatures deals damage equal to its power to that creature.');
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const big = creature(t, 1, 'Big', 3, 6), a = creature(t, 1, 'A', 2, 2), b = creature(t, 1, 'B', 2, 3), mine = creature(t, 0, 'Mine', 2, 2);
  cast(t, S, d => opt(d, big.instanceId));
  check('both others die, and both still dealt their damage back (2+2)', !bfHas(t, 1, a) && !bfHas(t, 1, b) && bfHas(t, 1, big) && big.damageMarked === 4, `${bfHas(t, 1, a)} ${bfHas(t, 1, b)} ${big.damageMarked}`);
  check('my own creature is untouched', bfHas(t, 0, mine) && !mine.damageMarked);
  const t2 = base(); main(t2);
  const x = creature(t2, 1, 'X', 5, 2), y = creature(t2, 1, 'Y', 2, 2);
  cast(t2, S, d => opt(d, x.instanceId));
  check('the chosen creature dies to the return damage but still dealt its own', !bfHas(t2, 1, x) && !bfHas(t2, 1, y));
}

section('Divine Gambit');
{
  const S = card('Divine Gambit', 'Sorcery', 'Exile target artifact, creature, or enchantment an opponent controls. That player may put a permanent card from their hand onto the battlefield.');
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const v = creature(t, 1, 'Victim'), p = mk(t, 1, 'hand', BEAR('Back')), spell = mk(t, 1, 'hand', card('Zap', 'Instant'));
  cast(t, S, d => opt(d, v.instanceId) || opt(d, p.instanceId));
  const q = asked.find(d => ids(d).includes(p.instanceId));
  check('the exiled permanent’s controller is asked; only permanent cards are offered', q?.playerId === pid(t, 1) && !ids(q).includes(spell.instanceId), JSON.stringify(q && [q.playerId, ids(q)]));
  check('exiled, and the chosen card enters for them', !bfHas(t, 1, v) && bfHas(t, 1, p));
  const t2 = base(); main(t2);
  const v2 = creature(t2, 1, 'Victim'), p2 = mk(t2, 1, 'hand', BEAR('Stay'));
  cast(t2, S, d => d.allowNone ? null : opt(d, v2.instanceId));
  check('they may decline', !bfHas(t2, 1, v2) && has(t2.P(1).deck.hand, p2));
}

section('Riddle of Lightning');
{
  const S = card('Riddle of Lightning', 'Instant', "Choose any target. Scry 3, then reveal the top card of your library. Riddle of Lightning deals damage equal to that card's mana value to that permanent or player.");
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  top(t, 0, [card('Five', 'Sorcery', '', { cost: '{4}{R}' }), card('Land', 'Land')]);
  t.game.cardDefinitions[lib(t)[0].definitionId].manaValue = 5; t.game.cardDefinitions[lib(t)[0].definitionId].cmc = 5;
  const l = life(t, 1);
  cast(t, S, d => d.kind === 'arrange' ? undefined : opt(d, pid(t, 1)));
  const sc = asked.find(d => d.kind === 'arrange');
  check('scry 3 is asked', !!sc, JSON.stringify(asked.map(d => d.kind)));
  check('damage equals the revealed card’s mana value', life(t, 1) === l - 5, `${l} ${life(t, 1)}`);
}

section('Macabre Mockery and Agadeem Occultist');
{
  const S = card('Macabre Mockery', 'Instant', "Put target creature card from an opponent's graveyard onto the battlefield under your control. It gets +2/+0 and gains haste until end of turn. Sacrifice it at the beginning of the next end step.");
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const c = mk(t, 1, 'graveyard', BEAR('Theirs')), own = mk(t, 0, 'graveyard', BEAR('Own'));
  cast(t, S, d => opt(d, c.instanceId));
  const q = asked.find(d => ids(d).includes(c.instanceId));
  check('only an opponent’s graveyard is offered', !q || !ids(q).includes(own.instanceId));
  const on = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('it is mine, 4/2 with haste', on && effectivePower(on, definitionFor(t.game, on), t.game) === 4 && cardHasKeyword(on, definitionFor(t.game, on), 'haste', t.game));
  fire(t, { type: 'end-step', playerId: pid(t, 0) });
  check('sacrificed at the end step, to its owner’s graveyard', !bfHas(t, 0, c) && has(gy(t, 1), c));

  const O = card('Agadeem Occultist', 'Creature — Human Shaman Ally', "{T}: Put target creature card from an opponent's graveyard onto the battlefield under your control if its mana value is less than or equal to the number of Allies you control.", { p: '0', t: '2' });
  check('Occultist supported', !supported(O).length, supported(O).join());
  const u = base(); main(u);
  const o = mk(u, 0, 'battlefield', O);
  const cheap = mk(u, 1, 'graveyard', BEAR('One')), dear = mk(u, 1, 'graveyard', BEAR('Three'));
  u.game.cardDefinitions[cheap.definitionId].manaValue = u.game.cardDefinitions[cheap.definitionId].cmc = 1;
  u.game.cardDefinitions[dear.definitionId].manaValue = u.game.cardDefinitions[dear.definitionId].cmc = 3;
  activate(u, o, /Put target creature card/, d => opt(d, dear.instanceId));
  check('mana value 3 with one Ally: stays', has(gy(u, 1), dear) && o.tapped, `${o.tapped}`);
  o.tapped = false;
  activate(u, o, /Put target creature card/, d => opt(d, cheap.instanceId));
  check('mana value 1 with one Ally: comes over', bfHas(u, 0, cheap));
}

section('Goblin Festival');
{
  const G = card('Goblin Festival', 'Enchantment', '{2}: This enchantment deals 1 damage to any target. Flip a coin. If you lose the flip, choose one of your opponents. That player gains control of this enchantment.');
  check('supported', !supported(G).length, supported(G).join());
  let kept = 0, lost = 0, bad = 0;
  for (let i = 0; i < 14 && !(kept && lost); i++) {
    const t = base(); main(t); mana(t);
    const g = mk(t, 0, 'battlefield', G), l = life(t, 1);
    for (let j = 0; j < i; j++) Math.random();
    const r = activate(t, g, /deals 1 damage/, d => opt(d, pid(t, 1)));
    if (!r.ok || life(t, 1) !== l - 1) bad++;
    if (bfHas(t, 0, g)) kept++; else if (bfHas(t, 1, g)) lost++; else bad++;
  }
  check('1 damage each time; kept on a win, the chosen opponent takes it on a loss', kept && lost && !bad, `${kept} ${lost} ${bad}`);
}

section('Mistford River Turtle and Ulrich’s Kindred (targets)');
{
  const T = card('Mistford River Turtle', 'Creature — Turtle', "Whenever this creature attacks, another target attacking non-Human creature can't be blocked this turn.", { p: '1', t: '5' });
  check('supported', !supported(T).length, supported(T).join());
  const t = base(); main(t);
  const turtle = mk(t, 0, 'battlefield', T), human = creature(t, 0, 'Man', 2, 2, 'Creature — Human'), elf = creature(t, 0, 'Elf', 2, 2, 'Creature — Elf'), idle = creature(t, 0, 'Idle', 2, 2, 'Creature — Elf');
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [turtle, human, elf].map(c => ({ playerId: pid(t, 0), instanceId: c.instanceId, defenderId: pid(t, 1), targetId: null })), blocks: {} };
  const r = compileEffectText("Another target attacking non-Human creature can't be blocked this turn.", { sourceName: 'Mistford River Turtle' });
  const offered = candidatesFor(t.game, r.requirements[0], t.P(0), turtle).map(o => o.id);
  check('offers only the attacking non-Human other than itself', offered.includes(elf.instanceId) && !offered.includes(human.instanceId) && !offered.includes(idle.instanceId), JSON.stringify(offered));
  fire(t, { type: 'attacks', sourceId: turtle.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1), definitionId: turtle.definitionId }, d => opt(d, elf.instanceId));
  check('the Elf cannot be blocked', (elf.temporaryEffects || []).some(e => /cant-be-blocked/.test(JSON.stringify(e))), JSON.stringify(elf.temporaryEffects));

  const U = card("Ulrich's Kindred", 'Creature — Wolf', '{3}{G}: Target attacking Wolf or Werewolf gains indestructible until end of turn.', { p: '3', t: '2' });
  check('Kindred supported', !supported(U).length, supported(U).join());
  const u = base(); main(u); mana(u);
  const k = mk(u, 0, 'battlefield', U), wolf = creature(u, 0, 'Pup', 2, 2, 'Creature — Wolf'), were = creature(u, 0, 'Were', 2, 2, 'Creature — Human Werewolf'), bear = creature(u, 0, 'Bear', 2, 2);
  u.game.phase = 'declare-attackers';
  u.game.combatState = { attackers: [wolf, were, bear].map(c => ({ playerId: pid(u, 0), instanceId: c.instanceId, defenderId: pid(u, 1), targetId: null })), blocks: {} };
  u.game.flow.priority = { holderId: pid(u, 0), passed: [] };
  let seen = null;
  const res = activate(u, k, /attacking Wolf/, d => { seen = seen || ids(d); return opt(d, were.instanceId); });
  check('attacking Wolves and Werewolves only', res.ok && seen?.includes(wolf.instanceId) && seen.includes(were.instanceId) && !seen.includes(bear.instanceId) && !seen.includes(k.instanceId), `${res.error || ''} ${JSON.stringify(seen)}`);
  check('it gains indestructible', cardHasKeyword(were, definitionFor(u.game, were), 'indestructible', u.game));
}

section('Nemesis Phoenix');
{
  const N = card('Nemesis Phoenix', 'Creature — Phoenix', "Flying\n{2}{R}: Return this card from your graveyard to the battlefield tapped and attacking. Activate only during the declare attackers step and only if you're attacking two or more opponents.", { p: '3', t: '2', keywords: ['Flying'] });
  check('supported', !supported(N).length, supported(N).join());
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false; main(t); mana(t);
  const n = mk(t, 0, 'graveyard', N), a = creature(t, 0, 'A'), b = creature(t, 0, 'B');
  const attack = (...defs) => { t.game.combatState = { attackers: defs.map((d, i) => ({ playerId: pid(t, 0), instanceId: [a, b][i].instanceId, defenderId: pid(t, d), targetId: null })), blocks: {} }; t.game.phase = 'declare-attackers'; t.game.flow.priority = { holderId: pid(t, 0), passed: [] }; };
  attack(1, 1);
  check('one opponent attacked: refused', !activate(t, n, /tapped and attacking/).ok && has(gy(t), n));
  attack(1, 2); t.game.phase = 'declare-blockers';
  check('outside the declare attackers step: refused', !activate(t, n, /tapped and attacking/).ok && has(gy(t), n));
  attack(1, 2);
  const r = activate(t, n, /tapped and attacking/, d => opt(d, pid(t, 1)));
  const on = bf(t, 0).find(x => x.instanceId === n.instanceId);
  check('two opponents attacked: back, tapped and attacking', r.ok && on?.tapped && t.game.combatState.attackers.some(x => x.instanceId === n.instanceId), `${r.error || ''} ${!!on}`);
}

section('Powerful Broker');
{
  const B = card('Powerful Broker', 'Creature — Human Villain', '{T}: For each kind of counter on target permanent or player, give that permanent or player another counter of that kind. Activate only as a sorcery.', { p: '2', t: '2' });
  check('supported', !supported(B).length, supported(B).join());
  const t = base(); main(t);
  const br = mk(t, 0, 'battlefield', B), v = creature(t, 0, 'Host'); v.counters = { '+1/+1': 2, stun: 1 };
  t.game.phase = 'declare-blockers'; t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  check('only as a sorcery', !activate(t, br, /kind of counter/).ok && !br.tapped);
  main(t); t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const now = c => bf(t, 0).find(x => x.instanceId === c.instanceId);   // a refused action rolls the game back to a copy
  activate(t, now(br), /kind of counter/, d => opt(d, v.instanceId));
  check('one more of each kind, and it tapped', now(v).counters['+1/+1'] === 3 && now(v).counters.stun === 2 && now(br).tapped, JSON.stringify(now(v).counters));
}

section('Visionary’s Dance');
{
  const V = card("Visionary's Dance", 'Sorcery', "Create two 3/3 blue and red Elemental creature tokens with flying.\n{2}, Discard this card: Look at the top two cards of your library. Put one of them into your hand and the other into your graveyard.");
  check('supported', !supported(V).length, supported(V).join());
  const t = base(); main(t);
  cast(t, V);
  check('cast: two flying Elementals, no look', named(t, 0, 'Elemental').length === 2);
  const u = base(); main(u); mana(u);
  const h = mk(u, 0, 'hand', V), [x, y] = top(u, 0, [BEAR('X'), BEAR('Y')]);
  u.game.flow.priority = { holderId: pid(u, 0), passed: [] };
  const r = activate(u, h, /Look at the top two/, d => d.options?.some(o => o.id === y.instanceId) ? [y.instanceId] : undefined);
    check('from the hand: discarded, one card to hand and one to the graveyard', r.ok && has(gy(u), h) && has(u.P(0).deck.hand, y) && has(gy(u), x) && hand(u) === 1 && !named(u, 0, 'Elemental').length, `${r.error || ''} hand ${hand(u)} gy ${gy(u).length}`);
}

section('Airlift Chaplain');
{
  const C = card('Airlift Chaplain', 'Creature — Human Cleric', "Flying\nWhen this creature enters, mill three cards. You may put a Plains card or a creature card with mana value 3 or less from among the cards milled this way into your hand. If you don't, put a +1/+1 counter on this creature. (To mill a card, put the top card of your library into your graveyard.)", { p: '1', t: '2', keywords: ['Flying'] });
  check('supported', !supported(C).length, supported(C).join());
  for (const take of [true, false]) {
    const t = base(); main(t);
    const c = mk(t, 0, 'battlefield', C);
    const [pl, sp, big] = top(t, 0, [card('Plains', 'Basic Land — Plains'), card('Zap', 'Instant'), BEAR('Huge')]);
    t.game.cardDefinitions[big.definitionId].manaValue = t.game.cardDefinitions[big.definitionId].cmc = 6;
    enter(t, c, d => take ? opt(d, pl.instanceId) : null);
    const q = asked.find(d => ids(d).includes(pl.instanceId));
    check('only the Plains is offered', q && !ids(q).includes(sp.instanceId) && !ids(q).includes(big.instanceId));
    if (take) check('taken: in hand, no counter', hand(t) === 1 && gy(t).length === 2 && !c.counters?.['+1/+1']);
    else check('declined: counter', hand(t) === 0 && gy(t).length === 3 && c.counters?.['+1/+1'] === 1, JSON.stringify(c.counters));
  }
}

section('Permeating Mass');
{
  const P = card('Permeating Mass', 'Creature — Spirit', 'Whenever this creature deals combat damage to a creature, that creature becomes a copy of this creature.', { p: '1', t: '3' });
  check('supported', !supported(P).length, supported(P).join());
  const t = base(); main(t);
  const m = mk(t, 0, 'battlefield', P), v = creature(t, 1, 'Victim', 4, 4);
  fire(t, { type: 'combat-damage-creature', sourceId: m.instanceId, targetId: v.instanceId, amount: 1, controllerId: pid(t, 0), definitionId: m.definitionId, combat: true });
  check('the damaged creature becomes a Permeating Mass, for good', def(t, v) === 'Permeating Mass' && !v.copyUntilTurn && def(t, m) === 'Permeating Mass', def(t, v));
  const u = base(); main(u);
  const m2 = mk(u, 0, 'battlefield', P), v2 = creature(u, 1, 'Victim', 4, 4);
  queueTriggers(u.game, { type: 'combat-damage-creature', sourceId: m2.instanceId, targetId: v2.instanceId, amount: 1, controllerId: pid(u, 0), definitionId: m2.definitionId, combat: true });
  moveCard(u.game, m2.instanceId, 'graveyard'); settle(u);
  check('the Mass died in the same combat: still copied (last known)', def(u, v2) === 'Permeating Mass', def(u, v2));
}

section('Spined Sliver');
{
  const S = card('Spined Sliver', 'Creature — Sliver', 'Whenever a Sliver becomes blocked, that Sliver gets +1/+1 until end of turn for each creature blocking it.', { p: '2', t: '2' });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const s = mk(t, 0, 'battlefield', S), other = creature(t, 0, 'Sliv', 1, 1, 'Creature — Sliver');
  const b1 = creature(t, 1, 'B1'), b2 = creature(t, 1, 'B2');
  t.game.combatState = { attackers: [{ playerId: pid(t, 0), instanceId: other.instanceId, defenderId: pid(t, 1), targetId: null }], blocks: { [pid(t, 1)]: { assignments: [b1, b2].map(b => ({ blockerId: b.instanceId, attackerId: other.instanceId })) } } };
  fire(t, { type: 'blocks', sourceId: b1.instanceId, attackerId: other.instanceId, controllerId: pid(t, 1), definitionId: b1.definitionId });
  const p = c => effectivePower(c, definitionFor(t.game, c), t.game);
  check('the blocked Sliver gets +2/+2, the source does not', p(other) === 3 && p(s) === 2, `${p(other)} ${p(s)}`);
}

section('Thoughts of Ruin');
{
  const S = card('Thoughts of Ruin', 'Sorcery', 'Each player sacrifices a land of their choice for each card in your hand.');
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const mine = [1, 2, 3].map(() => perm(t, 0, 'Isle', 'Land')), theirs = [1].map(() => perm(t, 1, 'Isle', 'Land'));
  mk(t, 0, 'hand', BEAR('h1')); mk(t, 0, 'hand', BEAR('h2'));
  cast(t, S, d => d.options.slice(-d.max).map(o => o.id));
  check('two cards in hand: I lose the two lands I chose, they lose their one', bfHas(t, 0, mine[0]) && !bfHas(t, 0, mine[1]) && !bfHas(t, 0, mine[2]) && !bfHas(t, 1, theirs[0]));
}

section('Kayla’s Reconstruction');
{
  const S = card("Kayla's Reconstruction", 'Sorcery', 'Look at the top seven cards of your library. Put up to X artifact and/or creature cards with mana value 3 or less from among them onto the battlefield. Put the rest on the bottom of your library in a random order.', { cost: '{X}{W}{W}{W}' });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const cards = top(t, 0, [BEAR('a'), card('Rock', 'Artifact'), BEAR('b'), card('Zap', 'Instant'), BEAR('huge')]);
  t.game.cardDefinitions[cards[4].definitionId].manaValue = t.game.cardDefinitions[cards[4].definitionId].cmc = 7;
  const n = lib(t).length;
  cast(t, S, d => d.kind === 'number' ? 2 : d.options.slice(0, d.max).map(o => o.id));
  const q = asked.find(d => d.kind === 'choose-many');
  check('X = 2: up to two, no instant and nothing over 3', q?.max === 2 && !ids(q).includes(cards[3].instanceId) && !ids(q).includes(cards[4].instanceId), JSON.stringify(q && [q.max, ids(q).length]));
  check('two enter; the other five go to the bottom', bfHas(t, 0, cards[0]) && bfHas(t, 0, cards[1]) && lib(t).length === n - 3 && lib(t).slice(-5).some(c => c.instanceId === cards[2].instanceId), `${n} ${lib(t).length}`);
}

section('Hawkeye');
{
  const H = card('Hawkeye, Avenging Archer', 'Legendary Creature — Human Archer Hero', 'Reach\nWhenever a creature an opponent controls dies, if Hawkeye dealt damage to it this turn, draw a card.\n{T}: Hawkeye deals 1 damage to any target.', { p: '2', t: '4', keywords: ['Reach'] });
  check('supported', !supported(H).length, supported(H).join());
  const t = base(); main(t);
  const h = mk(t, 0, 'battlefield', H), v = creature(t, 1, 'Weak', 1, 1), w = creature(t, 1, 'Other', 1, 1);
  const n = hand(t);
  die(t, w);
  check('a creature it did not damage: no card', hand(t) === n);
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  activate(t, h, /deals 1 damage/, d => opt(d, v.instanceId));
  check('it shot the creature, it died: draw', !bfHas(t, 1, v) && hand(t) === n + 1, `${bfHas(t, 1, v)} ${hand(t)} ${n}`);
}

section('Confront the Past');
{
  const S = card('Confront the Past', 'Sorcery — Lesson', 'Choose one —\n• Return target planeswalker card with mana value X or less from your graveyard to the battlefield.\n• Remove twice X loyalty counters from target planeswalker an opponent controls.', { cost: '{X}{B}' });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const w = perm(t, 1, 'Walker', 'Legendary Planeswalker — Test', ''); w.counters = { loyalty: 7 };
  const mode = d => d.options?.find(o => /loyalty counters/.test(o.label || ''));
  cast(t, S, d => d.kind === 'number' ? 2 : mode(d) ? (d.kind === 'choose-many' ? [mode(d).id] : mode(d).id) : opt(d, w.instanceId));
  check('X = 2 removes 4 loyalty', w.counters.loyalty === 3, `${w.counters.loyalty} ${JSON.stringify(asked.map(d => [d.kind, d.prompt]))}`);
}

section('Rogues’ Gallery');
{
  const S = card("Rogues' Gallery", 'Sorcery', 'For each color, return up to one target creature card of that color from your graveyard to your hand.');
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const w = mk(t, 0, 'graveyard', BEAR('W', { colors: ['W'] })), w2 = mk(t, 0, 'graveyard', BEAR('W2', { colors: ['W'] })), g = mk(t, 0, 'graveyard', BEAR('G', { colors: ['G'] })), none = mk(t, 0, 'graveyard', BEAR('Colorless'));
  cast(t, S);
  const mine = t.P(0).deck.hand;
  check('one white and one green, nothing colorless', [w, w2].filter(c => has(mine, c)).length === 1 && has(mine, g) && !has(mine, none), mine.map(c => def(t, c)).join());
  const u = base(); main(u);
  const gold = mk(u, 0, 'graveyard', BEAR('Gold', { colors: ['W', 'U'] }));
  cast(u, S);
  check('a two-colour card chosen twice just returns once', has(u.P(0).deck.hand, gold) && hand(u) === 1);
}

section('Treacherous Urge');
{
  const S = card('Treacherous Urge', 'Instant', 'Target opponent reveals their hand. You may put a creature card from it onto the battlefield under your control. That creature gains haste. Sacrifice it at the beginning of the next end step.');
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const c = mk(t, 1, 'hand', BEAR('Theirs')), z = mk(t, 1, 'hand', card('Zap', 'Instant'));
  cast(t, S, d => opt(d, pid(t, 1)) || opt(d, c.instanceId));
  const q = asked.find(d => ids(d).includes(c.instanceId));
  check('I choose, creature cards only', q?.playerId === pid(t, 0) && !ids(q).includes(z.instanceId));
  const on = bf(t, 0).find(x => x.instanceId === c.instanceId);
  check('under my control with haste', !!on && cardHasKeyword(on, definitionFor(t.game, on), 'haste', t.game));
  fire(t, { type: 'end-step', playerId: pid(t, 0) });
  check('sacrificed at the end step', !bfHas(t, 0, c) && has(gy(t, 1), c));
}

section('Bathe in Light');
{
  const S = card('Bathe in Light', 'Instant', 'Radiance — Choose a color. Target creature and each other creature that shares a color with it gain protection from the chosen color until end of turn.');
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const a = creature(t, 0, 'A', 2, 2, undefined, { colors: ['G'] }), b = creature(t, 1, 'B', 2, 2, undefined, { colors: ['G', 'W'] }), c = creature(t, 1, 'C', 2, 2, undefined, { colors: ['U'] });
  cast(t, S, d => d.options.find(o => o.id === 'R')?.id || opt(d, a.instanceId));
  const prot = x => [...protectionsOf(t.game, x)].join('');
  check('protection from red for the target and each creature sharing a colour', prot(a) === 'R' && prot(b) === 'R' && prot(c) === '', `${prot(a)}/${prot(b)}/${prot(c)} ${JSON.stringify(asked.map(d => d.kind))}`);
}

section('M’Baku');
{
  const M = card("M'Baku, Jabari Chieftain", 'Legendary Creature — Human Noble Warrior', 'At the beginning of your end step, if there is no monarch, target opponent becomes the monarch.\nWhenever a creature attacks one of your opponents, if that player is the monarch, that creature gets +1/+1 and gains trample until end of turn.', { p: '3', t: '3' });
  check('supported', !supported(M).length, supported(M).join());
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false; main(t);
  mk(t, 0, 'battlefield', M);
  const monarchs = () => t.game.players.filter(p => (p.statuses || []).includes('Monarch')).map(p => p.playerId).join();
  fire(t, { type: 'end-step', playerId: pid(t, 0) }, d => opt(d, pid(t, 1)));
  check('no monarch: the chosen opponent gets the crown', monarchs() === pid(t, 1), monarchs());
  fire(t, { type: 'end-step', playerId: pid(t, 0) }, d => opt(d, pid(t, 2)));
  check('there is one: unchanged', monarchs() === pid(t, 1), monarchs());
  const a = creature(t, 0, 'A'), b = creature(t, 0, 'B');
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [[a, 1], [b, 2]].map(([c, d]) => ({ playerId: pid(t, 0), instanceId: c.instanceId, defenderId: pid(t, d), targetId: null })), blocks: {} };
  for (const [c, d] of [[a, 1], [b, 2]]) fire(t, { type: 'attacks', sourceId: c.instanceId, controllerId: pid(t, 0), defenderId: pid(t, d), definitionId: c.definitionId });
  const p = c => effectivePower(c, definitionFor(t.game, c), t.game);
  check('only the creature attacking the monarch gets +1/+1 and trample', p(a) === 3 && p(b) === 2 && cardHasKeyword(a, definitionFor(t.game, a), 'trample', t.game), `${p(a)} ${p(b)}`);
}

section('Obscura and Riveteers Confluence');
{
  const O = card('Obscura Confluence', 'Instant', 'Choose three. You may choose the same mode more than once.\n• Until end of turn, target creature loses all abilities and has base power and toughness 1/1.\n• Target creature connives. (Draw a card, then discard a card. If you discarded a nonland card, put a +1/+1 counter on that creature.)\n• Target player returns a creature card from their graveyard to their hand.');
  const R = card('Riveteers Confluence', 'Sorcery', "Choose three. You may choose the same mode more than once.\n• You draw a card and you lose 1 life.\n• Riveteers Confluence deals 1 damage to each creature and planeswalker you don't control.\n• You may put a land card from your hand or graveyard onto the battlefield tapped.");
  check('supported', !supported(O).length && !supported(R).length, [...supported(O), ...supported(R)].join());
  const t = base(); main(t);
  const x = mk(t, 1, 'graveyard', BEAR('X')), y = mk(t, 1, 'graveyard', BEAR('Y'));
  cast(t, O, d => {
    if (d.kind === 'choose-many') { const o = d.options.find(o => /returns a creature/.test(o.label || '')); if (o) return [o.id, o.id, o.id]; }
    const m = d.options?.find(o => /returns a creature/.test(o.label || ''));
    return m ? m.id : opt(d, pid(t, 1)) || (d.options || [])[0]?.id;
  });
  const q = asked.find(d => ids(d).includes(x.instanceId));
  check('the target player picks their own creature card', q?.playerId === pid(t, 1), JSON.stringify(asked.map(d => [d.kind, d.prompt])));
  const r = compileEffectText('You may put a land card from your hand or graveyard onto the battlefield tapped.', { sourceName: 'Riveteers Confluence' });
  const u = base(); main(u);
  const l = mk(u, 0, 'graveyard', card('Isle', 'Land'));
  u.game.cardDefinitions.riv = { ...scryfallToDefinition(card('Riveteers Test', 'Sorcery', 'You may put a land card from your hand or graveyard onto the battlefield tapped.')), definitionId: 'riv' };
  cast(u, card('Riveteers Test', 'Sorcery', 'You may put a land card from your hand or graveyard onto the battlefield tapped.'), d => opt(d, l.instanceId));
  check('a land from the graveyard enters tapped', r.supported && bfHas(u, 0, l) && l.tapped === true || bf(u, 0).find(c => c.instanceId === l.instanceId)?.tapped === true);
}

section('Borborygmos and Fblthp');
{
  const B = card('Borborygmos and Fblthp', 'Legendary Creature — Cyclops Homunculus', "Whenever Borborygmos and Fblthp enters or attacks, draw a card, then you may discard any number of land cards. When you discard one or more cards this way, Borborygmos and Fblthp deals twice that much damage to target creature.\n{1}{U}: Put Borborygmos and Fblthp into its owner's library third from the top.", { p: '6', t: '5' });
  check('supported', !supported(B).length, supported(B).join());
  const t = base(); main(t);
  const b = mk(t, 0, 'battlefield', B), v = creature(t, 1, 'Wall', 0, 9), h = mk(t, 0, 'hand', card('Isle', 'Land'));
  const [drawn] = top(t, 0, [card('Peak', 'Land')]);
  enter(t, b, d => d.kind === 'choose-many' ? d.options.map(o => o.id) : opt(d, v.instanceId));
  check('drew, discarded both lands (the drawn one too), 4 damage', has(gy(t), h) && has(gy(t), drawn) && v.damageMarked === 4, `${gy(t).length} ${v.damageMarked} ${JSON.stringify(asked.map(d => d.prompt))}`);
  const u = base(); main(u);
  const b2 = mk(u, 0, 'battlefield', B), v2 = creature(u, 1, 'Wall', 0, 9); mk(u, 0, 'hand', card('Isle', 'Land'));
  enter(u, b2, d => d.kind === 'choose-many' ? [] : opt(d, v2.instanceId));
  check('no discard: no damage', !v2.damageMarked && hand(u) === 2);
  mana(u); u.game.flow.priority = { holderId: pid(u, 0), passed: [] };
  activate(u, b2, /third from the top/);
  check('third from the top', lib(u)[2]?.instanceId === b2.instanceId, `${lib(u).findIndex(c => c.instanceId === b2.instanceId)}`);
}

done();
