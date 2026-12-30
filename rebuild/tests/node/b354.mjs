// Card rules batch 83 (agent B): each new wording played through the real game (effects-b193B.js).
//   node tests/node/b354.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(354);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, locateCardInGame, applyEffects, compileEffectText } from '../../src/engine/effects.js';
import { syncAttachments } from '../../src/game/attachments.js';
import { advanceTurn } from '../../src/engine/phase.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { validateBlock, validateRequiredAttackers, validateForcedBlockAssignments } from '../../src/engine/rules.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { candidatesFor } from '../../src/game/requirements.js';
import { castText } from '../../src/game/ops.js';
import { castModes } from '../../src/game/casting.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
const DFC = (name, type, text, backName, backType, backText, x = {}) => ({ ...SC(name, type, text, x), name: `${name} // ${backName}`, layout: 'transform', card_faces: [{ name, type_line: type, oracle_text: text, mana_cost: '', power: x.p ?? null, toughness: x.t ?? null, colors: [] }, { name: backName, type_line: backType, oracle_text: backText, mana_cost: '', power: x.bp ?? null, toughness: x.bt ?? null, colors: [] }] });
import { castOptions, modeCost } from '../../src/game/casting.js';
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b193B-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', x = {}) => mk(t, i, 'battlefield', SC(name, type, x.text || '', { p: String(p), t: String(tough), ...x }));
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const named = (t, i, n) => bf(t, i).filter(c => definitionFor(t.game, c)?.name === n);
const hand = (t, i = 0) => t.P(i).deck.hand.length;
const top = (t, i, cards) => { const l = lib(t, i); return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; }).reverse(); };
const BEAR = (n = 'Cub', x = {}) => SC(n, 'Creature — Bear', '', { p: '2', t: '2', ...x });
let asked = [];
/** Resolve everything on the stack and waiting triggers, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  asked = [];
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { asked.push(d); let v = pick(d); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: t.P(0).playerId, passed: [] };
    t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' });
  }
}
const fire = (t, event, pick) => { queueTriggers(t.game, event); settle(t, pick); };
const die = (t, c, pick) => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); settle(t, pick); };
const activate = (t, c, match, pick) => {
  const row = abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
  if (!row) return { ok: false, error: 'no ability' };
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0));
  if (r.ok) settle(t, pick);
  return r;
};
const main = t => { t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main'; };
const def = (t, c) => definitionFor(t.game, c)?.name;
const pid = (t, i) => t.P(i).playerId;
const inLib = (t, i, c) => has(lib(t, i), c);
const card = (name, type, text = '', x = {}) => SC(name, type, text, x);
const LAND = () => card('Test Isle', 'Land');
const perm = (t, i, name, type, text, x = {}) => mk(t, i, 'battlefield', card(name, type, text, x));
const enter = (t, c, pick) => fire(t, { type: 'enters-battlefield', sourceId: c.instanceId, controllerId: pid(t, 0), ownerId: pid(t, 0), typeLine: 'Creature', definitionId: c.definitionId }, pick);
const mana = (t, i = 0) => { for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) t.edit({ kind: 'mana', playerId: pid(t, i), color: c, delta: 30, amount: 30 }); };
const life = (t, i = 0) => t.P(i).life;
/** Cast a card from P0's hand through the real game. */
const cast = (t, s, pick) => {
  const c = mk(t, 0, 'hand', { ...s, mana_cost: s.mana_cost || '{1}' }); mana(t);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (r.ok) settle(t, pick);
  if (!r.ok) console.log('cast: ' + r.error);
  return { c, r };
};

const spell = (name, text, x = {}) => card(name, 'Sorcery', text, x);
const attack = (t, list) => { main(t); t.game.phase = 'declare-attackers'; t.game.combatState = { attackers: list.map(a => ({ instanceId: a.instanceId, defenderId: pid(t, 1) })), blockers: [] }; for (const a of list) queueTriggers(t.game, { type: 'attacks', sourceId: a.instanceId, controllerId: pid(t, 0), defendingPlayer: pid(t, 1), defenderId: pid(t, 1) }); };
const zoneOf = (t, c) => locateCardInGame(t.game, c.instanceId)?.zone;
const live = (t, c) => locateCardInGame(t.game, c.instanceId)?.card;
const pick = c => () => c.instanceId;

