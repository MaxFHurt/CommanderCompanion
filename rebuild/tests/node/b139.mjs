// Phase 14 batch 12 (C), effects-b122C.js: activated-ability triggers (Elrond, Ceaseless Searblades, Sarkhan's Whelp, Burning-Tree Shaman, Gideon the Oathless, outlast, eternalize), being targeted (you / a permanent), spells you don't own, damage by a source, attacks.
// Each wording is played through the real engine, with a negative case where it matters.   node tests/node/b139.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(11);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, moveCard } from '../../src/engine/effects.js';
import { queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { parseActivatedAbilities } from '../../src/engine/rules.js';
import { settle } from '../../src/game/flow.js';
import { castText } from '../../src/game/ops.js';
import { costChanges } from '../../src/game/casting.js';
import { staticAutoB116C } from '../../src/engine/effects-b116C.js';
import { analyzeDefinitionSupport } from '../../src/engine/abilities.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.cost || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, rarity: 'common', set: 'tst', collector_number: String(uid), legalities: { commander: 'legal' } });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b139-def-${++uid}`;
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
const comp = (text, name = 'Test Card') => compileEffectText(text, { sourceName: name });
const def = (t, c) => t.game.cardDefinitions[c.definitionId];
const bf = (t, i) => t.P(i).deck.battlefield;
const inBf = (t, i, c) => bf(t, i).some(x => x.instanceId === c.instanceId);
const gy = (t, i) => t.P(i).deck.graveyard;
const auto = (name, type, text, x = {}) => { const d = scryfallToDefinition(SC(name, type, text, x)); return analyzeDefinitionSupport(/Instant|Sorcery/.test(type) ? { ...d, oracleText: castText(d.oracleText) } : d); };
/** Queue an event; the triggers that would go on the stack. */
const fire = (t, ev) => queueTriggers(t.game, ev);
/** Resolve one queued trigger: its effects with the engine's own bindings. */
const resolveRow = (t, row) => { const r = row.compiled?.supported ? row.compiled : comp(row.effectText); applyEffects(t.game, row.controllerId, r.effects, triggerBindings(t.game, row)); };
const settleNow = t => settle(t.game);
import { definitionFor } from '../../src/engine/effects.js';
import { effectivePower, effectiveToughness } from '../../src/engine/combat.js';
const typeLineOfNow = (t, c) => String(definitionFor(t.game, c)?.typeLine || '');
const effPT = (t, c) => `${effectivePower(c, definitionFor(t.game, c), t.game)}/${effectiveToughness(c, definitionFor(t.game, c), t.game)}`;

// ---- real-game helpers (a spell cast through the controller, questions answered) ----
const asText = (t, card, text, extra = {}) => { t.game.cardDefinitions[card.definitionId] = { ...t.game.cardDefinitions[card.definitionId], oracleText: text, ...extra }; return card; };
const autoAnswer = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : d.kind === 'arrange' ? { top: d.cards.map(c => c.id), other: [] } : open[0]?.id; };
function settleAll(t, picks = []) {
  for (let guard = 0; guard < 40; guard++) {
    t.passAll();
    const d = t.decision();
    if (!d) break;
    const hit = picks.find(([k]) => (typeof k === 'function' ? k(d) : d.key.includes(k)));
    let v = hit ? hit[1] : undefined;
    if (typeof v === 'function') v = v(d);
    if (v === undefined) v = autoAnswer(d);
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
}
function gameSetup() {
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (let i = 0; i < 6; i++) t.give(0, 'Forest', 'battlefield');
  for (let i = 0; i < 8; i++) t.give(0, 'Island', 'battlefield');
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  return t;
}
function castReal(t, name, text, picks = [], extra = {}) {
  t.give(0, name); const c = asText(t, t.hand(0, name), text, extra);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0));
  if (!r.ok) throw new Error(`${name}: ${r.error}`);
  settleAll(t, picks);
  return c;
}
function onField(t, name, text, extra = {}, i = 0) { const g = t.give(i, name, 'battlefield'); const c = t.P(i).deck.battlefield.find(x => x.instanceId === g.instanceId) || g; asText(t, c, text, extra); c.enteredTurn = 0; c.controlSinceTurn = 0; return c; }

const ME = t => t.P(0).playerId, OPP = t => t.P(1).playerId;
const mine = (t, row) => row.sourceId;
const trig = (t, card, ev) => fire(t, ev).filter(r => r.sourceId === card.instanceId);
const fa = (name, type, text, x = {}) => { const a = auto(name, type, text, x); check(`${name} text is fully automatic`, a.fullyAutomated, JSON.stringify(a.unsupported)); };

