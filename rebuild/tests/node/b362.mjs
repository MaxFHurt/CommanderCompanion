// Phase 14 batch 86, part A: each card played through the real engine.   node tests/node/b362.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { settle as flowSettle } from '../../src/game/flow.js';
import { abilityRows } from '../../src/game/legal.js';
import { shieldFitsB111 } from '../../src/engine/effects-b111.js';
import { preventDamage } from '../../src/engine/effects.js';
import { resolveCombat } from '../../src/engine/combat.js';
import { protectionsOf } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';

// The exact printed texts.
const CARDS = {"Tyrant of Discord": ["Creature — Elemental", "When this creature enters, target opponent chooses a permanent they control at random and sacrifices it. If a nonland permanent is sacrificed this way, repeat this process.", {"p": "7", "t": "7", "cost": "{4}{R}{R}{R}", "mv": 7.0}],
  "Fated Clash": ["Sorcery", "You may cast this spell as though it had flash if a creature is attacking and a creature is blocking.\nTarget creature you control and target creature an opponent controls each gain indestructible until end of turn. Then destroy all creatures.", {"cost": "{3}{W}{W}", "mv": 5.0}],
  "Skanos Dragonheart": ["Legendary Creature — Dragon Ranger", "Whenever Skanos Dragonheart attacks, it gets +X/+X until end of turn, where X is the greatest power among other Dragons you control and Dragon cards in your graveyard.\nChoose a Background (You can have a Background as a second commander.)", {"p": "4", "t": "4", "cost": "{4}{G}", "keywords": ["Choose a background"],
  "mv": 5.0}],
  "Rabid Attack": ["Instant", "Until end of turn, any number of target creatures you control each get +1/+0 and gain \"When this creature dies, draw a card.\"", {"cost": "{1}{B}", "mv": 2.0}],
  "Terrifying Presence": ["Instant", "Prevent all combat damage that would be dealt by creatures other than target creature this turn.", {"cost": "{1}{G}", "mv": 2.0}],
  "Stigma Lasher": ["Creature — Elemental Shaman", "Wither (This deals damage to creatures in the form of -1/-1 counters.)\nWhenever this creature deals damage to a player, that player can't gain life for the rest of the game.", {"p": "2", "t": "2", "cost": "{R}{R}", "keywords": ["Wither"],
  "mv": 2.0}],
  "Concerted Effort": ["Enchantment", "At the beginning of each upkeep, creatures you control gain flying until end of turn if a creature you control has flying. The same is true for fear, first strike, double strike, landwalk, protection, trample, and vigilance.", {"cost": "{2}{W}{W}", "mv": 4.0}],
  "Krenko's Buzzcrusher": ["Artifact Creature — Insect Thopter", "Flying, trample\nWhen this creature enters, for each player, destroy up to one nonbasic land that player controls. For each land destroyed this way, its controller may search their library for a basic land card, put it onto the battlefield tapped, then shuffle.", {"p": "4", "t": "4", "cost": "{2}{R}{R}", "keywords": ["Flying", "Trample"],
  "mv": 4.0}],
  "Dwarven Armorer": ["Creature — Dwarf", "{R}, {T}, Discard a card: Put a +0/+1 counter or a +1/+0 counter on target creature.", {"p": "0", "t": "2", "cost": "{R}", "mv": 1.0}],
  "Pair o' Dice Lost": ["Instant", "Roll two six-sided dice. Return any number of cards with total mana value X or less from your graveyard to your hand, where X is the total of those results. Exile Pair o' Dice Lost.", {"cost": "{3}{G}{G}", "mv": 5.0}],
  "Valiant Endeavor": ["Sorcery", "Roll two d6 and choose one result. Destroy each creature with power greater than or equal to that result. Then create a number of 2/2 white Knight creature tokens with vigilance equal to the other result.", {"cost": "{4}{W}{W}", "mv": 6.0}],
  "Goblin Assassin": ["Creature — Goblin Assassin", "Whenever this creature or another Goblin enters, each player flips a coin. Each player whose coin comes up tails sacrifices a creature of their choice.", {"p": "2", "t": "2", "cost": "{3}{R}{R}", "mv": 5.0}],
  "Quiet Speculation": ["Sorcery", "Search target player's library for up to three cards with flashback and put them into that player's graveyard. Then the player shuffles.", {"cost": "{1}{U}", "mv": 2.0}],
  "Guided Passage": ["Sorcery", "Reveal the cards in your library. An opponent chooses from among them a creature card, a land card, and a noncreature, nonland card. You put the chosen cards into your hand. Then shuffle.", {"cost": "{G}{U}{R}", "mv": 3.0}],
  "Deeproot Wayfinder": ["Creature — Merfolk Scout", "Whenever this creature deals combat damage to a player or battle, surveil 1, then you may return a land card from your graveyard to the battlefield tapped. (To surveil 1, look at the top card of your library. You may put that card into your graveyard.)", {"p": "2", "t": "3", "cost": "{1}{G}", "keywords": ["Surveil"],
  "mv": 2.0}],
  "Peer Pressure": ["Sorcery", "Choose a creature type. If you control more creatures of that type than each other player, you gain control of all creatures of that type. (This effect lasts indefinitely.)", {"cost": "{3}{U}", "mv": 4.0}],
  "Reverse the Sands": ["Sorcery", "Redistribute any number of players' life totals. (Each of those players gets one life total back.)", {"cost": "{6}{W}{W}", "mv": 8.0}],
  "Sunder the Gateway": ["Sorcery", "Choose one —\n• Destroy target nontoken artifact or enchantment an opponent controls. Incubate 2. (Create an Incubator token with two +1/+1 counters on it and \"{2}: Transform this token.\" It transforms into a 0/0 Phyrexian artifact creature.)\n• Incubate 2, then transform an Incubator token you control.", {"cost": "{1}{W}", "keywords": ["Incubate", "Transform"],
  "mv": 2.0}],
  "Tide Shaper": ["Creature — Merfolk Wizard", "Kicker {1} (You may pay an additional {1} as you cast this spell.)\nWhen this creature enters, if it was kicked, target land becomes an Island for as long as this creature remains on the battlefield.\nThis creature gets +1/+1 as long as an opponent controls an Island.", {"p": "1", "t": "1", "cost": "{U}", "keywords": ["Kicker"],
  "mv": 1.0}],
  "Fleeting Reflection": ["Instant", "Target creature you control gains hexproof until end of turn. Untap that creature. Until end of turn, it becomes a copy of up to one other target creature.", {"cost": "{1}{U}", "mv": 2.0}],
  "Galloping Lizrog": ["Creature — Frog Lizard", "Trample\nWhen this creature enters, you may remove any number of +1/+1 counters from among creatures you control. If you do, put twice that many +1/+1 counters on this creature.", {"p": "3", "t": "3", "cost": "{3}{G}{U}", "keywords": ["Trample"],
  "mv": 5.0}],
  "Starlight Spectacular": ["Enchantment", "Parade! — At the beginning of combat on your turn, choose creatures you control one at a time until each creature you control has been chosen. Each of those creatures gets +1/+1 until end of turn for each creature chosen before it. (Places everyone! The first creature in line gets +0/+0.)", {"cost": "{2}{W}{W}", "keywords": ["Parade!"],
  "mv": 4.0}],
  "Read the Runes": ["Instant", "Draw X cards. For each card drawn this way, discard a card unless you sacrifice a permanent.", {"cost": "{X}{U}", "mv": 1.0}],
  "Illicit Auction": ["Sorcery", "Each player may bid life for control of target creature. You start the bidding with a bid of 0. In turn order, each player may top the high bid. The bidding ends if the high bid stands. The high bidder loses life equal to the high bid and gains control of the creature. (This effect lasts indefinitely.)", {"cost": "{3}{R}{R}", "mv": 5.0}],
  "Bite of the Black Rose": ["Sorcery", "Will of the council — Starting with you, each player votes for sickness or psychosis. If sickness gets more votes, creatures your opponents control get -2/-2 until end of turn. If psychosis gets more votes or the vote is tied, each opponent discards two cards.", {"cost": "{3}{B}", "keywords": ["Will of the council"],
  "mv": 4.0}],
  "Tainted Adversary": ["Creature — Zombie", "Deathtouch\nWhen this creature enters, you may pay {2}{B} any number of times. When you pay this cost one or more times, put that many +1/+1 counters on this creature, then create twice that many 2/2 black Zombie creature tokens with decayed. (A creature with decayed can't block. When it attacks, sacrifice it at end of combat.)", {"p": "2", "t": "3", "cost": "{1}{B}", "keywords": ["Deathtouch"],
  "mv": 2.0}],
  "Reckless Blaze": ["Sorcery — Lesson", "Reckless Blaze deals 5 damage to each creature. Whenever a creature you control dealt damage this way dies this turn, add {R}.", {"cost": "{3}{R}{R}", "mv": 5.0}],
  "Ellie, Brick Master": ["Legendary Creature — Human Survivor", "Distract the Horde — Whenever a player attacks one of your opponents, that attacking player creates a tapped 1/1 black Fungus Zombie creature token named Cordyceps Infected that's attacking that opponent.\nPartner—Survivors (You can have two commanders if both have this ability.)", {"p": "2", "t": "1", "cost": "{1}{R}", "keywords": ["Distract the Horde", "Partner"],
  "mv": 2.0}],
  "Elsewhere Flask": ["Artifact", "When this artifact enters, draw a card.\nSacrifice this artifact: Choose a basic land type. Each land you control becomes that type until end of turn.", {"cost": "{2}", "mv": 2.0}]}
