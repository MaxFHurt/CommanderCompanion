// Card rules batch 86 (agent B): each new card played through the real game (effects-b196B.js).
//   node tests/node/b363.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(363);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, locateCardInGame, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { advanceTurn, cleanupEndCombatEffects } from '../../src/engine/phase.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword, resolveCombat } from '../../src/engine/combat.js';
import { validateBlock, validateRequiredAttackers, validateForcedBlockAssignments } from '../../src/engine/rules.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText, effectRunsByItself } from '../../src/game/ops.js';
import { castModes, castOptions } from '../../src/game/casting.js';
import { attach } from '../../src/game/attachments.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b196B-def-${++uid}`;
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


const step = (t, i) => { t.game.activePlayerId = pid(t, i); };
const say = map => d => { for (const [re, v] of Object.entries(map)) if (new RegExp(re).test(d.key)) return typeof v === 'function' ? v(d) : v; return undefined; };
const eventOf = (t, type, c, i = 0, extra = {}) => ({ type, sourceId: c.instanceId, controllerId: pid(t, i), ownerId: pid(t, i), definitionId: c.definitionId, typeLine: definitionFor(t.game, c)?.typeLine || '', ...extra });
const enters = (t, c, pick, i = 0) => fire(t, eventOf(t, 'enters-battlefield', c, i), pick);
const attacks = (t, c, pick, i = 0) => { t.game.combatState = { attackers: [{ instanceId: c.instanceId, defenderId: pid(t, 1) }], blocks: {} }; fire(t, eventOf(t, 'attacks', c, i, { defenderId: pid(t, 1) }), pick); };
const full = (t, c) => { const a = autoOf(t, c); return a.spell.supported && (a.activated || []).every(x => x.compiled?.supported !== false) && (a.triggers || []).every(x => x.compiled?.supported !== false); };
const auto = (t, c) => analyzeDefinitionSupport(definitionFor(t.game, c));
const autoOf = auto;
const tough = (t, c) => effectiveToughness(c, definitionFor(t.game, c), t.game);
const pow = (t, c) => effectivePower(c, definitionFor(t.game, c), t.game);
const named2 = (t, i, n) => bf(t, i).filter(c => def(t, c) === n);
/** The game itself (not only the audit) carries out every triggered and activated line of the card. */
const runsAll = (t, c) => { const a = auto(t, c); return [...(a.triggers || []).map(x => x.effect), ...(a.activated || []).map(x => x.ability.effect)].filter(e => !effectRunsByItself(e, def(t, c))); };

section("Belbe's Portal");
{
  const t = base(); main(t); mana(t);
  const portal = perm(t, 0, "Belbe's Portal", 'Artifact', 'As this artifact enters, choose a creature type.\n{3}, {T}: You may put a creature card of the chosen type from your hand onto the battlefield.');
  portal.chosenCreatureType = 'Elf';
  const elf = mk(t, 0, 'hand', card('Test Elf', 'Creature — Elf', '', { p: '1', t: '1' }));
  const bear = mk(t, 0, 'hand', BEAR('Hand Bear'));
  const r = activate(t, portal, /chosen type/, say({ portal: elf.instanceId }));
  check('activates', r.ok, r.error);
  const q = asked.find(d => /portal/.test(d.key));
  check('only the Elf is offered', q && q.options.some(o => o.id === elf.instanceId) && !q.options.some(o => o.id === bear.instanceId), JSON.stringify(q?.options.map(o => o.label)));
  check('the Elf enters', has(bf(t, 0), elf));
  check('the Bear stays in hand', has(t.P(0).deck.hand, bear));
}

section('Najal, the Storm Runner');
{
  const text = 'You may cast sorcery spells as though they had flash.\nWhenever Najal attacks, you may pay {2}. If you do, when you next cast an instant or sorcery spell this turn, copy it. You may choose new targets for the copy.';
  for (const paying of [true, false]) {
    const t = base(); main(t); mana(t);
    const n = perm(t, 0, 'Najal, the Storm Runner', 'Legendary Creature — Efreet Wizard', text, { p: '5', t: '4' });
    attacks(t, n, say({ 'may-pay': paying ? 'pay' : 'no' }));
    const h0 = hand(t);
    cast(t, card('Test Study', 'Sorcery', 'Draw a card.'));
    check(paying ? 'paid: the sorcery is copied (two cards)' : 'not paid: one card', hand(t) === h0 + (paying ? 2 : 1), `${h0} -> ${hand(t)}`);
  }
  const t = base(); main(t); mana(t);
  perm(t, 0, 'Najal, the Storm Runner', 'Legendary Creature — Efreet Wizard', text, { p: '5', t: '4' });
  step(t, 1); t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const s = mk(t, 0, 'hand', { ...card('Test Study', 'Sorcery', 'Draw a card.'), mana_cost: '{1}' });
  check('a sorcery can be cast on the opponent\'s turn', t.ctl.dispatch({ type: 'play', instanceId: s.instanceId }, t.as(0)).ok);
}

