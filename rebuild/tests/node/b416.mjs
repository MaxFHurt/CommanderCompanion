// Phase 14 batch 104 (agent C): wordings in effects-b214C.js, played through the real stack.   node tests/node/b416.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { compileEffectText } from '../../src/engine/effects.js';
import { parseActivatedAbilities, validateBlock } from '../../src/engine/rules.js';
import { effectivePower } from '../../src/engine/combat.js';
import { defOf } from '../../src/game/helpers.js';

const CARDS = Object.fromEntries([{"name": "Mutant's Prey", "mana_cost": "{G}", "type_line": "Instant", "oracle_text": "Target creature you control with a +1/+1 counter on it fights target creature an opponent controls. (Each deals damage equal to its power to the other.)", "colors": ["G"], "keywords": ["Fight"], "cmc": 1.0, "layout": "normal"}, {"name": "Embiggen", "mana_cost": "{G}", "type_line": "Instant", "oracle_text": "Until end of turn, target non-Brushwagg creature gets +1/+1 for each supertype, card type, and subtype it has.", "colors": ["G"], "keywords": [], "cmc": 1.0, "layout": "normal"}, {"name": "The Elderspell", "mana_cost": "{B}{B}", "type_line": "Sorcery", "oracle_text": "Destroy any number of target planeswalkers. Choose a planeswalker you control. Put two loyalty counters on it for each planeswalker destroyed this way.", "colors": ["B"], "keywords": [], "cmc": 2.0, "layout": "normal"}, {"name": "Lifeline", "mana_cost": "{5}", "type_line": "Artifact", "oracle_text": "Whenever a creature dies, if another creature is on the battlefield, return the first card to the battlefield under its owner's control at the beginning of the next end step.", "colors": [], "keywords": [], "cmc": 5.0, "layout": "normal"}, {"name": "Herald of the Forgotten", "mana_cost": "{6}{W}{W}", "type_line": "Creature \u2014 Cat Beast", "oracle_text": "Flying\nWhen this creature enters, if you cast it, return any number of target permanent cards with cycling abilities from your graveyard to the battlefield.", "colors": ["W"], "keywords": ["Flying"], "cmc": 8.0, "layout": "normal", "power": "6", "toughness": "6"}, {"name": "Scout for Survivors", "mana_cost": "{2}{W}", "type_line": "Sorcery", "oracle_text": "Return up to three target creature cards with total mana value 3 or less from your graveyard to the battlefield. Put a +1/+1 counter on each of them.", "colors": ["W"], "keywords": [], "cmc": 3.0, "layout": "normal"}, {"name": "Lodestone Bauble", "mana_cost": "{0}", "type_line": "Artifact", "oracle_text": "{1}, {T}, Sacrifice this artifact: Put up to four target basic land cards from a player's graveyard on top of their library in any order. That player draws a card at the beginning of the next turn's upkeep.", "colors": [], "keywords": [], "cmc": 0.0, "layout": "normal"}, {"name": "Tatsunari, Toad Rider", "mana_cost": "{2}{B}", "type_line": "Legendary Creature \u2014 Human Ninja", "oracle_text": "Whenever you cast an enchantment spell, if you don't control a creature named Keimi, create Keimi, a legendary 3/3 black and green Frog creature token with \"Whenever you cast an enchantment spell, each opponent loses 1 life and you gain 1 life.\"\n{1}{G/U}: Tatsunari and target Frog you control can't be blocked this turn except by creatures with flying or reach.", "colors": ["B"], "keywords": [], "cmc": 3.0, "layout": "normal", "power": "3", "toughness": "3"}, {"name": "Cheering Crowd", "mana_cost": "{1}{R/G}", "type_line": "Creature \u2014 Human Citizen", "oracle_text": "At the beginning of each player's first main phase, that player may put a +1/+1 counter on this creature. If they do, they add {C} for each counter on it.", "colors": ["G", "R"], "keywords": [], "cmc": 2.0, "layout": "normal", "power": "2", "toughness": "2"}, {"name": "Sister of Silence", "mana_cost": "{4}{U}", "type_line": "Creature \u2014 Human Knight", "oracle_text": "Flash\nPsychic Abomination \u2014 When this creature enters, counter target instant spell, sorcery spell, activated ability, or triggered ability.", "colors": ["U"], "keywords": ["Psychic Abomination", "Flash"], "cmc": 5.0, "layout": "normal", "power": "3", "toughness": "3"}, {"name": "Deliver Unto Evil", "mana_cost": "{2}{B}", "type_line": "Sorcery", "oracle_text": "Choose up to four target cards in your graveyard. If you control a Bolas planeswalker, return those cards to your hand. Otherwise, an opponent chooses two of them. Leave the chosen cards in your graveyard and put the rest into your hand.\nExile Deliver Unto Evil.", "colors": ["B"], "keywords": [], "cmc": 3.0, "layout": "normal"}, {"name": "Boneyard Parley", "mana_cost": "{5}{B}{B}", "type_line": "Sorcery", "oracle_text": "Exile up to five target creature cards from graveyards. An opponent separates those cards into two piles. Put all cards from the pile of your choice onto the battlefield under your control and the rest into their owners' graveyards.", "colors": ["B"], "keywords": [], "cmc": 7.0, "layout": "normal"}, {"name": "Multiple Choice", "mana_cost": "{X}{U}", "type_line": "Sorcery", "oracle_text": "If X is 1, scry 1, then draw a card.\nIf X is 2, you may choose a player. They return a creature they control to its owner's hand.\nIf X is 3, create a 4/4 blue and red Elemental creature token.\nIf X is 4 or more, do all of the above.", "colors": ["U"], "keywords": ["Scry"], "cmc": 1.0, "layout": "normal"}, {"name": "Jailbreak", "mana_cost": "{1}{W}", "type_line": "Sorcery", "oracle_text": "Return target permanent card in an opponent's graveyard to the battlefield under their control. When that permanent enters, return up to one target permanent card with equal or lesser mana value from your graveyard to the battlefield.", "colors": ["W"], "keywords": [], "cmc": 2.0, "layout": "normal"}, {"name": "Fighting Chance", "mana_cost": "{R}", "type_line": "Instant", "oracle_text": "For each blocking creature, flip a coin. If you win the flip, prevent all combat damage that would be dealt by that creature this turn.", "colors": ["R"], "keywords": [], "cmc": 1.0, "layout": "normal"}, {"name": "You've Been Caught Stealing", "mana_cost": "{1}{R}", "type_line": "Sorcery", "oracle_text": "Choose one \u2014\n\u2022 Threaten the Merchant \u2014 Each creature blocks this turn if able.\n\u2022 Bribe the Guards \u2014 You create a Treasure token for each opponent who was dealt damage this turn. (It's an artifact with \"{T}, Sacrifice this token: Add one mana of any color.\")", "colors": ["R"], "keywords": ["Bribe the Guards", "Treasure", "Threaten the Merchant"], "cmc": 2.0, "layout": "normal"}, {"name": "Xira, the Golden Sting", "mana_cost": "{1}{B}{R}{G}", "type_line": "Legendary Creature \u2014 Insect Assassin", "oracle_text": "Flying, haste\nWhenever Xira attacks, put an egg counter on another target creature without an egg counter on it. When that creature dies, if it has an egg counter on it, draw a card and create a 1/1 black Insect creature token with flying.", "colors": ["B", "G", "R"], "keywords": ["Flying", "Haste"], "cmc": 4.0, "layout": "normal", "power": "3", "toughness": "3"}, {"name": "Kinzu of the Bleak Coven", "mana_cost": "{4}{B}", "type_line": "Legendary Creature \u2014 Phyrexian Vampire", "oracle_text": "Flying\nWhenever another nontoken creature you control dies, you may pay 2 life and exile it. If you do, create a token that's a copy of that creature, except it's 1/1 and has toxic 1. (Players dealt combat damage by it also get a poison counter.)", "colors": ["B"], "keywords": ["Flying"], "cmc": 5.0, "layout": "normal", "power": "5", "toughness": "4"}].map(x => [x.name, x]));
let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.mv ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition({ color_identity: [], ...scry }), id = `b416-def-${++uid}`;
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
  const a = analyzeDefinitionSupport(scryfallToDefinition({ color_identity: [], ...CARDS[n] }));
  check(`${n} is automatic`, a.supported ?? a.automated ?? !(a.gaps || []).length, JSON.stringify(a.gaps || a.unsupported || a));
}
const gy = (t, i, name, type = 'Creature — Bear', x = {}) => mk(t, i, 'graveyard', SC(name, type, x.text || '', { p: '2', t: '2', mv: x.mv ?? 2, cost: x.cost || '{2}', ...x }));
const die = (t, c) => { t.edit({ kind: 'move', instanceId: c.instanceId, to: 'graveyard' }); };

