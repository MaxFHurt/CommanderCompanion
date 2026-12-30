// Card rules batch 83 (agent A): each new card played through the real game (effects-b193A.js).
//   node tests/node/b353.mjs


import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(353);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, locateCardInGame, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { validateBlock, validateRequiredAttackers, validateForcedBlockAssignments } from '../../src/engine/rules.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';
import { castModes, castOptions } from '../../src/game/casting.js';
import { attach } from '../../src/game/attachments.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b193A-def-${++uid}`;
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
    if (d) { asked.push(d); let v = pick(d); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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
/** The audit's view: spells are read as cast (castText). */
const supported = s => { const d = scryfallToDefinition(s); const x = /Instant|Sorcery/.test(d.typeLine) ? { ...d, oracleText: castText(d.oracleText) } : d; return analyzeDefinitionSupport(x); };
const oracle = (name, type, text, x = {}) => card(name, type, text, x);
const pickId = c => d => (d.options.some(o => o.id === c.instanceId) ? c.instanceId : undefined);
const live = (t, c) => locateCardInGame(t.game, c.instanceId)?.card;
const zoneOf = (t, c) => locateCardInGame(t.game, c.instanceId)?.zone;
const attack = (t, list) => {
  main(t); t.do(0, { type: 'next-phase' }); settle(t);
  const r = t.ctl.dispatch({ type: 'attack', attacks: list.map(x => ({ instanceId: x.instanceId, defenderId: pid(t, 1) })) }, t.as(0)); if (!r.ok) throw new Error(`attack: ${r.error} ${t.game.phase}`);
  settle(t);
};
const block = (t, pairs) => { const r = t.ctl.dispatch({ type: 'block', assignments: pairs.map(([a, b]) => ({ attackerId: a.instanceId, blockerId: b.instanceId })) }, t.as(1)); if (!r.ok) throw new Error(`block: ${r.error} ${t.game.phase}`); };
const can = (t, c, match) => !!abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text) && !r.reason && r.ok !== false);
const tryActivate = (t, c, match, i = 0) => {
  const row = abilityRows(t.game, t.P(i), c).find(r => match.test(r.ability.text));
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(i));
  if (r.ok) settle(t);
  return r;
};

const modesFor = (t, i, c) => castOptions(t.game, t.P(i), c, definitionFor(t.game, c));
const good = s => { const r = supported(s); const u = r.unsupported.filter(x => !x.startsWith('Static')); check(`${s.name} is automatic`, !u.length, JSON.stringify(u)); };
const yes = d => (d.options?.some(o => o.id === 'yes') ? 'yes' : undefined);
const C = (t, i, name, p, tough, type = 'Creature — Bear', text = '', x = {}) => perm(t, i, name, type, text, { p: String(p), t: String(tough), ...x });

const W = t => t.game;
const sorcery = (name, text, x = {}) => oracle(name, 'Sorcery', text, x);
const names = (t, list) => list.map(c => def(t, c)).sort().join(',');

