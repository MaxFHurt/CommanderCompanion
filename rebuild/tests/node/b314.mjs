// Phase 14 batch 70 (agent B): the Sieges' anchor words, chosen-creature-type spells, "until end of turn" copies and single cards,
// each played through the real game (cast or put onto the battlefield, questions answered) or applyEffects, with the outcome checked.
//   node tests/node/b314.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(314);
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { entersBattlefieldTapped, parseActivatedAbilities } from '../../src/engine/rules.js';
import { activationOnlyReasonB64R } from '../../src/engine/activation-b64r.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { analyzeDefinitionSupport, unreadEntryLines } from '../../src/engine/abilities.js';
import { applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { defOf } from '../../src/game/helpers.js';
import { scryfallToDefinition } from '../../src/data/card-api.js';

// name, type, cost, text, power, toughness, loyalty (Scryfall)
const CARD = {
  "Volatile Stormdrake": ["Volatile Stormdrake", "Creature — Drake", "{1}{U}", "Flying, hexproof from activated and triggered abilities\nWhen this creature enters, exchange control of this creature and target creature an opponent controls. If you do, you get {E}{E}{E}{E}, then sacrifice that creature unless you pay an amount of {E} equal to its mana value.", "3", "2", null],
  "Lair of the Hydra": ["Lair of the Hydra", "Land", "", "If you control two or more other lands, this land enters tapped.\n{T}: Add {G}.\n{X}{G}: Until end of turn, this land becomes an X/X green Hydra creature. It's still a land. X can't be 0.", null, null, null],
  "Barrensteppe Siege": ["Barrensteppe Siege", "Enchantment", "{2}{W}{B}", "As this enchantment enters, choose Abzan or Mardu.\n• Abzan — At the beginning of your end step, put a +1/+1 counter on each creature you control.\n• Mardu — At the beginning of your end step, if a creature died under your control this turn, each opponent sacrifices a creature of their choice.", null, null, null],
  "Monastery Siege": ["Monastery Siege", "Enchantment", "{2}{U}", "As this enchantment enters, choose Khans or Dragons.\n• Khans — At the beginning of your draw step, draw an additional card, then discard a card.\n• Dragons — Spells your opponents cast that target you or a permanent you control cost {2} more to cast.", null, null, null],
  "Roots of Life": ["Roots of Life", "Enchantment", "{1}{G}{G}", "As this enchantment enters, choose Island or Swamp.\nWhenever a land of the chosen type an opponent controls becomes tapped, you gain 1 life.", null, null, null],
  "Hollowmurk Siege": ["Hollowmurk Siege", "Enchantment", "{B}{G}", "As this enchantment enters, choose Sultai or Abzan.\n• Sultai — Whenever a counter is put on a creature you control, draw a card. This ability triggers only once each turn.\n• Abzan — Whenever you attack, put a +1/+1 counter on target attacking creature. It gains menace until end of turn.", null, null, null],
  "Bow of Nylea": ["Bow of Nylea", "Legendary Enchantment Artifact", "{1}{G}{G}", "Attacking creatures you control have deathtouch.\n{1}{G}, {T}: Choose one —\n• Put a +1/+1 counter on target creature.\n• Bow of Nylea deals 2 damage to target creature with flying.\n• You gain 3 life.\n• Put up to four target cards from your graveyard on the bottom of your library in any order.", null, null, null],
  "Turntimber Symbiosis": ["Turntimber Symbiosis", "Sorcery", "{4}{G}{G}{G}", "Look at the top seven cards of your library. You may put a creature card from among them onto the battlefield. If that card has mana value 3 or less, it enters with three additional +1/+1 counters on it. Put the rest on the bottom of your library in a random order.", null, null, null],
  "Citadel Siege": ["Citadel Siege", "Enchantment", "{2}{W}{W}", "As this enchantment enters, choose Khans or Dragons.\n• Khans — At the beginning of combat on your turn, put two +1/+1 counters on target creature you control.\n• Dragons — At the beginning of combat on each opponent's turn, tap target creature that player controls.", null, null, null],
  "Frontier Siege": ["Frontier Siege", "Enchantment", "{3}{G}", "As this enchantment enters, choose Khans or Dragons.\n• Khans — At the beginning of each of your main phases, add {G}{G}.\n• Dragons — Whenever a creature you control with flying enters, you may have it fight target creature you don't control.", null, null, null],
  "Palace Siege": ["Palace Siege", "Enchantment", "{3}{B}{B}", "As this enchantment enters, choose Khans or Dragons.\n• Khans — At the beginning of your upkeep, return target creature card from your graveyard to your hand.\n• Dragons — At the beginning of your upkeep, each opponent loses 2 life and you gain 2 life.", null, null, null],
  "Mirrodin Besieged": ["Mirrodin Besieged", "Enchantment", "{2}{U}", "As this enchantment enters, choose Mirran or Phyrexian.\n• Mirran — Whenever you cast an artifact spell, create a 1/1 colorless Myr artifact creature token.\n• Phyrexian — At the beginning of your end step, draw a card, then discard a card. Then if there are fifteen or more artifact cards in your graveyard, target opponent loses the game.", null, null, null],
  "Kefka, Court Mage": ["Kefka, Court Mage", "Legendary Creature — Human Wizard", "{2}{U}{B}{R}", "Whenever Kefka enters or attacks, each player discards a card. Then you draw a card for each card type among cards discarded this way.\n{8}: Each opponent sacrifices a permanent of their choice. Transform Kefka. Activate only as a sorcery.", "4", "5", null],
  "Gogo, Mysterious Mime": ["Gogo, Mysterious Mime", "Legendary Creature — Wizard", "{3}{R}", "At the beginning of combat on your turn, you may have Gogo become a copy of another target creature you control until end of turn, except its name is Gogo, Mysterious Mime. If you do, Gogo and that creature each get +2/+0 and gain haste until end of turn and attack this turn if able.", "2", "2", null],
  "Glimpse the Impossible": ["Glimpse the Impossible", "Sorcery", "{2}{R}", "Exile the top three cards of your library. You may play those cards this turn. At the beginning of the next end step, if any of those cards remain exiled, put them into your graveyard, then create a 0/1 colorless Eldrazi Spawn creature token for each card put into your graveyard this way. Those tokens have \"Sacrifice this token: Add {C}.\"", null, null, null],
  "Fighter Class": ["Fighter Class", "Enchantment — Class", "{R}{W}", "(Gain the next level as a sorcery to add its ability.)\nWhen this Class enters, search your library for an Equipment card, reveal it, put it into your hand, then shuffle.\n{1}{R}{W}: Level 2\nEquip abilities you activate cost {2} less to activate.\n{3}{R}{W}: Level 3\nWhenever a creature you control attacks, up to one target creature blocks it this combat if able.", null, null, null],
  "Liliana of the Dark Realms": ["Liliana of the Dark Realms", "Legendary Planeswalker — Liliana", "{2}{B}{B}", "+1: Search your library for a Swamp card, reveal it, put it into your hand, then shuffle.\n−3: Target creature gets +X/+X or -X/-X until end of turn, where X is the number of Swamps you control.\n−6: You get an emblem with \"Swamps you control have '{T}: Add {B}{B}{B}{B}.'\"", null, null, "3"],
  "Twinferno": ["Twinferno", "Instant", "{1}{R}", "Choose one —\n• When you cast your next instant or sorcery spell this turn, copy that spell. You may choose new targets for the copy.\n• Target creature you control gains double strike until end of turn. (It deals both first-strike and regular combat damage.)", null, null, null],
  "Saheeli, Sublime Artificer": ["Saheeli, Sublime Artificer", "Legendary Planeswalker — Saheeli", "{1}{U/R}{U/R}", "Whenever you cast a noncreature spell, create a 1/1 colorless Servo artifact creature token.\n−2: Target artifact you control becomes a copy of another target artifact or creature you control until end of turn, except it's an artifact in addition to its other types.", null, null, "5"],
  "Kindred Summons": ["Kindred Summons", "Instant", "{5}{G}{G}", "Choose a creature type. Reveal cards from the top of your library until you reveal X creature cards of the chosen type, where X is the number of creatures you control of that type. Put those cards onto the battlefield, then shuffle the rest of the revealed cards into your library.", null, null, null],
  "Sarkhan, Soul Aflame": ["Sarkhan, Soul Aflame", "Legendary Creature — Human Shaman", "{1}{U}{R}", "Dragon spells you cast cost {1} less to cast.\nWhenever a Dragon you control enters, you may have Sarkhan become a copy of it until end of turn, except its name is Sarkhan, Soul Aflame and it's legendary in addition to its other types.", "2", "4", null],
  "Bloodline Bidding": ["Bloodline Bidding", "Sorcery", "{6}{B}{B}", "Convoke (Your creatures can help cast this spell. Each creature you tap while casting this spell pays for {1} or one mana of that creature's color.)\nChoose a creature type. Return all creature cards of the chosen type from your graveyard to the battlefield.", null, null, null],
  "Sceptre of Eternal Glory": ["Sceptre of Eternal Glory", "Legendary Artifact", "{4}", "{T}: Add one mana of any color.\n{T}: Add three mana of any one color. Activate only if you control three or more lands with the same name.", null, null, null],
  "Likeness Looter": ["Likeness Looter", "Creature — Faerie Shapeshifter", "{U}{B}", "Flying\n{T}: Draw a card, then discard a card.\n{X}: This creature becomes a copy of target creature card in your graveyard with mana value X, except it has flying and this ability. Activate only as a sorcery.", "1", "1", null],
  "Crippling Fear": ["Crippling Fear", "Sorcery", "{2}{B}{B}", "Choose a creature type. Creatures that aren't of the chosen type get -3/-3 until end of turn.", null, null, null],
  "Outpost Siege": ["Outpost Siege", "Enchantment", "{3}{R}", "As this enchantment enters, choose Khans or Dragons.\n• Khans — At the beginning of your upkeep, exile the top card of your library. Until end of turn, you may play that card.\n• Dragons — Whenever a creature you control leaves the battlefield, this enchantment deals 1 damage to any target.", null, null, null],
};

let uid = 0;
const SC = ([name, type, cost, text, power = null, toughness = null, loyalty = null]) => ({ id: `q${++uid}`, name, mana_cost: cost, type_line: type, oracle_text: text, colors: [], color_identity: ['W', 'U', 'B', 'R', 'G'], keywords: [], power, toughness, loyalty, cmc: (cost.match(/\{(\d+)\}/) ? Number(cost.match(/\{(\d+)\}/)[1]) : 0) + (cost.match(/\{[WUBRG]\}/g) || []).length, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const def = n => scryfallToDefinition(SC(CARD[n]));
const plain = (name, type, text = '', pt = [null, null], cost = '') => scryfallToDefinition(SC([name, type, cost, text, pt[0], pt[1]]));
const BEAR = () => plain('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const ELF = () => plain('Test Elf', 'Creature — Elf', '', ['5', '5'], '{G}');
const DRAGON = () => plain('Test Dragon', 'Creature — Dragon', 'Flying', ['4', '4'], '{4}{R}');
function put(t, i, what, zone = 'battlefield') {
  const d = typeof what === 'string' ? def(what) : what, id = `b314-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const p = t.P(i), c = p.deck.remainingLibrary.pop();
  Object.assign(c, { definitionId: id, zone, controllerId: p.playerId, ownerId: p.playerId, enteredTurn: 0, controlSinceTurn: 0, counters: d.loyalty ? { loyalty: Number(d.loyalty) } : {}, temporaryEffects: [] });
  (zone === 'library' ? p.deck.remainingLibrary : p.deck[zone])[zone === 'library' ? 'unshift' : 'push'](c);
  return c;
}
function setup(n = 2) {
  const t = newGame(Array(n).fill('simic')); t.keepAll(); t.autoPass = false;
  for (const p of t.game.players) { p.deck.hand.splice(0).forEach(c => { c.zone = 'graveyard'; p.deck.graveyard.push(c); }); p.deck.graveyard.splice(0).forEach(c => { c.zone = 'library'; p.deck.remainingLibrary.push(c); }); for (const k of p.commanders) t.game.cardDefinitions[k.cardId] = { ...t.game.cardDefinitions[k.cardId], colorIdentity: ['W', 'U', 'B', 'R', 'G'] }; }
  return t;
}
/** Answers every question; `a` maps a part of the key or kind to an answer (or a function of the decision). Returns the questions asked. */
function settle(t, a = {}) {
  const asked = [];
  for (let n = 0; n < 60; n++) {
    flowSettle(t.game); t.passAll();
    const d = t.decision();
    if (!d) break;
    asked.push(d);
    let v;
    for (const [k, x] of Object.entries(a)) if (d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.allowNone ? null : d.kind === 'text' ? (a.text || d.suggestions?.[0] || 'Elf') : d.options?.find(o => !o.disabled)?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key} (${d.kind}) ${JSON.stringify(v)}: ${r.error}`);
  }
  return asked;
}
const mana = (t, i) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(i).playerId, color: c, delta: 9, amount: 9 }); };
/** Puts a card onto the battlefield from the hand (no cost): the same event as any other way in. */
function enter(t, i, what, a) { const c = put(t, i, what, 'hand'); t.edit({ kind: 'move', instanceId: c.instanceId, to: 'battlefield' }); c.asked = settle(t, a); return c; }
function cast(t, i, what, a) { const c = put(t, i, what, 'hand'); mana(t, i); const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(i)); if (!r.ok) throw new Error(`cast: ${r.error}`); c.asked = settle(t, a); return c; }
const D = (t, c) => defOf(t.game, c), pt = (t, c) => `${effectivePower(c, D(t, c), t.game)}/${effectiveToughness(c, D(t, c), t.game)}`, kw = (t, c, k) => cardHasKeyword(c, D(t, c), k, t.game);
const where = (t, c) => t.game.players.flatMap(p => Object.entries(p.deck).filter(([, z]) => Array.isArray(z) && z.some(x => x.instanceId === c.instanceId)).map(([z]) => z))[0];
const event = (t, e, a) => { queueTriggers(t.game, e); return settle(t, a); };
const fx = (t, text, bindings = {}, name = 'Test Card') => { const r = compileEffectText(text, { sourceName: name }); check(`reads: ${text.slice(0, 70)}`, r.supported, JSON.stringify(r.unsupported)); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, onEvent: e => queueTriggers(t.game, e), ...bindings }); return r; };
const hand = t => t.P(0).deck.hand.length;
const upkeep = (t, i) => ({ type: 'upkeep', playerId: t.P(i).playerId });