section('Invert // Invent (Invert)');
{
  const t = base(); main(t);
  const a = creature(t, 1, 'Long Bear', 1, 4), b = creature(t, 0, 'Tall Bear', 3, 5), c = creature(t, 1, 'Third Bear', 1, 2);
  cast(t, card('Invert', 'Instant', 'Switch the power and toughness of each of up to two target creatures until end of turn.'),
    d => d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined);
  check('first is switched', pow(t, a) === 4 && tough(t, a) === 1, `${pow(t, a)}/${tough(t, a)}`);
  check('second is switched', pow(t, b) === 5 && tough(t, b) === 3, `${pow(t, b)}/${tough(t, b)}`);
  check('the third is not', pow(t, c) === 1 && tough(t, c) === 2);
}

section('Photon, Mighty Marvel');
{
  const t = base(); main(t);
  const p = perm(t, 0, 'Photon, Mighty Marvel', 'Legendary Creature — Human Hero', "Flying\nWhenever Photon deals combat damage to a player, add that much mana of any one color. Until end of turn, you don't lose this mana as steps and phases end.", { p: '3', t: '3' });
  fire(t, eventOf(t, 'combat-damage-player', p, 0, { playerId: pid(t, 1), amount: 3 }), d => d.kind === 'choose-one' && d.options.some(o => o.id === 'R') ? 'R' : undefined);
  check('three red mana', Number(t.P(0).mana.available.R || 0) === 3, JSON.stringify(t.P(0).mana.available));
  check('kept this turn', t.P(0).keepManaTurn === t.game.turnNumber);
}

section('Chandra, Heart of Fire');
{
  const text = "+1: Discard your hand, then exile the top three cards of your library. Until end of turn, you may play cards exiled this way.\n+1: Chandra deals 2 damage to any target.\n−9: Search your graveyard and library for any number of red instant and/or sorcery cards, exile them, then shuffle. You may cast them this turn. Add six {R}.";
  const t = base(); main(t);
  const ch = perm(t, 0, 'Chandra, Heart of Fire', 'Legendary Planeswalker — Chandra', text, { loyalty: '5' });
  ch.counters = { loyalty: 5 };
  const h1 = mk(t, 0, 'hand', BEAR('Old Card'));
  const tops = top(t, 0, [BEAR('Top A'), BEAR('Top B'), BEAR('Top C')]);
  const r = activate(t, ch, /Discard your hand/);
  check('activates', r.ok, r.error);
  check('hand discarded', has(gy(t), h1) && hand(t) === 0);
  check('three cards exiled with permission', tops.every(c => has(t.P(0).deck.exile, c) && c.playPermission), JSON.stringify(tops.map(c => [c.zone, !!c.playPermission])));
  check('loyalty 6', Number(ch.counters.loyalty) === 6, String(ch.counters.loyalty));
}

{
  const t = base(); main(t);
  const ch = perm(t, 0, 'Chandra, Heart of Fire', 'Legendary Planeswalker — Chandra', "+1: Discard your hand, then exile the top three cards of your library. Until end of turn, you may play cards exiled this way.\n+1: Chandra deals 2 damage to any target.\n−9: Search your graveyard and library for any number of red instant and/or sorcery cards, exile them, then shuffle. You may cast them this turn. Add six {R}.", { loyalty: '5' });
  ch.counters = { loyalty: 9 };
  const g = mk(t, 0, 'graveyard', { ...card('Red Shock', 'Instant', 'Draw a card.', { colors: ['R'], cost: '{1}' }), color_identity: [] });
  const l = mk(t, 0, 'library', card('Red Rite', 'Sorcery', 'Draw a card.', { colors: ['R'] }));
  const blue = mk(t, 0, 'graveyard', card('Blue Rite', 'Sorcery', 'Draw a card.', { colors: ['U'] }));
  const r = activate(t, ch, /Search your graveyard/);
  check('−9 activates', r.ok, r.error);
  check('both red spells exiled with permission, the blue one not', [g, l].every(c => has(t.P(0).deck.exile, c) && c.playPermission) && has(gy(t), blue), JSON.stringify([g.zone, l.zone, blue.zone]));
  check('six red mana', Number(t.P(0).mana.available.R || 0) === 6, JSON.stringify(t.P(0).mana.available));
  check('nine loyalty paid', !has(bf(t, 0), ch) || Number(ch.counters.loyalty) === 0, String(ch.counters?.loyalty));
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: g.instanceId }, t.as(0));
  check('a found spell can be cast from exile', r2.ok, r2.error);
}

section('Horrid Shadowspinner');
{
  const text = 'Lifelink\nWhenever this creature attacks, you may draw cards equal to its power. If you do, discard that many cards.';
  for (const yes of [true, false]) {
    const t = base(); main(t);
    const s = perm(t, 0, 'Horrid Shadowspinner', 'Creature — Horror', text, { p: '2', t: '3' });
    const old = mk(t, 0, 'hand', BEAR('Held'));
    const tops = top(t, 0, [BEAR('New A'), BEAR('New B')]);
    attacks(t, s, say({ 'loot$': yes ? 'yes' : 'no', 'loot-discard': () => [old.instanceId, tops[0].instanceId] }));
    if (yes) check('drew two, discarded the two chosen (one drawn)', hand(t) === 1 && has(t.P(0).deck.hand, tops[1]) && has(gy(t), old) && has(gy(t), tops[0]), `${hand(t)} ${gy(t).length}`);
    else check('declined: nothing', hand(t) === 1 && has(t.P(0).deck.hand, old) && inLib(t, 0, tops[0]));
  }
}

