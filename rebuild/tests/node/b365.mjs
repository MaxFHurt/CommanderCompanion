// Card rules batch 87 (agent A): each new card played through the real game (effects-b197A.js).
//   node tests/node/b365.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(365);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, locateCardInGame, applyEffects } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword, resolveCombat } from '../../src/engine/combat.js';
import { validateRequiredAttackers } from '../../src/engine/rules.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const card = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b365-def-${++uid}`;
  t.game.cardDefinitions[id] = { ...d, definitionId: id };
  const c = t.give(i, 'Forest', zone); c.definitionId = id; c.enteredTurn = 0; c.controlSinceTurn = 0;
  return (t.P(i).deck[zone === 'library' ? 'remainingLibrary' : zone] || []).find(x => x.instanceId === c.instanceId) || c;
}
function base() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  t.game.activePlayerId = t.P(0).playerId; t.game.phase = 'precombat-main';
  return t;
}
const bf = (t, i) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const hand = (t, i = 0) => t.P(i).deck.hand;
const exile = (t, i = 0) => t.P(i).deck.exile;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const pid = (t, i) => t.P(i).playerId;
const life = (t, i) => t.P(i).life;
const perm = (t, i, name, type, text = '', x = {}) => mk(t, i, 'battlefield', card(name, type, text, x));
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', text = '', x = {}) => perm(t, i, name, type, text, { p: String(p), t: String(tough), ...x });
const top = (t, i, cards) => { const l = lib(t, i); return cards.slice().reverse().map(s => { const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; }).reverse(); };
const BEAR = (n = 'Cub', x = {}) => card(n, 'Creature — Bear', '', { p: '2', t: '2', ...x });
let asked = [];
/** Resolve everything on the stack and waiting triggers, answering each question with `pick(decision)`. */
function settle(t, pick = () => undefined) {
  asked = [];
  for (let n = 0; n < 80; n++) {
    const d = t.decision();
    if (d) { asked.push(d); let v = pick(d); if (d.kind === 'choose-many' && typeof v === 'string') v = [v]; t.answer(v !== undefined ? v : d.kind === 'confirm' ? true : d.kind === 'number' ? d.max : d.kind === 'choose-many' ? d.options.slice(0, d.max).map(o => o.id) : d.options[0].id); continue; }
    if (!(t.game.stack || []).length && !(t.game.pendingTriggers || []).length) break;
    if (!t.game.flow.priority?.holderId) t.game.flow.priority = { holderId: pid(t, 0), passed: [] };
    t.do(t.game.players.findIndex(p => p.playerId === t.game.flow.priority.holderId), { type: 'pass' });
  }
}
const fire = (t, event, pick) => { queueTriggers(t.game, event); settle(t, pick); };
const ev = (t, type, src, extra = {}) => ({ type, sourceId: src.instanceId, definitionId: src.definitionId, controllerId: src.controllerId, typeLine: definitionFor(t.game, src).typeLine, ...extra });
const activate = (t, c, match, pick) => {
  const row = abilityRows(t.game, t.P(0), c).find(r => match.test(r.ability.text));
  if (!row) return { ok: false, error: 'no ability' };
  const r = t.ctl.dispatch({ type: 'activate', instanceId: c.instanceId, abilityId: row.ability.id }, t.as(0));
  if (r.ok) settle(t, pick);
  return r;
};
const cast = (t, c, pick, i = 0) => {
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(i));
  if (r.ok) settle(t, pick);
  return r;
};
const mana = (t, n = 10) => { for (let k = 0; k < n; k++) perm(t, 0, `Test Rock ${k}`, 'Artifact', '{T}: Add one mana of any color.'); };
const auto = (name, type, text, x = {}) => { const r = analyzeDefinitionSupport(scryfallToDefinition(card(name, type, text, x))); check(`${name}: spell, triggers and abilities read`, r.spell.supported && [...r.triggers, ...r.activated].every(a => a.supported), JSON.stringify(r.unsupported).slice(0, 200)); };
const pickId = c => d => (d.options?.some(o => o.id === c.instanceId) ? c.instanceId : undefined);