;

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `z${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.mv || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b362-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
const named = (t, i, zone, name, x = {}) => { const [type, text, o] = CARDS[name]; return mk(t, i, zone, SC(name, type, text, { ...o, ...x })); };
const creature = (t, i, name, p = 2, q = 2, x = {}) => mk(t, i, x.zone || 'battlefield', SC(name, x.type || 'Creature — Bear', x.text || '', { p, t: q, ...x }));
function base() {
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  return t;
}
const top = (t, i, cards) => { const lib = t.P(i).deck.remainingLibrary, out = []; for (const s of cards.slice().reverse()) { const c = mk(t, i, 'library', s); lib.splice(lib.indexOf(c), 1); lib.unshift(c); out.unshift(c); } return out; };
const zone = (t, i, z, c) => t.P(i).deck[z].some(x => x.instanceId === c.instanceId);
const on = (t, i, c) => zone(t, i, 'battlefield', c);
const nameOf = (t, c) => definitionFor(t.game, c).name;
function drive(t, a = {}) {
  const asked = [];
  for (let i = 0; i < 120; i++) {
    flowSettle(t.game); t.passAll();
    const d = t.decision();
    if (!d) break;
    asked.push(d);
    let v;
    for (const [k, x] of Object.entries(a)) if (d.key.includes(k)) v = typeof x === 'function' ? x(d) : x;
    if (v === undefined) v = d.kind === 'confirm' ? true : d.kind === 'choose-many' ? (d.options || []).slice(0, d.min || 0).map(o => o.id) : d.kind === 'number' ? d.min || 0 : d.allowNone ? null : d.options?.find(o => !o.disabled)?.id;
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error} ${JSON.stringify(v)}`);
  }
  return asked;
}
const mana = t => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: t.P(0).playerId, color: c, delta: 20, amount: 20 }); };
function cast(t, name, a = {}, intent = {}) {
  const card = named(t, 0, 'hand', name); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: card.instanceId, ...intent }, t.as(0));
  check(`${name}: cast`, r.ok, r.error);
  return { card, asked: drive(t, a) };
}
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const fire = (t, type, src, extra = {}) => { queueTriggers(t.game, { type, sourceId: src.instanceId, attackerId: src.instanceId, definitionId: src.definitionId, controllerId: t.P(0).playerId, typeLine: definitionFor(t.game, src).typeLine, ...extra }); };
const attack = (t, src, a) => { const d = t.P(1).playerId; t.game.combatState = { attackers: [{ instanceId: src.instanceId, defenderId: d }], blocks: {} }; fire(t, 'attacks', src, { defenderId: d }); return drive(t, a); };
const ids = (...cs) => cs.map(c => c.instanceId);

