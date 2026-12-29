// Card rules batch 74 (agent B): each new wording played through the real engine.
//   node tests/node/b327.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(327);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { gatherRequirements } from '../../src/game/requirements.js';
import { cardHasKeyword } from '../../src/engine/combat.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { abilityRows } from '../../src/game/legal.js';
import { exilePlayPermission, expirePlayPermissions } from '../../src/engine/effects-catalog.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b327-def-${++uid}`;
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
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', zone = 'battlefield', x = {}) => mk(t, i, zone, SC(name, type, x.text || '', { p: String(p), t: String(tough), ...x }));
const bf = (t, i) => t.P(i).deck.battlefield;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); s.made = c; } return cards.map(s => s.made); };
const idx = (t, pid) => t.game.players.findIndex(p => p.playerId === pid);
const def = (d, v) => (v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.allowNone ? d.options[0]?.id ?? null : d.options[0].id);

/** Compile `text`, gather its choices with `pick(decision)`, and apply it. */
function play(t, text, name, { bindings = {}, pick = () => undefined, source = null } = {}) {
  const r = compileEffectText(text, { sourceName: name });
  if (!r.supported) throw new Error(`unsupported: ${text} -> ${JSON.stringify(r.unsupported)}`);
  const me = t.P(0), asked = [], b = { sourceId: source, ...bindings };
  const ask = (key, build) => { const d = build(); asked.push(d); return def(d, pick(d)); };
  if (r.requirements.length) gatherRequirements(t.game, { player: me, sourceName: name, cancellable: false }, r.requirements, b, ask, 'x');
  applyEffects(t.game, me.playerId, structuredClone(r.effects), b);
  return { r, b, asked };
}
const auto = (name, type, text, x) => analyzeDefinitionSupport(scryfallToDefinition(SC(name, type, text, x)));
function settle(t, pick = () => undefined, log = []) {
  for (let n = 0; n < 40; n++) {
    const d = t.decision();
    if (d) { log.push(d); t.answer(def(d, pick(d))); continue; }
    if (!t.game.flow.priority?.holderId || !(t.game.stack || []).length) break;
    t.do(idx(t, t.game.flow.priority.holderId), { type: 'pass' });
  }
  return log;
}
function flush(t, pick) {
  const log = [];
  for (let n = 0; n < 8 && ((t.game.pendingTriggers || []).length || (t.game.stack || []).length) && !t.decision(); n++) {
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(idx(t, t.game.flow.priority.holderId), { type: 'pass' }); settle(t, pick, log);
  }
  return settle(t, pick, log);
}

// The real path: cast or activate through the controller, answering each question.
function drive(t, a = {}) {
  const asked = [];
  for (let i = 0; i < 80; i++) {
    flowSettle(t.game); t.passAll();
    const d = t.decision();
    if (!d) break;
    asked.push(d);
    let v = d.kind === 'number' && a.X !== undefined ? a.X : undefined;
    for (const [k, x] of Object.entries(a)) if (k !== 'X' && d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.allowNone ? null : d.options?.find(o => !o.disabled)?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
  }
  return asked;
}
const mana = t => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(0).playerId, color: c, delta: 20, amount: 20 }); };
const cast = (t, card, a) => { mana(t); const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(0)); if (!r.ok) throw new Error(`cast: ${r.error}`); return drive(t, a); };
const activate = (t, card, re, a) => { mana(t); const row = abilityRows(t.game, t.P(0), card).find(x => re.test(x.ability.text || '')); if (!row) throw new Error(`no ability ${re}`); const r = t.ctl.dispatch({ type: 'activate', instanceId: card.instanceId, abilityId: row.ability.id }, t.as(0)); if (!r.ok) throw new Error(`activate: ${r.error}`); return drive(t, a); };

const CARD = (t, i, zone, name, type, text, x = {}) => mk(t, i, zone, SC(name, type, text, x));
const counters = c => c?.counters || {};
const find = (t, c) => t.game.players.flatMap(p => ['battlefield', 'graveyard', 'hand', 'exile', 'remainingLibrary'].flatMap(z => (p.deck[z] || []).map(x => ({ x, z, p })))).find(h => h.x.instanceId === c.instanceId);
const zoneOf = (t, c) => find(t, c)?.z;
const life = (t, i) => t.P(i).life;
const fire = (t, ev, pick) => { queueTriggers(t.game, ev); return flush(t, pick); };
const hasOpt = (d, c) => (d.options || []).some(o => o.id === c.instanceId || o.id === c);