section("Mutant's Prey");
{
  const t = base(); const mine = bear(t, 0, 'Mine', 3, 3), plain = bear(t, 0, 'Plain', 3, 3), theirs = bear(t, 1, 'Theirs', 2, 2);
  now(t, mine).counters = { '+1/+1': 1 };
  const log = []; cast(t, card(t, "Mutant's Prey"), want(mine.instanceId, theirs.instanceId), log);
  const first = log.find(d => d.options?.some(o => o.id === mine.instanceId));
  check('only the creature with a counter can be chosen', first && !first.options.some(o => o.id === plain.instanceId), JSON.stringify(first?.options?.map(o => o.label)));
  check('they fight', zone(t, theirs) === 'graveyard' && zone(t, mine) === 'battlefield' && now(t, mine).damageMarked === 2, [zone(t, theirs), now(t, mine)?.damageMarked].join());
}

section('Embiggen');
{
  const t = base(); const x = mk(t, 0, 'battlefield', SC('Old One', 'Legendary Artifact Creature — Human Wizard', '', { p: '1', t: '1' }));
  const brush = mk(t, 0, 'battlefield', SC('Brush', 'Creature — Brushwagg', '', { p: '1', t: '1' }));
  const log = []; cast(t, card(t, 'Embiggen'), want(x.instanceId), log);
  check('a Brushwagg cannot be chosen', !log.some(d => d.options?.some(o => o.id === brush.instanceId)));
  check('+5/+5 (legendary, artifact, creature, Human, Wizard)', effectivePower(now(t, x), def(t, x), t.game) === 6, String(effectivePower(now(t, x), def(t, x), t.game)));
}

