// Phase 14 batch 99 (agent C): wordings in effects-b209C.js, played through the real stack (casts, activations,
// triggers and the choices made as they resolve).   node tests/node/b402.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
import { preventDamage } from '../../src/engine/effects.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { defOf } from '../../src/game/helpers.js';
import { castText } from '../../src/game/ops.js';

const CARDS = {
  "Brain Pry": {"name": "Brain Pry", "mana_cost": "{1}{B}", "type_line": "Sorcery", "oracle_text": "Choose a nonland card name. Target player reveals their hand. That player discards a card with that name. If they can't, you draw a card.", "colors": ["B"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  "Dispossess": {"name": "Dispossess", "mana_cost": "{2}{B}", "type_line": "Sorcery", "oracle_text": "Choose an artifact card name. Search target opponent's graveyard, hand, and library for any number of cards with the chosen name and exile them. Then that player shuffles.", "colors": ["B"], "keywords": [], "cmc": 3.0, "layout": "normal"},
  "Diviner's Lockbox": {"name": "Diviner's Lockbox", "mana_cost": "{4}", "type_line": "Artifact", "oracle_text": "{1}, {T}: Choose a card name, then reveal the top card of your library. If that card has the chosen name, sacrifice this artifact and draw three cards. Activate only as a sorcery.", "colors": [], "keywords": [], "cmc": 4.0, "layout": "normal"},
  "Mindblaze": {"name": "Mindblaze", "mana_cost": "{5}{R}", "type_line": "Sorcery", "oracle_text": "Choose a nonland card name and a number greater than 0. Target player reveals their library. If that library contains exactly the chosen number of cards with the chosen name, Mindblaze deals 8 damage to that player. Then that player shuffles.", "colors": ["R"], "keywords": [], "cmc": 6.0, "layout": "normal"},
  "Rhystic Scrying": {"name": "Rhystic Scrying", "mana_cost": "{2}{U}{U}", "type_line": "Sorcery", "oracle_text": "Draw three cards. Then if any player pays {2}, discard three cards.", "colors": ["U"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  "Harmonic Convergence": {"name": "Harmonic Convergence", "mana_cost": "{2}{G}", "type_line": "Instant", "oracle_text": "Put all enchantments on top of their owners' libraries.", "colors": ["G"], "keywords": [], "cmc": 3.0, "layout": "normal"},
  "Sirocco": {"name": "Sirocco", "mana_cost": "{1}{R}", "type_line": "Instant", "oracle_text": "Target player reveals their hand. For each blue instant card revealed this way, that player discards that card unless they pay 4 life.", "colors": ["R"], "keywords": [], "cmc": 2.0, "layout": "normal"},
  "Serpentine Spike": {"name": "Serpentine Spike", "mana_cost": "{5}{R}{R}", "type_line": "Sorcery", "oracle_text": "Devoid (This card has no color.)\nSerpentine Spike deals 2 damage to target creature, 3 damage to another target creature, and 4 damage to a third target creature. If a creature dealt damage this way would die this turn, exile it instead.", "colors": [], "keywords": ["Devoid"], "cmc": 7.0, "layout": "normal"},
  "Cytoshape": {"name": "Cytoshape", "mana_cost": "{1}{G}{U}", "type_line": "Instant", "oracle_text": "Choose a nonlegendary creature on the battlefield. Target creature becomes a copy of that creature until end of turn.", "colors": ["G", "U"], "keywords": [], "cmc": 3.0, "layout": "normal"},
  "Rumbling Crescendo": {"name": "Rumbling Crescendo", "mana_cost": "{3}{R}{R}", "type_line": "Enchantment", "oracle_text": "At the beginning of your upkeep, you may put a verse counter on this enchantment.\n{R}, Sacrifice this enchantment: Destroy up to X target lands, where X is the number of verse counters on this enchantment.", "colors": ["R"], "keywords": [], "cmc": 5.0, "layout": "normal"},
  "Volrath's Laboratory": {"name": "Volrath's Laboratory", "mana_cost": "{5}", "type_line": "Artifact", "oracle_text": "As this artifact enters, choose a color and a creature type.\n{5}, {T}: Create a 2/2 creature token of the chosen color and type.", "colors": [], "keywords": [], "cmc": 5.0, "layout": "normal"},
  "Steam Vines": {"name": "Steam Vines", "mana_cost": "{1}{R}{R}", "type_line": "Enchantment \u2014 Aura", "oracle_text": "Enchant land\nWhen enchanted land becomes tapped, destroy it and this Aura deals 1 damage to that land's controller. That player attaches this Aura to a land of their choice.", "colors": ["R"], "keywords": ["Enchant"], "cmc": 3.0, "layout": "normal"},
  "Kudzu": {"name": "Kudzu", "mana_cost": "{1}{G}{G}", "type_line": "Enchantment \u2014 Aura", "oracle_text": "Enchant land\nWhen enchanted land becomes tapped, destroy it. That land's controller may attach this Aura to a land of their choice.", "colors": ["G"], "keywords": ["Enchant"], "cmc": 3.0, "layout": "normal"},
  "Beacon of Destiny": {"name": "Beacon of Destiny", "mana_cost": "{1}{W}", "type_line": "Creature \u2014 Human Cleric", "oracle_text": "{T}: The next time a source of your choice would deal damage to you this turn, that damage is dealt to this creature instead.", "colors": ["W"], "keywords": [], "cmc": 2.0, "layout": "normal", "power": "1", "toughness": "3"},
  "Cho-Arrim Alchemist": {"name": "Cho-Arrim Alchemist", "mana_cost": "{W}", "type_line": "Creature \u2014 Human Spellshaper", "oracle_text": "{1}{W}{W}, {T}, Discard a card: The next time a source of your choice would deal damage to you this turn, prevent that damage. You gain life equal to the damage prevented this way.", "colors": ["W"], "keywords": [], "cmc": 1.0, "layout": "normal", "power": "1", "toughness": "1"},
  "Shieldmage Elder": {"name": "Shieldmage Elder", "mana_cost": "{5}{W}", "type_line": "Creature \u2014 Human Cleric Wizard", "oracle_text": "Tap two untapped Clerics you control: Prevent all damage target creature would deal this turn.\nTap two untapped Wizards you control: Prevent all damage target spell would deal this turn.", "colors": ["W"], "keywords": [], "cmc": 6.0, "layout": "normal", "power": "2", "toughness": "3"},
  "Simic Basilisk": {"name": "Simic Basilisk", "mana_cost": "{4}{G}{G}", "type_line": "Creature \u2014 Basilisk Mutant", "oracle_text": "Graft 3 (This creature enters with three +1/+1 counters on it. Whenever another creature enters, you may move a +1/+1 counter from this creature onto it.)\n{1}{G}: Until end of turn, target creature with a +1/+1 counter on it gains \"Whenever this creature deals combat damage to a creature, destroy that creature at end of combat.\"", "colors": ["G"], "keywords": ["Graft"], "cmc": 6.0, "layout": "normal", "power": "0", "toughness": "0"},
  "Menacing Ogre": {"name": "Menacing Ogre", "mana_cost": "{3}{R}{R}", "type_line": "Creature \u2014 Ogre", "oracle_text": "Trample, haste\nWhen this creature enters, each player secretly chooses a number. Then those numbers are revealed. Each player with the highest number loses that much life. If you are one of those players, put two +1/+1 counters on this creature.", "colors": ["R"], "keywords": ["Haste", "Trample"], "cmc": 5.0, "layout": "normal", "power": "3", "toughness": "3"},
  "Grenzo's Rebuttal": {"name": "Grenzo's Rebuttal", "mana_cost": "{4}{R}{R}", "type_line": "Sorcery", "oracle_text": "Create a 4/4 red Ogre creature token. Starting with you, each player chooses an artifact, a creature, and a land from among the permanents controlled by the player to their left. Destroy each permanent chosen this way.", "colors": ["R"], "keywords": [], "cmc": 6.0, "layout": "normal"},
  "Dubious Challenge": {"name": "Dubious Challenge", "mana_cost": "{3}{G}", "type_line": "Sorcery", "oracle_text": "Look at the top ten cards of your library, exile up to two creature cards from among them, then shuffle. Target opponent may choose one of the exiled cards and put it onto the battlefield under their control. Put the rest onto the battlefield under your control.", "colors": ["G"], "keywords": [], "cmc": 4.0, "layout": "normal"},
  "Rakdos Augermage": {"name": "Rakdos Augermage", "mana_cost": "{B}{B}{R}", "type_line": "Creature \u2014 Human Wizard", "oracle_text": "First strike\n{T}: Reveal your hand and discard a card of target opponent's choice. Then that player reveals their hand and discards a card of your choice. Activate only as a sorcery.", "colors": ["B", "R"], "keywords": ["First strike"], "cmc": 3.0, "layout": "normal", "power": "3", "toughness": "2"},
  "Triassic Egg": {"name": "Triassic Egg", "mana_cost": "{4}", "type_line": "Artifact", "oracle_text": "{3}, {T}: Put a hatchling counter on this artifact.\nSacrifice this artifact: Choose one. Activate only if there are two or more hatchling counters on this artifact.\n\u2022 You may put a creature card from your hand onto the battlefield.\n\u2022 Return target creature card from your graveyard to the battlefield.", "colors": [], "keywords": [], "cmc": 4.0, "layout": "normal"}
};

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b402-def-${++uid}`;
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

section('audit: the cards are read');
for (const n of Object.keys(CARDS)) {
  const p = scryfallToDefinition({ color_identity: [], ...CARDS[n] }), r = analyzeDefinitionSupport(/Instant|Sorcery/.test(p.typeLine) ? { ...p, oracleText: castText(p.oracleText) } : p);
  check(`${n}: nothing unread`, !(r.unsupported || []).some(x => /^(Spell|Trigger|Activated):/.test(x)), JSON.stringify(r.unsupported));
}

section('Brain Pry');
for (const has of [true, false]) {
  const t = base(), c = card(t, 'Brain Pry');
  const a = mk(t, 1, 'hand', SC('Opt', 'Instant', '', { colors: ['U'] })), b = mk(t, 1, 'hand', SC('Opt', 'Instant'));
  const hand = t.P(0).deck.hand.length;
  cast(t, c, say(has ? 'Opt' : 'Shock', want(pid(t, 1))));
  if (has) check('one card with the name is discarded, no draw', [zone(t, a), zone(t, b)].sort().join() === 'graveyard,hand' && t.P(0).deck.hand.length === hand - 1, `${zone(t, a)} ${zone(t, b)}`);
  else check('no such card: nothing discarded, you draw one', zone(t, a) === 'hand' && zone(t, b) === 'hand' && t.P(0).deck.hand.length === hand, String(t.P(0).deck.hand.length));
}

section('Dispossess');
{
  const t = base(), c = card(t, 'Dispossess');
  const ring = z => mk(t, 1, z, SC('Sol Ring', 'Artifact'));
  const a = ring('hand'), b = ring('graveyard'), d = ring('library');
  const other = mk(t, 1, 'hand', SC('Sol Ringer', 'Artifact'));
  cast(t, c, say('Sol Ring', d0 => d0.kind === 'choose-many' ? d0.options.map(o => o.id) : want(pid(t, 1))(d0)));
  check('every copy is exiled from hand, graveyard and library', [a, b, d].every(x => zone(t, x) === 'exile') && zone(t, other) === 'hand', [a, b, d].map(x => zone(t, x)).join());
}

section("Diviner's Lockbox");
for (const hit of [true, false]) {
  const t = base(), box = card(t, "Diviner's Lockbox", 'battlefield');
  mk(t, 0, 'library', SC('Island', 'Land'));
  const hand = t.P(0).deck.hand.length;
  const err = activate(t, box, 0, say(hit ? 'Island' : 'Swamp'));
  check(hit ? 'right name: sacrificed, three cards drawn' : 'wrong name: stays, nothing drawn', !err && zone(t, box) === (hit ? 'graveyard' : 'battlefield') && t.P(0).deck.hand.length === hand + (hit ? 3 : 0), `${err} ${zone(t, box)} ${t.P(0).deck.hand.length}`);
}

section('Mindblaze');
for (const guess of [2, 1]) {
  const t = base(), c = card(t, 'Mindblaze');
  mk(t, 1, 'library', SC('Shock', 'Instant')); mk(t, 1, 'library', SC('Shock', 'Instant'));
  const life = t.P(1).life;
  cast(t, c, say('Shock', d => d.kind === 'number' ? guess : want(pid(t, 1))(d)));
  check(guess === 2 ? 'exact number: 8 damage' : 'wrong number: no damage', t.P(1).life === life - (guess === 2 ? 8 : 0), String(t.P(1).life));
}

section('Rhystic Scrying');
for (const pays of [true, false]) {
  const t = base(), c = card(t, 'Rhystic Scrying');
  for (let i = 0; i < 2; i++) land(t, 1);
  cast(t, c, d => d.options?.some(o => o.id === 'yes') ? (pays && d.playerId === pid(t, 1) ? 'yes' : 'no') : undefined);
  check(pays ? 'opponent pays: draw three, discard three' : 'nobody pays: keep all three', t.P(0).deck.hand.length === (pays ? 0 : 3), String(t.P(0).deck.hand.length));
}

section('Harmonic Convergence');
{
  const t = base(), c = card(t, 'Harmonic Convergence');
  const ench = (i, n) => mk(t, i, 'battlefield', SC(n, 'Enchantment'));
  const a = ench(0, 'Alpha'), b = ench(0, 'Beta'), d = ench(1, 'Gamma');
  cast(t, c, x => x.kind === 'choose-many' ? [b.instanceId, a.instanceId] : undefined);
  const lib = t.P(0).deck.remainingLibrary;
  check('both owners get theirs on top, in the chosen order', lib[0].instanceId === b.instanceId && lib[1].instanceId === a.instanceId && t.P(1).deck.remainingLibrary[0].instanceId === d.instanceId, lib.slice(0, 2).map(x => def(t, x).name).join());
}

section('Sirocco');
for (const pay of [true, false]) {
  const t = base(), c = card(t, 'Sirocco');
  const blue = mk(t, 1, 'hand', SC('Opt', 'Instant', '', { colors: ['U'] })), red = mk(t, 1, 'hand', SC('Shock', 'Instant', '', { colors: ['R'] }));
  const life = t.P(1).life;
  cast(t, c, d => d.options?.some(o => o.id === 'yes') ? (pay ? 'yes' : 'no') : want(pid(t, 1))(d));
  check(pay ? 'pays 4 life and keeps the blue instant' : 'does not pay: the blue instant is discarded', zone(t, blue) === (pay ? 'hand' : 'graveyard') && zone(t, red) === 'hand' && t.P(1).life === life - (pay ? 4 : 0), `${zone(t, blue)} ${t.P(1).life}`);
}

section('Serpentine Spike');
{
  const t = base(), c = card(t, 'Serpentine Spike');
  const a = bear(t, 1, 'A', 1, 3), b = bear(t, 1, 'B', 1, 3), d = bear(t, 1, 'C', 1, 6);
  cast(t, c, x => x.kind === 'choose-many' ? [b.instanceId, d.instanceId] : want(a.instanceId)(x));
  check('2 to the first (lives), 3 to the second (exiled), 4 to the third (lives)', zone(t, a) === 'battlefield' && zone(t, b) === 'exile' && zone(t, d) === 'battlefield' && now(t, a).damageMarked === 2 && now(t, d).damageMarked === 4, `${zone(t, a)} ${zone(t, b)} ${zone(t, d)} ${now(t, a).damageMarked} ${now(t, d).damageMarked}`);
}

section('Cytoshape');
{
  const t = base(), c = card(t, 'Cytoshape');
  const small = bear(t, 0, 'Small', 1), big = bear(t, 1, 'Big', 7), leg = bear(t, 1, 'Legend', 9, 9, { type: 'Legendary Creature — Bear' });
  const log = cast(t, c, d => d.options?.some(o => o.id === big.instanceId) && d.options.every(o => o.id !== leg.instanceId) ? big.instanceId : want(small.instanceId)(d));
  check('the target becomes a copy of the chosen creature; legends cannot be chosen', effectivePower(now(t, small), def(t, now(t, small)), t.game) === 7 && log.some(d => d.options?.some(o => o.id === big.instanceId) && !d.options.some(o => o.id === leg.instanceId)), String(effectivePower(now(t, small), def(t, now(t, small)), t.game)));
}

section('Rumbling Crescendo');
{
  const t = base(), e = card(t, 'Rumbling Crescendo', 'battlefield');
  now(t, e).counters = { verse: 2 };
  const a = land(t, 1), b = land(t, 1), c = land(t, 1);
  const log = [];
  const err = activate(t, e, 0, x => x.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined, log);
  const pickd = log.find(d => d.kind === 'choose-many');
  check('up to two lands (one per verse counter) are destroyed', !err && pickd?.max === 2 && zone(t, a) === 'graveyard' && zone(t, b) === 'graveyard' && zone(t, c) === 'battlefield' && zone(t, e) === 'graveyard', `${err} ${pickd?.max} ${zone(t, a)} ${zone(t, b)}`);
}

section("Volrath's Laboratory");
{
  const t = base(), lab = card(t, "Volrath's Laboratory");
  cast(t, lab, d => d.kind === 'text' ? 'Elf' : d.options?.some(o => o.id === 'B') ? 'B' : undefined);
  check('color and type are chosen as it enters', now(t, lab)?.chosenColor === 'B' && now(t, lab)?.chosenCreatureType === 'Elf', `${now(t, lab)?.chosenColor} ${now(t, lab)?.chosenCreatureType}`);
  const err = activate(t, lab, 0);
  const tok = t.P(0).deck.battlefield.find(x => x.token);
  check('a 2/2 black Elf token', !err && tok && /Elf/.test(def(t, tok).typeLine) && def(t, tok).colors.join() === 'B' && effectivePower(tok, def(t, tok), t.game) === 2, `${err} ${tok && def(t, tok).typeLine}`);
}

section('Steam Vines and Kudzu');
for (const n of ['Steam Vines', 'Kudzu']) {
  const t = base(), aura = card(t, n, 'battlefield');
  const a = land(t, 1), b = land(t, 1);
  now(t, aura).attachedTo = a.instanceId;
  const life = t.P(1).life;
  now(t, a).tapped = true;
  queueTriggers(t.game, { type: 'tapped', sourceId: a.instanceId, playerId: pid(t, 1), controllerId: pid(t, 1), definitionId: a.definitionId, typeLine: 'Land' });
  const log = flow(t, want(b.instanceId));
  check(`${n}: the land is destroyed and the Aura moves to the chosen land`, zone(t, a) === 'graveyard' && zone(t, aura) === 'battlefield' && now(t, aura).attachedTo === b.instanceId, `${zone(t, a)} ${zone(t, aura)} ${JSON.stringify(log.map(d => d.prompt))}`);
  check(`${n}: the land's controller chooses`, log.some(d => d.playerId === pid(t, 1)), '');
  check(`${n}: damage`, t.P(1).life === life - (n === 'Steam Vines' ? 1 : 0), String(t.P(1).life));
}
{
  const t = base(), aura = card(t, 'Kudzu', 'battlefield');
  const a = land(t, 1); land(t, 1);
  now(t, aura).attachedTo = a.instanceId; now(t, a).tapped = true;
  queueTriggers(t.game, { type: 'tapped', sourceId: a.instanceId, playerId: pid(t, 1), controllerId: pid(t, 1), definitionId: a.definitionId, typeLine: 'Land' });
  flow(t, d => d.allowNone ? null : undefined);
  check('Kudzu: not attached again, it goes to the graveyard', zone(t, a) === 'graveyard' && zone(t, aura) === 'graveyard', `${zone(t, a)} ${zone(t, aura)}`);
}

section('Beacon of Destiny and Cho-Arrim Alchemist');
{
  const t = base(), beacon = card(t, 'Beacon of Destiny', 'battlefield'), src = bear(t, 1, 'Hitter', 3);
  const life = t.P(0).life;
  const err = activate(t, beacon, 0, want(src.instanceId));
  const through = preventDamage(t.game, pid(t, 0), 1, src.instanceId);
  flow(t);
  check('the damage to you goes to the Beacon instead', !err && through === 0 && t.P(0).life === life && (now(t, beacon).damageMarked === 1 || zone(t, beacon) === 'graveyard'), `${err} ${through} ${now(t, beacon)?.damageMarked}`);
  check('only once', preventDamage(t.game, pid(t, 0), 1, src.instanceId) === 1, '');
}
{
  const t = base(), al = card(t, 'Cho-Arrim Alchemist', 'battlefield'), src = bear(t, 1, 'Hitter', 3);
  mk(t, 0, 'hand', SC('Junk', 'Artifact'));
  const life = t.P(0).life;
  const err = activate(t, al, 0, want(src.instanceId));
  const through = preventDamage(t.game, pid(t, 0), 3, src.instanceId);
  flow(t);
  check('prevented, and you gain that much life', !err && through === 0 && t.P(0).life === life + 3, `${err} ${through} ${t.P(0).life - life}`);
}

section('Shieldmage Elder');
{
  const t = base(), elder = card(t, 'Shieldmage Elder', 'battlefield');
  const w = n => bear(t, 0, n, 1, 1, { type: 'Creature — Human Wizard' });
  w('W1'); w('W2');
  for (let i = 0; i < 3; i++) land(t, 1);
  const bolt = mk(t, 1, 'hand', SC('Zap', 'Instant', 'Zap deals 3 damage to any target.', { cost: '{R}', mv: 1 }));
  t.end(0);
  const life = t.P(0).life;
  const r = t.ctl.dispatch({ type: 'play', instanceId: bolt.instanceId }, t.as(1));
  for (let d = t.decision(); d; d = t.decision()) t.answer(d.options.some(o => o.id === pid(t, 0)) ? pid(t, 0) : d.options[0].id);
  const ab = parseActivatedAbilities(def(t, elder)).find(a => /Wizards/.test(a.cost));
  const r2 = t.ctl.dispatch({ type: 'activate', instanceId: elder.instanceId, abilityId: ab.id }, t.as(0));
  flow(t, d => (d.kind === 'choose-many' ? d.options.slice(0, d.min).map(o => o.id) : undefined));
  check("the spell is targeted and its damage prevented", r.ok && r2.ok && t.P(0).life === life && zone(t, bolt) === 'graveyard', `${r.error} ${r2.error} ${t.P(0).life} ${life} ${zone(t, bolt)}`);
}

section('Simic Basilisk');
{
  const t = base(), basil = mk(t, 0, 'battlefield', { ...CARDS['Simic Basilisk'], power: '1', toughness: '1' });
  now(t, basil).counters = { '+1/+1': 3 };
  const plain = bear(t, 0, 'Plain', 1);
  const log = [];
  const err = activate(t, basil, 0, want(basil.instanceId), log);
  check('a creature without counters is not offered', !err && !log.some(d => d.options?.some(o => o.id === plain.instanceId)), err);
  const victim = bear(t, 1, 'Victim', 1, 20);
  queueTriggers(t.game, { type: 'combat-damage-creature', sourceId: basil.instanceId, playerId: pid(t, 0), controllerId: pid(t, 0), targetId: victim.instanceId, amount: 3, combat: true, definitionId: basil.definitionId });
  flow(t);
  check('the victim survives until the end of combat', zone(t, victim) === 'battlefield', '');
  queueTriggers(t.game, { type: 'end-combat', playerId: pid(t, 0), controllerId: pid(t, 0) });
  flow(t);
  check('and is destroyed then', zone(t, victim) === 'graveyard', zone(t, victim));
}

section('Menacing Ogre');
{
  const t = base(), ogre = card(t, 'Menacing Ogre');
  const l0 = t.P(0).life, l1 = t.P(1).life;
  cast(t, ogre, d => d.kind === 'number' ? (d.playerId === pid(t, 0) ? 5 : 2) : undefined);
  check('the high bidder loses that much and it gets two counters', t.P(0).life === l0 - 5 && t.P(1).life === l1 && now(t, ogre).counters?.['+1/+1'] === 2, `${t.P(0).life} ${t.P(1).life} ${JSON.stringify(now(t, ogre).counters)}`);
}

section("Grenzo's Rebuttal");
{
  const t = base(), c = card(t, "Grenzo's Rebuttal");
  const art = mk(t, 1, 'battlefield', SC('Rock', 'Artifact')), cr = bear(t, 1, 'Theirs'), ld = land(t, 1);
  const myArt = mk(t, 0, 'battlefield', SC('MyRock', 'Artifact')), myCr = bear(t, 0, 'Mine');
  cast(t, c, d => d.playerId === pid(t, 1) ? (d.options.some(o => o.id === 'b209C-ogre') ? 'b209C-ogre' : undefined) : undefined);
  check('one of each from the player to the left is destroyed', [art, cr, ld, myArt].every(x => zone(t, x) === 'graveyard') && zone(t, myCr) === 'battlefield', [art, cr, ld, myArt, myCr].map(x => zone(t, x)).join());
  check('the new Ogre could be chosen (it is destroyed)', !t.P(0).deck.battlefield.some(x => x.token), '');
}

section('Dubious Challenge');
for (const takes of [true, false]) {
  const t = base(), c = card(t, 'Dubious Challenge');
  const a = mk(t, 0, 'library', SC('Aa', 'Creature — Bear', '', { p: '1', t: '1' })), b = mk(t, 0, 'library', SC('Bb', 'Creature — Bear', '', { p: '1', t: '1' }));
  cast(t, c, d => d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : d.playerId === pid(t, 1) ? (takes ? b.instanceId : null) : want(pid(t, 1))(d));
  check(takes ? 'the opponent takes one, you get the other' : 'the opponent declines, you get both',
    where(t, a).zone === 'battlefield' && where(t, a).i === 0 && where(t, b).zone === 'battlefield' && where(t, b).i === (takes ? 1 : 0), `${where(t, a).zone}${where(t, a).i} ${where(t, b).zone}${where(t, b).i}`);
}

section('Rakdos Augermage');
{
  const t = base(), aug = card(t, 'Rakdos Augermage', 'battlefield');
  const m1 = mk(t, 0, 'hand', SC('Mine1', 'Artifact')), m2 = mk(t, 0, 'hand', SC('Mine2', 'Artifact'));
  const y1 = mk(t, 1, 'hand', SC('Theirs1', 'Artifact')), y2 = mk(t, 1, 'hand', SC('Theirs2', 'Artifact'));
  const err = activate(t, aug, 0, d => d.playerId === pid(t, 1) ? m2.instanceId : d.options.some(o => o.id === y1.instanceId) ? y1.instanceId : want(pid(t, 1))(d));
  check('each discards the card the other chose', !err && zone(t, m2) === 'graveyard' && zone(t, m1) === 'hand' && zone(t, y1) === 'graveyard' && zone(t, y2) === 'hand', `${err} ${zone(t, m2)} ${zone(t, y1)}`);
}

section('Triassic Egg');
{
  const t = base(), egg = card(t, 'Triassic Egg', 'battlefield');
  const dead = mk(t, 0, 'graveyard', SC('Dino', 'Creature — Dinosaur', '', { p: '5', t: '5' }));
  check('not with one counter', (now(t, egg).counters = { hatchling: 1 }, !!activate(t, egg, 1)) && zone(t, egg) === 'battlefield', '');
  now(t, egg).counters = { hatchling: 2 };
  const err = activate(t, egg, 1, d => d.kind === 'choose-many' && d.options.some(o => o.id === 1) ? [1] : want(dead.instanceId)(d));
  check('return mode: the creature card comes back', !err && zone(t, egg) === 'graveyard' && zone(t, dead) === 'battlefield', `${err} ${zone(t, egg)} ${zone(t, dead)}`);
}

done();