section('which cards are automatic');
for (const n of ['Outpost Siege', 'Palace Siege', 'Citadel Siege', 'Barrensteppe Siege', 'Hollowmurk Siege', 'Mirrodin Besieged', 'Crippling Fear', 'Bloodline Bidding', 'Kindred Summons', 'Sarkhan, Soul Aflame', 'Gogo, Mysterious Mime', 'Likeness Looter', 'Lair of the Hydra', 'Sceptre of Eternal Glory', 'Volatile Stormdrake']) {
  const r = analyzeDefinitionSupport(def(n)), bad = r.unsupported.filter(u => !/^Static:/.test(u));
  check(`${n} is read`, !bad.length, bad.join(' | ').slice(0, 200));
}
check('Monastery Siege (a static line under a word) stays by hand', analyzeDefinitionSupport(def('Monastery Siege')).unsupported.some(u => /under the chosen word/.test(u)));
check('Roots of Life (a basic land type, not an anchor word) is not an anchor line', unreadEntryLines(def('Roots of Life')).length === 1);

section('anchor words: only the chosen line works');
for (const word of ['Khans', 'Dragons']) {
  const t = setup(); const bear = put(t, 0, BEAR());
  const s = enter(t, 0, 'Outpost Siege', { 'as-enters:anchor': word });
  check(`Outpost Siege asks and keeps ${word}`, s.entry?.anchor === word && s.asked.some(d => d.key.includes('as-enters:anchor')), JSON.stringify(s.entry));
  const ex = t.P(0).deck.exile.length;
  event(t, upkeep(t, 0));
  check(`${word}: upkeep ${word === 'Khans' ? 'exiles the top card' : 'does nothing'}`, t.P(0).deck.exile.length === ex + (word === 'Khans' ? 1 : 0), String(t.P(0).deck.exile.length - ex));
  const life = t.P(1).life;
  t.edit({ kind: 'move', instanceId: bear.instanceId, to: 'graveyard' }); settle(t, { target: t.P(1).playerId });
  check(`${word}: a creature leaving ${word === 'Dragons' ? 'deals 1 damage' : 'does nothing'}`, t.P(1).life === life - (word === 'Dragons' ? 1 : 0), `${life} -> ${t.P(1).life}`);
}
{
  const t = setup(); const s = cast(t, 0, 'Palace Siege', { 'as-enters:anchor': 'Dragons' });
  check('cast Palace Siege: the word is asked as it enters', s.entry?.anchor === 'Dragons' && where(t, s) === 'battlefield', `${where(t, s)} ${JSON.stringify(s.entry)}`);
  event(t, upkeep(t, 0));
  check('Dragons: each opponent loses 2, you gain 2', t.P(1).life === 38 && t.P(0).life === 42, `${t.P(0).life} ${t.P(1).life}`);
}
{
  const t = setup(); const bear = put(t, 0, BEAR()); enter(t, 0, 'Barrensteppe Siege', { 'as-enters:anchor': 'Abzan' });
  event(t, { type: 'end-step', playerId: t.P(0).playerId });
  check('Abzan: a +1/+1 counter on each creature you control', pt(t, bear) === '3/3', pt(t, bear));
}

