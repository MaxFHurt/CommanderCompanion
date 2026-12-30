// Card rules batch 88 (agent A): each new card played through the real game (effects-b198A.js).
//   node tests/node/b368.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(368);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { moveCard, definitionFor, applyEffects } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { effectivePower, effectiveToughness, cardHasKeyword } from '../../src/engine/combat.js';
import { abilityRows } from '../../src/game/legal.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';
import { attach } from '../../src/game/attachments.js';
import { candidatesFor } from '../../src/game/requirements.js';

let uid = 0;
const card = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, loyalty: x.loyalty ?? null, cmc: x.cmc || 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b368-def-${++uid}`;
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
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const gy = (t, i = 0) => t.P(i).deck.graveyard;
const lib = (t, i = 0) => t.P(i).deck.remainingLibrary;
const hand = (t, i = 0) => t.P(i).deck.hand;
const has = (list, c) => list.some(x => x.instanceId === c.instanceId);
const pid = (t, i) => t.P(i).playerId;
const life = (t, i) => t.P(i).life;
const perm = (t, i, name, type, text = '', x = {}) => mk(t, i, 'battlefield', card(name, type, text, x));
const creature = (t, i, name, p = 2, tough = 2, type = 'Creature — Bear', text = '', x = {}) => perm(t, i, name, type, text, { p: String(p), t: String(tough), ...x });
const top = (t, i, s) => { const l = lib(t, i); const c = mk(t, i, 'library', s); l.splice(l.indexOf(c), 1); l.unshift(c); return c; };
let asked = [];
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
const MANA = { Island: 'U', Forest: 'G', Mountain: 'R', Swamp: 'B', Plains: 'W' };
const lands = (t, i, name, n, type = `Basic Land — ${name}`) => Array.from({ length: n }, () => { const c = perm(t, i, name, type, `{T}: Add {${MANA[name]}}.`); c.manaCapacityColor = MANA[name]; c.manaCapacityOptions = [MANA[name]]; c.manaCapacityRegistered = true; const m = t.P(i).mana; m.available = { ...(m.available || {}), [MANA[name]]: Number(m.available?.[MANA[name]] || 0) + 1 }; if (m.capacity) m.capacity = { ...m.capacity, [MANA[name]]: Number(m.capacity[MANA[name]] || 0) + 1 }; return c; });
const spellTrigger = (t, scry) => { const s = mk(t, 0, 'hand', scry); return ev(t, 'spell-cast', s, { fromZone: 'hand' }); };
const oppTarget = d => d.options;

section('Vraska, the Cutting Glare');
const VRASKA = card('Vraska, the Cutting Glare', 'Legendary Creature — Gorgon Assassin', "Deathtouch\nWhen Vraska enters, if you control six or more lands, destroy target permanent an opponent controls. They create a Treasure token. (It's an artifact with \"{T}, Sacrifice this token: Add one mana of any color.\")", { p: '3', t: '3' });
for (const six of [true, false]) {
  const t = base(); lands(t, 0, 'Forest', six ? 6 : 5);
  const victim = perm(t, 1, 'Relic', 'Artifact');
  const v = mk(t, 0, 'battlefield', VRASKA);
  fire(t, ev(t, 'enters-battlefield', v), d => d.options.find(o => o.id === victim.instanceId)?.id);
  const treasure = bf(t, 1).some(c => definitionFor(t.game, c)?.name === 'Treasure');
  if (six) { check('six lands: destroyed, its controller gets a Treasure', !has(bf(t, 1), victim) && treasure && !bf(t, 0).some(c => definitionFor(t.game, c)?.name === 'Treasure')); }
  else check('five lands: nothing destroyed and no Treasure', has(bf(t, 1), victim) && !treasure);
}

section('Joyful Stormsculptor');
{
  const def = card('Joyful Stormsculptor', 'Creature — Human Shaman', 'Whenever you cast a spell that has convoke, this creature deals 1 damage to each opponent and each battle they protect.', { p: '2', t: '2' });
  const t = base(); mk(t, 0, 'battlefield', def);
  const battle = perm(t, 0, 'Invasion', 'Battle — Siege', '', {}); battle.counters = { defense: 4 }; battle.protectorId = pid(t, 1);
  const l = life(t, 1);
  fire(t, spellTrigger(t, card('Plain', 'Instant', 'Draw a card.')));
  check('a spell without convoke does nothing', life(t, 1) === l);
  fire(t, spellTrigger(t, card('Mob', 'Sorcery', 'Convoke\nDraw a card.', { keywords: ['Convoke'] })));
  check('a convoke spell: 1 damage to the opponent and their battle', life(t, 1) === l - 1 && battle.counters.defense === 3, `${l} -> ${life(t, 1)}, ${battle.counters.defense}`);
}

section('Combine Guildmage');
{
  const t = base(); lands(t, 0, 'Island', 3, 'Basic Land — Island'); lands(t, 0, 'Forest', 2);
  const g = perm(t, 0, 'Combine Guildmage', 'Creature — Merfolk Wizard', '{1}{G}, {T}: This turn, each creature you control enters with an additional +1/+1 counter on it.\n{1}{U}, {T}: Move a +1/+1 counter from target creature you control onto another target creature you control.', { p: '2', t: '2' });
  const a = creature(t, 0, 'A'), b = creature(t, 0, 'B'); a.counters = { '+1/+1': 2 };
  let n = 0;
  const r = activate(t, g, /Move a/, d => (n++ === 0 ? a.instanceId : b.instanceId));
  check('one counter moves', r.ok && a.counters['+1/+1'] === 1 && b.counters['+1/+1'] === 1, `${r.error} ${JSON.stringify([a.counters, b.counters])}`);
}

section("Liliana's Scrounger");
{
  const def = card("Liliana's Scrounger", 'Creature — Human Wizard', 'At the beginning of each end step, if a creature died this turn, you may put a loyalty counter on a Liliana planeswalker you control.', { p: '3', t: '2' });
  for (const died of [true, false]) {
    const t = base(); const s = mk(t, 0, 'battlefield', def);
    const lili = perm(t, 0, 'Liliana', 'Legendary Planeswalker — Liliana', '', { loyalty: '3' }); lili.counters = { loyalty: 3 };
    if (died) t.game.creatureDiedTurn = t.game.turnNumber;
    fire(t, { type: 'end-step', controllerId: pid(t, 0), activePlayerId: pid(t, 0) }, d => d.options.find(o => o.id === lili.instanceId)?.id);
    check(died ? 'a creature died: the loyalty counter' : 'nothing died: no counter', lili.counters.loyalty === (died ? 4 : 3), JSON.stringify(lili.counters));
  }
}

section('Hans Eriksson');
{
  const def = card('Hans Eriksson', 'Legendary Creature — Human Scout', "Whenever Hans Eriksson attacks, reveal the top card of your library. If it's a creature card, put it onto the battlefield tapped and attacking defending player or a planeswalker they control. Otherwise, put that card into your hand. When you put a creature card onto the battlefield this way, it fights Hans Eriksson.", { p: '4', t: '6' });
  const go = (topCard) => {
    const t = base(); const h = mk(t, 0, 'battlefield', def);
    const c = top(t, 0, topCard);
    t.game.phase = 'declare-attackers';
    t.game.combatState = { attackers: [{ playerId: pid(t, 0), instanceId: h.instanceId, defenderId: pid(t, 1), targetId: null }], blocks: {} };
    fire(t, ev(t, 'attacks', h, { defendingPlayerId: pid(t, 1), defenderId: pid(t, 1) }));
    return { t, h, c };
  };
  const a = go(card('Grunt', 'Creature — Orc', '', { p: '3', t: '8' }));
  const inPlay = bf(a.t).find(x => x.instanceId === a.c.instanceId);
  check('a creature enters tapped and attacking', !!inPlay && inPlay.tapped && a.t.game.combatState.attackers.some(x => x.instanceId === a.c.instanceId && x.defenderId === pid(a.t, 1)));
  check('it fights Hans', inPlay && a.h.damageMarked === 3 && has(gy(a.t), a.c) === false ? true : (a.h.damageMarked === 3 && has(gy(a.t), a.c)), `${a.h.damageMarked}`);
  const b = go(card('Bolt', 'Instant', 'Draw a card.'));
  check('not a creature: to hand', has(hand(b.t), b.c) && !b.h.damageMarked);
}

section('Meek Attack');
{
  const def = card('Meek Attack', 'Enchantment', '{1}{R}: You may put a creature card with total power and toughness 5 or less from your hand onto the battlefield. That creature gains haste. At the beginning of the next end step, sacrifice that creature.');
  const t = base(); lands(t, 0, 'Mountain', 2); const m = mk(t, 0, 'battlefield', def);
  const small = mk(t, 0, 'hand', card('Small', 'Creature — Bear', '', { p: '2', t: '3' }));
  const big = mk(t, 0, 'hand', card('Big', 'Creature — Bear', '', { p: '3', t: '3' }));
  let offered = [];
  const r = activate(t, m, /onto the battlefield/, d => { if (!d.options) return undefined; offered = offered.concat(d.options.map(o => o.id)); return d.options.some(o => o.id === small.instanceId) ? small.instanceId : undefined; });
  check('only the small creature is offered', offered.includes(small.instanceId) && !offered.includes(big.instanceId), `${r.error} ${offered}`);
  const c = bf(t).find(x => x.instanceId === small.instanceId);
  check('it enters with haste', !!c && cardHasKeyword(c, definitionFor(t.game, c), 'haste', t.game));
  fire(t, { type: 'end-step', controllerId: pid(t, 0), activePlayerId: pid(t, 0) });
  check('sacrificed at the next end step', !has(bf(t), small) && has(gy(t), small));
}

section('Airtight Alibi');
{
  const def = card('Airtight Alibi', 'Enchantment — Aura', "Flash\nEnchant creature\nWhen this Aura enters, untap enchanted creature. It gains hexproof until end of turn. If it's suspected, it's no longer suspected.\nEnchanted creature gets +2/+2 and can't become suspected.");
  const t = base(); const host = creature(t, 0, 'Host'); host.tapped = true; host.suspected = true; host.temporaryEffects = [{ kind: 'keyword', keyword: 'menace', enabled: true, suspect: true }];
  const a = mk(t, 0, 'battlefield', def); attach(t.game, a.instanceId, host.instanceId);
  fire(t, ev(t, 'enters-battlefield', a));
  check('untapped, hexproof, no longer suspected', !host.tapped && !host.suspected && cardHasKeyword(host, definitionFor(t.game, host), 'hexproof', t.game) && !cardHasKeyword(host, definitionFor(t.game, host), 'menace', t.game));
  check('the Aura itself got no hexproof', !cardHasKeyword(a, definitionFor(t.game, a), 'hexproof', t.game));
  check('+2/+2', effectivePower(host, definitionFor(t.game, host), t.game) === 4 && effectiveToughness(host, definitionFor(t.game, host), t.game) === 4);
  applyEffects(t.game, pid(t, 0), [{ kind: 'suspect', bind: 'x' }], { x: host.instanceId });
  check("can't become suspected", !host.suspected);
}

section('Aura Finesse');
{
  const def = card('Aura Finesse', 'Instant', 'Attach target Aura you control to target creature.\nDraw a card.', { cost: '{U}', cmc: 1 });
  const t = base(); lands(t, 0, 'Island', 1);
  const a1 = creature(t, 0, 'One'), a2 = creature(t, 1, 'Two');
  const aura = perm(t, 0, 'Boon', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+1.'); attach(t.game, aura.instanceId, a1.instanceId);
  const f = mk(t, 0, 'hand', def), before = hand(t).length;
  let k = 0;
  const r = t.ctl.dispatch({ type: 'play', instanceId: f.instanceId }, t.as(0));
  settle(t, d => (k++ === 0 ? aura.instanceId : a2.instanceId));
  check('the Aura moves and a card is drawn', r.ok && aura.attachedTo === a2.instanceId && hand(t).length === before, `${r.error} ${aura.attachedTo === a2.instanceId} ${hand(t).length}/${before}`);
}

section('Seven of Nine, Unassimilated');
{
  const def = card('Seven of Nine, Unassimilated', 'Legendary Artifact Creature — Human Officer', "At the beginning of your first main phase, draw a card. Then discard a card unless you control five or more differently named lands.\n{6}{U}: Seven of Nine's base power and toughness become 7/9. Activate only if you control seven or more differently named lands.", { p: '1', t: '1' });
  const names = ['Island', 'Forest', 'Plains', 'Swamp', 'Mountain', 'Wastes', 'Tower'];
  for (const n of [6, 7]) {
    const t = base(); const s = mk(t, 0, 'battlefield', def);
    names.slice(0, n).forEach(x => perm(t, 0, x, x === 'Island' ? 'Basic Land — Island' : 'Land', x === 'Island' ? '' : '{T}: Add {C}.'));
    lands(t, 0, 'Island', 7);
    const r = activate(t, s, /base power/);
    check(n === 7 ? 'seven names: becomes 7/9' : 'six names: not allowed', n === 7 ? r.ok && effectivePower(s, definitionFor(t.game, s), t.game) === 7 && effectiveToughness(s, definitionFor(t.game, s), t.game) === 9 : !r.ok, r.error);
  }
}

section('Curse of the Werefox');
{
  const def = card('Curse of the Werefox', 'Sorcery', "Create a Monster Role token attached to target creature you control. When you do, that creature fights up to one target creature you don't control.", { cost: '{G}', cmc: 1 });
  for (const foePick of [true, false]) {
    const t = base(); lands(t, 0, 'Forest', 1);
    const mine = creature(t, 0, 'Mine', 3, 3), foe = creature(t, 1, 'Foe', 1, 2);
    const s = mk(t, 0, 'hand', def);
    let k = 0;
    const r = t.ctl.dispatch({ type: 'play', instanceId: s.instanceId }, t.as(0));
    settle(t, d => (k++ === 0 ? mine.instanceId : foePick ? foe.instanceId : null));
    const role = bf(t).find(c => c.attachedTo === mine.instanceId);
    check(`${foePick ? 'with' : 'without'} a fight: role on the creature`, r.ok && !!role, r.error);
    if (foePick) check('the fight kills the other creature', has(gy(t, 1), foe) && mine.damageMarked === 1, `${mine.damageMarked}`);
    else check('no second target: no fight', has(bf(t, 1), foe) && !mine.damageMarked);
  }
}

section('Voracious Dragon');
{
  const def = card('Voracious Dragon', 'Creature — Dragon', 'Flying\nDevour 1\nWhen this creature enters, it deals damage to any target equal to twice the number of Goblins it devoured.', { p: '4', t: '4', cost: '{R}', cmc: 1, keywords: ['Flying', 'Devour'] });
  const t = base(); lands(t, 0, 'Mountain', 1);
  const g1 = creature(t, 0, 'Gob1', 1, 1, 'Creature — Goblin'), g2 = creature(t, 0, 'Gob2', 1, 1, 'Creature — Goblin'), o = creature(t, 0, 'Elf', 1, 1, 'Creature — Elf');
  const d = mk(t, 0, 'hand', def), l = life(t, 1);
  const r = t.ctl.dispatch({ type: 'play', instanceId: d.instanceId }, t.as(0));
  settle(t, q => (q.kind === 'choose-many' ? q.options.map(x => x.id) : q.options.find(x => x.id === pid(t, 1))?.id));
  check('two Goblins of three devoured: 4 damage', r.ok && life(t, 1) === l - 4 && !has(bf(t), g1) && !has(bf(t), o), `${r.error} ${l} -> ${life(t, 1)}`);
}

section('Intermediate Chirography');
{
  const def = card('Intermediate Chirography', 'Enchantment — Class', '(Gain the next level as a sorcery to add its ability.)\nWhen this Class enters, create a 2/1 white and black Inkling creature token with flying.\n{1}{B}: Level 2\nWhenever you lose life for the first time each turn, put a +1/+1 counter on target creature you control.\n{2}{B}: Level 3\nAt the beginning of each end step, if a modified creature died under your control this turn, create a 2/1 white and black Inkling creature token with flying.');
  const tokens = t => bf(t).filter(c => definitionFor(t.game, c)?.name === 'Inkling').length;
  const go = (level, modified, owner = 0) => {
    const t = base(); const c = mk(t, 0, 'battlefield', def); c.classLevel = level;
    const v = creature(t, owner, 'Victim'); if (modified) v.counters = { '+1/+1': 1 };
    moveCard(t.game, v.instanceId, 'graveyard');
    fire(t, { type: 'end-step', controllerId: pid(t, 0), activePlayerId: pid(t, 0) });
    return tokens(t);
  };
  check('level 3, a modified creature died: an Inkling', go(3, true) === 1);
  check('level 3, an unmodified creature died: nothing', go(3, false) === 0);
  check("level 3, an opponent's modified creature died: nothing", go(3, true, 1) === 0);
  check('level 2: nothing', go(2, true) === 0);
}

section('Ragged Veins and Relic Putrescence');
{
  const veins = card('Ragged Veins', 'Enchantment — Aura', 'Flash\nEnchant creature\nWhenever enchanted creature is dealt damage, its controller loses that much life.');
  const t = base(); const host = creature(t, 1, 'Host', 2, 6); const a = mk(t, 0, 'battlefield', veins); attach(t.game, a.instanceId, host.instanceId);
  const src = creature(t, 0, 'Src');
  const l0 = life(t, 0), l1 = life(t, 1);
  fire(t, { type: 'damage-permanent', targetId: host.instanceId, amount: 3, sourceId: src.instanceId, definitionId: src.definitionId, controllerId: pid(t, 0) });
  check("the enchanted creature's controller loses 3", life(t, 1) === l1 - 3 && life(t, 0) === l0, `${l0}/${l1} -> ${life(t, 0)}/${life(t, 1)}`);
  const relic = card('Relic Putrescence', 'Enchantment — Aura', 'Enchant artifact\nWhenever enchanted artifact becomes tapped, its controller gets a poison counter.');
  const t2 = base(); const art = perm(t2, 1, 'Rock', 'Artifact'); const b = mk(t2, 0, 'battlefield', relic); attach(t2.game, b.instanceId, art.instanceId);
  art.tapped = true;
  fire(t2, ev(t2, 'tapped', art));
  const poison = i => Number(t2.P(i).counters?.poison ?? t2.P(i).poison ?? 0);
  check("the artifact's controller gets a poison counter", poison(1) === 1 && poison(0) === 0, `${poison(0)}/${poison(1)}`);
}

section("Leshrac's Sigil");
{
  const def = card("Leshrac's Sigil", 'Enchantment', "Whenever an opponent casts a green spell, you may pay {B}{B}. If you do, look at that player's hand and choose a card from it. The player discards that card.");
  const go = (answer, color = 'G') => {
    const t = base(); mk(t, 0, 'battlefield', def); lands(t, 0, 'Swamp', 2);
    const c = mk(t, 1, 'hand', card('Prize', 'Artifact'));
    const s = mk(t, 1, 'hand', card('Sprout', 'Instant', 'Draw a card.', { colors: [color] }));
    fire(t, ev(t, 'spell-cast', s, { colors: [color], fromZone: 'hand' }), d => (/pay/i.test(d.title + d.prompt) && d.options.some(o => o.id === 'yes') ? answer : c.instanceId));
    return { t, c, asked: asked.length };
  };
  const a = go('yes'); check('paid: the chosen card is discarded', has(gy(a.t, 1), a.c));
  const b = go('none'); check('not paid: the hand is never shown and nothing is discarded', has(hand(b.t, 1), b.c) && b.asked === 1, `${b.asked}`);
  const c = go('yes', 'R'); check('a red spell: no trigger', has(hand(c.t, 1), c.c) && c.asked === 0, `${c.asked}`);
}

section('Brain in a Jar');
{
  const def = card('Brain in a Jar', 'Artifact', '{1}, {T}: Put a charge counter on this artifact, then you may cast an instant or sorcery spell with mana value equal to the number of charge counters on this artifact from your hand without paying its mana cost.\n{3}, {T}, Remove X charge counters from this artifact: Scry X.');
  const t = base(); lands(t, 0, 'Island', 1); const jar = mk(t, 0, 'battlefield', def); jar.counters = { charge: 1 };
  const two = mk(t, 0, 'hand', card('Two', 'Sorcery', 'You gain 3 life.', { cmc: 2, cost: '{1}{W}' }));
  const one = mk(t, 0, 'hand', card('One', 'Sorcery', 'You gain 5 life.', { cmc: 1, cost: '{W}' }));
  const l = life(t, 0);
  let offered = [];
  const r = activate(t, jar, /charge counter on this artifact, then/, d => { offered = offered.concat(d.options.map(o => o.id)); return two.instanceId; });
  check('two counters: the mana value 2 sorcery is cast free', r.ok && jar.counters.charge === 2 && life(t, 0) === l + 3 && has(hand(t), one) && !offered.includes(one.instanceId), `${r.error} ${life(t, 0) - l} ${JSON.stringify(jar.counters)}`);
}

section('Adipose Offspring');
{
  const def = card('Adipose Offspring', 'Creature — Alien', "Emerge {5}{W}\nWhen this creature enters, create a 2/2 white Alien creature token. If this creature's emerge cost was paid, instead create X of those tokens, where X is the sacrificed creature's toughness.", { p: '2', t: '2', cost: '{3}{W}', cmc: 4, keywords: ['Emerge'] });
  const aliens = t => bf(t).filter(c => definitionFor(t.game, c)?.name === 'Alien').length;
  for (const emerge of [true, false]) {
    const t = base(); lands(t, 0, 'Plains', 8);
    const fodder = creature(t, 0, 'Fodder', 1, 3, 'Creature — Bear', '', { cmc: 2 });
    const c = mk(t, 0, 'hand', def);
    const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId, ...(emerge ? { mode: 'emerge', castMode: 'emerge' } : {}) }, t.as(0));
    settle(t, d => (emerge ? d.options.find(o => o.id === 'emerge' || o.id === fodder.instanceId)?.id : d.options.find(o => o.id === 'normal')?.id));
    check(emerge ? 'emerged: X tokens (toughness 3)' : 'cast normally: one token', r.ok && aliens(t) === (emerge ? 3 : 1), `${r.error} ${aliens(t)} ${has(bf(t), fodder)}`);
  }
}

section('the other lines of these cards are applied too');
{
  const seven = card('Seven of Nine, Unassimilated', 'Legendary Artifact Creature — Human Officer', 'At the beginning of your first main phase, draw a card. Then discard a card unless you control five or more differently named lands.', { p: '1', t: '1' });
  for (const n of [4, 5]) {
    const t = base(); mk(t, 0, 'battlefield', seven);
    ['Island', 'Forest', 'Plains', 'Swamp', 'Mountain'].slice(0, n).forEach(x => perm(t, 0, x, `Basic Land — ${x}`));
    const before = hand(t).length;
    fire(t, { type: 'precombat-main-start', playerId: pid(t, 0), controllerId: pid(t, 0), activePlayerId: pid(t, 0) });
    check(`Seven of Nine with ${n} land names: hand grows by ${n === 5 ? 1 : 0}`, hand(t).length === before + (n === 5 ? 1 : 0), `${before} -> ${hand(t).length}`);
  }
}

section('the audit counts them');
for (const d of [VRASKA]) check(`${d.name} is automatic`, analyzeDefinitionSupport(scryfallToDefinition(d)).fullyAutomated);
done();
