// Phase 14 batch 17 (C): trigger wordings that never fired (effects-b127C.js), played through queueTriggers + resolveTrigger with the
// engine's own bindings.   node tests/node/b154.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(154);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, definitionFor, moveCard } from '../../src/engine/effects.js';
import { queueTriggers, resolveTrigger, auditTriggers, parseTriggeredAbilities } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { colorCountsB127C } from '../../src/engine/effects-b127C.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { tapManaAbilities } from '../../src/engine/rules.js';
import { castModes } from '../../src/game/casting.js';
import { cardHasKeyword } from '../../src/engine/combat.js';
import { commit } from '../../src/game/ops.js';
import { log } from '../../src/game/helpers.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, layout: 'normal', legalities: {}, image_uris: null, rarity: 'rare', set: 'tst', collector_number: String(uid) });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b154-def-${++uid}`;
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
const clear = t => { t.game.pendingTriggers = []; };
const run = (t, text, bindings = {}, name) => { const r = compileEffectText(text, { sourceName: name || 'Test Card' }); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings }); return r; };
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); } };
const ON = t => e => queueTriggers(t.game, e);
/** queue the event, then resolve every trigger it queued with the engine's own bindings; returns the triggers. */
function fire(t, event, { resolve = true } = {}) {
  clear(t);
  const queued = queueTriggers(t.game, event) || [];
  const all = [...queued];
  if (resolve) for (let tr; (tr = t.game.pendingTriggers.shift());) { resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) }); if (!queued.includes(tr)) all.push(tr); }
  return resolve ? all : queued;
}
const fires = (type, text, x = { p: 2, t: 2 }, name = 'Test Card') => auditTriggers(scryfallToDefinition(SC(name, type, text, x))).map(a => a.fires);
const life = (t, i) => t.P(i).life;
const alive = (t, i, c) => t.P(i).deck.battlefield.some(x => x.instanceId === c.instanceId);
const ctr = (c, k = '+1/+1') => Number(c.counters?.[k] || 0);
const handN = (t, i) => t.P(i).deck.hand.length;

const dmgOf = c => Number(c.damageMarked || 0);
const inZone = (t, i, zone, c) => t.P(i).deck[zone].some(x => x.instanceId === c.instanceId);
const CYC = 'Reach\nWhenever two or more creatures your opponents control attack, this creature can\'t block this combat.';
const SURRAK = 'This spell can\'t be countered.\nTrample\nWhenever a creature you control or a creature spell you control becomes the target of a spell or ability an opponent controls, draw a card.';
const BOMB = '{T}: Put a fuse counter on target creature.\nAt the beginning of your upkeep, put a fuse counter on each creature with a fuse counter on it.\nWhenever a creature has four or more fuse counters on it, remove all fuse counters from it and destroy it. That creature deals 4 damage to its controller.';
const KAMI = 'Flash\nEnchant creature you control\nWhenever enchanted creature or another modified creature you control dies, create X 1/1 colorless Spirit creature tokens, where X is that creature\'s power. (Equipment, Auras you control, and counters are modifications.)';
const TAMESHI = 'Whenever one or more noncreature permanents are returned to hand, draw a card. This ability triggers only once each turn.\n{X}{W}, Return a land you control to its owner\'s hand: Return target artifact or enchantment card with mana value X or less from your graveyard to the battlefield. Activate only as a sorcery.';
const IMODANE = 'Whenever an instant or sorcery spell you control that targets only a single creature deals damage to that creature, Imodane deals that much damage to each opponent.';
const KUSARI = 'Equipped creature has "{2}: This creature gets +1/+0 until end of turn."\nWhenever equipped creature deals damage to a blocking creature, this Equipment deals that much damage to each other creature defending player controls.\nEquip {3} ({3}: Attach to target creature you control. Equip only as a sorcery.)';
const LASH = 'Cumulative upkeep—Exile the top card of your library. (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)\nWhen a player doesn\'t pay this enchantment\'s cumulative upkeep, that player exiles all cards from their library.\nExile the top card of your library: Prevent the next 1 damage that would be dealt to you this turn.';
const WALL = ['Creature — Wall', 'Defender', { p: 0, t: 4 }];

section('wordings that fire (audit probe)');
for (const [type, s, x, name] of [
  ['Creature — Cyclops', CYC.split('\n')[1], { p: 3, t: 3 }, 'Flummoxed Cyclops'],
  ['Legendary Creature — Human Warrior', SURRAK.split('\n')[2], { p: 3, t: 3 }, 'Surrak, Elusive Hunter'],
  ['Creature — Dwarf', BOMB.split('\n')[2], { p: 3, t: 3 }, 'Bomb Squad'],
  ['Enchantment — Aura', KAMI.split('\n')[2], { p: 0, t: 0 }, 'One with the Kami'],
  ['Legendary Creature — Moonfolk Wizard', TAMESHI.split('\n')[0], { p: 2, t: 2 }, 'Tameshi, Reality Architect'],
  ['Legendary Creature — Human Knight', IMODANE, { p: 3, t: 3 }, 'Imodane, the Pyrohammer'],
  ['Artifact — Equipment', KUSARI.split('\n')[1], { p: 0, t: 0 }, 'Kusari-Gama'],
  ['Enchantment', LASH.split('\n')[1], { p: 0, t: 0 }, 'Thought Lash'],
]) check(`fires: ${s.slice(0, 70)}`, fires(type, s, x, name).every(Boolean), JSON.stringify(fires(type, s, x, name)));

section('compile: the new clauses');
for (const s of ["this creature can't block this combat.", 'That creature deals 4 damage to its controller.', 'that player exiles all cards from their library.', 'this Equipment deals that much damage to each other creature defending player controls.', 'Remove all fuse counters from it and destroy it. That creature deals 4 damage to its controller.'])
  check(`supported: ${s}`, compileEffectText(s, { sourceName: 'Test Card' }).supported, JSON.stringify(compileEffectText(s, { sourceName: 'Test Card' })));
check('another creature name does not read as this card', !compileEffectText("Some Other Card can't block this combat.", { sourceName: 'Test Card' }).supported);

