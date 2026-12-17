// Phase 14 batch 12, agent B (rules long tail): new wordings from src/engine/effects-b122B.js, each played through the real engine.
//   node tests/node/b138.mjs
import { newGame, check, section, done, seedRandom } from './harness.mjs';
seedRandom(138);
import { scryfallToDefinition } from '../../src/data/card-api.js';
import { applyEffects, compileEffectText, conditionHolds, parseCondition, moveCard } from '../../src/engine/effects.js';
import { collectTriggers, queueTriggers } from '../../src/engine/triggers.js';
import { triggerBindings } from '../../src/game/ops.js';
import { effectivePower, effectiveToughness, cardHasKeyword as hasKeyword } from '../../src/engine/combat.js';

let uid = 0;
const SC = (name, type, text = '', x = {}) => ({ id: `y${++uid}`, name, mana_cost: x.mana || '', type_line: type, oracle_text: text, colors: x.colors || [], color_identity: x.colors || [], keywords: x.keywords || [], power: x.p ?? null, toughness: x.t ?? null, cmc: x.cmc ?? 0, set: 'fix', lang: 'en', legalities: { commander: 'legal' }, layout: 'normal' });
function mk(t, i, zone, scry) {
  const d = scryfallToDefinition(scry), id = `b138-def-${++uid}`;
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
const run = (t, text, bindings = {}, name) => { const r = comp(text, name); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, ...bindings }); return r; };

// --- played through the real game (helpers as in catalog.mjs)
const asText = (t, card, text, extra = {}) => { t.game.cardDefinitions[card.definitionId] = { ...t.game.cardDefinitions[card.definitionId], oracleText: text, ...extra }; return card; };
const auto = d => { const open = (d.options || []).filter(o => !o.disabled); return d.kind === 'choose-many' ? open.slice(0, d.min || 0).map(o => o.id) : d.kind === 'confirm' ? true : d.kind === 'number' ? (d.min || 0) : open.length ? open[0].id : undefined; };
function settle(t, picks = []) {
  for (let guard = 0; guard < 40; guard++) {
    t.passAll();
    const d = t.decision(); if (!d) break;
    const hit = picks.find(([k]) => (typeof k === 'function' ? k(d) : d.key.includes(k)));
    let v = hit ? hit[1] : undefined; if (typeof v === 'function') v = v(d); if (v === undefined) v = auto(d);
    const r = t.ctl.dispatch({ type: 'answer', key: d.key, value: v }, { playerId: d.playerId, isHost: false });
    if (!r.ok) throw new Error(`answer ${d.key}: ${r.error}`);
  }
}
function castSpell(t, name, text, picks = []) {
  t.give(0, name); const c = asText(t, t.hand(0, name), text);
  const r = t.ctl.dispatch({ type: 'play', instanceId: c.instanceId }, t.as(0)); if (!r.ok) throw new Error(`${name}: ${r.error}`);
  settle(t, picks);
}
const hand = t => t.P(0).deck.hand.length;
const bf = (t, i = 0) => t.P(i).deck.battlefield;
const defOfCard = (t, c) => t.game.cardDefinitions[c.definitionId];
const tokens = (t, i = 0) => bf(t, i).filter(c => c.token || /^token:/.test(c.definitionId));