section('The Elderspell');
{
  const t = base(); const pw = (i, n) => { const c = mk(t, i, 'battlefield', { ...SC(n, 'Legendary Planeswalker — Test', '+1: Draw a card.'), loyalty: '3' }); c.counters = { loyalty: 3 }; return c; };
  const a = pw(1, 'Foe One'), b = pw(1, 'Foe Two'), mine = pw(0, 'My Walker');
  cast(t, card(t, 'The Elderspell'), d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : undefined));
  check('both destroyed, four loyalty added to yours', zone(t, a) === 'graveyard' && zone(t, b) === 'graveyard' && counters(t, mine, 'loyalty') === 7, [zone(t, a), zone(t, b), counters(t, mine, 'loyalty')].join());
}

section('Lifeline');
{
  const t = base(); card(t, 'Lifeline', 'battlefield'); const v = bear(t, 1, 'Victim'); bear(t, 0, 'Other');
  die(t, v); flow(t); check('still dead before the end step', zone(t, v) === 'graveyard', zone(t, v));
  toEndStep(t); check('it returns under its owner\u2019s control', zone(t, v) === 'battlefield' && where(t, v).i === 1, [zone(t, v), where(t, v).i].join());
}
{
  const t = base(); card(t, 'Lifeline', 'battlefield'); const v = bear(t, 1, 'Alone');
  die(t, v); flow(t); toEndStep(t); check('no other creature: it stays dead', zone(t, v) === 'graveyard', zone(t, v));
}