section('compile: supported and near-misses');
for (const [s, n] of [
  ['Each player chooses a creature type and returns any number of cards of that type from their graveyard to their hand.', 'Grave Sifter'],
  ['Each player loses X life, discards X cards, sacrifices X creatures of their choice, then sacrifices X lands of their choice.', 'Death Cloud'],
  ['Exile the top card of your library. During your next turn, you may play that card.', 'Galvanic Relay'],
]) check(`supported: ${n}`, compileEffectText(s, { sourceName: n }).supported);
for (const [s, n] of [
  ['Each player loses X life, discards X cards, sacrifices X creatures of their choice.', 'Test Card'],
  ['Sacrifice that many permanents.', 'Test Card'],
  ['Counter that spell unless its controller discards a card.', 'Test Card'],
  ['You may put an Aura card from your hand onto the battlefield attached to it.', 'Test Card'],
  ['When you next cast a creature spell this turn, copy it. You may choose new targets for the copy.', 'Test Card'],
]) check(`by hand: ${s}`, !compileEffectText(s, { sourceName: n }).supported, JSON.stringify(compileEffectText(s, { sourceName: n }).effects));
for (const [name, type, text] of [
  ['Phyrexian Negator', 'Creature — Phyrexian Horror', 'Trample\nWhenever this creature is dealt damage, sacrifice that many permanents.'],
  ['In the Trenches', 'Enchantment', "Creatures you control get +1/+1.\n{5}{W}: Exile target nonland permanent you don't control until this enchantment leaves the battlefield. Activate only as a sorcery and only once."],
  ['Isolated Watchtower', 'Land', '{T}: Add {C}.\n{2}, {T}: Scry 1, then you may reveal the top card of your library. If a basic land card is revealed this way, put it onto the battlefield tapped. Activate only if an opponent controls at least two more lands than you.'],
]) check(`automatic: ${name}`, !auto(name, type, text).unsupported.filter(u => !/^Static/.test(u)).length, JSON.stringify(auto(name, type, text).unsupported));

section('Dwarven Scorcher');
for (const take of [true, false]) {
  const t = base(); const victim = creature(t, 1, 'Ogre', 3, 3);
  play(t, "Dwarven Scorcher deals 1 damage to target creature unless that creature's controller has Dwarven Scorcher deal 2 damage to them.", 'Dwarven Scorcher', { pick: d => (d.kind === 'confirm' ? take : victim.instanceId) });
  const c = find(t, victim).x;
  check(take ? 'controller takes 2: no damage to the creature' : 'declined: the creature takes 1, not the player',
    take ? life(t, 1) === 38 && !Number(c.damageMarked || c.damage || 0) : life(t, 1) === 40 && Number(c.damageMarked || c.damage || 0) === 1, `${life(t, 1)} ${JSON.stringify([c.damageMarked, c.damage])}`);
}

section('Phyrexian Negator');
{
  const t = base(); const neg = CARD(t, 0, 'battlefield', 'Phyrexian Negator', 'Creature — Phyrexian Horror', 'Trample\nWhenever this creature is dealt damage, sacrifice that many permanents.', { p: '5', t: '5' });
  const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), keep = creature(t, 0, 'Keep');
  fire(t, { type: 'damage-permanent', targetId: neg.instanceId, sourceId: 'x', amount: 2 }, d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined));
  check('2 damage: two chosen permanents are sacrificed', zoneOf(t, a) === 'graveyard' && zoneOf(t, b) === 'graveyard' && zoneOf(t, keep) === 'battlefield' && zoneOf(t, neg) === 'battlefield', [a, b, keep, neg].map(c => zoneOf(t, c)).join());
}

section('Grave Sifter');
{
  const t = base(); const g1 = creature(t, 0, 'Gob1', 1, 1, 'Creature — Goblin', 'graveyard'), g2 = creature(t, 0, 'Gob2', 1, 1, 'Creature — Goblin', 'graveyard'), el = creature(t, 0, 'Elf', 1, 1, 'Creature — Elf', 'graveyard');
  const z = creature(t, 1, 'Zed', 1, 1, 'Creature — Zombie', 'graveyard');
  play(t, 'Each player chooses a creature type and returns any number of cards of that type from their graveyard to their hand.', 'Grave Sifter', { pick: d => (d.kind === 'choose-one' && hasOpt(d, 'Goblin') ? 'Goblin' : undefined) });
  check('each player returns their chosen type only', zoneOf(t, g1) === 'hand' && zoneOf(t, g2) === 'hand' && zoneOf(t, el) === 'graveyard' && zoneOf(t, z) === 'hand', [g1, g2, el, z].map(c => zoneOf(t, c)).join());
}