section('tokens: size and count from an amount');
{
  for (const s of [
    'Create an X/X black Horror creature token, where X is the number of creatures that died this turn.',
    'Create an X/X green Elemental creature token, where X is the greatest power among creatures you control.',
    'Create X X/X green Ooze creature tokens.',
    'Create an X/X green Ooze creature token.',
    'Create two tapped 1/1 white Spirit creature tokens with flying.',
    'Create a tapped 2/2 black Zombie creature token for each instant and sorcery card in your graveyard.',
    'For each creature card in your graveyard, create a 2/2 black Zombie Knight creature token with menace.',
  ]) check(`supported: ${s}`, comp(s).supported, JSON.stringify(comp(s).unsupported));
  check('N/X is not read', !comp('Create a 2/X green Ooze creature token.').supported);
}
{ // Miming Slime: X is the greatest power among creatures you control
  const t = base(); mk(t, 0, 'battlefield', SC('Big', 'Creature — Ogre', '', { p: 5, t: 5 })); mk(t, 0, 'battlefield', SC('Small', 'Creature — Elf', '', { p: 2, t: 2 }));
  run(t, 'Create an X/X green Ooze creature token, where X is the greatest power among creatures you control.');
  const o = tokens(t); check('one Ooze', o.length === 1, `${o.length}`);
  check('5/5', effectivePower(o[0], defOfCard(t, o[0]), t.game) === 5 && effectiveToughness(o[0], defOfCard(t, o[0]), t.game) === 5);
}
{ // Spoils of Blood: counted as it resolves; zero makes a 0/0 that dies
  const t = base(); t.game.creaturesDied = { turn: t.game.turnNumber, n: 3 };
  run(t, 'Create an X/X black Horror creature token, where X is the number of creatures that died this turn.');
  const o = tokens(t); check('Horror 3/3', o.length === 1 && effectivePower(o[0], defOfCard(t, o[0]), t.game) === 3, `${o.length}`);
}
{ // Slime Molding / Gelatinous Genesis: X comes from the cost
  const t = base();
  const r = comp('Create X X/X green Ooze creature tokens.');
  check('asks for X', r.requirements.some(q => q.bind === 'X'));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 3 });
  const o = tokens(t); check('three Oozes of 3/3', o.length === 3 && o.every(c => effectivePower(c, defOfCard(t, c), t.game) === 3), `${o.length}`);
  const t2 = base(); const r2 = comp('Create an X/X green Ooze creature token.'); applyEffects(t2.game, t2.P(0).playerId, r2.effects, { sourceId: null, X: 4 });
  const o2 = tokens(t2); check('one 4/4', o2.length === 1 && effectivePower(o2[0], defOfCard(t2, o2[0]), t2.game) === 4);
}
{ // Purphoros's Intervention style: X/1
  const t = base(); const r = comp('Create an X/1 red Elemental creature token with trample and haste.'); applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 4 });
  const o = tokens(t); check('4/1 with trample and haste', o.length === 1 && effectivePower(o[0], defOfCard(t, o[0]), t.game) === 4 && effectiveToughness(o[0], defOfCard(t, o[0]), t.game) === 1 && hasKeyword(o[0], defOfCard(t, o[0]), 'trample', t.game) && hasKeyword(o[0], defOfCard(t, o[0]), 'haste', t.game));
}
{ // tapped, counted
  const t = base();
  for (const n of ['A', 'B']) mk(t, 0, 'graveyard', SC(n, 'Instant'));
  mk(t, 0, 'graveyard', SC('C', 'Sorcery')); mk(t, 0, 'graveyard', SC('D', 'Creature — Elf', '', { p: 1, t: 1 }));
  run(t, 'Create a tapped 2/2 black Zombie creature token for each instant and sorcery card in your graveyard.');
  const o = tokens(t); check('three tapped Zombies', o.length === 3 && o.every(c => c.tapped), `${o.length} ${o.map(c => c.tapped)}`);
  const t2 = base(); run(t2, 'Create two tapped 1/1 white Spirit creature tokens with flying.');
  const o2 = tokens(t2); check('two tapped flying Spirits', o2.length === 2 && o2.every(c => c.tapped && hasKeyword(c, defOfCard(t2, c), 'flying', t2.game)));
}
{ // Bladewing: one per creature card in the graveyard; none -> none
  const t = base(); mk(t, 0, 'graveyard', SC('D1', 'Creature — Elf', '', { p: 1, t: 1 })); mk(t, 0, 'graveyard', SC('D2', 'Creature — Elf', '', { p: 1, t: 1 })); mk(t, 0, 'graveyard', SC('I', 'Instant'));
  run(t, 'For each creature card in your graveyard, create a 2/2 black Zombie Knight creature token with menace.');
  const o = tokens(t); check('two menace tokens', o.length === 2 && o.every(c => hasKeyword(c, defOfCard(t, c), 'menace', t.game)), `${o.length}`);
  const t2 = base(); run(t2, 'For each creature card in your graveyard, create a 2/2 black Zombie Knight creature token with menace.');
  check('empty graveyard: none', tokens(t2).length === 0);
}
{ // Infinite Guideline Station: multicolored permanents
  const t = base(); mk(t, 0, 'battlefield', SC('Gold', 'Creature — Elf', '', { p: 1, t: 1, colors: ['G', 'W'] })); mk(t, 0, 'battlefield', SC('Mono', 'Creature — Elf', '', { p: 1, t: 1, colors: ['G'] }));
  run(t, 'Create a tapped 2/2 colorless Robot artifact creature token for each multicolored permanent you control.');
  const o = tokens(t); check('one Robot (the one multicolored permanent)', o.length === 1 && o[0].tapped, `${o.length}`);
}