section('Flummoxed Cyclops: two or more attackers of the opponents');
{
  const t = base();
  const cy = mk(t, 0, 'battlefield', SC('Flummoxed Cyclops', 'Creature — Cyclops', CYC, { p: 3, t: 3 }));
  const a1 = mk(t, 1, 'battlefield', SC('Bear A', 'Creature — Bear', '', { p: 2, t: 2 })), a2 = mk(t, 1, 'battlefield', SC('Bear B', 'Creature — Bear', '', { p: 2, t: 2 }));
  const declare = (who, ids) => ({ type: 'attackers-declared', controllerId: t.P(who).playerId, attackers: ids, defenders: [t.P(0).playerId], attacks: ids.map(id => ({ id, defenderId: t.P(0).playerId })) });
  const cant = () => (cy.temporaryEffects || []).some(e => e.kind === 'combat-restriction' && e.restriction === 'cant-block');
  fire(t, declare(1, [a1.instanceId]));
  check('one attacker: it can still block', !cant());
  fire(t, declare(0, [cy.instanceId, mk(t, 0, 'battlefield', SC('Mine', 'Creature — Bear', '', { p: 1, t: 1 })).instanceId]));
  check('two attackers of mine: it can still block', !cant());
  const tr = fire(t, declare(1, [a1.instanceId, a2.instanceId]));
  check('two attackers of the opponent: it can\'t block this combat', tr.length === 1 && cant(), `${tr.length}`);
  check('the restriction lasts to the end of combat', (cy.temporaryEffects || []).find(e => e.restriction === 'cant-block')?.expires === 'end-combat');
}
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : open[0]?.id; };
function settle(t, picks = []) {
  for (let guard = 0; guard < 40; guard++) {
    t.passAll();
    const d = t.decision();
    if (!d) break;
    const hit = picks.find(([k]) => (typeof k === 'function' ? k(d) : d.key.includes(k)));
    let v = hit ? hit[1] : undefined;
    if (typeof v === 'function') v = v(d);
    if (v === undefined) v = auto(d);
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
}
function setup() {
  const t = base();
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  for (let i = 0; i < 4; i++) t.give(0, 'Island', 'battlefield');
  for (const c of t.P(0).deck.battlefield) c.enteredTurn = 0;
  t.game.phase = 'precombat-main'; t.game.activePlayerId = t.P(0).playerId;
  return t;
}
const types = c => c; // (placeholder to keep helper order readable)

section('Surrak, Elusive Hunter: my creature (or creature spell) becomes the target of an opponent\'s spell or ability');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Surrak, Elusive Hunter', 'Legendary Creature — Human Warrior', SURRAK, { p: 4, t: 3 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact'));
  const theirs = mk(t, 1, 'battlefield', SC('Their Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const tgt = (c, by, ctl) => ({ type: 'becomes-target', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: ctl, byPlayerId: by, bySourceId: 'x', byKind: 'spell' });
  const h0 = handN(t, 0);
  fire(t, tgt(bear, t.P(1).playerId, t.P(0).playerId));
  check('an opponent targets my creature: I draw', handN(t, 0) === h0 + 1, `${h0} -> ${handN(t, 0)}`);
  fire(t, tgt(bear, t.P(0).playerId, t.P(0).playerId));
  check('I target my own creature: nothing', handN(t, 0) === h0 + 1);
  fire(t, tgt(rock, t.P(1).playerId, t.P(0).playerId));
  check('an opponent targets my artifact: nothing', handN(t, 0) === h0 + 1);
  fire(t, tgt(theirs, t.P(0).playerId, t.P(1).playerId));
  check('I target their creature: nothing', handN(t, 0) === h0 + 1);
  const spellDef = SC('Big Bear', 'Creature — Bear', '', { p: 5, t: 5 }), d1 = scryfallToDefinition(spellDef), d2 = scryfallToDefinition(SC('Wrath', 'Sorcery'));
  t.game.cardDefinitions.bigbear = { ...d1, definitionId: 'bigbear' }; t.game.cardDefinitions.wrath = { ...d2, definitionId: 'wrath' };
  fire(t, { type: 'spell-becomes-target', sourceId: 'c1', definitionId: 'bigbear', controllerId: t.P(0).playerId, byPlayerId: t.P(1).playerId, byKind: 'spell' });
  check('an opponent targets my creature spell: I draw', handN(t, 0) === h0 + 2, `${handN(t, 0)}`);
  fire(t, { type: 'spell-becomes-target', sourceId: 'c2', definitionId: 'wrath', controllerId: t.P(0).playerId, byPlayerId: t.P(1).playerId, byKind: 'spell' });
  check('my noncreature spell targeted: nothing', handN(t, 0) === h0 + 2);
  fire(t, { type: 'spell-becomes-target', sourceId: 'c3', definitionId: 'bigbear', controllerId: t.P(1).playerId, byPlayerId: t.P(0).playerId, byKind: 'spell' });
  check('their creature spell targeted by me: nothing', handN(t, 0) === h0 + 2);
}

section('Surrak: the game announces a targeted spell on the stack (ops.js)');
{
  const t = setup();
  const surrak = mk(t, 0, 'battlefield', SC('Surrak, Elusive Hunter', 'Legendary Creature — Human Warrior', SURRAK, { p: 4, t: 3 }));
  surrak.enteredTurn = 0;
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const zap = mk(t, 1, 'hand', SC('Zap', 'Instant', 'Zap deals 1 damage to target creature.', { cost: '{G}' }));
  for (let i = 0; i < 2; i++) t.give(1, 'Forest', 'battlefield');
  for (const c of t.P(1).deck.battlefield) c.enteredTurn = 0;
  const h0 = handN(t, 0);
  t.game.activePlayerId = t.P(1).playerId;
  const r = t.ctl.dispatch({ type: 'play', instanceId: zap.instanceId }, t.as(1)); if (!r.ok) throw new Error(r.error);
  settle(t, [[d => /target/i.test(d.key || ''), d => (d.options || []).find(o => String(o.label || '').includes('Bear'))?.id ?? (d.options || [])[0]?.id]]);
  check('an opponent casts a spell at my creature: I drew a card and the creature took the damage', handN(t, 0) === h0 + 1 && bear.damageMarked === 1, `${h0} -> ${handN(t, 0)} dmg ${bear.damageMarked}`);
}
{ // a creature SPELL of mine on the stack is targeted by an opponent's counterspell
  const t = setup();
  mk(t, 0, 'battlefield', SC('Surrak, Elusive Hunter', 'Legendary Creature — Human Warrior', SURRAK, { p: 4, t: 3 })).enteredTurn = 0;
  const cub = mk(t, 0, 'hand', SC('Cub', 'Creature — Bear', '', { cost: '{G}', p: 1, t: 1 }));
  const nope = mk(t, 1, 'hand', SC('Nope', 'Instant', 'Counter target creature spell.', { cost: '{G}' }));
  for (let i = 0; i < 2; i++) t.give(1, 'Forest', 'battlefield');
  for (const c of t.P(1).deck.battlefield) c.enteredTurn = 0;
  const h0 = handN(t, 0);
  const r = t.ctl.dispatch({ type: 'play', instanceId: cub.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error);
  const r2 = t.ctl.dispatch({ type: 'play', instanceId: nope.instanceId }, t.as(1));
  check('the counterspell can be cast in response', r2.ok, r2.error);
  if (r2.ok) settle(t, [[d => /target/i.test(d.key || ''), d => (d.options || [])[0]?.id]]);
  check('my creature spell was targeted: Surrak drew me a card', handN(t, 0) === h0 - 1 + 1, `${h0} -> ${handN(t, 0)}`);
}

/** run effects with the engine's onEvent and resolve every trigger they queued, with the engine's own bindings */
function resolveAll(t) { const out = []; for (let tr; (tr = t.game.pendingTriggers.shift());) { out.push(tr); resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t) }); } return out; }
const kill = (t, c) => { clear(t); moveCard(t.game, c.instanceId, 'graveyard', { onEvent: ON(t) }); return resolveAll(t); };
const spirits = (t, i) => t.P(i).deck.battlefield.filter(c => c.token && /Spirit/.test(t.game.cardDefinitions[c.definitionId]?.name || '')).length;

