// Card rules batch 74 (agent A): each new wording played through the real game (effects-b185A.js).
//   node tests/node/b329.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(329);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { noteTurnStartB185A } from '../../src/engine/effects-b185A.js';
import { castOptions } from '../../src/game/casting.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b329-def-${++uid}`;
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
    if (d) { asked.push(d); const v = pick(d); t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options?.[0]?.id ?? (/scry/i.test(d.title || '') ? { top: (d.cards || d.options || []).map(c => c.id), other: [] } : undefined)); continue; }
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
const spell = (t, name, type, text, pick, cost = '{0}') => {
  const c = mk(t, 0, 'hand', SC(name, type, text, { cost }));
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick);
  return { c, r };
};
const main = t => { t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main'; };


const me = t => t.P(0).playerId, opp = t => t.P(1).playerId;
const defOfCard = (t, c) => definitionFor(t.game, c);
const act = (t, text, name, bindings = {}) => { const r = compileEffectText(text, { sourceName: name }); applyEffects(t.game, me(t), r.effects, bindings); return r; };

section('Hinder: the countered card goes to the top or the bottom');
for (const where of ['top', 'bottom']) {
  const t = base(); main(t);
  // another player's creature spell waits on the stack
  const bear = mk(t, 1, 'hand', SC('Slow Bear', 'Creature — Bear', '', { cost: '{0}', p: '2', t: '2' }));
  const hinder = mk(t, 0, 'hand', SC('Hinder', 'Instant', "Counter target spell. If that spell is countered this way, put that card on your choice of the top or bottom of its owner's library instead of into that player's graveyard.", { cost: '{0}' }));
    t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(bear), 1); bear.zone = 'stack';
  t.game.stack = [{ id: 'stack-b329', kind: 'spell', controllerId: opp(t), card: bear, label: 'Slow Bear', targets: [] }];
  t.game.flow.priority = { holderId: me(t), passed: [opp(t)] };
  const r = t.ctl.dispatch({ type: 'play', instanceId: hinder.instanceId }, t.as(0));
  settle(t, d => d.options?.some(o => o.id === 'bottom') ? where : undefined);
  const l = lib(t, 1);
  check(`Hinder to the ${where}`, r.ok && !has(bf(t, 1), bear) && !has(gy(t, 1), bear) && (where === 'top' ? l[0] : l[l.length - 1])?.instanceId === bear.instanceId, `${r.ok} ${r.error} ${asked.map(d => d.kind)}`);
}

section('Rout / Harbinger of the Tides: pay more to cast as though it had flash');
{
  const TEXT = "You may cast this spell as though it had flash if you pay {2} more to cast it. (You may cast it any time you could cast an instant.)\nDestroy all creatures. They can't be regenerated.";
  const t = base(); main(t);
  t.game.activePlayerId = opp(t); t.game.phase = 'declare-attackers';
  const rout = mk(t, 0, 'hand', SC('Rout', 'Sorcery', TEXT, { cost: '{0}' }));
  for (let i = 0; i < 3; i++) mk(t, 0, 'battlefield', SC('Wastes', 'Basic Land — Wastes', '{T}: Add {C}.'));
  const o = castOptions(t.game, t.P(0), rout, defOfCard(t, rout));
  const normal = o.find(x => x.id === 'normal'), fl = o.find(x => x.id === 'flash-paid');
  check("on another player's turn only the dearer way is legal", normal && !normal.legal && fl && fl.legal && fl.cost === '{0}{2}' || (normal && !normal.legal && fl?.legal), JSON.stringify(o.map(x => [x.id, x.legal, x.cost, x.reasons])));
  check('the card still counts as understood', analyzeDefinitionSupport(t.game.cardDefinitions[rout.definitionId]).spell.supported);
  const c = creature(t, 1, 'Ogre');
  const r = t.ctl.dispatch({ type: 'play', instanceId: rout.instanceId }, t.as(0));
  settle(t, d => d.options?.some(x => x.id === 'flash-paid') ? 'flash-paid' : undefined);
  check('cast with flash it destroys, and {2} was paid', r.ok && !has(bf(t, 1), c) && bf(t, 0).filter(x => x.tapped).length === 2, `${r.ok} ${r.error} ${bf(t, 0).map(x => x.tapped)}`);
}