section('Herald of the Forgotten');
{
  const t = base(); const cyc = gy(t, 0, 'Cycler', 'Creature — Bear', { text: 'Cycling {2}', keywords: ['Cycling'] }), no = gy(t, 0, 'NoCycle');
  const aura = gy(t, 0, 'Cycling Wings', 'Enchantment — Aura', { text: 'Enchant creature\nCycling {2}', keywords: ['Cycling', 'Enchant'] });
  const h = card(t, 'Herald of the Forgotten'); const host = bear(t, 0, 'Host');
  const log = []; cast(t, h, d => (d.kind === 'choose-many' ? d.options.map(o => o.id) : want(host.instanceId)(d)), log);
  check('cast: the cycling cards return, the others stay', zone(t, cyc) === 'battlefield' && zone(t, no) === 'graveyard', [zone(t, cyc), zone(t, no)].join());
  check('the Aura enters attached to a creature', zone(t, aura) === 'battlefield' && !!now(t, aura).attachedTo, [zone(t, aura), now(t, aura)?.attachedTo].join());
}
{
  const t = base(); const cyc = gy(t, 0, 'Cycler', 'Creature — Bear', { text: 'Cycling {2}', keywords: ['Cycling'] });
  const h = card(t, 'Herald of the Forgotten', 'graveyard'); t.edit({ kind: 'move', instanceId: h.instanceId, to: 'battlefield' });
  ev(t, { type: 'enters-battlefield', sourceId: h.instanceId, definitionId: h.definitionId, controllerId: pid(t, 0), typeLine: 'Creature' }); flow(t, d => (d.kind === 'choose-many' ? d.options.map(o => o.id) : undefined));
  check('not cast: nothing returns', zone(t, cyc) === 'graveyard', zone(t, cyc));
}

section('Scout for Survivors');
{
  const t = base(); const a = gy(t, 0, 'Two', 'Creature — Bear', { mv: 2 }), b = gy(t, 0, 'One', 'Creature — Bear', { mv: 1 }), c = gy(t, 0, 'Also', 'Creature — Bear', { mv: 1 });
  const log = []; cast(t, card(t, 'Scout for Survivors'), want(a.instanceId, b.instanceId, c.instanceId), log);
  check('total mana value 3 at most', zone(t, a) === 'battlefield' && zone(t, b) === 'battlefield' && zone(t, c) === 'graveyard', [zone(t, a), zone(t, b), zone(t, c)].join());
  check('each gets a +1/+1 counter', counters(t, a, '+1/+1') === 1 && counters(t, b, '+1/+1') === 1);
}

section('Lodestone Bauble');
{
  const t = base(); const bauble = card(t, 'Lodestone Bauble', 'battlefield');
  const f = gy(t, 1, 'Forest A', 'Basic Land — Forest'), g = gy(t, 1, 'Forest B', 'Basic Land — Forest'), nb = gy(t, 1, 'Fancy', 'Land'); const spare = deck(t, 1, 'Deep');
  const hand = t.P(1).deck.hand.length;
  const err = activate(t, bauble, 0, d => (d.kind === 'choose-many' ? [f.instanceId, g.instanceId] : undefined));
  check('activated, sacrificed', !err && zone(t, bauble) === 'graveyard', err || zone(t, bauble));
  const lib = t.P(1).deck.remainingLibrary;
  check('the basics go on top, first chosen on top', lib[0].instanceId === f.instanceId && lib[1].instanceId === g.instanceId && zone(t, nb) === 'graveyard', [lib[0].instanceId === f.instanceId, zone(t, nb)].join());
  t.game.turnNumber += 1; ev(t, { type: 'upkeep', playerId: pid(t, 1), activePlayerId: pid(t, 1) }); flow(t);
  check('that player draws at the next upkeep', t.P(1).deck.hand.length === hand + 1 && zone(t, f) === 'hand', [t.P(1).deck.hand.length, hand, zone(t, f)].join());
}