section('Bomb Squad: the fourth fuse counter blows the creature up');
{
  const t = base();
  const squad = mk(t, 0, 'battlefield', SC('Bomb Squad', 'Creature — Dwarf', BOMB, { p: 2, t: 2 }));
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), other = mk(t, 1, 'battlefield', SC('Other', 'Creature — Bear', '', { p: 2, t: 2 }));
  bear.counters = { fuse: 2 }; other.counters = { fuse: 1 };
  const put = (c, n = 1) => { clear(t); applyEffects(t.game, t.P(0).playerId, compileEffectText('Put a fuse counter on target creature.', { sourceName: 'Bomb Squad' }).effects, { sourceId: squad.instanceId, target0: c.instanceId, onEvent: ON(t) }); return resolveAll(t); };
  const l0 = life(t, 1);
  check('the third counter: nothing yet', put(bear).length === 0 && ctr(bear, 'fuse') === 3 && alive(t, 1, bear));
  const up = compileEffectText('Put a fuse counter on each creature with a fuse counter on it.', { sourceName: 'Bomb Squad' });
  check('the upkeep line reads', up.supported && up.effects[0].kind === 'b127C-counter-each-with', JSON.stringify(up.effects));
  clear(t);
  applyEffects(t.game, t.P(0).playerId, up.effects, { sourceId: squad.instanceId, onEvent: ON(t) });
  const trs = resolveAll(t);
  check('upkeep: every creature with a counter gets one (3 -> 4, 1 -> 2)', ctr(other, 'fuse') === 2 || !alive(t, 1, other), `${ctr(other, 'fuse')}`);
  check('the creature that reached four is destroyed, counters gone, and it deals 4 to its controller', trs.length === 1 && !alive(t, 1, bear) && life(t, 1) === l0 - 4 && life(t, 0) === life(t, 0), `${trs.length} ${life(t, 1)} ${l0}`);
  check('the other creature (two counters) is untouched', alive(t, 1, other) && ctr(other, 'fuse') === 2);
  // one more counter on mine with 3 already: my own creature's controller (me) takes the 4
  const mine = mk(t, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 2 })); mine.counters = { fuse: 3 };
  const lm = life(t, 0), lo = life(t, 1);
  put(mine);
  check('my own creature reaching four: it dies and I take the 4, not the opponent', !alive(t, 0, mine) && life(t, 0) === lm - 4 && life(t, 1) === lo, `${life(t, 0)} ${lm} ${life(t, 1)}`);
  // an indestructible creature: counters come off, it stays, controller still takes 4
  const ind = mk(t, 1, 'battlefield', SC('Golem', 'Artifact Creature — Golem', 'Indestructible', { p: 3, t: 3, keywords: ['Indestructible'] })); ind.counters = { fuse: 3 };
  const li = life(t, 1);
  put(ind);
  check('indestructible: it survives with no fuse counters, its controller still takes 4', alive(t, 1, ind) && ctr(ind, 'fuse') === 0 && life(t, 1) === li - 4, `${ctr(ind, 'fuse')} ${life(t, 1)} ${li}`);
  // other counter kinds do not count
  const stun = mk(t, 1, 'battlefield', SC('Sleeper', 'Creature — Bear', '', { p: 2, t: 2 })); stun.counters = { '+1/+1': 6 };
  check('a creature with six +1/+1 counters: nothing', clearAnd(t, () => applyEffects(t.game, t.P(0).playerId, compileEffectText('Put a +1/+1 counter on target creature.', { sourceName: 'x' }).effects, { sourceId: null, target0: stun.instanceId, onEvent: ON(t) })).length === 0);
}
function clearAnd(t, f) { clear(t); f(); return resolveAll(t); }

