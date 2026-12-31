// Phase 14 batch 92 A: popular by-hand cards, each played through the real game.   node tests/node/b379.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(379);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { candidatesFor, canTarget, protectedFrom } from '../../src/game/requirements.js';
import { castText, effectRunsByItself } from '../../src/game/ops.js';
import { validateBlock } from '../../src/engine/rules.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b379-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const spare = t.P(i).deck.remainingLibrary.find(x => t.game.cardDefinitions[x.definitionId]?.name === 'Forest' && !x.b379);
  const c = spare || t.give(i, 'Forest', zone); if (spare && zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone }); c.b379 = true; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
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
    if (d) { asked.push(d); let v = pick(d); if (process.env.DBG) console.log("Q", d.kind, d.title, d.prompt, d.options && d.options.map(o => o.id + ":" + o.label).join(), "->", JSON.stringify(v)); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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



const combats = t => Number(t.game.extraCombats || 0) + Number(t.game.extraBeforeMain2 || 0);
const q = (d, re) => re.test(`${d.title} ${d.prompt}`);
const ids = list => list.map(c => c.instanceId);
const tokens = (t, i, n) => named(t, i, n).filter(c => c.token);
const zoneOf = (t, c) => { for (const p of t.game.players) for (const [z, l] of Object.entries(p.deck)) if (Array.isArray(l) && l.some(x => x.instanceId === c.instanceId)) return z; return '?'; };
const find = (t, c) => t.game.players.flatMap(p => p.deck.battlefield).find(x => x.instanceId === c.instanceId);
const counters = (c, k = '+1/+1') => Number(c?.counters?.[k] || 0);
const pickIds = (...cards) => d => {
  if (!d.options) return undefined;
  const hit = cards.filter(c => d.options.some(o => o.id === (c.instanceId || c))).map(c => c.instanceId || c);
  return hit.length ? (d.kind === 'choose-many' ? hit : hit[0]) : undefined;
};
const supported = (s) => analyzeDefinitionSupport({ ...scryfallToDefinition(s), definitionId: 'x' });
const blockOK = (t, attacker, blocker) => validateBlock({ game: t.game, attacker, blocker, definition: definitionFor(t.game, blocker), attackerDefinition: definitionFor(t.game, attacker) });

section('Fire Nation Palace: firebending 4');
{
  const t = base(); main(t); mana(t);
  const palace = perm(t, 0, 'Fire Nation Palace', 'Land', 'This land enters tapped unless you control a basic land.\n{T}: Add {R}.\n{1}{R}, {T}: Target creature you control gains firebending 4 until end of turn. (Whenever it attacks, add {R}{R}{R}{R}. This mana lasts until end of combat.)');
  const bear = creature(t, 0, 'Cub');
  const r = activate(t, palace, /firebending/i, pickIds(bear));
  check('the creature gains firebending 4', r.ok && (find(t, bear).temporaryEffects || []).some(e => /firebending 4/i.test(e.keyword || '')), r.error || JSON.stringify(find(t, bear).temporaryEffects));
}

section('Not Dead After All: returns tapped with a Wicked Role');
{
  const t = base(); main(t);
  const bear = creature(t, 0, 'Cub');
  cast(t, card('Not Dead After All', 'Instant', 'Until end of turn, target creature you control gains "When this creature dies, return it to the battlefield tapped under its owner\'s control, then create a Wicked Role token attached to it." (Enchanted creature gets +1/+1.)'), pickIds(bear));
  die(t, find(t, bear));
  const back = find(t, bear);
  const role = bf(t, 0).find(c => c.token && c.attachedTo === bear.instanceId);
  check('it is back, tapped', back && back.tapped, `${zoneOf(t, bear)} ${back?.tapped}`);
  check('with a Wicked Role on it', !!role && /Wicked/.test(def(t, role)), role && def(t, role));
  check('which gives +1/+1', back && effectivePower(back, definitionFor(t.game, back), t.game) === 3, back && effectivePower(back, definitionFor(t.game, back), t.game));
}

section('Silkguard: counters on up to X, hexproof for modified ones');
{
  const t = base(); main(t);
  const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), plain = creature(t, 0, 'C');
  const eq = perm(t, 0, 'Stick', 'Artifact — Equipment', 'Equip {1}');
  cast(t, card('Silkguard', 'Instant', 'Put a +1/+1 counter on each of up to X target creatures you control.\nAuras, Equipment, and modified creatures you control gain hexproof until end of turn.', { cost: '{X}{G}' }),
    d => d.kind === 'number' ? 2 : d.kind === 'choose-many' ? ids([a, b]) : undefined);
  const hex = c => cardHasKeyword(find(t, c), definitionFor(t.game, find(t, c)), 'Hexproof', t.game);
  check('two creatures got a counter', counters(find(t, a)) === 1 && counters(find(t, b)) === 1 && counters(find(t, plain)) === 0, [a, b, plain].map(c => counters(find(t, c))).join());
  check('modified creatures and the Equipment have hexproof, the plain one does not', hex(a) && hex(b) && hex(eq) && !hex(plain), [a, b, eq, plain].map(hex).join());
}