section('Ferropede');
{
  const text = "This creature can't be blocked.\nWhenever this creature deals combat damage to a player, you may remove a counter from target permanent.";
  const t = base(); main(t);
  const f = perm(t, 0, 'Ferropede', 'Artifact Creature — Insect', text, { p: '1', t: '1' });
  const v = creature(t, 1, 'Counter Bear'); v.counters = { '+1/+1': 2, shield: 1 };
  fire(t, eventOf(t, 'combat-damage-player', f, 0, { playerId: pid(t, 1), amount: 1 }), say({ uncounter: '+1/+1', '.': d => d.options?.some(o => o.id === v.instanceId) ? v.instanceId : undefined }));
  check('one +1/+1 counter removed, shield kept', v.counters['+1/+1'] === 1 && v.counters.shield === 1, JSON.stringify(v.counters));
}

{
  const t = base(); main(t);
  const f = perm(t, 0, 'Ferropede', 'Artifact Creature — Insect', "Whenever this creature deals combat damage to a player, you may remove a counter from target permanent.", { p: '1', t: '1' });
  const z = perm(t, 1, 'Zero Hydra', 'Creature — Hydra', '', { p: '0', t: '0' }); z.counters = { '+1/+1': 1 };
  const pw = perm(t, 1, 'Thin Walker', 'Legendary Planeswalker — Test', '', { loyalty: '1' }); pw.counters = { loyalty: 1 };
  for (const v of [z, pw]) fire(t, eventOf(t, 'combat-damage-player', f, 0, { playerId: pid(t, 1), amount: 1 }), say({ uncounter: d => d.options[1].id, '.': d => d.options?.some(o => o.id === v.instanceId) ? v.instanceId : undefined }));
  check('a 0/0 that loses its counter dies', has(gy(t, 1), z), z.zone);
  check('a planeswalker that loses its last loyalty leaves', has(gy(t, 1), pw), pw.zone);
}

{
  // Through the game's own path: the target, then "remove one or not".
  for (const use of [true, false]) {
    const t = base(); main(t);
    const f = perm(t, 0, 'Medicine Runner', 'Creature — Elf Cleric', 'When this creature enters, you may remove a counter from target permanent.', { p: '2', t: '1' });
    const v = creature(t, 1, 'Counter Bear'); v.counters = { '+1/+1': 2 };
    enters(t, f, d => /uncounter/.test(d.key) ? (use ? '+1/+1' : 'none') : d.options?.some(o => o.id === v.instanceId) ? v.instanceId : undefined);
    check(use ? 'used: one counter removed' : 'declined: both stay', v.counters['+1/+1'] === (use ? 1 : 2), JSON.stringify(v.counters));
  }
  const t = base(); main(t);
  const sp = perm(t, 0, 'Spinal Parasite', 'Artifact Creature — Insect', 'Sunburst\nRemove two +1/+1 counters from this creature: Remove a counter from target permanent.', { p: '-1', t: '-1' });
  sp.counters = { '+1/+1': 5 };
  const v = creature(t, 1, 'Counter Bear'); v.counters = { charge: 2 };
  const r = activate(t, sp, /Remove a counter/, d => d.options?.some(o => o.id === v.instanceId) ? v.instanceId : undefined);
  check('Spinal Parasite activates', r.ok, r.error);
  check('the cost is paid (two +1/+1 counters)', sp.counters['+1/+1'] === 3, JSON.stringify(sp.counters));
  check('it must remove one: no "don\'t" offered', v.counters.charge === 1 && !asked.some(d => d.options?.some(o => o.id === 'none')), JSON.stringify(v.counters));
}

section('Cataclysm');
{
  const t = base(); main(t);
  const ac = perm(t, 0, 'Golem', 'Artifact Creature — Golem', '', { p: '2', t: '2' });
  const c2 = creature(t, 0, 'Spare');
  const l1 = perm(t, 0, 'Isle A', 'Land', ''), l2 = perm(t, 0, 'Isle B', 'Land', '');
  const pw = perm(t, 0, 'Walker', 'Legendary Planeswalker — Test', '', { loyalty: '3' }); pw.counters = { loyalty: 3 };
  const oc = creature(t, 1, 'Foe'), oe = perm(t, 1, 'Charm', 'Enchantment', ''), oe2 = perm(t, 1, 'Charm Two', 'Enchantment', '');
  cast(t, card('Cataclysm', 'Sorcery', 'Each player chooses from among the permanents they control an artifact, a creature, an enchantment, and a land, then sacrifices the rest.'),
    say({ 'Creature$': d => d.options.some(o => o.id === ac.instanceId) ? ac.instanceId : undefined, 'Land$': l2.instanceId, 'Enchantment$': oe2.instanceId }));
  check('the artifact creature kept (as artifact and creature)', has(bf(t, 0), ac) && !has(bf(t, 0), c2));
  check('the chosen land kept', has(bf(t, 0), l2) && !has(bf(t, 0), l1));
  check('a planeswalker is sacrificed', !has(bf(t, 0), pw));
  check('the opponent keeps one creature and the chosen enchantment', has(bf(t, 1), oc) && has(bf(t, 1), oe2) && !has(bf(t, 1), oe));
}