section('Discerning Taste');
{
  const text = 'Look at the top four cards of your library. Put one of them into your hand and the rest into your graveyard. You gain life equal to the greatest power among creature cards put into your graveyard this way.';
  auto('Discerning Taste', 'Sorcery', text);
  const t = base(); mana(t);
  const s = mk(t, 0, 'hand', card('Discerning Taste', 'Sorcery', text, { cost: '{2}{B}' }));
  mk(t, 0, 'graveyard', BEAR('Old Giant', { p: '9', t: '9' }));
  const [a, b, c, d] = top(t, 0, [BEAR('Big', { p: '7', t: '7' }), BEAR('Mid', { p: '4', t: '4' }), BEAR('Small', { p: '1', t: '1' }), card('Isle', 'Land')]);
  const l = life(t, 0);
  const r = cast(t, s, d0 => d0.options?.some(o => o.id === a.instanceId) ? (d0.kind === 'choose-many' ? [a.instanceId] : a.instanceId) : undefined);
  check('cast', r.ok, r.error);
  check('kept the big one, three in the graveyard', has(hand(t), a) && has(gy(t), b) && has(gy(t), c) && has(gy(t), d));
  check('gained 4 (greatest power milled, not the 7 kept nor the old 9)', life(t, 0) === l + 4, `${life(t, 0) - l}`);
}

section('Cracked Skull');
{
  const text = "Enchant creature\nWhen this Aura enters, look at target player's hand. You may choose a nonland card from it. That player discards that card.\nWhen enchanted creature is dealt damage, destroy it.";
  auto('Cracked Skull', 'Enchantment — Aura', text);
  const t = base();
  const host = creature(t, 1, 'Host');
  const skull = perm(t, 0, 'Cracked Skull', 'Enchantment — Aura', text); skull.attachedTo = host.instanceId;
  const land = mk(t, 1, 'hand', card('Isle', 'Land')), spell = mk(t, 1, 'hand', card('Zap', 'Instant', 'Draw a card.'));
  fire(t, ev(t, 'enters-battlefield', skull), d => d.options?.some(o => o.id === pid(t, 1)) ? pid(t, 1) : d.options?.some(o => o.id === spell.instanceId) ? (d.kind === 'choose-many' ? [spell.instanceId] : spell.instanceId) : undefined);
  check('the chosen card is discarded, the land stays', has(gy(t, 1), spell) && has(hand(t, 1), land), `${gy(t, 1).length}`);
  const t2 = base();
  const host2 = creature(t2, 1, 'Host'), skull2 = perm(t2, 0, 'Cracked Skull', 'Enchantment — Aura', text); skull2.attachedTo = host2.instanceId;
  const land2 = mk(t2, 1, 'hand', card('Isle', 'Land')); mk(t2, 1, 'hand', card('Zap', 'Instant', 'Draw a card.'));
  try { fire(t2, ev(t2, 'enters-battlefield', skull2), d => d.options?.some(o => o.id === pid(t2, 1)) ? pid(t2, 1) : d.kind === 'choose-many' ? [land2.instanceId] : undefined); } catch {}
  check('a land cannot be picked', has(hand(t2, 1), land2));
  const t3 = base();
  const host3 = creature(t3, 1, 'Host', 2, 9), other3 = creature(t3, 1, 'Other', 2, 9), skull3 = perm(t3, 0, 'Cracked Skull', 'Enchantment — Aura', text); skull3.attachedTo = host3.instanceId;
  fire(t3, { type: 'damage-permanent', sourceId: other3.instanceId, controllerId: pid(t3, 1), targetId: host3.instanceId, amount: 1 });
  check('damaged: the enchanted creature is destroyed, not the damage source', has(gy(t3, 1), host3) && has(bf(t3, 1), other3));
}