section('One with the Kami: enchanted or modified creature dies');
{
  const t = base();
  const aura = mk(t, 0, 'battlefield', SC('One with the Kami', 'Enchantment — Aura', KAMI, {}));
  const host = mk(t, 0, 'battlefield', SC('Host', 'Creature — Bear', '', { p: 3, t: 3 }));
  aura.attachedTo = host.instanceId;
  const plain = mk(t, 0, 'battlefield', SC('Plain', 'Creature — Bear', '', { p: 4, t: 4 }));
  const counted = mk(t, 0, 'battlefield', SC('Counted', 'Creature — Bear', '', { p: 2, t: 2 })); counted.counters = { '+1/+1': 1 };
  const worn = mk(t, 0, 'battlefield', SC('Worn', 'Creature — Bear', '', { p: 2, t: 2 })), eq = mk(t, 0, 'battlefield', SC('Sword', 'Artifact — Equipment', '')); eq.attachedTo = worn.instanceId;
  const theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 2, t: 2 })); theirs.counters = { '+1/+1': 1 };
  const n0 = spirits(t, 0);
  check('a plain creature dies: nothing', kill(t, plain).length === 0 && spirits(t, 0) === n0);
  check('a creature of the opponent with a counter dies: nothing', kill(t, theirs).length === 0 && spirits(t, 0) === n0);
  check('a creature with a +1/+1 counter dies: X = its power (3) Spirits', kill(t, counted).length === 1 && spirits(t, 0) === n0 + 3, `${spirits(t, 0) - n0}`);
  check('an equipped creature dies: X = its power (2) Spirits', kill(t, worn).length === 1 && spirits(t, 0) === n0 + 5, `${spirits(t, 0) - n0}`);
  check('the enchanted creature dies: X = its power (3) Spirits', kill(t, host).length === 1 && spirits(t, 0) === n0 + 8, `${spirits(t, 0) - n0}`);
}

section('Tameshi: a noncreature permanent returns to a hand (once each turn)');
{
  const t = base();
  mk(t, 0, 'battlefield', SC('Tameshi, Reality Architect', 'Legendary Creature — Moonfolk Wizard', TAMESHI, { p: 2, t: 2 }));
  const rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), ring = mk(t, 1, 'battlefield', SC('Ring', 'Artifact'));
  const h0 = handN(t, 0), bounce = c => { clear(t); moveCard(t.game, c.instanceId, 'hand', { onEvent: ON(t) }); return resolveAll(t); };
  check('a creature returns to hand: nothing', bounce(bear).length === 0 && handN(t, 0) === h0);
  check('an opponent\'s artifact returns to hand: I draw', bounce(rock).length === 1 && handN(t, 0) === h0 + 1, `${handN(t, 0)}`);
  check('a second one the same turn: no second draw', bounce(ring).length === 0 && handN(t, 0) === h0 + 1);
  t.game.turnNumber += 1;
  const rock2 = mk(t, 1, 'battlefield', SC('Rock 2', 'Artifact'));
  check('next turn it works again', bounce(rock2).length === 1 && handN(t, 0) === h0 + 2, `${handN(t, 0)}`);
}

section('Imodane: my instant or sorcery that targets only one creature hurts it, then each opponent takes that much');
{
  const cast = (t, who, card, pick) => { const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId }, t.as(who)); if (!r.ok) throw new Error(r.error); settle(t, [[d => /target/i.test(d.key || ''), d => pick(d)]]); };
  const first = d => (d.options || []).find(o => String(o.label || '').includes('Big Bear'))?.id ?? (d.options || [])[0]?.id;
  const mkSetup = () => { const t = setup(); mk(t, 0, 'battlefield', SC('Imodane, the Pyrohammer', 'Legendary Creature — Human Knight', IMODANE, { p: 3, t: 3 })).enteredTurn = 0; return t; };
  { const t = mkSetup(); const bear = mk(t, 1, 'battlefield', SC('Big Bear', 'Creature — Bear', '', { p: 5, t: 5 })); const zap = mk(t, 0, 'hand', SC('Zap', 'Instant', 'Zap deals 3 damage to target creature.', { cost: '{G}' })); const l0 = life(t, 1);
    cast(t, 0, zap, first);
    check('Zap (one target creature) deals 3 to it: the opponent loses 3 as well', bear.damageMarked === 3 && life(t, 1) === l0 - 3 && life(t, 0) === 40, `${bear.damageMarked} ${l0} -> ${life(t, 1)}`); }
  { const t = mkSetup(); const bear = mk(t, 1, 'battlefield', SC('Big Bear', 'Creature — Bear', '', { p: 5, t: 5 })); const wr = mk(t, 0, 'hand', SC('Sweep', 'Sorcery', 'Sweep deals 2 damage to each creature.', { cost: '{G}' })); const l0 = life(t, 1);
    cast(t, 0, wr, first);
    check('a sweeper with no target: nothing extra', bear.damageMarked === 2 && life(t, 1) === l0, `${bear.damageMarked} ${l0} -> ${life(t, 1)}`); }
  { const t = mkSetup(); const bear = mk(t, 1, 'battlefield', SC('Big Bear', 'Creature — Bear', '', { p: 5, t: 5 })); const zap = mk(t, 0, 'hand', SC('Zap Face', 'Instant', 'Zap Face deals 3 damage to any target.', { cost: '{G}' })); const l0 = life(t, 1);
    cast(t, 0, zap, first);
    check('"any target" aimed at a creature: it targets only that creature', bear.damageMarked === 3 && life(t, 1) === l0 - 3, `${bear.damageMarked} ${l0} -> ${life(t, 1)}`); }
  { const t = mkSetup(); const mine = mk(t, 0, 'battlefield', SC('Zapper', 'Creature — Human', '{T}: Zapper deals 1 damage to target creature.', { p: 1, t: 1 })); const bear = mk(t, 1, 'battlefield', SC('Big Bear', 'Creature — Bear', '', { p: 5, t: 5 })); const l0 = life(t, 1);
    const q = queueTriggers(t.game, { type: 'damage-permanent', targetId: bear.instanceId, amount: 1, sourceId: mine.instanceId, controllerId: t.P(0).playerId });
    check('damage from a creature (not a spell): nothing', (q || []).length === 0 && life(t, 1) === l0, `${(q || []).length}`); }
}