section('Tempting Wurm');
{
  const t = base(); main(t);
  const w = perm(t, 0, 'Tempting Wurm', 'Creature — Wurm', 'When this creature enters, each opponent may put any number of artifact, creature, enchantment, and/or land cards from their hand onto the battlefield.', { p: '5', t: '5' });
  const mineC = mk(t, 0, 'hand', BEAR('Mine'));
  const a = mk(t, 1, 'hand', BEAR('Theirs')), l = mk(t, 1, 'hand', LAND()), s = mk(t, 1, 'hand', card('Test Bolt', 'Instant', 'Draw a card.'));
  enters(t, w, d => d.kind === 'choose-many' ? d.options.map(o => o.id) : undefined);
  check('their creature and land enter under them', has(bf(t, 1), a) && has(bf(t, 1), l));
  check('their instant stays', has(t.P(1).deck.hand, s));
  check('my card stays', has(t.P(0).deck.hand, mineC));
}

section('Sibylline Soothsayer');
{
  const t = base(); main(t);
  const s = perm(t, 0, 'Sibylline Soothsayer', 'Creature — Human Warlock', "When this creature enters, reveal cards from the top of your library until you reveal a nonland card with mana value 3 or greater. Exile that card with three time counters on it. If it doesn't have suspend, it gains suspend. Put the rest of the revealed cards on the bottom of your library in a random order.", { p: '2', t: '3' });
  const [l, small, big] = top(t, 0, [LAND(), BEAR('Small', { cmc: 2 }), BEAR('Big', { cmc: 4, cost: '{4}' })]);
  enters(t, s);
  check('the first big card is exiled, suspended with three counters', has(t.P(0).deck.exile, big) && big.suspended === true && Number(big.counters?.time) === 3, `${big.zone} ${big.suspended} ${JSON.stringify(big.counters)}`);
  const n = lib(t).length;
  check('the others are on the bottom', [lib(t)[n - 1], lib(t)[n - 2]].every(c => c === l || c === small) && lib(t)[0] !== l);
}

section('Mortarion, Daemon Primarch');
{
  const text = 'At the beginning of your end step, you may pay {X}. If you do, create X 2/2 black Astartes Warrior creature tokens with menace. X can\'t be greater than the amount of life you lost this turn.';
  for (const lost of [3, 0]) {
    const t = base(); main(t); mana(t);
    const m = perm(t, 0, 'Mortarion, Daemon Primarch', 'Legendary Creature — Astartes Primarch', text, { p: '5', t: '6' });
    if (lost) cast(t, card('Test Sting', 'Sorcery', `You lose ${lost} life.`));
    fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => d.kind === 'number' ? d.max : undefined);
    const q = asked.find(d => d.kind === 'number');
    const tok = bf(t, 0).filter(c => c.token);
    if (lost) check('X is capped at the life lost; that many tokens with menace', q?.max === 3 && tok.length === 3 && cardHasKeyword(tok[0], definitionFor(t.game, tok[0]), 'menace', t.game), `${q?.max} ${tok.length}`);
    else check('no life lost: no question, no tokens', !q && tok.length === 0, `${q?.max} ${tok.length}`);
  }
}

section('Ib Halfheart, Goblin Tactician');
{
  const t = base(); main(t);
  const ib = perm(t, 0, 'Ib Halfheart, Goblin Tactician', 'Legendary Creature — Goblin Advisor', 'Whenever another Goblin you control becomes blocked, sacrifice it. If you do, it deals 4 damage to each creature blocking it.\nSacrifice two Mountains: Create two 1/1 red Goblin creature tokens.', { p: '3', t: '2' });
  const gob = creature(t, 0, 'Runt', 1, 1, 'Creature — Goblin');
  const b1 = creature(t, 1, 'Wall A', 0, 3), b2 = creature(t, 1, 'Wall B', 0, 6), other = creature(t, 1, 'Bystander', 2, 3);
  t.game.combatState = { attackers: [{ instanceId: gob.instanceId, defenderId: pid(t, 1) }], blocks: { [gob.instanceId]: { assignments: [{ blockerId: b1.instanceId }, { blockerId: b2.instanceId }] } } };
  queueTriggers(t.game, { type: 'blocks', blockerId: b1.instanceId, attackerId: gob.instanceId, sourceId: b1.instanceId, controllerId: pid(t, 1), attackerAgain: false });
  queueTriggers(t.game, { type: 'blocks', blockerId: b2.instanceId, attackerId: gob.instanceId, sourceId: b2.instanceId, controllerId: pid(t, 1), attackerAgain: true });
  settle(t);
  check('the Goblin is sacrificed', has(gy(t), gob));
  check('each blocker takes 4', !has(bf(t, 1), b1) && b2.damageMarked === 4, `${b2.damageMarked}`);
  check('others take none', !other.damageMarked);
}

