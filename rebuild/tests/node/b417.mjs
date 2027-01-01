// Phase 14 batch 105 (agent A): wordings in effects-b215A.js, played through the real stack.   node tests/node/b417.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { compileEffectText, applyEffects, definitionFor } from '../../src/engine/effects.js';
import { parseActivatedAbilities, validateBlock } from '../../src/engine/rules.js';
import { effectivePower, cardHasKeyword } from '../../src/engine/combat.js';
import { validateBlockAssignments, validateActivatedAbilityFull } from '../../src/engine/rules.js';
import { spellSupport } from '../../src/engine/abilities.js';
import { castModes } from '../../src/game/casting.js';
import { defOf } from '../../src/game/helpers.js';

const CARDS = Object.fromEntries([{"name":"Boldwyr Intimidator","mana_cost":"{5}{R}{R}","type_line":"Creature — Giant Warrior","oracle_text":"Cowards can't block Warriors.\n{R}: Target creature becomes a Coward until end of turn.\n{2}{R}: Target creature becomes a Warrior until end of turn.","colors":["R"],"power":"5","toughness":"5","cmc":7,"keywords":[]},{"name":"Glorfindel, Dauntless Rescuer","mana_cost":"{2}{G}","type_line":"Legendary Creature — Elf Noble","oracle_text":"Whenever you scry, choose one and Glorfindel gets +1/+1 until end of turn.\n• Glorfindel must be blocked this turn if able.\n• Glorfindel can't be blocked by more than one creature each combat this turn.","colors":["G"],"power":"3","toughness":"2","cmc":3,"keywords":[]},{"name":"Moira Brown, Guide Author","mana_cost":"{1}{R}{W}","type_line":"Legendary Creature — Human Citizen","oracle_text":"When Moira Brown enters, create a colorless Book Equipment artifact token named Wasteland Survival Guide with \"Equipped creature gets +1/+1 for each quest counter among permanents you control\" and equip {1}.\nWhenever you attack, put a quest counter on target nonland permanent you control.","colors":["R","W"],"power":"2","toughness":"3","cmc":3,"keywords":[]},{"name":"Wail of the Forgotten","mana_cost":"{U}{B}","type_line":"Sorcery","oracle_text":"Descend 8 — Choose one. If there are eight or more permanent cards in your graveyard as you cast this spell, choose one or more instead.\n• Return target nonland permanent to its owner's hand.\n• Target opponent discards a card.\n• Look at the top three cards of your library. Put one of them into your hand and the rest into your graveyard.","colors":["B","U"],"cmc":2,"keywords":["Descend"]},{"name":"Chandra Ablaze","mana_cost":"{4}{R}{R}","type_line":"Legendary Planeswalker — Chandra","oracle_text":"+1: Discard a card. If a red card is discarded this way, Chandra deals 4 damage to any target.\n−2: Each player discards their hand, then draws three cards.\n−7: Cast any number of red instant and/or sorcery cards from your graveyard without paying their mana costs.","colors":["R"],"loyalty":"5","cmc":6,"keywords":[]},{"name":"Jace's Mindseeker","mana_cost":"{4}{U}{U}","type_line":"Creature — Fish Illusion","oracle_text":"Flying\nWhen this creature enters, target opponent mills five cards. You may cast an instant or sorcery spell from among them without paying its mana cost.","colors":["U"],"power":"4","toughness":"4","cmc":6,"keywords":["Flying","Mill"]},{"name":"Systems Override","mana_cost":"{2}{R}","type_line":"Sorcery","oracle_text":"Gain control of target artifact or creature until end of turn. Untap that permanent. It gains haste until end of turn. If it's a Spacecraft, put ten charge counters on it. If you do, remove ten charge counters from it at the beginning of the next end step.","colors":["R"],"cmc":3,"keywords":[]},{"name":"Triarch Stalker","mana_cost":"{3}{B}{B}","type_line":"Artifact Creature — Necron","oracle_text":"Targeting Relay — At the beginning of combat on your turn, choose an opponent.\nCreatures attacking the last chosen player have menace.","colors":["B"],"power":"4","toughness":"5","cmc":5,"keywords":["Targeting Relay"]},{"name":"Monument to Perfection","mana_cost":"{2}","type_line":"Artifact","oracle_text":"{3}, {T}: Search your library for a basic, Sphere, or Locus land card, reveal it, put it into your hand, then shuffle.\n{3}: This artifact becomes a 9/9 Phyrexian Construct artifact creature, loses all abilities, and gains indestructible and toxic 9. Activate only if there are nine or more lands with different names among the basic, Sphere, and Locus lands you control.","colors":[],"cmc":2,"keywords":[]},{"name":"Fell Beast's Shriek","mana_cost":"{U}{R}","type_line":"Sorcery","oracle_text":"Each opponent chooses a creature they control. Tap and goad the chosen creatures. (Until your next turn, those creatures attack each combat if able and attack a player other than you if able.)\nSplice onto instant or sorcery {2}{U}{R} (As you cast an instant or sorcery spell, you may reveal this card from your hand and pay its splice cost. If you do, add this card's effects to that spell.)","colors":["R","U"],"cmc":2,"keywords":["Goad","Splice"]},{"name":"Manifold Insights","mana_cost":"{2}{U}","type_line":"Sorcery","oracle_text":"Reveal the top ten cards of your library. Starting with the next opponent in turn order, each opponent chooses a different nonland card from among them. Put the chosen cards into your hand and the rest on the bottom of your library in a random order.","colors":["U"],"cmc":3,"keywords":[]},{"name":"Fortune's Favor","mana_cost":"{3}{U}","type_line":"Instant","oracle_text":"Target opponent looks at the top four cards of your library and separates them into a face-down pile and a face-up pile. Put one pile into your hand and the other into your graveyard.","colors":["U"],"cmc":4,"keywords":[]},{"name":"Portent Tracker","mana_cost":"{1}{G}","type_line":"Creature — Satyr Scout","oracle_text":"{T}: Untap target land.\n{T}: Choose target battle. If an opponent protects it, remove a defense counter from it. Otherwise, put a defense counter on it. Activate only as a sorcery.","colors":["G"],"power":"1","toughness":"1","cmc":2,"keywords":[]},{"name":"Ghostly Keybearer","mana_cost":"{3}{U}","type_line":"Creature — Spirit","oracle_text":"Flying\nWhenever this creature deals combat damage to a player, unlock a locked door of up to one target Room you control.","colors":["U"],"power":"3","toughness":"3","cmc":4,"keywords":["Flying"]},{"name":"Confession Dial","mana_cost":"{3}","type_line":"Artifact","oracle_text":"When this artifact enters, surveil 3.\n{T}: Target legendary creature card in your graveyard gains escape until end of turn. The escape cost is equal to its mana cost plus exile three other cards from your graveyard. (You may cast it from your graveyard for its escape cost this turn.)","colors":[],"cmc":3,"keywords":["Surveil"]},{"name":"Land Grant","mana_cost":"{1}{G}","type_line":"Sorcery","oracle_text":"If you have no land cards in hand, you may reveal your hand rather than pay this spell's mana cost.\nSearch your library for a Forest card, reveal that card, put it into your hand, then shuffle.","colors":["G"],"cmc":2,"keywords":[]},{"name":"Martyr of Sands","mana_cost":"{W}","type_line":"Creature — Human Cleric","oracle_text":"{1}, Reveal X white cards from your hand, Sacrifice this creature: You gain three times X life.","colors":["W"],"power":"1","toughness":"1","cmc":1,"keywords":[]},{"name":"Three Bowls of Porridge","mana_cost":"{2}","type_line":"Artifact — Food","oracle_text":"{2}, {T}: Choose one that hasn't been chosen —\n• This artifact deals 2 damage to target creature.\n• Tap target creature.\n• Sacrifice this artifact. You gain 3 life.","colors":[],"cmc":2,"keywords":[]},{"name":"Bottomless Pool // Locker Room","mana_cost":"{U} // {4}{U}","type_line":"Enchantment — Room // Enchantment — Room","colors":["U"],"cmc":6,"keywords":[],"card_faces":[{"object":"card_face","name":"Bottomless Pool","mana_cost":"{U}","type_line":"Enchantment — Room","oracle_text":"When you unlock this door, return up to one target creature to its owner's hand.\n(You may cast either half. That door unlocks on the battlefield. As a sorcery, you may pay the mana cost of a locked door to unlock it.)","artist":"Diana Franco","artist_id":"6b04ff0c-cd6d-42c1-83d3-3ff150fecdc3","illustration_id":"ac2c58ef-a320-46b3-a3ff-a00b66c9ce52"},{"object":"card_face","name":"Locker Room","mana_cost":"{4}{U}","type_line":"Enchantment — Room","oracle_text":"Whenever one or more creatures you control deal combat damage to a player, draw a card.\n(You may cast either half. That door unlocks on the battlefield. As a sorcery, you may pay the mana cost of a locked door to unlock it.)","artist":"Diana Franco","artist_id":"6b04ff0c-cd6d-42c1-83d3-3ff150fecdc3"}],"layout":"split"}].map(x => [x.name, x]));
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b417-def-${++uid}`;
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
      if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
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

const counters = (t, c, k) => Number(now(t, c)?.counters?.[k] || 0);
const ev = (t, e) => { queueTriggers(t.game, e); };
const settle = (t, pick, log) => flow(t, pick, log);
const toEndStep = (t, pick, log = []) => { ev(t, { type: 'end-step', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); flow(t, pick, log); };
const deck = (t, i, name) => mk(t, i, 'library', SC(name, 'Creature — Bear', '', { p: '1', t: '1' }));

const bf = (t, n, i = 0) => mk(t, i, 'battlefield', CARDS[n]);
const gy = (t, i, name, type = 'Creature — Bear') => mk(t, i, 'graveyard', SC(name, type, '', { p: '2', t: '2', mv: 2, cost: '{2}' }));
const named = (t, i, n) => t.P(i).deck.battlefield.filter(c => def(t, c).name === n);
const red = (n, type = 'Instant') => SC(n, type, `${n} deals 3 damage to target player or planeswalker.`, { colors: ['R'], cost: '{R}', mv: 1 });
const foe = t => t.P(1).playerId;
const answerSeat = seat => d => (d.options?.some(o => o.id === pid(t0, seat)) ? pid(t0, seat) : undefined);
let t0 = null;

section('audit: the cards are read');
for (const n of Object.keys(CARDS)) {
  const d = scryfallToDefinition({ color_identity: [], ...CARDS[n] });
  const a = analyzeDefinitionSupport(d);
  const gaps = (a.unsupported || []).filter(u => !(/\b(?:Instant|Sorcery)\b/.test(d.typeLine) && /^Static: /.test(u)));
  check(`${n} is automatic`, !gaps.length && (!/Sorcery|Instant/.test(d.typeLine) || spellSupport(d).supported), JSON.stringify(gaps));
}
section('near misses stay by hand');
for (const [text, name] of [
  ['Target creature becomes a Coward until end of turn.', 'Test Card'],
  ['Cast any number of red instant and/or sorcery cards from your graveyard without paying their mana costs.', 'Test Card'],
  ['choose an opponent.', 'Test Card'],
  ['This artifact becomes a 9/9 Phyrexian Construct artifact creature, loses all abilities, and gains indestructible and toxic 9.', 'Test Card'],
]) check(`by hand for another card: ${text.slice(0, 40)}`, !compileEffectText(text, { sourceName: name }).supported);

section('Boldwyr Intimidator');
{
  const t = base(); const b = bf(t, 'Boldwyr Intimidator');
  const attacker = bear(t, 0, 'Fighter', 2, 2, { type: 'Creature — Human Warrior' });
  const blocker = bear(t, 1, 'Grunt', 2, 2, { type: 'Creature — Goblin Soldier' });
  const plain = () => validateBlock({ blocker, definition: definitionFor(t.game, blocker), attackerDefinition: definitionFor(t.game, attacker), attacker, game: t.game });
  check('a Soldier can block a Warrior', plain().legal, JSON.stringify(plain().reasons));
  check('activate: Coward', !activate(t, b, 0, want(blocker.instanceId)));
  check('it is now a Coward, no longer a Goblin', /— Coward/.test(definitionFor(t.game, now(t, blocker)).typeLine) && !/Goblin/.test(definitionFor(t.game, now(t, blocker)).typeLine), definitionFor(t.game, now(t, blocker)).typeLine);
  check("a Coward can't block a Warrior", !plain().legal);
  const own = validateBlock({ blocker: now(t, b), definition: definitionFor(t.game, b), attackerDefinition: definitionFor(t.game, attacker), attacker, game: t.game });
  check('the Intimidator itself can still block', own.legal, JSON.stringify(own.reasons));
  const other = bear(t, 0, 'Wizard', 2, 2, { type: 'Creature — Human Wizard' });
  check('a Coward can block a non-Warrior', validateBlock({ blocker, definition: definitionFor(t.game, blocker), attackerDefinition: definitionFor(t.game, other), attacker: other, game: t.game }).legal);
  check('activate: Warrior', !activate(t, b, 1, want(other.instanceId)));
  check('now a Warrior, so the Coward cannot block it', /— Warrior/.test(definitionFor(t.game, now(t, other)).typeLine) && !validateBlock({ blocker, definition: definitionFor(t.game, blocker), attackerDefinition: definitionFor(t.game, other), attacker: other, game: t.game }).legal);
}

section('Glorfindel');
for (const first of [true, false]) {
  const t = base(); const g = bf(t, 'Glorfindel, Dauntless Rescuer');
  ev(t, { type: 'scry', playerId: pid(t, 0), controllerId: pid(t, 0), amount: 1 });
  const log = flow(t, d => (d.options ? d.options[first ? 0 : 1]?.id : first));
  const c = now(t, g), fx = (c.temporaryEffects || []).map(e => e.kind);
  check(`mode ${first ? 1 : 2}: +1/+1`, effectivePower(c, def(t, c), t.game) === Number(CARDS['Glorfindel, Dauntless Rescuer'].power) + 1, `${effectivePower(c, def(t, c), t.game)} ${JSON.stringify(log.map(d => [d.kind, d.options]))}`);
  check(`mode ${first ? 1 : 2}: only that mode`, fx.includes('must-be-blocked') === first && fx.includes('one-blocker-b215A') === !first, JSON.stringify(fx));
  if (!first) {
    const a = bear(t, 1, 'B1'), b = bear(t, 1, 'B2');
    t.game.combatState = { attackers: [{ instanceId: g.instanceId, defenderId: pid(t, 1) }], blocks: {} };
    const r = validateBlockAssignments({ game: t.game, defender: t.P(1), assignments: [{ blockerId: a.instanceId, attackerId: g.instanceId }, { blockerId: b.instanceId, attackerId: g.instanceId }] });
    check('two blockers are refused', !r.legal && r.reasons.some(x => /more than one/.test(x)), JSON.stringify(r.reasons));
  }
}

section('Moira Brown');
{
  const t = base(); const m = card(t, 'Moira Brown, Guide Author');
  const host = bear(t, 0, 'Host', 2, 2);
  cast(t, m);
  const book = named(t, 0, 'Wasteland Survival Guide')[0];
  check('the Book token is made', !!book && /Equipment/.test(def(t, book).typeLine) && /Equip \{1\}/.test(def(t, book).oracleText), book && def(t, book).oracleText);
  check('equip it', !activate(t, book, 0, want(host.instanceId)));
  const pw = () => effectivePower(now(t, host), def(t, host), t.game);
  check('no quest counters: +0/+0', pw() === 2, String(pw()));
  now(t, host).counters = { quest: 2 }; now(t, book).counters = { quest: 1 };
  t.edit({ kind: 'life', playerId: pid(t, 0), delta: 0 });
  check('three quest counters among permanents: +3/+3', pw() === 5, String(pw()));
  const theirs = bear(t, 1, 'Theirs'); theirs.counters = { quest: 4 };
  check("an opponent's quest counters do not count", pw() === 5, String(pw()));
}

section('Wail of the Forgotten');
for (const full of [false, true]) {
  const t = base(); const w = card(t, 'Wail of the Forgotten');
  for (let i = 0; i < (full ? 8 : 7); i++) gy(t, 0, `G${i}`);
  gy(t, 0, 'Spell', 'Instant');
  const victim = bear(t, 1, 'Victim');
  let max = null;
  cast(t, w, d => { if (/mode|Choose/i.test(d.prompt || '') && d.options?.some(o => /nonland permanent/i.test(o.label || ''))) { max = d.max || 1; return d.kind === 'choose-many' ? [d.options[0].id] : d.options[0].id; } return want(victim.instanceId)(d); });
  check(full ? 'eight permanent cards: any number of modes' : 'seven permanent cards (and an instant): one mode', max === (full ? 3 : 1), String(max));
  check('the chosen mode happened', zone(t, victim) === 'hand', String(zone(t, victim)));
}

section('Chandra Ablaze −7');
{
  const t = base(); const ch = bf(t, 'Chandra Ablaze'); now(t, ch).counters = { loyalty: 8 };
  const a = mk(t, 0, 'graveyard', red('Zap')), b = mk(t, 0, 'graveyard', red('Fire', 'Sorcery'));
  const blue = mk(t, 0, 'graveyard', SC('Think', 'Instant', 'Draw a card.', { colors: ['U'], cost: '{U}' }));
  const life = t.P(1).life; let offered = null;
  const err = activate(t, ch, 2, d => { if (d.kind === 'choose-many') { offered = d.options.map(o => o.id); return [a.instanceId]; } return want(pid(t, 1))(d); });
  check('activates', !err, err);
  check('only the red instant and sorcery are offered', offered && offered.length === 2 && !offered.includes(blue.instanceId), JSON.stringify(offered));
  check('the chosen one was cast for free; the other stays', t.P(1).life === life - 3 && zone(t, a) === 'graveyard' && zone(t, b) === 'graveyard', `${life} -> ${t.P(1).life}`);
}

section("Jace's Mindseeker");
for (const take of [true, false]) {
  const t = base(); const j = card(t, "Jace's Mindseeker");
  for (let i = 0; i < 4; i++) deck(t, 1, `Filler${i}`);
  const zap = mk(t, 1, 'library', red('Zap'));
  const life = t.P(1).life, n = t.P(1).deck.remainingLibrary.length;
  cast(t, j, d => { if (d.options?.some(o => o.id === zap.instanceId)) return take ? zap.instanceId : null; return want(pid(t, 1))(d); });
  check('five cards milled', t.P(1).deck.remainingLibrary.length === n - 5, `${n} -> ${t.P(1).deck.remainingLibrary.length}`);
  check(take ? 'the milled instant is cast: 3 damage, then back to its owner\u2019s graveyard' : 'declined: it stays in the graveyard', t.P(1).life === life - (take ? 3 : 0) && where(t, zap).zone === 'graveyard' && where(t, zap).i === 1, `${t.P(1).life} ${JSON.stringify([where(t, zap).zone, where(t, zap).i])}`);
}

section('Systems Override');
for (const craft of [true, false]) {
  const t = base(); const s = card(t, 'Systems Override');
  const v = bear(t, 1, 'Target', 2, 2, { type: craft ? 'Artifact — Spacecraft' : 'Artifact Creature — Golem' });
  cast(t, s, want(v.instanceId));
  check('we control it until end of turn', (now(t, v).controllerId) === pid(t, 0));
  check(craft ? 'the Spacecraft gets ten charge counters' : 'not a Spacecraft: no counters', counters(t, v, 'charge') === (craft ? 10 : 0), String(counters(t, v, 'charge')));
  now(t, v).counters = { ...(now(t, v).counters || {}), ...(craft ? { charge: 12 } : {}) };
  toEndStep(t);
  check(craft ? 'at the next end step ten are removed' : 'nothing happens', counters(t, v, 'charge') === (craft ? 2 : 0), String(counters(t, v, 'charge')));
}

section('Triarch Stalker');
{
  const t = base(); bf(t, 'Triarch Stalker'); const a = bear(t, 0, 'Raider'); const blk = bear(t, 1, 'Wall');
  const assign = () => validateBlockAssignments({ game: t.game, defender: t.P(1), assignments: [{ blockerId: blk.instanceId, attackerId: a.instanceId }] });
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, defenderId: pid(t, 1) }], blocks: {} };
  check('no opponent chosen yet: one blocker is fine', assign().legal, JSON.stringify(assign().reasons));
  ev(t, { type: 'begin-combat', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); flow(t);
  check('attacking the chosen player: menace', !assign().legal, JSON.stringify(assign().reasons));
  t.game.combatState.attackers[0].targetId = 'some-planeswalker';
  check('attacking their planeswalker: no menace', assign().legal, JSON.stringify(assign().reasons));
}

section('Monument to Perfection');
{
  const t = base(0); const m = bf(t, 'Monument to Perfection');
  const add = (n, type) => mk(t, 0, 'battlefield', SC(n, type, '{T}: Add {C}.'));
  for (const n of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) add(n, `Basic Land — ${n}`);
  add('Island', 'Basic Land — Island');
  add('Cloudpost', 'Land — Locus'); add('Glimmerpost', 'Land — Locus'); add('The Dross Pits', 'Land — Sphere');
  add('Reliquary', 'Land');
  const err = activate(t, m, 1);
  check('eight different names: refused', /nine or more/.test(err), err);
  add('The Hunter Maze', 'Land — Sphere');
  check('nine: activates', !activate(t, m, 1));
  const c = now(t, m), d = definitionFor(t.game, c);
  check('a 9/9 Phyrexian Construct artifact creature', /Artifact Creature — Phyrexian Construct/.test(d.typeLine) && effectivePower(c, d, t.game) === 9, d.typeLine);
  check('indestructible, its abilities gone, toxic 9', cardHasKeyword(c, d, 'Indestructible', t.game) && !d.oracleText && (c.temporaryEffects || []).some(e => e.kind === 'b197A-toxic' && e.amount === 9), JSON.stringify([d.oracleText, c.temporaryEffects]));
}

section('Splice onto instant or sorcery');
{
  const t = base(); const bolt = mk(t, 0, 'hand', SC('Zap', 'Instant', 'Zap deals 3 damage to target player or planeswalker.', { colors: ['R'], cost: '{R}' }));
  const s = card(t, "Fell Beast's Shriek"); const v = bear(t, 1, 'One'); const life = t.P(1).life; let offered = false;
  cast(t, bolt, d => { if (d.kind === 'choose-many' && d.options.some(o => o.id === s.instanceId)) { offered = true; return [s.instanceId]; } return want(pid(t, 1))(d); });
  check('offered while casting an instant', offered);
  check('both effects happen and the card stays in hand', t.P(1).life === life - 3 && now(t, v).tapped && zone(t, s) === 'hand', `${t.P(1).life} ${now(t, v).tapped} ${zone(t, s)}`);
}

section("Fell Beast's Shriek");
{
  const t = base(); const s = card(t, "Fell Beast's Shriek");
  const a = bear(t, 1, 'One'), b = bear(t, 1, 'Two'), mine = bear(t, 0, 'Mine'); let asked = null;
  cast(t, s, d => { if (d.options?.some(o => o.id === b.instanceId)) { asked = d; return b.instanceId; } return undefined; });
  check('the opponent chooses', asked && asked.playerId === pid(t, 1) && !asked.options.some(o => o.id === mine.instanceId), asked && asked.playerId);
  const goaded = c => (now(t, c).temporaryEffects || []).some(e => e.kind === 'goad');
  check('only the chosen creature is tapped and goaded', now(t, b).tapped && goaded(b) && !now(t, a).tapped && !goaded(a) && !now(t, mine).tapped, JSON.stringify(now(t, b).temporaryEffects));
}

section('Manifold Insights');
{
  const t = base(); const s = card(t, 'Manifold Insights');
  for (let i = 0; i < 5; i++) deck(t, 0, `Deep${i}`);
  const top10 = [];
  for (let i = 0; i < 9; i++) top10.push(deck(t, 0, `Top${i}`));
  const forest = mk(t, 0, 'library', SC('Woods', 'Basic Land — Forest'));
  const n = t.P(0).deck.remainingLibrary.length; let offered = null;
  cast(t, s, d => { if (d.options?.some(o => o.id === top10[3].instanceId)) { offered = d; return top10[3].instanceId; } return undefined; });
  check('the opponent picks, lands not offered', offered && offered.playerId === pid(t, 1) && !offered.options.some(o => o.id === forest.instanceId) && offered.options.length === 9, offered && String(offered.options.length));
  check('that card to hand, the other nine to the bottom', zone(t, top10[3]) === 'hand' && t.P(0).deck.remainingLibrary.length === n - 1 && t.P(0).deck.remainingLibrary.slice(-9).some(c => c.instanceId === forest.instanceId), `${zone(t, top10[3])} ${n} ${t.P(0).deck.remainingLibrary.length}`);
}

section("Fortune's Favor");
for (const take of ['down', 'up']) {
  const t = base(); const s = card(t, "Fortune's Favor");
  const cs = [0, 1, 2, 3].map(i => deck(t, 0, `C${i}`)); let split = null, choose = null;
  cast(t, s, d => { if (d.kind === 'choose-many') { split = d; return [cs[0].instanceId]; } if (d.options?.some(o => o.id === 'down')) { choose = d; return take; } return want(pid(t, 1))(d); });
  check('the opponent splits, the caster picks', split?.playerId === pid(t, 1) && choose?.playerId === pid(t, 0), `${split?.playerId} ${choose?.playerId}`);
  check('the face-down pile is not named', choose && !/C0/.test(JSON.stringify(choose.options)), JSON.stringify(choose?.options));
  const hand = cs.filter(c => zone(t, c) === 'hand').length, gone = cs.filter(c => zone(t, c) === 'graveyard').length;
  check(`take ${take}: ${take === 'down' ? '1 to hand, 3 to graveyard' : '3 to hand, 1 to graveyard'}`, hand === (take === 'down' ? 1 : 3) && gone === (take === 'down' ? 3 : 1), `${hand} ${gone}`);
}

section('Portent Tracker');
for (const mine of [true, false]) {
  const t = base(); const p = bf(t, 'Portent Tracker');
  const battle = mk(t, mine ? 0 : 1, 'battlefield', SC('Invasion', 'Battle — Siege'));
  const b = now(t, battle); b.counters = { defense: 3 }; b.protectorId = mine ? pid(t, 1) : pid(t, 0);
  check('activates', !activate(t, p, 1, want(battle.instanceId)));
  check(mine ? 'an opponent protects my Siege: one counter off' : 'I protect theirs: one counter on', counters(t, battle, 'defense') === (mine ? 2 : 4), String(counters(t, battle, 'defense')));
}

section('Ghostly Keybearer');
{
  const t = base(); const k = bf(t, 'Ghostly Keybearer');
  const room = mk(t, 0, 'battlefield', CARDS['Bottomless Pool // Locker Room']);
  now(t, room).activeFaceIndex = 0;
  ev(t, { type: 'combat-damage-player', sourceId: k.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), damagedPlayerId: pid(t, 1), amount: 2 });
  let opts = null;
  flow(t, d => { if (d.options?.some(o => o.id === `${room.instanceId}|1`)) { opts = d.options; return `${room.instanceId}|1`; } return undefined; });
  check('only the locked door is offered', opts && opts.length === 1, JSON.stringify(opts));
  check('it is unlocked', (now(t, room).unlockedFaces || []).includes(1) && now(t, room).unlockedFaces.length === 2, JSON.stringify(now(t, room).unlockedFaces));
}

section('Confession Dial');
{
  const t = base(); const dial = mk(t, 0, 'battlefield', { ...CARDS['Confession Dial'], oracle_text: CARDS['Confession Dial'].oracle_text.split('\n')[1] });
  const leg = mk(t, 0, 'graveyard', SC('Old Hero', 'Legendary Creature — Human', '', { cost: '{1}{G}', p: '2', t: '2', colors: ['G'] }));
  const rest = [0, 1, 2].map(i => gy(t, 0, `Junk${i}`));
  const modes = () => castModes(t.game, t.P(0), now(t, leg), def(t, leg)).map(m => m.id);
  check('no escape before', !modes().includes('escape'), JSON.stringify(modes()));
  const err = activate(t, dial, 0, want(leg.instanceId)); check('activates', !err, err);
  check('escape offered', modes().includes('escape'), JSON.stringify(modes()));
  const r = t.ctl.dispatch({ type: 'play', instanceId: leg.instanceId }, t.as(0));
  check('cast from the graveyard', r.ok, r.error);
  flow(t, want(...rest.map(c => c.instanceId)));
  check('it resolves onto the battlefield and three cards are exiled', zone(t, leg) === 'battlefield' && rest.every(c => zone(t, c) === 'exile'), `${zone(t, leg)} ${rest.map(c => zone(t, c))}`);
}

section('Land Grant');
{
  const t = base(); const g = card(t, 'Land Grant');
  const free = () => castModes(t.game, t.P(0), now(t, g), def(t, g)).some(m => m.id === 'alt-cost');
  check('no land in hand: may reveal the hand instead', free());
  const forest = mk(t, 0, 'library', SC('Woods', 'Basic Land — Forest'));
  mk(t, 0, 'hand', SC('Spare', 'Basic Land — Island'));
  check('a land in hand: not offered', !free());
  cast(t, g, want(forest.instanceId));
  check('finds the Forest', zone(t, forest) === 'hand', String(zone(t, forest)));
}

section('Martyr of Sands');
{
  const t = base(); const m = bf(t, 'Martyr of Sands');
  for (let i = 0; i < 3; i++) mk(t, 0, 'hand', SC(`W${i}`, 'Instant', '', { colors: ['W'], cost: '{W}' }));
  mk(t, 0, 'hand', SC('Blue', 'Instant', '', { colors: ['U'], cost: '{U}' }));
  const life = t.P(0).life; let most = null;
  check('activates', !activate(t, m, 0, d => { if (d.kind === 'number') { most = d.max; return 2; } return undefined; }));
  check('X is at most the white cards in hand', most === 3, String(most));
  check('gains three times X; sacrificed', t.P(0).life === life + 6 && zone(t, m) === 'graveyard', `${life} -> ${t.P(0).life}`);
}

section('Three Bowls of Porridge');
{
  const t = base(); const b = bf(t, 'Three Bowls of Porridge'); const v = bear(t, 1, 'V', 3, 3);
  const seen = [];
  const pickMode = i => d => { if (d.kind === 'choose-many' && d.options.some(o => /Tap target|deals 2|Sacrifice this/.test(o.label))) { seen.push(d.options.map(o => o.id)); return [i]; } return want(v.instanceId)(d); };
  check('mode: 2 damage', !activate(t, b, 0, pickMode(0)));
  check('damage dealt', Number(now(t, v).damageMarked || 0) === 2, String(now(t, v).damageMarked));
  now(t, b).tapped = false;
  check('mode: tap', !activate(t, b, 0, pickMode(1)));
  check('the first mode was not offered again', seen[1].join() === '1,2' && now(t, v).tapped, JSON.stringify(seen));
  now(t, b).tapped = false;
  const life = t.P(0).life;
  check('mode: sacrifice', !activate(t, b, 0, pickMode(2)));
  check('only the third was left', seen[2].join() === '2' && t.P(0).life === life + 3 && zone(t, b) === 'graveyard', JSON.stringify(seen));
}
done();
