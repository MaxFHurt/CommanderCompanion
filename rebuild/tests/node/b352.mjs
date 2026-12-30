// Card rules batch 82 (agent C): each new wording played through the real game (effects-b192C.js).
//   node tests/node/b352.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(352);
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
import { castModes } from '../../src/game/casting.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b192C-def-${++uid}`;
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

// fixtures (printed card data)
const REAL = {
  "All-Out Assault": {"name": "All-Out Assault", "mana_cost": "{2}{R}{W}{B}", "type_line": "Enchantment", "oracle_text": "Creatures you control get +1/+1 and have deathtouch.\nWhen this enchantment enters, if it's your main phase, there is an additional combat phase after this phase followed by an additional main phase. When you next attack this turn, untap each creature you control.", "colors": ["B", "R", "W"], "color_identity": ["B", "R", "W"], "keywords": [], "cmc": 5.0, "layout": "normal"},
  "Bonny Pall, Clearcutter": {"name": "Bonny Pall, Clearcutter", "mana_cost": "{3}{G}{U}{U}", "type_line": "Legendary Creature — Giant Scout", "oracle_text": "Reach\nWhen Bonny Pall enters, create Beau, a legendary blue Ox creature token with \"Beau's power and toughness are each equal to the number of lands you control.\"\nWhenever you attack, draw a card, then you may put a land card from your hand or graveyard onto the battlefield.", "colors": ["G", "U"], "color_identity": ["G", "U"], "keywords": ["Reach"], "power": "6", "toughness": "5", "cmc": 6.0, "layout": "normal"},
  "Chandra, Awakened Inferno": {"name": "Chandra, Awakened Inferno", "mana_cost": "{4}{R}{R}", "type_line": "Legendary Planeswalker — Chandra", "oracle_text": "This spell can't be countered.\n+2: Each opponent gets an emblem with \"At the beginning of your upkeep, this emblem deals 1 damage to you.\"\n−3: Chandra deals 3 damage to each non-Elemental creature.\n−X: Chandra deals X damage to target creature or planeswalker. If a permanent dealt damage this way would die this turn, exile it instead.", "colors": ["R"], "color_identity": ["R"], "keywords": [], "loyalty": "6", "cmc": 6.0, "layout": "normal"},
  "Dalkovan Encampment": {"name": "Dalkovan Encampment", "mana_cost": "", "type_line": "Land", "oracle_text": "This land enters tapped unless you control a Swamp or a Mountain.\n{T}: Add {W}.\n{2}{W}, {T}: Whenever you attack this turn, create two 1/1 red Warrior creature tokens that are tapped and attacking. Sacrifice them at the beginning of the next end step.", "colors": [], "color_identity": ["W"], "keywords": [], "cmc": 0.0, "layout": "normal"},
  "Double Major": {"name": "Double Major", "mana_cost": "{G}{U}", "type_line": "Instant", "oracle_text": "Copy target creature spell you control, except it isn't legendary if the spell is legendary. (A copy of a creature spell becomes a token.)", "colors": ["G", "U"], "color_identity": ["G", "U"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  "Hallowed Haunting": {"name": "Hallowed Haunting", "mana_cost": "{2}{W}{W}", "type_line": "Enchantment", "oracle_text": "As long as you control seven or more enchantments, creatures you control have flying and vigilance.\nWhenever you cast an enchantment spell, create a white Spirit Cleric creature token with \"This token's power and toughness are each equal to the number of Spirits you control.\"", "colors": ["W"], "color_identity": ["W"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  "Mutable Explorer": {"name": "Mutable Explorer", "mana_cost": "{2}{G}", "type_line": "Creature — Shapeshifter", "oracle_text": "Changeling (This card is every creature type.)\nWhen this creature enters, create a tapped Mutavault token. (It's a land with \"{T}: Add {C}\" and \"{1}: This token becomes a 2/2 creature with all creature types until end of turn. It's still a land.\")", "colors": ["G"], "color_identity": ["G"], "keywords": ["Changeling"], "power": "1", "toughness": "1", "cmc": 3.0, "layout": "normal"},
  "Storm of Saruman": {"name": "Storm of Saruman", "mana_cost": "{4}{U}{U}", "type_line": "Enchantment", "oracle_text": "Ward {3}\nWhenever you cast your second spell each turn, copy it, except the copy isn't legendary. You may choose new targets for the copy. (A copy of a permanent spell becomes a token.)", "colors": ["U"], "color_identity": ["U"], "keywords": ["Ward"], "cmc": 6.0, "layout": "normal"},
  "Take the Bait": {"name": "Take the Bait", "mana_cost": "{2}{R}{W}", "type_line": "Instant", "oracle_text": "Cast this spell only during combat on an opponent's turn.\nPrevent all combat damage that would be dealt to you and planeswalkers you control this turn. Untap all attacking creatures and goad them. After this phase, there is an additional combat phase.", "colors": ["R", "W"], "color_identity": ["R", "W"], "keywords": ["Goad"], "cmc": 4.0, "layout": "normal"},
  "Teferi, Hero of Dominaria": {"name": "Teferi, Hero of Dominaria", "mana_cost": "{3}{W}{U}", "type_line": "Legendary Planeswalker — Teferi", "oracle_text": "+1: Draw a card. At the beginning of the next end step, untap up to two lands.\n−3: Put target nonland permanent into its owner's library third from the top.\n−8: You get an emblem with \"Whenever you draw a card, exile target permanent an opponent controls.\"", "colors": ["U", "W"], "color_identity": ["U", "W"], "keywords": [], "loyalty": "4", "cmc": 5.0, "layout": "normal"},
  "World at War": {"name": "World at War", "mana_cost": "{3}{R}{R}", "type_line": "Sorcery", "oracle_text": "After the second main phase this turn, there's an additional combat phase followed by an additional main phase. At the beginning of that combat, untap all creatures that attacked this turn.\nRebound (If you cast this spell from your hand, exile it as it resolves. At the beginning of your next upkeep, you may cast this card from exile without paying its mana cost.)", "colors": ["R"], "color_identity": ["R"], "keywords": ["Rebound"], "cmc": 5.0, "layout": "normal"},
};
// end fixtures
/** The printed card (oracle data), as a new object. */
const real = (name, x = {}) => ({ id: `y${++uid}`, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal', ...structuredClone(REAL[name]), color_identity: [], ...x });
const put = (t, i, name, zone = 'battlefield') => mk(t, i, zone, real(name));
const auto = name => { const u = supported(real(name)).unsupported.filter(x => !(/^Static: This spell can't be countered/.test(x) || /^Static: Changeling/.test(x) || (/^Static/.test(x) && /Instant|Sorcery/.test(REAL[name].type_line)))); check(`${name}: automatic`, !u.length, u.join(' | ')); };
/** Play combat on to the next main phase (no blocks). */
const finish = t => { for (let n = 0; n < 40 && /combat|declare|damage/.test(t.game.phase); n++) { settle(t); if (t.game.flow.blocks?.pending?.length) t.game.flow.blocks.pending.slice().forEach(id => t.do(t.game.players.findIndex(p => p.playerId === id), { type: 'block', assignments: [] })); else if (t.game.flow.priority?.holderId) t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' }); else if (!/combat|declare|damage/.test(t.game.phase)) break; } };
const next = t => { t.do(0, { type: 'next-phase' }); settle(t); };
const castC = (t, c, pick) => { mana(t); const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (r.ok) settle(t, pick); else console.log(`cast: ${r.error}`); return r; };
const castReal = (t, name, pick) => { const c = put(t, 0, name, 'hand'); castC(t, c, pick); return c; };

section('Teferi, Hero of Dominaria and Chandra, Awakened Inferno: emblems');
{
  auto('Teferi, Hero of Dominaria'); auto('Chandra, Awakened Inferno');
  const t = base(); main(t);
  const tef = put(t, 0, 'Teferi, Hero of Dominaria'); tef.counters = { loyalty: 9 };
  const theirs = creature(t, 1, 'Cub'), mine = creature(t, 0, 'Pup');
  const r = activate(t, tef, /emblem/); check('activated', r.ok, r.error);
  check('one emblem', t.P(0).emblems?.length === 1 && live(t, tef).counters.loyalty === 1);
  cast(t, card('Peek', 'Sorcery', 'Draw a card.'));
  check('drawing exiles an opponent’s permanent', zoneOf(t, theirs) === 'exile' && zoneOf(t, mine) === 'battlefield', zoneOf(t, theirs));
}
{
  const t = base(); main(t);
  const ch = put(t, 0, 'Chandra, Awakened Inferno'); ch.counters = { loyalty: 6 };
  const r = activate(t, ch, /emblem/); check('activated', r.ok, r.error);
  check('the opponent has the emblem', t.P(1).emblems?.length === 1 && !t.P(0).emblems?.length);
  const a = life(t, 0), b = life(t, 1);
  t.game.activePlayerId = pid(t, 1); fire(t, { type: 'upkeep', playerId: pid(t, 1), controllerId: pid(t, 1) });
  check('its owner takes 1 in their upkeep', life(t, 1) === b - 1 && life(t, 0) === a, `${life(t, 0)} ${life(t, 1)}`);
  t.game.activePlayerId = pid(t, 0); fire(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('not in yours', life(t, 1) === b - 1 && life(t, 0) === a);
}

section('World at War, All-Out Assault, Dalkovan Encampment, Take the Bait: extra combats');
{
  auto('World at War'); auto('All-Out Assault'); auto('Dalkovan Encampment'); auto('Take the Bait');
  const t = base(); const bear = creature(t, 0, 'Cub'), idle = creature(t, 0, 'Lazy'); idle.tapped = true; main(t);
  castReal(t, 'World at War');
  next(t); check('first combat: nothing untaps', live(t, idle).tapped && !(t.game.stack || []).length);
  const r = t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: bear.instanceId, defenderId: pid(t, 1) }] }, t.as(0)); check('attack', r.ok, r.error); settle(t);
  check('second main phase', t.game.phase === 'postcombat-main', t.game.phase);
  check('the attacker is tapped', live(t, bear).tapped);
  next(t); check('an additional combat phase', /combat/.test(t.game.phase), t.game.phase);
  check('attackers of this turn untapped, others not', !live(t, bear).tapped && live(t, idle).tapped);
  next(t); check('then a main phase', t.game.phase === 'postcombat-main', t.game.phase);
  next(t); check('then the end of the turn', t.game.activePlayerId === pid(t, 1) || !/main|combat/.test(t.game.phase), t.game.phase);
}
{
  const t = base(); const bear = creature(t, 0, 'Cub'); main(t);
  castReal(t, 'All-Out Assault');
  check('+1/+1 and deathtouch', effectivePower(live(t, bear), definitionFor(t.game, bear), t.game) === 3 && cardHasKeyword(live(t, bear), definitionFor(t.game, bear), 'Deathtouch', t.game));
  bear.tapped = false; next(t);
  let r = t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: bear.instanceId, defenderId: pid(t, 1) }] }, t.as(0)); settle(t);
  check('attacking untaps your creatures', r.ok && !live(t, bear).tapped);
  check('main phase between the combats', t.game.phase === 'postcombat-main', t.game.phase); next(t);
  r = t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: bear.instanceId, defenderId: pid(t, 1) }] }, t.as(0)); check('second attack', r.ok, r.error); settle(t);
  check('only the next attack untaps', live(t, bear).tapped);
}
{
  const t = base(); const bear = creature(t, 0, 'Cub'); main(t);
  const camp = put(t, 0, 'Dalkovan Encampment'); camp.tapped = false; mana(t);
  const r = activate(t, camp, /Whenever you attack/); check('activated', r.ok, r.error);
  check('no tokens yet', !named(t, 0, 'Warrior').length);
  const b = life(t, 1); next(t); t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: bear.instanceId, defenderId: pid(t, 1) }] }, t.as(0));
  finish(t);
  check('two Warriors attacked too', b - life(t, 1) === 4 && named(t, 0, 'Warrior').length === 2, `${b - life(t, 1)}`);
  t.do(0, { type: 'end-turn' }); settle(t);
  check('sacrificed at the end step', !named(t, 0, 'Warrior').length);
}
{
  const t = base(); const mine = creature(t, 1, 'Cub'), theirs = creature(t, 0, 'Wolf'), pw = mk(t, 1, 'battlefield', card('Walker', 'Legendary Planeswalker — Test', '', { loyalty: '5' })); pw.counters = { loyalty: 5 };
  const c = put(t, 1, 'Take the Bait', 'hand'); mana(t, 1); main(t);
  t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  check('not in a main phase', !t.try(1, { type: 'play', instanceId: c.instanceId }).ok); t.game.flow.priority = null;
  next(t); t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: theirs.instanceId, defenderId: pid(t, 1) }] }, t.as(0));
  const b = life(t, 1);
  mana(t, 1); t.do(1, { type: 'block', assignments: [] });
  for (let n = 0; n < 6 && t.game.flow.priority?.holderId !== pid(t, 1); n++) t.do(0, { type: 'pass' });
  const r = t.try(1, { type: 'play', instanceId: c.instanceId }); check('cast during their combat', r.ok, `${r.error} ${t.game.phase}`); settle(t);
  for (let n = 0; n < 20 && t.game.combatNumber !== 2; n++) { if (t.game.flow.priority?.holderId) t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' }); else settle(t); }
  check('no combat damage to you', life(t, 1) === b);
  check('the attacker is untapped and goaded', !live(t, theirs).tapped && (live(t, theirs).temporaryEffects || []).some(e => e.kind === 'goad' && e.by === pid(t, 1)));
  check('another combat phase', /combat/.test(t.game.phase), t.game.phase);
  check('mine untouched', !(live(t, mine).temporaryEffects || []).length);
}

