// Phase 14 batch 57 (agent C): Apothecary White (Food for each player attacked), Varina (draw/discard that many, gain that much),
// Honden of Night's Reach (discard for each Shrine), Shriekwood Devourer (untap up to X lands, X = greatest attacker power).
//   node tests/node/b274.mjs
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
  const d = scryfallToDefinition(scry), id = `b274-def-${++uid}`;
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


const attackEvents = (t, who, list) => {   // what flow.js queues: attackers-declared, then attacked-player once for each defender
  const me = t.P(who).playerId, defs = [...new Set(list.map(a => a.defenderId))];
  return [{ type: 'attackers-declared', controllerId: me, attackers: list.map(a => a.card.instanceId), defenders: defs, attacks: list.map(a => ({ id: a.card.instanceId, defenderId: a.defenderId, targetId: a.targetId || null })) }];
};
const resolve = (t, r, b, answer, who = 0) => { gather(t, r, b, answer, who); applyEffects(t.game, t.P(who).playerId, r.effects, { onEvent: e => queueTriggers(t.game, e), ...b }); };
const pickIds = (d, names) => (d.options || []).filter(o => names.some(n => JSON.stringify(o).includes(n))).map(o => o.id);

section('Apothecary White: a Food for each player being attacked');
{
  const AW = 'Vigilance\nWhenever you attack, you create a Food token for each player being attacked. (It\'s an artifact with "{2}, {T}, Sacrifice this token: You gain 3 life.")\n{W}, {T}, Tap X untapped Foods you control: Create X 1/1 white Human creature tokens.';
  check('the card is automatic', auto('Apothecary White', 'Legendary Creature — Human Cleric', AW, { p: 3, t: 4 }));
  check('"you create" with another count still stays by hand', !comp('you create a Food token for each creature you control.').supported);
  const t = base(3); const src = mk(t, 0, 'battlefield', SC('Apothecary White', 'Legendary Creature — Human Cleric', AW, { p: 3, t: 4 }));
  const a = mk(t, 0, 'battlefield', CRE('Atk A')), b = mk(t, 0, 'battlefield', CRE('Atk B')), c = mk(t, 0, 'battlefield', CRE('Atk C'));
  const o1 = t.P(1).playerId, o2 = t.P(2).playerId, me = t.P(0).playerId;
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [a, b, c].map((x, i) => ({ playerId: me, instanceId: x.instanceId, defenderId: i === 2 ? o2 : o1, targetId: null })), defenders: [o1, o2] };
  const rows = play(t, src, attackEvents(t, 0, [{ card: a, defenderId: o1 }, { card: b, defenderId: o1 }, { card: c, defenderId: o2 }])[0]);
  check('one trigger', rows.length === 1, String(rows.length));
  const foods = () => bf(t).filter(x => /Food/.test(definitionFor(t.game, x)?.typeLine || '')).length;
  resolve(t, rows[0].r, rows[0].b, () => []);
  check('two players attacked (three creatures): two Foods', foods() === 2, String(foods()));
  t.game.combatState.attackers = t.game.combatState.attackers.map(x => ({ ...x, defenderId: o1 }));
  const rows2 = play(t, src, attackEvents(t, 0, [{ card: a, defenderId: o1 }])[0]);
  resolve(t, rows2[0].r, rows2[0].b, () => []);
  check('one player attacked: one more Food', foods() === 3, String(foods()));
}