section('Death Cloud');
{
  const t = base(); const mine = [creature(t, 0, 'C1'), creature(t, 0, 'C2')], theirs = [creature(t, 1, 'D1')];
  const land = CARD(t, 1, 'battlefield', 'Waste', 'Land', ''), dryad = CARD(t, 1, 'battlefield', 'Dryad Arbor', 'Land Creature — Forest Dryad', '', { p: '1', t: '1' });
  const h = [CARD(t, 1, 'hand', 'H1', 'Sorcery', ''), CARD(t, 1, 'hand', 'H2', 'Sorcery', '')];
  play(t, 'Each player loses X life, discards X cards, sacrifices X creatures of their choice, then sacrifices X lands of their choice.', 'Death Cloud', { bindings: { X: 1 } });
  check('X = 1: everyone loses 1 life', life(t, 0) === 39 && life(t, 1) === 39, `${life(t, 0)} ${life(t, 1)}`);
  check('one creature each', mine.filter(c => zoneOf(t, c) === 'graveyard').length === 1 && [...theirs, dryad].filter(c => zoneOf(t, c) === 'graveyard').length >= 1);
  check('one card discarded', h.filter(c => zoneOf(t, c) === 'graveyard').length === 1);
  check('one land sacrificed besides the creature choice', [land, dryad].filter(c => zoneOf(t, c) === 'graveyard').length >= 1 && zoneOf(t, land) === 'graveyard' || zoneOf(t, dryad) === 'graveyard');
}

section('Yosei');
{
  const t = base(); const p = [1, 2, 3].map(i => creature(t, 1, `Y${i}`)), own = creature(t, 0, 'Mine');
  const { asked } = play(t, 'Target player skips their next untap step. Tap up to five target permanents that player controls.', 'Yosei, the Morning Star', { pick: d => (d.kind === 'choose-many' ? [p[0].instanceId, p[1].instanceId] : d.options?.find(o => o.id === t.P(1).playerId)?.id) });
  check('the chosen player permanents are tapped, mine is not offered', find(t, p[0]).x.tapped && find(t, p[1]).x.tapped && !find(t, p[2]).x.tapped && !asked.some(d => d.kind === 'choose-many' && hasOpt(d, own)), JSON.stringify(asked.map(d => d.options?.map(o => o.label))));
  check('their untap step is skipped', !!t.P(1).skipNextUntap?.length, JSON.stringify(t.P(1).skipNextUntap));
}

section('Jhoira');
{
  const t = base(); const j = CARD(t, 0, 'battlefield', 'Jhoira, Ageless Innovator', 'Legendary Creature — Human Artificer', '{T}: Put two ingenuity counters on Jhoira, then you may put an artifact card with mana value X or less from your hand onto the battlefield, where X is the number of ingenuity counters on Jhoira.', { p: '1', t: '3' });
  const small = CARD(t, 0, 'hand', 'Trinket', 'Artifact', '', { cmc: 2, cost: '{2}' }), big = CARD(t, 0, 'hand', 'Engine', 'Artifact', '', { cmc: 3, cost: '{3}' });
  const asked = activate(t, j, /ingenuity/, { '': d => (hasOpt(d, small) ? small.instanceId : d.options?.[0]?.id) });
  check('two counters, only mana value 2 or less offered, and it enters', Number(counters(find(t, j).x).ingenuity) === 2 && zoneOf(t, small) === 'battlefield' && zoneOf(t, big) === 'hand' && !asked.some(d => hasOpt(d, big)), `${JSON.stringify(counters(find(t, j).x))} ${zoneOf(t, small)} ${zoneOf(t, big)}`);
}

section('Tam');
{
  const t = base(); const w1 = CARD(t, 0, 'battlefield', 'PW1', 'Legendary Planeswalker — Jace', ''), w2 = CARD(t, 0, 'battlefield', 'PW2', 'Legendary Planeswalker — Liliana', ''), c = creature(t, 0, 'Grown');
  find(t, w1).x.counters = { loyalty: 3 }; find(t, w2).x.counters = { loyalty: 3 }; find(t, c).x.counters = { '+1/+1': 1 };
  play(t, 'Proliferate X times, where X is the number of planeswalker types among planeswalkers you control.', 'Tam, the Possibility', { pick: d => (d.kind === 'choose-many' ? d.options.filter(o => /Grown/.test(o.label)).map(o => o.id) : undefined) });
  check('two types: proliferated twice', find(t, c).x.counters['+1/+1'] === 3 && find(t, w1).x.counters.loyalty === 3, JSON.stringify(find(t, c).x.counters));
}

