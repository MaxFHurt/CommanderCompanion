// Card rules batch 81 (agent B): each new wording played through the real game (effects-b191B.js).
//   node tests/node/b348.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(348);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText, locateCardInGame } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword, resolveCombat } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b191B-def-${++uid}`;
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
const src = (t, i, name, text, type = 'Enchantment', x = {}) => perm(t, i, name, type, text, x);
const step = (t, i, phase) => { t.game.activePlayerId = pid(t, i); t.game.phase = phase; };
const red = (n = 'Imp') => SC(n, 'Creature — Imp', '', { p: '3', t: '3', colors: ['R'] });
const comp = (text, name) => compileEffectText(text, { sourceName: name });
const fx = (t, text, name, bindings = {}) => { const r = comp(text, name); applyEffects(t.game, pid(t, 0), r.effects, { onEvent: e => queueTriggers(t.game, e), ...bindings }); settle(t); return r; };
const pickName = re => d => d.options?.find?.(o => re.test(o.label))?.id;


const colors = (t, c) => (definitionFor(t.game, c).colors || []).join('');
const typeLine = (t, c) => definitionFor(t.game, c).typeLine;
const say = (m) => d => { for (const [re, v] of m) if (re.test(d.prompt || d.title || '')) return typeof v === 'function' ? v(d) : v; return undefined; };
const kick = (a, b) => say([[/other kicker/, b ? 'kick' : 'no'], [/kicker cost/, a ? 'kick' : 'no']]);

section('Battlemages: each kicker does only its own part');
{
  const txt = 'Kicker {1}{G} and/or {2}{U}\nWhen this creature enters, if it was kicked with its {1}{G} kicker, destroy target creature with flying.\nWhen this creature enters, if it was kicked with its {2}{U} kicker, draw two cards.';
  const sun = () => card('Sunscape Battlemage', 'Creature — Human Wizard', txt, { p: '2', t: '2', cost: '{2}{W}' });
  { const u = analyzeDefinitionSupport(scryfallToDefinition(sun())).unsupported; check('no gap but static notes', u.every(x => x.startsWith('Static:')), u.join(' | ')); }
  for (const [a, b] of [[false, false], [true, false], [false, true], [true, true]]) {
    const t = base(); main(t);
    const bird = creature(t, 1, 'Bird', 1, 1, 'Creature — Bird', { text: 'Flying', keywords: ['Flying'] });
    cast(t, sun(), kick(a, b));
    check(`kickers ${a}/${b}: bird destroyed only with the first`, has(gy(t, 1), bird) === a);
    check(`kickers ${a}/${b}: two cards only with the second`, hand(t) === (b ? 2 : 0), `${hand(t)}`);
    if (!a) check(`kickers ${a}/${b}: no target asked`, !asked.some(d => /creature with flying/i.test(d.prompt || "")), JSON.stringify(asked.map(d => d.prompt)));
    else check('the Battlemage itself is not offered as a flier', asked.filter(d => /creature with flying/i.test(d.prompt || '')).every(d => d.options.length === 1), JSON.stringify(asked.map(d => [d.prompt, d.options?.length])));
  }
  // Ana: tap an untapped creature and it damages its controller by its power
  const ana = card('Ana Battlemage', 'Creature — Human Wizard', 'Kicker {2}{U} and/or {1}{B}\nWhen this creature enters, if it was kicked with its {2}{U} kicker, target player discards three cards.\nWhen this creature enters, if it was kicked with its {1}{B} kicker, tap target untapped creature and that creature deals damage equal to its power to its controller.', { p: '2', t: '2', cost: '{2}{G}' });
  const t = base(); main(t);
  const ogre = creature(t, 1, 'Ogre', 5, 5);
  const l = life(t, 1);
  cast(t, ana, d => /other kicker/.test(d.prompt) ? 'kick' : /kicker cost/.test(d.prompt) ? 'no' : (d.options || []).some(o => o.id === ogre.instanceId) ? ogre.instanceId : undefined);
  check('Ana: ogre tapped', bf(t, 1).find(c => c.instanceId === ogre.instanceId)?.tapped === true);
  check('Ana: its controller takes 5', life(t, 1) === l - 5, `${l} -> ${life(t, 1)}`);
}