section('Varina, Lich Queen: draw, discard and gain as many as Zombies attacking');
{
  const VT = 'Whenever you attack with one or more Zombies, draw that many cards, then discard that many cards. You gain that much life.\n{2}, Exile two cards from your graveyard: Create a tapped 2/2 black Zombie creature token.';
  check('the card is automatic', auto('Varina, Lich Queen', 'Legendary Creature — Zombie Wizard', VT, { p: 4, t: 4 }));
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Varina, Lich Queen', 'Legendary Creature — Zombie Wizard', VT, { p: 4, t: 4 }));
  const z1 = mk(t, 0, 'battlefield', SC('Zed One', 'Creature — Zombie', '', { p: 2, t: 2 })), z2 = mk(t, 0, 'battlefield', SC('Zed Two', 'Creature — Zombie', '', { p: 2, t: 2 })), bear = mk(t, 0, 'battlefield', CRE('Plain Bear'));
  const o1 = t.P(1).playerId;
  t.game.phase = 'declare-attackers';
  for (const n of ['Keep A', 'Keep B', 'Keep C']) { const c = mk(t, 0, 'hand', CRE(n)); }
  const h0 = hand(t).length, life0 = t.P(0).life;
  const rows = play(t, src, attackEvents(t, 0, [{ card: z1, defenderId: o1 }, { card: z2, defenderId: o1 }, { card: bear, defenderId: o1 }])[0]);
  check('one trigger', rows.length === 1, String(rows.length));
  check('two Zombies attacking: that many = 2 (the Bear is not counted)', rows[0].b.eventAmount === 2 && rows[0].b.X === 2, JSON.stringify([rows[0].b.eventAmount, rows[0].b.X]));
  const seen = gather(t, rows[0].r, rows[0].b, d => pickIds(d, ['Keep A', 'Keep B']));
  check('asks for the discard: two cards', seen.length === 1 && seen[0].max === 2, JSON.stringify(seen.map(d => [d.kind, d.min, d.max])));
  applyEffects(t.game, t.P(0).playerId, rows[0].r.effects, { ...rows[0].b });
  check('drew two, discarded two: hand back to the start minus the two kept-out cards plus two', hand(t).length === h0, `${h0} -> ${hand(t).length}`);
  check('Keep A and Keep B are in the graveyard', ['Keep A', 'Keep B'].every(n => gy(t).some(c => definitionFor(t.game, c).name === n)), gy(t).map(c => definitionFor(t.game, c).name).join(','));
  check('gained 2 life', t.P(0).life === life0 + 2, `${life0} -> ${t.P(0).life}`);
  const t2 = base(); const s2 = mk(t2, 0, 'battlefield', SC('Varina, Lich Queen', 'Legendary Creature — Zombie Wizard', VT, { p: 4, t: 4 }));
  const bear2 = mk(t2, 0, 'battlefield', CRE('Plain Bear'));
  check('no Zombie attacking: no trigger', play(t2, s2, attackEvents(t2, 0, [{ card: bear2, defenderId: t2.P(1).playerId }])[0]).length === 0);
}

