// Phase 14 batch 65 (agent B): Destructive Flow ("that player sacrifices a nonbasic land"), Torture Chamber ("pain counters removed as a cost"),
// Casting of Bones ("draw three cards, then discard one of them"), Xenic Poltergeist ("until your next upkeep, … becomes …"), Geth ("It gains
// 'If this creature would leave the battlefield, exile it instead …'"), Rites of Initiation ("discard any number of cards at random"),
// Fertile Imagination ("for each card of the chosen type revealed"), Skinshifter ("Choose one. Activate only once each turn.").
// Each wording is played through the real game (cast / activated / triggered, choices answered) and checked, with a negative case.   node tests/node/b297.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(297);
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { parseActivatedAbilities, validateBlock } from '../../src/engine/rules.js';
import { withOverlay } from '../../src/engine/overlay.js';
import { compileEffectText, moveCard, definitionFor } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { castText, effectRunsByItself } from '../../src/game/ops.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';

const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const power = (t, c) => effectivePower(c, withOverlay(c, def(t, c)), t.game);
const tough = (t, c) => effectiveToughness(c, withOverlay(c, def(t, c)), t.game);
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : open[0]?.id; };
/** Answer every question; `picks` maps a part of the question key (or a test on the question) to an answer. */
function settle(t, picks = [], seen = []) {
  for (let guard = 0; guard < 40; guard++) {
    flowSettle(t.game);
    t.passAll();
    const d = t.decision();
    if (!d) break;
    seen.push(d);
    const hit = picks.find(([k]) => (typeof k === 'function' ? k(d) : d.key.includes(k)));
    let v = hit ? hit[1] : undefined;
    if (typeof v === 'function') v = v(d);
    if (v === undefined) v = auto(d);
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
  return seen;
}
function setup(decks = ['simic', 'simic']) {
  const t = newGame(decks); t.keepAll();
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  for (let i = 0; i < 4; i++) t.give(0, 'Island', 'battlefield');
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mana || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.kw || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
/** A card with its own definition (so tests never rewrite a definition other cards share), put into `zone` of player `i`. */
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b297-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const g = t.give(i, definitionFor(t.game, t.P(i).deck.remainingLibrary[0]).name, zone);
  const c = [...t.P(i).deck.battlefield, ...t.P(i).deck.hand, ...t.P(i).deck.graveyard, ...t.P(i).deck.exile].find(x => x.instanceId === g.instanceId) || g;
  c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return c;
}
function cast(t, scry, picks = []) {
  const c = scry.instanceId ? scry : mk(t, 0, 'hand', scry);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (!r.ok) throw new Error(`${scry.name}: ${r.error}`);
  return settle(t, picks);
}
function activate(t, card, index = 0, picks = []) {
  const ab = parseActivatedAbilities(def(t, card)).filter(a => !a.manaAbility)[index];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: card.instanceId, abilityId: ab.id }, t.as(0));
  if (!r.ok) throw new Error(`activate: ${r.error}`);
  return settle(t, picks);
}
const T = (name, text = '', x = {}) => SC(name, x.type || 'Creature — Bear', text, x);
// What tools/rules-audit.mjs counts as a gap: triggers and activated abilities the game runs by itself are not gaps; "Static:" lines are the
// spell text, "Enchant creature" and the like (checked as spells / auras elsewhere), so they are not counted here.
const gaps = (name, type, text, kw = []) => {
  const d = scryfallToDefinition(T(name, text, { type, p: 1, t: 1, kw }));
  const def = /Instant|Sorcery/i.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d;
  const rep = analyzeDefinitionSupport(def);
  const runs = new Set([...(rep.triggers || []).filter(x => x.fires !== false && !x.noAmount && effectRunsByItself(x.effect, def.name)).map(x => `Trigger: ${x.text}`),
    ...(rep.activated || []).filter(a => !a.noAmount && effectRunsByItself(a.ability?.effect, def.name)).map(a => `Activated: ${a.ability.text}`)]);
  return rep.unsupported.filter(x => !runs.has(x) && !x.startsWith('Static: '));
};
const supported = (name, type, text) => gaps(name, type, text).length === 0;
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const bfNames = (t, i) => t.P(i).deck.battlefield.map(c => definitionFor(t.game, c)?.name);
const gyNames = (t, i) => t.P(i).deck.graveyard.map(c => definitionFor(t.game, c)?.name);
const fire = (t, ev) => queueTriggers(t.game, ev);