section('Shyft');
{
  const t = base(); step(t, 0, 'upkeep');
  const s = perm(t, 0, 'Shyft', 'Creature — Shapeshifter', 'At the beginning of your upkeep, you may have this creature become the color or colors of your choice.', { p: '4', t: '2', colors: ['U'] });
  const up = v => { fire(t, { type: 'upkeep', playerId: pid(t, 0) }, d => d.kind === 'choose-many' ? v : undefined); };
  up(['R', 'G']); check('red and green', colors(t, s) === 'RG', colors(t, s));
  up([]); check('none chosen: stays', colors(t, s) === 'RG', colors(t, s));
  up(['W']); check('now white only', colors(t, s) === 'W', colors(t, s));
}

section('Terraformer and Illusionary Presence');
{
  const t = base(); main(t);
  const tf = perm(t, 0, 'Terraformer', 'Creature — Human Wizard', '{1}: Choose a basic land type. Each land you control becomes that type until end of turn.', { p: '2', t: '2' });
  const l1 = perm(t, 0, 'Test Isle', 'Land', ''), l2 = perm(t, 1, 'Their Isle', 'Land', '');
  mana(t); activate(t, tf, /basic land type/, d => (d.options || []).some(o => o.id === 'Swamp') ? 'Swamp' : undefined);
  check('my land is a Swamp', /Swamp/.test(typeLine(t, l1)), typeLine(t, l1));
  check('theirs is not', !/Swamp/.test(typeLine(t, l2)));
  const t2 = base(); step(t2, 0, 'upkeep');
  const ip = perm(t2, 0, 'Illusionary Presence', 'Creature — Illusion', 'At the beginning of your upkeep, choose a land type. This creature gains landwalk of the chosen type until end of turn.', { p: '2', t: '2' });
  fire(t2, { type: 'upkeep', playerId: pid(t2, 0) }, d => (d.options || []).some(o => o.id === 'Desert') ? 'Desert' : undefined);
  check('desertwalk', cardHasKeyword(bf(t2, 0).find(c => c.instanceId === ip.instanceId), definitionFor(t2.game, ip), 'desertwalk', t2.game));
}

section('Vigean Intuition, Stomping Slabs, Stunted Growth');
{
  const t = base(); main(t);
  const cards = top(t, 0, [BEAR('Aa'), LAND(), BEAR('Bb'), card('Zap', 'Instant')]);
  cast(t, card('Vigean Intuition', 'Instant', 'Choose a card type, then reveal the top four cards of your library. Put all cards of the chosen type revealed this way into your hand and the rest into your graveyard.'), d => (d.options || []).some(o => o.id === 'Creature') ? 'Creature' : undefined);
  check('creatures to hand', has(t.P(0).deck.hand, cards[0]) && has(t.P(0).deck.hand, cards[2]));
  check('the rest to graveyard', has(gy(t), cards[1]) && has(gy(t), cards[3]));
  const slabs = () => card('Stomping Slabs', 'Sorcery', 'Reveal the top seven cards of your library, then put those cards on the bottom of your library in any order. If a card named Stomping Slabs was revealed this way, Stomping Slabs deals 7 damage to any target.');
  for (const found of [true, false]) {
    const t2 = base(); main(t2);
    const seven = top(t2, 0, [BEAR('a'), BEAR('b'), found ? slabs() : BEAR('c'), BEAR('d'), BEAR('e'), BEAR('f'), BEAR('g')]);
    const l = life(t2, 1), n = lib(t2).length;
    cast(t2, slabs(), d => (d.options || []).find(o => o.playerId === pid(t2, 1))?.id);
    check(`Slabs found=${found}: damage`, life(t2, 1) === l - (found ? 7 : 0), `${l} -> ${life(t2, 1)}`);
    check(`Slabs found=${found}: seven went to the bottom`, lib(t2).length === n - 1 && lib(t2).at(-1).instanceId === seven[6].instanceId);
  }
  const t3 = base(); main(t3);
  const hs = [BEAR('one'), BEAR('two'), BEAR('three'), BEAR('four')].map(s => mk(t3, 1, 'hand', s));
  const order = [hs[2], hs[0], hs[3]]; let k = 0;
  cast(t3, card('Stunted Growth', 'Sorcery', 'Target player chooses three cards from their hand and puts them on top of their library in any order.'), d => /top of your library|from the top/.test(d.prompt || '') ? order[k++].instanceId : (d.options || []).find(o => o.playerId === pid(t3, 1))?.id);
  check('three on top in the chosen order', lib(t3, 1).slice(0, 3).map(c => c.instanceId).join() === order.map(c => c.instanceId).join());
  check('the fourth stays in hand', has(t3.P(1).deck.hand, hs[1]) && t3.P(1).deck.hand.length === 1);
}