section('Sylvan Offering');
{
  const t = base(); main(t);
  cast(t, spell('Sylvan Offering', 'Choose an opponent. You and that player each create an X/X green Treefolk creature token.\nChoose an opponent. You and that player each create X 1/1 green Elf Warrior creature tokens.', { cost: '{X}{G}', mana_cost: '{X}{G}' }), d => (d.kind === 'number' ? 3 : undefined));
  for (const i of [0, 1]) {
    const tr = named(t, i, 'Treefolk');
    check(`player ${i}: one 3/3 Treefolk`, tr.length === 1 && effectivePower(tr[0], definitionFor(t.game, tr[0]), t.game) === 3, `${tr.length} ${tr[0] && effectivePower(tr[0], definitionFor(t.game, tr[0]), t.game)}`);
    check(`player ${i}: three Elf Warriors`, bf(t, i).filter(c => /Elf Warrior/.test(definitionFor(t.game, c).typeLine)).length === 3);
  }
}

section("Black Sun's Twilight");
{
  const text = 'Up to one target creature gets -X/-X until end of turn. If X is 5 or more, return a creature card with mana value X or less from your graveyard to the battlefield tapped.';
  for (const x of [5, 4]) {
    const t = base(); main(t);
    const foe = creature(t, 1, 'Ogre', 4, 4);
    const dead = mk(t, 0, 'graveyard', BEAR('Old Bear', { cmc: 2 }));
    const big = mk(t, 0, 'graveyard', BEAR('Huge Bear', { cmc: 9 }));
    cast(t, card("Black Sun's Twilight", 'Instant', text, { cost: '{X}{B}' }), d => (d.kind === 'number' ? x : d.options?.some(o => o.id === foe.instanceId) ? foe.instanceId : undefined));
    if (x === 5) check('X=5: the Ogre dies, the small bear returns tapped, the big one stays', zoneOf(t, foe) === 'graveyard' && zoneOf(t, dead) === 'battlefield' && live(t, dead).tapped && zoneOf(t, big) === 'graveyard', `${zoneOf(t, foe)} ${zoneOf(t, dead)}`);
    else check('X=4: nothing returns', zoneOf(t, dead) === 'graveyard' && zoneOf(t, foe) === 'graveyard', `${zoneOf(t, dead)}`);
  }
}

section('Slash the Ranks');
{
  const t = base(); main(t);
  const a = creature(t, 0, 'Mine', 2, 2), b = creature(t, 1, 'Theirs', 2, 2);
  const boss = creature(t, 1, 'Boss', 3, 3);
  t.P(1).commanders = [{ cardId: boss.definitionId }];
  const walker = perm(t, 1, 'Walker', 'Planeswalker — Test', '', { loyalty: '4' });
  live(t, walker).counters = { loyalty: 4 };
  const rock = perm(t, 1, 'Rock', 'Artifact', '');
  const god = creature(t, 1, 'Stone', 2, 2, 'Creature — Golem', { keywords: ['Indestructible'], text: 'Indestructible' });
  cast(t, spell('Slash the Ranks', 'Destroy all creatures and planeswalkers except for commanders.'));
  check('creatures and the walker are destroyed', zoneOf(t, a) === 'graveyard' && zoneOf(t, b) === 'graveyard' && zoneOf(t, walker) === 'graveyard');
  check('the commander, the artifact and the indestructible one stay', zoneOf(t, boss) === 'battlefield' && zoneOf(t, rock) === 'battlefield' && zoneOf(t, god) === 'battlefield');
}

section('Akroma, Vision of Ixidor');
{
  const t = base(); main(t);
  const ak = creature(t, 0, 'Akroma, Vision of Ixidor', 6, 6, 'Legendary Creature — Angel', { text: 'Flying, first strike, vigilance, trample\nAt the beginning of each combat, until end of turn, each other creature you control gets +1/+1 if it has flying, +1/+1 if it has first strike, and so on for double strike, deathtouch, haste, hexproof, indestructible, lifelink, menace, protection, reach, trample, vigilance, and partner.\nPartner', keywords: ['Flying', 'First strike', 'Vigilance', 'Trample', 'Partner'] });
  const fly = creature(t, 0, 'Flier', 1, 1, 'Creature — Bird', { text: 'Flying, lifelink', keywords: ['Flying', 'Lifelink'] });
  const pro = creature(t, 0, 'Warded', 1, 1, 'Creature — Bear', { text: 'Protection from red', keywords: ['Protection'] });
  const plain = creature(t, 0, 'Plain', 1, 1);
  const foe = creature(t, 1, 'Foe', 1, 1, 'Creature — Bird', { text: 'Flying', keywords: ['Flying'] });
  fire(t, { type: 'begin-combat', playerId: pid(t, 1), controllerId: pid(t, 1) });
  const p = c => effectivePower(live(t, c), definitionFor(t.game, live(t, c)), t.game);
  check('two keywords: +2/+2; protection: +1/+1; none: nothing', p(fly) === 3 && p(pro) === 2 && p(plain) === 1, `${p(fly)} ${p(pro)} ${p(plain)}`);
  check('not Akroma herself, not the opponent', p(ak) === 6 && p(foe) === 1, `${p(ak)} ${p(foe)}`);
}