{ // dies triggers that read the dead creature's own power / counters (Flesh Carver, Grakmaw, Unwilling Vessel): last known information
  for (const [txt, what] of [['Create an X/X black Horror creature token, where X is this creature\'s power.', 'power'], ['Create an X/X blue Spirit creature token with flying, where X is the number of counters on this creature.', 'counters'], ['Create an X/X black and green Hydra creature token, where X is the number of +1/+1 counters on Test Card.', '+1/+1 counters']]) {
    const t = base(); const c = mk(t, 0, 'battlefield', SC('Test Card', 'Creature — Human', '', { p: 1, t: 1 })); c.counters = { '+1/+1': 2 };
    moveCard(t.game, c.instanceId, 'graveyard', {});
    run(t, txt, { sourceId: c.instanceId, eventCard: c.instanceId, eventCounters: { '+1/+1': 2 } });
    const o = tokens(t); check(`dies: X is its ${what} (3 for power, 2 for counters)`, o.length === 1 && effectivePower(o[0], defOfCard(t, o[0]), t.game) === (what === 'power' ? 3 : 2), `${o.length} ${o[0] && effectivePower(o[0], defOfCard(t, o[0]), t.game)} ${JSON.stringify(c.counters)}`);
  }
}
{ // the real death event: Flesh Carver with two +1/+1 counters makes a 3/3 Horror
  const t = base(); const fc = mk(t, 0, 'battlefield', SC('Flesh Carver', 'Creature — Human Wizard', 'When this creature dies, create an X/X black Horror creature token, where X is this creature\'s power.', { p: 1, t: 1 })); fc.counters = { '+1/+1': 2 };
  const evs = []; moveCard(t.game, fc.instanceId, 'graveyard', { onEvent: e => evs.push(e) });
  const ev = evs.find(e => e.type === 'dies' || (e.type === 'leaves-battlefield' && e.destination === 'graveyard')) || evs[0];
  const trg = collectTriggers(t.game, ev).filter(x => x.sourceId === fc.instanceId);
  check('Flesh Carver triggers on its own death', trg.length === 1, JSON.stringify(evs.map(e => e.type)));
  if (trg.length) {
    const b = triggerBindings(t.game, trg[0]); const r = comp('Create an X/X black Horror creature token, where X is this creature\'s power.');
    applyEffects(t.game, t.P(0).playerId, r.effects, { ...b, sourceId: fc.instanceId });
    const o = tokens(t); check('Horror is 3/3 (last known power)', o.length === 1 && effectivePower(o[0], defOfCard(t, o[0]), t.game) === 3, `${o.length} ${o[0] && effectivePower(o[0], defOfCard(t, o[0]), t.game)}`);
  }
}
{ // Metallurgic Summonings: X is the mana value of the spell that was cast
  const t = base(); const ms = mk(t, 0, 'battlefield', SC('Summonings', 'Enchantment', 'Whenever you cast an instant or sorcery spell, create an X/X colorless Construct artifact creature token, where X is that spell\'s mana value.'));
  const spell = mk(t, 0, 'hand', SC('Big Spell', 'Sorcery', '', { cmc: 4, mana: '{3}{R}' }));
  const trg = collectTriggers(t.game, { type: 'spell-cast', sourceId: spell.instanceId, controllerId: t.P(0).playerId, typeLine: 'Sorcery', manaValue: 4 });
  check('Summonings triggers on a cast', trg.length === 1, JSON.stringify(trg.map(x => x.sourceId)));
  if (trg.length) {
    applyEffects(t.game, t.P(0).playerId, comp('Create an X/X colorless Construct artifact creature token, where X is that spell\'s mana value.').effects, { ...triggerBindings(t.game, trg[0]), sourceId: ms.instanceId });
    const o = tokens(t); check('a 4/4 Construct (the spell\'s mana value)', o.length === 1 && effectivePower(o[0], defOfCard(t, o[0]), t.game) === 4 && effectiveToughness(o[0], defOfCard(t, o[0]), t.game) === 4, `${o.length}`);
  }
}