section('Double Major, Storm of Saruman: a copy that is not legendary');
{
  auto('Double Major'); auto('Storm of Saruman');
  const t = base(); main(t);
  const king = mk(t, 0, 'hand', card('Test King', 'Legendary Creature — Bear', '', { p: '3', t: '3', cost: '{1}' })), dbl = put(t, 0, 'Double Major', 'hand'); mana(t);
  creature(t, 0, 'Pup'); t.do(0, { type: 'play', instanceId: king.instanceId });
  const r = t.try(0, { type: 'play', instanceId: dbl.instanceId }); check('cast in response', r.ok || !!t.decision(), r.error); settle(t);
  const kings = named(t, 0, 'Test King');
  check('two Kings: one token, not legendary', kings.length === 2 && kings.filter(k => k.token).length === 1 && kings.every(k => /Legendary/.test(definitionFor(t.game, k).typeLine) === !k.token), kings.map(k => definitionFor(t.game, k).typeLine).join());
}
{
  const t = base(); main(t); put(t, 0, 'Storm of Saruman');
  cast(t, card('Cub One', 'Legendary Creature — Bear', '', { p: '2', t: '2' })); check('the first spell is not copied', named(t, 0, 'Cub One').length === 1);
  cast(t, card('Cub Two', 'Legendary Creature — Bear', '', { p: '2', t: '2' })); check('the second is', named(t, 0, 'Cub Two').length === 2);
}