section('Lammastide Weave, Thought Hemorrhage, Reap Intellect, Quash');
{
  const weave = () => card('Lammastide Weave', 'Instant', 'Choose a card name, then target player mills a card. If a card with the chosen name was milled this way, you gain life equal to its mana value.\nDraw a card.');
  for (const right of [true, false]) {
    const t = base(); main(t);
    const [x] = top(t, 1, [SC('Big Ox', 'Creature — Ox', '', { p: '4', t: '4' })]); t.game.cardDefinitions[x.definitionId].manaValue = 5;
    const l = life(t);
    cast(t, weave(), d => d.kind === 'text' ? (right ? 'Big Ox' : 'Wrong') : (d.options || []).find(o => o.playerId === pid(t, 1))?.id);
    check(`Weave right=${right}: milled`, has(gy(t, 1), x));
    check(`Weave right=${right}: life`, life(t) === l + (right ? 5 : 0), `${l} -> ${life(t)}`);
    check(`Weave right=${right}: draw`, hand(t) === 1, `${hand(t)}`);
  }
  const t = base(); main(t);
  const bolt = () => card('Bolt', 'Instant');
  const h1 = mk(t, 1, 'hand', bolt()), h2 = mk(t, 1, 'hand', bolt()), g1 = mk(t, 1, 'graveyard', bolt()), lb = mk(t, 1, 'library', bolt()), other = mk(t, 1, 'hand', BEAR());
  const l = life(t, 1);
  cast(t, card('Thought Hemorrhage', 'Sorcery', "Choose a nonland card name. Target player reveals their hand. Thought Hemorrhage deals 3 damage to that player for each card with the chosen name revealed this way. Search that player's graveyard, hand, and library for all cards with that name and exile them. Then that player shuffles."), d => d.kind === 'text' ? 'Bolt' : (d.options || []).find(o => o.playerId === pid(t, 1))?.id);
  check('Hemorrhage: 6 damage for two in hand', life(t, 1) === l - 6, `${l} -> ${life(t, 1)}`);
  check('Hemorrhage: all four exiled', [h1, h2, g1, lb].every(c => has(t.P(1).deck.exile, c)));
  check('Hemorrhage: other card kept', has(t.P(1).deck.hand, other));

  const t2 = base(); main(t2);
  const a = mk(t2, 1, 'hand', bolt()), a2 = mk(t2, 1, 'graveyard', bolt()), a3 = mk(t2, 1, 'library', bolt()), b = mk(t2, 1, 'hand', BEAR('Bee')), land = mk(t2, 1, 'hand', LAND());
  cast(t2, card('Reap Intellect', 'Sorcery', "Target opponent reveals their hand. You choose up to X nonland cards from it and exile them. For each card exiled this way, search that player's graveyard, hand, and library for any number of cards with the same name as that card and exile them. Then that player shuffles.", { cost: '{X}{2}{U}{B}' }), d => d.kind === 'number' ? 1 : /hand: exile up to/.test(d.prompt) ? (check('lands are not offered', !d.options.some(o => o.id === land.instanceId)), [a.instanceId]) : /other cards named/.test(d.prompt) ? [a2.instanceId] : (d.options || []).find(o => o.playerId === pid(t2, 1))?.id);
  check('Reap: chosen and picked copy exiled', has(t2.P(1).deck.exile, a) && has(t2.P(1).deck.exile, a2));
  check('Reap: the unpicked copy and others stay', inLib(t2, 1, a3) && has(t2.P(1).deck.hand, b) && has(t2.P(1).deck.hand, land));

  const t3 = base(); main(t3);
  const spell = mk(t3, 1, 'hand', card('Divination', 'Sorcery', 'Draw two cards.', { cost: '{1}' }));
  const c2 = mk(t3, 1, 'library', card('Divination', 'Sorcery', 'Draw two cards.')), c3 = mk(t3, 1, 'hand', card('Divination', 'Sorcery', 'Draw two cards.'));
  const q = mk(t3, 0, 'hand', card('Quash', 'Instant', "Counter target instant or sorcery spell. Search its controller's graveyard, hand, and library for all cards with the same name as that spell and exile them. Then that player shuffles.", { cost: '{1}' }));
  mana(t3); mana(t3, 1); t3.game.activePlayerId = pid(t3, 1);
  t3.game.flow.priority = { holderId: pid(t3, 1), passed: [] };
  const sr = t3.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t3.as(1));
  check('their spell is on the stack', sr.ok && t3.game.stack.length === 1, sr.error);
  if (!t3.game.flow.priority?.holderId || t3.game.flow.priority.holderId !== pid(t3, 0)) t3.game.flow.priority = { holderId: pid(t3, 0), passed: [] };
  const qr = t3.ctl.dispatch({ type: 'play', instanceId: q.instanceId }, t3.as(0));
  check('Quash is cast', qr.ok, qr.error);
  settle(t3);
  check('Quash: countered card and every copy exiled', [spell, c2, c3].every(c => has(t3.P(1).deck.exile, c)), [spell, c2, c3].map(c => locateCardInGame(t3.game, c.instanceId)?.zone).join());
}