section('Crackle with Power: 5X to each of up to X');
{
  const t = base(); main(t);
  const big = creature(t, 1, 'Ox', 9, 9), l0 = life(t, 1);
  cast(t, card('Crackle with Power', 'Sorcery', 'Crackle with Power deals five times X damage to each of up to X targets.', { cost: '{X}{X}{X}{R}{R}' }),
    d => d.kind === 'number' ? 2 : d.kind === 'choose-many' ? [big.instanceId, pid(t, 1)] : undefined);
  check('10 to the creature and 10 to the player', !find(t, big) && life(t, 1) === l0 - 10, `${zoneOf(t, big)} ${l0}->${life(t, 1)}`);
}

section('Emeria Shepherd: hand, or the battlefield off a Plains');
const SHEPHERD = 'Flying\nLandfall — Whenever a land you control enters, you may return target nonland permanent card from your graveyard to your hand. If that land is a Plains, you may return that nonland permanent card to the battlefield instead.';
for (const [land, choice, want] of [['Forest', null, 'hand'], ['Forest', 'no', 'graveyard'], ['Plains', 'battlefield', 'battlefield'], ['Plains', 'hand', 'hand']]) {
  const t = base(); main(t);
  perm(t, 0, 'Emeria Shepherd', 'Creature — Angel', SHEPHERD, { p: '4', t: '4' });
  const dead = mk(t, 0, 'graveyard', BEAR('Lost'));
  const ld = mk(t, 0, 'battlefield', card(land, `Basic Land — ${land}`, ''));
  t.game.pendingTriggers = [];
  fire(t, { type: 'enters-battlefield', sourceId: ld.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: `Basic Land — ${land}`, definitionId: ld.definitionId },
    d => d.options?.some(o => o.id === 'no') ? choice || 'hand' : d.kind === 'confirm' ? true : d.options?.some(o => o.id === dead.instanceId) ? dead.instanceId : undefined);
  check(`${land}, ${choice || 'no choice'}: the card goes to the ${want}`, zoneOf(t, dead) === want, `${zoneOf(t, dead)} ${asked.map(d => d.prompt).join(' / ')}`);
  if (land === 'Forest') check('no battlefield choice off a Forest', !asked.some(d => d.options?.some(o => o.id === 'battlefield')), '');
}

section('Combustible Gearhulk: the opponent decides');
for (const answer of ['draw', 'mill']) {
  const t = base(); main(t);
  const hulk = perm(t, 0, 'Combustible Gearhulk', 'Artifact Creature — Construct', 'First strike\nWhen this creature enters, target opponent may have you draw three cards. If the player doesn\'t, you mill three cards, then this creature deals damage to that player equal to the total mana value of those cards.', { p: '6', t: '6' });
  const three = top(t, 0, [BEAR('M2', { cmc: 2 }), BEAR('M3', { cmc: 3 }), BEAR('M4', { cmc: 4 })]);
  const h0 = hand(t), l0 = life(t, 1);
  enter(t, hulk, d => d.options?.some(o => o.id === answer) ? answer : d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined);
  if (answer === 'draw') check('they let you draw three, no damage', hand(t) === h0 + 3 && life(t, 1) === l0, `${hand(t) - h0} ${l0 - life(t, 1)}`);
  else check('they refuse: three milled and 9 damage', three.every(c => zoneOf(t, c) === 'graveyard') && hand(t) === h0 && life(t, 1) === l0 - 9, `${three.map(c => zoneOf(t, c))} ${l0 - life(t, 1)}`);
  check('the opponent is the one asked', asked.some(d => d.playerId === pid(t, 1) && d.options?.some(o => o.id === 'draw')), JSON.stringify(asked.map(d => d.playerId)));
}