{ // Purphoros's Intervention: the X/1 token is the one the end-step sacrifice is waiting for
  const t = base(); const r = comp('Create an X/1 red Elemental creature token with trample and haste. Sacrifice it at the beginning of the next end step.');
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, X: 3 });
  const o = tokens(t), d = (t.game.delayedTriggers || []).at(-1);
  check('a 3/1 token and a delayed sacrifice naming it', o.length === 1 && effectivePower(o[0], defOfCard(t, o[0]), t.game) === 3 && JSON.stringify(d?.effects || d || {}).includes(o[0].instanceId), JSON.stringify(d || {}).slice(0, 300));
}
{ // batch 20: "When this enters, create an X/X token" reads the X it was cast with (0 if not cast); another permanent's entry has no X, so that stays by hand
  const { analyzeDefinitionSupport } = await import('../../src/engine/abilities.js');
  const sup = (txt, type = 'Enchantment') => analyzeDefinitionSupport(scryfallToDefinition(SC('Probe', type, txt, { mana: '{X}{G}' }))).fullyAutomated;
  check('self ETB "create an X/X" reads the cast X', sup('When this enchantment enters, create an X/X green Treefolk creature token.'));
  check('"Whenever another creature enters, create an X/X" is by hand', !sup('When another creature you control enters, create an X/X green Treefolk creature token.'));
  check('"When this or another creature enters, create an X/X" is by hand', !sup('When this creature or another creature you control enters, create an X/X green Treefolk creature token.', 'Creature — Elf'));
  check('"where X is" in a trigger is read', sup('When this enchantment enters, create an X/X green Treefolk creature token, where X is the number of lands you control.'));
}

section('until your next turn');
{
  const txt = 'Until your next turn, up to one target creature gets -5/-0.';
  const r = comp(txt); check('supported', r.supported && r.requirements.length === 1 && r.requirements[0].optional, JSON.stringify(r));
  const t = base(); const bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 6, t: 4 }));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, target0: bear.instanceId });
  const pw = () => effectivePower(bear, defOfCard(t, bear), t.game);
  check('-5/-0 applied', pw() === 1, `${pw()}`);
  // end of my turn: still there; start of my next turn: gone
  t.game.turnNumber++; 
  check('still -5 when only the turn counter moved', pw() === 1, `${pw()}`);
  let threw = false; try { applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null }); } catch (e) { threw = true; }
  check('no target chosen ("up to one"): nothing happens, no error', !threw && pw() === 1);
  const kw = comp('Until your next turn, up to one target creature gains reach and vigilance.');
  const t2 = base(); const c2 = mk(t2, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 2 }));
  applyEffects(t2.game, t2.P(0).playerId, kw.effects, { sourceId: null, target0: c2.instanceId });
  check('reach and vigilance granted', hasKeyword(c2, defOfCard(t2, c2), 'reach', t2.game) && hasKeyword(c2, defOfCard(t2, c2), 'vigilance', t2.game));
  check('the effect is marked to end at the start of my next turn', (c2.temporaryEffects || []).every(e => e.expires === `turn-start:${t2.P(0).playerId}`), JSON.stringify(c2.temporaryEffects));
  check('"its activated abilities can\'t be activated" stays by hand', !comp('Until your next turn, up to one target creature gets -3/-0 and its activated abilities can\'t be activated.').supported);
}