section('Lagrella, the Magpie');
{
  const text = 'When Lagrella enters, exile any number of other target creatures controlled by different players until Lagrella leaves the battlefield. When an exiled card enters under your control this way, put two +1/+1 counters on it.';
  auto('Lagrella, the Magpie', 'Legendary Creature — Human Soldier', text, { p: '2', t: '3' });
  const t = base();
  const mine = creature(t, 0, 'Mine'), theirs = creature(t, 1, 'Theirs'), theirs2 = creature(t, 1, 'Theirs Two');
  const L = creature(t, 0, 'Lagrella, the Magpie', 2, 3, 'Legendary Creature — Human Soldier', text);
  let offered = null;
  fire(t, ev(t, 'enters-battlefield', L), d => { if (d.kind === 'choose-many') { offered = d.options.map(o => o.id); return [mine.instanceId, theirs.instanceId, theirs2.instanceId]; } });
  check('Lagrella is not offered', offered && !offered.includes(L.instanceId) && offered.length === 3, `${offered?.length}`);
  check('one per player exiled', has(exile(t, 0), mine) && has(exile(t, 1), theirs) && has(bf(t, 1), theirs2), `${exile(t, 0).length} ${exile(t, 1).length}`);
  moveCard(t.game, L.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); settle(t);
  const back = bf(t, 0).find(c => c.instanceId === mine.instanceId), other = bf(t, 1).find(c => c.instanceId === theirs.instanceId);
  check('both return', !!back && !!other);
  check('only yours gets two counters', back?.counters?.['+1/+1'] === 2 && !other?.counters?.['+1/+1'], `${back?.counters?.['+1/+1']} ${other?.counters?.['+1/+1']}`);
  const t2 = base();
  const x = creature(t2, 1, 'X'), L2 = creature(t2, 0, 'Lagrella, the Magpie', 2, 3, 'Legendary Creature — Human Soldier', text);
  queueTriggers(t2.game, ev(t2, 'enters-battlefield', L2));
  moveCard(t2.game, L2.instanceId, 'graveyard', { onEvent: e => queueTriggers(t2.game, e) });
  settle(t2);
  check('gone before it resolves: nothing is exiled for good', has(bf(t2, 1), x));
}

section('Corrosive Ooze');
{
  const text = 'Whenever this creature blocks or becomes blocked by an equipped creature, destroy all Equipment attached to that creature at end of combat.';
  auto('Corrosive Ooze', 'Creature — Ooze', text, { p: '2', t: '2' });
  const t = base();
  const ooze = creature(t, 0, 'Corrosive Ooze', 2, 2, 'Creature — Ooze', text), knight = creature(t, 1, 'Knight', 3, 3), bare = creature(t, 1, 'Bare');
  const sword = perm(t, 1, 'Sword', 'Artifact — Equipment', 'Equip {1}'), aura = perm(t, 1, 'Ward', 'Enchantment — Aura', 'Enchant creature');
  sword.attachedTo = knight.instanceId; aura.attachedTo = knight.instanceId;
  t.game.phase = 'declare-blockers';
  fire(t, { type: 'blocks', blockerId: bare.instanceId, attackerId: ooze.instanceId, sourceId: bare.instanceId, controllerId: pid(t, 1) });
  check('blocked by an unequipped creature: no delayed trigger', !(t.game.delayedTriggers || []).length);
  fire(t, { type: 'blocks', blockerId: knight.instanceId, attackerId: ooze.instanceId, sourceId: knight.instanceId, controllerId: pid(t, 1) });
  check('waits for end of combat', has(bf(t, 1), sword) && (t.game.delayedTriggers || []).length === 1);
  t.game.phase = 'end-combat';
  fire(t, { type: 'end-combat', playerId: pid(t, 0), controllerId: pid(t, 0) });
  check('the Equipment is destroyed, the Aura and creature stay', has(gy(t, 1), sword) && has(bf(t, 1), aura) && has(bf(t, 1), knight));
}

section('Greatbow Doyen');
{
  const text = "Other Archer creatures you control get +1/+1.\nWhenever an Archer you control deals damage to a creature, that Archer deals that much damage to that creature's controller.";
  auto('Greatbow Doyen', 'Creature — Elf Archer', text, { p: '2', t: '4' });
  const t = base();
  creature(t, 0, 'Greatbow Doyen', 2, 4, 'Creature — Elf Archer', text);
  const a = creature(t, 0, 'Bowman', 2, 2, 'Creature — Elf Archer'), other = creature(t, 0, 'Grunt'), wall = creature(t, 1, 'Wall', 0, 9);
  let l = life(t, 1);
  t.game.phase = 'combat-damage';
  t.game.combatState = { attackers: [{ instanceId: a.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1) }, { instanceId: other.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1) }], blocks: { [wall.instanceId]: {} } };
  fire(t, { type: 'combat-damage-creature', sourceId: a.instanceId, definitionId: a.definitionId, controllerId: pid(t, 0), targetId: wall.instanceId, amount: 3, targetControllerId: pid(t, 1) });
  check('the Archer deals 3 to the controller', life(t, 1) === l - 3, `${l - life(t, 1)}`);
  l = life(t, 1);
  fire(t, { type: 'combat-damage-creature', sourceId: other.instanceId, definitionId: other.definitionId, controllerId: pid(t, 0), targetId: wall.instanceId, amount: 2, targetControllerId: pid(t, 1) });
  check('not for a non-Archer', life(t, 1) === l, `${l - life(t, 1)}`);
  fire(t, { type: 'damage-permanent', sourceId: a.instanceId, controllerId: pid(t, 0), targetId: wall.instanceId, amount: 1 });
  check('noncombat damage too', life(t, 1) === l - 1, `${l - life(t, 1)}`);
}