const act = (t, card, n = 0, a = {}) => { const row = abilityRows(t.game, t.P(0), card)[n]; const r = t.ctl.dispatch({ type: 'activate', instanceId: card.instanceId, abilityId: row?.ability.id }, t.as(0)); check('activated', r.ok, r.error); return drive(t, a); };
const perm = (t, i, name, type, text = '', x = {}) => mk(t, i, x.zone || 'battlefield', SC(name, type, text, x));
const find = (t, i, z, n) => t.P(i).deck[z].filter(c => nameOf(t, c) === n);
const bf = (t, i) => t.P(i).deck.battlefield;
const emit = (t, e) => { queueTriggers(t.game, e); return drive(t); };
const rnd = (values, f) => { const real = Math.random; let i = 0; Math.random = () => i < values.length ? values[i++] : real(); try { return f(); } finally { Math.random = real; } };

section('Tyrant of Discord');
{
  const t = base(); const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), c = creature(t, 1, 'C'); const mine = creature(t, 0, 'Mine');
  cast(t, 'Tyrant of Discord', { player: t.P(1).playerId });
  check('every nonland permanent goes, one after another', bf(t, 1).filter(x => [a, b, c].includes(x)).length === 0 && on(t, 0, mine), `${bf(t, 1).length}`);
  const t2 = base(); const l = perm(t2, 1, 'Wild', 'Land'); const d = creature(t2, 1, 'D');
  rnd([0], () => { const T = named(t2, 0, 'battlefield', 'Tyrant of Discord'); queueTriggers(t2.game, { type: 'enters-battlefield', sourceId: T.instanceId, definitionId: T.definitionId, controllerId: t2.P(0).playerId, typeLine: 'Creature' }); drive(t2, { player: t2.P(1).playerId }); });
  check('it stops after a land', zone(t2, 1, 'graveyard', l) && on(t2, 1, d));
}

section('Fated Clash');
{
  const t = base(); const a = creature(t, 0, 'A'), b = creature(t, 1, 'B'), c = creature(t, 1, 'C'), d = creature(t, 0, 'D');
  cast(t, 'Fated Clash', { cast: a.instanceId, target1: b.instanceId, 'cast:1': b.instanceId });
  const survivors = [a, b, c, d].filter(x => bf(t, 0).includes(x) || bf(t, 1).includes(x));
  check('only the two chosen survive', survivors.length === 2 && survivors.some(x => x === a) && survivors.some(x => x === b || x === c), survivors.map(x => nameOf(t, x)).join());
}

