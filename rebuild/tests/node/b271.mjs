

// Phase 14 batch 56 (agent C): Soaring Lightbringer ("Whenever you attack a player" + a token tapped and attacking that player),
// Barrowgoyf (may mill that many, then may take a creature), Enter the Infinite, Omnath (damage to opponents and their planeswalkers).
//   node tests/node/b271.mjs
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
  const d = scryfallToDefinition(scry), id = `b271-def-${++uid}`;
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

section('Tyvar: mill three, then may return a creature card with mana value 2 or less to the battlefield');

const LT = 'Flying\nOther enchantment creatures you control have flying.\nWhenever you attack a player, create a 1/1 white Glimmer enchantment creature token that\'s tapped and attacking that player.';
const attackEvents = (t, who, list) => {   // what flow.js queues: attackers-declared, then attacked-player once for each defender
  const me = t.P(who).playerId, defs = [...new Set(list.map(a => a.defenderId))];
  return [{ type: 'attackers-declared', controllerId: me, attackers: list.map(a => a.card.instanceId), defenders: defs, attacks: list.map(a => ({ id: a.card.instanceId, defenderId: a.defenderId, targetId: a.targetId || null })) },
    ...defs.map(d => { const at = list.filter(a => a.defenderId === d); return { type: 'attacked-player', controllerId: me, defenderId: d, attackers: at.map(a => a.card.instanceId), directAttackers: at.filter(a => !a.targetId).map(a => a.card.instanceId), attacks: at.map(a => ({ id: a.card.instanceId, defenderId: a.defenderId, targetId: a.targetId || null })) }; })];
};

section('Soaring Lightbringer: one token for each player attacked, tapped and attacking that player');
{
  check('the card is automatic', auto('Soaring Lightbringer', 'Creature — Angel', LT, { p: 3, t: 3 }));
  const t = base(3); const src = mk(t, 0, 'battlefield', SC('Soaring Lightbringer', 'Creature — Angel', LT, { p: 3, t: 3 }));
  const a = mk(t, 0, 'battlefield', CRE('Atk A')), b = mk(t, 0, 'battlefield', CRE('Atk B'));
  const o1 = t.P(1).playerId, o2 = t.P(2).playerId;
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [{ playerId: t.P(0).playerId, instanceId: a.instanceId, defenderId: o1, targetId: null }, { playerId: t.P(0).playerId, instanceId: b.instanceId, defenderId: o2, targetId: null }], defenders: [o1, o2] };
  const evs = attackEvents(t, 0, [{ card: a, defenderId: o1 }, { card: b, defenderId: o2 }]);
  let rows = [];
  for (const e of evs) rows.push(...play(t, src, e));
  check('two players attacked: two triggers (the older declaration event does not fire it)', rows.length === 2, String(rows.length));
  check('compiles', rows[0].r.supported && rows[0].r.effects[0].kind === 'b166C-attack-token', JSON.stringify(rows[0].r));
  check('the trigger knows the defending player', rows[0].b.defendingPlayer === o1 && rows[1].b.defendingPlayer === o2, JSON.stringify(rows.map(x => x.b.defendingPlayer)));
  const before = bf(t).length;
  for (const x of rows) apply(t, x.r, x.b);
  const toks = bf(t).filter(c => definitionFor(t.game, c).name === 'Glimmer');
  check('two Glimmer tokens, tapped', toks.length === 2 && toks.every(c => c.tapped), String(toks.length));
  const atk = t.game.combatState.attackers.filter(x => toks.some(c => c.instanceId === x.instanceId));
  check('each is attacking the player that was attacked', atk.length === 2 && atk.some(x => x.defenderId === o1) && atk.some(x => x.defenderId === o2), JSON.stringify(atk.map(x => x.defenderId)));
  check('they are enchantment creatures', toks.every(c => /Enchantment Creature/.test(definitionFor(t.game, c).typeLine)));
}
{ // attacking only a planeswalker, or with nothing at a player, does not trigger; the opponent's attack does not either
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Soaring Lightbringer', 'Creature — Angel', LT, { p: 3, t: 3 }));
  const a = mk(t, 0, 'battlefield', CRE('Atk A')), o1 = t.P(1).playerId;
  let n = 0; for (const e of attackEvents(t, 0, [{ card: a, defenderId: o1, targetId: 'pw1' }])) n += play(t, src, e).length;
  check('attacking only a planeswalker: no trigger', n === 0, String(n));
  const o = mk(t, 1, 'battlefield', CRE('Their Bear')); n = 0;
  for (const e of attackEvents(t, 1, [{ card: o, defenderId: t.P(0).playerId }])) n += play(t, src, e).length;
  check("an opponent's attack: no trigger", n === 0, String(n));
  n = 0; for (const e of attackEvents(t, 0, [{ card: a, defenderId: o1 }, { card: mk(t, 0, 'battlefield', CRE('Atk C')), defenderId: o1, targetId: 'pw1' }])) n += play(t, src, e).length;
  check('one attacker at the player and one at their planeswalker: one trigger', n === 1, String(n));
}
{ // the other readers of "Whenever you attack" are untouched
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Rouser', 'Enchantment', 'Whenever you attack, you gain 1 life.'));
  const a = mk(t, 0, 'battlefield', CRE('Atk A'));
  let n = 0; for (const e of attackEvents(t, 0, [{ card: a, defenderId: t.P(1).playerId }])) n += play(t, src, e).length;
  check('"Whenever you attack" still triggers once per declaration', n === 1, String(n));
}