section('Replenish / Redress Fate / Open the Vaults');
{
  const t = base(); main(t);
  const s = sorcery('Replenish', 'Return all enchantment cards from your graveyard to the battlefield. (Auras with nothing to enchant remain in your graveyard.)');
  good(s);
  const bear = creature(t, 0, 'Host');
  const ench = mk(t, 0, 'graveyard', card('Shrine', 'Enchantment')), aura = mk(t, 0, 'graveyard', card('Boon', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.'));
  const art = mk(t, 0, 'graveyard', card('Relic', 'Artifact')), landAura = mk(t, 0, 'graveyard', card('Sprawl', 'Enchantment — Aura', 'Enchant Swamp'));
  cast(t, s);
  check('enchantment returns', has(bf(t, 0), ench));
  check('Aura returns attached', has(bf(t, 0), aura) && live(t, aura).attachedTo === bear.instanceId);
  check('artifact and an Aura with no host stay', has(gy(t), art) && has(gy(t), landAura));
}
{
  const t = base(); main(t);
  const s = sorcery('Redress Fate', 'Return all artifact and enchantment cards from your graveyard to the battlefield.\nMiracle {3}{W} (You may cast this card for its miracle cost.)');
  good(s);
  const a = mk(t, 0, 'graveyard', card('Relic', 'Artifact')), e = mk(t, 0, 'graveyard', card('Shrine', 'Enchantment')), theirs = mk(t, 1, 'graveyard', card('Relic2', 'Artifact')), cr = mk(t, 0, 'graveyard', BEAR());
  cast(t, s);
  check('your artifact and enchantment return', has(bf(t, 0), a) && has(bf(t, 0), e));
  check("not the opponent's, not creatures", has(gy(t, 1), theirs) && has(gy(t), cr));
}
{
  const t = base(); main(t);
  const s = sorcery('Open the Vaults', "Return all artifact and enchantment cards from all graveyards to the battlefield under their owners' control. (Auras with nothing to enchant remain in graveyards.)");
  good(s);
  const a = mk(t, 0, 'graveyard', card('Relic', 'Artifact')), theirs = mk(t, 1, 'graveyard', card('Relic2', 'Artifact')), curse = mk(t, 1, 'graveyard', card('Hex', 'Enchantment — Aura Curse', 'Enchant player'));
  cast(t, s);
  check('both players get theirs back', has(bf(t, 0), a) && has(bf(t, 1), theirs));
  check('a Curse returns attached to a player', has(bf(t, 1), curse) && [pid(t, 0), pid(t, 1)].includes(live(t, curse).attachedTo));
}

section('Exhume / Afterlife from the Loam / Another Round');
{
  const t = base(); main(t);
  const s = sorcery('Exhume', 'Each player puts a creature card from their graveyard onto the battlefield.');
  good(s);
  const a = mk(t, 0, 'graveyard', BEAR('A')), b = mk(t, 0, 'graveyard', BEAR('B')), c = mk(t, 1, 'graveyard', BEAR('C'));
  cast(t, s, pickId(b));
  check('each puts one, the chosen one', has(bf(t, 0), b) && has(gy(t), a) && has(bf(t, 1), c));
}
{
  const t = base(); main(t);
  const s = sorcery('Afterlife from the Loam', "Delve\nFor each player, choose up to one target creature card in that player's graveyard. Put those cards onto the battlefield under your control. They're Zombies in addition to their other types.");
  good(s);
  const a = mk(t, 0, 'graveyard', BEAR('A')), c = mk(t, 1, 'graveyard', BEAR('C'));
  cast(t, s, d => (/delve/i.test(`${d.title} ${d.prompt}`) ? [] : undefined));
  check('both come under your control', zoneOf(t, a) === 'battlefield' && zoneOf(t, c) === 'battlefield' && live(t, c).controllerId === pid(t, 0), `${zoneOf(t, c)} ${live(t, c)?.controllerId}`);
  check('they are Zombies and still Bears', /Bear/.test(definitionFor(W(t), live(t, c)).typeLine) && /Zombie/.test(definitionFor(W(t), live(t, c)).typeLine), definitionFor(W(t), live(t, c)).typeLine);
}
{
  const t = base(); main(t);
  const s = sorcery('Another Round', "Exile any number of creatures you control, then return them to the battlefield under their owner's control. Then repeat this process X more times.", { cost: '{X}{X}{2}{W}' });
  good(s);
  const a = creature(t, 0, 'A'), b = creature(t, 0, 'B');
  a.counters = { '+1/+1': 2 }; b.counters = { '+1/+1': 2 };
  cast(t, s, d => (d.kind === 'number' ? 1 : d.kind === 'choose-many' ? [a.instanceId] : undefined));
  check('asked twice (X = 1)', asked.filter(d => d.kind === 'choose-many').length === 2);
  check('the chosen creature came back new; the other kept its counters', has(bf(t, 0), a) && !live(t, a).counters?.['+1/+1'] && live(t, b).counters['+1/+1'] === 2);
}

section('Compulsive Research / Felothar / Stargaze / Flow State / Mathemagics');
{
  const t = base(); main(t);
  const s = sorcery('Compulsive Research', 'Target player draws three cards. Then that player discards two cards unless they discard a land card.');
  good(s);
  top(t, 1, [LAND(), BEAR('A'), BEAR('B')]);
  cast(t, s, d => (d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : d.options?.some(o => o.id === 'land') ? 'land' : undefined));
  check('drew 3, discarded one land', hand(t, 1) === 2 && gy(t, 1).length === 1 && def(t, gy(t, 1)[0]) === 'Test Isle', `${hand(t, 1)} ${names(t, gy(t, 1))}`);
  const t2 = base(); main(t2); top(t2, 1, [BEAR('A'), BEAR('B'), BEAR('C')]);
  cast(t2, s, d => (d.options?.some(o => o.id === pid(t2, 1)) ? pid(t2, 1) : undefined));
  check('no land: discards two', hand(t2, 1) === 1 && gy(t2, 1).length === 2, `${hand(t2, 1)}`);
}
{
  const t = base(); main(t);
  const f = perm(t, 0, 'Felothar the Steadfast', 'Legendary Creature — Human Warrior', 'Each creature you control assigns combat damage equal to its toughness rather than its power.\nCreatures you control can attack as though they didn\'t have defender.\n{3}, {T}, Sacrifice another creature: Draw cards equal to the sacrificed creature\'s toughness, then discard cards equal to its power.', { p: '0', t: '5' });
  const food = creature(t, 0, 'Food', 2, 3); mana(t); const h = hand(t);
  const r = activate(t, f, /Sacrifice another/, pickId(food));
  check('draws toughness (3), discards power (2)', r.ok && hand(t) === h + 1 && gy(t).length === 3, `${r.error} hand ${hand(t)} gy ${gy(t).length}`);
}
{
  const t = base(); main(t);
  const s = sorcery('Stargaze', 'Look at twice X cards from the top of your library. Put X cards from among them into your hand and the rest into your graveyard. You lose X life.', { cost: '{X}{B}{B}' });
  good(s);
  const cards = top(t, 0, [BEAR('A'), BEAR('B'), BEAR('C'), BEAR('D'), BEAR('E')]); const l = life(t);
  cast(t, s, d => (d.kind === 'number' ? 2 : d.kind === 'choose-many' ? [cards[1].instanceId, cards[3].instanceId] : undefined));
  check('the two chosen to hand, two to the graveyard, fifth untouched', has(t.P(0).deck.hand, cards[1]) && has(t.P(0).deck.hand, cards[3]) && has(gy(t), cards[0]) && has(gy(t), cards[2]) && inLib(t, 0, cards[4]));
  check('loses X life', life(t) === l - 2, `${l} -> ${life(t)}`);
}
{
  const txt = 'Look at the top three cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order. If there is an instant card and a sorcery card in your graveyard, instead put two of them into your hand and the rest on the bottom of your library in any order.';
  const s = sorcery('Flow State', txt); good(s);
  const t = base(); main(t); const c = top(t, 0, [BEAR('A'), BEAR('B'), BEAR('C')]);
  cast(t, s, d => (d.kind === 'choose-many' ? [c[2].instanceId] : undefined));
  check('one to hand, two to the bottom', hand(t) === 1 && has(t.P(0).deck.hand, c[2]) && lib(t).slice(-2).every(x => [c[0].instanceId, c[1].instanceId].includes(x.instanceId)));
  const t2 = base(); main(t2); mk(t2, 0, 'graveyard', card('I', 'Instant')); mk(t2, 0, 'graveyard', card('S', 'Sorcery')); top(t2, 0, [BEAR('A'), BEAR('B'), BEAR('C')]);
  cast(t2, s);
  check('with an instant and a sorcery: two', hand(t2) === 2, `${hand(t2)}`);
}
{
  const t = base(); main(t);
  const s = sorcery('Mathemagics', 'Target player draws 2ˣ cards. (2⁰ = 1, 2¹ = 2, 2² = 4.)', { cost: '{X}{X}{U}{U}' });
  good(s);
  cast(t, s, d => (d.kind === 'number' ? 3 : d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined));
  check('X = 3: target draws 8', hand(t, 1) === 8, `${hand(t, 1)}`);
}

section('Maddening Hex / Tinybones / Sword of Sinew and Steel / Turnabout');
{
  const t = base(); main(t);
  const txt = 'Enchant player\nWhenever enchanted player casts a noncreature spell, roll a d6. This Aura deals damage to that player equal to the result. Then attach this Aura to another one of your opponents chosen at random.';
  check('Maddening Hex is read', compileEffectText(txt.split('noncreature spell, ')[1], { sourceName: 'Maddening Hex' }).supported);
  const hx = perm(t, 0, 'Maddening Hex', 'Enchantment — Aura Curse', txt); attach(t.game, hx.instanceId, pid(t, 1));
  const spell = mk(t, 1, 'graveyard', card('Zap', 'Instant')); const l = life(t, 1), mine = life(t);
  fire(t, { type: 'spell-cast', controllerId: pid(t, 1), playerId: pid(t, 1), sourceId: spell.instanceId, definitionId: spell.definitionId, typeLine: 'Instant' });
  check('1-6 damage to the enchanted player only', l - life(t, 1) >= 1 && l - life(t, 1) <= 6 && life(t) === mine, `${l} -> ${life(t, 1)}`);
  check('the only other opponent: it stays', live(t, hx).attachedTo === pid(t, 1));
}
{
  const txt = 'When Tinybones Joins Up enters, any number of target players each discard a card.\nWhenever a legendary creature you control enters, any number of target players each mill a card and lose 1 life.';
  const s = oracle('Tinybones Joins Up', 'Legendary Enchantment', txt); good(s);
  const t = base(); main(t); const tb = perm(t, 0, 'Tinybones Joins Up', 'Legendary Enchantment', txt);
  mk(t, 1, 'hand', BEAR('A')); mk(t, 0, 'hand', BEAR('Mine'));
  enter(t, tb, d => (d.kind === 'choose-many' && d.options.some(o => o.id === pid(t, 1)) ? [pid(t, 1)] : undefined));
  check('only the chosen player discards', hand(t, 1) === 0 && hand(t) === 1, `${hand(t, 1)} ${hand(t)}`);
  const leg = perm(t, 0, 'Hero', 'Legendary Creature — Human', '', { p: '1', t: '1' }); const l = life(t, 1), g = gy(t, 1).length;
  fire(t, { type: 'enters-battlefield', sourceId: leg.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Legendary Creature — Human', definitionId: leg.definitionId }, d => (d.kind === 'choose-many' && d.options.some(o => o.id === pid(t, 1)) ? [pid(t, 1)] : undefined));
  check('mills one and loses 1', life(t, 1) === l - 1 && gy(t, 1).length === g + 1, `${l} ${life(t, 1)} ${g} ${gy(t, 1).length}`);
}
{
  const txt = 'Equipped creature gets +2/+2 and has protection from black and from red.\nWhenever equipped creature deals combat damage to a player, destroy up to one target planeswalker and up to one target artifact.\nEquip {2}';
  const s = oracle('Sword of Sinew and Steel', 'Artifact — Equipment', txt); good(s);
  const t = base(); main(t); const sw = perm(t, 0, 'Sword of Sinew and Steel', 'Artifact — Equipment', txt), b = creature(t, 0, 'Wielder'); attach(t.game, sw.instanceId, b.instanceId);
  const pw = perm(t, 1, 'Walker', 'Legendary Planeswalker — Test', '', { loyalty: '3' }); pw.counters = { loyalty: 3 }; const art = perm(t, 1, 'Relic', 'Artifact', '');
  fire(t, { type: 'combat-damage-player', sourceId: b.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 4 }, d => d.options?.find(o => [pw.instanceId, art.instanceId].includes(o.id))?.id);
  check('both destroyed', zoneOf(t, pw) === 'graveyard' && zoneOf(t, art) === 'graveyard', `${zoneOf(t, pw)} ${zoneOf(t, art)}`);
}
{
  const s = oracle('Turnabout', 'Instant', 'Choose artifact, creature, or land. Tap all untapped permanents of the chosen type target player controls, or untap all tapped permanents of that type that player controls.');
  good(s);
  const t = base(); main(t); const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), r = perm(t, 1, 'Relic', 'Artifact', ''); b.tapped = true;
  cast(t, s, d => (d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : d.options?.some(o => o.id === 'Creature') ? 'Creature' : d.options?.some(o => o.id === 'tap') ? 'tap' : undefined));
  check('their creatures tapped, their artifact not', live(t, a).tapped && live(t, b).tapped && !live(t, r).tapped);
}

section("Vona's Hunger / Shadowgrange Archfiend / Calamity of the Titans / Swashbuckler");
{
  const txt = 'Ascend (If you control ten or more permanents, you get the city\'s blessing for the rest of the game.)\nEach opponent sacrifices a creature of their choice. If you have the city\'s blessing, instead each opponent sacrifices half the creatures they control of their choice, rounded up.';
  const s = oracle("Vona's Hunger", 'Instant', txt); good(s);
  const t = base(); main(t); creature(t, 1, 'A'); creature(t, 1, 'B'); creature(t, 1, 'C'); creature(t, 0, 'M');
  cast(t, s);
  check('one sacrificed, not yours', bf(t, 1).length === 2 && bf(t, 0).length === 1, `${bf(t, 1).length}`);
  const t2 = base(); main(t2); creature(t2, 1, 'A'); creature(t2, 1, 'B'); creature(t2, 1, 'C'); for (let i = 0; i < 10; i++) perm(t2, 0, `R${i}`, 'Artifact', '');
  cast(t2, s);
  check("with the city's blessing: half, rounded up", bf(t2, 1).length === 1, `${bf(t2, 1).length}`);
}
{
  const txt = 'When this creature enters, each opponent sacrifices a creature with the greatest power among creatures they control. You gain life equal to the greatest power among creatures sacrificed this way.\nMadness—{2}{B}, Pay 8 life.';
  const s = oracle('Shadowgrange Archfiend', 'Creature — Demon', txt, { p: '8', t: '4' }); good(s);
  const t = base(); main(t); const d = perm(t, 0, 'Shadowgrange Archfiend', 'Creature — Demon', txt, { p: '8', t: '4' });
  const big = creature(t, 1, 'Big', 5, 5), small = creature(t, 1, 'Small', 1, 1); const l = life(t);
  enter(t, d);
  check('the biggest is sacrificed, gain 5', zoneOf(t, big) === 'graveyard' && zoneOf(t, small) === 'battlefield' && life(t) === l + 5, `${l} ${life(t)}`);
}
{
  const txt = 'As an additional cost to cast this spell, reveal a colorless creature card from your hand.\nExile each creature and planeswalker with mana value less than the revealed card\'s mana value.';
  const s = sorcery('Calamity of the Titans', txt); good(s);
  const t = base(); main(t); const green = mk(t, 0, 'hand', SC('Green', 'Creature — Bear', '', { p: '2', t: '2', colors: ['G'], cmc: 9 }));
  let r = cast(t, s);
  check('a coloured creature card can not pay', !r.r.ok);
  const eld = mk(t, 0, 'hand', SC('Eld', 'Creature — Eldrazi', '', { p: '5', t: '5', cmc: 3 })); const low = creature(t, 1, 'Low', 1, 1, 'Creature — Bear', { cmc: 2 }), high = creature(t, 1, 'High', 1, 1, 'Creature — Bear', { cmc: 3 }), rel = perm(t, 1, 'Relic', 'Artifact', '');
  r = cast(t, s, pickId(eld));
  check('exiles lower mana value only; artifacts stay', r.r.ok && zoneOf(t, low) === 'exile' && zoneOf(t, high) === 'battlefield' && zoneOf(t, rel) === 'battlefield' && zoneOf(t, eld) === 'hand', `${r.r.error} ${zoneOf(t, low)} ${zoneOf(t, high)}`);
}
{
  const txt = 'When this creature enters, create a Treasure token.\nWhenever you attack, you may sacrifice one or more Treasures. When you do, up to that many target creatures gain double strike until end of turn.';
  const s = oracle('Swashbuckler Extraordinaire', 'Creature — Dragon Rogue Warrior', txt, { p: '2', t: '2' }); good(s);
  const t = base(); main(t); const sw = perm(t, 0, 'Swashbuckler Extraordinaire', 'Creature — Dragon Rogue Warrior', txt, { p: '2', t: '2' });
  const tr = perm(t, 0, 'Treasure', 'Token Artifact — Treasure', ''), tr2 = perm(t, 0, 'Treasure', 'Token Artifact — Treasure', ''), b = creature(t, 0, 'B');
  attack(t, [b]);
  const dbl = [sw, b].filter(c => cardHasKeyword(live(t, c), definitionFor(W(t), live(t, c)), 'double strike', W(t)));
  check('two Treasures sacrificed, two creatures gain double strike', !has(bf(t, 0), tr) && !has(bf(t, 0), tr2) && dbl.length === 2, `${dbl.length} ${bf(t, 0).length}`);
}

section('Unwanted Remake / Reins of Power / Slippery Bogbonder / Consuming Tide / Snort');
{
  const s = oracle('Unwanted Remake', 'Instant', 'Destroy target creature. Its controller manifests dread.'); good(s);
  const t = base(); main(t); const v = creature(t, 1, 'Victim'); const c = top(t, 1, [BEAR('A'), BEAR('B')]); const n = hand(t);
  cast(t, s, d => (d.options?.some(o => o.id === v.instanceId) ? v.instanceId : d.options?.some(o => o.id === c[1].instanceId) ? c[1].instanceId : undefined));
  check('destroyed; its controller manifests the chosen card', zoneOf(t, v) === 'graveyard' && has(bf(t, 1), c[1]) && live(t, c[1]).faceDownKind === 'manifest' && has(gy(t, 1), c[0]), `${zoneOf(t, v)} ${zoneOf(t, c[1])}`);
}
{
  const s = oracle('Reins of Power', 'Instant', 'Untap all creatures you control and all creatures target opponent controls. You and that opponent each gain control of all creatures the other controls until end of turn. Those creatures gain haste until end of turn.'); good(s);
  const t = base(); main(t); const mine = creature(t, 0, 'Mine'), theirs = creature(t, 1, 'Theirs'); theirs.tapped = true;
  cast(t, s);
  check('control swapped, untapped, haste', has(bf(t, 1), mine) && has(bf(t, 0), theirs) && !live(t, theirs).tapped && cardHasKeyword(live(t, theirs), definitionFor(W(t), live(t, theirs)), 'haste', W(t)));
  advanceTurn(t.game);
  check('control returns after the turn', has(bf(t, 0), mine) && has(bf(t, 1), theirs), `${bf(t, 0).length} ${bf(t, 1).length}`);
}
{
  const txt = 'Flash\nHexproof\nWhen this creature enters, put a hexproof counter on target creature. Then move any number of counters from among creatures you control onto that creature.';
  const s = oracle('Slippery Bogbonder', 'Creature — Human Druid', txt, { p: '3', t: '3' }); good(s);
  const t = base(); main(t); const b = perm(t, 0, 'Slippery Bogbonder', 'Creature — Human Druid', txt, { p: '3', t: '3' });
  const from = creature(t, 0, 'From'), to = creature(t, 0, 'To'); from.counters = { '+1/+1': 3 };
  enter(t, b, d => (d.kind === 'number' ? 2 : d.options?.some(o => o.id === to.instanceId) ? to.instanceId : undefined));
  check('hexproof counter, then 2 counters moved', live(t, to).counters.hexproof === 1 && live(t, to).counters['+1/+1'] === 2 && live(t, from).counters['+1/+1'] === 1, JSON.stringify([live(t, to).counters, live(t, from).counters]));
}
{
  const txt = "Each player chooses a nonland permanent they control. Return all nonland permanents not chosen this way to their owners' hands. Then you draw a card for each opponent who has more cards in their hand than you.";
  const s = sorcery('Consuming Tide', txt); good(s);
  const t = base(); main(t); const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), c = creature(t, 1, 'C'), d2 = creature(t, 1, 'D'), e = creature(t, 1, 'E'), isle = perm(t, 1, 'Isle', 'Land', '');
  cast(t, s, d => (d.options?.find(o => [a.instanceId, c.instanceId].includes(o.id))?.id));
  check('the chosen ones and the land stay', has(bf(t, 0), a) && has(bf(t, 1), c) && has(bf(t, 1), isle) && !has(bf(t, 0), b) && !has(bf(t, 1), d2) && !has(bf(t, 1), e));
  check('opponent has more cards: draw 1', hand(t) === 2, `${hand(t)} ${hand(t, 1)}`);
}
{
  const s = sorcery('Snort', 'Each player may discard their hand and draw five cards. Then Snort deals 5 damage to each opponent who discarded their hand this way.\nFlashback {5}{R}'); good(s);
  const t = base(); main(t); mk(t, 1, 'hand', BEAR('A')); mk(t, 0, 'hand', BEAR('B')); const l = life(t, 1), m = life(t);
  cast(t, s, d => (d.options?.some(o => o.id === 'yes') ? (d.playerId === pid(t, 1) ? 'yes' : 'no') : undefined));
  check('only the opponent who did draws 5 and takes 5', hand(t, 1) === 5 && hand(t) === 1 && life(t, 1) === l - 5 && life(t) === m, `${hand(t, 1)} ${hand(t)} ${life(t, 1)}`);
}

section('Heartwood Storyteller / Animation Module');
{
  const txt = "Whenever a player casts a noncreature spell, each of that player's opponents may draw a card.";
  const s = oracle('Heartwood Storyteller', 'Creature — Treefolk', txt, { p: '2', t: '3' }); good(s);
  const t = base(); main(t); perm(t, 0, 'Heartwood Storyteller', 'Creature — Treefolk', txt, { p: '2', t: '3' }); const spell = mk(t, 0, 'graveyard', card('Zap', 'Instant'));
  fire(t, { type: 'spell-cast', controllerId: pid(t, 0), playerId: pid(t, 0), sourceId: spell.instanceId, definitionId: spell.definitionId, typeLine: 'Instant' }, yes);
  check('your spell: the opponent draws, you do not', hand(t, 1) === 1 && hand(t) === 0, `${hand(t, 1)} ${hand(t)}`);
}
{
  const txt = 'Whenever one or more +1/+1 counters are put on a permanent you control, you may pay {1}. If you do, create a 1/1 colorless Servo artifact creature token.\n{3}, {T}: Choose a counter on target permanent or player. Give that permanent or player another counter of that kind.';
  const s = oracle('Animation Module', 'Artifact', txt); good(s);
  const t = base(); main(t); const m = perm(t, 0, 'Animation Module', 'Artifact', txt); const b = creature(t, 0, 'B'); b.counters = { shield: 1 }; mana(t);
  const r = activate(t, m, /Choose a counter/, pickId(b));
  check('another counter of that kind', r.ok && live(t, b).counters.shield === 2, `${r.error} ${JSON.stringify(live(t, b).counters)}`);
}

section('Planeswalker emblems');
const walker = (t, name, sub, text) => { const c = perm(t, 0, name, `Legendary Planeswalker — ${sub}`, text, { loyalty: '20' }); c.counters = { loyalty: 20 }; return c; };
{
  const t = base(); main(t);
  const w = walker(t, 'Kaito, Cunning Infiltrator', 'Kaito', '−9: You get an emblem with "Whenever a player casts a spell, you create a 2/1 blue Ninja creature token."');
  const r = activate(t, w, /emblem/);
  const spell = mk(t, 1, 'graveyard', card('Zap', 'Instant'));
  fire(t, { type: 'spell-cast', controllerId: pid(t, 1), playerId: pid(t, 1), sourceId: spell.instanceId, definitionId: spell.definitionId, typeLine: 'Instant' });
  check('Kaito: an opponent casting gives you a Ninja', r.ok && named(t, 0, 'Ninja').length === 1, `${r.error} ${named(t, 0, 'Ninja').length}`);
}
{
  const t = base(); main(t);
  const w = walker(t, 'Koth, Fire of Resistance', 'Koth', '−7: You get an emblem with "Whenever a Mountain you control enters, this emblem deals 4 damage to any target."');
  activate(t, w, /emblem/); const m = perm(t, 0, 'Mountain', 'Basic Land — Mountain', ''); const l = life(t, 1);
  fire(t, { type: 'enters-battlefield', sourceId: m.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Basic Land — Mountain', definitionId: m.definitionId }, d => (d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined));
  check('Koth: a Mountain entering deals 4', life(t, 1) === l - 4, `${l} ${life(t, 1)}`);
}
{
  const t = base(); main(t);
  const w = walker(t, 'Vraska, Golgari Queen', 'Vraska', '−9: You get an emblem with "Whenever a creature you control deals combat damage to a player, that player loses the game."');
  activate(t, w, /emblem/); const theirs = creature(t, 1, 'Theirs'), mine = creature(t, 0, 'Mine');
  fire(t, { type: 'combat-damage-player', sourceId: theirs.instanceId, controllerId: pid(t, 1), playerId: pid(t, 0), amount: 2 });
  check("Vraska: an opponent's creature does nothing", !t.P(0).eliminated && !t.P(1).eliminated);
  fire(t, { type: 'combat-damage-player', sourceId: mine.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 2 });
  check('Vraska: your creature makes that player lose', !!t.P(1).eliminated || t.game.status === 'complete');
}
{
  const t = base(); main(t);
  const w = walker(t, 'Ob Nixilis Reignited', 'Nixilis', '−8: Target opponent gets an emblem with "Whenever a player draws a card, you lose 2 life."');
  activate(t, w, /emblem/, d => (d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined)); const l = life(t, 1), m = life(t);
  fire(t, { type: 'draw', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('Ob Nixilis: the opponent loses 2 when you draw', life(t, 1) === l - 2 && life(t) === m, `${l} ${life(t, 1)} ${m} ${life(t)}`);
}

section('Tifa / Tezzeret / Shuri');
{
  const txt = "Tiered (Choose one additional cost.)\n• Somersault — {0} — Target creature gets +2/+2 until end of turn.\n• Meteor Strikes — {2} — Double target creature's power and toughness until end of turn.\n• Final Heaven — {6}{G} — Triple target creature's power and toughness until end of turn.";
  const s = oracle("Tifa's Limit Break", 'Instant', txt); good(s);
  const t = base(); main(t); const b = creature(t, 0, 'B', 2, 3);
  cast(t, s, d => { const o = d.options?.find(x => /Triple/i.test(`${x.label} ${x.sub}`)); return o ? (d.kind === 'choose-many' ? [o.id] : o.id) : undefined; });
  const x = live(t, b), dx = definitionFor(W(t), x);
  check('triple', effectivePower(x, dx, W(t)) === 6 && effectiveToughness(x, dx, W(t)) === 9, `${effectivePower(x, dx, W(t))}/${effectiveToughness(x, dx, W(t))} ${asked.map(d => d.title)}`);
}
{
  const txt = "The first activated ability of an artifact you activate each turn costs {2} less to activate.\n+1: Draw two cards. Then discard two cards unless you discard an artifact card.\n−2: Target artifact becomes an artifact creature. If it isn't a Vehicle, it has base power and toughness 4/4.\n−6: You get an emblem with \"Whenever an artifact you control becomes tapped, draw a card.\"";
  const s = oracle('Tezzeret, Betrayer of Flesh', 'Legendary Planeswalker — Tezzeret', txt, { loyalty: '4' }); good(s);
  const t = base(); main(t); const w = walker(t, 'Tezzeret, Betrayer of Flesh', 'Tezzeret', txt); const r = perm(t, 0, 'Relic', 'Artifact', '');
  const a = activate(t, w, /becomes an artifact creature/, pickId(r)); const dr = definitionFor(W(t), live(t, r));
  check('a 4/4 artifact creature', a.ok && /Artifact/.test(dr.typeLine) && /Creature/.test(dr.typeLine) && effectivePower(live(t, r), dr, W(t)) === 4, `${a.error} ${dr.typeLine}`);
  const t2 = base(); main(t2); const w2 = walker(t2, 'Tezzeret, Betrayer of Flesh', 'Tezzeret', txt); activate(t2, w2, /emblem/);
  const robo = creature(t2, 0, 'Robo', 2, 2, 'Artifact Creature — Golem'); const h = hand(t2); attack(t2, [robo]);
  check('emblem: an artifact becoming tapped draws', hand(t2) === h + 1, `${h} ${hand(t2)}`);
}
{
  const txt = "Artifact spells you cast cost {1} less to cast.\n{1}, {T}: Target artifact you control becomes a copy of a second target artifact you control until end of turn, except it isn't legendary. Activate only as a sorcery.";
  const s = oracle('Shuri, Wakandan Inventor', 'Legendary Creature — Human Artificer', txt, { p: '2', t: '2' }); good(s);
  const t = base(); main(t); const sh = perm(t, 0, 'Shuri, Wakandan Inventor', 'Legendary Creature — Human Artificer', txt, { p: '2', t: '2' });
  const plainA = perm(t, 0, 'Plain', 'Artifact', ''), crown = perm(t, 0, 'Crown', 'Legendary Artifact', ''); mana(t);
  const a = activate(t, sh, /becomes a copy/, d => (d.options?.some(o => o.id === plainA.instanceId) && d.options.some(o => o.id === crown.instanceId) ? plainA.instanceId : pickId(crown)(d)));
  const dc = definitionFor(W(t), live(t, plainA));
  check('copies the second, not legendary', a.ok && dc.name === 'Crown' && !/Legendary/.test(dc.typeLine), `${a.error} ${dc.name} ${dc.typeLine}`);
  advanceTurn(t.game);
  check('back after the turn', definitionFor(W(t), live(t, plainA)).name === 'Plain');
}

section("Indulgent Tormentor / Bloodroot / Ajani's Chosen");
{
  const txt = 'Flying\nAt the beginning of your upkeep, draw a card unless target opponent sacrifices a creature of their choice or pays 3 life.';
  const s = oracle('Indulgent Tormentor', 'Creature — Demon', txt, { p: '5', t: '3' }); good(s);
  for (const how of ['sac', 'pay', 'no']) {
    const t = base(); main(t); perm(t, 0, 'Indulgent Tormentor', 'Creature — Demon', txt, { p: '5', t: '3' }); const v = creature(t, 1, 'V'); const h = hand(t), l = life(t, 1);
    fire(t, { type: 'upkeep', playerId: pid(t, 0) }, d => (d.options?.some(o => o.id === how) ? how : d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined));
    check(`${how}: the right outcome`, hand(t) === h + (how === 'no' ? 1 : 0) && life(t, 1) === l - (how === 'pay' ? 3 : 0) && (zoneOf(t, v) === 'graveyard') === (how === 'sac'), `${hand(t)} ${life(t, 1)} ${zoneOf(t, v)}`);
  }
}
{
  const txt = 'Toxic 2\nWhen this creature enters, you and target opponent each create a Treasure token.\nWhenever an opponent sacrifices a noncreature token, that player gets two poison counters.';
  const s = oracle('Bloodroot Apothecary', 'Creature — Squirrel Druid', txt, { p: '2', t: '2' }); good(s);
  const t = base(); main(t); const b = perm(t, 0, 'Bloodroot Apothecary', 'Creature — Squirrel Druid', txt, { p: '2', t: '2' });
  enter(t, b, d => (d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined));
  check('a Treasure each', named(t, 0, 'Treasure').length === 1 && named(t, 1, 'Treasure').length === 1);
  const tr = named(t, 1, 'Treasure')[0];
  moveCard(t.game, tr.instanceId, 'graveyard', { moveReason: 'sacrifice', onEvent: e => queueTriggers(t.game, e) }); settle(t);
  check('sacrificing it gives two poison', Number(t.P(1).poison || 0) === 2, `${t.P(1).poison}`);
}
{
  const txt = "Whenever an enchantment you control enters, create a 2/2 white Cat creature token. If that enchantment is an Aura, you may attach it to the token.";
  const s = oracle("Ajani's Chosen", 'Creature — Cat Soldier', txt, { p: '3', t: '3' }); good(s);
  const t = base(); main(t); perm(t, 0, "Ajani's Chosen", 'Creature — Cat Soldier', txt, { p: '3', t: '3' }); const host = creature(t, 0, 'Host');
  const aura = perm(t, 0, 'Boon', 'Enchantment — Aura', 'Enchant creature'); attach(t.game, aura.instanceId, host.instanceId);
  fire(t, { type: 'enters-battlefield', sourceId: aura.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Enchantment — Aura', definitionId: aura.definitionId }, yes);
  const cat = named(t, 0, 'Cat')[0];
  check('a Cat is made and the Aura moves to it', !!cat && live(t, aura).attachedTo === cat.instanceId);
}

section("Birthing Ritual / Scavenger's Talent");
{
  const txt = "At the beginning of your end step, if you control a creature, look at the top seven cards of your library. Then you may sacrifice a creature. If you do, you may put a creature card with mana value X or less from among those cards onto the battlefield, where X is 1 plus the sacrificed creature's mana value. Put the rest on the bottom of your library in a random order.";
  const s = oracle('Birthing Ritual', 'Enchantment', txt); good(s);
  const t = base(); main(t); perm(t, 0, 'Birthing Ritual', 'Enchantment', txt); const food = creature(t, 0, 'Food', 1, 1, 'Creature — Bear', { cmc: 2 });
  const cards = top(t, 0, [BEAR('Big', { cmc: 4 }), BEAR('Fit', { cmc: 3 }), LAND()]); const n = lib(t).length;
  let offered = null;
  fire(t, { type: 'end-step', playerId: pid(t, 0) }, d => { if (d.options?.some(o => o.id === food.instanceId)) return food.instanceId; if (d.options?.some(o => o.id === cards[1].instanceId)) { offered = d.options.map(o => o.id); return cards[1].instanceId; } });
  check('sacrificed; only mana value 3 or less offered; it enters', zoneOf(t, food) === 'graveyard' && has(bf(t, 0), cards[1]) && offered && !offered.includes(cards[0].instanceId) && lib(t).length === n - 1, `${zoneOf(t, food)} ${lib(t).length} ${n} ${offered}`);
}
{
  const txt = "Whenever one or more creatures you control die, create a Food token. This ability triggers only once each turn.\n{1}{B}: Level 2\nWhenever you sacrifice a permanent, target player mills two cards.\n{2}{B}: Level 3\nAt the beginning of your end step, you may sacrifice three other nonland permanents. If you do, return a creature card from your graveyard to the battlefield with a finality counter on it.";
  const s = oracle("Scavenger's Talent", 'Enchantment — Class', txt); good(s);
  const t = base(); main(t); const c = perm(t, 0, "Scavenger's Talent", 'Enchantment — Class', txt); c.classLevel = 3; c.level = 3;
  const three = [1, 2, 3].map(i => perm(t, 0, `R${i}`, 'Artifact', '')); const dead = mk(t, 0, 'graveyard', BEAR('Dead'));
  fire(t, { type: 'end-step', playerId: pid(t, 0) }, d => (d.options?.some(o => o.id === 'yes') ? 'yes' : d.kind === 'choose-many' && d.options.some(o => o.id === three[0].instanceId) ? three.map(x => x.instanceId) : d.options?.some(o => o.id === dead.instanceId) ? dead.instanceId : d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined));
  check('three sacrificed, the creature returns with a finality counter', three.every(x => zoneOf(t, x) === 'graveyard') && zoneOf(t, dead) === 'battlefield' && live(t, dead).counters?.finality === 1, `${three.map(x => zoneOf(t, x))} ${zoneOf(t, dead)}`);
}

done();
