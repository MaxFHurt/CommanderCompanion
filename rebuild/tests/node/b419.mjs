// Phase 14 batch 105 (agent C): wordings in effects-b215C.js, played through the real stack.   node tests/node/b419.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { compileEffectText, applyEffects, moveCard } from '../../src/engine/effects.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { attach } from '../../src/game/attachments.js';
import { defOf } from '../../src/game/helpers.js';
import { castText } from '../../src/game/ops.js';

const CARDS = Object.fromEntries([{"name":"Command the Stage","mana_cost":"{2}{R}","type_line":"Sorcery","oracle_text":"Create a 2/2 colorless Wizard Soldier creature token named Cadet, then put a +1/+1 counter on each other Wizard token you control.\nAt the beginning of each upkeep, if an opponent was dealt noncombat damage last turn, return this card from your graveyard to your hand.","colors":["R"],"keywords":[],"cmc":3,"layout":"normal"},{"name":"Path of Mettle // Metzali, Tower of Triumph","type_line":"Legendary Enchantment // Legendary Land","keywords":["Transform"],"cmc":2,"layout":"transform","card_faces":[{"name":"Path of Mettle","mana_cost":"{R}{W}","type_line":"Legendary Enchantment","oracle_text":"When Path of Mettle enters, it deals 1 damage to each creature that doesn't have first strike, double strike, vigilance, or haste.\nWhenever you attack with at least two creatures that have first strike, double strike, vigilance, and/or haste, transform Path of Mettle.","colors":["R","W"]},{"name":"Metzali, Tower of Triumph","mana_cost":"","type_line":"Legendary Land","oracle_text":"(Transforms from Path of Mettle.)\n{T}: Add one mana of any color.\n{1}{R}, {T}: Metzali deals 2 damage to each opponent.\n{2}{W}, {T}: Choose a creature at random that attacked this turn. Destroy that creature.","colors":[]}]},{"name":"Rhuk, Hexgold Nabber","mana_cost":"{2}{R}","type_line":"Legendary Creature — Goblin Rebel","oracle_text":"Trample, haste\nWhenever an equipped creature you control other than Rhuk attacks or dies, you may attach all Equipment attached to that creature to Rhuk.","colors":["R"],"keywords":["Haste","Trample"],"cmc":3,"layout":"normal","power":"2","toughness":"2"},{"name":"Myth Realized","mana_cost":"{W}","type_line":"Enchantment","oracle_text":"Whenever you cast a noncreature spell, put a lore counter on this enchantment.\n{2}{W}: Put a lore counter on this enchantment.\n{W}: Until end of turn, this enchantment becomes a Monk Avatar creature in addition to its other types and gains \"This creature's power and toughness are each equal to the number of lore counters on it.\"","colors":["W"],"keywords":[],"cmc":1,"layout":"normal"},{"name":"Unlucky Witness","mana_cost":"{R}","type_line":"Creature — Human Citizen","oracle_text":"When this creature dies, exile the top two cards of your library. Until your next end step, you may play one of those cards.","colors":["R"],"keywords":[],"cmc":1,"layout":"normal","power":"1","toughness":"1"},{"name":"Brad Boimler, Eager Ensign","mana_cost":"{1}{W}","type_line":"Legendary Creature — Human Officer","oracle_text":"Lifelink\nWhenever Brad Boimler becomes tapped, until end of turn, if one or more counters would be put on a permanent you control, that many plus one of each of those kinds of counters are put on that permanent instead.","colors":["W"],"keywords":["Lifelink"],"cmc":2,"layout":"normal","power":"2","toughness":"2"},{"name":"Hulkling, Young Avenger","mana_cost":"{2}{R}{R}","type_line":"Legendary Creature — Kree Skrull Hero","oracle_text":"Flying\nWhenever you cast a noncreature spell, Hulkling becomes a copy of up to one other target creature until end of turn, except his name is Hulkling, Young Avenger, he's 4/4, and he has flying and this ability.","colors":["R"],"keywords":["Flying"],"cmc":4,"layout":"normal","power":"4","toughness":"4"},{"name":"Vengeful Strangler // Strangling Grasp","type_line":"Creature — Human Rogue // Enchantment — Aura","keywords":["Transform","Enchant"],"cmc":2,"layout":"transform","card_faces":[{"name":"Vengeful Strangler","mana_cost":"{1}{B}","type_line":"Creature — Human Rogue","oracle_text":"This creature can't block.\nWhen this creature dies, return it to the battlefield transformed under your control attached to target creature or planeswalker an opponent controls.","power":"2","toughness":"1","colors":["B"]},{"name":"Strangling Grasp","mana_cost":"","type_line":"Enchantment — Aura","oracle_text":"Enchant creature or planeswalker an opponent controls\nAt the beginning of your upkeep, enchanted permanent's controller sacrifices a nonland permanent of their choice, then that player loses 1 life.","colors":["B"]}]},{"name":"Charisma","mana_cost":"{U}{U}{U}","type_line":"Enchantment — Aura","oracle_text":"Enchant creature\nWhenever enchanted creature deals damage to a creature, gain control of the other creature for as long as this Aura remains on the battlefield.","colors":["U"],"keywords":["Enchant"],"cmc":3,"layout":"normal"},{"name":"Witness the Future","mana_cost":"{2}{U}","type_line":"Sorcery","oracle_text":"Target player shuffles up to four target cards from their graveyard into their library. You look at the top four cards of your library, then put one of those cards into your hand and the rest on the bottom of your library in a random order.","colors":["U"],"keywords":[],"cmc":3,"layout":"normal"},{"name":"Ego Drain","mana_cost":"{B}","type_line":"Sorcery","oracle_text":"Target opponent reveals their hand. You choose a nonland card from it. That player discards that card. If you don't control a Faerie, exile a card from your hand.","colors":["B"],"keywords":[],"cmc":1,"layout":"normal"},{"name":"Runic Repetition","mana_cost":"{2}{U}","type_line":"Sorcery","oracle_text":"Return target exiled card with flashback you own to your hand.","colors":["U"],"keywords":[],"cmc":3,"layout":"normal"},{"name":"Melira, the Living Cure","mana_cost":"{G}{W}","type_line":"Legendary Creature — Human Scout","oracle_text":"If you would get one or more poison counters, instead you get one poison counter and you can't get additional poison counters this turn.\nExile Melira: Choose another target creature or artifact. When it's put into a graveyard this turn, return that card to the battlefield under its owner's control.","colors":["G","W"],"keywords":[],"cmc":2,"layout":"normal","power":"3","toughness":"3"}, {"name": "Lim-D\u00fbl's Hex", "mana_cost": "{1}{B}", "type_line": "Enchantment", "oracle_text": "At the beginning of your upkeep, for each player, this enchantment deals 1 damage to that player unless they pay {B} or {3}.", "colors": ["B"], "keywords": [], "cmc": 2, "layout": "normal"}, {"name": "Ancestral Knowledge", "mana_cost": "{1}{U}", "type_line": "Enchantment", "oracle_text": "Cumulative upkeep {1} (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)\nWhen this enchantment enters, look at the top ten cards of your library, then exile any number of them and put the rest back on top of your library in any order.\nWhen this enchantment leaves the battlefield, shuffle your library.", "colors": ["U"], "keywords": ["Cumulative upkeep"], "cmc": 2, "layout": "normal"}].map(x => [x.name, x]));
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b419-def-${++uid}`;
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

section('audit: the cards are read');
for (const n of Object.keys(CARDS)) {
  const p = scryfallToDefinition({ color_identity: [], ...CARDS[n] }), d = /Instant|Sorcery/.test(p.typeLine) ? { ...p, oracleText: castText(p.oracleText) } : p;
  const r = analyzeDefinitionSupport(d);
  // spell lines of an instant or sorcery are also listed as "Static:" by this quick check; the spell itself must be read
  const gaps = r.unsupported.filter(u => !/^Static: /.test(u));   // static lines are judged by the full audit (tools/rules-audit.mjs)
  check(n, !gaps.length && r.spell.supported, gaps.join(' | '));
}
const name = (t, c) => def(t, c).name;
const attackers = (t, who, c, defender = pid(t, 1)) => ev(t, { type: 'attackers-declared', controllerId: who, attackers: c.map(x => x.instanceId), defenders: [defender], amount: undefined });
const die = (t, c) => moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => ev(t, e) });
const yes = v => d => (d.kind === 'confirm' ? v : undefined);

section("Lim-Dûl's Hex");
for (const pays of [false, true]) {
  const t = base(3); card(t, "Lim-Dûl's Hex", 'battlefield'); for (let i = 0; i < 3; i++) land(t, 1);
  const a = t.P(0).life, b = t.P(1).life;
  ev(t, { type: 'upkeep', playerId: pid(t, 0), activePlayerId: pid(t, 0) });
  const log = []; flow(t, d => (/take 1 damage/.test(d.prompt || '') ? (pays && d.playerId === pid(t, 1) ? '{3}' : 'damage') : undefined), log);
  const tapped = t.P(1).deck.battlefield.filter(c => c.tapped).length;
  check(pays ? 'the player who pays {3} takes no damage' : 'both take 1', t.P(0).life === a - 1 && t.P(1).life === b - (pays ? 0 : 1) && tapped === (pays ? 3 : 0), `${a - t.P(0).life} ${b - t.P(1).life} tapped ${tapped} ${log.length}`);
}

section('Ancestral Knowledge');
{
  const t = base(); const cards = []; for (let i = 0; i < 11; i++) cards.unshift(deck(t, 0, `K${i}`));
  const a = card(t, 'Ancestral Knowledge'); const log = [];
  cast(t, a, d => { if (d.kind === 'arrange') return { top: d.cards.map(c => c.id), other: [] }; return d.kind === 'choose-many' && d.options.some(o => o.id === cards[0].instanceId) ? [cards[0].instanceId, cards[3].instanceId] : undefined; }, log);
  check('the two chosen are exiled, the rest stay in the library', zone(t, cards[0]) === 'exile' && zone(t, cards[3]) === 'exile' && zone(t, cards[1]) === 'library' && zone(t, cards[10]) === 'library', [zone(t, cards[0]), zone(t, cards[3]), zone(t, cards[1]), log.map(d => d.kind + ':' + d.prompt).join(';')].join());
}

section('Command the Stage');
for (const how of ['noncombat', 'combat', 'own', 'old']) {
  const t = base(); const s = card(t, 'Command the Stage', 'graveyard'); t.game.turnNumber = 5;
  ev(t, { type: 'damage-player', playerId: pid(t, how === 'own' ? 0 : 1), amount: 2, combat: how === 'combat' });
  t.game.turnNumber = how === 'old' ? 7 : 6;
  ev(t, { type: 'upkeep', playerId: pid(t, 1), activePlayerId: pid(t, 1) }); flow(t);
  check(`${how}: ${how === 'noncombat' ? 'returns to hand' : 'stays'}`, zone(t, s) === (how === 'noncombat' ? 'hand' : 'graveyard'), zone(t, s));
}
{ const t = base(); const w = bear(t, 0, 'Sage', 1, 1, { type: 'Token Creature — Wizard' }); now(t, w).token = true; const s = card(t, 'Command the Stage'); cast(t, s);
  const cadet = t.P(0).deck.battlefield.find(c => c.token && c.instanceId !== w.instanceId);
  check('a Cadet, and the other Wizard token gets the counter', cadet && counters(t, w, '+1/+1') === 1 && !Number(cadet.counters?.['+1/+1'] || 0), JSON.stringify([counters(t, w, '+1/+1'), cadet?.counters, compileEffectText(castText(CARDS['Command the Stage'].oracle_text), { sourceName: 'Command the Stage' }).effects])); }

section('Path of Mettle');
{
  const t = base(); const plain = bear(t, 1, 'Plain', 1, 1), flyer = bear(t, 1, 'Flyer', 1, 1, { text: 'Flying', keywords: ['Flying'] }), vig = bear(t, 1, 'Vigil', 1, 1, { text: 'Vigilance', keywords: ['Vigilance'] });
  const path = card(t, 'Path of Mettle // Metzali, Tower of Triumph'); cast(t, path);
  check('1 damage to creatures without those keywords only', zone(t, plain) === 'graveyard' && zone(t, flyer) === 'graveyard' && zone(t, vig) === 'battlefield', [zone(t, plain), zone(t, flyer), zone(t, vig)].join());
  const a = bear(t, 0, 'A', 2, 2, { text: 'Haste', keywords: ['Haste'] }), b = bear(t, 0, 'B', 2, 2), c = bear(t, 0, 'C', 2, 2, { text: 'First strike', keywords: ['First strike'] });
  attackers(t, pid(t, 0), [a, b]); flow(t);
  check('one such attacker is not enough', (now(t, path).activeFaceIndex || 0) === 0);
  attackers(t, pid(t, 0), [a, c]); flow(t);
  check('two such attackers transform it', now(t, path).activeFaceIndex === 1, String(now(t, path).activeFaceIndex));
  now(t, c).attackedTurn = t.game.turnNumber; now(t, path).tapped = false;
  const ab = parseActivatedAbilities(def(t, now(t, path))).findIndex(x => /at random/.test(x.text));
  const err = activate(t, path, ab);
  check('Metzali destroys a creature that attacked', !err && zone(t, c) === 'graveyard' && zone(t, a) === 'battlefield' && zone(t, b) === 'battlefield', `${ab} ${err} ${zone(t, c)}`);
}

section('Rhuk, Hexgold Nabber');
for (const how of ['attacks', 'dies', 'declined', 'unequipped']) {
  const t = base(); const rhuk = card(t, 'Rhuk, Hexgold Nabber', 'battlefield'); const v = bear(t, 0, 'Carrier', 2, 2);
  const blade = mk(t, 0, 'battlefield', SC('Blade', 'Artifact — Equipment', 'Equipped creature gets +1/+0.\nEquip {1}'));
  if (how !== 'unequipped') attach(t.game, blade.instanceId, v.instanceId);
  if (how === 'dies') die(t, v); else ev(t, { type: 'attacks', sourceId: v.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) });
  flow(t, yes(how !== 'declined'));
  const on = now(t, blade).attachedTo;
  check(how, how === 'attacks' || how === 'dies' ? on === rhuk.instanceId : on !== rhuk.instanceId, String(on));
}
{ const t = base(); const rhuk = card(t, 'Rhuk, Hexgold Nabber', 'battlefield'); const blade = mk(t, 0, 'battlefield', SC('Blade', 'Artifact — Equipment', 'Equip {1}')); attach(t.game, blade.instanceId, rhuk.instanceId);
  ev(t, { type: 'attacks', sourceId: rhuk.instanceId, controllerId: pid(t, 0), defenderId: pid(t, 1) }); const log = []; flow(t, undefined, log);
  check('Rhuk attacking does not trigger', !log.length); }

section('Myth Realized');
{
  const t = base(); const m = card(t, 'Myth Realized', 'battlefield'); now(t, m).counters = { lore: 3 };
  activate(t, m, 1);
  check('a 3/3 creature', /Creature/.test(def(t, m).typeLine) && /Monk/.test(def(t, m).typeLine) && effectivePower(now(t, m), def(t, m), t.game) === 3 && effectiveToughness(now(t, m), def(t, m), t.game) === 3, `${def(t, m).typeLine} ${def(t, m).power}`);
  now(t, m).counters.lore = 5;
  check('P/T follows the lore counters', effectivePower(now(t, m), def(t, m), t.game) === 5);
}

section('Unlucky Witness');
for (const land1 of [false, true]) {
  const t = base(); const w = card(t, 'Unlucky Witness', 'battlefield');
  const second = deck(t, 0, 'Second'); const first = mk(t, 0, 'library', land1 ? SC('Wastes', 'Land', '') : SC('First', 'Creature — Bear', '', { p: '1', t: '1', cost: '{1}', mv: 1 }));
  die(t, w); flow(t);
  check('both exiled and playable', zone(t, first) === 'exile' && now(t, first).playPermission && now(t, second).playPermission, [zone(t, first), zone(t, second)].join());
  const r = t.ctl.dispatch({ type: 'play', instanceId: first.instanceId }, t.as(0)); flow(t);
  check(`playing the ${land1 ? 'land' : 'spell'} takes the other permission away`, r.ok && zone(t, first) === 'battlefield' && !now(t, second).playPermission, `${r.error} ${zone(t, first)} ${JSON.stringify(now(t, second).playPermission)}`);
}

section('Brad Boimler');
{
  const t = base(); const b = card(t, 'Brad Boimler, Eager Ensign', 'battlefield'); const v = bear(t, 0, 'Mine', 2, 2), o = bear(t, 1, 'Theirs', 2, 2);
  const put = (c, k, n) => applyEffects(t.game, pid(t, 0), [{ kind: 'counter', bind: 'x', counter: k, amount: n }], { x: c.instanceId });
  put(v, 'charge', 1); check('before: one counter', counters(t, v, 'charge') === 1);
  ev(t, { type: 'tapped', sourceId: b.instanceId, controllerId: pid(t, 0) }); flow(t);
  put(v, '+1/+1', 2); put(v, 'oil', 1);
  check('one more of each kind', counters(t, v, '+1/+1') === 3 && counters(t, v, 'oil') === 2, JSON.stringify(now(t, v).counters));
  put(o, '+1/+1', 1); check("not on an opponent's permanent", counters(t, o, '+1/+1') === 1, String(counters(t, o, '+1/+1')));
  t.game.turnNumber++; put(v, 'time', 1); check('over next turn', counters(t, v, 'time') === 1);
}

section('Hulkling');
{
  const t = base(); const h = card(t, 'Hulkling, Young Avenger', 'battlefield'); const ox = bear(t, 1, 'Great Ox', 6, 6, { text: 'Trample', keywords: ['Trample'], type: 'Creature — Ox' });
  ev(t, { type: 'spell-cast', controllerId: pid(t, 0), typeLine: 'Instant', definitionId: 'x' }); flow(t, want(ox.instanceId));
  const d = def(t, h);
  check('a 4/4 Ox named Hulkling with flying, trample and the ability', d.name === 'Hulkling, Young Avenger' && /Ox/.test(d.typeLine) && effectivePower(now(t, h), d, t.game) === 4 && cardHasKeyword(now(t, h), d, 'flying', t.game) && cardHasKeyword(now(t, h), d, 'trample', t.game) && /noncreature spell/.test(d.oracleText), `${d.name} ${d.typeLine} ${d.power}`);
}

section('Vengeful Strangler');
{
  const t = base(); const s = card(t, 'Vengeful Strangler // Strangling Grasp', 'battlefield'); const v = bear(t, 1, 'Victim'), mine = bear(t, 0, 'Own');
  die(t, s); const log = []; flow(t, want(v.instanceId), log);
  check('returns as Strangling Grasp on the opponent creature', zone(t, s) === 'battlefield' && now(t, s).attachedTo === v.instanceId && now(t, s).activeFaceIndex === 1 && now(t, s).controllerId === pid(t, 0), `${zone(t, s)} ${now(t, s).attachedTo} ${now(t, s).activeFaceIndex}`);
  check('only their creature was offered', !log.some(d => (d.options || []).some(o => o.id === mine.instanceId)));
}
{
  const t = base(); const s = card(t, 'Vengeful Strangler // Strangling Grasp', 'battlefield'); const v = bear(t, 1, 'Victim'), rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact', '')), mine = bear(t, 0, 'Own'); const theirLand = land(t, 1);
  die(t, s); flow(t, want(v.instanceId));
  const a = t.P(0).life, b = t.P(1).life;
  ev(t, { type: 'upkeep', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); const log = []; flow(t, want(rock.instanceId), log);
  const asked = log.find(d => /sacrifice which/.test(d.prompt || ''));
  check("Grasp: the enchanted permanent's controller picks, sacrifices and loses 1 life", asked?.playerId === pid(t, 1) && zone(t, rock) === 'graveyard' && zone(t, mine) === 'battlefield' && t.P(1).life === b - 1 && t.P(0).life === a && !asked.options.some(o => o.id === theirLand.instanceId), `${zone(t, rock)} ${t.P(0).life - a} ${t.P(1).life - b}`);
}
{ const t = base(); const s = card(t, 'Vengeful Strangler // Strangling Grasp', 'battlefield'); die(t, s); flow(t); check('no target: stays in the graveyard', zone(t, s) === 'graveyard'); }

section('Charisma');
{
  const t = base(); const a = card(t, 'Charisma', 'battlefield'); const v = bear(t, 0, 'Charmer', 1, 1), o = bear(t, 1, 'Big', 3, 5);
  attach(t.game, a.instanceId, v.instanceId);
  ev(t, { type: 'damage-permanent', targetId: o.instanceId, sourceId: v.instanceId, amount: 1, controllerId: pid(t, 0) }); flow(t);
  check('gain control of the damaged creature', now(t, o).controllerId === pid(t, 0), String(now(t, o).controllerId));
  die(t, a); flow(t); effectivePower(now(t, v), def(t, v), t.game);
  check('it goes back when Charisma leaves', now(t, o).controllerId === pid(t, 1), String(now(t, o).controllerId));
}

section('Witness the Future');
{
  const t = base(); const g = mk(t, 1, 'graveyard', SC('Gone', 'Creature — Bear', '', { p: '1', t: '1' })); const s = card(t, 'Witness the Future');
  const hand = t.P(0).deck.hand.length; cast(t, s, want(pid(t, 1), g.instanceId));
  check('shuffled in, then one card to hand', zone(t, g) === 'library' && t.P(0).deck.hand.length === hand, `${zone(t, g)} ${t.P(0).deck.hand.length} ${hand}`);
}

section('Ego Drain');
for (const faerie of [false, true]) {
  const t = base(); if (faerie) bear(t, 0, 'Sprite', 1, 1, { type: 'Creature — Faerie' });
  const keep = mk(t, 0, 'hand', SC('Keep', 'Creature — Bear', '', { p: '1', t: '1' })), toss = mk(t, 0, 'hand', SC('Toss', 'Creature — Bear', '', { p: '1', t: '1' }));
  mk(t, 1, 'hand', SC('Their', 'Creature — Bear', '', { p: '1', t: '1' }));
  const s = card(t, 'Ego Drain'); cast(t, s, want(pid(t, 1), toss.instanceId));
  check(faerie ? 'with a Faerie nothing is exiled' : 'without one the chosen card is exiled', zone(t, toss) === (faerie ? 'hand' : 'exile') && zone(t, keep) === 'hand', [zone(t, toss), zone(t, keep)].join());
}

section('Runic Repetition');
{
  const t = base(); const fb = mk(t, 0, 'exile', SC('Think', 'Instant', 'Draw a card.\nFlashback {2}{U}')), no = mk(t, 0, 'exile', SC('Plain', 'Instant', 'Draw a card.')), theirs = mk(t, 1, 'exile', SC('Think2', 'Instant', 'Flashback {U}'));
  const s = card(t, 'Runic Repetition'); cast(t, s);
  check('only your own card with flashback comes back', zone(t, fb) === 'hand' && zone(t, no) === 'exile' && zone(t, theirs) === 'exile', [zone(t, fb), zone(t, no), zone(t, theirs)].join());
}

section('Melira, the Living Cure');
{
  const t = base(); const m = card(t, 'Melira, the Living Cure', 'battlefield');
  const give = (i, n) => applyEffects(t.game, pid(t, 1), [{ kind: 'player-counter', playerBind: 'p', counter: 'poison', amount: n }], { p: pid(t, i) });
  give(0, 5); check('five becomes one', t.P(0).poison === 1, String(t.P(0).poison));
  give(0, 2); check('no more this turn', t.P(0).poison === 1, String(t.P(0).poison));
  give(1, 3); check('opponents are not protected', t.P(1).poison === 3, String(t.P(1).poison));
  t.game.turnNumber++; give(0, 2); check('next turn: one again', t.P(0).poison === 2, String(t.P(0).poison));
  const v = bear(t, 0, 'Saved'); const err = activate(t, m, 0, want(v.instanceId));
  check('Melira is exiled as the cost', !err && zone(t, m) === 'exile', `${err} ${zone(t, m)}`);
  die(t, v); flow(t);
  check('the chosen creature comes back when it dies', zone(t, v) === 'battlefield', zone(t, v));
}
done();