section('Zaffai, Thunder Conductor');
{
  const TEXT = "Magecraft — Whenever you cast or copy an instant or sorcery spell, scry 1. If that spell's mana value is 5 or greater, create a 4/4 blue and red Elemental creature token. If that spell's mana value is 10 or greater, Zaffai deals 10 damage to an opponent chosen at random.";
  const run = mv => {
    const t = base(); main(t); creature(t, 0, 'Zaffai, Thunder Conductor', 1, 4, 'Legendary Creature — Human Shaman', { text: TEXT });
    const c = mk(t, 0, 'hand', SC('Big Spell', 'Sorcery', 'You gain 1 life.', { cost: '{0}' }));
    t.game.cardDefinitions[c.definitionId].manaValue = mv; t.game.cardDefinitions[c.definitionId].cmc = mv;
    const life = t.P(1).life;
    t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); settle(t);
    return { lost: life - t.P(1).life, tokens: bf(t, 0).filter(x => x.token).length };
  };
  const a = run(10), b = run(5), z = run(2);
  check('mana value 10: a token and 10 damage', a.lost === 10 && a.tokens === 1, JSON.stringify(a));
  check('mana value 5: a token only', b.lost === 0 && b.tokens === 1, JSON.stringify(b));
  check('mana value 2: neither', z.lost === 0 && z.tokens === 0, JSON.stringify(z));
}

section('Commander Mustard');
{
  const t = base(); main(t);
  const m = creature(t, 0, 'Commander Mustard', 3, 3, 'Legendary Creature — Human Soldier', { text: '{0}: Until end of turn, Soldiers you control gain "Whenever this creature attacks, it deals 1 damage to defending player."' });
  const s = creature(t, 0, 'Grunt', 1, 1, 'Creature — Human Soldier'), b = creature(t, 0, 'Cub');
  const r = activate(t, m, /Soldiers/);
  check('Soldiers gain it, others do not', r.ok && (s.grantedText || []).length === 1 && (m.grantedText || []).length === 1 && !(b.grantedText || []).length, `${r.ok} ${r.error}`);
  const life = t.P(1).life;
  t.game.combatState = { attackers: [{ instanceId: s.instanceId, defenderId: opp(t) }], blocks: {} };
  fire(t, { type: 'attacks', sourceId: s.instanceId, definitionId: s.definitionId, controllerId: me(t), playerId: me(t), defenderId: opp(t) });
  check('attacking: 1 damage to the defending player', t.P(1).life === life - 1, `${life} ${t.P(1).life}`);
}

section('Witch-king, Sky Scourge');
{
  const t = base(); main(t);
  const w = creature(t, 0, 'Witch-king, Sky Scourge', 5, 5, 'Legendary Creature — Wraith Noble');
  const w2 = creature(t, 0, 'Shade', 2, 2, 'Creature — Wraith'), cub = creature(t, 0, 'Cub', 4, 4), idle = creature(t, 0, 'Idle Shade', 3, 3, 'Creature — Wraith');
  t.game.combatState = { attackers: [w, w2, cub].map(c => ({ instanceId: c.instanceId, defenderId: opp(t) })), blocks: {} };
  act(t, 'exile the top X cards of your library, where X is their total power. You may play those cards this turn.', 'Witch-king, Sky Scourge', { sourceId: w.instanceId });
  const ex = t.P(0).deck.exile;
  check('exiles 7 (attacking Wraiths only), playable this turn', ex.length === 7 && ex.every(c => c.playPermission?.until === 'turn'), `${ex.length}`);
}

section('Amareth, the Lustrous');
{
  const TEXT = 'Flying\nWhenever another permanent you control enters, look at the top card of your library. If it shares a card type with that permanent, you may reveal that card and put it into your hand.';
  const run = (topCard, yes = true) => {
    const t = base(); main(t); creature(t, 0, 'Amareth, the Lustrous', 6, 6, 'Legendary Creature — Dragon', { text: TEXT });
    const [c] = top(t, 0, [topCard]);
    const e = creature(t, 0, 'Newcomer');
    fire(t, { type: 'enters-battlefield', sourceId: e.instanceId, definitionId: e.definitionId, controllerId: me(t), ownerId: me(t), typeLine: 'Creature — Bear' }, d => d.kind === 'confirm' ? yes : undefined);
    return { t, c };
  };
  const a = run(BEAR()), b = run(SC('Rock', 'Artifact')), n = run(BEAR(), false);
  check('a shared type is taken', has(a.t.P(0).deck.hand, a.c), `${asked.map(d => d.kind)}`);
  check('no shared type: it stays on top', lib(b.t)[0] === b.c);
  check('you may leave it', lib(n.t)[0] === n.c);
}

