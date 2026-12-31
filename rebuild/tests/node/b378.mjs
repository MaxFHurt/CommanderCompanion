// Phase 14 batch 91 B: the last by-hand cards, each played through the real game.   node tests/node/b378.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(378);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { candidatesFor, canTarget, protectedFrom } from '../../src/game/requirements.js';
import { castText, effectRunsByItself } from '../../src/game/ops.js';
import { damageStopped } from '../../src/engine/entry.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b378-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const spare = t.P(i).deck.remainingLibrary.find(x => t.game.cardDefinitions[x.definitionId]?.name === 'Forest' && !x.b378);
  const c = spare || t.give(i, 'Forest', zone); if (spare && zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone }); c.b378 = true; c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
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
    if (d) { asked.push(d); let v = pick(d); if (process.env.DBG) console.log("Q", d.kind, d.title, d.prompt, d.options && d.options.map(o => o.id + ":" + o.label).join(), "->", JSON.stringify(v)); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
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
const names = ['Phantasmal Sphere', 'Zealous Inquisitor', "Oracle's Attendants", 'Veiled Apparition', 'Zero, Incorporeal Sensate', 'Elite Spellbinder', 'Rebellion of the Flamekin', 'Dread Wight', 'Infinite Authority', 'Kjeldoran Guard', 'Vodalian War Machine', 'Goblin Flotilla', "Minamo's Meddling"];
// The real card texts (kept here so the suite needs no card data).
const TEXT = {
  'Phantasmal Sphere': ['Creature — Illusion', "Flying\nAt the beginning of your upkeep, put a +1/+1 counter on this creature, then sacrifice this creature unless you pay {1} for each +1/+1 counter on it.\nWhen this creature leaves the battlefield, target opponent creates an X/X blue Orb creature token with flying, where X is the number of +1/+1 counters on this creature.", { p: '0', t: '1', colors: ['U'], keywords: ['Flying'] }],
  'Zealous Inquisitor': ['Creature — Human Cleric', '{1}{W}: The next 1 damage that would be dealt to this creature this turn is dealt to target creature instead.', { p: '2', t: '2' }],
  "Oracle's Attendants": ['Creature — Human Soldier', '{T}: All damage that would be dealt to target creature this turn by a source of your choice is dealt to this creature instead.', { p: '1', t: '5' }],
  'Veiled Apparition': ['Enchantment', 'When an opponent casts a spell, if this permanent is an enchantment, it becomes a 3/3 Illusion creature with flying and "At the beginning of your upkeep, sacrifice this creature unless you pay {1}{U}."', {}],
  'Zero, Incorporeal Sensate': ['Legendary Artifact Creature — Medusan Scientist', "Lifelink\nWhen Zero enters, look at target opponent's hand. You may exile a nonland card from it. For as long as that card remains exiled, its owner may play it. A spell cast this way costs {2} more to cast.", { p: '2', t: '2', keywords: ['Lifelink'] }],
  'Elite Spellbinder': ['Creature — Human Cleric', "Flying\nWhen this creature enters, look at target opponent's hand. You may exile a nonland card from it. For as long as that card remains exiled, its owner may play it. A spell cast this way costs {2} more to cast.", { p: '3', t: '1' }],
  'Rebellion of the Flamekin': ['Kindred Enchantment — Elemental', 'Whenever you clash, you may pay {1}. If you do, create a 3/1 red Elemental Shaman creature token. If you won, that token gains haste until end of turn. (This ability triggers after the clash ends.)', {}],
  'Dread Wight': ['Creature — Zombie', 'At end of combat, put a paralyzation counter on each creature blocking or blocked by this creature and tap those creatures. Each of those creatures doesn\'t untap during its controller\'s untap step for as long as it has a paralyzation counter on it. Each of those creatures gains "{4}: Remove a paralyzation counter from this creature."', { p: '3', t: '4' }],
  'Infinite Authority': ['Enchantment — Aura', 'Enchant creature\nWhenever enchanted creature blocks or becomes blocked by a creature with toughness 3 or less, destroy the other creature at end of combat. At the beginning of the next end step, if that creature was destroyed this way, put a +1/+1 counter on the first creature.', {}],
  'Kjeldoran Guard': ['Creature — Human Soldier', '{T}: Target creature gets +1/+1 until end of turn. When that creature leaves the battlefield this turn, sacrifice this creature. Activate only during combat and only if defending player controls no snow lands.', { p: '1', t: '1' }],
  'Vodalian War Machine': ['Creature — Wall', "Defender\nTap an untapped Merfolk you control: This creature can attack this turn as though it didn't have defender.\nTap an untapped Merfolk you control: This creature gets +2/+1 until end of turn.\nWhen this creature dies, destroy all Merfolk tapped this turn to pay for its abilities.", { p: '0', t: '4', keywords: ['Defender'] }],
  'Goblin Flotilla': ['Creature — Goblin', 'Islandwalk (This creature can\'t be blocked as long as defending player controls an Island.)\nAt the beginning of each combat, unless you pay {R}, whenever this creature blocks or becomes blocked by a creature this combat, that creature gains first strike until end of turn.', { p: '2', t: '2', keywords: ['Islandwalk'] }],
  "Minamo's Meddling": ['Instant', "Counter target spell. That spell's controller reveals their hand, then discards each card with the same name as a card spliced onto that spell.", {}]
};
const C = name => { const [type, text, x] = TEXT[name]; return card(name, type, text, x || {}); };
const put = (t, i, name) => mk(t, i, 'battlefield', C(name));
const yes = d => d.options?.some(o => o.id === 'pay' && !o.disabled) ? 'pay' : undefined;
const no = d => d.options?.some(o => o.id === 'no') ? 'no' : undefined;
const choose = (...ids) => d => ids.map(c => c.instanceId ?? c).find(id => d.options?.some(o => o.id === id));
const upkeep = (t, i, pick) => fire(t, { type: 'upkeep', playerId: pid(t, i) }, pick);
const counters = (c, k = '+1/+1') => Number(c.counters?.[k] || 0);
const block = (t, attacker, blocker, attP = 0) => {
  t.game.combatState = { attackers: [{ instanceId: attacker.instanceId, defenderId: pid(t, 1 - attP) }], blocks: { [pid(t, 1 - attP)]: { assignments: [{ attackerId: attacker.instanceId, blockerId: blocker.instanceId }] } } };
  queueTriggers(t.game, { type: 'blocks', blockerId: blocker.instanceId, attackerId: attacker.instanceId, sourceId: blocker.instanceId, controllerId: pid(t, 1 - attP) });
  settle(t);
};

section('each card is counted as automatic, and near-miss wordings are not');
for (const n of names) {
  const d = scryfallToDefinition(C(n)), r = analyzeDefinitionSupport(d);
  const bad = r.unsupported.filter(u => !/^Static: (?:Enchant creature|Islandwalk|Counter target spell)/.test(u));   // these three lines are applied by other modules (rules-audit counts them)
  check(n, !bad.length, bad.join(' | '));
}
check('another card with the Sphere wording is not read', !compileEffectText('Put a +1/+1 counter on this creature, then sacrifice this creature unless you pay {1} for each +1/+1 counter on it.', { sourceName: 'Other' }).supported);

section('Phantasmal Sphere: a counter, then {1} for each counter');
{
  const t = base(); main(t); const s = put(t, 0, 'Phantasmal Sphere'); mana(t);
  upkeep(t, 0, yes);
  check('paid: one counter and it stays', counters(s) === 1 && has(bf(t, 0), s));
  check('the price asked is {1}', asked.some(d => /pay \{1\}/.test(d.title)), asked.map(d => d.title).join());
  upkeep(t, 0, yes);
  check('the second upkeep asks {2}', asked.some(d => /pay \{2\}/.test(d.title)) && counters(s) === 2);
  upkeep(t, 0, no);
  check('not paid: sacrificed', has(gy(t, 0), s));
  const orb = bf(t, 1).find(c => definitionFor(t.game, c)?.name === 'Orb');
  check('the opponent gets a 3/3 Orb (three counters)', orb && effectivePower(orb, definitionFor(t.game, orb), t.game) === 3, String(orb && effectivePower(orb, definitionFor(t.game, orb), t.game)));
}

section('Zealous Inquisitor: the next 1 damage goes to the target');
{
  const t = base(); main(t); const z = put(t, 0, 'Zealous Inquisitor'), foe = creature(t, 1, 'Foe', 3, 3); mana(t);
  const r = activate(t, z, /next 1 damage/, choose(foe));
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 2 }], { sourceId: foe.instanceId, x: z.instanceId });
  check('1 of 2 damage moved to the target', r.ok && z.damageMarked === 1 && foe.damageMarked === 1, `${r.ok} ${z.damageMarked} ${foe.damageMarked} ${r.error || ''}`);
}