section('discard unless the graveyard is big enough');
{
  const txt = 'Draw a card. Then discard a card unless there are seven or more cards in your graveyard.';
  for (const gy of [3, 7]) {
    const t = base(); for (let i = 0; i < gy; i++) mk(t, 0, 'graveyard', SC(`G${i}`, 'Instant'));
    const keep = mk(t, 0, 'hand', SC('Hand Card', 'Instant'));
    const r = comp(txt); check(`supported (${gy})`, r.supported && r.requirements.length === 1, JSON.stringify(r.unsupported));
    const h0 = hand(t);
    applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [keep.instanceId] });
    const delta = hand(t) - h0, gy2 = t.P(0).deck.graveyard.length;
    check(gy >= 7 ? 'seven cards in the graveyard: draw only, nothing discarded' : 'three cards in the graveyard: draw, then discard the chosen card', gy >= 7 ? (delta === 1 && gy2 === gy) : (delta === 0 && gy2 === gy + 1), `delta=${delta} gy=${gy}->${gy2}`);
  }
  const t = base(); const txt2 = 'Draw a card. Then discard a card unless there are three or more Lesson cards in your graveyard.';
  mk(t, 0, 'graveyard', SC('Lesson A', 'Instant — Lesson')); mk(t, 0, 'graveyard', SC('Lesson B', 'Instant — Lesson')); mk(t, 0, 'graveyard', SC('Not a Lesson', 'Instant'));
  const keep = mk(t, 0, 'hand', SC('Hand Card', 'Instant')); const r = comp(txt2); const h0 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [keep.instanceId] });
  check('Chakra Meditation: only two Lessons, so it discards', r.supported && hand(t) === h0);
  mk(t, 0, 'graveyard', SC('Lesson C', 'Instant — Lesson')); const keep2 = mk(t, 0, 'hand', SC('Hand Card 2', 'Instant')); const h1 = hand(t);
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: [keep2.instanceId] });
  check('three Lessons: draws, keeps the card', hand(t) === h1 + 1, `${h1} -> ${hand(t)}`);
}

section('X sizes: who makes the token, what X counts');
{ // Phantasmal Sphere: "target opponent creates an X/X Orb": the opponent gets it, sized by the counters it had
  const t = base(); const sp = mk(t, 0, 'battlefield', SC('Sphere', 'Creature — Orb', '', { p: 0, t: 1 })); sp.counters = { '+1/+1': 3 };
  const r = comp('target opponent creates an X/X blue Orb creature token with flying, where X is the number of +1/+1 counters on this creature.');
  check('supported, asks for a player', r.supported && r.requirements.some(q => q.kind === 'player'), JSON.stringify(r));
  const counters = { ...sp.counters }; moveCard(t.game, sp.instanceId, 'graveyard', {});
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: sp.instanceId, eventCard: sp.instanceId, eventCounters: counters, [r.requirements.find(q => q.kind === 'player').bind]: t.P(1).playerId });
  const mine = tokens(t, 0), theirs = tokens(t, 1);
  check('the opponent gets a 3/3 flying Orb, I get nothing', mine.length === 0 && theirs.length === 1 && effectivePower(theirs[0], defOfCard(t, theirs[0]), t.game) === 3, `${mine.length} ${theirs.length}`);
}
{ // "three times this creature's power" is not its power: left by hand (Rootwire Amalgam), and so is "twice" elsewhere
  check('"X is three times this creature\'s power" stays by hand', !comp('Create an X/X colorless Golem artifact creature token, where X is three times this creature\'s power.').supported);
  check('"where X is twice this creature\'s power" stays by hand', !comp('Draw X cards, where X is twice this creature\'s power.').supported);
  check('"where X is this creature\'s power" still reads', comp('Draw X cards, where X is this creature\'s power.').supported);
}
{ // "It gains haste until end of turn" after the token is the token, not the card that made it
  const t = base(); const src = mk(t, 0, 'battlefield', SC('Maker', 'Artifact Creature — Construct', '', { p: 2, t: 2 }));
  const r = comp('Create an X/X colorless Golem artifact creature token, where X is the number of creatures you control. It gains haste until end of turn.');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: src.instanceId });
  const o = tokens(t); const gh = o[0] && hasKeyword(o[0], defOfCard(t, o[0]), 'haste', t.game);
  check('the Golem has haste, the maker does not', o.length === 1 && gh && !hasKeyword(src, defOfCard(t, src), 'haste', t.game), `${o.length}`);
}
{ // Mystic Genesis: X is the mana value of the spell it countered
  const t = base(); const sp = mk(t, 1, 'hand', SC('Big Spell', 'Sorcery', '', { cmc: 5, mana: '{4}{R}' }));
  t.P(1).deck.hand.splice(t.P(1).deck.hand.indexOf(sp), 1); sp.zone = 'stack';
  t.game.stack = [{ id: 'st1', kind: 'spell', card: sp, controllerId: t.P(1).playerId, label: 'Big Spell' }];
  const r = comp('Counter target spell. Create an X/X green Ooze creature token, where X is that spell\'s mana value.');
  check('supported', r.supported, JSON.stringify(r.unsupported));
  applyEffects(t.game, t.P(0).playerId, r.effects, { sourceId: null, [r.requirements[0].bind]: 'st1' });
  const o = tokens(t); check('a 5/5 Ooze', o.length === 1 && effectivePower(o[0], defOfCard(t, o[0]), t.game) === 5, `${o.length} ${o[0] && effectivePower(o[0], defOfCard(t, o[0]), t.game)}`);
}