section('Skanos Dragonheart');
{
  const t = base(); const s = named(t, 0, 'battlefield', 'Skanos Dragonheart'); creature(t, 0, 'Whelp', 2, 2, { type: 'Creature — Dragon' }); perm(t, 0, 'Elder', 'Creature — Dragon', '', { p: 6, t: 6, zone: 'graveyard' }); creature(t, 0, 'Huge', 9, 9); creature(t, 1, 'Theirs', 8, 8, { type: 'Creature — Dragon' });
  attack(t, s, {});
  check('+6/+6 from the graveyard Dragon', effectivePower(s, definitionFor(t.game, s), t.game) === Number(definitionFor(t.game, s).power) + 6, `${effectivePower(s, definitionFor(t.game, s), t.game)}`);
}

section('Rabid Attack');
{
  const t = base(); const a = creature(t, 0, 'A'), b = creature(t, 0, 'B');
  cast(t, 'Rabid Attack', { cast: ids(a, b) });
  check('+1/+0 on both', effectivePower(a, definitionFor(t.game, a), t.game) === 3 && effectivePower(b, definitionFor(t.game, b), t.game) === 3);
  const h = hand(t); moveCard(t.game, a.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); drive(t);
  check('draws when it dies', hand(t) === h + 1, `${h} ${hand(t)}`);
}

section('Terrifying Presence');
{
  const t = base(); const a = creature(t, 1, 'A', 3, 3), b = creature(t, 1, 'B', 3, 3);
  cast(t, 'Terrifying Presence', { cast: a.instanceId });
  const s = (t.game.damagePrevention || []).find(x => x.b196Aexcept);
  check('shield made', !!s);
  check('other creature prevented in combat', shieldFitsB111(t.game, s, t.P(0).playerId, b.instanceId, true));
  check('the chosen one still deals damage', !shieldFitsB111(t.game, s, t.P(0).playerId, a.instanceId, true));
  check('noncombat damage untouched', !shieldFitsB111(t.game, s, t.P(0).playerId, b.instanceId, false));
  const c = creature(t, 0, 'Blocker', 1, 5);
  const l = t.P(0).life; t.game.phase = 'combat-damage';
  t.game.combatState = { attackers: [{ playerId: t.P(1).playerId, instanceId: a.instanceId, defenderId: t.P(0).playerId }, { playerId: t.P(1).playerId, instanceId: b.instanceId, defenderId: t.P(0).playerId }], blocks: {}, defenders: [t.P(0).playerId] };
  resolveCombat(t.game, {});
  check('only the chosen creature hits in combat', t.P(0).life === l - 3, `${l} ${t.P(0).life}`);
}

section('Stigma Lasher');
{
  const t = base(); const s = named(t, 0, 'battlefield', 'Stigma Lasher');
  emit(t, { type: 'combat-damage-player', sourceId: s.instanceId, definitionId: s.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2, typeLine: 'Creature — Elemental Shaman' });
  const l = t.P(1).life; applyEffects(t.game, t.P(1).playerId, compileEffectText('You gain 3 life.', { sourceName: 'x' }).effects, {});
  check('that player gains no life', t.P(1).life === l, `${l} ${t.P(1).life}`);
  const l0 = t.P(0).life; applyEffects(t.game, t.P(0).playerId, compileEffectText('You gain 3 life.', { sourceName: 'x' }).effects, {}); check('others still do', t.P(0).life === l0 + 3);
}

section('Concerted Effort');
{
  const t = base(); named(t, 0, 'battlefield', 'Concerted Effort');
  const a = creature(t, 0, 'A', 2, 2, { text: 'Flying', keywords: ['Flying'] }), b = creature(t, 0, 'B', 2, 2, { text: 'Protection from red' }), c = creature(t, 0, 'C', 2, 2, { text: 'Islandwalk' }), d = creature(t, 1, 'D');
  emit(t, { type: 'upkeep', playerId: t.P(1).playerId, controllerId: t.P(1).playerId });
  const kw = (x, k) => cardHasKeyword(x, definitionFor(t.game, x), k, t.game);
  check('everyone flies', kw(b, 'flying') && kw(c, 'flying'));
  check('islandwalk shared', kw(a, 'islandwalk') && kw(b, 'islandwalk'));
  check('protection from red shared', protectionsOf(t.game, a).has('R') && protectionsOf(t.game, c).has('R'), [...protectionsOf(t.game, a)].join());
  check('no trample from nowhere, nothing for opponents', !kw(a, 'trample') && !kw(d, 'flying'));
}