section("Oracle's Attendants: only the chosen source's damage moves");
{
  const t = base(); main(t); const a = put(t, 0, "Oracle's Attendants"), mine = creature(t, 0, 'Mine', 2, 5), foe = creature(t, 1, 'Foe', 3, 3), other = creature(t, 1, 'Other', 1, 1);
  const r = activate(t, a, /source of your choice/, d => choose(/source/i.test(d.prompt) ? foe : mine)(d));
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 2 }], { sourceId: foe.instanceId, x: mine.instanceId });
  applyEffects(t.game, pid(t, 1), [{ kind: 'damage', bind: 'x', amount: 1 }], { sourceId: other.instanceId, x: mine.instanceId });
  check('chosen source moved to the Attendants, the other did not', r.ok && a.damageMarked === 2 && mine.damageMarked === 1, `${r.ok} ${a.damageMarked} ${mine.damageMarked} ${r.error || ''}`);
}

section('Veiled Apparition: becomes a creature with an upkeep cost; a new object forgets it');
{
  const t = base(); main(t); const v = put(t, 0, 'Veiled Apparition');
  const cast1 = i => fire(t, { type: 'spell-cast', controllerId: pid(t, i), definitionId: v.definitionId, typeLine: 'Instant' });
  cast1(0);
  check('your own spell does nothing', effectiveToughness(v, definitionFor(t.game, v), t.game) !== 3 && !v.grantedText?.length);
  cast1(1); cast1(1);
  check('an opponent casting makes it a 3/3 flyer, granted once', effectivePower(v, definitionFor(t.game, v), t.game) === 3 && cardHasKeyword(v, definitionFor(t.game, v), 'flying', t.game) && v.temporaryGrants?.length === 1 && v.grantedText?.length === 1);
  mana(t); upkeep(t, 0, yes);
  check('paid {1}{U}: it stays', has(bf(t, 0), v));
  upkeep(t, 0, no);
  check('not paid: sacrificed', has(gy(t, 0), v));
  moveCard(t.game, v.instanceId, 'battlefield', {});
  const back = bf(t, 0).find(c => c.instanceId === v.instanceId);
  check('back on the battlefield it has no upkeep cost', !back.grantedText?.length);
}