section('Consuming Blob');
{
  const t = base(); main(t);
  const blob = perm(t, 0, 'Consuming Blob', 'Creature — Ooze', 'Consuming Blob\'s power is equal to the number of card types among cards in your graveyard and its toughness is equal to that number plus 1.\nAt the beginning of your end step, create a green Ooze creature token with "This token\'s power is equal to the number of card types among cards in your graveyard and its toughness is equal to that number plus 1."', { p: '*', t: '1+*' });
  mk(t, 0, 'graveyard', BEAR()); mk(t, 0, 'graveyard', card('Old Bolt', 'Instant', 'Draw a card.'));
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
  const tok = bf(t, 0).find(c => c.token);
  check('an Ooze 2/3', tok && pow(t, tok) === 2 && tough(t, tok) === 3, tok && `${pow(t, tok)}/${tough(t, tok)}`);
  check('the Blob itself counts too', pow(t, blob) === 2 && tough(t, blob) === 3, `${pow(t, blob)}/${tough(t, blob)}`);
  mk(t, 0, 'graveyard', LAND());
  check('the token grows with the graveyard', tok && pow(t, tok) === 3 && tough(t, tok) === 4);
}

section('Gutter Grime');
{
  const t = base(); main(t);
  const g = perm(t, 0, 'Gutter Grime', 'Enchantment', 'Whenever a nontoken creature you control dies, put a slime counter on this enchantment, then create a green Ooze creature token with "This token\'s power and toughness are each equal to the number of slime counters on Gutter Grime."');
  die(t, creature(t, 0, 'Victim A'));
  const first = bf(t, 0).find(c => c.token);
  check('one counter, a 1/1 Ooze', g.counters.slime === 1 && first && pow(t, first) === 1 && tough(t, first) === 1, `${g.counters?.slime} ${first && pow(t, first)}`);
  die(t, creature(t, 0, 'Victim B'));
  check('two Oozes, each 2/2', bf(t, 0).filter(c => c.token && pow(t, c) === 2 && tough(t, c) === 2).length === 2);
  die(t, first);
  check('a token dying adds nothing', g.counters.slime === 2);
}

section('Huatli, Warrior Poet');
{
  const t = base(); main(t);
  const h = perm(t, 0, 'Huatli, Warrior Poet', 'Legendary Planeswalker — Huatli', "+2: You gain life equal to the greatest power among creatures you control.\n0: Create a 3/3 green Dinosaur creature token with trample.\n−X: Huatli deals X damage divided as you choose among any number of target creatures. Creatures dealt damage this way can't block this turn.", { loyalty: '3' });
  h.counters = { loyalty: 5 };
  const a = creature(t, 1, 'Tough A', 2, 5), b = creature(t, 1, 'Tough B', 2, 5), c = creature(t, 1, 'Unhit', 2, 5);
  const r = activate(t, h, /divided/, d => d.kind === 'number' ? (/X/.test(d.key) || /X/.test(d.prompt) ? 3 : d.min || 1) : d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : d.kind === 'divide' ? { [a.instanceId]: 2, [b.instanceId]: 1 } : undefined);
  check('activates', r.ok, r.error);
  check('three loyalty paid', Number(h.counters.loyalty) === 2, String(h.counters.loyalty));
  check('three damage divided', a.damageMarked + b.damageMarked === 3 && a.damageMarked > 0 && b.damageMarked > 0, `${a.damageMarked}+${b.damageMarked}`);
  const cant = x => (x.temporaryEffects || []).some(e => e.restriction === 'cant-block' || e.kind === 'cant-block') || x.cantBlockTurn === t.game.turnNumber;
  check('the damaged ones can\'t block', cant(a) && cant(b), JSON.stringify(a.temporaryEffects));
  check('the other can', !cant(c));
}

section('Contagion');
{
  const t = base(); main(t);
  const a = creature(t, 1, 'Big A', 6, 6), b = creature(t, 1, 'Big B', 6, 6);
  const text = "You may pay 1 life and exile a black card from your hand rather than pay this spell's mana cost.\nDistribute two -2/-1 counters among one or two target creatures.";
  cast(t, card('Contagion', 'Instant', text), d => d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined);
  check('one -2/-1 counter each', pow(t, a) === 4 && tough(t, a) === 5 && pow(t, b) === 4 && tough(t, b) === 5, `${pow(t, a)}/${tough(t, a)}`);
  const t2 = base(); main(t2);
  const c2 = creature(t2, 1, 'Big C', 6, 6);
  cast(t2, card('Contagion', 'Instant', text), d => d.kind === 'choose-many' ? [c2.instanceId] : undefined);
  check('one target gets both', pow(t2, c2) === 2 && tough(t2, c2) === 4, `${pow(t2, c2)}/${tough(t2, c2)}`);
  const t3 = base(); main(t3);
  const k = mk(t3, 0, 'hand', card('Contagion', 'Instant', text, { cost: '{3}{B}{B}' }));
  mk(t3, 0, 'hand', card('Black Card', 'Creature — Bear', '', { colors: ['B'], p: '1', t: '1' }));
  const modes = castModes(t3.game, t3.P(0), k, definitionFor(t3.game, k)).map(m => m.id);
  check('the pitch cost is offered', modes.includes('force-exile'), JSON.stringify(modes));
}