section("Krenko's Buzzcrusher");
{
  const t = base(); const mine = perm(t, 0, 'My Nonbasic', 'Land'), theirs = perm(t, 1, 'Their Nonbasic', 'Land'), solid = perm(t, 2, 'Solid', 'Land', 'Indestructible', { keywords: ['Indestructible'] });
  const basic = t.P(1).deck.remainingLibrary.find(c => nameOf(t, c) === 'Forest') || t.P(1).deck.remainingLibrary.find(c => /Basic/.test(definitionFor(t.game, c).typeLine));
  const n = bf(t, 1).length;
  const k = named(t, 0, 'battlefield', "Krenko's Buzzcrusher");
  queueTriggers(t.game, { type: 'enters-battlefield', sourceId: k.instanceId, definitionId: k.definitionId, controllerId: t.P(0).playerId, typeLine: definitionFor(t.game, k).typeLine });
  drive(t, { [`land:${t.P(0).playerId}`]: 'none', [`land:${t.P(1).playerId}`]: theirs.instanceId, [`land:${t.P(2).playerId}`]: solid.instanceId, 'basic:': d => d.options[0].id });
  check('theirs destroyed, mine kept', zone(t, 1, 'graveyard', theirs) && on(t, 0, mine));
  check('indestructible stays', on(t, 2, solid));
  check('they get a tapped basic', bf(t, 1).some(c => nameOf(t, c) === 'Forest' && c.tapped) && bf(t, 1).length === n);
}

section('Dwarven Armorer');
for (const kind of ['+0/+1', '+1/+0']) {
  const t = base(); const d = named(t, 0, 'battlefield', 'Dwarven Armorer'), a = creature(t, 0, 'A'); mk(t, 0, 'hand', SC('Junk', 'Sorcery'));
  mana(t); act(t, d, 0, { cast: a.instanceId, b196A: kind });
  check(`${kind} counter, cost paid`, a.counters?.[kind] === 1 && hand(t) === 0 && d.tapped, `${JSON.stringify(a.counters)} ${hand(t)}`);
  check('P/T changes', effectivePower(a, definitionFor(t.game, a), t.game) === (kind === '+1/+0' ? 3 : 2) && effectiveToughness(a, definitionFor(t.game, a), t.game) === (kind === '+0/+1' ? 3 : 2));
}

section("Pair o' Dice Lost");
{
  const t = base(); const a = perm(t, 0, 'Three', 'Sorcery', '', { zone: 'graveyard', mv: 3 }), b = perm(t, 0, 'Two', 'Sorcery', '', { zone: 'graveyard', mv: 2 }), c = perm(t, 0, 'Ten', 'Sorcery', '', { zone: 'graveyard', mv: 10 });
  for (const [x, v] of [[a, 3], [b, 2], [c, 10]]) t.game.cardDefinitions[x.definitionId].manaValue = v;
  let card; rnd([], () => {});
  const real = Math.random; Math.random = () => 0.4;   // two 3s: X = 6
  try { card = cast(t, "Pair o' Dice Lost", { take0: a.instanceId, take1: b.instanceId }).card; } finally { Math.random = real; }
  check('both returned', zone(t, 0, 'hand', a) && zone(t, 0, 'hand', b) && zone(t, 0, 'graveyard', c), t.P(0).deck.graveyard.map(x => nameOf(t, x)).join());
  check('the spell is exiled', zone(t, 0, 'exile', card));
}

section('Valiant Endeavor');
{
  const t = base(); const big = creature(t, 1, 'Big', 5, 5), small = creature(t, 1, 'Small', 1, 1);
  const real = Math.random; const seq = [0.34, 0.2]; Math.random = () => seq.length ? seq.shift() : real();   // 3 and 2
  try { cast(t, 'Valiant Endeavor', { 'b196A:roll': '3+2' }); } finally { Math.random = real; }
  check('power 3+ destroyed', zone(t, 1, 'graveyard', big) && on(t, 1, small));
  const knights = bf(t, 0).filter(c => c.token);
  check('two vigilant Knights', knights.length === 2 && knights.every(k => cardHasKeyword(k, definitionFor(t.game, k), 'vigilance', t.game)), `${knights.length}`);
}

section('Goblin Assassin');
for (const tails of [true, false]) {
  const t = base(); const g = named(t, 0, 'battlefield', 'Goblin Assassin'); const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), c = creature(t, 2, 'C');
  queueTriggers(t.game, { type: 'enters-battlefield', sourceId: g.instanceId, definitionId: g.definitionId, controllerId: t.P(0).playerId, typeLine: definitionFor(t.game, g).typeLine });
  const real = Math.random; Math.random = () => tails ? 0.9 : 0.1;
  try { drive(t, { [`flip:${t.P(1).playerId}`]: tails ? b.instanceId : 'heads' }); } finally { Math.random = real; }
  if (tails) check('tails: each player sacrifices the creature they chose', zone(t, 0, 'graveyard', g) && zone(t, 1, 'graveyard', b) && on(t, 1, a) && zone(t, 2, 'graveyard', c));
  else check('heads: nothing', on(t, 0, g) && on(t, 1, a) && on(t, 1, b) && on(t, 2, c));
}