section('Zero and Elite Spellbinder: exile from hand, the owner may play it for {2} more');
for (const n of ['Zero, Incorporeal Sensate', 'Elite Spellbinder']) {
  const t = base(); main(t); const z = put(t, 0, n);
  const spell = mk(t, 1, 'hand', card('Big Bear', 'Creature — Bear', '', { cost: '{1}{G}', p: '2', t: '2' })), land = mk(t, 1, 'hand', LAND());
  enter(t, z, d => d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : choose(spell)(d));
  const q = asked.find(d => /hand:/.test(d.prompt || ''));
  check(`${n}: the pick is private and never offers a land`, q?.private && q.playerId === pid(t, 0) && !q.options.some(o => o.id === land.instanceId) && /Big Bear/.test(q.prompt));
  const x = t.P(1).deck.exile.find(c => c.instanceId === spell.instanceId);
  check(`${n}: exiled, owner may play it at {3}{G}`, x?.playPermission?.playerId === pid(t, 1) && x.playPermission.altCost === '{3}{G}', JSON.stringify(x?.playPermission));
  t.game.activePlayerId = pid(t, 1);
  t.edit({ kind: 'turn-ignored' === 'x' ? '' : 'mana', playerId: pid(t, 1), color: 'G', delta: 30, amount: 30 });
  const row = abilityRows; void row;
  t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  const r = t.ctl.dispatch({ type: 'play', instanceId: spell.instanceId }, t.as(1));
  check(`${n}: the owner can cast it from exile`, r.ok, r.error);
}