section('Elrond, Moon-Reader / Ceaseless Searblades: "you activate an ability of a creature / an Elemental" (mana abilities count)');
{
  const txt = 'Whenever you activate an ability of a creature, draw a card. This ability triggers only once each turn.';
  const t = base();
  const el = mk(t, 0, 'battlefield', SC('Elrond, Moon-Reader', 'Legendary Creature — Elf Noble', txt, { p: 2, t: 2 }));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), rock = mk(t, 0, 'battlefield', SC('Rock', 'Artifact')), foe = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const act = (c, who = 0) => ({ type: 'ability-activated', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(who).playerId, stackId: 'zz' });
  check('an artifact\'s ability: no trigger', trig(t, el, act(rock)).length === 0);
  check('an opponent\'s creature ability: no trigger', trig(t, el, act(foe, 1)).length === 0);
  check('my creature\'s activated ability: triggers', trig(t, el, act(bear)).length === 1);
  t.game.turnNumber += 1;
  check('a creature\'s mana ability (tap for mana): triggers', trig(t, el, { type: 'tapped-for-mana', sourceId: bear.instanceId, definitionId: bear.definitionId, controllerId: ME(t), color: 'G', land: false, creature: true, typeLine: 'Creature — Elf' }).length === 1);
  check('a land\'s mana ability: no trigger', trig(t, el, { type: 'tapped-for-mana', sourceId: rock.instanceId, definitionId: rock.definitionId, controllerId: ME(t), color: 'G', land: true, creature: false, typeLine: 'Land' }).length === 0);
  t.game.turnNumber += 1;
  check('outlast on my creature: triggers', trig(t, el, { type: 'special-activated', kind: 'outlast', sourceId: bear.instanceId, definitionId: bear.definitionId, controllerId: ME(t) }).length === 1);
  check('eternalize (a card in a graveyard): no trigger', trig(t, el, { type: 'special-activated', kind: 'eternalize', sourceId: bear.instanceId, definitionId: bear.definitionId, controllerId: ME(t) }).length === 0);
  t.game.turnNumber += 1;
  const h0 = t.P(0).deck.hand.length; const rows = fire(t, act(bear)).filter(r => r.sourceId === el.instanceId);
  resolveRow(t, rows[0]); check('resolves: draws a card', t.P(0).deck.hand.length === h0 + 1);
  check('only once each turn: a second activation does not trigger', trig(t, el, act(bear)).length === 0);
  fa('Elrond, Moon-Reader', 'Legendary Creature — Elf Noble', txt);
  const txt2 = 'Whenever you activate an ability of an Elemental, this creature gets +1/+0 until end of turn.';
  const t2 = base();
  const sb = mk(t2, 0, 'battlefield', SC('Ceaseless Searblades', 'Creature — Elemental Warrior', txt2, { p: 3, t: 3 }));
  const ele = mk(t2, 0, 'battlefield', SC('Fire Elemental', 'Creature — Elemental', '', { p: 2, t: 2 })), bear2 = mk(t2, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const a2 = c => ({ type: 'ability-activated', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: ME(t2), stackId: 'zz' });
  check('a Bear\'s ability: no trigger', trig(t2, sb, a2(bear2)).length === 0);
  const r2 = trig(t2, sb, a2(ele));
  check('an Elemental\'s ability: triggers', r2.length === 1);
  const p0 = effectivePower(sb, definitionFor(t2.game, sb), t2.game); resolveRow(t2, r2[0]);
  check('Searblades gets +1/+0', effectivePower(sb, definitionFor(t2.game, sb), t2.game) === p0 + 1);
  fa('Ceaseless Searblades', 'Creature — Elemental Warrior', txt2, { p: 3, t: 3 });
}