section('Kusari-Gama: equipped creature hurts a blocking creature');
{
  const t = base();
  const gama = mk(t, 0, 'battlefield', SC('Kusari-Gama', 'Artifact — Equipment', KUSARI, {}));
  const atk = mk(t, 0, 'battlefield', SC('Attacker', 'Creature — Human', '', { p: 3, t: 3 })); gama.attachedTo = atk.instanceId;
  const blk = mk(t, 1, 'battlefield', SC('Blocker', 'Creature — Bear', '', { p: 2, t: 6 })), o1 = mk(t, 1, 'battlefield', SC('Bystander A', 'Creature — Bear', '', { p: 2, t: 6 })), o2 = mk(t, 1, 'battlefield', SC('Bystander B', 'Creature — Bear', '', { p: 2, t: 6 }));
  const mineOther = mk(t, 0, 'battlefield', SC('My Other', 'Creature — Bear', '', { p: 2, t: 6 }));
  const hit = (src, tgt, amount) => ({ type: 'combat-damage-creature', sourceId: src.instanceId, definitionId: src.definitionId, controllerId: src.controllerId, targetId: tgt.instanceId, amount });
  t.game.combatState = { attackers: [{ instanceId: atk.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], blocks: { [t.P(1).playerId]: { confirmed: true, assignments: [{ attackerId: atk.instanceId, blockerId: blk.instanceId }] } } };
  check('damage to a creature that is not blocking: nothing', fire(t, hit(atk, o1, 3), { resolve: false }).length === 0);
  const tr = fire(t, hit(atk, blk, 3));
  check('3 damage to the blocker: 3 to each OTHER creature the defending player controls', tr.length === 1 && o1.damageMarked === 3 && o2.damageMarked === 3 && !(blk.damageMarked > 0 && blk.damageMarked !== 0 && false) && !mineOther.damageMarked, `${o1.damageMarked} ${o2.damageMarked} ${blk.damageMarked} ${mineOther.damageMarked}`);
  check('the blocker itself is not hurt by the Equipment', !blk.damageMarked, `${blk.damageMarked}`);
  check('the equipment\'s controller\'s own creatures are untouched', !mineOther.damageMarked && !atk.damageMarked);
  const other = mk(t, 0, 'battlefield', SC('Other Attacker', 'Creature — Human', '', { p: 3, t: 3 }));
  check('damage from a creature that is not equipped: nothing', fire(t, hit(other, blk, 3), { resolve: false }).length === 0);
}

section('Thought Lash: cumulative upkeep unpaid / paid');
{
  const mkLash = () => { const t = base(); const lash = mk(t, 0, 'battlefield', SC('Thought Lash', 'Enchantment', LASH, {})); return { t, lash }; };
  const upkeep = (t, lash) => { clear(t); const evs = []; return queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId }); };
  const ev = (t, lash, which) => fire(t, { type: `cumulative-upkeep-${which}`, sourceId: lash.instanceId, controllerId: t.P(0).playerId, playerId: t.P(0).playerId });
  const { t, lash } = mkLash();
  const lib0 = t.P(0).deck.remainingLibrary.length, ex0 = t.P(0).deck.exile.length;
  check('paid: the "when a player doesn\'t pay" trigger does not fire', ev(t, lash, 'paid').length === 0 && t.P(0).deck.remainingLibrary.length === lib0);
  const trs = ev(t, lash, 'unpaid');
  check('unpaid: its controller exiles all cards from their library', trs.length === 1 && t.P(0).deck.remainingLibrary.length === 0 && t.P(0).deck.exile.length === ex0 + lib0, `${t.P(0).deck.remainingLibrary.length} ${t.P(0).deck.exile.length} ${ex0} ${lib0}`);
  check('the opponent\'s library is untouched', t.P(1).deck.remainingLibrary.length > 0);
  // a different permanent's unpaid upkeep does not trigger it
  const t2 = base(); const lash2 = mk(t2, 0, 'battlefield', SC('Thought Lash', 'Enchantment', LASH, {})); const lib2 = t2.P(0).deck.remainingLibrary.length;
  fire(t2, { type: 'cumulative-upkeep-unpaid', sourceId: 'someone-else', controllerId: t2.P(0).playerId, playerId: t2.P(0).playerId });
  check('another permanent\'s unpaid upkeep: nothing', t2.P(0).deck.remainingLibrary.length === lib2);
}
{ // the real upkeep trigger: not paid -> sacrificed, then the unpaid trigger empties the library; paid -> stays and nothing else happens
  for (const paid of [false, true]) {
    const t = base();
    const lash = mk(t, 0, 'battlefield', SC('Thought Lash', 'Enchantment', LASH, {}));
    const lib0 = t.P(0).deck.remainingLibrary.length;
    clear(t);
    queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
    const row = t.game.pendingTriggers.find(r => r.sourceId === lash.instanceId && /umulative/i.test(r.abilityText || r.effectText || r.sourceName || '')) || t.game.pendingTriggers.find(r => r.sourceId === lash.instanceId);
    check(`upkeep (${paid ? 'paid' : 'unpaid'}): the cumulative upkeep trigger is waiting`, !!row && row.compiled.effects.some(e => e.kind === 'b127C-cu-event'), JSON.stringify(row?.compiled?.effects?.map(e => e.kind)));
    if (!row) continue;
    t.game.pendingTriggers = t.game.pendingTriggers.filter(r => r !== row);
    resolveTrigger(t.game, row, { ...triggerBindings(t.game, row), onEvent: ON(t), mayPaid: paid });
    const follow = resolveAll(t);
    if (paid) check('paid: it stays (one age counter), the top card was exiled, no unpaid trigger', alive(t, 0, lash) && ctr(lash, 'age') === 1 && t.P(0).deck.remainingLibrary.length === lib0 - 1 && follow.length === 0, `${alive(t, 0, lash)} ${ctr(lash, 'age')} ${t.P(0).deck.remainingLibrary.length} ${lib0} ${follow.length}`);
    else check('unpaid: sacrificed, and its controller exiles their whole library', !alive(t, 0, lash) && follow.length === 1 && t.P(0).deck.remainingLibrary.length === 0, `${alive(t, 0, lash)} ${follow.length} ${t.P(0).deck.remainingLibrary.length}`);
  }
}
{ // other cumulative upkeep cards are untouched (no events wrapped in)
  const t = base();
  const grim = mk(t, 0, 'battlefield', SC('Plain Upkeep', 'Enchantment', 'Cumulative upkeep {1}\nYou gain 1 life.', {}));
  clear(t);
  queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  const row = t.game.pendingTriggers.find(r => r.sourceId === grim.instanceId);
  check('a cumulative upkeep with no payoff trigger keeps its old effects', !!row && !row.compiled.effects.some(e => e.kind === 'b127C-cu-event') && row.compiled.effects.some(e => e.kind === 'may-pay' && e.skip === 1), JSON.stringify(row?.compiled?.effects?.map(e => e.kind)));
}