section('Rebellion of the Flamekin: haste only for the winner');
for (const won of [true, false]) {
  const t = base(); main(t); put(t, 0, 'Rebellion of the Flamekin'); mana(t);
  fire(t, { type: 'clash', playerId: pid(t, 0), controllerId: pid(t, 0), won }, yes);
  const k = bf(t, 0).find(c => c.token);
  check(`won=${won}: token made, haste ${won}`, k && cardHasKeyword(k, definitionFor(t.game, k), 'haste', t.game) === won);
}
{
  const t = base(); main(t); put(t, 0, 'Rebellion of the Flamekin'); mana(t);
  fire(t, { type: 'clash', playerId: pid(t, 0), controllerId: pid(t, 0), won: true }, no);
  check('not paid: no token', !bf(t, 0).some(c => c.token));
}

section('Dread Wight: counters, tapped, no untap while the counter is there');
{
  const t = base(); main(t); const w = put(t, 0, 'Dread Wight'), foe = creature(t, 1, 'Foe', 2, 6), idle = creature(t, 1, 'Idle', 2, 2);
  t.game.combatState = { attackers: [{ instanceId: w.instanceId, defenderId: pid(t, 1) }], blocks: { [pid(t, 1)]: { assignments: [{ attackerId: w.instanceId, blockerId: foe.instanceId }] } } };
  fire(t, { type: 'end-combat', playerId: pid(t, 0) });
  check('the blocker is paralyzed and tapped, others are not', counters(foe, 'paralyzation') === 1 && foe.tapped && !idle.tapped && !counters(idle, 'paralyzation'));
  t.game.combatState = null;
  const turnOf = i => { t.end(i); };
  t.autoPass = true; turnOf(0);
  check('it stays tapped through its untap step', t.game.activePlayerId === pid(t, 1) && foe.tapped, `${t.game.activePlayerId === pid(t, 1)} ${foe.tapped}`);
  t.autoPass = false; mana(t, 1);
  const rowx = abilityRows(t.game, t.P(1), foe).find(r => /paralyzation/.test(r.ability.text));
  t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  const r = rowx ? t.ctl.dispatch({ type: 'activate', instanceId: foe.instanceId, abilityId: rowx.ability.id }, t.as(1)) : { ok: false, error: 'no ability' };
  settle(t);
  check('{4} removes the counter', r.ok && !counters(foe, 'paralyzation'), r.error);
}

section('Infinite Authority: toughness 3 or less dies at end of combat, then a counter at the end step');
for (const tough of [3, 4]) {
  const t = base(); main(t); const host = creature(t, 0, 'Host', 1, 9), aura = put(t, 0, 'Infinite Authority'), foe = creature(t, 1, 'Foe', 1, tough);
  aura.attachedTo = host.instanceId; host.attachments = [aura.instanceId];
  block(t, host, foe);
  check(`toughness ${tough}: nothing dies yet`, has(bf(t, 1), foe));
  fire(t, { type: 'end-combat', playerId: pid(t, 0) });
  check(`toughness ${tough}: ${tough <= 3 ? 'destroyed' : 'survives'} at end of combat`, has(gy(t, 1), foe) === (tough <= 3));
  check('no counter before the end step', !counters(host));
  fire(t, { type: 'end-step', playerId: pid(t, 0) });
  check(`toughness ${tough}: counter ${tough <= 3 ? 'added' : 'not added'}`, counters(host) === (tough <= 3 ? 1 : 0));
}
{
  const t = base(); main(t); const host = creature(t, 0, 'Host', 1, 9), aura = put(t, 0, 'Infinite Authority'), foe = creature(t, 1, 'Foe', 1, 2, 'Creature — Bear', { keywords: ['Indestructible'], text: 'Indestructible' });
  aura.attachedTo = host.instanceId; host.attachments = [aura.instanceId];
  block(t, host, foe); fire(t, { type: 'end-combat', playerId: pid(t, 0) }); fire(t, { type: 'end-step', playerId: pid(t, 0) });
  check('indestructible: not destroyed, no counter', has(bf(t, 1), foe) && !counters(host));
}