section('Gimli, Mournful Avenger');
{
  const text = "Gimli has indestructible as long as two or more creatures died under your control this turn.\nWhenever another creature you control dies, put a +1/+1 counter on Gimli. When this ability resolves for the third time this turn, Gimli fights up to one target creature you don't control.";
  auto('Gimli, Mournful Avenger', 'Legendary Creature — Dwarf Warrior', text, { p: '3', t: '2' });
  const t = base();
  const G = creature(t, 0, 'Gimli, Mournful Avenger', 3, 2, 'Legendary Creature — Dwarf Warrior', text), foe = creature(t, 1, 'Ogre', 3, 3);
  const cubs = [1, 2, 3, 4].map(n => creature(t, 0, `Cub ${n}`));
  const die = c => { moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => queueTriggers(t.game, e) }); settle(t, pickId(foe)); };
  die(cubs[0]); check('first: one counter, no fight', G.counters['+1/+1'] === 1 && !asked.length && !cardHasKeyword(G, definitionFor(t.game, G), 'Indestructible', t.game));
  die(cubs[1]); check('second: still no fight, indestructible now', G.counters['+1/+1'] === 2 && !asked.length && cardHasKeyword(G, definitionFor(t.game, G), 'Indestructible', t.game));
  die(cubs[2]); check('third: asked, and Gimli fights', asked.length === 1 && has(gy(t, 1), foe) && has(bf(t, 0), G), `${asked.length} ${G.damageMarked}`);
  const f2 = creature(t, 1, 'Ogre Two', 3, 3);
  die(cubs[3]); check('fourth: no fight', !asked.length && has(bf(t, 1), f2));
}

section('Loki Laufeyson');
{
  const text = "{1}, {T}: When you next cast an instant or sorcery spell with mana value less than or equal to Loki's power this turn, copy that spell. You may choose new targets for the copy.";
  auto('Loki Laufeyson', 'Legendary Creature — God Sorcerer', text, { p: '2', t: '1' });
  for (const [mv, copied] of [[2, true], [3, false]]) {
    const t = base(); mana(t);
    const loki = creature(t, 0, 'Loki Laufeyson', 2, 1, 'Legendary Creature — God Sorcerer', text);
    const r = activate(t, loki, /next cast/);
    check('activated', r.ok, r.error);
    const spell = mk(t, 0, 'hand', card('Study', 'Sorcery', 'Draw a card.', { cost: `{${mv}}`, cmc: mv }));
    const before = hand(t).length;
    cast(t, spell);
    check(`mana value ${mv} with power 2: ${copied ? 'copied' : 'not copied'}`, hand(t).length === before - 1 + (copied ? 2 : 1), `${hand(t).length - before + 1}`);
  }
}

section('Jackal, Genius Geneticist');
{
  const text = "Trample\nWhenever you cast a creature spell with mana value equal to Jackal's power, copy that spell, except the copy isn't legendary. Then put a +1/+1 counter on Jackal. (The copy becomes a token.)";
  auto('Jackal, Genius Geneticist', 'Legendary Creature — Human Scientist', text, { p: '1', t: '1', keywords: ['Trample'] });
  const t = base(); mana(t);
  const J = creature(t, 0, 'Jackal, Genius Geneticist', 1, 1, 'Legendary Creature — Human Scientist', text);
  const big = mk(t, 0, 'hand', card('Bigger', 'Creature — Bear', '', { p: '2', t: '2', cost: '{2}', cmc: 2 }));
  cast(t, big);
  check('mana value 2 with power 1: no copy, no counter', bf(t, 0).filter(c => definitionFor(t.game, c)?.name === 'Bigger').length === 1 && !J.counters['+1/+1']);
  const hero = mk(t, 0, 'hand', card('Old Hero', 'Legendary Creature — Bear', '', { p: '2', t: '2', cost: '{1}', cmc: 1 }));
  cast(t, hero);
  const both = bf(t, 0).filter(c => definitionFor(t.game, c)?.name === 'Old Hero');
  check('mana value 1: a token copy and the card, both stay', both.length === 2 && both.filter(c => c.token).length === 1, `${both.length}`);
  check('the copy is not legendary', both.filter(c => c.token).every(c => !/Legendary/.test(definitionFor(t.game, c).typeLine)) && both.some(c => !c.token && /Legendary/.test(definitionFor(t.game, c).typeLine)));
  check('Jackal gets a counter', J.counters['+1/+1'] === 1, `${J.counters['+1/+1']}`);
}