section('Sword of Hours');
{
  const text = 'Whenever equipped creature attacks, put a +1/+1 counter on it.\nWhenever equipped creature deals combat damage, roll a d12. If the result is greater than the damage dealt or the result is 12, double the number of +1/+1 counters on that creature.\nEquip {2}';
  const real = Math.random;
  for (const [roll, dealt, want] of [[9, 3, 4], [3, 3, 2], [12, 20, 4]]) {
    const t = base(); main(t);
    const sw = perm(t, 0, 'Sword of Hours', 'Artifact — Equipment', text);
    const k = creature(t, 0, 'Knight', 2, 2);
    live(t, k).counters = { '+1/+1': 2 };
    live(t, sw).attachedTo = k.instanceId; live(t, k).attachments = [sw.instanceId];
    Math.random = () => (roll - 1) / 12 + 0.001;
    if (roll === 9) { attack(t, [k]); settle(t); check('attacking puts a counter on the equipped creature', live(t, k).counters['+1/+1'] === 3, `${live(t, k).counters['+1/+1']}`); live(t, k).counters['+1/+1'] = 2; t.game.combatState = null; }
    Math.random = () => (roll - 1) / 12 + 0.001;
    fire(t, { type: 'combat-damage-dealt', sourceId: k.instanceId, controllerId: pid(t, 0), amount: dealt, to: ['player'] });
    Math.random = real;
    check(`roll ${roll} against ${dealt} damage: ${want} counters`, live(t, k).counters['+1/+1'] === want, `${live(t, k).counters['+1/+1']}`);
  }
}