section('Hallowed Haunting, Bonny Pall, Mutable Explorer: tokens with their own text');
{
  auto('Hallowed Haunting'); auto('Bonny Pall, Clearcutter'); auto('Mutable Explorer');
  const t = base(); main(t); put(t, 0, 'Hallowed Haunting');
  cast(t, card('Glow', 'Enchantment')); cast(t, card('Glow', 'Enchantment')); creature(t, 0, 'Ghost', 1, 1, 'Creature — Spirit');
  const tok = named(t, 0, 'Spirit Cleric');
  check('two tokens, each 3/3 (three Spirits)', tok.length === 2 && tok.every(c => effectivePower(c, definitionFor(t.game, c), t.game) === 3 && effectiveToughness(c, definitionFor(t.game, c), t.game) === 3), tok.map(c => effectivePower(c, definitionFor(t.game, c), t.game)).join());
}
{
  const t = base(); main(t); for (let i = 0; i < 3; i++) perm(t, 0, 'Test Isle', 'Land', '');
  const bp = put(t, 0, 'Bonny Pall, Clearcutter'); enter(t, bp);
  const beau = named(t, 0, 'Beau')[0]; const P = () => effectivePower(beau, definitionFor(t.game, beau), t.game);
  const lands = bf(t, 0).filter(c => /Land/.test(definitionFor(t.game, c).typeLine)).length;
  check('Beau counts your lands', beau && P() === lands && /Legendary/.test(definitionFor(t.game, beau).typeLine), `${P()} ${lands}`);
  const inGy = mk(t, 0, 'graveyard', LAND()); const h = hand(t);
  attack(t, [bp]); check('chosen from hand, the card drawn or the graveyard', asked.some(d => d.options?.some(o => o.id === inGy.instanceId)));
  check('a land came down', bf(t, 0).filter(c => /Land/.test(definitionFor(t.game, c).typeLine)).length === lands + 1, `${h} ${hand(t)}`);
}
{
  const t = base(); main(t); const ex = put(t, 0, 'Mutable Explorer'); enter(t, ex);
  const mv = named(t, 0, 'Mutavault')[0]; check('a tapped Mutavault token', mv?.tapped && mv.token && /Land/.test(definitionFor(t.game, mv).typeLine));
  mv.tapped = false; mana(t); const r = activate(t, mv, /2\/2/); check('animates', r.ok, r.error);
  const d = definitionFor(t.game, live(t, mv)); check('a 2/2 land creature', effectivePower(live(t, mv), d, t.game) === 2 && /Land/.test(d.typeLine), d.typeLine);
  check('it taps for {C}', abilityRows(t.game, t.P(0), live(t, mv)).some(x => /Add \{C\}/.test(x.ability.text)));
}

done();