// ───────────────────────────────────────────── Destructive Flow
section('Destructive Flow: "that player sacrifices a nonbasic land of their choice" at EACH player\'s upkeep');
const DF = 'At the beginning of each player\'s upkeep, that player sacrifices a nonbasic land of their choice.';
{
  const r = comp('That player sacrifices a nonbasic land of their choice.');
  check('compiles with a nonbasic land filter on the effect and the choice', r.supported && r.effects[0].filter === 'land|non:basic' && r.requirements[0].filter === 'land|non:basic', JSON.stringify(r));
  check('Destructive Flow is fully automatic', supported('Destructive Flow', 'Enchantment', DF));
  check('a basic-land edict ("sacrifices a land") is unchanged', comp('That player sacrifices a land of their choice.').effects[0].filter === 'land');
}
{ // the opponent's upkeep: THEY lose their nonbasic land, I keep mine; the basics stay
  const t = setup();
  mk(t, 0, 'battlefield', SC('Destructive Flow', 'Enchantment', DF));
  const mineNB = mk(t, 0, 'battlefield', SC('My Nonbasic', 'Land'));
  const foeNB = mk(t, 1, 'battlefield', SC('Foe Nonbasic', 'Land'));
  t.give(1, 'Island', 'battlefield'); t.give(1, 'Forest', 'battlefield');
  t.game.activePlayerId = t.P(1).playerId;
  fire(t, { type: 'upkeep', playerId: t.P(1).playerId });
  settle(t);
  check('the opponent sacrificed their nonbasic land', !t.P(1).deck.battlefield.some(c => c.instanceId === foeNB.instanceId) && t.P(1).deck.graveyard.some(c => c.instanceId === foeNB.instanceId), JSON.stringify(bfNames(t, 1)));
  check('their basic lands stay', t.P(1).deck.battlefield.filter(c => /Basic/.test(def(t, c).typeLine)).length === 2);
  check('my nonbasic land stays (it was not my upkeep)', t.P(0).deck.battlefield.some(c => c.instanceId === mineNB.instanceId));
}
{ // my upkeep: I sacrifice mine; with only basics a player sacrifices nothing
  const t = setup();
  mk(t, 0, 'battlefield', SC('Destructive Flow', 'Enchantment', DF));
  const mineNB = mk(t, 0, 'battlefield', SC('My Nonbasic', 'Land'));
  const basics0 = t.P(0).deck.battlefield.filter(c => /Basic/.test(def(t, c).typeLine)).length;
  t.game.activePlayerId = t.P(0).playerId;
  fire(t, { type: 'upkeep', playerId: t.P(0).playerId });
  settle(t);
  check('my own upkeep: I sacrifice my nonbasic land', !t.P(0).deck.battlefield.some(c => c.instanceId === mineNB.instanceId));
  check('and keep all my basic lands', t.P(0).deck.battlefield.filter(c => /Basic/.test(def(t, c).typeLine)).length === basics0);
  fire(t, { type: 'upkeep', playerId: t.P(1).playerId });
  const before = t.P(1).deck.battlefield.length;
  settle(t);
  check('a player with only basic lands sacrifices nothing', t.P(1).deck.battlefield.length === before && !t.decision());
}

// ───────────────────────────────────────────── Torture Chamber
section('Torture Chamber: "Remove all pain counters: It deals damage to target creature equal to the number of pain counters removed"');
const TC = 'At the beginning of your upkeep, put a pain counter on this artifact.\nAt the beginning of your end step, this artifact deals damage to you equal to the number of pain counters on it.\n{1}, {T}, Remove all pain counters from this artifact: It deals damage to target creature equal to the number of pain counters removed this way.';
{
  const abs = parseActivatedAbilities({ name: 'Torture Chamber', typeLine: 'Artifact', oracleText: TC });
  const r = comp(abs[0].effect, 'Torture Chamber');
  check('the activated effect compiles to the cost-count damage', r.supported && r.effects[0].kind === 'b175B-cost-damage' && r.effects[0].counter === 'pain', JSON.stringify(r) + ' / ' + abs[0].effect);
  check('Torture Chamber is fully automatic', supported('Torture Chamber', 'Artifact', TC));
  check('Molten Hydra\'s wording reads the same way', comp('It deals damage to any target equal to the number of +1/+1 counters removed as a cost.').supported);
}
{
  const t = setup();
  const tc = mk(t, 0, 'battlefield', SC('Torture Chamber', 'Artifact', TC, { cmc: 3 }));
  tc.counters = { pain: 3 };
  const victim = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 2, t: 3 }));
  activate(t, tc);
  check('3 pain counters: 3 damage kills the 3-toughness creature', !t.P(1).deck.battlefield.some(c => c.instanceId === victim.instanceId), JSON.stringify(bfNames(t, 1)));
  check('all the pain counters were removed', !(tc.counters?.pain > 0), JSON.stringify(tc.counters));
  check('the Chamber is tapped', !!tc.tapped);
}
{ // fewer counters = less damage (2 on a 3-toughness creature leaves it alive, damaged)
  const t = setup();
  const tc = mk(t, 0, 'battlefield', SC('Torture Chamber', 'Artifact', TC, { cmc: 3 }));
  tc.counters = { pain: 2 };
  const victim = mk(t, 1, 'battlefield', SC('Ogre', 'Creature — Ogre', '', { p: 2, t: 3 }));
  activate(t, tc);
  check('2 pain counters: the creature survives', t.P(1).deck.battlefield.some(c => c.instanceId === victim.instanceId));
  check('with 2 damage on it', Number(victim.damageMarked || 0) === 2, `damage ${victim.damageMarked}`);
}
{ // the end-step trigger hurts ME for the counters on it; the upkeep trigger adds one
  const t = setup();
  const tc = mk(t, 0, 'battlefield', SC('Torture Chamber', 'Artifact', TC, { cmc: 3 }));
  t.game.activePlayerId = t.P(0).playerId;
  fire(t, { type: 'upkeep', playerId: t.P(0).playerId }); settle(t);
  check('upkeep: one pain counter', tc.counters?.pain === 1, JSON.stringify(tc.counters));
  tc.counters = { pain: 4 };
  const life = t.P(0).life;
  fire(t, { type: 'end-step', playerId: t.P(0).playerId }); settle(t);
  check('end step: I take damage equal to the counters (4)', t.P(0).life === life - 4, `${life} -> ${t.P(0).life}`);
}