section('The Wondrous Wasp');
{
  const t = base(); main(t);
  const flyer = creature(t, 1, 'Sky Ogre', 3, 3, 'Creature — Ogre', { text: 'Flying', keywords: ['Flying'] });
  const wasp = mk(t, 0, 'hand', SC('The Wondrous Wasp', 'Legendary Creature — Human Hero', 'Flash\nFlying\nWhen The Wondrous Wasp enters, tap up to one target creature. It loses all abilities for as long as The Wondrous Wasp remains on the battlefield.', { cost: '{0}', p: '1', t: '1', keywords: ['Flash', 'Flying'] }));
  t.ctl.dispatch({ type: 'play', instanceId: wasp.instanceId }, t.as(0));
  settle(t, d => d.options?.some(o => o.id === flyer.instanceId) ? flyer.instanceId : undefined);
  check('tapped and no longer flying', flyer.tapped && !cardHasKeyword(flyer, definitionFor(t.game, flyer), 'Flying', t.game), `${flyer.tapped} ${JSON.stringify(flyer.temporaryEffects)}`);
  die(t, wasp);
  check('flies again once the Wasp is gone', cardHasKeyword(flyer, definitionFor(t.game, flyer), 'Flying', t.game), JSON.stringify(flyer.temporaryEffects));
}

section('Oko, the Ringleader');
{
  const t = base(); main(t);
  const oko = mk(t, 0, 'battlefield', SC('Oko, the Ringleader', 'Legendary Planeswalker — Oko', "At the beginning of combat on your turn, Oko becomes a copy of up to one target creature you control until end of turn, except he has hexproof.\n−5: For each other nonland permanent you control, create a token that's a copy of that permanent."));
  oko.counters = { loyalty: 7 };
  const c = creature(t, 0, 'Cub'); mk(t, 0, 'battlefield', SC('Rock', 'Artifact')); mk(t, 0, 'battlefield', SC('Wastes', 'Basic Land — Wastes'));
  const r = activate(t, oko, /nonland permanent/);
  check('-5 copies the other nonland permanents, not Oko or lands', r.ok && named(t, 0, 'Cub').length === 2 && named(t, 0, 'Rock').length === 2 && named(t, 0, 'Wastes').length === 1 && named(t, 0, 'Oko, the Ringleader').length === 1, `${r.ok} ${r.error} ${bf(t, 0).map(x => defOfCard(t, x)?.name)}`);
  fire(t, { type: 'begin-combat', playerId: me(t), controllerId: me(t) }, d => d.options?.some(o => o.id === c.instanceId) ? c.instanceId : undefined);
  check('Oko becomes a hexproof copy', defOfCard(t, oko)?.name === 'Cub' && cardHasKeyword(oko, definitionFor(t.game, oko), 'Hexproof', t.game), `${defOfCard(t, oko)?.name} ${asked.map(d => d.kind)}`);
}

section('Riddles in the Dark');
for (const pileId of ['up', 'down']) {
  const t = base(); main(t);
  const cards = top(t, 0, ['A', 'B', 'C', 'D'].map(n => BEAR(n)));
  const { r } = spell(t, 'Riddles in the Dark', 'Instant', 'Look at the top four cards of your library and separate them into a face-down pile and a face-up pile. An opponent chooses one of the piles. Put that pile into your hand and the other into your graveyard.',
    d => d.kind === 'choose-many' ? [cards[0].instanceId] : d.options?.some(o => o.id === 'down') ? pileId : undefined);
  const inHand = cards.filter(c => has(t.P(0).deck.hand, c)).length, inYard = cards.filter(c => has(gy(t), c)).length;
  check(`opponent takes the face-${pileId} pile`, r.ok && (pileId === 'up' ? inHand === 1 && inYard === 3 : inHand === 3 && inYard === 1) && asked.some(d => d.playerId === opp(t)), `${r.error} ${inHand} ${inYard}`);
}

