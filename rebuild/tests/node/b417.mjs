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
import { defOf } from '../../src/game/helpers.js';

const CARDS = Object.fromEntries([{"name":"Boldwyr Intimidator","mana_cost":"{5}{R}{R}","type_line":"Creature — Giant Warrior","oracle_text":"Cowards can't block Warriors.\n{R}: Target creature becomes a Coward until end of turn.\n{2}{R}: Target creature becomes a Warrior until end of turn.","colors":["R"],"power":"5","toughness":"5","cmc":7,"keywords":[]},{"name":"Glorfindel, Dauntless Rescuer","mana_cost":"{2}{G}","type_line":"Legendary Creature — Elf Noble","oracle_text":"Whenever you scry, choose one and Glorfindel gets +1/+1 until end of turn.\n• Glorfindel must be blocked this turn if able.\n• Glorfindel can't be blocked by more than one creature each combat this turn.","colors":["G"],"power":"3","toughness":"2","cmc":3,"keywords":[]},{"name":"Moira Brown, Guide Author","mana_cost":"{1}{R}{W}","type_line":"Legendary Creature — Human Citizen","oracle_text":"When Moira Brown enters, create a colorless Book Equipment artifact token named Wasteland Survival Guide with \"Equipped creature gets +1/+1 for each quest counter among permanents you control\" and equip {1}.\nWhenever you attack, put a quest counter on target nonland permanent you control.","colors":["R","W"],"power":"2","toughness":"3","cmc":3,"keywords":[]},{"name":"Wail of the Forgotten","mana_cost":"{U}{B}","type_line":"Sorcery","oracle_text":"Descend 8 — Choose one. If there are eight or more permanent cards in your graveyard as you cast this spell, choose one or more instead.\n• Return target nonland permanent to its owner's hand.\n• Target opponent discards a card.\n• Look at the top three cards of your library. Put one of them into your hand and the rest into your graveyard.","colors":["B","U"],"cmc":2,"keywords":["Descend"]},{"name":"Chandra Ablaze","mana_cost":"{4}{R}{R}","type_line":"Legendary Planeswalker — Chandra","oracle_text":"+1: Discard a card. If a red card is discarded this way, Chandra deals 4 damage to any target.\n−2: Each player discards their hand, then draws three cards.\n−7: Cast any number of red instant and/or sorcery cards from your graveyard without paying their mana costs.","colors":["R"],"loyalty":"5","cmc":6,"keywords":[]},{"name":"Jace's Mindseeker","mana_cost":"{4}{U}{U}","type_line":"Creature — Fish Illusion","oracle_text":"Flying\nWhen this creature enters, target opponent mills five cards. You may cast an instant or sorcery spell from among them without paying its mana cost.","colors":["U"],"power":"4","toughness":"4","cmc":6,"keywords":["Flying","Mill"]},{"name":"Systems Override","mana_cost":"{2}{R}","type_line":"Sorcery","oracle_text":"Gain control of target artifact or creature until end of turn. Untap that permanent. It gains haste until end of turn. If it's a Spacecraft, put ten charge counters on it. If you do, remove ten charge counters from it at the beginning of the next end step.","colors":["R"],"cmc":3,"keywords":[]},{"name":"Triarch Stalker","mana_cost":"{3}{B}{B}","type_line":"Artifact Creature — Necron","oracle_text":"Targeting Relay — At the beginning of combat on your turn, choose an opponent.\nCreatures attacking the last chosen player have menace.","colors":["B"],"power":"4","toughness":"5","cmc":5,"keywords":["Targeting Relay"]},{"name":"Monument to Perfection","mana_cost":"{2}","type_line":"Artifact","oracle_text":"{3}, {T}: Search your library for a basic, Sphere, or Locus land card, reveal it, put it into your hand, then shuffle.\n{3}: This artifact becomes a 9/9 Phyrexian Construct artifact creature, loses all abilities, and gains indestructible and toxic 9. Activate only if there are nine or more lands with different names among the basic, Sphere, and Locus lands you control.","colors":[],"cmc":2,"keywords":[]}].map(x => [x.name, x]));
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
done();