section('Palantír of Orthanc');
for (const answer of ['draw', 'mill']) {
  const t = base(); main(t);
  const pal = perm(t, 0, 'Palantír of Orthanc', 'Legendary Artifact', 'At the beginning of your end step, put an influence counter on Palantír of Orthanc and scry 2. Then target opponent may have you draw a card. If that player doesn\'t, you mill X cards, where X is the number of influence counters on Palantír of Orthanc, and that player loses life equal to the total mana value of those cards.');
  find(t, pal).counters.influence = 1;
  top(t, 0, [BEAR('M2', { cmc: 2 }), BEAR('M3', { cmc: 3 }), BEAR('M4', { cmc: 4 })]);
  const h0 = hand(t), l0 = life(t, 1), g0 = gy(t).length;
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => d.options?.some(o => o.id === answer) ? answer : d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : undefined);
  check(`${answer}: a second influence counter`, counters(find(t, pal), 'influence') === 2, counters(find(t, pal), 'influence'));
  if (answer === 'draw') check('one card drawn', hand(t) === h0 + 1 && life(t, 1) === l0, `${hand(t) - h0}`);
  else check('two milled and that much life lost', gy(t).length === g0 + 2 && life(t, 1) < l0 && life(t, 1) === l0 - gy(t).slice(-2).reduce((n, c) => n + Number(definitionFor(t.game, c).cmc || definitionFor(t.game, c).manaValue || 0), 0), `${gy(t).length - g0} ${l0 - life(t, 1)}`);
}

section('Charismatic Conqueror');
const CONQ = 'Vigilance\nWhenever an artifact or creature an opponent controls enters untapped, they may tap that permanent. If they don\'t, you create a 1/1 white Vampire creature token with lifelink.';
for (const [answer, tapped] of [['tap', false], ['no', false], [null, true]]) {
  const t = base(); main(t);
  perm(t, 0, 'Charismatic Conqueror', 'Creature — Vampire Soldier', CONQ, { p: '2', t: '2' });
  const foe = creature(t, 1, 'Foe'); find(t, foe).tapped = tapped; t.game.pendingTriggers = [];
  fire(t, { type: 'enters-battlefield', sourceId: foe.instanceId, controllerId: pid(t, 1), ownerId: pid(t, 1), typeLine: 'Creature — Bear', definitionId: foe.definitionId, tapped }, d => d.options?.some(o => o.id === answer) ? answer : undefined);
  const vamps = tokens(t, 0, 'Vampire').length;
  if (tapped) check('a permanent that entered tapped triggers nothing', vamps === 0 && !asked.length, `${vamps} ${asked.length}`);
  else if (answer === 'tap') check('they tap it: no token', find(t, foe).tapped && vamps === 0, `${find(t, foe).tapped} ${vamps}`);
  else check('they decline: a Vampire', !find(t, foe).tapped && vamps === 1, `${find(t, foe).tapped} ${vamps}`);
}
{
  const t = base(); main(t);
  perm(t, 0, 'Charismatic Conqueror', 'Creature — Vampire Soldier', CONQ, { p: '2', t: '2' });
  const mine = creature(t, 0, 'Mine'); enter(t, mine);
  check('your own permanents trigger nothing', tokens(t, 0, 'Vampire').length === 0, tokens(t, 0, 'Vampire').length);
}

section('Skrelv: toxic, hexproof from a colour, unblockable by it');
{
  const t = base(); main(t); mana(t);
  const skrelv = perm(t, 0, 'Skrelv, Defector Mite', 'Legendary Artifact Creature — Phyrexian Mite', 'Toxic 1\nSkrelv can\'t block.\n{W/P}, {T}: Choose a color. Another target creature you control gains toxic 1 and hexproof from that color until end of turn. It can\'t be blocked by creatures of that color this turn.', { p: '1', t: '1' });
  const bear = creature(t, 0, 'Cub');
  const red = creature(t, 1, 'Red', 2, 2, 'Creature — Bear', { colors: ['R'] }), green = creature(t, 1, 'Green', 2, 2, 'Creature — Bear', { colors: ['G'] });
  const r = activate(t, skrelv, /toxic/i, d => d.options?.some(o => o.id === bear.instanceId) ? bear.instanceId : d.options?.find(o => /red/i.test(o.label || o.id))?.id);
  const c = find(t, bear);
  check('activated and tapped', r.ok && find(t, skrelv).tapped, r.error);
  check('toxic 1 and hexproof from red', cardHasKeyword(c, definitionFor(t.game, c), 'hexproof from red', t.game) || (c.temporaryEffects || []).some(e => /hexproof from red/.test(e.keyword || '')), JSON.stringify(c.temporaryEffects));
  check('granted toxic recorded', (c.temporaryEffects || []).some(e => e.kind === 'b197A-toxic'), '');
  check('a red creature can\'t block it, a green one can', !blockOK(t, c, red).legal && blockOK(t, c, green).legal, `${blockOK(t, c, red).reasons} / ${blockOK(t, c, green).reasons}`);
}