check('Frontier Siege stays by hand (its "it" would fight as the Siege)', analyzeDefinitionSupport(def('Frontier Siege')).unsupported.some(u => /under the chosen word/.test(u)));
{
  const t = setup(); const theirs = put(t, 1, ELF()); enter(t, 0, 'Citadel Siege', { 'as-enters:anchor': 'Dragons' });
  t.game.activePlayerId = t.P(1).playerId;
  event(t, { type: 'begin-combat', playerId: t.P(1).playerId }, { target: theirs.instanceId });
  check('Citadel Siege Dragons: on an opponent\'s turn, taps their creature', theirs.tapped === true, String(theirs.tapped));
}
{
  const t = setup(); const bear = put(t, 0, BEAR()); enter(t, 0, 'Hollowmurk Siege', { 'as-enters:anchor': 'Abzan' });
  event(t, { type: 'counter-added', targetId: bear.instanceId, controllerId: t.P(0).playerId, counter: '+1/+1', amount: 1 });
  check('Hollowmurk Abzan: the other word\'s "counter is put on a creature" draw does nothing', hand(t) === 0, String(hand(t)));
}

section('Mirrodin Besieged');
for (const n of [14, 15]) {
  const t = setup(3); for (let i = 0; i < n; i++) put(t, 0, plain('Trinket', 'Artifact'), 'graveyard');
  t.P(0).deck.remainingLibrary.reverse();
  enter(t, 0, 'Mirrodin Besieged', { 'as-enters:anchor': 'Phyrexian' });
  event(t, { type: 'end-step', playerId: t.P(0).playerId }, { target: t.P(1).playerId, player: t.P(1).playerId, discard: d => [d.options.find(o => !/Trinket/.test(o.label))?.id].filter(Boolean) });
  flowSettle(t.game); applyEffects(t.game, t.P(0).playerId, [], {});
  check(`${n} artifact cards: the opponent ${n >= 15 ? 'is to lose' : 'does not lose'}`, !!(t.P(1).counters?.lostGame || t.P(1).eliminated) === (n >= 15), `${t.P(1).eliminated} ${t.P(1).counters?.lostGame}`);
}