section("Shade's Breath, Wojek Apothecary, Yare, Rapid Fire");
{
  const t = base(); main(t);
  const mine = creature(t, 0, 'Cub', 2, 2, 'Creature — Bear', { colors: ['G'] }), theirs = creature(t, 1, 'Cub2', 2, 2);
  const arbor = creature(t, 0, 'Arbor', 1, 1, 'Land Creature — Forest Dryad');
  cast(t, card("Shade's Breath", 'Instant', 'Until end of turn, each creature you control becomes a black Shade and gains "{B}: This creature gets +1/+1 until end of turn."'));
  check('mine is a black Shade', colors(t, mine) === 'B' && /Shade/.test(typeLine(t, mine)) && !/Bear/.test(typeLine(t, mine)), typeLine(t, mine));
  check('theirs is not', !/Shade/.test(typeLine(t, theirs)));
  check('a Forest stays a Forest', /Forest/.test(typeLine(t, arbor)) && !/Dryad/.test(typeLine(t, arbor)), typeLine(t, arbor));
  const now = () => bf(t, 0).find(c => c.instanceId === mine.instanceId);
  mana(t); activate(t, now(), /gets \+1\/\+1/);
  check('the granted pump works', effectivePower(now(), definitionFor(t.game, now()), t.game) === 3);

  const t2 = base(); main(t2);
  const w = perm(t2, 0, 'Wojek Apothecary', 'Creature — Human Cleric', 'Radiance — {T}: Prevent the next 1 damage that would be dealt to target creature and each other creature that shares a color with it this turn.', { p: '1', t: '1', colors: ['W'] });
  const r1 = creature(t2, 1, 'R1', 1, 1, 'Creature — Imp', { colors: ['R'] }), r2 = creature(t2, 0, 'R2', 1, 1, 'Creature — Imp', { colors: ['R'] }), g = creature(t2, 1, 'G1', 1, 1, 'Creature — Elf', { colors: ['G'] });
  activate(t2, w, /Prevent the next 1/, d => (d.options || []).some(o => o.id === r1.instanceId) ? r1.instanceId : undefined);
  applyEffects(t2.game, pid(t2, 0), comp('Test Card deals 1 damage to each creature.').effects, { sourceId: null });
  settle(t2);
  check('both red creatures are shielded', bf(t2, 1).some(c => c.instanceId === r1.instanceId) && bf(t2, 0).some(c => c.instanceId === r2.instanceId));
  check('the green one dies', has(gy(t2, 1), g));

  const t3 = base(); t3.game.activePlayerId = pid(t3, 1); t3.game.phase = 'declare-blockers';
  const blocker = creature(t3, 1, 'Wall', 0, 4);
  t3.game.combatState = { attackers: [], blocks: {} };
  cast(t3, card('Yare', 'Instant', 'Target creature defending player controls gets +3/+0 until end of turn. That creature can block up to two additional creatures this turn.'), d => (d.options || []).some(o => o.id === blocker.instanceId) ? blocker.instanceId : undefined);
  const x = [...bf(t3, 0), ...bf(t3, 1)].find(c => c.instanceId === blocker.instanceId);
  const fx = (x?.temporaryEffects || []).find(e => e.kind === 'extra-blocks');
  check('Yare: two extra blocks and +3/+0', fx?.amount === 2 && effectivePower(x, definitionFor(t3.game, x), t3.game) === 3, JSON.stringify(x?.temporaryEffects));

  const rapid = card('Rapid Fire', 'Instant', "Cast this spell only before blockers are declared.\nTarget creature gains first strike until end of turn. If it doesn't have rampage, that creature gains rampage 2 until end of turn.");
  for (const has3 of [false, true]) {
    const t4 = base(); main(t4);
    const c = creature(t4, 0, 'Ram', 2, 2, 'Creature — Ram', has3 ? { text: 'Rampage 3' } : {});
    cast(t4, rapid, d => (d.options || []).some(o => o.id === c.instanceId) ? c.instanceId : undefined);
    const now4 = bf(t4, 0).find(y => y.instanceId === c.instanceId);
    check(`Rapid Fire first strike (rampage already: ${has3})`, cardHasKeyword(now4, definitionFor(t4.game, now4), 'first strike', t4.game));
    check(`Rapid Fire rampage 2 only without (${has3})`, (now4.temporaryEffects || []).some(e => e.keyword === 'Rampage 2') === !has3);
  }
}