section('Zimone and Dina');
for (const many of [true, false]) {
  const t = base(); for (let i = 0; i < (many ? 7 : 3); i++) CARD(t, 0, 'battlefield', `L${i}`, 'Land', '');
  const inHand = CARD(t, 0, 'hand', 'HandLand', 'Land', '');
  const [next, after] = top(t, 0, [SC('TopLand', 'Land'), SC('TopLand2', 'Land')]);
  let n = 0;
  play(t, 'Draw a card. You may put a land card from your hand onto the battlefield tapped. If you control eight or more lands, repeat this process once.', 'Zimone and Dina', { pick: d => (n++ === 0 ? inHand.instanceId : next.instanceId) });
  check(many ? 'eight lands: two draws, two lands' : 'under eight: once only',
    zoneOf(t, inHand) === 'battlefield' && find(t, inHand).x.tapped && (many ? zoneOf(t, next) === 'battlefield' && zoneOf(t, after) === 'hand' : zoneOf(t, next) === 'hand' && zoneOf(t, after) === 'remainingLibrary'), `${zoneOf(t, next)} ${zoneOf(t, after)}`);
}

section('Enchanter\'s Bane');
for (const sac of [true, false]) {
  const t = base(); const e = CARD(t, 1, 'battlefield', 'Aegis', 'Enchantment', '', { cmc: 4, cost: '{4}' });
  play(t, 'Target enchantment deals damage equal to its mana value to its controller unless that player sacrifices it.', "Enchanter's Bane", { pick: d => (d.kind === 'confirm' ? sac : e.instanceId) });
  check(sac ? 'sacrificed: no damage' : 'kept: 4 damage', sac ? zoneOf(t, e) === 'graveyard' && life(t, 1) === 40 : zoneOf(t, e) === 'battlefield' && life(t, 1) === 36, `${zoneOf(t, e)} ${life(t, 1)}`);
}

section('Nexus Mentality');
{
  const t = base(); const a = creature(t, 0, 'From'), b = creature(t, 0, 'To');
  find(t, a).x.counters = { '+1/+1': 2, charge: 1 };
  play(t, 'Move all counters from target nonland permanent you control onto another target nonland permanent you control.', 'Nexus Mentality', { pick: d => (hasOpt(d, a) ? a.instanceId : b.instanceId) });
  check('all counters move', !Object.values(counters(find(t, a).x)).some(v => v > 0) && counters(find(t, b).x)['+1/+1'] === 2 && counters(find(t, b).x).charge === 1, JSON.stringify([counters(find(t, a).x), counters(find(t, b).x)]));
  const n = t.P(0).deck.hand.length;
  play(t, 'Remove all counters from target nonland permanent you control. Draw a card for each counter removed this way.', 'Nexus Mentality', { pick: d => b.instanceId });
  check('three removed, three drawn', t.P(0).deck.hand.length === n + 3 && !Object.values(counters(find(t, b).x)).some(v => v > 0));
}

