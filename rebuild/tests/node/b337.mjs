// Card rules batch 77 (agent C): each new wording played through the real game (effects-b187C.js).
//   node tests/node/b337.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(337);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b187C-def-${++uid}`;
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
    if (d) { asked.push(d); const v = pick(d); t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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

const live = (t, c) => locateCardInGame(t.game, c.instanceId)?.card;
const ability = (t, c, match) => abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
const oppStackSpell = () => null;

section('Activation restrictions');
{
  const S = card('Dreadlight Monstrosity', 'Creature — Crab Horror', "Ward {2}\n{3}{U}{U}: This creature can't be blocked this turn. Activate only if you own a card in exile.", { p: '4', t: '6' });
  check('Dreadlight supported', !supported(S).length, supported(S).join());
  const t = base(); main(t); mana(t);
  const c = mk(t, 0, 'battlefield', S);
  check('Dreadlight: refused with no card in exile', !activate(t, c, /can't be blocked/).ok);
  mk(t, 0, 'exile', BEAR('Gone')); mana(t);
  const r = activate(t, c, /can't be blocked/);
  check('Dreadlight: works with a card in exile', r.ok, r.error);
}
{
  const S = card('Angus Mackenzie', 'Legendary Creature — Human Cleric', '{G}{W}{U}, {T}: Prevent all combat damage that would be dealt this turn. Activate only before the combat damage step.', { p: '2', t: '2' });
  check('Angus supported', !supported(S).length, supported(S).join());
  const t = base(); main(t); mana(t);
  const c = mk(t, 0, 'battlefield', S);
  t.game.phase = 'postcombat-main';
  check('Angus: refused after combat', !activate(t, c, /Prevent/).ok && !c.tapped);
  t.game.phase = 'precombat-main'; mana(t);
  const r = activate(t, c, /Prevent/);
  check('Angus: works before combat and taps', r.ok && live(t, c).tapped, r.error);
}
{
  const S = card('Skarrgan Firebird', 'Creature — Phoenix', "Bloodthirst 3\nFlying\n{R}{R}{R}: Return this card from your graveyard to your hand. Activate only if an opponent was dealt damage this turn.", { p: '3', t: '3', keywords: ['Bloodthirst', 'Flying'] });
  { const gaps = supported(S).filter(x => !/^Static: Bloodthirst/.test(x)); check('Firebird supported', !gaps.length, gaps.join()); }   // the audit reads Bloodthirst from the card's keyword data
  const t = base(); main(t); mana(t);
  const c = mk(t, 0, 'graveyard', S);
  const r0 = activate(t, c, /Return this card/);
  check('Firebird: refused when nobody was hurt', !r0.ok && has(gy(t), c), r0.error);
  fire(t, { type: 'damage-player', playerId: pid(t, 1), amount: 1, controllerId: pid(t, 0) }); mana(t);
  const r = activate(t, c, /Return this card/);
  check('Firebird: returns after an opponent was dealt damage', r.ok && has(t.P(0).deck.hand, c), r.error);
}
{
  const S = card('Gerrard Capashen', 'Legendary Creature — Human Soldier', "At the beginning of your upkeep, you gain 1 life for each card in target opponent's hand.\n{3}{W}: Tap target creature. Activate only if Gerrard Capashen is attacking.", { p: '3', t: '4' });
  check('Gerrard supported', !supported(S).length, supported(S).join());
  const t = base(); main(t); mana(t);
  const c = mk(t, 0, 'battlefield', S), v = creature(t, 1, 'Wall');
  check('Gerrard: refused while not attacking', !activate(t, c, /Tap target/).ok);
  t.game.phase = 'declare-attackers'; t.game.combatState = { attackers: [{ instanceId: c.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1) }], blocks: {} }; mana(t);
  const r = activate(t, c, /Tap target/, d => opt(d, v.instanceId));
  check('Gerrard: taps while attacking', r.ok && live(t, v).tapped, r.error);
  for (const n of ['A', 'B', 'C']) mk(t, 1, 'hand', BEAR(n));
  const l = life(t);
  fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check("Gerrard upkeep: 1 life per card in the opponent's hand", life(t) === l + 3, `${l} ${life(t)}`);
}

section('Sarkhan the Mad');
{
  const S = card('Sarkhan the Mad', 'Legendary Planeswalker — Sarkhan', "0: Reveal the top card of your library and put it into your hand. Sarkhan deals damage to himself equal to that card's mana value.\n−2: Target creature's controller sacrifices it, then that player creates a 5/5 red Dragon creature token with flying.\n−4: Each Dragon creature you control deals damage equal to its power to target player or planeswalker.", { loyalty: '7' });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const s = mk(t, 0, 'battlefield', S); s.counters = { loyalty: 7 };
  creature(t, 0, 'Drake', 4, 4, 'Creature — Dragon'); creature(t, 0, 'Wyrm', 3, 3, 'Creature — Dragon'); creature(t, 0, 'Cow', 6, 6);
  creature(t, 1, 'Theirs', 9, 9, 'Creature — Dragon');
  const l = life(t, 1), mine = life(t);
  const r = activate(t, s, /Dragon creature you control/, d => opt(d, pid(t, 1)));
  check('−4: only your Dragons hit (4 + 3), loyalty 3', r.ok && life(t, 1) === l - 7 && life(t) === mine && s.counters.loyalty === 3, `${r.error} ${l - life(t, 1)} ${s.counters.loyalty}`);
  const t2 = base(); main(t2);
  const s2 = mk(t2, 0, 'battlefield', S); s2.counters = { loyalty: 7 };
  const [x] = top(t2, 0, [card('Pricey', 'Sorcery', '', { cmc: 3 })]);
  const r2 = activate(t2, s2, /Reveal the top card/);
  check('0: the card goes to hand and Sarkhan loses loyalty equal to its mana value', r2.ok && has(t2.P(0).deck.hand, x) && s2.counters.loyalty === 4, `${r2.error} ${s2.counters.loyalty}`);
}

section('Throw from the Saddle');
{
  const TEXT = "Target creature you control gets +1/+1 until end of turn. Put a +1/+1 counter on it instead if it's a Mount. Then it deals damage equal to its power to target creature you don't control.";
  const S = card('Throw from the Saddle', 'Sorcery', TEXT);
  check('supported', !supported(S).length, supported(S).join());
  for (const mount of [false, true]) {
    const t = base(); main(t);
    const a = creature(t, 0, 'Steed', 2, 2, mount ? 'Creature — Horse Mount' : 'Creature — Horse'), v = creature(t, 1, 'Big', 1, 9);
    cast(t, S, d => opt(d, a.instanceId) || opt(d, v.instanceId));
    check(mount ? 'a Mount gets a counter and hits for 3' : 'otherwise +1/+1 until end of turn and hits for 3', v.damageMarked === 3 && Number(a.counters?.['+1/+1'] || 0) === (mount ? 1 : 0) && effectivePower(a, definitionFor(t.game, a), t.game) === 3, `${v.damageMarked} ${JSON.stringify(a.counters)}`);
  }
}

section('Tandem Takedown');
{
  const TEXT = 'Up to two target creatures you control each get +1/+0 until end of turn. They each deal damage equal to their power to another target creature, planeswalker, or battle.';
  const S = card('Tandem Takedown', 'Instant', TEXT);
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const a = creature(t, 0, 'One', 2, 2), b = creature(t, 0, 'Two', 3, 3), v = creature(t, 1, 'Big', 1, 20);
  cast(t, S, d => d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : opt(d, v.instanceId));
  check('both get +1/+0 and each deals its power (3 + 4)', v.damageMarked === 7 && !a.damageMarked && !b.damageMarked, `${v.damageMarked} ${a.damageMarked}`);
  const q = asked.find(d => d.kind === 'choose-many');
  check('the damaged creature is not offered as a damage dealer', q && !opt(q, v.instanceId));
  const t2 = base(); main(t2);
  const m = creature(t2, 0, 'Mine', 2, 9), n = creature(t2, 0, 'Other', 2, 2);
  cast(t2, S, d => d.kind === 'choose-many' ? [n.instanceId] : opt(d, m.instanceId));
  check('your own creature can be the target; it cannot also deal', m.damageMarked === 3 && !opt(asked.find(d => d.kind === 'choose-many'), m.instanceId), `${m.damageMarked}`);
}

section('Social Snub');
{
  const TEXT = 'When you cast this spell while you control a creature, you may copy this spell.\nEach player sacrifices a creature of their choice. Each opponent loses 1 life and you gain 1 life.';
  const S = card('Social Snub', 'Sorcery', TEXT);
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  for (const n of ['A', 'B', 'C']) { creature(t, 0, 'M' + n); creature(t, 1, 'O' + n); }
  const l = life(t, 1);
  cast(t, S, d => d.options?.some(o => o.id === 'yes') ? 'yes' : undefined);
  check('copied: two sacrifices each, opponent loses 2', bf(t, 0).length === 1 && bf(t, 1).length === 1 && life(t, 1) === l - 2, `${bf(t, 0).length} ${bf(t, 1).length} ${l - life(t, 1)}`);
  const t2 = base(); main(t2);
  for (const n of ['A', 'B']) { creature(t2, 0, 'M' + n); creature(t2, 1, 'O' + n); }
  const l2 = life(t2, 1);
  cast(t2, S, d => d.options?.some(o => o.id === 'yes') ? 'no' : undefined);
  check('may: declined, it resolves once', bf(t2, 0).length === 1 && life(t2, 1) === l2 - 1, `${bf(t2, 0).length} ${l2 - life(t2, 1)}`);
  const t3 = base(); main(t3);
  creature(t3, 1, 'OA'); creature(t3, 1, 'OB');
  cast(t3, S);
  check('no creature as it is cast: no copy', bf(t3, 1).length === 1 && !asked.some(d => d.options?.some(o => o.id === 'yes')));
}

section('Gather the Pack');
{
  const TEXT = 'Reveal the top five cards of your library. You may put a creature card from among them into your hand. Put the rest into your graveyard.\nSpell mastery — If there are two or more instant and/or sorcery cards in your graveyard, put up to two creature cards from among the revealed cards into your hand instead of one.';
  const S = card('Gather the Pack', 'Sorcery', TEXT);
  check('supported', !supported(S).length, supported(S).join());
  for (const mastery of [false, true]) {
    const t = base(); main(t);
    if (mastery) { mk(t, 0, 'graveyard', card('Zap', 'Instant')); mk(t, 0, 'graveyard', card('Pow', 'Sorcery')); }
    const five = top(t, 0, [BEAR('A'), LAND(), BEAR('B'), BEAR('C'), LAND()]);
    const g = gy(t).length;
    cast(t, S);
    const want = mastery ? 2 : 1;
    check(mastery ? 'spell mastery: two creatures to hand' : 'one creature to hand, the rest to the graveyard', five.filter(c => has(t.P(0).deck.hand, c)).length === want && five.filter(c => has(gy(t), c)).length === 5 - want && gy(t).length === g + 5 - want + 1, `${five.filter(c => has(t.P(0).deck.hand, c)).length} ${gy(t).length - g}`);
  }
}

section('Soulblast');
{
  const TEXT = 'As an additional cost to cast this spell, sacrifice all creatures you control.\nSoulblast deals damage to any target equal to the total power of the sacrificed creatures.';
  const S = card('Soulblast', 'Instant', TEXT);
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const a = creature(t, 0, 'One', 3, 3), b = creature(t, 0, 'Two', 4, 4), land = perm(t, 0, 'Test Isle', 'Land', '');
  b.counters = { '+1/+1': 2 };
  const keep = creature(t, 1, 'Theirs', 5, 5);
  const l = life(t, 1);
  cast(t, S, d => opt(d, pid(t, 1)));
  check('every creature you control is sacrificed, damage = their power (3 + 6)', has(gy(t), a) && has(gy(t), b) && has(bf(t, 0), land) && has(bf(t, 1), keep) && life(t, 1) === l - 9, `${l - life(t, 1)}`);
}

section("Ashaya's Enduring Bond");
{
  const TEXT = "Discover X, where X is the amount of mana spent to cast this spell.\nAshaya's Enduring Bond can be your commander.";
  const S = card("Ashaya's Enduring Bond", 'Legendary Sorcery', TEXT, { cost: '{1}{R}{G}', cmc: 3 });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  creature(t, 0, 'Chief', 2, 2, 'Legendary Creature — Bear');
  const [big, ok3] = top(t, 0, [card('Big', 'Sorcery', 'Draw a card.', { cmc: 6 }), card('Small', 'Sorcery', 'Draw a card.', { cmc: 3 })]);
  cast(t, { ...S, mana_cost: '{1}{R}{G}' }, d => d.options?.some(o => o.id === 'no') ? 'no' : undefined);
  check('discovers for the 3 mana spent: the 6-drop is passed, the 3-drop can be taken', has(t.P(0).deck.hand, ok3) && inLib(t, 0, big), `${hand(t)} ${asked.map(d => d.title)}`);
}

section('Inkfathom Witch');
{
  const S = card('Inkfathom Witch', 'Creature — Merfolk Wizard', 'Fear\n{2}{U}{B}: Each unblocked creature has base power and toughness 4/1 until end of turn.', { p: '1', t: '1', keywords: ['Fear'] });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const w = mk(t, 0, 'battlefield', S), a = creature(t, 0, 'Free', 1, 3), b = creature(t, 0, 'Held', 1, 3), c = creature(t, 0, 'Home', 1, 3), v = creature(t, 1, 'Wall', 0, 5);
  t.game.phase = 'declare-blockers';
  t.game.combatState = { attackers: [a, b].map(x => ({ instanceId: x.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1) })), blocks: { [pid(t, 1)]: { assignments: [{ blockerId: v.instanceId, attackerId: b.instanceId }] } } };
  mana(t);
  const r = activate(t, w, /unblocked/);
  const p = x => `${effectivePower(x, definitionFor(t.game, x), t.game)}/${effectiveToughness(x, definitionFor(t.game, x), t.game)}`;
  check('only the unblocked attacker becomes 4/1', r.ok && p(a) === '4/1' && p(b) === '1/3' && p(c) === '1/3', `${r.error} ${p(a)} ${p(b)} ${p(c)}`);
  const t2 = base(); main(t2);
  const w2 = mk(t2, 0, 'battlefield', S), d = creature(t2, 0, 'Idle', 1, 3); mana(t2);
  activate(t2, w2, /unblocked/);
  check('outside combat nothing changes', p(d) !== '4/1' && effectiveToughness(d, definitionFor(t2.game, d), t2.game) === 3);
}

section("The Ever-Changing 'Dane");
{
  const S = card("The Ever-Changing 'Dane", 'Legendary Creature — Shapeshifter', "{1}, Sacrifice another creature: The Ever-Changing 'Dane becomes a copy of the sacrificed creature, except it has this ability.", { p: '3', t: '3' });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const d = mk(t, 0, 'battlefield', S), one = creature(t, 0, 'Flyer', 5, 4, 'Creature — Bird', { text: 'Flying', keywords: ['Flying'] }), two = creature(t, 0, 'Grunt', 1, 6, 'Creature — Orc');
  mana(t);
  const r = activate(t, d, /becomes a copy/, q => opt(q, one.instanceId));
  check("copies the sacrificed creature", r.ok && has(gy(t), one) && def(t, d) === 'Flyer' && effectivePower(d, definitionFor(t.game, d), t.game) === 5 && cardHasKeyword(d, definitionFor(t.game, d), 'Flying'), `${r.error} ${def(t, d)}`);
  mana(t);
  const r2 = activate(t, d, /becomes a copy/, q => opt(q, two.instanceId));
  check('the copy keeps the ability and can change again', r2.ok && def(t, d) === 'Grunt' && effectiveToughness(d, definitionFor(t.game, d), t.game) === 6 && !!ability(t, d, /becomes a copy/), `${r2.error} ${def(t, d)}`);
}

section('Dread Slaver');
{
  const S = card('Dread Slaver', 'Creature — Zombie Horror', 'Whenever a creature dealt damage by this creature this turn dies, return it to the battlefield under your control. That creature is a black Zombie in addition to its other colors and types.', { p: '3', t: '5' });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const s = mk(t, 0, 'battlefield', S), v = creature(t, 1, 'Victim', 2, 2), other = creature(t, 1, 'Bystander', 2, 2);
  fire(t, { type: 'damage-permanent', targetId: v.instanceId, amount: 1, sourceId: s.instanceId, controllerId: pid(t, 0) });
  die(t, v);
  const d = definitionFor(t.game, v);
  check('the damaged creature comes back under your control as a black Zombie', has(bf(t, 0), v) && /Zombie/.test(d.typeLine) && /Bear/.test(d.typeLine), `${has(bf(t, 0), v)} ${d.typeLine}`);
  die(t, other);
  check('a creature it did not damage stays dead', has(gy(t, 1), other));
}

section('Burning Sands');
{
  const S = card('Burning Sands', 'Enchantment', "Whenever a creature dies, that creature's controller sacrifices a land of their choice.");
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  mk(t, 0, 'battlefield', S);
  const mine = perm(t, 0, 'Test Isle', 'Land', ''), a = perm(t, 1, 'Isle A', 'Land', ''), b = perm(t, 1, 'Isle B', 'Land', '');
  die(t, creature(t, 1, 'Goner'), d => d.kind === 'choose-many' ? [b.instanceId] : opt(d, b.instanceId));
  check("the dead creature's controller picks and sacrifices a land", has(gy(t, 1), b) && has(bf(t, 1), a) && has(bf(t, 0), mine) && asked[0]?.playerId === pid(t, 1), `${asked[0]?.playerId}`);
}

section('Restore Balance and Magus of the Balance');
{
  const TEXT = 'Each player chooses a number of lands they control equal to the number of lands controlled by the player who controls the fewest, then sacrifices the rest. Players sacrifice creatures and discard cards the same way.';
  const S = card('Restore Balance', 'Sorcery', TEXT);
  check('supported', !supported(S).length, supported(S).join());
  const M = card('Magus of the Balance', 'Creature — Human Wizard', '{4}{W}, {T}, Sacrifice this creature: Each player chooses a number of lands they control equal to the number of lands controlled by the player who controls the fewest, then sacrifices the rest. Players discard cards and sacrifice creatures the same way.', { p: '2', t: '2' });
  check('Magus supported', !supported(M).length, supported(M).join());
  const t = base(); main(t);
  const magus = mk(t, 0, 'battlefield', M);
  perm(t, 0, 'Isle 1', 'Land', ''); 
  const theirs = [1, 2, 3].map(n => perm(t, 1, `Isle ${n + 1}`, 'Land', ''));
  creature(t, 0, 'MA'); creature(t, 0, 'MB'); const oc = creature(t, 1, 'OA');
  for (const n of ['h1', 'h2']) mk(t, 1, 'hand', BEAR(n));
  mana(t);
  const r = activate(t, magus, /Each player/);
  const lands = i => bf(t, i).filter(c => /Land/.test(definitionFor(t.game, c).typeLine)).length;
  const creatures = i => bf(t, i).filter(c => /Creature/.test(definitionFor(t.game, c).typeLine)).length;
  check('lands, creatures and cards all evened out to the fewest', r.ok && lands(0) === 1 && lands(1) === 1 && creatures(0) === 1 && creatures(1) === 1 && hand(t, 1) === 0 && has(bf(t, 1), oc), `${r.error} ${lands(0)} ${lands(1)} ${creatures(0)} ${creatures(1)} ${hand(t, 1)}`);
  check('the player with more chooses their own', asked.every(d => d.playerId === pid(t, d.title.endsWith('P2') ? 1 : 0)) && asked.some(d => d.playerId === pid(t, 1)));
}

section('Enslaved Horror');
{
  const S = card('Enslaved Horror', 'Creature — Horror', 'When this creature enters, each other player may return a creature card from their graveyard to the battlefield.', { p: '4', t: '4' });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const mine = mk(t, 0, 'graveyard', BEAR('Mine')), th = mk(t, 1, 'graveyard', BEAR('Theirs'));
  const h = mk(t, 0, 'battlefield', S);
  enter(t, h, d => opt(d, th.instanceId));
  check('the other player returns theirs; you return nothing', has(bf(t, 1), th) && has(gy(t), mine) && asked[0]?.playerId === pid(t, 1), `${asked[0]?.playerId}`);
  const t2 = base(); main(t2);
  const th2 = mk(t2, 1, 'graveyard', BEAR('Theirs'));
  enter(t2, mk(t2, 0, 'battlefield', S), () => null);
  check('may: declined', has(gy(t2, 1), th2));
}

section('Test of Talents');
{
  const TEXT = "Counter target instant or sorcery spell. Search its controller's graveyard, hand, and library for any number of cards with the same name as that spell and exile them. That player shuffles, then draws a card for each card exiled from their hand this way.";
  const S = card('Test of Talents', 'Instant', TEXT);
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const BOLT = card('Zap', 'Instant', 'Zap deals 3 damage to any target.', { cost: '{R}' });
  const inHand = mk(t, 1, 'hand', BOLT), inGy = mk(t, 1, 'graveyard', BOLT), inL = mk(t, 1, 'library', BOLT), other = mk(t, 1, 'hand', BEAR('Keep'));
  const spell = mk(t, 1, 'hand', BOLT);
  const tt = mk(t, 0, 'hand', { ...S, mana_cost: '{1}' }); mana(t); mana(t, 1);
  t.game.activePlayerId = pid(t, 1);
  t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  const l = life(t);
  const r1 = t.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t.as(1));
  while (t.decision()) t.answer(opt(t.decision(), pid(t, 0)) || t.decision().options[0].id);
  t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const h = hand(t, 1);
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: tt.instanceId }, t.as(0));
  if (r2.ok) settle(t);
  const ex = t.P(1).deck.exile;
  check('countered; every copy (hand, graveyard, library, the spell) is exiled', r1.ok && r2.ok && life(t) === l && has(ex, inHand) && has(ex, inGy) && has(ex, inL) && has(ex, spell) && has(t.P(1).deck.hand, other), `${r1.error} ${r2.error} ${ex.length} ${life(t)}`);
  check('one card was in hand: they draw one', hand(t, 1) === h, `${h} -> ${hand(t, 1)}`);
}

