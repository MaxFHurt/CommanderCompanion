// Phase 14 batch 100 (agent A): wordings in effects-b210A.js, played through the real stack (casts, activations,
// triggers and the choices made as they resolve).   node tests/node/b403.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { preventDamage, moveCard } from '../../src/engine/effects.js';
import { validateAttack, parseActivatedAbilities } from '../../src/engine/rules.js';
import { defOf } from '../../src/game/helpers.js';

const CARDS = {
 "Sworn Defender": {
  "name": "Sworn Defender",
  "mana_cost": "{2}{W}{W}",
  "type_line": "Creature — Human Knight",
  "oracle_text": "{1}: This creature's power becomes the toughness of target creature blocking or being blocked by this creature minus 1 until end of turn, and its toughness becomes 1 plus the power of that creature until end of turn.",
  "colors": [
   "W"
  ],
  "keywords": [],
  "cmc": 4,
  "layout": "normal",
  "power": "1",
  "toughness": "3"
 },
 "Veiled Sentry": {
  "name": "Veiled Sentry",
  "mana_cost": "{U}",
  "type_line": "Enchantment",
  "oracle_text": "When an opponent casts a spell, if this permanent is an enchantment, it becomes an Illusion creature with power and toughness each equal to that spell's mana value.",
  "colors": [
   "U"
  ],
  "keywords": [],
  "cmc": 1,
  "layout": "normal"
 },
 "Ydwen Efreet": {
  "name": "Ydwen Efreet",
  "mana_cost": "{R}{R}{R}",
  "type_line": "Creature — Efreet",
  "oracle_text": "Whenever this creature blocks, flip a coin. If you lose the flip, remove this creature from combat and it can't block this turn. Creatures it was blocking that had become blocked by only this creature this combat become unblocked.",
  "colors": [
   "R"
  ],
  "keywords": [],
  "cmc": 3,
  "layout": "normal",
  "power": "3",
  "toughness": "6"
 },
 "Splintering Wind": {
  "name": "Splintering Wind",
  "mana_cost": "{2}{G}{G}",
  "type_line": "Enchantment",
  "oracle_text": "{2}{G}: This enchantment deals 1 damage to target creature. Create a 1/1 green Splinter creature token. It has flying and \"Cumulative upkeep {G}.\" When it leaves the battlefield, it deals 1 damage to you and each creature you control. (At the beginning of its controller's upkeep, that player puts an age counter on it, then sacrifices it unless they pay its upkeep cost for each age counter on it.)",
  "colors": [
   "G"
  ],
  "keywords": [],
  "cmc": 4,
  "layout": "normal"
 },
 "Retribution": {
  "name": "Retribution",
  "mana_cost": "{2}{R}{R}",
  "type_line": "Sorcery",
  "oracle_text": "Choose two target creatures controlled by the same opponent. That player chooses and sacrifices one of those creatures. Put a -1/-1 counter on the other.",
  "colors": [
   "R"
  ],
  "keywords": [],
  "cmc": 4,
  "layout": "normal"
 },
 "Purgatory": {
  "name": "Purgatory",
  "mana_cost": "{2}{W}{B}",
  "type_line": "Enchantment",
  "oracle_text": "Whenever a nontoken creature is put into your graveyard from the battlefield, exile that card.\nAt the beginning of your upkeep, you may pay {4} and 2 life. If you do, return a card exiled with this enchantment to the battlefield.",
  "colors": [
   "B",
   "W"
  ],
  "keywords": [],
  "cmc": 4,
  "layout": "normal"
 },
 "Delif's Cube": {
  "name": "Delif's Cube",
  "mana_cost": "{1}",
  "type_line": "Artifact",
  "oracle_text": "{2}, {T}: This turn, when target creature you control attacks and isn't blocked, it assigns no combat damage this turn and you put a cube counter on this artifact.\n{2}, Remove a cube counter from this artifact: Regenerate target creature.",
  "colors": [],
  "keywords": [
   "Regenerate"
  ],
  "cmc": 1,
  "layout": "normal"
 },
 "Clockwork Avian": {
  "name": "Clockwork Avian",
  "mana_cost": "{5}",
  "type_line": "Artifact Creature — Bird",
  "oracle_text": "Flying\nThis creature enters with four +1/+0 counters on it.\nAt end of combat, if this creature attacked or blocked this combat, remove a +1/+0 counter from it.\n{X}, {T}: Put up to X +1/+0 counters on this creature. This ability can't cause the total number of +1/+0 counters on this creature to be greater than four. Activate only during your upkeep.",
  "colors": [],
  "keywords": [
   "Flying"
  ],
  "cmc": 5,
  "layout": "normal",
  "power": "0",
  "toughness": "4"
 },
 "Voodoo Doll": {
  "name": "Voodoo Doll",
  "mana_cost": "{6}",
  "type_line": "Artifact",
  "oracle_text": "At the beginning of your upkeep, put a pin counter on this artifact.\nAt the beginning of your end step, if this artifact is untapped, destroy this artifact and it deals damage to you equal to the number of pin counters on it.\n{X}{X}, {T}: This artifact deals damage equal to the number of pin counters on it to any target. X is the number of pin counters on this artifact.",
  "colors": [],
  "keywords": [],
  "cmc": 6,
  "layout": "normal"
 },
 "Kill-Suit Cultist": {
  "name": "Kill-Suit Cultist",
  "mana_cost": "{R}",
  "type_line": "Creature — Goblin Berserker",
  "oracle_text": "This creature attacks each combat if able.\n{B}, Sacrifice this creature: The next time damage would be dealt to target creature this turn, destroy that creature instead.",
  "colors": [
   "R"
  ],
  "keywords": [],
  "cmc": 1,
  "layout": "normal",
  "power": "1",
  "toughness": "1"
 },
 "Psychic Theft": {
  "name": "Psychic Theft",
  "mana_cost": "{1}{U}",
  "type_line": "Sorcery",
  "oracle_text": "Target player reveals their hand. You choose an instant or sorcery card from it and exile that card. You may cast that card for as long as it remains exiled. At the beginning of the next end step, if you haven't cast the card, return it to its owner's hand.",
  "colors": [
   "U"
  ],
  "keywords": [],
  "cmc": 2,
  "layout": "normal"
 },
 "Barrin's Spite": {
  "name": "Barrin's Spite",
  "mana_cost": "{2}{U}{B}",
  "type_line": "Sorcery",
  "oracle_text": "Choose two target creatures controlled by the same player. Their controller chooses and sacrifices one of them. Return the other to its owner's hand.",
  "colors": [
   "B",
   "U"
  ],
  "keywords": [],
  "cmc": 4,
  "layout": "normal"
 },
 "Scarwood Bandits": {
  "name": "Scarwood Bandits",
  "mana_cost": "{2}{G}{G}",
  "type_line": "Creature — Human Rogue",
  "oracle_text": "Forestwalk (This creature can't be blocked as long as defending player controls a Forest.)\n{2}{G}, {T}: Unless an opponent pays {2}, gain control of target artifact for as long as this creature remains on the battlefield.",
  "colors": [
   "G"
  ],
  "keywords": [
   "Landwalk",
   "Forestwalk"
  ],
  "cmc": 4,
  "layout": "normal",
  "power": "2",
  "toughness": "2"
 },
 "Benalish Missionary": {
  "name": "Benalish Missionary",
  "mana_cost": "{W}",
  "type_line": "Creature — Human Cleric",
  "oracle_text": "{1}{W}, {T}: Prevent all combat damage that would be dealt by target blocked creature this turn.",
  "colors": [
   "W"
  ],
  "keywords": [],
  "cmc": 1,
  "layout": "normal",
  "power": "1",
  "toughness": "1"
 },
 "Song of Blood": {
  "name": "Song of Blood",
  "mana_cost": "{1}{R}",
  "type_line": "Sorcery",
  "oracle_text": "Mill four cards. Whenever a creature attacks this turn, it gets +1/+0 until end of turn for each creature card put into your graveyard this way.",
  "colors": [
   "R"
  ],
  "keywords": [
   "Mill"
  ],
  "cmc": 2,
  "layout": "normal"
 },
 "Vigorous Charge": {
  "name": "Vigorous Charge",
  "mana_cost": "{G}",
  "type_line": "Instant",
  "oracle_text": "Kicker {W} (You may pay an additional {W} as you cast this spell.)\nTarget creature gains trample until end of turn. Whenever that creature deals combat damage this turn, if this spell was kicked, you gain life equal to that damage.",
  "colors": [
   "G"
  ],
  "keywords": [
   "Kicker"
  ],
  "cmc": 1,
  "layout": "normal"
 },
 "Tourach's Chant": {
  "name": "Tourach's Chant",
  "mana_cost": "{1}{B}{B}",
  "type_line": "Enchantment",
  "oracle_text": "At the beginning of your upkeep, sacrifice this enchantment unless you pay {B}.\nWhenever a player puts a Forest onto the battlefield, this enchantment deals 3 damage to that player unless they put a -1/-1 counter on a creature they control.",
  "colors": [
   "B"
  ],
  "keywords": [],
  "cmc": 3,
  "layout": "normal"
 },
 "Vicious Betrayal": {
  "name": "Vicious Betrayal",
  "mana_cost": "{3}{B}{B}",
  "type_line": "Sorcery",
  "oracle_text": "As an additional cost to cast this spell, sacrifice any number of creatures.\nTarget creature gets +2/+2 until end of turn for each creature sacrificed this way.",
  "colors": [
   "B"
  ],
  "keywords": [],
  "cmc": 5,
  "layout": "normal"
 },
 "Tidal Flats": {
  "name": "Tidal Flats",
  "mana_cost": "{U}",
  "type_line": "Enchantment",
  "oracle_text": "{U}{U}: For each attacking creature without flying, its controller may pay {1}. If that player doesn't, creatures you control blocking that creature gain first strike until end of turn.",
  "colors": [
   "U"
  ],
  "keywords": [],
  "cmc": 1,
  "layout": "normal"
 },
 "Clockwork Beast": {
  "name": "Clockwork Beast",
  "mana_cost": "{6}",
  "type_line": "Artifact Creature — Beast",
  "oracle_text": "This creature enters with seven +1/+0 counters on it.\nAt end of combat, if this creature attacked or blocked this combat, remove a +1/+0 counter from it.\n{X}, {T}: Put up to X +1/+0 counters on this creature. This ability can't cause the total number of +1/+0 counters on this creature to be greater than seven. Activate only during your upkeep.",
  "colors": [],
  "keywords": [],
  "cmc": 6,
  "layout": "normal",
  "power": "0",
  "toughness": "4"
 },
 "Flaming Gambit": {
  "name": "Flaming Gambit",
  "mana_cost": "{X}{R}",
  "type_line": "Instant",
  "oracle_text": "Flaming Gambit deals X damage to target player or planeswalker. That player or that planeswalker's controller may choose a creature they control and have Flaming Gambit deal that damage to it instead.\nFlashback {X}{R}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)",
  "colors": [
   "R"
  ],
  "keywords": [
   "Flashback"
  ],
  "cmc": 1,
  "layout": "normal"
 },
 "Thelon's Chant": {
  "name": "Thelon's Chant",
  "mana_cost": "{1}{G}{G}",
  "type_line": "Enchantment",
  "oracle_text": "At the beginning of your upkeep, sacrifice this enchantment unless you pay {G}.\nWhenever a player puts a Swamp onto the battlefield, this enchantment deals 3 damage to that player unless the player puts a -1/-1 counter on a creature they control.",
  "colors": [
   "G"
  ],
  "keywords": [],
  "cmc": 3,
  "layout": "normal"
 },
 "Veiled Serpent": {
  "name": "Veiled Serpent",
  "mana_cost": "{2}{U}",
  "type_line": "Enchantment",
  "oracle_text": "When an opponent casts a spell, if this permanent is an enchantment, it becomes a 4/4 Serpent creature with \"This creature can't attack unless defending player controls an Island.\"\nCycling {2} ({2}, Discard this card: Draw a card.)",
  "colors": [
   "U"
  ],
  "keywords": [
   "Cycling"
  ],
  "cmc": 3,
  "layout": "normal"
 },
 "Farrel's Mantle": {
  "name": "Farrel's Mantle",
  "mana_cost": "{2}{W}",
  "type_line": "Enchantment — Aura",
  "oracle_text": "Enchant creature\nWhenever enchanted creature attacks and isn't blocked, its controller may have it deal damage equal to its power plus 2 to another target creature. If that player does, the attacking creature assigns no combat damage this turn.",
  "colors": [
   "W"
  ],
  "keywords": [
   "Enchant"
  ],
  "cmc": 3,
  "layout": "normal"
 }
};

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b403-def-${++uid}`;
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
function cast(t, c, pick, log) { const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (!r.ok) throw new Error(`cast ${def(t, c).name}: ${r.error}`); return flow(t, pick, log); }
function activate(t, c, n, pick, log) { const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: parseActivatedAbilities(def(t, c))[n].id }, t.as(0)); if (!r.ok) return r.error; flow(t, pick, log); return ''; }



const say = (...v) => d => { for (const x of v) { if (typeof x === 'function') { const r = x(d); if (r !== undefined) return r; continue; } if (d.options?.some(o => o.id === x)) return x; } return undefined; };
const toCombat = (t, pick) => { for (let k = 0; k < 6 && t.game.phase !== 'combat'; k++) { t.ctl.dispatch({ type: 'next-phase' }, t.as(0)); flow(t, pick); } };
const attack = (t, list, pick) => { const r = t.ctl.dispatch({ type: 'attack', attacks: list.map(c => ({ instanceId: c.instanceId, defenderId: pid(t, 1) })) }, t.as(0)); if (!r.ok) return r.error; flow(t, pick); return ''; };
const block = (t, pairs, pick) => { const r = t.ctl.dispatch({ type: 'block', assignments: pairs.map(([a, b]) => ({ attackerId: a.instanceId, blockerId: b.instanceId })) }, t.as(1)); if (!r.ok) return r.error; flow(t, pick); return ''; };
const toEnd = (t, pick) => { for (let k = 0; k < 8 && t.game.activePlayerId === pid(t, 0) && !['end', 'cleanup'].includes(t.game.phase); k++) { t.ctl.dispatch({ type: 'next-phase' }, t.as(0)); flow(t, pick); } };
const grave = (t, c) => zone(t, c) === 'graveyard';
const pw = (t, c) => `${effectivePower(now(t, c), def(t, c), t.game)}/${effectiveToughness(now(t, c), def(t, c), t.game)}`;

section('Benalish Missionary: a blocked creature deals no combat damage');
{
  const t = base(); const m = card(t, 'Benalish Missionary', 'battlefield'), a = bear(t, 0, 'Atk', 3, 3), b = bear(t, 1, 'Blk', 2, 5);
  toCombat(t); attack(t, [a]); block(t, [[a, b]]);
  const err = activate(t, m, 0, say(a.instanceId));
  check('activates on the blocked attacker', !err, err);
  toEnd(t);
  check('the blocker takes no damage, the attacker still takes some', now(t, b).damageMarked === 0 && zone(t, a) === 'battlefield', `${now(t, b).damageMarked}`);
}
{
  const t = base(); const m = card(t, 'Benalish Missionary', 'battlefield'), a = bear(t, 0, 'Atk', 3, 3);
  toCombat(t); attack(t, [a]);
  const err = activate(t, m, 0, say(a.instanceId));
  check('not offered for an unblocked attacker', !!err, err);
}

section('Kill-Suit Cultist: the next damage destroys instead');
{
  const t = base(); const k = card(t, 'Kill-Suit Cultist', 'battlefield'), v = bear(t, 1, 'Big', 5, 9), w = bear(t, 1, 'Other', 2, 9);
  const err = activate(t, k, 0, say(v.instanceId));
  check('activated (Cultist sacrificed)', !err && grave(t, k) && zone(t, v) === 'battlefield', err);
  const left = preventDamage(t.game, w.instanceId, 2);
  check('other creatures are damaged normally', left === 2 && zone(t, w) === 'battlefield');
  const got = preventDamage(t.game, v.instanceId, 1);
  check('1 damage destroys it instead', got === 0 && grave(t, v), `${got} ${zone(t, v)}`);
}

section('Clockwork Beast / Avian: put up to X counters, never past the cap');
for (const [n, cap] of [['Clockwork Beast', 7], ['Clockwork Avian', 4]]) {
  const t = base(); const c = card(t, n, 'battlefield'); c.counters = { '+1/+0': cap - 2 };
  t.game.activePlayerId = pid(t, 0); t.game.phase = 'upkeep';
  const log = [];
  const err = activate(t, c, 0, d => /choose X/i.test(d.title || '') ? 5 : d.kind === 'number' ? d.max : undefined, log);
  check(`${n}: capped at ${cap}`, !err && now(t, c).counters['+1/+0'] === cap, `${err} ${JSON.stringify(now(t, c).counters)} ${log.map(d => d.title + ':' + d.max)}`);
  const t2 = base(); const c2 = card(t2, n, 'battlefield'); c2.counters = { '+1/+0': 0 };
  t2.game.activePlayerId = pid(t2, 0); t2.game.phase = 'upkeep';
  activate(t2, c2, 0, d => /choose X/i.test(d.title || '') ? 2 : d.kind === 'number' ? d.max : undefined);
  check(`${n}: no more than X`, now(t2, c2).counters['+1/+0'] === 2, JSON.stringify(now(t2, c2).counters));
}

section('Voodoo Doll: X is the number of pin counters');
{
  const t = base(); const v = card(t, 'Voodoo Doll', 'battlefield'); v.counters = { pin: 3 };
  const l = t.P(1).life;
  const err = activate(t, v, 0, say(pid(t, 1)));
  const paid = t.P(0).deck.battlefield.filter(c => c.tapped && /Land/.test(def(t, c).typeLine)).length;
  check('deals 3 and pays {3}{3}', !err && t.P(1).life === l - 3 && paid === 6, `${err} life ${l - t.P(1).life} paid ${paid}`);
}
{
  const t = base(); const v = card(t, 'Voodoo Doll', 'battlefield'); v.counters = { pin: 2 };
  const l = t.P(0).life;
  toEnd(t);
  check('untapped at its end step: destroyed, 2 damage to you', grave(t, v) && t.P(0).life === l - 2, `${zone(t, v)} ${l - t.P(0).life}`);
  const t2 = base(); const v2 = card(t2, 'Voodoo Doll', 'battlefield'); v2.counters = { pin: 2 }; now(t2, v2).tapped = true;
  const l2 = t2.P(0).life; toEnd(t2);
  check('tapped: nothing', zone(t2, v2) === 'battlefield' && t2.P(0).life === l2);
}

section('Veiled Serpent / Veiled Sentry');
{
  const t = base(); const s = card(t, 'Veiled Serpent', 'battlefield');
  const spell = mk(t, 1, 'battlefield', SC('X', 'Creature — Bear', '', { p: '1', t: '1' }));
  queueTriggers(t.game, { type: 'spell-cast', playerId: pid(t, 1), controllerId: pid(t, 1), sourceId: spell.instanceId, typeLine: 'Instant', manaValue: 3 });
  flow(t);
  check('Serpent becomes a 4/4 creature', /Creature/.test(def(t, s).typeLine) && pw(t, s) === '4/4', `${def(t, s).typeLine} ${pw(t, s)}`);
  now(t, s).enteredTurn = 0;
  const check1 = validateAttack({ game: { ...t.game, phase: 'declare-attackers' }, attackerId: pid(t, 0), defenderId: pid(t, 1), instance: now(t, s), definition: def(t, s) });
  check('cannot attack a player with no Island', !check1.legal && /Island/.test(check1.reasons.join()), JSON.stringify(check1));
  mk(t, 1, 'battlefield', SC('Isle', 'Basic Land — Island'));
  const check2 = validateAttack({ game: { ...t.game, phase: 'declare-attackers' }, attackerId: pid(t, 0), defenderId: pid(t, 1), instance: now(t, s), definition: def(t, s) });
  check('can attack with an Island', check2.legal, JSON.stringify(check2));
}
{
  const t = base(); const s = card(t, 'Veiled Sentry', 'battlefield');
  queueTriggers(t.game, { type: 'spell-cast', playerId: pid(t, 1), controllerId: pid(t, 1), sourceId: 'zz', typeLine: 'Instant', manaValue: 3 });
  flow(t);
  check('Sentry becomes a 3/3 Illusion', /Illusion/.test(def(t, s).typeLine) && pw(t, s) === '3/3', `${def(t, s).typeLine} ${pw(t, s)}`);
}

section('Vigorous Charge: kicked gives the lifegain, unkicked only trample');
for (const kick of [true, false]) {
  const t = base(); const c = card(t, 'Vigorous Charge'), a = bear(t, 0, 'Atk', 3, 3);
  const log = cast(t, c, d => d.options?.some(o => o.id === 'kick') ? (kick ? 'kick' : 'no') : say(a.instanceId)(d), []);
  toCombat(t); const l = t.P(0).life; attack(t, [a]); toEnd(t);
  check(`${kick ? 'kicked' : 'unkicked'}: life gained ${kick ? 3 : 0}`, t.P(0).life - l === (kick ? 3 : 0) && t.P(1).life === 40 - 3, `gain ${t.P(0).life - l} opp ${t.P(1).life}`);
}

section("Barrin's Spite / Retribution: one player's two creatures");
for (const [n, spite] of [["Barrin's Spite", true], ['Retribution', false]]) {
  const t = base(); const c = card(t, n), a = bear(t, 1, 'A'), b = bear(t, 1, 'B', 3, 3), mine = bear(t, 0, 'Mine');
  const log = [];
  cast(t, c, d => d.playerId === pid(t, 1) && d.options.some(o => o.id === b.instanceId) ? b.instanceId : say(pid(t, 1), a.instanceId, b.instanceId)(d), log);
  check(`${n}: B (their pick) sacrificed`, grave(t, b), `${zone(t, b)} ${log.map(d => d.title)}`);
  if (spite) check('A returns to hand', zone(t, a) === 'hand' && zone(t, mine) === 'battlefield', zone(t, a));
  else check('A gets a -1/-1 counter', zone(t, a) === 'battlefield' && now(t, a).counters['-1/-1'] === 1, JSON.stringify(now(t, a).counters));
}

section('Ydwen Efreet');
for (const won of [false, true]) {
  const t = base(); const a = bear(t, 0, 'Atk', 3, 3), y = card(t, 'Ydwen Efreet', 'battlefield', 1);
  toCombat(t); attack(t, [a]);
  const real = Math.random; Math.random = () => (won ? 0.1 : 0.9);
  const l = t.P(1).life; block(t, [[a, y]]);
  Math.random = real;
  toEnd(t);
  if (won) check('flip won: it blocks', t.P(1).life === l && (grave(t, y) || now(t, y).damageMarked > 0 || grave(t, a)), `${l - t.P(1).life}`);
  else check('flip lost: removed from combat, attacker unblocked', t.P(1).life === l - 3 && zone(t, y) === 'battlefield' && now(t, y).damageMarked === 0, `${l - t.P(1).life}`);
}

section('Vicious Betrayal: +2/+2 per creature sacrificed');
{
  const t = base(); const c = card(t, 'Vicious Betrayal'), a = bear(t, 0, 'S1'), b = bear(t, 0, 'S2'), keep = bear(t, 0, 'Keep', 1, 1);
  cast(t, c, d => d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : say(keep.instanceId)(d));
  check('two sacrificed: 5/5', grave(t, a) && grave(t, b) && pw(t, keep) === '5/5', `${pw(t, keep)} ${zone(t, a)}`);
  const t2 = base(); const c2 = card(t2, 'Vicious Betrayal'), k2 = bear(t2, 1, 'Them', 2, 2);
  cast(t2, c2, say(k2.instanceId));
  check('none sacrificed: no bonus', pw(t2, k2) === '2/2' && grave(t2, c2), pw(t2, k2));
}

section('Purgatory');
{
  const t = base(); const p = card(t, 'Purgatory', 'battlefield'), a = bear(t, 0, 'Dier');
  cast(t, mk(t, 0, 'hand', SC('Kill', 'Instant', 'Destroy target creature.', { cost: '{1}' })), say(a.instanceId));
  check('the creature is exiled', zone(t, a) === 'exile', zone(t, a));
  const l = t.P(0).life;
  queueTriggers(t.game, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) });
  flow(t, say('yes', 'pay'));
  check('paid {4} and 2 life: it returns', zone(t, a) === 'battlefield' && t.P(0).life === l - 2, `${zone(t, a)} ${l - t.P(0).life}`);
}

section('Flaming Gambit');
for (const dodge of [true, false]) {
  const t = base(); const c = card(t, 'Flaming Gambit'), v = bear(t, 1, 'Shield', 1, 9);
  const l = t.P(1).life;
  cast(t, c, d => d.kind === 'number' ? 3 : d.playerId === pid(t, 1) ? (dodge ? v.instanceId : null) : say(pid(t, 1))(d));
  check(dodge ? 'the creature takes it' : 'the player takes it', dodge ? (t.P(1).life === l && now(t, v).damageMarked === 3) : (t.P(1).life === l - 3 && (now(t, v).damageMarked || 0) === 0), `${l - t.P(1).life} ${now(t, v).damageMarked}`);
}

section('Psychic Theft');
for (const castIt of [false, true]) {
  const t = base(); const c = card(t, 'Psychic Theft');
  const bolt = mk(t, 1, 'hand', SC('Gain', 'Instant', 'You gain 2 life.', { cost: '{1}' }));
  const beast = mk(t, 1, 'hand', SC('Beast', 'Creature — Bear', '', { p: '2', t: '2' }));
  const log = [];
  cast(t, c, d => say(pid(t, 1), bolt.instanceId)(d), log);
  check('the instant is exiled, the creature is not offered', zone(t, bolt) === 'exile' && !log.some(d => d.options?.some(o => o.id === beast.instanceId)), zone(t, bolt));
  if (castIt) {
    const r = t.ctl.dispatch({ type: 'play', instanceId: bolt.instanceId }, t.as(0)); flow(t);
    check('it can be cast', r.ok, r.error);
  }
  toEnd(t);
  check(castIt ? 'cast: stays in its owner\u2019s graveyard' : 'not cast: back to hand', castIt ? (grave(t, bolt)) : zone(t, bolt) === 'hand' && where(t, bolt).i === 1, zone(t, bolt));
}

section('Scarwood Bandits');
for (const pays of [true, false]) {
  const t = base(); const s = card(t, 'Scarwood Bandits', 'battlefield'), a = mk(t, 1, 'battlefield', SC('Orb', 'Artifact'));
  land(t, 1); land(t, 1);
  const err = activate(t, s, 0, d => d.options?.some(o => o.id === 'yes') ? (pays ? 'yes' : 'no') : say(a.instanceId)(d));
  const mine = where(t, a).i === 0;
  check(pays ? 'opponent pays {2}: no control' : 'unpaid: control', !err && mine === !pays, `${err} ${mine}`);
}

section("Farrel's Mantle");
for (const use of [true, false]) {
  const t = base(); const host = bear(t, 0, 'Host', 3, 3), m = card(t, "Farrel's Mantle", 'battlefield'), v = bear(t, 1, 'Victim', 1, 9);
  now(t, m).attachedTo = host.instanceId; now(t, host).attachments = [m.instanceId];
  toCombat(t); attack(t, [host]);
  const l = t.P(1).life;
  block(t, [], d => d.options?.some(o => o.id === 'yes') ? (use ? 'yes' : 'no') : say(v.instanceId)(d));
  check(use ? 'used: 5 damage to the creature, none to the player' : 'declined: combat damage as usual', use ? (now(t, v).damageMarked === 5 && t.P(1).life === l) : (!now(t, v).damageMarked && t.P(1).life === l - 3), `${now(t, v).damageMarked} ${l - t.P(1).life}`);
}

section('Sworn Defender');
{
  const t = base(); const s = card(t, 'Sworn Defender', 'battlefield'), a = bear(t, 1, 'Atk', 4, 6);
  t.game.phase = 'combat'; t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: pid(t, 1), defenderId: pid(t, 0), blocked: true }], blocks: { [pid(t, 0)]: { assignments: [{ attackerId: a.instanceId, blockerId: s.instanceId }] } } };
  const err = activate(t, s, 0, say(a.instanceId));
  check('power = its toughness - 1, toughness = 1 + its power', !err && pw(t, s) === '5/5', `${err} ${pw(t, s)}`);
}

section('Splintering Wind');
{
  const t = base(); card(t, 'Splintering Wind', 'battlefield'); const s = t.P(0).deck.battlefield.find(c => def(t, c).name === 'Splintering Wind');
  const v = bear(t, 1, 'Victim', 1, 9), mine = bear(t, 0, 'Mine', 1, 9);
  const err = activate(t, s, 0, say(v.instanceId));
  const tok = t.P(0).deck.battlefield.find(c => c.token);
  check('1 damage and a flying Splinter with cumulative upkeep', !err && now(t, v).damageMarked === 1 && !!tok && /Cumulative upkeep/.test(def(t, tok).oracleText) && /Flying/.test(def(t, tok).oracleText), `${err} ${now(t, v).damageMarked}`);
  const l = t.P(0).life;
  moveCard(t.game, tok.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); flow(t);
  check('when it leaves: 1 damage to you and each creature you control', t.P(0).life === l - 1 && now(t, mine).damageMarked === 1 && now(t, v).damageMarked === 1, `${l - t.P(0).life} ${now(t, mine).damageMarked}`);
}

section('Song of Blood');
{
  const t = base(); const c = card(t, 'Song of Blood'), a = bear(t, 0, 'Atk', 2, 2);
  const lib = t.P(0).deck.remainingLibrary;
  for (const s of ['Creature — Bear', 'Creature — Bear', 'Sorcery', 'Land']) mk(t, 0, 'library', SC('L' + s.length, s, '', { p: '1', t: '1' }));
  cast(t, c);
  toCombat(t); attack(t, [a]);
  check('two creature cards milled: +2/+0', pw(t, a) === '4/2', pw(t, a));
}

section("Delif's Cube");
{
  const t = base(); const cube = card(t, "Delif's Cube", 'battlefield'), a = bear(t, 0, 'Atk', 2, 2);
  activate(t, cube, 0, say(a.instanceId));
  toCombat(t); attack(t, [a]);
  const l = t.P(1).life; block(t, []); toEnd(t);
  check('unblocked: no combat damage, one cube counter', t.P(1).life === l && now(t, cube).counters.cube === 1, `${l - t.P(1).life} ${JSON.stringify(now(t, cube).counters)}`);
}

section('Tidal Flats');
for (const pays of [true, false]) {
  const t = base(); const f = card(t, 'Tidal Flats', 'battlefield', 1); land(t, 1); land(t, 1);
  const a = bear(t, 0, 'Atk', 2, 2), b = bear(t, 1, 'Blk', 2, 2);
  t.game.phase = 'combat'; t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1), blocked: true }], blocks: { [pid(t, 1)]: { assignments: [{ attackerId: a.instanceId, blockerId: b.instanceId }] } } };
  t.game.flow.priority = { ...(t.game.flow.priority || {}), holderId: pid(t, 1) };
  land(t, 0);
  const r = t.ctl.dispatch({ type: 'activate', instanceId: f.instanceId, abilityId: parseActivatedAbilities(def(t, f))[0].id }, t.as(1));
  if (r.ok) flow(t, d => d.options?.some(o => o.id === 'yes') ? (pays ? 'yes' : 'no') : undefined);
  const fs = (now(t, b).temporaryEffects || []).some(e => e.keyword === 'first strike');
  check(pays ? 'paid: no first strike' : 'unpaid: the blocker gains first strike', r.ok && fs === !pays, `${r.error} ${fs}`);
}

section("Tourach's Chant / Thelon's Chant");
for (const [n, kind] of [["Tourach's Chant", 'Forest'], ["Thelon's Chant", 'Swamp']]) {
  for (const counter of [true, false]) {
    const t = base(); card(t, n, 'battlefield'); const v = bear(t, 1, 'V', 2, 2);
    const l = t.P(1).life;
    const f = mk(t, 1, 'hand', SC(kind, `Basic Land — ${kind}`));
    moveCard(t.game, f.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) });
    flow(t, d => d.playerId === pid(t, 1) ? (counter ? v.instanceId : null) : undefined);
    check(counter ? `${n}: a -1/-1 counter instead` : `${n}: 3 damage`, counter ? (now(t, v).counters['-1/-1'] === 1 && t.P(1).life === l) : (t.P(1).life === l - 3), `${l - t.P(1).life} ${JSON.stringify(now(t, v).counters)}`);
  }
}
{
  const t = base(); card(t, "Tourach's Chant", 'battlefield'); const l = t.P(1).life;
  const f = mk(t, 1, 'hand', SC('Plains', 'Basic Land — Plains'));
  moveCard(t.game, f.instanceId, 'battlefield', { onEvent: e => queueTriggers(t.game, e) }); flow(t);
  check('a Plains does nothing', t.P(1).life === l);
}
section('the cards\' other lines are really applied');
for (const [n, k] of [['Clockwork Beast', 7], ['Clockwork Avian', 4]]) {
  const t = base(); const c = card(t, n);
  cast(t, c);
  check(`${n} enters with ${k} +1/+0 counters`, now(t, c).counters?.['+1/+0'] === k, JSON.stringify(now(t, c).counters));
  now(t, c).enteredTurn = 0; now(t, c).controlSinceTurn = 0;
  toCombat(t); attack(t, [c]); block(t, []); toEnd(t);
  check(`${n}: one removed at end of combat after attacking`, now(t, c).counters?.['+1/+0'] === k - 1, JSON.stringify(now(t, c).counters));
}
{
  const t = base(); card(t, 'Kill-Suit Cultist', 'battlefield');
  toCombat(t);
  const r = t.ctl.dispatch({ type: 'attack', attacks: [] }, t.as(0)); flow(t);
  const n = t.ctl.dispatch({ type: 'next-phase' }, t.as(0));
  check('Kill-Suit Cultist attacks if able', !r.ok || !n.ok, `${r.error} ${n.error} ${t.game.phase}`);
}
{
  const t = base(); const v = card(t, 'Voodoo Doll', 'battlefield'); now(t, v).tapped = true;
  queueTriggers(t.game, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }); flow(t);
  check('Voodoo Doll gets a pin counter in upkeep', now(t, v).counters?.pin === 1, JSON.stringify(now(t, v).counters));
}
for (const [n, pays] of [["Tourach's Chant", false], ["Thelon's Chant", false]]) {
  const t = base(); const c = card(t, n, 'battlefield');
  queueTriggers(t.game, { type: 'upkeep', playerId: pid(t, 0), controllerId: pid(t, 0) }); flow(t, d => d.options?.some(o => o.id === 'no') ? 'no' : undefined);
  check(`${n}: sacrificed if unpaid`, grave(t, c), zone(t, c));
}
{
  const t = base(); const cube = card(t, "Delif's Cube", 'battlefield'), a = bear(t, 0, 'A'); cube.counters = { cube: 1 };
  const err = activate(t, cube, 1, say(a.instanceId));
  check("Delif's Cube: removes a cube counter to regenerate", !err && !(now(t, cube).counters.cube > 0), `${err} ${JSON.stringify(now(t, cube).counters)}`);
}
{
  const t = base(); const a = bear(t, 0, 'Atk', 2, 2); card(t, 'Scarwood Bandits', 'battlefield', 1);
  const s = card(t, 'Scarwood Bandits', 'battlefield'); mk(t, 1, 'battlefield', SC('F', 'Basic Land — Forest'));
  toCombat(t); attack(t, [s]);
  const b = bear(t, 1, 'B');
  check('forestwalk: cannot be blocked', !!block(t, [[s, b]]), '');
}
done();

