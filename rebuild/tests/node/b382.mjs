// b202S: "Search your library for …": the plain search reads the whole text exactly (count, filter, destination, shuffle,
// untap) or the ability/spell is compiled elsewhere or resolved by hand.   node tests/node/b382.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(382);
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport, spellSupport } from '../../src/engine/abilities.js';
import { librarySearchSpec, searchFilter } from '../../src/game/library-search.js';
import { defOf } from '../../src/game/helpers.js';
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
/** Pick these names (as many as the question allows), and remember what was offered. */
const pick = (names, seen) => d => { seen.push(d); const out = []; for (const n of names) { const o = d.options.find(x => x.label === n && !out.includes(x.id)); if (o && out.length < d.max) out.push(o.id); } return out; };
const offered = seen => seen[0] ? seen[0].options.map(o => o.label).sort().join(',') : '';

/** Put the permanent out, stock the library, activate its search. */
function fetch(text, type, names, lib, extra = () => {}) {
  const t = setup(2);
  const c = put(t, 0, card("Fetcher", type, text, { pt: /Creature/.test(type) ? ["2", "2"] : undefined }));
  extra(t);
  library(t, 0, lib);
  const seen = [];
  activate(t, 0, c, /search/i, { search: pick(names, seen) });
  return { t, c, seen };
}

section('several lands to the battlefield');
for (const [name, type, text] of [
  ['Burnished Hart', 'Artifact Creature — Elk', '{3}, Sacrifice this creature: Search your library for up to two basic land cards, put them onto the battlefield tapped, then shuffle.'],
  ['Blighted Woodland', 'Land', '{3}{G}, {T}, Sacrifice this land: Search your library for up to two basic land cards, put them onto the battlefield tapped, then shuffle.']
]) {
  const { t, seen } = fetch(text, type, ['Plains', 'Island'], [PLAINS, ISLAND, BEAR, SHOCK]);
  check(`${name}: only basic lands offered, up to two`, offered(seen) === 'Island,Plains' && seen[0].max === 2 && seen[0].min === 0, `${offered(seen)} ${seen[0]?.max}`);
  check(`${name}: both on the battlefield tapped, none in hand`, found(t, 'Plains')?.tapped && found(t, 'Island')?.tapped && !t.P(0).deck.hand.length, `${bfNames(t)} | ${handNames(t)}`);
}

section('Cultivate keeps its split');
{
  const t = setup(2);
  const c = put(t, 0, card('Cultivate', 'Sorcery', 'Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.', { cost: '{2}{G}', mv: 3 }), 'hand');
  library(t, 0, [PLAINS, ISLAND, BEAR]); mana(t, 0);
  const seen = [];
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); check('Cultivate cast', r.ok, r.error);
  settle(t, { search: pick(['Plains', 'Island'], seen) });
  check('one onto the battlefield tapped, the other into hand', found(t, 'Plains')?.tapped && !found(t, 'Island') && handNames(t).includes('Island'), `${bfNames(t)} | ${handNames(t)}`);
}

section('Myriad Landscape: share a land type');
{
  const text = '{2}, {T}, Sacrifice this land: Search your library for up to two basic land cards that share a land type, put them onto the battlefield tapped, then shuffle.';
  const t = setup(2), c = put(t, 0, card('Myriad Landscape', 'Land', text));
  library(t, 0, [PLAINS, ISLAND, FOREST, { ...FOREST, id: 'f2' }]);
  const seen = [];
  activate(t, 0, c, /search/i, { search: pick(['Forest', 'Island'], seen) });
  check('the second choice offers only cards sharing a type with the first', seen.length === 2 && seen[1].options.every(o => o.label === 'Forest') && seen[1].options.length === 1, seen.map(d => d.options.map(o => o.label)).join('/'));
  check('two Forests arrive tapped', bfNames(t).filter(n => n === 'Forest').length === 2 && t.P(0).deck.battlefield.filter(x => nameOf(t, x) === 'Forest').every(x => x.tapped), `${bfNames(t)}`);
}