section('Goblin Flotilla: unpaid, its partner in combat gains first strike');
for (const paid of [false, true]) {
  const t = base(); main(t); const g = put(t, 0, 'Goblin Flotilla'), foe = creature(t, 1, 'Foe', 2, 2); mana(t);
  fire(t, { type: 'begin-combat', playerId: pid(t, 0) }, paid ? yes : no);
  block(t, g, foe);
  check(`paid=${paid}: blocker first strike ${!paid}`, cardHasKeyword(foe, definitionFor(t.game, foe), 'first strike', t.game) === !paid);
  check('the Flotilla itself gets none', !cardHasKeyword(g, definitionFor(t.game, g), 'first strike', t.game));
}
{
  const t = base(); main(t); const g = put(t, 0, 'Goblin Flotilla'), foe = creature(t, 1, 'Foe', 2, 2);
  fire(t, { type: 'begin-combat', playerId: pid(t, 0) }, no);
  fire(t, { type: 'end-combat', playerId: pid(t, 0) });
  block(t, g, foe);
  check('the effect ends with that combat', !cardHasKeyword(foe, definitionFor(t.game, foe), 'first strike', t.game));
}

section('Kjeldoran Guard: combat only, no snow lands, sacrificed when the pumped creature leaves');
{
  const t = base(); main(t); const g = put(t, 0, 'Kjeldoran Guard'), pal = creature(t, 0, 'Pal', 2, 2), foe = creature(t, 1, 'Foe', 2, 2);
  let r = activate(t, g, /\+1\/\+1/, choose(pal));
  check('not outside combat', !r.ok);
  t.game.phase = 'declare-blockers'; t.game.combatState = { attackers: [{ instanceId: pal.instanceId, defenderId: pid(t, 1) }], blocks: {} };
  const snow = mk(t, 1, 'battlefield', card('Snow Isle', 'Basic Snow Land — Island'));
  r = activate(t, g, /\+1\/\+1/, choose(pal));
  check('not while the defender has a snow land', !r.ok, r.error);
  moveCard(t.game, snow.instanceId, 'graveyard', {});
  r = activate(t, g, /\+1\/\+1/, choose(pal));
  const now = bf(t, 0).find(c => c.instanceId === pal.instanceId);
  check('pumps', r.ok && effectivePower(now, definitionFor(t.game, now), t.game) === 3, r.error);
  die(t, foe);
  check('another creature leaving does nothing', has(bf(t, 0), g));
  die(t, bf(t, 0).find(c => c.instanceId === pal.instanceId));
  check('the pumped creature leaving sacrifices the Guard', has(gy(t, 0), g));
}

section('Vodalian War Machine: the Merfolk that paid die with it');
{
  const t = base(); main(t); const w = put(t, 0, 'Vodalian War Machine'), a = creature(t, 0, 'Fish A', 1, 1, 'Creature — Merfolk'), b = creature(t, 0, 'Fish B', 1, 1, 'Creature — Merfolk');
  const r = activate(t, w, /\+2\/\+1/, choose(a));
  check('pumped by tapping A', r.ok && a.tapped && !b.tapped && effectivePower(w, definitionFor(t.game, w), t.game) === 2, r.error);
  die(t, w);
  check('A is destroyed, B is not', has(gy(t, 0), a) && has(bf(t, 0), b));
}
{
  const t = base(); main(t); const w = put(t, 0, 'Vodalian War Machine'), a = creature(t, 0, 'Fish A', 1, 1, 'Creature — Merfolk');
  activate(t, w, /\+2\/\+1/); t.game.turnNumber += 1; die(t, w);
  check('a Merfolk tapped last turn survives', has(bf(t, 0), a));
}