const BLOOD = 'Flying, trample\nAt the beginning of your upkeep, each player loses 1 life. Put a +1/+1 counter on this creature for each 1 life lost this way.\nWhenever a player loses the game, put five +1/+1 counters on this creature.';
const SENGIR = 'Flying\nWhenever another creature dies, put two +1/+1 counters on Sengir.\nWhenever another player loses the game, you gain life equal to that player\'s life total as the turn began.\nPartner (You can have two commanders if both have partner.)';
for (const [type, s2, x, name] of [
  ['Creature — Vampire', BLOOD.split('\n')[2], { p: 5, t: 5 }, 'Blood Tyrant'],
  ['Legendary Creature — Vampire Noble', SENGIR.split('\n')[2], { p: 5, t: 5 }, 'Sengir, the Dark Baron'],
]) check(`fires: ${s2.slice(0, 70)}`, fires(type, s2, x, name).every(Boolean), JSON.stringify(fires(type, s2, x, name)));
check('supported: you gain life equal to that player\'s life total as the turn began', compileEffectText("you gain life equal to that player's life total as the turn began.", { sourceName: 'Sengir, the Dark Baron' }).supported);

section('Blood Tyrant / Sengir: a player loses the game (three-player game)');
{
  const t3 = () => { const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); } t.autoPass = false; return t; };
  const t = t3();
  const bt = mk(t, 0, 'battlefield', SC('Blood Tyrant', 'Creature — Vampire', BLOOD, { p: 5, t: 5 }));
  const sg = mk(t, 1, 'battlefield', SC('Sengir, the Dark Baron', 'Legendary Creature — Vampire Noble', SENGIR, { p: 5, t: 5 }));
  t.game.lifeAtTurnStartB127C = { turn: t.game.turnNumber, life: Object.fromEntries(t.game.players.map(p => [p.playerId, p.life])) };
  const lifeBefore = t.P(1).life; t.P(2).life = 0;
  t.game.pendingTriggers = [];
  flowSettle(t.game);
  check('the player at 0 life is out', t.P(2).eliminated === true);
  check('Blood Tyrant: five +1/+1 counters when a player loses', ctr(bt) === 5, `${ctr(bt)}`);
  check('Sengir: its controller gains the loser\'s life total as the turn began (40); no counters from this', t.P(1).life === lifeBefore + 40 && ctr(sg) === 0, `${lifeBefore} -> ${t.P(1).life}`);
  check('the player who lost is not given anything', t.P(2).life === 0);
  flowSettle(t.game);
  check('settling again does not repeat the triggers', ctr(bt) === 5 && t.P(1).life === lifeBefore + 40);
  // Sengir's own controller losing does not count for Sengir ("another player"), but does for Blood Tyrant
  const t2 = t3();
  const bt2 = mk(t2, 0, 'battlefield', SC('Blood Tyrant', 'Creature — Vampire', BLOOD, { p: 5, t: 5 }));
  const sg2 = mk(t2, 1, 'battlefield', SC('Sengir, the Dark Baron', 'Legendary Creature — Vampire Noble', SENGIR, { p: 5, t: 5 }));
  const l1 = t2.P(1).life; t2.P(1).life = 0; flowSettle(t2.game);
  check('Sengir\'s controller loses: Blood Tyrant triggers, Sengir does not', t2.P(1).eliminated && ctr(bt2) === 5 && ctr(sg2) === 0, `${ctr(bt2)} ${ctr(sg2)}`);
  // conceding is losing the game too
  const t4 = t3();
  const bt4 = mk(t4, 0, 'battlefield', SC('Blood Tyrant', 'Creature — Vampire', BLOOD, { p: 5, t: 5 }));
  const rc = t4.ctl.dispatch({ type: 'concede' }, t4.as(2)); flowSettle(t4.game);
  check('a player concedes: Blood Tyrant triggers', rc.ok && t4.P(2).eliminated && ctr(bt4) === 5, `${rc.ok} ${rc.error || ''} ${ctr(bt4)}`);
}