section('Ghastly Conscription');
{
  const t = base(); main(t);
  const a = mk(t, 1, 'graveyard', BEAR('Dead A')), b = mk(t, 1, 'graveyard', BEAR('Dead B')), s = mk(t, 1, 'graveyard', SC('Zap', 'Instant'));
  const { r } = spell(t, 'Ghastly Conscription', 'Sorcery', "Exile all creature cards from target player's graveyard in a face-down pile, shuffle that pile, then manifest those cards.", d => d.options?.some(o => o.id === opp(t)) ? opp(t) : undefined);
  const mine = bf(t, 0).filter(c => c.faceDownKind === 'manifest');
  check('two face-down creatures under your control, the instant stays', r.ok && mine.length === 2 && has(gy(t, 1), s) && !has(gy(t, 1), a) && !has(gy(t, 1), b), `${r.error} ${mine.length}`);
}

section('Gluttonous Hellkite');
{
  const t = base(); main(t);
  const x = creature(t, 0, 'Mine'), y = creature(t, 1, 'Theirs A'), z = creature(t, 1, 'Theirs B'), w = creature(t, 1, 'Theirs C');
  const h = mk(t, 0, 'hand', SC('Gluttonous Hellkite', 'Creature — Dragon', 'When you cast this spell, each player sacrifices X creatures. This creature enters with two +1/+1 counters on it for each creature sacrificed this way.\nFlying, trample', { cost: '{X}', p: '3', t: '3', keywords: ['Flying', 'Trample'] }));
  for (let i = 0; i < 2; i++) mk(t, 0, 'battlefield', SC('Wastes', 'Basic Land — Wastes', '{T}: Add {C}.'));
  const r = t.ctl.dispatch({ type: 'play', instanceId: h.instanceId }, t.as(0));
  settle(t, d => d.kind === 'number' ? 2 : undefined);
  const gone = [x, y, z, w].filter(c => !has(bf(t, 0), c) && !has(bf(t, 1), c)).length;
  check('X=2: each player sacrifices up to two, two counters each', r.ok && gone === 3 && has(bf(t, 0), h) && h.counters?.['+1/+1'] === 6, `${r.error} ${gone} ${JSON.stringify(h.counters)} ${asked.map(d => d.kind)}`);
}

section('Myojin of Grim Betrayal');
{
  const t = base(); main(t);
  const old = mk(t, 1, 'graveyard', BEAR('Old Bones'));
  const m = creature(t, 0, 'Myojin of Grim Betrayal', 5, 2, 'Legendary Creature — Spirit', { text: 'Remove an indestructible counter from Myojin of Grim Betrayal: Put onto the battlefield under your control all creature cards in all graveyards that were put there from anywhere this turn.' });
  m.counters = { indestructible: 1 };
  noteTurnStartB185A(t.game);
  const dead = creature(t, 1, 'Fresh'); moveCard(t.game, dead.instanceId, 'graveyard', {});
  const milled = mk(t, 1, 'library', BEAR('Milled')); lib(t, 1).splice(lib(t, 1).indexOf(milled), 1); milled.zone = 'graveyard'; gy(t, 1).push(milled);
  const r = activate(t, m, /graveyards/);
  check('the counter is paid; only this turn’s creature cards return', r.ok && !(m.counters.indestructible > 0) && has(bf(t, 0), dead) && has(bf(t, 0), milled) && has(gy(t, 1), old), `${r.ok} ${r.error} ${JSON.stringify(m.counters)}`);
  check('no counter left: cannot activate again', !activate(t, m, /graveyards/).ok);
}

section('Expedited Inheritance');
for (const yes of [true, false]) {
  const t = base(); main(t);
  mk(t, 0, 'battlefield', SC('Expedited Inheritance', 'Enchantment', 'Whenever a creature is dealt damage, its controller may exile that many cards from the top of their library. They may play those cards until the end of their next turn.'));
  const o = creature(t, 1, 'Ogre', 2, 2);
  applyEffects(t.game, me(t), [{ kind: 'damage', amount: 3, bind: 'x', sourceName: 'Zap' }], { x: o.instanceId, onEvent: e => queueTriggers(t.game, e) });
  if (yes) moveCard(t.game, o.instanceId, 'graveyard', {});
  settle(t, d => d.kind === 'confirm' ? yes : undefined);
  const ex = t.P(1).deck.exile;
  check(yes ? 'its (dead) controller exiles three and may play them' : 'may: declined, nothing exiled', asked.some(d => d.kind === 'confirm' && d.playerId === opp(t)) && (yes ? ex.length === 3 && ex.every(c => c.playPermission?.playerId === opp(t) && c.playPermission.until === 'next-turn') : ex.length === 0) && !t.P(0).deck.exile.length, `${ex.length} ${asked.map(d => d.kind)}`);
}