section("Sarkhan's Whelp: you activate an ability of a Sarkhan planeswalker");
{
  const txt = 'Flying\nWhenever you activate an ability of a Sarkhan planeswalker, this creature deals 1 damage to any target.';
  const t = base();
  const wh = mk(t, 0, 'battlefield', SC("Sarkhan's Whelp", 'Creature — Dragon', txt, { p: 2, t: 2 }));
  const sk = mk(t, 0, 'battlefield', SC('Sarkhan Vol', 'Legendary Planeswalker — Sarkhan')), ob = mk(t, 0, 'battlefield', SC('Ob Nixilis', 'Legendary Planeswalker — Nixilis')), foeSk = mk(t, 1, 'battlefield', SC('Sarkhan Foe', 'Legendary Planeswalker — Sarkhan'));
  const ly = (c, who = 0) => ({ type: 'loyalty-activated', sourceId: c.instanceId, definitionId: c.definitionId, controllerId: t.P(who).playerId, stackId: 'zz' });
  check('another planeswalker: no trigger', trig(t, wh, ly(ob)).length === 0);
  check("an opponent's Sarkhan: no trigger", trig(t, wh, ly(foeSk, 1)).length === 0);
  check('my Sarkhan: triggers', trig(t, wh, ly(sk)).length === 1);
  fa("Sarkhan's Whelp", 'Creature — Dragon', txt, { p: 2, t: 2 });
}
section('Burning-Tree Shaman: a player activates an ability that is not a mana ability');
{
  const txt = "Whenever a player activates an ability that isn't a mana ability, this creature deals 1 damage to that player.";
  const t = base();
  const sh = mk(t, 0, 'battlefield', SC('Burning-Tree Shaman', 'Creature — Centaur Shaman', txt, { p: 3, t: 3 }));
  const foe = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const rows = trig(t, sh, { type: 'ability-activated', sourceId: foe.instanceId, definitionId: foe.definitionId, controllerId: OPP(t), stackId: 'zz' });
  check('an opponent activates an ability: triggers', rows.length === 1);
  check('"that player" is the activating opponent', triggerBindings(t.game, rows[0]).eventPlayer === OPP(t));
  const l0 = t.P(1).life, l1 = t.P(0).life; resolveRow(t, rows[0]);
  check('the opponent takes 1 damage, I take none', t.P(1).life === l0 - 1 && t.P(0).life === l1, `${l0} ${t.P(1).life}`);
  const mine = trig(t, sh, { type: 'ability-activated', sourceId: sh.instanceId, definitionId: sh.definitionId, controllerId: ME(t), stackId: 'zz2' });
  check('I activate an ability: triggers and I am "that player"', mine.length === 1 && triggerBindings(t.game, mine[0]).eventPlayer === ME(t));
  check('a mana ability (tap for mana) does not trigger', trig(t, sh, { type: 'tapped-for-mana', sourceId: foe.instanceId, definitionId: foe.definitionId, controllerId: OPP(t), color: 'G', creature: true }).length === 0);
  fa('Burning-Tree Shaman', 'Creature — Centaur Shaman', txt, { p: 3, t: 3 });
}
section('Gideon the Oathless: an opponent activates a loyalty ability; a creature an opponent controls enters');
{
  const txt = 'Ward—Discard a card.\nWhenever a creature an opponent controls enters, Gideon deals 1 damage to that player.\nWhenever an opponent activates a loyalty ability, Gideon deals 1 damage to that player.';
  const t = base();
  const gi = mk(t, 0, 'battlefield', SC('Gideon the Oathless', 'Legendary Creature — Human Mercenary', txt, { p: 3, t: 3 }));
  const pw = mk(t, 1, 'battlefield', SC('Foe Walker', 'Legendary Planeswalker — Foe')), myPw = mk(t, 0, 'battlefield', SC('My Walker', 'Legendary Planeswalker — Mine'));
  check('my own loyalty ability: no trigger', trig(t, gi, { type: 'loyalty-activated', sourceId: myPw.instanceId, definitionId: myPw.definitionId, controllerId: ME(t), stackId: 'zz' }).length === 0);
  const rows = trig(t, gi, { type: 'loyalty-activated', sourceId: pw.instanceId, definitionId: pw.definitionId, controllerId: OPP(t), stackId: 'zz1' });
  check('an opponent activates a loyalty ability: triggers', rows.length === 1);
  const l0 = t.P(1).life; resolveRow(t, rows[0]);
  check('1 damage to that opponent', t.P(1).life === l0 - 1, `${l0} -> ${t.P(1).life}`);
  const bear = mk(t, 1, 'battlefield', SC('Foe Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const er = trig(t, gi, { type: 'enters-battlefield', sourceId: bear.instanceId, definitionId: bear.definitionId, controllerId: OPP(t), ownerId: OPP(t), typeLine: 'Creature — Bear' });
  check('a creature an opponent controls enters: triggers', er.length === 1);
  const l1 = t.P(1).life, m1 = t.P(0).life; resolveRow(t, er[0]);
  check('1 damage to that player (the creature\'s controller), none to me', t.P(1).life === l1 - 1 && t.P(0).life === m1, `${l1} -> ${t.P(1).life}`);
  fa('Gideon the Oathless', 'Legendary Creature — Human Mercenary', txt, { p: 3, t: 3 });
  const other = comp('Gideon deals 1 damage to that player.', 'Gideon the Oathless'), nope = comp('Gideon deals 1 damage to that player.', 'Test Card');
  check('the short name only reads for a card named "Gideon …"', other.supported && !nope.supported, JSON.stringify(nope.effects));
}

section('Herald of Anafenza / Vizier of the Anointed / Burning-Tree Shaman: the real outlast, eternalize and loyalty activations');
{
  const txt = "Outlast {1}\nWhenever you activate this creature's outlast ability, create a 1/1 white Warrior creature token.";
  const t = gameSetup();
  const he = onField(t, 'Fog Bank', txt, { typeLine: 'Creature — Human Soldier', power: '1', toughness: '1' });
  const other = onField(t, 'Grizzly Bears', 'Outlast {1}', { typeLine: 'Creature — Bear', power: '2', toughness: '2' });
  const tokens = () => t.P(0).deck.battlefield.filter(c => c.token).length;
  const n0 = tokens();
  const r = t.ctl.dispatch({ type: 'activate', instanceId: other.instanceId, abilityId: 'special:outlast' }, t.as(0)); settleAll(t);
  check('another creature\'s outlast: no Warrior', r.ok && tokens() === n0, JSON.stringify([r.error, tokens() - n0]));
  const r2 = t.ctl.dispatch({ type: 'activate', instanceId: he.instanceId, abilityId: 'special:outlast' }, t.as(0)); settleAll(t);
  check('this creature\'s outlast: a 1/1 Warrior is created', r2.ok && tokens() === n0 + 1 && t.P(0).deck.battlefield.some(c => c.token && /Warrior/.test(t.game.cardDefinitions[c.definitionId]?.name || '')), JSON.stringify([r2.error, tokens() - n0]));
  check('the outlast still put its counter', he.counters?.['+1/+1'] === 1);
  fa('Herald of Anafenza (trigger line)', 'Creature — Human Soldier', txt.split('\n')[1], { p: 1, t: 1 });
}
{
  const txt = 'Whenever you activate an eternalize or embalm ability, draw a card.';
  const t = gameSetup();
  onField(t, 'Fog Bank', txt, { typeLine: 'Creature — Human Cleric', power: '1', toughness: '1' });
  t.give(0, 'Grizzly Bears', 'graveyard');
  const g = t.P(0).deck.graveyard.find(c => t.game.cardDefinitions[c.definitionId].name === 'Grizzly Bears'); asText(t, g, 'Eternalize {2}', { typeLine: 'Creature — Bear', power: '2', toughness: '2', name: 'Grizzly Bears' });
  const h0 = t.P(0).deck.hand.length;
  const r = t.ctl.dispatch({ type: 'activate', instanceId: g.instanceId, abilityId: 'special:eternalize' }, t.as(0)); settleAll(t);
  check('eternalize: draws a card', r.ok && t.P(0).deck.hand.length === h0 + 1, JSON.stringify([r.error, t.P(0).deck.hand.length - h0]));
  fa('Vizier of the Anointed', 'Creature — Human Cleric', txt, { p: 1, t: 1 });
}
{
  const t = gameSetup();
  const sh = onField(t, 'Fog Bank', "Whenever a player activates an ability that isn't a mana ability, this creature deals 1 damage to that player.", { typeLine: 'Creature — Centaur Shaman', power: '3', toughness: '3' });
  const pw = onField(t, 'Grizzly Bears', '+1: You gain 2 life.', { typeLine: 'Legendary Planeswalker — Test', loyalty: 3 }); pw.counters = { loyalty: 3 };
  const l0 = t.P(0).life;
  t.game.phase = 'precombat-main'; t.game.activePlayerId = ME(t);
  const ab = parseActivatedAbilities(t.game.cardDefinitions[pw.definitionId])[0];
  const r = t.ctl.dispatch({ type: 'activate', instanceId: pw.instanceId, abilityId: ab.id }, t.as(0)); settleAll(t);
  check('a real loyalty ability: gain 2, then 1 damage from the Shaman (it is a non-mana ability)', r.ok && t.P(0).life === l0 + 2 - 1, JSON.stringify([r.error, l0, t.P(0).life]));
}

section('Rayne, Dormant Gomazoa, Unsettled Mariner, Amulet, Leyline, Loki: you (or a permanent you control) become the target');
{
  const txt = 'Whenever you or a permanent you control becomes the target of a spell or ability an opponent controls, you may draw a card. You may draw an additional card if Rayne is enchanted.';
  const t = gameSetup();
  const ra = onField(t, 'Fog Bank', txt.replace('Rayne is', 'this creature is'), { typeLine: 'Legendary Creature — Human Wizard', power: '2', toughness: '2' }, 1);
  const foeBear = onField(t, 'Grizzly Bears', '', { power: '2', toughness: '2' }, 1), myBear = onField(t, 'Air Elemental', '', { power: '2', toughness: '2' }, 0);
  const h = () => t.P(1).deck.hand.length;
  let h0 = h();
  castReal(t, 'Opt', 'This spell deals 1 damage to target opponent.', [[d => d.targeting, d => d.options.find(o => o.playerId === t.P(1).playerId).id]], { manaCost: '{0}' });
  check('an opponent\'s spell targets me (the player): I draw', h() === h0 + 1, `${h0} -> ${h()}`);
  h0 = h();
  castReal(t, 'Divination', 'Tap target creature.', [[d => d.targeting, () => foeBear.instanceId]], { manaCost: '{0}' });
  check('an opponent\'s spell targets my creature: I draw', h() === h0 + 1, `${h0} -> ${h()}`);
  h0 = h();
  castReal(t, 'Counterspell', 'Tap target creature.', [[d => d.targeting, () => myBear.instanceId]], { manaCost: '{0}' });
  check('their spell targets their own creature: no draw', h() === h0, `${h0} -> ${h()}`);
  const aura = onField(t, 'Sol Ring', 'Enchant creature', { typeLine: 'Enchantment — Aura' }, 1); aura.attachedTo = ra.instanceId;
  h0 = h();
  castReal(t, 'Cultivate', 'This spell deals 1 damage to target opponent.', [[d => d.targeting, d => d.options.find(o => o.playerId === t.P(1).playerId).id]], { manaCost: '{0}' });
  check('Rayne enchanted: draws an additional card (two in all)', h() === h0 + 2, `${h0} -> ${h()}`);
  aura.attachedTo = null;
  h0 = h();
  castReal(t, 'Naturalize', 'You gain 2 life.', [], { manaCost: '{0}' });
  check('a spell with no target: no draw', h() === h0);
  fa('Rayne, Academy Chancellor', 'Legendary Creature — Human Wizard', txt, { p: 2, t: 2 });
}
{
  const txt = 'Flying\nThis creature enters tapped.\nWhenever you become the target of a spell, you may untap this creature.';
  const t = gameSetup();
  const gz = onField(t, 'Fog Bank', txt, { typeLine: 'Creature — Jellyfish', power: '0', toughness: '5' }, 1); gz.tapped = true;
  castReal(t, 'Opt', 'This spell deals 1 damage to target opponent.', [[d => d.targeting, d => d.options.find(o => o.playerId === t.P(1).playerId).id]], { manaCost: '{0}' });
  check('a spell targets me: Gomazoa untaps', !gz.tapped);
  gz.tapped = true;
  castReal(t, 'Divination', 'Tap target creature.', [[d => d.targeting, () => gz.instanceId]], { manaCost: '{0}' });
  check('a spell targets Gomazoa itself, not me: stays tapped', gz.tapped);
  const a = auto('Dormant Gomazoa', 'Creature — Jellyfish', 'Whenever you become the target of a spell, you may untap this creature.', { p: 0, t: 5 });
  check('Dormant Gomazoa trigger line is automatic', a.fullyAutomated, JSON.stringify(a.unsupported));
}
{
  // the events: "you or a permanent", Leyline's "and/or" (once per spell), Loki (an ability you control)
  const t = base();
  const me = ME(t), opp = OPP(t);
  const ley = mk(t, 0, 'battlefield', SC('Leyline of Combustion', 'Enchantment', 'Whenever you and/or at least one permanent you control becomes the target of a spell or ability an opponent controls, this enchantment deals 2 damage to that player.'));
  const bear = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  const pe = (by, batch, kind = 'spell') => ({ type: 'player-targeted', targetPlayerId: me, controllerId: me, byPlayerId: by, bySourceId: 'sp' + batch, byKind: kind, targetBatchB122C: batch });
  const be = (by, batch, kind = 'spell') => ({ type: 'becomes-target', sourceId: bear.instanceId, definitionId: bear.definitionId, controllerId: me, byPlayerId: by, bySourceId: 'sp' + batch, byKind: kind, targetBatchB122C: batch, firstThisTurn: true });
  check('Leyline: I target myself: no trigger', trig(t, ley, pe(me, 'b0')).length === 0);
  const r1 = trig(t, ley, pe(opp, 'b1'));
  check('Leyline: an opponent\'s spell targets me: triggers', r1.length === 1);
  check('Leyline: the same spell also targets my creature: no second trigger', trig(t, ley, be(opp, 'b1')).length === 0);
  check('Leyline: another spell targets my creature: triggers again', trig(t, ley, be(opp, 'b2')).length === 1);
  const l0 = t.P(1).life; resolveRow(t, r1[0]);
  check('Leyline: 2 damage to that player (the opponent who targeted)', t.P(1).life === l0 - 2 && triggerBindings(t.game, r1[0]).eventPlayer === opp, `${l0} -> ${t.P(1).life}`);
  const mar = mk(t, 0, 'battlefield', SC('Unsettled Mariner', 'Creature — Shapeshifter', 'Changeling\nWhenever you or a permanent you control becomes the target of a spell or ability an opponent controls, counter that spell or ability unless its controller pays {1}.', { p: 2, t: 2 }));
  check('Mariner: the same spell targeting me and my creature triggers once per target', trig(t, mar, pe(opp, 'b3')).length === 1 && trig(t, mar, be(opp, 'b3')).length === 1);
  check('Mariner: my own creature targeted by my ability: no trigger', trig(t, mar, be(me, 'b4', 'ability')).length === 0);
  const loki = mk(t, 0, 'battlefield', SC('Loki, God of Mischief', 'Legendary Creature — God Sorcerer Villain', 'Whenever a player or permanent becomes the target of an ability you control, draw a card. This ability triggers only once each turn.', { p: 3, t: 3 }));
  check('Loki: a spell I cast targets a player: no trigger (not an ability)', trig(t, loki, { ...pe(me, 'b5'), targetPlayerId: opp }).length === 0);
  check('Loki: an ability I control targets a player: triggers', trig(t, loki, { ...pe(me, 'b6', 'ability'), targetPlayerId: opp }).length === 1);
  t.game.turnNumber += 1;
  check('Loki: an opponent\'s ability targets a permanent: no trigger', trig(t, loki, be(opp, 'b7', 'ability')).length === 0);
  check('Loki: an ability I control targets a permanent: triggers', trig(t, loki, be(me, 'b8', 'ability')).length === 1);
  for (const [n, ty, tx, x] of [['Leyline of Combustion', 'Enchantment', 'Whenever you and/or at least one permanent you control becomes the target of a spell or ability an opponent controls, this enchantment deals 2 damage to that player.', {}], ['Loki, God of Mischief', 'Legendary Creature — God Sorcerer Villain', 'Whenever a player or permanent becomes the target of an ability you control, draw a card. This ability triggers only once each turn.', { p: 3, t: 3 }], ['Unsettled Mariner', 'Creature — Shapeshifter', 'Whenever you or a permanent you control becomes the target of a spell or ability an opponent controls, counter that spell or ability unless its controller pays {1}.', { p: 2, t: 2 }], ['Amulet of Safekeeping', 'Artifact', 'Whenever you become the target of a spell or ability an opponent controls, counter that spell or ability unless its controller pays {1}.', {}]]) fa(n, ty, tx, x);
}
{
  // Amulet of Safekeeping / Unsettled Mariner in a real game: an opponent's spell targeting me is countered unless its controller pays {1}.
  const txt = 'Whenever you become the target of a spell or ability an opponent controls, counter that spell or ability unless its controller pays {1}.';
  const go = tapped => {
    const t = gameSetup();
    onField(t, 'Fog Bank', txt, { typeLine: 'Artifact' }, 1);
    if (tapped) { t.P(0).deck.battlefield.splice(0); for (const k of Object.keys(t.P(0).mana.available)) t.P(0).mana.available[k] = 0; }   // no mana at all
    const l0 = t.P(1).life;
    castReal(t, 'Opt', 'This spell deals 3 damage to target opponent.', [[d => d.targeting, d => d.options.find(o => o.playerId === t.P(1).playerId).id]], { manaCost: '{0}' });
    return l0 - t.P(1).life;
  };
  check('the caster cannot pay {1}: the spell is countered (no damage)', go(true) === 0, String(go(true)));
  check('the caster can pay {1}: the spell resolves (3 damage)', go(false) === 3, String(go(false)));
}
{
  // Unsettled Mariner: a spell that targets another creature I control is countered unless its caster pays {1}
  const txt = 'Whenever you or a permanent you control becomes the target of a spell or ability an opponent controls, counter that spell or ability unless its controller pays {1}.';
  const go = broke => {
    const t = gameSetup();
    onField(t, 'Fog Bank', txt, { typeLine: 'Creature — Shapeshifter', power: '2', toughness: '2' }, 1);
    const bear = onField(t, 'Grizzly Bears', '', { typeLine: 'Creature — Bear', power: '2', toughness: '2' }, 1);
    if (broke) { t.P(0).deck.battlefield.splice(0); for (const k of Object.keys(t.P(0).mana.available)) t.P(0).mana.available[k] = 0; }
    castReal(t, 'Opt', 'This spell deals 3 damage to target creature.', [[d => d.targeting, () => bear.instanceId]], { manaCost: '{0}' });
    return t.P(1).deck.battlefield.some(c => c.instanceId === bear.instanceId);
  };
  check('Mariner: the caster cannot pay {1}: the spell is countered and the creature lives', go(true) === true);
  check('Mariner: the caster pays {1}: the creature dies', go(false) === false);
}

section("Don Andres: cast a noncreature spell you don't own; Gonti: a player casts a spell they don't own");
{
  const txt = "Each creature you control but don't own gets +2/+2, has menace and deathtouch, and is a Pirate in addition to its other types.\nWhenever you cast a noncreature spell you don't own, create two tapped Treasure tokens.";
  const t = base();
  const da = mk(t, 0, 'battlefield', SC('Don Andres, the Renegade', 'Legendary Creature — Vampire Pirate', txt, { p: 4, t: 4 }));
  const me = ME(t), opp = OPP(t);
  const cast = (who, owner, type) => { const id = 'sp' + (++uid); t.game.stack.push({ id: 'st' + id, kind: 'spell', controllerId: who, ownerId: owner, card: { instanceId: id, ownerId: owner } }); return fire(t, { type: 'spell-cast', sourceId: id, definitionId: 'x', controllerId: who, stackId: 'st' + id, typeLine: type }); };
  check('my own noncreature spell: no trigger', cast(me, me, 'Instant').filter(r => r.sourceId === da.instanceId).length === 0);
  check('a noncreature spell owned by an opponent that I cast: triggers', cast(me, opp, 'Sorcery').filter(r => r.sourceId === da.instanceId).length === 1);
  check('a creature spell I do not own: no trigger', cast(me, opp, 'Creature — Elf').filter(r => r.sourceId === da.instanceId).length === 0);
  const rows = cast(me, opp, 'Instant').filter(r => r.sourceId === da.instanceId);
  const n0 = bf(t, 0).length; resolveRow(t, rows[0]);
  check('two tapped Treasures', bf(t, 0).length === n0 + 2 && bf(t, 0).filter(c => c.token && c.tapped).length === 2);
  check('an opponent casting a spell they do not own: no trigger for me', cast(opp, me, 'Instant').filter(r => r.sourceId === da.instanceId).length === 0);
  fa('Don Andres (trigger line)', 'Legendary Creature — Vampire Pirate', txt.split('\n')[1], { p: 4, t: 4 });
  const gtxt = 'Whenever a player casts a spell they don\'t own, that player creates a Treasure token.';
  const g = mk(t, 0, 'battlefield', SC('Gonti, Night Minister', 'Legendary Creature — Aetherborn Rogue', gtxt, { p: 2, t: 2 }));
  const gr = cast(opp, me, 'Instant').filter(r => r.sourceId === g.instanceId);
  check('Gonti: a player casts a spell they do not own: triggers, "that player" is the caster', gr.length === 1 && triggerBindings(t.game, gr[0]).eventPlayer === opp);
  check('Gonti: a spell they own: no trigger', cast(opp, opp, 'Instant').filter(r => r.sourceId === g.instanceId).length === 0);
  const a = auto('Gonti, Night Minister', 'Legendary Creature — Aetherborn Rogue', gtxt, { p: 2, t: 2 }); check('Gonti first line is automatic', a.fullyAutomated, JSON.stringify(a.unsupported));
}

section('Night Dealings: a source you control deals damage to another player; Quest for Pure Flame: to an opponent');
{
  const txt = 'Whenever a source you control deals damage to another player, put that many theft counters on this enchantment.';
  const t = base();
  const nd = mk(t, 0, 'battlefield', SC('Night Dealings', 'Enchantment', txt));
  const me = ME(t), opp = OPP(t);
  const dmg = (type, ctl, who, n) => trig(t, nd, { type, sourceId: 'zz' + (++uid), controllerId: ctl, playerId: who, amount: n, combat: type === 'combat-damage-player' });
  check('damage to me from my own source: no trigger', dmg('damage-player', me, me, 3).length === 0);
  check('damage to an opponent from their source: no trigger', dmg('damage-player', opp, opp, 3).length === 0);
  check('an opponent\'s source damages me: no trigger', dmg('damage-player', opp, me, 3).length === 0);
  const r1 = dmg('combat-damage-player', me, opp, 4);
  check('combat damage to an opponent from my source: triggers', r1.length === 1);
  resolveRow(t, r1[0]);
  check('4 theft counters ("that many")', nd.counters?.theft === 4, JSON.stringify(nd.counters));
  const r2 = dmg('damage-player', me, opp, 2); resolveRow(t, r2[0]);
  check('noncombat damage: 2 more counters', nd.counters?.theft === 6, JSON.stringify(nd.counters));
  check('0 damage (prevented): no trigger', dmg('damage-player', me, opp, 0).length === 0);
  // b202S: the search's "mana value X" was ignored (any nonland card could be fetched). b212A: it is read with X now (played in b408).
  const s = auto('Night Dealings', 'Enchantment', txt + '\n{2}{B}{B}, Remove X theft counters from this enchantment: Search your library for a nonland card with mana value X, reveal it, put it into your hand, then shuffle.');
  check('Night Dealings: the trigger and the search with mana value X are automatic', s.triggers.every(x => x.supported) && s.activated.length === 1 && s.activated[0].supported, JSON.stringify(s.unsupported));
  const q = auto('Quest for Pure Flame (trigger line)', 'Enchantment', 'Whenever a source you control deals damage to an opponent, you may put a quest counter on this enchantment.');
  check('Quest for Pure Flame first line is automatic (its second line stays by hand)', q.fullyAutomated, JSON.stringify(q.unsupported));
}

section('Glimmer Lens: equipped creature and at least one other creature attack; Oath of Kaya: an opponent attacks a planeswalker you control');
{
  const txt = 'Whenever equipped creature and at least one other creature attack, draw a card.';
  const t = base();
  const gl = mk(t, 0, 'battlefield', SC('Glimmer Lens', 'Artifact — Equipment', txt));
  const a = mk(t, 0, 'battlefield', SC('Bear A', 'Creature — Bear', '', { p: 2, t: 2 })), b = mk(t, 0, 'battlefield', SC('Bear B', 'Creature — Bear', '', { p: 2, t: 2 }));
  const att = (...ids) => ({ type: 'attackers-declared', controllerId: ME(t), attackers: ids, defenders: [OPP(t)], attacks: ids.map(id => ({ id, defenderId: OPP(t) })) });
  check('not equipped: no trigger', trig(t, gl, att(a.instanceId, b.instanceId)).length === 0);
  gl.attachedTo = a.instanceId;
  check('equipped creature attacks alone: no trigger', trig(t, gl, att(a.instanceId)).length === 0);
  check('only the other creature attacks: no trigger', trig(t, gl, att(b.instanceId)).length === 0);
  const rows = trig(t, gl, att(a.instanceId, b.instanceId));
  check('equipped creature and another attack: triggers', rows.length === 1);
  const h0 = t.P(0).deck.hand.length; resolveRow(t, rows[0]);
  check('draws a card', t.P(0).deck.hand.length === h0 + 1);
  fa('Glimmer Lens (trigger line)', 'Artifact — Equipment', txt);
}
{
  const txt = 'Whenever an opponent attacks a planeswalker you control with one or more creatures, this enchantment deals 2 damage to that player and you gain 2 life.';
  const t = base();
  const ok = mk(t, 0, 'battlefield', SC('Oath of Kaya', 'Legendary Enchantment', txt));
  const pw = mk(t, 0, 'battlefield', SC('My Walker', 'Legendary Planeswalker — Mine')), foePw = mk(t, 1, 'battlefield', SC('Foe Walker', 'Legendary Planeswalker — Foe'));
  const me = ME(t), opp = OPP(t);
  const atk = (ctl, attacks) => ({ type: 'attackers-declared', controllerId: ctl, attackers: attacks.map(a => a.id), defenders: [...new Set(attacks.map(a => a.defenderId))], attacks });
  check('an opponent attacks me (the player): no trigger', trig(t, ok, atk(opp, [{ id: 'x1', defenderId: me }])).length === 0);
  check('an opponent attacks their own planeswalker: no trigger', trig(t, ok, atk(opp, [{ id: 'x1', defenderId: opp, targetId: foePw.instanceId }])).length === 0);
  check('I attack the opponent\'s planeswalker: no trigger', trig(t, ok, atk(me, [{ id: 'x1', defenderId: opp, targetId: foePw.instanceId }])).length === 0);
  const rows = trig(t, ok, atk(opp, [{ id: 'x1', defenderId: me, targetId: pw.instanceId }, { id: 'x2', defenderId: me, targetId: pw.instanceId }]));
  check('an opponent attacks my planeswalker with two creatures: one trigger', rows.length === 1);
  const l0 = t.P(1).life, m0 = t.P(0).life; resolveRow(t, rows[0]);
  check('2 damage to the attacking player and I gain 2 life', t.P(1).life === l0 - 2 && t.P(0).life === m0 + 2, `${l0} -> ${t.P(1).life}, ${m0} -> ${t.P(0).life}`);
  fa('Oath of Kaya', 'Legendary Enchantment', 'When Oath of Kaya enters, it deals 3 damage to any target and you gain 3 life.\n' + txt.replace('this enchantment', 'Oath of Kaya'));
}


section("Max speed: Racers' Scoreboard (spells cost {1} less), Lightwheel Enhancements (cast from the graveyard)");
{
  const t = gameSetup();
  onField(t, 'Fog Bank', 'Start your engines!\nWhen this artifact enters, draw two cards, then discard a card.\nMax speed — Spells you cast cost {1} less to cast.', { typeLine: 'Artifact' });
  const d = { name: 'Bear', typeLine: 'Creature — Bear', manaCost: '{2}{G}', oracleText: '' };
  t.P(0).speed = 3;
  check('speed 3: no discount', costChanges(t.game, t.P(0), d, null).delta === 0, JSON.stringify(costChanges(t.game, t.P(0), d, null)));
  t.P(0).speed = 4;
  check('max speed: spells cost {1} less', costChanges(t.game, t.P(0), d, null).delta === -1);
  t.P(1).speed = 4;
  check("the opponent's speed does not give me the discount", (() => { t.P(0).speed = 0; return costChanges(t.game, t.P(0), d, null).delta === 0; })());
  const lt = 'Enchant creature or Vehicle\nStart your engines! (If you have no speed, it starts at 1. It increases once on each of your turns when an opponent loses life. Max speed is 4.)\nEnchanted permanent gets +1/+1 and has vigilance.\nMax speed — You may cast this card from your graveyard.';
  const castLw = speed => {
    const t2 = gameSetup(); t2.P(0).speed = speed;
    const bear = onField(t2, 'Grizzly Bears', '', { typeLine: 'Creature — Bear', power: '2', toughness: '2' });
    t2.give(0, 'Sol Ring', 'graveyard');
    const lw = t2.P(0).deck.graveyard.find(c => t2.game.cardDefinitions[c.definitionId].name === 'Sol Ring');
    asText(t2, lw, lt, { typeLine: 'Enchantment — Aura', manaCost: '{W}' });
    t2.game.cardDefinitions[lw.definitionId].manaCost = '{1}';
    const r = t2.ctl.dispatch({ type: 'play', instanceId: lw.instanceId }, t2.as(0));
    if (r.ok) settleAll(t2, [[d => d.targeting, () => bear.instanceId]]);
    return { ok: r.ok, onBattlefield: t2.P(0).deck.battlefield.some(c => c.instanceId === lw.instanceId), attached: lw.attachedTo === bear.instanceId };
  };
  const lo = castLw(3), hi = castLw(4);
  check('Lightwheel: at speed 3 it cannot be cast from the graveyard', !lo.onBattlefield, JSON.stringify(lo));
  check('Lightwheel: at max speed it is cast from the graveyard and enchants the creature', hi.ok && hi.onBattlefield && hi.attached, JSON.stringify(hi));
  for (const [n, ty, tx] of [["Racers' Scoreboard", 'Artifact', 'Start your engines!\nWhen this artifact enters, draw two cards, then discard a card.\nMax speed — Spells you cast cost {1} less to cast.']]) check(`${n} is automatic by the audit's static rule`, staticAutoB116C('Max speed — Spells you cast cost {1} less to cast.') && staticAutoB116C('Max speed — You may cast this card from your graveyard.'));
}


section("Captain Marvel, Shooting Star: another creature is exiled from the battlefield (any player's), you gain life equal to its power");
{
  const txt = 'Flying\nWhenever Captain Marvel enters or attacks, exile up to one target creature. That creature\'s controller gains life equal to its power.\nWhenever a creature other than Captain Marvel is exiled from the battlefield, you gain life equal to its power.';
  const t = base();
  const cm = mk(t, 0, 'battlefield', SC('Captain Marvel, Shooting Star', 'Legendary Creature — Human Kree Hero', txt, { p: 5, t: 5 }));
  const mine = mk(t, 0, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 })), foe = mk(t, 1, 'battlefield', SC('Foe Giant', 'Creature — Giant', '', { p: 4, t: 4 })), rock = mk(t, 1, 'battlefield', SC('Rock', 'Artifact'));
  foe.counters = { '+1/+1': 2 };
  const exileIt = c => { const out = []; moveCard(t.game, c.instanceId, 'exile', { onEvent: e => out.push(...queueTriggers(t.game, e)) }); return out.filter(r => r.sourceId === cm.instanceId); };
  check('a noncreature permanent exiled: no trigger', exileIt(rock).length === 0);
  const l0 = t.P(0).life, rows = exileIt(foe);
  check('an opponent\'s creature exiled: triggers', rows.length === 1);
  resolveRow(t, rows[0]);
  check('I gain life equal to its power as it left (4 + two counters = 6)', t.P(0).life === l0 + 6, `${l0} -> ${t.P(0).life}`);
  const l1 = t.P(0).life, r2 = exileIt(mine); resolveRow(t, r2[0]);
  check('my own creature exiled: I gain its power (2)', t.P(0).life === l1 + 2, `${l1} -> ${t.P(0).life}`);
  const dies = mk(t, 1, 'battlefield', SC('Doomed', 'Creature — Imp', '', { p: 1, t: 1 }));
  const out = []; moveCard(t.game, dies.instanceId, 'graveyard', { onEvent: e => out.push(...queueTriggers(t.game, e)) });
  check('a creature that dies (not exiled): no trigger', out.filter(r => r.sourceId === cm.instanceId).length === 0);
  const selfOut = []; moveCard(t.game, cm.instanceId, 'exile', { onEvent: e => selfOut.push(...queueTriggers(t.game, e)) });
  check('Captain Marvel itself exiled: no trigger', selfOut.filter(r => r.sourceId === cm.instanceId).length === 0);
  fa('Captain Marvel, Shooting Star', 'Legendary Creature — Human Kree Hero', txt, { p: 5, t: 5 });
}