section('Helm of Obedience');
{
  const text = "{X}, {T}: Target opponent mills a card, then repeats this process until a creature card or X cards have been put into their graveyard this way, whichever comes first. If one or more creature cards were put into that graveyard this way, sacrifice this artifact and put one of them onto the battlefield under your control. X can't be 0.";
  for (const x of [5, 1]) {
    const t = base(); main(t); mana(t);
    const h = perm(t, 0, 'Helm of Obedience', 'Artifact', text);
    const [l, cr, extra] = top(t, 1, [LAND(), BEAR('Milled Bear'), BEAR('Stays')]);
    const r = activate(t, h, /mills/, d => d.kind === 'number' ? x : undefined);
    check('activates', r.ok, r.error);
    if (x === 5) check('mills to the creature, takes it, Helm sacrificed', has(gy(t, 1), l) && has(bf(t, 0), cr) && has(gy(t), h) && inLib(t, 1, extra));
    else check('X = 1: one land milled, Helm stays', has(gy(t, 1), l) && inLib(t, 1, cr) && has(bf(t, 0), h));
  }
}

section('Dawnbreak Reclaimer');
{
  const text = "Flying\nAt the beginning of your end step, choose a creature card in an opponent's graveyard, then that player chooses a creature card in your graveyard. You may return those cards to the battlefield under their owners' control.";
  for (const yes of [true, false]) {
    const t = base(); main(t);
    perm(t, 0, 'Dawnbreak Reclaimer', 'Creature — Angel', text, { p: '5', t: '5' });
    const theirs = mk(t, 1, 'graveyard', BEAR('Theirs')), mine = mk(t, 0, 'graveyard', BEAR('Mine'));
    fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) }, say({ 'dawn-ok': yes ? 'yes' : 'no' }));
    if (yes) check('both return under their owners', has(bf(t, 1), theirs) && has(bf(t, 0), mine));
    else check('declined: both stay', has(gy(t, 1), theirs) && has(gy(t), mine));
  }
}

section('Spark of Creativity');
{
  const text = "Choose target creature. Exile the top card of your library. You may have Spark of Creativity deal damage to that creature equal to the exiled card's mana value. If you don't, you may play that card until end of turn.";
  for (const dmg of [true, false]) {
    const t = base(); main(t);
    const v = creature(t, 1, 'Target', 2, 6);
    const [c] = top(t, 0, [BEAR('Four', { cmc: 4, cost: '{4}' })]);
    cast(t, card('Spark of Creativity', 'Sorcery', text), say({ spark: dmg ? 'yes' : 'no' }));
    if (dmg) check('4 damage, the card exiled without permission', v.damageMarked === 4 && has(t.P(0).deck.exile, c) && !c.playPermission, `${v.damageMarked} ${c.zone}`);
    else check('no damage, the card may be played', !v.damageMarked && has(t.P(0).deck.exile, c) && !!c.playPermission, `${v.damageMarked} ${c.zone}`);
  }
}

section('Atris, Oracle of Half-Truths');
{
  const t = base(); main(t);
  const a = perm(t, 0, 'Atris, Oracle of Half-Truths', 'Legendary Creature — Human Advisor', 'Menace\nWhen Atris enters, target opponent looks at the top three cards of your library and separates them into a face-down pile and a face-up pile. Put one pile into your hand and the other into your graveyard.', { p: '3', t: '2' });
  const [x, y, z] = top(t, 0, [BEAR('X'), BEAR('Y'), BEAR('Z')]);
  enters(t, a, say({ 'atris-split': () => [x.instanceId], 'atris-pick': 'down' }));
  const split = asked.find(d => /atris-split/.test(d.key));
  check('the opponent splits', split?.playerId === pid(t, 1), split?.playerId);
  check('the face-down pile to hand, the rest to graveyard', has(t.P(0).deck.hand, x) && has(gy(t), y) && has(gy(t), z));
}

section('Epiphany at the Drownyard');
{
  const t = base(); main(t);
  const cards = top(t, 0, [BEAR('E1'), BEAR('E2'), BEAR('E3'), BEAR('E4')]);
  cast(t, card('Epiphany at the Drownyard', 'Instant', 'Reveal the top X plus one cards of your library and separate them into two piles. An opponent chooses one of those piles. Put that pile into your hand and the other into your graveyard.', { cost: '{X}{U}' }),
    d => d.kind === 'number' ? 2 : /epi-split/.test(d.key) ? [cards[0].instanceId] : /epi-pick/.test(d.key) ? 'b' : undefined);
  check('X = 2: three cards; the opponent\'s pile (second) to hand', has(t.P(0).deck.hand, cards[1]) && has(t.P(0).deck.hand, cards[2]) && has(gy(t), cards[0]) && inLib(t, 0, cards[3]), JSON.stringify(cards.map(c => c.zone)));
  check('the opponent chose', asked.find(d => /epi-pick/.test(d.key))?.playerId === pid(t, 1));
}

section("Pain's Reward");
{
  const t = base(); main(t);
  const h0 = hand(t, 1), l0 = life(t, 0), l1 = life(t, 1);
  cast(t, card("Pain's Reward", 'Sorcery', 'Each player may bid life. You start the bidding with a bid of any number. In turn order, each player may top the high bid. The bidding ends if the high bid stands. The high bidder loses life equal to the high bid and draws four cards.'),
    d => d.kind === 'number' ? (d.key.endsWith('bid:0') ? 3 : d.key.endsWith('bid:1') ? 7 : 0) : undefined);
  check('the opponent outbids, loses 7 and draws 4', life(t, 1) === l1 - 7 && hand(t, 1) === h0 + 4 && life(t, 0) === l0, `${life(t, 1)} ${hand(t, 1)}`);
}