section('Whirlwind Technique');
{
  const t = base(); main(t);
  const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), keep = creature(t, 1, 'C');
  const picks = [a.instanceId, b.instanceId];
  const { r } = spell(t, 'Whirlwind Technique', 'Instant — Lesson', 'Target player draws two cards, then discards a card.\nAirbend up to two target creatures.', d => {
    if (d.options?.some(o => o.id === a.instanceId || o.id === b.instanceId)) return picks.shift();
    if (d.options?.some(o => o.id === me(t))) return me(t);
    return undefined;
  });
  const ex = t.P(1).deck.exile;
  check('two airbent (owner may recast for {2}), one stays, two drawn one discarded', r.ok && ex.length === 2 && ex.every(c => c.playPermission?.altCost === '{2}') && has(bf(t, 1), keep) && t.P(0).deck.hand.length === 1, `${r.error} ${ex.length} ${t.P(0).deck.hand.length}`);
}

section('Plan for All Outcomes');
for (const where of ['top', 'bottom']) {
  const t = base(); main(t);
  const o = creature(t, 1, 'Theirs');
  const p = mk(t, 0, 'hand', SC('Plan for All Outcomes', 'Enchantment', 'When this enchantment enters, the owner of up to one other target nonland permanent puts it on their choice of the top or bottom of their library.', { cost: '{0}' }));
  t.ctl.dispatch({ type: 'play', instanceId: p.instanceId }, t.as(0));
  settle(t, d => d.options?.some(x => x.id === o.instanceId) ? o.instanceId : d.options?.some(x => x.id === 'bottom') ? where : undefined);
  const l = lib(t, 1);
  check(`owner chooses the ${where}`, !has(bf(t, 1), o) && (where === 'top' ? l[0] : l[l.length - 1]) === o && asked.some(d => d.playerId === opp(t)) && has(bf(t, 0), p), `${asked.map(d => d.kind)}`);
}

section('Princess Yue');
{
  const t = base(); main(t);
  const y = creature(t, 0, 'Princess Yue', 3, 3, 'Legendary Creature — Human Noble Ally', { text: 'When Princess Yue dies, if she was a nonland creature, return this card to the battlefield tapped under your control. She\'s a land named Moon. She gains "{T}: Add {C}."\n{T}: Scry 2.' });
  die(t, y);
  const d = defOfCard(t, y);
  check('returns tapped as the land Moon', has(bf(t, 0), y) && y.tapped && d.name === 'Moon' && d.typeLine === 'Legendary Land' && /Add \{C\}/.test(d.oracleText) && /Scry 2/.test(d.oracleText), JSON.stringify(d?.oracleText));
  die(t, y);
  check('as a land she stays dead', !has(bf(t, 0), y) && has(gy(t), y) && defOfCard(t, y).name === 'Princess Yue', defOfCard(t, y)?.name);
}

section('Ashcloud Phoenix');
{
  const t = base(); main(t);
  const p = creature(t, 0, 'Ashcloud Phoenix', 4, 1, 'Creature — Phoenix', { text: 'Flying\nWhen this creature dies, return it to the battlefield face down under your control.\nMorph {4}{R}{R}\nWhen this creature is turned face up, it deals 2 damage to each player.', keywords: ['Flying', 'Morph'] });
  die(t, p);
  check('returns face down, can be turned up for {4}{R}{R}', has(bf(t, 0), p) && p.faceDownKind === 'morph' && p.castFlags?.turnUpCost === '{4}{R}{R}' && effectivePower(p, defOfCard(t, p), t.game) === 2, JSON.stringify(p.castFlags));
}