section('Barrowgoyf: may mill that many, then may put a creature card from among them into your hand');
{
  const TX = 'Deathtouch, lifelink\nBarrowgoyf\'s power is equal to the number of card types among cards in all graveyards and its toughness is equal to that number plus 1.\nWhenever this creature deals combat damage to a player, you may mill that many cards. If you do, you may put a creature card from among them into your hand.';
  { const u = analyzeDefinitionSupport(scryfallToDefinition(SC('Barrowgoyf', 'Creature — Lhurgoyf', TX, { p: '*', t: '1+*' }))).unsupported.filter(x => !x.startsWith('Static: ')); check('the trigger is automatic (the audit counts the power line as verified)', !u.length, JSON.stringify(u)); }
  const mkT = () => { const t = base(); const g = mk(t, 0, 'battlefield', SC('Barrowgoyf', 'Creature — Lhurgoyf', TX, { p: 3, t: 4 }));
    topLib(t, 0, [SC('Land A', 'Land'), CRE('Bear A'), CRE('Bear B'), SC('Deep Spell', 'Sorcery'), CRE('Deep Bear')]); return { t, g }; };
  const { t, g } = mkT();
  const rows = play(t, g, { type: 'combat-damage-player', sourceId: g.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 3 });
  check('it triggers', rows.length === 1, String(rows.length));
  const { b, r } = rows[0];
  check('compiles: a yes/no, then the dig with the damage as the count', r.supported && r.requirements[0].kind === 'yes-no' && r.effects[1].kind === 'dig' && r.effects[1].amountExpr?.bind === 'eventAmount', JSON.stringify(r.effects));
  const h0 = hand(t).length, g0 = gy(t).length;
  const seen = gather(t, r, b, d => d.kind === 'confirm' ? true : (d.options || []).filter(o => /Bear A/.test(JSON.stringify(o))).map(o => o.id));
  check('asked yes/no first, then the three milled cards (not five)', seen[0].kind === 'confirm' && seen[1].options.length === 3, seen.map(d => `${d.kind}:${(d.options || []).length}`).join(' '));
  apply(t, r, b);
  check('two cards milled and stay (the third went to hand)', gy(t).length === g0 + 2, `${g0} -> ${gy(t).length}`);
  check('the creature I picked is in my hand, the others in the graveyard', hand(t).some(c => definitionFor(t.game, c).name === 'Bear A') && gy(t).some(c => definitionFor(t.game, c).name === 'Land A') && gy(t).some(c => definitionFor(t.game, c).name === 'Bear B'), gy(t).map(c => definitionFor(t.game, c).name).join());
  check('the 4th and 5th cards were not milled', lib(t).slice(0, 2).map(c => definitionFor(t.game, c).name).join() === 'Deep Spell,Deep Bear', lib(t).slice(0, 2).map(c => definitionFor(t.game, c).name).join());
  check('exactly one card to hand', hand(t).length === h0 + 1, `${h0} -> ${hand(t).length}`);
}
{ // answering no: nothing is milled
  const t = base(); const g = mk(t, 0, 'battlefield', SC('Barrowgoyf', 'Creature — Lhurgoyf', 'Whenever this creature deals combat damage to a player, you may mill that many cards. If you do, you may put a creature card from among them into your hand.', { p: 3, t: 4 }));
  topLib(t, 0, [CRE('Bear A'), CRE('Bear B')]);
  const rows = play(t, g, { type: 'combat-damage-player', sourceId: g.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2 });
  const { b, r } = rows[0]; const g0 = gy(t).length, h0 = hand(t).length;
  apply(t, r, { ...b, b166Mill: false, [r.requirements[1].bind]: [] });
  const g1 = gy(t).length; apply(t, r, { ...b, b166Mill: false, [r.requirements[1].bind]: [lib(t)[0].instanceId] });
  check('no (even with a card named): still nothing', gy(t).length === g1 && hand(t).length === h0);
  const seenNo = gather(t, r, b, d => (d.kind === 'confirm' ? false : []));
  check('batch 56 review: after a no, the milled cards are not shown', seenNo.length === 1 && seenNo[0].kind === 'confirm', seenNo.map(d => d.kind).join(' '));
  check('no: nothing milled, nothing drawn', gy(t).length === g0 && hand(t).length === h0, `${g0}/${h0} -> ${gy(t).length}/${hand(t).length}`);
  const t2 = base(); const g2 = mk(t2, 0, 'battlefield', SC('Barrowgoyf', 'Creature — Lhurgoyf', 'Whenever this creature deals combat damage to a player, you may mill that many cards. If you do, you may put a creature card from among them into your hand.', { p: 3, t: 4 }));
  topLib(t2, 0, [SC('L1', 'Land'), SC('L2', 'Land')]);
  const rr = play(t2, g2, { type: 'combat-damage-player', sourceId: g2.instanceId, controllerId: t2.P(0).playerId, playerId: t2.P(1).playerId, amount: 2 })[0];
  const gb = gy(t2).length, hb = hand(t2).length;
  apply(t2, rr.r, { ...rr.b, b166Mill: true, [rr.r.requirements[1].bind]: [] });
  check('yes with no creature among them: milled 2, none to hand', gy(t2).length === gb + 2 && hand(t2).length === hb, `${gb}/${hb} -> ${gy(t2).length}/${hand(t2).length}`);
}