section('fetch lands and Fabled Passage');
{
  const { t, seen } = fetch('{T}, Pay 1 life, Sacrifice this land: Search your library for a Mountain or Forest card, put it onto the battlefield, then shuffle.', 'Land', ['Stomping Ground'], [PLAINS, ISLAND, SHOCK, MOUNTAIN, BEAR]);
  check('Wooded Foothills offers Mountains and Forests only', offered(seen) === 'Mountain,Stomping Ground', offered(seen));
  check('it arrives untapped', found(t, 'Stomping Ground') && !found(t, 'Stomping Ground').tapped);
}
{
  const { t } = fetch('{T}, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.', 'Land', ['Plains'], [PLAINS, BEAR]);
  check('Evolving Wilds: tapped', found(t, 'Plains')?.tapped, `${bfNames(t)}`);
}
for (const [others, tapped] of [[3, false], [1, true]]) {
  const { t } = fetch('{T}, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle. Then if you control four or more lands, untap that land.', 'Land', ['Plains'], [PLAINS, BEAR], t => { for (let n = 0; n < others; n++) put(t, 0, WASTE); });
  check(`Fabled Passage with ${others} other lands: ${tapped ? 'stays tapped' : 'untaps'}`, found(t, 'Plains') && !!found(t, 'Plains').tapped === tapped, String(found(t, 'Plains')?.tapped));
}

section('filters: subtype, mana value, power, name');
{
  const etb = (name, type, text, lib, names) => { const t = setup(2); library(t, 0, lib); const seen = []; enter(t, 0, card(name, type, text, { pt: ['1', '1'] }), { search: pick(names, seen), optional: true }); return { t, seen }; };
  let r = etb('Goblin Matron', 'Creature — Goblin', 'When this creature enters, you may search your library for a Goblin card, reveal that card, put it into your hand, then shuffle.', [BEAR, GOBLIN, SHAPE, PLAINS], ['Test Goblin']);
  check('Goblin Matron offers Goblins (and a changeling) only', offered(r.seen) === 'Test Goblin,Test Shapeshifter', offered(r.seen));
  check('the Goblin goes to hand', handNames(r.t).join() === 'Test Goblin', `${handNames(r.t)}`);
  r = etb('Trinket Mage', 'Creature — Human Wizard', 'When this creature enters, you may search your library for an artifact card with mana value 1 or less, reveal that card, put it into your hand, then shuffle.', [PEBBLE, ROCK, BEAR], ['Test Pebble']);
  check('Trinket Mage offers mana value 1 or less only', offered(r.seen) === 'Test Pebble' && handNames(r.t).join() === 'Test Pebble', `${offered(r.seen)} | ${handNames(r.t)}`);
  r = etb('Imperial Recruiter', 'Creature — Human Advisor', 'When this creature enters, search your library for a creature card with power 2 or less, reveal it, put it into your hand, then shuffle.', [GOBLIN, BEAR, ROCK], ['Test Goblin']);
  check('Imperial Recruiter offers power 2 or less only', offered(r.seen) === 'Test Goblin', offered(r.seen));
  r = etb('Squadron Hawk', 'Creature — Bird', 'When this creature enters, you may search your library for up to three cards named Squadron Hawk, reveal them, put them into your hand, then shuffle.', [card('Squadron Hawk', 'Creature — Bird', ''), card('Squadron Hawk', 'Creature — Bird', ''), BEAR], ['Squadron Hawk', 'Squadron Hawk']);
  check('Squadron Hawk finds the other two by name', handNames(r.t).filter(n => n === 'Squadron Hawk').length === 2, `${offered(r.seen)} | ${handNames(r.t)}`);
}
{
  const s = t => librarySearchSpec(`Search your library for ${t}, reveal it, put it into your hand, then shuffle.`);
  const fits = (t, d) => searchFilter(s(t))(scryfallToDefinition(d));
  check('instant or sorcery', fits('an instant or sorcery card', card('I', 'Instant')) && !fits('an instant or sorcery card', GOBLIN));
  check('artifact creature needs both', fits('an artifact creature card', card('G', 'Artifact Creature — Golem')) && !fits('an artifact creature card', ROCK));
  check('Dragon creature', fits('a Dragon creature card', card('D', 'Creature — Dragon')) && !fits('a Dragon creature card', GOBLIN));
  check('mana value 4 or 5', fits('an artifact card with mana value 4 or 5', card('F', 'Artifact', '', { mv: 5 })) && !fits('an artifact card with mana value 4 or 5', ROCK));
}