section('Phantom Steed');
{
  const t = base(); main(t);
  const c = creature(t, 0, 'Cub', 3, 3);
  const s = mk(t, 0, 'hand', SC('Phantom Steed', 'Creature — Horse Illusion', "Flash\nWhen this creature enters, exile another target creature you control until this creature leaves the battlefield.\nWhenever this creature attacks, create a tapped and attacking token that's a copy of the exiled card, except it's an Illusion in addition to its other types. Sacrifice that token at end of combat.", { cost: '{0}', p: '4', t: '3', keywords: ['Flash'] }));
  t.ctl.dispatch({ type: 'play', instanceId: s.instanceId }, t.as(0));
  settle(t, d => d.options?.some(o => o.id === c.instanceId) ? c.instanceId : undefined);
  check('the creature is exiled', has(t.P(0).deck.exile, c));
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [{ instanceId: s.instanceId, defenderId: opp(t) }], blocks: {} };
  fire(t, { type: 'attacks', sourceId: s.instanceId, definitionId: s.definitionId, controllerId: me(t), playerId: me(t), defenderId: opp(t) });
  const tok = bf(t, 0).find(x => x.token);
  const td = tok && defOfCard(t, tok);
  check('a tapped, attacking Illusion copy', !!tok && tok.tapped && td.name === 'Cub' && /Bear Illusion|Illusion/.test(td.typeLine) && t.game.combatState.attackers.some(a => a.instanceId === tok.instanceId), `${td?.typeLine} ${tok?.tapped}`);
  fire(t, { type: 'end-combat', playerId: me(t), controllerId: me(t) });
  check('sacrificed at end of combat', !bf(t, 0).some(x => x.token), `${(t.game.delayedTriggers || []).length}`);
}

const attack = (t, list, pick) => { t.do(0, { type: 'next-phase' }); settle(t, pick); const r = t.ctl.dispatch({ type: 'attack', attacks: list.map(x => ({ instanceId: x.instanceId, defenderId: opp(t) })) }, t.as(0)); settle(t, pick); return r; };

section('through a real attack: Witch-king, Mustard\'s gift, Expedited Inheritance in combat');
{
  const t = base(); main(t); t.game.phase = 'precombat-main';
  const w = creature(t, 0, 'Witch-king, Sky Scourge', 5, 5, 'Legendary Creature — Wraith Noble', { text: 'Flying\nWhenever you attack with one or more Wraiths, exile the top X cards of your library, where X is their total power. You may play those cards this turn.\nUndying', keywords: ['Flying', 'Undying'] });
  const r = attack(t, [w]);
  check('the attack trigger exiles five to play', r.ok && t.P(0).deck.exile.length === 5, `${r.ok} ${r.error} ${t.P(0).deck.exile.length}`);
}

section('static lines of the new cards');
{
  const t = base(); main(t);
  creature(t, 0, 'Commander Mustard', 3, 3, 'Legendary Creature — Human Soldier', { text: 'Vigilance\nOther Soldiers you control have vigilance, trample, and haste.' });
  const s = creature(t, 0, 'Grunt', 1, 1, 'Creature — Human Soldier'), b = creature(t, 0, 'Cub');
  const kw = (c, k) => cardHasKeyword(c, definitionFor(t.game, c), k, t.game);
  check('Mustard: other Soldiers have vigilance, trample, haste', ['Vigilance', 'Trample', 'Haste'].every(k => kw(s, k) && !kw(b, k)), ['Vigilance', 'Trample', 'Haste'].map(k => kw(s, k)).join());
}
{
  const TEXT = 'Myojin of Grim Betrayal enters with an indestructible counter on it if you cast it from your hand.';
  const t = base(); main(t);
  const c = mk(t, 0, 'hand', SC('Myojin of Grim Betrayal', 'Legendary Creature — Spirit', TEXT, { cost: '{0}', p: '5', t: '2' }));
  t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); settle(t);
  check('cast from hand: an indestructible counter', Number(c.counters?.indestructible || 0) === 1 && cardHasKeyword(c, definitionFor(t.game, c), 'Indestructible', t.game), JSON.stringify(c.counters));
  const g = mk(t, 0, 'graveyard', SC('Myojin of Grim Betrayal', 'Legendary Creature — Spirit', TEXT, { p: '5', t: '2' }));
  moveCard(t.game, g.instanceId, 'battlefield', { controllerId: me(t) });
  check('put onto the battlefield: none', !g.counters?.indestructible, JSON.stringify(g.counters));
}

done();