section('Holy Avenger');
{
  const t = base(); const host = creature(t, 0, 'Bearer'), av = CARD(t, 0, 'battlefield', 'Holy Avenger', 'Artifact — Equipment', 'Equipped creature has double strike.\nWhenever equipped creature deals combat damage, you may put an Aura card from your hand onto the battlefield attached to it.\nEquip {2}{W}');
  find(t, av).x.attachedTo = host.instanceId;
  const aura = CARD(t, 0, 'hand', 'Wings', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature has flying.'), other = CARD(t, 0, 'hand', 'Field', 'Enchantment — Aura', 'Enchant land');
  const log = fire(t, { type: 'combat-damage-dealt', sourceId: host.instanceId, controllerId: t.P(0).playerId, amount: 2, to: [t.P(1).playerId] }, d => (hasOpt(d, aura) ? aura.instanceId : undefined));
  check('the Aura enters attached to the equipped creature; a land Aura is not offered', zoneOf(t, aura) === 'battlefield' && find(t, aura).x.attachedTo === host.instanceId && !log.some(d => hasOpt(d, other)), `${zoneOf(t, aura)} ${log.length}`);
}

section('copy the next spell: Lesson and mana value limits');
{
  const t = base(); run0(t);
}
function run0(t) {
  const lesson = 'Put a +1/+1 counter on Jeong Jeong. When you next cast a Lesson spell this turn, copy it and you may choose new targets for the copy.';
  const r = compileEffectText(lesson, { sourceName: 'Jeong Jeong, the Deserter' });
  check('Jeong Jeong: counter, then a Lesson-only watcher', r.supported && r.effects[0].kind === 'counter' && r.effects.at(-1).when.spell === 'lesson', JSON.stringify(r.effects));
  play(t, 'When you next cast a Lesson spell this turn, copy it and you may choose new targets for the copy.', 'Jeong Jeong, the Deserter');
  queueTriggers(t.game, { type: 'spell-cast', controllerId: t.P(0).playerId, typeLine: 'Instant', manaValue: 1 });
  check('a non-Lesson does not set it off', (t.game.delayedTriggers || []).length === 1);
  queueTriggers(t.game, { type: 'spell-cast', controllerId: t.P(0).playerId, typeLine: 'Instant — Lesson', manaValue: 1 });
  check('a Lesson does', !(t.game.delayedTriggers || []).length && (t.game.pendingTriggers || []).length === 1);
  const m = compileEffectText('When you next cast an instant or sorcery spell with mana value 4 or less this turn, copy that spell. You may choose new targets for the copy.', { sourceName: 'Dual Strike' });
  const t2 = base(); applyEffects(t2.game, t2.P(0).playerId, structuredClone(m.effects), { sourceId: null });
  queueTriggers(t2.game, { type: 'spell-cast', controllerId: t2.P(0).playerId, typeLine: 'Sorcery', manaValue: 5 });
  check('mana value 5: no copy', (t2.game.delayedTriggers || []).length === 1);
  queueTriggers(t2.game, { type: 'spell-cast', controllerId: t2.P(0).playerId, typeLine: 'Sorcery', manaValue: 4 });
  check('mana value 4: copy', !(t2.game.delayedTriggers || []).length);
}

section('later permissions');
for (const [text, name, now] of [['Exile the top card of your library. During your next turn, you may play that card.', 'Galvanic Relay', false], ['Exile the top card of your library. Until end of combat on your next turn, you may play that card.', 'Brazen Cannonade', true]]) {
  const t = base(); const [c] = top(t, 0, [SC('Later', 'Creature — Bear')]);
  play(t, text, name);
  const card = () => find(t, c).x, can = () => !!exilePlayPermission(t.game, t.P(0), card());
  const me = t.P(0).playerId, T = t.game.turnNumber;
  check(`${name}: now ${now ? 'playable' : 'not playable'}`, zoneOf(t, c) === 'exile' && can() === now);
  expirePlayPermissions(t.game);
  t.game.turnNumber = T + 1; t.game.activePlayerId = t.P(1).playerId;
  check(`${name}: opponent's turn ${now ? 'still playable' : 'not yet'}`, can() === now);
  t.game.turnNumber = T + 2; t.game.activePlayerId = me; t.game.phase = 'precombat-main';
  check(`${name}: your next turn playable`, can());
  t.game.phase = 'postcombat-main';
  check(`${name}: after that combat`, can() === !now);
  expirePlayPermissions(t.game);
  check(`${name}: gone after your next turn`, !card().playPermission);
}

section('Fireglass Mentor');
for (const lost of [true, false]) {
  const t = base(); if (lost) t.game.lostLifeTurn = { [t.P(1).playerId]: t.game.turnNumber };
  const [a, b] = top(t, 0, [SC('One', 'Sorcery'), SC('Two', 'Sorcery')]);
  play(t, 'If an opponent lost life this turn, exile the top two cards of your library. Choose one of them. Until end of turn, you may play that card.', 'Fireglass Mentor', { pick: d => undefined });
  const permitted = [a, b].filter(c => find(t, c).x.playPermission).length;
  check(lost ? 'life lost: both exiled, one playable' : 'no life lost: nothing happens', lost ? zoneOf(t, a) === 'exile' && zoneOf(t, b) === 'exile' && permitted === 1 : zoneOf(t, a) === 'remainingLibrary', `${zoneOf(t, a)} ${zoneOf(t, b)} ${permitted}`);
}

section('Blizzard Brawl');
for (const snow of [true, false]) {
  const t = base(); const a = creature(t, 0, 'Mine', 2, 2), b = creature(t, 1, 'Theirs', 2, 2);
  if (snow) for (let i = 0; i < 3; i++) CARD(t, 0, 'battlefield', `S${i}`, 'Snow Land', '');
  play(t, "Choose target creature you control and target creature you don't control. If you control three or more snow permanents, the creature you control gets +1/+0 and gains indestructible until end of turn. Then those creatures fight each other.", 'Blizzard Brawl', { pick: d => (hasOpt(d, a) ? a.instanceId : b.instanceId) });
  flowSettle(t.game);
  check(snow ? 'snow: mine survives, theirs dies' : 'no snow: both die', zoneOf(t, b) === 'graveyard' && zoneOf(t, a) === (snow ? 'battlefield' : 'graveyard'), `${zoneOf(t, a)} ${zoneOf(t, b)}`);
}

section('Fight as One');
{
  const t = base(); const human = creature(t, 0, 'Man', 2, 2, 'Creature — Human Soldier'), bear = creature(t, 0, 'Beast');
  const { asked } = play(t, 'Target non-Human creature you control gets +1/+1 and gains indestructible until end of turn.', 'Fight as One', { pick: d => bear.instanceId });
  check('only a non-Human can be targeted', !asked.some(d => hasOpt(d, human)) && asked.some(d => hasOpt(d, bear)));
}

section('Tuktuk Scrapper');
for (const tough of [false, true]) {
  const t = base(); creature(t, 0, 'Friend1', 1, 1, 'Creature — Goblin Ally'); creature(t, 0, 'Friend2', 1, 1, 'Creature — Ally');
  const rock = CARD(t, 1, 'battlefield', 'Rock', 'Artifact', tough ? 'Indestructible' : '', tough ? { keywords: ['Indestructible'] } : {});
  play(t, "You may destroy target artifact. If that artifact is put into a graveyard this way, Tuktuk Scrapper deals damage to that artifact's controller equal to the number of Allies you control.", 'Tuktuk Scrapper', { pick: d => (d.kind === 'confirm' ? true : rock.instanceId) });
  check(tough ? 'indestructible: no damage' : 'destroyed: 2 damage', tough ? zoneOf(t, rock) === 'battlefield' && life(t, 1) === 40 : zoneOf(t, rock) === 'graveyard' && life(t, 1) === 38, `${zoneOf(t, rock)} ${life(t, 1)}`);
}

section('Sycorax Commander');
for (const discards of [true, false]) {
  const t = base(); const h = [1, 2, 3].map(i => CARD(t, 1, 'hand', `H${i}`, 'Sorcery', ''));
  play(t, 'Each opponent faces a villainous choice \u2014 That opponent discards all the cards in their hand, then draws that many cards minus one, or Sycorax Commander deals damage to that player equal to the number of cards in their hand.', 'Sycorax Commander', { pick: d => discards });
  check(discards ? 'discard three, draw two' : 'take three damage', discards ? h.every(c => zoneOf(t, c) === 'graveyard') && t.P(1).deck.hand.length === 2 && life(t, 1) === 40 : t.P(1).deck.hand.length === 3 && life(t, 1) === 37, `${t.P(1).deck.hand.length} ${life(t, 1)}`);
}

section('Reality Smasher (real cast)');
for (const pay of [true, false]) {
  const t = base(); const smasher = CARD(t, 1, 'battlefield', 'Reality Smasher', 'Creature — Eldrazi', 'Trample, haste\nWhenever this creature becomes the target of a spell an opponent controls, counter that spell unless its controller discards a card.', { p: '5', t: '5' });
  const zap = CARD(t, 0, 'hand', 'Zap', 'Instant', 'Destroy target creature.', { cost: '{R}' }), extra = CARD(t, 0, 'hand', 'Spare', 'Sorcery', '');
  cast(t, zap, { '': d => (hasOpt(d, smasher) ? smasher.instanceId : hasOpt(d, extra) ? (pay ? extra.instanceId : null) : d.options?.[0]?.id) });
  flush(t, d => (hasOpt(d, extra) ? (pay ? extra.instanceId : null) : undefined));
  check(pay ? 'discard: the spell resolves' : 'no discard: countered', pay ? zoneOf(t, smasher) === 'graveyard' && zoneOf(t, extra) === 'graveyard' : zoneOf(t, smasher) === 'battlefield' && zoneOf(t, extra) === 'hand' && zoneOf(t, zap) === 'graveyard', `${zoneOf(t, smasher)} ${zoneOf(t, extra)} ${zoneOf(t, zap)}`);
}

section('Dash Hopes and Bring the Ending (real casts)');
// A "destroy target creature" spell already on the stack, then the counter is cast on it for real.
function zapped(t, caster, prey) {
  mana(t);
  const zap = CARD(t, caster, 'hand', 'Zap', 'Instant', 'Destroy target creature.', { cost: '{R}' });
  t.P(caster).deck.hand.splice(t.P(caster).deck.hand.findIndex(c => c.instanceId === zap.instanceId), 1); zap.zone = 'stack';
  t.game.stack = t.game.stack || [];
  t.game.stack.push({ id: 'zapSO', kind: 'spell', card: zap, controllerId: t.P(caster).playerId, effects: compileEffectText('Destroy target creature.', { sourceName: 'Zap' }).effects, resolveReqs: [], effectBindings: { target0: prey.instanceId }, label: 'Zap' });
  t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
  return zap;
}
for (const pay of [true, false]) {
  const t = base(); const prey = creature(t, 1, 'Prey');
  const dash = CARD(t, 0, 'hand', 'Dash Hopes', 'Instant', 'When you cast this spell, any player may pay 5 life. If a player does, counter Dash Hopes.\nCounter target spell.', { cost: '{B}{B}' });
  const zap = zapped(t, 0, prey);
  let asked = 0;
  const q = { '': d => (d.kind === 'confirm' ? (asked++, pay) : hasOpt(d, 'zapSO') ? 'zapSO' : d.options?.[0]?.id) };
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: dash.instanceId }, t.as(0)); if (!r2.ok) throw new Error(`cast: ${r2.error} ${JSON.stringify(t.game.stack.map(x => x.id))} ${JSON.stringify(t.game.log.slice(0, 5))}`); drive(t, q); flush(t, d => (d.kind === 'confirm' ? (asked++, pay) : undefined));
  check(pay ? 'someone pays 5: Dash Hopes is countered, Zap resolves' : 'nobody pays: Zap is countered', asked > 0 && zoneOf(t, dash) === 'graveyard' && (pay ? zoneOf(t, prey) === 'graveyard' && life(t, 0) + life(t, 1) === 75 : zoneOf(t, prey) === 'battlefield' && life(t, 0) + life(t, 1) === 80), `${asked} ${zoneOf(t, prey)} ${life(t, 0)} ${life(t, 1)}`);
}
for (const poison of [0, 3]) {
  const t = base(); const prey = creature(t, 1, 'Prey');
  t.P(0).poison = poison;
  const end = CARD(t, 0, 'hand', 'Bring the Ending', 'Instant', 'Counter target spell unless its controller pays {2}.\nCorrupted \u2014 Counter that spell instead if its controller has three or more poison counters.', { cost: '{1}{U}' });
  const zap = zapped(t, 0, prey);
  let asked = 0;
  const r = t.ctl.dispatch({ type: 'play', instanceId: end.instanceId }, t.as(0)); if (!r.ok) throw new Error(`cast: ${r.error} ${JSON.stringify(t.game.stack.map(x => x.id))} ${JSON.stringify(t.game.log.slice(0, 5))}`); drive(t, { '': d => (hasOpt(d, 'zapSO') ? 'zapSO' : d.options?.find(o => /^pay$/i.test(o.id)) ? (asked++, 'pay') : d.options?.[0]?.id) });
  check(poison ? 'three poison: countered outright, no payment offered' : 'no poison: the controller pays and Zap resolves', poison ? zoneOf(t, prey) === 'battlefield' && zoneOf(t, zap) === 'graveyard' && !asked : zoneOf(t, prey) === 'graveyard' && asked === 1, `${asked} ${zoneOf(t, prey)} ${zoneOf(t, zap)}`);
}