section('tutors to the top');
for (const [name, text, who] of [
  ['Vampiric Tutor', 'Search your library for a card, then shuffle and put that card on top. You lose 2 life.', 'Test Rock'],
  ['Worldly Tutor', 'Search your library for a creature card, reveal it, then shuffle and put the card on top.', 'Test Bear']
]) {
  const t = setup(2);
  const c = put(t, 0, card(name, 'Instant', text, { cost: '{B}', mv: 1 }), 'hand');
  library(t, 0, [PLAINS, ISLAND, BEAR, ROCK, GOBLIN, SHAPE]); mana(t, 0);
  const life = t.P(0).life, seen = [];
  t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  settle(t, { search: pick([who], seen) });
  check(`${name}: the card is on top`, nameOf(t, t.P(0).deck.remainingLibrary[0]) === who, `${nameOf(t, t.P(0).deck.remainingLibrary[0])}`);
  if (name === 'Vampiric Tutor') check('Vampiric Tutor: you lose 2 life', t.P(0).life === life - 2, `${life} -> ${t.P(0).life}`);
}

section('to the graveyard: only through compiled effects');
{
  const d = scryfallToDefinition(card('Entomb', 'Instant', 'Search your library for a card, put that card into your graveyard, then shuffle.', { cost: '{B}', mv: 1 }));
  check('Entomb runs as compiled effects, not the plain search', spellSupport(d).supported && spellSupport(d).kind === 'effect' && !librarySearchSpec(d.oracleText), JSON.stringify(spellSupport(d)));
  const t = setup(2);
  const c = put(t, 0, card('Entomb', 'Instant', d.oracleText, { cost: '{B}', mv: 1 }), 'hand');
  library(t, 0, [PLAINS, BEAR, ROCK]); mana(t, 0);
  t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  settle(t, { search: pick(['Test Bear'], []) });
  check('Entomb puts the chosen card into the graveyard', t.P(0).deck.graveyard.some(x => nameOf(t, x) === 'Test Bear') && !handNames(t).includes('Test Bear'), `${handNames(t)}`);
}

section('riders and unread wordings are not run by the plain search');
{
  const text = '{1}, {T}, Remove a wish counter from this artifact: Search your library for a card, put it into your hand, then shuffle. An opponent gains control of this artifact. Activate only during your turn.';
  const d = scryfallToDefinition(card('Wishclaw Talisman', 'Artifact', text));
  check('Wishclaw Talisman is by hand (the control change would be dropped)', !analyzeDefinitionSupport(d).fullyAutomated);
  for (const s of [
    'a Forest card and a Plains card, put them onto the battlefield tapped, then shuffle.',
    'a green creature card, put it onto the battlefield, then shuffle.',
    'a creature card with mana value X or less, put it onto the battlefield, then shuffle.',
    'an Equipment card, put it onto the battlefield, attach it to a creature you control, then shuffle.',
    'up to four land cards with different names and reveal them.',
    'a Gate card, put it onto the battlefield, then shuffle. If you control ten or more Gates with different names, you win the game.'
  ]) check(`not read: ${s}`, !librarySearchSpec(`Search your library for ${s}`));
}

done();