section('chosen creature type');
{
  const t = setup(); const bear = put(t, 0, BEAR()), elf = put(t, 1, ELF());
  cast(t, 0, 'Crippling Fear', { text: 'Elf' });
  check('Crippling Fear: the Bear dies, the Elf keeps 5/5', where(t, bear) === 'graveyard' && where(t, elf) === 'battlefield' && pt(t, elf) === '5/5', `${where(t, bear)} ${pt(t, elf)}`);
}
{
  const t = setup(); const e1 = put(t, 0, ELF(), 'graveyard'), e2 = put(t, 0, ELF(), 'graveyard'), b = put(t, 0, BEAR(), 'graveyard'), theirs = put(t, 1, ELF(), 'graveyard');
  cast(t, 0, 'Bloodline Bidding', { text: 'Elf' });
  check('Bloodline Bidding: your Elves return, the Bear and their Elf stay', where(t, e1) === 'battlefield' && where(t, e2) === 'battlefield' && where(t, b) === 'graveyard' && where(t, theirs) === 'graveyard', [e1, e2, b, theirs].map(c => where(t, c)).join());
}
{
  const t = setup(); put(t, 0, ELF()); put(t, 0, ELF()); put(t, 0, BEAR());
  const c = put(t, 0, ELF(), 'library'), b = put(t, 0, BEAR(), 'library'), a = put(t, 0, ELF(), 'library'), d = put(t, 0, ELF(), 'library');   // top: d, a, b, c
  const n = t.P(0).deck.remainingLibrary.length;
  cast(t, 0, 'Kindred Summons', { text: 'Elf' });
  check('Kindred Summons: two Elves (X=2) from the top onto the battlefield, the rest shuffled back', where(t, d) === 'battlefield' && where(t, a) === 'battlefield' && where(t, b) === 'remainingLibrary' && where(t, c) === 'remainingLibrary' && t.P(0).deck.remainingLibrary.length === n - 3, `${[d, a, b, c].map(x => where(t, x)).join()} ${n} ${t.P(0).deck.remainingLibrary.length}`);
}