section("Honden of Night's Reach: the opponent discards a card for each Shrine you control");
{
  const HT = 'At the beginning of your upkeep, target opponent discards a card for each Shrine you control.';
  check('the card is automatic', auto("Honden of Night's Reach", 'Legendary Enchantment — Shrine', HT));
  const t = base(); const src = mk(t, 0, 'battlefield', SC("Honden of Night's Reach", 'Legendary Enchantment — Shrine', HT));
  mk(t, 0, 'battlefield', SC('Other Shrine', 'Legendary Enchantment — Shrine'));
  mk(t, 1, 'battlefield', SC('Their Shrine', 'Enchantment — Shrine'));   // not yours: not counted
  mk(t, 0, 'battlefield', SC('Not A Shrine', 'Enchantment'));
  for (const n of ['Opp A', 'Opp B', 'Opp C']) mk(t, 1, 'hand', CRE(n));
  t.game.activePlayerId = t.P(0).playerId;
  const rows = play(t, src, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  check('one trigger, X = 2 Shrines', rows.length === 1 && rows[0].b.X === 2, JSON.stringify(rows.map(r => r.b.X)));
  const h1 = hand(t, 1).length;
  const seen = gather(t, rows[0].r, rows[0].b, d => d.kind === 'choose-many' ? pickIds(d, ['Opp A', 'Opp C']) : t.P(1).playerId);
  check('the opponent chooses (asked of them): two cards', seen.some(d => d.kind === 'choose-many' && d.playerId === t.P(1).playerId && d.max === 2), JSON.stringify(seen.map(d => [d.kind, d.playerId, d.max])));
  applyEffects(t.game, t.P(0).playerId, rows[0].r.effects, { ...rows[0].b });
  check('the opponent discarded the two chosen cards', hand(t, 1).length === h1 - 2 && gy(t, 1).filter(c => /Opp (A|C)/.test(definitionFor(t.game, c).name)).length === 2, `${h1} -> ${hand(t, 1).length}`);
}

section('Shriekwood Devourer: untap up to X lands, X = greatest power among the attackers');
{
  const ST = 'Trample\nWhenever you attack with one or more creatures, untap up to X lands, where X is the greatest power among those creatures.';
  check('the card is automatic', auto('Shriekwood Devourer', 'Creature — Treefolk', ST, { p: 7, t: 5 }));
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Shriekwood Devourer', 'Creature — Treefolk', ST, { p: 7, t: 5 }));
  const small = mk(t, 0, 'battlefield', CRE('Small', 1, 1)), mid = mk(t, 0, 'battlefield', CRE('Mid', 3, 3));
  const lands = ['L1', 'L2', 'L3', 'L4'].map(n => { const l = mk(t, 0, 'battlefield', SC(n, 'Basic Land — Forest')); l.tapped = true; return l; });
  t.game.phase = 'declare-attackers';
  const rows = play(t, src, attackEvents(t, 0, [{ card: small, defenderId: t.P(1).playerId }, { card: mid, defenderId: t.P(1).playerId }])[0]);
  check('one trigger, X = 3 (the greatest power)', rows.length === 1 && rows[0].b.X === 3, JSON.stringify(rows.map(r => r.b.X)));
  const seen = gather(t, rows[0].r, rows[0].b, d => pickIds(d, ['L1', 'L2', 'L3', 'L4']).slice(0, 3));
  check('asks for up to 3 lands', seen.length === 1 && seen[0].max === 3 && seen[0].min === 0, JSON.stringify(seen.map(d => [d.min, d.max])));
  applyEffects(t.game, t.P(0).playerId, rows[0].r.effects, { ...rows[0].b });
  check('exactly the three chosen lands untapped', lands.filter(l => !l.tapped).length === 3 && lands[3].tapped, lands.map(l => l.tapped).join());
  // a pumped attacker counts
  const t2 = base(); const s2 = mk(t2, 0, 'battlefield', SC('Shriekwood Devourer', 'Creature — Treefolk', ST, { p: 7, t: 5 }));
  const big = mk(t2, 0, 'battlefield', CRE('Big', 5, 5)); big.counters = { '+1/+1': 2 };
  const r2 = play(t2, s2, attackEvents(t2, 0, [{ card: big, defenderId: t2.P(1).playerId }])[0]);
  check('counters count: X = 7', r2[0].b.X === 7, String(r2[0].b.X));
}

section('Show and Tell: each player privately picks an artifact, creature, enchantment or land from hand; then all enter');
{
  const ST = 'Each player may put an artifact, creature, enchantment, or land card from their hand onto the battlefield.';
  check('the card is automatic', auto('Show and Tell', 'Sorcery', ST, { cost: '{2}{U}' }));
  check('a planeswalker list stays by hand', !comp('Each player may put a planeswalker card from their hand onto the battlefield.').supported);
  const t = base(3);
  const mine = mk(t, 0, 'hand', CRE('My Bear')), mySorc = mk(t, 0, 'hand', SC('My Bolt', 'Instant'));
  const theirs = mk(t, 1, 'hand', SC('Their Relic', 'Artifact')), theirs2 = mk(t, 1, 'hand', CRE('Their Bear'));
  // player 2 has only a non-fitting card: not asked, puts nothing
  mk(t, 2, 'hand', SC('Third Bolt', 'Sorcery'));
  const r = comp(ST, 'Show and Tell');
  const asked = [];
  const b = { sourceId: 'x' };
  gather(t, r, b, d => { asked.push(d.playerId); const names = (d.options || []).map(o => JSON.stringify(o)); return (d.options || []).find(o => /My Bear|Their Relic/.test(JSON.stringify(o)))?.id ?? null; });
  check('asked players 0 and 1 only (in order), privately', JSON.stringify(asked) === JSON.stringify([t.P(0).playerId, t.P(1).playerId]), JSON.stringify(asked));
  applyEffects(t.game, t.P(0).playerId, r.effects, { onEvent: e => queueTriggers(t.game, e), ...b });
  check('my Bear and their Relic entered, under their own controllers', bf(t, 0).includes(mine) && bf(t, 1).includes(theirs) && !bf(t, 0).includes(mySorc), 'my bf ' + bf(t, 0).length);
  check('the cards not chosen stay in hand', hand(t, 0).includes(mySorc) && hand(t, 1).includes(theirs2));
  check('nothing for the third player', bf(t, 2).length === 0 && hand(t, 2).length === 1);
  const seen2 = []; const t2 = base(2); mk(t2, 0, 'hand', CRE('A')); mk(t2, 1, 'hand', CRE('B'));
  const b2 = { sourceId: 'x' }; gather(t2, r, b2, d => { seen2.push(d.options.length); return null; });
  applyEffects(t2.game, t2.P(0).playerId, r.effects, { ...b2 });
  check('everyone says none: nothing enters', bf(t2, 0).length === 0 && bf(t2, 1).length === 0 && seen2.length === 2, JSON.stringify(seen2));
}

done();