section('Duggan, Private Detective');
{
  const text = "Duggan's power and toughness are each equal to the number of cards in your hand.\nThe Most Important Punch in History — {1}{G}, {T}: Duggan deals damage equal to twice its power to another target creature. Activate only once.";
  auto('Duggan, Private Detective', 'Legendary Creature — Human Detective', text, { p: '*', t: '*' });
  const t = base(); mana(t);
  for (let i = 0; i < 3; i++) mk(t, 0, 'hand', BEAR(`Held ${i}`));
  const D = creature(t, 0, 'Duggan, Private Detective', '*', '*', 'Legendary Creature — Human Detective', text), foe = creature(t, 1, 'Titan', 5, 7);
  let offered = [];
  const r = activate(t, D, /twice its power/, d => { if (d.options) offered = d.options.map(o => o.id); return pickId(foe)(d); });
  check('activated, Duggan not offered', r.ok && !offered.includes(D.instanceId), r.error);
  check('6 damage from power 3', Number(bf(t, 1).find(c => c.instanceId === foe.instanceId)?.damageMarked || 0) === 6, `${foe.damageMarked}`);
  D.tapped = false;
  check('only once', !activate(t, D, /twice its power/, pickId(foe)).ok);
}

section("Aspirant's Ascent and Plague Nurse (toxic until end of turn)");
{
  const ascent = 'Until end of turn, target creature gets +1/+3 and gains flying and toxic 1.';
  auto("Aspirant's Ascent", 'Instant', ascent);
  const nurse = 'Toxic 2\n{2}{G}: Each other creature you control with toxic gains toxic 1 until end of turn. Activate only once each turn.';
  auto('Plague Nurse', 'Creature — Phyrexian Cleric', nurse, { p: '3', t: '4', keywords: ['Toxic'] });
  const t = base(); mana(t);
  const a = creature(t, 0, 'Runner'), plain = creature(t, 0, 'Plain');
  const s = mk(t, 0, 'hand', card("Aspirant's Ascent", 'Instant', ascent, { cost: '{U}' }));
  const r = cast(t, s, pickId(a));
  const d = () => definitionFor(t.game, a);
  check('+1/+3, flying, toxic', r.ok && effectivePower(a, d(), t.game) === 3 && effectiveToughness(a, d(), t.game) === 5 && cardHasKeyword(a, d(), 'Flying', t.game) && cardHasKeyword(a, d(), 'Toxic', t.game), r.error);
  const N = creature(t, 0, 'Plague Nurse', 3, 4, 'Creature — Phyrexian Cleric', nurse, { keywords: ['Toxic'] });
  check('activated', activate(t, N, /gains toxic 1/).ok);
  t.game.phase = 'combat-damage';
  t.game.combatState = { attackers: [a, plain, N].map(c => ({ instanceId: c.instanceId, playerId: pid(t, 0), defenderId: pid(t, 1) })), blocks: {} };
  resolveCombat(t.game, { attackerPlayerId: pid(t, 0), onEvent: () => {} });
  check('poison: Runner 2, Nurse 2 (not boosted), plain creature none', t.P(1).poison === 4, `${t.P(1).poison}`);
}

section('Cavernous Maw');
{
  const text = "{T}: Add {C}.\n{2}: This land becomes a 3/3 Elemental creature until end of turn. It's still a Cave land. Activate only if the number of other Caves you control plus the number of Cave cards in your graveyard is three or greater.";
  auto('Cavernous Maw', 'Land — Cave', text);
  const t = base(); mana(t);
  const M = perm(t, 0, 'Cavernous Maw', 'Land — Cave', text);
  perm(t, 0, 'Cave A', 'Land — Cave'); mk(t, 0, 'graveyard', card('Cave B', 'Land — Cave'));
  check('only two other Caves: refused', !activate(t, M, /becomes a 3\/3/).ok);
  mk(t, 0, 'graveyard', card('Cave C', 'Land — Cave'));
  const r = activate(t, M, /becomes a 3\/3/);
  const now = bf(t, 0).find(c => c.instanceId === M.instanceId);
  check('three: a 3/3 that is still a land', r.ok && Number(effectivePower(now, definitionFor(t.game, now), t.game)) === 3 && /Land/.test(definitionFor(t.game, M).typeLine), r.error);
}