section('Norin the Wary');
{
  const t = base(); main(t);
  const n = creature(t, 0, 'Norin the Wary', 2, 1, 'Legendary Creature — Human Warrior', { text: "When a player casts a spell or a creature attacks, exile Norin. Return it to the battlefield under its owner's control at the beginning of the next end step." });
  fire(t, { type: 'spell-cast', controllerId: pid(t, 1), playerId: pid(t, 1), sourceId: 'x', typeLine: 'Instant' });
  check("an opponent's spell exiles him", zoneOf(t, n) === 'exile', zoneOf(t, n));
  fire(t, { type: 'end-step', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('he returns at the end step', zoneOf(t, n) === 'battlefield', zoneOf(t, n));
  const foe = creature(t, 1, 'Foe');
  queueTriggers(t.game, { type: 'attacks', sourceId: foe.instanceId, controllerId: pid(t, 1), defendingPlayer: pid(t, 0), defenderId: pid(t, 0) });
  queueTriggers(t.game, { type: 'spell-cast', controllerId: pid(t, 0), playerId: pid(t, 0), sourceId: 'y', typeLine: 'Instant' });
  settle(t);
  check('two triggers at once: exiled once', zoneOf(t, n) === 'exile', zoneOf(t, n));
  fire(t, { type: 'end-step', playerId: pid(t, 1), controllerId: pid(t, 1) });
  check('and returned once', zoneOf(t, n) === 'battlefield' && named(t, 0, 'Norin the Wary').length === 1, zoneOf(t, n));
}

section('Smallpox');
{
  const t = base(); main(t);
  const mineC = creature(t, 0, 'Mine'), mineL = perm(t, 0, 'Isle A', 'Land', '');
  const th1 = creature(t, 1, 'Small'), th2 = creature(t, 1, 'Big', 5, 5), thL = perm(t, 1, 'Isle B', 'Land', '');
  const d1 = mk(t, 1, 'hand', BEAR('Held')), d2 = mk(t, 1, 'hand', BEAR('Kept'));
  const l0 = life(t, 0), l1 = life(t, 1);
  cast(t, spell('Smallpox', 'Each player loses 1 life, discards a card, sacrifices a creature of their choice, then sacrifices a land of their choice.'), d => (d.options?.some(o => o.id === th1.instanceId) ? th1.instanceId : d.options?.some(o => o.id === d1.instanceId) ? d1.instanceId : undefined));
  check('each loses 1 life', life(t, 0) === l0 - 1 && life(t, 1) === l1 - 1);
  check('the opponent chose the discard and the creature', zoneOf(t, d1) === 'graveyard' && zoneOf(t, d2) === 'hand' && zoneOf(t, th1) === 'graveyard' && zoneOf(t, th2) === 'battlefield' && asked.some(d => d.playerId === pid(t, 1)));
  check('each sacrifices a creature and a land', zoneOf(t, mineC) === 'graveyard' && zoneOf(t, mineL) === 'graveyard' && zoneOf(t, thL) === 'graveyard');
}

section('Planetary Annihilation');
{
  const t = base(); main(t);
  const mine = Array.from({ length: 8 }, (_, i) => perm(t, 0, `M${i}`, 'Land', ''));
  const theirs = Array.from({ length: 5 }, (_, i) => perm(t, 1, `T${i}`, 'Land', ''));
  const c6 = creature(t, 1, 'Six', 6, 6), c7 = creature(t, 1, 'Seven', 7, 7);
  cast(t, spell('Planetary Annihilation', 'Each player chooses six lands they control, then sacrifices the rest. Planetary Annihilation deals 6 damage to each creature.'));
  check('eight lands become six, five stay five', mine.filter(c => zoneOf(t, c) === 'battlefield').length === 6 && theirs.filter(c => zoneOf(t, c) === 'battlefield').length === 5);
  check('6 damage to each creature', zoneOf(t, c6) === 'graveyard' && zoneOf(t, c7) === 'battlefield');
}

section('Cataclysmic Gearhulk');
{
  const t = base(); main(t);
  const hulk = creature(t, 0, 'Cataclysmic Gearhulk', 4, 5, 'Artifact Creature — Construct', { text: 'Vigilance\nWhen this creature enters, each player chooses an artifact, a creature, an enchantment, and a planeswalker from among the nonland permanents they control, then sacrifices the rest.' });
  const land = perm(t, 0, 'Isle', 'Land', ''), bear = creature(t, 0, 'Bear'), rock = perm(t, 0, 'Rock', 'Artifact', '');
  const a = creature(t, 1, 'A'), b = creature(t, 1, 'B'), e1 = perm(t, 1, 'E1', 'Enchantment', ''), e2 = perm(t, 1, 'E2', 'Enchantment', ''), tl = perm(t, 1, 'L2', 'Land', '');
  enter(t, hulk, d => (d.options?.some(o => o.id === b.instanceId) ? b.instanceId : d.options?.some(o => o.id === e2.instanceId) ? e2.instanceId : /creature/.test(d.prompt || '') && d.options?.some(o => o.id === bear.instanceId) ? bear.instanceId : d.options?.some(o => o.id === rock.instanceId) ? rock.instanceId : undefined));
  check('yours: the chosen artifact and creature stay, the Gearhulk goes, lands stay', zoneOf(t, rock) === 'battlefield' && zoneOf(t, bear) === 'battlefield' && zoneOf(t, hulk) === 'graveyard' && zoneOf(t, land) === 'battlefield', `${zoneOf(t, rock)} ${zoneOf(t, bear)} ${zoneOf(t, hulk)}`);
  check('theirs: one creature, one enchantment', zoneOf(t, a) === 'graveyard' && zoneOf(t, b) === 'battlefield' && zoneOf(t, e1) === 'graveyard' && zoneOf(t, e2) === 'battlefield' && zoneOf(t, tl) === 'battlefield');
}

section('Deadly Brew');
{
  const text = 'Each player sacrifices a creature or planeswalker of their choice. If you sacrificed a permanent this way, you may return another permanent card from your graveyard to your hand.';
  const t = base(); main(t);
  const mine = creature(t, 0, 'Mine'), theirs = creature(t, 1, 'Theirs');
  const old = mk(t, 0, 'graveyard', card('Relic', 'Artifact')), bolt = mk(t, 0, 'graveyard', card('Zap', 'Instant'));
  cast(t, spell('Deadly Brew', text), d => (d.options?.some(o => o.id === old.instanceId) ? old.instanceId : undefined));
  check('both sacrifice; the Relic returns', zoneOf(t, mine) === 'graveyard' && zoneOf(t, theirs) === 'graveyard' && zoneOf(t, old) === 'hand' && zoneOf(t, bolt) === 'graveyard');
  check('neither the sacrificed one nor an instant is offered', !asked.some(d => d.options?.some(o => o.id === mine.instanceId && /return/.test(d.prompt)) || d.options?.some(o => o.id === bolt.instanceId)));
  const u = base(); main(u);
  const o2 = mk(u, 0, 'graveyard', card('Relic', 'Artifact'));
  cast(u, spell('Deadly Brew', text));
  check('with nothing to sacrifice, nothing returns', zoneOf(u, o2) === 'graveyard');
}

section("Olórin's Searing Light");
{
  const text = 'Each opponent exiles a creature with the greatest power among creatures that player controls.\nSpell mastery — If there are two or more instant and/or sorcery cards in your graveyard, Olórin\'s Searing Light deals damage to each opponent equal to the power of the creature they exiled.';
  for (const mastery of [true, false]) {
    const t = base(); main(t);
    const big = creature(t, 1, 'Big', 5, 5), small = creature(t, 1, 'Small', 1, 1), mine = creature(t, 0, 'Mine', 9, 9);
    if (mastery) { mk(t, 0, 'graveyard', card('Zap', 'Instant')); mk(t, 0, 'graveyard', card('Zip', 'Sorcery')); }
    const l = life(t, 1);
    cast(t, card("Olórin's Searing Light", 'Instant', text));
    check(`greatest power exiled${mastery ? ' and 5 damage' : ', no damage'}`, zoneOf(t, big) === 'exile' && zoneOf(t, small) === 'battlefield' && zoneOf(t, mine) === 'battlefield' && life(t, 1) === l - (mastery ? 5 : 0), `${zoneOf(t, big)} ${l - life(t, 1)}`);
  }
}

section('Clackbridge Troll');
{
  for (const pays of [true, false]) {
    const t = base(); main(t);
    const troll = creature(t, 0, 'Clackbridge Troll', 8, 8, 'Creature — Troll', { text: 'Trample, haste\nWhen this creature enters, target opponent creates three 0/1 white Goat creature tokens.\nAt the beginning of combat on your turn, any opponent may sacrifice a creature of their choice. If a player does, tap this creature, you gain 3 life, and you draw a card.' });
    const goat = creature(t, 1, 'Goat', 0, 1);
    const l = life(t, 0), h = hand(t);
    fire(t, { type: 'begin-combat', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => (d.options?.some(o => o.id === goat.instanceId) ? (pays ? goat.instanceId : null) : undefined));
    if (pays) check('paid: tapped, +3 life, a card', zoneOf(t, goat) === 'graveyard' && live(t, troll).tapped && life(t, 0) === l + 3 && hand(t) === h + 1, `${zoneOf(t, goat)} ${life(t, 0) - l} ${hand(t) - h}`);
    else check('declined: nothing happens', zoneOf(t, goat) === 'battlefield' && !live(t, troll).tapped && life(t, 0) === l && hand(t) === h);
  }
}


const inst = (t, name, text, x = {}) => card(name, 'Instant', text, x);
const bolt = (t, i, s) => mk(t, i, 'hand', s);

section('Prismari Charm (one or two targets)');
{
  const text = 'Choose one —\n• Surveil 2, then draw a card.\n• Prismari Charm deals 1 damage to each of one or two targets.\n• Return target nonland permanent to its owner\'s hand.';
  const t = base(); main(t);
  const a = creature(t, 1, 'A', 1, 1);
  const l = life(t, 1);
  cast(t, inst(t, 'Prismari Charm', text), d => (d.options?.some(o => /damage/i.test(o.label)) ? [d.options.find(o => /damage/i.test(o.label)).id] : d.kind === 'choose-many' ? [a.instanceId, pid(t, 1)] : undefined));
  check('1 damage to the creature and 1 to the player', zoneOf(t, a) === 'graveyard' && life(t, 1) === l - 1, `${zoneOf(t, a)} ${l - life(t, 1)} ${asked.map(d => d.prompt)}`);
}

section('Magma Opus');
{
  const text = 'Magma Opus deals 4 damage divided as you choose among any number of targets. Tap two target permanents. Create a 4/4 blue and red Elemental creature token. Draw two cards.\n{U/R}{U/R}, Discard this card: Create a Treasure token.';
  const t = base(); main(t); mana(t);
  const o = mk(t, 0, 'hand', card('Magma Opus', 'Instant', text, { cost: '{6}{U}{R}' }));
  const r = activate(t, o, /Treasure/);
  check('the ability from hand discards it and makes a Treasure', r.ok && zoneOf(t, o) === 'graveyard' && named(t, 0, 'Treasure').length === 1, `${r.error} ${zoneOf(t, o)}`);
  const u = base(); main(u);
  const x = creature(u, 1, 'X', 4, 4), y = creature(u, 1, 'Y'), z = creature(u, 1, 'Z');
  const h = hand(u);
  cast(u, card('Magma Opus', 'Instant', text), d => (d.kind === 'choose-many' && d.min === 2 ? [y.instanceId, z.instanceId] : d.kind === 'choose-many' ? [x.instanceId] : undefined));
  check('the spell: 4 damage, two tapped, an Elemental, two cards, no Treasure', zoneOf(u, x) === 'graveyard' && live(u, y).tapped && named(u, 0, 'Elemental').length === 1 && hand(u) >= h + 2 && named(u, 0, 'Treasure').length === 0, `${zoneOf(u, x)} ${hand(u) - h} ${asked.map(d => d.prompt)}`);
}

section('Cache Grab');
{
  const text = 'Mill four cards. You may put a permanent card from among the cards milled this way into your hand. If you control a Squirrel or returned a Squirrel card to your hand this way, create a Food token.';
  for (const [mode, want] of [['take-squirrel', 1], ['take-rock', 0], ['control', 1]]) {
    const t = base(); main(t);
    const [sq, rock] = top(t, 0, [card('Nutter', 'Creature — Squirrel', '', { p: '1', t: '1' }), card('Rock', 'Artifact'), card('Zap', 'Instant'), card('Zip', 'Instant')]);
    if (mode === 'control') creature(t, 0, 'Mine Squirrel', 1, 1, 'Creature — Squirrel');
    cast(t, inst(t, 'Cache Grab', text), d => (d.options?.some(o => o.id === sq.instanceId) ? (mode === 'take-squirrel' ? sq.instanceId : rock.instanceId) : undefined));
    check(`${mode}: ${want} Food`, named(t, 0, 'Food').length === want && zoneOf(t, mode === 'take-squirrel' ? sq : rock) === 'hand', `${named(t, 0, 'Food').length} ${zoneOf(t, sq)} ${zoneOf(t, rock)} ${asked.map(d => d.prompt)}`);
  }
}

section('Reflector Mage');
{
  const t = base(); main(t);
  const foe = mk(t, 1, 'battlefield', card('Grizzly', 'Creature — Bear', '', { p: '2', t: '2', cost: '{1}{G}' }));
  const mage = creature(t, 0, 'Reflector Mage', 2, 3, 'Creature — Human Wizard', { text: "When this creature enters, return target creature an opponent controls to its owner's hand. That creature's owner can't cast spells with the same name as that creature until your next turn." });
  enter(t, mage, pick(foe));
  check('the creature goes back to hand', zoneOf(t, foe) === 'hand');
  t.game.activePlayerId = pid(t, 1); t.game.turnNumber += 1; mana(t, 1);
  const before = castOptions(t.game, t.P(1), live(t, foe), definitionFor(t.game, live(t, foe))).map(m => m.reasons?.join(' ')).join(' ');
  check('its owner cannot cast it on their turn', /can’t be cast until the next turn/.test(before), before);
  t.game.activePlayerId = pid(t, 0); t.game.turnNumber += 1;
  const after = castOptions(t.game, t.P(1), live(t, foe), definitionFor(t.game, live(t, foe))).map(m => m.reasons?.join(' ')).join(' ');
  check("the lock ends with the Mage controller's next turn", !/can’t be cast until/.test(after), after);
}

section('Heartless Act');
{
  const t = base(); main(t);
  const a = creature(t, 1, 'A', 1, 1); live(t, a).counters = { '+1/+1': 2, shield: 1, flying: 1 };
  cast(t, inst(t, 'Heartless Act', 'Choose one —\n• Destroy target creature with no counters on it.\n• Remove up to three counters from target creature.'), d => (d.options?.some(o => /Remove up to/i.test(o.label)) ? [d.options.find(o => /Remove up to/i.test(o.label)).id] : d.kind === 'choose-many' ? ['+1/+1#0', '+1/+1#1', 'shield#0'] : d.options?.some(o => o.id === a.instanceId) ? a.instanceId : undefined));
  check('the three chosen counters go', !live(t, a).counters['+1/+1'] && !live(t, a).counters.shield && live(t, a).counters.flying === 1, `${JSON.stringify(live(t, a)?.counters)} ${asked.map(d => d.prompt)}`);
}

section('Perplex');
{
  for (const mode of ['counter', 'discard']) {
    const t = base(); main(t);
    const foe = mk(t, 1, 'hand', card('Foe Bolt', 'Instant', 'You gain 5 life.', { cost: '{1}' }));
    const k1 = mk(t, 1, 'hand', BEAR('K1')), k2 = mk(t, 1, 'hand', BEAR('K2'));
    const mine = mk(t, 0, 'hand', card('Perplex', 'Instant', 'Counter target spell unless its controller discards their hand.', { cost: '{1}' }));
    mana(t, 1); mana(t);
    t.game.flow.priority = { holderId: pid(t, 1), passed: [] };
    const l = life(t, 1);
    const r = t.ctl.dispatch({ type: 'play', instanceId: foe.instanceId }, t.as(1));
    const r0 = t.ctl.dispatch({ type: 'play', instanceId: mine.instanceId }, t.as(0));
    settle(t, d => (d.options?.some(o => o.id === 'discard') ? mode : undefined));
    if (mode === 'counter') check('not paid: countered, hand kept', r.ok && r0.ok && life(t, 1) === l && zoneOf(t, foe) === 'graveyard' && zoneOf(t, k1) === 'hand', `${r.error} ${life(t, 1) - l} ${zoneOf(t, foe)}`);
    else check('discarded: the spell resolves', r.ok && r0.ok && life(t, 1) === l + 5 && zoneOf(t, k1) === 'graveyard' && zoneOf(t, k2) === 'graveyard', `${r.error} ${life(t, 1) - l} ${zoneOf(t, k1)}`);
    check('its controller was asked', asked.some(d => d.playerId === pid(t, 1) && d.options?.some(o => o.id === 'discard')));
  }
}

section('Cream of the Crop');
{
  const t = base(); main(t);
  perm(t, 0, 'Cream of the Crop', 'Enchantment', "Whenever a creature you control enters, you may look at the top X cards of your library, where X is that creature's power. If you do, put one of those cards on top of your library and the rest on the bottom of your library in any order.");
  const [a, b, c, d4] = top(t, 0, [BEAR('One'), BEAR('Two'), BEAR('Three'), BEAR('Four')]);
  const big = creature(t, 0, 'Big', 3, 3);
  enter(t, big, d => (d.options?.some(o => o.id === 'yes') ? 'yes' : d.options?.some(o => o.id === c.instanceId) ? c.instanceId : undefined));
  const l = lib(t, 0).map(x => x.instanceId);
  check('the chosen one is on top, the fourth next, the others at the bottom', l[0] === c.instanceId && l[1] === d4.instanceId && l.slice(-2).includes(a.instanceId) && l.slice(-2).includes(b.instanceId), `${asked.map(d => d.prompt)}`);
}

section("Sauron's Ransom");
{
  for (const which of ['down', 'up']) {
    const t = base(); main(t);
    const [a, b, c, d4] = top(t, 0, [BEAR('One'), BEAR('Two'), BEAR('Three'), BEAR('Four')]);
    cast(t, inst(t, "Sauron's Ransom", "Choose an opponent. They look at the top four cards of your library and separate them into a face-down pile and a face-up pile. Put one pile into your hand and the other into your graveyard. The Ring tempts you."), d => (d.kind === 'choose-many' ? [a.instanceId, b.instanceId] : d.options?.some(o => o.id === 'down') ? which : undefined));
    const [h, g] = which === 'down' ? [[a, b], [c, d4]] : [[c, d4], [a, b]];
    check(`${which} pile to hand, the other to the graveyard`, h.every(x => zoneOf(t, x) === 'hand') && g.every(x => zoneOf(t, x) === 'graveyard'), `${asked.map(d => d.prompt)}`);
    check('the opponent split them; the Ring tempts', asked.some(d => d.playerId === pid(t, 1) && d.kind === 'choose-many') && t.P(0).counters?.ringLevel === 1);
    check('the face-down cards are not named to you', !asked.some(d => d.options?.some(o => o.id === 'down' && /One|Two/.test(o.label))));
  }
}

section('Reluctant Role Model');
{
  for (const tapped of [true, false]) {
    const t = base(); main(t);
    const r = creature(t, 0, 'Reluctant Role Model', 2, 2, 'Creature — Human Survivor', { text: 'Survival — At the beginning of your second main phase, if this creature is tapped, put a flying, lifelink, or +1/+1 counter on it.\nWhenever this creature or another creature you control dies, if it had counters on it, put those counters on up to one target creature.' });
    live(t, r).tapped = tapped;
    t.game.phase = 'postcombat-main';
    fire(t, { type: 'precombat-main-start', playerId: pid(t, 0), controllerId: pid(t, 0) });
    check('nothing at the first main phase', !live(t, r).counters?.flying);
    fire(t, { type: 'postcombat-main-start', playerId: pid(t, 0), controllerId: pid(t, 0) }, d => (d.options?.some(o => o.id === 'flying') ? 'flying' : undefined));
    check(tapped ? 'tapped: a flying counter, and it flies' : 'untapped: nothing', tapped ? live(t, r).counters.flying === 1 && cardHasKeyword(live(t, r), definitionFor(t.game, live(t, r)), 'Flying', t.game) : !live(t, r).counters?.flying, `${JSON.stringify(live(t, r).counters)} ${asked.map(d => d.prompt)}`);
  }
}

section('Shadow, Mysterious Assassin');
{
  for (const sac of [true, false]) {
    const t = base(); main(t);
    const s = creature(t, 0, 'Shadow, Mysterious Assassin', 3, 3, 'Legendary Creature — Hedgehog Mercenary', { text: 'Whenever Shadow deals combat damage to a player, you may sacrifice another nonland permanent. If you do, draw two cards and each opponent loses life equal to the mana value of the sacrificed permanent.' });
    const rock = perm(t, 0, 'Rock', 'Artifact', '', { cmc: 4 });
    const l = life(t, 1), h = hand(t);
    fire(t, { type: 'combat-damage-player', sourceId: s.instanceId, controllerId: pid(t, 0), playerId: pid(t, 1), targetId: pid(t, 1), amount: 3, combat: true }, d => (d.options?.some(o => o.id === rock.instanceId) ? (sac ? rock.instanceId : null) : undefined));
    if (sac) check('sacrificed: two cards, 4 life lost', zoneOf(t, rock) === 'graveyard' && hand(t) === h + 2 && life(t, 1) === l - 4, `${zoneOf(t, rock)} ${hand(t) - h} ${l - life(t, 1)} ${asked.map(d => d.prompt)}`);
    else check('declined: nothing', zoneOf(t, rock) === 'battlefield' && hand(t) === h && life(t, 1) === l);
  }
}

section('Star Athlete');
{
  for (const sac of [true, false]) {
    const t = base(); main(t);
    const s = creature(t, 0, 'Star Athlete', 3, 2, 'Creature — Human Warrior', { text: "Whenever this creature attacks, choose up to one target nonland permanent. Its controller may sacrifice it. If they don't, this creature deals 5 damage to that player." });
    const rock = perm(t, 1, 'Rock', 'Artifact', '');
    const l = life(t, 1);
    attack(t, [s]);
    settle(t, d => (d.options?.some(o => o.id === 'sacrifice') ? (sac ? 'sacrifice' : 'keep') : d.options?.some(o => o.id === rock.instanceId) ? rock.instanceId : undefined));
    check(sac ? 'sacrificed: no damage' : 'kept: 5 damage', sac ? zoneOf(t, rock) === 'graveyard' && life(t, 1) === l : zoneOf(t, rock) === 'battlefield' && life(t, 1) === l - 5, `${zoneOf(t, rock)} ${l - life(t, 1)} ${asked.map(d => d.prompt)}`);
  }
}


section('Sword of the Paruns');
{
  const t = base(); main(t); mana(t);
  const sw = perm(t, 0, 'Sword of the Paruns', 'Artifact — Equipment', 'As long as equipped creature is tapped, tapped creatures you control get +2/+0.\nAs long as equipped creature is untapped, untapped creatures you control get +0/+2.\n{3}: You may tap or untap equipped creature.\nEquip {3}');
  const k = creature(t, 0, 'Knight', 2, 2), m = creature(t, 0, 'Mate', 2, 2), foe = creature(t, 1, 'Foe', 2, 2);
  const st = c => { const x = live(t, c), d = definitionFor(t.game, x); return `${effectivePower(x, d, t.game)}/${effectiveToughness(x, d, t.game)}`; };
  check('unattached: nothing', st(k) === '2/2' && st(m) === '2/2', `${st(k)} ${st(m)}`);
  live(t, sw).attachedTo = k.instanceId; live(t, k).attachments = [sw.instanceId];
  check('untapped wielder: untapped creatures +0/+2, yours only', st(k) === '2/4' && st(m) === '2/4' && st(foe) === '2/2', `${st(k)} ${st(m)} ${st(foe)}`);
  const r = activate(t, sw, /tap or untap/, d => (d.options?.some(o => o.id === 'tap') ? 'tap' : undefined));
  check('the ability taps the wielder', r.ok && live(t, k).tapped, `${r.error} ${asked.map(d => d.prompt)}`);
  check('tapped wielder: tapped creatures +2/+0, untapped ones get nothing', st(k) === '4/2' && st(m) === '2/2', `${st(k)} ${st(m)}`);
  const r2 = activate(t, sw, /tap or untap/, d => (d.options?.some(o => o.id === 'untap') ? 'untap' : undefined));
  check('and untaps it', r2.ok && !live(t, k).tapped, `${r2.error}`);
}

done();