section('Enter the Infinite: draw your whole library, put a card from hand on top, no maximum hand size');
{
  const TX = 'Draw cards equal to the number of cards in your library, then put a card from your hand on top of your library. You have no maximum hand size until your next turn.';
  check('the card is automatic', auto('Enter the Infinite', 'Sorcery', TX));
  const t = base(); const r = comp(TX, 'Enter the Infinite');
  check('compiles', r.supported && r.effects.length === 3 && r.effects[1].kind === 'b166C-hand-top' && r.requirements[0].kind === 'hand-card' && r.requirements[0].plusDrawAmount, JSON.stringify(r));
  topLib(t, 0, [CRE('Keep Me'), SC('Other', 'Land')]);
  const n = lib(t).length, h0 = hand(t).length;
  const seen = gather(t, r, { sourceId: 'x' }, d => [(d.options || []).find(o => /Keep Me/.test(JSON.stringify(o)))?.id].filter(Boolean));
  check('a card still in the library (about to be drawn) is offered', /Keep Me/.test(JSON.stringify(seen[0]?.options || [])), JSON.stringify((seen[0]?.options || []).length));
  const pick = lib(t).find(c => definitionFor(t.game, c).name === 'Keep Me').instanceId;
  apply(t, r, { sourceId: 'x', [r.requirements[0].bind]: pick });
  check('drew the whole library but the card put back', hand(t).length === h0 + n - 1 && lib(t).length === 1 && lib(t)[0].instanceId === pick, `${h0}+${n} -> hand ${hand(t).length}, library ${lib(t).length}`);
  check('no maximum hand size until my next turn', t.P(0).noMaxHandUntilNext === true);
  const t2 = base(); const r2 = comp(TX, 'Enter the Infinite');
  try { apply(t2, r2, { sourceId: 'x' }); check('no card chosen with cards in hand: refused', false); } catch (e) { check('no card chosen with cards in hand: refused', /Choose a card/.test(e.message), e.message); }
}

section('Omnath, Locus of Creation: 4 damage to each opponent and each planeswalker you don\'t control');
{
  const TX = 'When Omnath enters, draw a card.\nLandfall — Whenever a land you control enters, you gain 4 life if this is the first time this ability has resolved this turn. If it\'s the second time, add {R}{G}{W}{U}. If it\'s the third time, Omnath deals 4 damage to each opponent and each planeswalker you don\'t control.';
  check('the card is automatic', auto('Omnath, Locus of Creation', 'Legendary Creature — Elemental', TX, { p: 4, t: 4 }));
  const t = base(3); const src = mk(t, 0, 'battlefield', SC('Omnath, Locus of Creation', 'Legendary Creature — Elemental', TX, { p: 4, t: 4 }));
  const pw1 = mk(t, 1, 'battlefield', SC('Their Walker', 'Legendary Planeswalker — X', '', {})), pw0 = mk(t, 0, 'battlefield', SC('My Walker', 'Legendary Planeswalker — X', '', {})), bear = mk(t, 1, 'battlefield', CRE('Their Bear', 2, 9));
  for (const c of [pw1, pw0]) c.counters = { loyalty: 6 };
  const r = comp('Omnath deals 4 damage to each opponent and each planeswalker you don\'t control.', 'Omnath, Locus of Creation');
  check('compiles', r.supported && r.effects.length === 2, JSON.stringify(r));
  const l0 = [t.P(1).life, t.P(2).life, t.P(0).life];
  apply(t, r, { sourceId: src.instanceId });
  check('each opponent lost 4, I did not', t.P(1).life === l0[0] - 4 && t.P(2).life === l0[1] - 4 && t.P(0).life === l0[2], `${l0} -> ${t.P(1).life},${t.P(2).life},${t.P(0).life}`);
  const loy = c => (c.counters?.loyalty ?? 0);
  const alive = c => bf(t, c === pw0 ? 0 : 1).some(x => x.instanceId === c.instanceId);
  check('their planeswalker took 4 (6 -> 2); mine and their creature untouched', loy(pw1) === 2 && loy(pw0) === 6 && !!bear && bf(t, 1).some(x => x.instanceId === bear.instanceId), `${loy(pw1)} ${loy(pw0)}`);
  check('a different source name stays by hand', !comp('Somebody Else deals 4 damage to each opponent and each planeswalker you don\'t control.', 'Omnath, Locus of Creation').supported);
}
done();