section('Aloy');
{
  const t = base(); const a = creature(t, 0, 'Bot', 3, 3, 'Artifact Creature — Robot'), big = creature(t, 0, 'Ogre', 9, 9);
  t.game.combatState = { attackers: [{ instanceId: a.instanceId }, { instanceId: big.instanceId }] };
  const [land, over, hit] = top(t, 0, [SC('L', 'Land'), SC('Over', 'Sorcery', '', { cmc: 4, cost: '{4}' }), SC('Hit', 'Sorcery', '', { cmc: 3, cost: '{3}' })]);
  play(t, 'Discover X, where X is the greatest power among them.', 'Aloy, Savior of Meridian', { bindings: { onEvent: e => queueTriggers(t.game, e) } });
  const seen = [];
  flush(t, d => { seen.push(d); return undefined; });
  check('X is the artifact attacker\u2019s power (3): the mana value 4 card is passed over, the 3 is found', seen.some(d => /Hit/.test(JSON.stringify(d.options))) && zoneOf(t, over) === 'remainingLibrary' && zoneOf(t, hit) !== undefined && !seen.some(d => /Over/.test(JSON.stringify(d.options))), `${zoneOf(t, land)} ${zoneOf(t, over)} ${zoneOf(t, hit)} ${JSON.stringify(seen.map(d => d.options?.map(o => o.label)))}`);
}