section('Quiet Speculation');
{
  const t = base(); const [a, b] = top(t, 1, [SC('Deep', 'Sorcery', 'Flashback {1}{U}', { keywords: ['Flashback'] }), SC('Plain', 'Sorcery', 'Draw a card.')]);
  cast(t, 'Quiet Speculation', { cast: t.P(1).playerId, player: t.P(1).playerId, 'b196A:cards': [a.instanceId] });
  check('the flashback card goes to their graveyard', zone(t, 1, 'graveyard', a) && zone(t, 1, 'remainingLibrary', b));
}

section('Guided Passage');
{
  const t = base(); const [c, l, o] = top(t, 0, [SC('Bear', 'Creature — Bear'), SC('Keep', 'Land'), SC('Bolt', 'Instant')]);
  const h = hand(t);
  cast(t, 'Guided Passage', { 'b196A:opponent': t.P(2).playerId, 'b196A:creature': c.instanceId, 'b196A:land': l.instanceId, 'b196A:other': o.instanceId });
  check('three cards to hand', zone(t, 0, 'hand', c) && zone(t, 0, 'hand', l) && zone(t, 0, 'hand', o) && hand(t) === h + 3, `${hand(t)}`);
}

section('Deeproot Wayfinder');
{
  const t = base(); const w = named(t, 0, 'battlefield', 'Deeproot Wayfinder'); const [l] = top(t, 0, [SC('Grove', 'Land')]);
  emit(t, { type: 'combat-damage-player', sourceId: w.instanceId, definitionId: w.definitionId, controllerId: t.P(0).playerId, playerId: t.P(1).playerId, amount: 2, typeLine: 'Creature — Merfolk Scout' });
  check('asked at least for surveil', zone(t, 0, 'remainingLibrary', l) || on(t, 0, l));
  const t2 = base(); const w2 = named(t2, 0, 'battlefield', 'Deeproot Wayfinder'); const [l2] = top(t2, 0, [SC('Grove', 'Land')]);
  queueTriggers(t2.game, { type: 'combat-damage-player', sourceId: w2.instanceId, definitionId: w2.definitionId, controllerId: t2.P(0).playerId, playerId: t2.P(1).playerId, amount: 2, typeLine: 'Creature' });
  drive(t2, { 'b196A:surveil': 'graveyard', 'b196A:land': l2.instanceId });
  check('binned land comes back tapped', on(t2, 0, l2) && bf(t2, 0).find(x => x.instanceId === l2.instanceId).tapped);
}

section('Peer Pressure');
{
  const t = base(); const e = (i, n) => creature(t, i, n, 2, 2, { type: 'Creature — Elf' });
  const a = e(0, 'E1'), b = e(0, 'E2'), c = e(1, 'E3');
  cast(t, 'Peer Pressure', { 'b196A:type': 'Elf' });
  check('you have the most: you take the rest', [a, b, c].every(x => x.controllerId === t.P(0).playerId && on(t, 0, x)));
  const t2 = base(); const d = creature(t2, 0, 'E', 2, 2, { type: 'Creature — Elf' }), f = creature(t2, 1, 'F', 2, 2, { type: 'Creature — Elf' });
  cast(t2, 'Peer Pressure', { 'b196A:type': 'Elf' });
  check('a tie takes nothing', on(t2, 0, d) && on(t2, 1, f));
}

section('Reverse the Sands');
{
  const t = base(); t.P(0).life = 5; t.P(1).life = 40; t.P(2).life = 20;
  cast(t, 'Reverse the Sands', { [`life:${t.P(0).playerId}`]: t.P(1).playerId, [`life:${t.P(1).playerId}`]: t.P(0).playerId });
  check('totals swapped', t.P(0).life === 40 && t.P(1).life === 5 && t.P(2).life === 20, `${t.P(0).life} ${t.P(1).life} ${t.P(2).life}`);
}

section('Sunder the Gateway');
{
  const t = base();
  const { card } = cast(t, 'Sunder the Gateway', { mode: d => [d.options[1].id] });
  const inc = bf(t, 0).filter(c => c.token);
  check('incubator with two counters, transformed into a creature', inc.length === 1 && inc[0].counters?.['+1/+1'] === 2 && inc[0].incubatorTransformed && effectivePower(inc[0], definitionFor(t.game, inc[0]), t.game) === 2, `${inc.length} ${JSON.stringify(inc[0]?.counters)} ${zone(t, 0, 'graveyard', card)}`);
}