section('Tatsunari, Toad Rider');
{
  const t = base(); const ta = card(t, 'Tatsunari, Toad Rider', 'battlefield'); const frog = mk(t, 0, 'battlefield', SC('Keimi', 'Creature — Frog', '', { p: '3', t: '3' })), other = bear(t, 0, 'Bear');
  const log = []; const err = activate(t, ta, 0, want(frog.instanceId), log);
  check('activated', !err, err);
  check('only a Frog can be chosen', !log.some(d => d.options?.some(o => o.id === other.instanceId)));
  const r = c => (now(t, c).temporaryEffects || []).some(e => JSON.stringify(e).includes('cant-be-blocked-except-flying-reach'));
  check('both are restricted', r(ta) && r(frog) && !r(other), JSON.stringify(now(t, ta).temporaryEffects));
  const flyer = mk(t, 1, 'battlefield', SC('Bird', 'Creature — Bird', 'Flying', { p: '1', t: '1', keywords: ['Flying'] })), ground = bear(t, 1, 'Ground');
  const why = b => validateBlock({ game: t.game, blocker: now(t, b), definition: def(t, b), attacker: now(t, frog), attackerDefinition: def(t, frog) });
  check('a flyer can block, a ground creature cannot', why(flyer).valid !== false && !(why(flyer).reasons || []).length && (why(ground).reasons || []).length > 0, JSON.stringify([why(flyer), why(ground)]));
}

section('Cheering Crowd');
{
  const t = base(); const cc = card(t, 'Cheering Crowd', 'battlefield'); now(t, cc).counters = { '+1/+1': 1 };
  const log = []; ev(t, { type: 'precombat-main-start', playerId: pid(t, 1), activePlayerId: pid(t, 1) }); flow(t, d => want('yes')(d), log);
  check('the active player is asked', log.some(d => d.playerId === pid(t, 1)), JSON.stringify(log.map(d => d.playerId)));
  check('counter added and that player gets {C}{C}', counters(t, cc, '+1/+1') === 2 && t.P(1).mana.available.C === 2, [counters(t, cc, '+1/+1'), t.P(1).mana.available.C].join());
  ev(t, { type: 'precombat-main-start', playerId: pid(t, 0), activePlayerId: pid(t, 0) }); flow(t, d => want('none')(d));
  check('declined: nothing', counters(t, cc, '+1/+1') === 2 && !t.P(0).mana.available.C);
}

section('Sister of Silence');
{
  const t = base(); t.game.stack.push({ id: 'st-a', kind: 'ability', controllerId: pid(t, 1), sourceId: 'zzz', label: 'Their ability', effects: [{ kind: 'draw', scope: 'you', amount: 1 }], requirements: [], effectBindings: {} });
  const s = card(t, 'Sister of Silence', 'battlefield'); const log = [];
  ev(t, { type: 'enters-battlefield', sourceId: s.instanceId, definitionId: s.definitionId, controllerId: pid(t, 0), typeLine: 'Creature' }); flow(t, want('st-a'), log);
  check('the ability is countered', !t.game.stack.some(x => x.id === 'st-a') && log.some(d => d.options?.some(o => o.id === 'st-a')), JSON.stringify(t.game.stack.map(x => x.id)));
}

{
  const t = base(); const bolt = mk(t, 0, 'hand', SC('Test Bolt', 'Instant', 'Draw a card.', { cost: '{1}', mv: 1 }));
  const r = t.ctl.dispatch({ type: 'play', instanceId: bolt.instanceId }, t.as(0)); const item = t.game.stack.at(-1);
  const s = card(t, 'Sister of Silence', 'battlefield'); const hand = t.P(0).deck.hand.length;
  ev(t, { type: 'enters-battlefield', sourceId: s.instanceId, definitionId: s.definitionId, controllerId: pid(t, 0), typeLine: 'Creature' }); flow(t, want(item?.id));
  check('the instant is countered', r.ok && zone(t, bolt) === 'graveyard' && t.P(0).deck.hand.length === hand, [r.ok, r.error, zone(t, bolt), t.P(0).deck.hand.length, hand].join());
}

section('near misses stay by hand');
for (const text of ['Target creature you control with a -1/-1 counter on it fights target creature an opponent controls.', 'Destroy any number of target planeswalkers. Choose a planeswalker you control. Put one loyalty counter on it for each planeswalker destroyed this way.', 'Return up to three target creature cards with total mana value 5 or less from your graveyard to the battlefield. Put a +1/+1 counter on each of them.', 'Until end of turn, target non-Brushwagg creature gets +1/+0 for each supertype, card type, and subtype it has.', 'Exile up to five target creature cards from graveyards. An opponent separates those cards into two piles. Put all cards from the pile of your choice into your hand.']) {
  const r = compileEffectText(text, { sourceName: 'Card' });
  check(`by hand: ${text.slice(0, 60)}`, !r.supported || (r.unsupported || []).length > 0, JSON.stringify(r.effects));
}