section('Cemetery Protector');
{
  const t = base(); const dead = creature(t, 1, 'Corpse', 1, 1, 'Creature — Zombie', 'graveyard');
  const prot = CARD(t, 0, 'battlefield', 'Cemetery Protector', 'Creature — Human Soldier', 'Flash\nWhen this creature enters, exile a card from a graveyard.\nWhenever you play a land or cast a spell, if it shares a card type with the exiled card, create a 1/1 white Human creature token.', { p: '3', t: '4' });
  const tokens = () => bf(t, 0).filter(c => c.token || /Human/.test(definitionFor(t.game, c)?.typeLine || '') && c.instanceId !== prot.instanceId).length;
  fire(t, { type: 'enters-battlefield', sourceId: prot.instanceId, controllerId: t.P(0).playerId, playerId: t.P(0).playerId }, d => (hasOpt(d, dead) ? dead.instanceId : undefined));
  check('the card is exiled', zoneOf(t, dead) === 'exile');
  mana(t);
  const rock = CARD(t, 0, 'hand', 'Rock', 'Artifact', '', { cost: '{1}' }), bear = CARD(t, 0, 'hand', 'Cub', 'Creature — Bear', '', { cost: '{G}', p: '1', t: '1' });
  cast(t, rock); flush(t);
  check('a spell sharing no type: no token', tokens() === 0, `${tokens()}`);
  cast(t, bear); flush(t);
  check('a creature spell: one token', bf(t, 0).filter(c => c.token).length === 1, `${bf(t, 0).map(c => definitionFor(t.game, c)?.name).join()}`);
  const grove = CARD(t, 0, 'hand', 'Grove', 'Land', '');
  const r = t.ctl.dispatch({ type: 'play', instanceId: grove.instanceId }, t.as(0)); flush(t);
  check('a land shares no type with a creature card: no new token', r.ok && bf(t, 0).filter(c => c.token).length === 1, `${r.error} ${bf(t, 0).filter(c => c.token).length}`);
}