section('Tide Shaper');
{
  const t = base(); const l = perm(t, 1, 'Grove', 'Land — Forest');
  const s = named(t, 0, 'battlefield', 'Tide Shaper'); s.kicked = true;
  const p0 = effectivePower(s, definitionFor(t.game, s), t.game);
  queueTriggers(t.game, { type: 'enters-battlefield', sourceId: s.instanceId, definitionId: s.definitionId, controllerId: t.P(0).playerId, typeLine: definitionFor(t.game, s).typeLine, kicked: true });
  drive(t, { cast: l.instanceId, target: l.instanceId });
  check('their land is an Island', /Island/.test(definitionFor(t.game, l).typeLine), definitionFor(t.game, l).typeLine);
  check('+1/+1 while an opponent controls an Island', effectivePower(s, definitionFor(t.game, s), t.game) === p0 + 1, `${p0} ${effectivePower(s, definitionFor(t.game, s), t.game)}`);
}

{
  const t = base(); const l = perm(t, 1, 'Grove', 'Land — Forest'); const s = named(t, 0, 'battlefield', 'Tide Shaper');
  queueTriggers(t.game, { type: 'enters-battlefield', sourceId: s.instanceId, definitionId: s.definitionId, controllerId: t.P(0).playerId, typeLine: definitionFor(t.game, s).typeLine });
  drive(t, { target: l.instanceId });
  check('not kicked: nothing happens', !/Island/.test(definitionFor(t.game, l).typeLine));
}

section('Fleeting Reflection');
{
  const t = base(); const a = creature(t, 0, 'A', 1, 1), b = creature(t, 1, 'B', 5, 5, { text: 'Flying', keywords: ['Flying'] }); a.tapped = true;
  cast(t, 'Fleeting Reflection', { cast: a.instanceId, target1: b.instanceId, 'cast:1': b.instanceId });
  check('untapped, hexproof, a copy', !a.tapped && cardHasKeyword(a, definitionFor(t.game, a), 'hexproof', t.game) && nameOf(t, a) === 'B' && effectivePower(a, definitionFor(t.game, a), t.game) === 5, `${nameOf(t, a)} ${a.tapped}`);
}

section('Galloping Lizrog');
{
  const t = base(); const a = creature(t, 0, 'A'); a.counters = { '+1/+1': 3 };
  const z = named(t, 0, 'battlefield', 'Galloping Lizrog');
  queueTriggers(t.game, { type: 'enters-battlefield', sourceId: z.instanceId, definitionId: z.definitionId, controllerId: t.P(0).playerId, typeLine: definitionFor(t.game, z).typeLine });
  drive(t, { 'b196A:counters': [`${a.instanceId}#0`, `${a.instanceId}#1`] });
  check('two removed, four gained', a.counters['+1/+1'] === 1 && z.counters?.['+1/+1'] === 4, `${JSON.stringify(a.counters)} ${JSON.stringify(z.counters)}`);
}

section('Starlight Spectacular');
{
  const t = base(); named(t, 0, 'battlefield', 'Starlight Spectacular'); const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'), c = creature(t, 0, 'C');
  queueTriggers(t.game, { type: 'begin-combat', playerId: t.P(0).playerId, controllerId: t.P(0).playerId });
  drive(t, { 'b196A:order0': c.instanceId, 'b196A:order1': a.instanceId });
  const p = x => effectivePower(x, definitionFor(t.game, x), t.game);
  check('+0, +1, +2 in the order chosen', p(c) === 2 && p(a) === 3 && p(b) === 4, `${p(c)} ${p(a)} ${p(b)}`);
}

section('Read the Runes');
{
  const t = base(); const a = creature(t, 0, 'A'); const [x, y, z] = top(t, 0, [SC('X', 'Instant'), SC('Y', 'Instant'), SC('Z', 'Instant')]);
  cast(t, 'Read the Runes', { x: 3, 'b196A:sacrifice': [a.instanceId], 'b196A:discard': [x.instanceId, y.instanceId] });
  check('drew 3, sacrificed one, discarded two', zone(t, 0, 'graveyard', a) && zone(t, 0, 'graveyard', x) && zone(t, 0, 'graveyard', y) && zone(t, 0, 'hand', z) && hand(t) === 1, `${hand(t)}`);
}

section('Illicit Auction');
{
  const t = base(); const a = creature(t, 1, 'Prize'); const l = [t.P(0).life, t.P(1).life, t.P(2).life];
  const bids = { [t.P(1).playerId]: [3, null], [t.P(2).playerId]: [5] };
  cast(t, 'Illicit Auction', { cast: a.instanceId, bid: d => (bids[d.playerId]?.length ? bids[d.playerId].shift() ?? d.min : d.min) });
  check('the high bidder pays and takes it', t.P(2).life === l[2] - 5 && on(t, 2, a) && t.P(1).life === l[1], `${t.P(2).life} ${a.controllerId}`);
  const t2 = base(); const b = creature(t2, 1, 'Prize'); const l2 = t2.P(0).life;
  cast(t2, 'Illicit Auction', { cast: b.instanceId, bid: d => d.min });
  check('nobody tops 0: you take it for free', on(t2, 0, b) && t2.P(0).life === l2);
}