section('Deliver Unto Evil');
{
  const t = base(); const cs = ['A', 'B', 'C', 'D'].map(n => gy(t, 0, n)); const s = card(t, 'Deliver Unto Evil'); const log = [];
  cast(t, s, d => (d.kind === 'choose-many' ? (d.playerId === pid(t, 1) ? [cs[0].instanceId, cs[1].instanceId] : cs.map(c => c.instanceId)) : undefined), log);
  check('the opponent keeps two in the graveyard, the rest return', cs.map(c => zone(t, c)).join() === 'graveyard,graveyard,hand,hand', cs.map(c => zone(t, c)).join());
  check('the spell exiles itself', zone(t, s) === 'exile', zone(t, s));
}
{
  const t = base(); mk(t, 0, 'battlefield', { ...SC('Bolas Here', 'Legendary Planeswalker — Bolas', ''), loyalty: '3' }).counters = { loyalty: 3 };
  const cs = ['A', 'B', 'C'].map(n => gy(t, 0, n)); cast(t, card(t, 'Deliver Unto Evil'), d => (d.kind === 'choose-many' ? cs.map(c => c.instanceId) : undefined));
  check('with a Bolas planeswalker all return', cs.every(c => zone(t, c) === 'hand'), cs.map(c => zone(t, c)).join());
}

section('Boneyard Parley');
{
  const t = base(); const a = gy(t, 0, 'Mine'), b = gy(t, 1, 'Theirs'), c = gy(t, 1, 'Third'); const log = [];
  cast(t, card(t, 'Boneyard Parley'), d => {
    if (d.kind === 'choose-many') return d.playerId === pid(t, 1) ? [b.instanceId] : [a.instanceId, b.instanceId, c.instanceId];
    return d.options?.some(o => o.id === 'second') ? 'first' : undefined;
  }, log);
  check('the opponent splits', log.some(d => d.playerId === pid(t, 1) && d.kind === 'choose-many'));
  check('the chosen pile enters under your control, the rest go to owners\u2019 graveyards', zone(t, b) === 'battlefield' && where(t, b).i === 0 && zone(t, a) === 'graveyard' && where(t, a).i === 0 && zone(t, c) === 'graveyard' && where(t, c).i === 1, JSON.stringify([where(t, a).zone, where(t, b).zone, where(t, b).i, where(t, c).zone]));
}

section('Multiple Choice');
for (const x of [1, 2, 3, 4]) {
  const t = base(); const theirs = bear(t, 1, 'Theirs'); const top = deck(t, 0, 'Top'); const s = card(t, 'Multiple Choice');
  const hand = t.P(0).deck.hand.length - 1, field = t.P(0).deck.battlefield.length;
  cast(t, s, d => (d.kind === 'number' ? x : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), bottom: [] } : want(pid(t, 1))(d)));
  const token = t.P(0).deck.battlefield.some(c => c.token);
  check(`X=${x}`, (t.P(0).deck.hand.length === hand + (x === 1 || x === 4 ? 1 : 0)) && (zone(t, theirs) === (x === 2 || x === 4 ? 'hand' : 'battlefield')) && token === (x >= 3), [t.P(0).deck.hand.length, hand, zone(t, theirs), token].join());
}

section('Jailbreak');
{
  const t = base(); const theirs = gy(t, 1, 'Big', 'Creature — Bear', { mv: 3 }), small = gy(t, 0, 'Small', 'Artifact', { mv: 3 }), big = gy(t, 0, 'Huge', 'Artifact', { mv: 4 }); const log = [];
  cast(t, card(t, 'Jailbreak'), want(theirs.instanceId, small.instanceId), log);
  check('theirs returns to them, yours with equal or lesser mana value returns', zone(t, theirs) === 'battlefield' && where(t, theirs).i === 1 && zone(t, small) === 'battlefield' && zone(t, big) === 'graveyard', [zone(t, theirs), zone(t, small), zone(t, big)].join());
  check('the larger card is not offered', !log.some(d => d.options?.some(o => o.id === big.instanceId)));
}