section('Sloppity Bilepiper');
{
  const text = 'Jolly Gutpipes — {2}, {T}, Sacrifice a creature: The next creature spell you cast this turn has cascade.';
  auto('Sloppity Bilepiper', 'Creature — Demon', text, { p: '3', t: '3' });
  const t = base(); mana(t);
  const S = creature(t, 0, 'Sloppity Bilepiper', 3, 3, 'Creature — Demon', text), food = creature(t, 0, 'Fodder');
  check('activated', activate(t, S, /cascade/, pickId(food)).ok);
  const hit = top(t, 0, [BEAR('Cheap', { cost: '{1}', cmc: 1 })])[0];
  const spell = mk(t, 0, 'hand', card('Ox', 'Creature — Ox', '', { p: '4', t: '4', cost: '{3}', cmc: 3 }));
  cast(t, spell, d => d.kind === 'confirm' ? true : d.options?.[0]?.id);
  check('cascade cast the cheaper card', has(bf(t, 0), hit), `${lib(t, 0).includes(hit)} ${exile(t, 0).length}`);
}

section('Dovin, Grand Arbiter +1');
{
  const text = '+1: Until end of turn, whenever a creature you control deals combat damage to a player, put a loyalty counter on Dovin.';
  auto('Dovin, Grand Arbiter', 'Legendary Planeswalker — Dovin', text, { loyalty: '3' });
  const t = base();
  const D = perm(t, 0, 'Dovin, Grand Arbiter', 'Legendary Planeswalker — Dovin', text, { loyalty: '3' }); D.counters = { loyalty: 3 };
  const a = creature(t, 0, 'Hitter'), b = creature(t, 1, 'Theirs');
  check('activated', activate(t, D, /combat damage/).ok);
  fire(t, ev(t, 'combat-damage-player', a, { playerId: pid(t, 1), amount: 2 }));
  fire(t, ev(t, 'combat-damage-player', a, { playerId: pid(t, 1), amount: 2 }));
  fire(t, ev(t, 'combat-damage-player', b, { playerId: pid(t, 0), amount: 2 }));
  check('one counter for each of yours, none for theirs', D.counters.loyalty === 6, `${D.counters.loyalty}`);
}

section('Crop Sigil');
{
  const text = 'At the beginning of your upkeep, you may mill a card.\nDelirium — {2}{G}, Sacrifice this enchantment: Return up to one target creature card and up to one target land card from your graveyard to your hand. Activate only if there are four or more card types among cards in your graveyard.';
  auto('Crop Sigil', 'Enchantment', text);
  const t = base(); mana(t);
  const S = perm(t, 0, 'Crop Sigil', 'Enchantment', text);
  const c = mk(t, 0, 'graveyard', BEAR('Dead')), l = mk(t, 0, 'graveyard', card('Isle', 'Land'));
  mk(t, 0, 'graveyard', card('Zap', 'Instant', 'Draw a card.'));
  check('three types: refused', !activate(t, S, /Return up to one/).ok);
  mk(t, 0, 'graveyard', card('Rock', 'Artifact'));
  const r = activate(t, S, /Return up to one/, d => pickId(c)(d) ?? pickId(l)(d));
  check('both come back', r.ok && has(hand(t), c) && has(hand(t), l), `${r.error} ${hand(t).length}`);
  const t2 = base(); mana(t2);
  const S2 = perm(t2, 0, 'Crop Sigil', 'Enchantment', text);
  const c2 = mk(t2, 0, 'graveyard', BEAR('Dead'));
  for (const s of [card('Zap', 'Instant'), card('Rock', 'Artifact'), card('Aura', 'Enchantment')]) mk(t2, 0, 'graveyard', s);
  const r2 = activate(t2, S2, /Return up to one/, pickId(c2));
  check('no land card: the creature still comes back', r2.ok && has(hand(t2), c2), r2.error);
}

