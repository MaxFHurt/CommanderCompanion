// Card rules batch 79 (agent C): each new wording played through the real game (effects-b189C.js).
//   node tests/node/b343.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(343);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword, resolveCombat } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';
import { cleanupB189C } from '../../src/engine/effects-b189C.js';
import { syncAttachments } from '../../src/game/attachments.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b189C-def-${++uid}`;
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
/** The audit's view: spells are read as cast (castText); the statics of instants, sorceries and level bands are not gaps. */
const supported = s => {
  const d = scryfallToDefinition(s), spell = /Instant|Sorcery/.test(d.typeLine);
  return analyzeDefinitionSupport(spell ? { ...d, oracleText: castText(d.oracleText) } : d).unsupported.filter(x => !x.startsWith('Static:'));
};
const opt = (d, id) => d.options?.find(o => o.id === id)?.id;

const live = (t, c) => locateCardInGame(t.game, c.instanceId)?.card;
const ability = (t, c, match) => abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
const oppStackSpell = () => null;
// The real card texts (oracle data).
const ORACLE = [
  {"name": "Pestilent Haze", "mana_cost": "{1}{B}{B}", "type_line": "Sorcery", "oracle_text": "Choose one —\n• All creatures get -2/-2 until end of turn.\n• Remove two loyalty counters from each planeswalker.", "colors": ["B"], "keywords": [], "cmc": 3.0, "layout": "normal"},
  {"name": "Skulking Killer", "mana_cost": "{3}{B}", "type_line": "Creature — Vampire Assassin", "oracle_text": "When this creature enters, target creature an opponent controls gets -2/-2 until end of turn if that opponent controls no other creatures.", "colors": ["B"], "keywords": [], "power": "4", "toughness": "2", "cmc": 4.0, "layout": "normal"},
  {"name": "Rakdos Riteknife", "mana_cost": "{2}", "type_line": "Artifact — Equipment", "oracle_text": "Equipped creature gets +1/+0 for each blood counter on this Equipment and has \"{T}, Sacrifice a creature: Put a blood counter on Rakdos Riteknife.\"\n{B}{R}, Sacrifice this Equipment: Target player sacrifices a permanent of their choice for each blood counter on this Equipment.\nEquip {2}", "colors": [], "keywords": ["Equip"], "cmc": 2.0, "layout": "normal"},
  {"name": "Venom", "mana_cost": "{1}{G}{G}", "type_line": "Enchantment — Aura", "oracle_text": "Enchant creature\nWhenever enchanted creature blocks or becomes blocked by a non-Wall creature, destroy the other creature at end of combat.", "colors": ["G"], "keywords": ["Enchant"], "cmc": 3.0, "layout": "normal"},
  {"name": "Venomous Fangs", "mana_cost": "{2}{G}", "type_line": "Enchantment — Aura", "oracle_text": "Enchant creature\nWhenever enchanted creature deals damage to a creature, destroy the other creature.", "colors": ["G"], "keywords": ["Enchant"], "cmc": 3.0, "layout": "normal"},
  {"name": "Gemini Engine", "mana_cost": "{6}", "type_line": "Artifact Creature — Construct", "oracle_text": "Whenever this creature attacks, create a colorless Construct artifact creature token named Twin that's attacking. Its power is equal to this creature's power and its toughness is equal to this creature's toughness. Sacrifice the token at end of combat.", "colors": [], "keywords": [], "power": "3", "toughness": "4", "cmc": 6.0, "layout": "normal"},
  {"name": "Donatello's Science Lesson", "mana_cost": "{2}{U}", "type_line": "Instant", "oracle_text": "Tap up to two target creatures. Up to two target players each draw a card.", "colors": ["U"], "keywords": [], "cmc": 3.0, "layout": "normal"},
  {"name": "B'Elanna Torres, Scrapper", "mana_cost": "{1}{U}{R}", "type_line": "Legendary Creature — Klingon Human Artificer", "oracle_text": "Vigilance, trample\n{2}, {T}: Surveil 2, then you may reveal the top card of your library. If an artifact card is revealed this way, draw a card. If you don't draw a card this way, put two +1/+1 counters on B'Elanna Torres.", "colors": ["R", "U"], "keywords": ["Surveil", "Vigilance", "Trample"], "power": "2", "toughness": "2", "cmc": 3.0, "layout": "normal"},
  {"name": "Primordial Ooze", "mana_cost": "{R}", "type_line": "Creature — Ooze", "oracle_text": "This creature attacks each combat if able.\nAt the beginning of your upkeep, put a +1/+1 counter on this creature. Then you may pay {X}, where X is the number of +1/+1 counters on it. If you don't, tap this creature and it deals X damage to you.", "colors": ["R"], "keywords": [], "power": "1", "toughness": "1", "cmc": 1.0, "layout": "normal"},
  {"name": "Fossil Find", "mana_cost": "{R/G}", "type_line": "Sorcery", "oracle_text": "Return a card at random from your graveyard to your hand, then reorder your graveyard as you choose.", "colors": ["G", "R"], "keywords": [], "cmc": 1.0, "layout": "normal"},
  {"name": "Nebuchadnezzar", "mana_cost": "{3}{U}{B}", "type_line": "Legendary Creature — Human Wizard", "oracle_text": "{X}, {T}: Choose a card name. Target opponent reveals X cards at random from their hand. Then that player discards all cards with that name revealed this way. Activate only during your turn.", "colors": ["B", "U"], "keywords": [], "power": "3", "toughness": "3", "cmc": 5.0, "layout": "normal"},
  {"name": "Unnatural Hunger", "mana_cost": "{3}{B}{B}", "type_line": "Enchantment — Aura", "oracle_text": "Enchant creature\nAt the beginning of the upkeep of enchanted creature's controller, this Aura deals damage equal to that creature's power to that player unless they sacrifice another creature of their choice.", "colors": ["B"], "keywords": ["Enchant"], "cmc": 5.0, "layout": "normal"},
  {"name": "Omen of Fire", "mana_cost": "{3}{R}{R}", "type_line": "Instant", "oracle_text": "Return all Islands to their owners' hands. Each player sacrifices a Plains or a white permanent of their choice for each white permanent they control.", "colors": ["R"], "keywords": [], "cmc": 5.0, "layout": "normal"},
  {"name": "Eye of Singularity", "mana_cost": "{3}{W}", "type_line": "World Enchantment", "oracle_text": "When this enchantment enters, destroy each permanent with the same name as another permanent, except for basic lands. They can't be regenerated.\nWhenever a permanent other than a basic land enters, destroy all other permanents with that name. They can't be regenerated.", "colors": ["W"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  {"name": "Scent of Brine", "mana_cost": "{1}{U}", "type_line": "Instant", "oracle_text": "Reveal any number of blue cards in your hand. Counter target spell unless its controller pays {1} for each card revealed this way.", "colors": ["U"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  {"name": "Brine Seer", "mana_cost": "{3}{U}", "type_line": "Creature — Human Wizard", "oracle_text": "{2}{U}, {T}: Reveal any number of blue cards in your hand. Counter target spell unless its controller pays {1} for each card revealed this way.", "colors": ["U"], "keywords": [], "power": "1", "toughness": "1", "cmc": 4.0, "layout": "normal"},
  {"name": "Ashnod's Cylix", "mana_cost": "{2}", "type_line": "Artifact", "oracle_text": "{3}, {T}: Target player looks at the top three cards of their library, puts one of them back on top of their library, then exiles the rest.", "colors": [], "keywords": [], "cmc": 2.0, "layout": "normal"},
  {"name": "Odds // Ends", "mana_cost": "{U}{R} // {3}{R}{W}", "type_line": "Instant // Instant", "colors": ["R", "U", "W"], "keywords": [], "cmc": 7.0, "layout": "split", "card_faces": [{"object": "card_face", "name": "Odds", "mana_cost": "{U}{R}", "type_line": "Instant", "oracle_text": "Flip a coin. If it comes up heads, counter target instant or sorcery spell. If it comes up tails, copy that spell and you may choose new targets for the copy.", "watermark": "izzet", "artist": "Michael Sutfin", "artist_id": "5ce7b3bd-53d2-49e6-b504-37191e8e9b17", "illustration_id": "fbde2923-dc26-46b2-ba32-944a3dc716a0"}, {"object": "card_face", "name": "Ends", "mana_cost": "{3}{R}{W}", "type_line": "Instant", "oracle_text": "Target player sacrifices two attacking creatures of their choice.", "watermark": "boros", "artist": "Michael Sutfin", "artist_id": "5ce7b3bd-53d2-49e6-b504-37191e8e9b17"}]},
  {"name": "Burning of Xinye", "mana_cost": "{4}{R}{R}", "type_line": "Sorcery", "oracle_text": "You destroy four lands you control, then target opponent destroys four lands they control. Then Burning of Xinye deals 4 damage to each creature.", "colors": ["R"], "keywords": [], "cmc": 6.0, "layout": "normal"},
  {"name": "Rohgahh of Kher Keep", "mana_cost": "{2}{B}{B}{R}{R}", "type_line": "Legendary Creature — Kobold", "oracle_text": "At the beginning of your upkeep, you may pay {R}{R}{R}. If you don't, tap Rohgahh and all creatures named Kobolds of Kher Keep, then an opponent gains control of them.\nCreatures you control named Kobolds of Kher Keep get +2/+2.", "colors": ["B", "R"], "keywords": [], "power": "5", "toughness": "5", "cmc": 6.0, "layout": "normal"},
  {"name": "Necromentia", "mana_cost": "{1}{B}{B}", "type_line": "Sorcery", "oracle_text": "Choose a card name other than a basic land card name. Search target opponent's graveyard, hand, and library for any number of cards with that name and exile them. That player shuffles, then creates a 2/2 black Zombie creature token for each card exiled from their hand this way.", "colors": ["B"], "keywords": [], "cmc": 3.0, "layout": "normal"},
  {"name": "Lightning Reflexes", "mana_cost": "{1}{R}", "type_line": "Enchantment — Aura", "oracle_text": "You may cast this spell as though it had flash. If you cast it any time a sorcery couldn't have been cast, the controller of the permanent it becomes sacrifices it at the beginning of the next cleanup step.\nEnchant creature\nEnchanted creature gets +1/+0 and has first strike.", "colors": ["R"], "keywords": ["Enchant"], "cmc": 2.0, "layout": "normal"},
  {"name": "Parapet", "mana_cost": "{1}{W}", "type_line": "Enchantment", "oracle_text": "You may cast this spell as though it had flash. If you cast it any time a sorcery couldn't have been cast, the controller of the permanent it becomes sacrifices it at the beginning of the next cleanup step.\nCreatures you control get +0/+1.", "colors": ["W"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  {"name": "Circle of Confinement", "mana_cost": "{1}{W}", "type_line": "Enchantment", "oracle_text": "When this enchantment enters, exile target creature an opponent controls with mana value 3 or less until this enchantment leaves the battlefield.\nWhenever an opponent casts a Vampire spell with the same name as a card exiled with this enchantment, you gain 2 life.", "colors": ["W"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  {"name": "Ashen Ghoul", "mana_cost": "{3}{B}", "type_line": "Creature — Zombie", "oracle_text": "Haste\n{B}: Return this card from your graveyard to the battlefield. Activate only during your upkeep and only if three or more creature cards are above this card.", "colors": ["B"], "keywords": ["Haste"], "power": "3", "toughness": "1", "cmc": 4.0, "layout": "normal"}];
const oracle = Object.fromEntries(ORACLE.map(c => [c.name, c]));
const real = (name, x = {}) => ({ ...SC(name, 'x', ''), ...oracle[name], id: `y${++uid}`, ...x });
const put = (t, i, zone, name, x) => mk(t, i, zone, real(name, x));
const attack = (t, c, i = 1) => { t.game.combatState = { attackers: [{ instanceId: c.instanceId, defendingPlayerId: pid(t, i) }], blocks: {} }; };
const fill = (t, i, zone, n, type = 'Creature — Bear') => Array.from({ length: n }, (_, k) => mk(t, i, zone, SC(`Filler ${++uid}`, type, '', { p: '1', t: '1' })));


section('every card reads as automatic');
for (const n of Object.keys(oracle)) check(`supported: ${n}`, !supported(real(n)).length, supported(real(n)).join(' | '));

const creatureDef = (t, c) => definitionFor(t.game, c);
const upkeep = (t, i = 0, pick) => { t.game.activePlayerId = pid(t, i); t.game.phase = 'upkeep'; fire(t, { type: 'upkeep', playerId: pid(t, i), controllerId: pid(t, i) }, pick); };

section('Pestilent Haze');
{
  const t = base(); main(t);
  const pw = perm(t, 1, 'Walker', 'Legendary Planeswalker — Test', '', { loyalty: '3' }); pw.counters = { loyalty: 3 };
  const low = perm(t, 0, 'Other Walker', 'Legendary Planeswalker — Test', '', { loyalty: '2' }); low.counters = { loyalty: 2 };
  const bear = creature(t, 1, 'Cub', 3, 3);
  cast(t, real('Pestilent Haze'), d => { const o = d.options?.find(x => /loyalty/i.test(`${x.label} ${x.sub || ''}`)); return o ? [o.id] : undefined; });
  check('each planeswalker loses two loyalty counters', live(t, pw)?.counters.loyalty === 1 && !has(bf(t, 0), low), JSON.stringify([live(t, pw)?.counters, asked.map(a => a.kind)]));
  check('creatures are untouched by that mode', effectiveToughness(live(t, bear), creatureDef(t, live(t, bear)), t.game) === 3);
}
section('Skulking Killer');
{
  const t = base(); main(t); const k = put(t, 0, 'battlefield', 'Skulking Killer'); const a = creature(t, 1, 'Lonely', 3, 3);
  enter(t, k);
  check('the only creature of that opponent gets -2/-2', effectivePower(live(t, a), creatureDef(t, live(t, a)), t.game) === 1);
  const u = base(); main(u); const k2 = put(u, 0, 'battlefield', 'Skulking Killer'); const b = creature(u, 1, 'One', 3, 3); const c2 = creature(u, 1, 'Two', 3, 3);
  enter(u, k2);
  check('nothing happens when they control another creature', [b, c2].every(x => effectivePower(live(u, x), creatureDef(u, live(u, x)), u.game) === 3));
}
section('Rakdos Riteknife');
{
  const t = base(); main(t); const k = put(t, 0, 'battlefield', 'Rakdos Riteknife'); k.counters = { blood: 2 };
  const things = [creature(t, 1, 'A'), creature(t, 1, 'B'), creature(t, 1, 'C')]; mana(t);
  const r = activate(t, k, /sacrifices a permanent/, d => d.kind === 'choose-one' && d.options.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined);
  check('the player sacrifices one permanent for each blood counter', r.ok && things.filter(x => has(bf(t, 1), x)).length === 1 && has(gy(t, 0), k), r.error || String(things.filter(x => has(bf(t, 1), x)).length));
  const u = base(); main(u); const k2 = put(u, 0, 'battlefield', 'Rakdos Riteknife'); const host = creature(u, 0, 'Host'), food = creature(u, 0, 'Food');
  k2.attachedTo = host.instanceId; k2.counters = { blood: 2 }; syncAttachments(u.game);
  check('the equipped creature gets +1/+0 for each blood counter', effectivePower(live(u, host), creatureDef(u, live(u, host)), u.game) === 4, String(effectivePower(live(u, host), creatureDef(u, live(u, host)), u.game)));
  k2.counters = {};
  const row = abilityRows(u.game, u.P(0), live(u, host)).find(x => /blood counter/.test(x.ability.text));
  if (row) { const res = u.ctl.dispatch({ type: 'activate', instanceId: host.instanceId, abilityId: row.ability.id }, u.as(0)); if (res.ok) settle(u, d => d.options?.some(o => o.id === food.instanceId) ? food.instanceId : undefined); }
  check('the equipped creature’s granted ability puts the blood counter on the Equipment', live(u, k2)?.counters?.blood === 1, JSON.stringify([!!row, live(u, k2)?.counters, live(u, host)?.counters]));
}
section('Venomous Fangs');
{
  const t = base(); main(t); const host = creature(t, 0, 'Biter', 1, 5), big = creature(t, 1, 'Big', 1, 9); const a = put(t, 0, 'battlefield', 'Venomous Fangs'); a.attachedTo = host.instanceId;
  fire(t, { type: 'combat-damage-creature', sourceId: host.instanceId, definitionId: host.definitionId, controllerId: pid(t, 0), targetId: big.instanceId, amount: 1 });
  check('the damaged creature is destroyed', !has(bf(t, 1), big) && has(bf(t, 0), host) && has(bf(t, 0), a));
}
section('Venom');
{
  const t = base(); main(t); const host = creature(t, 0, 'Biter', 1, 5), big = creature(t, 1, 'Big', 1, 9), wall = creature(t, 1, 'Stone', 0, 9, 'Creature — Wall'); const a = put(t, 0, 'battlefield', 'Venom'); a.attachedTo = host.instanceId;
  fire(t, { type: 'blocks', blockerId: wall.instanceId, attackerId: host.instanceId, sourceId: wall.instanceId, controllerId: pid(t, 1) });
  fire(t, { type: 'blocks', blockerId: big.instanceId, attackerId: host.instanceId, sourceId: big.instanceId, controllerId: pid(t, 1) });
  check('nothing is destroyed yet', has(bf(t, 1), big) && has(bf(t, 1), wall));
  fire(t, { type: 'end-combat', playerId: pid(t, 0), activePlayerId: pid(t, 0) });
  t.game.phase = 'end-combat'; settle(t);
  check('at end of combat the non-Wall blocker is destroyed, the Wall is not', !has(bf(t, 1), big) && has(bf(t, 1), wall) && has(bf(t, 0), host), JSON.stringify([has(bf(t, 1), big), has(bf(t, 1), wall), t.game.delayedTriggers]));
}
section('Gemini Engine');
{
  const t = base(); main(t); const g = put(t, 0, 'battlefield', 'Gemini Engine'); g.counters = { '+1/+1': 1 }; attack(t, g); t.game.phase = 'declare-attackers';
  fire(t, { type: 'attacks', sourceId: g.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1), definitionId: g.definitionId });
  const twin = bf(t, 0).find(c => c.token);
  check('a Twin with the Engine’s power and toughness, attacking', !!twin && creatureDef(t, twin).name === 'Twin' && effectivePower(twin, creatureDef(t, twin), t.game) === 4 && effectiveToughness(twin, creatureDef(t, twin), t.game) === 5 && (t.game.combatState.attackers || []).some(x => x.instanceId === twin.instanceId), JSON.stringify(twin && [creatureDef(t, twin)]));
  fire(t, { type: 'end-combat', playerId: pid(t, 0), activePlayerId: pid(t, 0) });
  check('the token is sacrificed at end of combat', !bf(t, 0).some(c => c.token) && has(bf(t, 0), g));
}
section('Donatello’s Science Lesson');
{
  const t = base(); main(t); const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'); fill(t, 0, 'library', 3); fill(t, 1, 'library', 3);
  const h0 = hand(t, 0), h1 = hand(t, 1);
  cast(t, real("Donatello's Science Lesson"), d => d.kind === 'choose-many' ? d.options.map(o => o.id).slice(0, d.max) : undefined);
  check('the creatures are tapped and both players draw', live(t, a).tapped && live(t, b).tapped && hand(t, 0) === h0 + 1 && hand(t, 1) === h1 + 1, JSON.stringify([hand(t, 0) - h0, hand(t, 1) - h1]));
}
section('B’Elanna Torres, Scrapper');
{
  const run = (type, reveal) => {
    const t = base(); main(t); const c = put(t, 0, 'battlefield', "B'Elanna Torres, Scrapper");
    top(t, 0, [SC('Top A', type, ''), SC('Top B', type, '')]); const h = hand(t); mana(t);
    const r = activate(t, c, /Surveil/, d => d.kind === 'arrange' ? { top: d.cards.map(x => x.id), other: [] } : d.options?.some(o => o.id === 'yes') ? (reveal ? 'yes' : 'no') : undefined);
    return { r, drew: hand(t) - h, counters: live(t, c).counters?.['+1/+1'] || 0 };
  };
  const a = run('Artifact', true), b = run('Land', true), c = run('Artifact', false);
  check('a revealed artifact is drawn, no counters', a.r.ok && a.drew === 1 && a.counters === 0, JSON.stringify(a));
  check('a revealed non-artifact gives two counters', b.drew === 0 && b.counters === 2, JSON.stringify(b));
  check('not revealing gives two counters', c.drew === 0 && c.counters === 2, JSON.stringify(c));
}
section('Ashen Ghoul');
{
  const t = base(); t.game.activePlayerId = pid(t, 0); t.game.phase = 'upkeep';
  const g = put(t, 0, 'graveyard', 'Ashen Ghoul'); fill(t, 0, 'graveyard', 2); mana(t);
  check('not with two creature cards above it', !activate(t, g, /Return this card/).ok);
  fill(t, 0, 'graveyard', 1); t.game.phase = 'precombat-main';
  check('not outside your upkeep', !activate(t, g, /Return this card/).ok);
  t.game.phase = 'upkeep'; const r = activate(t, g, /Return this card/);
  check('it returns with three above it, in your upkeep', r.ok && has(bf(t, 0), g), r.error);
}
section('Primordial Ooze');
{
  const t = base(); const o = put(t, 0, 'battlefield', 'Primordial Ooze'); mana(t); const l = life(t);
  let prompt = '';
  upkeep(t, 0, d => { if (d.options?.some(x => x.id === 'pay')) { prompt = d.title; return 'pay'; } return undefined; });
  check('paying {1} for one counter keeps it untapped with no damage', live(t, o).counters['+1/+1'] === 1 && !live(t, o).tapped && life(t) === l && /\{1\}/.test(prompt), prompt);
  upkeep(t, 0, d => { if (d.options?.some(x => x.id === 'pay')) { prompt = d.title; return 'no'; } return undefined; });
  check('not paying taps it and it deals 2 damage to you', live(t, o).counters['+1/+1'] === 2 && live(t, o).tapped && life(t) === l - 2 && /\{2\}/.test(prompt), `${prompt} ${l - life(t)}`);
}
section('Fossil Find');
{
  const t = base(); main(t); const c = fill(t, 0, 'graveyard', 1)[0]; const h = hand(t);
  cast(t, real('Fossil Find', { mana_cost: '{G}' }));
  check('the card in the graveyard comes back', has(t.P(0).deck.hand, c) && hand(t) === h + 1);
}
section('Nebuchadnezzar');
{
  const t = base(); main(t); const n = put(t, 0, 'battlefield', 'Nebuchadnezzar'); mana(t);
  const hit = [mk(t, 1, 'hand', BEAR('Doomed')), mk(t, 1, 'hand', BEAR('Doomed'))], safe = mk(t, 1, 'hand', BEAR('Spared'));
  const r = activate(t, n, /card name/i, d => d.kind === 'number' ? 3 : d.kind === 'text' ? 'doomed' : d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined);
  check('X cards are revealed and the named ones discarded', r.ok && hit.every(c => has(gy(t, 1), c)) && has(t.P(1).deck.hand, safe), r.error || JSON.stringify(asked.map(a => a.kind)));
}
section('Unnatural Hunger');
{
  const make = () => { const t = base(); const host = creature(t, 1, 'Host', 3, 3); const a = put(t, 0, 'battlefield', 'Unnatural Hunger'); a.attachedTo = host.instanceId; return { t, host }; };
  { const { t, host } = make(); const food = creature(t, 1, 'Food'); const l = life(t, 1);
    upkeep(t, 1, d => d.options?.some(o => o.id === food.instanceId) ? food.instanceId : undefined);
    check('sacrificing another creature prevents the damage', !has(bf(t, 1), food) && has(bf(t, 1), host) && life(t, 1) === l, `${l - life(t, 1)}`); }
  { const { t } = make(); const l = life(t, 1); upkeep(t, 1);
    check('with nothing to sacrifice that player takes damage equal to its power', life(t, 1) === l - 3, `${l - life(t, 1)}`); }
  { const { t } = make(); const l = life(t, 1), l0 = life(t, 0); upkeep(t, 0);
    check('nothing on your own upkeep', life(t, 1) === l && life(t, 0) === l0); }
}
section('Omen of Fire');
{
  const t = base(); main(t);
  const isle = perm(t, 1, 'Island', 'Basic Land — Island', ''), plains = perm(t, 1, 'Plains', 'Basic Land — Plains', '');
  const white = creature(t, 1, 'Angel', 4, 4, 'Creature — Angel', { colors: ['W'] }), green = creature(t, 1, 'Elf');
  cast(t, real('Omen of Fire'), d => d.options?.some(o => o.id === plains.instanceId) ? [plains.instanceId] : undefined);
  check('Islands go back, one Plains or white permanent is sacrificed for one white permanent', has(t.P(1).deck.hand, isle) && !has(bf(t, 1), plains) && has(bf(t, 1), white) && has(bf(t, 1), green), JSON.stringify(bf(t, 1).map(c => creatureDef(t, c).name)));
}
section('Burning of Xinye');
{
  const t = base(); main(t);
  const mine = Array.from({ length: 5 }, (_, i) => perm(t, 0, `M${i}`, 'Land', '')), theirs = Array.from({ length: 5 }, (_, i) => perm(t, 1, `T${i}`, 'Land', ''));
  const bear = creature(t, 1, 'Cub', 2, 4);
  cast(t, real('Burning of Xinye'), d => d.kind === 'choose-many' ? d.options.map(o => o.id).slice(0, d.max) : d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined);
  check('four lands each are destroyed and each creature takes 4', mine.filter(c => has(bf(t, 0), c)).length === 1 && theirs.filter(c => has(bf(t, 1), c)).length === 1 && !has(bf(t, 1), bear), JSON.stringify([mine.filter(c => has(bf(t, 0), c)).length, theirs.filter(c => has(bf(t, 1), c)).length]));
}
section('Eye of Singularity');
{
  const t = base(); main(t); const a = creature(t, 0, 'Twinned'), b = creature(t, 1, 'Twinned'), c = creature(t, 1, 'Single');
  const f1 = perm(t, 0, 'Forest', 'Basic Land — Forest', ''), f2 = perm(t, 1, 'Forest', 'Basic Land — Forest', '');
  const e = put(t, 0, 'battlefield', 'Eye of Singularity'); enter(t, e);
  check('permanents that share a name are destroyed, basic lands and single names stay', !has(bf(t, 0), a) && !has(bf(t, 1), b) && has(bf(t, 1), c) && has(bf(t, 0), f1) && has(bf(t, 1), f2) && has(bf(t, 0), e));
  const old = creature(t, 1, 'Again'), neu = creature(t, 0, 'Again'); enter(t, neu);
  check('a permanent that enters destroys the others with its name, not itself', !has(bf(t, 1), old) && has(bf(t, 0), neu) && has(bf(t, 1), c));
  const f3 = perm(t, 0, 'Forest', 'Basic Land — Forest', ''); enter(t, f3);
  check('a basic land entering destroys nothing', has(bf(t, 0), f1) && has(bf(t, 1), f2));
}
section('Circle of Confinement');
{
  const t = base(); main(t); const v = creature(t, 1, 'Bloodling', 2, 2, 'Creature — Vampire', { cmc: 2 });
  const e = put(t, 0, 'battlefield', 'Circle of Confinement'); enter(t, e);
  check('the creature is exiled', !has(bf(t, 1), v) && has(t.P(1).deck.exile, v));
  const l = life(t, 0);
  const castBy = (i, name, type) => { const s = mk(t, i, 'graveyard', SC(name, type, '')); fire(t, { type: 'spell-cast', sourceId: s.instanceId, definitionId: s.definitionId, controllerId: pid(t, i), typeLine: type }); };
  castBy(1, 'Other Vampire', 'Creature — Vampire');
  check('another name: no life', life(t, 0) === l);
  castBy(0, 'Bloodling', 'Creature — Vampire');
  check('your own spell: no life', life(t, 0) === l);
  castBy(1, 'Bloodling', 'Creature — Vampire');
  check('an opponent’s Vampire spell with that name: 2 life', life(t, 0) === l + 2, `${life(t, 0) - l}`);
}
for (const spell of ['Scent of Brine', 'Brine Seer']) {
  section(spell);
  for (const [n, funds] of [[2, false], [0, true]]) {
    const t = base(); main(t);
    const theirs = mk(t, 1, 'hand', SC('Big Spell', 'Sorcery', 'You gain 5 life.', { cost: '{1}' }));
    const blues = Array.from({ length: n }, () => mk(t, 0, 'hand', SC(`Blue ${++uid}`, 'Instant', '', { colors: ['U'] })));
    const answerer = spell === 'Brine Seer' ? put(t, 0, 'battlefield', 'Brine Seer') : mk(t, 0, 'hand', real('Scent of Brine'));
    t.game.activePlayerId = pid(t, 1); t.game.phase = 'precombat-main'; mana(t, 0); t.edit({ kind: 'mana', playerId: pid(t, 1), color: 'C', delta: 1, amount: 1 });
    t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
    const cr = t.ctl.dispatch({ type: 'play', instanceId: theirs.instanceId }, t.as(1));
    t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
    const pick = d => d.kind === 'choose-many' ? blues.map(b => b.instanceId) : d.options?.some(o => o.id === 'pay') ? (d.options.find(o => o.id === 'pay').disabled ? 'no' : 'pay') : undefined;
    const l = life(t, 1);
    if (spell === 'Brine Seer') activate(t, answerer, /Reveal/, pick);
    else { const r = t.ctl.dispatch({ type: 'play', instanceId: answerer.instanceId }, t.as(0)); if (r.ok) settle(t, pick); else check('cast', false, r.error); }
    if (n) check('two blue cards revealed: a player with no mana cannot pay {2}, the spell is countered', cr.ok && life(t, 1) === l && has(gy(t, 1), theirs), `${cr.error || ''} ${life(t, 1) - l}`);
    else check('nothing revealed: the cost is {0} and the spell resolves', cr.ok && life(t, 1) === l + 5, `${cr.error || ''} ${life(t, 1) - l}`);
  }
}
section('Ashnod’s Cylix');
{
  const t = base(); main(t); const a = put(t, 0, 'battlefield', "Ashnod's Cylix"); mana(t);
  const cards = top(t, 1, [BEAR('One'), BEAR('Two'), BEAR('Three')]); const ids = lib(t, 1).slice(0, 3).map(c => c.instanceId); const size = lib(t, 1).length;
  const r = activate(t, a, /top three/, d => d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : d.options?.some(o => o.id === ids[1]) ? ids[1] : undefined);
  check('they keep the chosen one on top and the other two are exiled', r.ok && lib(t, 1)[0].instanceId === ids[1] && lib(t, 1).length === size - 2 && t.P(1).deck.exile.length === 2, r.error || JSON.stringify([cards.length, lib(t, 1).length - size]));
}
section('Odds // Ends');
{
  const t = base(); main(t);
  const comp = compileEffectText('Flip a coin. If it comes up heads, counter target instant or sorcery spell. If it comes up tails, copy that spell and you may choose new targets for the copy.', { sourceName: 'Odds // Ends' });
  check('compiles with one spell target', comp.supported && comp.requirements.length === 1 && comp.requirements[0].spellFilter === 'instant|sorcery');
  const seen = new Set();
  for (let n = 0; n < 24 && seen.size < 2; n++) {
    const u = base(); main(u);
    mk(u, 0, 'hand', SC('Holder', 'Instant', 'Draw a card.', { cost: '{1}' }));
    const bolt = mk(u, 1, 'hand', SC('Bolt', 'Sorcery', 'You gain 3 life.', { cost: '{1}' })); mana(u); mana(u, 1);
    u.game.activePlayerId = pid(u, 1); u.game.flow.priority = { holderId: pid(u, 1), passed: [] };
    u.ctl.dispatch({ type: 'play', instanceId: bolt.instanceId }, u.as(1));
    const l = life(u, 0), obj = u.game.stack[u.game.stack.length - 1];
    applyEffects(u.game, pid(u, 0), comp.effects, { [comp.requirements[0].bind]: obj.id });
    const countered = !u.game.stack.some(x => x.id === obj.id), copied = u.game.stack.some(x => x.kind === 'spell-copy');
    if (countered && !copied) seen.add('heads'); else if (copied && !countered) seen.add('tails'); else seen.add(`bad ${l}`);
  }
  check('heads counters the spell, tails copies it', seen.has('heads') && seen.has('tails') && seen.size === 2, [...seen].join(','));
  const u = base(); main(u); const atk = creature(u, 1, 'A'), atk2 = creature(u, 1, 'B'), idle = creature(u, 1, 'C');
  u.game.combatState = { attackers: [atk, atk2].map(c => ({ instanceId: c.instanceId, playerId: pid(u, 1), defenderId: pid(u, 0) })), blocks: {} };
  const ends = compileEffectText('Target player sacrifices two attacking creatures of their choice.', { sourceName: 'Odds // Ends' });
  check('Ends compiles', ends.supported && ends.requirements.some(r => r.kind === 'b189C-ends'));
  cast(u, SC('Ends Alone', 'Instant', 'Target player sacrifices two attacking creatures of their choice.'), d => d.options?.some(o => o.id === pid(u, 1)) ? pid(u, 1) : undefined);
  check('Ends: two attacking creatures are sacrificed, the other stays', !has(bf(u, 1), atk) && !has(bf(u, 1), atk2) && has(bf(u, 1), idle));
}
section('Rohgahh of Kher Keep');
{
  const make = () => { const t = base(); const r = put(t, 0, 'battlefield', 'Rohgahh of Kher Keep'); const k = creature(t, 0, 'Kobolds of Kher Keep', 0, 1, 'Creature — Kobold'); const other = creature(t, 0, 'Bystander'); mana(t); return { t, r, k, other }; };
  { const { t, r, k } = make(); upkeep(t, 0, d => d.options?.some(o => o.id === 'pay') ? 'pay' : undefined);
    check('paying keeps them', has(bf(t, 0), r) && !live(t, r).tapped && (live(t, k).controllerId || pid(t, 0)) === pid(t, 0)); }
  { const { t, r, k, other } = make(); upkeep(t, 0, d => d.options?.some(o => o.id === 'pay') ? 'no' : undefined);
    check('not paying taps them and the opponent gains control', [r, k].every(c => live(t, c).tapped && live(t, c).controllerId === pid(t, 1)) && (live(t, other).controllerId || pid(t, 0)) === pid(t, 0), JSON.stringify([live(t, r).controllerId, live(t, k).controllerId])); }
}
section('Necromentia');
{
  const t = base(); main(t);
  const inHand = mk(t, 1, 'hand', BEAR('Victim')), inGy = mk(t, 1, 'graveyard', BEAR('Victim')), inLib_ = top(t, 1, [BEAR('Victim')])[0], safe = mk(t, 1, 'hand', BEAR('Spared'));
  cast(t, real('Necromentia'), d => d.kind === 'text' ? 'Victim' : d.kind === 'choose-many' ? d.options.map(o => o.id) : d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined);
  const ex = t.P(1).deck.exile;
  check('every copy is exiled, one Zombie for the one from their hand', [inHand, inGy, inLib_].every(c => has(ex, c)) && has(t.P(1).deck.hand, safe) && named(t, 1, 'Zombie').length === 1 && named(t, 0, 'Zombie').length === 0, JSON.stringify([ex.length, named(t, 1, 'Zombie').length]));
}
for (const spell of ['Lightning Reflexes', 'Parapet']) {
  section(spell);
  const aura = spell === 'Lightning Reflexes';
  const play = (myTurn, phase) => {
    const t = base(); const host = creature(t, 0, 'Host'); const c = mk(t, 0, 'hand', real(spell)); mana(t);
    t.game.activePlayerId = pid(t, myTurn ? 0 : 1); t.game.phase = phase; t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
    const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
    if (r.ok) settle(t, d => d.options?.some(o => o.id === host.instanceId) ? host.instanceId : undefined);
    return { t, c, r, host };
  };
  { const { t, c, r } = play(false, 'precombat-main');
    check('it can be cast on an opponent’s turn', r.ok && has(bf(t, 0), c), r.error);
    cleanupB189C(t.game, () => {}, () => {});
    check('it is sacrificed at the next cleanup', !has(bf(t, 0), c) && has(gy(t, 0), c)); }
  { const { t, c, r } = play(true, 'precombat-main');
    cleanupB189C(t.game, () => {}, () => {});
    check('cast at sorcery speed it stays', r.ok && has(bf(t, 0), c), r.error); }
  { const { t, c } = play(false, 'end-step');
    t.game.flow.priority = null; t.game.flow.queue = [];
    t.game.activePlayerId = pid(t, 1); t.game.phase = 'end-step';
    t.ctl.dispatch({ type: 'next-phase' }, t.as(1)); settle(t);
    check('the turn’s own cleanup step sacrifices it', !has(bf(t, 0), c), `${t.game.phase} ${t.game.activePlayerId === pid(t, 0)}`); }
}
done();