section('The Black Gate');
{
  const t = base(); main(t); mana(t);
  const gate = perm(t, 0, 'The Black Gate', 'Legendary Land — Gate', 'As The Black Gate enters, you may pay 3 life. If you don\'t, it enters tapped.\n{T}: Add {B}.\n{1}{B}, {T}: Choose a player with the most life or tied for most life. Target creature can\'t be blocked by creatures that player controls this turn.');
  const bear = creature(t, 0, 'Cub'), foe = creature(t, 1, 'Foe'), own = creature(t, 0, 'Own');
  t.P(1).life = 50;
  const r = activate(t, gate, /most life/i, pickIds(bear));
  check('that player\'s creatures can\'t block it', r.ok && !blockOK(t, find(t, bear), foe).legal && blockOK(t, find(t, bear), own).legal, r.error || JSON.stringify(find(t, bear).temporaryEffects));
}
{
  const t = base(); main(t);
  const c = mk(t, 0, 'hand', card('The Black Gate', 'Legendary Land — Gate', 'As The Black Gate enters, you may pay 3 life. If you don\'t, it enters tapped.\n{T}: Add {B}.'));
  const l0 = life(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  const d = t.decision(); if (d) { t.answer('pay'); }
  check('it asks to pay 3 life and enters untapped when paid', r.ok && !!d && life(t) === l0 - 3 && find(t, c) && !find(t, c).tapped, `${r.error} ${l0 - life(t)} ${find(t, c)?.tapped}`);
}

section('Karlach: an extra combat in the first combat only');
const KARLACH = 'Whenever you attack, if it\'s the first combat phase of the turn, untap all attacking creatures. They gain first strike until end of turn. After this phase, there is an additional combat phase.\nChoose a Background (You can have a Background as a second commander.)';
for (const n of [1, 2]) {
  const t = base(); main(t);
  perm(t, 0, 'Karlach, Fury of Avernus', 'Legendary Creature — Tiefling Barbarian', KARLACH, { p: '5', t: '4' });
  const bear = creature(t, 0, 'Cub');
  t.game.phase = 'combat'; t.game.combatNumber = n; t.game.extraCombats = 0; t.game.extraBeforeMain2 = 0;
  find(t, bear).tapped = true;
  t.game.combatState = { attackers: [{ playerId: pid(t, 0), instanceId: bear.instanceId, defenderId: pid(t, 1), targetId: null }], defenders: [pid(t, 1)], blocks: {}, damage: [] };
  fire(t, { type: 'attackers-declared', controllerId: pid(t, 0), playerId: pid(t, 0), attackers: [bear.instanceId], defenders: [pid(t, 1)] });
  const fs = cardHasKeyword(find(t, bear), definitionFor(t.game, find(t, bear)), 'First strike', t.game);
  if (n === 1) check('first combat: untapped, first strike, another combat', !find(t, bear).tapped && fs && combats(t) === 1, `${find(t, bear).tapped} ${fs} ${combats(t)}`);
  else check('second combat: nothing', find(t, bear).tapped && !fs && !combats(t), `${find(t, bear).tapped} ${fs} ${t.game.extraCombats}`);
}

section('Scourge of the Throne');
const SCOURGE = 'Flying\nDethrone (Whenever this creature attacks the player with the most life or tied for most life, put a +1/+1 counter on it.)\nWhenever this creature attacks for the first time each turn, if it\'s attacking the player with the most life or tied for most life, untap all attacking creatures. After this phase, there is an additional combat phase.';
for (const [their, walker] of [[60, false], [5, false], [60, true]]) {
  const t = base(); main(t);
  const dragon = perm(t, 0, 'Scourge of the Throne', 'Creature — Dragon', SCOURGE, { p: '5', t: '5' });
  t.P(1).life = their; t.game.phase = 'combat'; t.game.extraCombats = 0; find(t, dragon).tapped = true;
  t.game.combatState = { attackers: [{ playerId: pid(t, 0), instanceId: dragon.instanceId, defenderId: pid(t, 1), targetId: walker ? 'pw' : null }], defenders: [pid(t, 1)], blocks: {}, damage: [] };
  const ev = () => fire(t, { type: 'attacks', sourceId: dragon.instanceId, controllerId: pid(t, 0), playerId: pid(t, 0), defendingPlayerId: pid(t, 1), definitionId: dragon.definitionId });
  ev();
  if (their === 60 && !walker) {
    check('attacking the richest player: untapped and another combat', !find(t, dragon).tapped && combats(t) === 1, `${find(t, dragon).tapped} ${combats(t)}`);
    ev(); check('only the first time each turn', combats(t) === 1, combats(t));
  } else check(walker ? 'attacking a planeswalker: nothing' : 'not the richest player: nothing', find(t, dragon).tapped && !combats(t), `${find(t, dragon).tapped} ${t.game.extraCombats}`);
}

section('Will of the Abzan, first mode');
{
  const t = base(); main(t);
  const small = creature(t, 1, 'Small', 1, 1), big = creature(t, 1, 'Big', 4, 4), mine = creature(t, 0, 'Mine', 9, 9);
  const l0 = life(t, 1), m0 = life(t);
  cast(t, card('Will of the Abzan', 'Sorcery', 'Choose one. If you control a commander as you cast this spell, you may choose both instead.\n• Any number of target opponents each sacrifice a creature with the greatest power among creatures that player controls and lose 3 life.\n• Return target creature card from your graveyard to the battlefield.'),
    d => d.options?.some(o => /opponents/i.test(o.label || '')) ? (d.kind === 'choose-many' ? [d.options.find(o => /opponents/i.test(o.label)).id] : d.options.find(o => /opponents/i.test(o.label)).id) : d.options?.some(o => o.id === pid(t, 1)) ? [pid(t, 1)] : undefined);
  check('the biggest one goes and they lose 3', !find(t, big) && find(t, small) && find(t, mine) && life(t, 1) === l0 - 3 && life(t) === m0, `${zoneOf(t, big)} ${l0 - life(t, 1)} ${asked.map(d => d.prompt)}`);
}

section('Earthbender Ascension: the fourth counter');
const ASC = 'When this enchantment enters, earthbend 2. Then search your library for a basic land card, put it onto the battlefield tapped, then shuffle.\nLandfall — Whenever a land you control enters, put a quest counter on this enchantment. When you do, if it has four or more quest counters on it, put a +1/+1 counter on target creature you control. It gains trample until end of turn.';
for (const have of [1, 3]) {
  const t = base(); main(t);
  const asc = perm(t, 0, 'Earthbender Ascension', 'Enchantment', ASC);
  const bear = creature(t, 0, 'Cub');
  const ld = mk(t, 0, 'battlefield', card('Forest', 'Basic Land — Forest', ''));
  t.game.pendingTriggers = []; find(t, asc).counters.quest = have;
  fire(t, { type: 'enters-battlefield', sourceId: ld.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Basic Land — Forest', definitionId: ld.definitionId }, pickIds(bear));
  const tr = cardHasKeyword(find(t, bear), definitionFor(t.game, find(t, bear)), 'Trample', t.game);
  check(`${have} counters before: ${have === 3 ? 'counter and trample' : 'only the quest counter'}`, counters(find(t, asc), 'quest') === have + 1 && counters(find(t, bear)) === (have === 3 ? 1 : 0) && tr === (have === 3), `${counters(find(t, asc), 'quest')} ${counters(find(t, bear))} ${tr}`);
}
{
  const t = base(); main(t);
  const asc = mk(t, 0, 'battlefield', card('Earthbender Ascension', 'Enchantment', ASC));
  const land = mk(t, 0, 'battlefield', card('Forest', 'Basic Land — Forest', ''));
  const basic = top(t, 0, [card('Island', 'Basic Land — Island', '')])[0];
  enter(t, asc, pickIds(land, basic));
  check('entering earthbends 2 and fetches a basic land', counters(find(t, land)) === 2 && find(t, basic) && find(t, basic).tapped, `${counters(find(t, land))} ${zoneOf(t, basic)} ${asked.map(d => d.prompt)}`);
}

section('Hit the Mother Lode');
for (const [cmc, want] of [[4, 6], [10, 0]]) {
  const t = base(); main(t);
  top(t, 0, [BEAR('Found', { cmc, cost: `{${cmc}}` })]);
  cast(t, card('Hit the Mother Lode', 'Sorcery', 'Discover 10. If the discovered card\'s mana value is less than 10, create a number of tapped Treasure tokens equal to the difference.'), d => d.options?.some(o => o.id === 'no') ? 'no' : undefined);
  const tr = tokens(t, 0, 'Treasure');
  check(`discover a ${cmc}-drop: ${want} tapped Treasures`, tr.length === want && tr.every(c => c.tapped), `${tr.length} ${asked.map(d => d.prompt)} stack ${t.game.stack.length}`);
}

section('support');
check('Fire Nation Palace line compiles', compileEffectText('Target creature you control gains firebending 4 until end of turn.', { sourceName: 'x' }).supported, '');
check('a near-miss stays by hand', !compileEffectText('Target creature gains firebending 4 until end of turn.', { sourceName: 'x' }).supported, '');
done();