section('Liliana −3');
for (const up of [true, false]) {
  const t = setup(); const bear = put(t, 1, ELF()); put(t, 0, plain('Swamp', 'Basic Land — Swamp')); put(t, 0, plain('Swamp', 'Basic Land — Swamp'));
  const text = 'Target creature gets +X/+X or -X/-X until end of turn, where X is the number of Swamps you control.';
  fx(t, text, { target0: bear.instanceId, swampUp0: up });
  check(`two Swamps, ${up ? '+2/+2' : '-2/-2'}`, pt(t, bear) === (up ? '7/7' : '3/3'), pt(t, bear));
}

section('Twinferno, Bow of Nylea, Kefka, Turntimber, Lair of the Hydra, Sceptre');
{
  const r = compileEffectText('When you cast your next instant or sorcery spell this turn, copy that spell. You may choose new targets for the copy.');
  check('Twinferno: a delayed copy of the next instant or sorcery', r.supported && r.effects[0].kind === 'delay' && r.effects[0].effects[0].kind === 'copy-stack');
  const t = setup(); const a = put(t, 0, BEAR(), 'graveyard'), b = put(t, 0, ELF(), 'graveyard');
  fx(t, 'Put up to four target cards from your graveyard on the bottom of your library in any order.', { graveMulti0: [a.instanceId, b.instanceId] });
  const lib = t.P(0).deck.remainingLibrary;
  check('the picked cards are the bottom two, in the order picked', lib[lib.length - 2]?.instanceId === a.instanceId && lib[lib.length - 1]?.instanceId === b.instanceId);
}
{
  const t = setup(); put(t, 0, BEAR(), 'hand'); put(t, 1, plain('Rock', 'Artifact Creature — Golem', '', ['1', '1']), 'hand');
  const h = hand(t);
  enter(t, 0, 'Kefka, Court Mage');
  check('Kefka: each discards; Creature + Artifact = draw 2', hand(t) === h - 1 + 2 && t.P(1).deck.hand.length === 0, `${h} -> ${hand(t)} ${t.P(1).deck.hand.length}`);
}
for (const [nm, mv, counters] of [['a 2-drop', '{1}{G}', 3], ['a 5-drop', '{4}{R}', 0]]) {
  const t = setup(); const c = put(t, 0, mv === '{4}{R}' ? DRAGON() : BEAR(), 'library');
  cast(t, 0, 'Turntimber Symbiosis', { dig: d => (d.kind === 'choose-many' ? [c.instanceId] : c.instanceId) });
  check(`Turntimber: ${nm} comes in with ${counters} counters`, where(t, c) === 'battlefield' && (c.counters?.['+1/+1'] || 0) === counters, `${where(t, c)} ${JSON.stringify(c.counters)}`);
}
{
  const d = def('Lair of the Hydra'), forest = plain('Forest', 'Basic Land — Forest'), tapped = n => entersBattlefieldTapped({ definition: d, battlefield: Array.from({ length: n }, () => ({ definitionId: 'f' })), definitions: { f: forest } });
  check('Lair of the Hydra enters tapped only with two or more other lands', !tapped(0) && !tapped(1) && tapped(2) && tapped(3));
  const t = setup(); const lair = put(t, 0, 'Lair of the Hydra'); mana(t, 0);
  const ab = parseActivatedAbilities(d).find(a => a.hasX);
  const r = t.ctl.dispatch({ type: 'activate', instanceId: lair.instanceId, abilityId: ab.id }, t.as(0));
  const asked = settle(t, { x: 3 });
  check('its X starts at 1 and it becomes a 3/3', r.ok && asked[0]?.min === 1 && pt(t, lair) === '3/3', `${r.error} ${asked[0]?.min} ${pt(t, lair)}`);
}
{
  const t = setup(); const s = put(t, 0, 'Sceptre of Eternal Glory'), ab = parseActivatedAbilities(D(t, s)).find(a => /Activate only/.test(a.text));
  const land = () => put(t, 0, plain('Forest', 'Basic Land — Forest'));
  land(); land(); put(t, 0, plain('Island', 'Basic Land — Island'));
  check('Sceptre: refused with two of a name', !!activationOnlyReasonB64R(t.game, t.P(0), s, ab, D(t, s)));
  land();
  check('Sceptre: allowed with three of a name', !activationOnlyReasonB64R(t.game, t.P(0), s, ab, D(t, s)));
}