section('Curse of Clinging Webs: a nontoken creature enchanted player controls dies');
{
  const txt = 'Enchant player\nWhenever a nontoken creature enchanted player controls dies, exile it and you create a 1/2 green Spider creature token with reach.';
  const t = base();
  const cu = mk(t, 0, 'battlefield', SC('Curse of Clinging Webs', 'Enchantment — Aura Curse', txt)); cu.attachedTo = OPP(t);
  const killed = (c, owner) => { const out = []; moveCard(t.game, c.instanceId, 'graveyard', { onEvent: e => out.push(...queueTriggers(t.game, e)) }); return out.filter(r => r.sourceId === cu.instanceId); };
  const mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: 1, t: 1 })), foe = mk(t, 1, 'battlefield', SC('Foe', 'Creature — Elf', '', { p: 1, t: 1 })), foe2 = mk(t, 1, 'battlefield', SC('Foe 2', 'Creature — Elf', '', { p: 1, t: 1 }));
  check('my creature dies: no trigger', killed(mine).length === 0);
  const rows = killed(foe);
  check('the enchanted player\'s creature dies: triggers', rows.length === 1);
  const n0 = bf(t, 0).length; resolveRow(t, rows[0]);
  check('the card is exiled and I get a 1/2 Spider with reach', t.P(1).deck.exile.some(c => c.instanceId === foe.instanceId) && bf(t, 0).length === n0 + 1 && bf(t, 0).some(c => c.token && /Spider/.test(t.game.cardDefinitions[c.definitionId]?.name || '')));
  cu.attachedTo = null;
  check('the Curse is not attached to anyone: no trigger', killed(foe2).length === 0);
  cu.attachedTo = OPP(t);
  const tok = mk(t, 1, 'battlefield', SC('Tok', 'Creature — Elf', '', { p: 1, t: 1 })); tok.token = true;
  check('a token creature dies: no trigger', killed(tok).length === 0);
  fa('Curse of Clinging Webs (trigger line)', 'Enchantment — Aura Curse', txt.split('\n')[1]);
}

done();