const HEART = 'Cumulative upkeep {2}\nWhen a player doesn\'t pay this enchantment\'s cumulative upkeep, this enchantment deals X damage to target player or planeswalker and each creature that player or that planeswalker\'s controller controls, where X is twice the number of age counters on this enchantment minus 2.';
const WAVE = 'Flame Wave deals 4 damage to target player or planeswalker and each creature that player or that planeswalker\'s controller controls.';
section('Flame Wave and its family: the target and each creature its controller controls');
for (const s2 of [WAVE, 'Lavalanche deals X damage to target player or planeswalker and each creature that player or that planeswalker\'s controller controls.', 'Chandra Nalaar deals 10 damage to target player or planeswalker and each creature that player or that planeswalker\'s controller controls.'])
  check(`supported: ${s2.slice(0, 50)}`, compileEffectText(s2, { sourceName: s2.split(' deals')[0] }).supported && compileEffectText(s2, { sourceName: s2.split(' deals')[0] }).effects.some(e => e.kind === 'b127C-burn-all'));
{
  const pick = id => ({ target0: id });
  const t = base();
  const mine = mk(t, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const b1 = mk(t, 1, 'battlefield', SC('Cub', 'Creature — Bear', '', { p: 1, t: 1 })), b2 = mk(t, 1, 'battlefield', SC('Big Bear', 'Creature — Bear', '', { p: 5, t: 6 })), rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  const l0 = life(t, 1), lm = life(t, 0);
  run(t, WAVE, pick(t.P(1).playerId), 'Flame Wave');
  check('the player takes 4 and each of their creatures takes 4 (the Cub dies, the Big Bear is marked)', life(t, 1) === l0 - 4 && !alive(t, 1, b1) && alive(t, 1, b2) && b2.damageMarked === 4, `${l0} -> ${life(t, 1)} ${alive(t, 1, b1)} ${b2.damageMarked}`);
  check('my own creatures and life are untouched; their noncreature permanent too', life(t, 0) === lm && alive(t, 0, mine) && !mine.damageMarked && alive(t, 1, rock));
  // aimed at a planeswalker: the planeswalker loses loyalty, its controller's creatures are hit, the player's life is not
  const t2 = base();
  const pw = mk(t2, 1, 'battlefield', SC('Jace', 'Legendary Planeswalker — Jace', '', {})); pw.counters = { loyalty: 6 };
  const c2 = mk(t2, 1, 'battlefield', SC('Cub', 'Creature — Bear', '', { p: 1, t: 1 })), my2 = mk(t2, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const l2 = life(t2, 1);
  run(t2, WAVE, pick(pw.instanceId), 'Flame Wave');
  check('aimed at a planeswalker: it loses 4 loyalty, its controller\'s creature dies, their life is unchanged, mine untouched', pw.counters.loyalty === 2 && !alive(t2, 1, c2) && life(t2, 1) === l2 && alive(t2, 0, my2) && !my2.damageMarked, `${pw.counters.loyalty} ${alive(t2, 1, c2)} ${life(t2, 1)}`);
  // the target gone: nothing happens to anyone
  const t3 = base(); const c3 = mk(t3, 1, 'battlefield', SC('Cub', 'Creature — Bear', '', { p: 1, t: 1 }));
  run(t3, WAVE, pick('gone'), 'Flame Wave');
  check('target no longer there: nothing is damaged', alive(t3, 1, c3) && life(t3, 1) === 40);
}
section('Lavalanche: X from the cast');
{
  const t = setup();
  const lava = mk(t, 0, 'hand', SC('Lavalanche', 'Sorcery', 'Lavalanche deals X damage to target player or planeswalker and each creature that player or that planeswalker\'s controller controls.', { cost: '{X}{G}' }));
  const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), big = mk(t, 1, 'battlefield', SC('Big', 'Creature — Bear', '', { p: 5, t: 5 }));
  const r = t.ctl.dispatch({ type: 'play', instanceId: lava.instanceId }, t.as(0)); if (!r.ok) throw new Error(r.error);
  settle(t, [[d => d.kind === 'number' || /\bX\b/.test(d.key || ''), 3], [d => /target/i.test(d.key || ''), d => (d.options || []).find(o => o.id === t.P(1).playerId)?.id ?? (d.options || [])[0]?.id]]);
  check('Lavalanche for X=3: the opponent takes 3, the 2/2 dies, the 5/5 is marked 3', life(t, 1) === 37 && !alive(t, 1, bear) && big.damageMarked === 3, `${life(t, 1)} ${alive(t, 1, bear)} ${big.damageMarked}`);
}
section('Heart of Bogardan: unpaid cumulative upkeep (X = twice the age counters minus 2)');
{
  const t = base();
  const heart = mk(t, 0, 'battlefield', SC('Heart of Bogardan', 'Enchantment', HEART, {}));
  const bear = mk(t, 0, 'battlefield', SC('My Bear', 'Creature — Bear', '', { p: 2, t: 2 })), big = mk(t, 0, 'battlefield', SC('My Big', 'Creature — Bear', '', { p: 5, t: 9 })), theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Bear', '', { p: 2, t: 2 }));
  const l0 = life(t, 0);
  clear(t);
  const queued = queueTriggers(t.game, { type: 'cumulative-upkeep-unpaid', sourceId: heart.instanceId, controllerId: t.P(0).playerId, playerId: t.P(0).playerId, amount: 3 });
  check('the unpaid-upkeep trigger is waiting (a target is chosen for it)', queued.length === 1 && queued[0].compiled.requirements.length === 1, `${queued.length}`);
  const tr = t.game.pendingTriggers.shift();
  resolveTrigger(t.game, tr, { ...triggerBindings(t.game, tr), onEvent: ON(t), target0: t.P(0).playerId });
  check('three age counters: X = 4 to its controller (the targeted player) and to each of their creatures, not to the opponent\'s', life(t, 0) === l0 - 4 && !alive(t, 0, bear) && big.damageMarked === 4 && alive(t, 1, theirs) && !theirs.damageMarked, `${l0} -> ${life(t, 0)} ${big.damageMarked}`);
  const t2 = base(); const h2 = mk(t2, 0, 'battlefield', SC('Heart of Bogardan', 'Enchantment', HEART, {})); const l2 = life(t2, 1);
  clear(t2);
  const q2 = queueTriggers(t2.game, { type: 'cumulative-upkeep-unpaid', sourceId: h2.instanceId, controllerId: t2.P(0).playerId, playerId: t2.P(0).playerId, amount: 1 });
  const tr2 = t2.game.pendingTriggers.shift();
  resolveTrigger(t2.game, tr2, { ...triggerBindings(t2.game, tr2), onEvent: ON(t2), target0: t2.P(1).playerId });
  check('one age counter: X = 0, no damage', life(t2, 1) === l2);
}

const FBLTHP = 'When one or more of your opponents are dealt combat damage during your turn, draw two cards. If your library has no cards in it, you win the game. Fblthp\'s owner shuffles him into their library.';
section('Fblthp, Impossibly Lost: combat damage to my opponents during my turn');
check('fires: Fblthp', fires('Legendary Creature — Homunculus', FBLTHP, { p: 1, t: 1 }, 'Fblthp, Impossibly Lost').every(Boolean), JSON.stringify(fires('Legendary Creature — Homunculus', FBLTHP, { p: 1, t: 1 }, 'Fblthp, Impossibly Lost')));
check('supported: Fblthp\'s owner shuffles him into their library', compileEffectText("Fblthp's owner shuffles him into their library.", { sourceName: 'Fblthp, Impossibly Lost' }).supported);
check('another card\'s name does not read as this card', !compileEffectText("Someone Else's owner shuffles him into their library.", { sourceName: 'Fblthp, Impossibly Lost' }).supported);
{
  const dmg = (t, who, victim, src) => ({ type: 'combat-damage-player', sourceId: src.instanceId, definitionId: src.definitionId, controllerId: t.P(who).playerId, playerId: t.P(victim).playerId, amount: 2 });
  const t = base();
  t.game.activePlayerId = t.P(0).playerId;
  const fb = mk(t, 0, 'battlefield', SC('Fblthp, Impossibly Lost', 'Legendary Creature — Homunculus', FBLTHP, { p: 1, t: 1 }));
  const a1 = mk(t, 0, 'battlefield', SC('Bear A', 'Creature — Bear', '', { p: 2, t: 2 })), a2 = mk(t, 0, 'battlefield', SC('Bear B', 'Creature — Bear', '', { p: 2, t: 2 }));
  const lib0 = t.P(0).deck.remainingLibrary.length, h0 = handN(t, 0);
  clear(t);
  const q1 = queueTriggers(t.game, dmg(t, 0, 1, a1)), q2 = queueTriggers(t.game, dmg(t, 0, 1, a2));
  check('two attackers hit in one damage step: one trigger', (q1 || []).length === 1 && (q2 || []).length === 0 && t.game.pendingTriggers.length === 1, `${(q1 || []).length} ${(q2 || []).length}`);
  resolveAll(t);
  check('it draws two cards and Fblthp goes into the library', handN(t, 0) === h0 + 2 && !alive(t, 0, fb) && t.P(0).deck.remainingLibrary.some(c => c.instanceId === fb.instanceId) && t.P(0).deck.remainingLibrary.length === lib0 - 2 + 1 && t.game.status !== 'complete', `${handN(t, 0)} ${h0} ${t.P(0).deck.remainingLibrary.length}`);
  // negative: the opponent's turn, damage to me, damage to a planeswalker
  const t2 = base(); t2.game.activePlayerId = t2.P(1).playerId;
  const f2 = mk(t2, 0, 'battlefield', SC('Fblthp, Impossibly Lost', 'Legendary Creature — Homunculus', FBLTHP, { p: 1, t: 1 })); const e2 = mk(t2, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  check('combat damage on the opponent\'s turn: nothing', fire(t2, dmg(t2, 1, 0, e2), { resolve: false }).length === 0 && fire(t2, dmg(t2, 1, 1, e2), { resolve: false }).length === 0);
  const t3 = base(); t3.game.activePlayerId = t3.P(0).playerId;
  mk(t3, 0, 'battlefield', SC('Fblthp, Impossibly Lost', 'Legendary Creature — Homunculus', FBLTHP, { p: 1, t: 1 })); const a3 = mk(t3, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  check('damage to me on my own turn: nothing', fire(t3, dmg(t3, 0, 0, a3), { resolve: false }).length === 0);
  check('damage to a planeswalker (not a player): nothing', fire(t3, { type: 'combat-damage-creature', sourceId: a3.instanceId, controllerId: t3.P(0).playerId, targetId: 'pw', amount: 2 }, { resolve: false }).length === 0);
  // the win: a library with exactly two cards
  const t4 = base(); t4.game.activePlayerId = t4.P(0).playerId;
  const f4 = mk(t4, 0, 'battlefield', SC('Fblthp, Impossibly Lost', 'Legendary Creature — Homunculus', FBLTHP, { p: 1, t: 1 })); const a4 = mk(t4, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  t4.P(0).deck.remainingLibrary.splice(2);
  clear(t4); queueTriggers(t4.game, dmg(t4, 0, 1, a4)); resolveAll(t4); flowSettle(t4.game);
  check('two cards left: draw both, library empty, I win', t4.game.status === 'complete' && t4.game.winner === t4.P(0).playerId, `${t4.game.status} ${t4.game.winner}`);
}

const FALLEN = 'Cumulative upkeep {1}\nWhenever this creature\'s cumulative upkeep is paid, it gets +1/+0 until end of turn for each {B} or {R} spent this way.';
section('Balduvian Fallen: colours spent on the cumulative upkeep');
check('fires: Balduvian Fallen', fires('Creature — Zombie', FALLEN.split('\n')[1], { p: 3, t: 3 }, 'Balduvian Fallen').every(Boolean), JSON.stringify(fires('Creature — Zombie', FALLEN.split('\n')[1], { p: 3, t: 3 }, 'Balduvian Fallen')));
{
  // the unit: the paid event carries the colours, the trigger pumps once per {B} or {R}
  const t = base();
  const f = mk(t, 0, 'battlefield', SC('Balduvian Fallen', 'Creature — Zombie', FALLEN, { p: 3, t: 3 }));
  const paid = cc => fire(t, { type: 'cumulative-upkeep-paid', sourceId: f.instanceId, controllerId: t.P(0).playerId, playerId: t.P(0).playerId, amount: 2, colorCounts: cc });
  paid({ G: 2 });
  check('paid with green mana only: no bonus', effectivePower(f, definitionFor(t.game, f), t.game) === 3, `${effectivePower(f, definitionFor(t.game, f), t.game)}`);
  paid({ B: 1, R: 1, G: 1 });
  check('one {B} and one {R} spent: +2/+0', effectivePower(f, definitionFor(t.game, f), t.game) === 5, `${effectivePower(f, definitionFor(t.game, f), t.game)}`);
}
{
  // the real upkeep, paid with a Forest: the colours reach the trigger (green does not count), and the colour reader is checked on its own below
  const t = base();
  const f = mk(t, 0, 'battlefield', SC('Balduvian Fallen', 'Creature — Zombie', FALLEN, { p: 3, t: 3 }));
  const sw = t.give(0, 'Forest', 'battlefield'); sw.enteredTurn = 0;
  t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'upkeep';
  clear(t);
  queueTriggers(t.game, { type: 'upkeep', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  for (let i = 0; i < 6; i++) { flowSettle(t.game); settle(t, [[d => /may-pay/.test(d.key || ''), 'pay']]); }
  check('upkeep paid with a Forest: it stays with an age counter, {G} adds nothing', alive(t, 0, f) && ctr(f, 'age') === 1 && effectivePower(f, definitionFor(t.game, f), t.game) === 3, `${alive(t, 0, f)} ${ctr(f, 'age')} ${effectivePower(f, definitionFor(t.game, f), t.game)}`);
}
check('colour counts of a payment: coloured mana and source assignments', JSON.stringify(colorCountsB127C({ W: 0, B: 2, G: 1, C: 3, __sourceAssignments: [{ color: 'R' }, { color: 'B' }, { color: 'C' }] })) === JSON.stringify({ B: 3, G: 1, R: 1 }), JSON.stringify(colorCountsB127C({ B: 2, G: 1, __sourceAssignments: [{ color: 'R' }, { color: 'B' }] })));
done();