section('Glimpse the Impossible');
{
  const t = setup(); const c = put(t, 0, BEAR(), 'library'), b = put(t, 0, ELF(), 'library'), a = put(t, 0, DRAGON(), 'library');
  cast(t, 0, 'Glimpse the Impossible');
  check('three cards exiled, playable this turn', [a, b, c].every(x => where(t, x) === 'exile' && x.playPermission));
  t.edit({ kind: 'move', instanceId: a.instanceId, to: 'hand' });
  event(t, { type: 'end-step', playerId: t.P(0).playerId });
  const spawns = t.P(0).deck.battlefield.filter(x => /Spawn/.test(D(t, x)?.typeLine || ''));
  check('end step: the two still exiled go to the graveyard and make two Spawn', where(t, b) === 'graveyard' && where(t, c) === 'graveyard' && where(t, a) === 'hand' && spawns.length === 2, `${where(t, b)} ${where(t, c)} ${spawns.length}`);
}

section('Volatile Stormdrake');
for (const pay of ['yes', 'no']) {
  const t = setup(); const theirs = put(t, 1, ELF());
  const s = enter(t, 0, 'Volatile Stormdrake', { target: theirs.instanceId, 'yes-no': pay === 'yes' });
  const mine = t.P(0).deck.battlefield.some(c => c.instanceId === theirs.instanceId);
  if (pay === 'yes') check('pay 1 energy of 4: you keep the creature, the Drake is theirs', mine && t.P(0).counters.energy === 3 && t.P(1).deck.battlefield.some(c => c.instanceId === s.instanceId), `${mine} ${t.P(0).counters?.energy} ${JSON.stringify(s.asked.map(d => [d.key, d.kind]))}`);
  else check('don\'t pay: it is sacrificed, you keep the energy', !mine && where(t, theirs) === 'graveyard' && t.P(0).counters.energy === 4, `${where(t, theirs)} ${t.P(0).counters?.energy}`);
}