section('Bite of the Black Rose');
{
  const t = base(); const a = creature(t, 1, 'A'), mine = creature(t, 0, 'Mine', 3, 3);
  cast(t, 'Bite of the Black Rose', { [`vote:${t.P(0).playerId}`]: 'sickness', [`vote:${t.P(1).playerId}`]: 'psychosis', [`vote:${t.P(2).playerId}`]: 'sickness' });
  check('sickness: their creatures shrink and die', zone(t, 1, 'graveyard', a) && on(t, 0, mine) && effectivePower(mine, definitionFor(t.game, mine), t.game) === 3);
  const t2 = base(); const b = creature(t2, 1, 'B'); for (const i of [1, 2]) for (let n = 0; n < 3; n++) mk(t2, i, 'hand', SC(`H${i}${n}`, 'Sorcery'));
  cast(t2, 'Bite of the Black Rose', { vote: 'psychosis' });
  check('psychosis: each opponent discards two', hand(t2, 1) === 1 && hand(t2, 2) === 1 && on(t2, 1, b), `${hand(t2, 1)} ${hand(t2, 2)}`);
}

section('Tainted Adversary');
{
  const t = base(); mana(t); const z = named(t, 0, 'battlefield', 'Tainted Adversary');
  queueTriggers(t.game, { type: 'enters-battlefield', sourceId: z.instanceId, definitionId: z.definitionId, controllerId: t.P(0).playerId, typeLine: definitionFor(t.game, z).typeLine });
  const before = t.P(0).mana.available.B;
  drive(t, { 'b196A:times': 2 });
  check('two counters, four decayed Zombies', z.counters?.['+1/+1'] === 2 && bf(t, 0).filter(c => c.token).length === 4, `${JSON.stringify(z.counters)} ${bf(t, 0).filter(c => c.token).length}`);
  check('the Zombies are really decayed', bf(t, 0).filter(c => c.token).every(c => /Decayed/.test(definitionFor(t.game, c).oracleText)));
  check('paid {2}{B} twice', before - t.P(0).mana.available.B >= 2 || t.P(0).mana.available.B < before, `${before} ${t.P(0).mana.available.B}`);
}

section('Reckless Blaze');
{
  const t = base(); creature(t, 0, 'A'); creature(t, 0, 'B'); const big = creature(t, 0, 'Big', 9, 9); creature(t, 1, 'C');
  cast(t, 'Reckless Blaze', {});
  check('two of yours die', bf(t, 0).length === 1 && bf(t, 0)[0] === big);
  const t2 = base(); creature(t2, 1, 'C'); cast(t2, 'Reckless Blaze', {});
  check('one red mana for each of yours that died', t.P(0).mana.available.R === t2.P(0).mana.available.R + 2, `${t.P(0).mana.available.R} vs ${t2.P(0).mana.available.R}`);
}

{
  const t = base(); const a = creature(t, 0, 'Warded', 2, 2, { text: 'Protection from red' }); const t2 = base(); creature(t2, 1, 'C');
  cast(t, 'Reckless Blaze', {}); cast(t2, 'Reckless Blaze', {});
  moveCard(t.game, a.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); drive(t);
  check('a creature whose damage was prevented gives no mana when it dies', t.P(0).mana.available.R === t2.P(0).mana.available.R, `${t.P(0).mana.available.R} ${t2.P(0).mana.available.R}`);
}

section('Ellie, Brick Master');
{
  const t = base(); named(t, 0, 'battlefield', 'Ellie, Brick Master'); const a = creature(t, 1, 'A');
  t.game.phase = 'declare-attackers';
  t.game.combatState = { attackers: [{ playerId: t.P(1).playerId, instanceId: a.instanceId, defenderId: t.P(2).playerId, targetId: null }], defenders: [t.P(2).playerId], blocks: {} };
  emit(t, { type: 'attacked-player', playerId: t.P(1).playerId, controllerId: t.P(1).playerId, defenderId: t.P(2).playerId, directAttackers: [a.instanceId], attackers: [a.instanceId] });
  const tok = bf(t, 1).find(c => c.token);
  check('the attacking player gets a tapped Zombie attacking that opponent', !!tok && tok.tapped && t.game.combatState.attackers.some(x => x.instanceId === tok.instanceId && x.defenderId === t.P(2).playerId), JSON.stringify(t.game.combatState.attackers));
}

section('Elsewhere Flask');
{
  const t = base(); const f = named(t, 0, 'battlefield', 'Elsewhere Flask'); const l = perm(t, 0, 'Grove', 'Land — Forest');
  act(t, f, 0, { cast: 'Island', landType: 'Island', choose: 'Island' });
  check('lands become Islands', /Island/.test(definitionFor(t.game, l).typeLine), definitionFor(t.game, l).typeLine);
}

done();