section('Taj-Nar Swordsmith');
{
  const text = 'When this creature enters, you may pay {X}. If you do, search your library for an Equipment card with mana value X or less, put that card onto the battlefield, then shuffle.';
  auto('Taj-Nar Swordsmith', 'Creature — Cat Soldier', text, { p: '2', t: '3' });
  const t = base(); mana(t, 3);
  const S = creature(t, 0, 'Taj-Nar Swordsmith', 2, 3, 'Creature — Cat Soldier', text);
  const small = mk(t, 0, 'library', card('Dagger', 'Artifact — Equipment', '', { cost: '{2}', cmc: 2 })), big = mk(t, 0, 'library', card('Maul', 'Artifact — Equipment', '', { cost: '{3}', cmc: 3 }));
  let found = [];
  fire(t, ev(t, 'enters-battlefield', S), d => { if (d.options?.some(o => o.id === '2')) return '2'; if (d.options?.some(o => o.id === small.instanceId)) { found = d.options.map(o => o.id); return small.instanceId; } });
  check('X = 2: only the cheap one offered', found.includes(small.instanceId) && !found.includes(big.instanceId));
  check('it enters, two mana spent', has(bf(t, 0), small) && bf(t, 0).filter(c => c.tapped).length === 2, `${bf(t, 0).filter(c => c.tapped).length}`);
  const t2 = base(); mana(t2, 3);
  const S2 = creature(t2, 0, 'Taj-Nar Swordsmith', 2, 3, 'Creature — Cat Soldier', text);
  const n = bf(t2, 0).length;
  fire(t2, ev(t2, 'enters-battlefield', S2), () => 'none');
  check('declined: nothing happens', bf(t2, 0).length === n && !bf(t2, 0).some(c => c.tapped));
}

section('Isareth the Awakener');
{
  const text = 'Deathtouch\nWhenever Isareth attacks, you may pay {X}. When you do, return target creature card with mana value X from your graveyard to the battlefield with a corpse counter on it. If that creature would leave the battlefield, exile it instead of putting it anywhere else.';
  auto('Isareth the Awakener', 'Legendary Creature — Human Wizard', text, { p: '3', t: '3', keywords: ['Deathtouch'] });
  const t = base(); mana(t, 4);
  const I = creature(t, 0, 'Isareth the Awakener', 3, 3, 'Legendary Creature — Human Wizard', text);
  const two = mk(t, 0, 'graveyard', BEAR('Two', { cost: '{2}', cmc: 2 })), three = mk(t, 0, 'graveyard', BEAR('Three', { cost: '{3}', cmc: 3 }));
  let offered = [];
  fire(t, ev(t, 'attacks', I, { attackerId: I.instanceId, defenderId: pid(t, 1) }), d => { if (d.options?.some(o => o.id === '2')) return '2'; if (d.options) { offered = d.options.map(o => o.id); return two.instanceId; } });
  const back = bf(t, 0).find(c => c.instanceId === two.instanceId);
  check('only mana value 2 offered, returned with a corpse counter', offered.length === 1 && offered[0] === two.instanceId && back?.counters?.corpse === 1 && !has(bf(t, 0), three), `${offered.length}`);
  moveCard(t.game, two.instanceId, 'graveyard', { onEvent: () => {} });
  check('it would leave: exiled instead', has(exile(t), two));
}

section("Silver Surfer: the lure");
{
  const text = 'Flying\nWhenever Silver Surfer deals combat damage to a player, until the end of your next turn, target creature attacks that player each combat if able.';
  auto("Silver Surfer, Galactus's Herald", 'Legendary Creature — Alien Hero', text, { p: '4', t: '5', keywords: ['Flying'] });
  const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false; t.game.activePlayerId = pid(t, 0); t.game.turnNumber = 4;
  const S = creature(t, 0, "Silver Surfer, Galactus's Herald", 4, 5, 'Legendary Creature — Alien Hero', text), pawn = creature(t, 2, 'Pawn');
  fire(t, ev(t, 'combat-damage-player', S, { playerId: pid(t, 1), amount: 4 }), pickId(pawn));
  t.game.turnNumber = 5; t.game.activePlayerId = pid(t, 2); t.game.phase = 'declare-attackers';
  const need = who => validateRequiredAttackers({ game: t.game, player: t.P(2), draft: who === null ? [] : [{ instanceId: pawn.instanceId, defenderId: pid(t, who) }] }).legal;
  check('must attack the damaged player', !need(null) && !need(0) && need(1));
  t.P(0).lastTurnB189A = 4; t.game.turnNumber = 7; t.game.activePlayerId = pid(t, 0);
  t.P(0).lastTurnB189A = 7; t.game.turnNumber = 8; t.game.activePlayerId = pid(t, 2);
  check('over after the end of your next turn', need(null));
}