section('Choice of Damnations');
{
  const text = "Target opponent chooses a number. You may have that player lose that much life. If you don't, that player sacrifices all but that many permanents of their choice.";
  for (const lose of [true, false]) {
    const t = base(); main(t);
    const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), c = creature(t, 1, 'C');
    const l1 = life(t, 1);
    cast(t, card('Choice of Damnations', 'Sorcery', text), d => d.kind === 'number' ? 1 : /damn-life/.test(d.key) ? (lose ? 'yes' : 'no') : /damn-keep/.test(d.key) ? [b.instanceId] : d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined);
    if (lose) check('loses that much life, keeps everything', life(t, 1) === l1 - 1 && bf(t, 1).length >= 3, `${life(t, 1)}`);
    else check('keeps only the one they choose', life(t, 1) === l1 && has(bf(t, 1), b) && !has(bf(t, 1), a) && !has(bf(t, 1), c));
  }
}

section('Infernal Offering');
{
  const t = base(); main(t);
  const mine = creature(t, 0, 'My Bear'), theirs = creature(t, 1, 'Their Bear');
  const myOld = mk(t, 0, 'graveyard', BEAR('My Old'));
  const h0 = hand(t, 0), h1 = hand(t, 1);
  cast(t, card('Infernal Offering', 'Sorcery', 'Choose an opponent. You and that player each sacrifice a creature. Each player who sacrificed a creature this way draws two cards.\nChoose an opponent. Return a creature card from your graveyard to the battlefield, then that player returns a creature card from their graveyard to the battlefield.'),
    say({ 'off-ret': d => d.options.some(o => o.id === myOld.instanceId) ? myOld.instanceId : undefined }));
  check('both drew two', hand(t, 0) === h0 + 2 && hand(t, 1) === h1 + 2, `${hand(t, 0)} ${hand(t, 1)}`);
  check('my chosen card returns, my sacrificed one stays dead', has(bf(t, 0), myOld) && has(gy(t), mine));
  check('their sacrificed creature returns to them', has(bf(t, 1), theirs));
}

section('Lorcan, Warlock Collector');
{
  const text = "Flying\nWhenever a creature card is put into an opponent's graveyard from anywhere, you may pay life equal to its mana value. If you do, put it onto the battlefield under your control. It's a Warlock in addition to its other types.\nIf a Warlock you control would die, exile it instead.";
  for (const yes of [true, false]) {
    const t = base(); main(t);
    perm(t, 0, 'Lorcan, Warlock Collector', 'Legendary Creature — Devil', text, { p: '6', t: '6' });
    const v = creature(t, 1, 'Recruit', 2, 2, 'Creature — Bear', { cmc: 3, cost: '{3}' });
    const l0 = life(t, 0);
    die(t, v, say({ lorcan: yes ? 'yes' : 'no' }));
    if (!yes) { check('declined: stays', has(gy(t, 1), v) && life(t, 0) === l0); continue; }
    check('pays 3 life, it is mine and a Warlock Bear', has(bf(t, 0), v) && life(t, 0) === l0 - 3 && /Warlock/.test(definitionFor(t.game, v).typeLine) && /Bear/.test(definitionFor(t.game, v).typeLine), `${v.zone} ${life(t, 0)}`);
    die(t, v, say({ lorcan: 'no' }));
    check('it would die: exiled instead', has(t.P(1).deck.exile, v), v.zone);
  }
}

section("Zimone's Experiment");
{
  const t = base(); main(t);
  const [l, c, s, o, c2] = top(t, 0, [LAND(), BEAR('Z Bear'), card('Z Bolt', 'Instant', 'Draw a card.'), card('Z Rock', 'Artifact'), BEAR('Z Other')]);
  cast(t, card("Zimone's Experiment", 'Sorcery', 'Look at the top five cards of your library. You may reveal up to two creature and/or land cards from among them, then put the rest on the bottom of your library in a random order. Put all land cards revealed this way onto the battlefield tapped and put all creature cards revealed this way into your hand.'),
    say({ zimone: () => [l.instanceId, c.instanceId] }));
  check('land onto the battlefield tapped, creature to hand', has(bf(t, 0), l) && l.tapped && has(t.P(0).deck.hand, c));
  check('the rest stay in the library', [s, o, c2].every(x => inLib(t, 0, x)) && lib(t)[0] !== s);
}