section('Bellowing Fiend, Rumbling Aftershocks, Living Destiny, Mangara, Pallimud, Kongming');
{
  const t = base(); main(t);
  const fiend = perm(t, 0, 'Bellowing Fiend', 'Creature — Spirit', "Flying\nWhenever this creature deals damage to a creature, this creature deals 3 damage to that creature's controller and 3 damage to you.", { p: '3', t: '3' });
  const ox = creature(t, 1, 'Ox', 1, 9);
  const l0 = life(t, 0), l1 = life(t, 1);
  applyEffects(t.game, pid(t, 0), [{ kind: 'damage-from-selected-creature', sourceBind: 'a', targetBind: 'b', bind: 'b' }], { a: fiend.instanceId, b: ox.instanceId, sourceId: fiend.instanceId, onEvent: e => queueTriggers(t.game, e) });
  settle(t);
  check('3 to the creature\'s controller, 3 to me', life(t, 1) === l1 - 3 && life(t, 0) === l0 - 3, `${l0}->${life(t, 0)} ${l1}->${life(t, 1)}`);

  const t2 = base(); main(t2);
  perm(t2, 0, 'Rumbling Aftershocks', 'Enchantment', 'Whenever you cast a kicked spell, you may have this enchantment deal damage to any target equal to the number of times that spell was kicked.');
  const l = life(t2, 1);
  cast(t2, card('Test Charge', 'Sorcery', 'Multikicker {1}\nDraw a card.'), d => d.kind === 'number' ? 3 : (d.options || []).find(o => o.playerId === pid(t2, 1))?.id);
  check('kicked three times: 3 damage', life(t2, 1) === l - 3, `${l} -> ${life(t2, 1)}`);
  cast(t2, card('Test Charge', 'Sorcery', 'Multikicker {1}\nDraw a card.'), d => d.kind === 'number' ? 0 : (d.options || []).find(o => o.playerId === pid(t2, 1))?.id);
  check('not kicked: nothing', life(t2, 1) === l - 3);

  const ld = () => card('Living Destiny', 'Instant', "As an additional cost to cast this spell, reveal a creature card from your hand.\nYou gain life equal to the revealed card's mana value.", { cost: '{3}{G}' });
  const t3 = base(); main(t3);
  const nothing = mk(t3, 0, 'hand', ld()); mana(t3);
  check('no creature card: cannot be cast', !t3.ctl.dispatch({ type: 'play', instanceId: nothing.instanceId }, t3.as(0)).ok);
  const big = mk(t3, 0, 'hand', BEAR('Huge')); t3.game.cardDefinitions[big.definitionId].manaValue = 6;
  const li = life(t3);
  cast(t3, ld(), d => (d.options || []).some(o => o.id === big.instanceId) ? big.instanceId : undefined);
  check('gains 6 and keeps the card', life(t3) === li + 6 && has(t3.P(0).deck.hand, big), `${li} -> ${life(t3)}`);

  const mb = () => card("Mangara's Blessing", 'Instant', 'You gain 5 life.\nWhen a spell or ability an opponent controls causes you to discard this card, you gain 2 life, and you return this card from your graveyard to your hand at the beginning of the next end step.');
  const t4 = base(); main(t4);
  const l4 = life(t4);
  cast(t4, mb());
  check('cast: gain 5 only', life(t4) === l4 + 5, `${l4} -> ${life(t4)}`);
  const m = mk(t4, 0, 'hand', mb());
  applyEffects(t4.game, pid(t4, 1), comp('Target player discards a card.').effects, { player0: pid(t4, 0), discardCards1: [m.instanceId], onEvent: e => queueTriggers(t4.game, e) });
  settle(t4);
  check('discarded by an opponent: gain 2', life(t4) === l4 + 7, `${life(t4)}`);
  check('not back yet', has(gy(t4), m));
  fire(t4, { type: 'end-step', playerId: pid(t4, 0) });
  check('back at the end step', has(t4.P(0).deck.hand, m), locateCardInGame(t4.game, m.instanceId)?.zone);

  const t5 = base(); main(t5);
  const pal = perm(t5, 0, 'Pallimud', 'Creature — Beast', "As this creature enters, choose an opponent.\nPallimud's power is equal to the number of tapped lands the chosen player controls.", { p: '*', t: '3' });
  pal.chosenPlayerId = pid(t5, 1);
  const p = () => effectivePower(pal, definitionFor(t5.game, pal), t5.game);
  const lands = [perm(t5, 1, 'I1', 'Land', ''), perm(t5, 1, 'I2', 'Land', '')]; perm(t5, 0, 'Mine', 'Land', '').tapped = true;
  check('no tapped lands: 0', p() === 0, String(p()));
  lands[0].tapped = true; lands[1].tapped = true;
  check('two tapped: 2', p() === 2, String(p()));
  { const u = analyzeDefinitionSupport(definitionFor(t5.game, pal)).unsupported; check('no gap but static notes', u.every(x => x.startsWith('Static:')), u.join(' | ')); }

  const t6 = base();
  const kc = perm(t6, 0, "Kongming's Contraptions", 'Creature — Human Soldier', "{T}: This creature deals 2 damage to target attacking creature. Activate only during the declare attackers step and only if you've been attacked this step.", { p: '2', t: '4' });
  const att = creature(t6, 1, 'Att', 2, 2);
  t6.game.activePlayerId = pid(t6, 1); t6.game.phase = 'declare-attackers';
  t6.game.flow.priority = { holderId: pid(t6, 0), passed: [] };
  t6.game.combatState = { attackers: [{ instanceId: att.instanceId, defenderId: 'nobody', playerId: pid(t6, 1) }], blocks: {} };
  check('not attacked: refused', !activate(t6, kc, /deals 2 damage/).ok);
  t6.game.combatState.attackers[0].defenderId = pid(t6, 0);
  const r = activate(t6, kc, /deals 2 damage/, d => att.instanceId);
  check('attacked: works', r.ok && has(gy(t6, 1), att), r.error);
}