section('Tezzeret the Schemer');
{
  const S = card('Tezzeret the Schemer', 'Legendary Planeswalker — Tezzeret', '+1: Create a colorless artifact token named Etherium Cell with "{T}, Sacrifice this token: Add one mana of any color."\n−2: Target creature gets +X/-X until end of turn, where X is the number of artifacts you control.\n−7: You get an emblem with "At the beginning of combat on your turn, target artifact you control becomes an artifact creature with base power and toughness 5/5."', { loyalty: '5' });
  check('supported', !supported(S).length, supported(S).join());
  const t = base(); main(t);
  const z = mk(t, 0, 'battlefield', S); z.counters = { loyalty: 8 };
  const rock = perm(t, 0, 'Rock', 'Artifact', '');
  const r = activate(t, z, /emblem/);
  fire(t, { type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => opt(d, rock.instanceId));
  const d = definitionFor(t.game, rock);
  check('−7: at your combat the artifact becomes a 5/5 creature', r.ok && z.counters.loyalty === 1 && /Creature/.test(d.typeLine) && effectivePower(rock, d, t.game) === 5 && effectiveToughness(rock, d, t.game) === 5, `${r.error} ${d.typeLine}`);
  const t2 = base(); main(t2);
  const z2 = mk(t2, 0, 'battlefield', S); z2.counters = { loyalty: 5 };
  const r1 = activate(t2, z2, /Etherium Cell/);
  const cell = named(t2, 0, 'Etherium Cell')[0];
  check('+1 makes an Etherium Cell with a mana ability', r1.ok && cell && /Add one mana/.test(definitionFor(t2.game, cell).oracleText), `${r1.error} ${bf(t2, 0).map(c => def(t2, c))}`);
  const v = creature(t2, 1, 'Victim', 2, 1);
  delete live(t2, z2).loyaltyUsedTurn;
  const r2 = activate(t2, z2, /artifacts you control/, d => opt(d, v.instanceId));
  check('−2: +1/-1 with one artifact', r2.ok && has(gy(t2, 1), v) && z2.counters.loyalty === 6 - 2, `${r2.error} ${z2.counters.loyalty}`);
}

section('Soul Tithe');
{
  const S = card('Soul Tithe', 'Enchantment — Aura', "Enchant nonland permanent\nAt the beginning of the upkeep of enchanted permanent's controller, that player sacrifices it unless they pay {X}, where X is its mana value.", { keywords: ['Enchant'] });
  { const gaps = supported(S).filter(x => x !== 'Static: Enchant nonland permanent'); check('supported', !gaps.length, gaps.join()); }
  for (const pay of [true, false]) {
    const t = base(); main(t);
    const v = perm(t, 1, 'Idol', 'Artifact', '', { cmc: 3 });
    const a = mk(t, 0, 'battlefield', S); a.attachedTo = v.instanceId;
    mana(t, 1);
    fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
    check('nothing in the other player’s upkeep', has(bf(t, 1), v) && !asked.length);
    mana(t, 1);
    fire(t, { type: 'upkeep', playerId: pid(t, 1), controllerId: pid(t, 1) }, d => d.options?.some(o => o.id === 'pay') ? (pay ? 'pay' : 'no') : undefined);
    const q = asked.find(d => d.options?.some(o => o.id === 'pay'));
    check(pay ? 'its controller pays {3} and keeps it' : 'unpaid: the enchanted permanent is sacrificed', q?.playerId === pid(t, 1) && /\{3\}/.test(q.title) && has(pay ? bf(t, 1) : gy(t, 1), v), `${q?.title}`);
  }
}

done();
