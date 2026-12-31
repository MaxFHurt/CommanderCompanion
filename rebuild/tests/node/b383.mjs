// b203A: popular by-hand cards (batch 93, agent A).   node tests/node/b383.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(383);
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport, spellSupport } from '../../src/engine/abilities.js';
import { librarySearchSpec, searchFilter } from '../../src/game/library-search.js';
import { defOf } from '../../src/game/helpers.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { abilityRows } from '../../src/game/legal.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';

let uid = 0;
const card = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.pt?.[0] ?? null, toughness: x.pt?.[1] ?? null, loyalty: x.loyalty, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function put(t, i, s, zone = 'battlefield') {
  const d = scryfallToDefinition(s), id = `b382-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const p = t.P(i), c = p.deck.remainingLibrary.pop();
  Object.assign(c, { definitionId: id, zone, controllerId: p.playerId, ownerId: p.playerId, enteredTurn: 0, controlSinceTurn: 0, counters: d.loyalty ? { loyalty: Number(d.loyalty) } : {}, temporaryEffects: [] });
  const z = zone === 'library' ? p.deck.remainingLibrary : p.deck[zone];
  if (zone === 'library') z.unshift(c); else z.push(c);
  return c;
}
function setup(n = 3) {
  const t = newGame(Array(n).fill('simic')); t.keepAll(); t.autoPass = false;
  for (const p of t.game.players) { p.deck.hand.splice(0).forEach(c => { c.zone = 'graveyard'; }); p.deck.graveyard.splice(0).forEach(c => { c.zone = 'library'; p.deck.remainingLibrary.push(c); }); }
  return t;
}
/** Answers every question; `a` maps a part of the key to an answer (or a function of the decision). Returns the questions asked. */
function settle(t, a = {}) {
  const asked = [];
  for (let n = 0; n < 80; n++) {
    flowSettle(t.game); t.passAll();
    const d = t.decision();
    if (!d) break;
    asked.push(d);
    let v;
    for (const [k, x] of Object.entries(a)) if (d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.allowNone ? null : d.options?.find(o => !o.disabled)?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
  }
  return asked;
}
const mana = (t, i) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(i).playerId, color: c, delta: 20, amount: 20 }); };
const enter = (t, i, s, a) => { const c = put(t, i, s, 'hand'); t.edit({ kind: 'move', instanceId: c.instanceId, to: 'battlefield' }); c.asked = settle(t, a); return c; };
const cast = (t, i, s, a) => { const c = put(t, i, s, 'hand'); mana(t, i); const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(i)); if (!r.ok) throw new Error(`${s.name}: ${r.error}`); c.asked = settle(t, a); return c; };
const activate = (t, i, c, re, a) => { mana(t, i); const row = abilityRows(t.game, t.P(i), c).find(x => re.test(x.ability.text || x.ability.label || '')); if (!row) throw new Error(`no ability ${re}`); const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(i)); if (!r.ok) throw new Error(`activate: ${r.error}`); return settle(t, a); };
const zoneOf = (t, c) => t.game.players.flatMap(p => Object.entries(p.deck).filter(([, z]) => Array.isArray(z) && z.some(x => x.instanceId === c.instanceId)).map(([z]) => z))[0];

const land = (name, types, x) => card(name, `${x?.basic ? 'Basic ' : ''}Land — ${types}`, '', x);
const PLAINS = land('Plains', 'Plains', { basic: true }), ISLAND = land('Island', 'Island', { basic: true }), FOREST = land('Forest', 'Forest', { basic: true }), MOUNTAIN = land('Mountain', 'Mountain', { basic: true });
const SHOCK = land('Stomping Ground', 'Mountain Forest'), WASTE = card('Test Waste', 'Land', '');
const GOBLIN = card('Test Goblin', 'Creature — Goblin', '', { mv: 2, pt: ['2', '2'] });
const BEAR = card('Test Bear', 'Creature — Bear', '', { mv: 4, pt: ['4', '4'] });
const SHAPE = card('Test Shapeshifter', 'Creature — Shapeshifter', 'Changeling', { mv: 3, pt: ['1', '1'], keywords: ['Changeling'] });
const PEBBLE = card('Test Pebble', 'Artifact', '', { mv: 1 }), ROCK = card('Test Rock', 'Artifact', '', { mv: 3 });

/** A library holding only these cards. */
function library(t, i, list) {
  const p = t.P(i);
  p.deck.remainingLibrary.splice(0, p.deck.remainingLibrary.length - list.length).forEach(c => { c.zone = 'exile'; p.deck.exile.push(c); });
  const rows = p.deck.remainingLibrary;
  list.forEach((s, n) => { const d = scryfallToDefinition(s), id = `b382-lib-${++uid}`; t.game.cardDefinitions[id] = { ...d, definitionId: id }; rows[n].definitionId = id; });
}
function game(list) { const t = setup(2); for (const i of [0, 1]) library(t, i, []); const spare = []; return { t, stock: () => { const p = t.P(0); while (p.deck.remainingLibrary.length < list.length) { const c = p.deck.exile.pop(); c.zone = 'library'; p.deck.remainingLibrary.push(c); } library(t, 0, list); } }; }
const nameOf = (t, c) => defOf(t.game, c)?.name;
const bfNames = t => t.P(0).deck.battlefield.map(c => nameOf(t, c)), handNames = t => t.P(0).deck.hand.map(c => nameOf(t, c));
const found = (t, n) => t.P(0).deck.battlefield.find(c => nameOf(t, c) === n);

const names = (t, i, z) => t.P(i).deck[z].map(c => nameOf(t, c));
const auto = s => { const d = scryfallToDefinition(s); check(`${s.name} is automatic`, analyzeDefinitionSupport({ ...d, definitionId: 'a' }).fullyAutomated, JSON.stringify(analyzeDefinitionSupport({ ...d, definitionId: 'a' }).unsupported)); };
const BOLT = card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.', { cost: '{R}', mv: 1 });
const BIG = card('Test Giant', 'Creature — Giant', '', { cost: '{6}', mv: 6, pt: ['6', '6'] });
const VAMP = card('Test Squire', 'Creature — Human', '', { cost: '{2}', mv: 2, pt: ['2', '2'] });

section('Mind Grind');
{
  const s = card('Mind Grind', 'Sorcery', "Each opponent reveals cards from the top of their library until they reveal X land cards, then puts all cards revealed this way into their graveyard. X can't be 0.", { cost: '{X}{U}{B}' });
  const t = setup(2); library(t, 1, [BEAR, FOREST, BEAR, FOREST, BEAR]);
  const c = cast(t, 0, s, { x: 2 });
  check('X is at least 1', c.asked.find(d => d.key.includes('x'))?.min === 1, JSON.stringify(c.asked.map(d => [d.key, d.min])));
  check('four cards milled, one left', t.P(1).deck.graveyard.length === 4 && names(t, 1, 'remainingLibrary').join() === 'Test Bear', names(t, 1, 'graveyard').join());
}

section('Spend only black mana on X');
{
  const s = card('Consume Spirit', 'Sorcery', 'Spend only black mana on X.\nConsume Spirit deals X damage to any target and you gain X life.', { cost: '{X}{1}{B}' });
  const t = setup(2), c = put(t, 0, s, 'hand');
  for (const [color, n] of [['G', 10], ['B', 3]]) t.edit({ kind: 'mana', playerId: t.P(0).playerId, color, delta: n, amount: n });
  let r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  const before = t.P(1).life; let failed = false;
  try { settle(t, { x: 5, target: () => t.P(1).playerId }); } catch { failed = true; }
  check('X = 5 cannot be paid with two spare black mana', failed || t.P(1).life === before, `${t.P(1).life} ${r.error}`);
  const u = setup(2), d = put(u, 0, s, 'hand');
  for (const [color, n] of [['G', 10], ['B', 3]]) u.edit({ kind: 'mana', playerId: u.P(0).playerId, color, delta: n, amount: n });
  u.ctl.dispatch({ type: 'play', instanceId: d.instanceId }, u.as(0));
  settle(u, { x: 2, target: () => u.P(1).playerId });
  check('X = 2 is paid with black mana', u.P(1).life === 38 && Number(u.P(0).mana?.B || u.P(0).manaPool?.B || 0) === 0, `${u.P(1).life} ${JSON.stringify(u.P(0).mana || u.P(0).manaPool)}`);
  const rats = card('Crypt Rats', 'Creature — Rat', '{X}: This creature deals X damage to each creature and each player. Spend only black mana on X.', { cost: '{2}{B}', pt: ['1', '1'] });
  const v = setup(2), rat = put(v, 0, rats);
  for (const [color, n] of [['G', 10], ['B', 2]]) v.edit({ kind: 'mana', playerId: v.P(0).playerId, color, delta: n, amount: n });
  const row = abilityRows(v.game, v.P(0), rat)[0];
  v.ctl.dispatch({ type: 'activate', instanceId: rat.instanceId, abilityId: row.ability.id }, v.as(0));
  settle(v, { x: 2 });
  check('Crypt Rats: 2 damage to each player, paid in black', v.P(0).life === 38 && v.P(1).life === 38, `${v.P(0).life} ${v.P(1).life}`);
}

section('Dream Harvest, Fevered Suspicion');
{
  const s = card('Dream Harvest', 'Sorcery', 'Each opponent exiles cards from the top of their library until they have exiled cards with total mana value 5 or greater this way. Until end of turn, you may cast cards exiled this way without paying their mana costs.', { cost: '{5}{U}{U}' });
  const t = setup(3); library(t, 1, [FOREST, BEAR, GOBLIN, BEAR]); library(t, 2, [BIG, BEAR]);
  cast(t, 0, s);
  const mine0 = t.P(0).deck.exile.filter(c => c.playPermission);
  check('castable: Bear, Goblin, Giant; not the land', mine0.map(c => nameOf(t, c)).sort().join() === 'Test Bear,Test Giant,Test Goblin', mine0.map(c => nameOf(t, c)).join());
  check('the rest stays in the libraries', t.P(1).deck.remainingLibrary.length === 1 && t.P(2).deck.remainingLibrary.length === 1);
  const f = card('Fevered Suspicion', 'Sorcery', 'Each opponent exiles cards from the top of their library until they exile a nonland card. You may cast any number of spells from among those nonland cards without paying their mana costs.\nRebound', { cost: '{6}{B}{R}', keywords: ['Rebound'] });
  const u = setup(3); library(u, 1, [FOREST, BEAR, GOBLIN]); library(u, 2, [BIG, BEAR]);
  cast(u, 0, f);
  check('both nonland cards are cast now', ['Test Bear', 'Test Giant'].every(n => u.P(0).deck.battlefield.some(c => nameOf(u, c) === n)), names(u, 0, 'battlefield').join());
}

section('Kotis, Arvinox');
{
  const k = card('Kotis, the Fangkeeper', 'Legendary Creature — Zombie Warrior', 'Indestructible\nWhenever Kotis deals combat damage to a player, exile the top X cards of their library, where X is the amount of damage dealt. You may cast any number of spells with mana value X or less from among them without paying their mana costs.', { pt: ['2', '1'], keywords: ['Indestructible'] });
  const t = setup(2), c = put(t, 0, k); library(t, 1, [BEAR, GOBLIN, GOBLIN]);
  queueTriggers(t.game, { type: 'combat-damage-player', sourceId: c.instanceId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2 });
  settle(t);
  check('Goblin (mana value 2) is cast, Bear (4) stays exiled', names(t, 0, 'battlefield').includes('Test Goblin') && names(t, 1, 'exile').includes('Test Bear') && !names(t, 0, 'battlefield').includes('Test Bear'), `${names(t, 0, 'battlefield')} / ${names(t, 1, 'exile')}`);
  check('two cards exiled', t.P(1).deck.remainingLibrary.length === 1);
  const a = card('Arvinox, the Mind Flail', 'Legendary Enchantment Creature — Horror', "Arvinox isn't a creature unless you control three or more permanents you don't own.\nAt the beginning of your end step, exile the bottom card of each opponent's library face down. For as long as those cards remain exiled, you may look at them, you may cast permanent spells from among them, and you may spend mana as though it were mana of any color to cast those spells.", { pt: ['9', '9'] });
  const u = setup(3), x = put(u, 0, a); library(u, 1, [FOREST, BEAR]); library(u, 2, [FOREST, BOLT]);
  queueTriggers(u.game, { type: 'end-step', playerId: u.P(0).playerId, controllerId: u.P(0).playerId });
  u.game.activePlayerId = u.P(0).playerId;
  settle(u);
  const ex = u.P(0).deck.exile.filter(c => c.hiddenExile);
  check('both bottom cards, face down', ex.map(c => nameOf(u, c)).sort().join() === 'Test Bear,Test Bolt', ex.map(c => nameOf(u, c)).join());
  check('only the permanent card may be cast', ex.filter(c => c.playPermission).map(c => nameOf(u, c)).join() === 'Test Bear');
}

section('Gatta and Luzzu');
{
  const s = card('Gatta and Luzzu', 'Legendary Creature — Human Soldier', 'Flash\nWhen Gatta and Luzzu enters, choose target creature you control. If damage would be dealt to that creature this turn, prevent that damage and put that many +1/+1 counters on it.', { cost: '{2}{W}', pt: ['1', '1'], keywords: ['Flash'] });
  const t = setup(2), bear = put(t, 0, BEAR);
  enter(t, 0, s, { target: () => bear.instanceId });
  cast(t, 0, BOLT, { target: () => bear.instanceId });
  const b = t.P(0).deck.battlefield.find(c => c.instanceId === bear.instanceId);
  check('damage becomes counters', b && Number(b.counters['+1/+1']) === 3 && !b.damage, JSON.stringify(b?.counters));
}

section('Sorin, Nissa');
{
  const s = card('Sorin, Vengeful Bloodlord', 'Legendary Planeswalker — Sorin', "During your turn, creatures and planeswalkers you control have lifelink.\n+2: Sorin deals 1 damage to target player or planeswalker.\n−X: Return target creature card with mana value X from your graveyard to the battlefield. That creature is a Vampire in addition to its other types.", { cost: '{2}{W}{B}', loyalty: '4' });
  const t = setup(2), sorin = put(t, 0, s), a = put(t, 0, VAMP, 'graveyard'); put(t, 0, BEAR, 'graveyard');
  const asked = activate(t, 0, sorin, /Vampire/, { x: 2 });
  const offered = asked.flatMap(d => d.options || []).map(o => o.label).join();
  check('only the mana value 2 card is offered', /Squire/.test(offered) && !/Bear/.test(offered), offered);
  const back = t.P(0).deck.battlefield.find(c => c.instanceId === a.instanceId);
  check('it returns as a Vampire', back && /Vampire/.test(defOf(t.game, back).typeLine) && /Human/.test(defOf(t.game, back).typeLine), back && defOf(t.game, back).typeLine);
  const n = card('Nissa, Vital Force', 'Legendary Planeswalker — Nissa', '+1: Untap target land you control. Until your next turn, it becomes a 5/5 Elemental creature with haste. It\'s still a land.\n−3: Return target permanent card from your graveyard to your hand.\n−6: You get an emblem with "Whenever a land you control enters, you may draw a card."', { cost: '{3}{G}{G}', loyalty: '6' });
  const u = setup(2), nissa = put(u, 0, n); library(u, 0, [BEAR, GOBLIN]);
  activate(u, 0, nissa, /emblem/);
  check('an emblem', (u.P(0).emblems || []).length === 1);
  enter(u, 0, FOREST);
  check('a land entering draws a card', u.P(0).deck.hand.length === 1, names(u, 0, 'hand').join());
}

section('Life of the Party, Zoyowa, Icon');
{
  const s = card('Life of the Party', 'Creature — Elemental', "First strike, trample, haste\nWhenever this creature attacks, it gets +X/+0 until end of turn, where X is the number of creatures you control.\nWhen this creature enters, if it's not a token, each opponent creates a token that's a copy of it. The tokens are goaded for the rest of the game.", { cost: '{3}{R}', pt: ['0', '1'], keywords: ['First strike', 'Trample', 'Haste'] });
  const t = setup(3);
  enter(t, 0, s);
  const copies = [1, 2].map(i => t.P(i).deck.battlefield.filter(c => nameOf(t, c) === 'Life of the Party'));
  check('one goaded token for each opponent, no more', copies.every(c => c.length === 1 && c[0].token && c[0].temporaryEffects.some(e => e.kind === 'goad' && e.by === t.P(0).playerId && e.expires === 'forever')), JSON.stringify(copies.map(c => c.length)));

  const z = card("Zoyowa's Justice", 'Instant', 'The owner of target artifact or creature with mana value 1 or greater shuffles it into their library. Then that player discovers X, where X is its mana value.', { cost: '{1}{R}' });
  const v = setup(2), rock = put(v, 1, ROCK); library(v, 1, [FOREST, GOBLIN]);
  const zc = cast(v, 0, z, { target: () => rock.instanceId, 'discover:cast': 'no' });
  check('the owner discovers', zc.asked.some(d => d.key.includes('discover') && d.playerId === v.P(1).playerId) && v.P(0).deck.hand.length === 0 && v.P(1).deck.hand.length === 1, `${zc.asked.map(d => d.key)} ${names(v, 1, 'hand')}`);

  const i = card("Progenitor's Icon", 'Artifact', "As this artifact enters, choose a creature type.\n{T}: Add one mana of any color.\n{T}: The next spell of the chosen type you cast this turn can be cast as though it had flash.", { cost: '{3}' });
  const w = setup(2), icon = put(w, 0, i); icon.chosenCreatureType = 'Goblin';
  const G = { ...GOBLIN, mana_cost: '{2}' };
  const gob = put(w, 0, G, 'hand'), bear = put(w, 0, { ...BEAR, mana_cost: '{4}' }, 'hand'), gob2 = put(w, 0, G, 'hand');
  w.game.activePlayerId = w.P(1).playerId;
  const play = c => { mana(w, 0); return w.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, w.as(0)); };
  check('no flash before', !play(gob).ok);
  activate(w, 0, icon, /flash/);
  check('not for another type', !play(bear).ok);
  const r1 = play(gob); settle(w);
  check('the Goblin can be cast now', r1.ok, r1.error);
  check('only the next one', !play(gob2).ok);
}

section('Hex Magic, Reverse the Polarity, Cyber Conversion');
{
  const h = card('Hex Magic', 'Sorcery — Arcane', 'Exile all the cards from your hand, then draw that many cards. Until the end of your next turn, you may play cards exiled this way.', { cost: '{2}{R}' });
  const t = setup(2); const a = put(t, 0, BEAR, 'hand'), b = put(t, 0, FOREST, 'hand'), hex = put(t, 0, h, 'hand'); library(t, 0, [ISLAND, ISLAND, ISLAND]);
  mana(t, 0); t.ctl.dispatch({ type: 'play', instanceId: hex.instanceId }, t.as(0)); settle(t);
  check('the hand is exiled, playable, and two cards drawn', [a, b].every(c => zoneOf(t, c) === 'exile' && t.P(0).deck.exile.find(x => x.instanceId === c.instanceId).playPermission?.until === 'next-turn') && t.P(0).deck.hand.length === 2, JSON.stringify([[a, b].map(c => [zoneOf(t, c), t.P(0).deck.exile.find(x => x.instanceId === c.instanceId)?.playPermission]), names(t, 0, 'hand')]));

  const r = card('Reverse the Polarity', 'Instant', 'Choose one —\n• Counter all other spells.\n• Switch each creature\'s power and toughness until end of turn.\n• Creatures can\'t be blocked this turn.', { cost: '{1}{U}{U}' });
  const u = setup(2), x = put(u, 1, { ...GOBLIN, mana_cost: '{2}' }, 'hand'), y = put(u, 0, r, 'hand');
  mana(u, 0); mana(u, 1); u.game.activePlayerId = u.P(1).playerId; u.ctl.dispatch({ type: 'play', instanceId: x.instanceId }, u.as(1));
  mana(u, 0); const rr = u.ctl.dispatch({ type: 'play', instanceId: y.instanceId }, u.as(0));
  settle(u, { mode: d => [d.options[0].id] });
  check('the other spell is countered', rr.ok && zoneOf(u, x) === 'graveyard' && zoneOf(u, y) === 'graveyard', `${rr.error} ${zoneOf(u, x)} ${zoneOf(u, y)}`);

  const k = card('Cyber Conversion', 'Instant', "Turn target creature face down. It's a 2/2 Cyberman artifact creature.", { cost: '{U}{U}' });
  const v = setup(2), bear = put(v, 1, BEAR);
  cast(v, 0, k, { target: () => bear.instanceId });
  const c = v.P(1).deck.battlefield.find(z => z.instanceId === bear.instanceId);
  check('face down, a Cyberman artifact creature', c.faceDownKind && /Artifact/.test(defOf(v.game, c).typeLine) && /Cyberman/.test(defOf(v.game, c).typeLine) && nameOf(v, c) !== 'Test Bear', defOf(v.game, c).typeLine);
}

done();
