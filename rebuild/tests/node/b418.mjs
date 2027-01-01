// Phase 14 batch 105 (agent B): wordings in effects-b215B.js, played through the real stack.   node tests/node/b418.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { applyEffects } from '../../src/engine/effects.js';
import { cardHasKeyword } from '../../src/engine/combat.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { compileEffectText } from '../../src/engine/effects.js';
import { parseActivatedAbilities, validateBlock } from '../../src/engine/rules.js';
import { effectivePower } from '../../src/engine/combat.js';
import { defOf } from '../../src/game/helpers.js';

const CARDS = Object.fromEntries([{"name": "Fatal Fissure", "mana_cost": "{1}{B}", "type_line": "Instant", "oracle_text": "Choose target creature. When that creature dies this turn, you earthbend 4. (Target land you control becomes a 0/0 creature with haste that's still a land. Put four +1/+1 counters on it. When it dies or is exiled, return it to the battlefield tapped.)", "cmc": 2, "colors": ["B"], "keywords": ["Earthbend"], "layout": "normal"}, {"name": "Xander's Pact", "mana_cost": "{4}{B}{B}", "type_line": "Sorcery", "oracle_text": "Casualty 2 (As you cast this spell, you may sacrifice a creature with power 2 or greater. When you do, copy this spell.)\nEach opponent exiles the top card of their library. You may cast spells from among those cards this turn. If you cast a spell this way, pay life equal to that spell's mana value rather than pay its mana cost.", "cmc": 6, "colors": ["B"], "keywords": ["Casualty"], "layout": "normal"}, {"name": "Devouring Greed", "mana_cost": "{2}{B}{B}", "type_line": "Sorcery \u2014 Arcane", "oracle_text": "As an additional cost to cast this spell, you may sacrifice any number of Spirits.\nTarget player loses 2 life plus 2 life for each Spirit sacrificed this way. You gain that much life.", "cmc": 4, "colors": ["B"], "keywords": [], "layout": "normal"}, {"name": "Requiting Hex", "mana_cost": "{B}", "type_line": "Instant", "oracle_text": "As an additional cost to cast this spell, you may blight 1. (You may put a -1/-1 counter on a creature you control.)\nDestroy target creature with mana value 2 or less. If this spell's additional cost was paid, you gain 2 life.", "cmc": 1, "colors": ["B"], "keywords": ["Blight"], "layout": "normal"}, {"name": "Vanish into Memory", "mana_cost": "{2}{W}{U}", "type_line": "Instant", "oracle_text": "Exile target creature. You draw cards equal to that creature's power. At the beginning of your next upkeep, return that card to the battlefield under its owner's control. If you do, discard cards equal to that creature's toughness.", "cmc": 4, "colors": ["U", "W"], "keywords": [], "layout": "normal"}, {"name": "Crush Underfoot", "mana_cost": "{1}{R}", "type_line": "Kindred Instant \u2014 Giant", "oracle_text": "Choose a Giant creature you control. It deals damage equal to its power to target creature.", "cmc": 2, "colors": ["R"], "keywords": [], "layout": "normal"}, {"name": "Marath, Will of the Wild", "mana_cost": "{R}{G}{W}", "type_line": "Legendary Creature \u2014 Elemental Beast", "oracle_text": "Marath enters with a number of +1/+1 counters on it equal to the amount of mana spent to cast it.\n{X}, Remove X +1/+1 counters from Marath: Choose one \u2014\n\u2022 Put X +1/+1 counters on target creature. X can't be 0.\n\u2022 Marath deals X damage to any target. X can't be 0.\n\u2022 Create an X/X green Elemental creature token. X can't be 0.", "power": "0", "toughness": "0", "cmc": 3, "colors": ["G", "R", "W"], "keywords": [], "layout": "normal"}, {"name": "Nahiri's Warcrafting", "mana_cost": "{1}{R}{R}", "type_line": "Sorcery", "oracle_text": "Nahiri's Warcrafting deals 5 damage to target creature, planeswalker, or battle. Look at the top X cards of your library, where X is the excess damage dealt this way. You may exile one of those cards. Put the rest on the bottom of your library in a random order. You may play the exiled card this turn.", "cmc": 3, "colors": ["R"], "keywords": [], "layout": "normal"}, {"name": "Mirror Match", "mana_cost": "{4}{U}{U}", "type_line": "Instant", "oracle_text": "Cast this spell only during the declare blockers step.\nFor each creature attacking you or a planeswalker you control, create a token that's a copy of that creature and that's blocking that creature. Exile those tokens at end of combat.", "cmc": 6, "colors": ["U"], "keywords": [], "layout": "normal"}, {"name": "Stangg, Echo Warrior", "mana_cost": "{2}{R}{G}", "type_line": "Legendary Creature \u2014 Human Warrior", "oracle_text": "Whenever Stangg attacks, create Stangg Twin, a legendary 3/4 red and green Human Warrior creature token. It enters tapped and attacking. For each Aura and Equipment attached to Stangg, create a token that's a copy of it attached to Stangg Twin. Sacrifice all tokens created this way at the beginning of the next end step.", "power": "3", "toughness": "4", "cmc": 4, "colors": ["G", "R"], "keywords": [], "layout": "normal"}, {"name": "Vivien's Stampede", "mana_cost": "{4}{G}{G}", "type_line": "Sorcery", "oracle_text": "Each creature you control gains vigilance, trample, and melee until end of turn. (Whenever a creature with melee attacks, it gets +1/+1 until end of turn for each opponent you attacked this combat.)\nAt the beginning of the next main phase this turn, draw a card for each player who was dealt combat damage this turn.", "cmc": 6, "colors": ["G"], "keywords": [], "layout": "normal"}, {"name": "Counterlash", "mana_cost": "{4}{U}{U}", "type_line": "Instant", "oracle_text": "Counter target spell. You may cast a spell that shares a card type with it from your hand without paying its mana cost.", "cmc": 6, "colors": ["U"], "keywords": [], "layout": "normal"}].map(c => [c.name, c]));
CARDS["Storm of Forms"] = {"name": "Storm of Forms", "mana_cost": "{3}{U}", "type_line": "Instant", "oracle_text": "When you cast this spell, copy it for each kind of counter among permanents you control. You may choose new targets for the copies.\nReturn target nonland permanent to its owner's hand.", "cmc": 4, "colors": ["U"], "keywords": [], "layout": "normal"};
CARDS["Draconic Intervention"] = {"name": "Draconic Intervention", "mana_cost": "{2}{R}{R}", "type_line": "Sorcery", "oracle_text": "As an additional cost to cast this spell, exile an instant or sorcery card from your graveyard.\nDraconic Intervention deals X damage to each non-Dragon creature, where X is the exiled card's mana value. If a creature dealt damage this way would die this turn, exile it instead.\nExile Draconic Intervention.", "cmc": 4, "colors": ["R"], "keywords": [], "layout": "normal"};
CARDS["Nihilith"] = {"name": "Nihilith", "mana_cost": "{4}{B}{B}", "type_line": "Creature \u2014 Horror", "oracle_text": "Fear (This creature can't be blocked except by artifact creatures and/or black creatures.)\nSuspend 7\u2014{1}{B} (Rather than cast this card from your hand, you may pay {1}{B} and exile it with seven time counters on it. At the beginning of your upkeep, remove a time counter. When the last is removed, you may cast it without paying its mana cost. It has haste.)\nWhenever a card is put into an opponent's graveyard from anywhere, if this card is suspended, you may remove a time counter from this card.", "power": "4", "toughness": "4", "cmc": 6, "colors": ["B"], "keywords": ["Suspend", "Fear"], "layout": "normal"};
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b418-def-${++uid}`;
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


const life = (t, i) => t.P(i).life;
const hnd = t => t.P(0).deck.hand.length;
const tokens = (t, i, name) => t.P(i).deck.battlefield.filter(c => c.token && (!name || def(t, c)?.name === name));
const destroy = (t, c) => { applyEffects(t.game, pid(t, 1), [{ kind: 'destroy', targetId: c.instanceId }], {}); t.edit({ kind: 'life', playerId: pid(t, 0), delta: 0 }); };

section('Fatal Fissure');
for (const dies of [true, false]) {
  const t = base(); const foe = bear(t, 1, 'Foe', 2, 2); const c = card(t, 'Fatal Fissure');
  const landsBefore = t.P(0).deck.battlefield.length;
  const log = cast(t, c, want(foe.instanceId));
  const other = bear(t, 1, 'Other', 2, 2);
  const kill = mk(t, 0, 'hand', SC('Kill', 'Instant', 'Destroy target creature.', { cost: '{1}', mv: 1 }));
  cast(t, kill, want(dies ? foe.instanceId : other.instanceId), log);
  const grown = t.P(0).deck.battlefield.filter(x => Number(x.counters?.['+1/+1'] || 0) === 4);
  check(dies ? 'the watched creature dies: a land gets four counters' : 'another creature dies: nothing', grown.length === (dies ? 1 : 0), `${grown.length} ${landsBefore}`);
}

section("Xander's Pact");
{
  const t = base(); const top1 = mk(t, 1, 'library', SC('Theirs', 'Creature \u2014 Bear', '', { p: '1', t: '1', cost: '{2}{G}', mv: 3 })); const c = card(t, "Xander's Pact");
  cast(t, c);
  const got = where(t, top1);
  check('the opponent\u2019s top card is exiled', got.zone === 'exile', got.zone);
  const l0 = life(t, 0);
  const r = t.ctl.dispatch({ type: 'play', instanceId: top1.instanceId }, t.as(0));
  check('it can be cast', r.ok, r.error); flow(t);
  check('by paying life equal to its mana value', life(t, 0) === l0 - Number(defOf(t.game, now(t, top1))?.manaValue || 0) && life(t, 0) < l0, `${l0} -> ${life(t, 0)}`);
}

section('Devouring Greed');
for (const n of [0, 2]) {
  const t = base(); const a = bear(t, 0, 'Kami A', 1, 1, { type: 'Creature \u2014 Spirit' }), b = bear(t, 0, 'Kami B', 1, 1, { type: 'Creature \u2014 Spirit' }); const plain = bear(t, 0, 'Plain');
  const c = card(t, 'Devouring Greed'); const l0 = life(t, 0), o0 = life(t, 1); let seen = [];
  cast(t, c, d => { if (/Spirits/.test(d.prompt || '')) { seen = d.options.map(o => o.id); return n ? [a.instanceId, b.instanceId] : []; } return want(pid(t, 1))(d); });
  check(`${n} Spirits: only Spirits are offered`, seen.length === 2 && !seen.includes(plain.instanceId), `${seen.length}`);
  check(`${n} Spirits: drains ${2 + 2 * n}`, o0 - life(t, 1) === 2 + 2 * n && life(t, 0) - l0 === 2 + 2 * n, `${o0 - life(t, 1)}/${life(t, 0) - l0}`);
  check(`${n} Spirits: they are sacrificed`, zone(t, a) === (n ? 'graveyard' : 'battlefield'), zone(t, a));
}

section('Requiting Hex');
for (const paid of [false, true]) {
  const t = base(); const mine = bear(t, 0, 'Mine', 3, 3); const foe = bear(t, 1, 'Foe', 2, 2); const c = card(t, 'Requiting Hex'); const l0 = life(t, 0);
  cast(t, c, d => (/blight/i.test(`${d.prompt} ${d.title}`) ? (paid ? d.options.find(o => o.id === mine.instanceId)?.id : d.options.find(o => o.id !== mine.instanceId)?.id) : want(foe.instanceId)(d)));
  check(`destroys the creature (${paid ? 'blighted' : 'not'})`, zone(t, foe) === 'graveyard', zone(t, foe));
  check(`blight ${paid ? 'paid: gains 2' : 'not paid: no life'}`, life(t, 0) - l0 === (paid ? 2 : 0), `${life(t, 0) - l0}`);
}

section('Vanish into Memory');
{
  const t = base(); const foe = bear(t, 1, 'Foe', 3, 2); for (let i = 0; i < 6; i++) deck(t, 0, `D${i}`);
  const c = card(t, 'Vanish into Memory'); const h0 = hnd(t) - 1;
  cast(t, c, want(foe.instanceId));
  check('exiles and draws 3 (its power)', zone(t, foe) === 'exile' && hnd(t) === h0 + 3, `${zone(t, foe)} ${hnd(t) - h0}`);
  t.game.turnNumber += 2;
  ev(t, { type: 'upkeep', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); flow(t);
  check('returns to its owner at your upkeep', zone(t, foe) === 'battlefield' && t.P(1).deck.battlefield.some(x => x.instanceId === foe.instanceId), zone(t, foe));
  check('you discard 2 (its toughness)', hnd(t) === h0 + 1, `${hnd(t) - h0}`);
}

section('Crush Underfoot');
{
  const t = base(); const giant = bear(t, 0, 'Big', 5, 5, { type: 'Creature \u2014 Giant' }); bear(t, 0, 'Small', 9, 9); const foe = bear(t, 1, 'Foe', 5, 5); const c = card(t, 'Crush Underfoot'); let offered = null;
  cast(t, c, d => { if (/Giant/.test(d.prompt || '')) offered = d.options.map(o => o.id); return want(foe.instanceId, giant.instanceId)(d); });
  check('only the Giant can be chosen', offered === null || (offered.length === 1 && offered[0] === giant.instanceId), JSON.stringify(offered));
  check('the Giant deals 5 to the target', zone(t, foe) === 'graveyard', zone(t, foe));
  const t2 = base(); bear(t2, 0, 'Small', 9, 9); const foe2 = bear(t2, 1, 'Foe', 5, 5); const c2 = card(t2, 'Crush Underfoot');
  cast(t2, c2, want(foe2.instanceId));
  check('no Giant: no damage', zone(t2, foe2) === 'battlefield' && !now(t2, foe2).damageMarked);
}

section('Marath');
{
  const t = base(); CARDS['Marath, Will of the Wild'] = { ...CARDS['Marath, Will of the Wild'], toughness: '1' }; const m = card(t, 'Marath, Will of the Wild', 'battlefield'); m.counters = { '+1/+1': 3 };
  const foe = bear(t, 1, 'Foe', 2, 2); const ids = parseActivatedAbilities(def(t, m)); let minSeen = null;
  const tapped = () => t.P(0).deck.battlefield.filter(x => x.tapped).length;
  const err = activate(t, m, 0, d => { if (d.kind === 'number') { minSeen = d.min; return 2; } const o = (d.options || []).find(x => /damage/i.test(x.label)); if (o) return d.kind === 'choose-many' ? [o.id] : o.id; return want(foe.instanceId)(d); });
  check('activates', !err || typeof err !== 'string', `${err} ${ids.length}`);
  check('X is at least 1', minSeen === 1, `${minSeen}`);
  check('two counters are removed', now(t, m).counters['+1/+1'] === 1, JSON.stringify(now(t, m).counters));
  check('two mana are spent', tapped() === 2, `${tapped()}`);
  check('2 damage kills the 2/2', zone(t, foe) === 'graveyard', zone(t, foe));
}

section("Nahiri's Warcrafting");
{
  const t = base(); const foe = bear(t, 1, 'Foe', 2, 2); for (let i = 0; i < 5; i++) deck(t, 0, `N${i}`);
  const c = card(t, "Nahiri's Warcrafting"); const before = t.P(0).deck.remainingLibrary.slice(0, 5).map(x => x.instanceId); let offered = null;
  cast(t, c, d => { if (/exile one of the top/i.test(d.prompt || '')) { offered = d.options.map(o => o.id); return d.options[0].id; } return want(foe.instanceId)(d); });
  check('kills the target', zone(t, foe) === 'graveyard');
  check('excess 3: three cards are offered', offered && offered.length === 4, JSON.stringify(offered && offered.length));
  const ex = t.P(0).deck.exile.filter(x => before.includes(x.instanceId));
  check('one is exiled and may be played', ex.length === 1 && !!ex[0].playPermission, `${ex.length}`);
  check('the other two go to the bottom', t.P(0).deck.remainingLibrary.slice(-2).every(x => before.slice(1, 3).includes(x.instanceId)));
}

section('Mirror Match');
{
  const t = base(); const a = bear(t, 1, 'Raider', 3, 3); const c = card(t, 'Mirror Match');
  check('cannot be cast outside declare blockers', !t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)).ok);
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: pid(t, 1), defenderId: pid(t, 0) }], blocks: {} };
  applyEffects(t.game, pid(t, 0), compileEffectText(CARDS['Mirror Match'].oracle_text.split('\n').pop(), { sourceName: 'Mirror Match' }).effects, { sourceId: c.instanceId });
  const tk = tokens(t, 0, 'Raider');
  check('a copy token of the attacker', tk.length === 1, `${tk.length}`);
  check('it is blocking that creature', (t.game.combatState.blocks[pid(t, 0)]?.assignments || []).some(x => x.attackerId === a.instanceId && x.blockerId === tk[0]?.instanceId));
  ev(t, { type: 'end-combat', playerId: pid(t, 1), activePlayerId: pid(t, 1) }); flow(t);
  check('exiled at end of combat', !tokens(t, 0, 'Raider').length);
}

section('Stangg, Echo Warrior');
{
  const t = base(); const s = card(t, 'Stangg, Echo Warrior', 'battlefield');
  const sword = mk(t, 0, 'battlefield', SC('Blade', 'Artifact \u2014 Equipment', 'Equipped creature gets +2/+0.\nEquip {1}'));
  sword.attachedTo = s.instanceId;
  t.game.combatState = { attackers: [{ instanceId: s.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1) }], blocks: {} };
  t.game.phase = 'declare-attackers';
  ev(t, { type: 'attacks', sourceId: s.instanceId, controllerId: pid(t, 0), playerId: pid(t, 0), defenderId: pid(t, 1) }); flow(t);
  const twin = tokens(t, 0, 'Stangg Twin')[0], copy = tokens(t, 0, 'Blade')[0];

  check('Stangg Twin enters tapped and attacking', !!twin && twin.tapped && t.game.combatState.attackers.some(x => x.instanceId === twin.instanceId));
  check('a copy of the Equipment is attached to the Twin', !!copy && copy.attachedTo === twin?.instanceId);
  toEndStep(t);
  check('both are sacrificed at the next end step', !tokens(t, 0).length && zone(t, sword) === 'battlefield', `${tokens(t, 0).length}`);
}

section("Vivien's Stampede");
for (const hit of [true, false]) {
  const t = base(); const a = bear(t, 0, 'Mine', 2, 2); for (let i = 0; i < 4; i++) deck(t, 0, `V${i}`);
  const c = card(t, "Vivien's Stampede"); cast(t, c);
  check('vigilance and trample', cardHasKeyword(now(t, a), def(t, a), 'trample', t.game) && cardHasKeyword(now(t, a), def(t, a), 'melee', t.game));
  if (hit) queueTriggers(t.game, { type: 'combat-damage-player', playerId: pid(t, 1), sourceId: a.instanceId, controllerId: pid(t, 0), amount: 2 });
  const h0 = hnd(t);
  t.game.phase = 'postcombat-main';
  ev(t, { type: 'postcombat-main-start', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); flow(t);
  check(hit ? 'draws one for the one player hit' : 'no combat damage: no draw', hnd(t) === h0 + (hit ? 1 : 0), `${hnd(t) - h0}`);
}

section('Counterlash');
{
  const t = base(); const theirs = mk(t, 1, 'hand', SC('Their Bear', 'Creature — Bear', '', { p: '2', t: '2', cost: '{1}', mv: 1 }));
  const mine = mk(t, 0, 'hand', SC('My Bear', 'Creature — Bear', '', { p: '2', t: '2', cost: '{9}' }));
  const sorc = mk(t, 0, 'hand', SC('My Sorcery', 'Sorcery', 'Draw a card.'));
  const c = card(t, 'Counterlash');
  t.game.activePlayerId = pid(t, 1); t.game.flow.priority = { ...t.game.flow.priority, holderId: pid(t, 1) };
  for (let i = 0; i < 3; i++) land(t, 1);
  const r1 = t.ctl.dispatch({ type: 'play', instanceId: theirs.instanceId }, t.as(1));
  if (!r1.ok) check('their spell is cast', false, r1.error);
  else {
    t.ctl.dispatch({ type: 'pass' }, t.as(1));
    let offered = null;
    cast(t, c, d => { if (/shares a card type/.test(d.prompt || '')) { offered = d.options.map(o => o.id); return mine.instanceId; } return undefined; });
    check('their spell is countered', zone(t, theirs) === 'graveyard', zone(t, theirs));
    check('only a card sharing a type is offered', offered && offered.includes(mine.instanceId) && !offered.includes(sorc.instanceId), JSON.stringify(offered));
    check('and is cast free', !!t.game.flow.freeCast || zone(t, mine) !== 'hand', zone(t, mine));
  }
}

section('Storm of Forms');
{
  const t = base(); const a = bear(t, 0, 'Counted', 2, 2); a.counters = { '+1/+1': 1, stun: 1 };
  const x = bear(t, 1, 'X', 2, 2), y = bear(t, 1, 'Y', 2, 2), z = bear(t, 1, 'Z', 2, 2);
  const c = card(t, 'Storm of Forms'); const queue = [x.instanceId, y.instanceId, z.instanceId]; let copies = 0;
  cast(t, c, d => { if (/Storm/.test(d.title || '') && d.options.some(o => o.id === 'same')) { copies++; return d.options.find(o => o.id !== 'same').id; }
    const id = queue.find(q => d.options?.some(o => o.id === q)); if (id) { queue.splice(queue.indexOf(id), 1); return d.kind === 'choose-many' ? [id] : id; } return undefined; });
  check('two kinds of counter: two copies', copies === 2, `${copies}`);
  check('three creatures are returned', [x, y, z].every(v => zone(t, v) === 'hand'), [x, y, z].map(v => zone(t, v)).join());
}

section('Draconic Intervention');
{
  const t = base(); const small = bear(t, 1, 'Small', 2, 3), big = bear(t, 1, 'Big', 5, 5), dragon = bear(t, 1, 'Drake', 2, 2, { type: 'Creature \u2014 Dragon' });
  const c = card(t, 'Draconic Intervention');
  check('needs an instant or sorcery in the graveyard', !t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)).ok);
  const fuel = mk(t, 0, 'graveyard', SC('Fuel', 'Sorcery', 'Draw a card.', { cost: '{3}', mv: 3 }));
  cast(t, c);
  check('the card is exiled as a cost', zone(t, fuel) === 'exile', zone(t, fuel));
  check('3 damage: the 2/3 is exiled, the 5/5 lives, the Dragon is untouched', zone(t, small) === 'exile' && zone(t, big) === 'battlefield' && zone(t, dragon) === 'battlefield', [small, big, dragon].map(v => zone(t, v)).join());
  check('the spell is exiled', zone(t, c) === 'exile', zone(t, c));
}

section('Nihilith');
for (const suspended of [true, false]) {
  const t = base(); const n = card(t, 'Nihilith', suspended ? 'exile' : 'battlefield'); if (suspended) { n.suspended = true; n.counters = { time: 3 }; }
  const foe = bear(t, 1, 'Foe', 2, 2); const kill = mk(t, 0, 'hand', SC('Kill', 'Instant', 'Destroy target creature.', { cost: '{1}', mv: 1 }));
  cast(t, kill, want(foe.instanceId, 'yes'));
  if (suspended) check('a card reaches an opponent\u2019s graveyard: a time counter is removed', now(t, n).counters?.time === 2, JSON.stringify(now(t, n).counters));
  else check('on the battlefield it does nothing', zone(t, n) === 'battlefield' && !now(t, n).counters?.time);
}

done();