section('copies');
{
  const t = setup(); const s = put(t, 0, 'Sarkhan, Soul Aflame');
  const dr = enter(t, 0, DRAGON(), { may: d => d.options?.[0]?.id ?? true });
  check('Sarkhan copies the entering Dragon, keeping the name, legendary', D(t, s).name === 'Sarkhan, Soul Aflame' && /Legendary/.test(D(t, s).typeLine) && /Dragon/.test(D(t, s).typeLine) && pt(t, s) === '4/4' && kw(t, s, 'Flying') && where(t, dr) === 'battlefield', `${D(t, s).typeLine} ${pt(t, s)} ${JSON.stringify(s.asked)}`);
  t.do(0, { type: 'end-turn' }); settle(t);
  check('… until end of turn', /Shaman/.test(D(t, s).typeLine), D(t, s).typeLine);
}
{
  const t = setup(); const gogo = put(t, 0, 'Gogo, Mysterious Mime'), elf = put(t, 0, ELF());
  event(t, { type: 'begin-combat', playerId: t.P(0).playerId }, { target: elf.instanceId, may: d => d.options?.[0]?.id ?? true });
  check('Gogo becomes a copy (keeping its name); both get +2/+0 and haste and must attack', D(t, gogo).name === 'Gogo, Mysterious Mime' && pt(t, gogo) === '7/5' && pt(t, elf) === '7/5' && kw(t, gogo, 'Haste') && kw(t, elf, 'Haste') && [gogo, elf].every(c => c.temporaryEffects.some(e => e.restriction === 'must-attack')), `${D(t, gogo).name} ${pt(t, gogo)} ${pt(t, elf)}`);
}
{
  const t = setup(); const rock = put(t, 0, plain('Trinket', 'Artifact')), elf = put(t, 0, ELF());
  fx(t, "Target artifact you control becomes a copy of another target artifact or creature you control until end of turn, except it's an artifact in addition to its other types.", { target0: rock.instanceId, target1: elf.instanceId });
  check('Saheeli: the artifact is a 5/5 artifact Elf', /Artifact/.test(D(t, rock).typeLine) && /Elf/.test(D(t, rock).typeLine) && pt(t, rock) === '5/5', `${D(t, rock).typeLine} ${pt(t, rock)}`);
}
{
  const t = setup(); const loot = put(t, 0, 'Likeness Looter'), dr = put(t, 0, ELF(), 'graveyard');
  fx(t, 'This creature becomes a copy of target creature card in your graveyard with mana value X, except it has flying and this ability. Activate only as a sorcery.', { sourceId: loot.instanceId, grave0: dr.instanceId });
  check('Likeness Looter: a 5/5 flying Elf that keeps the ability', pt(t, loot) === '5/5' && kw(t, loot, 'Flying') && /Elf/.test(D(t, loot).typeLine) && parseActivatedAbilities(D(t, loot)).some(a => a.hasX), `${pt(t, loot)} ${D(t, loot).oracleText}`);
  t.do(0, { type: 'end-turn' }); settle(t);
  check('… it stays (no duration)', /Elf/.test(D(t, loot).typeLine));
}