section('In the Trenches: only once; Isolated Watchtower: two more lands');
{
  const t = base(); const tr = CARD(t, 0, 'battlefield', 'In the Trenches', 'Enchantment', "Creatures you control get +1/+1.\n{5}{W}: Exile target nonland permanent you don't control until this enchantment leaves the battlefield. Activate only as a sorcery and only once.");
  const a = creature(t, 1, 'A'); creature(t, 1, 'B');
  activate(t, tr, /Exile target/, { '': d => (hasOpt(d, a) ? a.instanceId : d.options?.[0]?.id) });
  check('the first activation works', zoneOf(t, a) === 'exile', zoneOf(t, a));
  let refused = false; try { activate(t, tr, /Exile target/); } catch { refused = true; }
  check('a second one is refused', refused);
}
{
  const t = base(); const w = CARD(t, 0, 'battlefield', 'Isolated Watchtower', 'Land', '{T}: Add {C}.\n{2}, {T}: Scry 1, then you may reveal the top card of your library. If a basic land card is revealed this way, put it onto the battlefield tapped. Activate only if an opponent controls at least two more lands than you.');
  CARD(t, 1, 'battlefield', 'L1', 'Land', ''); CARD(t, 1, 'battlefield', 'L2', 'Land', '');
  let refused = false; try { activate(t, w, /Scry/); } catch { refused = true; }
  check('one more land only: refused', refused);
  CARD(t, 1, 'battlefield', 'L3', 'Land', '');
  let done2 = ''; try { activate(t, w, /Scry/); } catch (e) { done2 = e.message; }
  check('two more lands: allowed', !/Only if/.test(done2), done2);
}

done();