section('Spawning Pool');
{
  const text = 'This land enters tapped.\n{T}: Add {B}.\n{1}{B}: This land becomes a 1/1 black Skeleton creature with "{B}: Regenerate this creature" until end of turn. It\'s still a land.';
  auto('Spawning Pool', 'Land', text);
  const t = base(); mana(t);
  const L = perm(t, 0, 'Spawning Pool', 'Land', text);
  check('activated', activate(t, L, /becomes a 1\/1/).ok);
  const now = () => bf(t, 0).find(c => c.instanceId === L.instanceId);
  check('a 1/1 creature', Number(effectivePower(now(), definitionFor(t.game, now()), t.game)) === 1);
  const r = activate(t, now(), /^\{B\}: Regenerate/);
  check('has the regenerate ability', r.ok, r.error);
  applyEffects(t.game, pid(t, 0), [{ kind: 'destroy', bind: 'x' }], { x: L.instanceId });
  check('regenerates instead of dying', has(bf(t, 0), L));
}

section('Human Torch');
{
  const text = 'Whenever Human Torch attacks, you may pay {R}{G}{W}{U}. If you do, until end of turn, whenever he deals combat damage to an opponent, he deals that much damage to each other opponent.';
  auto('Human Torch', 'Legendary Creature — Human Hero', text, { p: '3', t: '2' });
  for (const paid of [true, false]) {
    const t = newGame(['simic', 'simic', 'simic']); t.keepAll(); t.autoPass = false; t.game.activePlayerId = pid(t, 0); t.game.phase = 'declare-attackers';
    mana(t, 4);
    const H = creature(t, 0, 'Human Torch', 3, 2, 'Legendary Creature — Human Hero', text);
    fire(t, ev(t, 'attacks', H, { attackerId: H.instanceId, defenderId: pid(t, 1) }), d => (paid ? undefined : d.kind === 'confirm' ? false : d.options?.find(o => /don|no|skip/i.test(o.label))?.id));
    const l = [life(t, 0), life(t, 1), life(t, 2)];
    fire(t, ev(t, 'combat-damage-player', H, { playerId: pid(t, 1), amount: 3 }));
    check(paid ? 'paid: the other opponent takes 3 too, nobody else' : 'not paid: nothing', life(t, 2) === l[2] - (paid ? 3 : 0) && life(t, 1) === l[1] && life(t, 0) === l[0], `${[l[0] - life(t, 0), l[1] - life(t, 1), l[2] - life(t, 2)]}`);
  }
}

section('Haunting Imitation');
{
  const text = "Each player reveals the top card of their library. For each creature card revealed this way, create a token that's a copy of that card, except it's 1/1, it's a Spirit in addition to its other types, and it has flying. If no creature cards were revealed this way, return Haunting Imitation to its owner's hand.";
  auto('Haunting Imitation', 'Sorcery', text);
  const t = base(); mana(t);
  top(t, 0, [BEAR('Giant', { p: '6', t: '6' })]); top(t, 1, [card('Isle', 'Land')]);
  const s = mk(t, 0, 'hand', card('Haunting Imitation', 'Sorcery', text, { cost: '{2}{U}', cmc: 3 }));
  check('cast', cast(t, s).ok);
  const tok = bf(t, 0).find(c => c.token && definitionFor(t.game, c).name === 'Giant');
  const d = tok && definitionFor(t.game, tok);
  check('a 1/1 flying Spirit Bear copy', !!tok && Number(effectivePower(tok, d, t.game)) === 1 && /Spirit/.test(d.typeLine) && /Bear/.test(d.typeLine) && cardHasKeyword(tok, d, 'Flying', t.game), d?.typeLine);
  check('the card goes to the graveyard', has(gy(t), s));
  const t2 = base(); mana(t2);
  top(t2, 0, [card('Isle', 'Land')]); top(t2, 1, [card('Isle', 'Land')]);
  const s2 = mk(t2, 0, 'hand', card('Haunting Imitation', 'Sorcery', text, { cost: '{2}{U}', cmc: 3 }));
  cast(t2, s2);
  check('no creature: back to hand', has(hand(t2), s2), `${has(gy(t2), s2)}`);
}

done();