section('Wave of Vitriol');
{
  const t = base(); main(t);
  const art = perm(t, 0, 'Rock', 'Artifact', ''), ench = perm(t, 1, 'Charm', 'Enchantment', '');
  const nb = perm(t, 1, 'Fancy Land', 'Land', ''), basic = perm(t, 1, 'Forest', 'Basic Land — Forest', ''), cr = creature(t, 1, 'Safe');
  const found = mk(t, 1, 'library', card('Island', 'Basic Land — Island', ''));
  cast(t, card('Wave of Vitriol', 'Sorcery', 'Each player sacrifices all artifacts, enchantments, and nonbasic lands they control. For each land sacrificed this way, its controller may search their library for a basic land card and put it onto the battlefield tapped. Then each player who searched their library this way shuffles.'),
    d => /vitriol/.test(d.key) ? [found.instanceId] : undefined);
  check('artifacts, enchantments, nonbasic lands sacrificed', has(gy(t), art) && has(gy(t, 1), ench) && has(gy(t, 1), nb));
  check('basic land and creature stay', has(bf(t, 1), basic) && has(bf(t, 1), cr));
  check('the replacement basic enters tapped', has(bf(t, 1), found) && found.tapped);
}

section("Last Light of Durin's Day");
{
  const text = "Whenever a Mountain you control enters, put a quest counter on this enchantment. If it has six or more quest counters on it, sacrifice it. If you do, search your hand and/or library for a Dragon card and put it onto the battlefield. If you search your library this way, shuffle.";
  for (const had of [5, 2]) {
    const t = base(); main(t);
    const e = perm(t, 0, "Last Light of Durin's Day", 'Enchantment', text); e.counters = { quest: had };
    const drake = mk(t, 0, 'library', card('Test Dragon', 'Creature — Dragon', '', { p: '5', t: '5' }));
    const m = perm(t, 0, 'Mountain', 'Basic Land — Mountain', '');
    fire(t, eventOf(t, 'enters-battlefield', m, 0), say({ durin: () => drake.instanceId }));
    if (had === 5) check('sixth counter: sacrificed, the Dragon enters', has(gy(t), e) && has(bf(t, 0), drake));
    else check('third counter: only the counter', e.counters.quest === 3 && inLib(t, 0, drake), JSON.stringify(e.counters));
  }
}

{
  const t = base(); main(t);
  const e = perm(t, 0, "Last Light of Durin's Day", 'Enchantment', 'Whenever a Mountain you control enters, put a quest counter on this enchantment. If it has six or more quest counters on it, sacrifice it. If you do, search your hand and/or library for a Dragon card and put it onto the battlefield. If you search your library this way, shuffle.'); e.counters = { quest: 4 };
  perm(t, 0, 'Doubling Season', 'Enchantment', 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.\nIf an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.');
  const drake = mk(t, 0, 'library', card('Test Dragon', 'Creature — Dragon', '', { p: '5', t: '5' }));
  fire(t, eventOf(t, 'enters-battlefield', perm(t, 0, 'Mountain', 'Basic Land — Mountain', ''), 0), say({ durin: () => drake.instanceId }));
  check('with doubled counters (4+2) the Dragon is still found', has(gy(t), e) && has(bf(t, 0), drake), `${e.zone} ${drake.zone}`);
}

section('Custodi Squire');
{
  const t = base(); main(t);
  const s = perm(t, 0, 'Custodi Squire', 'Creature — Spirit Cleric', 'Flying\nWill of the council — When this creature enters, starting with you, each player votes for an artifact, creature, or enchantment card in your graveyard. Return each card with the most votes or tied for most votes to your hand.', { p: '3', t: '3' });
  const a = mk(t, 0, 'graveyard', BEAR('Vote A')), b = mk(t, 0, 'graveyard', card('Vote B', 'Artifact')), c = mk(t, 0, 'graveyard', card('Vote C', 'Enchantment'));
  enters(t, s, d => /vote:/.test(d.key) ? (d.playerId === pid(t, 0) ? a.instanceId : b.instanceId) : undefined);
  check('a tie returns both', has(t.P(0).deck.hand, a) && has(t.P(0).deck.hand, b) && has(gy(t), c));
}

section('every line runs in the real game, not only in the audit');
{
  const t = base();
  const rows = [
    ["Belbe's Portal", 'Artifact', 'As this artifact enters, choose a creature type.\n{3}, {T}: You may put a creature card of the chosen type from your hand onto the battlefield.'],
    ['Ferropede', 'Artifact Creature — Insect', "This creature can't be blocked.\nWhenever this creature deals combat damage to a player, you may remove a counter from target permanent."],
    ['Najal, the Storm Runner', 'Legendary Creature — Efreet Wizard', 'Whenever Najal attacks, you may pay {2}. If you do, when you next cast an instant or sorcery spell this turn, copy it. You may choose new targets for the copy.'],
    ['Horrid Shadowspinner', 'Creature — Horror', 'Whenever this creature attacks, you may draw cards equal to its power. If you do, discard that many cards.'],
    ['Mortarion, Daemon Primarch', 'Legendary Creature — Astartes Primarch', "At the beginning of your end step, you may pay {X}. If you do, create X 2/2 black Astartes Warrior creature tokens with menace. X can't be greater than the amount of life you lost this turn."],
    ['Lorcan, Warlock Collector', 'Legendary Creature — Devil', "Whenever a creature card is put into an opponent's graveyard from anywhere, you may pay life equal to its mana value. If you do, put it onto the battlefield under your control. It's a Warlock in addition to its other types."],
  ];
  for (const [n, type, text] of rows) { const c = perm(t, 0, n, type, text, /Planeswalker/.test(type) ? { loyalty: '3' } : {}); check(n, runsAll(t, c).length === 0, JSON.stringify(runsAll(t, c))); }
}

done();