section("Minamo's Meddling: counter, reveal, discard the spliced names");
{
  const t = base(); main(t); t.game.activePlayerId = pid(t, 1);
  const bolt = mk(t, 1, 'hand', card('Arc Ping', 'Instant — Arcane', 'You gain 1 life.', { cost: '{1}' }));
  const splicer = mk(t, 1, 'hand', card('Splice Gift', 'Instant — Arcane', 'You gain 2 life.\nSplice onto Arcane {1}', { cost: '{1}' }));
  const twin = mk(t, 1, 'hand', card('Splice Gift', 'Instant — Arcane', 'You gain 2 life.\nSplice onto Arcane {1}', { cost: '{1}' }));
  const keep = mk(t, 1, 'hand', card('Keeper', 'Creature — Bear', '', { cost: '{1}', p: '1', t: '1' }));
  const med = mk(t, 0, 'hand', { ...C("Minamo's Meddling"), mana_cost: '{2}{U}{U}' });
  mana(t, 1); mana(t, 0);
  t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
  const r1 = t.ctl.dispatch({ type: 'play', instanceId: bolt.instanceId }, t.as(1));
  for (let n = 0; n < 5 && t.decision(); n++) { const d = t.decision(); t.answer(d.kind === 'choose-many' ? [splicer.instanceId] : d.options[0].id); }
  if (t.game.flow.priority?.holderId === pid(t, 1)) t.do(1, { type: 'pass' });
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: med.instanceId }, t.as(0));
  settle(t);
  check('both casts went through', r1.ok && r2.ok, `${r1.error || ''} ${r2.error || ''}`);
  check('the spell is countered', has(gy(t, 1), bolt) && t.P(1).life === 40, `${has(gy(t, 1), bolt)} ${t.P(1).life}`);
  check('both copies of the spliced name are discarded, the rest kept', has(gy(t, 1), splicer) && has(gy(t, 1), twin) && has(t.P(1).deck.hand, keep), t.P(1).deck.hand.map(c => def(t, c)).join());
}
section('real combat: Infinite Authority and Dread Wight through attack and block');
for (const which of ['Infinite Authority', 'Dread Wight']) {
  const t = base(); main(t);
  const hero = which === 'Dread Wight' ? put(t, 0, 'Dread Wight') : creature(t, 0, 'Host', 1, 9);
  if (which === 'Infinite Authority') { const aura = put(t, 0, which); aura.attachedTo = hero.instanceId; hero.attachments = [aura.instanceId]; }
  const foe = creature(t, 1, 'Foe', 1, which === 'Dread Wight' ? 9 : 3);
  t.game.phase = 'begin-combat'; t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
  const find = c => [...bf(t, 0), ...bf(t, 1), ...gy(t, 0), ...gy(t, 1)].find(x => x.instanceId === c.instanceId);
  let attacked = false, blocked = false, r1, r2;
  for (let n = 0; n < 60 && t.game.activePlayerId === pid(t, 0) && t.game.phase !== 'end-step'; n++) {
    const d = t.decision();
    if (d) { t.answer(d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!attacked) { r1 = t.try(0, { type: 'attack', attacks: [{ instanceId: hero.instanceId, defenderId: pid(t, 1) }] }); attacked = r1.ok; if (attacked) continue; }
    if (attacked && !blocked) { r2 = t.try(1, { type: 'block', assignments: [{ blockerId: foe.instanceId, attackerId: hero.instanceId }] }); if (r2.ok) { blocked = true; continue; } }
    const h = t.game.flow.priority?.holderId;
    if (!h) break;
    t.do(t.game.players.findIndex(p => p.playerId === h), { type: 'pass' });
  }
  settle(t);
  if (which === 'Infinite Authority') fire(t, { type: 'end-step', playerId: pid(t, 0) });
  const f = find(foe);
  check(`${which}: attacked and blocked`, attacked && blocked, `${r1?.error || ''} ${r2?.error || ''} ${t.game.phase}`);
  if (which === 'Dread Wight') check('Dread Wight: the blocker ends up paralyzed and tapped', counters(f, 'paralyzation') === 1 && f.tapped, `${t.game.phase} ${JSON.stringify(f.counters)} ${f.tapped}`);
  else check('Infinite Authority: blocker destroyed, host has its counter at the end step', f.zone === 'graveyard' && counters(find(hero)) === 1, `${t.game.phase} ${f.zone} ${JSON.stringify(find(hero).counters)}`);
}
done();