section('Fighting Chance');
{
  const t = base(); const a = bear(t, 0, 'Att'), bs = [0, 1, 2, 3, 4, 5, 6, 7].map(n => bear(t, 1, `Blk${n}`));
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, defenderId: pid(t, 1) }], blocks: { [pid(t, 1)]: { assignments: bs.map(b => ({ blockerId: b.instanceId, attackerId: a.instanceId })) } } };
  const s = card(t, 'Fighting Chance'); cast(t, s);
  const held = (t.game.combatPrevention || []).filter(x => x.scope === 'by-card').map(x => x.cardId);
  check('spell resolved', zone(t, s) === 'graveyard', zone(t, s));
  check('only blockers whose flip was won are stopped (some, not all, of eight)', held.length > 0 && held.length < 8 && held.every(id => bs.some(b => b.instanceId === id)), String(held.length));
}

section("You've Been Caught Stealing");
{
  const t = base(); const a = bear(t, 1, 'A'); const s = card(t, "You've Been Caught Stealing");
  cast(t, s, d => { const m = d.options?.find(o => /blocks this turn/i.test(o.label)); return m ? (d.kind === 'choose-many' ? [m.id] : m.id) : undefined; });
  check('each creature must block', (now(t, a).temporaryEffects || []).some(e => e.kind === 'must-block-any'), JSON.stringify(now(t, a).temporaryEffects));
}
for (const hurt of [false, true]) {
  const t = base(); const s = card(t, "You've Been Caught Stealing");
  if (hurt) ev(t, { type: 'damage-player', playerId: pid(t, 1), amount: 2 });
  cast(t, s, d => { const m = d.options?.find(o => /Treasure/i.test(o.label)); return m ? (d.kind === 'choose-many' ? [m.id] : m.id) : undefined; });
  const n = t.P(0).deck.battlefield.filter(c => c.token).length;
  check(hurt ? 'one opponent dealt damage: one Treasure' : 'nobody dealt damage: none', n === (hurt ? 1 : 0), String(n));
}

section('Xira, the Golden Sting');
{
  const t = base(); const x = card(t, 'Xira, the Golden Sting', 'battlefield'); const v = bear(t, 1, 'Marked'), w = bear(t, 1, 'Unmarked');
  const attack = () => { ev(t, { type: 'attacks', sourceId: x.instanceId, controllerId: pid(t, 0), definitionId: x.definitionId, defenderId: pid(t, 1) }); flow(t, want(v.instanceId)); };
  attack(); check('egg counter', counters(t, v, 'egg') === 1, String(counters(t, v, 'egg')));
  const hand = t.P(0).deck.hand.length; die(t, w); flow(t); check('another creature dying does nothing', t.P(0).deck.hand.length === hand);
  t.game.turnNumber += 2; die(t, v); flow(t);
  check('when it dies: draw and an Insect, turns later', t.P(0).deck.hand.length === hand + 1 && t.P(0).deck.battlefield.some(c => c.token), [t.P(0).deck.hand.length, hand].join());
}

section('Kinzu of the Bleak Coven');
for (const yes of [true, false]) {
  const t = base(); card(t, 'Kinzu of the Bleak Coven', 'battlefield'); const v = bear(t, 0, 'Fallen', 4, 4); const life = t.P(0).life;
  die(t, v); flow(t, d => want(yes ? 'yes' : 'none')(d));
  const tok = t.P(0).deck.battlefield.find(c => c.token);
  if (yes) check('paid 2 life, exiled, 1/1 copy with toxic 1', life - t.P(0).life === 2 && zone(t, v) === 'exile' && tok && effectivePower(tok, def(t, tok), t.game) === 1 && /Toxic 1/.test(def(t, tok).oracleText), [life - t.P(0).life, zone(t, v), tok && def(t, tok).oracleText].join());
  else check('declined', t.P(0).life === life && zone(t, v) === 'graveyard' && !tok);
}
done();