section('damage to each creature of a kind');
{
  const dmg = c => Number(c.damageMarked || 0);
  const t = base();
  const art = mk(t, 1, 'battlefield', SC('Golem', 'Artifact Creature — Golem', '', { p: 4, t: 9 })), bear = mk(t, 1, 'battlefield', SC('Bear', 'Creature — Bear', '', { p: 2, t: 9 })), mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: 2, t: 9 }));
  run(t, 'Whipflare deals 2 damage to each nonartifact creature.', { sourceId: null }, 'Whipflare');
  check('Whipflare: the Bear and my Elf take 2, the artifact creature none', dmg(bear) === 2 && dmg(mine) === 2 && dmg(art) === 0, `${dmg(bear)} ${dmg(mine)} ${dmg(art)}`);
  const t2 = base(); const tok = mk(t2, 1, 'battlefield', SC('Real', 'Creature — Bear', '', { p: 2, t: 9 }));
  const token = t2.game.players[1].deck.battlefield.find(x => x.instanceId === tok.instanceId); const tk = mk(t2, 1, 'battlefield', SC('Tok', 'Creature — Bear', '', { p: 2, t: 9 })); tk.token = true;
  run(t2, 'This spell deals 3 damage to each nontoken creature.');
  check('nontoken: the real creature takes 3, the token none', dmg(token) === 3 && dmg(tk) === 0, `${dmg(token)} ${dmg(tk)}`);
}
{ // Cinder Giant: each OTHER creature I control, not the Giant, not theirs
  const t = base(); const giant = mk(t, 0, 'battlefield', SC('Giant', 'Creature — Giant', '', { p: 4, t: 9 })), mine = mk(t, 0, 'battlefield', SC('Mine', 'Creature — Elf', '', { p: 2, t: 9 })), theirs = mk(t, 1, 'battlefield', SC('Theirs', 'Creature — Elf', '', { p: 2, t: 9 }));
  run(t, 'this creature deals 2 damage to each other creature you control.', { sourceId: giant.instanceId });
  check('Cinder Giant: only my other creature', Number(mine.damageMarked || 0) === 2 && !Number(giant.damageMarked || 0) && !Number(theirs.damageMarked || 0), `${mine.damageMarked} ${giant.damageMarked} ${theirs.damageMarked}`);
}
{ // Leonin Bladetrap: attacking creatures without flying; Blockbuster: tapped creatures and each player
  const t = base(); const a = mk(t, 1, 'battlefield', SC('Walker', 'Creature — Bear', '', { p: 2, t: 9 })), f = mk(t, 1, 'battlefield', SC('Flyer', 'Creature — Bird', 'Flying', { p: 2, t: 9, keywords: ['Flying'] })), n = mk(t, 1, 'battlefield', SC('Idle', 'Creature — Bear', '', { p: 2, t: 9 }));
  t.game.combatState = { attackers: [a, f].map(c => ({ instanceId: c.instanceId, playerId: t.P(1).playerId, defenderId: t.P(0).playerId })), blocks: {} };
  run(t, 'It deals 2 damage to each attacking creature without flying.');
  check('Bladetrap: only the attacking walker', Number(a.damageMarked || 0) === 2 && !Number(f.damageMarked || 0) && !Number(n.damageMarked || 0), `${a.damageMarked} ${f.damageMarked} ${n.damageMarked}`);
  const t2 = base(); const tp = mk(t2, 1, 'battlefield', SC('Tapped', 'Creature — Bear', '', { p: 2, t: 9 })), up = mk(t2, 1, 'battlefield', SC('Up', 'Creature — Bear', '', { p: 2, t: 9 })); tp.tapped = true;
  const l0 = t2.P(0).life, l1 = t2.P(1).life;
  run(t2, 'it deals 3 damage to each tapped creature and each player.');
  check('Blockbuster: the tapped creature and both players', Number(tp.damageMarked || 0) === 3 && !Number(up.damageMarked || 0) && t2.P(0).life === l0 - 3 && t2.P(1).life === l1 - 3, `${tp.damageMarked} ${up.damageMarked} ${t2.P(0).life} ${t2.P(1).life}`);
}
{ // Piru: 7 to each nonlegendary creature
  const t = base(); const leg = mk(t, 1, 'battlefield', SC('King', 'Legendary Creature — Elf', '', { p: 2, t: 20 })), plain = mk(t, 1, 'battlefield', SC('Elf', 'Creature — Elf', '', { p: 2, t: 20 }));
  run(t, 'it deals 7 damage to each nonlegendary creature.');
  check('Piru: the legendary one is spared', Number(plain.damageMarked || 0) === 7 && !Number(leg.damageMarked || 0));
}
{ // Goblin Swine-Rider: each attacking creature and each blocking creature, once each
  const t = base(); const att = mk(t, 0, 'battlefield', SC('Rider', 'Creature — Goblin', '', { p: 1, t: 9 })), blk = mk(t, 1, 'battlefield', SC('Blocker', 'Creature — Bear', '', { p: 2, t: 9 })), idle = mk(t, 1, 'battlefield', SC('Idle', 'Creature — Bear', '', { p: 2, t: 9 }));
  t.game.combatState = { attackers: [{ instanceId: att.instanceId, playerId: t.P(0).playerId, defenderId: t.P(1).playerId }], blocks: { [att.instanceId]: { assignments: [{ blockerId: blk.instanceId }] } } };
  run(t, 'it deals 2 damage to each attacking creature and each blocking creature.', { sourceId: att.instanceId });
  check('Swine-Rider: the attacker and the blocker take 2, the idle creature none', Number(att.damageMarked || 0) === 2 && Number(blk.damageMarked || 0) === 2 && !Number(idle.damageMarked || 0), `${att.damageMarked} ${blk.damageMarked} ${idle.damageMarked}`);
}