section('Nightscape and Thunderscape Battlemage');
{
  const night = () => card('Nightscape Battlemage', 'Creature — Zombie Wizard', 'Kicker {2}{U} and/or {2}{R}\nWhen this creature enters, if it was kicked with its {2}{U} kicker, return up to two target nonblack creatures to their owners\' hands.\nWhen this creature enters, if it was kicked with its {2}{R} kicker, destroy target land.', { p: '2', t: '2', cost: '{2}{B}' });
  const thunder = () => card('Thunderscape Battlemage', 'Creature — Human Wizard', 'Kicker {1}{B} and/or {G}\nWhen this creature enters, if it was kicked with its {1}{B} kicker, target player discards two cards.\nWhen this creature enters, if it was kicked with its {G} kicker, destroy target enchantment.', { p: '2', t: '2', cost: '{2}{R}' });
  const t = base(); main(t);
  const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), land = perm(t, 1, 'Isle', 'Land', '');
  cast(t, night(), d => /other kicker/.test(d.prompt) ? 'kick' : /kicker cost/.test(d.prompt) ? 'kick' : d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : (d.options || []).some(o => o.id === land.instanceId) ? land.instanceId : undefined);
  check('Nightscape: both bounced and the land destroyed', has(t.P(1).deck.hand, a) && has(t.P(1).deck.hand, b) && has(gy(t, 1), land));
  const t2 = base(); main(t2);
  const aura = perm(t2, 1, 'Glow', 'Enchantment', '');
  const h = [BEAR('x'), BEAR('y'), BEAR('z')].map(x => mk(t2, 1, 'hand', x));
  cast(t2, thunder(), d => /other kicker/.test(d.prompt) ? 'no' : /kicker cost/.test(d.prompt) ? 'kick' : d.kind === 'choose-many' ? h.slice(0, 2).map(c => c.instanceId) : (d.options || []).find(o => o.playerId === pid(t2, 1))?.id);
  check('Thunderscape {1}{B} only: two discarded, enchantment stays', t2.P(1).deck.hand.length === 1 && has(bf(t2, 1), aura), `${t2.P(1).deck.hand.length}`);
}

section('Bellowing Fiend in real combat');
{
  const t = base();
  const fiend = perm(t, 0, 'Bellowing Fiend', 'Creature — Spirit', "Whenever this creature deals damage to a creature, this creature deals 3 damage to that creature's controller and 3 damage to you.", { p: '3', t: '3' });
  const chump = creature(t, 1, 'Chump', 1, 1);
  const l0 = life(t, 0), l1 = life(t, 1);
  t.game.activePlayerId = pid(t, 0); t.game.phase = 'combat-damage';
  t.game.combatState = { attackers: [{ instanceId: fiend.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1) }], blocks: { [pid(t, 1)]: { assignments: [{ attackerId: fiend.instanceId, blockerId: chump.instanceId }] } } };
  resolveCombat(t.game, { attackerPlayerId: pid(t, 0), onEvent: e => queueTriggers(t.game, e) });
  settle(t);
  check('combat damage: 3 to each', life(t, 1) === l1 - 3 && life(t, 0) === l0 - 3, `${l0}->${life(t, 0)} ${l1}->${life(t, 1)}`);
}

done();