{
  const t = setup(); const loot = put(t, 0, 'Likeness Looter'), three = put(t, 0, plain('Three', 'Creature — Ogre', '', ['3', '3'], '{2}{G}'), 'graveyard'), five = put(t, 0, DRAGON(), 'graveyard'); mana(t, 0);
  const ab = parseActivatedAbilities(D(t, loot)).find(a => a.hasX);
  const r = t.ctl.dispatch({ type: 'activate', instanceId: loot.instanceId, abilityId: ab.id }, t.as(0));
  const asked = settle(t, { x: 3, target: three.instanceId, grave: three.instanceId });
  const offered = asked.flatMap(d => d.options || []).map(o => o.id);
  check('Likeness Looter, X=3: only the mana value 3 card is offered, and it becomes a copy', r.ok && !offered.includes(five.instanceId) && D(t, loot).name === 'Three' && pt(t, loot) === '3/3', `${r.error} ${D(t, loot).name} ${JSON.stringify(asked.map(d => d.key))}`);
}

section('Fighter Class level 3');
{
  const t = setup(); const attacker = put(t, 0, ELF()), blocker = put(t, 1, BEAR());
  fx(t, 'Up to one target creature blocks it this combat if able.', { eventCard: attacker.instanceId, target0: blocker.instanceId });
  check('the chosen creature must block the attacker', blocker.temporaryEffects.some(e => e.kind === 'forced-block' && e.attackerId === attacker.instanceId));
}

done();