section('tutor to the top of the library, played through the game');
{
  const t = newGame(['simic', 'simic']); t.keepAll();
  for (let i = 0; i < 4; i++) t.give(0, 'Forest', 'battlefield');
  for (let i = 0; i < 4; i++) t.give(0, 'Island', 'battlefield');
  for (const p of t.game.players) for (const c of p.deck.hand.splice(0)) { c.zone = 'library'; p.deck.remainingLibrary.push(c); }
  t.autoPass = false;
  const txt = 'Search your library for a creature card, reveal it, then shuffle and put that card on top of your library.';
  check('supported', comp(txt).supported && comp(txt).unsupported.length === 0);
  const lib = t.P(0).deck.remainingLibrary; const want = lib.find(c => /Creature/.test(t.game.cardDefinitions[c.definitionId]?.typeLine || ''));
  castSpell(t, 'Opt', txt, [[d => d.key.includes('library-search'), d => [want.instanceId]]]);
  check('the chosen creature is the top card of the library', t.P(0).deck.remainingLibrary[0]?.instanceId === want.instanceId, `${t.P(0).deck.remainingLibrary[0]?.instanceId} vs ${want.instanceId}`);
  check('"an instant or sorcery card" (two types in one search) stays by hand', !comp('Search your library for an instant or sorcery card, reveal it, then shuffle and put that card on top of your library.').supported);
  check('"a creature card with mana value 2 or less" stays by hand', !comp('Search your library for a creature card with mana value 2 or less, reveal it, then shuffle and put that card on top.').supported);
}

done();
