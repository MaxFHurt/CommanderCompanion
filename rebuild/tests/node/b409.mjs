// Phase 14 batch 102 (agent B): wordings in effects-b212B.js, played through the real stack.   node tests/node/b409.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { applyEffects, preventDamage, moveCard } from '../../src/engine/effects.js';
import { castOptions } from '../../src/game/casting.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { defOf } from '../../src/game/helpers.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { castText } from '../../src/game/ops.js';



const CARDS = {
  "Yorion, Sky Nomad": {"name":"Yorion, Sky Nomad","mana_cost":"{3}{W/U}{W/U}","type_line":"Legendary Creature — Bird Serpent","oracle_text":"Companion — Your starting deck contains at least twenty cards more than the minimum deck size. (If this card is your chosen companion, you may put it into your hand from outside the game for {3} as a sorcery.)\nFlying\nWhen Yorion enters, exile any number of other nonland permanents you own and control. Return those cards to the battlefield at the beginning of the next end step.","colors":["U","W"],"keywords":["Flying","Companion"],"cmc":5,"layout":"normal","power":"4","toughness":"5"},
  "Filigree Vector": {"name":"Filigree Vector","mana_cost":"{3}{W}","type_line":"Artifact Creature — Phyrexian Construct","oracle_text":"When this creature enters, put a +1/+1 counter on each of any number of target creatures and a charge counter on each of any number of target artifacts.\n{1}, {T}, Sacrifice another artifact: Proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)","colors":["W"],"keywords":["Proliferate"],"cmc":4,"layout":"normal","power":"1","toughness":"1"},
  "Blatant Thievery": {"name":"Blatant Thievery","mana_cost":"{4}{U}{U}{U}","type_line":"Sorcery","oracle_text":"For each opponent, gain control of target permanent that player controls.","colors":["U"],"keywords":[],"cmc":7,"layout":"normal"},
  "Gyruda, Doom of Depths": {"name":"Gyruda, Doom of Depths","mana_cost":"{4}{U/B}{U/B}","type_line":"Legendary Creature — Demon Kraken","oracle_text":"Companion — Your starting deck contains only cards with even mana values. (If this card is your chosen companion, you may put it into your hand from outside the game for {3} as a sorcery.)\nWhen Gyruda enters, each player mills four cards. Put a creature card with an even mana value from among the milled cards onto the battlefield under your control.","colors":["B","U"],"keywords":["Companion","Mill"],"cmc":6,"layout":"normal","power":"6","toughness":"6"},
  "Verity Circle": {"name":"Verity Circle","mana_cost":"{2}{U}","type_line":"Enchantment","oracle_text":"Whenever a creature an opponent controls becomes tapped, if it isn't being declared as an attacker, you may draw a card.\n{4}{U}: Tap target creature without flying.","colors":["U"],"keywords":[],"cmc":3,"layout":"normal"},
  "Agility Bobblehead": {"name":"Agility Bobblehead","mana_cost":"{3}","type_line":"Artifact — Bobblehead","oracle_text":"{T}: Add one mana of any color.\n{3}, {T}: Up to X target creatures you control each gain haste until end of turn and can't be blocked this turn except by creatures with haste, where X is the number of Bobbleheads you control as you activate this ability.","colors":[],"keywords":[],"cmc":3,"layout":"normal"},
  "Call the Spirit Dragons": {"name":"Call the Spirit Dragons","mana_cost":"{W}{U}{B}{R}{G}","type_line":"Enchantment","oracle_text":"Dragons you control have indestructible.\nAt the beginning of your upkeep, for each color, put a +1/+1 counter on a Dragon you control of that color. If you put +1/+1 counters on five Dragons this way, you win the game.","colors":["B","G","R","U","W"],"keywords":[],"cmc":5,"layout":"normal"},
  "Death Kiss": {"name":"Death Kiss","mana_cost":"{5}{R}","type_line":"Creature — Beholder","oracle_text":"Whenever a creature an opponent controls attacks one of your opponents, double its power until end of turn.\n{X}{X}{R}: Monstrosity X. (If this creature isn't monstrous, put X +1/+1 counters on it and it becomes monstrous.)\nWhen this creature becomes monstrous, goad up to X target creatures your opponents control.","colors":["R"],"keywords":["Goad","Monstrosity","Double"],"cmc":6,"layout":"normal","power":"5","toughness":"5"},
  "Captain Howler, Sea Scourge": {"name":"Captain Howler, Sea Scourge","mana_cost":"{2}{U}{R}","type_line":"Legendary Creature — Shark Pirate","oracle_text":"Ward—{2}, Pay 2 life.\nWhenever you discard one or more cards, target creature gets +2/+0 until end of turn for each card discarded this way. Whenever that creature deals combat damage to a player this turn, you draw a card.","colors":["R","U"],"keywords":["Ward"],"cmc":4,"layout":"normal","power":"5","toughness":"4"},
  "Faramir, Prince of Ithilien": {"name":"Faramir, Prince of Ithilien","mana_cost":"{2}{W}{U}","type_line":"Legendary Creature — Human Noble","oracle_text":"At the beginning of your end step, choose an opponent. At the beginning of that player's next end step, you draw a card if they didn't attack you that turn. Otherwise, create three 1/1 white Human Soldier creature tokens.","colors":["U","W"],"keywords":[],"cmc":4,"layout":"normal","power":"3","toughness":"3"},
  "Alania, Divergent Storm": {"name":"Alania, Divergent Storm","mana_cost":"{3}{U}{R}","type_line":"Legendary Creature — Otter Wizard","oracle_text":"Whenever you cast a spell, if it's the first instant spell, the first sorcery spell, or the first Otter spell other than Alania you've cast this turn, you may have target opponent draw a card. If you do, copy that spell. You may choose new targets for the copy.","colors":["R","U"],"keywords":[],"cmc":5,"layout":"normal","power":"3","toughness":"5"}
};
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b409-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', 'library'); c.definitionId = id;
  if (zone !== 'library') t.edit({ kind: 'move', instanceId: c.instanceId, to: zone });
  const z = zone === 'library' ? 'remainingLibrary' : zone;
  const got = t.P(i).deck[z].find(x => x.instanceId === c.instanceId); got.enteredTurn = 0; got.controlSinceTurn = 0;
  if (zone === 'library') { const lib = t.P(i).deck.remainingLibrary; lib.splice(lib.indexOf(got), 1); lib.unshift(got); }
  return got;
}
const card = (t, n, zone = 'hand', i = 0) => mk(t, i, zone, CARDS[n]);
const land = (t, i, extra = '') => mk(t, i, 'battlefield', SC(`Prism${++uid}`, 'Land', `{T}: Add one mana of any color.${extra}`));
function base(lands = 12) {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  for (let i = 0; i < lands; i++) land(t, 0);
  return t;
}
const bear = (t, i, n, p = 2, tough = p, x = {}) => mk(t, i, 'battlefield', SC(n, x.type || 'Creature — Bear', x.text || '', { p: String(p), t: String(tough), mv: 2, cost: '{2}', ...x }));
const def = (t, c) => defOf(t.game, c);
const pid = (t, i) => t.P(i).playerId;
const ZONES = ['battlefield', 'hand', 'graveyard', 'exile', 'remainingLibrary'];
const where = (t, c) => { for (const [i, p] of t.game.players.entries()) for (const z of ZONES) { const h = (p.deck[z] || []).find(x => x.instanceId === c.instanceId); if (h) return { zone: z === 'remainingLibrary' ? 'library' : z, i, card: h }; } return { zone: null }; };
const zone = (t, c) => where(t, c).zone;
const now = (t, c) => where(t, c).card;
/** Answer every decision with pick(decision) (undefined: the first / minimum choice) and pass until the stack is empty. */
function flow(t, pick = () => undefined, log = []) {
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) {
      log.push(d);
      let v = pick(d);
      if (v === undefined) v = d.kind === 'choose-many' ? d.options.slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.kind === 'text' ? 'Nothing' : d.options?.[0]?.id;
      const who = t.game.players.findIndex(p => p.playerId === d.playerId);
      const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, t.as(who));
      if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)} ${JSON.stringify(d).slice(0, 900)}`);
      continue;
    }
    if (t.game.flow.priority?.holderId) {
      if (!t.game.stack.length && !(t.game.pendingTriggers || []).length) break;
      const r = t.ctl.dispatch({ type: 'pass' }, { playerId: t.game.flow.priority.holderId, isHost: false }); if (!r.ok) throw new Error(r.error); continue;
    }
    if ((t.game.pendingTriggers || []).length || t.game.stack.length) { t.edit({ kind: 'life', playerId: pid(t, 0), delta: 0 }); continue; }
    break;
  }
  return log;
}
const want = (...ids) => d => { if (!d.options) return undefined; const hit = ids.filter(id => d.options.some(o => o.id === id)); return d.kind === 'choose-many' ? (hit.length ? hit.slice(0, d.max) : undefined) : hit[0]; };
const say = (name, rest = () => undefined) => d => (d.kind === 'text' ? name : rest(d));
function cast(t, c, pick, log) { const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (!r.ok) throw new Error(`cast ${def(t, c).name}: ${r.error}`); return flow(t, pick, log); }
function activate(t, c, n, pick, log) { const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: parseActivatedAbilities(def(t, c))[n].id }, t.as(0)); if (!r.ok) return r.error; flow(t, pick, log); return ''; }

const hasKeyword = (t, c, k) => cardHasKeyword(now(t, c), def(t, c), k, t.game);
const run = (t, i, fx, b = {}) => applyEffects(t.game, pid(t, i), fx, b);
const emit = (t, e) => { queueTriggers(t.game, e); };
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const counters = (t, c, k = '+1/+1') => Number(now(t, c)?.counters?.[k] || 0);
const ctrl = (t, c) => now(t, c).controllerId || t.game.players[where(t, c).i].playerId;
const top = (t, i, name, type, mv = 0) => mk(t, i, 'library', SC(name, type, '', { mv, p: '2', t: '2' }));

section('audit: the cards are read');
for (const n of Object.keys(CARDS)) {
  const p = scryfallToDefinition({ color_identity: [], ...CARDS[n] }), r = analyzeDefinitionSupport(/Instant|Sorcery/.test(p.typeLine) ? { ...p, oracleText: castText(p.oracleText) } : p);
  check(`${n}: nothing unread`, !(r.unsupported || []).some(x => /^(Spell|Trigger|Activated):/.test(x)), JSON.stringify(r.unsupported));
}

section('Yorion');
{
  const t = base(); const a = bear(t, 0, 'Mine A'), b = bear(t, 0, 'Mine B'), keep = bear(t, 0, 'Keep'), theirs = bear(t, 1, 'Theirs');
  const y = card(t, 'Yorion, Sky Nomad', 'battlefield'); t.edit({ kind: 'life', playerId: pid(t, 0), delta: 0 });
  let seen = [];
  flow(t, d => d.kind === 'choose-many' ? (seen = d.options.map(o => o.id), [a.instanceId, b.instanceId]) : undefined);
  check('offers own nonland permanents only, not Yorion, not lands, not theirs', seen.includes(a.instanceId) && seen.includes(keep.instanceId) && !seen.includes(y.instanceId) && !seen.includes(theirs.instanceId) && seen.length === 3, JSON.stringify(seen));
  check('chosen are exiled', zone(t, a) === 'exile' && zone(t, b) === 'exile' && zone(t, keep) === 'battlefield');
  emit(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) }); flow(t);
  check('they return at the next end step', zone(t, a) === 'battlefield' && zone(t, b) === 'battlefield', `${zone(t, a)} ${zone(t, b)}`);
}
{
  const t = base(); const y = card(t, 'Yorion, Sky Nomad', 'battlefield'); bear(t, 0, 'Mine'); t.edit({ kind: 'life', playerId: pid(t, 0), delta: 0 });
  flow(t, d => d.kind === 'choose-many' ? [] : undefined);
  check('choosing none leaves no delayed return', !(t.game.delayedTriggers || []).length);
}

section('Filigree Vector');
{
  const t = base(); const a = bear(t, 0, 'A'), b = bear(t, 1, 'B'), art = mk(t, 0, 'battlefield', SC('Relic', 'Artifact'));
  const v = card(t, 'Filigree Vector', 'battlefield'); t.edit({ kind: 'life', playerId: pid(t, 0), delta: 0 });
  flow(t, d => d.kind === 'choose-many' ? (d.options.some(o => o.id === art.instanceId) && !d.options.some(o => o.id === a.instanceId) ? [art.instanceId] : [a.instanceId, b.instanceId]) : undefined);
  check('+1/+1 on the creatures, charge on the artifact', counters(t, a) === 1 && counters(t, b) === 1 && counters(t, art, 'charge') === 1 && counters(t, a, 'charge') === 0 && counters(t, art) === 0, JSON.stringify([now(t, a).counters, now(t, art).counters]));
}

section('Blatant Thievery');
{
  const t = base(); const b = bear(t, 1, 'Theirs'), mine = bear(t, 0, 'Mine');
  const c = card(t, 'Blatant Thievery');
  cast(t, c, want(b.instanceId));
  check('takes the opponent\'s permanent, permanently', ctrl(t, b) === pid(t, 0) && ctrl(t, mine) === pid(t, 0), `${ctrl(t, b) === pid(t, 0)}`);
}

section('Gyruda');
{
  const t = base();
  const odd = top(t, 1, 'Odd', 'Creature — Bear', 3), even = top(t, 1, 'Even', 'Creature — Bear', 4), spell = top(t, 1, 'EvenSpell', 'Sorcery', 2);
  const mineEven = top(t, 0, 'MineEven', 'Creature — Bear', 2);
  card(t, 'Gyruda, Doom of Depths', 'battlefield');
  t.edit({ kind: 'life', playerId: pid(t, 0), delta: 0 }); let seen = [];
  flow(t, d => d.kind === 'choose-one' && d.options.some(o => o.id === even.instanceId) ? (seen = d.options.map(o => o.id), even.instanceId) : undefined);
  check('only creature cards with even mana value are offered', seen.includes(even.instanceId) && seen.includes(mineEven.instanceId) && !seen.includes(odd.instanceId) && !seen.includes(spell.instanceId), JSON.stringify(seen));
  check('the choice enters under your control', zone(t, even) === 'battlefield' && ctrl(t, even) === pid(t, 0) && zone(t, odd) === 'graveyard' && zone(t, mineEven) === 'graveyard', `${zone(t, even)} ${zone(t, odd)}`);
}

section('Verity Circle');
{
  const t = base(); card(t, 'Verity Circle', 'battlefield'); const b = bear(t, 1, 'Theirs'), mine = bear(t, 0, 'Mine'), rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  const tap = (c, i, extra = {}) => emit(t, { type: 'tapped', sourceId: c.instanceId, controllerId: pid(t, i), ...extra });
  let h = hand(t); const yes = d => d.kind === 'confirm' ? true : undefined; tap(b, 1); flow(t, yes); check('their creature becomes tapped: draw', hand(t) === h + 1, `${h} ${hand(t)}`);
  h = hand(t); tap(b, 1, { attacking: true }); flow(t, yes); check('tapped by attacking: nothing', hand(t) === h, `${h} ${hand(t)}`);
  h = hand(t); tap(mine, 0); flow(t, yes); tap(rock, 1); flow(t, yes); check('your creature or their noncreature: nothing', hand(t) === h);
}
section('Agility Bobblehead');
{
  const t = base(); const bob = card(t, 'Agility Bobblehead', 'battlefield'), a = bear(t, 0, 'A'), b = bear(t, 0, 'B'); const log = [];
  const err = activate(t, bob, parseActivatedAbilities(def(t, bob)).length - 1, d => d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : undefined, log);
  const q = log.find(d => d.kind === 'choose-many');
  check('one Bobblehead: up to one target', !err && q?.max === 1, `${err} ${q?.max}`);
  const picked = [a, b].filter(c => (now(t, c).temporaryEffects || []).some(e => e.restriction === 'cant-be-blocked-except-haste'));
  check('that creature has the block limit and haste', picked.length === 1 && hasKeyword(t, picked[0], 'Haste'), String(picked.length));
}

section('Call the Spirit Dragons');
{
  const t = base(); const e = card(t, 'Call the Spirit Dragons', 'battlefield');
  const dragon = (n, colors) => mk(t, 0, 'battlefield', SC(n, 'Creature — Dragon', '', { p: '4', t: '4', colors }));
  const w = dragon('W', ['W']), u = dragon('U', ['U']), bk = dragon('B', ['B']), r = dragon('R', ['R']), notDragon = bear(t, 0, 'Bear', 2, 2, { colors: ['G'] });
  emit(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }); flow(t);
  check('one counter for each colour with a Dragon; no win with four', [w, u, bk, r].every(c => counters(t, c) === 1) && counters(t, notDragon) === 0 && t.P(1).eliminated !== true && !t.game.winnerId && !t.game.gameOver);
  check('Dragons have indestructible', hasKeyword(t, w, 'Indestructible') && !hasKeyword(t, notDragon, 'Indestructible') && !hasKeyword(t, e, 'Indestructible'), JSON.stringify([w, notDragon, e].map(c => hasKeyword(t, c, 'Indestructible'))));
  const multi = dragon('Multi', ['G', 'W']);
  emit(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
  flow(t, d => undefined);
  check('five different Dragons: you win', !!(t.game.winnerId || t.game.gameOver || t.P(1).eliminated || t.game.result), JSON.stringify([t.game.result, t.P(1).eliminated]));
}
{
  const t = base(); card(t, 'Call the Spirit Dragons', 'battlefield');
  const dragon = (n, colors) => mk(t, 0, 'battlefield', SC(n, 'Creature — Dragon', '', { p: '4', t: '4', colors }));
  const all = dragon('Five', ['W', 'U', 'B', 'R', 'G']);
  emit(t, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }); flow(t);
  check('one Dragon of five colours gets five counters but does not win', counters(t, all) === 5 && !t.game.result && !t.P(1).eliminated && !t.game.winnerId);
}

section('Death Kiss');
{
  const t = base(); const k = card(t, 'Death Kiss', 'battlefield'), b1 = bear(t, 1, 'B1'), b2 = bear(t, 1, 'B2'), b3 = bear(t, 1, 'B3'), mine = bear(t, 0, 'Mine'); const log = [];
  activate(t, k, 0, d => d.kind === 'number' ? 2 : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : undefined, log);
  const q = log.find(d => d.kind === 'choose-many');
  check('monstrosity 2: counters, and up to two opposing creatures offered', counters(t, k) === 2 && q?.max === 2 && !q.options.some(o => o.id === mine.instanceId), `${counters(t, k)} ${q?.max}`);
  const goaded = [b1, b2, b3].filter(c => (now(t, c).temporaryEffects || []).some(e => e.kind === 'goad')).length;
  check('two are goaded', goaded === 2, String(goaded));
}

section('Captain Howler');
{
  const t = base(); card(t, 'Captain Howler, Sea Scourge', 'battlefield'); const a = bear(t, 0, 'A');
  const discard = [mk(t, 0, 'hand', SC('d1', 'Instant')), mk(t, 0, 'hand', SC('d2', 'Instant'))];
  
  for (const c of discard) emit(t, { type: 'discard', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: pid(t, 0), playerId: pid(t, 0) });
  flow(t, want(a.instanceId));
  check('two cards, one trigger: +4/+0', effectivePower(now(t, a), def(t, a), t.game) === 6, String(effectivePower(now(t, a), def(t, a), t.game)));
  let h = hand(t); emit(t, { type: 'combat-damage-player', sourceId: a.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 6 }); flow(t);
  check('that creature deals combat damage: draw', hand(t) === h + 1, `${h} ${hand(t)}`);
  const o = bear(t, 0, 'Other'); h = hand(t); emit(t, { type: 'combat-damage-player', sourceId: o.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), amount: 2 }); flow(t);
  check('another creature: nothing', hand(t) === h);
}

section('Faramir');
for (const attacks of [false, true]) {
  const t = base(); card(t, 'Faramir, Prince of Ithilien', 'battlefield'); const b = bear(t, 1, 'Theirs');
  emit(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) }); flow(t);
  t.game.turnNumber++; t.game.activePlayerId = pid(t, 1);
  if (attacks) emit(t, { type: 'attacks', sourceId: b.instanceId, controllerId: pid(t, 1), defenderId: pid(t, 0), targetId: null });
  const h = hand(t), n = t.P(0).deck.battlefield.length;
  check('one delayed trigger waits for their end step', (t.game.delayedTriggers || []).length === 1 && hand(t) === h);
  emit(t, { type: 'end-step', playerId: pid(t, 1), controllerId: pid(t, 1) }); flow(t);
  if (attacks) check('they attacked you: three Soldiers, no card', t.P(0).deck.battlefield.length === n + 3 && hand(t) === h, `${t.P(0).deck.battlefield.length - n} ${hand(t) - h}`);
  else check('they did not attack you: draw a card', t.P(0).deck.battlefield.length === n && hand(t) === h + 1, `${hand(t) - h}`);
}

section('Alania');
{
  const t = base(); card(t, 'Alania, Divergent Storm', 'battlefield');
  const spell = n => mk(t, 0, 'hand', SC(n, 'Instant', 'You gain 2 life.', { cost: '{1}', mv: 1 }));
  const life = () => t.P(0).life;
  const yes = d => d.kind === 'confirm' || d.kind === 'yes-no' ? true : d.options?.some(o => o.id === 'yes') ? 'yes' : undefined;
  let l = life(), h = hand(t, 1);
  cast(t, spell('First'), yes);
  check('first instant: opponent draws and the spell is copied', hand(t, 1) === h + 1 && life() === l + 4, `${hand(t, 1) - h} ${life() - l}`);
  l = life(); h = hand(t, 1);
  const log = [];
  cast(t, spell('Second'), yes, log);
  check('second instant: nothing', hand(t, 1) === h && life() === l + 2, `${hand(t, 1) - h} ${life() - l}`);
}

section('Howler ward: {2} and 2 life');
{
  const t = base(); const h = mk(t, 1, 'battlefield', SC('Warded', 'Creature — Shark', 'Ward—{2}, Pay 2 life.', { p: '5', t: '4' }));
  const shock = mk(t, 0, 'hand', SC('Zap', 'Instant', 'Tap target creature.', { cost: '{1}', mv: 1 }));
  const l = t.P(0).life;
  cast(t, shock, d => d.options?.some(o => o.id === h.instanceId) ? h.instanceId : d.options?.some(o => o.id === 'pay') ? 'pay' : undefined);
  check('both parts of the ward are paid', t.P(0).life === l - 2 && now(t, h).tapped, `${l - t.P(0).life}`);
}

section('Verity Circle: a real attack, and Death Kiss doubling power');
{
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false;
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  card(t, 'Verity Circle', 'battlefield'); card(t, 'Death Kiss', 'battlefield'); const b = bear(t, 1, 'Theirs');
  t.game.activePlayerId = pid(t, 1); t.game.phase = 'begin-combat';
  const h = hand(t);
  const r = t.ctl.dispatch({ type: 'attack', attacks: [{ instanceId: b.instanceId, defenderId: pid(t, 2) }] }, t.as(1));
  check('the attack is declared', r.ok, r.error);
  flow(t, d => d.kind === 'confirm' ? true : undefined);
  check('declared attacker: no draw', now(t, b).tapped && hand(t) === h, `${h} ${hand(t)}`);
  check('Death Kiss doubles its power', effectivePower(now(t, b), def(t, b), t.game) === 4, String(effectivePower(now(t, b), def(t, b), t.game)));
}

section('Filigree Vector: proliferate sacrifices another artifact');
{
  const t = base(); const v = card(t, 'Filigree Vector', 'battlefield'); const art = mk(t, 0, 'battlefield', SC('Relic', 'Artifact'));
  flow(t); v.enteredTurn = 0;
  const err = activate(t, v, 0, d => d.options?.some(o => o.id === art.instanceId) ? (d.kind === 'choose-many' ? [art.instanceId] : art.instanceId) : undefined);
  check('the artifact is sacrificed and Vector taps', !err && zone(t, art) === 'graveyard' && now(t, v).tapped && zone(t, v) === 'battlefield', `${err} ${zone(t, art)}`);
}

section('tapping for mana is becoming tapped (not "tapped for mana" triggers)');
{
  const t = base(0); card(t, 'Verity Circle', 'battlefield');
  const dork = mk(t, 0, 'battlefield', SC('Rock', 'Creature — Bear', '{T}: Add one mana of any color.', { p: '1', t: '1' }));
  const h = hand(t);
  cast(t, mk(t, 0, 'hand', SC('Nothing', 'Instant', 'You gain 1 life.', { cost: '{1}', mv: 1 })), d => d.kind === 'confirm' ? true : undefined);
  check('your own creature tapped for mana: Verity Circle stays quiet', now(t, dork).tapped && hand(t) === h, `${h} ${hand(t)}`);
}

done();