// ───────────────────────────────────────────── Casting of Bones
section('Casting of Bones: "draw three cards, then discard one of them"');
const COB = 'Enchant creature\nWhen enchanted creature dies, draw three cards, then discard one of them.';
{
  const r = comp('Draw three cards, then discard one of them.');
  check('compiles: draw, then discard the chosen drawn card', r.supported && r.effects[0].kind === 'draw' && r.effects[1].kind === 'b158A-discard-unless' && r.requirements[0].kind === 'b175B-discard-drawn', JSON.stringify(r));
  { const u = gaps('Casting of Bones', 'Enchantment — Aura', COB, ['Enchant']); check('Casting of Bones is fully automatic', u.length === 0, JSON.stringify(u)); }
  check('"discard two of them" reads too', comp('Draw four cards, then discard two of them.').supported);
  check('discarding more than drawn stays by hand', !comp('Draw two cards, then discard three of them.').supported);
}
{
  const t = setup();
  const aura = mk(t, 0, 'battlefield', SC('Casting of Bones', 'Enchantment — Aura', COB, { kw: ['Enchant'] }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  aura.attachedTo = bear.instanceId;
  const lib = t.P(0).deck.remainingLibrary, [a, b, c] = lib.slice(0, 3), rest = lib[3];
  const h0 = t.P(0).deck.hand.length;
  moveCard(t.game, bear.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  settle(t, [[d => /discard|drawn/i.test(d.key + d.prompt), d => [b.instanceId]]]);
  check('I drew three and discarded one: +2 cards in hand', t.P(0).deck.hand.length === h0 + 2, `${h0} -> ${t.P(0).deck.hand.length}`);
  check('the discarded card is the one I chose (the second drawn)', t.P(0).deck.graveyard.some(x => x.instanceId === b.instanceId) && !t.P(0).deck.hand.some(x => x.instanceId === b.instanceId));
  check('the other two drawn cards are in my hand', t.P(0).deck.hand.some(x => x.instanceId === a.instanceId) && t.P(0).deck.hand.some(x => x.instanceId === c.instanceId));
  check('the fourth card was not drawn', t.P(0).deck.remainingLibrary[0] === rest);
}
{ // a library of two: only two are drawn, one is discarded
  const t = setup();
  const aura = mk(t, 0, 'battlefield', SC('Casting of Bones', 'Enchantment — Aura', COB, { kw: ['Enchant'] }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  aura.attachedTo = bear.instanceId;
  const lib = t.P(0).deck.remainingLibrary; lib.splice(2);
  const h0 = t.P(0).deck.hand.length;
  moveCard(t.game, bear.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
  settle(t);
  check('short library: two drawn, one discarded', t.P(0).deck.hand.length === h0 + 1, `${h0} -> ${t.P(0).deck.hand.length}`);
}

// ───────────────────────────────────────────── Xenic Poltergeist
section('Xenic Poltergeist: "Until your next upkeep, target noncreature artifact becomes an artifact creature with power and toughness each equal to its mana value"');
const XP = '{T}: Until your next upkeep, target noncreature artifact becomes an artifact creature with power and toughness each equal to its mana value.';
{
  const r = comp('Until your next upkeep, target noncreature artifact becomes an artifact creature with power and toughness each equal to its mana value.');
  check('compiles with the "until your next turn" duration', r.supported && r.effects.some(e => e.kind === 'animate' && e.expires === 'your-next-turn'), JSON.stringify(r));
  check('Xenic Poltergeist is fully automatic', supported('Xenic Poltergeist', 'Creature — Spirit', XP));
  check('an upkeep wording that is not an animation is not read by this reader', !comp('Until your next upkeep, target creature gets +1/+1.').effects.some(e => e.expires === 'your-next-turn'));
}
{
  const t = setup();
  const xp = mk(t, 0, 'battlefield', SC('Xenic Poltergeist', 'Creature — Spirit', XP, { p: 1, t: 1 }));
  const rock = mk(t, 0, 'battlefield', SC('Heavy Rock', 'Artifact', '', { cmc: 4 }));
  const creatureArt = mk(t, 0, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { cmc: 2, p: 2, t: 2 }));
  activate(t, xp, 0, [[d => /target/i.test(d.key), d => (d.options || []).find(o => o.id === rock.instanceId) ? rock.instanceId : d.options?.[0]?.id]]);
  check('the artifact is a 4/4 creature (its mana value)', /Creature/.test(def(t, rock).typeLine) || (rock.temporaryEffects || []).some(e => e.kind === 'animate'), JSON.stringify(rock.temporaryEffects));
  check('power and toughness 4/4', power(t, rock) === 4 && tough(t, rock) === 4, `${power(t, rock)}/${tough(t, rock)}`);
  check('it lasts through the opponent\'s turn (not "until end of turn")', (rock.temporaryEffects || []).some(e => e.kind === 'animate' && e.expires === `turn-start:${t.P(0).playerId}`), JSON.stringify(rock.temporaryEffects));
  check('the artifact that was already a creature is untouched', (creatureArt.temporaryEffects || []).length === 0);
}

// ───────────────────────────────────────────── Geth
section('Geth, Thane of Contracts: "Return target creature card from your graveyard to the battlefield. It gains \'If this creature would leave the battlefield, exile it instead …\'"');
const GETH = '{1}{B}{B}, {T}: Return target creature card from your graveyard to the battlefield. It gains "If this creature would leave the battlefield, exile it instead of putting it anywhere else." Activate only as a sorcery.';
{
  check('Geth is fully automatic', supported('Geth, Thane of Contracts', 'Legendary Creature — Phyrexian Zombie', GETH));
  const r = comp('Return target creature card from your graveyard to the battlefield. It gains "If this creature would leave the battlefield, exile it instead of putting it anywhere else."');
  check('compiles to a return and the exile mark', r.supported && r.effects[1]?.kind === 'mark-exile-if-leaves', JSON.stringify(r.effects));
  check('a "may" wording stays out of this reader', !/^b175B/.test(comp('You may return target creature card from your graveyard to the battlefield. It gains "If this creature would leave the battlefield, exile it instead of putting it anywhere else."').effects[0]?.kind || ''));
}
{
  const t = newGame(['rakdos', 'simic']); t.keepAll();
  for (let i = 0; i < 3; i++) t.give(0, 'Swamp', 'battlefield');
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  const geth = mk(t, 0, 'battlefield', SC('Geth, Thane of Contracts', 'Legendary Creature — Phyrexian Zombie', GETH, { p: 2, t: 3 }));
  const dead = mk(t, 0, 'graveyard', SC('Dead Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  activate(t, geth);
  const back = t.P(0).deck.battlefield.find(c => c.instanceId === dead.instanceId);
  check('the creature card is back on the battlefield', !!back, JSON.stringify(gyNames(t, 0)));
  if (back) {
    moveCard(t.game, back.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) });
    check('when it would die it is exiled instead', t.P(0).deck.exile.some(c => c.instanceId === dead.instanceId) && !t.P(0).deck.graveyard.some(c => c.instanceId === dead.instanceId), `gy ${gyNames(t, 0)} ex ${t.P(0).deck.exile.length}`);
  }
}

// ───────────────────────────────────────────── Rites of Initiation
section('Rites of Initiation: "Discard any number of cards at random. Creatures you control get +1/+0 until end of turn for each card discarded this way."');
const RITES = 'Discard any number of cards at random. Creatures you control get +1/+0 until end of turn for each card discarded this way.';
{
  const r = comp(RITES);
  check('compiles: asks how many, discards at random, pumps per card', r.supported && r.requirements[0]?.kind === 'b175B-any-number' && r.effects[0].kind === 'b101-discard-random', JSON.stringify(r));
  check('Rites of Initiation is fully automatic', supported('Rites of Initiation', 'Instant', RITES));
}
for (const n of [3, 0]) {
  const t = setup();
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), foe = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  for (let i = 0; i < 4; i++) mk(t, 0, 'hand', SC(`Filler ${i}`, 'Creature — Bear', '', { p: 1, t: 1 }));
  const p0 = power(t, bear), pf = power(t, foe);
  const hand0 = t.P(0).deck.hand.length;
  const seen = cast(t, SC('Rites of Initiation', 'Instant', RITES, { mana: '{1}', cmc: 1 }), [['b175B', n]]);
  const dropped = hand0 - t.P(0).deck.hand.length;
  check(`I chose ${n}: ${n} cards are discarded`, dropped === n, `hand ${hand0} -> ${t.P(0).deck.hand.length}`);
  check(`my creature gets +${n}/+0`, power(t, bear) === p0 + n, `${p0} -> ${power(t, bear)}`);
  check('the opponent\'s creature is not pumped', power(t, foe) === pf);
  check('the number question was asked', seen.some(d => d.kind === 'number'), JSON.stringify(seen.map(d => d.kind)));
}
{ // cannot pick more than the hand holds (the spell itself is not in the hand)
  const t = setup();
  for (let i = 0; i < 2; i++) mk(t, 0, 'hand', SC(`Filler ${i}`, 'Creature — Bear', '', { p: 1, t: 1 }));
  const seen = cast(t, SC('Rites of Initiation', 'Instant', RITES, { mana: '{1}', cmc: 1 }));
  const q = seen.find(d => d.kind === 'number');
  check('the limit is the other cards in hand (2)', q && q.max === 2, JSON.stringify(q && { min: q.min, max: q.max }));
}

// ───────────────────────────────────────────── Fertile Imagination
section('Fertile Imagination: two Saprolings for each card of the chosen type in the revealed hand');
const FI = 'Choose a card type. Target opponent reveals their hand. Create two 1/1 green Saproling creature tokens for each card of the chosen type revealed this way.';
{
  const r = comp(FI);
  check('compiles', r.supported && r.effects[1]?.kind === 'b175B-tokens-per-type' && r.requirements[0].kind === 'b175B-card-type', JSON.stringify(r));
  check('Fertile Imagination is fully automatic', supported('Fertile Imagination', 'Sorcery', FI));
}
for (const [type, want] of [['Creature', 4], ['Land', 2], ['Artifact', 0]]) {
  const t = setup();
  const foeHand = t.P(1).deck.hand;
  for (const [nm, tl] of [['Bear A', 'Creature — Bear'], ['Bear B', 'Creature — Bear'], ['Plains', 'Basic Land — Plains']]) mk(t, 1, 'hand', SC(nm, tl));
  const before = t.P(0).deck.battlefield.filter(c => /Saproling/.test(def(t, c).name)).length;
  cast(t, SC('Fertile Imagination', 'Sorcery', FI, { mana: '{2}{G}{G}', cmc: 4, colors: ['G'] }), [['b175B', type]]);
  const n = t.P(0).deck.battlefield.filter(c => /Saproling/.test(def(t, c).name)).length - before;
  check(`${type}: ${want} Saprolings (two per revealed card of that type)`, n === want, `${n}`);
  check('the opponent\'s hand is untouched', foeHand.length === 3);
}

// ───────────────────────────────────────────── Skinshifter
section('Skinshifter: "{G}: Choose one. Activate only once each turn." with three "Until end of turn, this creature becomes …" modes');
const SKIN = '{G}: Choose one. Activate only once each turn.\n• Until end of turn, this creature becomes a Rhino with base power and toughness 4/4 and gains trample.\n• Until end of turn, this creature becomes a Bird with base power and toughness 2/2 and gains flying.\n• Until end of turn, this creature becomes a Plant with base power and toughness 0/8.';
{
  check('Skinshifter is fully automatic', supported('Skinshifter', 'Creature — Human Shaman', SKIN), JSON.stringify(gaps('Skinshifter', 'Creature — Human Shaman', SKIN)));
  const bad = SKIN.replace('Plant with base power and toughness 0/8', 'Plant that does something odd');
  check('a mode that does not read keeps the card by hand', !supported('Skinshifter', 'Creature — Human Shaman', bad));
}
for (const [idx, p, tt, kw] of [[0, 4, 4, 'trample'], [1, 2, 2, 'flying'], [2, 0, 8, null]]) {
  const t = setup();
  const sk = mk(t, 0, 'battlefield', SC('Skinshifter', 'Creature — Human Shaman', SKIN, { p: 0, t: 1 }));
  const seenSk = activate(t, sk, 0, [[d => d.key.includes('modes'), d => (d.kind === 'choose-many' ? [d.options[idx].id] : d.options[idx].id)]]);
  if (idx === 0) check('the mode question was asked, with the three modes', seenSk.some(d => d.key.includes('modes') && d.options.length === 3));
  check(`mode ${idx + 1}: ${p}/${tt}`, power(t, sk) === p && tough(t, sk) === tt, `${power(t, sk)}/${tough(t, sk)}`);
  if (idx === 0) {
    let second = null;
    try { activate(t, sk, 0); } catch (e) { second = e.message; }
    check('a second activation the same turn is refused', !!second && /once each turn/i.test(second), String(second));
  }
}

// ───────────────────────────────────────────── once-per-turn abilities that ask something
section('"Activate only once each turn" with a question (target): the answer used to be refused as a second activation (ops.js replay)');
{
  const t = setup();
  const p = mk(t, 0, 'battlefield', SC('Pumper', 'Creature — Bear', '{0}: Target creature gets +1/+1 until end of turn. Activate only once each turn.', { p: 1, t: 1 }));
  const foe = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const p0 = power(t, foe);
  activate(t, p, 0, [['target', foe.instanceId]]);
  check('the target is answered and the pump happens', power(t, foe) === p0 + 1, `${p0} -> ${power(t, foe)}`);
  let second = null;
  try { activate(t, p, 0, [['target', foe.instanceId]]); } catch (e) { second = e.message; }
  check('a second activation this turn is still refused', !!second && /once each turn/i.test(second), String(second));
  check('and nothing more happened', power(t, foe) === p0 + 1);
}

// ───────────────────────────────────────────── Invoke the Ancients
section('Invoke the Ancients: two 4/5 Spirits, your choice of a reach, vigilance or trample counter on EACH');
const INV = 'Create two 4/5 green Spirit creature tokens. For each of them, put your choice of a reach counter, a vigilance counter, or a trample counter on it.';
{
  check('Invoke the Ancients is fully automatic', supported('Invoke the Ancients', 'Sorcery', INV));
  const t = setup();
  const seen = cast(t, SC('Invoke the Ancients', 'Sorcery', INV, { mana: '{1}{G}{G}{G}{G}', cmc: 5, colors: ['G'] }), [[d => /counter-each/.test(d.key), d => (d.key.endsWith(':0') ? 'reach' : 'trample')]]);
  const spirits = t.P(0).deck.battlefield.filter(c => /Spirit/.test(def(t, c).name));
  check('two Spirit tokens', spirits.length === 2, String(spirits.length));
  check('each is a 4/5', spirits.every(c => power(t, c) === 4 && tough(t, c) === 5));
  check('one question per token', seen.filter(d => /counter-each/.test(d.key)).length === 2, JSON.stringify(seen.map(d => d.key)));
  const kinds = spirits.map(c => ['reach', 'vigilance', 'trample'].filter(k => c.counters?.[k] > 0).join('+')).sort();
  check('the first got a reach counter, the second a trample counter (one counter each)', kinds.join() === 'reach,trample', JSON.stringify(spirits.map(c => c.counters)));
}

// ───────────────────────────────────────────── Covenant of Minds
section('Covenant of Minds: the target opponent chooses whether the revealed cards go to your hand');
const COV = 'Reveal the top three cards of your library. Target opponent may choose to put those cards into your hand. If they don\'t, put those cards into your graveyard and draw five cards.';
{
  check('Covenant of Minds is fully automatic', supported('Covenant of Minds', 'Sorcery', COV));
  for (const [answer, handGain, gyGain] of [['yes', 3, 0], ['no', 5, 3]]) {
    const t = setup();
    const spell = mk(t, 0, 'hand', SC('Covenant of Minds', 'Sorcery', COV, { mana: '{4}{U}', cmc: 5, colors: ['U'] }));
    const lib = t.P(0).deck.remainingLibrary, top3 = lib.slice(0, 3), next5 = lib.slice(3, 8);
    const h0 = t.P(0).deck.hand.length - 1, g0 = t.P(0).deck.graveyard.length;
    const seen = cast(t, spell, [[d => /opp-yes-no/.test(d.key), answer]]);
    const q = seen.find(d => /opp-yes-no/.test(d.key));
    check(`${answer}: the OPPONENT is asked`, !!q && q.playerId === t.P(1).playerId, JSON.stringify(q && q.playerId));
    check(`${answer}: ${handGain} cards in my hand`, t.P(0).deck.hand.length === h0 + handGain, `${h0} -> ${t.P(0).deck.hand.length}`);
    check(`${answer}: ${gyGain} more cards in my graveyard (plus the spell)`, t.P(0).deck.graveyard.length === g0 + gyGain + 1, `${g0} -> ${t.P(0).deck.graveyard.length}`);
    if (answer === 'yes') check('yes: the three revealed cards are in my hand', top3.every(c => t.P(0).deck.hand.includes(c)));
    else check('no: the revealed three are in my graveyard and the next five were drawn', top3.every(c => t.P(0).deck.graveyard.includes(c)) && next5.every(c => t.P(0).deck.hand.includes(c)));
  }
}

// ───────────────────────────────────────────── Woodcaller Automaton
section('Woodcaller Automaton: "If you cast it, untap target land you control. It becomes a Treefolk creature with haste and base power and toughness equal to this creature\'s power and toughness. It\'s still a land."');
const WOOD = 'When this creature enters, if you cast it, untap target land you control. It becomes a Treefolk creature with haste and base power and toughness equal to this creature\'s power and toughness. It\'s still a land.';
{
  check('Woodcaller Automaton is fully automatic', supported('Woodcaller Automaton', 'Artifact Creature — Construct', WOOD));
  const t = setup();
  castWood: {
    cast(t, SC('Woodcaller Automaton', 'Artifact Creature — Construct', WOOD, { mana: '{2}{G}{G}', cmc: 4, colors: ['G'], p: 3, t: 3 }));
    const forests = t.P(0).deck.battlefield.filter(c => /Land/.test(def(t, c).typeLine));
    const made = forests.filter(c => power(t, c) === 3 && /Creature/.test(withOverlay(c, def(t, c)).typeLine + (c.temporaryEffects || []).map(e => (e.addTypes || []).join()).join()));
    check('exactly one land became a 3/3 creature', made.length === 1, `${forests.map(c => power(t, c)).join()}`);
    const land = made[0];
    check('it is a Treefolk and still a land', land && (land.temporaryEffects || []).some(e => e.kind === 'animate' && (e.subtypes || []).includes('Treefolk')) && /Land/.test(def(t, land).typeLine));
    check('it has haste and stays so (no end-of-turn expiry)', land && (land.temporaryEffects || []).some(e => e.kind === 'animate' && !e.expires && (e.keywords || []).includes('Haste')));
    check('it is untapped', land && !land.tapped);
  }
  // not cast (put onto the battlefield some other way): nothing happens
  const t2 = setup();
  const w = mk(t2, 0, 'hand', SC('Woodcaller Automaton', 'Artifact Creature — Construct', WOOD, { cmc: 4, p: 3, t: 3 }));
  moveCard(t2.game, w.instanceId, 'battlefield', { controllerId: t2.P(0).playerId, onEvent: e => queueTriggers(t2.game, e) });
  settle(t2);
  check('not cast: no land becomes a creature', !t2.P(0).deck.battlefield.some(c => (c.temporaryEffects || []).some(e => e.kind === 'animate')));
}

// ───────────────────────────────────────────── Paralyze
section('Paralyze: the enchanted creature\'s controller may pay {4} at their upkeep; if they do, untap it');
const PARA = 'Enchant creature\nWhen this Aura enters, tap enchanted creature.\nEnchanted creature doesn\'t untap during its controller\'s untap step.\nAt the beginning of the upkeep of enchanted creature\'s controller, that player may pay {4}. If the player does, untap the creature.';
{
  const u = gaps('Paralyze', 'Enchantment — Aura', PARA, ['Enchant']);
  check('Paralyze is fully automatic', u.length === 0, JSON.stringify(u));
  for (const [answer, untapped] of [['pay', true], ['no', false]]) {
    const t = setup();
    for (let i = 0; i < 4; i++) t.give(1, 'Forest', 'battlefield');
    const bear = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
    bear.tapped = true;
    const aura = mk(t, 0, 'battlefield', SC('Paralyze', 'Enchantment — Aura', PARA, { kw: ['Enchant'] }));
    aura.attachedTo = bear.instanceId;
    t.game.activePlayerId = t.P(1).playerId;
    const seen = (fire(t, { type: 'upkeep', playerId: t.P(1).playerId }), settle(t, [[d => /unless-pays/.test(d.key), answer]]));
    const q = seen.find(d => /unless-pays/.test(d.key));
    check(`${answer}: the creature's controller (not me) is asked`, !!q && q.playerId === t.P(1).playerId);
    check(`${answer}: the creature is ${untapped ? 'untapped' : 'still tapped'}`, bear.tapped === !untapped, `tapped ${bear.tapped}`);
    if (untapped) check('paying {4} tapped their four lands', t.P(1).deck.battlefield.filter(c => /Land/.test(def(t, c).typeLine) && c.tapped).length === 4);
  }
  { // it is not triggered by MY upkeep (I am not the creature's controller)
    const t = setup();
    for (let i = 0; i < 4; i++) t.give(1, 'Forest', 'battlefield');
    const bear = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 })); bear.tapped = true;
    const aura = mk(t, 0, 'battlefield', SC('Paralyze', 'Enchantment — Aura', PARA, { kw: ['Enchant'] })); aura.attachedTo = bear.instanceId;
    t.game.activePlayerId = t.P(0).playerId;
    fire(t, { type: 'upkeep', playerId: t.P(0).playerId });
    const seen = settle(t);
    check('my own upkeep: nothing is asked and the creature stays tapped', !seen.length && bear.tapped);
  }
}

// ───────────────────────────────────────────── Otherworldly Escort
section('Otherworldly Escort: "If it\'s not a Spirit, return it … with four charge counters. It\'s a Spirit Detective."');
const ESC = 'Flash\nWhen this creature dies, if it\'s not a Spirit, return it to the battlefield under its owner\'s control with four charge counters on it. It\'s a Spirit Detective. (It\'s no longer a Human.)\n{1}{W}, {T}, Remove a charge counter from this creature: Destroy target creature that dealt damage to you this turn.';
{
  const u = gaps('Otherworldly Escort', 'Creature — Human Detective', ESC, ['Flash']);
  check('Otherworldly Escort is fully automatic', u.length === 0, JSON.stringify(u));
  const t = setup();
  const e = mk(t, 0, 'battlefield', SC('Otherworldly Escort', 'Creature — Human Detective', ESC, { p: 3, t: 4, kw: ['Flash'] }));
  moveCard(t.game, e.instanceId, 'graveyard', { onEvent: ev => queueTriggers(t.game, ev) });
  settle(t);
  const back = t.P(0).deck.battlefield.find(c => c.instanceId === e.instanceId);
  check('first death: it returns to the battlefield', !!back, JSON.stringify(gyNames(t, 0)));
  check('with four charge counters', back?.counters?.charge === 4, JSON.stringify(back?.counters));
  const tl = back ? withOverlay(back, def(t, back)).typeLine : '';
  check('it is a Spirit Detective and no longer a Human', /Spirit/.test(tl) && /Detective/.test(tl) && !/Human/.test(tl), tl);
  if (back) {
    moveCard(t.game, back.instanceId, 'graveyard', { onEvent: ev => queueTriggers(t.game, ev) });
    settle(t);
    check('second death (it is a Spirit now): it stays in the graveyard', !t.P(0).deck.battlefield.some(c => c.instanceId === e.instanceId) && t.P(0).deck.graveyard.some(c => c.instanceId === e.instanceId));
  }
  const t2 = setup();
  const sp = mk(t2, 0, 'battlefield', SC('Otherworldly Escort', 'Creature — Spirit Detective', ESC, { p: 3, t: 4, kw: ['Flash'] }));
  moveCard(t2.game, sp.instanceId, 'graveyard', { onEvent: ev => queueTriggers(t2.game, ev) });
  settle(t2);
  check('a Spirit that dies is not returned', !t2.P(0).deck.battlefield.some(c => c.instanceId === sp.instanceId));
}

// ───────────────────────────────────────────── Soul of Emancipation
section('Soul of Emancipation: each destroyed permanent\'s controller gets a 3/3 flying Angel');
const SOUL = 'When this creature enters, destroy up to three other target nonland permanents. For each of those permanents, its controller creates a 3/3 white Angel creature token with flying.';
{
  check('Soul of Emancipation is fully automatic', supported('Soul of Emancipation', 'Creature — Avatar', SOUL));
  const t = setup();
  const f1 = mk(t, 1, 'battlefield', SC('Foe One', 'Creature — Bear', '', { p: 2, t: 2 })), f2 = mk(t, 1, 'battlefield', SC('Foe Two', 'Artifact', '', { cmc: 2 }));
  const mine = mk(t, 0, 'battlefield', SC('My Rock', 'Artifact', '', { cmc: 1 }));
  const keep = mk(t, 1, 'battlefield', SC('Foe Three', 'Creature — Bear', '', { p: 2, t: 2 }));
  const soul = mk(t, 0, 'hand', SC('Soul of Emancipation', 'Creature — Avatar', SOUL, { p: 6, t: 6 }));
  moveCard(t.game, soul.instanceId, 'battlefield', { controllerId: t.P(0).playerId, onEvent: e => queueTriggers(t.game, e) });
  const seen = settle(t, [[d => /multi|target/i.test(d.key), d => [f1.instanceId, f2.instanceId, mine.instanceId]]]);
  const q = seen.find(d => /multi|target/i.test(d.key));
  check('the pick is a multi-target question', !!q && q.kind === 'choose-many');
  check('the three chosen permanents are destroyed', [f1, f2, mine].every(c => t.P(c === mine ? 0 : 1).deck.graveyard.some(x => x.instanceId === c.instanceId)));
  check('the unchosen permanent stays', t.P(1).deck.battlefield.some(c => c.instanceId === keep.instanceId));
  const angels = i => t.P(i).deck.battlefield.filter(c => /Angel/.test(def(t, c).name) && power(t, c) === 3 && tough(t, c) === 3);
  check('the opponent gets two Angels (one per permanent they lost)', angels(1).length === 2, String(angels(1).length));
  check('I get one Angel (for my own artifact)', angels(0).length === 1, String(angels(0).length));
  check('this creature survived and made no token', t.P(0).deck.battlefield.some(c => c.instanceId === soul.instanceId));
}
{ // "other": even if the pick lists this creature, it is not destroyed and gives no token
  const t = setup();
  const f1 = mk(t, 1, 'battlefield', SC('Foe One', 'Creature — Bear', '', { p: 2, t: 2 }));
  const soul = mk(t, 0, 'hand', SC('Soul of Emancipation', 'Creature — Avatar', SOUL, { p: 6, t: 6 }));
  moveCard(t.game, soul.instanceId, 'battlefield', { controllerId: t.P(0).playerId, onEvent: e => queueTriggers(t.game, e) });
  settle(t, [[d => /multi|target/i.test(d.key), d => [f1.instanceId, soul.instanceId]]]);
  check('picking the creature itself: it stays', t.P(0).deck.battlefield.some(c => c.instanceId === soul.instanceId));
  check('the other pick is destroyed and its controller gets one Angel', t.P(1).deck.graveyard.some(x => x.instanceId === f1.instanceId) && t.P(1).deck.battlefield.filter(c => /Angel/.test(def(t, c).name)).length === 1 && !t.P(0).deck.battlefield.some(c => /Angel/.test(def(t, c).name)));
}

// ───────────────────────────────────────────── Cloudseeder
section('Cloudseeder: a Faerie token named Cloud Sprite that has flying and can block only creatures with flying');
const CLOUD = 'Flying\n{U}, {T}, Discard a card: Create a 1/1 blue Faerie creature token named Cloud Sprite. It has flying and "This token can block only creatures with flying."';
{
  const u = gaps('Cloudseeder', 'Creature — Faerie Spellshaper', CLOUD, ['Flying']);
  check('Cloudseeder is fully automatic', u.length === 0, JSON.stringify(u));
  const t = setup();
  const cs = mk(t, 0, 'battlefield', SC('Cloudseeder', 'Creature — Faerie Spellshaper', CLOUD, { p: 2, t: 1, kw: ['Flying'] }));
  mk(t, 0, 'hand', SC('Spare Card', 'Sorcery'));
  const seen = activate(t, cs, 0);
  const sprite = t.P(0).deck.battlefield.find(c => def(t, c).name === 'Cloud Sprite');
  check('a Cloud Sprite token appears (the discard was paid)', !!sprite && t.P(0).deck.graveyard.some(c => def(t, c).name === 'Spare Card'), JSON.stringify(bfNames(t, 0)));
  const sd = sprite && withOverlay(sprite, def(t, sprite));
  check('it is a 1/1 blue Faerie with flying', !!sd && power(t, sprite) === 1 && tough(t, sprite) === 1 && /Faerie/.test(sd.typeLine) && (sd.keywords || []).map(x => x.toLowerCase()).includes('flying'), JSON.stringify(sd && { tl: sd.typeLine, kw: sd.keywords }));
  const ground = mk(t, 1, 'battlefield', SC('Ground Bear', 'Creature — Bear', '', { p: 2, t: 2 })), flyer = mk(t, 1, 'battlefield', SC('Flyer', 'Creature — Bird', '', { p: 1, t: 1, kw: ['Flying'] }));
  const blk = (b, a) => validateBlock({ blocker: b, definition: withOverlay(b, def(t, b)), attackerDefinition: withOverlay(a, def(t, a)), attacker: a, game: t.game });
  check('it cannot block a ground creature', sprite && !blk(sprite, ground).legal, JSON.stringify(sprite && blk(sprite, ground)));
  check('it can block a creature with flying', sprite && blk(sprite, flyer).legal, JSON.stringify(sprite && blk(sprite, flyer)));
  cs.tapped = false;
  check('Cloudseeder itself (it only creates the token) can block a ground creature', blk(cs, ground).legal, JSON.stringify(blk(cs, ground)));
  const named = mk(t, 0, 'battlefield', SC('Cloud Pirates', 'Creature — Human Pirate', 'Flying\nCloud Pirates can block only creatures with flying.', { p: 1, t: 1, kw: ['Flying'] }));
  check('a creature with its own "can block only creatures with flying" line is held to it too', !blk(named, ground).legal && blk(named, flyer).legal);
}

done();
